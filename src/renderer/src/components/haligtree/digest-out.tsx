import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { chime } from '@/lib/sound'
import { EASE, still } from '@/lib/motion'
import { useCornerDock } from '@/lib/layer-watch'
import { headlineOf, holdsOf } from '@/lib/report-words'
import { issueOf } from '@/lib/share-card'
import { call, useLive, haligtree, type Settings } from '@/lib/haligtree'
import { dayjs, dayKey, plural } from '../../../../main/dates'
import { enough } from '../../../../main/report-shape'
import { spanOf, type Period } from '../../../../main/span-before'
import { APP_NAME } from '../../../../main/name'
import { DigestPage, warmReport } from './digest-page'
import { TicketChip } from './digest-tickets'
import { Tip } from './ui'
import { WrapTicket } from './wrap-stamp'

/**
 * A digest that is out: once a week, a month or a year ends it stands at the top of Home, with a dot on the sidebar's
 * Home and its stamp in the sidebar's corner, until it is opened (digest-page.tsx). Everything said of it here comes
 * from the same report as its page (main/report.ts), so no number stands beside another that disagrees.
 */

/** "month:2026-10", "week:2026-10-12" or "year:2026". */
export const openWrap = (id: string): void => void window.dispatchEvent(new CustomEvent('haligtree:wrap', { detail: id }))
/** ⌘K's rows for each span, by name: Not now on Home's cover says which one opens it again. */
export const WRAP_ROW = { week: 'Your week’s digest', month: 'Your month’s digest', year: 'Your year’s digest' } as const

/** The digest, over the window, when asked for (openWrap): a page only to be read (the owner, 23 Dec). */
export function WrapSheet(): React.JSX.Element | null {
  const [ask, setAsk] = useState<{ id: string; n: number } | null>(null)
  useEffect(() => {
    const listen = (event: Event): void => {
      const { detail } = event as CustomEvent<string | { id: string }>
      chime('slide')
      setAsk((was) => ({ id: typeof detail === 'string' ? detail : detail.id, n: (was?.n ?? 0) + 1 }))
    }
    window.addEventListener('haligtree:wrap', listen)
    return () => window.removeEventListener('haligtree:wrap', listen)
  }, [])
  return <AnimatePresence>{ask && <DigestPage key={ask.n} id={ask.id} onClose={() => (chime('fold'), setAsk(null))} onSeen={(id) => dueWraps().includes(id) && void markWrapSeen(id)} />}</AnimatePresence>
}

/**
 * The wraps out now, the biggest span first, in the windows the owner set (29 Nov, after Spotify's: out before the
 * span is over): a week all its Sunday, a month its last two days, the year from 20 December. Out of its window a
 * digest is ⌘K's alone (wrapNow).
 */
export const dueWraps = (now = dayjs()): string[] => [
  ...(now.month() === 11 && now.date() >= 20 ? [`year:${now.year()}`] : []),
  ...(now.date() >= now.daysInMonth() - 1 ? [`month:${now.format('YYYY-MM')}`] : []),
  ...(now.day() === 0 ? [`week:${dayKey(now.startOf('week'))}`] : [])
]
type Ready = { id: string; title: string; headline: string; /** What is in it, as Home's line says it. */ holds: string; period: Period; /** Opened: it is one of what you opened lately until its window closes. */ seen: boolean }
/** Whether a span ("week:2026-11-16", "month:2026-10") has enough in it to open: Home and the month's offer ask before offering it. */
export const worthWrapping = (id: string): Promise<boolean> => haligtree.report(id).then(enough, () => false)
/** Digests whose stamp was sent off the sidebar's corner with its ×, on this Mac: Home still has it. */
const AWAY = 'wraps-away'
const awayNow = (): string[] => { try { return JSON.parse(localStorage.getItem(AWAY) ?? '[]') as string[] } catch { return [] } }
const setAway = (ids: string[]): void => (localStorage.setItem(AWAY, JSON.stringify(ids.slice(-24))), void window.dispatchEvent(new Event('haligtree:wraps-away')))
const useAway = (): string[] => {
  const [away, set] = useState(awayNow)
  useEffect(() => {
    const again = (): void => set(awayNow())
    window.addEventListener('haligtree:wraps-away', again)
    return () => window.removeEventListener('haligtree:wraps-away', again)
  }, [])
  return away
}

