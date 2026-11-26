import { useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { createPortal } from 'react-dom'
import { useCornerDock, useLayerOpen } from '@/lib/layer-watch'
import { chime } from '@/lib/sound'
import { EASE, EASING, still } from '@/lib/motion'
import { useSurface } from '@/lib/use-alive'
import { call, useLive, haligtree, type Item, type Recap, type Settings, type SpanSession, type Task } from '@/lib/haligtree'
import { useHas } from '@/lib/needs'
import { useShelf } from '@/lib/books'
import type { Voice, WrapPage } from '../../../../main/wrap-lines'
import type { WrapBook } from '../../../../main/wrap-book'
import { taskName } from '@/lib/tasks'
import { Button } from '@/components/ui/button'
import { X } from '@/components/ui/icons'
import markLeaves from '@/assets/mark-gold-leaves.png'
import { usePicturesFrom } from './recap-view'
import { Arrive, DateStamp, DropCap, Drawing, Gull, Flourish, Hand, Roll, WrapPace, WrapRest, type DrawingKind } from './wrap-art'
import { WrapBackdrop } from './wrap-backdrop'
import { WrapMusic } from './wrap-music'
import { PAGES, STAGE, TYPE, WASH, type PageInk } from './wrap-look'
import { Tip, refuse, sayNow, toast } from './ui'
import { Postmark } from './memory-postcard'
import { plannedVsDid } from './planned-did'
import { bySite, sentAwaySince, timesSaid } from './site-block-field'
import { dayjs, dayKey, howLong, num, plural } from '../../../../main/dates'
import { APP_NAME } from '../../../../main/name'
import { quoted } from '../../../../main/clip'
import { pictureOfElement } from '@/lib/offscreen-picture'

/**
 * A week, a month or a year, wrapped: a short run of cream pages, one thing each, turning like a trailer. The lines
 * you kept copied out by hand with who said them, a passage beside your own note on it, what you read from, an index
 * of your themes, the words you used most, your pictures, the journal's first and last lines, the days you wrote, the
 * hour ideas came, what went well, focus, the sites kept off and planned against did, then the span in figures. One
 * page at a time, never a book object: the app is already the book. Every number says what it counts. ← → turn,
 * Esc closes; any page can be copied or saved as a picture. Made from your own notes, on this Mac.
 *
 * It comes to you: once a month ends, the first open after the 1st offers "Your October, wrapped" (WrapOffer), the
 * Sunday digest opens the week's, and Stats opens the year's.
 */

/**
 * The timing table: what moves, when, for how long, and why. Seconds; the code reads every number here from OPEN and
 * TURN below, so the table and what plays never drift apart. One lead per moment; nothing else travels while it does.
 *
 * Opening (rare, once a month: the delight budget lives here; all at rest by 1.4 s; a key works from the first frame)
 *   when    what                       how                                   why
 *   0       window behind              dims (0.3) and settles back to 98.5%  the room goes quiet; the card is the subject
 *   0       light behind the card      the grain's warm light fades up       the room, not a second subject: no travel
 *   0       card (LEAD)                rises 44 px and lands: spring         weight: a slight overshoot, settled by ~0.65
 *                                      230/22, mass 1.1; fades in 0.18
 *   0.18    "..., wrapped" label       fades in place                        support: no travel to compete with the card
 *   0.22    music                      the question begins as the card       under the card, never before it lands
 *                                      lands: plucks rising over a ticking
 *                                      pulse, building (wrap-music.ts)
 *   0.24    month (LEAD)               types in, 35 ms a letter, caret       the title says what this is, first
 *   0.42    the dates under it         arrive 6 px                           support, read after the month
 *   0.50    hero figure                rolls up from 0 over 0.6              the one number counts itself in
 *   0.62+   the other figures          arrive at 0.62, 0.71, 0.78            gaps closing: a wave, not a metronome
 *   0.72    date stamp                 thumps down: 150% to 100%, a hard     the reveal: the music resolves on it, and
 *                                      spring 760/30                         the light behind breathes once
 *   0.86    the picture (or the sun)   tips in: turns 6 deg onto its tilt    after the stamp, so the two never land together
 *   0.95    the opening line, rule     fade and arrive                       support
 *   0.95    gull                       flies in along the foot's line,       the last beat, well clear of the stamp
 *                                      wings beating, lands at 1.30
 *   1.40    rest                       living drawings begin, easing in      nothing alive while the page is still arriving
 *                                      over 1.5 (WrapRest)
 * Opened before the facts are read, the card waits (at most 0.7) so it rises with its page; read later still, the page
 * builds from where the card has landed. A key during the opening turns at once (a quick turn).
 *
 * A turn (the arrows, the keys; every page alike)
 *   0       the page chime; old page   fades and slips 3%, 0.2 ease-out      leaves at once: never waits for the new
 *   0       the new page (LEAD)        comes in 9% with its shadow:          one gesture, the page laid over the last
 *                                      spring 460/42 (~0.35)
 *   0       its pieces                 the page's own order, run at 0.3      the page builds itself, quickly
 *                                      of written time (WrapPace)
 *   0       light behind the card      shifts to the new page's wash, 1.2    the room follows the page, slowly, behind it
 *   0.06    music                      a small rising question (plucks),     after the chime, under the turn, never over
 *                                      resolved at 0.45 as the page lands
 *   0       gull                       flies to its place: spring 170/24,    where you are in the run, beside the page
 *                                      three quick beats, lands ~0.6
 *   0.15+   postcards (pictures page)  dealt in from the right at 0.15,      the page's lead is the pile itself: a deal
 *                                      0.32, 0.46, 0.57, spring 320/26       reads one card at a time, gaps closing
 *   0.90    rest                       living drawings begin (WrapRest)      after the page has built
 * Two turns within 0.38 s, or one during the opening: the page leaving goes in the same frame (`run`).
 * Reduce motion: a plain fade in, pages simply replaced, nothing alive, the window behind and the light stay still.
 */
const OPEN = { land: 0.22, label: 0.18, month: 0.24, letter: 0.035, dates: 0.42, figure: 0.5, roll: 0.6, rows: [0.62, 0.71, 0.78], stamp: 0.72, picture: 0.86, lead: 0.95, gull: 0.95, gullLands: 1.3, rest: 1.4, wait: 0.7 } as const
const TURN = { pace: 0.3, rest: 0.9, quick: 0.38, resolve: 0.45 } as const
/** The pictures page deals its postcards at these seconds, gaps closing, each landing on a spring (~0.35). */
const DEAL = [0.15, 0.32, 0.46, 0.57] as const

/**
 * The type system. Four roles, each one face (wrap-look.ts TYPE), each stepped by rank in size and never in a second
 * face. Every word on these pages is set in one of these and nothing else:
 * - display (Instrument Serif, roman, its one weight): the heroes only. `hero` the span's name, `big` a page's one big
 *   figure, `head` a page's headline (`headLead` when it is the page's whole point), `figure` a number in a list.
 * - read (Fraunces, roman, regular): everything read. `lead` the one line under a title, `body`, `small` what a figure
 *   counts, quieter. Italic only for the title of a work, as print does.
 * - label (the Mac's own sans): `label`, small capitals over a piece, tracked and quiet; `tab`, the margin's section name.
 * - hand (La Belle Aurore): the person's own words and the lines they copied out; never anything the app says.
 */
const ROLE = {
  hero: { fontFamily: TYPE.display, fontSize: '4.4em', lineHeight: 0.92, fontWeight: 400 },
  big: { fontFamily: TYPE.display, fontSize: '3.8em', lineHeight: 0.95, fontWeight: 400 },
  headLead: { fontFamily: TYPE.display, fontSize: '2.7em', lineHeight: 1.02, fontWeight: 400, letterSpacing: '-0.005em' },
  head: { fontFamily: TYPE.display, fontSize: '2.2em', lineHeight: 1.05, fontWeight: 400, letterSpacing: '-0.005em' },
  figure: { fontFamily: TYPE.display, fontSize: '1.5em', lineHeight: 1, fontWeight: 400 },
  lead: { fontFamily: TYPE.serif, fontSize: '1.2em', lineHeight: 1.4, fontWeight: 400 },
  body: { fontFamily: TYPE.serif, fontSize: '1em', lineHeight: 1.45, fontWeight: 400 },
  small: { fontFamily: TYPE.serif, fontSize: '0.86em', lineHeight: 1.45, fontWeight: 400, color: 'var(--wp-quiet)' },
  label: { fontFamily: TYPE.label, fontSize: '0.66em', lineHeight: 1.3, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--wp-quiet)' },
  tab: { fontFamily: TYPE.label, fontSize: '1.3em', lineHeight: 1, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase' },
  hand: { fontFamily: TYPE.hand }
} as const satisfies Record<string, CSSProperties>

/** "month:2026-10", "week:2026-10-12" or "year:2026". */
export const openWrap = (id: string): void => void window.dispatchEvent(new CustomEvent('haligtree:wrap', { detail: id }))
/** The month to wrap now: the one before until the 7th, as the recap reads it. */
export const monthToWrap = (): string => `month:${(dayjs().date() < 7 ? dayjs().subtract(1, 'month') : dayjs()).format('YYYY-MM')}`
/** The year to wrap now: the one before until 7 January. */
export const yearToWrap = (): string => `year:${(dayjs().month() === 0 && dayjs().date() < 7 ? dayjs().subtract(1, 'year') : dayjs()).format('YYYY')}`

type Period = 'week' | 'month' | 'year'
type Span = { period: Period; from: string; to: string }
const spanOf = (id: string): Span => {
  const [period, at] = id.split(':') as [Period, string]
  const from = dayjs(period === 'month' ? `${at}-01` : period === 'year' ? `${at}-01-01` : at).startOf(period)
  return { period, from: dayKey(from), to: dayKey(from.endOf(period)) }
}

/** Articles read in the reader in the span (main/read-time.ts): finished only with their end reached and half their reading time spent. */
type Reads = { total: number; finished: number; left: { title: string; minutes: number; needs: number }[] }
type Picture = { src: string; title: string; type: string; id: string; stored?: string; at?: string }

/** What the pages are made of: what main read from the book (main/wrap-book.ts), and the span's captures, focus and reading. */
type Facts = {
  period: Period; from: string; to: string
  /** "November", "November 2025", "2026" or "the week of 16 November". */
  name: string
  book: WrapBook
  /** Things caught in it (the Inbox's own count), and in the span before. */
  captures: number; before: number
  /** Captures by hour of the day, and the hour most came in (null with too few to say). */
  hours: number[]; hour: number | null
  minutes: number; sessions: number; focusTasks: { name: string; minutes: number }[]
  planned: number; did: number; planRows: { name: string; planned: number; did: number }[]
  gems: number
  well: string[]
  sites: { site: string; count: number }[]
  reads: Reads
  /** Your own photos and art from the span, none of words (heroesOf). */
  pictures: Picture[]
  /** Days in the span so far: a month still running counts to today. */
  days: number
  /** Too little for a story: one honest page in its stead, saying what there is. */
  thin: boolean
}

async function factsOf({ period, from, to }: Span): Promise<Omit<Facts, 'pictures' | 'thin'>> {
  const [since, until] = [dayjs(from).startOf('day').toISOString(), dayjs(to).endOf('day').toISOString()]
  const prior = dayjs(from).subtract(1, period).startOf(period).toISOString()
  const mondays: string[] = []
  if (period !== 'year') for (let monday = dayjs(from).startOf('week'); dayKey(monday) <= to; monday = monday.add(1, 'week')) mondays.push(dayKey(monday))
  const [recap, before, book, sessions, tasks, gems, pages, sent, read] = await Promise.all([
    haligtree.recap(period, since) as Promise<Recap>,
    haligtree.recap(period, prior) as Promise<Recap>,
    call<WrapBook>('wrap:book', from, to),
    haligtree.sessionsSpan(since, until) as Promise<SpanSession[]>,
    haligtree.tasks() as Promise<Task[]>,
    haligtree.items('nugget') as Promise<Item[]>,
    Promise.all(mondays.map((monday) => haligtree.period(`week:${monday}`))),
    sentAwaySince(since),
    window.api.haligtree('read:stats', since) as Promise<{ rows: { title: string; minutes: number; needs: number; finished: boolean; lastAt: string }[] }>
  ])
  const minutes = new Map<string, number>()
  let total = 0
  for (const one of sessions) {
    const n = Math.max(0, ((one.endedAt ? Date.parse(one.endedAt) : Date.now()) - Date.parse(one.startedAt) - (one.pausedMs || 0)) / 60_000)
    minutes.set(one.taskId, (minutes.get(one.taskId) ?? 0) + n)
    total += n
  }
  const named = new Map(tasks.map((task) => [task.id, taskName(task.title).text]))
  const most = [...minutes].filter(([id, n]) => named.has(id) && n >= 1).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id, n]) => ({ name: named.get(id)!, minutes: Math.round(n) }))
  const plan = plannedVsDid(tasks, minutes, from, to)
  // What went well, in your words: each week's summary from Close the week, and its page's wins.
  const well = pages.flatMap((page) => [page.fields.summary, page.fields.wins]).flatMap((text) => (text ?? '').split('\n')).map((line) => line.replace(/^[-*•]\s*/, '').trim()).filter(Boolean)
  const inSpan = read.rows.filter((one) => one.lastAt <= until)
  const end = dayKey() < to ? dayKey() : to
  return {
    period, from, to, book,
    name: period === 'year' ? dayjs(from).format('YYYY') : period === 'month' ? dayjs(from).format(dayjs(from).isSame(dayjs(), 'year') ? 'MMMM' : 'MMMM YYYY') : `the week of ${dayjs(from).format('D MMMM')}`,
    captures: recap.captures, before: before.captures, hours: recap.hours, hour: thinkingHour(recap.hours),
    minutes: Math.round(total), sessions: sessions.length, focusTasks: most,
    planned: plan.planned, did: plan.did, planRows: plan.rows.map((row) => ({ name: taskName(row.task.title).text, planned: row.planned, did: row.did })),
    gems: gems.filter((gem) => !gem.private && dayKey(gem.createdAt) >= from && dayKey(gem.createdAt) <= to).length,
    well: [...new Set(well)],
    sites: bySite(sent, since, until),
    reads: { total: inSpan.length, finished: inSpan.filter((one) => one.finished).length, left: inSpan.filter((one) => !one.finished).map((one) => ({ title: one.title, minutes: one.minutes, needs: one.needs })) },
    days: Math.max(1, dayjs(end).diff(dayjs(from), 'day') + 1)
  }
}

