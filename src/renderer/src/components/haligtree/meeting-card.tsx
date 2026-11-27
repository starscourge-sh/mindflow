import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { AudioLines, Bookmark, Check, ChevronDown, ChevronLeft, Mic, MicOff, Minus, Pause, Play, Square } from 'lucide-react'

// The theme's colours: this window has no editor, which is what usually brings them.
import '@/assets/styles/_variables.scss'
import { call, useAppearance } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { cn } from '@/lib/cn'
import { Kbd } from './ui'
import { Orb } from './orb'
import { Grabber } from './grabber'
import { Switch } from '@/components/ui/switch'
import { clock } from './sound-player'
import type { Line, Live, Microphone, SoundApp } from '../../../../main/meeting'
import { quoted } from '../../../../main/clip'

/** Room round the card for its shadow: the window is this much bigger on every side (index.ts, MEETING_ROOM). */
const ROOM = 16
/** Carried by Haligtree when pressed (lib/carry.ts): the grabber sits outside the card, so it says so itself. */
const MOVES = { '--mf-drag': '1' } as CSSProperties
const CARD = { width: 388, height: 196 }
/** Before it records: room for what is recorded, "Sound from", "Microphone", "My microphone" and the line about telling people. */
const READY = { width: 388, height: 288 }
/** Put up by a call starting: two lines more, saying so. */
const READY_CALL = { width: 388, height: 328 }
/** One tab in a browser can't be told from its other tabs: a browser chosen says so. */
const BROWSERS = /^(com\.google\.Chrome|com\.apple\.Safari|org\.mozilla\.firefox|com\.microsoft\.edgemac|com\.brave\.Browser|company\.thebrowser\.|com\.operasoftware\.|com\.vivaldi\.|org\.chromium\.|app\.zen-browser|com\.kagi\.)/
export const isBrowser = (bundle: string | null): boolean => !!bundle && BROWSERS.test(bundle)
const fromName = (live: Live): string => (live.from.bundle ? live.from.name || 'One app' : 'All of this Mac')
/** The microphone recorded: one picked here, or the one System Settings uses. */
const deviceName = (live: Live): string => live.from.device?.name || 'As in System Settings'
const PILL = { width: 232, height: 44 }
/** The newest line in the ink, as the reference's bright last line; the ones before it quieter, in Faded Ink (they were see-through, 18% to 55%). */
const FADE = [1, 0, 0, 0]

/** "You", or the others' "Speaker 1, 2…" (named on the meeting's page once it is kept). */
export const speakerName = (who: string, names?: Record<string, string>): string =>
  who === 'you' ? 'You' : names?.[who] || `Speaker ${who.replace(/^s/, '')}`

const languageOf = (locale: string): string => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(locale.replace('_', '-')) ?? locale
  } catch {
    return locale
  }
}

const BUTTON = 'flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-control font-medium transition-[background-color,color,scale] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color-mix(in_oklab,var(--tt-brand-color-500)_30%,transparent)] [--mf-drag:0]'
const ROUND = 'flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-[background-color,color,scale] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color-mix(in_oklab,var(--tt-brand-color-500)_30%,transparent)] [--mf-drag:0]'

/**
 * The live card of a meeting being recorded, in a small window of its own over every app (index.ts, meetingWindow):
 * the newest line bright and the ones before it fading, who is speaking, the time, "Note this moment", pause and a
 * round stop. Moved by its body; tucked to a pill with −. Before the first recording it says what is recorded and
 * that people should be told; without the Mac's sound allowed, the one line and the way to Settings.
 */
