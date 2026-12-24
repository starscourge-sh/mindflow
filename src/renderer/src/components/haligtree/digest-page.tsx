import { startTransition, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'

import './digest-page.css'
import { X } from '@/components/ui/icons'
import { haligtree, useLive, warmLive } from '@/lib/haligtree'
import { keySaid } from '@/lib/keys'
import { EASE, glideWay, still } from '@/lib/motion'
import { besideOf, summaryOf, thenOf, titleOf } from '@/lib/report-words'
import { css, inks, useWorn } from '@/lib/worn'
import { dayjs, dayKey } from '../../../../main/dates'
import type { Report } from '../../../../main/report-shape'
import { spanOf, type Period } from '../../../../main/span-before'
import { Laps } from './digest-charts'
import { PartOf, partsOf, type Paint } from './digest-parts'
import { Box, Marks, Note, Row } from './digest-rows'
import { Orb } from './orb'
import { PageContents } from './page-contents'
import { TabChips } from './tab-chips'
import { BackToTop, Tip } from './ui'

/**
 * A week, a month or a year as a plain page, only to be read (the owner, 23 Dec: "when this is clicked, we open the plain
 * digest as it is, a readonly page"): what every way to a digest opens. Three things on it can be done: the target for the
 * next span, a note to yourself, and what becomes of the goals that got nothing.
 */

/** Read ahead, where a digest is announced or its button pointed at, so the page stands whole as it opens. */
export const warmReport = (id: string): void => warmLive(() => haligtree.report(id), [id], 'report')

/**
 * The printed pieces, each drawn from the report alone with no heading of its own: the ticket and the ring calendar over
 * the title, the postcard in the last part. Named here, a piece stands in its place.
 */
const PRINTED: Partial<Record<'ticket' | 'calendar' | 'note', React.ComponentType<{ report: Report }>>> = {}

const PERIODS = [{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }] as const
const PAINTS = [{ value: 'theme', label: 'Theme' }, { value: 'one', label: 'One accent' }, { value: 'none', label: 'None' }] as const
const PAINT = 'digest-paint'
/** The week, month or year the days of another digest are in: by its last day, or today while it still runs. */
const beside = (id: string, period: Period): string => {
  const { to } = spanOf(id)
  const day = dayjs(to > dayKey() ? dayKey() : to)
  return period === 'week' ? `week:${dayKey(day.startOf('week'))}` : period === 'month' ? `month:${day.format('YYYY-MM')}` : `year:${day.year()}`
}
/** Something over the page has Esc and the other keys first: a thing opened from it, a picture, a menu. */
const OVER_IT = '[data-over-page], [role="menu"], [role="alertdialog"], [data-radix-popper-content-wrapper]:not(:has([role="tooltip"])), [role="dialog"]:not([data-digest-page])'

/** The page's own words and boxes over its parts: the ticket, the title, the span beside the one before, and the words used. */
function Top({ r }: { r: Report }): React.JSX.Element {
  const [Ticket, Calendar] = [PRINTED.ticket, PRINTED.calendar]
  const rows = r.first ? [] : ([['Words you wrote', 'words', r.words], ['Notes you added', 'notes', r.added], ['Gems you went back to', 'gems gone back to', r.gems.back]] as const)
    .filter(([, , of]) => of.n && of.before && !of.since).map(([name, unit, of]) => ({ name, unit, now: of.n, was: of.before, then: thenOf(r) }))
  const passages = r.kinds.some((one) => one.kind === 'passage' && one.n)
  const gems = r.gems.made.n + r.gems.back.n > 0
  return (
    <>
      {Ticket && <Ticket report={r} />}
      {Calendar && <Calendar report={r} />}
      <h1 className="mf-dg-title">{titleOf(r)}</h1>
      <p className="mf-dg-sum">{summaryOf(r)}</p>
      {rows.length > 0 && (
        <Box title={besideOf(r)} fact={rows.length > 1 ? 'The outer ring is the first row' : undefined}>
          <Laps rows={rows} />
          <Note>A full ring is as much as {thenOf(r)}. Past that, a thin line starts round again. The long mark is where you got to.</Note>
        </Box>
      )}
      <Box title={passages || gems ? 'Words this report uses' : 'A word this report uses'}>
        <Row icon={Marks.word} name="Note" what="Anything you save: an idea, a quote, a word, a link. Each one counts once. Tasks are not notes, so they are counted on their own." />
        {passages && <Row icon={Marks.passage} name="Passage" what="A few words you picked out of something longer and kept as a note of their own. It links back to where it came from." />}
        {gems && <Row icon={Marks.gem} name="Gem" what="A note you want to see again, so the app keeps bringing it back on Home and in the Feed. Any kind of note can be a gem. It is still one note, not two." />}
      </Box>
    </>
  )
}

/** One report, its top at once and its parts after, a few to a frame and always under what is already there, so a long year opens without a wait and nothing on it moves. `onWhole`: all of it is drawn. */
function Sheet({ r, swapped, paint, onWhole }: { r: Report; /** Come in place of another span's: it fades in. */ swapped: boolean; paint: Paint; onWhole: () => void }): React.JSX.Element {
  const NoteToNext = PRINTED.note
  const parts = useMemo(() => partsOf(r, paint, NoteToNext && <Box title="A note to yourself"><NoteToNext report={r} /></Box>), [r, paint, NoteToNext])
  const [drawn, setDrawn] = useState(1)
  const whole = drawn >= parts.length
  useEffect(() => {
    if (whole) return onWhole()
    const frame = requestAnimationFrame(() => startTransition(() => setDrawn((n) => n + 1)))
    return () => cancelAnimationFrame(frame)
  }, [drawn, whole]) // eslint-disable-line react-hooks/exhaustive-deps
  return <div className={swapped ? 'mf-dg-swapped' : undefined}><Top r={r} />{parts.slice(0, drawn).map((part) => <PartOf key={part.title} part={part} />)}</div>
}

export function DigestPage({ id, onClose, onSeen }: { id: string; onClose: () => void; /** A digest that has been on show. */ onSeen: (id: string) => void }): React.JSX.Element {
  const [at, setAt] = useState(id)
  const report = useLive<Report | null>(() => haligtree.report(at), null, [at], undefined, 'report')
  const [paint, setPaint] = useState<Paint>(() => PAINTS.find((one) => one.value === localStorage.getItem(PAINT))?.value ?? 'theme')
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null)
  const [page, setPage] = useState<HTMLDivElement | null>(null)
  // The one whose every part is drawn, and so can be listed at the side.
  const [whole, setWhole] = useState('')
  const [covers, setCovers] = useState(false)
  const worn = useWorn()
  // The corner's cards wait while it is open (main's showNudge), so nothing sits over it.
  useEffect(() => (window.api.wrapReading(true), () => window.api.wrapReading(false)), [])
  useEffect(() => scroller?.focus({ preventScroll: true }), [scroller])
  // Another span starts at its top; the same one read again stays where you are.
  const shown = report?.id
  useLayoutEffect(() => void scroller?.scrollTo({ top: 0, behavior: 'instant' }), [shown, scroller])
  // Seen once the page covers what announced it, whose stamp then goes unseen under it.
  const seen = useRef(onSeen)
  seen.current = onSeen
  useEffect(() => void (covers && shown && seen.current(shown)), [covers, shown])

  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    // What it opened was sent to a tab or to the side (over-page.tsx): the page goes, so that what opened is in sight.
    const leave = (): void => close.current()
    window.addEventListener('haligtree:digest-leave', leave)
    return () => window.removeEventListener('haligtree:digest-leave', leave)
  }, [])

  const root = useRef<HTMLDivElement>(null)
  /** Esc closes it and j and k move along it, once whatever is over it or holds the caret has had its turn. */
  const onKey = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
    // Opened from it or after it. A task open beside its list, under this page, holds nothing here.
    const page = root.current!
    if ([...document.querySelectorAll(OVER_IT)].some((one) => page.contains(one) || page.compareDocumentPosition(one) & Node.DOCUMENT_POSITION_FOLLOWING)) return
    const field = event.target instanceof Element && event.target.closest('input, textarea, [contenteditable="true"]')
    const way = { j: 1, k: -1 }[keySaid(event)]
    if (event.key === 'Escape') (field ? scroller?.focus({ preventScroll: true }) : onClose())
    else if (way && !field) scroller?.scrollBy({ top: way * 140, behavior: glideWay() })
    else return
    event.preventDefault()
    // Spent here: the page under it never hears it as well.
    event.stopPropagation()
  }
  const keys = useRef(onKey)
  keys.current = onKey
  useEffect(() => {
    // The keys may be on nothing at all (what held them has gone from the page): they are still this page's.
    const loose = (event: KeyboardEvent): void => void (!root.current?.contains(event.target as Node) && keys.current(event))
    window.addEventListener('keydown', loose, true)
    return () => window.removeEventListener('keydown', loose, true)
  }, [])

  const { period } = spanOf(at)
  const quick = still() ? 0 : 1
  return createPortal(
    <motion.div ref={root} role="dialog" aria-modal="true" aria-label={report ? titleOf(report) : 'Digest'} data-wrap-story={at} data-digest-page data-over-host data-paint={paint} data-whole={whole === shown ? '' : undefined}
      className="mf-dg fixed inset-0 z-50 bg-background text-foreground [-webkit-app-region:no-drag]" style={Object.fromEntries(inks(worn, 8).map((hue, i) => [`--h${i + 1}`, css(hue)]))}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.14 * quick, ease: EASE } }} transition={{ duration: 0.2 * quick, ease: EASE }}
      onKeyDown={(event) => onKey(event.nativeEvent)} onAnimationComplete={(to) => typeof to === 'object' && 'opacity' in to && to.opacity === 1 && setCovers(true)}>
      <div ref={setScroller} data-page-scroll tabIndex={-1} className="mf-dg-scroll">
        <div ref={setPage} className="mf-dg-column mf-sections">
          <div className="mf-dg-first" onPointerOver={({ target }) => { const next = (target as Element).closest<HTMLElement>('[data-digest-span]')?.dataset.digestSpan; if (next) warmReport(beside(at, next as Period)) }}>
            <TabChips name="digest-span" data="digest-span" tabs={PERIODS} value={period} onChange={(next) => setAt(beside(at, next))} />
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-meta text-muted-foreground">
              <span>Graph colours</span>
              <TabChips name="digest-paint" data="digest-paint" tabs={PAINTS} value={paint} onChange={(next) => (setPaint(next), localStorage.setItem(PAINT, next))} />
            </div>
          </div>
          {report ? <Sheet key={report.id} swapped={report.id !== id} r={report} paint={paint} onWhole={() => setWhole(report.id)} /> : <div className="mf-dg-wait"><Orb label="Gathering your pages…" /></div>}
        </div>
      </div>
      <PageContents page={whole === shown ? page : null} scroller={scroller} label="Parts on this page" />
      <BackToTop target={scroller} />
      <Tip label="Close  Esc">
        <button type="button" aria-label="Close" data-digest-close onClick={onClose} className="mf-dg-close"><X aria-hidden className="size-4" /></button>
      </Tip>
    </motion.div>,
    document.body
  )
}
