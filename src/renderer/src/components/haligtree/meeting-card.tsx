import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { AudioLines, Bookmark, Check, ChevronDown, ChevronLeft, Mic, MicOff, Minus, Pause, Play } from 'lucide-react'

// The theme's colours: this window has no editor, which is what usually brings them.
import '@/assets/styles/_variables.scss'
import { call, useAppearance } from '@/lib/haligtree'
import { isKey } from '@/lib/keys'
import { chime } from '@/lib/sound'
import { cn } from '@/lib/cn'
import { Tip } from './ui'
import { Orb } from './orb'
import { Grabber } from './grabber'
import { clock } from './sound-player'
import type { Live, Microphone, SoundApp } from '../../../../main/meeting'
import { dayjs, num, plural } from '../../../../main/dates'
import { APP_NAME } from '../../../../main/name'
import { READ } from '../../../../main/waits'
import { usePatience } from '@/lib/patience'
import { still } from '@/lib/motion'
import { Big, Close, DeskCard, Meter } from './desk-card'
import { Key } from './key'
import { Cassette } from './cassette'
import './files-records.css'

/** Room round the card for its shadow: the window is this much bigger on every side (index.ts, MEETING_ROOM). */
const ROOM = 16
/** Carried by Haligtree when pressed (lib/carry.ts): the grabber sits outside the card, so it says so itself. */
const MOVES = { '--mf-drag': '1' } as CSSProperties
/** What is pressed on it is never a carry. */
const HELD = '[--mf-drag:0]'
/** Its widths: with its cassette, and tucked to a pill. */
const WIDE = 400
const PILL = 276
/** One tab in a browser can't be told from its other tabs: a browser chosen says so. */
const BROWSERS = /^(com\.google\.Chrome|com\.apple\.Safari|org\.mozilla\.firefox|com\.microsoft\.edgemac|com\.brave\.Browser|company\.thebrowser\.|com\.operasoftware\.|com\.vivaldi\.|org\.chromium\.|app\.zen-browser|com\.kagi\.)/
export const isBrowser = (bundle: string | null): boolean => !!bundle && BROWSERS.test(bundle)
const fromName = (live: Live): string => (live.from.bundle ? live.from.name || 'One app' : 'All of this Mac')
/** The microphone recorded: one picked here, or the one System Settings uses, by its name once that is read. */
const deviceName = (live: Live, mics: Microphone[] | null): string => live.from.device?.name || mics?.find((one) => one.chosen)?.name || 'As in System Settings'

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

