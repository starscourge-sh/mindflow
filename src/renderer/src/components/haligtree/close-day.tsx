import { JournalQuestions } from './journal'
import { eveningAt } from '@/lib/sun'
import { isKey, keySaid } from '@/lib/keys'
import { useReading } from '@/lib/reads-in'
import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { useMinute } from '@/lib/clock'
import { chime, binSound } from '@/lib/sound'
import { EASING, glideWay, motionNow, useByKeys } from '@/lib/motion'
import { notes, type Day } from '@/lib/notes'
import { useLive, haligtree, when, type Settings, type Task } from '@/lib/haligtree'
import { gotDone, placed, taskName } from '@/lib/tasks'
import { frogOn } from '@/lib/day-plan'
import { Button } from '@/components/ui/button'
import { CloseBeside, Kbd, Tags, Tip, listEnd, toast, WRITE_BOX, writeHere } from './ui'
import { PlainField, type PlainHandle } from './presets'
import { tellTyped } from '@/lib/same-words'
import { carried, shiftTo } from './tasks-view'
import { ClosingRows, useClosing, useSheetRows } from './closing-rows'
import { Sticker } from './home-brief'
import { paintingCredit } from './scenery'
import { CloseWeekSheet, openCloseWeek, weekDue } from './close-week'
import { clock, dayjs, dayKey, num, startOfDay, plural, spelled as say } from '../../../../main/dates'
import { TomorrowLines, TomorrowWhy, dayAfter, nightOf, readNight, takeBack, useNight } from './tomorrow-lines'
import { quoted } from '../../../../main/clip'
import dnieperUrl from '@/assets/scenery/dnieper-moonlight.webp'
import moonriseUrl from '@/assets/scenery/moonrise-over-the-sea.webp'
import dresdenUrl from '@/assets/scenery/dresden-by-moonlight.webp'
import twilightUrl from '@/assets/scenery/twilight-wilderness.webp'

/**
 * Closing the day, an evening page of its own (item 305, laid out like Dia's brief): an opening (a night painting,
 * the date set upright beside it, one line from the day's facts), then each part a row of two columns, its name in
 * italic serif on the left and its substance on the right: what got done; each task still open sent to Tomorrow,
 * Next week or the Bin (T, N, B or D, or on pointing); anything on your mind for tomorrow, a task a line
 * (tomorrow-lines.tsx); tomorrow's first task, the frog, which leads Today and the morning's report; one line for
 * today's page; the night's two questions. It ends signed: a closing line kept on the day's
 * page, and the light dims. Offered on Home once an evening after the hour Settings gives, and from ⌘K any time.
 */

const DONE_KEY = 'close-day:done'
const AWAY_KEY = 'close-day:away'
const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const write = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Offered again, then.
  }
}

/** Whether today has been closed already (in the small hours, the evening before). */
export const dayClosed = (): boolean => read(DONE_KEY) === nightOf()

/** Open the pass, from ⌘K or the offer on Home. */
export const openCloseDay = (): void => void window.dispatchEvent(new CustomEvent('haligtree:close-day'))

/** Whether the evening offer is due: on, past its hour, and not closed or put away today. */
export function offerDue(settings: Pick<Settings, 'closeDay' | 'closeDayAt'> | null, now = new Date()): boolean {
  if (!settings || settings.closeDay === false) return false
  const [h, m] = eveningAt(settings).split(':').map(Number)
  if (now.getHours() * 60 + now.getMinutes() < h * 60 + (m || 0)) return false
  const today = dayKey(now)
  return read(DONE_KEY) !== today && read(AWAY_KEY) !== today
}

