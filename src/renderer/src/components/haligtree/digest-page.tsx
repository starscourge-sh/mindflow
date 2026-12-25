import { startTransition, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { ArrowLeft, Check, Download } from 'lucide-react'

import './digest-page.css'
import { Button } from '@/components/ui/button'
import { X } from '@/components/ui/icons'
import { haligtree, useLive, warmLive } from '@/lib/haligtree'
import { keySaid } from '@/lib/keys'
import { arrivesOn } from '@/lib/letters'
import { EASE, glideWay, still } from '@/lib/motion'
import { besideOf, madeSays, summaryOf, thenOf, titleOf } from '@/lib/report-words'
import { chime } from '@/lib/sound'
import { css, inks, useWorn, type Worn } from '@/lib/worn'
import { dayjs, dayKey } from '../../../../main/dates'
import type { Report } from '../../../../main/report-shape'
import { spanOf, type Period } from '../../../../main/span-before'
import { Laps } from './digest-charts'
import { PartOf, partsOf, type Paint } from './digest-parts'
import { NoteToNext } from './digest-postcard'
import { Box, Marks, Note, Row } from './digest-rows'
import { DigestTicket } from './digest-ticket'
import { Orb } from './orb'
import { PageContents } from './page-contents'
import { AllDigests, Earlier, earlierOf, nameOf, useDigests } from './past-digests'
import { TabChips } from './tab-chips'
import { BackToTop, refuse, SectionHead, Tip, whyFailed } from './ui'

/**
 * A week, a month or a year as a plain page, only to be read (the owner, 23 Dec: "when this is clicked, we open the plain
 * digest as it is, a readonly page"): what every way to a digest opens. Three things on it can be done: the target for the
 * next span, a note to yourself, and what becomes of the goals that got nothing.
 */

/** Read ahead, where a digest is announced or its button pointed at, so the page stands whole as it opens. */
export const warmReport = (id: string): void => warmLive(() => haligtree.report(id), [id], 'report')

/** The colours of its charts, as its styles name them. */
export const chartInks = (worn: Worn): React.CSSProperties => Object.fromEntries(inks(worn, 8).map((hue, i) => [`--h${i + 1}`, css(hue)]))
/** The page that lists every digest kept, opened the same way as one of them (digest-out.tsx openWrap). */
export const ALL = 'all'
const PERIODS = [{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }] as const
const PAINTS = [{ value: 'theme', label: 'Theme' }, { value: 'one', label: 'One accent' }, { value: 'none', label: 'None' }] as const
const PAINT = 'digest-paint'
export const paintNow = (): Paint => PAINTS.find((one) => one.value === localStorage.getItem(PAINT))?.value ?? 'theme'
/** The week, month or year the days of another digest are in: by its last day, or today while it still runs. */
const beside = (id: string, period: Period): string => {
  const { to } = spanOf(id)
  const day = dayjs(to > dayKey() ? dayKey() : to)
  return period === 'week' ? `week:${dayKey(day.startOf('week'))}` : period === 'month' ? `month:${day.format('YYYY-MM')}` : `year:${day.year()}`
}
/** Something over the page has Esc and the other keys first: a thing opened from it, a picture, a menu. */
const OVER_IT = '[data-over-page], [role="menu"], [role="alertdialog"], [data-radix-popper-content-wrapper]:not(:has([role="tooltip"])), [role="dialog"]:not([data-digest-page])'

/** The page's own words and boxes over its parts: the ticket, the title, the span beside the one before, and the words used. */
function Top({ r, save }: { r: Report; save?: ReactNode }): React.JSX.Element {
  const rows = r.first ? [] : ([['Words you wrote', 'words', r.words], ['Notes you added', 'notes', r.added], ['Gems you went back to', 'gems gone back to', r.gems.back]] as const)
    .filter(([, , of]) => of.n && of.before && !of.since).map(([name, unit, of]) => ({ name, unit, now: of.n, was: of.before, then: thenOf(r) }))
  const passages = r.kinds.some((one) => one.kind === 'passage' && one.n)
  const gems = r.gems.made.n + r.gems.back.n > 0
  return (
    <>
      <DigestTicket report={r} />
      <h1 className="mf-dg-title">{titleOf(r)}</h1>
      <p className="mf-dg-sum">{summaryOf(r)}</p>
      <div className="mf-dg-made" data-digest-made={r.made ?? ''}><p>{madeSays(r)}</p>{save}</div>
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

/** The whole digest as a PDF: a page of its own, on white paper whatever the theme, drawn out of sight (windows/digest.tsx). */
function SavePdf({ r }: { r: Report }): React.JSX.Element {
  const [is, setIs] = useState<'idle' | 'busy' | 'saved'>('idle')
  useEffect(() => {
    if (is !== 'saved') return
    const late = setTimeout(() => setIs('idle'), 2600)
    return () => clearTimeout(late)
  }, [is])
  const save = async (): Promise<void> => {
    if (is === 'busy') return
    setIs('busy')
    try {
      const kept = await window.api.digestPdf(r.id, `Digest, ${nameOf(r.id)}`)
      if (kept) chime('saved')
      setIs(kept ? 'saved' : 'idle')
    } catch (error) {
      setIs('idle')
      refuse(`Could not save the PDF: ${whyFailed(error)}`, 'error')
    }
  }
  return <Button variant="outline" size="sm" data-digest-pdf={is} onClick={() => void save()}>{is === 'saved' ? <Check aria-hidden /> : <Download aria-hidden />}<span aria-live="polite">{{ idle: 'Save as PDF', busy: 'Saving…', saved: 'Saved' }[is]}</span></Button>
}

/** One report, its top at once and its parts after, a few to a frame and always under what is already there, so a long year opens without a wait and nothing on it moves. `onWhole`: all of it is drawn. */
export function Sheet({ r, swapped = false, printed = false, paint, end, onWhole }: {
  r: Report; /** Come in place of another span's: it fades in. */ swapped?: boolean; paint: Paint; onWhole: () => void
  /** On paper: all of it at once, and nothing there to press or fill in. */ printed?: boolean; /** What stands after its last part: the digests before it. */ end?: ReactNode
}): React.JSX.Element {
  // Once the next one is out, a note written on this one has no day left to come on.
  const parts = useMemo(() => partsOf(r, paint, arrivesOn(r) > dayKey() && <Box title="A note to yourself"><NoteToNext report={r} /></Box>).filter((one) => !printed || !one.asks), [r, paint, printed])
  const [drawn, setDrawn] = useState(printed ? parts.length : 1)
  const whole = drawn >= parts.length
  useEffect(() => {
    if (whole) return onWhole()
    const frame = requestAnimationFrame(() => startTransition(() => setDrawn((n) => n + 1)))
    return () => cancelAnimationFrame(frame)
  }, [drawn, whole]) // eslint-disable-line react-hooks/exhaustive-deps
  // Drawn once, not again with every part that comes under it.
  const top = useMemo(() => <Top r={r} save={!printed && <SavePdf r={r} />} />, [r, printed])
  return <div className={swapped ? 'mf-dg-swapped' : undefined}>{top}{parts.slice(0, drawn).map((part) => <PartOf key={part.title} part={part} />)}{whole && end}</div>
}

export function DigestPage({ id, onClose, onSeen }: { /** A digest, or ALL. */ id: string; onClose: () => void; /** A digest that has been on show. */ onSeen: (id: string) => void }): React.JSX.Element {
  // The way here, what is on show last: a digest opened from the list, or the list from a digest, goes back the way it came.
  const [way, setWay] = useState([id])
  const listed = way.at(-1) === ALL
  const at = way.findLast((one) => one !== ALL) ?? null
  const report = useLive<Report | null>(() => (at ? haligtree.report(at) : Promise.resolve(null)), null, [at], undefined, 'report')
  // The few before it, made as it opens where they were not yet.
  const past = useDigests(({ kept, left }) => left > 0 && !!at && !earlierOf(at, kept)?.whole, at ?? '')
  const [paint, setPaint] = useState(paintNow)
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
  const shown = listed ? undefined : report?.id
  useLayoutEffect(() => void (shown && scroller?.scrollTo({ top: 0, behavior: 'instant' })), [shown, scroller])
  // The list is found again where it was left, on the way back from one of its digests.
  const leftAt = useRef(0)
  useLayoutEffect(() => void (listed && scroller?.scrollTo({ top: leftAt.current, behavior: 'instant' })), [listed, scroller])
  const go = (next: string): void => {
    leftAt.current = listed ? (scroller?.scrollTop ?? 0) : 0
    if (next !== ALL) warmReport(next)
    setWay([...way, next])
  }
  const from = way.at(-2)
  const back = from ? (from === ALL ? 'All your digests' : nameOf(from)) : null
  const goBack = (): void => (chime('back'), setWay(way.slice(0, -1)))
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
    if (event.key === 'Escape') (field ? scroller?.focus({ preventScroll: true }) : back ? goBack() : onClose())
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

  const earlier = past && report ? earlierOf(report.id, past.kept) : null
  const quick = still() ? 0 : 1
  return createPortal(
    <motion.div ref={root} role="dialog" aria-modal="true" aria-label={listed ? 'Your digests' : report ? titleOf(report) : 'Digest'} data-wrap-story={listed ? ALL : at} data-digest-page data-over-host data-paint={paint} data-whole={shown && whole === shown ? '' : undefined}
      className="mf-dg fixed inset-0 z-50 bg-background text-foreground [-webkit-app-region:no-drag]" style={chartInks(worn)}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.14 * quick, ease: EASE } }} transition={{ duration: 0.2 * quick, ease: EASE }}
      onKeyDown={(event) => onKey(event.nativeEvent)} onAnimationComplete={(to) => typeof to === 'object' && 'opacity' in to && to.opacity === 1 && setCovers(true)}>
      <div ref={setScroller} data-page-scroll tabIndex={-1} className="mf-dg-scroll">
        <div ref={setPage} className="mf-dg-column mf-sections">
          {back && <button type="button" className="mf-dg-back" data-digest-back onClick={goBack}><ArrowLeft aria-hidden className="size-4" />{back}</button>}
          {listed || !at ? <AllDigests onOpen={go} /> : <>
          <div className="mf-dg-first" onPointerOver={({ target }) => { const next = (target as Element).closest<HTMLElement>('[data-digest-span]')?.dataset.digestSpan; if (next) warmReport(beside(at, next as Period)) }}>
            <TabChips name="digest-span" data="digest-span" tabs={PERIODS} value={spanOf(at).period} onChange={(next) => startTransition(() => setWay([...way.slice(0, -1), beside(at, next)]))} />
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-meta text-muted-foreground">
              <span>Graph colours</span>
              <TabChips name="digest-paint" data="digest-paint" tabs={PAINTS} value={paint} onChange={(next) => (setPaint(next), localStorage.setItem(PAINT, next))} />
            </div>
          </div>
          {report ? (
            <Sheet key={report.id} swapped={report.id !== id} r={report} paint={paint} onWhole={() => setWhole(report.id)} end={earlier && (
              <section className="mf-dg-part" data-group={earlier.title} data-part={earlier.title}>
                <SectionHead chip="Part" title={earlier.title} /><Earlier list={earlier.list} onOpen={go} />
                <div className="mt-5 flex justify-center"><Button variant="outline" size="sm" data-all-digests onClick={() => (chime('open'), go(ALL))}>All your digests</Button></div>
              </section>
            )} />
          ) : <div className="mf-dg-wait"><Orb label="Gathering your pages…" /></div>}
          </>}
        </div>
      </div>
      <PageContents page={!listed && shown && whole === shown ? page : null} scroller={scroller} label="Parts on this page" />
      <BackToTop target={scroller} />
      <Tip label="Close  Esc">
        <button type="button" aria-label="Close" data-digest-close onClick={onClose} className="mf-dg-close"><X aria-hidden className="size-4" /></button>
      </Tip>
    </motion.div>,
    document.body
  )
}
