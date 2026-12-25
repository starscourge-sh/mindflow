import { ANSWER, READ, TAKE_BACK } from '../../../../main/waits'
import { Confetti } from './confetti'
import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Paperclip, Volume2, VolumeX, X as XSmall } from 'lucide-react'

// The theme's colours: this window has no editor, which is what usually brings them.
import '@/assets/styles/_variables.scss'
import { TICKS, abandoned, alarm, chime, sessionClock, tickSample } from '@/lib/sound'
import { keySaid } from '@/lib/keys'
import { bareSession, call, isSession, useAppearance, useLive, haligtree, type Elsewhere, type Focus, type LogEntry, type Settings } from '@/lib/haligtree'
import { useAlive } from '@/lib/use-alive'
import { Kbd, Tip, Typed } from './ui'
import { DotMatrix } from './dot-matrix'
import { Selfie } from './selfie'
import { ProgressBar } from './progress-bar'
import { clock as clockTime } from '@/lib/clock'
import { sessionEnd } from './session-span'
import { sleptSaid } from '@/lib/slept'
import { lengthSaid as timerSaid, nextStretch, stretchMs, type RoundsAt } from '@/lib/timer'
import { usePatience } from '@/lib/patience'
import { ArrowUpRight, Camera, Check, Screenshot, X } from '@/components/ui/icons'
import { breakMoment, type BreakMoment } from '@/lib/break-moment'
import { offerUndo, takeBack } from '@/lib/float-undo'
import { still } from '@/lib/motion'
import { hueVar, type Hue } from '@/lib/books'
import { said } from '@/lib/host'
import { PICTURE_LOST, Unreadable, readBytes, saveClipboardImage } from '@/extensions/image-drop'
import { LOOKABLE, lookAtPicture } from '@/components/image/image-look'
import { WhatStuck, stageWords, usePracticeGuard } from './practice-pill'
import { practices, startPractice, type Ended } from '@/lib/practices'
import { START_MIN, fillOf } from '../../../../main/practice-rules'
import { APP_NAME } from '../../../../main/name'
import { howLong } from '../../../../main/dates'
import { quoted } from '../../../../main/clip'
import { InkDot } from './dot'
import { PICTURE_END } from '../../../../main/media-words'
import type { TimerPlace } from '../../../../main/timer-place'
import { StripRoom, TimerShell } from './timer-shell'
import { BentMark, Ticks, markOf, ticksOf } from './timer-mark'

/** Its keys (timer.css): the one it hopes for filled in the ink, the rest a shade of it. */
const KEY = 'timer-key'
const MAIN = 'timer-key timer-main'
const ICON = 'timer-icon'

/** Where a set of rounds stands, work or a break; 'work' for anything that is not one. */
const roundsPhase = (rounds: string | null | undefined): string => {
  try {
    return rounds ? String((JSON.parse(rounds) as RoundsAt).phase ?? 'work') : 'work'
  } catch {
    return 'work'
  }
}

/** 59:55, or 1:02:03 past the hour. */
export const clock = (ms: number): string => {
  const s = Math.max(0, Math.round(ms / 1000))
  const [h, m, sec] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60]
  const two = (n: number): string => String(n).padStart(2, '0')
  return h ? `${h}:${two(m)}:${two(sec)}` : `${two(m)}:${two(sec)}`
}

/** Time worked so far: pauses do not count. */
export const worked = (focus: Focus, now = Date.now()): number =>
  now - new Date(focus.startedAt).getTime() - focus.pausedMs - (focus.pausedAt ? now - new Date(focus.pausedAt).getTime() : 0)

const glowScreen = (...args: Parameters<typeof window.api.glow>): void => window.api.glow(...args)

/**
 * A session or timer over: light around the screen's edge and a sound, one
 * pair for finished and another for called off.
 */
const glowEnd = (tone: 'done' | 'cancel'): void => {
  chime(tone === 'done' ? 'finish' : 'called')
  glowScreen(tone)
}

/** The glow's own window: the whole screen, see-through, lit at its edge for a moment. */
export function ScreenGlow(): React.JSX.Element | null {
  // Motion obeys Settings here too: no fade when it is off.
  useAppearance()
  const [glow, setGlow] = useState<{ tone: string; key: number; rounded: boolean } | null>(null)
  // A goal reached (main: haligtree:goal-made): confetti over the screen until it has fallen, then the window is put away.
  const [confetti, setConfetti] = useState<number | null>(null)
  useEffect(() => {
    document.documentElement.style.background = 'transparent'
    document.body.style.background = 'transparent'
    return window.api.onGlow((tone, rounded) => (tone === 'confetti' ? setConfetti(Date.now()) : setGlow({ tone, key: Date.now(), rounded: !!rounded })))
  }, [])
  return (
    <>
      {/* On a Mac's own screen, set in from the edge and rounded as its corners are, so no corner cuts the light off. */}
      {glow && <div key={glow.key} aria-hidden data-rounded={glow.rounded || undefined} className={`mf-glow mf-glow-${glow.tone}`} />}
      {confetti && <Confetti key={confetti} onOver={() => (setConfetti(null), window.api.glowOver())} />}
    </>
  )
}

/** The length and round a session is in now: what it rings for, once. */
const stretchOf = (focus: Focus): string => {
  try {
    const rounds = focus.rounds ? (JSON.parse(focus.rounds) as RoundsAt) : null
    return `${focus.id}:${rounds ? `${rounds.round}${rounds.phase}` : ''}:${focus.plannedMs}`
  } catch {
    return `${focus.id}::${focus.plannedMs}`
  }
}
/**
 * What the timer still knows as it is carried from its own window to the strip's and back (two pages, one timer): what
 * it has rung for with how often it has asked again since, and a thought half written.
 */
type Kept = { rang: [string, number][]; words?: [id: string, words: string] | null }
const readKept = (): Kept => {
  try {
    return { rang: [], ...(JSON.parse(localStorage.getItem('timer-kept') ?? '{}') as Partial<Kept>) }
  } catch {
    return { rang: [] }
  }
}
const keepAlong = (more: Partial<Kept>): void => {
  try {
    localStorage.setItem('timer-kept', JSON.stringify({ ...readKept(), ...more }))
  } catch {
    // Nowhere to keep it: it starts afresh in the other window, no more.
  }
}
const rungFor = (): { has: (stretch: string) => boolean; times: (stretch: string) => number; add: (stretch: string, asked?: number) => void } => {
  const all = new Map(readKept().rang)
  return {
    has: (stretch) => all.has(stretch),
    times: (stretch) => all.get(stretch) ?? 0,
    add: (stretch, asked = 0) => (all.delete(stretch), all.set(stretch, asked), keepAlong({ rang: [...all].slice(-8) }))
  }
}

/**
 * The session timer: small, your own mark bent into a circle that closes as the time goes, with its name and its time;
 * pressed, it opens to the rest. It floats on the desktop, sits in the Mac's notch or at the top of the strip at the
 * screen's edge, wherever it was put down (timer-shell.tsx draws each). Two pages can hold it, its own window's and the
 * strip's; only the one it sits in draws it, so there is only ever one to count and to ring.
 */
export function FocusPill(): React.JSX.Element | null {
  // Your Sounds, pack, volume and Motion here too: a window of its own still obeys them.
  useAppearance()
  return <TimerHere on="pill" />
}

export function TimerHere({ on }: { on: 'pill' | 'strip' }): React.JSX.Element | null {
  const [place, setPlace] = useState<TimerPlace | null>(null)
  useEffect(() => {
    const look = (): void => void window.api.focusPlace().then(setPlace)
    look()
    return window.api.onFocusPlaced(look)
  }, [])
  // Null until asked, so it never comes down in one place and then jumps to another.
  return place && (place.where === 'strip') === (on === 'strip') ? <Here place={place} /> : null
}

function Here({ place }: { place: TimerPlace }): React.JSX.Element | null {
  // Asked again as the one underneath (a timer under a session, or a session under a timer) runs out: it shows then, and rings.
  const [ranOut, setRanOut] = useState(0)
  const focus = useLive(haligtree.focusNow, undefined as Focus | null | undefined, [ranOut])
  // A session left running in another book by a switch: named, and a click goes back there.
  const elsewhere = useLive(haligtree.focusElsewhere, null as Elsewhere | null)
  const settings = useLive(haligtree.settings, null as Settings | null)
  const [now, setNow] = useState(Date.now())
  useEffect(() => void (focus?.nextEnd && now >= focus.nextEnd && setRanOut(focus.nextEnd)), [now, focus])

  // The session's clock, heard: ticking if asked for, the last ten seconds
  // tenser, nothing paused, over or in safe mode. Silenced as the pill goes.
  // A break is a rest: no clock ticks through it, however the session's is set.
  const resting = !!focus && (focus.kind === 'break' || roundsPhase(focus.rounds) !== 'work')
  const running = !!focus && !focus.pausedAt && !settings?.safeMode && !resting
  const timeLeft = focus?.plannedMs ? focus.plannedMs - worked(focus, now) : null
  // The seconds turn over when the time left crosses a half second (clock() rounds): drawn at that very moment, and the
  // tick heard then too, so the number and the tick are one beat. A half-second poll drew it up to half a second after
  // the tick, which landed on the wall clock's seconds instead (the owner, 2 Dec: "why is it not in sync?").
  const turn = timeLeft === null ? 0.5 : ((((timeLeft - 500) % 1000) + 1000) % 1000) / 1000
  useEffect(() => {
    const timer = setTimeout(() => setNow(Date.now()), Math.max(20, turn * 1000) + 4)
    return () => clearTimeout(timer)
  }, [now, turn])
  useEffect(() => sessionClock({ running, left: timeLeft, turn, tick: !!settings?.sessionTick, level: settings?.sessionTickVolume ?? 0.5, sound: settings?.sessionTickSound, under: settings?.sessionTickUnder === true }), [running, timeLeft, settings?.sessionTick, settings?.sessionTickVolume, settings?.sessionTickSound, settings?.sessionTickUnder])
  useEffect(() => () => sessionClock({ running: false, left: null, tick: false, level: 0 }), [])
  // A session just ended: the pill stays a moment to ask how it went.
  const [asked, setAsked] = useState<string | null>(null)
  // Whether it was ended before its time: the band offers Keep going rather than Go again.
  const [early, setEarly] = useState(false)
  // A bare session (no task) has no task to pick up on next time: How did it go is the last word.
  const [askedBare, setAskedBare] = useState(false)
  // A practice ended: what it came to, and What stuck? in place of How did it go.
  const [practiceEnded, setPracticeEnded] = useState<Ended | null | undefined>(undefined)
  // Keep going pressed: once that session is running again, the band gives way to its pill.
  // Cleared only then, so the window is never put away in the moment between.
  const resuming = useRef<string | null>(null)
  useEffect(() => void (focus && focus.id === resuming.current && (resuming.current = null, setAsked(null))), [focus])
  // Ended after working past its time: whether those minutes count is asked on the end screen too (main/overrun.ts).
  const [overAsk, setOverAsk] = useState<{ id: string; ms: number } | null>(null)
  // A session just abandoned: the pill stays a few seconds, saying so, with Undo.
  const [dropped, setDropped] = useState<string | null>(null)
  // A session ended while you were away (asleep, or long idle): said once you are back.
  const [away, setAway] = useState<Away | null>(null)
  // The Mac slept in a session and Settings ended it there: said once it wakes, as any time away is.
  useEffect(() => window.api.onFocusSlept((one) => {
    if (settings?.focusShows === 'note') window.api.nudge({ kind: 'away', id: one.id, goal: one.goal, endedAt: one.endedAt, timer: one.timer, breakOf: one.kind === 'break', idle: false, sleptAt: one.sleptAt, choice: one.choice })
    else setAway(one)
  }), [settings?.focusShows])
  // Another session started meanwhile: that question has gone by.
  useEffect(() => void (focus && focus.id !== asked && setAsked(null)), [focus]) // eslint-disable-line react-hooks/exhaustive-deps
  // Brought back by Undo, or another started: the note has done its job.
  useEffect(() => void (focus && (setDropped(null), setAway(null))), [focus])
  // A timer stopped, or a session ended with nothing to ask: the island folds
  // back up the way it came before the window goes. Told as the session goes,
  // in the same render, so the window is never hidden before the fold plays.
  const [folding, setFolding] = useState(false)
  const [was, setWas] = useState(focus)
  // One pill from nothing running to nothing running: a session that turns
  // into its break, or a break into the session again, morphs in place.
  const [slot, setSlot] = useState(0)
  if (focus !== was) {
    setWas(focus)
    if (was && focus === null && !asked && !dropped && !away) setFolding(true)
    if (focus && !was) setSlot((n) => n + 1)
  }
  // A question or a note took over from the fold: it carries on from there.
  useEffect(() => void ((asked || dropped || away || focus) && setFolding(false)), [asked, dropped, away, focus])
  // Nothing running, nothing asked, nothing folding: the pill goes away.
  useEffect(() => void (focus === null && !elsewhere && !asked && !dropped && !away && !folding && window.api.showFocus(false)), [focus, elsewhere, asked, dropped, away, folding])

  // After a session: the same shell, holding what is asked of it or said about it.
  const after = away && !focus ? 'away' : dropped && !focus ? 'abandoned' : asked ? 'ask' : null
  if (after) {
    return (
      <After stage={after} id={(after === 'away' ? away!.id : after === 'abandoned' ? dropped : asked)!} away={away} place={place} early={early} bare={askedBare} practice={practiceEnded} overMs={overAsk?.id === asked ? overAsk.ms : 0}
        onBack={() => void (resuming.current = asked)}
        // Left alone after ending early, it folds away whole.
        onFold={() => (setFolding(true), setAsked(null))}
        // The end screen's one way out: Done, its cross and Esc all land here, and nothing else is asked after it.
        onDone={after === 'away' ? () => setAway(null) : after === 'abandoned' ? () => setDropped(null) : () => (setFolding(true), setAsked(null), setOverAsk(null), setPracticeEnded(undefined))} />
    )
  }
  if (focus) {
    // One timer from nothing running to nothing running: another run in it opens or shuts in place.
    return <Timer key={slot} place={place} focus={focus} settings={settings} now={now} onEnded={(id, ended, bare, practice) => void haligtree.overOf(id).then((one) => one, () => null).then((one) => {
      setOverAsk(one?.state === 'draft' ? { id, ms: one.ms } : null)
      setEarly(ended)
      setAskedBare(bare)
      setPracticeEnded(practice)
      setAsked(id)
    })} onAbandoned={setDropped} onAway={(one) => (settings?.focusShows === 'note'
      // The time kept in the note: no timer on screen to say it, so Haligtree's nudge card does.
      ? window.api.nudge({ kind: 'away', id: one.id, goal: one.goal, endedAt: one.endedAt, timer: one.timer, breakOf: one.kind === 'break', idle: one.how === 'idle' })
      : setAway(one))} />
  }
  if (folding) return <After stage="bye" id="" place={place} onDone={() => setFolding(false)} />
  if (elsewhere) return <InAnotherBook focus={elsewhere} settings={settings} now={now} place={place} />
  return null
}

