import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { AudioLines, Bookmark, Check, ChevronDown, ChevronLeft, Mic, MicOff, Minus, Pause, Play, Square } from 'lucide-react'

// The theme's colours: this window has no editor, which is what usually brings them.
import '@/assets/styles/_variables.scss'
import { call, useAppearance } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { cn } from '@/lib/cn'
import { Kbd, Tip } from './ui'
import { Orb } from './orb'
import { Grabber } from './grabber'
import { Switch } from '@/components/ui/switch'
import { clock } from './sound-player'
import type { Live, Microphone, SoundApp } from '../../../../main/meeting'
import { quoted } from '../../../../main/clip'

/** Room round the card for its shadow: the window is this much bigger on every side (index.ts, MEETING_ROOM). */
const ROOM = 16
/** Carried by Haligtree when pressed (lib/carry.ts): the grabber sits outside the card, so it says so itself. */
const MOVES = { '--mf-drag': '1' } as CSSProperties
const CARD = { width: 388, height: 196 }
/** Recording, opened from the pill: its line and its controls, nothing more (the owner, 27 Nov: the bigger card was "tacky"). */
const LIVE = { width: 388, height: 100 }
/** Before it records: room for what is recorded, "Sound from", "Microphone", "My microphone" and the line about telling people. */
const READY = { width: 388, height: 288 }
/** Put up by a call starting: one line more, saying so (READY's own room, 288, plus the line and its gap). */
const READY_CALL = { width: 388, height: 332 }
/** One tab in a browser can't be told from its other tabs: a browser chosen says so. */
const BROWSERS = /^(com\.google\.Chrome|com\.apple\.Safari|org\.mozilla\.firefox|com\.microsoft\.edgemac|com\.brave\.Browser|company\.thebrowser\.|com\.operasoftware\.|com\.vivaldi\.|org\.chromium\.|app\.zen-browser|com\.kagi\.)/
export const isBrowser = (bundle: string | null): boolean => !!bundle && BROWSERS.test(bundle)
const fromName = (live: Live): string => (live.from.bundle ? live.from.name || 'One app' : 'All of this Mac')
/** The microphone recorded: one picked here, or the one System Settings uses. */
const deviceName = (live: Live): string => live.from.device?.name || 'As in System Settings'
const PILL = { width: 232, height: 44 }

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
      if (one.state === 'live' && was.current === 'starting') (chime('windup'), setTucked(true))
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
  const recordingNow = live?.state === 'live' || live?.state === 'paused'
  // A wait with nothing to choose (getting ready, macOS asking, keeping it): a pill with its orb, never a wide empty card.
  const brief = live?.state === 'starting' || live?.state === 'asking' || live?.state === 'saving'
  useLayoutEffect(() => {
    const size = tucked || brief ? PILL : waiting ? (byCall ? READY_CALL : READY) : recordingNow && !choosing ? LIVE : CARD
    void call('meeting:size', size.width + ROOM * 2, size.height + ROOM * 2)
  }, [tucked, waiting, byCall, recordingNow, choosing, brief])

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
          <button type="button" aria-label="Show the recording's controls" onClick={() => setTucked(false)}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 pl-1.5 text-left [--mf-drag:0]">
            <OnAir paused={live.state === 'paused'} />
            <span data-meeting-time className="text-control tabular-nums">{clock(live.seconds)}</span>
            <span className="min-w-0 truncate text-meta text-muted-foreground">{live.state === 'paused' ? 'Paused' : 'Listening'}</span>
            <span className="ml-auto flex items-center gap-2.5 pr-1"><Level value={level.you} label="You" who="you" /><Level value={level.others} label="The others" who="others" /></span>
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
      <div data-meeting-card={live.state} className={cn(shell, brief && 'rounded-full')} style={brief ? PILL : waiting ? (byCall ? READY_CALL : READY) : recordingNow && !choosing ? LIVE : CARD}>
        {choosing === 'sound' ? <SoundFrom live={live} onDone={() => setChoosing(null)} />
          : choosing === 'mic' ? <MicFrom live={live} onDone={() => setChoosing(null)} />
          : recording ? <Recording live={live} level={level} onTuck={() => setTucked(true)} onChoose={setChoosing} />
          : <Before live={live} onChoose={setChoosing} />}
      </div>
      </div>
    </div>
  )
}