export function MeetingCard(): React.JSX.Element {
  useAppearance()
  const [live, setLive] = useState<Live | null>(null)
  const [level, setLevel] = useState({ you: 0, others: 0 })
  const [tucked, setTucked] = useState(false)
  const [marked, setMarked] = useState(0)
  // "Sound from" or "Microphone" open: the card's body lists where the sound, or your side, can come from.
  const [choosing, setChoosing] = useState<'sound' | 'mic' | null>(null)
  const was = useRef<Live['state'] | null>(null)

  useEffect(() => window.api.onMeeting((next, heard) => {
    const one = next as Live
    setLive(one)
    if (heard) setLevel(heard)
    // Each turn answered once, by what it means: on air, a moment kept, the meeting kept.
    if (was.current !== one.state) {
      if (one.state === 'live' && was.current === 'starting') chime('windup')
      if (one.state === 'saving') chime('saved')
      was.current = one.state
    }
  }), [])
  useEffect(() => {
    if (!live) return
    if (live.moments.length > marked) {
      if (marked) chime('noted')
      setMarked(live.moments.length)
    }
  }, [live, marked])

  // The window is the card's size, tucked or not, its bottom middle staying where it was.
  const waiting = live?.state === 'ready' || live?.state === 'denied'
  const byCall = live?.state === 'ready' && !!live.call
  useLayoutEffect(() => {
    const size = tucked ? PILL : waiting ? (byCall ? READY_CALL : READY) : CARD
    void call('meeting:size', size.width + ROOM * 2, size.height + ROOM * 2)
  }, [tucked, waiting, byCall])

  // In the card's own window: M notes the moment, Space pauses, Esc tucks it away.
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (choosing && event.key !== 'Escape') return
      if (event.key === 'm' || event.key === 'M') void call('meeting:mark')
      else if (event.key === ' ') void call('meeting:pause', live?.state === 'live')
      else if (event.key === 'Escape') (choosing ? setChoosing(null) : setTucked(true))
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [live?.state, choosing])

  if (!live) return <div />
  const recording = live.state === 'live' || live.state === 'paused'
  const shell = cn('mf-meeting-card relative flex flex-col overflow-hidden rounded-[18px] border bg-popover text-foreground [--mf-drag:1]',
    'shadow-[0_1px_2px_color-mix(in_oklab,var(--mf-shadow-ink)_16%,transparent),0_12px_32px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_32%,transparent)]')

  if (tucked && recording) {
    return (
      <div data-clear style={{ padding: ROOM }}>
        <div className="group relative">
        {/* Moved by its body or this, as every floating card is (grabber.tsx). */}
        <Grabber label="Move the meeting card" style={MOVES} />
        <div data-meeting-card="pill" className={cn(shell, 'flex-row items-center gap-2 rounded-full px-2')} style={PILL}>
          <button type="button" aria-label="Show the words" onClick={() => setTucked(false)}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 pl-1.5 text-left [--mf-drag:0]">
            <OnAir paused={live.state === 'paused'} />
            <span data-meeting-time className="text-control tabular-nums">{clock(live.seconds)}</span>
            <span className="min-w-0 truncate text-meta text-muted-foreground">{speaking(live) ?? 'Recording'}</span>
          </button>
          <StopButton />
        </div>
        </div>
      </div>
    )
  }

  return (
    <div data-clear style={{ padding: ROOM }}>
      <div className="group relative">
      <Grabber label="Move the meeting card" style={MOVES} />
      <div data-meeting-card={live.state} className={shell} style={waiting ? (byCall ? READY_CALL : READY) : CARD}>
        {choosing === 'sound' ? <SoundFrom live={live} onDone={() => setChoosing(null)} />
          : choosing === 'mic' ? <MicFrom live={live} onDone={() => setChoosing(null)} />
          : recording ? <Recording live={live} level={level} onTuck={() => setTucked(true)} onChoose={setChoosing} />
          : <Before live={live} onChoose={setChoosing} />}
      </div>
      </div>
    </div>
  )
}

/** Who is speaking now: the newest line's voice, while its words still come. */
function speaking(live: Live): string | null {
  const last = live.lines.at(-1)
  return last && !last.final && live.state === 'live' ? `${speakerName(last.speaker)} speaking` : null
}