/**
 * The live card of a meeting being recorded, in a small window of its own over every app (index.ts, meetingWindow):
 * the app's own cassette, its reels turning while it records, with the time, a level meter for each side, a mark,
 * pause and stop. Moved by its body; tucked to a pill with −. Before the first recording it says what is recorded and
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

  // A wait with nothing to choose (getting ready, macOS asking, keeping it): a pill with its orb, never a wide empty card.
  const brief = live?.state === 'starting' || live?.state === 'asking' || live?.state === 'saving'
  const small = brief || (tucked && (live?.state === 'live' || live?.state === 'paused'))
  // The window is as large as the card, its bottom middle staying where it was: made larger before the card grows into it, smaller once it has shrunk.
  const [tall, setTall] = useState(0)
  const room = useRef(0)
  useEffect(() => {
    if (!tall) return
    const fit = (): void => ((room.current = tall), void call('meeting:size', WIDE + ROOM * 2, tall + ROOM * 2))
    if (tall >= room.current) return fit()
    const later = setTimeout(fit, still() ? 0 : 360)
    return () => clearTimeout(later)
  }, [tall])

  // In the card's own window: M notes the moment, Space pauses, Esc tucks it away.
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (choosing && event.key !== 'Escape') return
      if (isKey(event, 'M', '⇧M')) void call('meeting:mark')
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
  const at = small && !brief ? 'pill' : live.state
  // Kept in the pill or kept in the card: either way what came of it is shown whole.
  return (
    <div data-clear className="flex h-screen flex-col items-center justify-end" style={{ padding: ROOM }}>
      <div className="group relative">
        {/* Moved by its body or this, as every floating card is (grabber.tsx). */}
        <Grabber label="Move the meeting card" style={MOVES} />
        <DeskCard kind="tape" closes={live.state === 'saved'} data-meeting-card={at} onTall={setTall} className="mf-floating text-foreground transition-[width,height] duration-300 ease-in-out [--mf-drag:1]" style={small ? { width: PILL } : undefined}>
          <div key={choosing ?? (small ? 'pill' : recording ? 'live' : live.state)} data-desk-fade>
            {brief ? <div className="-my-1 flex h-7 items-center justify-center"><Orb label={live.state === 'saving' ? 'Keeping the recording…' : live.state === 'asking' ? 'macOS is asking…' : 'Getting ready…'} /></div>
              : small ? <Tucked live={live} level={level} onShow={() => setTucked(false)} />
              : choosing === 'sound' ? <SoundFrom live={live} onDone={() => setChoosing(null)} />
              : choosing === 'mic' ? <MicFrom live={live} onDone={() => setChoosing(null)} />
              : recording ? <Recording live={live} level={level} onTuck={() => setTucked(true)} onChoose={setChoosing} />
              : live.state === 'saved' ? <Kept live={live} />
              : <Before live={live} onChoose={setChoosing} />}
          </div>
        </DeskCard>
      </div>
    </div>
  )
}

const YOU = 'You', OTHERS = 'The others'
/** Tucked: the time, each side's needle, and Stop; pressed anywhere else, it opens. */
function Tucked({ live, level, onShow }: { live: Live; level: { you: number; others: number }; onShow: () => void }): React.JSX.Element {
  return (
    <div className="-my-1 -mr-1 flex h-7 items-center gap-2">
      <button type="button" aria-label="Show the recording's controls" onClick={onShow} className={`flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left outline-none ${HELD}`}>
        <OnAir paused={live.state === 'paused'} />
        <b data-meeting-time className="font-semibold tabular-nums">{clock(live.seconds)}</b>
        <small className="min-w-0 truncate">{live.state === 'paused' ? 'Paused' : 'Listening'}</small>
        <span className="ml-auto flex shrink-0 items-center gap-1.5 pr-1"><Meter tiny name={YOU} label={YOU} value={level.you} /><Meter tiny name={OTHERS} label={OTHERS} value={level.others} /></span>
      </button>
      <Key data-meeting-stop aria-label="Stop and keep the meeting" title="Stop and keep the meeting" onClick={() => void call('meeting:stop')} className={HELD}><span className="size-2.5 rounded-[2px] bg-current" /></Key>
    </div>
  )
}

function OnAir({ paused = false }: { paused?: boolean }): React.JSX.Element {
  // Solid red in both themes, the colour that means "recording": it never fades to pink. Recording, a ring breathes out from it instead.
  return <span aria-hidden className={cn('relative size-[9px] shrink-0 rounded-full bg-[#e2452f]', paused && 'opacity-40')}>
    {!paused && <span className="absolute inset-0 rounded-full bg-[#e2452f] motion-safe:animate-ping motion-reduce:hidden" style={{ animationDuration: '2s' }} />}
  </span>
}

/** The recording's own cassette, its label taking the meeting's name. */
function Tape({ live, turning = false, faded = false }: { live: Live; turning?: boolean; faded?: boolean }): React.JSX.Element {
  const [day] = useState(() => dayjs())
  return (
    <span className={cn('files-tape block w-full transition-opacity', faded && 'opacity-60')} data-size="small" data-tone="0">
      <Cassette title={live.event?.title ?? 'Recording'} stamp={day.format('dddd')} day={day.format('D MMM YYYY')} seed={live.event?.title ?? 'recording'} fill={0.5} seconds={live.seconds} turning={turning} words={false} label="" />
    </span>
  )
}
const nameOf = (live: Live, none = 'Recording'): string => live.event?.title || none