/** Enough to tell: three or more things caught, gems kept, journal days, focus sessions or articles finished. */
const enough = (f: Omit<Facts, 'pictures' | 'thin'>): boolean => f.captures + f.book.kept + f.book.journal.days + f.sessions + f.reads.finished >= 3
/** Whether a span ("week:2026-11-16", "month:2026-10") has enough to wrap: Home and the month's offer ask before offering it. */
export const worthWrapping = (id: string): Promise<boolean> => factsOf(spanOf(id)).then(enough, () => false)

/** The hour most captures came in, when there are 8 or more and it holds more than the next hour does; else null. */
const thinkingHour = (hours: number[]): number | null => {
  const total = hours.reduce((sum, n) => sum + n, 0)
  const order = hours.map((n, hour) => [n, hour] as const).sort((a, b) => b[0] - a[0])
  return total >= 8 && order[0][0] > order[1][0] ? order[0][1] : null
}

/** What the Mac's Vision calls a picture of words, a page or a screen (main/picture-sight.ts): never shown as one of yours. */
const WORDY = new Set(['document', 'screenshot', 'text', 'receipt', 'chart', 'diagram', 'table', 'spreadsheet', 'printed_page', 'handwriting', 'paper', 'letter', 'invoice', 'menu', 'whiteboard', 'blackboard', 'computer', 'monitor', 'screen', 'display', 'website', 'map', 'calendar', 'book', 'magazine', 'poster', 'sign', 'card', 'qr_code', 'barcode'])
const nameIn = (src: string): string => src.replace(/^[a-z]+:\/\/assets\//, '').replace(/\?.*$/, '')
/**
 * Your pictures fit to show: photos and art, never a screenshot of a page of figures (it can be private, and it is no
 * picture of the month). Taken only once the Mac has read it for words and found almost none, and Vision does not call
 * it a page or a screen. One at a time, the span's order, until four are found or twelve were asked.
 */
async function picturesOf(pictures: Picture[]): Promise<Picture[]> {
  const sight = await call<{ labels: Record<string, string[]> }>('pictures:sight').catch(() => ({ labels: {} as Record<string, string[]> }))
  const labels = new Map(Object.entries(sight.labels).map(([src, said]) => [nameIn(src), said.map((one) => one.toLowerCase())]))
  const found: Picture[] = []
  let asked = 0
  for (const one of pictures) {
    if (!one.stored || one.type === 'gem' || found.length >= 4 || asked >= 12) continue
    if ((labels.get(nameIn(one.stored)) ?? []).some((label) => WORDY.has(label))) continue
    asked++
    const words = await window.api.imageText(one.stored).catch(() => null)
    if (words === null || words.split(/\s+/).filter((word) => /\p{L}|\d/u.test(word)).length > 6) continue
    found.push(one)
  }
  return found
}

type Kind = 'quiet' | 'intro' | 'lines' | 'thought' | 'reading' | 'themes' | 'words' | 'pictures' | 'journal' | 'days' | 'hours' | 'well' | 'focus' | 'sites' | 'plan' | 'figures'
/** Each page's name: for the counter, the running head and screen readers. */
/** The word down each page's margin, as a notebook's section tab. */
const TAB: Record<Kind, string> = {
  quiet: 'Quiet', intro: 'Title', lines: 'Lines', thought: 'Margins', reading: 'Read', themes: 'Themes', words: 'Words', pictures: 'Seen',
  journal: 'Journal', days: 'Days', hours: 'Hours', well: 'Well', focus: 'Focus', sites: 'Sites', plan: 'Plan', figures: 'Figures'
}
const LABEL: Record<Kind, string> = {
  quiet: 'Not much yet', intro: 'Title page', lines: 'Lines worth keeping', thought: 'A thought of yours', reading: 'What you read from',
  themes: 'Index of themes', words: 'The words you used most', pictures: 'What you saw', journal: 'The journal', days: 'The days you wrote',
  hours: 'When ideas came', well: 'What went well', focus: 'Focus', sites: 'Sites kept off', plan: 'Planned and did', figures: 'In figures'
}
/** At most this many pages: the title and the figures always, the rest by what there is to say, most telling first. */
const MOST = 12
/** The order pages are read in. */
const ORDER: Kind[] = ['intro', 'lines', 'thought', 'reading', 'themes', 'words', 'pictures', 'journal', 'days', 'hours', 'well', 'focus', 'sites', 'plan', 'figures']
/** Which pages are kept when there are too many: what you kept and wrote first, focus and plans last. */
const WORTH: Kind[] = ['lines', 'thought', 'journal', 'reading', 'themes', 'days', 'words', 'pictures', 'well', 'hours', 'focus', 'sites', 'plan']

const kindsOf = (f: Facts): Kind[] => {
  if (f.thin) return ['quiet']
  const b = f.book
  const has: Partial<Record<Kind, boolean>> = {
    lines: b.lines.length > 0,
    thought: !!b.thought,
    reading: b.sources.length > 0 || b.finished.length > 0 || f.reads.total > 0,
    themes: b.themes.length >= 2,
    words: b.used.length >= 3,
    pictures: f.pictures.length > 0,
    journal: b.journal.days > 0,
    days: b.wroteOn.length >= 2,
    hours: f.hour !== null,
    well: f.well.length > 0,
    focus: f.minutes >= 1,
    sites: f.sites.length > 0,
    plan: f.planRows.length > 0
  }
  const kept = new Set(WORTH.filter((one) => has[one]).slice(0, MOST - 2))
  return ORDER.filter((one) => one === 'intro' || one === 'figures' || kept.has(one))
}

/** `worst`: worst-case facts laid over the real ones, taken only under test (break-ui). */
type Ask = { id: string; worst?: Partial<Facts> }

/** The pages, over the window, when asked for (openWrap). */
export function WrapSheet(): React.JSX.Element | null {
  const [ask, setAsk] = useState<(Ask & { n: number }) | null>(null)
  useEffect(() => {
    let n = 0
    const listen = (event: Event): void => {
      const detail = (event as CustomEvent<string | Ask>).detail
      const one = typeof detail === 'string' ? { id: detail } : detail
      chime('slide')
      setAsk({ ...one, n: ++n })
    }
    window.addEventListener('haligtree:wrap', listen)
    return () => window.removeEventListener('haligtree:wrap', listen)
  }, [])
  return <AnimatePresence>{ask && <Story key={`${ask.id}:${ask.n}`} id={ask.id} worst={window.api.quiet ? ask.worst : undefined} onClose={() => (chime('fold'), setAsk(null))} />}</AnimatePresence>
}

function Story({ id, worst, onClose }: { id: string; worst?: Partial<Facts>; onClose: () => void }): React.JSX.Element {
  const span = spanOf(id)
  const [read, setRead] = useState<Omit<Facts, 'pictures' | 'thin'> | null>(null)
  useEffect(() => void factsOf(span).then(setRead), [id]) // eslint-disable-line react-hooks/exhaustive-deps
  const all = usePicturesFrom(dayjs(span.from).startOf('day').toISOString(), dayjs(span.to).endOf('day').toISOString())
  const [pictures, setPictures] = useState<Picture[] | null>(null)
  useEffect(() => {
    if (!all) return
    let live = true
    void picturesOf(all).then((found) => live && setPictures(found), () => live && setPictures([]))
    return () => void (live = false)
  }, [all])
  const facts = useMemo<Facts | null>(() => (read && pictures ? { ...read, pictures, thin: !enough(read), ...worst } : null), [read, pictures, worst])
  const shelf = useShelf()
  const ink = PAGES[useSurface()]
  // While the pages are open, the corner's cards wait (main's showNudge), so nothing sits over them.
  useEffect(() => (window.api.wrapReading(true), () => window.api.wrapReading(false)), [])

  // On a Mac with Apple Intelligence, the title page's one line (how the span went against the last) said again in
  // the story's voice (main/wrap-lines.ts); without it, the plain statement. Never a number: the pages say those.
  const ai = useHas('ai') && !worst
  const epigraph = useMemo(() => (facts && facts.period !== 'year' && !facts.thin ? opening(facts) : null), [facts])
  const [voiced, setVoiced] = useState<string | null>(null)
  useEffect(() => {
    if (!ai || !epigraph) return
    let live = true
    void window.api.haligtree<{ leads: Record<string, string> | null } | { error: string }>('ai:wrap', id, [epigraph], false, 'pulp' satisfies Voice)
      .then((said) => live && 'leads' in said && said.leads?.intro && setVoiced(said.leads.intro), () => undefined)
    return () => void (live = false)
  }, [ai, epigraph]) // eslint-disable-line react-hooks/exhaustive-deps
  // The line is fixed once the title page has shown it: nothing swaps under the reader.
  const [lead, setLead] = useState<string | null>(null)
  const leftIntro = useRef(false)

  const kinds = useMemo(() => (facts ? kindsOf(facts) : []), [facts])
  const [at, setAt] = useState(0)
  // Until the title page is turned past, its line may still be said again in the story's voice; after, it stays.
  useEffect(() => {
    if (at > 0) leftIntro.current = true
    // Once a line is on the page it stays: a voiced one that comes later never swaps under the reader.
    else if (!leftIntro.current) setLead((was) => was ?? voiced ?? epigraph?.says ?? null)
  }, [at, voiced, epigraph])
  // A key turns the page as ‹ › do, animated; one pressed while a turn is still under way ends that turn at once (the
  // page leaving goes in the same frame) and starts the next, so a key is never kept waiting.
  // `run` counts turns cut short: each starts the pages afresh, so the pages of the turn cut short are gone in that frame
  // and never more than the two pages of one turn are drawn.
  const [turn, setTurn] = useState({ dir: 1, quick: false, run: 0 })
  const turnedAt = useRef(0)
  const last = kinds.length - 1
  // The opening (the timing table): when the card began to rise, and whether the title page is still on its first showing.
  const [rise, setRise] = useState(false)
  const roseAt = useRef(0)
  const firstShow = useRef(true)
  // A key pressed before the pages are read is kept, and taken the moment they are.
  const early = useRef<number | null>(null)
  const go = (to: number): void => {
    if (!kinds.length) return void (early.current = to)
    const next = Math.max(0, Math.min(last, to))
    if (next === at) return
    chime(next === last ? 'wrapped' : 'page')
    const now = performance.now()
    // A turn during the opening skips it: the title page goes in the same frame and the turned-to page comes in.
    const quick = now - turnedAt.current < TURN.quick * 1000 || (firstShow.current && now - roseAt.current < OPEN.rest * 1000)
    firstShow.current = false
    setTurn((was) => ({ dir: next > at ? 1 : -1, quick, run: was.run + (quick ? 1 : 0) }))
    turnedAt.current = now
    setAt(next)
  }
  useEffect(() => {
    if (!kinds.length || early.current === null) return
    const to = early.current
    early.current = null
    go(to)
  }, [kinds.length]) // eslint-disable-line react-hooks/exhaustive-deps
  // The card rises with its page: as soon as the facts are read, or after OPEN.wait at most.
  useEffect(() => {
    if (rise) return
    if (facts) return void setRise(true)
    const wait = setTimeout(() => setRise(true), OPEN.wait * 1000)
    return () => clearTimeout(wait)
  }, [facts, rise])
  if (rise && !roseAt.current) roseAt.current = performance.now()
  // How far into the opening the title page first shows: from the card's rising, never past the point its build starts.
  const shiftAt = useRef<number | null>(null)
  if (facts && rise && shiftAt.current === null) shiftAt.current = Math.min(OPEN.label, Math.max(0, (performance.now() - roseAt.current) / 1000))
  const shift = shiftAt.current ?? 0
  const openingNow = firstShow.current && at === 0 && turn.run === 0

  // The window behind settles back a touch while the pages are open, and comes forward again as they close.
  const behind = useRef<Animation | null>(null)
  useEffect(() => {
    const room = document.querySelector<HTMLElement>('[data-wrap-behind]')
    if (!room || still()) return
    behind.current = room.animate([{ transform: 'none' }, { transform: 'translateY(4px) scale(0.985)' }], { duration: 500, easing: EASING, fill: 'forwards' })
    return () => forward()
  }, [])
  const forward = (): void => {
    const was = behind.current
    behind.current = null
    if (!was) return
    was.updatePlaybackRate(1.6)
    was.reverse()
    was.onfinish = () => was.cancel()
  }
  const close = (): void => (forward(), onClose())
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if ((event.key === 'Enter' || event.key === ' ') && (event.target as HTMLElement | null)?.closest?.('button')) return
      if (event.key === 'Escape') close()
      else if (['ArrowRight', ' ', 'Enter', 'l', 'j', 'PageDown'].includes(event.key)) go(at + 1)
      else if (['ArrowLeft', 'h', 'k', 'PageUp'].includes(event.key)) go(at - 1)
      else if (event.key === 'Home') go(0)
      else if (event.key === 'End') go(last)
      else return
      event.preventDefault()
      event.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  // The page that shows, kept as a picture, to paste or to save: drawn off screen, without the controls round it.
  const card = useRef<HTMLDivElement>(null)
  const [keeping, setKeeping] = useState(false)
  const kind = kinds[at]
  const keep = async (save: boolean): Promise<void> => {
    if (!card.current || !facts || keeping) return
    setKeeping(true)
    const png = await pictureOfElement(card.current, '[data-wrap-controls]').catch(() => null)
    setKeeping(false)
    if (!png) return refuse('Could not make the picture', 'error')
    const name = `${titleOf(facts)}, ${LABEL[kind].toLowerCase()}.png`
    if (save) return void ((await window.api.savePicture(name, png)) && (chime('saved'), toast('Saved as a picture')))
    if (!(await window.api.copyPicture(png))) return refuse('Could not put the picture on the clipboard', 'error')
    chime('copy')
    toast('Copied as a picture: paste it anywhere')
  }

  // The first time, the foot says how to close: there is no close button, the dim round the page and Esc close it.
  const [hint] = useState(() => !localStorage.getItem(CLOSE_HINT))
  useEffect(() => () => localStorage.setItem(CLOSE_HINT, '1'), [])
  const downOnDim = useRef(false)
  const settings = useLive(haligtree.settings, null as Settings | null)
  const grain = settings?.frameGrain !== false
  // A page that has just come into view sets its pieces down one at a time; with Reduce motion it is simply there.
  const play = !still()
  const button = 'grid size-8 shrink-0 cursor-pointer place-items-center rounded-full transition-opacity hover:opacity-70 active:scale-[0.97] disabled:cursor-default disabled:opacity-25'
  const keepButton = 'h-8 cursor-pointer rounded-full px-3.5 text-[13px] font-medium whitespace-nowrap transition-opacity hover:opacity-80 active:scale-[0.97] disabled:cursor-default disabled:opacity-50'
  return (
    <motion.div role="dialog" aria-modal aria-label={facts ? titleOf(facts) : 'Wrapped'} data-wrap-story={id} data-wrap-card={kind ?? 'loading'} data-wrap-at={at}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.25 }}
      className="fixed inset-0 z-50 grid cursor-pointer place-items-center overflow-hidden [-webkit-app-region:no-drag]" style={{ background: STAGE.dim }}
      // Closed by a click that began and ended on the dim, never by a drag let go over it.
      onPointerDown={(event) => void (downOnDim.current = event.target === event.currentTarget)} onClick={(event) => event.target === event.currentTarget && downOnDim.current && close()}>
      <WrapBackdrop kind={kind ?? 'intro'} wash={WASH_OF[kind ?? 'intro']} dark={ink === PAGES.dark} />
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: STAGE.vignette }} />
      <motion.div ref={card} data-wrap-room data-wrap-page-card={kind ?? 'loading'} data-wrap-grain={grain ? '' : undefined}
        initial={still() ? { opacity: 0 } : { opacity: 0, scale: 0.965, y: 44 }} animate={rise ? { opacity: 1, scale: 1, y: 0 } : undefined} exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
        transition={still() ? { duration: 0.25 } : { type: 'spring', stiffness: 230, damping: 22, mass: 1.1, opacity: { duration: 0.18 } }}
        className="wrap-card @container relative flex cursor-default flex-col overflow-hidden"
        style={{ background: ink.tray, color: ink.ink, boxShadow: STAGE.shadow, perspective: '1400px', fontFamily: TYPE.serif, ...vars(ink), ...(grain ? {} : { '--wp-grain': 'none' }) } as CSSProperties}>
        {/* A click on the page does nothing: its drawings take their own clicks. Pages turn by ‹ › and the arrow keys. */}
        {/* One card: the page on top, its own rounded foot over the tray under it (as Dia's ask bar sits on its tray). */}
        <div data-wrap-page-area className={`relative z-[2] min-h-0 flex-1 overflow-hidden ${facts?.thin ? '' : 'rounded-b-[12px]'}`} style={{ background: ink.page, boxShadow: facts?.thin ? undefined : `0 1px 0 color-mix(in srgb, ${ink.ink} 10%, transparent), 0 6px 14px -8px rgb(0 0 0 / 0.28)` }}>
          {/* The next page comes up from under this one, the last pushes past: never a sideways slideshow. */}
          {/* With Reduce motion: the new page simply replaces the old, in the same frame. */}
          {facts && kind && !play && (
            <div key={`at${at}`} className="absolute inset-0" style={{ background: ink.page }}>
              <PageOf kind={kind} f={facts} play={false} lead={lead} bookName={shelf?.name ?? APP_NAME} />
            </div>
          )}
          <WrapPace.Provider value={TURN.pace}>
          <WrapRest.Provider value={openingNow ? OPEN.rest - shift : TURN.rest}>
          {play && <AnimatePresence key={turn.run} mode="popLayout" initial={turn.run > 0} custom={turn}>
            {facts && kind && (
              <motion.div key={at} data-wrap-turning className="absolute inset-0 origin-center" style={{ transformStyle: 'preserve-3d', background: ink.page }}
                initial={{ x: turn.dir > 0 ? '9%' : '-9%', boxShadow: '-24px 0 32px -26px rgb(0 0 0 / 0.55)' }}
                animate={{ x: '0%', boxShadow: '0 0 0 0 rgb(0 0 0 / 0)', transition: { type: 'spring', stiffness: 460, damping: 42, mass: 0.9 } }}
                custom={turn}
                variants={{ gone: (to: { dir: number }) => ({ x: to.dir > 0 ? '-3%' : '3%', opacity: 0, transition: { duration: 0.2, ease: EASE } }) }}
                exit="gone">
                <PageOf kind={kind} f={facts} play={play} lead={lead} bookName={shelf?.name ?? APP_NAME} opening={openingNow ? shift : undefined} />
              </motion.div>
            )}
          </AnimatePresence>}
          </WrapRest.Provider>
          </WrapPace.Provider>
        </div>
        {facts && !facts.thin && (
          <div data-wrap-foot className="relative z-[1] flex h-14 shrink-0 items-center px-[3.5%]" style={{ color: ink.ink }}>
            <div data-wrap-controls className="flex min-w-0 flex-1 items-center gap-2">
            <span data-wrap-brand={hint ? undefined : ''} data-wrap-close-hint={hint ? '' : undefined} className={`mr-2 whitespace-nowrap ${hint ? 'text-[12.5px] font-medium' : 'text-[11px] font-semibold tracking-[0.12em] uppercase'}`} style={{ color: hint ? ink.ink : ink.quiet, fontFamily: TYPE.label }}>{hint ? 'Esc or click outside to close' : APP_NAME}</span>
            <button type="button" aria-label="Previous page" disabled={at === 0} onClick={() => go(at - 1)} className={`${button} text-[18px]`}>‹</button>
            <span data-wrap-count aria-live="polite" aria-label={`${LABEL[kind]}, page ${num(at + 1)} of ${num(kinds.length)}`} className="min-w-[3.6em] text-center text-[13px] tabular-nums" style={{ color: ink.quiet }}>{num(at + 1)} / {num(kinds.length)}</span>
            <button type="button" aria-label="Next page" disabled={at === last} onClick={() => go(at + 1)} className={`${button} text-[18px]`}>›</button>
            <Thread at={at} of={kinds.length} play={play} ink={ink.ink} arrive={openingNow ? OPEN.gull - shift : undefined} />
            <WrapMusic page={kind} at={at} of={kinds.length} cue={openingNow ? { opening: true, start: Math.max(0, OPEN.land - shift), resolve: Math.max(0.1, OPEN.stamp - shift) } : { opening: false, start: 0.06, resolve: TURN.resolve }} />
            <span data-wrap-keep className="flex shrink-0 gap-2">
              <button type="button" data-wrap-copy disabled={keeping} onClick={() => void keep(false)} className={keepButton} style={{ boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${ink.ink} 30%, transparent)` }}>Copy as picture</button>
              <button type="button" data-wrap-save disabled={keeping} onClick={() => void keep(true)} className={keepButton} style={{ boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${ink.ink} 30%, transparent)` }}>Save as picture…</button>
            </span>
            </div>
            {/* Drawn only into a picture of the page (main.css shows it under [data-picture-shell]), where the controls are
                left out: the tray then carries the mark in its corner, so a page pasted anywhere says where it came from. */}
            <div data-wrap-mark aria-hidden className="ml-auto items-center gap-[7px]" style={{ color: ink.quiet }}>
              <img src={markLeaves} alt="" className="size-[15px] opacity-90" />
              <span className="text-[10.5px] font-semibold tracking-[0.2em] uppercase" style={{ fontFamily: TYPE.label }}>{APP_NAME}</span>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  )
}