/**
 * A session left running in another book (“Keep it running” as you switched):
 * the book's name, its goal and time, and a click takes you back to it. Only
 * read from that book: nothing here pauses, ends or writes to it.
 */
function InAnotherBook({ focus, settings, now, place }: { focus: Elsewhere; settings: Settings | null; now: number; place: TimerPlace }): React.JSX.Element {
  const alive = useAlive()
  const done = worked(focus, now)
  const left = focus.plannedMs ? focus.plannedMs - done : null
  const over = left !== null && left <= 0
  const share = over ? 1 : focus.plannedMs ? done / focus.plannedMs : (done % 3600_000) / 3600_000
  const time = focus.pausedAt ? 'Paused' : over ? 'Time’s up' : clock(left ?? done)
  const mark = (big: boolean): React.JSX.Element => <BentMark kind={markOf(settings)} share={share} ms={focus.plannedMs} bold={!big} moving={alive && !focus.pausedAt && !over} className={big ? 'absolute inset-0 size-full' : '-mr-[3px] size-[22px] shrink-0'} />
  return (
    <TimerShell place={place} tone={over ? 'up' : focus.kind === 'break' ? 'break' : 'work'} open={false} name={`In ${focus.bookName}: ${focus.goal}`} said={time}
      label={`${focus.goal} is running in ${focus.bookName}. Click to go back there`} marks={{ 'data-focus-elsewhere': focus.book }}
      onPress={() => (chime('tap'), void window.api.haligtree('books:go', focus.book))}
      mark={mark(false)} time={time} ring={<span className="relative grid size-full place-items-center">{mark(true)}<InkDot ink={focus.color ? hueVar(focus.color as Hue) : 'var(--timer-lit)'} size={2} /></span>}
      row={<>
        {mark(false)}
        <InkDot ink={focus.color ? hueVar(focus.color as Hue) : 'var(--timer-lit)'} size={2} />
        <span className="max-w-[45%] shrink-0 truncate font-semibold">In {focus.bookName}</span>
        <span className="private-text min-w-0 flex-1 truncate">{focus.goal}</span>
        <span className="shrink-0 font-semibold tabular-nums">{time}</span>
      </>} />
  )
}

/** A planned length as said under the time: "25 min", or "30 sec" for one under a minute. */
export const lengthSaid = (ms: number): string => (ms < 60_000 ? `${Math.max(1, Math.round(ms / 1000))} sec` : timerSaid(Math.round(ms / 60_000) * 60_000))

/** A session ended while you were away, as the main process says it: when it ended and why. */
export type Away = { id: string; endedAt: string; timer: boolean; kind: string | null; how: 'asleep' | 'idle'; goal: string; /** Ended by the Mac's sleep, as Settings says: when it slept, and finished or abandoned there. */ sleptAt?: string; choice?: 'abandon' | 'finish' }
/** What “+10 min” adds: ten minutes from the planned end, or from now once past it. */
export const MORE = 10 * 60_000
/** How long the time takes to roll up to its new length. */
const ROLL = 700
/** Untouched this long, past a session's time (or in one with no length), you are away. */
const IDLE_OVER = 15 * 60_000
/** A focus session past its time keeps counting the minutes you work (main/overrun.ts): it closes itself only after this long untouched. */
const IDLE_OVERRUN = 2 * 3600_000
/** A session that counts its minutes past the end: a focus session with a length, never a timer, a break or a practice. */
const overruns = (one: Focus): boolean => !!one.plannedMs && !one.practiceId && one.kind !== 'break' && (one.taskId !== '' || one.kind === 'focus')
const IDLE_OPEN = 45 * 60_000
// “Start the next round by itself” waits for you if the Mac has been untouched this long (seconds) as the break ends.
const AWAY_FROM_BREAK = 120
/** Time's up and unanswered: asked again this many minutes after the end, a little more each time, then left be. */
const NUDGES = [3, 6, 11]
/** Inside quiet hours (Settings): a nudge shows but makes no sound. */
const quietNow = (settings: Settings | null): boolean => {
  if (!settings?.quietStart || !settings.quietEnd || settings.quietStart === settings.quietEnd) return false
  const time = new Date().toTimeString().slice(0, 5)
  return settings.quietStart <= settings.quietEnd ? time >= settings.quietStart && time < settings.quietEnd : time >= settings.quietStart || time < settings.quietEnd
}

/** What was dropped or pasted onto the timer, to go with the thought it is on. */
type Attachment = { url: string; name: string; picture: boolean }
const PICTURE_TYPES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif', 'image/bmp', 'image/svg+xml', 'image/heic'])

/** Short lines a break says in turn, under its cup: playful, never an order. */
const BREAK_LINES = ['Break time', 'Stretch a little', 'Look at something far away', 'Water, maybe?', 'Shoulders down', 'Breathe out slowly', 'Stand up, walk about', 'Unclench your jaw', 'Nothing to do for a bit']

/** How long a break's card holds the timer open to be read, unless pointed at. */
const MOMENT_SHOWN = 8000