/** Where the sound comes from and which microphone is yours, each by its name; the microphone's menu turns it off too. */
function Choosers({ live, mics, two = false, onChoose }: { live: Live; mics: Microphone[] | null; two?: boolean; onChoose: (what: 'sound' | 'mic') => void }): React.JSX.Element {
  const mic = live.from.mic ? deviceName(live, mics) : 'Microphone off'
  return (
    <div className={`desk-set ${HELD}`} data-two={two ? '' : undefined}>
      <button type="button" data-meeting-from-button title={`Sound from ${fromName(live)}, words in ${languageOf(navigator.language)}`} aria-label={`Sound from ${fromName(live)}: change`} onClick={() => onChoose('sound')}><AudioLines /><span>{two ? fromName(live) : `Sound from ${live.from.bundle ? fromName(live) : 'this Mac'}`}</span><ChevronDown /></button>
      <button type="button" data-meeting-device-button title={live.from.mic ? `Microphone: ${mic}` : 'Your microphone is off: only the other side is recorded'} aria-label={`Microphone: ${live.from.mic ? mic : 'off'}: change`} onClick={() => onChoose('mic')}>{live.from.mic ? <Mic /> : <MicOff style={{ color: 'var(--tt-color-text-red)' }} />}<span>{mic}</span><ChevronDown /></button>
    </div>
  )
}
/** The microphones on this Mac, to say the one in use by its name. */
function useMics(): Microphone[] | null {
  const [mics, setMics] = useState<Microphone[] | null>(null)
  useEffect(() => void call<Microphone[]>('meeting:mics').then((found) => setMics(found ?? [])).catch(() => setMics([])), [])
  return mics
}

function Recording({ live, level, onTuck, onChoose }: { live: Live; level: { you: number; others: number }; onTuck: () => void; onChoose: (what: 'sound' | 'mic') => void }): React.JSX.Element {
  const paused = live.state === 'paused'
  const mics = useMics()
  const [marks] = useState(live.moments.length)
  return (
    <>
      <div data-desk-row>
        <Tape live={live} turning={!paused} />
        <div className="min-w-0">
          {/* One side no longer heard is said here, in place of what is being recorded, until it is heard again. */}
          {live.trouble ? <Tip label={live.trouble.message}><small data-meeting-trouble className="truncate pr-[22px] !text-[var(--tt-color-text-red)]">{live.trouble.code === 'microphone' ? 'Your microphone is not heard' : 'The others are not heard'}</small></Tip>
            : <small className="private-text truncate pr-[22px]">{nameOf(live)}{paused ? ', paused' : ''}</small>}
          <Big data-meeting-time className="mt-[5px] block">{clock(live.seconds)}</Big>
          <div className="desk-vus"><Meter name="You" label={YOU} value={paused ? 0 : level.you} /><Meter name="Others" label={OTHERS} value={paused ? 0 : level.others} /></div>
        </div>
      </div>
      <button type="button" aria-label="Tuck it away" title="Tuck it away  Esc" onClick={onTuck} className={`timer-icon desk-x ${HELD}`}><Minus /></button>
      <Choosers two live={live} mics={mics} onChoose={onChoose} />
      <div data-desk-keys className={`!mt-2 ${HELD}`}>
        <Key main data-meeting-stop aria-label="Stop and keep the meeting" onClick={() => void call('meeting:stop')}><span className="size-2.5 rounded-[2px] bg-current" />Stop and keep</Key>
        <Key data-meeting-pause title={`${paused ? 'Go on recording' : 'Pause'}  Space`} aria-label={paused ? 'Go on recording' : 'Pause'} onClick={() => void call('meeting:pause', !paused)}>{paused ? <Play /> : <Pause />}{paused ? 'Go on' : 'Pause'}</Key>
        <Key data-meeting-mark aria-label="Mark this moment" title="Mark this moment: a bookmark in the transcript" disabled={paused} onClick={() => void call('meeting:mark')} className="disabled:cursor-not-allowed disabled:opacity-50">
          {/* The newest mark says so, then the key is itself again. */}
          <Marked key={live.moments.length} fresh={live.moments.length > marks} />
        </Key>
      </div>
    </>
  )
}
function Marked({ fresh }: { fresh: boolean }): React.JSX.Element {
  const [on, setOn] = useState(fresh)
  useEffect(() => {
    if (!on) return
    const then = setTimeout(() => setOn(false), 1300)
    return () => clearTimeout(then)
  }, [on])
  return on ? <><Check />Marked</> : <><Bookmark />Mark <span className="font-medium text-muted-foreground">M</span></>
}