/** What is out, read once a session for each set of spans: Home's cover, the corner, the dot and the tiles share it. */
const toldFor = new Map<string, Promise<Ready[]>>()
/** And what came of it, kept as it arrives: Home drawn again (Back, a tab) has its cover in its first frame, never pushed down after its scroll is put back. */
const toldNow = new Map<string, Ready[]>()
let lastWrapSettings: { on: boolean; seen: string[] } | null = null
// Started fresh: what was read of the old book's digests is let go. Kept for the session, the sidebar went on saying
// "You wrote on 107 days" of a book whose every number had begun again (start-fresh's frames, 22 Dec).
window.addEventListener('haligtree:fresh', () => (toldFor.clear(), toldNow.clear()))
/**
 * Read again, so the stamp says what its page will: as Home comes up, as the stamp is pointed at, and each quarter hour.
 * Read once a session, a year's stamp, out for twelve days, went on saying the count of the day the app was opened.
 */
const tellAgain = (): void => void (toldNow.size && (toldFor.clear(), window.dispatchEvent(new Event('haligtree:wraps-again'))))
const titleOf = (id: string): string => (id.startsWith('week') ? 'Your week’s digest' : `Your ${spanWords(id)} digest`)
const tellOut = (due: string[]): Promise<Ready[]> => {
  const key = due.join(' ')
  if (!toldFor.has(key)) toldFor.set(key, (async () => {
    const told: Ready[] = []
    for (const id of due) {
      const report = await haligtree.report(id).catch(() => null)
      if (report && enough(report)) told.push({ id, title: titleOf(id), headline: headlineOf(report), holds: holdsOf(report), period: report.period, seen: false })
    }
    toldNow.set(key, told)
    return told
  })())
  return toldFor.get(key)!
}
/**
 * Every digest out now (dueWraps) with enough in it to tell (enough), the biggest span first, each saying whether it
 * was opened. Two can be out at once: on a month's last Sunday, the month's and the week's.
 */