function OnAir({ paused }: { paused: boolean }): React.JSX.Element {
  // Solid red in both themes, the colour that means "recording": it never fades to pink. Recording, a ring breathes out from it instead.
  return <span aria-hidden className={cn('relative size-2 shrink-0 rounded-full bg-[var(--destructive)]', paused && 'opacity-40')}>
    {!paused && <span className="absolute inset-0 rounded-full bg-[var(--destructive)] motion-safe:animate-ping motion-reduce:hidden" style={{ animationDuration: '2s' }} />}
  </span>
}

function StopButton(): React.JSX.Element {
  return (
    <button type="button" data-meeting-stop aria-label="Stop and keep the meeting" title="Stop and keep the meeting" onClick={() => void call('meeting:stop')}
      className={cn(ROUND, 'text-white')} style={{ background: 'var(--tt-color-text-red)' }}>
      <Square className="size-2.5 fill-current" />
    </button>
  )
}

function Recording({ live, level, onTuck, onChoose }: { live: Live; level: { you: number; others: number }; onTuck: () => void; onChoose: (what: 'sound' | 'mic') => void }): React.JSX.Element {
  const shown = live.lines.slice(-4)
  const loud = Math.max(level.you, level.others)
  return (
    <>
      <div className="flex h-11 shrink-0 items-center gap-2 px-4 pt-1">
        <OnAir paused={live.state === 'paused'} />
        <span data-meeting-time className="text-control font-medium tabular-nums">{clock(live.seconds)}</span>
        <span className="min-w-0 flex-1 truncate text-control text-muted-foreground">{live.state === 'paused' ? 'Paused' : live.event?.title || 'Recording'} · {fromName(live)}</span>
        {/* Who is speaking, and a small level for the sound coming in, so silence on one side is seen. */}
        <span data-meeting-speaking className="flex shrink-0 items-center gap-1.5 text-meta text-muted-foreground">
          {speaking(live)}
          <span aria-hidden className="flex h-3 items-center gap-[2px]">
            {/* Grown by scale, never by height: the level moves ten times a second and must not lay the card out again. */}
            {[0.5, 1, 0.7].map((share, at) => <span key={at} className="h-3 w-[2px] origin-center rounded-full bg-current transition-transform duration-100 ease-out" style={{ transform: `scaleY(${Math.max(0.17, loud * share)})` }} />)}
          </span>
        </span>
        <button type="button" aria-label="Tuck it away" title="Tuck it away  Esc" onClick={onTuck} className={cn(ROUND, '-mr-1.5 text-muted-foreground hover:bg-accent hover:text-foreground')}>
          <Minus className="size-3.5" />
        </button>
      </div>
      {/* The words, newest at the foot and brightest; the room is fixed, so nothing below it moves as they come. */}
      <div data-meeting-lines className="flex min-h-0 flex-1 flex-col justify-end gap-1 overflow-hidden px-4 [mask-image:linear-gradient(180deg,transparent,#000_28%)]">
        {shown.length ? shown.map((line, at) => <LiveLine key={line.id} line={line} fade={FADE[shown.length - 1 - at] ?? 0.15} named={at === 0 || shown[at - 1].speaker !== line.speaker} marked={live.moments.some((one) => one.line === line.id)} />)
          : <p className="text-control text-muted-foreground">{live.words === 'none' ? 'Recording. Words are not written out live on this Mac.' : 'Recording your microphone and the sound from this Mac.'}</p>}
      </div>
      <div className="flex h-12 shrink-0 items-center gap-2 px-3">
        {/* Where the sound comes from: named in the line above, changed from here. */}
        <button type="button" data-meeting-from-button onClick={() => onChoose('sound')} aria-label={`Sound from ${fromName(live)}: change`} title={`Sound from ${fromName(live)} · words in ${languageOf(navigator.language)}`}
          className={cn(ROUND, 'w-auto gap-0.5 px-1.5 text-muted-foreground hover:bg-accent hover:text-foreground')}>
          <AudioLines className="size-3.5" /><ChevronDown className="size-3" />
        </button>
        {/* Which microphone is your side, beside where the rest comes from, drawn the same. */}
        <button type="button" data-meeting-device-button onClick={() => onChoose('mic')} aria-label={`Microphone: ${deviceName(live)}: change`} title={`Microphone: ${deviceName(live)}`}
          className={cn(ROUND, '-ml-1.5 w-auto gap-0.5 px-1.5 text-muted-foreground hover:bg-accent hover:text-foreground')}>
          <Mic className="size-3.5" /><ChevronDown className="size-3" />
        </button>
        <span className="flex-1" />
        <button type="button" data-meeting-mic aria-pressed={live.from.mic} aria-label={live.from.mic ? 'Turn my microphone off' : 'Turn my microphone on'} title={live.from.mic ? 'My microphone is on' : 'My microphone is off'}
          onClick={() => void call('meeting:mic', !live.from.mic)} className={cn(ROUND, live.from.mic ? 'text-foreground hover:bg-accent' : 'text-[var(--tt-color-text-red)] hover:bg-accent')}>
          {live.from.mic ? <Mic className="size-3.5" /> : <MicOff className="size-3.5" />}
        </button>
        <button type="button" data-meeting-mark onClick={() => void call('meeting:mark')} disabled={live.state !== 'live'} title={live.state === 'paused' ? 'Paused: go on recording to note a moment' : undefined}
          className={cn(BUTTON, 'pr-1.5 text-foreground hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50')}>
          <Bookmark className="size-3.5" />Note this moment<Kbd>M</Kbd>
        </button>
        <button type="button" data-meeting-pause aria-label={live.state === 'paused' ? 'Go on recording' : 'Pause'} title={live.state === 'paused' ? 'Go on recording  Space' : 'Pause  Space'}
          onClick={() => void call('meeting:pause', live.state === 'live')} className={cn(ROUND, 'text-foreground hover:bg-accent')}>
          {live.state === 'paused' ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
        </button>
        <StopButton />
      </div>
    </>
  )
}

function LiveLine({ line, fade, named, marked }: { line: Line; fade: number; named: boolean; marked: boolean }): React.JSX.Element {
  return (
    <p data-meeting-live-line={line.id} data-final={line.final || undefined} className={`text-body text-pretty transition-colors duration-300 ${fade < 1 ? 'text-muted-foreground' : ''}`}>
      {named && <span className="mr-1.5 font-semibold">{speakerName(line.speaker)}</span>}
      {marked && <Bookmark role="img" aria-label="Moment noted" className="mr-1 inline size-3 -translate-y-px text-[var(--tt-brand-color-500)]" />}
      {line.text}
    </p>
  )
}

/** Before it records, and after: what will be recorded, the line about telling people, the Mac's permission, saving. */
function Before({ live, onChoose }: { live: Live; onChoose: (what: 'sound' | 'mic') => void }): React.JSX.Element {
  const close = <button type="button" onClick={() => void call('meeting:stop')} className={cn(BUTTON, 'text-muted-foreground hover:bg-accent hover:text-foreground')}>{live.state === 'failed' || live.state === 'too-old' ? 'Close' : 'Not now'}</button>
  const body = (title: string, lines: React.ReactNode, actions?: React.ReactNode): React.JSX.Element => (
    <div className="flex h-full flex-col px-4 pt-3.5 pb-3">
      <p className="text-heading font-semibold">{title}</p>
      <div className="mt-1.5 flex-1 space-y-2 text-control text-pretty text-muted-foreground">{lines}</div>
      {actions && <div className="flex items-center justify-end gap-2">{actions}</div>}
    </div>
  )
  if (live.state === 'starting' || live.state === 'asking' || live.state === 'saving')
    return <div className="flex h-full items-center justify-center"><Orb label={live.state === 'saving' ? 'Keeping the recording…' : live.state === 'asking' ? 'macOS is asking…' : 'Getting ready…'} /></div>
  if (live.state === 'denied')
    return body("Haligtree can't hear the other side yet", <p>Allow Haligtree under “Screen & System Audio Recording” in System Settings, then start again.</p>, <>
      {close}
      <button type="button" onClick={() => void call('meeting:privacy')} className={cn(BUTTON, 'text-foreground hover:bg-accent')}>Open System Settings</button>
      <button type="button" data-meeting-start onClick={() => void call('meeting:begin')} className={cn(BUTTON, 'bg-[var(--tt-brand-color-500)] mf-on-accent hover:brightness-110')}>Try again</button>
    </>)
  if (live.state === 'failed' || live.state === 'too-old' || live.state === 'saved')
    return body(live.state === 'saved' ? 'Recording kept' : live.stopped ? 'The recording stopped' : 'Nothing was recorded', <p>{live.message}</p>, live.state === 'saved' ? undefined : close)
  // Put up by a call starting (Settings, “When a call starts”): it says so, and that it stops when the call does.
  const byCall = live.call ? (live.event?.title ? `A call has started: ${quoted(live.event.title, 60)}` : 'A call has started') : null
  return body(byCall ?? (live.event?.title ? `Record ${quoted(live.event.title, 80)}` : 'Record a call or lecture'), <>
    {byCall && <p data-meeting-by-call className="text-foreground">Record it? It stops when the call ends, and its page opens with what was decided, what to do and what you missed.</p>}
    <p><b className="font-semibold text-foreground">{live.from.mic ? 'Your microphone and the sound from ' : 'The sound from '}{live.from.bundle ? live.from.name || 'one app' : 'this Mac'}</b>{live.from.bundle ? '' : ' (the call, in its app or the browser)'}, kept in your book. Nothing leaves this Mac.</p>
    <div className="space-y-1 [--mf-drag:0]">
      <div className="flex h-7 items-center justify-between gap-3">
        <span className="text-control text-foreground">Sound from</span>
        <button type="button" data-meeting-from-button onClick={() => onChoose('sound')} className={cn(BUTTON, '-mr-2 max-w-[60%] pr-2 text-foreground hover:bg-accent')}>
          <span className="truncate">{fromName(live)}</span><ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
        </button>
      </div>
      <div className="flex h-7 items-center justify-between gap-3">
        <span className="text-control text-foreground">Microphone</span>
        <button type="button" data-meeting-device-button onClick={() => onChoose('mic')} className={cn(BUTTON, '-mr-2 max-w-[60%] pr-2 text-foreground hover:bg-accent')}>
          <span className="truncate">{deviceName(live)}</span><ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
        </button>
      </div>
      <label className="flex h-7 cursor-pointer items-center justify-between gap-3">
        <span className="text-control text-foreground">My microphone</span>
        <Switch data-meeting-mic checked={live.from.mic} onCheckedChange={(on) => void call('meeting:mic', on)} />
      </label>
    </div>
    {isBrowser(live.from.bundle) && <p data-meeting-browser className="text-foreground">Every tab in {live.from.name} is heard: mute the others.</p>}
    {live.first && <p data-meeting-consent className="text-foreground">Let people know you are recording. In many places you must.</p>}
  </>, <>
    {close}
    <button type="button" data-meeting-start autoFocus onClick={() => void call('meeting:begin')} className={cn(BUTTON, 'bg-[var(--tt-brand-color-500)] mf-on-accent hover:brightness-110')}>Start recording</button>
  </>)
}

/**
 * "Sound from", in the card itself: all of this Mac, or one app open now. The last choice is kept for next time;
 * changed while it records, the next sound comes from there at once.
 */
/** "Microphone": the one System Settings uses, or one of this Mac's by name; changed at once, while it records too. */
function MicFrom({ live, onDone }: { live: Live; onDone: () => void }): React.JSX.Element {
  const [mics, setMics] = useState<Microphone[] | null>(null)
  useEffect(() => void call<Microphone[]>('meeting:mics').then((found) => setMics(found ?? [])).catch(() => setMics([])), [])
  const pick = (one: Microphone | null): void => {
    chime('tick')
    void call('meeting:device', one && { uid: one.uid, name: one.name })
    onDone()
  }
  const chosen = mics?.find((one) => one.chosen)
  return (
    <Chooser title="Microphone" onDone={onDone}>
      {chooserRow('default', <>As in System Settings{chosen && <span className="text-muted-foreground"> ({chosen.name})</span>}</>, !live.from.device, () => pick(null))}
      {mics === null ? <div className="flex h-16 items-center justify-center"><Orb label="Looking for microphones…" /></div>
        : mics.map((one) => chooserRow(one.uid, one.name, live.from.device?.uid === one.uid, () => pick(one)))}
      {/* Picked before and not plugged in now: still named, so it is clear what is kept. */}
      {mics !== null && live.from.device && !mics.some((one) => one.uid === live.from.device?.uid) && chooserRow(live.from.device.uid, <>{live.from.device.name}<span className="text-muted-foreground"> (not plugged in)</span></>, true, () => pick(null))}
    </Chooser>
  )
}

/** One choice in a chooser's list, ticked when it is the one in use. */
const chooserRow = (key: string, label: React.ReactNode, on: boolean, run: () => void): React.JSX.Element => (
  <button key={key} type="button" role="menuitemradio" aria-checked={on} data-meeting-from={key} onClick={run}
    className="flex h-8 w-full shrink-0 cursor-pointer items-center gap-2 rounded-md px-2 text-left text-control text-foreground transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none">
    <span className="min-w-0 flex-1 truncate">{label}</span>
    {on && <Check className="size-3.5 shrink-0 text-[var(--tt-brand-color-500)]" />}
  </button>
)

/** The card's body as a list to choose from, with its way back: "Sound from" and "Microphone". */
function Chooser({ title, onDone, children }: { title: 'Sound from' | 'Microphone'; onDone: () => void; children: React.ReactNode }): React.JSX.Element {
  return (
    <div {...(title === 'Microphone' ? { 'data-meeting-mic-from': '' } : { 'data-meeting-sound-from': '' })} className="flex h-full flex-col [--mf-drag:0]">
      <div className="flex h-10 shrink-0 items-center gap-1 px-2 pt-1">
        <button type="button" aria-label="Back" onClick={onDone} className={cn(ROUND, 'text-muted-foreground hover:bg-accent hover:text-foreground')}><ChevronLeft className="size-4" /></button>
        <span className="text-control font-semibold">{title}</span>
      </div>
      <div role="menu" className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">{children}</div>
    </div>
  )
}

function SoundFrom({ live, onDone }: { live: Live; onDone: () => void }): React.JSX.Element {
  const [apps, setApps] = useState<SoundApp[] | null>(null)
  useEffect(() => void call<SoundApp[]>('meeting:apps').then((found) => setApps(found ?? [])).catch(() => setApps([])), [])
  const pick = (app: SoundApp | null): void => {
    chime('tick')
    void call('meeting:from', app)
    onDone()
  }
  return (
    <Chooser title="Sound from" onDone={onDone}>
      {chooserRow('all', 'All of this Mac', !live.from.bundle, () => pick(null))}
      {apps === null ? <div className="flex h-16 items-center justify-center"><Orb label="Looking for apps…" /></div>
        : apps.map((app) => chooserRow(app.bundle, app.name, live.from.bundle === app.bundle, () => pick(app)))}
      {apps !== null && !apps.length && <p className="px-2 pt-1 text-meta text-muted-foreground">No other app is open that can make sound.</p>}
    </Chooser>
  )
}