/** On Home in the evening, once: a calm line offering the pass. */
export function CloseDayOffer(): React.JSX.Element | null {
  const settings = useLive(haligtree.settings, null as Settings | null)
  useReading(!settings)
  // Read again as the minute turns (the evening's hour coming), and as the day or the week is closed.
  const now = useMinute()
  const [, tick] = useState(0)
  useEffect(() => {
    const again = (): void => tick((n) => n + 1)
    window.addEventListener('haligtree:day-closed', again)
    window.addEventListener('haligtree:week-closed', again)
    return () => (window.removeEventListener('haligtree:day-closed', again), window.removeEventListener('haligtree:week-closed', again))
  }, [])
  // Sunday evening, the week's ending too: one offer for both, never a second card.
  const day = offerDue(settings, now)
  const week = !!settings && weekDue(eveningAt(settings), now) && read(AWAY_KEY) !== dayKey(now)
  if (!day && !week) return null
  const away = (): void => {
    chime('fold')
    write(AWAY_KEY, dayKey())
    tick((n) => n + 1)
  }
  return (
    <section data-close-day-offer aria-label="Close the day" className="flex items-center gap-3 rounded-xl border bg-background px-4 py-3">
      <p className="min-w-0 flex-1 text-body text-muted-foreground">
        {week
          ? <><strong className="font-semibold text-foreground">It is Sunday evening.</strong> What went well, what moves on, and next week’s one thing.</>
          : <><strong className="font-semibold text-foreground">It is evening.</strong> See what got done and pick tomorrow’s first thing.</>}
      </p>
      {/* Quiet, as Tasks' own “Close the day” is: Home's one filled button is the “Open” of what comes back today, and in
          the evening it had two (22 Dec, seen the first time the walk ran after 18:00). */}
      {day && <Button size="sm" variant={week ? 'ghost' : 'secondary'} onClick={() => openCloseDay()}>Close the day</Button>}
      {week && <Button size="sm" variant="secondary" onClick={openCloseWeek}>Close the week</Button>}
      <Tip label="Not today">
        <button type="button" aria-label="Not today" onClick={away} className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground">
          <X className="size-3.5" />
        </button>
      </Tip>
    </section>
  )
}

type Choice = 'tomorrow' | 'move' | 'bin'
const CHOICES: { id: Choice; label: string; key: string }[] = [
  { id: 'tomorrow', label: 'Tomorrow', key: 'T' },
  { id: 'move', label: 'Next week', key: 'N' },
  { id: 'bin', label: 'Bin', key: 'B' }
]
/** What a decided row says it was sent to, where its three choices were. */
const SENT: Record<Choice, string> = { tomorrow: 'To tomorrow', move: 'To next week', bin: 'In the Bin' }

/**
 * The page's night: its own dark whatever the app's theme, so it never reads as Home's brief (item 305). Set as the
 * app's own colour names, so every part drawn inside (buttons, keys, the lines) takes it on.
 */
const NIGHT = {
  '--background': 'oklch(0.165 0.008 265)',
  '--foreground': 'oklch(0.94 0.008 85)',
  '--card': 'oklch(0.205 0.009 265)',
  '--muted-foreground': 'oklch(0.7 0.012 85)',
  '--mf-muted-strong': 'oklch(0.8 0.01 85)',
  '--border': 'oklch(1 0 0 / 0.09)',
  '--input': 'oklch(1 0 0 / 0.12)',
  '--accent': 'oklch(1 0 0 / 0.06)',
  '--accent-foreground': 'oklch(0.94 0.008 85)',
  '--secondary': 'oklch(1 0 0 / 0.08)',
  '--secondary-foreground': 'oklch(0.94 0.008 85)'
} as React.CSSProperties

/** Night paintings the app already ships (public domain, assets/scenery), one a day in turn: the opening's picture. */
const NIGHTS = [
  { name: 'dnieper-moonlight', url: dnieperUrl },
  { name: 'moonrise-over-the-sea', url: moonriseUrl },
  { name: 'dresden-by-moonlight', url: dresdenUrl },
  { name: 'twilight-wilderness', url: twilightUrl }
]
const nightPainting = (day: string): (typeof NIGHTS)[number] => NIGHTS[Math.abs(dayjs(day).diff(dayjs('2026-01-01'), 'day')) % NIGHTS.length]

const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * The opening line, from the day's facts only: how many got done and the one that waited longest finally off the
 * list, what is still open, the notes added. Every figure is the page's own (one count, from one place); a zero is
 * left out, never said.
 */
function openingLine(done: { title: string; carried: number }[], open: number, added: number): string {
  const star = [...done].sort((a, b) => b.carried - a.carried)[0]
  const parts = [
    done.length ? `${say(done.length)} done${star && star.carried > 1 ? `, ${quoted(taskName(star.title).text, 48)} finally off the list` : ''}` : '',
    open ? `${say(open)} still open` : '',
    added ? `${say(added)} ${added === 1 ? 'note' : 'notes'} added` : ''
  ].filter(Boolean)
  return parts.length ? `${cap(parts.join('; '))}.` : 'A quiet day.'
}