export function useWrapsOut(): Ready[] {
  const settings = useLive(haligtree.settings, null as Settings | null)
  // Before settings have come back (a Home drawn again), the last ones read: never a frame without the cover, nor one with an opened digest's.
  if (settings) lastWrapSettings = { on: settings.wrapOffer !== false, seen: settings.wrapsSeen ?? [] }
  const seen = lastWrapSettings?.seen ?? []
  const due = lastWrapSettings?.on ? dueWraps() : []
  const [out, setOut] = useState<Ready[]>(() => toldNow.get(due.join(' ')) ?? [])
  useEffect(() => {
    let live = true
    // The same again is the same list, so nothing is drawn for it.
    const tell = (): void => void tellOut(due).then((told) => live && setOut((was) => (JSON.stringify(was) === JSON.stringify(told) ? was : told)))
    tell()
    for (const said of ['haligtree:fresh', 'haligtree:wraps-again']) window.addEventListener(said, tell)
    return () => ((live = false), ['haligtree:fresh', 'haligtree:wraps-again'].forEach((said) => window.removeEventListener(said, tell)))
  }, [due.join(' ')]) // eslint-disable-line react-hooks/exhaustive-deps
  return out.filter((one) => due.includes(one.id)).map((one) => ({ ...one, seen: seen.includes(one.id) }))
}
/** The digest waiting to be opened, or null: Home's cover, the sidebar's corner and its dot on Home. */
export function useWrapReady(): Ready | null {
  const ready = useWrapsOut().find((one) => !one.seen) ?? null
  // Read as it is announced, so that its page stands whole when it is pressed.
  useEffect(() => void (ready && warmReport(ready.id)), [ready?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  return ready
}

/** A digest opened: its cover, its corner stamp and the dot go, in every window, and it joins what you opened lately. */
const markWrapSeen = async (id: string): Promise<void> => {
  const seen = (await haligtree.settings()).wrapsSeen ?? []
  if (!seen.includes(id)) await haligtree.setSettings({ wrapsSeen: [...seen, id].slice(-24) })
}
const openReady = (ready: Ready): void => (chime('open'), openWrap(ready.id))

/** The span as a sentence opens: "Monday 23 to Sunday 29 November", "November", "2026". */
const spanWords = (id: string): string => {
  const span = spanOf(id)
  if (span.period === 'year') return String(dayjs(span.from).year())
  if (span.period === 'month') return dayjs(span.from).format('MMMM')
  return `Monday ${dayjs(span.from).format('D')} to Sunday ${dayjs(span.to).format('D MMMM')}`
}
/** What "Start here" shows while a digest is out (home-brief.tsx): the digest is the day's one thing. */
export type DigestCall = { id: string; ticket: ReactNode; title: string; text: ReactNode; run: () => void }
/**
 * A digest out and not yet opened takes "Start here"'s place for the day, its ticket where the sticker sits, so Home
 * has one hero, not a banner over a banner (the owner, 29 Nov: "we may have too many banners on home"). The day's own
 * thing drops to one line under it. Opened, it moves into what you opened lately (WrapTiles).
 */
export function useDigestCall(): DigestCall | null {
  const ready = useWrapReady()
  useEffect(tellAgain, [])
  if (!ready) return null
  return {
    id: ready.id,
    ticket: (
      <button type="button" aria-label={`Open ${ready.title}`} data-wrap-open onClick={() => openReady(ready)} className="block cursor-pointer outline-none transition-transform duration-200 ease-(--mf-ease) focus-visible:scale-[1.04]">
        <WrapTicket id={ready.id} title={ready.title} figure={ready.headline} width={264} />
      </button>
    ),
    title: `${ready.title} is out`,
    // One line: what is in it. Its figure is the ticket's; the rest of the week's figures are inside it and on the
    // week's page (the owner, 29 Nov: "look at the information being said here": "31 caught" three times over).
    text: `${spanWords(ready.id)}: ${ready.holds}.`,
    run: () => openReady(ready)
  }
}

/**
 * The same digest landing in the sidebar's corner, where achievements land (layer-watch.ts useCornerDock), as the
 * ticket itself: no card round it, the whole thing is the object, floating over its shadow (the owner, 29 Nov). It
 * drops in a moment after the window opens, with the post's sound. Only off Home (`hidden` while Home is on show,
 * where it is the hero); its × sends it off the corner, and Home keeps it until it is opened.
 */
export function WrapCorner({ hidden = false }: { hidden?: boolean }): React.JSX.Element | null {
  const ready = useWrapReady()
  // Said once in a notification too (main's wrap:ready; the owner, 13 Dec: "so i know its ready even if i was not on
  // the app"). Asked again each quarter hour: quiet hours may have ended, and a day turning brings the next one out.
  const [quarter, setQuarter] = useState(0)
  useEffect(() => {
    const each = setInterval(() => (setQuarter((n) => n + 1), tellAgain()), 15 * 60_000)
    return () => clearInterval(each)
  }, [])
  useEffect(() => {
    if (ready) void call('wrap:ready', ready.id, `${ready.title} is out`, `${spanWords(ready.id)}: ${ready.headline}.`).catch(() => undefined)
  }, [ready?.id, quarter]) // eslint-disable-line react-hooks/exhaustive-deps
  const away = useAway()
  const dock = useCornerDock()
  const quick = still() ? 0 : 1
  // A moment after the window opens, never with the first frame: it arrives, it is not simply there.
  const [landed, setLanded] = useState(false)
  useEffect(() => {
    if (!ready || landed || hidden) return
    const at = window.setTimeout(() => (setLanded(true), chime('post')), 1400 * quick)
    return () => clearTimeout(at)
  }, [ready?.id, hidden]) // eslint-disable-line react-hooks/exhaustive-deps
  const shows = !!ready && !away.includes(ready.id) && landed && !hidden
  // It drops in once, the first time it arrives; coming back as you leave Home it simply fades up where it was.
  const dropped = useRef<string | null>(null)
  const first = !!ready && dropped.current !== ready.id
  useEffect(() => void (shows && ready && (dropped.current = ready.id)), [shows, ready?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!dock) return null
  // Its own width, not the dock's: read while the dock is still empty, that was nought and the ticket drew nothing.
  const width = 212
  // The room it takes opens and closes with it, so the sidebar above glides instead of jumping; the margin starts at
  // minus the dock's own top line and padding (9px), so the dock grows from nothing too.
  const room = { duration: 0.32 * quick, ease: EASE }
  return createPortal(
    <AnimatePresence initial={false}>
      {shows && (
        <motion.div key={ready.id} data-corner-card="digest" className="overflow-visible"
          initial={{ height: 0, marginTop: -9, opacity: 0 }} animate={{ height: 'auto', marginTop: 4, opacity: 1, transition: { ...room, opacity: { duration: 0.18 * quick, ease: [0.42, 0, 0.58, 1] as const } } }}
          exit={{ height: 0, marginTop: -9, opacity: 0, transition: { ...room, opacity: { duration: 0.14 * quick, ease: [0.42, 0, 0.58, 1] as const } } }}>
        <motion.div data-wrap-corner={ready.id} onPointerEnter={tellAgain} className="group/corner relative mx-auto mb-3"
          style={{ width }}
          initial={quick ? (first ? { y: 44, rotate: -7, scale: 0.94 } : { y: 6, scale: 0.98 }) : false} animate={{ y: 0, rotate: 0, scale: 1 }}
          exit={{ y: 8, scale: 0.97, transition: { duration: 0.2 * quick, ease: EASE } }}
          transition={first ? { duration: 0.35, ease: [0.42, 0, 0.58, 1] as const, delay: 0.08 * quick } : { duration: 0.26 * quick, ease: EASE }}>
          <button type="button" aria-label={`Open ${ready.title}`} onClick={() => openReady(ready)} className="group/open block cursor-pointer text-left outline-none transition-transform duration-200 ease-(--mf-ease) focus-visible:scale-[1.04]">
            <span data-wrap-ticket-art className="block"><WrapTicket id={ready.id} title={ready.title} figure={ready.headline} width={width} /></span>
            {/* What it is, said under it at the sidebar's own size: on the ticket it is in 6-point print ("YOUR WEEK'S
                DIGEST, 21 GEMS AND 12 PAGES KEPT"), there for the look of a printed ticket, not to be read (13 Dec frames). */}
            <span data-wrap-corner-said className="mt-2 block px-0.5 text-control leading-snug">
              <span className="block font-medium text-foreground group-hover/open:underline group-hover/open:decoration-foreground/30 group-hover/open:underline-offset-4">{ready.title} is out</span>
              <span className="block text-(--mf-muted-strong)">{ready.headline}</span>
            </span>
          </button>
          <Tip label="Off this corner; Home keeps it">
            <button type="button" aria-label="Not now" data-wrap-away onClick={() => (chime('fold'), setAway([...awayNow(), ready.id]))}
              className="absolute -top-2 -right-2 grid size-6 shrink-0 cursor-pointer place-items-center rounded-full border bg-popover text-muted-foreground opacity-0 shadow-sm transition-[opacity,color] group-hover/corner:opacity-100 hover:text-foreground focus-visible:opacity-100">
              <X aria-hidden className="size-3" />
            </button>
          </Tip>
        </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    dock
  )
}

/** The opened digests among what you opened lately, drawn as their tiles are (home-view.tsx Tile), until their window closes. */
export function WrapTiles(): React.JSX.Element {
  return <>{useWrapsOut().filter((one) => one.seen).map((ready) => (
    <button key={ready.id} type="button" data-nav data-wrap-tile={ready.id} onPointerEnter={() => warmReport(ready.id)} onClick={() => openReady(ready)}
      className="flex h-12 w-full min-w-0 cursor-pointer items-center gap-3 overflow-hidden rounded-md bg-foreground/[0.05] pr-10 pl-[calc(var(--list-ink)-var(--list-edge))] text-left outline-none transition-colors duration-150 hover:bg-foreground/[0.09] focus-visible:bg-foreground/[0.09] focus-visible:ring-2 focus-visible:ring-ring/50">
      {/* Its own ticket, as a week's, a month's or a year's (the 18 Dec board), never the stamp all three share. */}
      <span className="relative grid h-9 w-11 shrink-0 place-items-center"><TicketChip period={ready.period} from={spanOf(ready.id).from} /></span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-control font-medium text-foreground">{keptAs(ready)}</span>
        {closes(ready) && <span className="block truncate text-meta text-muted-foreground">{closes(ready)}</span>}
      </span>
    </button>
  ))}</>
}
/** An opened digest said as kept, by its own name (the 18 Dec board, "Week 51 is kept"): "Week 51", "December", "2026". */
const keptAs = (ready: Ready): string => {
  const { from } = spanOf(ready.id)
  return `${ready.period === 'week' ? `Week ${issueOf('week', from)}` : ready.period === 'month' ? dayjs(from).format('MMMM') : dayjs(from).format('YYYY')} is kept`
}
/** What comes next, from a week's or a month's kept digest: how many days the span round it has left, today counted. */
const closes = (ready: Ready): string | null => {
  if (ready.period === 'year') return null
  const end = ready.period === 'week' ? dayjs().endOf('month') : dayjs().endOf('year')
  const left = end.startOf('day').diff(dayjs().startOf('day'), 'day')
  const name = ready.period === 'week' ? end.format('MMMM') : end.format('YYYY')
  return left > 0 ? `${name} closes in ${plural(left, 'day')}` : `${name} closes today`
}

/** The Settings row's own words, so they read the same as the offer. */
export const WRAP_SETTING: { title: string; note: string; more: string } = {
  title: 'Your digest, on Home',
  note: 'A week’s digest arrives on Home on its Sunday, a month’s on its last two days, the year’s from 20 December, and stays until you open it.',
  more: `What you wrote, the notes you added and where they came from, your gems, what you read and remembered, your tasks, focus time and goals, and the hours your ideas came, each beside the time before. Only what there is something in is on it, and you can set one thing for the time to come. Stats opens the year’s the same way. When one is out, a notification says so, even with ${APP_NAME} in the background; never in quiet hours. Nothing leaves this Mac.`
}