function Timer({ focus, settings, now, place, onEnded, onAbandoned, onAway }: { focus: Focus; settings: Settings | null; now: number; place: TimerPlace; onEnded: (id: string, early: boolean, bare: boolean, practice?: Ended | null) => void; onAbandoned: (id: string) => void; onAway: (away: Away) => void }): React.JSX.Element {
  // Kept by stretch: back on screen after the other's time was up, or carried to the strip, one already rung for does not ring again.
  const [rang] = useState(rungFor)
  // Its mark's flicker and run: only with Motion on and the timer on screen.
  const alive = useAlive()
  // The five-second rule (Settings): a session just begun counts 5, 4, 3, 2, 1
  // with a tick each, its clock held until the count is done. Asked again for
  // each run the pill shows, since one pill can go from a break to the session again.
  const [count, setCount] = useState<number | null>(null)
  // Held since the moment it began: how the main process starts one with the rule on. Another shown in its place: no count.
  // The count is over once the session on screen is let go, never before: “Paused” stood there for a moment as it began.
  const letGo = focus.pausedAt !== focus.startedAt || !!focus.pausedMs
  useEffect(() => setCount(letGo ? null : 5), [focus.id, letGo])
  useEffect(() => {
    if (count === null) return
    if (count === 0) return void haligtree.resumeSession(focus.id).then(() => chime('on'))
    // The first count is the start's own moment: whatever started it has just made its sound.
    if (count < 5) chime('tick')
    const next = setTimeout(() => setCount(count - 1), 1000)
    return () => clearTimeout(next)
  }, [count]) // eslint-disable-line react-hooks/exhaustive-deps

  // --- small, or open. A press opens it, and it has the keys until you press its time again, press elsewhere or press
  // Esc. It opens by itself to ask (time's up, a practice's 5 minutes, a break's card), without taking the keys.
  const [pressed, setPressed] = useState(false)
  const [asking, setAsking] = useState(false)
  // How many times an unanswered Time's up has asked again (capped, see NUDGES).
  const [nudged, setNudged] = useState(() => rang.times(stretchOf(focus)))
  const nudgedTo = (times: number): void => (setNudged(times), rang.has(stretch) ? rang.add(stretch, times) : undefined)
  // Another run in the same timer (a session's break, or the session again): it asks afresh.
  const firstId = useRef(focus.id)
  useEffect(() => {
    if (focus.id === firstId.current) return
    firstId.current = focus.id
    setAsking(false)
    setNudged(0)
  }, [focus.id])
  // A file held over it.
  const [carried, setCarried] = useState(false)
  // A thought half written goes with it from its window to the strip's.
  const [words, setWords] = useState(() => {
    const was = readKept().words
    return was?.[0] === focus.id ? was[1] : ''
  })
  useEffect(() => keepAlong({ words: words.trim() ? [focus.id, words] : null }), [words, focus.id])
  const [attached, setAttached] = useState<Attachment | null>(null)
  const [denied, setDenied] = useState<false | 'refused' | 'asked' | 'restart' | 'blank'>(false)
  // While it says the screen cannot be seen, it asks again whenever the pill
  // comes to the front and every two seconds (a panel is rarely in front), so
  // it follows System Settings: gone once allowed, or asking for a restart.
  useEffect(() => {
    if (!denied) return
    const look = (): void => void window.api.screenAccess().then((now) => {
      if (now === 'on') (setDenied(false), chime('pin'))
      else if (now === 'restart') setDenied('restart')
    })
    window.addEventListener('focus', look)
    const every = setInterval(look, 2000)
    return () => (window.removeEventListener('focus', look), clearInterval(every))
  }, [denied])
  // The camera, open for a selfie.
  const [selfie, setSelfie] = useState(false)
  // Stop pressed before the time is up: the pill asks, in place, whether to count it.
  const [stopping, setStopping] = useState(false)
  // A bare session's name being typed, in place of its goal.
  const [naming, setNaming] = useState(false)
  // A break's one card come back (lib/break-moment.ts), held open a moment to be read.
  const [moment, setMoment] = useState<BreakMoment | null>(null)
  const [showing, setShowing] = useState(false)
  // A practice (main/practices.ts): its own bar, one ask at 5 whether to keep
  // going (never a stop), a pause when nobody is at the Mac, and one ask at twice the target.
  const practiceTarget = focus.practiceTarget ?? null
  const guard = usePracticeGuard(focus, worked(focus, now))
  const [sounds, setSounds] = useState(false)
  // Folded while it asked: not opened again by the same ask.
  const [hushed, setHushed] = useState(false)
  useEffect(() => setHushed(false), [guard.asking, guard.five])
  const strip = useContext(StripRoom)
  const asks = asking || showing || carried || (!hushed && (guard.asking || guard.five))
  // On the strip a goal's card may be open: it asks once that is folded, and says so beside its ring until then.
  const open = pressed || (asks && !strip?.open)
  const field = useRef<HTMLInputElement>(null)
  // Shut, the camera goes off with it: never on out of sight.
  useEffect(() => void (!open && setSelfie(false)), [open])
  // Words half typed wait in the field.
  const fold = (quietly = false): void => {
    field.current?.blur()
    for (const off of [setPressed, setAsking, setShowing, setDenied, setSelfie, setStopping, setNaming, setSounds] as ((on: false) => void)[]) off(false)
    setHushed(true)
    if (!quietly) chime('fold')
  }
  const press = (): void => (open ? fold() : (chime('open'), setPressed(true)))
  // Another card opened on the strip: this one folds for it.
  useEffect(() => void (strip?.open && pressed && fold(true)), [strip?.open]) // eslint-disable-line react-hooks/exhaustive-deps
  // On the strip, whose window takes no keys of its own (main's makeNotch): only while it is open.
  useEffect(() => {
    if (place.where !== 'strip') return
    window.api.timerKeys(open, pressed)
    return () => window.api.timerKeys(false, false)
  }, [place.where, open, pressed])
  // The pointer on it, and whether it has been since it opened.
  const [over_, setOver] = useState(false)
  const seen = useRef(false)
  // Shut by whatever shut it, the next opening is a new one: a break's end came up and folded a second later, before it was read (25 Dec).
  useEffect(() => void (seen.current = open && (over_ || seen.current)), [over_, open])
  const menuOpen = useRef(false)
  /** The right-click menu over it, a window of its own: pressing there is not pressing elsewhere. */
  const menuShown = <T,>(shown: Promise<T>): Promise<T> => {
    menuOpen.current = true
    return shown.finally(() => {
      menuOpen.current = false
      void window.api.focusPointer().then(setOver)
    })
  }
  const shape = useRef({ open, pressed, stopping, fold, away: false })
  shape.current = { open, pressed, stopping, fold, away: !!denied || selfie }
  useEffect(() => {
    // Pressed elsewhere, or another window brought forward: it folds, unless it is what sent you there (allowing the screen or the camera).
    const elsewhere = (): void => void (shape.current.pressed && !shape.current.away && !menuOpen.current && shape.current.fold(true))
    const key = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented || !shape.current.open) return
      event.preventDefault()
      // Asking whether to count it: Esc keeps it running, and only then folds.
      if (shape.current.stopping) return void (chime('fold'), setStopping(false))
      shape.current.fold()
    }
    window.addEventListener('blur', elsewhere)
    window.addEventListener('keydown', key)
    return () => (window.removeEventListener('blur', elsewhere), window.removeEventListener('keydown', key))
  }, [])
  // Opened by itself and seen: it folds a second after the pointer has left it. Never while the keys are in it.
  useEffect(() => {
    if (!open || over_ || !seen.current || (pressed && document.hasFocus())) return
    const later = setTimeout(() => ((seen.current = false), fold(true)), 1000)
    return () => clearTimeout(later)
  }, [open, over_, pressed]) // eslint-disable-line react-hooks/exhaustive-deps

  const done = worked(focus, now)
  const left = focus.plannedMs ? focus.plannedMs - done : null
  // This session's log, as it grows. A bare session (no task) has one too: only a timer, a break or rounds do not.
  const timer = !isSession(focus)
  const bare = bareSession(focus)
  // Its task, at its Sessions part, in the main window brought forward; a bare session's log is on the day's page.
  const openSession = (): void => (chime('open'), bare ? window.api.openInHome('view', 'day') : window.api.openInHome('task', focus.taskId, 'sessions'))
  const entries = useLive(() => (timer ? Promise.resolve([] as LogEntry[]) : haligtree.sessionLog(focus.id)), [] as LogEntry[], [focus.id])

  // Pomodoro rounds ("4x25"): which round, and work or a break.
  const rounds = useMemo((): RoundsAt | null => {
    try {
      return focus.rounds ? (JSON.parse(focus.rounds) as RoundsAt) : null
    } catch {
      return null
    }
  }, [focus.rounds])
  const resting = !!rounds && rounds.phase !== 'work'
  // A break, of either kind: its own colours, cup, words and sounds.
  const onBreak = resting || focus.kind === 'break'
  const over = left !== null && left <= 0
  const paused = !!focus.pausedAt

  // --- a break's one card: a gem to recall, or a line from a year ago, come
  // back in the one moment you are told to stop (lib/break-moment.ts). Once a
  // break, held open a few seconds to be read (longer under the pointer),
  // skipped with its ×; never in the work part, and gone as the break ends.
  const momentFor = useRef<string | null>(null)
  const momentAt = useRef(0)
  const momentEvent = useRef<Promise<number> | null>(null)
  const restKey = `${focus.id}:${rounds ? `${rounds.round}${rounds.phase}` : ''}`
  // Asked once a break, and kept only if that break is still on when it comes
  // (read from a ref, not a cleanup, so a page run twice by React asks once).
  const restingNow = useRef(restKey)
  restingNow.current = onBreak && !over ? restKey : ''
  useEffect(() => {
    if (!onBreak || over || momentFor.current === restKey) return
    momentFor.current = restKey
    void breakMoment().then((one) => {
      if (!one || restingNow.current !== restKey) return
      momentAt.current = Date.now()
      momentEvent.current = one.open?.type === 'capture' ? call<number>('hints:shown', one.open.id) : null
      setMoment(one)
      setShowing(true)
    })
  }, [onBreak, over, restKey])
  useEffect(() => {
    if (!showing) return
    const read = setTimeout(() => setShowing(false), MOMENT_SHOWN)
    return () => clearTimeout(read)
  }, [showing])
  // How long it stayed, kept as a hint's is: what tells the hints what stops you.
  const letMomentGo = (): void => {
    const ms = Date.now() - momentAt.current
    if (moment) void momentEvent.current?.then((one) => window.api.hints.dwell(one, ms))
    setMoment(null)
    setShowing(false)
  }
  useEffect(() => void ((!onBreak || over) && moment && letMomentGo()), [onBreak, over]) // eslint-disable-line react-hooks/exhaustive-deps

  // --- away: nobody has touched the Mac for a long while (idle time comes
  // from the system). The main process ends the session at the time it should
  // have ended and the band says so, rather than counting hours of nothing. A
  // session still within its time while idle is left be. Sleep is the main
  // process's to answer, as Settings says (“When the Mac sleeps”); the
  // heartbeat only tells the pill it has just woken.
  const beat = useRef(Date.now())
  const latest = useRef({ focus, paused, onAway })
  latest.current = { focus, paused, onAway }
  const leaving = useRef(false)
  const goAway = (from: number): void => {
    const { focus: one, paused: held } = latest.current
    if (held || leaving.current) return
    leaving.current = true
    void haligtree.awaySession(one.id, from).then((ended) => {
      leaving.current = false
      if (ended) latest.current.onAway({ ...ended, goal: one.goal })
    }, () => void (leaving.current = false))
  }
  useEffect(() => {
    const heart = setInterval(() => {
      const at = Date.now()
      beat.current = at
    }, 5000)
    const idle = setInterval(() => void window.api.idleSeconds().then((seconds) => {
      const { focus: one } = latest.current
      const quiet = seconds * 1000
      if (quiet >= (overruns(one) ? IDLE_OVERRUN : one.plannedMs ? IDLE_OVER : IDLE_OPEN)) goAway(Date.now() - quiet)
    }), 30_000)
    return () => (clearInterval(heart), clearInterval(idle))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Just woken (the heartbeat has not caught up): no alarm yet, the away check speaks first.
  const woke = now - beat.current > 90_000

  // Time is up: the screen's edge glows with a bell, once, and the pill opens to ask until you act.
  // A round that is not the last goes straight on to its break, or a break to the next round.
  // Its planned length is part of the stretch, so a session given ten more minutes rings again at its new end.
  const stretch = stretchOf(focus)
  if (over && !rang.has(stretch) && !woke) {
    rang.add(stretch)
    const next = rounds && nextStretch(rounds)
    if (next) {
      // A break starts with its own sound, airy and soft; its end calls you back, bright.
      const go = (): void => {
        chime(next.phase === 'work' ? 'breakOut' : 'breakIn')
        glowScreen('done')
        void haligtree.nextRound(focus.id, { round: next.round, phase: next.phase, ms: stretchMs(next) })
      }
      // A break over with nobody at the Mac (two minutes untouched): the next round waits and asks with “Go again”, as a session's does.
      if (next.phase !== 'work') go()
      else void window.api.idleSeconds().then((idle) => (idle >= AWAY_FROM_BREAK ? (chime('breakOut'), glowScreen('done'), setHeldAt(stretch), setAsking(true), nudgedTo(0)) : go()), go)
    } else if (focus.kind === 'break' && settings?.autoNextRound) {
      // “Start the next round by itself” (Settings): the break over, the session before it starts again, no click.
      // With nothing to go back to, or nobody at the Mac (two minutes untouched), it asks as it would have.
      chime('breakOut')
      glowScreen('done')
      const ask = (): void => (setAsking(true), nudgedTo(0))
      void window.api.idleSeconds().then((idle) => (idle >= AWAY_FROM_BREAK ? ask() : haligtree.againSession().then((id) => void (!id && ask()))), ask)
    } else {
      // A break over calls you back brightly; the end of a session or countdown, the alarm clock's rings.
      if (onBreak) chime('breakOut')
      else alarm()
      glowScreen('done')
      setAsking(true)
      nudgedTo(0)
    }
  }

  // --- unanswered: asked again after 3, 6 and 11 minutes, a little more each
  // time (a soft bell and the island opening; then two bells and the screen's
  // edge), then left be. Never while you are away from the Mac, never a sound
  // in quiet hours or with Sounds off, and never with the pill paused.
  const [retry, setRetry] = useState(0)
  const overBy = useRef(0)
  // Rounds held after a break (nobody at the Mac): the next one starts on “Go again”.
  const [heldAt, setHeldAt] = useState<string | null>(null)
  const held = heldAt === stretch
  const roundOn = (): void => {
    const next = rounds && nextStretch(rounds)
    if (!next) return
    chime('breakOut')
    setHeldAt(null)
    setAsking(false)
    void haligtree.nextRound(focus.id, { round: next.round, phase: next.phase, ms: stretchMs(next) })
  }
  overBy.current = over ? -(left ?? 0) : 0
  useEffect(() => {
    if (!over || paused || nudged >= NUDGES.length || (rounds && nextStretch(rounds) && !held)) return
    // A QA run can set window.haligtreeNudges to shorter minutes.
    const at = (window as { haligtreeNudges?: number[] }).haligtreeNudges ?? NUDGES
    const wait = Math.max(1000, at[nudged] * 60_000 - overBy.current)
    const later = setTimeout(() => void window.api.idleSeconds().then((idle) => {
      if (idle >= 60) return void setTimeout(() => setRetry((n) => n + 1), 60_000)
      nudgedTo(nudged + 1)
      setAsking(true)
      if (!quietNow(settings)) chime(nudged === 0 ? 'nudge' : 'nudgeMore')
      if (nudged > 0) glowScreen('done')
    }), wait)
    return () => clearTimeout(later)
  }, [over, paused, nudged, retry]) // eslint-disable-line react-hooks/exhaustive-deps

  // --- more time: the planned length grows, from anywhere (the pill,
  // its menu, ⌘K or ⌃⌥⌘=), and the time rolls up to it rather than jumping,
  // with a small wind of the crown.
  // Told in the render that brings the new length, so the roll starts from the time last shown.
  const [plan, setPlan] = useState({ id: focus.id, ms: focus.plannedMs, startedAt: focus.startedAt })
  const shownLeft = useRef<number | null>(left)
  const [roll, setRoll] = useState<{ from: number; at: number } | null>(null)
  const [grew, setGrew] = useState(0)
  if (plan.id !== focus.id || plan.ms !== focus.plannedMs || plan.startedAt !== focus.startedAt) {
    setPlan({ id: focus.id, ms: focus.plannedMs, startedAt: focus.startedAt })
    if (plan.id === focus.id && plan.startedAt === focus.startedAt && plan.ms && focus.plannedMs && focus.plannedMs > plan.ms) {
      setGrew((n) => n + 1)
      if (!still()) setRoll({ from: Math.max(0, shownLeft.current ?? 0), at: performance.now() })
    }
  }
  useEffect(() => {
    if (!grew) return
    chime('more')
    setAsking(false)
    nudgedTo(0)
  }, [grew])
  const [, setFrame] = useState(0)
  useEffect(() => {
    if (!roll) return
    // A frame's worth at a time, on a timer rather than animation frames, so it rolls even in a window the Mac thinks is covered.
    let frame: ReturnType<typeof setTimeout>
    const step = (): void => {
      if (performance.now() - roll.at >= ROLL) return setRoll(null)
      setFrame((n) => n + 1)
      frame = setTimeout(step, 16)
    }
    frame = setTimeout(step, 16)
    return () => clearTimeout(frame)
  }, [roll])
  const rolled = roll ? 1 - (1 - Math.min(1, (performance.now() - roll.at) / ROLL)) ** 3 : 1
  const leftShown = roll && left !== null ? roll.from + (left - roll.from) * rolled : left
  shownLeft.current = leftShown
  const extend = (ms = MORE): void => void haligtree.extendSession(focus.id, ms).then((planned) => planned === false && chime('nope'))
  // A break, or a session finished, can go again: the last session kept, same task and length.
  const lastKept = useLive(() => (focus.kind === 'break' ? haligtree.lastSession() : Promise.resolve(null)), null as Awaited<ReturnType<typeof haligtree.lastSession>>, [focus.kind])
  // A plain timer ("5m tea") or a set of rounds, over: started again as it first was, in the same pill.
  const timerAgain = (): void => void (rounds
    ? haligtree.startRounds(focus.goal, { rounds: rounds.rounds, workMs: rounds.workMs, breakMs: rounds.breakMs, longMs: rounds.longMs })
    : haligtree.startTimer(focus.goal, (focus.plannedMs ?? 0) - (focus.extendedMs ?? 0))).then(() => (chime('anew'), glowScreen('done')))
  const again = (): void => void haligtree.againSession().then((id) => (id ? (chime('anew'), glowScreen('done')) : chime('nope')))

  // How far through, its mark drawn to it: a practice goes toward its target, one with no length once round an hour.
  const whole = focus.plannedMs ?? (practiceTarget ? practiceTarget * 60_000 : null)
  const share = over ? 1 : focus.plannedMs ? Math.min(1, Math.max(0, 1 - (leftShown ?? 0) / focus.plannedMs)) : whole ? Math.min(1, done / whole) : (done % 3600_000) / 3600_000
  const last = left !== null && left > 0 && left <= 60000
  // --- the log: a thought, maybe with a picture or a file, stamped now
  // A file that will not open (Apple Notes hands over a pointer into its own
  // folder) is never the end of it: a paste takes the clipboard's own picture
  // instead, or keeps the words that came with it and says so plainly.
  const keepFile = async (file: File, words?: string): Promise<void> => {
    let picture = PICTURE_TYPES.has(file.type)
    let url: string | null | undefined
    try {
      const bytes = await readBytes(file)
      url = picture ? await window.api.saveImage(file.type, bytes) : await window.api.saveFile(file.name || 'file', bytes)
    } catch (cause) {
      if (!(cause instanceof Unreadable)) throw cause
      url = words === undefined ? null : await saveClipboardImage()
      if (url) picture = true
      else {
        if (words) setWords((now) => now + words)
        return said(words === undefined ? cause.message : PICTURE_LOST, false)
      }
    }
    if (!url) return chime('nope')
    setAttached({ url, name: file.name || (picture ? 'Picture' : 'File'), picture })
    setDenied(false)
    chime('pin')
    field.current?.focus()
  }
  const shoot = async (): Promise<void> => {
    chime('tap')
    setSelfie(false)
    const shot = await window.api.focusShot()
    if (shot && 'url' in shot) {
      setAttached({ url: shot.url, name: `Screenshot ${clockTime(new Date().toISOString())}`, picture: true })
      setDenied(false)
      chime('shutter')
    } else setDenied(shot && 'restart' in shot && shot.restart ? 'restart' : shot && 'blank' in shot && shot.blank ? 'blank' : shot && 'asked' in shot && shot.asked ? 'asked' : 'refused')
    field.current?.focus()
  }
  // A selfie: the camera opens in the pill, and what is kept waits here like a screenshot.
  const selfieKept = (url: string): void => {
    setSelfie(false)
    setAttached({ url, name: `Picture ${clockTime(new Date().toISOString())}`, picture: true })
    setDenied(false)
    chime('pin')
    field.current?.focus()
  }
  const add = async (): Promise<void> => {
    const text = words.trim()
    if (!text && !attached) return
    const entry = await haligtree.logToSession(focus.id, text, attached?.url ?? null, attached?.name ?? null)
    if (!entry) return chime('nope')
    setWords('')
    setAttached(null)
    setDenied(false)
    chime('logged')
  }
  // A bare session named in place: Enter keeps it, Escape leaves it as it was.
  const [name, setName] = useState('')
  const startNaming = (): void => (chime('tap'), setName(focus.goal === 'Focus' ? '' : focus.goal), setNaming(true))
  const keepName = (): void => {
    setNaming(false)
    if (name.trim() === (focus.goal === 'Focus' ? '' : focus.goal)) return
    void haligtree.nameSession(focus.id, name).then((ok) => chime(ok ? 'noted' : 'nope'))
  }
  // What it is, at the top of the open card: a session's opens its task, a bare one's is given with a click.
  const title = onBreak ? (rounds?.phase === 'long' ? 'Long break' : 'Break') : focus.goal || (timer ? 'Timer' : 'Focus')
  const restWords = <BreakLine first={title} still={still() || paused || over} />
  const named = (className: string): React.JSX.Element => naming ? (
    <input autoFocus data-bare-name-field aria-label="Name this session" value={name} placeholder="Name this session" onChange={(event) => setName(event.target.value)} onBlur={keepName}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) (event.preventDefault(), keepName())
        if (event.key === 'Escape') (event.preventDefault(), event.stopPropagation(), setNaming(false), chime('fold'))
      }}
      className="pointer-events-auto -mx-1.5 min-w-0 flex-1 rounded-md bg-foreground/[0.08] px-1.5 text-[15px] leading-[22px] font-semibold outline-none placeholder:font-normal placeholder:text-muted-foreground" />
  ) : timer ? <span data-timer-name className={`private-text min-w-0 flex-1 text-[15px] leading-[19px] font-semibold tracking-[-0.01em] ${className}`}>{onBreak ? restWords : title}</span> : (
    <span className="flex min-w-0 flex-1 items-start gap-0.5">
      <Tip label={practiceTarget ? 'Open this practice' : bare ? (focus.goal && focus.goal !== 'Focus' ? 'Rename this session' : 'Name this session') : 'Open the task'}>
        <button type="button" data-session-goal={practiceTarget ? 'practice' : bare ? 'bare' : 'task'} onClick={practiceTarget ? () => (chime('open'), window.api.openInHome('practice', focus.practiceId ?? 'new')) : bare ? startNaming : openSession}
          className={`private-text pointer-events-auto min-w-0 cursor-pointer text-left text-[15px] leading-[19px] font-semibold tracking-[-0.01em] decoration-foreground/30 underline-offset-2 outline-none hover:underline focus-visible:underline ${className}`}>
          {title}
        </button>
      </Tip>
      {/* A bare session has no task to open: the day's page holds its log. */}
      {bare && (
        <Tip label="Open today's page">
          <button type="button" data-session-open aria-label="Open today's page" onClick={openSession} className={`${ICON} pointer-events-auto -my-1`}><ArrowUpRight /></button>
        </Tip>
      )}
    </span>
  )
  const newest = [...entries].reverse().slice(0, 3)
  const more = entries.length - newest.length

  const upSaid = onBreak ? 'Break’s over' : 'Time’s up'
  // Past the end: how it went, and how long ago, once that is a minute or more. A session you keep working in says
  // instead how many minutes you have worked past it, counted only while the Mac is in use (main/overrun.ts).
  const overMin = over ? Math.floor(-(left ?? 0) / 60_000) : 0
  const counting = over && overruns(focus)
  const [overMs, setOverMs] = useState(focus.overMs ?? 0)
  useEffect(() => {
    if (!counting) return
    const read = (): void => void haligtree.overMs(focus.id).then((ms) => setOverMs(Number(ms) || 0), () => {})
    read()
    const every = setInterval(read, 20_000)
    return () => clearInterval(every)
  }, [counting, focus.id, focus.overMs])
  const overWorked = counting ? Math.floor(overMs / 60_000) : 0
  const pastSaid = counting ? (overWorked >= 1 ? ` · +${howLong(overWorked)} over` : '') : overMin >= 1 ? ` · ${howLong(overMin)} ago` : ''
  const overSaid = `${onBreak ? `${lengthSaid(focus.plannedMs ?? 0)} break done` : timer ? `${lengthSaid(focus.plannedMs ?? 0)} timer done` : `All ${lengthSaid(focus.plannedMs ?? 0)} done`}${pastSaid}`
  // A practice just stops: every minute counts and nothing is a failure, so there is nothing to ask. Its log line is written as it ends.
  const end = (): void => void (practiceTarget
    ? practices.end(focus.id).then((ended) => (glowEnd('done'), onEnded(focus.id, false, true, ended)))
    : haligtree.endSession(focus.id, '', false).then(() => (over ? chime('done') : glowEnd('done'), onEnded(focus.id, !over, bare))))
  // "Finished it" from the right-click menu, for a person who knows mid-block: the task is done (its sound, Undo that opens it again) and the session ends.
  const finishIt = (): void => void haligtree.doneTask(focus.taskId).then((was) => {
    chime('done')
    offerUndo(`Done: ${quoted(focus.goal, 40)}`, () => haligtree.undoneTask(focus.taskId, was))
    end()
  })
  // Asked whether to keep going at 5: ↵ carries on, S stops there, when the pill has the keys.
  useEffect(() => {
    if (!guard.five) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return
      const into = event.target instanceof HTMLElement && (event.target.isContentEditable || /^(INPUT|TEXTAREA)$/.test(event.target.tagName))
      if (into) return
      if (event.key === 'Enter') (event.preventDefault(), guard.carryOn())
      else if (keySaid(event).toLowerCase() === 's') (event.preventDefault(), end())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [guard.five])
  // Time ran out while asking: Done is the only answer then.
  useEffect(() => void (over && setStopping(false)), [over])
  // Abandoned: kept in the log marked so, counted nowhere, with Undo for a few seconds.
  const abandon = (): void => void haligtree.abandonSession(focus.id).then((how) => {
    if (how !== 'abandoned') return
    abandoned()
    glowScreen('cancel')
    onAbandoned(focus.id)
  })
  // --- what it shows: small, its mark, its name and its time; open, one picture of the time (a dial of ticks, or your
  // own bar), what it is, how it stands, and what can be done about it.
  const kind = markOf(settings)
  const moving = alive && !paused && !over && count === null
  const time = clock(leftShown ?? done)
  const nth = rounds && nextStretch(rounds)
  const ends = sessionEnd(focus, now)
  const at = ends === null ? '' : clockTime(new Date(ends).toISOString())
  const gone = Math.floor(done / 60_000)
  const planned = focus.plannedMs ?? 0
  const so = count !== null ? 'Starting in a moment' : over ? overSaid : paused ? (guard.idlePaused ? 'Paused: you were away' : 'Paused')
    : practiceTarget ? stageWords(fillOf(done, practiceTarget), practiceTarget)
      : focus.plannedMs === null ? 'so far' : onBreak ? `${lengthSaid(planned)} break` : gone < 1 ? `of ${lengthSaid(planned)}`
        : `${howLong(gone)} done of ${planned < 3600_000 ? Math.round(planned / 60_000) : lengthSaid(planned)}`
  // A timer under a minute ends in the minute it began: nothing to say about when.
  const until = over || paused || count !== null || !at || planned < 60_000 ? '' : onBreak ? `Back at ${at}` : `Ends at ${at}`
  const small = <BentMark kind={kind} share={share} ms={whole} bold moving={moving} className={`-mr-[3px] size-[22px] shrink-0 transition-opacity duration-300 ${paused ? 'opacity-50' : ''}`} />
  const tick = settings?.sounds && settings.sessionTick ? TICKS.find((one) => one.id === (settings.sessionTickSound ?? 'wall')) : undefined
  // The session's sound, chosen where it plays (the owner, 20 Dec: "would be convenient if i could select sounds from
  // here too"): what it is on pointing, and the rest unfold under the time. A break has none, nor time up.
  const soundButton = !over && !onBreak && settings && (
    <Tip label={`Sound: ${tick?.label ?? 'off'}`}><button type="button" data-session-sounds aria-label="The session's sound" aria-expanded={sounds} onClick={() => (chime(sounds ? 'fold' : 'open'), setSounds(!sounds))} className={`${ICON} pointer-events-auto`}>
      {tick ? <Volume2 /> : <VolumeX />}
    </button></Tip>
  )
  const head = (className: string): React.JSX.Element => <span className="flex items-start gap-1">{named(className)}{place.where !== 'strip' && soundButton && <span className="-my-1 -mr-1.5">{soundButton}</span>}</span>
  const counting_ = counting ? overWorked : undefined
  const quiet = 'text-[13px] leading-[18px] text-muted-foreground tabular-nums'
  const face = (
    <div className="relative">
      <button type="button" data-timer-press data-timer-fold aria-label="Fold the timer" onClick={() => fold()} className="absolute -inset-1 cursor-pointer rounded-[10px] outline-none focus-visible:bg-foreground/[0.07]" />
      {kind === 'ring' ? (
        <div className="pointer-events-none relative grid grid-cols-[112px_minmax(0,1fr)] items-center gap-[15px]">
          <div data-timer-dial role="timer" aria-label={over ? upSaid : `${time}${left === null ? ' so far' : ' left'}`} className={paused ? 'text-muted-foreground' : ''}>
            <svg aria-hidden data-timer-mark="ring" viewBox="0 0 40 40" className={`overflow-visible ${paused ? 'opacity-60' : ''}`}><g data-ticks="dial"><Ticks n={ticksOf(whole, 60)} lit={over ? 60 : Math.floor(share * ticksOf(whole, 60))} outer={19.4} inner={15.2} /></g></svg>
            {over ? <span data-timeup className="relative text-center text-[15px] leading-[17px] font-semibold">{onBreak ? <>Break’s<br />over</> : <>Time’s<br />up</>}</span> : (
              <span className="relative grid justify-items-center gap-[5px]">
                {onBreak && <Cup steaming={moving} className="-mt-[20px] size-[15px]" />}
                <DotMatrix text={open ? time : '00:00'} className={time.length > 5 ? 'h-[13px]' : 'h-[17px]'} />
              </span>
            )}
          </div>
          <div className="min-w-0">
            {head('line-clamp-2')}
            <p data-over-counting={counting_} className={`mt-[5px] ${quiet}`}>{so}</p>
            {until && <p className={quiet}>{until}</p>}
            {rounds && rounds.rounds > 1 && <span className="mt-1.5 flex"><RoundDots at={rounds} /></span>}
          </div>
        </div>
      ) : (
        <div className="pointer-events-none relative">
          {head('truncate')}
          <div role="timer" aria-label={over ? upSaid : `${time}${left === null ? ' so far' : ' left'}`} className={`mt-[10px] mb-[9px] flex h-[36px] items-center gap-3 ${paused ? 'text-muted-foreground' : ''}`}>
            {over ? <span data-timeup className="text-[30px] leading-[36px] font-semibold tracking-[-0.02em]">{upSaid}</span> : <DotMatrix text={open ? time : '00:00'} className="h-[36px]" />}
            {onBreak && !over && <Cup steaming={moving} className="size-[20px]" />}
            {rounds && rounds.rounds > 1 && <span className="ml-auto"><RoundDots at={rounds} /></span>}
          </div>
          {/* Under it, your own bar at its full length: the same thing its small mark is bent from. With no length there is nothing to fill. */}
          {whole !== null && (
            <span data-timer-bar className={`flex h-[22px] items-center ${moving ? 'mf-bubble-run' : 'mf-bubble-still'}`}>
              <ProgressBar as={kind} value={share} label="The session so far" silent duration={1000} thick={4} blade="var(--timer-blade)" fill="var(--timer-lit)" ink="var(--timer-lit)" className="w-full" />
            </span>
          )}
          <p className={`mt-[3px] flex justify-between gap-3 ${quiet}`}><span data-over-counting={counting_} className="min-w-0 truncate">{so}</span><span className="shrink-0">{until}</span></p>
        </div>
      )}
    </div>
  )
  const take = (): void => void haligtree.startBreak(focus.id, 5 * 60_000).then(() => (chime('breakIn'), glowScreen('done')))
  const cancel = (tone: 'cancel' | 'done'): void => void haligtree.cancelSession(focus.id).then(() => (tone === 'done' ? chime('done') : glowEnd('cancel')))
  const more10 = focus.plannedMs !== null && <Tip key="more" label="Ten more minutes  ⌃⌥⌘="><button type="button" data-more onClick={() => extend()} className={KEY}>+10 min</button></Tip>
  /** Back to the session a break came from, or on to the next round. */
  const backTo = onBreak && (rounds ? (nth ? { on: roundOn, tip: `Start round ${nth.round} of ${rounds.rounds}` } : null) : lastKept ? { on: again, tip: `${quoted(lastKept.goal, 80)}${lastKept.plannedMs ? `, ${lengthSaid(lastKept.plannedMs)}` : ''}` } : null)
  const keys = onBreak ? (
    <>
      {backTo && <Tip label={backTo.tip}><button type="button" data-back-to-work data-again={over || undefined} data-rounds-on={rounds ? '' : undefined} onClick={backTo.on} className={MAIN}>Back to work</button></Tip>}
      <Tip label="Five more minutes"><button type="button" data-more onClick={() => extend(5 * 60_000)} className={KEY}>+5 min</button></Tip>
      {(over || !backTo || rounds) && <Tip label={rounds ? 'Stop here: no more rounds for now' : undefined}><button type="button" data-timer-stop onClick={() => cancel(over ? 'done' : 'cancel')} className={backTo ? KEY : MAIN}>{over ? 'Done for now' : rounds ? 'Stop' : 'End break'}</button></Tip>}
    </>
  ) : over ? (
    <>
      <Tip label={timer ? undefined : 'Finish the session'}><button type="button" data-timer-done onClick={(event) => (timer ? cancel('done') : event.altKey ? abandon() : end())} className={MAIN}>Done</button></Tip>
      {timer
        ? <Tip label={rounds ? 'The same rounds again' : `The same timer again, ${lengthSaid(planned - (focus.extendedMs ?? 0))}`}><button type="button" data-timer-again onClick={timerAgain} className={KEY}>Again</button></Tip>
        : <Tip label="Break for 5 minutes"><button type="button" data-take-break onClick={take} className={KEY}>Take a break</button></Tip>}
      {more10}
    </>
  ) : (
    <>
      {/* Counting in: not paused, only waiting; Start now skips the count (its end plays the one sound). */}
      {count !== null
        ? <button type="button" data-start-now onClick={() => setCount(0)} className={MAIN}>Start now</button>
        : <button type="button" data-timer-pause onClick={() => void (paused ? haligtree.resumeSession(focus.id) : haligtree.pauseSession(focus.id)).then(() => chime(paused ? 'on' : 'off'))} className={MAIN}>{paused ? 'Resume' : 'Pause'}</button>}
      {more10}
      {!timer && !practiceTarget && <Tip label="Break for 5 minutes"><button type="button" data-take-break onClick={take} className={KEY}>Break</button></Tip>}
      {/* One way to stop. A timer just goes; ⌥ on a session abandons it: kept, marked, counted nowhere. */}
      <Tip label={timer ? 'Stop the timer' : practiceTarget ? 'Stop: every minute counts' : 'Stop: asks whether to count it'}><button type="button" data-timer-stop
        onClick={(event) => (timer ? cancel('cancel') : event.altKey ? abandon() : practiceTarget ? end() : (chime('tap'), setPressed(true), setStopping(true)))} className={KEY}>Stop</button></Tip>
    </>
  )
  /** Something it asks, in the place of its keys: the question, what each answer means, the answers. */
  const ask = (question: React.ReactNode, means: React.ReactNode, answers: React.ReactNode, marks: Record<string, unknown>, back?: React.ReactNode): React.JSX.Element => (
    <div {...marks} data-timer-rule className="mt-3 pt-2.5">
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1 text-[14px] leading-[18px] font-semibold">{question}{means && <span className={`mt-0.5 block font-normal ${quiet}`}>{means}</span>}</p>
        {back}
      </div>
      <div className="mt-2.5 flex items-center gap-1.5">{answers}</div>
    </div>
  )
  // In its last minute the answer most wanted sits right on the pill, no need to open it. Up, the card has opened with it by
  // itself, and the small one keeps to the name and “Time's up”, as drawn: with the key too, three words were cut.
  const chip = `${KEY} timer-small pointer-events-auto`
  const onPill = count !== null ? null : over && backTo ? (
    <Tip label={backTo.tip}><button type="button" data-again-chip={rounds ? undefined : ''} data-rounds-on-chip={rounds ? '' : undefined} onClick={backTo.on} className={chip}>Back to work</button></Tip>
  ) : last && focus.plannedMs !== null && !onBreak && !paused ? (
    <Tip label="Ten more minutes  ⌃⌥⌘="><button type="button" data-more-chip onClick={() => extend()} className={chip}>+10 min</button></Tip>
  ) : null
  // A break that is over says so in the place of its name: “Break” beside “Break’s over” said it twice.
  const rested = onBreak && over
  const stands = over ? upSaid : count !== null ? `Starting in ${Math.max(1, count)}` : `${paused ? 'Paused, ' : ''}${time.replace(/^0/, '')} ${left === null ? 'so far' : 'left'}`

  return (
    <TimerShell place={place} tone={over ? 'up' : onBreak ? 'break' : 'work'} open={open} name={rested ? upSaid : title} said={rested ? lengthSaid(planned) : stands} tells={over || asks}
      label={`${title}, ${stands}. Click to open`} onPress={press} onOver={setOver}
      onFile={timer ? undefined : { over: setCarried, drop: (file) => (setPressed(true), void keepFile(file)) }}
      // Right-click: what the card has no button for, in the app's own menu (main's focus:menu).
      onMenu={(event) => void menuShown(window.api.focusMenu(event.clientX, event.clientY, !timer && !bare && !onBreak && !practiceTarget, onBreak && !over && !!lastKept)).then((picked) =>
        picked === 'finish' ? finishIt() : picked === 'end' ? cancel('cancel') : picked && void haligtree.setSettings({ pillSits: picked }).then(() => chime('tap')))}
      marks={{ 'data-island': open ? 'open' : 'rest', 'data-break': onBreak || undefined, 'data-over': over || undefined, 'data-paused': paused || undefined, 'data-practice-bar': practiceTarget ? fillOf(done, practiceTarget).stage : undefined }}
      row={<>
        {small}
        <span data-timer-name className="private-text min-w-0 flex-1 truncate text-[15px] font-semibold tracking-[-0.01em]">{rested ? <span data-timeup>{upSaid}</span> : onBreak ? restWords : title}</span>
        {rounds && rounds.rounds > 1 && !onPill && <RoundDots at={rounds} />}
        {onPill}
        {!rested && <span aria-live="off" className={`flex shrink-0 items-center gap-1.5 text-[14px] font-semibold whitespace-nowrap ${paused ? 'text-muted-foreground' : ''}`}>
          {/* The time on a clock's dot grid, the one figure in the app that ticks. */}
          {count !== null ? <span data-count-in className="flex items-center gap-1.5"><span className="font-normal text-muted-foreground">Starting in</span><DotMatrix text={String(Math.max(1, count))} className="h-[12px]" /></span>
            : over ? <span data-timeup>{upSaid}</span> : <>{paused && <span className="font-normal">Paused</span>}<DotMatrix text={time} className="h-[12px]" /></>}
        </span>}
      </>}
      mark={small}
      time={count !== null ? String(Math.max(1, count)) : over ? 'Up' : <span className={paused ? 'text-muted-foreground' : ''}>{time.replace(/^0/, '')}</span>}
      ring={<span className={`relative grid size-full place-items-center transition-colors duration-300 ${paused ? 'text-muted-foreground' : ''}`}>
        <BentMark kind={kind} share={share} ms={whole} moving={moving} className={`absolute inset-0 size-full transition-opacity duration-300 ${paused ? 'opacity-60' : ''}`} />
        <span data-ring-number className="relative text-[14px] leading-none font-semibold tabular-nums">{count !== null ? Math.max(1, count) : over ? 0 : left === null ? gone : Math.ceil(left / 60_000)}</span>
      </span>}
      aside={soundButton}
      card={(
        <div data-island-panel>
          {face}
          {sounds && soundButton && settings && <SoundsIn settings={settings} playing={!paused && count === null} />}
          {/* The 5 minutes up: keep going toward the target, or stop there. Left alone it keeps running. */}
          {practiceTarget !== null && guard.five && !guard.asking ? ask(`${START_MIN} minutes done. Keep going${practiceTarget > START_MIN ? ` to ${practiceTarget}` : ''}?`, <span data-practice-five-said>Leave it and the timer keeps running.</span>, <>
            <button type="button" data-practice-five-yes onClick={guard.carryOn} className={MAIN}>Keep going<Kbd className="border-current/30 bg-transparent text-current">↵</Kbd></button>
            <button type="button" data-practice-five-stop onClick={() => end()} className={KEY}>Stop here<Kbd className="border-current/30 bg-transparent text-current">S</Kbd></button>
          </>, { 'data-practice-five': '', role: 'group', 'aria-label': 'Keep going?' })
            // Twice the target: one gentle ask, once, in case it was left running. Never at the target.
            : practiceTarget !== null && guard.asking ? ask('Still going?', `${lengthSaid(done)} so far.`, <>
              <button type="button" data-practice-still-yes onClick={guard.keepGoing} className={MAIN}>Still going</button>
              <button type="button" data-practice-still-stop onClick={() => end()} className={KEY}>Stop here</button>
            </>, { 'data-practice-still': '' })
              // Stopped before its time: count it, or not. Esc or the cross keeps it running.
              : stopping && !over ? ask(<span data-stop-question>End early?</span>, `${done < 60_000 ? 'Under a minute' : lengthSaid(done)} so far.`, <>
                <button type="button" data-end-early autoFocus onClick={() => (setStopping(false), end())} className={MAIN}>Count it</button>
                <Tip label="Stop, uncounted"><button type="button" data-abandon onClick={() => (setStopping(false), abandon())} className={KEY}>Don’t count it</button></Tip>
              </>, { 'data-stop-ask': '', role: 'alertdialog', 'aria-label': 'End early?' },
              <Tip label="Keep going  Esc"><button type="button" data-stop-back aria-label="Back: keep it running" onClick={() => (chime('fold'), setStopping(false))} className={`${ICON} -mt-1 -mr-1.5`}><X /></button></Tip>)
                : <div data-timer-keys className="mt-3 flex items-center gap-1.5">{keys}</div>}

          {/* A break's one card: what is planned for later today with one button to start it, or something come back; the × lets it go. */}
          {moment && onBreak && !over && (
            <div data-break-moment data-timer-rule className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-px pt-[11px]">
              <span data-break-moment-label className={`truncate ${quiet}`}>{moment.label}</span>
              <Tip label="Not now"><button type="button" data-break-moment-skip aria-label="Not now" onClick={() => (chime('fold'), letMomentGo())} className={`${ICON} -my-1 -mr-1.5 justify-self-end [&_svg]:size-[13px]!`}><X /></button></Tip>
              <button type="button" data-break-moment-open disabled={!moment.open} onClick={() => moment.open && (chime('open'), window.api.openInHome(moment.open.type, moment.open.id), letMomentGo())}
                className={`private-text line-clamp-3 min-w-0 text-left text-balance text-[14.5px] leading-[19px] outline-none enabled:cursor-pointer enabled:decoration-foreground/30 enabled:underline-offset-2 enabled:hover:underline enabled:focus-visible:underline ${moment.start ? 'font-semibold' : 'col-span-2'}`}>
                {moment.text}
              </button>
              {moment.start && <button type="button" data-break-moment-start onClick={() => (letMomentGo(), void startPractice(moment.start!.id))} className={KEY}>{moment.start.words}</button>}
            </div>
          )}

          {/* The session's log so far, newest first: the last three, then how many more. */}
          {newest.length > 0 && (
            <ol data-island-log data-timer-rule className="mt-3 pt-2">
              {newest.map((entry) => (
                <li key={entry.id} className="group/entry flex h-[24px] items-center gap-2.5 text-[13px]">
                  <time dateTime={entry.at} className="min-w-9 shrink-0 whitespace-nowrap text-muted-foreground tabular-nums">{clockTime(entry.at)}</time>
                  <span className="private-text min-w-0 flex-1 truncate">{entry.text || entry.assetName || 'Picture'}</span>
                  {entry.asset && PICTURE_END.test(entry.asset)
                    ? <img src={entry.asset} alt="" draggable={false} className="size-4 shrink-0 rounded-[4px] border object-cover" />
                    : entry.asset ? <Paperclip className="size-3 shrink-0 text-muted-foreground" /> : null}
                  <button type="button" aria-label="Take this out of the log" onClick={() => void haligtree.unlogFromSession(entry.id).then(() => chime('away'))}
                    className="relative flex size-4 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity after:absolute after:-inset-1 after:rounded-full group-hover/entry:opacity-100 hover:text-foreground focus-visible:opacity-100">
                    <XSmall className="size-3" />
                  </button>
                </li>
              ))}
              {more > 0 && <li><button type="button" onClick={openSession} className="h-[20px] cursor-pointer text-[13px] text-muted-foreground hover:text-foreground">{more} more</button></li>}
            </ol>
          )}

          {/* Add a thought: Enter keeps it in this session's log, with the picture or file pasted, dropped or shot for it. */}
          {!timer && (
            <div data-timer-rule className={`${newest.length ? 'mt-1.5' : 'mt-3'} pt-[7px] transition-colors ${carried ? 'border-(--timer-lit)!' : ''}`}>
              <label className="flex h-[26px] cursor-text items-center gap-0.5">
                <span className="relative min-w-0 flex-1">
                  {!words && <span aria-hidden className="pointer-events-none absolute inset-0 truncate text-[14px] leading-5 text-muted-foreground">{carried ? 'Drop it into the log' : attached ? 'Say what it is, or press Enter' : 'Add a thought'}</span>}
                  <input ref={field} value={words} aria-label="Add a thought to this session's log" onChange={(event) => setWords(event.target.value)} onFocus={() => setPressed(true)}
                    onPaste={(event) => {
                      const file = [...event.clipboardData.files].find((one) => PICTURE_TYPES.has(one.type)) ?? event.clipboardData.files[0]
                      if (!file) return
                      event.preventDefault()
                      void keepFile(file, event.clipboardData.getData('text/plain'))
                    }}
                    onKeyDown={(event) => event.key === 'Enter' && !event.nativeEvent.isComposing && (event.preventDefault(), void add())}
                    className="block h-5 w-full bg-transparent text-[14px] outline-none" />
                </span>
                <Tip label="Snap what you are holding"><button type="button" data-take-selfie aria-label="Snap what you are holding" aria-pressed={selfie} onClick={() => (chime(selfie ? 'fold' : 'tap'), setPressed(true), setDenied(false), setSelfie(!selfie))} className={ICON}><Camera /></button></Tip>
                <Tip label="Screenshot"><button type="button" aria-label="Add a screenshot" onClick={() => (setPressed(true), void shoot())} className={ICON}><Screenshot /></button></Tip>
                {/* The send button too: a click does what Enter does. Something to keep: plainly a button. */}
                <Tip label="Add to the log"><button type="button" data-island-send data-ready={words.trim() || attached ? '' : undefined} aria-label="Keep it in the log" onClick={(event) => (event.preventDefault(), void add(), field.current?.focus())}
                  className={words.trim() || attached ? `${MAIN} timer-small ml-1` : ICON}><Return /></button></Tip>
              </label>
              {attached && (
                <span data-island-attached className="mt-1.5 flex h-7 items-center gap-2 text-[13px] text-muted-foreground">
                  {attached.picture
                    ? <Tip label="Look at it"><button type="button" aria-label="Look at the picture" onClick={(event) => lookAtPicture(event.currentTarget.querySelector('img'))} className={`shrink-0 ${LOOKABLE}`}>
                        <img src={attached.url} alt="" className="h-7 w-10 rounded-[4px] border object-cover" />
                      </button></Tip>
                    : <Paperclip className="size-3.5 shrink-0" />}
                  <span className="min-w-0 flex-1 truncate">{attached.name}</span>
                  <button type="button" aria-label="Leave it out" onClick={() => (setAttached(null), chime('away'), field.current?.focus())} className={`${ICON} -mr-1.5 [&_svg]:size-3!`}><XSmall /></button>
                </span>
              )}
              {selfie && <Selfie onKeep={selfieKept} onClose={() => (setSelfie(false), field.current?.focus())} primary={MAIN} plain={KEY} />}
              {denied && (
                <span role="status" data-screen-denied className="mt-2 block text-[13px] leading-[18px] text-muted-foreground">
                  <b className="font-semibold text-foreground">{denied === 'restart' ? `Allowed. Restart ${APP_NAME} to use it` : denied === 'asked' ? `Allow ${APP_NAME} in the window macOS opened` : denied === 'blank' ? 'The screenshot came out black, so it was not kept' : `${APP_NAME} can’t see the screen yet`}</b>
                  {denied === 'restart' ? ', as macOS asks.' : denied === 'asked' ? ', then try again.' : denied === 'blank' ? `. In “Privacy settings”, turn ${APP_NAME} off and on under Screen Recording, then restart it. Or paste or drop a picture.` : '. Paste or drop a picture instead. Already on? Turn it off and on, then restart.'}
                  {denied === 'restart'
                    ? <button type="button" data-screen-restart onClick={() => (chime('tap'), window.api.restart())} className={`${KEY} mt-2`}>Restart {APP_NAME}</button>
                    : <button type="button" onClick={() => window.api.privacySettings('screen')} className={`${KEY} mt-2`}>Open Privacy settings</button>}
                </span>
              )}
            </div>
          )}
        </div>
      )} />
  )
}