/** Why an open row is here, in a line: how often it was carried, or how long it has waited. */
function whyOpen(task: Task, today: string): string {
  const times = carried(task)
  if (times > 1) return `Carried ${num(times)} times`
  const at = placed(task)
  const late = at === null ? 0 : dayjs(today).startOf('day').diff(dayjs(at).startOf('day'), 'day')
  return late > 1 ? `Waiting ${num(late)} days` : late === 1 ? 'From yesterday' : times === 1 ? 'Carried once' : 'Planned for today'
}

/** One part of the evening: its name in italic serif on the left, its substance on the right (Dia's brief, item 305). */
const PART = 'grid grid-cols-1 gap-x-12 gap-y-3 border-t border-border py-8 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]'
const NAME = 'text-[1.375rem] leading-[1.2] font-normal italic text-foreground'
const SERIF = { fontFamily: 'var(--mf-display)' }

function Part({ name, mark, aside, children }: { name: string; mark: string; aside?: React.ReactNode; children: React.ReactNode }): React.JSX.Element {
  return (
    <section {...{ [`data-close-${mark}`]: '' }} aria-label={name} className={PART}>
      <div className="flex flex-col items-start gap-6">
        <h3 className={NAME} style={SERIF}>{name}</h3>
        {aside}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}
/** A part with nothing in it says so plainly, where its items would be. */
const Plain = ({ children }: { children: React.ReactNode }): React.JSX.Element => <p className="text-body text-muted-foreground">{children}</p>

/** A paragraph added to the foot of a day's page. */
function withLine(body: unknown, line: string): unknown {
  const doc = body && typeof body === 'object' && Array.isArray((body as { content?: unknown[] }).content) ? (body as { type: string; content: unknown[] }) : { type: 'doc', content: [] }
  const content = doc.content.filter((node, at, all) => !(at === all.length - 1 && (node as { type?: string; content?: unknown[] }).type === 'paragraph' && !(node as { content?: unknown[] }).content?.length))
  return { ...doc, content: [...content, { type: 'paragraph', content: [{ type: 'text', text: line }] }] }
}

/** The pass itself: a page of its own over the whole window. */
export function CloseDaySheet(): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const ask = (): void => (chime('open'), setOpen(true))
    window.addEventListener('haligtree:close-day', ask)
    return () => window.removeEventListener('haligtree:close-day', ask)
  }, [])
  // The week's own closing lives beside the day's, wherever the day's is.
  return (
    <>
      <CloseWeekSheet />
      {open && <Pass onClose={() => setOpen(false)} />}
    </>
  )
}