/** Set once the pages have been closed the first time: the foot's "Esc or click outside to close" is not said again. */
const CLOSE_HINT = 'haligtree:wrap-close-hint'

/** Each page's one wash, as its drawing wears it: the light behind the card takes it as the page turns. */
const WASH_OF: Record<Kind, string> = {
  quiet: WASH.ochre, intro: WASH.ochre, lines: WASH.indigo, thought: WASH.ochre, reading: WASH.madder, themes: WASH.sap, words: WASH.sap,
  pictures: WASH.rose, journal: WASH.ochre, days: WASH.sienna, hours: WASH.indigo, well: WASH.sap, focus: WASH.sienna, sites: WASH.madder,
  plan: WASH.sienna, figures: WASH.sienna
}

/** The page's inks as CSS names, so the drawn pieces (wrap-art.tsx) take the page's own. */
const vars = (ink: PageInk): CSSProperties => ({ '--wp-page': ink.page, '--wp-ink': ink.ink, '--wp-quiet': ink.quiet, '--wp-rule': ink.rule, '--wp-red': ink.red, '--wp-blend': ink.blend, '--wp-grain': ink.grain, '--wp-grain-blend': ink.grainBlend, '--wp-grain-opacity': ink.grainOpacity } as CSSProperties)

/** "Your November, wrapped", "Your 2026, wrapped", "Your week, wrapped". */
const titleOf = (f: Facts): string => (f.period === 'week' ? 'Your week, wrapped' : `Your ${f.name}, wrapped`)

