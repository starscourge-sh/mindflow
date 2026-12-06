import { FoldTitle, useFolded } from './fold-title'
import { useEffect, useState, type ReactNode } from 'react'
import { useReading } from '@/lib/reads-in'
import { CAPTURE_TYPES } from '../capture-kinds/capture-kind-picker'
import { chime } from '@/lib/sound'
import { issues, type Repeat } from '@/lib/issues'
import { unloaded, useLive, haligtree, type Item, type Settings } from '@/lib/haligtree'
import { toast } from './ui'
import { Rule } from './marks'
import { AnotherPicture, CoverDrag, CoverMenu, PictureCredit, Scenery, SceneWash, WHITE, pool, sceneCredit, useDayScene } from './scenery'
import { GrainFill, useCover, useCoversRead } from './grain'
import { openPass } from './pass'
import { KindBack, backLine, returning, type Returning } from './kind-back'
import { NextMark } from './milestones'
import { Branches } from './branches'
import { useTaskTime } from './task-time'
import { useMacEvents } from '@/lib/mac-calendar'
import { EventNotes } from './offers-about'
import { DayTimeline } from './day-timeline'
import { useSessionsSpan } from './session-span'
import { CalendarNote } from './week-fit'
import { DayEvents } from './calendar-events'
import { ago, dayjs, num } from '../../../../main/dates'
import { useMinute } from '@/lib/clock'
import { ArrowRight } from '@/components/ui/icons'

/**
 * The top of today's page, as a diary page opens: the day's painting with the day's name across it ("Sunday,
 * 6 December") and the weather under the name, as an old diary notes it ("19°C, patchy rain"). Nothing about the app:
 * the time, the days left in the year and what waits to be tidied are Home's (the owner, 6 Dec: the Journal "can no
 * longer be defended as any kind of 'report'"). It scrolls away with the page, so writing below is never covered.
 */

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
const say = (n: number): string => WORDS[n] ?? 'several'

/** The weather as a diary notes it: "19°C, patchy rain", never the forecast's "patchy rain nearby" or "possible". */
const diaryWeather = (said: string): string => said.replace(/\s+(nearby|possible)$/i, '')

/** A row under the tasks: a decision or experiment back, the deciding pass, an idea that keeps coming back, a clue, the review. */
type Row = { key: string; mark: ReactNode; title: string; text: string; run: () => void; extra?: ReactNode }