/**
 * The session's sounds on its card: the clocks, then the cinematic ones, and none, each heard as it is picked (the
 * session's own sound changes with it; paused, a few seconds of it). With the app's sounds off, that is said instead.
 */
function SoundsIn({ settings, playing }: { settings: Settings; playing: boolean }): React.JSX.Element {
  const chosen = settings.sessionTick ? settings.sessionTickSound ?? 'wall' : null
  const pick = (id: (typeof TICKS)[number]['id'] | null): void => {
    if (!id) chime('off')
    else if (!playing) tickSample(id, settings.sessionTickVolume ?? 0.5, settings.sessionTickUnder === true)
    void haligtree.setSettings(id ? { sessionTick: true, sessionTickSound: id } : { sessionTick: false })
  }
  const one = (id: (typeof TICKS)[number]['id'] | null, label: string): React.JSX.Element => (
    <button key={label} type="button" data-session-sound={id ?? 'off'} aria-pressed={chosen === id} onClick={() => pick(id)}
      className={`h-6 cursor-pointer rounded-md px-2 text-[13px] whitespace-nowrap transition-colors ${chosen === id ? 'bg-foreground/[0.14] font-medium' : 'text-muted-foreground hover:bg-foreground/[0.08] hover:text-foreground'}`}>
      {label}
    </button>
  )
  if (!settings.sounds) return (
    <div data-session-sounds-in data-timer-rule className="mt-3 flex items-center gap-2 pt-2.5">
      <span className="min-w-0 flex-1 text-[14px] font-semibold">{APP_NAME}’s sounds are off</span>
      <button type="button" onClick={() => void haligtree.setSettings({ sounds: true }).then(() => chime('on'))} className={KEY}>Turn them on</button>
    </div>
  )
  return (
    <div data-session-sounds-in data-timer-rule role="group" aria-label="The session's sound" className="-mx-1 mt-3 flex flex-col gap-1 pt-2">
      {(['clock', 'cinematic'] as const).map((kind) => (
        <span key={kind} className="flex flex-wrap items-center gap-0.5">
          {kind === 'clock' && one(null, 'Off')}
          {TICKS.filter((tick) => tick.kind === kind).map((tick) => one(tick.id, tick.label))}
        </span>
      ))}
    </div>
  )
}

