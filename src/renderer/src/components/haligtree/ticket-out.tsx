import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { Check, Copy, Download } from 'lucide-react'
import { X } from '@/components/ui/icons'
import { lightOnce } from '@/lib/film'
import { EASE, still } from '@/lib/motion'
import { click, paper } from '@/lib/sound'
import type { Report } from '../../../../main/report-shape'
import { nameOf } from './past-digests'
import { paintingFor } from './digest-prints'
import { copyTicket, DigestTicket, saveTicket } from './digest-ticket'
import { tabInside, useFocusKept } from './sheet'
import './ticket-out.css'

/**
 * A digest's ticket printed for you to keep (the owner, 26 Dec: as in Wrapped, saving the summary is “as much of an
 * experience” as reading it). The room goes dark but for the ticket's own painting, far out of focus behind it, as the
 * Louvre's hang in the owner's picture; the ticket comes out of its machine in four pulls, is let go, and the light passes
 * over it once. Then it is yours: saved, copied, or left. A press anywhere while it prints has it out at once.
 */

/** How far out it is after each pull, and how long a pull and the rest after it take. */
const PULLS = [0.3, 0.56, 0.8, 1]
const PULL = 0.34
const REST = 0.09
const LONG = PULLS.length * (PULL + REST) - REST
const TIMES = PULLS.flatMap((_, i) => [(i * (PULL + REST)) / LONG, (i * (PULL + REST) + PULL) / LONG])
const OUT = [0, ...PULLS].flatMap((at, i) => (i === 0 || i === PULLS.length ? [at] : [at, at])).map((at) => `${(at - 1) * 100}%`)

export function TicketOut({ report, onClose }: { report: Report; onClose: () => void }): React.JSX.Element {
  const [out, setOut] = useState(still)
  const [is, setIs] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [at, setAt] = useState('')
  const [copied, setCopied] = useState(false)
  const box = useFocusKept(() => box.current?.focus({ preventScroll: true }))
  const ticket = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (out) return
    const pulls = PULLS.map((_, i) => setTimeout(() => click('feed'), 1000 * (0.25 + i * (PULL + REST))))
    return () => pulls.forEach(clearTimeout)
  }, [out])
  // Let go: it drops the last little way and lies still.
  useEffect(() => {
    if (!out) return
    paper('tap')
    box.current?.querySelector<HTMLElement>('[data-ticket-save]')?.focus({ preventScroll: true })
    const late = setTimeout(() => lightOnce(ticket.current?.querySelector<HTMLElement>('[data-lit]')), 260)
    return () => clearTimeout(late)
  }, [out]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!copied) return
    const late = setTimeout(() => setCopied(false), 2600)
    return () => clearTimeout(late)
  }, [copied])

  const save = async (): Promise<void> => {
    if (is === 'saving') return
    setIs('saving')
    const kept = await saveTicket(ticket.current!, report)
    if (kept) (setAt(kept), lightOnce(ticket.current?.querySelector<HTMLElement>('[data-lit]')))
    setIs(kept || at ? 'saved' : 'idle')
  }
  const quick = still() ? 0 : 1
  return createPortal(
    <motion.div ref={box} role="dialog" aria-modal="true" aria-label={`Your ticket for ${nameOf(report.id)}`} tabIndex={-1} data-ticket-out={out ? 'out' : 'printing'} className="mf-tout"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.16 * quick, ease: EASE } }} transition={{ duration: 0.24 * quick, ease: EASE }}
      onClick={(event) => (!out ? setOut(true) : !(event.target as Element).closest('.dt, button, p') && onClose())}
      onKeyDown={(event) => {
        // The page behind hears nothing while it is up.
        event.stopPropagation()
        if (event.key === 'Escape') return (event.preventDefault(), onClose())
        if (!out && (event.key === 'Enter' || event.key === ' ')) return (event.preventDefault(), setOut(true))
        tabInside(event, box.current)
      }}>
      <img aria-hidden src={paintingFor(report.period, report.from).src} alt="" draggable={false} className="mf-tout-room" />
      <div className="mf-tout-stand" style={{ '--of': { week: 304, month: 250, year: 270 }[report.period] } as CSSProperties}>
        <span aria-hidden className="mf-tout-slot" />
        <div className="mf-tout-mouth">
          <motion.div ref={ticket} initial={quick ? { y: '-100%' } : false} animate={out ? { y: '0%' } : { y: OUT }}
            transition={out ? { duration: 0.2 * quick, ease: EASE } : { duration: LONG, times: TIMES, ease: EASE, delay: 0.25 }} onAnimationComplete={() => setOut(true)}>
            <DigestTicket report={report} whole />
          </motion.div>
        </div>
        <div className="mf-tout-keys" inert={!out}>
          <button type="button" data-own-focus data-ticket-save={is} onClick={() => void save()}>
            {is === 'saved' ? <Check aria-hidden /> : <Download aria-hidden />}<span aria-live="polite">{{ idle: 'Save picture', saving: 'Saving…', saved: 'Saved' }[is]}</span>
          </button>
          <button type="button" data-own-focus data-ticket-copy data-plain onClick={() => void copyTicket(ticket.current!, report).then(setCopied)}>
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}<span aria-live="polite">{copied ? 'Copied' : 'Copy picture'}</span>
          </button>
        </div>
        {/* Its room is there from the start, so nothing moves when it is said. */}
        <p className="mf-tout-at" data-on={at ? '' : undefined}>{at && <><span>{at.split('/').pop()}</span><button type="button" data-own-focus data-ticket-show onClick={() => window.api.showSavedPicture()}>Show in Finder</button></>}</p>
      </div>
      <button type="button" data-own-focus aria-label="Close" data-ticket-close onClick={onClose} className="mf-tout-close"><X aria-hidden className="size-4" /></button>
    </motion.div>,
    document.body
  )
}