/** The title page's line against the span before, as the plain statement the model may say again. */
const opening = (f: Facts): WrapPage | null => {
  if (!f.captures && !f.before) return null
  const lean = !f.before ? 'up' : f.captures > f.before * 1.3 ? 'up' : f.captures < f.before * 0.77 ? 'down' : 'same'
  const said = { up: 'more than', down: 'less than', same: 'about as much as' }[lean]
  return { page: 'intro', says: `You caught ${said} last ${f.period}.`, lean, names: [], span: f.period === 'week' ? 'week' : 'month' }
}

const spanWord = (f: Facts): string => (f.period === 'week' ? 'this week' : `in ${f.name}`)
const dayFull = (day: string): string => dayjs(day).format('D MMMM')
const hourSaid = (hour: number): string => `${String(hour).padStart(2, '0')}:00`
const times = (n: number): string => (n === 1 ? 'once' : n === 2 ? 'twice' : `${num(n)} times`)
/** Words cut at a word to at most `most` letters, ending in an ellipsis when cut. */
const cut = (text: string, most: number): string => (text.length <= most ? text : `${text.slice(0, most).replace(/\s+\S*$/, '')}…`)

/** Lines fitted to a page: in order, while their letters fit the room (`room` letters), at most `most`. */
const fitted = <T extends { text: string }>(list: T[], room: number, most: number): T[] => {
  const out: T[] = []
  let used = 0
  for (const one of list) {
    if (out.length >= most || (out.length && used + one.text.length > room)) break
    out.push(one)
    used += one.text.length
  }
  return out
}

/** A small capital label over a piece of the page: what it is, never a number with nothing to say what it counts. */
function Label({ children, className = '' }: { children: ReactNode; className?: string }): React.JSX.Element {
  return <p className={`m-0 ${className}`} style={ROLE.label}>{children}</p>
}

/** A quiet line under a figure or a heading, saying what it counts. */
function Note({ children, className = '' }: { children: ReactNode; className?: string }): React.JSX.Element {
  return <p className={`m-0 text-pretty ${className}`} style={ROLE.small}>{children}</p>
}

/** A headline set a word at a time, each rising out of a soft blur onto its line; at rest, simply the words. */
function Words({ text, play, at }: { text: string; play: boolean; at: number }): React.JSX.Element {
  const pace = useContext(WrapPace)
  const words = text.split(' ')
  return (
    <>{words.map((word, i) => (
      <span key={i}>{i > 0 && ' '}<motion.span className="inline-block" initial={play ? { opacity: 0, y: '0.3em', filter: 'blur(5px)' } : false} animate={{ opacity: 1, y: '0em', filter: 'blur(0px)' }}
        transition={{ duration: 0.32, delay: (at + i * 0.12) * pace, ease: [0.23, 1, 0.32, 1] }}>{word}</motion.span></span>
    ))}</>
  )
}

/** The month typed onto the title page a letter at a time, a caret blinking after it a moment, then gone. */
function Typed({ text, play, at = 0.05, step = 0.04 }: { text: string; play: boolean; at?: number; step?: number }): React.JSX.Element {
  return (
    <>{[...text].map((one, i) => <motion.span key={i} initial={play ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: 0.01, delay: at + i * step }}>{one}</motion.span>)}
      {play && <motion.span aria-hidden className="ml-[0.04em] inline-block w-[0.06em] translate-y-[0.06em] align-baseline" style={{ height: '0.78em', background: 'var(--wp-red)' }}
        initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0, 1, 0] }} transition={{ duration: Math.max(0.9, text.length * step + 0.4), delay: at, times: [0, 0.05, 0.45, 0.6, 0.8, 1] }} />}</>
  )
}

/** A picture laid on the page: it tips in from a little above and turned, and settles on its own small tilt. */
function TipIn({ play, at, children, className }: { play: boolean; at: number; children: ReactNode; className?: string }): React.JSX.Element {
  return (
    <motion.div className={className} initial={play ? { opacity: 0, y: -14, rotate: -6, scale: 1.03 } : false} animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 22, delay: at, opacity: { duration: 0.2, delay: at } }}>{children}</motion.div>
  )
}

/** A page's headline: the point of the page, said in the display serif, and one quiet line under it. */
function Heading({ title, note, play, at = 0, lead = false }: { title: ReactNode; note?: ReactNode; play: boolean; at?: number; wash?: string; lead?: boolean }): React.JSX.Element {
  return (
    <div className="mb-[0.9em]">
      <h2 className="m-0 text-balance" style={lead ? ROLE.headLead : ROLE.head}>{typeof title === 'string' ? <Words text={title} play={play} at={at} /> : title}</h2>
      {note && <Arrive play={play} at={at + 0.5} rise={0}><Note className="mt-[0.45em]">{note}</Note></Arrive>}
    </div>
  )
}

/** Who said a line and where: the name as a label, the work in italic; each cut at a word, so it never runs off the page. */
function Said({ who, from, className = '' }: { who: string | null; from: string | null; className?: string }): React.JSX.Element | null {
  if (!who && !from) return null
  return (
    <p className={`m-0 mt-[0.5em] ${className}`} style={{ ...ROLE.small, fontSize: '0.8em' }}>
      {who && <span style={{ ...ROLE.label, fontSize: '0.82em' }}>{cut(who, 30)}</span>}{who && from ? ', ' : ''}{from && <i>{cut(from, 38)}</i>}
    </p>
  )
}

/**
 * One page: the paper's grain and the lamp's light across it, a running head (the span on the left, the page's name
 * on the right), and its words in two columns on a wide page, one under the other on a narrow one. One small ink
 * drawing with its one wash sits in the foot of the first column where the page has room.
 */