/**
 * After a session, the same shell from whatever height it had: How did it go, or Session abandoned, or what became of it
 * while you were away. At the end it folds and goes, and only then does its window.
 */
function After({ stage, id, place, onDone, away = null, early = false, bare = false, practice, onBack, onFold, overMs = 0 }: { stage: 'ask' | 'abandoned' | 'away' | 'bye'; id: string; place: TimerPlace; onDone: () => void; away?: Away | null; /** Worked past its time: the active minutes, asked about first. */ overMs?: number; /** A practice ended (not undefined): What stuck? asks instead. */ practice?: Ended | null; /** Ended before its time: Keep going is offered. */ early?: boolean; /** The session had no task: its log is the day's. */ bare?: boolean; /** The session is running again: this gives way to it. */ onBack?: () => void; /** Left alone, it folds away whole. */ onFold?: () => void }): React.JSX.Element {
  const [leaving, setLeaving] = useState(stage === 'bye')
  useEffect(() => void setLeaving(stage === 'bye'), [stage])
  // Leaving: the fold plays, then the window goes.
  useEffect(() => {
    if (!leaving) return
    const gone = setTimeout(onDone, still() ? 0 : 420)
    return () => clearTimeout(gone)
  }, [leaving]) // eslint-disable-line react-hooks/exhaustive-deps
  const next = (): void => (stage === 'ask' ? onDone() : setLeaving(true))
  // Its fields and its Esc need the keys on the strip too.
  useEffect(() => {
    if (place.where !== 'strip' || leaving) return
    window.api.timerKeys(true, stage === 'ask')
    return () => window.api.timerKeys(false, false)
  }, [place.where, leaving, stage])
  return (
    <TimerShell place={place} tone="work" open={!leaving} leaving={leaving} name="" said="" label="The session is over" onPress={() => undefined} fixed marks={{ 'data-after': leaving ? 'leaving' : stage }}
      card={(
        <div key={stage} className="animate-in duration-200 fade-in">
          {stage === 'ask' && practice !== undefined ? <WhatStuck id={id} ended={practice} onDone={next} /> : stage === 'ask' ? <EndScreen id={id} ms={overMs} onDone={next} early={early} bare={bare} onBack={onBack} onFold={onFold ? () => (chime('fold'), onFold()) : undefined} /> : stage === 'abandoned' ? <Abandoned id={id} onDone={next} /> : stage === 'away' && away ? <AwayBand away={away} onDone={next} /> : null}
        </div>
      )} />
  )
}