/** Kept: where, how long and how many moments, with the way to its note; it closes by itself. */
function Kept({ live }: { live: Live }): React.JSX.Element {
  const circle = useRef<HTMLSpanElement>(null)
  const close = (): void => void call('meeting:stop')
  const wait = usePatience(READ, close, true, live.id, circle)
  const [h, m, s] = [Math.floor(live.seconds / 3600), Math.floor((live.seconds % 3600) / 60), Math.floor(live.seconds % 60)]
  const long = h ? `${num(h)} h ${m} min` : m ? `${m} min ${s} s` : `${s} s`
  return (
    <div {...wait} data-meeting-kept>
      <div data-desk-row>
        <Tape live={live} />
        <div className="min-w-0"><small className="pr-[26px]">Kept in Writing</small><h4 className="private-text line-clamp-3">{nameOf(live)}</h4><small>{long}{live.moments.length ? `, ${plural(live.moments.length, 'moment')} marked` : ''}</small></div>
      </div>
      <span className={HELD}><Close label="Close" onClick={close} circle={circle} /></span>
      <div data-desk-keys className={HELD}><Key main data-meeting-open onClick={() => void call('meeting:open')}>Open the note</Key></div>
    </div>
  )
}

/** Before it records, and when it could not: what will be recorded, the line about telling people, the Mac's permission. */
function Before({ live, onChoose }: { live: Live; onChoose: (what: 'sound' | 'mic') => void }): React.JSX.Element {
  const mics = useMics()
  const close = (words: string, main = false): React.JSX.Element => <Key main={main} bare={!main} data-meeting-close onClick={() => void call('meeting:stop')}>{words}</Key>
  const wrong = live.state === 'denied' || live.state === 'failed' || live.state === 'too-old'
  if (wrong) return (
    <>
      <div data-desk-row>
        <Tape live={live} faded />
        <div className="min-w-0">
          <small>{live.state === 'denied' ? 'Not recording yet' : live.stopped ? 'The recording stopped' : 'Nothing was recorded'}</small>
          <h4>{live.state === 'denied' ? `${APP_NAME} can't hear the other side` : live.message}</h4>
          {live.state === 'denied' && <small>Allow it under “Screen & System Audio Recording” in System Settings, then try again</small>}
        </div>
      </div>
      <div data-desk-keys className={HELD}>
        {live.state === 'denied' ? <><Key main data-meeting-start onClick={() => void call('meeting:begin')}>Try again</Key><Key onClick={() => void call('meeting:privacy')}>Open System Settings</Key>{close('Not now')}</> : close('Close', true)}
      </div>
    </>
  )
  return (
    <>
      <div data-desk-row="top">
        <Tape live={live} />
        <div className="min-w-0"><h4 className="private-text line-clamp-3">{nameOf(live, 'A call or lecture')}</h4><Choosers live={live} mics={mics} onChoose={onChoose} /></div>
      </div>
      <p className="mt-3 text-[13.4px] text-pretty">Kept in your book and sent to no one.{live.first && <> <span data-meeting-consent>Let people know you are recording: in many places you must.</span></>}</p>
      {isBrowser(live.from.bundle) && <p data-meeting-browser className="mt-1 text-[13.4px] text-pretty">Every tab in {live.from.name} is heard: mute the others.</p>}
      <div data-desk-keys className={HELD}><Key main autoFocus data-meeting-start onClick={() => void call('meeting:begin')}><OnAir paused={false} />Record</Key>{close('Not now')}</div>
    </>
  )
}