type SheetProps = {
  head: string; date: string; tab: string; play: boolean
  a: ReactNode; b?: ReactNode; drawing?: ReactNode; ratio?: string
  /** Squared paper or dotted. */
  grid?: 'quad' | 'dot'
  /** The date stamp is pressed on this many seconds in (the opening only); otherwise it is simply there. */
  thump?: number
}
function Sheet({ head, date, tab, a, b, drawing, ratio = '1.05fr 1fr', grid = 'dot', thump }: SheetProps): React.JSX.Element {
  const field = grid === 'quad'
    ? { backgroundImage: 'linear-gradient(color-mix(in srgb, var(--wp-ink) 8%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--wp-ink) 8%, transparent) 1px, transparent 1px)', backgroundSize: '16px 16px' }
    : { backgroundImage: 'radial-gradient(circle, color-mix(in srgb, var(--wp-ink) 16%, transparent) 0.85px, transparent 1px)', backgroundSize: '13px 13px' }
  // The ruling stays as it is in the margin and fades back where the words sit, so its lines never fight the text.
  const ruled = 'linear-gradient(90deg, black 0, black 9.5%, rgb(0 0 0 / 0.38) 14%, rgb(0 0 0 / 0.38) 100%)'
  return (
    <div data-wrap-sheet className="absolute inset-0 overflow-hidden">
      {/* The notebook page is the card itself, edge to edge: its own paper, squared or dotted, a red margin rule, the lamp across it. */}
      <div data-wrap-paper className="absolute inset-0 overflow-hidden text-[clamp(12px,1.55cqi,16.5px)]" style={{ background: 'var(--wp-page)' }}>
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ ...field, backgroundPosition: '10px 8px', opacity: 0.8, maskImage: ruled }} />
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: 'var(--wp-grain)', backgroundSize: '160px', mixBlendMode: 'var(--wp-grain-blend)' as 'multiply', opacity: 'calc(var(--wp-grain-opacity) * 0.6)' as unknown as number }} />
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse 70% 55% at 22% 12%, rgb(255 248 230 / 0.14), transparent 62%), radial-gradient(ellipse 90% 70% at 50% 115%, rgb(60 40 20 / 0.10), transparent 60%)' }} />
        <div aria-hidden className="absolute inset-y-0 left-[9.5%] w-px" style={{ background: 'color-mix(in srgb, var(--wp-red) 55%, transparent)' }} />
        {/* The section's name down the margin, as a notebook's tab is written. */}
        <p aria-hidden data-wrap-tab className="pointer-events-none absolute top-[10%] left-[3.2%] m-0 whitespace-nowrap" style={{ ...ROLE.tab, color: 'color-mix(in srgb, var(--wp-red) 70%, var(--wp-ink))', writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>{tab}</p>
        <div data-wrap-stage className="absolute top-[5.5%] right-[4%] bottom-[5%] left-[13%] flex flex-col">
          <div className="mb-[1.1em] flex items-start justify-between gap-4">
            <Label className="pt-[0.3em]">{head}</Label>
            <DateStamp label={dayjs(date).format('MMM D').toUpperCase()} color="var(--wp-red)" className="shrink-0" thump={thump} />
          </div>
          <div className="-mt-[1em] grid min-h-0 flex-1 gap-[2.2em] @2xl:grid-cols-[var(--wrap-cols)]" style={{ '--wrap-cols': ratio } as CSSProperties}>
            <div className="flex min-h-0 min-w-0 flex-col">
              {a}
              {drawing && b && <div className="mt-auto hidden pt-[1em] @2xl:block">{drawing}</div>}
            </div>
            {/* With nothing for the second column, the page's drawing has it, larger, so no half of the page stands empty. */}
            {b ? <div className="flex min-h-0 min-w-0 flex-col pt-[1em]">{b}</div> : drawing && <div data-wrap-drawing-alone className="hidden min-h-0 min-w-0 place-items-center @2xl:grid [&>[data-wrap-drawing]]:!w-[62%]">{drawing}</div>}
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * One of your pictures as the welcome's postcards are (memory-postcard.tsx): a print with a rounded paper border and
 * a two-layer shadow, and under the picture the card's back-side strip, its name written there in the hand, a small
 * stamp (a corner of the picture itself) at its right, franked with a postmark of the day it was kept.
 */
function Postcard({ picture, tilt, tall = false }: { picture: Picture; tilt: number; tall?: boolean }): React.JSX.Element {
  const paper = 'color-mix(in srgb, var(--wp-page) 80%, white)'
  return (
    <figure data-wrap-postcard className="relative m-0 rounded-[10px] p-[0.3em]"
      style={{ background: paper, rotate: `${tilt}deg`, boxShadow: '0 1px 2px rgb(0 0 0 / 0.18), 0 14px 30px -12px rgb(0 0 0 / 0.5)' }}>
      <div className="overflow-hidden rounded-[7px]" style={{ boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--wp-ink) 10%, transparent)' }}>
        <img src={picture.stored ?? picture.src} alt={picture.title} draggable={false} className={`block w-full object-cover ${tall ? 'aspect-[4/3.2]' : 'aspect-[3/2]'}`} />
        <div className="relative flex h-[2.5em] items-center pr-[6.6em] pl-[0.6em]" style={{ background: paper }}>
          {/* Cut to what the strip holds, in words: a caption never runs under the stamp. */}
          <figcaption className="min-w-0 truncate text-[1.05em] leading-none" style={{ ...ROLE.hand, color: 'var(--wp-ink)' }}>{cut(picture.title, tall ? 36 : 18)}</figcaption>
        </div>
      </div>
      <span aria-hidden data-wrap-postcard-stamp className="absolute right-[0.85em] bottom-[0.6em] block h-[2.5em] w-[2.05em] rotate-[4deg] bg-white p-[2px]"
        style={{ outline: '2px dotted white', outlineOffset: '-1px', boxShadow: '0 1px 3px rgb(0 0 0 / 0.3)' }}>
        <img src={picture.stored ?? picture.src} alt="" draggable={false} className="block size-full object-cover" style={{ objectPosition: '70% 30%' }} />
      </span>
      {picture.at && <Postmark at={picture.at} color="var(--wp-ink)" className="absolute right-[1.3em] bottom-[0.3em] h-[2.1em] w-auto" />}
    </figure>
  )
}

/** One of your pictures mounted on the page: a pale mat, a little tilt, a soft shadow under it, its note's name under it. */
function Mounted({ picture, tilt, tall = false }: { picture: Picture; tilt: number; tall?: boolean }): React.JSX.Element {
  return (
    <figure data-wrap-tipped className="m-0 p-[0.35em] pb-[0.5em]" style={{ background: 'color-mix(in srgb, var(--wp-page) 80%, white)', boxShadow: '0 1px 0 rgb(0 0 0 / 0.08), 0 12px 24px -10px rgb(0 0 0 / 0.5)', rotate: `${tilt}deg` }}>
      <img src={picture.stored ?? picture.src} alt={picture.title} draggable={false} className={`block w-full object-cover ${tall ? 'aspect-[4/3.4]' : 'aspect-[3/2]'}`} />
      {/* Cut to what the mat holds, in words: a caption never runs past the picture (a clipped line still reaches past it). */}
      <figcaption className="mt-[0.35em] overflow-hidden whitespace-nowrap" style={{ ...ROLE.small, fontSize: '0.74em' }}>{cut(picture.title, tall ? 56 : 30)}</figcaption>
    </figure>
  )
}

/**
 * The one thing that goes through every page: a small ink bird on a fine horizon in the page's foot, flying to where
 * this page sits in the run as the page turns, wings beating once as it goes. By key or with Reduce motion it is
 * simply there.
 */
function Thread({ at, of, play, ink: color, arrive }: { at: number; of: number; play: boolean; ink: string; /** Flying in along the line, this many seconds in (the opening). */ arrive?: number }): React.JSX.Element {
  const [flying] = useState(() => play && arrive !== undefined)
  const to = of > 1 ? at / (of - 1) : 0
  return (
    <span aria-hidden data-wrap-thread className="relative mx-3 h-6 min-w-0 flex-1">
      <svg viewBox="0 0 200 6" preserveAspectRatio="none" className="absolute inset-x-0 top-1/2 h-[6px] w-full overflow-visible">
        <path d="M0 3 C 40 2.2, 90 3.8, 140 2.8 S 190 3.2, 200 3" fill="none" style={{ stroke: color }} strokeWidth="0.9" vectorEffect="non-scaling-stroke" opacity={0.35} />
      </svg>
      <motion.span className="absolute top-0 block h-full w-0" initial={false} animate={{ left: `${to * 100}%` }} transition={play ? { type: 'spring', stiffness: 170, damping: 24 } : { duration: 0 }}>
        <motion.span className="absolute inset-0 block" initial={flying ? { x: -72, y: -5, opacity: 0 } : false} animate={{ x: 0, y: 0, opacity: 1 }}
          transition={{ x: { duration: OPEN.gullLands - OPEN.gull, delay: arrive, ease: [0.22, 1, 0.36, 1] }, y: { duration: OPEN.gullLands - OPEN.gull, delay: arrive, ease: [0.4, 0, 0.2, 1] }, opacity: { duration: 0.15, delay: arrive } }}>
          <Gull beat={at} play={play} color={color} arriving={flying} />
        </motion.span>
      </motion.span>
    </span>
  )
}

/** A drawing for a page's foot, in the page's own ink. */
const ink = (kind: DrawingKind, wash: string, play: boolean, className: string, at = 0.6): React.JSX.Element => <Drawing kind={kind} wash={wash} play={play} at={at} ink="currentColor" className={className} live />

/** One page of the story. */
function PageOf({ kind, f, play, lead, bookName, opening }: { kind: Kind; f: Facts; play: boolean; lead: string | null; bookName: string; /** The title page's first showing, as the pages open: how far into the opening it shows (the timing table). */ opening?: number }): React.JSX.Element {
  const b = f.book
  const head = f.period === 'week' ? `Week of ${dayjs(f.from).format('D MMMM')}` : f.period === 'year' ? f.name : dayjs(f.from).format('MMMM YYYY')
  // The postmark's day: the span's last, or today while it still runs.
  const date = dayKey() < f.to ? dayKey() : f.to
  const tab = kind === 'intro' ? (f.period === 'month' ? dayjs(f.from).format('MMMM') : f.period === 'year' ? f.name : 'Week') : TAB[kind]
  const sheet = (props: Omit<SheetProps, 'head' | 'date' | 'tab' | 'play'>): React.JSX.Element => <Sheet head={head} date={date} tab={tab} play={play} {...props} />
  switch (kind) {
    case 'quiet': {
      const now = dayKey() <= f.to
      const there = [
        f.captures > 0 && `${plural(f.captures, 'thing')} caught`,
        b.kept > 0 && `${plural(b.kept, 'gem')} kept`,
        b.journal.days > 0 && `${plural(b.journal.days, 'day')} in the journal`,
        b.pages > 0 && `${plural(b.pages, 'page')} begun`
      ].filter((one): one is string => !!one)
      return sheet({
        a: <>
          <Arrive play={play} at={0.1}><h2 data-wrap-quiet-head className="m-0 text-balance" style={ROLE.headLead}>{f.period === 'week' ? (now ? 'Not much to wrap yet this week' : `Not much to wrap for ${f.name}`) : `Not much to wrap in ${f.name}${now ? ' yet' : ''}`}</h2></Arrive>
          {there.length > 0 && <Arrive play={play} at={0.3} className="mt-[1em]"><ul data-wrap-quiet-has className="m-0 list-none space-y-[0.2em] p-0" style={ROLE.lead}>{there.map((line) => <li key={line}>{line}</li>)}</ul></Arrive>}
          <Arrive play={play} at={0.5} className="mt-[1.2em]"><Note>Once a few more things are caught, kept or written in the journal, these pages fill with your own lines.</Note></Arrive>
        </>,
        b: <div className="my-auto">{ink('horizon', WASH.ochre, play, 'w-full', 0.3)}</div>
      })
    }
    case 'intro': {
      const held: [number, string][] = ([
        [f.captures, f.captures === 1 ? 'thing caught' : 'things caught'],
        [b.quotes, b.quotes === 1 ? 'line kept' : 'lines kept'],
        [b.kept, b.kept === 1 ? 'gem kept' : 'gems kept'],
        [b.journal.days, b.journal.days === 1 ? 'day in the journal' : 'days in the journal']
      ] as [number, string][]).filter(([n]) => n > 0)
      const big = f.period === 'year' ? f.name : f.period === 'month' ? dayjs(f.from).format('MMMM') : 'A week'
      const small = f.period === 'year' ? `1 January to ${dayjs(f.days >= 365 ? f.to : dayKey()).format('D MMMM')}` : f.period === 'month' ? `1 to ${dayjs(f.days < dayjs(f.to).date() ? dayKey() : f.to).format('D MMMM YYYY')}` : `${dayjs(f.from).format('D')} to ${dayjs(f.to).format('D MMMM YYYY')}`
      // As the pages open: the opening's own times (OPEN), less how far in it already is; turned back to later: the
      // page's written times, run at a turn's pace.
      const open = play && opening !== undefined
      const o = (when: number): number => Math.max(0, when - (opening ?? 0))
      const t = (when: number, turned: number): number => (open ? o(when) : turned)
      const page = sheet({
        ratio: '1.1fr 1fr',
        thump: open ? o(OPEN.stamp) : undefined,
        a: <>
          <Arrive play={play} at={t(OPEN.label, 0.05)} rise={0}><Label>{bookName}, wrapped</Label></Arrive>
          <div className="mt-[0.5em]">
            <h1 className="m-0 text-balance" style={ROLE.hero}><Typed text={big} play={play} at={open ? o(OPEN.month) : 0.05} step={open ? OPEN.letter : 0.03} /></h1>
            <Arrive play={play} at={t(OPEN.dates, 0.3)} rise={6}><p className="m-0 mt-[0.5em]" style={{ ...ROLE.lead, color: 'var(--wp-quiet)' }}>{small}</p></Arrive>
          </div>
          {/* A wider gap, as a title page leaves, before the line under it: space, not a rule. */}
          {lead && <Arrive play={play} at={t(OPEN.lead, 0.5)} className="mt-[2.2em]"><p data-wrap-lead className="m-0 text-pretty" style={ROLE.lead}>{lead}</p></Arrive>}
        </>,
        b: <div className="my-auto">
          {/* One of your own pictures from the span, mounted on the page; with none, the low sun drawn in ink. */}
          {f.pictures[0]
            ? <TipIn play={play} at={open ? o(OPEN.picture) : 0.3 * TURN.pace} className="mb-[1.6em] ml-auto w-[78%]"><Mounted picture={f.pictures[0]} tilt={2.2} /></TipIn>
            // Drawn quicker as the pages open, so the sun is down by the time the page rests.
            : <WrapPace.Provider value={open ? 0.38 : TURN.pace}>{ink('horizon', WASH.ochre, play, 'mb-[1.6em] w-full', open ? o(OPEN.picture) / 0.38 : 0.4)}</WrapPace.Provider>}
          {/* The first figure leads, a step under the span's name; the rest step down under it, smaller and quieter. */}
          <ul data-wrap-held className="m-0 list-none p-0">
            {held.map(([n, said], i) => (
              <Arrive key={said} play={play} at={i === 0 ? t(OPEN.figure, 0.7) : t(OPEN.rows[Math.min(i - 1, 2)], 0.7 + i * 0.12)} className={i === 0 ? 'mb-[0.7em]' : 'mt-[0.3em]'}>
                {i === 0
                  ? <li data-wrap-held-lead className="flex items-baseline gap-[0.45em]"><span className="tabular-nums" style={ROLE.headLead}><Roll n={n} play={play} at={t(OPEN.figure, 0.7)} takes={open ? OPEN.roll : undefined} /></span><span style={ROLE.lead}>{said}</span></li>
                  : <li className="flex items-baseline gap-[0.45em]" style={{ color: 'var(--wp-quiet)' }}><span className="min-w-[1.5em] tabular-nums" style={ROLE.figure}>{num(n)}</span><span style={ROLE.body}>{said}</span></li>}
              </Arrive>
            ))}
          </ul>
        </div>
      })
      // The opening's times are set in seconds as they are: a pace of 1.
      return open ? <WrapPace.Provider value={1}>{page}</WrapPace.Provider> : page
    }
    case 'lines': {
      const [first, ...rest] = b.lines
      const more = fitted(rest, 240, 2)
      return sheet({
        grid: 'quad',
        a: <>
          <Heading title="Lines you will want again" play={play} wash={WASH.indigo} />
          <Arrive play={play} at={0.9} rise={0} className="text-pretty" style={{ ...ROLE.body, lineHeight: 1.55, color: 'var(--wp-quiet)' }}>
            <DropCap letter="Y" play={play} at={0.9} />
            ou kept {plural(b.quotes, 'line')} {spanWord(f)}{b.hands > 1 ? `, in ${num(b.hands)} voices besides your own` : ''}. Copied out again here, the {b.lines.length > 1 ? 'ones' : 'one'} most worth carrying.
          </Arrive>
          {/* The kept line is the page's hero, stepped down as it grows long so it and who said it stay on the page. */}
          <div className="mt-[1.2em]">
            <Hand text={first.text} play={play} at={0.3} className={`${first.text.length > 180 ? 'text-[1.35em]' : first.text.length > 110 ? 'text-[1.6em]' : 'text-[2.05em]'} leading-[1.22] text-pretty`} />
            <Arrive play={play} at={1.1} rise={0}><Said who={first.who} from={first.from} /></Arrive>
          </div>
        </>,
        drawing: ink('quill', WASH.indigo, play, 'w-[22%]', 1),
        b: more.length ? <div className="my-auto">
          {more.map((one, i) => (
            <div key={one.id} className={i ? 'mt-[2em]' : ''}>
              <Arrive play={play} at={1.3 + i * 0.2} rise={0}>
                <p data-wrap-hand aria-label={one.text} className="m-0 text-[1.15em] leading-[1.3] text-pretty" style={{ ...ROLE.hand, color: 'var(--wp-quiet)' }}>{cut(one.text, 150)}</p>
                <Said who={one.who} from={one.from} />
              </Arrive>
            </div>
          ))}
        </div> : undefined
      })
    }
    case 'thought': {
      const t = b.thought!
      return sheet({
        a: <>
          <Heading title="A passage, and what you made of it" play={play} wash={WASH.ochre} />
          <Arrive play={play} at={0.25}>
            <Label>The passage</Label>
            {/* The opening mark hangs in the margin beside the first line, so the passage starts flush and reads as one quote. */}
            <p data-wrap-passage className="relative m-0 mt-[0.6em] text-pretty" style={{ ...ROLE.body, lineHeight: 1.5 }}>
              <span aria-hidden data-wrap-hang className="absolute top-[-0.14em] right-full mr-[0.12em] select-none" style={{ fontFamily: TYPE.display, fontSize: '2.6em', lineHeight: 1, color: WASH.ochre }}>“</span>
              {quoted(t.passage, 300).replace(/^“|”$/g, '')}
            </p>
            <Said who={t.who} from={t.from} className="mt-[0.7em]" />
          </Arrive>
        </>,
        drawing: ink('lamp', WASH.ochre, play, 'w-[34%]', 1),
        b: <div className="my-auto">
          <Arrive play={play} at={0.6}><Label>Your note, {dayFull(t.at)}</Label></Arrive>
          <div className="relative mt-[1em] pl-[1.4em]">
            <svg aria-hidden viewBox="0 0 40 120" preserveAspectRatio="none" className="absolute top-0 left-0 h-full w-[0.9em]">
              <motion.path d="M34 4 C 12 10, 22 52, 4 60 C 22 68, 12 110, 34 116" fill="none" style={{ stroke: WASH.ochre }} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke"
                initial={play ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={{ duration: 0.35, delay: 0.7 * TURN.pace, ease: [0.45, 0, 0.25, 1] }} />
            </svg>
            <Hand text={t.text} play={play} at={0.3} className="text-[2em] leading-[1.22] text-pretty" />
          </div>
          {b.margins > 1 && <Arrive play={play} at={1.8} className="mt-[1.4em]"><Note>One of {plural(b.margins, 'note')} you wrote beside a passage {spanWord(f)}.</Note></Arrive>}
        </div>
      })
    }
    case 'reading': {
      const { total, finished, left } = f.reads
      return sheet({
        grid: 'quad',
        a: <>
          <Heading lead title="Where your lines came from" note={b.sources.length ? 'Each work you kept lines from, and how many.' : undefined} play={play} wash={WASH.madder} />
          {b.sources.length > 0 && <ol data-wrap-sources className="m-0 list-none p-0 text-[1em] leading-[1.4]">
            {b.sources.slice(0, 5).map((one, i) => (
              <Arrive key={one.title} play={play} at={0.25 + i * 0.12} className="mb-[0.55em] pl-[1.4em] -indent-[1.4em]">
                <li><i>{cut(one.title, 44)}</i>{one.by ? <>, {cut(one.by, 26)}</> : null}<span style={{ color: 'var(--wp-quiet)' }}>. {plural(one.n, 'line')} kept.</span></li>
              </Arrive>
            ))}
          </ol>}
        </>,
        drawing: ink('books', WASH.madder, play, 'w-[34%]', 0.9),
        b: (b.finished.length > 0 || total > 0) ? <div className="my-auto space-y-[1.6em]">
          {b.finished.length > 0 && <Arrive play={play} at={0.6}>
            <Label>Books finished {spanWord(f)}</Label>
            {b.finished.slice(0, 3).map((one) => <p key={one.title} className="m-0 mt-[0.4em] text-[1.05em]"><i>{cut(one.title, 48)}</i>{one.by ? <span style={{ color: 'var(--wp-quiet)' }}>, {cut(one.by, 26)}</span> : null}</p>)}
          </Arrive>}
          {total > 0 && <Arrive play={play} at={0.8}>
            <Label>Articles in the reader</Label>
            <p className="m-0 mt-[0.4em] text-[1.05em] leading-[1.4]">You finished {num(finished)} of the {plural(total, 'article')} you opened.</p>
            {left.slice(0, 3).map((one, i) => (
              <p key={one.title + i} className="m-0 mt-[0.35em] flex items-baseline gap-[0.6em] text-[0.92em]"><span className="min-w-0 flex-1 italic">{cut(one.title, 36)}</span><span className="shrink-0 tabular-nums" style={{ color: 'var(--wp-quiet)' }}>{one.minutes < 1 ? 'under a minute' : `${num(one.minutes)} min`} of {num(Math.max(1, one.needs))} read</span></p>
            ))}
            <Note className="mt-[0.6em]">Finished: read to its end, with at least half its reading time spent.</Note>
          </Arrive>}
        </div> : undefined
      })
    }
    case 'themes':
      return sheet({
        ratio: '0.8fr 1.2fr',
        grid: 'quad',
        a: <Heading lead title="What you kept coming back to" note="An index of your tags, and how many notes and gems carried each." play={play} wash={WASH.sap} />,
        drawing: ink('sprig', WASH.sap, play, 'w-[60%]', 0.8),
        b: <ul data-wrap-index className="m-0 my-auto list-none columns-2 gap-x-[1.8em] p-0 text-[1em] leading-[1.75]">
          {b.themes.map((one, i) => (
            <Arrive key={one.name} play={play} at={0.2 + i * 0.06} className="break-inside-avoid">
              <li className="flex items-baseline gap-[0.3em]"><span className="min-w-0 whitespace-nowrap">{cut(one.name, 16)}</span><span aria-hidden className="mb-[0.25em] min-w-[0.6em] flex-1 border-b border-dotted" style={{ borderColor: 'var(--wp-rule)' }} /><span className="shrink-0 tabular-nums" style={{ color: 'var(--wp-quiet)' }}>{num(one.n)}</span></li>
            </Arrive>
          ))}
        </ul>
      })
    case 'words':
      return sheet({
        ratio: '0.85fr 1.15fr',
        a: <>
          <Heading title="The words you reach for" note={<>Each word set by how often you wrote it: “{b.used[0].word}” most, {times(b.used[0].n)}{b.used[1] ? <>; “{b.used[1].word}”, {times(b.used[1].n)}</> : null}. Common words like “the” and “with” left out.</>} play={play} wash={WASH.sap} />
          {b.longest && <Arrive play={play} at={1} className="mt-[1em]">
            <Label>The longest thing you wrote</Label>
            <p className="m-0 mt-[0.35em] text-pretty" style={ROLE.lead}>{quoted(b.longest.title, 80)}</p>
            <p className="m-0 mt-[0.15em]" style={ROLE.small}>{plural(b.longest.words, 'word')}</p>
          </Arrive>}
        </>,
        b: <Specimen words={b.used} wash={WASH.sap} play={play} at={0.2} />
      })
    case 'pictures': {
      const n = f.pictures.length
      const tilt = [-2.2, 1.6, -1.2, 2.4]
      return sheet({
        ratio: '0.75fr 1.25fr',
        grid: 'quad',
        a: <Heading title="What you saw" note={`${n === 1 ? 'A picture' : `${num(n)} of the pictures`} you kept ${spanWord(f)}: photos and paintings, never a screenshot.`} play={play} wash={WASH.rose} />,
        // A little pile of postcards, dealt in one at a time from the right, each overlapping the last a little.
        b: <div data-wrap-prints className={`my-auto grid ${n > 1 ? 'grid-cols-2 gap-x-[0.2em] gap-y-0 px-[0.6em]' : 'px-[8%]'}`}>
          {f.pictures.map((one, i) => (
            <motion.div key={one.id} className="relative" style={{ zIndex: i + 1, marginTop: i >= 2 ? '-0.25em' : 0, marginLeft: i % 2 ? '-1.2em' : 0, top: i % 2 ? '0.9em' : 0 }}
              initial={play ? { opacity: 0, x: 90, y: -30, rotate: 12 } : false} animate={{ opacity: 1, x: 0, y: 0, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26, mass: 0.9, delay: DEAL[i] ?? DEAL[3], opacity: { duration: 0.12, delay: DEAL[i] ?? DEAL[3] } }}>
              <Postcard picture={one} tilt={tilt[i]} tall={n <= 2} />
            </motion.div>
          ))}
        </div>
      })
    }
    case 'journal': {
      const j = b.journal
      return sheet({
        a: <>
          <Heading title="The journal, first line to last" play={play} wash={WASH.ochre} />
          <Arrive play={play} at={0.9} rise={0} className="text-pretty" style={{ ...ROLE.body, lineHeight: 1.55, color: 'var(--wp-quiet)' }}>
            <DropCap letter="Y" play={play} at={0.9} />
            ou wrote in your journal on {plural(j.days, 'day')} {spanWord(f)}.{j.run.n >= 2 ? ` The longest run was ${num(j.run.n)} days in a row, ${dayFull(j.run.from)} to ${dayFull(j.run.to)}.` : ''}{j.word ? ` The word that came up most was “${j.word.word}”, ${times(j.word.n)}.` : ''}
          </Arrive>
          <JournalDays f={f} wash={WASH.ochre} play={play} at={0.6} />
        </>,
        drawing: ink('horizon', WASH.ochre, play, 'w-[70%]', 0.9),
        b: <div className="my-auto space-y-[1.8em]">
          {j.first && <div>
            <Arrive play={play} at={0.5}><Label>{j.last ? 'The first line' : 'Its one day'}, {dayFull(j.first.day)}</Label></Arrive>
            <Hand text={cut(j.first.line, 110)} play={play} at={0.3} className="mt-[0.4em] text-[1.9em] leading-[1.22] text-pretty" />
          </div>}
          {j.last && <div>
            <Arrive play={play} at={1.1}><Label>The last, {dayFull(j.last.day)}</Label></Arrive>
            <Hand text={cut(j.last.line, 110)} play={play} at={1.2} className="mt-[0.4em] text-[1.2em] leading-[1.25] text-pretty" style={{ color: 'var(--wp-quiet)' }} />
          </div>}
        </div>
      })
    }
    case 'days':
      return sheet({
        ratio: '0.9fr 1.1fr',
        a: <>
          <Heading title={b.wroteOn.length * 2 > f.days ? 'You wrote on most days' : 'The days you wrote'} play={play} wash={WASH.sienna} />
          <Arrive play={play} at={0.2}>
            <p className="m-0"><span className="block tabular-nums" style={ROLE.big}><Roll n={b.wroteOn.length} play={play} at={0.3} /></span>
            <span className="mt-[0.4em] block text-pretty" style={ROLE.small}>days you wrote something on, a note, a gem, a page or the journal, of the {plural(f.days, 'day')} {f.period === 'year' ? 'of the year so far' : f.days < dayjs(f.to).diff(dayjs(f.from), 'day') + 1 ? 'so far' : `${f.period === 'week' ? 'in the week' : `in ${f.name}`}`}.</span></p>
          </Arrive>
          {b.streak.n >= 2 && <Arrive play={play} at={0.5} className="mt-[1.2em]">
            <Label>Your longest run</Label>
            <p className="m-0 mt-[0.3em]" style={ROLE.lead}>{num(b.streak.n)} days in a row, {dayFull(b.streak.from)} to {dayFull(b.streak.to)}.</p>
            <Note className="mt-[0.2em]">Not a streak to keep: just how it went.</Note>
          </Arrive>}
        </>,
        b: <Almanac f={f} wash={WASH.sienna} play={play} at={0.2} />
      })
    case 'hours': {
      const hour = f.hour ?? 0
      const bands = [['Morning', 5, 12], ['Afternoon', 12, 17], ['Evening', 17, 22], ['Night', 22, 29]] as const
      const most = Math.max(1, ...bands.map(([, from, to]) => sumHours(f.hours, from, to)))
      return sheet({
        a: <>
          <Heading title={`Your ideas came in the ${hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 17 ? 'afternoon' : hour >= 17 && hour < 22 ? 'evening' : 'night'}`} play={play} wash={WASH.indigo} />
          <Arrive play={play} at={0.2}>
            <p className="m-0"><span className="block tabular-nums" style={ROLE.big}>{hourSaid(hour)}</span>
              <span className="mt-[0.4em] block text-pretty" style={ROLE.small}>{num(f.hours[hour])} of the {plural(f.captures, 'thing')} you caught came in that hour, more than in any other. A good time to keep free for thinking.</span></p>
          </Arrive>
        </>,
        drawing: ink('lamp', WASH.indigo, play, 'w-[34%]', 0.8),
        b: <div data-wrap-hours className="my-auto space-y-[0.9em]">
          <Label>Things caught, by time of day</Label>
          {bands.map(([name, from, to], i) => {
            const n = sumHours(f.hours, from, to)
            const lit = (hour >= from && hour < to) || (name === 'Night' && hour < 5)
            return (
              <Arrive key={name} play={play} at={0.4 + i * 0.1}>
                <p className="m-0 flex items-baseline justify-between gap-[1em] text-[1.05em]"><span style={lit ? { color: 'var(--wp-red)' } : undefined}>{name}{lit ? `, around ${hourSaid(hour)}` : ''}</span><span className="tabular-nums" style={{ color: 'var(--wp-quiet)' }}>{plural(n, 'thing')}</span></p>
                <span aria-hidden className="mt-[0.3em] block h-[2px]" style={{ width: `${Math.max(2, (n / most) * 100)}%`, background: lit ? WASH.indigo : 'var(--wp-rule)' }} />
              </Arrive>
            )
          })}
        </div>
      })
    }
    case 'well': {
      const lines = f.well.slice(0, 6)
      const [a, c] = [lines.slice(0, 3), lines.slice(3)]
      const list = (rows: string[], from: number): React.JSX.Element => (
        <div className="flex flex-col gap-[0.9em]">
          {rows.map((line, i) => <Hand key={line} text={quoted(line, 140).replace(/^“|”$/g, '')} play={play} at={from + i ? 1 + (from + i) * 0.15 : 0.3} className={`${from + i ? 'text-[1.15em]' : 'text-[1.75em]'} leading-[1.25] text-pretty`} style={from + i ? { color: 'var(--wp-quiet)' } : undefined} />)}
        </div>
      )
      return sheet({
        a: <><Heading title="What went well" note={`From your weekly notes ${spanWord(f)}, in your words.`} play={play} wash={WASH.sap} />{list(a, 0)}</>,
        b: c.length ? <div className="my-auto">{list(c, 3)}</div> : <div className="my-auto">{ink('sprig', WASH.sap, play, 'w-[70%]', 0.8)}</div>
      })
    }
    case 'focus':
      return sheet({
        a: <>
          <Heading title="Where your focus went" play={play} wash={WASH.sienna} />
          <Arrive play={play} at={0.2}>
            <p className="m-0"><span className="block" style={ROLE.big}>{howLong(f.minutes)}</span>
              <span className="mt-[0.4em] block" style={ROLE.small}>of focus {spanWord(f)}, over {plural(f.sessions, 'session')}.</span></p>
          </Arrive>
        </>,
        drawing: ink('hourglass', WASH.sienna, play, 'w-[20%]', 0.8),
        b: f.focusTasks.length ? <div className="my-auto space-y-[0.6em]">
          <Label>Where it went</Label>
          {f.focusTasks.map((one, i) => (
            <Arrive key={one.name} play={play} at={0.4 + i * 0.1}><p className="m-0 flex items-baseline gap-[1em] text-[1.05em]"><span className="min-w-0 flex-1">{cut(one.name, 48)}</span><span className="shrink-0 tabular-nums" style={{ color: 'var(--wp-quiet)' }}>{howLong(one.minutes)}</span></p></Arrive>
          ))}
        </div> : undefined
      })
    case 'sites': {
      const [first] = f.sites
      const total = f.sites.reduce((n, one) => n + one.count, 0)
      return sheet({
        a: <>
          <Heading lead title={<>Kept you off <span className="break-all">{first.site}</span> {timesSaid(first.count)}</>} note={`Sent away ${plural(total, 'time')} in all while you focused ${spanWord(f)}.`} play={play} wash={WASH.madder} />
        </>,
        b: <div className="my-auto space-y-[0.6em]">
          <Label>Sites it sent away</Label>
          {f.sites.slice(0, 6).map((one, i) => (
            <Arrive key={one.site} play={play} at={0.3 + i * 0.1}><p className="m-0 flex items-baseline gap-[1em] text-[1.05em]"><span className="min-w-0 flex-1 break-all">{cut(one.site, 40)}</span><span className="shrink-0 tabular-nums" style={{ color: 'var(--wp-quiet)' }}>{timesSaid(one.count)}</span></p></Arrive>
          ))}
        </div>
      })
    }
    case 'plan': {
      const rows = [...f.planRows].sort((a, c) => Math.abs(c.did - c.planned) - Math.abs(a.did - a.planned)).slice(0, 5)
      return sheet({
        a: <Heading lead title={<>You planned {howLong(f.planned)}{f.did ? <> and did {howLong(f.did)}</> : null}</>} note={`On ${plural(f.planRows.length, 'task')} with a time planned and a date ${spanWord(f)}.`} play={play} wash={WASH.sienna} />,
        b: <div className="my-auto space-y-[0.6em]">
          <Label>Planned, and done</Label>
          {rows.map((row, i) => (
            <Arrive key={row.name + i} play={play} at={0.3 + i * 0.1}><p className="m-0 flex items-baseline gap-[1em] text-[1.05em]"><span className="min-w-0 flex-1">{cut(row.name, 48)}</span><span className="shrink-0 tabular-nums" style={{ color: 'var(--wp-quiet)' }}>{row.did ? `${howLong(row.did)} of ${howLong(row.planned)}` : `${howLong(row.planned)} planned, none done`}</span></p></Arrive>
          ))}
        </div>
      })
    }
    case 'figures': {
      const rows: [string, ReactNode, string?][] = [
        ['Words you wrote', <Roll key="w" n={b.words} play={play} at={0.3} />, 'your own, quotes left out'],
        ['Days you wrote on', <>{num(b.wroteOn.length)} <span style={{ color: 'var(--wp-quiet)' }}>of {num(f.days)}</span></>],
        ...(b.streak.n >= 2 ? [['Longest run of days', `${num(b.streak.n)} days`, `${dayFull(b.streak.from)} to ${dayFull(b.streak.to)}`] as [string, ReactNode, string]] : []),
        ...(b.hour ? [['Busiest hour', hourSaid(b.hour.hour), `${plural(b.hour.n, 'thing')} written then`] as [string, ReactNode, string]] : []),
        ['Things caught', num(f.captures)],
        ['Gems kept', num(b.kept)],
        ...(b.quotes ? [['Lines kept', num(b.quotes), b.hands > 1 ? `in ${num(b.hands)} voices` : undefined] as [string, ReactNode, string?]] : []),
        ...(b.pages ? [['Pages begun', num(b.pages)] as [string, ReactNode]] : []),
        ...(f.minutes >= 1 ? [['Focus', howLong(f.minutes), `over ${plural(f.sessions, 'session')}`] as [string, ReactNode, string]] : [])
      ]
      const line = b.lines[0] ?? (b.journal.last ? { text: b.journal.last.line, who: null, from: `your journal, ${dayFull(b.journal.last.day)}` } : null)
      return sheet({
        grid: 'quad',
        a: <>
          <Heading title={`${f.period === 'week' ? 'The week' : f.name} in figures`} play={play} wash={WASH.sienna} />
          <table data-wrap-figures className="w-full border-collapse text-[0.98em]">
            <tbody>
              {rows.slice(0, 8).map(([label, value, note], i) => (
                <motion.tr key={label} className="border-b" initial={play ? { opacity: 0, y: -6 } : false} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 36, delay: (0.2 + i * 0.08) * TURN.pace }}
                  style={{ borderColor: 'color-mix(in srgb, var(--wp-rule) 45%, transparent)' }}>
                  <td className="py-[0.3em] pr-[0.6em] align-baseline">{label}{note && <span className="block" style={{ ...ROLE.small, fontSize: '0.8em', lineHeight: 1.3 }}>{note}</span>}</td>
                  <td className="py-[0.3em] text-right align-baseline whitespace-nowrap tabular-nums" style={{ ...ROLE.figure, fontSize: '1.35em' }}>{value}</td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </>,
        b: <div className="my-auto text-center">
          {line ? <>
            <Arrive play={play} at={0.6}><Label>The line of {f.period === 'week' ? 'the week' : f.name}</Label></Arrive>
            <Hand text={line.text} play={play} at={1.1} className="mt-[0.8em] text-[1.3em] leading-[1.25] text-balance" style={{ color: 'var(--wp-quiet)' }} />
            <Arrive play={play} at={1.6}><Said who={line.who} from={line.from} /></Arrive>
          </> : ink('hourglass', WASH.sienna, play, 'mx-auto w-[30%]', 0.6)}
          <Arrive play={play} at={line ? 2 : 0.9} className="mt-[1.8em]">
            <Flourish className="mx-auto" />
            <p className="m-0 mt-[0.7em] text-balance" style={{ ...ROLE.head, fontSize: '1.7em', color: 'var(--wp-quiet)' }}>That was {f.period === 'week' ? 'the week' : f.name}, kept as you wrote it.</p>
          </Arrive>
        </div>
      })
    }
  }
}

const sumHours = (hours: number[], from: number, to: number): number => {
  let n = 0
  for (let h = from; h < to; h++) n += hours[h % 24] ?? 0
  return n
}

/**
 * The days written, as an almanac prints a month: a grid of the span's days, each day written on ringed in the wash,
 * the longest run underlined, and a key saying what each mark means. A year is twelve small months of squares.
 */
function Almanac({ f, wash, play, at }: { f: Facts; wash: string; play: boolean; at: number }): React.JSX.Element {
  const b = f.book
  const wrote = new Set(b.wroteOn)
  const inRun = (day: string): boolean => b.streak.n >= 2 && day >= b.streak.from && day <= b.streak.to
  const inSpan = (day: string): boolean => day >= f.from && day <= f.to
  const year = f.period === 'year'
  const months = year ? Array.from({ length: 12 }, (_, i) => dayjs(f.from).add(i, 'month')) : [dayjs(f.from).startOf('month')]
  const grid = (month: ReturnType<typeof dayjs>, n: number): React.JSX.Element => {
    const first = month.startOf('month')
    const cells: (string | null)[] = Array.from({ length: (first.day() + 6) % 7 }, () => null)
    for (let d = first; d.isSame(first, 'month'); d = d.add(1, 'day')) cells.push(dayKey(d))
    return (
      <Arrive key={month.format('YYYY-MM')} play={play} at={at + 0.1 + n * (year ? 0.04 : 0)} className="min-w-0">
        <Label className={year ? 'mb-[0.3em] !text-[0.58em]' : 'mb-[0.7em]'}>{month.format(year ? 'MMM' : 'MMMM YYYY')}</Label>
        <div className={`grid grid-cols-7 ${year ? 'gap-[0.2em]' : 'gap-x-[0.35em] gap-y-[0.3em]'}`}>
          {!year && ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((one, i) => <span key={i} className="text-center text-[0.62em]" style={{ color: 'var(--wp-quiet)' }}>{one}</span>)}
          {cells.map((day, i) => {
            if (!day) return <span key={i} />
            const on = wrote.has(day) && inSpan(day)
            if (year) return <span key={day} className="aspect-square rounded-[1.5px]" style={{ background: on ? (inRun(day) ? 'var(--wp-red)' : wash) : 'color-mix(in srgb, var(--wp-rule) 40%, transparent)' }} />
            return (
              <span key={day} data-day={day} className="relative grid aspect-square place-items-center text-[0.8em] tabular-nums" style={{ color: inSpan(day) ? 'var(--wp-ink)' : 'var(--wp-rule)' }}>
                {on && <motion.span aria-hidden className="absolute inset-[8%] rounded-[45%_55%_50%_50%/55%_45%_55%_45%]" style={{ background: `color-mix(in srgb, ${wash} 30%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${wash} 80%, transparent)` }}
                  initial={play ? { scale: 0.4, opacity: 0 } : false} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 22, delay: (at + 0.3 + Math.min(i, 31) * 0.012) * TURN.pace }} />}
                <span className="relative">{dayjs(day).date()}</span>
                {inRun(day) && <span aria-hidden className="absolute inset-x-[-10%] bottom-[2%] h-[1.5px]" style={{ background: 'var(--wp-red)' }} />}
              </span>
            )
          })}
        </div>
      </Arrive>
    )
  }
  return (
    <div data-wrap-almanac className="my-auto">
      {year ? <div className="grid grid-cols-4 gap-x-[1em] gap-y-[0.8em]">{months.map((month, i) => grid(month, i))}</div> : grid(months[0], 0)}
      <Arrive play={play} at={at + 1} className="mt-[1em] space-y-[0.15em] text-[0.8em] leading-[1.45]" style={{ color: 'var(--wp-quiet)' }}>
        <p className="m-0"><span aria-hidden className="mr-[0.5em] inline-block size-[0.8em] rounded-full align-[-0.1em]" style={{ background: `color-mix(in srgb, ${wash} 45%, transparent)`, boxShadow: `inset 0 0 0 1px ${wash}` }} />A day you wrote something on.</p>
        {b.streak.n >= 2 && <p className="m-0"><span aria-hidden className="mr-[0.5em] inline-block h-[1.5px] w-[0.8em] align-middle" style={{ background: 'var(--wp-red)' }} />Your longest run, {num(b.streak.n)} days.</p>}
      </Arrive>
    </div>
  )
}

/**
 * The words used most, set as a printer's specimen: each word in the display serif at a size by how often it was
 * written, the most used in the wash.
 */
function Specimen({ words, wash, play, at }: { words: { word: string; n: number }[]; wash: string; play: boolean; at: number }): React.JSX.Element {
  const most = words[0]?.n ?? 1
  // Set in a settled order (not most first), so the large ones fall through the block as type in a specimen does.
  const order = words.slice(0, 12).map((one, i) => ({ ...one, i })).sort((a, b) => ((a.i * 7) % 5) - ((b.i * 7) % 5) || a.i - b.i)
  return (
    <div data-wrap-words className="my-auto">
      <p className="m-0 flex flex-wrap items-baseline justify-center gap-x-[0.45em] gap-y-[0.05em] text-center" style={{ fontFamily: TYPE.display }}>
        {order.map((one) => (
          <Arrive key={one.word} play={play} at={at + one.i * 0.08} className="inline-block">
            <span className="leading-[1.05]" title={`${one.word}: ${times(one.n)}`} style={{ fontSize: `${(1.05 + 2.4 * (one.n / most) ** 1.2).toFixed(2)}em`, color: one.i === 0 ? `color-mix(in srgb, ${wash} 70%, var(--wp-ink))` : 'var(--wp-ink)' }}>{one.word}</span>
          </Arrive>
        ))}
      </p>
    </div>
  )
}

/** The journal's days as a strip of small squares, a month to a row: a day written in is filled in the wash. */
function JournalDays({ f, wash, play, at }: { f: Facts; wash: string; play: boolean; at: number }): React.JSX.Element {
  const wrote = new Set(f.book.journal.written)
  const year = f.period === 'year'
  const months = year ? Array.from({ length: 12 }, (_, i) => dayjs(f.from).add(i, 'month')) : [dayjs(f.from)]
  return (
    <Arrive play={play} at={at} className="mt-[1.4em]">
      <Label className="mb-[0.6em]">The days you wrote in it</Label>
      <div data-wrap-journal-days className="grid gap-[0.28em]" style={{ gridTemplateColumns: year ? 'auto 1fr' : '1fr' }}>
        {months.map((month) => {
          const days = Array.from({ length: f.period === 'week' ? 7 : month.daysInMonth() }, (_, d) => dayKey(f.period === 'week' ? dayjs(f.from).add(d, 'day') : month.date(d + 1)))
          return (
            <div key={month.format('YYYY-MM')} className="contents">
              {year && <span className="pr-[0.4em] text-[0.6em] leading-[0.8em]" style={{ color: 'var(--wp-quiet)' }}>{month.format('MMM')}</span>}
              <span className="flex flex-wrap gap-[0.16em]">
                {days.map((day) => <span key={day} title={dayFull(day)} className="size-[0.62em] shrink-0 rounded-[1.5px]" style={wrote.has(day) ? { background: wash } : { boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--wp-rule) 80%, transparent)' }} />)}
              </span>
            </div>
          )
        })}
      </div>
      {!year && <p className="m-0 mt-[0.4em] flex justify-between text-[0.62em]" style={{ color: 'var(--wp-quiet)' }}><span>{dayjs(f.from).format('D MMM')}</span><span>{dayjs(f.to).format('D MMM')}</span></p>}
    </Arrive>
  )
}

/**
 * The month's wrap, come to you: on the first open after a month ends, "Your October, wrapped", once. Opened, or put
 * away with Not now; a line turns these offers off (Settings has it too). The very first time Haligtree sees a month go
 * by it only notes it, so a new book is never greeted with a month it was not there for.
 */
export function WrapOffer(): React.JSX.Element | null {
  const settings = useLive(haligtree.settings, null as Settings | null)
  const [offer, setOffer] = useState<string | null>(null)
  const month = dayjs().subtract(1, 'month').format('YYYY-MM')
  useEffect(() => {
    if (!settings || settings.wrapOffer === false || offer) return
    const seen = settings.wrapOffered ?? ''
    if (seen >= month) return
    if (!seen) return void haligtree.setSettings({ wrapOffered: month })
    // Offered once, said so at once: a second window or a reload never offers it again.
    void haligtree.setSettings({ wrapOffered: month })
    // Offered only with something to tell (enough): a month of one page is not one.
    void worthWrapping(`month:${month}`).then((worth) => {
      if (!worth) return
      setTimeout(() => (chime('noted'), setOffer(month)), 1500)
    })
  }, [settings, month]) // eslint-disable-line react-hooks/exhaustive-deps
  const name = offer ? dayjs(`${offer}-01`).format('MMMM') : ''
  const close = (): void => (chime('fold'), setOffer(null))
  const never = (): void => {
    close()
    sayNow(haligtree.setSettings({ wrapOffer: false }), 'No more monthly wraps offered. Settings has them, under What comes back to you', () => void haligtree.setSettings({ wrapOffer: true }))
  }
  // A corner card as a milestone is: at the sidebar's foot where there is one, never while a menu or picker is open.
  const blocked = useLayerOpen(!!offer)
  // With the sidebar folded there is no room that covers nothing: the offer waits, kept, until there is.
  const dock = useCornerDock()
  const card = (
    <AnimatePresence>
      {offer && !blocked && dock && <motion.aside data-wrap-offer={offer} aria-label={`Your ${name}, wrapped`}
        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE }}
        exit={{ opacity: 0, y: 8, transition: { duration: 0.15, ease: EASE } }}
        className="mb-2 flex w-full flex-col gap-3 rounded-xl border bg-background p-4 shadow-(--mf-panel-shadow)">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="font-heading text-heading font-semibold text-foreground">Your {name}, wrapped</p>
            <p className="mt-0.5 text-body text-foreground/85">{name} is over. A few pages on what it held: the lines you kept, what you read from, and the days you wrote.</p>
          </div>
          <Tip label="Not now"><button type="button" aria-label="Not now" onClick={close} className="cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"><X className="size-3.5" /></button></Tip>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" data-wrap-open onClick={() => (setOffer(null), openWrap(`month:${offer}`))}>Open</Button>
          <Button size="sm" variant="ghost" onClick={close}>Not now</Button>
          <span className="flex-1" />
          <Button size="sm" variant="ghost" onClick={never} className="text-muted-foreground">Don&apos;t offer these</Button>
        </div>
      </motion.aside>}
    </AnimatePresence>
  )
  return dock ? createPortal(card, dock) : null
}

/** The Settings row's own words, so they read the same as the offer. */
export const WRAP_SETTING: { title: string; note: string; more: string } = {
  title: 'Your month in notes, wrapped',
  note: `After a month ends, the first time you open ${APP_NAME} it offers that month as a few pages, once.`,
  more: `The lines you kept, copied out with who said them; a thought of yours beside the passage that sparked it; what you read from; an index of your themes and the words you used most; your pictures; the journal’s first and last lines; the days you wrote and the hour ideas came; what went well, focus, and planned against did; then the month in figures. ${num(MOST)} pages at most. Stats opens the year’s the same way. Nothing leaves this Mac.`
}