/** How loud one side is, as three bars grown by scale (never height: it moves ten times a second). Flat when silent, so a quiet side is seen. */
function Level({ value, label, who, big = false }: { value: number; label: string; /** Your side in the accent, the others in blue: told apart at a glance. */ who: 'you' | 'others'; big?: boolean }): React.JSX.Element {
  return (
    <span role="img" aria-label={`${label}: ${value > 0.05 ? 'heard' : 'quiet'}`} className={cn('flex items-center', big ? 'h-8 gap-[3px]' : 'h-3 gap-[2px]')} style={{ color: who === 'you' ? 'var(--tt-brand-color-500)' : 'var(--tt-color-text-blue)' }}>
      {[0.55, 1, 0.75, 0.4].slice(0, big ? 4 : 3).map((share, at) => (
        <span key={at} className={cn('origin-center rounded-full bg-current transition-transform duration-100 ease-out', big ? 'h-8 w-[3px]' : 'h-3 w-[2px]')} style={{ transform: `scaleY(${Math.max(0.12, Math.min(1, value * 1.4) * share)})` }} />
      ))}
    </span>
  )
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
  return (
    <>
      <div className="flex h-11 shrink-0 items-center gap-2 px-4 pt-1">
        <OnAir paused={live.state === 'paused'} />
        <span data-meeting-time className="text-control font-medium tabular-nums">{clock(live.seconds)}</span>
        <span className="min-w-0 flex-1 truncate text-control text-muted-foreground">{live.state === 'paused' ? 'Paused' : live.event?.title || 'Recording'} · {fromName(live)}</span>
        {/* The two sides' levels, in their own colours, as the pill shows them (the owner, 27 Nov: "integrate … and maybe color code"). */}
        <Tip label="You, and the others"><span className="flex shrink-0 items-center gap-2"><Level value={level.you} label="You" who="you" /><Level value={level.others} label="The others" who="others" /></span></Tip>
        <button type="button" aria-label="Tuck it away" title="Tuck it away  Esc" onClick={onTuck} className={cn(ROUND, '-mr-1.5 text-muted-foreground hover:bg-accent hover:text-foreground')}>
          <Minus className="size-3.5" />
        </button>
      </div>
      <div className="flex h-12 shrink-0 items-center gap-2 px-3">
        {/* Where the sound comes from and which microphone is yours, each by its name: two bare icons read as one (the owner, 27 Nov). */}
        <Tip label={`Sound from ${fromName(live)} · words in ${languageOf(navigator.language)}`}>
          <button type="button" data-meeting-from-button onClick={() => onChoose('sound')} aria-label={`Sound from ${fromName(live)}: change`}
            className={cn(ROUND, 'w-auto min-w-0 max-w-[6rem] gap-1 px-1.5 text-meta text-muted-foreground hover:bg-accent hover:text-foreground')}>
            <AudioLines className="size-3.5 shrink-0" /><span className="truncate">{fromName(live)}</span><ChevronDown className="size-3 shrink-0" />
          </button>
        </Tip>
        {/* One microphone menu: which one, or off (the other side alone). */}
        <Tip label={live.from.mic ? `Microphone: ${deviceName(live)}` : 'Your microphone is off: only the other side is recorded'}>
          <button type="button" data-meeting-device-button onClick={() => onChoose('mic')} aria-label={`Microphone: ${live.from.mic ? deviceName(live) : 'off'}: change`}
            className={cn(ROUND, 'w-auto min-w-0 max-w-[6rem] gap-1 px-1.5 text-meta hover:bg-accent', live.from.mic ? 'text-muted-foreground hover:text-foreground' : 'text-[var(--tt-color-text-red)]')}>
            {live.from.mic ? <Mic className="size-3.5 shrink-0" /> : <MicOff className="size-3.5 shrink-0" />}<span className="truncate">{live.from.mic ? deviceName(live) : 'Off'}</span><ChevronDown className="size-3 shrink-0" />
          </button>
        </Tip>
        <span className="flex-1" />
        <Tip label="Mark this moment: a bookmark in the transcript">
          <button type="button" data-meeting-mark onClick={() => void call('meeting:mark')} disabled={live.state !== 'live'}
            aria-label="Mark this moment" className={cn(BUTTON, 'gap-1 px-1.5 text-foreground hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50')}>
            <Bookmark className="size-3.5" /><Kbd>M</Kbd>
          </button>
        </Tip>
        <Tip label={live.state === 'paused' ? 'Go on recording  Space' : 'Pause  Space'}>
          <button type="button" data-meeting-pause aria-label={live.state === 'paused' ? 'Go on recording' : 'Pause'}
            onClick={() => void call('meeting:pause', live.state === 'live')} className={cn(ROUND, 'text-foreground hover:bg-accent')}>
            {live.state === 'paused' ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
          </button>
        </Tip>
        <StopButton />
      </div>
    </>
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
    {byCall && <p data-meeting-by-call className="text-foreground">Record it? It stops when the call ends.</p>}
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
    {/* Put up by a call: one press turns it off for good, so it never nags (the owner, 27 Nov); Settings' "When a call starts" turns it back on. */}
    {live.call && (
      <Tip label="Turn it back on in Settings, “When a call starts”">
        <button type="button" data-meeting-never onClick={() => void call('settings:set', { callRecord: 'off' }).then(() => call('meeting:stop'))}
          className={cn(BUTTON, 'mr-auto -ml-2 text-meta text-muted-foreground hover:bg-accent hover:text-foreground')}>Don’t ask again</button>
      </Tip>
    )}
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
    // A microphone picked is one to record: it comes back on if it was off.
    if (!live.from.mic) void call('meeting:mic', true)
    onDone()
  }
  const recording = ['live', 'paused'].includes(live.state)
  const chosen = mics?.find((one) => one.chosen)
  return (
    <Chooser title="Microphone" onDone={onDone}>
      {/* While it records, "Off" lives here too: one microphone menu, never a second toggle beside it. */}
      {recording && chooserRow('off', <>Off<span className="text-muted-foreground"> (record the other side only)</span></>, !live.from.mic, () => (chime('tick'), void call('meeting:mic', false), onDone()))}
      {chooserRow('default', <>As in System Settings{chosen && <span className="text-muted-foreground"> ({chosen.name})</span>}</>, (!recording || live.from.mic) && !live.from.device, () => pick(null))}
      {mics === null ? <div className="flex h-16 items-center justify-center"><Orb label="Looking for microphones…" /></div>
        : mics.map((one) => chooserRow(one.uid, one.name, (!recording || live.from.mic) && live.from.device?.uid === one.uid, () => pick(one)))}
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