/**
 * "Sound from", in the card itself: all of this Mac, or one app open now. The last choice is kept for next time;
 * changed while it records, the next sound comes from there at once.
 */
/** "Microphone": the one System Settings uses, or one of this Mac's by name; changed at once, while it records too. */
function MicFrom({ live, onDone }: { live: Live; onDone: () => void }): React.JSX.Element {
  const mics = useMics()
  const pick = (one: Microphone | null): void => {
    chime('tick')
    void call('meeting:device', one && { uid: one.uid, name: one.name })
    // A microphone picked is one to record: it comes back on if it was off.
    if (!live.from.mic) void call('meeting:mic', true)
    onDone()
  }
  const chosen = mics?.find((one) => one.chosen)
  return (
    <Chooser title="Microphone" onDone={onDone}>
      {/* "Off" lives here too: one microphone menu, never a second switch beside it. */}
      {chooserRow('off', <>Off<span className="text-muted-foreground"> (record the other side only)</span></>, !live.from.mic, () => (chime('tick'), void call('meeting:mic', false), onDone()))}
      {chooserRow('default', <>As in System Settings{chosen && <span className="text-muted-foreground"> ({chosen.name})</span>}</>, live.from.mic && !live.from.device, () => pick(null))}
      {mics === null ? <div className="flex h-16 items-center justify-center"><Orb label="Looking for microphones…" /></div>
        : mics.map((one) => chooserRow(one.uid, one.name, live.from.mic && live.from.device?.uid === one.uid, () => pick(one)))}
      {/* Picked before and not plugged in now: still named, so it is clear what is kept. */}
      {mics !== null && live.from.device && !mics.some((one) => one.uid === live.from.device?.uid) && chooserRow(live.from.device.uid, <>{live.from.device.name}<span className="text-muted-foreground"> (not plugged in)</span></>, true, () => pick(null))}
    </Chooser>
  )
}

/** One choice in a chooser's list, ticked when it is the one in use. */
const chooserRow = (key: string, label: React.ReactNode, on: boolean, run: () => void): React.JSX.Element => (
  <button key={key} type="button" role="menuitemradio" aria-checked={on} data-meeting-from={key} onClick={run}
    className="flex h-8 w-full shrink-0 cursor-pointer items-center gap-2 rounded-md px-2 text-left text-control text-foreground transition-colors hover:bg-foreground/10 focus-visible:bg-foreground/10 focus-visible:outline-none">
    <span className="min-w-0 flex-1 truncate">{label}</span>
    {on && <Check className="size-3.5 shrink-0 text-(--mf-accent-words)" />}
  </button>
)

/** The card's body as a list to choose from, with its way back: "Sound from" and "Microphone". */
function Chooser({ title, onDone, children }: { title: 'Sound from' | 'Microphone'; onDone: () => void; children: React.ReactNode }): React.JSX.Element {
  return (
    <div {...(title === 'Microphone' ? { 'data-meeting-mic-from': '' } : { 'data-meeting-sound-from': '' })} className="-mx-2 -mt-1.5 flex flex-col [--mf-drag:0]">
      <div className="flex h-9 shrink-0 items-center gap-1">
        <button type="button" aria-label="Back" onClick={onDone} className="timer-icon"><ChevronLeft className="size-4" /></button>
        <span className="text-control font-semibold">{title}</span>
      </div>
      <div role="menu" className="mf-fade-end max-h-[206px] overflow-y-auto">{children}</div>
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