function Pass({ onClose }: { onClose: () => void }): React.JSX.Element {
  // Opened by a key it is simply there, read once: a click inside never plays the entrance after.
  const keyed = useByKeys(true)
  // The day being closed: in the small hours, still the evening before, and
  // “tomorrow” the day you wake into (the same night Today's box writes for).
  const night = useMemo(() => nightOf(), [])
  const today = night
  const tomorrow = dayAfter(night)
  /** Days from the calendar date now to tomorrow: 1 in the evening, 0 after midnight. */
  const ahead = dayjs(tomorrow).diff(dayjs().startOf('day'), 'day')
  const tasks = useLive(haligtree.tasks, [] as Task[])
  const settings = useLive(haligtree.settings, null as Settings | null)
  const day = useLive(() => notes.day(today), null as Day | null, [today])
  const pass = useClosing<Choice>(tasks, (all) => all.filter((task) => task.status === 'open' && !task.waitingOn && (placed(task) ?? Infinity) < startOfDay(1, today)),
    (task, choice) => (choice === 'bin' ? { status: 'dropped' } : { due: shiftTo(choice === 'tomorrow' ? ahead : ahead + 6, task.dueAt) }))
  const { open, chosen } = pass
  const [line, setLine] = useState('')
  const [lineKept, setLineKept] = useState(false)
  // The signed end, once the day is closed: its line shows and the light dims round it.
  const [signed, setSigned] = useState<string | null>(null)
  const dim = useRef<HTMLDivElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const frog = frogOn(settings, tomorrow)
  // Tonight's lines for tomorrow: the same list Today's box writes to. Those
  // there when the pass opened stay if it is undone; the ones written here go.
  const [already] = useState(() => readNight(night).map((one) => one.id))
  const [skipped, setSkipped] = useState(false)
  const live = new Set(tasks.filter((task) => task.status !== 'dropped').map((task) => task.id))
  const thoughts = useNight(night).filter((one) => live.has(one.id))
  const fresh = new Map(tasks.map((task) => [task.id, task]))

  // What got done, counted once (lib/tasks.ts gotDone), less any still open here, so no task is both done and open, and
  // every figure on the page reads this one list.
  const openIds = new Set(open.map((task) => task.id))
  const done = gotDone(day, tasks).filter((one) => !openIds.has(one.id))
  const ticked = useSheetRows(done.flatMap((one) => fresh.get(one.id) ?? []), tasks)
  // The notes added, the number the day's square and its week count (counts.ts).
  const added = (day?.captured ?? []).filter((one) => one.added)
  const painting = nightPainting(today)
  const credit = paintingCredit(painting.name)

  // Tomorrow's candidates: what you just sent there, and what was already on it.
  const forTomorrow = [
    ...open.filter((task) => chosen[task.id] === 'tomorrow').map((task) => fresh.get(task.id) ?? task),
    ...tasks.filter((task) => task.status === 'open' && !open.some((one) => one.id === task.id) && dayKey(new Date(placed(task) ?? 0)) === tomorrow)
  ]
  const candidates = useSheetRows(forTomorrow, tasks)

  const choose = async (task: Task, choice: Choice): Promise<void> => {
    const lot = await pass.choose(task, choice)
    if (!lot.length) return
    choice === 'bin' ? binSound() : chime(choice === 'tomorrow' ? 'later' : 'move')
    // A frog moved to the Bin or past tomorrow is no longer tomorrow's.
    if (choice !== 'tomorrow' && lot.some((one) => one.id === frog)) void haligtree.setSettings({ frog: null })
  }
  // Every one not decided yet, to tomorrow at once: the usual end of a written day. One undo for all.
  const carry = async (): Promise<void> => {
    const rest = open.filter((task) => !chosen[task.id])
    if (!rest.length) return chime('nope')
    await pass.put(rest, 'tomorrow')
    chime('later')
    toast(rest.length === 1 ? 'Carried to tomorrow' : `${num(rest.length)} carried to tomorrow`, () => void pass.put(rest, null))
  }
  const pickFrog = (task: Task): void => {
    const off = frog === task.id
    void haligtree.setSettings({ frog: off ? null : { id: task.id, day: tomorrow } })
    chime(off ? 'off' : 'pin')
  }
  /**
   * Lines added to the foot of today's page, in one write, over the words just read (src/main/saved-words.ts): if the
   * page open in the Journal saved in between, the lines go under its words instead, never over them.
   */
  const addToPage = async (...lines: string[]): Promise<void> => {
    let base = (await notes.day(today)).body
    for (let tries = 0; tries < 3; tries++) {
      const answer = await notes.saveDay(today, { body: lines.reduce<unknown>((body, one) => withLine(body, one), base), base })
      if (answer === true) return
      base = answer.body
    }
    toast('Today’s page kept changing elsewhere; the lines were not added', undefined, 'warning')
  }
  // The line handed to today's page already (↵, “Close the day”, Esc or ×), so its going adds it no second time.
  const handed = useRef(false)
  const lineField = useRef<PlainHandle>(null)
  const keepLine = async (): Promise<void> => {
    const text = line.trim()
    if (!text || handed.current) return
    handed.current = true
    tellTyped('day', today, lineField.current?.typed() ?? '')
    await addToPage(text)
    chime('noted')
    setLineKept(true)
  }
  // Gone from the screen: the toast with its Undo says what closing did.
  const gone = (): void => {
    onClose()
    const ids = new Set(tasks.filter((task) => task.status !== 'dropped').map((task) => task.id))
    const all = readNight(night).filter((one) => ids.has(one.id) || !already.includes(one.id))
    const written = all.filter((one) => !already.includes(one.id)).map((one) => one.id)
    const things = all.length ? `${plural(all.length, 'thing')} for tomorrow` : ''
    const said = frog ? `Day closed. ${things ? `${things}, and it` : 'Tomorrow'} starts with the one you picked` : `Day closed${things ? `. ${things}` : ''}`
    // One Undo: the day open again, and the lines written in this pass taken back out.
    toast(said, () => {
      write(DONE_KEY, '')
      window.dispatchEvent(new CustomEvent('haligtree:day-closed'))
      void takeBack(night, written)
    })
  }
  const finish = (): void => {
    if (signed) return
    // The closing line, signed: when, how many carried, and tomorrow's one big thing. Nothing said at zero.
    const sent = Object.values(chosen).filter((one) => one === 'tomorrow').length
    const closing = [`Closed at ${clock(dayjs())}`, sent ? `${num(sent)} carried` : '', frog ? `one big thing for ${dayjs(tomorrow).format('dddd')}` : ''].filter(Boolean).join(' · ')
    // The day's page keeps the line typed and the closing line, in one write.
    if (!handed.current) tellTyped('day', today, lineField.current?.typed() ?? '')
    void addToPage(...[!lineKept && !handed.current && line.trim() ? line.trim() : '', closing].filter(Boolean))
    handed.current = true
    if (!lineKept && line.trim()) setLineKept(true)
    write(DONE_KEY, today)
    window.dispatchEvent(new CustomEvent('haligtree:day-closed'))
    chime('settled')
    setSigned(closing)
  }
  // Signed: the line comes into view, the light dims round it, and the page goes when the dimming ends.
  // Motion off, it goes at once.
  useEffect(() => {
    if (!signed) return
    if (motionNow() === 'none' || !dim.current) return gone()
    end.current?.scrollIntoView({ behavior: glideWay(), block: 'center' })
    const fade = dim.current.animate([{ opacity: 0 }, { opacity: 0.72 }], { duration: 1800, delay: 500, easing: EASING, fill: 'forwards' })
    fade.finished.then(gone, () => undefined)
    return () => fade.cancel()
  }, [signed]) // eslint-disable-line react-hooks/exhaustive-deps
  // The line typed and the sheet taken away without its × or Esc (a page key, ⌘[): kept as close() keeps it.
  const unkept = useRef({ line, lineKept, signed })
  unkept.current = { line, lineKept, signed }
  const keepOnRemoval = useRef(() => undefined as void)
  keepOnRemoval.current = () => void (!handed.current && !unkept.current.lineKept && !unkept.current.signed && unkept.current.line.trim() && addToPage(unkept.current.line.trim()))
  useEffect(() => () => keepOnRemoval.current(), [])
  // Its × sounds itself (CloseBeside); Esc sounds here.
  const close = (sound = true): void => {
    if (signed) return
    // A line typed and not yet kept is kept on the way out, however the page is left.
    if (!lineKept && line.trim()) void keepLine()
    if (sound) chime('fold')
    onClose()
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') return void (event.preventDefault(), event.stopImmediatePropagation(), close())
      if (event.key === 'Enter' && event.metaKey) return void (event.preventDefault(), finish())
      const field = (document.activeElement as HTMLElement | null)?.closest?.('input, textarea, [contenteditable="true"]')
      if (field || event.metaKey || event.ctrlKey || event.altKey) return
      const task = pass.on
      const last = listEnd(event)
      if (last) (event.preventDefault(), pass.end(last === 'last'))
      else if (isKey(event, 'J') || event.key === 'ArrowDown') (event.preventDefault(), pass.down())
      else if (isKey(event, 'K') || event.key === 'ArrowUp') (event.preventDefault(), pass.up())
      else if (task && ['t', 'n', 'b', 'd'].includes(keySaid(event).toLowerCase())) (event.preventDefault(), void choose(task, ({ t: 'tomorrow', n: 'move', b: 'bin', d: 'bin' } as const)[keySaid(event).toLowerCase() as 't' | 'n' | 'b' | 'd']))
      else return
      event.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  const undecided = open.some((task) => !chosen[task.id])
  const doneFacts = done.map((one) => ({ title: one.title, carried: fresh.has(one.id) ? carried(fresh.get(one.id)!) : 0 }))
  // Each entrance glides up a little and fades in, one after another; by keys, or with Motion off, all at once.
  const enter = keyed ? '' : 'animate-in fade-in-0 slide-in-from-bottom-2 fill-mode-both duration-500'
  const after = (n: number): React.CSSProperties => (keyed ? {} : { animationDelay: `${n * 70}ms` })
  return (
    <div role="dialog" aria-label="Close the day" data-close-day style={NIGHT}
      className={`dark fixed inset-0 z-50 overflow-y-auto bg-background text-foreground [scrollbar-gutter:stable] ${keyed ? '' : 'animate-in fade-in-0 duration-300'}`}>
      {/* The window's own top: dragged by, with the way out at its right. */}
      <div className="sticky top-0 z-[5] flex h-12 items-center justify-end gap-2 bg-background px-4 [-webkit-app-region:drag]">
        <span className="text-meta text-muted-foreground">Close the day</span>
        <CloseBeside label="Leave, the day still open" onClose={() => close(false)} className="[-webkit-app-region:no-drag]" />
      </div>

      <main className="mx-auto w-full max-w-[64rem] px-6 pb-24 sm:px-10">
        {/* The opening: the night's painting the page's full width, as wide as every part under it, with the date set upright
            over its left edge and the hour over its right, and one plain line under it (the owner, 18 Dec: "the image itself
            needs to be full width matching the bottom content. the labels on the sides should just float over"). */}
        <header data-close-opening className={`pt-2 ${enter}`}>
          <figure className="relative m-0 overflow-hidden rounded-[6px]">
            <img src={painting.url} alt="" draggable={false} className="aspect-[16/7] w-full object-cover" />
            <p aria-hidden data-close-date className="absolute top-0 bottom-0 left-5 m-0 grid place-items-center whitespace-nowrap text-[2rem] leading-none italic text-[oklch(0.97_0.01_95)] [text-shadow:0_2px_18px_oklch(0_0_0/0.55)] [writing-mode:vertical-rl] [transform:rotate(180deg)]" style={SERIF}>
              {dayjs(today).format('D MMM YYYY').toUpperCase()}
            </p>
            <h2 className="absolute inset-0 grid place-items-center px-20 text-center text-[clamp(2.25rem,5.5vw,4rem)] leading-[1] font-medium text-[oklch(0.93_0.12_95)] [text-shadow:0_2px_24px_oklch(0_0_0/0.45)]" style={SERIF}>
              {/* Closed early, from ⌘K in the morning or at noon, it is the day alone: “Tuesday evening” stood beside 08:50 (22 Dec). */}
              {dayjs(today).format('dddd')}{dayjs().hour() >= 4 && dayjs().hour() < 17 ? '' : ' evening'}
            </h2>
            <p aria-hidden data-close-hour className="absolute top-0 bottom-0 right-5 m-0 grid place-items-center whitespace-nowrap text-[2rem] leading-none italic text-[oklch(0.97_0.01_95)] [text-shadow:0_2px_18px_oklch(0_0_0/0.55)] [writing-mode:vertical-rl]" style={SERIF}>
              {clock(dayjs())}
            </p>
          </figure>
          <div className="mt-3 flex items-baseline justify-between gap-6">
            <p data-close-line-of-day className="m-0 text-[1.125rem] leading-snug italic text-foreground" style={SERIF}>
              {day && pass.loaded ? openingLine(doneFacts, open.length, added.length) : ' '}
            </p>
            {credit && <p data-close-credit className="m-0 max-w-[18rem] shrink-0 text-right font-mono text-[0.6875rem] leading-snug text-muted-foreground">{credit}</p>}
          </div>
        </header>

        <div className={`mt-10 ${enter}`} style={after(1)}>
          {/* What got done: each its own line, and when. */}
          <Part name="What got done" mark="done">
            {done.length ? (
              <div className="-my-1.5">
                <ClosingRows closing={{ ...ticked, rows: ticked.rows.slice(0, 8) }} row="-mx-3 px-3 py-1.5">
                  {({ task, rides, fold }) => {
                    const at = done.find((one) => one.id === task.id)?.at
                    return (
                      <div className="min-w-0">
                        <p className={`flex min-w-0 items-center gap-2 text-body font-medium ${rides ? 'text-muted-foreground' : 'text-foreground'}`}><span className="min-w-0 truncate">{taskName(task.title).text}</span>{fold}</p>
                        <p className="text-control text-muted-foreground">{rides ? (task.status === 'done' ? 'Done before today' : 'Still open') : [at ? `Done at ${clock(at)}` : 'Done today', carried(task) > 1 ? `carried ${num(carried(task))} times first` : ''].filter(Boolean).join(', ')}</p>
                      </div>
                    )
                  }}
                </ClosingRows>
                {ticked.rows.length > 8 && <p className="py-1.5 text-control text-muted-foreground">and {num(ticked.rows.length - 8)} more</p>}
              </div>
            ) : day && <Plain>Nothing ticked off today.</Plain>}
          </Part>

          {/* Still open: each sent on, Tomorrow, Next week or the Bin, from its row on pointing or by keys; the rest in one go. */}
          <Part name="Still open" mark="open"
            aside={undecided && <Sticker label="Carry the rest to tomorrow" data-close-carry words={<>Carry the<br />rest to<br />tomorrow →</>} onClick={() => void carry()} />}>
            {open.length ? (
              <ClosingRows closing={pass} row="group/row -mx-3 flex items-center gap-4 rounded-md px-3 py-2.5 transition-colors duration-150 data-[cursor]:bg-accent">
                {({ task, on, rides, fold }) => {
                  const sent = chosen[task.id]
                  return (
                    <>
                      <div className="min-w-0 flex-1">
                        <p className={`flex min-w-0 items-center gap-2 text-body font-medium ${sent === 'bin' || task.status === 'done' ? 'text-muted-foreground line-through' : rides ? 'text-muted-foreground' : 'text-foreground'}`}>
                          <span className="min-w-0 truncate">{taskName(task.title).text}</span>
                          <Tags tags={taskName(task.title).tags} go={false} />
                          {fold}
                        </p>
                        <p className="text-control text-muted-foreground">{rides ?? whyOpen(task, today)}</p>
                      </div>
                      {/* Its three choices show on pointing (or the row the keys are on); decided, it says where it went. One
                          after the other, never both: the words stand where the choices were, and crossing at once they
                          read "Tomorrow T Next weekTo tomorrow" (13 Dec sheets, week-walk). The one coming waits out the
                          one going (150ms). The words are always there, empty until decided: drawn only once decided, they came in whole at
                          once, with no fade to wait. */}
                      {!rides && <span className="relative flex shrink-0 items-center gap-1">
                        <span data-close-choices className={`flex items-center gap-1 transition-opacity duration-150 ${on ? `opacity-100 ${sent ? 'delay-150' : ''}` : 'pointer-events-none opacity-0'}`}>
                          {CHOICES.map((one) => (
                            <button key={one.id} type="button" aria-pressed={sent === one.id} onClick={() => void choose(task, one.id)}
                              className={`flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-control transition-colors ${sent === one.id ? 'bg-foreground text-background' : 'text-foreground hover:bg-accent'}`}>
                              {one.label}<kbd className={`font-sans text-[0.6875rem] ${sent === one.id ? '' : 'text-muted-foreground'}`}>{one.key}</kbd>
                            </button>
                          ))}
                        </span>
                        <span data-close-sent className={`pointer-events-none absolute inset-y-0 right-0 flex items-center text-control text-muted-foreground transition-opacity duration-150 ${!sent || on ? 'opacity-0' : 'opacity-100 delay-150'}`}>{sent ? SENT[sent] : null}</span>
                      </span>}
                    </>
                  )
                }}
              </ClosingRows>
            ) : pass.loaded && <Plain>Nothing left open.</Plain>}
          </Part>

          {/* Anything on your mind for tomorrow: a line each, a task each, so it is out of your head before bed. */}
          <Part name="On your mind for tomorrow" mark="tomorrow"
            aside={!skipped && !thoughts.length && <Button data-close-tomorrow-skip size="sm" variant="ghost" className="-ml-3" onClick={() => (chime('fold'), setSkipped(true))}>Nothing tonight</Button>}>
            {skipped && !thoughts.length ? (
              <Plain>Nothing on your mind tonight. <button type="button" onClick={() => (chime('slide'), setSkipped(false))} className="cursor-pointer font-medium text-foreground underline decoration-foreground/25 underline-offset-2 hover:decoration-foreground/60">Add one after all</button></Plain>
            ) : (
              <>
                <TomorrowLines night={night} label="Anything on your mind for tomorrow" />
                <TomorrowWhy />
              </>
            )}
          </Part>

          {/* Tomorrow's first task: the frog. */}
          <Part name="Tomorrow's one big thing" mark="frog">
            {forTomorrow.length ? (
              <>
                <div className="-mx-2">
                  <ClosingRows closing={candidates} row="flex" parent="px-2 pt-2" inset="ml-7">
                    {({ task, rides, fold }) => rides ? (
                      <span className="flex min-w-0 items-center gap-3 px-2 py-2 text-body text-muted-foreground"><span className={`min-w-0 truncate ${task.status === 'done' ? 'line-through' : ''}`}>{taskName(task.title).text}</span></span>
                    ) : (
                      <button type="button" role="radio" aria-checked={frog === task.id} onClick={() => pickFrog(task)}
                        className="flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-accent">
                        <span aria-hidden data-twig-anchor="" className="grid size-4 shrink-0 place-items-center rounded-full border-[1.5px]" style={{ borderColor: frog === task.id ? 'var(--tt-color-text-green)' : 'var(--muted-foreground)' }}>
                          {frog === task.id && <span className="size-2 shrink-0 rounded-full bg-[var(--tt-color-text-green)]" />}
                        </span>
                        <span dir="auto" className="min-w-0 flex-auto truncate text-body font-medium text-foreground">{taskName(task.title).text}</span>
                        <Tags tags={taskName(task.title).tags} go={false} />
                        {fold}
                        {task.dueAt && <span className="shrink-0 text-control text-muted-foreground">{when(task.dueAt, !!task.allDay)}</span>}
                      </button>
                    )}
                  </ClosingRows>
                </div>
                {frog && <p className="mt-2 text-control text-muted-foreground">First on tomorrow's list, and in the morning's report.</p>}
              </>
            ) : <Plain>Send a task to tomorrow above, then pick the one to start with.</Plain>}
          </Part>

          {/* One line for today's page; the notes added today beside it, to write it from, only when there is any. */}
          <Part name="Today in a line" mark="line">
            {lineKept ? (
              <p className="text-body text-foreground">{quoted(line.trim(), 80)} <span className="text-muted-foreground">is on today's page.</span></p>
            ) : (
              // The Journal's one place to write (WRITE_BOX), as the Day's page this line goes to: a ruled line was another kind
              // of input. ↵ keeps it, never the ↵ that picks a word in a Japanese or Chinese input (the editor waits for it).
              <div data-write-box data-close-field="line" className={`flex items-center gap-2 ${WRITE_BOX}`} onMouseDown={writeHere}>
                <PlainField handle={lineField} line journal vimStart="insert" value={line} onChange={setLine} placeholder="What today was, in a line" label="One line for today's page" className="min-w-0 flex-1 text-foreground"
                  onKey={(event) => void (event.key === 'Enter' && !event.shiftKey && (event.preventDefault(), void keepLine()))} />
                <Kbd>↵</Kbd>
              </div>
            )}
            {added.length > 0 && (
              <div data-close-added className="mt-5">
                <p className="text-control text-muted-foreground">Notes you added today</p>
                <ul className="mt-1.5 flex flex-col gap-1">
                  {added.slice(0, 5).map((one) => <li key={one.id} className="truncate text-control text-(--mf-muted-strong)">{one.private ? 'A private note' : one.title || 'Untitled'}</li>)}
                  {added.length > 5 && <li className="text-control text-muted-foreground">and {num(added.length - 5)} more</li>}
                </ul>
              </div>
            )}
          </Part>

          {/* The night's two questions, kept by day for the year's look back in Stats. */}
          <JournalQuestions day={today} heading={NAME} className={`${PART} *:mt-0 [&>h3]:[font-family:var(--mf-display)]`} />

        </div>

        {/* The signed end: the button, then, once pressed, the closing line, while the light dims round it. */}
        <div ref={end} data-close-end className="relative z-20 flex min-h-40 flex-col items-center justify-center gap-3 border-t border-border pt-12 text-center">
          {signed ? (
            <p data-close-signed className="m-0 animate-in text-[1.375rem] italic text-foreground fade-in-0 slide-in-from-bottom-1 duration-500" style={SERIF}>{signed}</p>
          ) : (
            <Button data-close-finish onClick={finish}>Close the day <Kbd>⌘↵</Kbd></Button>
          )}
        </div>
      </main>
      {/* The light, dimming once the day is signed: over the page, under its closing line. */}
      <div ref={dim} aria-hidden className="pointer-events-none fixed inset-0 z-10 bg-black opacity-0" />
    </div>
  )
}