export function DayBrief({ day, onOpen, between }: {
  day: string
  /** The day's writing, under the day's name. */
  between?: ReactNode
  onOpen?: (type: string, id: string) => void
}): React.JSX.Element {
  // Folded by whoever would rather not see what comes back here, kept from day to day.
  const [backFolded, foldBack] = useFolded('journal-tasks')
  const now = useMinute()
  const taskTime = useTaskTime()
  // Today's weather, from the same source each capture's comes from; asked
  // again every half hour, and simply left out when off or offline.
  // Not asked yet (undefined) is not none (null): the line it ends is centred, so it waits for it.
  const [sky, setSky] = useState<string | null | undefined>(undefined)
  // Waited for only a moment: asked of the internet, it can be slow, and the page is not held for it.
  const [skyWaited, setSkyWaited] = useState(false)
  useEffect(() => {
    const enough = setTimeout(() => setSkyWaited(true), 250)
    return () => clearTimeout(enough)
  }, [])
  const half = Math.floor(now.getTime() / 1_800_000)
  useEffect(() => {
    let current = true
    void haligtree.weatherNow().then((said) => current && setSky(said), () => current && setSky(null))
    return () => void (current = false)
  }, [half])
  // Its folders still being looked through ('coming', the first time, a whole folder): never waited for. The painting's
  // room and the title's place are kept, and the painting comes in place when found.
  const found = useDayScene(day)
  const looking = found === 'coming'
  const scene = looking ? undefined : found
  // Scenery off, or no pictures: the day's grain cover, the same all day. Only once that is known: while the paintings
  // were still being read in, the grain cover showed first and the painting replaced it, a flash of a grainy gradient.
  const grain = useCover(scene === null ? `day:${day}` : null)
  const coversRead = useCoversRead()
  const settings = useLive(haligtree.settings, null as Settings | null)
  const waiting = useLive(haligtree.passWaiting, { tidy: 0, decide: 0 })
  const questions = useLive(() => haligtree.items('question'), [] as Item[], [], ['item'])
  // Decisions on their look-again day, experiments past their run-until.
  const back = useLive(returning, [] as Returning[], [], ['capture', 'item'])
  const backs = back.filter((one) => !one.private).slice(0, 2)
  // The same idea caught three times or more, among the last fortnight's captures.
  const repeats = useLive<Record<string, Repeat>>(async () => {
    const ids = (await haligtree.recent(14)).filter((one) => one.type === 'capture' && !one.private).map((one) => one.id).slice(0, 80)
    return ids.length ? issues.repeats(ids) : {}
  }, {} as Record<string, Repeat>, [], ['capture', 'item'])
  // Your Mac's calendar for the day, read only, when Settings has it on.
  const dayFrom = dayjs(day).startOf('day')
  const mac = useMacEvents(dayFrom.toDate(), dayFrom.add(1, 'day').toDate())
  // The day's focus sessions, running or done: blocks in the line by the hour, which they bring even with no calendar.
  const sessions = useSessionsSpan(dayFrom.valueOf(), dayFrom.add(1, 'day').valueOf())
  const lined = mac.events.length > 0 || sessions.length > 0
  // The day's page is drawn once all of these are in (lib/reads-in.tsx): drawn before, a question's clue and what comes
  // back came in one by one and pushed the page down. The weather is waited for a quarter of a second at most, asked of
  // the internet; its line's room is kept from the first frame, so it fades in late without moving the name.
  // The picture too: the words sit centred over it, or plain with none, so whether there is one is known first.
  useReading((!looking && (scene === undefined || (!scene && !coversRead))) || (sky === undefined && !skyWaited) || !settings || unloaded(waiting) || unloaded(questions) || unloaded(back) || unloaded(repeats) || unloaded(mac) || unloaded(sessions))
  const deciding = settings?.weeklyReview !== false && now.getDay() === settings?.weeklyDay && waiting.decide > 0
  const repeat = Object.entries(repeats).filter(([, one]) => !one.article).sort((a, b) => b[1].n - a[1].n)[0]
  const week = dayjs(now).subtract(7, 'day').toISOString()
  const clue = questions.filter((one) => !one.closedAt && !one.archivedAt && !one.private && one.clues > 0 && (one.updatedAt ?? '') >= week)
    .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))[0]

  // Today's tasks are not listed here (the owner, 5 Dec: "tasks feel like they are repeated on 2 different pages"): they
  // live in Tasks › Today, and Home's "Next up" leads with them. The page says only, in its one line, what is due.

  // Below the tasks, what else has come back today, each a row of the same list.
  const prompt: Row | null = deciding ? {
    key: 'decide',
    mark: <ArrowRight className="size-4" />,
    title: 'Decide what you set aside',
    text: 'Today is the day you set to decide on the things you put aside. Each one is waiting, with its choices.',
    run: () => openPass('decide')
  } : repeat ? {
    key: 'repeat',
    mark: <ArrowRight className="size-4" />,
    title: repeat[1].ids.find((one) => one.id === repeat[0])?.title ?? 'An idea you keep catching',
    text: `You noted this ${num(repeat[1].n)} times. Click to gather them into one page that links each one.`,
    // Made, then said with a way to open it and Undo: one click never leaves something you did not mean.
    run: () => void issues.repeatArticle(repeat[1].ids.map((one) => one.id)).then((article) => {
      chime('promote')
      toast(`Gathered ${num(repeat[1].n)} notes of the same idea into one page`,
        () => void haligtree.toBin(article).then(() => haligtree.forgetBinned('article', article)),
        'success', { label: 'Open', key: 'o', run: () => onOpen?.('article', article) })
    })
  } : clue ? {
    key: 'clue',
    mark: <ArrowRight className="size-4" />,
    title: clue.title,
    text: `A new clue came in ${ago(clue.updatedAt!)}. With ${say(clue.clues)} ${clue.clues === 1 ? 'clue' : 'clues'} now, it may be ready for an answer.`,
    run: () => onOpen?.('question', clue.id)
  } : null
  const rows: Row[] = [
    ...backs.map((one): Row => {
      const kind = CAPTURE_TYPES.find((type) => type.id === one.kind)
      const Mark = kind?.icon ?? ArrowRight
      return { key: one.id, mark: <Mark className="size-4" style={{ color: kind?.tint }} />, title: one.title, text: backLine(one), run: () => onOpen?.(one.type, one.id), extra: <KindBack one={one} onOpen={onOpen} flush /> }
    }),
    ...(prompt ? [prompt] : [])
    // Today's review is Home's call to make, with its count of new cards (home-brief.tsx): the Day said it again in a
    // second look (3 Dec pass), so it is said once, on Home.
  ]
  const named = sceneCredit(scene)
  const picture = !!scene || !!grain || looking
  // The weather line keeps its room whenever the weather is asked for, so the name never moves as it comes in.
  const weather = settings?.weather !== false
  const skySaid = sky ? diaryWeather(sky) : null

  return (
    <div className="pt-5 @min-[66rem]/page:pt-8">
      <div className="relative">
        {/* One height with a picture or without: the day's picture can come a beat after
            the page, and the page under it never moves when it does. */}
        {/* On the box edge, as the Week's and Month's pictures are (list-out): the sheet's words stand on the ink edge. */}
        <div className="mf-over-host list-out relative isolate h-[clamp(6rem,20vh,12rem)] overflow-hidden rounded-2xl">
          {(scene || grain || looking) && (
            <>
              {/* Still looking through the folders: the last painting's colours, or a paper wash, never a bare box. */}
              {scene
                ? <Scenery place="today" seed={`day:${day}`} mood={['day', 'dusk', 'night', 'interior']} className="absolute inset-0 -z-10" rounded="rounded-2xl" soft />
                : looking ? <SceneWash className="absolute inset-0 -z-10" rounded="rounded-2xl" />
                : grain && <GrainFill cover={grain} large shade="none" className="-z-10" />}
              {/* A soft dark pool behind the words, never a band: the
                  painting still reads at the edges, the title on any of it.
                  Only as dark as the painting needs: a light one gets the full
                  pool, a night one (already dark under white words) only a
                  touch, or a moonlit river read as a black slab.
                  Only once the painting is up: alone on the bare page it read
                  as a broken gradient for the moment the picture took. */}
              <div aria-hidden data-report-pool className="absolute inset-0 -z-10 transition-opacity duration-500 [[data-scene]:not([data-shown])~&]:opacity-0"
                style={{ backgroundImage: pool(scene?.light) }} />
            </>
          )}
          {/* White over the grain, or over the painting once it is up (turning white as it fades in, when it does); in
              the page's own colour until then, never white on the bare page. */}
          <h2 className={`flex size-full flex-col justify-center px-6 leading-[0.92] ${picture ? 'items-center text-center' : 'items-start'} ${grain ? WHITE : 'text-foreground ease-in-out [[data-scene][data-fades]~&]:transition-[color,text-shadow] [[data-scene][data-fades]~&]:duration-[900ms] [[data-scene][data-shown]~&]:text-white [[data-scene][data-shown]~&]:[text-shadow:0_1px_2px_rgb(0_0_0/0.25),0_4px_28px_rgb(0_0_0/0.35)]'}`}
            style={{ fontFamily: 'var(--font-heading)' }}>
            {/* The day's own name over its painting, as a diary page is headed: "Sunday, 6 December". */}
            <span data-day-title className="font-semibold tracking-[-0.02em] text-[clamp(1.5rem,6cqi,3rem)] text-balance">{dayjs(day).format('dddd, D MMMM')}</span>
            {/* Under it, the weather and nothing else, in plain diary words. Its room is kept while it is asked for, so it
                fades in where it will stand and the name never moves; off or offline, the line stays empty. */}
            {weather && (
              <span data-today-line className="mt-2.5 min-h-[1.5em] font-sans text-[clamp(0.8125rem,1.8cqi,0.9375rem)] leading-normal font-normal tracking-[0.01em] tabular-nums" style={picture ? undefined : { color: 'var(--muted-foreground)' }}>
                {skySaid && <span data-day-weather className="animate-in fade-in-0 duration-500">{skySaid}</span>}
              </span>
            )}
          </h2>
          {scene && <CoverDrag page={`day:${day}`} rounded="rounded-2xl" />}
          {/* Over the picture's corner, shown on hover, as a folder's cover has them (folder-view.tsx). */}
          {named && <span className="mf-over absolute right-2 bottom-2 z-10 flex rounded-lg bg-popover p-0.5 shadow-sm"><AnotherPicture page={`day:${day}`} /><CoverMenu page={`day:${day}`} /></span>}
        </div>
      </div>
      {/* The painting's name, under the banner, always there (the owner, 6 Dec: "i liked the attributation under the banner"). */}
      {named && <p data-day-credit className="m-0 mt-1.5 flex justify-end"><PictureCredit className="text-right">{named}</PictureCredit></p>}
      {/* The next marked day, counted down: a click changes it. */}
      <NextMark className="mt-3 -mx-1 px-1 py-1 hover:bg-foreground/[0.035]" />
      {/* The day's events from your Mac's calendar, read only, and the day's focus sessions, by the hour. */}
      {lined && (
        <DayTimeline events={mac.events} tasks={[]} sessions={sessions} now={now} done={() => false} pen={() => false} onTick={() => undefined} time={taskTime} />
      )}
      {/* The next event's notes from your book, a line before it. */}
      {day === dayjs(now).format('YYYY-MM-DD') && <EventNotes events={mac.events} now={now} onOpen={(type, id) => onOpen?.(type, id)} />}
      <CalendarNote said={mac} className="mt-5" />
      {between}
      {/* The day's own events, each a tap from a note about it. */}
      <DayEvents day={day} onOpen={onOpen} className="mt-8" />
      {rows.length > 0 && (
        <section className="@container mf-hand-ruled relative mt-8 border-t border-border/70 pt-6">
          <Rule seed={day} />
          {/* One column, on the page's own left edge as the words above: its heading over its list. */}
          <div className="flex flex-col gap-3">
            <FoldTitle folded={backFolded} onToggle={foldBack}><span className="text-lg leading-tight font-semibold text-foreground">Coming back to you</span></FoldTitle>
            {!backFolded && <Branches kids><ul className="min-w-0 divide-y divide-border/50">
              {rows.map((row) => (
                <li key={row.key} className="py-3">
                  <button type="button" onClick={() => (chime('open'), row.run())} className="group/row flex w-full items-start gap-3 text-left">
                    <span className="grid size-[1.125rem] shrink-0 translate-y-[0.1rem] place-items-center text-muted-foreground">{row.mark}</span>
                    <span className="min-w-0 flex-1">
                      <span className="private-text block truncate text-[0.9375rem] font-semibold text-foreground underline-offset-4 group-hover/row:underline group-hover/row:decoration-foreground/30">{row.title}</span>
                      <span className="mt-0.5 block text-sm leading-snug text-pretty text-muted-foreground">{row.text}</span>
                    </span>
                  </button>
                  {row.extra && <div className="mt-2 pl-[1.875rem]">{row.extra}</div>}
                </li>
              ))}
            </ul></Branches>}
          </div>
        </section>
      )}
      {/* "For tomorrow" is written in Tasks › Today and in Close the day, never here as well (the owner, 5 Dec). */}
    </div>
  )
}