/**
 * The end of a session, one screen (the owner, 7 Dec: "there is another question after that"). Everything still asked
 * is here at once, each part optional: how it went, where to pick up next time, and, after working past the time,
 * whether those minutes count. One "Done" closes all of it; its cross and Esc do exactly what "Done" does, and
 * nothing is asked after it. What was typed is kept, with ⌘Z to take it back; what was left alone is simply not kept.
 * Left alone for two minutes it closes as Done (an early end folds away sooner). Go again or Keep going keep what was typed first.
 */
function EndScreen({ id, ms, onDone, early = false, bare = false, onBack, onFold }: { id: string; ms: number; onDone: () => void; early?: boolean; bare?: boolean; onBack?: () => void; onFold?: () => void }): React.JSX.Element {
  const [recap, setRecap] = useState('')
  const [next, setNext] = useState('')
  const typed = !!(recap.trim() || (!bare && next.trim()))
  // "Finished it": the task this session was on, while it is still open and not a routine (a routine comes back). Left
  // unticked, so "Done" alone keeps the task open for the next session (the owner, 7 Dec: "maybe itll be a couple of
  // sessions before completion so maybe we shouldnt put it all up in peoples faces").
  const [task, setTask] = useState<{ id: string; title: string } | null>(null)
  const [finished, setFinished] = useState(false)
  useEffect(() => {
    if (bare) return
    let gone = false
    void haligtree.sessionTask(id).then((one) => !gone && setTask(one && !one.recurrence ? one : null), () => undefined)
    return () => void (gone = true)
  }, [id, bare])
  // The minutes past the end: asked here as one more part of the screen; answered, it says so, with Undo.
  const minutes = howLong(Math.max(1, Math.round(ms / 60_000)))
  const [chose, setChose] = useState<'counted' | 'left' | null>(null)
  useEffect(() => (chose ? offerUndo(chose === 'counted' ? `${minutes} counted` : 'Left out', () => haligtree.chooseOver(id, 'draft').then(() => setChose(null))) : undefined), [chose]) // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (state: 'counted' | 'left'): void => void haligtree.chooseOver(id, state).then((was) => (was ? (chime(state === 'counted' ? 'logged' : 'away'), setChose(state)) : chime('nope')))
  // What was typed goes where it belongs: the recap in the session's log, the next step on the task.
  const save = (): Promise<string | null> => Promise.all([
    recap.trim() ? haligtree.recapSession(id, recap.trim()) : Promise.resolve(null),
    next.trim() && !bare ? haligtree.pickUp(id, next.trim()) : Promise.resolve(null)
  ]).then(([was]) => was)
  const folding = early && !typed && !!onFold
  // Ticked, the task is done as it is anywhere (its tick sound), said once with Undo that opens it again.
  const finish = (): void => {
    if (!finished || !task) return
    void haligtree.doneTask(task.id).then((was) => {
      chime('done')
      offerUndo(`Done: ${quoted(task.title, 40)}`, () => haligtree.undoneTask(task.id, was))
    })
  }
  const closes = (): void => {
    finish()
    if (!typed) return void (finished || chime('fold'), onDone())
    void save().then((was) => {
      chime('logged')
      if (typeof was === 'string') offerUndo(bare ? 'Saved in today’s log' : 'Saved in the task’s log', () => haligtree.recapSession(id, was))
      onDone()
    })
  }
  const closing = useRef(closes)
  closing.current = closes
  // Untouched for two minutes it closes (what was typed is kept); ended early, the band folds away on its own sooner.
  const wait = usePatience(folding ? READ : ANSWER, folding ? onFold! : () => closing.current(), !typed)
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => void (event.key === 'Escape' && (event.preventDefault(), closing.current()))
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const before = (): Promise<void> => (typed ? save().then(() => undefined) : Promise.resolve())
  const nextField = useRef<HTMLInputElement>(null)
  const field = (value: string, set: (words: string) => void, question: string, onEnter: () => void, ref?: React.Ref<HTMLInputElement>, first = false): React.JSX.Element => (
    <label className="relative block min-w-0 flex-1 cursor-text">
      {/* The question types itself in, standing in for the placeholder. */}
      {!value && <span aria-hidden className="pointer-events-none absolute inset-0 truncate text-muted-foreground"><Typed text={question} step={40} delay={first ? 250 : 700} /></span>}
      <input ref={ref} autoFocus={first} value={value} aria-label={question} onChange={(event) => set(event.target.value)}
        onKeyDown={(event) => event.key === 'Enter' && (event.preventDefault(), onEnter())}
        className="block w-full bg-transparent outline-none" />
    </label>
  )
  const quiet = ms > 0 && !chose
  return (
    <div data-end-screen {...wait} className="text-[15px] leading-[22px]">
      {ms > 0 && (
        <div data-over-ask={chose ?? ''} role={chose ? 'status' : 'group'} aria-label={chose ? undefined : 'Count the time past the end?'} className="pb-3">
          <p data-over-question className="text-[14px] leading-[19px] font-semibold">
            {chose === 'counted' ? `${minutes} past time counted` : chose === 'left' ? `The ${minutes} past time are left out` : `You kept going ${minutes} past time. Count it?`}
          </p>
          {chose
            ? <p className="mt-1 flex items-center justify-between gap-2 text-[13px] text-muted-foreground"><span className="min-w-0 truncate">{chose === 'counted' ? 'In your focus time now' : 'Your focus time is as it was'}</span><button type="button" data-over-undo onClick={() => (chime('undo'), void takeBack())} className={`${KEY} timer-small`}>Undo</button></p>
            : <p className="mt-2.5 flex items-center gap-1.5"><button type="button" data-over-count onClick={() => choose('counted')} className={MAIN}>Count {minutes}</button><button type="button" data-over-leave onClick={() => choose('left')} className={KEY}>Leave it out</button></p>}
        </div>
      )}
      <div data-how-did-it-go {...(ms > 0 ? { 'data-timer-rule': '' } : {})} className={`flex items-center gap-2 pb-2 font-medium ${ms > 0 ? 'pt-2.5' : ''}`}>
        {field(recap, setRecap, 'How did it go?', () => (bare ? closes() : nextField.current?.focus()), undefined, true)}
        <Tip label="Done"><button type="button" aria-label="Done" data-end-close onClick={closes} className={`${ICON} -my-1 -mr-1.5`}><X /></button></Tip>
      </div>
      <div data-pickup data-timer-rule className="flex min-h-[26px] items-center pt-2">
        {bare ? <span className="text-[13px] text-muted-foreground">Saved in today’s log</span> : field(next, setNext, task ? 'Next step?' : 'Where do you pick up next time?', closes, nextField)}
      </div>
      {task && (
        <Tip label={finished ? 'Done will close this task' : 'Close the task as well'}>
          <button type="button" data-finished-it role="checkbox" aria-checked={finished} onClick={() => (chime(finished ? 'off' : 'on'), setFinished(!finished))}
            className={`mt-1 flex cursor-pointer items-center gap-2 py-1 text-[14px] outline-none hover:text-foreground focus-visible:underline ${finished ? '' : 'text-muted-foreground'}`}>
            <span className={`flex size-[15px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors ${finished ? 'border-transparent bg-(--timer-break) text-(--timer-on)' : 'border-current'}`}><Check className={`size-2.5 transition-opacity ${finished ? 'opacity-100' : 'opacity-0'}`} strokeWidth={3} /></span>
            Finished it
          </button>
        </Tip>
      )}
      <div className="mt-3 flex items-center gap-1.5">
        {/* One filled key at a time: while "Count it?" waits for its answer, its "Count" is the one, and Done stays quiet
            beside it; answered (or no time past the end), Done fills in (the owner, 13 Dec: "visual competition"). */}
        <button type="button" data-end-done data-quiet={quiet ? '' : undefined} onClick={closes} className={quiet ? KEY : MAIN}>Done</button>
        {/* Ended early: Keep going puts the same session back for the time it had left (the undo of ending it).
            Ended at its time: Go again, the same session over, same task and length. What was typed is kept first. */}
        {early ? <KeepGoing id={id} onBack={onBack} before={before} /> : <GoAgain before={before} />}
      </div>
    </div>
  )
}

/** Keep going, after ending early: the same session running again, the time since it ended not counted. */
function KeepGoing({ id, before, onBack }: { id: string; before: () => Promise<void>; onBack?: () => void }): React.JSX.Element {
  const go = (): void => void before().then(() => haligtree.unendSession(id)).then((back) => (back ? (chime('back'), onBack?.(), window.api.showFocus(true)) : chime('nope')))
  return <Tip label="Undo: keep going"><button type="button" data-keep-going onClick={go} className={KEY}>Keep going</button></Tip>
}

/** Go again, after a session: the last one kept, over again (same task, same length). Shown only when there is one. */
function GoAgain({ before, primary = false }: { before?: () => Promise<void>; primary?: boolean }): React.JSX.Element | null {
  const last = useLive(haligtree.lastSession, null as Awaited<ReturnType<typeof haligtree.lastSession>>)
  if (!last) return null
  const go = (): void => void (before?.() ?? Promise.resolve()).then(() => haligtree.againSession()).then((started) => (started ? (chime('anew'), window.api.showFocus(true)) : chime('nope')))
  return <Tip label={`Start ${quoted(last.goal, 80)} again${last.plannedMs ? `, ${lengthSaid(last.plannedMs)}` : ''}`}><button type="button" data-again onClick={go} className={primary ? MAIN : KEY}>Go again</button></Tip>
}

/** Something said after a session: its words, and the keys under them. */
function Says({ marks, said: line, more, children, onClose }: { marks: Record<string, unknown>; said: React.ReactNode; more?: React.ReactNode; children?: React.ReactNode; onClose?: () => void }): React.JSX.Element {
  return (
    <div role="status" {...marks}>
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1 text-[15px] leading-[20px] font-semibold">{line}{more && <span className="mt-0.5 block text-[13px] leading-[18px] font-normal text-muted-foreground">{more}</span>}</p>
        {onClose && <button type="button" aria-label="Close" onClick={() => (chime('fold'), onClose())} className={`${ICON} -mt-1 -mr-1.5`}><X /></button>}
      </div>
      {children && <div className="mt-3 flex items-center gap-1.5 empty:hidden">{children}</div>}
    </div>
  )
}

/**
 * Ended while you were away: the Mac slept, or nobody touched it for a long
 * while, so the session was ended at the time it should have been (its
 * planned end, or when you left) and the hours of nothing were not counted.
 * Said once you are back, with Go again; after a long idle, which may have
 * been reading on paper, “Keep going” puts it back running as it was.
 */
function AwayBand({ away, onDone }: { away: Away; onDone: () => void }): React.JSX.Element {
  useEffect(() => {
    chime('hint')
    const gone = setTimeout(onDone, 10 * 60_000)
    return () => clearTimeout(gone)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const what = away.kind === 'break' ? 'Your break' : away.timer ? 'Your timer' : 'Your session'
  const keep = (): void => void haligtree.unawaySession(away.id).then((back) => (back ? chime('back') : (chime('nope'), onDone())))
  const again = away.kind === 'break' || !away.timer ? <GoAgain primary /> : null
  // Ended by the Mac's sleep, as Settings says: when it slept, on a line of its own, then what that did.
  if (away.sleptAt) return <Says marks={{ 'data-away': '', 'data-slept': away.choice }} said={<span data-slept-at>{sleptSaid(away)[0]}</span>} more={<span data-slept-did>{sleptSaid(away)[1]}</span>} onClose={onDone}>{again}</Says>
  return (
    <Says marks={{ 'data-away': '' }} said={`${what} ended at ${clockTime(away.endedAt)}`} more={away.how === 'asleep' ? 'The Mac was asleep.' : 'You were away.'} onClose={onDone}>
      {again}
      {!away.timer && away.how === 'idle' && <Tip label="I was still at it"><button type="button" data-keep-going onClick={keep} className={KEY}>Keep going</button></Tip>}
    </Says>
  )
}

/** A session just abandoned: said, with Undo, for a few seconds, then it folds away. Undo puts it back running. */
function Abandoned({ id, onDone }: { id: string; onDone: () => void }): React.JSX.Element {
  // As long as every “Undo”, but never while the pointer rests on it or the timer is hidden.
  const wait = usePatience(TAKE_BACK, onDone)
  // The same Undo for ⌘Z, here or in the main window: it puts the session back, or says it could not.
  // Its sound is the key's or the button's: “back” from here, “undo” from the main window's ⌘Z.
  useEffect(() => offerUndo('Session abandoned', () => haligtree.unabandonSession(id).then((back) => void (!back && (chime('nope'), onDone())))), [id]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Says marks={{ 'data-abandoned': '', ...wait }} said="Session abandoned" more="Not counted.">
      <button type="button" onClick={() => (chime('back'), void takeBack())} className={KEY}>Undo</button>
    </Says>
  )
}

/** One dot a round of a pomodoro set: what is done filled, this round ringed (filled on its break), the rest hollow. */
function RoundDots({ at }: { at: RoundsAt }): React.JSX.Element {
  // Said in words under the pointer: dots alone do not say which round this is.
  const said = `Round ${at.round} of ${at.rounds}${at.phase === 'work' ? '' : ', on a break'}`
  return (
    <Tip label={said}>
      <span data-round-dots role="img" aria-label={said} className="pointer-events-auto flex shrink-0 items-center gap-[4px]">
        {Array.from({ length: at.rounds }, (_, index) => {
          const n = index + 1
          const done = n < at.round || (n === at.round && at.phase !== 'work')
          const now = n === at.round && at.phase === 'work'
          return <span key={n} className="block size-[6px] shrink-0 rounded-full border-[1.25px]" style={{ background: done ? 'var(--timer-lit)' : 'transparent', borderColor: done || now ? 'var(--timer-lit)' : 'color-mix(in oklab, var(--foreground) 35%, transparent)' }} />
        })}
      </span>
    </Tip>
  )
}

/** A break's cup, its steam curling up while the break runs. */
const Cup = ({ steaming, className }: { steaming: boolean; className: string }): React.JSX.Element => (
  <svg aria-hidden data-timer-cup data-steaming={steaming ? '' : undefined} viewBox="0 0 24 24" className={`${className} shrink-0`} fill="none" stroke="var(--timer-break)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h1a3 3 0 0 1 0 6h-1" /><path data-steam d="M8 2v3" /><path data-steam="late" d="M12 2v3" />
  </svg>
)

const Return = (): React.JSX.Element => <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-[15px]"><path d="M19 6v6a2 2 0 0 1-2 2H6m4-4-4 4 4 4" /></svg>

/**
 * What a break says in place of a goal: its first words, then every nine
 * seconds another short line, each rising in as the last goes. One line a
 * break picks up where the last left off, so the hundredth break does not
 * open on the same three. Still (Motion off, paused, or over): the first words only.
 */
let lineAt = 0
function BreakLine({ first, still }: { first: string; still: boolean }): React.JSX.Element {
  const [line, setLine] = useState<string>(first)
  useEffect(() => {
    setLine(first)
    if (still) return
    const next = (): void => {
      lineAt = (lineAt % (BREAK_LINES.length - 1)) + 1
      setLine(BREAK_LINES[lineAt])
    }
    let turn: ReturnType<typeof setInterval> | undefined
    const soon = setTimeout(() => (next(), (turn = setInterval(next, 8000))), 4500)
    return () => (clearTimeout(soon), clearInterval(turn))
  }, [first, still])
  return <span key={line} data-break-line className="block truncate">{line}</span>
}

