import { EXAMPLE_GEM } from '@/lib/gem-stamp'
import { StampPicture } from './daily-gem'
import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Stone } from './goal-marks'
import { num, weekNumber } from '../../../../main/dates'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { Bell, BellOff, Check, ChevronRight, Eye, FileText, FlagTriangleRight, Folder, Link2, Lock, Pause, Repeat, ScanText, Share, Sparkles, Star, Unlock } from 'lucide-react'
import { Gem, Quill } from '@/components/ui/icons'
import { EASE, spring } from '@/lib/motion'
import { useSurface } from '@/lib/use-alive'
import { timerFrom } from '@/lib/timer'
import { clock } from './focus-pill'
import { BentMark } from './timer-mark'
import './timer.css'
import './stats.css'
import { Flip } from './flip'
import { CardPanel, CardSide } from './card-face'
import { LooseWord } from './loose-word'
import { ticketFace } from './wrap-stamp'
import { ProgressBar } from './progress-bar'
import { Struck } from './marks'
import { Tape } from './tape'
import { chipLook } from './tag-icon'
import { CAPTURE_TYPES, kindOf } from '../capture-kinds/capture-kind-picker'
import { Kbd, Rolling as RollingText } from './ui'
import dayjs from 'dayjs'
import { LEARN_TAG } from '../../../../main/name'
import { TAG } from '../../../../main/tag-words'
import { APP_NAME } from '../../../../main/name'
import { quoted } from '../../../../main/clip'
import { readTask } from '../../../../main/task-words'
import { when } from '@/lib/clock'
import janeAusten from '@/assets/sandbox/jane-austen.webp'


/**
 * The small moving pictures on the What Haligtree can do page, one per power, by
 * its id (lib/powers.ts). Each is the real thing in miniature, fed example
 * words: the box's own tag colours, the session timer's clock, Review's card
 * that turns over, the bars and pen marks the app draws. Each plays its few
 * steps once when it comes on screen (`live`) and then rests on its last step,
 * which shows what the power gives you; off screen, or with Motion off or Reduce
 * motion, it holds still there from the start. Looped, the cards typed and moved
 * for as long as the page lay open with nobody touching it (13 Dec): alive, not noisy.
 */
type Demo = (props: { live: boolean }) => React.JSX.Element

/** Which of `ms` long steps is showing, played through once; `rest` while not live. */
/** Whether the demo around it is the one playing: set by powers-view around each card. */
export const DemoLive = createContext(false)

/**
 * A demo's rolling words: they roll only in the demo that is playing. In the
 * others they are plain text, so a card leaving the stage, set back to its
 * resting step, never rolls while the page scrolls.
 */
function Rolling(props: Parameters<typeof RollingText>[0]): React.JSX.Element {
  return useContext(DemoLive) ? <RollingText {...props} /> : <span className={props.className}>{typeof props.text === 'number' ? num(props.text) : props.text}</span>
}

function useSteps(ms: number[], live: boolean, rest = ms.length - 1): number {
  const [at, setAt] = useState(rest)
  useEffect(() => {
    if (!live) return setAt(rest)
    let step = 0
    let timer: ReturnType<typeof setTimeout>
    setAt(0)
    // Through once, then at rest on the last step.
    const next = (): void => {
      timer = setTimeout(() => {
        step += 1
        setAt(step)
        if (step < ms.length - 1) next()
      }, ms[step])
    }
    if (ms.length > 1) next()
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live])
  return at
}

/** Words typed in a letter at a time while `typing`; whole otherwise. */
function useTyped(text: string, typing: boolean, speed = 42): string {
  const [n, setN] = useState(text.length)
  useEffect(() => {
    if (!typing) return setN(text.length)
    setN(0)
    const timer = setInterval(() => setN((at) => (at >= text.length ? (clearInterval(timer), at) : at + 1)), speed)
    return () => clearInterval(timer)
  }, [typing, text, speed])
  return text.slice(0, n)
}
/** How long typing `text` takes, and a beat after. */
const typeMs = (text: string, speed = 42): number => text.length * speed + 650

// The box's own colours (lib/box-tokens.ts): a timer yellow, rounds red, a length grey.
const TONE: Record<string, string> = { tag: 'red', plus: 'purple', bang: 'orange', time: 'yellow', rounds: 'red', length: 'gray', embed: 'green', later: 'purple' }
/** The box's words, with the parts it acts on tinted the way the box tints them. */
function Said({ text }: { text: string }): React.JSX.Element {
  const parts = text.split(new RegExp(String.raw`(#${TAG}|![a-z]+|^\+[^:]+:|\b\d+x\d+\b|~\d+[mh]\b|\b\d+m\b|!\[\[[^\]]*\]?\]?|@\d+[dwmy]\b)`, 'gu')).filter(Boolean)
  return <>{parts.map((part, i) => {
    const kind = part.startsWith('#') ? 'tag' : part.startsWith('![[') ? 'embed' : part.startsWith('!') ? 'bang' : part.startsWith('+') ? 'plus' : /^\d+x\d+$/.test(part) ? 'rounds' : part.startsWith('~') ? 'length' : /^\d+m$/.test(part) ? 'time' : /^@\d+[dwmy]$/.test(part) ? 'later' : null
    return kind ? <span key={i} className="tiptap-token" data-token-color={TONE[kind]}>{part}</span> : <span key={i}>{part}</span>
  })}</>
}
const Caret = ({ on = true }: { on?: boolean }): React.JSX.Element => <span aria-hidden className={`pw-caret ${on ? '' : 'opacity-0'}`} />

/** The box, small: its rounded card and its words. */
function Box({ text, caret = true, className = '', children }: { text: string; caret?: boolean; className?: string; children?: ReactNode }): React.JSX.Element {
  return (
    <div className={`w-full max-w-[17rem] rounded-xl border bg-popover px-3 py-2 text-control leading-snug text-foreground shadow-[0_1px_2px_color-mix(in_oklab,var(--mf-shadow-ink)_8%,transparent),0_6px_16px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_18%,transparent)] ${className}`}>
      {/* Keyed by the length, the caret starts its blink over with each letter: solid while typing, as a real one is. */}
      {text ? <Said text={text} /> : <span className="text-muted-foreground">Write anything…</span>}<Caret key={text.length} on={caret} />
      {children}
    </div>
  )
}

const Dot = ({ on, tint = 'var(--primary)' }: { on: boolean; tint?: string }): React.JSX.Element => (
  <span className="flex size-3.5 shrink-0 items-center justify-center rounded-full border transition-colors duration-200" style={on ? { background: tint, borderColor: tint } : { borderColor: 'color-mix(in oklab, var(--foreground) 28%, transparent)' }}>
    {on && <Check className="size-2.5 text-primary-foreground" strokeWidth={3.5} />}
  </span>
)
const Row = ({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }): React.JSX.Element => (
  <div className={`flex h-7 items-center gap-2 rounded-md px-2 text-control text-foreground ${className}`} style={style}>{children}</div>
)
const Chip = ({ children, tint, className = '' }: { children: ReactNode; tint?: string; className?: string }): React.JSX.Element => (
  <span className={`inline-flex h-5 shrink-0 items-center gap-1 rounded-full px-2 text-meta whitespace-nowrap ${className}`}
    style={{ background: tint ? `var(--mf-chip-bg-${tint})` : 'color-mix(in oklab, var(--foreground) 7%, transparent)', color: tint ? `var(--mf-chip-ink-${tint})` : 'var(--muted-foreground)' }}>{children}</span>
)
const Line = ({ w, className = '' }: { w: string; className?: string }): React.JSX.Element => <span className={`block h-1.5 rounded-full bg-foreground/12 ${className}`} style={{ width: w }} />
const rise = { initial: { opacity: 0, transform: 'translateY(6px)' }, animate: { opacity: 1, transform: 'translateY(0px)' }, exit: { opacity: 0, transform: 'translateY(-4px)' }, transition: { duration: 0.32, ease: EASE } }
const Col = ({ children, className = '' }: { children: ReactNode; className?: string }): React.JSX.Element => <div className={`flex w-full max-w-[17rem] flex-col gap-2 ${className}`}>{children}</div>

/** A pointer, drawn: where the demo's hand is. */
function Pointer({ x, y, press = false }: { x: number | string; y: number | string; press?: boolean }): React.JSX.Element {
  return (
    // Moved on a transform from the corner, as the demo plays.
    <motion.svg aria-hidden width="14" height="18" viewBox="0 0 14 18" className="pointer-events-none absolute top-0 left-0 z-10 drop-shadow-[0_1px_1px_rgb(0_0_0/0.3)]"
      initial={false} animate={{ transform: `translate(${typeof x === 'number' ? `${x}px` : x}, ${typeof y === 'number' ? `${y}px` : y}) scale(${press ? 0.88 : 1})` }} transition={{ duration: 0.6, ease: EASE }}>
      <path d="M1 1v14l3.6-3.4 2.6 5.6 2.2-1-2.6-5.4H12z" fill="var(--foreground)" stroke="var(--background)" strokeWidth="1.2" strokeLinejoin="round" />
    </motion.svg>
  )
}

// ---------------------------------------------------------------- Writing

/** A print taped to the page, turned from just outside its corner, then its side pulled through to mirror it. */
const TiltDemo: Demo = ({ live }) => {
  const at = useSteps([700, 800, 1100, 900, 700, 1000], live)
  const turned = at >= 2
  const pulled = at >= 4
  const [x, y] = at === 0 ? [168, 132] : at === 1 ? [119, 125] : at === 2 ? [128, 114] : at === 3 ? [-2, 62] : at === 4 ? [112, 50] : [150, 126]
  return (
    <div className="relative h-32 w-[7.5rem]">
      <motion.div className="absolute inset-x-2.5 top-1.5 bottom-0" initial={false} animate={{ rotate: turned ? -7 : 0 }} transition={{ duration: 0.8, ease: EASE }}>
        <div className="size-full rounded-[1.5px] bg-(--mf-print-paper) p-1.5 pb-2 shadow-[0_1px_2px_rgb(0_0_0/0.16),0_10px_22px_-10px_rgb(0_0_0/0.45)]">
          <motion.img src={janeAusten} alt="" className="size-full object-cover" initial={false} animate={{ scaleX: pulled ? -1 : 1 }} transition={{ duration: 0.7, ease: EASE }} />
        </div>
        <Tape />
      </motion.div>
      <AnimatePresence>
        {at === 2 && <motion.span key="angle" className="absolute left-[8.75rem] top-[7.25rem] rounded-tip bg-popover px-1.5 py-0.5 text-xs font-semibold tabular-nums shadow-(--mf-panel-shadow) ring-1 ring-foreground/10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>−7°</motion.span>}
      </AnimatePresence>
      <Pointer x={x} y={y} press={at === 2 || at === 4} />
    </div>
  )
}

// ---------------------------------------------------------------- Catching

const BOX_NOTE = 'Call Mum about Sunday'
const BoxDemo: Demo = ({ live }) => {
  const at = useSteps([700, typeMs(BOX_NOTE), 900, 1600], live, 3)
  const text = useTyped(BOX_NOTE, at === 1)
  return (
    <div className="relative h-[8.5rem] w-full max-w-[17rem]">
      {/* Whatever app you were in, faint under the box: a page of someone else's words. */}
      <div aria-hidden className="absolute inset-0 overflow-hidden rounded-lg border bg-foreground/[0.025]">
        <div className="flex h-5 items-center gap-1 border-b px-2">{[0, 1, 2].map((i) => <span key={i} className="size-1.5 rounded-full shrink-0 bg-foreground/15" />)}<span className="ml-2 h-1.5 w-16 rounded-full bg-foreground/10" /></div>
        <div className="flex flex-col gap-2 p-3"><Line w="72%" /><Line w="90%" /><Line w="84%" /><Line w="60%" /><Line w="78%" /><Line w="44%" /></div>
      </div>
      <AnimatePresence>
        {(at === 1 || at === 2) && (
          <motion.div key="box" className="absolute inset-x-4 top-9" initial={{ opacity: 0, y: -8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98 }} transition={spring.slow}>
            <Box text={at === 2 ? BOX_NOTE : text} caret={at === 1} />
          </motion.div>
        )}
        {at === 3 && (
          <motion.div key="kept" {...rise} className="absolute inset-x-0 top-12 flex justify-center">
            <Chip tint="green"><Check className="size-3" strokeWidth={3} /> Sent to your Inbox</Chip>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const LETTER = 'Will I still want the farm? @1y'
const LetterDemo: Demo = ({ live }) => {
  // Written, put away for a year, and back on Home saying when.
  const at = useSteps([typeMs(LETTER, 60), 1300, 3000], live, 2)
  const text = useTyped(LETTER, at === 0, 60)
  return (
    <div className="relative h-[7.5rem] w-full max-w-[17rem]">
      <AnimatePresence>
        {at < 2 && (
          <motion.div key="box" className="absolute inset-x-0 top-6" exit={{ opacity: 0, transform: 'translateY(-6px)', filter: 'blur(2px)' }} transition={{ duration: 0.3, ease: EASE }}>
            <Box text={at === 0 ? text : LETTER} caret={at === 0} />
            {at === 1 && <motion.div {...rise} className="mt-2 flex justify-center"><Chip tint="purple">Back to you next October</Chip></motion.div>}
          </motion.div>
        )}
        {at === 2 && (
          <motion.div key="back" {...rise} className="absolute inset-x-0 top-5 rounded-xl border bg-popover px-3 py-2.5 shadow-[0_6px_16px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent)]">
            <div className="text-control font-medium" style={{ color: 'var(--tt-color-text-purple)' }}>You wrote this a year ago</div>
            <div className="mt-1 text-control text-foreground">Will I still want the farm?</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const TIMER = '5m tea'
const TimerDemo: Demo = ({ live }) => {
  const at = useSteps([typeMs(TIMER, 90), 4200, 400], live, 1)
  const text = useTyped(TIMER, at === 0, 90)
  const set = timerFrom(TIMER)!
  const [gone, setGone] = useState(0)
  useEffect(() => {
    setGone(live ? 0 : 3000)
    if (at !== 1 || !live) return
    // A few seconds of the clock running, then it rests where it got to.
    let ticks = 0
    const timer = setInterval(() => (setGone((ms) => ms + 1000), ++ticks >= 4 && clearInterval(timer)), 1000)
    return () => clearInterval(timer)
  }, [at, live])
  const share = gone / set.ms
  return (
    <Col className="items-center">
      <Box text={at === 0 ? text : TIMER} caret={at === 0} className={`transition-opacity duration-300 ${at === 0 ? '' : 'opacity-40'}`} />
      <div className="h-10">
        <AnimatePresence>
          {at === 1 && (
            <motion.div {...rise} className="flex h-10 items-center gap-2.5 rounded-full border bg-popover pr-3.5 pl-2 shadow-[0_6px_16px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent)]">
              <svg viewBox="0 0 24 24" className="size-6 -rotate-90">
                <circle cx="12" cy="12" r="9" fill="none" stroke="color-mix(in oklab, var(--foreground) 12%, transparent)" strokeWidth="2.5" />
                <circle cx="12" cy="12" r="9" fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={56.5} strokeDashoffset={56.5 * (1 - share)} style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(0.42, 0, 0.58, 1)' }} />
              </svg>
              <span className="text-control text-foreground">{set.goal}</span>
              <span className="text-control font-medium tabular-nums text-foreground">{clock(set.ms - gone)}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Col>
  )
}

const CLUE = '+Who is the monster?: the creature reads Paradise Lost'
const ClueDemo: Demo = ({ live }) => {
  const at = useSteps([typeMs(CLUE, 34), 2600, 300], live, 1)
  const text = useTyped(CLUE, at === 0, 34)
  return (
    <Col>
      <Box text={at === 0 ? text : CLUE} caret={at === 0}>
        <div className={`mt-1 text-meta text-muted-foreground transition-opacity duration-300 ${at === 0 && !text.includes(':') ? 'opacity-0' : 'opacity-100'}`}>A clue for “Who is the monster?”</div>
      </Box>
      <div className="rounded-lg border bg-background px-3 py-2">
        <div className="flex items-center gap-2 text-control text-foreground"><span className="text-muted-foreground">?</span><span className="flex-1 truncate">Who is the monster?</span>
          <span className="text-meta text-muted-foreground tabular-nums"><Rolling text={at === 1 ? 3 : 2} /> clues</span></div>
        <AnimatePresence initial={false}>
          {at === 1 && <motion.div key="clue" {...rise} className="mt-1 truncate pl-4 text-meta text-muted-foreground">“The creature reads Paradise Lost”</motion.div>}
        </AnimatePresence>
      </div>
    </Col>
  )
}

const BUG = 'Login button does nothing #bug'
const TagTaskDemo: Demo = ({ live }) => {
  const at = useSteps([typeMs(BUG), 2600, 300], live, 1)
  const text = useTyped(BUG, at === 0)
  return (
    <Col>
      <Box text={at === 0 ? text : BUG} caret={at === 0} className={`transition-opacity duration-300 ${at === 0 ? '' : 'opacity-40'}`} />
      <div className="rounded-lg border bg-background py-1">
        {/* Where a tag's tasks land by default: no date, until Manage says Today, Tomorrow or In a week. */}
        <div className="px-2 pb-0.5 text-meta text-muted-foreground">No date</div>
        <AnimatePresence initial={false}>
          {at === 1 && (
            <motion.div key="new" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 28 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.36, ease: EASE }}>
              <Row><Dot on={false} /><span className="flex-1 truncate">Login button does nothing</span><Chip tint="red">#bug</Chip></Row>
            </motion.div>
          )}
        </AnimatePresence>
        <Row className="text-muted-foreground"><Dot on={false} /><span className="truncate">Learn to sail</span></Row>
      </div>
    </Col>
  )
}

const MODES = [
  { said: '!alert', label: 'Interrupts you', icon: Bell, tint: 'orange' },
  { said: '!quiet', label: 'Counted in the menu bar', icon: BellOff, tint: 'blue' },
  { said: '!pull', label: 'Only when you look', icon: Eye, tint: 'gray' }
] as const
const RemindDemo: Demo = ({ live }) => {
  const words = MODES.map((mode) => `Call the dentist at 9 ${mode.said}`)
  const at = useSteps(words.flatMap((one) => [typeMs(one, 36), 1500]), live, 1)
  const mode = MODES[Math.floor(at / 2)]
  const text = useTyped(words[Math.floor(at / 2)], at % 2 === 0, 36)
  return (
    <Col>
      <Box text={at % 2 === 0 ? text : words[Math.floor(at / 2)]} caret={at % 2 === 0} />
      <div className="flex h-6 items-center gap-1.5 px-1">
        <AnimatePresence mode="popLayout">
          {at % 2 === 1 && (
            <motion.span key={mode.said} {...rise} className="flex items-center gap-1.5">
              <Chip>Tomorrow 9:00</Chip>
              <Chip tint={mode.tint}><mode.icon className="size-3" /> {mode.label}</Chip>
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </Col>
  )
}

const SAME = ['Walk after lunch', 'A walk after lunch', 'Go for a walk after lunch']
const ComingBackDemo: Demo = ({ live }) => {
  // Three catches, weeks apart; they draw together, their words going soft so
  // none is read over another, and come out as the one thought Home shows.
  const at = useSteps([1500, 650, 2600], live, 2)
  return (
    <div className="relative h-[7.5rem] w-full max-w-[17rem]">
      {SAME.map((text, i) => (
        <motion.div key={text} className="absolute inset-x-0 rounded-lg border bg-background" style={{ top: 4 + i * 38 }} initial={false}
          animate={at === 0
            ? { transform: 'translateY(0px) scale(1)', opacity: 1, filter: 'blur(0px)' }
            : { transform: `translateY(${30 - i * 38}px) scale(${at === 2 ? 0.94 : 0.97})`, opacity: at === 2 ? 0 : 0.55, filter: at === 2 ? 'blur(3px)' : 'blur(1.5px)' }}
          transition={{ duration: at === 0 ? 0.45 : 0.4, ease: EASE, delay: at === 1 ? (2 - i) * 0.05 : 0 }}>
          <Row>
            <motion.span className="flex min-w-0 flex-1 items-center" initial={false} animate={{ opacity: at === 0 ? 1 : 0 }} transition={{ duration: 0.18, ease: [0.42, 0, 0.58, 1] as const }}>
              <span className="truncate text-muted-foreground">{text}</span><span className="ml-auto pl-2 text-meta whitespace-nowrap text-muted-foreground">{['3 weeks ago', 'last week', 'today'][i]}</span>
            </motion.span>
          </Row>
        </motion.div>
      ))}
      <AnimatePresence>
        {at === 2 && (
          <motion.div key="card" className="absolute inset-x-0 top-3 rounded-xl border bg-popover px-3 py-2.5 shadow-[0_6px_16px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent)]"
            initial={{ opacity: 0, transform: 'scale(0.97)', filter: 'blur(3px)' }} animate={{ opacity: 1, transform: 'scale(1)', filter: 'blur(0px)' }} exit={{ opacity: 0, filter: 'blur(2px)' }} transition={{ duration: 0.45, ease: EASE }}>
            <div className="flex items-center gap-1.5 text-meta" style={{ color: 'var(--tt-color-text-orange)' }}><Repeat className="size-3" /> You keep coming back to this</div>
            <div className="mt-1 text-control text-foreground">Walk after lunch</div>
            <div className="mt-1 flex items-center gap-1 text-meta text-muted-foreground">{[0, 1, 2].map((i) => <span key={i} className="size-1.5 rounded-full shrink-0" style={{ background: 'var(--tt-color-text-orange)' }} />)} 3×</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const PICKS = ['Look up train times', 'Ask Sam about Lisbon', 'Hotel near the river?']
const OneTaskDemo: Demo = ({ live }) => {
  const at = useSteps([600, 500, 500, 900, 2600], live, 4)
  const one = at === 4
  return (
    <Col>
      <div className="rounded-lg border bg-background py-1">
        <AnimatePresence initial={false} mode="popLayout">
          {!one ? PICKS.map((text, i) => (
            <motion.div key={text} layout="position" exit={{ opacity: 0, y: -6 * (i + 1) }} transition={{ duration: 0.3, ease: EASE }}>
              <Row className={at > i ? 'bg-[color-mix(in_oklab,var(--primary)_12%,transparent)]' : ''}><Dot on={at > i} /><span className="truncate">{text}</span></Row>
            </motion.div>
          )) : (
            <motion.div key="task" layout="position" {...rise}>
              <Row><Dot on={false} tint="var(--tt-color-text-green)" /><span className="flex-1 truncate">Plan the Lisbon trip</span><Chip>from 3 notes</Chip></Row>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className={`flex items-center gap-1.5 px-1 text-meta text-muted-foreground transition-opacity duration-300 ${at === 3 ? 'opacity-100' : 'opacity-0'}`}>
        Make one task from the 3 selected
      </div>
    </Col>
  )
}

const MergeDemo: Demo = ({ live }) => {
  const at = useSteps([1200, 2800], live, 1)
  return (
    <Col>
      <LayoutGroup>
        <motion.div layout="position" className="rounded-lg border bg-background px-2.5 py-1.5" transition={{ duration: 0.4, ease: EASE }}>
          <motion.div layout="position" className="flex items-center gap-2 text-control text-foreground"><span className="text-meta text-muted-foreground tabular-nums">V-12</span>Ideas for the garden</motion.div>
          <AnimatePresence>
            {at === 1 && <motion.div key="joined" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.4, ease: EASE }}
              className="mt-1 border-t border-dashed pt-1 text-meta text-muted-foreground">Raised beds along the fence</motion.div>}
          </AnimatePresence>
        </motion.div>
        <AnimatePresence>
          {at === 0 && (
            <motion.div key="other" layout="position" exit={{ opacity: 0, y: -26, scale: 0.96 }} transition={{ duration: 0.4, ease: EASE }} className="rounded-lg border bg-background px-2.5 py-1.5 text-control text-foreground">
              <span className="mr-2 text-meta text-muted-foreground tabular-nums">V-15</span>Raised beds along the fence
            </motion.div>
          )}
        </AnimatePresence>
      </LayoutGroup>
      <div className={`px-1 text-meta text-muted-foreground transition-opacity duration-300 ${at === 1 ? 'opacity-100' : 'opacity-0'}`}>Merged into V-12. Both sets of words kept.</div>
    </Col>
  )
}

// ---------------------------------------------------------------- Writing

const LISTS = [
  { head: 'Open', cards: ['Book flights', 'Pack'] },
  { head: 'Doing', cards: ['Pick a route'] },
  { head: 'Done', cards: ['Ask for time off'] }
]
const BoardDemo: Demo = ({ live }) => {
  const at = useSteps([1600, 2600], live, 1)
  const board = at === 1
  // The note gives way to its board in place: one fades and settles as the other leaves, so nothing travels past the card's edge.
  return (
    <div className="grid w-full max-w-[19rem] place-items-center">
      <AnimatePresence initial={false}>
        <motion.div key={board ? 'board' : 'note'} className={`[grid-area:1/1] w-full ${board ? 'grid grid-cols-3 gap-1.5' : 'flex flex-col gap-0.5 px-2'}`}
          initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.4, ease: EASE }}>
          {LISTS.map((list) => (
            <div key={list.head} className={board ? 'flex flex-col gap-1 rounded-lg bg-foreground/[0.05] p-1.5' : 'flex flex-col'}>
              <div className={board ? 'text-meta font-medium text-muted-foreground' : 'font-heading text-control font-semibold text-foreground'}>{list.head}</div>
              {list.cards.map((card) => (
                <div key={card} className={board ? 'rounded-md border bg-background px-1.5 py-1 text-meta leading-tight text-foreground shadow-[0_1px_1px_color-mix(in_oklab,var(--mf-shadow-ink)_6%,transparent)]' : 'pl-3 text-meta text-muted-foreground before:mr-1.5 before:content-["•"]'}>{card}</div>
              ))}
            </div>
          ))}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

const VERSIONS = [
  { when: 'Now', text: 'The garden needs a path, raised beds and somewhere to sit.' },
  { when: 'Yesterday', text: 'The garden needs a path and raised beds.' },
  { when: '3 days ago', text: 'Garden: a path?' }
]
const VersionsDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 1300, 1800, 900], live, 2)
  const v = at === 3 ? 0 : at
  return (
    <Col>
      <div className="relative h-12 rounded-lg border bg-background px-3 py-2">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.p key={v} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25, ease: [0.42, 0, 0.58, 1] as const }} className="text-meta leading-snug text-foreground">{VERSIONS[v].text}</motion.p>
        </AnimatePresence>
      </div>
      <div className="flex items-center gap-3 px-1">
        <div className="relative h-1 flex-1 rounded-[2px] bg-foreground/12">
          {[0, 1, 2].map((i) => <span key={i} className="absolute top-1/2 size-1 -translate-1/2 rounded-full shrink-0 bg-foreground/30" style={{ left: `${100 - i * 50}%` }} />)}
          {/* A layer the track's size carries the knob, so its move is a transform (a percent of the track). */}
          <motion.span className="pointer-events-none absolute inset-0" initial={false} animate={{ transform: `translateX(${100 - v * 50}%)` }} transition={{ duration: 0.5, ease: EASE }}>
            <span className="absolute top-1/2 left-0 size-3.5 -translate-1/2 rounded-full shrink-0 border bg-background shadow-[0_1px_3px_color-mix(in_oklab,var(--mf-shadow-ink)_30%,transparent)]" />
          </motion.span>
        </div>
        <span className="w-16 text-right text-meta text-muted-foreground"><Rolling text={VERSIONS[v].when} by="word" /></span>
      </div>
    </Col>
  )
}

const FIND = ['The ', 'fox', ' saw another ', 'fox', ' by the ', 'fox', ' den.']
const FindDemo: Demo = ({ live }) => {
  const at = useSteps([1100, 600, 600, 600, 1800], live, 4)
  const done = Math.max(0, at - 1)
  let n = 0
  return (
    <Col>
      <div className="flex items-center gap-1.5 rounded-lg border bg-popover px-2 py-1 text-meta shadow-sm">
        <span className="rounded bg-foreground/[0.06] px-1.5 py-0.5 text-foreground">fox</span>
        <span className="text-muted-foreground">→</span>
        <span className="rounded bg-foreground/[0.06] px-1.5 py-0.5 text-foreground">wolf</span>
        <span className="ml-auto tabular-nums text-muted-foreground"><Rolling text={3 - Math.min(3, done)} /> left</span>
      </div>
      <p className="rounded-lg border bg-background px-3 py-2 text-control text-foreground">
        {FIND.map((part, i) => {
          if (part !== 'fox') return <span key={i}>{part}</span>
          const mine = n++
          const changed = mine < done
          return <span key={i} className="rounded-[3px] px-px transition-colors duration-300" style={{ background: at === 0 ? 'transparent' : changed ? 'var(--tt-color-highlight-green)' : 'var(--tt-color-highlight-yellow)' }}>{changed ? 'wolf' : 'fox'}</span>
        })}
      </p>
    </Col>
  )
}

const AliasesDemo: Demo = ({ live }) => {
  const at = useSteps([700, 700, 900, 2400], live, 3)
  return (
    <Col>
      <div className="rounded-lg border bg-background px-3 py-2">
        <div className="font-heading text-control font-semibold text-foreground">Samwise Gamgee</div>
        <div className="mt-1 flex h-5 items-center gap-1 text-meta text-muted-foreground">Also called
          <AnimatePresence>{at >= 1 && <motion.span key="a" {...rise}><Chip tint="purple">Sam</Chip></motion.span>}{at >= 2 && <motion.span key="b" {...rise}><Chip tint="purple">Sam G.</Chip></motion.span>}</AnimatePresence>
        </div>
      </div>
      <p className="flex items-center gap-1.5 px-1 text-control text-muted-foreground"><Kbd>⌘K</Kbd> Sam <span className={`ml-auto transition-colors duration-300 ${at === 3 ? 'text-foreground' : 'opacity-0'}`}>Samwise Gamgee</span></p>
    </Col>
  )
}

const SUM = 'Trip: 420 + 3 × 95 ='
const CalcDemo: Demo = ({ live }) => {
  const at = useSteps([typeMs(SUM, 55), 1300, 2000], live, 2)
  const text = useTyped(SUM, at === 0, 55)
  return (
    <Col className="items-center">
      <p className="w-full rounded-lg border bg-background px-3 py-2.5 text-control text-foreground tabular-nums">
        {at === 0 ? text : SUM}
        {at >= 1 && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={at === 1 ? 'text-muted-foreground/70' : 'text-foreground'}> 705</motion.span>}
        <Caret on={at !== 2} />
      </p>
      <span className={`flex items-center gap-1.5 text-meta text-muted-foreground transition-opacity duration-300 ${at === 1 ? 'opacity-100' : 'opacity-0'}`}><Kbd>Tab</Kbd> keeps it</span>
    </Col>
  )
}

const FoldDemo: Demo = ({ live }) => {
  const at = useSteps([1500, 2200], live, 1)
  const shut = at === 1
  return (
    <Col>
      <div className="rounded-lg border bg-background px-3 py-2">
        <div className="flex items-center gap-1 font-heading text-control font-semibold text-foreground">
          <ChevronRight className={`size-3.5 text-muted-foreground transition-transform duration-300 ${shut ? '' : 'rotate-90'}`} />Trip ideas
          {shut && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="ml-1 font-sans text-meta font-normal text-muted-foreground">3 lines</motion.span>}
        </div>
        <motion.div initial={false} animate={{ height: shut ? 0 : 'auto', opacity: shut ? 0 : 1 }} transition={{ duration: 0.36, ease: EASE }} className="overflow-hidden">
          <div className="flex flex-col gap-1.5 pt-1.5 pl-5"><Line w="80%" /><Line w="65%" /><Line w="72%" /></div>
        </motion.div>
        <div className="mt-2 font-heading text-control font-semibold text-foreground">Packing</div>
      </div>
    </Col>
  )
}

const BitDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 1700, 900], live, 0)
  const near = at === 1
  return (
    <div className="relative w-full max-w-[17rem]">
      <div className="rounded-lg border bg-background py-1">
        <Row className="text-muted-foreground"><span className="truncate">Ideas for the garden</span></Row>
        <Row><span className={`truncate transition-[filter] duration-300 ${near ? '' : 'blur-[4px]'}`}>What I really think of the plan</span><Chip tint="red" className="ml-auto">#bit</Chip></Row>
        <Row className="text-muted-foreground"><span className="truncate">Raised beds</span></Row>
      </div>
      <Pointer x={near ? 90 : 210} y={near ? 40 : 96} />
    </div>
  )
}

const GlossaryDemo: Demo = ({ live }) => {
  const at = useSteps([1600, 2400], live, 1)
  return (
    <Col>
      <div className="rounded-xl border bg-background px-3 py-2.5">
        <div className="text-meta text-muted-foreground">Term</div>
        <div className="text-control text-foreground">What does petrichor mean?</div>
        <motion.div initial={false} animate={{ height: at === 1 ? 'auto' : 0, opacity: at === 1 ? 1 : 0 }} transition={{ duration: 0.35, ease: EASE }} className="overflow-hidden">
          <div className="pt-1.5 text-meta text-muted-foreground">The smell of rain on dry earth.</div>
        </motion.div>
      </div>
    </Col>
  )
}

// ---------------------------------------------------------------- Remembering

const GRADES = ['Forgot', 'Got it']
const ReviewDemo: Demo = ({ live }) => {
  const at = useSteps([1400, 1100, 2000], live, 2)
  return (
    <Col>
      <div className="rounded-xl border bg-background px-3 py-2.5">
        <div className="text-control text-foreground">What is contrapposto?</div>
        <motion.div initial={false} animate={{ height: at >= 1 ? 'auto' : 0, opacity: at >= 1 ? 1 : 0 }} transition={{ duration: 0.35, ease: EASE }} className="overflow-hidden">
          <div className="pt-1.5 text-meta text-muted-foreground">Standing with the weight on one leg.</div>
        </motion.div>
      </div>
      <div className="grid grid-cols-2 gap-1">
        {GRADES.map((grade) => (
          <span key={grade} className={`flex flex-col items-center rounded-md border py-1 text-meta transition-colors duration-200 ${at === 2 && grade === 'Got it' ? 'border-transparent bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>
            <span className="font-medium">{({ Forgot: 'in 10 min', 'Got it': 'in 4 days' } as Record<string, string>)[grade]}</span><span className="text-[0.625rem]">{grade}</span>
          </span>
        ))}
      </div>
    </Col>
  )
}

/** The stamp small in the corner, then grown as it is pressed. */
const DailyGemDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 2400], live, 1)
  return (
    <Col>
      <div className="relative h-44 overflow-hidden rounded-xl border bg-background">
        <span className="absolute top-3 left-3 h-[3px] w-24 rounded-full bg-foreground/20" />
        <span className="absolute top-6 left-3 h-[3px] w-16 rounded-full bg-foreground/20" />
        <motion.div initial={false} animate={at === 1 ? { x: 0, y: 0, scale: 1 } : { x: 78, y: 44, scale: 0.44 }} transition={{ duration: 0.6, ease: EASE }} className="absolute top-[7px] left-1/2 -ml-[57px]">
          <StampPicture gem={EXAMPLE_GEM} wide={114} />
        </motion.div>
      </div>
    </Col>
  )
}

const ClozeDemo: Demo = ({ live }) => {
  const at = useSteps([1800, 2200], live, 1)
  const side = (paper: boolean, words: React.ReactNode): React.JSX.Element => (
    <CardSide stock="yellow" paper={paper} lay="words" tiny><p className="mf-ask" data-size="2">{words}</p></CardSide>
  )
  return (
    <Col>
      <div className="mf-card-room mx-auto w-52">
        <Flip over={at === 1} onTurn={() => {}} front={side(false, <>The Rosetta Stone was found in <LooseWord /></>)} back={side(true, 'The Rosetta Stone was found in 1799')} />
      </div>
    </Col>
  )
}

const PRINTS = ['Florence', 'Astronomy', 'Greek myth']
const CardPictureDemo: Demo = ({ live }) => {
  const at = useSteps([1100, 1100, 1800], live, 2)
  return (
    <Col>
      <div className="mf-card-room relative mx-auto w-52">
        {PRINTS.map((name, n) => (
          <div key={name} className={`transition-opacity duration-300 ease-(--mf-ease) ${n ? 'absolute inset-0' : ''} ${n === at ? '' : 'opacity-0'}`}>
            <CardSide stock="blue" tiny><CardPanel print={{ name }} stock="blue" tiny /><p className="mf-ask" data-size="2">Who painted The Birth of Venus?</p></CardSide>
          </div>
        ))}
      </div>
    </Col>
  )
}

const STUDIED = [2, 5, 0, 7, 4, 9, 3, 0, 6, 11, 8, 5, 12, 10, 7, 13]
const StudyYearDemo: Demo = ({ live }) => {
  const at = useSteps([700, 2400], live, 1)
  return (
    <Col>
      <div className="flex h-16 items-end justify-center gap-1">
        {STUDIED.map((n, day) => (
          <motion.i key={day} className="w-2 origin-bottom rounded-t-[1px]" initial={false} animate={{ height: at ? 6 + n * 4 : 6 }} transition={{ duration: 0.4, ease: EASE, delay: at ? day * 0.02 : 0 }}
            style={{ background: `color-mix(in oklab, var(--primary) ${20 + n * 6}%, var(--card))` }} />
        ))}
      </div>
      <div className="text-center text-meta text-muted-foreground">{at ? 'In 3D: the taller, the more cards' : 'From above: a square a day'}</div>
    </Col>
  )
}

const BEHIND = 'Willpower fades by dusk (Deep Work, Cal Newport)'
const ContextDemo: Demo = ({ live }) => {
  const at = useSteps([500, typeMs(BEHIND, 30), 1800], live, 2)
  const behind = useTyped(BEHIND, at === 1, 30)
  return (
    <Col>
      <div className="rounded-lg border bg-background px-3 py-2">
        <div className="text-control text-foreground">Do the hard thing first</div>
        <div className="mt-2 flex flex-col gap-0.5 text-meta">
          <span className="text-muted-foreground">Behind the answer</span><span className="truncate text-foreground">{at === 0 ? '\u00a0' : at === 1 ? behind : BEHIND}{at === 1 && <Caret />}</span>
        </div>
      </div>
    </Col>
  )
}

// Short enough to fit beside Read next, four rows short enough to fit the stage.
const QUEUED = ['Pale Blue Dot', 'Dorian Gray', "Lovelace's Note G", 'The Kessel Run']
const QueueDemo: Demo = ({ live }) => {
  // Read next lifts the last one to the top; then each is read and the next comes up.
  const at = useSteps([1300, 1100, 1100, 1100, 1600], live, 4)
  const order = at === 0 ? QUEUED : [QUEUED[3], ...QUEUED.slice(0, 3)]
  const read = Math.max(0, at - 1)
  return (
    <Col>
      <div className="flex items-center justify-between px-1 text-meta text-muted-foreground"><span>Up next</span><span className="tabular-nums"><Rolling text={read} /> of 4 read</span></div>
      <LayoutGroup>
        <div className="flex flex-col gap-1">
          {order.map((title, i) => (
            <motion.div key={title} layout="position" transition={spring.moderate}
              className={`flex h-6 items-center gap-2 rounded-md border bg-background px-2 text-control transition-opacity duration-300 ${i < read ? 'opacity-35' : ''}`}>
              <span className="w-3 text-right text-meta text-muted-foreground tabular-nums">{i + 1}</span>
              <span className={`truncate ${i < read ? 'line-through decoration-foreground/40' : 'text-foreground'}`}>{title}</span>
              {at === 0 && i === 3 && <Chip className="ml-auto">Read next</Chip>}
            </motion.div>
          ))}
        </div>
      </LayoutGroup>
    </Col>
  )
}

/** Books: a right click on a cover, "Want to Read" chosen, and the list beside the covers counts it. */
const COVERS: { title: string; tone: string }[] = [
  { title: 'Emma', tone: 'oklch(0.42 0.1 25)' },
  { title: 'Walden', tone: 'oklch(0.4 0.07 150)' },
  { title: 'Dracula', tone: 'oklch(0.32 0.06 280)' }
]
const CoversDemo: Demo = ({ live }) => {
  const at = useSteps([1200, 1300, 2200], live, 2)
  return (
    <Col>
      <div className="flex items-start gap-3 px-1">
        <div className="flex w-20 shrink-0 flex-col gap-1 text-meta text-muted-foreground">
          <span className="text-foreground">All 3</span>
          <span className={`transition-colors duration-300 ${at >= 2 ? 'text-foreground' : ''}`}>Want to Read {at >= 2 ? 1 : 0}</span>
        </div>
        <div className="relative flex items-end gap-1.5">
          {COVERS.map((one, n) => (
            <div key={one.title} className={`flex h-14 w-10 items-end rounded-[3px] p-1 text-[8px] font-medium text-white/90 transition-transform duration-300 ${n === 2 && at === 1 ? '-translate-y-0.5' : ''}`} style={{ background: one.tone }}>{one.title}</div>
          ))}
          {at === 1 && <Chip className="absolute -right-2 top-full mt-1">Want to Read</Chip>}
        </div>
      </div>
    </Col>
  )
}

const WrongDemo: Demo = ({ live }) => {
  const at = useSteps([1200, 1000, 2400], live, 2)
  return (
    <Col>
      <div className="rounded-lg border bg-background px-3 py-2">
        <p className={`text-control transition-colors duration-300 ${at >= 1 ? 'text-muted-foreground' : 'text-foreground'}`}>
          Pluto is the ninth planet.{at >= 1 && <span className="ml-2 text-meta text-[var(--tt-color-text-orange)]">Replaced</span>}
        </p>
        <AnimatePresence>
          {at === 2 && <motion.div key="true" {...rise} className="mt-1.5 flex items-center gap-2 text-control text-foreground"><Chip tint="green">Now true</Chip>A dwarf planet, since 2006.</motion.div>}
        </AnimatePresence>
      </div>
    </Col>
  )
}

const SUSPEND = ['Now and then', 'Often', 'Not at all']
const SuspendDemo: Demo = ({ live }) => {
  const at = useSteps([1400, 1400, 1800], live, 0)
  return (
    <Col>
      <div className="rounded-lg border bg-background px-3 py-2 text-control text-foreground">
        <div className="flex items-center gap-2">{at === 2 && <Pause className="size-3.5 text-muted-foreground" />}<span className={at === 2 ? 'text-muted-foreground' : ''}>The map is not the territory</span></div>
        <div className="mt-1 text-meta text-muted-foreground">{['Turns up now and then, by chance', 'Keeps coming back, often', 'Resting until you choose again'][at]}</div>
      </div>
      <div className="relative grid grid-cols-3 rounded-lg bg-foreground/[0.05] p-0.5 text-center text-meta">
        <motion.span className="absolute inset-y-0.5 left-0.5 rounded-md bg-background shadow-sm" style={{ width: 'calc((100% - 4px) / 3)' }} initial={false} animate={{ transform: `translateX(${at * 100}%)` }} transition={spring.moderate} />
        {SUSPEND.map((one, i) => <span key={one} className={`relative truncate px-1 py-1 transition-colors ${at === i ? 'text-foreground' : 'text-muted-foreground'}`}>{one}</span>)}
      </div>
    </Col>
  )
}

const CLUES = ['Victor never names him', 'He learns to read from a book', 'The creature reads Paradise Lost']
const QuestionsDemo: Demo = ({ live }) => {
  const at = useSteps([900, 900, 900, 2200], live, 3)
  return (
    <Col>
      <div className="rounded-xl border bg-background px-3 py-2.5">
        <div className="flex items-center gap-2 font-heading text-control font-semibold text-foreground">Who is the real monster?{at === 3 && <motion.span initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={spring.slow} className="ml-auto"><Chip tint="green"><Check className="size-3" strokeWidth={3} />Answered</Chip></motion.span>}</div>
        {/* Answered, what it concluded sits on the question above its clues, in a line kept for it from the start so nothing moves. */}
        <div className={`mt-1 text-meta text-foreground transition-opacity duration-300 ${at === 3 ? 'opacity-100' : 'opacity-0'}`}><span className="text-muted-foreground">Answer: </span>Victor, for running from him</div>
        <div className="mt-1.5 flex flex-col gap-1">
          {CLUES.map((clue, i) => (
            <div key={clue} className={`flex items-center gap-2 text-meta transition-opacity duration-300 ${at >= i ? 'opacity-100' : 'opacity-0'}`}>
              <span className="size-1.5 shrink-0 rounded-full" style={{ background: 'var(--tt-color-text-purple)' }} /><span className="truncate text-muted-foreground">{clue}</span>
            </div>
          ))}
        </div>
      </div>
    </Col>
  )
}

// ---------------------------------------------------------------- Planning

const CheckBackDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 1100, 2600], live, 2)
  // Today, and a month on: read each time, so the example never names a day gone by.
  const today = dayjs().format('D MMM')
  const later = dayjs().add(1, 'month').format('D MMM')
  return (
    <Col>
      <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-1.5 text-meta text-muted-foreground">
        Today <span className="font-medium text-foreground tabular-nums"><Rolling text={at === 0 ? today : later} by="word" /></span>
        <span className="ml-auto">Remind me on {later}</span>
      </div>
      <AnimatePresence>
        {at === 2 && (
          <motion.div key="back" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring.slow} className="rounded-xl border bg-popover px-3 py-2.5 shadow-[0_6px_16px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent)]">
            <div className="text-meta" style={{ color: 'var(--tt-color-text-red)' }}>Reminder today</div>
            <div className="mt-0.5 text-control text-foreground">Did the walk after lunch shrink the 3pm slump?</div>
            <div className="mt-2 flex gap-1.5"><span className="rounded-md bg-primary px-2 py-0.5 text-meta text-primary-foreground">Answer</span><span className="rounded-md border px-2 py-0.5 text-meta text-muted-foreground">Ask again in a week</span></div>
          </motion.div>
        )}
      </AnimatePresence>
    </Col>
  )
}

const PROP_LINE = 'Author:: Ursula Le Guin'
const PropertiesDemo: Demo = ({ live }) => {
  const at = useSteps([typeMs(PROP_LINE, 40), 2600], live, 1)
  const text = useTyped(PROP_LINE, at === 0, 40)
  return (
    <Col>
      <div className="rounded-lg border bg-background px-3 py-2">
        <div className="text-control font-medium text-foreground">The Dispossessed</div>
        <div className="mt-1 flex flex-wrap gap-1 text-meta">
          <span className="rounded-md px-1.5 py-0.5"><span className="text-muted-foreground">Status</span> <span className="text-foreground">Reading</span></span>
          <AnimatePresence>
            {at === 1 && <motion.span key="author" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={spring.fast} className="rounded-md bg-accent px-1.5 py-0.5"><span className="text-muted-foreground">Author</span> <span className="text-foreground">Ursula Le Guin</span></motion.span>}
          </AnimatePresence>
        </div>
        <div className={`mt-1.5 min-h-5 text-control text-foreground transition-opacity duration-300 ${at === 1 ? 'opacity-0' : 'opacity-100'}`}>{at === 0 ? text : PROP_LINE}{at === 0 && <Caret />}</div>
      </div>
    </Col>
  )
}

/** A note's kind under its title, pressed and changed: its chip in the kind's own colour, as the page has it. */
const KindsDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 1700, 2600], live, 2)
  const kind = kindOf(at === 2 ? 'quote' : 'note')
  return (
    <Col>
      <div className="rounded-lg border bg-background px-3 py-2">
        <div className="text-control font-medium text-foreground">Fear is the mind-killer</div>
        <div className="mt-1.5 flex items-center gap-3 text-meta">
          <span className="text-muted-foreground">kind</span>
          <span className="rounded-full px-2 py-0.5 transition-colors duration-300" style={chipLook(kind.hue)}>{kind.label}</span>
        </div>
      </div>
      <AnimatePresence>
        {at === 1 && (
          <motion.div key="list" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring.fast} className="rounded-xl border bg-popover p-1 text-meta shadow-[0_6px_16px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent)]">
            {CAPTURE_TYPES.slice(0, 3).map((one) => (
              <div key={one.id} className={`flex items-center gap-2 rounded-lg px-2 py-1 text-foreground ${one.id === 'quote' ? 'bg-accent' : ''}`}><one.icon className="size-3.5" style={{ color: one.tint }} />{one.label}</div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </Col>
  )
}

const PractiseItDemo: Demo = ({ live }) => {
  const at = useSteps([1400, 2600], live, 1)
  return (
    <Col>
      <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-1.5 text-meta">
        <span className="flex-1 text-foreground">Spanish, every weekday at 7:30</span>
        <span className="text-muted-foreground">Practise it</span>
        <span className={`relative h-4 w-7 rounded-full transition-colors duration-300 ${at === 1 ? 'bg-primary' : 'bg-muted'}`}><span className={`absolute top-0.5 size-3 rounded-full shrink-0 bg-background transition-transform duration-300 ${at === 1 ? 'translate-x-3.5' : 'translate-x-0.5'}`} /></span>
      </div>
      <AnimatePresence>
        {at === 1 && (
          <motion.div key="offer" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring.slow} className="rounded-xl border bg-popover px-3 py-2 text-meta shadow-[0_6px_16px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent)]">
            {/* The offer as it is asked now: its name, when, and how long it is meant to be. */}
            <span className="text-foreground">Spanish: practice at 7:30, 20 min</span>
            <span className="ml-2 text-muted-foreground">The timer, then asks “What stuck?”</span>
          </motion.div>
        )}
      </AnimatePresence>
    </Col>
  )
}

const LOG = '+Finish Dune: read 40 pages'
/** A goal with its days left and its checkpoints; a log is written and the first of them is reached. */
const GoalsDemo: Demo = ({ live }) => {
  const at = useSteps([1400, typeMs(LOG, 40), 2200], live, 2)
  const text = useTyped(LOG, at === 1, 40)
  return (
    <Col>
      <div className="rounded-lg border bg-background px-3 py-2.5">
        <div className="flex items-start gap-2">
          <FlagTriangleRight className="mt-0.5 size-3.5 shrink-0" style={{ color: 'var(--tt-color-text-blue)' }} fill="currentColor" />
          <span className="min-w-0 flex-1 truncate text-control text-foreground">Finish Dune before film night</span>
          <span className="font-heading text-[1.375rem] leading-none font-semibold text-foreground tabular-nums">12</span>
        </div>
        <div className="mt-0.5 text-right text-meta text-muted-foreground">days left</div>
        {['Book Two finished', 'Dune film night'].map((name, i) => (
          <div key={name} className="mt-1 flex items-center gap-2 text-meta">
            <Stone on={i === 0 && at === 2} className="size-3.5 shrink-0" />
            <span className={`transition-colors duration-300 ${i === 0 && at === 2 ? 'text-muted-foreground line-through' : 'text-foreground'}`}>{name}</span>
          </div>
        ))}
      </div>
      <Box text={at === 1 ? text : LOG} caret={at === 1} className={`transition-opacity duration-300 ${at === 1 ? '' : 'opacity-40'}`} />
    </Col>
  )
}

/** A week of a goal: Thursday's run carried to Friday, that week only. */
const GoalTimeDemo: Demo = ({ live }) => {
  const at = useSteps([1500, 700, 2200], live, 2)
  return (
    <Col>
      <LayoutGroup>
        <div className="grid grid-cols-4 gap-1 text-meta">
          {['Tue', 'Wed', 'Thu', 'Fri'].map((day, i) => (
            <div key={day} className="flex h-16 flex-col gap-1.5 border-t pt-1 text-muted-foreground">
              {day}
              {(i === 0 || i === (at === 2 ? 3 : 2)) && (
                <motion.div layoutId={i === 0 ? 'goal-first' : 'goal-run'} transition={spring.slow} className={`rounded-md border bg-background px-1.5 py-1 text-foreground ${i && at === 1 ? 'shadow-[0_4px_10px_-3px_color-mix(in_oklab,var(--mf-shadow-ink)_40%,transparent)]' : ''}`}>
                  Easy run<span className="block text-muted-foreground">40 min</span>
                </motion.div>
              )}
            </div>
          ))}
        </div>
      </LayoutGroup>
      <div className={`text-meta text-muted-foreground transition-opacity duration-200 ${at === 2 ? '' : 'opacity-0'}`}>Easy run is on Friday, this week only</div>
    </Col>
  )
}

const BOXES = [{ label: 'Do now', tint: 'red' }, { label: 'Plan', tint: 'blue' }, { label: 'Hand off or batch', tint: 'orange' }, { label: 'Drop or later', tint: 'gray' }]
const MatrixDemo: Demo = ({ live }) => {
  const at = useSteps([1200, 1200, 1200, 1200], live, 1)
  // Round the four boxes in turn: top left, top right, bottom right, bottom left.
  const here = [0, 1, 3, 2][at]
  return (
    <div className="grid h-[7.5rem] w-full max-w-[17rem] grid-cols-2 grid-rows-2 gap-1">
      <LayoutGroup>
        {BOXES.map((box, i) => (
          <div key={box.label} className="flex flex-col gap-1 rounded-lg border bg-background px-2 py-1 text-meta" style={{ color: `var(--tt-color-text-${box.tint})` }}>
            {box.label}
            {here === i && (
              <motion.div layoutId="matrix-task" layout="position" transition={spring.slow} className="flex h-6 items-center gap-1.5 self-start rounded-md border bg-popover px-2 whitespace-nowrap text-foreground shadow-[0_2px_6px_-2px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent)]">
                <Dot on={false} /> Pay rent
              </motion.div>
            )}
          </div>
        ))}
      </LayoutGroup>
    </div>
  )
}

const RoutinesDemo: Demo = ({ live }) => {
  const at = useSteps(Array(15).fill(220).concat([1600]), live, 15)
  return (
    <Col>
      <Row className="rounded-lg border bg-background"><Dot on={false} /><span className="flex-1 truncate">Water the plants</span><Chip tint="yellow"><Repeat className="size-3" />every 3 days</Chip></Row>
      <div className="grid grid-cols-[repeat(15,1fr)] gap-1 px-1">
        {Array.from({ length: 15 }, (_, d) => (
          <span key={d} className={`aspect-square rounded-[3px] transition-colors duration-200 ${d % 3 === 0 && d <= at ? '' : 'bg-foreground/[0.07]'}`} style={d % 3 === 0 && d <= at ? { background: 'var(--tt-color-text-yellow)' } : undefined} />
        ))}
      </div>
      <div className="px-1 text-meta text-muted-foreground">Back by itself, every third day</div>
    </Col>
  )
}

/** A task over a working week: its circle pressed once a day, a dot left on each, and done on the last. */
const OverDaysDemo: Demo = ({ live }) => {
  const at = useSteps(Array(4).fill(620).concat([900, 2000]), live, 5)
  return (
    <Col>
      <Row className="rounded-lg border bg-background">
        <span className="relative flex"><Dot on={at === 5} />{at < 5 && <span aria-hidden className={`absolute inset-0 m-auto size-1.5 rounded-full bg-(--tt-color-text-green) transition-opacity duration-200 ${at > 0 ? 'opacity-100' : 'opacity-0'}`} />}</span>
        <span className={`flex-1 truncate ${at === 5 ? 'text-muted-foreground line-through' : ''}`}>Paint the shed</span><Chip tint="blue">Mon to Fri</Chip>
      </Row>
      <div className="relative grid grid-cols-5 px-1 pt-1">
        <span aria-hidden className="absolute top-[0.6875rem] right-[calc(10%+0.25rem)] left-[calc(10%+0.25rem)] h-px bg-foreground/25" />
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((day, n) => (
          <span key={day} className="flex flex-col items-center gap-1.5 text-meta text-muted-foreground">
            <span className={`relative size-3.5 rounded-full border-2 border-background transition-colors duration-200 ${at > n ? 'bg-(--tt-color-text-green)' : 'bg-[color-mix(in_oklab,var(--foreground)_22%,var(--background))]'}`} />{day}
          </span>
        ))}
      </div>
    </Col>
  )
}

const FocusDemo: Demo = ({ live }) => {
  const at = useSteps([1000, 4200], live, 1)
  const [gone, setGone] = useState(0)
  useEffect(() => {
    if (!live || at !== 1) return setGone(live ? 0 : 6 * 60000)
    // A few seconds of the clock running, then it rests where it got to.
    let ticks = 0
    const timer = setInterval(() => (setGone((ms) => ms + 1000), ++ticks >= 4 && clearInterval(timer)), 1000)
    return () => clearInterval(timer)
  }, [at, live])
  return (
    <Col className="items-center">
      <Row className="w-full rounded-lg border bg-background"><Dot on={false} /><span className="flex-1 truncate">Draft the repair plan</span>
        <span className={`rounded-md px-1.5 text-meta transition-colors ${at === 0 ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>Focus</span></Row>
      <div className={`flex h-10 w-56 items-center gap-2.5 rounded-full border bg-popover px-3 shadow-[0_6px_16px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent)] transition-opacity duration-300 ${at === 1 ? 'opacity-100' : 'opacity-0'}`}>
        <span className="min-w-0 flex-1 truncate text-control text-foreground">Draft the repair plan</span>
        <span className="text-control font-medium tabular-nums text-foreground">{clock(25 * 60000 - gone)}</span>
      </div>
      <ProgressBar value={gone / (25 * 60000) + 0.02} label="Focus" className={`w-56 transition-opacity ${at === 1 ? 'opacity-100' : 'opacity-0'}`} thick={2} duration={900} fill="var(--primary)" />
    </Col>
  )
}

const SHELVES = ['This month', 'This year', 'Maybe']
const LaterDemo: Demo = ({ live }) => {
  const at = useSteps([1200, 1200, 1800], live, 2)
  return (
    <div className="relative flex w-full max-w-[17rem] flex-col gap-1">
      {SHELVES.map((shelf) => <div key={shelf} className="flex h-8 items-center rounded-lg border bg-background px-2.5 text-meta text-muted-foreground">{shelf}</div>)}
      <motion.div className="absolute top-1 right-2 flex h-6 items-center gap-1.5 rounded-md border bg-popover px-2 text-meta text-foreground shadow-[0_2px_6px_-2px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent)]" initial={false}
        animate={{ transform: `translateY(${at * 2.25}rem)` }} transition={spring.slow}>
        <Dot on={false} /> Learn to sail
      </motion.div>
    </div>
  )
}

// ---------------------------------------------------------------- Seeing your year

// Today's own day, week, month and year, so the example never names a date gone
// by: read each time it is drawn, since the app stays open across midnight.
const scales = (now = dayjs()): { id: string; says: string }[] => [
  { id: 'Day', says: now.format('dddd D MMMM') },
  { id: 'Week', says: `Week ${weekNumber(now)}: the move` },
  { id: 'Month', says: `${now.format('MMMM')}: finding a rhythm` },
  { id: 'Year', says: `${now.year()}, month by month` }
]
const PagesDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 1300, 1300, 1300], live, 0)
  const SCALES = scales()
  return (
    <Col className="items-center">
      <div className="relative grid w-full grid-cols-4 rounded-lg bg-foreground/[0.05] p-0.5 text-center text-meta">
        <motion.span className="absolute inset-y-0.5 left-0.5 rounded-md bg-background shadow-sm" style={{ width: 'calc((100% - 4px) / 4)' }} initial={false} animate={{ transform: `translateX(${at * 100}%)` }} transition={spring.moderate} />
        {SCALES.map((scale, i) => <span key={scale.id} className={`relative py-1 transition-colors ${at === i ? 'text-foreground' : 'text-muted-foreground'}`}>{scale.id}</span>)}
      </div>
      <div className="h-12 w-full rounded-lg border bg-background px-3 py-2">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={at} {...rise} className="font-heading text-control font-semibold text-foreground">{SCALES[at].says}</motion.div>
        </AnimatePresence>
        <div className="mt-1.5"><Line w={`${85 - at * 15}%`} /></div>
      </div>
    </Col>
  )
}

// The year page names each month by its own story ("The month's story"), one month at a time, never a span of months.
const STORIES = [{ name: 'Moving house', from: 1, to: 2, tint: 'orange' }, { name: 'The new job', from: 5, to: 6, tint: 'blue' }, { name: 'Learning to rest', from: 9, to: 10, tint: 'green' }]
const YearDemo: Demo = ({ live }) => {
  const at = useSteps([700, 700, 700, 2600], live, 3)
  return (
    <div className="flex w-full max-w-[18rem] flex-col gap-2">
      <div className="grid grid-cols-12 border-b border-foreground/10 pb-1 text-center text-[0.625rem] text-muted-foreground">{'JFMAMJJASOND'.split('').map((m, i) => <span key={i}>{m}</span>)}</div>
      {STORIES.map((story, i) => (
        <div key={story.name} className="relative h-8">
          <motion.span className="absolute top-0 text-meta whitespace-nowrap" style={{ left: `${(story.from / 12) * 100}%`, color: `var(--tt-color-text-${story.tint})`, transform: story.from > 6 ? 'translateX(-30%)' : undefined }}
            initial={false} animate={{ opacity: at > i ? 1 : 0 }} transition={{ duration: 0.4, delay: at > i ? 0.25 : 0, ease: [0.42, 0, 0.58, 1] as const }}>{story.name}</motion.span>
          <motion.span className="absolute bottom-1 h-1.5 origin-left rounded-[2px]" style={{ left: `${(story.from / 12) * 100}%`, width: `calc(${((story.to - story.from) / 12) * 100}% - 3px)`, background: `var(--tt-color-text-${story.tint})` }}
            initial={false} animate={{ transform: at > i ? 'scaleX(1)' : 'scaleX(0)' }} transition={{ duration: 0.6, ease: EASE }} />
        </div>
      ))}
    </div>
  )
}

const FROM = [{ name: 'Books', tint: 'orange', share: 46 }, { name: 'PDFs', tint: 'blue', share: 32 }, { name: 'Web pages', tint: 'green', share: 22 }]
const CameFromDemo: Demo = ({ live }) => {
  const at = useSteps([1100, 900, 2600], live, 2)
  const open = at > 1
  return (
    <div className="relative flex w-full max-w-[17rem] items-center gap-4">
      <svg aria-hidden viewBox="0 0 100 100" className="size-24 shrink-0 -rotate-90">
        {FROM.map((one, i) => (
          <motion.circle key={one.name} cx="50" cy="50" r="41" fill="none" stroke={`var(--tt-color-text-${one.tint})`} strokeWidth="13" pathLength={100} initial={false}
            animate={{ strokeDasharray: open ? (i ? '0 100' : '100 0') : `${one.share - 2} ${102 - one.share}`, strokeDashoffset: open ? (i ? -100 : 0) : -FROM.slice(0, i).reduce((sum, each) => sum + each.share, 0) }} transition={{ duration: 0.5, ease: EASE }} />
        ))}
      </svg>
      <div className="h-[4.75rem] min-w-0 flex-1 text-meta">
        <AnimatePresence mode="wait">
          {open ? <motion.div key="book" {...rise} className="flex flex-col gap-1.5 text-foreground"><span className="text-muted-foreground">Books › Walden</span><span>“Things do not change; we change.”</span><span className="text-muted-foreground">Page 328</span></motion.div>
            : <motion.div key="all" {...rise} className="flex flex-col gap-2 text-foreground">{FROM.map((one) => <span key={one.name} className="flex items-center gap-2"><span className="size-2 shrink-0 rounded-full" style={{ background: `var(--tt-color-text-${one.tint})` }} />{one.name}<span className="ml-auto text-muted-foreground tabular-nums">{one.share}%</span></span>)}</motion.div>}
        </AnimatePresence>
      </div>
      {live && !open && <Pointer x={at > 0 ? 82 : 140} y={at > 0 ? 50 : 84} press={at === 1} />}
    </div>
  )
}

const MARKED = [{ name: 'Exam', d: 0.18, tint: 'red' }, { name: 'Launch', d: 0.46, tint: 'blue' }, { name: "Mum's birthday", d: 0.92, tint: 'pink' }]
const MilestonesDemo: Demo = ({ live }) => {
  const at = useSteps([800, 800, 800, 2400], live, 3)
  return (
    <div className="flex w-full max-w-[18rem] flex-col gap-2">
      <div className="relative h-14">
        <svg aria-hidden viewBox="0 0 288 56" className="absolute inset-0 h-full w-full overflow-visible">
          {Array.from({ length: 72 }, (_, i) => <path key={i} d={`M${i * 4 + 2} 56V${i % 6 === 0 ? 44 : 49}`} stroke="var(--foreground)" strokeWidth={1} opacity={i < 30 ? 0.45 : 0.22} />)}
          <path d="M122 56V30" stroke="var(--primary)" strokeWidth={2} />
        </svg>
        {MARKED.map((mark, i) => (
          // Past the middle, a mark's name hangs to the left of its line, so it never runs off the stage.
          <motion.span key={mark.name} className={`absolute bottom-0 flex flex-col ${mark.d > 0.6 ? 'items-end' : 'items-start'}`} style={{ left: `${mark.d * 100}%`, translate: mark.d > 0.6 ? '-100% 0' : undefined }}
            initial={false} animate={{ opacity: at > i ? 1 : 0, y: at > i ? 0 : 6 }} transition={{ duration: 0.35, ease: EASE }}>
            <span className="-ml-px text-[0.625rem] leading-none font-medium whitespace-nowrap" style={{ color: `var(--tt-color-text-${mark.tint})` }}>{mark.name}</span>
            <span className="mt-1 block h-10 w-[1.75px]" style={{ background: `var(--tt-color-text-${mark.tint})` }} />
          </motion.span>
        ))}
      </div>
      <div className={`text-control text-foreground transition-opacity duration-300 ${at >= 3 ? 'opacity-100' : 'opacity-0'}`}><span style={{ color: 'var(--tt-color-text-blue)' }}>◆</span> 23 days to Launch</div>
    </div>
  )
}

const TAKEAWAY = 'Naming a fear makes it smaller.'
const BookDemo: Demo = ({ live }) => {
  const at = useSteps([900, 300, 300, 300, 300, typeMs(TAKEAWAY, 40), 1600], live, 6)
  const stars = Math.min(4, Math.max(0, at))
  const text = useTyped(TAKEAWAY, at === 5, 40)
  return (
    <Col>
      <div className="rounded-lg border bg-background px-3 py-2">
        <div className="flex items-center gap-2 text-control text-foreground">Dune, Frank Herbert <Chip tint="red">#book</Chip></div>
        <div className="mt-2 grid grid-cols-[4rem_1fr] items-center gap-y-1.5 text-meta">
          <span className="text-muted-foreground">Status</span><span><Chip tint={at === 0 ? 'blue' : 'green'}><Rolling text={at === 0 ? 'Reading' : 'Finished'} by="word" /></Chip></span>
          <span className="text-muted-foreground">Rating</span>
          <span className="flex gap-0.5">{[1, 2, 3, 4, 5].map((n) => <Star key={n} className="size-3.5 text-muted-foreground transition-colors duration-200" style={stars >= n ? { fill: 'var(--tt-color-text-yellow)', color: 'var(--tt-color-text-yellow)' } : undefined} />)}</span>
          <span className="text-muted-foreground">Takeaway</span><span className="truncate text-foreground">{at < 5 ? '' : at === 5 ? text : TAKEAWAY}{at === 5 && <Caret />}</span>
        </div>
      </div>
    </Col>
  )
}

const DIGEST = [
  { Icon: Quill, name: 'Words you wrote', now: 6240, was: 4980 },
  { Icon: FileText, name: 'Notes you added', now: 44, was: 31 },
  { Icon: Gem, name: 'Gems you made', now: 17, was: 12 }
]
/** The top of a digest's page (digest-page.tsx) in small: each count under its month, the month before beside it. */
const WrappedDemo: Demo = ({ live }) => {
  const at = useSteps([500, 3200], live, 1)
  return (
    <div className="w-full max-w-[17rem] rounded-xl border bg-background px-3 pt-2.5 pb-1.5">
      <div className="grid grid-cols-[1fr_3rem_3rem] items-baseline gap-x-2 text-right text-meta text-muted-foreground">
        <span className="text-left text-control font-semibold text-foreground">October</span><span>Sept</span><span>Oct</span>
      </div>
      {DIGEST.map(({ Icon, name, now, was }) => (
        <div key={name} className="grid grid-cols-[1fr_3rem_3rem] items-center gap-x-2 border-t py-1.5 text-right text-control tabular-nums first-of-type:mt-1.5">
          <span className="flex items-center gap-1.5 text-left whitespace-nowrap text-foreground"><Icon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />{name}</span>
          <span className="text-muted-foreground">{num(was)}</span>
          <span className="font-semibold text-foreground"><Rolling text={at ? now : 0} /></span>
        </div>
      ))}
    </div>
  )
}

const NODES: [number, number][] = [[40, 30], [110, 18], [170, 48], [80, 80], [150, 96], [220, 70], [30, 100], [205, 20]]
const EDGES: [number, number][] = [[0, 1], [1, 2], [0, 3], [3, 4], [2, 4], [2, 5], [3, 6], [1, 7], [5, 7]]
const MapDemo: Demo = ({ live }) => {
  const at = useSteps([2400, 1800], live, 1)
  return (
    <svg viewBox="0 0 250 120" className="h-[7.5rem] w-full max-w-[17rem]" aria-hidden>
      {EDGES.map(([a, b], i) => (
        <motion.line key={i} x1={NODES[a][0]} y1={NODES[a][1]} x2={NODES[b][0]} y2={NODES[b][1]} stroke="color-mix(in oklab, var(--foreground) 30%, transparent)" strokeWidth={1}
          initial={false} animate={{ pathLength: at === 1 || !live ? 1 : 0.0001 }} transition={{ duration: 0.5, delay: at === 1 ? i * 0.12 : 0, ease: EASE }} />
      ))}
      {NODES.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === 2 ? 5 : 3.5} fill={i === 2 ? 'var(--tt-color-text-purple)' : 'var(--foreground)'} opacity={i === 2 ? 1 : 0.7} />)}
    </svg>
  )
}

// ---------------------------------------------------------------- Windows

const STICKY = ['Buy stamps', 'Call the bank', 'Post the letter']
const StickiesDemo: Demo = ({ live }) => {
  const at = useSteps([900, 900, 900, 1600], live, 2)
  return (
    <div className="relative mt-2 w-44 rotate-[-2deg] rounded-lg border px-3 pt-3.5 pb-2.5 text-control text-foreground shadow-[0_1px_2px_color-mix(in_oklab,var(--mf-shadow-ink)_14%,transparent),0_4px_10px_-2px_color-mix(in_oklab,var(--mf-shadow-ink)_16%,transparent)]"
      style={{ background: 'linear-gradient(color-mix(in oklab, var(--tt-color-text-yellow) 7%, transparent), color-mix(in oklab, var(--tt-color-text-yellow) 7%, transparent)), var(--popover)' }}>
      <Tape />
      <div className="mb-1.5 font-heading font-semibold">Today</div>
      {STICKY.map((task, i) => {
        const done = at > i && at < 3
        return (
          <div key={task} className="flex h-6 items-center gap-2">
            <Dot on={done} tint="var(--tt-color-text-green)" />
            <span className={done ? 'mf-hand-struck text-muted-foreground line-through' : ''}>{done ? <Struck seed={task} draw={live}>{task}</Struck> : task}</span>
          </div>
        )
      })}
    </div>
  )
}

const RecordingsDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 2400], live, 1)
  const frame = (title: string, blank: boolean): React.JSX.Element => (
    <div className="flex flex-1 flex-col gap-1">
      <div className="flex items-center gap-1 text-meta text-muted-foreground">{title}{title === 'They see' && <span className={`ml-auto size-1.5 rounded-full shrink-0 bg-[var(--tt-color-text-red)] ${live ? 'animate-pulse' : ''}`} />}</div>
      <div className="h-20 rounded-lg border bg-background p-2">
        <div className="mb-2 flex gap-1">{[0, 1, 2].map((i) => <span key={i} className="size-1.5 rounded-full shrink-0 bg-foreground/15" />)}</div>
        <div className={`flex flex-col gap-1.5 transition-opacity duration-500 ${blank ? 'opacity-0' : 'opacity-100'}`}><Line w="80%" /><Line w="60%" /><Line w="70%" /></div>
      </div>
    </div>
  )
  return <div className="flex w-full max-w-[17rem] gap-3">{frame('You see', false)}{frame('They see', at === 1)}</div>
}

const WindowDemo: Demo = ({ live }) => {
  const at = useSteps([1200, 700, 2400], live, 2)
  return (
    <div className="relative h-[7.5rem] w-full max-w-[17rem]">
      <div className="rounded-lg border bg-background py-1">
        {['Ideas for the garden', 'Raised beds', 'What to plant in March'].map((row, i) => <Row key={row} className={i === 1 && at >= 1 ? 'bg-foreground/[0.06]' : 'text-muted-foreground'}><span className="truncate">{row}</span></Row>)}
      </div>
      <AnimatePresence>
        {at === 2 && (
          <motion.div key="win" className="absolute top-8 right-0 w-40 rounded-lg border bg-popover p-2 shadow-[0_10px_24px_-8px_color-mix(in_oklab,var(--mf-shadow-ink)_35%,transparent)]" initial={{ opacity: 0, scale: 0.95, y: 6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring.slow}>
            <div className="mb-1.5 flex gap-1">{['red', 'yellow', 'green'].map((c) => <span key={c} className="size-1.5 rounded-full shrink-0" style={{ background: `var(--tt-color-text-${c})` }} />)}</div>
            <div className="text-meta font-medium text-foreground">Raised beds</div>
            <div className="mt-1.5 flex flex-col gap-1"><Line w="90%" /><Line w="70%" /></div>
          </motion.div>
        )}
      </AnimatePresence>
      <Pointer x={at === 0 ? 210 : 60} y={at === 0 ? 100 : 40} press={at === 1} />
      <span className={`absolute bottom-0 left-0 flex items-center gap-1 text-meta text-muted-foreground transition-opacity ${at === 1 ? 'opacity-100' : 'opacity-0'}`}><Kbd>⌘</Kbd> click</span>
    </div>
  )
}

const SafeDemo: Demo = ({ live }) => {
  const at = useSteps([1600, 2200], live, 1)
  const safe = at === 1
  return (
    <Col className="items-center">
      <div className={`w-full rounded-xl border bg-popover px-3 py-2.5 shadow-[0_6px_16px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent)] transition-opacity duration-500 ${safe ? 'opacity-0' : 'opacity-100'}`}>
        <div className="text-meta text-muted-foreground">Coming back to you</div>
        <div className="mt-0.5 text-control text-foreground">Salary talk notes</div>
      </div>
      <span className={`text-meta text-muted-foreground transition-opacity duration-300 ${safe ? 'opacity-100' : 'opacity-0'}`}>Safe mode is on, so nothing comes back on its own.</span>
    </Col>
  )
}

const LockDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 2400], live, 1)
  const locked = at === 1
  return (
    <Col>
      <div className={`rounded-xl border bg-popover px-3 py-2.5 transition-colors ${locked ? '' : ''}`}>
        <div className="flex items-center gap-2 text-meta text-muted-foreground">
          {locked ? <Lock className="size-3.5" style={{ color: 'var(--tt-color-text-orange)' }} /> : <Unlock className="size-3.5" />}
          {locked ? 'Read only' : 'Editing'}
        </div>
        <p className="mt-1 text-control text-foreground">Wi-Fi password is on the fridge. Router is in the hall cupboard.{!locked && <Caret />}</p>
      </div>
    </Col>
  )
}

// ---------------------------------------------------------------- Bringing notes in

const VAULT = ['Books.md', 'Ideas/Garden.md', 'People/Sam.md']
const VaultDemo: Demo = ({ live }) => {
  const at = useSteps([600, 500, 500, 2200], live, 3)
  return (
    <div className="flex w-full max-w-[17rem] items-center gap-3">
      <div className="flex w-20 flex-col items-center gap-1 text-meta text-muted-foreground"><Folder className="size-8" style={{ color: 'var(--tt-color-text-purple)' }} strokeWidth={1.5} />My vault</div>
      <div className="flex-1 rounded-lg border bg-background py-1">
        {VAULT.map((file, i) => (
          <motion.div key={file} initial={false} animate={{ opacity: at > i ? 1 : 0, x: at > i ? 0 : -12 }} transition={{ duration: 0.35, ease: EASE }}>
            <Row className="h-6"><FileText className="size-3 shrink-0 text-muted-foreground" /><span className="truncate text-meta">{file.split('/').pop()!.replace('.md', '')}</span></Row>
          </motion.div>
        ))}
        <div className="px-2 pt-0.5 text-meta text-muted-foreground tabular-nums"><Rolling text={at >= 3 ? 128 : at * 41} /> notes</div>
      </div>
    </div>
  )
}

const SOURCES = [{ name: 'Readwise', tint: 'yellow' }, { name: 'Kindle', tint: 'orange' }, { name: 'Anki', tint: 'blue' }, { name: 'Markdown', tint: 'gray' }, { name: 'Bookmarks', tint: 'green' }]
const FilesDemo: Demo = ({ live }) => {
  const at = useSteps([700, 700, 700, 700, 700, 1500], live, 5)
  return (
    <div className="flex w-full max-w-[17rem] flex-col items-center gap-3">
      <div className="flex flex-wrap justify-center gap-1">
        {SOURCES.map((source, i) => <span key={source.name} className={`transition-opacity duration-300 ${at === i ? 'opacity-100' : at > i ? 'opacity-35' : 'opacity-100'}`}><Chip tint={source.tint}>{source.name}</Chip></span>)}
      </div>
      <div className="flex w-full items-center gap-2 rounded-lg border bg-background px-3 py-2 text-meta">
        <span className="text-muted-foreground">Highlights kept</span>
        <span className="ml-auto font-medium text-foreground tabular-nums"><Rolling text={[0, 312, 340, 451, 470, 482][at]} /></span>
      </div>
    </div>
  )
}

const EMBED = '![[route-map.png]]'
const EmbedsDemo: Demo = ({ live }) => {
  // Pasted, never typed: only a paste from Obsidian fills a picture in (obsidian-embeds.ts), so the line lands whole.
  const at = useSteps([900, 900, 2400], live, 2)
  return (
    <Col>
      <div className="rounded-lg border bg-background px-3 py-2 text-control text-foreground">
        <div className="text-muted-foreground">Packing for Lisbon, see:</div>
        <AnimatePresence mode="popLayout" initial={false}>
          {at < 2 ? (
            <motion.div key="raw" exit={{ opacity: 0 }} className="mt-1">{at === 0 ? <span className="text-muted-foreground">Pasting from Obsidian, ⌘V</span> : <Said text={EMBED} />}</motion.div>
          ) : (
            <motion.div key="card" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={spring.slow} className="mt-1.5 rounded-md border border-[color-mix(in_srgb,var(--tt-color-text-green)_22%,transparent)] bg-[color-mix(in_srgb,var(--tt-color-text-green)_6%,transparent)] px-2.5 py-1.5">
              {/* The picture that came in with it, drawn as one: a street map with the river, the walk dotted along it
                  and its end pinned; a flat green bar read as a picture that failed to load. */}
              <svg viewBox="0 0 240 48" preserveAspectRatio="xMidYMid slice" className="block h-12 w-full rounded-sm" aria-hidden>
                <rect width="240" height="48" style={{ fill: 'color-mix(in srgb, var(--tt-color-text-green) 10%, var(--background))' }} />
                <path d="M0 34 C40 26 70 44 110 36 S180 22 240 30 L240 40 C180 32 150 50 110 46 S40 36 0 44 Z" style={{ fill: 'color-mix(in srgb, var(--tt-color-text-blue) 22%, transparent)' }} />
                <path d="M20 0 L34 48 M78 0 L70 48 M130 0 L142 48 M188 0 L176 48 M0 12 L240 8 M0 24 L240 20" fill="none" strokeWidth="1" style={{ stroke: 'color-mix(in srgb, var(--foreground) 16%, transparent)' }} />
                <path d="M26 22 C50 16 64 30 90 24 S140 12 168 16 S196 26 206 18" fill="none" strokeWidth="1.6" strokeDasharray="3 3" strokeLinecap="round" style={{ stroke: 'var(--tt-color-text-red)' }} />
                <circle cx="26" cy="22" r="2.4" style={{ fill: 'var(--tt-color-text-red)' }} />
                <path d="M206 18 c0 -6 -8 -6 -8 0 c0 4 4 8 4 8 s4 -4 4 -8 z" transform="translate(4 -8)" style={{ fill: 'var(--tt-color-text-red)' }} />
              </svg>
              <div className="mt-1 text-meta text-muted-foreground">route-map.png</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className={`px-1 text-meta text-muted-foreground transition-opacity ${at === 1 ? 'opacity-100' : 'opacity-0'}`}>Fetching it from your vault…</div>
    </Col>
  )
}

// ---------------------------------------------------------------- Studying

const LINE_CARD = 'Capital of Peru :: Lima'
const LineCardsDemo: Demo = ({ live }) => {
  const at = useSteps([typeMs(LINE_CARD, 60), 2200], live, 1)
  const text = useTyped(LINE_CARD, at === 0, 60)
  return (
    <Col>
      <div className="rounded-lg border bg-background px-3 py-2 text-control text-foreground">
        <div className="text-muted-foreground">Trip notes</div>
        <div className="mt-1 flex items-center gap-1.5">
          <span>{at === 0 ? text : LINE_CARD}</span>{at === 0 && <Caret />}
          <motion.span initial={false} animate={{ opacity: at === 1 ? 1 : 0, scale: at === 1 ? 1 : 0.6 }} transition={spring.moderate} className="inline-flex"><Chip tint="purple">card</Chip></motion.span>
        </div>
      </div>
      <div className={`px-1 text-meta text-muted-foreground transition-opacity ${at === 1 ? 'opacity-100' : 'opacity-0'}`}>In Review: Capital of Peru?</div>
    </Col>
  )
}

const SLIP_WAYS = ['Rewrite it', 'Split it', 'Pause it']
const SlippingDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 1100, 1100, 1700], live, 3)
  return (
    <Col>
      <div className="rounded-lg border px-3 py-2" style={{ borderColor: 'color-mix(in srgb, var(--tt-color-text-orange) 35%, var(--border))' }}>
        <div className="text-control font-semibold" style={{ color: 'var(--tt-color-text-orange)' }}>This one keeps slipping</div>
        <div className="text-meta text-muted-foreground">Forgotten 4 times</div>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {SLIP_WAYS.map((way, i) => (
          <span key={way} className={`flex items-center justify-center rounded-md border px-1 py-1 text-center text-meta transition-colors duration-200 ${at === i + 1 ? 'border-transparent bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>{way}</span>
        ))}
      </div>
    </Col>
  )
}

const ROUNDS = [{ name: 'Weak spots', n: 3 }, { name: 'Finish learning', n: 7 }, { name: 'Revive old', n: 12 }, { name: 'Keep fresh', n: 40 }, { name: 'New', n: 5 }]
const PracticeDemo: Demo = ({ live }) => {
  const at = useSteps([900, 900, 900, 900, 900, 1400], live, 0)
  return (
    <div className="flex w-full max-w-[17rem] flex-wrap justify-center gap-1">
      {ROUNDS.map((round, i) => (
        <span key={round.name} className={`rounded-md px-2 py-0.5 text-meta transition-colors duration-200 ${at % ROUNDS.length === i ? 'bg-accent text-foreground' : 'text-muted-foreground'}`}>
          {round.name} <span className="tabular-nums">{round.n}</span>
        </span>
      ))}
      <div className="mt-2 w-full text-center text-meta text-muted-foreground">Nothing moves unless you grade it</div>
    </div>
  )
}

const BLURT = 'event horizon, light cannot escape, Hawking'
const BlurtDemo: Demo = ({ live }) => {
  const at = useSteps([typeMs(BLURT, 45), 2400], live, 1)
  const text = useTyped(BLURT, at === 0, 45)
  return (
    <Col>
      {at === 0 ? (
        <div className="rounded-lg border bg-background px-3 py-2 text-control text-foreground">
          <div className="flex text-meta text-muted-foreground"><span className="flex-1">#astrophysics</span><span className="tabular-nums">4:12</span></div>
          <div className="mt-1">{text}<Caret /></div>
        </div>
      ) : (
        <div className="flex flex-col gap-1 text-meta">
          <Row className="text-muted-foreground"><Check className="size-3" /> Event horizon</Row>
          <Row style={{ background: 'color-mix(in srgb, var(--tt-color-text-orange) 12%, transparent)' }}><span className="size-1.5 rounded-full shrink-0" style={{ background: 'var(--tt-color-text-orange)' }} /> Schwarzschild radius</Row>
          <Row className="text-muted-foreground"><Check className="size-3" /> Hawking radiation</Row>
        </div>
      )}
    </Col>
  )
}

const ReminderDemo: Demo = ({ live }) => {
  const at = useSteps([1200, 2600], live, 1)
  return (
    <Col>
      <AnimatePresence initial={false}>
        {at === 1 && (
          <motion.div key="note" {...rise} className="rounded-xl border bg-popover px-3 py-2 shadow-[0_1px_2px_color-mix(in_oklab,var(--mf-shadow-ink)_8%,transparent),0_6px_16px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_18%,transparent)]">
            <div className="flex items-center gap-1.5 text-control font-semibold text-foreground"><Bell className="size-3.5" /> Time to review</div>
            <div className="text-meta text-muted-foreground">12 cards, about 6 minutes</div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="px-1 text-meta text-muted-foreground">Every day at 9:00</div>
    </Col>
  )
}

const LEARN = ['Which key turns a note into a board?', 'What does every! do on a task?', 'How do you mark a day?']
const LearnDemo: Demo = ({ live }) => {
  const at = useSteps([1600, 1600, 1600], live, 0)
  return (
    <Col>
      <div className="rounded-lg border bg-background px-3 py-2.5">
        <div className="text-meta text-muted-foreground">#{LEARN_TAG}</div>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={at} {...rise} className="mt-1 text-control text-foreground">{LEARN[at]}</motion.div>
        </AnimatePresence>
      </div>
    </Col>
  )
}

const LEARN_CHOICES = ['Lima', 'Quito', 'La Paz']
const LearnModeDemo: Demo = ({ live }) => {
  const at = useSteps([1200, 1300, 1800], live, 2)
  return (
    <Col>
      <ProgressBar value={[0.25, 0.5, 0.75][at]} label="Learnt" thick={3} />
      <div className="text-control text-foreground">Capital of Peru?</div>
      <div className="flex flex-col gap-1">
        {LEARN_CHOICES.map((choice, i) => (
          <Row key={choice} className={`border transition-colors duration-200 ${at >= 1 && i === 0 ? 'border-[var(--tt-color-text-green)]' : ''}`}><Kbd>{i + 1}</Kbd> {choice}</Row>
        ))}
      </div>
    </Col>
  )
}

const PRACTISE = ['First law?', 'Second law?', 'Third law?']
const PractiseDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 1300, 1300], live, 0)
  return (
    <Col>
      <div className="flex text-meta text-muted-foreground"><span className="flex-1">#astrophysics</span><span className="tabular-nums">{at + 1} of 3</span></div>
      <div className="rounded-lg border bg-background px-3 py-2.5">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={at} {...rise} className="text-control text-foreground">{PRACTISE[at]}</motion.div>
        </AnimatePresence>
      </div>
      <div className="px-1 text-meta text-muted-foreground">Nothing counted, nothing scheduled</div>
    </Col>
  )
}

const StarDemo: Demo = ({ live }) => {
  const at = useSteps([1200, 2000], live, 1)
  return (
    <Col>
      <div className="relative rounded-lg border bg-background px-3 py-2.5 text-control text-foreground">
        Red pill or blue pill?
        <Star className="absolute top-2 right-2 size-3.5 transition-colors duration-200" style={{ color: at === 1 ? 'var(--tt-color-text-yellow)' : 'var(--muted-foreground)' }} fill={at === 1 ? 'currentColor' : 'none'} />
      </div>
      <div className="flex items-center gap-1.5 px-1 text-meta text-muted-foreground"><Kbd>S</Kbd> Starred {at === 1 ? 1 : 0}</div>
    </Col>
  )
}

const HowDemo: Demo = ({ live }) => {
  const at = useSteps([1000, 2600], live, 1)
  return (
    <Col>
      <div className="text-meta text-muted-foreground">How it decides</div>
      <motion.div initial={false} animate={{ opacity: at === 1 ? 1 : 0.2 }} className="rounded-lg border bg-background px-3 py-2 text-meta leading-snug text-foreground">
        Aims for 90%. This card holds about 12 days, so Good brings it back in 12 days.
      </motion.div>
    </Col>
  )
}

const PRIORITIES = ['Learning', 'Maintaining', 'Paused']
const PriorityDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 1300, 1300], live, 1)
  return (
    <Col>
      <div className="text-control text-foreground">#spanish</div>
      <div className="flex gap-1">{PRIORITIES.map((one, i) => <span key={one} className={`rounded-md px-2 py-0.5 text-meta transition-colors ${at === i ? 'bg-accent text-foreground' : 'text-muted-foreground'}`}>{one}</span>)}</div>
      <div className="px-1 text-meta text-muted-foreground">{['New cards start as usual', 'Reviews only, no new cards', 'Resting: none come up'][at]}</div>
    </Col>
  )
}

const LIST = ['Ephemeral - short-lived', 'Laconic - using few words', 'Sanguine - hopeful']
const ListDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 2200], live, 1)
  return (
    <Col>
      <div className="rounded-lg border bg-background px-3 py-2 text-meta text-foreground">{LIST.map((one) => <div key={one}>{one}</div>)}</div>
      <div className={`flex items-center gap-2 rounded-lg border bg-popover px-3 py-1.5 text-meta transition-opacity ${at === 1 ? 'opacity-100' : 'opacity-0'}`}>
        <span className="flex-1 text-muted-foreground">A list of 3 terms</span><span className="font-semibold text-foreground">Make 3 cards</span>
      </div>
    </Col>
  )
}

const StrengthDemo: Demo = ({ live }) => {
  const at = useSteps([700, 700, 700, 1800], live, 3)
  const ys = [30, 22, 12, 5]
  return (
    <Col>
      <svg viewBox="0 0 180 36" className="h-10 w-full overflow-visible">
        <polyline points={ys.slice(0, at + 1).map((y, i) => `${10 + i * 52},${y}`).join(' ')} fill="none" stroke="currentColor" strokeOpacity={0.45} strokeWidth={1.5} />
        {ys.slice(0, at + 1).map((y, i) => <circle key={i} cx={10 + i * 52} cy={y} r={3} fill={['var(--tt-color-text-green)', 'var(--tt-color-text-orange)', 'var(--tt-color-text-green)', 'var(--tt-color-text-blue)'][i]} />)}
      </svg>
      <div className="px-1 text-meta text-foreground">Holds about {[2, 4, 11, 30][at]} days now</div>
    </Col>
  )
}

const FitDemo: Demo = ({ live }) => {
  const at = useSteps([1600, 2200], live, 1)
  return (
    <Col>
      <div className="flex items-center gap-2 text-meta text-muted-foreground"><span className="flex-1 tabular-nums">{at === 0 ? '1,204 reviews' : 'Fitted'}</span><span className="rounded-md border px-2 py-0.5 text-foreground">Fit now</span></div>
      <div className={`px-1 text-meta text-foreground transition-opacity ${at === 1 ? 'opacity-100' : 'opacity-0'}`}>A new card graded Good lasts about 5 days for you</div>
    </Col>
  )
}

const DaysDemo: Demo = ({ live }) => {
  const at = useSteps([900, 900, 1800], live, 2)
  return (
    <Col className="items-center">
      <div className="flex gap-1">{Array.from({ length: 9 }, (_, i) => <span key={i} className="size-3 shrink-0 rounded-full" style={{ background: i === 6 ? 'transparent' : 'var(--tt-color-text-green)', border: i === 6 ? '1px dashed var(--muted-foreground)' : 'none', opacity: i <= 6 + at ? 1 : 0.2 }} />)}</div>
      <div className="text-meta text-muted-foreground tabular-nums">{7 + at} days in a row, 1 rest day in hand</div>
    </Col>
  )
}

// ---------------------------------------------------------------- Later additions

/** The focus pill's ring, small: how much of this stretch has gone. */
const Ring = ({ share, tint = 'var(--primary)' }: { share: number; tint?: string }): React.JSX.Element => (
  <svg viewBox="0 0 24 24" className="size-5 shrink-0 -rotate-90">
    <circle cx="12" cy="12" r="9" fill="none" stroke="color-mix(in oklab, var(--foreground) 12%, transparent)" strokeWidth="2.5" />
    <circle cx="12" cy="12" r="9" fill="none" stroke={tint} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={56.5} strokeDashoffset={56.5 * (1 - share)} style={{ transition: 'stroke-dashoffset 500ms ease-in-out' }} />
  </svg>
)
/** The pill that floats over your screen during a session. */
const Pill = ({ children, className = '' }: { children: ReactNode; className?: string }): React.JSX.Element => (
  <div className={`flex h-9 w-full items-center gap-2 rounded-full border bg-popover pr-3.5 pl-2 text-control shadow-[0_6px_16px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent)] ${className}`}>{children}</div>
)

const POMO = '4x25 essay'
// Round 1, its break, round 2, its break, round 3: the dots fill a round at a time.
const STRETCHES = [{ round: 1, work: true }, { round: 1, work: false }, { round: 2, work: true }, { round: 2, work: false }, { round: 3, work: true }]
const RoundsDemo: Demo = ({ live }) => {
  const at = useSteps([typeMs(POMO, 80), 1100, 1100, 1100, 1100, 1800], live, 3)
  const text = useTyped(POMO, at === 0, 80)
  const stretch = STRETCHES[Math.max(0, at - 1)]
  return (
    <Col className="items-center">
      <Box text={at === 0 ? text : POMO} caret={at === 0} className={`transition-opacity duration-300 ${at === 0 ? '' : 'opacity-40'}`} />
      <div className={`w-full transition-opacity duration-300 ${at === 0 ? 'opacity-0' : 'opacity-100'}`}>
        <Pill>
          <Ring share={stretch.work ? 0.35 : 0.6} tint={stretch.work ? 'var(--primary)' : 'var(--tt-color-text-green)'} />
          <span className="min-w-0 flex-1 truncate font-medium text-foreground"><Rolling text={stretch.work ? 'essay' : 'Break'} by="word" /></span>
          <span className="flex items-center gap-[0.1765rem]">
            {[1, 2, 3, 4].map((n) => {
              const done = n < stretch.round || (n === stretch.round && !stretch.work)
              const now = n === stretch.round && stretch.work
              return <span key={n} className="block size-[0.3529rem] rounded-full transition-colors duration-300" style={{ background: done ? 'var(--tt-brand-color-400)' : 'transparent', border: `1.25px solid ${done || now ? 'var(--tt-brand-color-400)' : 'color-mix(in oklab, var(--muted-foreground) 55%, transparent)'}` }} />
            })}
          </span>
          <span className="w-10 text-right font-semibold tabular-nums text-foreground">{stretch.work ? '16:12' : '3:05'}</span>
        </Pill>
      </div>
      <span className="text-meta text-muted-foreground"><Rolling text={at === 0 ? 'Four rounds of 25 minutes' : stretch.work ? `Round ${stretch.round} of 4` : '5-minute break'} by="word" /></span>
    </Col>
  )
}

const SIZED = 'Reread Hamlet, act 3 ~30m'
const LengthsDemo: Demo = ({ live }) => {
  const at = useSteps([900, typeMs(SIZED, 45), 2400], live, 2)
  const text = useTyped(SIZED, at === 1, 45)
  const added = at === 2
  return (
    <Col>
      <div className="px-1 text-[0.8125rem] font-medium text-foreground tabular-nums"><Rolling text={added ? '1 h 45 min planned, 5 h left today' : '1 h 15 min planned, 5 h left today'} by="word" /></div>
      {/* The line being typed hangs under the list, out of the column's height, so the column stays centred with room above for the total's roll. */}
      <div className="relative">
      <div className="rounded-lg border bg-background py-1">
        <Row><Dot on={false} /><span className="flex-1 truncate">Write to Gandalf</span><Chip>1 h</Chip></Row>
        <Row><Dot on={false} /><span className="flex-1 truncate">Return Frankenstein</span><Chip>15 min</Chip></Row>
        <AnimatePresence initial={false}>
          {added && (
            <motion.div key="new" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 28 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.36, ease: EASE }}>
              <Row><Dot on={false} /><span className="flex-1 truncate">Reread Hamlet, act 3</span><Chip>30 min</Chip></Row>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <AnimatePresence initial={false}>
        {at === 1 && (
          // Gone the moment its row lands in the list: the row is where it went, and the list growing would push it past the edge.
          <motion.div key="typing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0 } }} transition={{ duration: 0.3, ease: [0.42, 0, 0.58, 1] as const }}
            className="absolute inset-x-0 top-full mt-2 flex h-7 items-center gap-2 rounded-md border px-2 text-control">
            <span className="text-muted-foreground">+</span><span className="min-w-0 flex-1 truncate text-foreground"><Said text={text} /><Caret key={text.length} /></span>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </Col>
  )
}

const OPEN_TASKS = [{ name: 'Return Frankenstein', to: 'Tomorrow' }, { name: 'The Rosetta Stone essay', to: 'Next week' }, { name: 'Fix the bike light', to: 'To the Bin' }]
const PILE_WAYS = ['Tomorrow', 'Next week', 'To the Bin']
const CloseDayDemo: Demo = ({ live }) => {
  const at = useSteps([900, 900, 900, 2400], live, 3)
  return (
    <Col>
      <div className="flex items-baseline justify-between px-1">
        <span className="font-heading text-control font-semibold text-foreground">Close the day</span>
        <span className="text-meta text-muted-foreground tabular-nums"><Rolling text={Math.min(3, at)} /> of 3 decided</span>
      </div>
      <div className="flex flex-col gap-1">
        {OPEN_TASKS.map((task, i) => (
          <div key={task.name} className="flex h-7 items-center gap-2 rounded-md border bg-background pr-1 pl-2 text-meta">
            <span className={`min-w-0 flex-1 truncate transition-colors duration-300 ${at > i ? 'text-muted-foreground' : 'text-foreground'}`}>{task.name}</span>
            {/* T, N or L until it is decided; then where it went. */}
            <AnimatePresence mode="popLayout" initial={false}>
              {at > i
                ? <motion.span key="to" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={spring.moderate} className="rounded bg-primary px-1.5 py-0.5 text-[0.6875rem] whitespace-nowrap text-primary-foreground">{task.to}</motion.span>
                : <motion.span key="keys" exit={{ opacity: 0 }} className="flex gap-0.5 text-[0.6875rem] text-muted-foreground">{PILE_WAYS.map((way) => <Kbd key={way}>{way[0]}</Kbd>)}</motion.span>}
            </AnimatePresence>
          </div>
        ))}
      </div>
      <div className={`px-1 text-meta transition-opacity duration-300 ${at === 3 ? 'opacity-100' : 'opacity-0'}`}><span className="text-muted-foreground">Tomorrow starts with </span><span className="font-medium text-foreground">Return Frankenstein</span></div>
    </Col>
  )
}

const FROGS = ['Water the plants', 'Finish the Dune essay', 'Reply to Hermione']
const FrogDemo: Demo = ({ live }) => {
  const at = useSteps([1000, 1200, 2600], live, 2)
  const order = at === 2 ? [FROGS[1], FROGS[0], FROGS[2]] : FROGS
  return (
    <div className="relative w-full max-w-[17rem]">
      <div className="rounded-lg border bg-background py-1">
        <LayoutGroup>
          {order.map((task) => (
            <motion.div key={task} layout="position" transition={spring.moderate}>
              <Row className={at === 1 && task === FROGS[1] ? 'bg-foreground/[0.06]' : ''}>
                <Dot on={false} /><span className="flex-1 truncate">{task}</span>
                {at === 2 && task === FROGS[1] && <motion.span initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={spring.slow} className="rounded-md px-1.5 py-px text-xs font-medium" style={{ background: 'var(--tt-color-highlight-green)', color: 'var(--tt-color-text-green)' }}>First</motion.span>}
              </Row>
            </motion.div>
          ))}
        </LayoutGroup>
      </div>
      <AnimatePresence>
        {at === 1 && (
          <motion.div key="menu" initial={{ opacity: 0, scale: 0.96, y: -4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18, ease: EASE }}
            className="absolute top-[3.9rem] left-14 z-10 w-52 rounded-lg border bg-popover p-1 text-meta shadow-[0_8px_20px_-8px_color-mix(in_oklab,var(--mf-shadow-ink)_35%,transparent)]">
            {/* The lines the task's real menu has here (tasks-view.tsx `taskMenu`): no “Open”, a click does that. */}
            <div className="rounded px-2 py-1 text-muted-foreground">Date</div>
            <div className="rounded bg-accent px-2 py-1 text-foreground">Do this first today</div>
          </motion.div>
        )}
      </AnimatePresence>
      {live && <Pointer x={at === 1 ? 64 : 230} y={at === 1 ? 38 : 100} press={at === 1} />}
    </div>
  )
}

const ONE_THREE_FIVE = [
  { head: 'One big thing', tasks: ['Draft the Hamlet essay'] },
  { head: 'Three medium', tasks: ['Read Dune', 'Book club', 'Gym'] },
  { head: 'Five small', tasks: ['Bins', 'Post', 'Plants', 'Bank', 'Mum'] }
]
const OneThreeFiveDemo: Demo = ({ live }) => {
  const at = useSteps([700, 700, 700, 2400], live, 3)
  return (
    <div className="flex w-full max-w-[17rem] flex-col gap-2">
      {ONE_THREE_FIVE.map((group, g) => (
        <div key={group.head}>
          <div className="mb-1 flex items-baseline gap-1.5 border-b px-0.5 pb-0.5 text-meta font-medium text-foreground">{group.head} <span className="font-normal text-muted-foreground tabular-nums">{group.tasks.length}</span></div>
          <div className="flex gap-1">
            {group.tasks.map((task, i) => (
              <motion.span key={task} initial={false} animate={{ opacity: at > g ? 1 : 0, y: at > g ? 0 : 4 }} transition={{ duration: 0.3, ease: EASE, delay: at > g ? i * 0.05 : 0 }}
                className={`flex h-5 items-center rounded-md border bg-background px-1.5 text-[0.6875rem] whitespace-nowrap text-foreground ${g === 0 ? 'flex-1' : ''}`}>
                {task}
              </motion.span>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

const DAY_WORDS = 'Water the plants '
const DAY_NEW = `${DAY_WORDS}6pm`
const DAY_STEP = 'Fill the can'
/** Today's list written in where it stands: a new line typed under the last, its time lit, then ⇥ for a step under it. */
const WriteDayDemo: Demo = ({ live }) => {
  const at = useSteps([900, typeMs(DAY_NEW, 45), 700, typeMs(DAY_STEP, 45), 2400], live, 4)
  const text = useTyped(DAY_NEW, at === 1, 45)
  const step = useTyped(DAY_STEP, at === 3, 45)
  const typed = at === 0 ? '' : at === 1 ? text : DAY_NEW
  const line = (task: string): React.JSX.Element => (
    <div className="flex h-6 items-center gap-2 px-1 text-control text-foreground">
      <Dot on={false} />
      <span className="min-w-0 flex-1 truncate">{task}</span>
    </div>
  )
  return (
    <Col className="rounded-lg border bg-background px-2.5 py-2">
      <div className="px-1 text-meta font-semibold text-muted-foreground">Today</div>
      <div className="-mt-1.5">
        {line('Finish the Dune essay')}
        {line('Reply to Hermione')}
        <div className="flex h-6 items-center gap-2 px-1 text-control text-foreground">
          <Dot on={false} />
          <span className="min-w-0 flex-1 truncate">
            {typed.slice(0, DAY_WORDS.length)}
            {typed.length > DAY_WORDS.length && <mark className="rounded-sm text-inherit" style={{ background: 'var(--mf-chip-bg-blue)', color: 'var(--mf-chip-ink-blue)' }}>{typed.slice(DAY_WORDS.length)}</mark>}
            {at === 1 && <Caret key={text.length} />}
          </span>
        </div>
        {at >= 2 && (
          <div className="flex h-6 items-center gap-2 pr-1 pl-7 text-control text-foreground">
            <span aria-hidden className="size-3 shrink-0 rounded border" />
            <span className="min-w-0 flex-1 truncate">{at === 2 ? '' : at === 3 ? step : DAY_STEP}{(at === 2 || at === 3) && <Caret key={step.length} />}</span>
          </div>
        )}
      </div>
    </Col>
  )
}

const NOTE_LINES = ['Buy a new bike light', 'Return Frankenstein', 'Book the dentist']
/** Three lines of a note picked, "3 tasks" pressed: each keeps a box that ticks with its task. */
const LineTasksDemo: Demo = ({ live }) => {
  const at = useSteps([900, 1100, 2600], live, 2)
  const picked = at === 1
  const tasks = at === 2
  return (
    <Col>
      <div className="relative rounded-lg border bg-background px-3 py-2 text-control text-foreground">
        {NOTE_LINES.map((one) => (
          <div key={one} className="flex h-6 items-center gap-2">
            <AnimatePresence initial={false}>
              {tasks && <motion.span key="box" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={spring.moderate}><Dot on={false} /></motion.span>}
            </AnimatePresence>
            <span className="rounded-[3px] px-0.5 transition-colors duration-200" style={{ background: picked ? 'color-mix(in oklab, var(--primary) 22%, transparent)' : 'transparent' }}>{one}</span>
          </div>
        ))}
      </div>
      <div className={`flex h-7 items-center justify-between rounded-md border bg-popover px-2 text-meta shadow-sm transition-opacity duration-300 ${picked ? 'opacity-100' : 'opacity-0'}`}>
        <span className="text-muted-foreground">3 lines</span>
        <span className="rounded bg-primary px-1.5 py-0.5 font-medium text-primary-foreground">3 tasks</span>
      </div>
    </Col>
  )
}

const PICKUP = 'Act 3, the ghost scene'
const PickupDemo: Demo = ({ live }) => {
  const at = useSteps([900, typeMs(PICKUP, 45), 2600], live, 2)
  const text = useTyped(PICKUP, at === 1, 45)
  return (
    <Col>
      <AnimatePresence mode="popLayout" initial={false}>
        {at < 2 ? (
          <motion.div key="ask" {...rise} className="rounded-2xl border bg-popover px-3 py-2.5 shadow-[0_6px_16px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent)]">
            <div className="flex items-center gap-2 text-control text-foreground"><Ring share={1} /><span className="flex-1 font-medium">Reread Hamlet</span><span className="font-semibold" style={{ color: 'var(--tt-brand-color-400)' }}>Up</span></div>
            <div className="mt-2 flex h-7 items-center rounded-full border bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] px-3 text-meta">
              {at === 0 ? <span className="text-muted-foreground">Where do you pick up next time?</span> : <span className="text-foreground">{text}<Caret key={text.length} /></span>}
            </div>
          </motion.div>
        ) : (
          <motion.div key="task" {...rise} className="rounded-lg border bg-background px-3 py-2.5">
            <p className="text-control leading-snug text-foreground"><strong className="font-semibold">Pick up here.</strong> {PICKUP}</p>
            <div className="mt-2 font-heading text-control font-semibold text-foreground">Reread Hamlet</div>
            <div className="mt-1.5 flex flex-col gap-1.5"><Line w="80%" /><Line w="55%" /></div>
          </motion.div>
        )}
      </AnimatePresence>
    </Col>
  )
}

const CountInDemo: Demo = ({ live }) => {
  const at = useSteps([700, 700, 700, 700, 700, 2200], live, 5)
  const count = 5 - at
  return (
    <Col className="items-center">
      <div className="relative grid h-16 w-full place-items-center">
        <AnimatePresence mode="popLayout" initial={false}>
          {count > 0 ? (
            <motion.span key={count} initial={{ opacity: 0, transform: 'scale(1.25)', filter: 'blur(2px)' }} animate={{ opacity: 1, transform: 'scale(1)', filter: 'blur(0px)' }} exit={{ opacity: 0, transform: 'scale(0.8)', filter: 'blur(2px)' }} transition={{ duration: 0.3, ease: EASE }}
              className="font-heading text-[2.75rem] leading-none font-semibold text-foreground tabular-nums">{count}</motion.span>
          ) : (
            <motion.div key="pill" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={spring.slow} className="w-full">
              <Pill><Ring share={0.02} /><span className="min-w-0 flex-1 truncate font-medium text-foreground">Learn the Rosetta glyphs</span><span className="font-semibold tabular-nums text-foreground">25:00</span></Pill>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="flex gap-1.5">{[5, 4, 3, 2, 1].map((n) => <span key={n} className={`size-1.5 shrink-0 rounded-full transition-colors duration-200 ${count <= n - 1 || count === 0 ? 'bg-foreground/60' : 'bg-foreground/12'}`} />)}</div>
      <span className="text-meta text-muted-foreground">A tick each, then the clock starts</span>
    </Col>
  )
}

// A month as the Month page draws it: which days have a page, how much was
// reviewed, the marked day, the exam and the cards still to come.
const MONTH_DAYS = Array.from({ length: 35 }, (_, i) => i - 2)
const MonthDemo: Demo = ({ live }) => {
  const at = useSteps([800, 800, 800, 800, 2200], live, 4)
  const today = 17
  return (
    <div className="flex w-full max-w-[17rem] flex-col gap-1.5">
      <div className="grid grid-cols-7 gap-[0.1765rem]">
        {MONTH_DAYS.map((d) => {
          if (d < 1 || d > 31) return <span key={d} />
          const reviewed = d < today && d % 4 !== 3 ? 8 + ((d * 7) % 5) * 4 : 0
          const page = d < today && d % 3 !== 2
          const marked = d === 24
          const exam = d === 28
          const due = d > today && d % 5 === 1 ? 4 + (d % 7) : 0
          return (
            <div key={d} className="relative flex h-[1.15rem] items-start justify-between rounded-[3px] px-[0.1765rem] pt-px text-[0.5625rem] leading-none tabular-nums transition-[background,outline-color] duration-300"
              style={{ background: at >= 1 && reviewed ? `color-mix(in oklab, var(--tt-color-text-purple) ${reviewed}%, transparent)` : 'color-mix(in oklab, var(--foreground) 3%, transparent)',
                outline: `1.5px solid ${at >= 2 && marked ? 'var(--tt-brand-color-400)' : 'transparent'}`, outlineOffset: '-1.5px', color: d === today ? 'var(--primary)' : 'var(--muted-foreground)' }}>
              <span className={d === today ? 'font-semibold' : ''}>{d}</span>
              {page && <span className="mt-px size-[0.2353rem] rounded-full" style={{ background: 'color-mix(in oklab, var(--foreground) 55%, transparent)' }} />}
              {exam && <FlagTriangleRight className={`size-2.5 text-(--mf-accent-words) transition-opacity duration-300 ${at >= 3 ? 'opacity-100' : 'opacity-0'}`} fill="currentColor" />}
              {due > 0 && <span className={`absolute right-[3px] bottom-px font-medium text-foreground transition-opacity duration-300 ${at >= 4 ? 'opacity-100' : 'opacity-0'}`}>{due}</span>}
            </div>
          )
        })}
      </div>
      <div className="h-4 text-center text-meta text-muted-foreground"><Rolling text={['A page written', 'Reviews done', 'A marked day', 'An exam', 'Due for review, on today'][at]} by="word" /></div>
    </div>
  )
}

// One number of Stats, in the page's own bars: what it came to, then what it stood at before.
const NOTES_BY_WEEK = [3, 5, 4, 6, 5, 8, 7, 9, 8, 12, 11, 14, 6]
const StatsDemo: Demo = ({ live }) => {
  const at = useSteps([500, 1300, 2400], live)
  return (
    <div className="mf-st w-full max-w-[17rem] !pb-0">
      <div className="mf-st-figure">
        <span className="mf-st-big mf-worn"><Rolling text={at >= 1 ? NOTES_BY_WEEK.reduce((sum, n) => sum + n) : 0} /></span>
        <p className={`transition-opacity duration-300 ${at >= 2 ? 'opacity-100' : 'opacity-0'}`}><strong>40% more</strong>70 in the 3 months before</p>
      </div>
      <div className="mf-st-bars mt-3 !h-[4.4rem]">
        {NOTES_BY_WEEK.map((n, i) => <span key={i} data-now={i === NOTES_BY_WEEK.length - 1 || undefined} style={{ '--h': `${at >= 1 ? (n / 14) * 100 : 0}%` } as CSSProperties}><i /></span>)}
      </div>
    </div>
  )
}

const EVENTS = [{ at: '10:00', name: 'Dentist' }, { at: '14:30', name: 'Book club: Dune' }]
const MacCalendarDemo: Demo = ({ live }) => {
  const at = useSteps([1500, 2600], live, 1)
  return (
    <Col>
      <AnimatePresence mode="popLayout" initial={false}>
        {at === 0 ? (
          <motion.div key="ask" {...rise} className="rounded-xl border bg-popover px-3 py-2.5 text-meta shadow-[0_6px_16px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent)]">
            <div className="font-semibold text-foreground">{quoted(APP_NAME, 80)} would like to access your calendars.</div>
            <div className="mt-2 flex justify-end gap-1.5"><span className="rounded-md border px-2 py-0.5 text-muted-foreground">Don’t Allow</span><span className="rounded-md bg-primary px-2 py-0.5 text-primary-foreground">Allow</span></div>
          </motion.div>
        ) : (
          <motion.div key="brief" {...rise} className="rounded-lg border bg-background px-3 py-2">
            <div className="text-meta text-muted-foreground">Today</div>
            {EVENTS.map((event, i) => (
              <motion.div key={event.name} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, ease: EASE, delay: 0.15 + i * 0.12 }} className="mt-1 flex items-center gap-2 text-control text-foreground">
                <span className="size-2 rounded-[2px]" style={{ background: `var(--tt-color-text-${i ? 'purple' : 'blue'})` }} />
                <span className="w-10 text-meta text-muted-foreground tabular-nums">{event.at}</span>{event.name}
              </motion.div>
            ))}
            <div className="mt-1.5 text-[0.6875rem] text-muted-foreground">From your Mac’s calendar, read only</div>
          </motion.div>
        )}
      </AnimatePresence>
    </Col>
  )
}

const WEEKS_STAMP = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(ticketFace('week:2026-10-12', 'Your week’s digest', '1,284 words written'))}`
/** A week's digest as it comes to Home on its Sunday: its stamp set down, and what is in it (digest-out.tsx). */
const DigestDemo: Demo = ({ live }) => {
  const at = useSteps([500, 2600], live, 1)
  return (
    <div className="flex w-full max-w-[17rem] items-center gap-3">
      <motion.img src={WEEKS_STAMP} alt="" draggable={false} className="w-[8.5rem] shrink-0" initial={false} animate={at ? { opacity: 1, transform: 'translateY(0px) rotate(-2deg)' } : { opacity: 0, transform: 'translateY(-14px) rotate(4deg)' }} transition={{ duration: 0.4, ease: EASE }} />
      <p className="text-meta text-pretty text-muted-foreground"><b className="mb-0.5 block text-control font-semibold text-foreground">Your week’s digest</b>What you wrote, the notes you added and your gems.</p>
    </div>
  )
}

const TimerPlacesDemo: Demo = ({ live }) => {
  // It floats; carried up it takes the notch's shape, its mark at one side and its time at the other; then onto the strip, over its goals.
  const at = useSteps([1500, 1700, 2000], live, 2)
  const look = useSurface()
  const mark = <BentMark kind="ring" share={0.6} bold className="size-[15px] shrink-0" />
  const glide = { duration: 0.42, ease: [0.22, 1, 0.36, 1] as const }
  return (
    <div className="relative h-[7rem] w-full max-w-[17rem] overflow-hidden rounded-lg border bg-foreground/[0.025]">
      <div aria-hidden className="absolute inset-x-0 top-0 flex h-[18px] items-center justify-between border-b border-foreground/[0.06] px-2.5"><span className="flex gap-2"><span className="h-1.5 w-5 rounded-full bg-foreground/15" /><span className="h-1.5 w-7 rounded-full bg-foreground/10" /></span><span className="flex gap-2"><span className="h-1.5 w-4 rounded-full bg-foreground/10" /><span className="h-1.5 w-6 rounded-full bg-foreground/15" /></span></div>
      <div className="absolute inset-x-3 bottom-3 flex flex-col gap-1.5"><Line w="50%" /><Line w="65%" /><Line w="35%" /></div>
      {/* The notch, wider while the timer is in it. */}
      <motion.div data-timer="sample" data-look="dark" className="absolute top-0 left-1/2 flex h-[18px] -translate-x-1/2 items-center justify-between overflow-hidden rounded-b-[8px] bg-black px-2 text-[10px] font-semibold text-white tabular-nums" initial={false} animate={{ width: at === 1 ? 148 : 72 }} transition={glide}>
        <span className={`flex w-full items-center justify-between transition-opacity duration-200 ${at === 1 ? 'opacity-100' : 'opacity-0'}`}>{mark}18:24</span>
      </motion.div>
      <div data-timer="sample" data-look={look} className={`absolute top-[32px] left-1/2 flex h-7 w-[140px] -translate-x-1/2 items-center gap-1.5 rounded-[9px] border bg-popover px-2 text-[11px] font-semibold shadow-sm transition-[opacity,translate] duration-300 ${at === 0 ? '' : at === 1 ? '-translate-y-4 opacity-0' : 'translate-x-0 opacity-0'}`}>{mark}<span className="min-w-0 flex-1 truncate">Dune, chapter 9</span><span className="tabular-nums">18:24</span></div>
      {/* The strip at the screen's edge: it grows upward for the timer, over a faint line, and its goals stay where they are. */}
      <motion.div data-timer="sample" data-look={look} className="absolute right-0 bottom-[14px] flex w-7 flex-col items-center justify-end gap-1.5 overflow-hidden rounded-l-[9px] border border-r-0 bg-popover pb-1.5" initial={false} animate={{ height: at === 2 ? 80 : 48 }} transition={glide}>
        <span className={`flex flex-col items-center gap-1.5 transition-opacity duration-200 ${at === 2 ? 'opacity-100' : 'opacity-0'}`}>{mark}<span className="h-px w-3.5 bg-foreground/20" /></span>
        {[0.7, 0.35].map((gone) => <svg key={gone} viewBox="0 0 16 16" className="size-[15px] shrink-0 -rotate-90 text-foreground"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="2" /><circle cx="8" cy="8" r="6.5" pathLength="1" fill="none" stroke="var(--tt-brand-color-400)" strokeWidth="2" strokeLinecap="round" strokeDasharray={`${gone} 2`} /></svg>)}
      </motion.div>
      {live && <Pointer x={at === 0 ? 176 : at === 1 ? 150 : 246} y={at === 0 ? 46 : at === 1 ? 12 : 34} />}
    </div>
  )
}

// Days before today: the example's dates are counted back from today, so none goes stale.
const NEWS = [
  { ago: 0, lead: 'Pick the tick.', line: 'Four clocks to pick.' },
  { ago: 2, lead: 'Drawings, redone.', line: 'One bar holds the tools.' },
  { ago: 7, lead: 'Close the day.', line: 'A short look back each evening.' }
]
const NewsDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 1300, 1300], live, 0)
  return (
    <div className="flex w-full max-w-[17rem] flex-col">
      <div className="mb-1.5 font-heading text-control font-semibold text-foreground">What’s new in {APP_NAME}</div>
      {NEWS.map((news, i) => (
        <div key={news.ago} className={`relative flex items-center gap-2.5 py-0.5 transition-opacity duration-300 ${at === i ? 'opacity-100' : 'opacity-45'}`}>
          <span className="w-9 shrink-0 text-[0.6875rem] text-muted-foreground tabular-nums">{dayjs().subtract(news.ago, 'day').format('D MMM')}</span>
          <span className="size-1.5 shrink-0 rounded-full" style={{ background: at === i ? 'var(--primary)' : 'color-mix(in oklab, var(--foreground) 25%, transparent)' }} />
          <span className="flex min-w-0 flex-1 flex-col text-meta leading-snug"><strong className="font-semibold text-foreground">{news.lead}</strong><span className="text-muted-foreground">{news.line}</span></span>
          <span className={`h-5 shrink-0 rounded-md border px-1.5 text-[0.6875rem] leading-[1.15rem] text-foreground transition-opacity ${at === i ? 'opacity-100' : 'opacity-0'}`}>Show me</span>
        </div>
      ))}
    </div>
  )
}

const BINNED = [{ title: 'Notes on Frankenstein', kind: 'Note' }, { title: 'Buy a Matrix poster', kind: 'Task' }, { title: 'Gandalf quote, wrong one', kind: 'Capture' }]
const BinDemo: Demo = ({ live }) => {
  // Restore brings one back; then holding empties the rest, the bar filling as you hold.
  const at = useSteps([1100, 1200, 1000, 1600, 1400], live, 0)
  const shown = at >= 2 ? BINNED.slice(1) : BINNED
  const emptied = at === 4
  return (
    <div className="relative w-full max-w-[17rem]">
      <div className="mb-1.5 flex items-center justify-between px-1">
        <span className="font-heading text-control font-semibold text-foreground">Bin <span className="font-sans text-meta font-normal text-muted-foreground tabular-nums"><Rolling text={emptied ? 0 : shown.length} /></span></span>
        <span className="relative overflow-hidden rounded-md border px-2 py-0.5 text-meta text-foreground">
          <motion.span className="absolute inset-0 origin-left bg-foreground/[0.12]" initial={false} animate={{ transform: at === 3 ? 'scaleX(1)' : 'scaleX(0)' }} transition={{ duration: at === 3 ? 1.3 : 0.2, ease: 'easeInOut' }} />
          <span className="relative">Hold to empty</span>
        </span>
      </div>
      <div className="relative flex h-[5.75rem] flex-col">
        <AnimatePresence initial={false} mode="popLayout">
          {!emptied && shown.map((one) => (
            <motion.div key={one.title} layout="position" exit={{ opacity: 0, x: one === BINNED[0] ? 0 : 12, y: one === BINNED[0] ? -8 : 0 }} transition={{ duration: 0.3, ease: EASE }}
              className="flex h-7 items-center gap-2 border-b px-1 text-meta last:border-b-0">
              <span className="min-w-0 flex-1 truncate text-foreground">{one.title}</span>
              <span className="text-muted-foreground">{one.kind}</span>
              <span className={`rounded px-1.5 py-0.5 transition-colors ${at === 1 && one === BINNED[0] ? 'bg-accent text-foreground' : 'text-muted-foreground'}`}>Restore</span>
            </motion.div>
          ))}
        </AnimatePresence>
        {emptied && <motion.div {...rise} className="grid flex-1 place-items-center text-meta text-muted-foreground">2 things deleted for good</motion.div>}
      </div>
      <div className={`px-1 text-meta transition-opacity duration-300 ${at === 2 ? 'opacity-100' : 'opacity-0'}`} style={{ color: 'var(--tt-color-text-green)' }}>Notes on Frankenstein is back</div>
      {live && <Pointer x={at <= 1 ? 250 : at === 3 ? 262 : 230} y={at <= 1 ? 44 : at === 3 ? 16 : 110} press={at === 1 || at === 3} />}
    </div>
  )
}

/** A notebook page kept as a picture: ⌘K finds it by the words written on it. */
const PictureWordsDemo: Demo = ({ live }) => {
  const at = useSteps([700, typeMs('stoics') - 200, 2600], live, 2)
  const typed = useTyped('stoics', live && at >= 1)
  return (
    <Col>
      <div className="flex items-center gap-2.5 rounded-lg border bg-background px-2.5 py-2">
        <span aria-hidden className="relative h-10 w-14 shrink-0 overflow-hidden rounded-[4px] border bg-[repeating-linear-gradient(to_bottom,transparent_0_8px,color-mix(in_oklab,var(--tt-color-text-blue)_30%,transparent)_8px_9px)]">
          <span className="absolute top-[3px] left-1 font-[Bradley_Hand,cursive] text-[0.5rem] leading-[0.5294rem] text-foreground/80">the Stoics<br />Marcus</span>
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-control text-foreground">Lecture notes</span>
          <span className="text-meta text-muted-foreground">A photo of your notebook</span>
        </span>
      </div>
      <div className="rounded-lg border bg-background px-2.5 py-2">
        <p className="flex items-center gap-1.5 text-control text-foreground"><Kbd>⌘K</Kbd> {at === 0 ? '' : typed}<Caret on={live && at === 1} /></p>
        <p className={`mt-1.5 flex items-center gap-1.5 text-meta text-muted-foreground transition-opacity duration-300 ${at === 2 ? '' : 'opacity-0'}`}>
          <span className="text-muted-foreground">In a picture:</span> Lecture 4: the <mark className="rounded-[3px] bg-[var(--tt-color-highlight-yellow)] px-0.5 text-foreground">Stoics</mark>
        </p>
      </div>
    </Col>
  )
}

/** Words in another language, put into yours on this Mac. */
const TranslateDemo: Demo = ({ live }) => {
  const at = useSteps([1400, 2600], live, 1)
  return (
    <Col>
      <div className="rounded-lg border bg-background px-3 py-2 text-control text-foreground">El que lee mucho y anda mucho, ve mucho y sabe mucho.</div>
      <AnimatePresence mode="popLayout" initial={false}>
        {at === 1 && (
          <motion.div key="done" {...rise} className="rounded-lg border bg-background px-3 py-2">
            <div className="text-meta text-muted-foreground">In English, from Spanish</div>
            <div className="mt-0.5 text-control text-foreground">Who reads much and walks much, sees much and knows much.</div>
          </motion.div>
        )}
      </AnimatePresence>
    </Col>
  )
}

/** A note read aloud, each word lit in turn. */
const READ_WORDS = 'Only our judgements are up to us; the rest is not.'.split(' ')
const ReadAloudDemo: Demo = ({ live }) => {
  const [at, setAt] = useState(-1)
  useEffect(() => {
    if (!live) return setAt(-1)
    // The line read through once, a word at a time, then at rest.
    let i = 0
    const timer = setInterval(() => (i < READ_WORDS.length ? setAt(i++) : (setAt(-1), clearInterval(timer))), 330)
    return () => clearInterval(timer)
  }, [live])
  return (
    <Col>
      <div className="rounded-lg border bg-background px-3 py-2.5 text-control leading-relaxed text-foreground">
        {READ_WORDS.map((word, i) => (
          <span key={i} className={`rounded-[3px] transition-colors duration-150 ${i === at ? 'bg-[color-mix(in_srgb,var(--tt-brand-color-400,#c08a2e)_30%,transparent)]' : ''}`}>{word}{' '}</span>
        ))}
      </div>
      <p className="flex items-center gap-1.5 px-1 text-meta text-muted-foreground"><Kbd>esc</Kbd> stops it</p>
    </Col>
  )
}

/** Words picked in another app, sent through its Services menu, at the top of the Inbox. */
const ServicesDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 1300, 2600], live, 2)
  return (
    <Col>
      <div className="relative rounded-lg border bg-background px-3 py-2 text-control text-foreground">
        <span className={at >= 1 ? 'rounded-[3px] bg-[color-mix(in_srgb,var(--tt-color-text-blue)_25%,transparent)]' : ''}>The obstacle is the way.</span>
        <span className="text-muted-foreground"> Marcus wrote it in a tent.</span>
        <AnimatePresence initial={false}>
          {at === 1 && (
            <motion.div key="menu" {...rise} className="absolute top-7 right-2 z-10 rounded-lg border bg-popover px-2.5 py-1.5 text-meta shadow-[0_6px_16px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent)]">
              <div className="text-muted-foreground">Services</div>
              <div className="font-medium text-foreground">Send to {APP_NAME}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className={`rounded-lg border bg-background px-3 py-2 transition-opacity duration-300 ${at === 2 ? '' : 'opacity-0'}`}>
        <div className="text-meta text-muted-foreground">Inbox · from Safari</div>
        <div className="text-control text-foreground">“The obstacle is the way.”</div>
      </div>
    </Col>
  )
}

/** ⌘Space, a few words, and the note, as Spotlight lists it. */
const SpotlightDemo: Demo = ({ live }) => {
  const at = useSteps([600, typeMs('quokka walk') - 200, 2600], live, 2)
  const typed = useTyped('quokka walk', live && at >= 1)
  return (
    <Col>
      <div className="rounded-xl border bg-popover px-3 py-2 shadow-[0_6px_16px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent)]">
        <p className="flex items-center gap-1.5 text-control text-foreground"><Kbd>⌘Space</Kbd> {at === 0 ? '' : typed}<Caret on={live && at === 1} /></p>
        <div className={`mt-2 flex items-center gap-2 rounded-md bg-foreground/[0.05] px-2 py-1.5 transition-opacity duration-300 ${at === 2 ? '' : 'opacity-0'}`}>
          <FileText className="size-3.5 text-muted-foreground" />
          <span className="text-control text-foreground">A quokka walk along the cliffs</span>
          <span className="ml-auto text-meta text-muted-foreground">{APP_NAME}</span>
        </div>
      </div>
    </Col>
  )
}

/** A book's page, and the day you finish it at your pace. */
const PaceDemo: Demo = ({ live }) => {
  const at = useSteps([1200, 2600], live, 1)
  return (
    <div className="flex items-end gap-3">
      <div className="flex h-24 w-[4.25rem] flex-col justify-end rounded-[4px] border bg-background p-1.5"><div className="font-heading text-[0.625rem] leading-tight text-foreground">Middle&shy;march</div></div>
      <div className="flex flex-col pb-0.5">
        <span className="text-control font-medium text-foreground">Middlemarch</span>
        <span className="text-meta text-muted-foreground tabular-nums">p. <Rolling text={at === 1 ? 412 : 380} /> of 880</span>
        <span className={`text-meta text-muted-foreground transition-opacity duration-300 ${at === 1 ? '' : 'opacity-0'}`}>Done by 21 Nov</span>
      </div>
    </div>
  )
}

/** A date typed in a note, lit as it is written, and the day it means. */
const DatesDemo: Demo = ({ live }) => {
  const at = useSteps([typeMs('Essay due Friday 3pm') + 300, 2600], live, 1)
  const typed = useTyped('Essay due Friday 3pm', live)
  const lit = typed.length > 'Essay due '.length && (at === 1 || typed.endsWith('pm'))
  return (
    <Col>
      <div className="relative rounded-lg border bg-background px-3 py-2 text-control text-foreground">
        {lit ? <>Essay due <span className="mf-date-word">{typed.slice('Essay due '.length)}</span></> : typed}<Caret on={live && at === 0} />
        <span className={`absolute -bottom-7 left-20 rounded-md border bg-popover px-2 py-0.5 text-meta text-foreground transition-opacity duration-300 ${at === 1 ? '' : 'opacity-0'}`}>Friday 7 November, 15:00</span>
      </div>
    </Col>
  )
}

/** A scanned page: its words picked out, then found. */
const ScanDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 1300, 2600], live, 2)
  return (
    <Col>
      <div className="rounded-lg border bg-background px-3 py-2 font-[Times_New_Roman,serif] text-control text-foreground">
        The soul becomes <span className={`rounded-[3px] transition-colors duration-300 ${at === 2 ? 'bg-[var(--tt-color-highlight-yellow)]' : ''}`}>dyed</span> with the colour of its thoughts.
      </div>
      <div className="flex h-7 items-center gap-2 px-1 text-meta text-muted-foreground">
        {at === 0 ? <><ScanText className="size-3.5" /> This book is a scan: its pages are photos.</> : at === 1 ? 'Reading page 41 of 120…' : <><Kbd>⌘F</Kbd> dyed · 1 of 1</>}
      </div>
    </Col>
  )
}

/** A note naming another's title, and the quiet line under it that links them. */
const OffersDemo: Demo = ({ live }) => {
  const at = useSteps([1600, 1400, 2400], live, 2)
  return (
    <Col>
      <div className="rounded-lg border bg-background px-3 py-2 text-control text-foreground">
        What the {at === 2 ? <span className="tiptap-note-link">Stoics</span> : 'Stoics'} meant by judgement, again.
      </div>
      <div className={`flex items-center gap-2 rounded-lg border bg-background px-2.5 py-1.5 text-meta text-muted-foreground transition-opacity duration-300 ${at === 1 ? '' : 'opacity-0'}`}>
        <b className="font-medium text-foreground">Names “Stoicism”.</b> Link it?
        <span className="ml-auto rounded-md bg-foreground/[0.07] px-2 py-0.5 font-medium text-foreground">Link it</span>
      </div>
    </Col>
  )
}

// ---------------------------------------------------------------- The powers that had no picture

const POP = 'shadow-[0_6px_16px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent)]'
/** A button in an offer or a sheet: the app's quiet one, or its filled one. */
const Btn = ({ children, on = false, className = '' }: { children: ReactNode; on?: boolean; className?: string }): React.JSX.Element => (
  <span className={`rounded-md px-2 py-0.5 text-meta font-medium whitespace-nowrap transition-colors duration-200 ${on ? 'bg-primary text-primary-foreground' : 'bg-foreground/[0.07] text-foreground'} ${className}`}>{children}</span>
)

/** A call kept as it happens: each voice its own, a moment noted. */
const SAID = [{ who: 'You', words: 'Shall we start with chapter two?' }, { who: 'Speaker 1', words: 'Yes, the part on memory.' }]
const CallsDemo: Demo = ({ live }) => {
  const at = useSteps([900, 1300, 1300, 2600], live, 3)
  return (
    <Col>
      <div className="flex items-center gap-2 px-1 text-meta text-muted-foreground">
        <span className={`size-2 rounded-full bg-[var(--tt-color-text-red)] ${live ? 'animate-pulse' : ''}`} />
        <span className="text-foreground">Recording</span><span className="tabular-nums"><Rolling text={['0:02', '0:14', '0:31', '0:41'][at]} /></span>
        <span className="ml-auto">On this Mac</span>
      </div>
      <div className="flex flex-col gap-1.5 rounded-lg border bg-background px-3 py-2">
        {SAID.map((one, i) => (
          <div key={one.who} className={`flex flex-col transition-opacity duration-300 ${at > i ? 'opacity-100' : 'opacity-0'}`}>
            <span className="text-meta font-medium" style={{ color: i ? 'var(--tt-color-text-blue)' : 'var(--tt-color-text-purple)' }}>{one.who}</span>
            <span className="text-control text-foreground">{one.words}</span>
          </div>
        ))}
        <span className={`flex items-center gap-1 text-meta text-muted-foreground transition-opacity duration-300 ${at === 3 ? 'opacity-100' : 'opacity-0'}`}><FlagTriangleRight className="size-3" style={{ color: 'var(--tt-color-text-orange)' }} />Noted at 0:41</span>
      </div>
    </Col>
  )
}

/** A voice note kept, its words written under it, then its name from them. */
const VoiceNoteDemo: Demo = ({ live }) => {
  const at = useSteps([900, 1300, 2600], live, 2)
  return (
    <Col>
      <div className="flex flex-col gap-1.5 rounded-lg border bg-background px-3 py-2">
        <Rolling className="text-control font-medium text-foreground" by="word" text={at === 2 ? 'Ideas for the seminar' : 'Voice note, 24 Dec'} />
        <span className={`text-control text-muted-foreground transition-opacity duration-300 ${at ? 'opacity-100' : 'opacity-0'}`}>For the seminar, start with the letter, then ask who it was for.</span>
      </div>
    </Col>
  )
}

/** A note that starts with a picture, offered a name from its words. */
const UntitledDemo: Demo = ({ live }) => {
  const at = useSteps([1200, 1700, 2600], live, 2)
  return (
    <Col>
      <div className="rounded-lg border bg-background px-3 py-2">
        <motion.div initial={false} animate={{ height: at === 2 ? 'auto' : 0, opacity: at === 2 ? 1 : 0 }} transition={{ duration: 0.35, ease: EASE }} className="overflow-hidden font-heading text-body font-semibold text-foreground">Walk to the lighthouse</motion.div>
        <div className="mt-1 flex items-end gap-2.5">
          <span aria-hidden className="relative h-10 w-14 shrink-0 overflow-hidden rounded-[4px] border bg-[color-mix(in_oklab,var(--tt-color-text-blue)_14%,var(--background))]">
            <span className="absolute inset-x-0 bottom-0 h-3 bg-[color-mix(in_oklab,var(--tt-color-text-green)_35%,var(--background))]" />
            <span className="absolute bottom-3 left-8 h-5 w-1.5 rounded-t-sm bg-foreground/45" />
          </span>
          <div className="flex flex-1 flex-col gap-1.5 pb-1"><Line w="92%" /><Line w="70%" /></div>
        </div>
      </div>
      <div className={`flex flex-col gap-1 rounded-lg border bg-background px-2.5 py-1.5 text-meta text-muted-foreground transition-opacity duration-300 ${at === 1 ? '' : 'opacity-0'}`}>
        <span className="flex items-center gap-1.5"><Sparkles className="size-3.5 shrink-0" /><b className="font-medium text-foreground">Name it “Walk to the lighthouse”?</b></span>
        <span className="flex items-center gap-2"><Btn>Use this name</Btn><span>⌘Z takes it back</span></span>
      </div>
    </Col>
  )
}

/** Words picked, Writing help's "Fix it" chosen, the fixed words after the old ones, then used. */
const WritingHelpDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 1500, 2600], live, 2)
  const was = 'I think we shuold meet again next week too talk it over.'
  return (
    <Col>
      <div className="rounded-lg border bg-background px-3 py-2 font-serif text-[0.7059rem] leading-snug text-foreground">
        {at < 2 ? (
          <span className={at === 1 ? 'bg-[color-mix(in_oklab,var(--tt-color-text-blue)_16%,transparent)]' : 'bg-[color-mix(in_oklab,var(--accent)_70%,transparent)]'}>{was}</span>
        ) : (
          <><span className="text-muted-foreground line-through">{was}</span><span className="bg-[color-mix(in_oklab,var(--tt-color-text-blue)_10%,transparent)]"> I think we should meet again next week to talk it over.</span></>
        )}
      </div>
      <div className="flex items-center gap-2 rounded-lg border bg-background px-2.5 py-1.5 text-meta text-muted-foreground">
        <Sparkles className="size-3.5 shrink-0" />
        <b className="font-medium text-foreground">{at === 0 ? 'Writing help' : 'Fix it'}</b>
        <span className="ml-auto flex items-center gap-1.5">{at === 2 ? <><Btn>Use this</Btn>↵</> : at === 1 ? 'Fixing it…' : 'Fix it · Make a question from it · Pull the quote'}</span>
      </div>
    </Col>
  )
}

/** A picture cut round: first through its middle, then centred on the face. */
const FacesDemo: Demo = ({ live }) => {
  const at = useSteps([1500, 2600], live, 1)
  // The picture is 112 by 72 with the face near its right; the round cut is 56 across.
  const shift = at === 1 ? { x: -54, y: -2 } : { x: -28, y: -8 }
  const picture = (
    <>
      <span className="absolute inset-0 bg-[color-mix(in_oklab,var(--tt-color-text-yellow)_16%,var(--background))]" />
      <span className="absolute inset-x-0 bottom-0 h-5 bg-[color-mix(in_oklab,var(--tt-color-text-green)_30%,var(--background))]" />
      <span className="absolute bottom-0 left-[70px] h-6 w-6 rounded-t-full bg-[color-mix(in_oklab,var(--tt-color-text-blue)_55%,var(--background))]" />
      <span className="absolute bottom-[22px] left-[75px] size-3.5 rounded-full shrink-0 bg-[color-mix(in_oklab,var(--tt-color-text-orange)_45%,var(--background))]" />
    </>
  )
  return (
    <div className="flex w-full max-w-[17rem] items-center justify-center gap-5">
      <div className="relative h-[72px] w-28 overflow-hidden rounded-[4px] border">
        {picture}
        <motion.span className="absolute top-0 left-0 size-14 rounded-full shrink-0 border-2 border-dashed border-foreground/60" initial={false} animate={{ x: -shift.x, y: -shift.y }} transition={spring.slow} />
      </div>
      <div className="flex flex-col items-center gap-1.5">
        <div className="relative size-14 overflow-hidden rounded-full shrink-0 border">
          <motion.div className="absolute top-0 left-0 h-[72px] w-28" initial={false} animate={shift} transition={spring.slow}>{picture}</motion.div>
        </div>
        <span className="text-meta text-foreground">Sam</span>
        <span className={`text-meta text-muted-foreground transition-opacity duration-300 ${at === 1 ? '' : 'opacity-0'}`}>Centred on the face</span>
      </div>
    </div>
  )
}

/** A task put in Reminders, and its tick there coming back here. */
const RemindersDemo: Demo = ({ live }) => {
  const at = useSteps([900, 1300, 1400, 2600], live, 3)
  const done = at === 3
  return (
    <div className="relative w-full max-w-[17rem]">
      <div className="rounded-lg border bg-background py-1">
        <Row className={at === 1 ? 'bg-foreground/[0.06]' : ''}><Dot on={done} /><span className={`flex-1 ${done ? 'text-muted-foreground line-through decoration-foreground/40' : ''}`}>Return the library books</span><Chip>Fri 10:00</Chip></Row>
      </div>
      <AnimatePresence>
        {at === 1 && (
          <motion.div key="menu" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.06, ease: [0.42, 0, 0.58, 1] as const } }} transition={{ duration: 0.15, ease: EASE }}
            className={`absolute top-8 left-16 z-10 rounded-[10px] border bg-popover p-1 text-control ${POP}`}>
            <div className="flex h-6 items-center rounded-md px-2 text-muted-foreground">Copy the task</div>
            <div className="flex h-6 items-center rounded-md bg-accent px-2 text-foreground">Add to Reminders</div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className={`mt-2 rounded-lg border bg-background px-2.5 py-1.5 transition-opacity duration-300 ${at >= 2 ? '' : 'opacity-0'}`}>
        <div className="text-meta text-muted-foreground">Reminders, on your phone</div>
        <div className="mt-0.5 flex items-center gap-2 text-control text-foreground"><Dot on={at === 3} tint="var(--tt-color-text-orange)" /><span>Return the library books</span></div>
      </div>
      <div className={`mt-1.5 px-1 text-meta text-muted-foreground transition-opacity duration-300 ${at === 3 ? '' : 'opacity-0'}`}>Ticked there, it is done here.</div>
      {live && <Pointer x={at === 0 ? 120 : 130} y={at === 0 ? 70 : 42} press={at === 1} />}
    </div>
  )
}

/** Back after hours away: one line on what came due, and a streak unbroken. */
const AwayDemo: Demo = ({ live }) => {
  const at = useSteps([1500, 3000], live, 1)
  return (
    <div className="relative h-[8.5rem] w-full max-w-[17rem]">
      <div className={`absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-lg border bg-foreground/[0.05] text-meta text-muted-foreground transition-opacity duration-500 ${at === 0 ? 'opacity-100' : 'opacity-0'}`}>
        <Lock className="size-4" />Your Mac, locked for 5 hours
      </div>
      <AnimatePresence>
        {at === 1 && (
          <motion.div key="back" className="absolute inset-0 flex flex-col justify-center gap-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: EASE }}>
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={spring.slow} className={`rounded-lg border bg-popover px-3 py-2 text-control text-foreground ${POP}`}>
              Welcome back after 5 hours: 2 tasks are due and 24 cards are ready to review.
            </motion.div>
            <div className="flex items-center gap-2 px-1 text-meta text-muted-foreground"><Chip tint="green">12 days in a row</Chip>still unbroken</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** An answer in your own words, judged by what it means. */
const MEANT = 'a feeling of unease'
const MeaningDemo: Demo = ({ live }) => {
  const at = useSteps([typeMs(MEANT, 60), 3000], live, 1)
  const typed = useTyped(MEANT, live && at === 0, 60)
  return (
    <Col>
      <div className="rounded-xl border bg-background px-3 py-2">
        <div className="text-control text-foreground">What does the narrator feel at night?</div>
        <div className="mt-1 flex items-center border-b border-foreground/15 pb-0.5 font-heading text-control text-foreground">{at === 0 ? typed : MEANT}{at === 0 && live && <Caret />}<Kbd className="ml-auto">⌘↵</Kbd></div>
      </div>
      <div className={`px-1 text-meta text-foreground transition-opacity duration-300 ${at === 1 ? '' : 'opacity-0'}`}>
        <b className="font-semibold" style={{ color: 'var(--tt-color-text-green)' }}>Close enough.</b> You said {quoted(MEANT, 80)}, the card says “disquiet”. The grade is yours.
      </div>
      <div className="grid grid-cols-2 gap-1">
        {GRADES.map((grade) => <span key={grade} className={`rounded-md border py-0.5 text-center text-meta transition-colors duration-200 ${at === 1 && grade === 'Got it' ? 'border-primary text-foreground' : 'text-muted-foreground'}`}>{grade}</span>)}
      </div>
    </Col>
  )
}

/** H for a nudge, H again for a stronger one; the card comes back sooner. */
const HintDemo: Demo = ({ live }) => {
  const at = useSteps([1200, 1700, 1700, 2400], live, 3)
  const hints = Math.min(at, 2)
  return (
    <Col>
      <div className="rounded-xl border bg-background px-3 py-2">
        <div className="text-control text-foreground">Who painted The Night Watch?</div>
        {/* Room kept for both hints, so the card never grows under the reader. */}
        <div className="mt-1 flex min-h-[3.25rem] flex-col gap-0.5 text-meta text-foreground">
          {hints >= 1 && <motion.p key="h1" {...rise}><b className="font-semibold">Hint:</b> A Dutch painter of the 1600s.</motion.p>}
          {hints >= 2 && <motion.p key="h2" {...rise}><b className="font-semibold">Stronger hint:</b> He painted himself again and again.</motion.p>}
        </div>
      </div>
      <div className="flex h-6 items-center gap-2 px-1 text-meta text-muted-foreground">
        {hints < 2 ? <span className={`flex items-center gap-1.5 rounded-md px-1.5 py-0.5 transition-colors ${at === 0 ? '' : 'bg-foreground/[0.06]'}`}>{hints ? 'A stronger hint' : 'Give me a hint'} <Kbd>H</Kbd></span> : <span />}
        <span className="ml-auto tabular-nums">Got it, back in <Rolling text={['4 days', '3 days', '2 days', '2 days'][at]} by="word" /></span>
      </div>
    </Col>
  )
}

/** Cards read from a chapter, each kept or dropped; none made until kept. */
const FROM_CHAPTER = [{ q: 'What limits each species?', page: 63 }, { q: 'Why do most young die?', page: 61 }, { q: 'What did Malthus show?', page: 63 }]
const ChapterCardsDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 1300, 2600], live, 2)
  return (
    <Col className="gap-1.5">
      <span className="px-1 font-heading text-control font-semibold text-foreground">Five cards from “Struggle for Existence”</span>
      {FROM_CHAPTER.map((one, i) => {
        const kept = i === 0 && at >= 1
        const dropped = i === 1 && at >= 2
        return (
          <div key={one.q} className="flex h-7 items-center gap-2 rounded-md border bg-background px-2 text-meta">
            {dropped ? <span className="text-muted-foreground">Dropped.</span> : <span className="min-w-0 flex-1 text-foreground">{one.q}</span>}
            {!dropped && <span className="text-muted-foreground tabular-nums">p. {one.page}</span>}
            {kept ? <span className="flex items-center gap-0.5" style={{ color: 'var(--tt-color-text-green)' }}><Check className="size-3" strokeWidth={3} />Made</span> : !dropped && <Btn>Keep</Btn>}
          </div>
        )
      })}
      <span className="px-1 text-meta text-muted-foreground tabular-nums">{at >= 1 ? '1 card made' : 'None made yet'}</span>
    </Col>
  )
}

/** A, and a new card under the one in front, keeping its context, source and tags. */
const ANOTHER = 'Which three scripts does it carry?'
const AnotherWayDemo: Demo = ({ live }) => {
  const at = useSteps([1100, 900, typeMs(ANOTHER, 40), 2200], live, 3)
  const typed = useTyped(ANOTHER, live && at === 2, 40)
  return (
    <Col className="gap-1.5">
      <div className="flex items-center gap-2 rounded-xl border bg-background px-3 py-2 text-control text-foreground">
        <span className="flex-1">What made hieroglyphs readable?</span>
        <Kbd className={`transition-opacity ${at === 0 ? '' : 'opacity-0'}`}>A</Kbd>
      </div>
      <motion.div initial={false} animate={{ opacity: at >= 1 ? 1 : 0, y: at >= 1 ? 0 : -6 }} transition={{ duration: 0.3, ease: EASE }} className="rounded-lg border bg-accent/30 px-3 py-2">
        <p className="text-meta text-muted-foreground"><b className="font-semibold text-foreground">Ask another way.</b> It keeps its context, source and tags.</p>
        <p className="mt-1 min-h-5 font-heading text-control font-semibold text-foreground">{at < 2 ? <span className="font-normal text-muted-foreground italic">The new question</span> : at === 2 ? <>{typed}<Caret /></> : ANOTHER}</p>
        <div className="mt-1 flex gap-1"><Chip tint="orange">#egypt</Chip><Chip>The Rosetta Stone, p. 12</Chip></div>
      </motion.div>
    </Col>
  )
}

/** The week written in a few sentences as its page opens, kept as the summary only if you say. */
const WeekParagraphDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 3200], live, 1)
  return (
    <div className="relative w-full max-w-[17rem]">
      <span className={`flex items-center gap-2 px-2 py-1.5 text-control text-muted-foreground transition-opacity duration-300 ${at === 0 ? '' : 'opacity-0'}`}><Sparkles className="size-4" /><span className="mf-shimmer" data-text="Writing your week on this Mac…">Writing your week on this Mac…</span></span>
      <div className={`-mt-8 rounded-xl border bg-[color-mix(in_oklab,var(--foreground)_2.5%,transparent)] px-3 py-2 transition-opacity duration-300 ${at === 1 ? '' : 'opacity-0'}`}>
        <p className="text-meta text-foreground">You finished Meditations, kept four quotes on judgement and planted the raised beds on Saturday.</p>
        <p className="mt-1 text-meta text-muted-foreground">Written on this Mac.</p>
        <div className="mt-1.5 flex gap-1.5"><Btn>Keep it as the summary</Btn></div>
      </div>
    </div>
  )
}

/** The evening starting at sunset where you are, not at 18:00. */
const SunDemo: Demo = ({ live }) => {
  const at = useSteps([1500, 2600], live, 1)
  const on = at === 1
  return (
    <Col>
      <div className="relative h-14 overflow-hidden rounded-lg border bg-background">
        <span className="absolute inset-x-0 bottom-3 border-t border-foreground/20" />
        <motion.span className="absolute top-0 left-0 size-4 rounded-full shrink-0" style={{ background: 'var(--tt-color-text-orange)' }} initial={false}
          animate={{ x: on ? 196 : 140, y: on ? 32 : 8 }} transition={{ duration: 1.2, ease: EASE }} />
        <span className="absolute bottom-0 left-2 text-[0.625rem] leading-3 text-muted-foreground">London</span>
      </div>
      <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-1.5 text-control text-foreground">
        <span className="flex-1">Close the day</span><span className="font-medium">{on ? 'At sunset' : 'At a time'}</span>
      </div>
      <div className="px-1 text-meta text-muted-foreground tabular-nums">Close the day at <span className="font-medium text-foreground"><Rolling text={on ? '16:42' : '18:00'} /></span>{on ? ', sunset in London' : ''}</div>
    </Col>
  )
}

/** ⌥⌘\ opens a new side that asks what to show, ↵ opens it there, ⌘-click adds a tab. */
const SPLIT_SAYS = [<><Kbd>⌥⌘\</Kbd> opens a side to search in</>, <><Kbd>⌥⌘\</Kbd> opens a side to search in</>, <><Kbd>↵</Kbd> opens the Week there</>, <><Kbd>⌘</Kbd> click opens a new tab</>]
const SplitDemo: Demo = ({ live }) => {
  const at = useSteps([1100, 1200, 1300, 2400], live, 3)
  const pane = (tabs: string[], lit: number, lines: string[]): React.JSX.Element => (
    <div className="flex min-w-0 flex-1 flex-col gap-1 p-1.5">
      <div className="flex h-5 items-center gap-0.5">{tabs.map((one, i) => <span key={one} className={`rounded px-1.5 py-0.5 text-[0.625rem] whitespace-nowrap ${i === lit ? 'bg-foreground/[0.08] text-foreground' : 'text-muted-foreground'}`}>{one}</span>)}</div>
      <div className="flex flex-col gap-1.5 px-1 pt-1">{lines.map((w, i) => <Line key={i} w={w} />)}</div>
    </div>
  )
  return (
    <Col className="gap-1.5">
      <div className="flex h-24 overflow-hidden rounded-lg border bg-background">
        {pane(['Inbox'], 0, ['80%', '64%', '72%', '50%'])}
        <AnimatePresence initial={false}>
          {at >= 1 && (
            <motion.div key="right" className="flex min-w-0 overflow-hidden border-l" initial={{ width: 0, opacity: 0 }} animate={{ width: '50%', opacity: 1 }} exit={{ width: 0, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }}>
              {at === 1 ? <div className="grid flex-1 place-items-center text-meta whitespace-nowrap text-muted-foreground">Open anything</div> : pane(at === 3 ? ['Week', 'Raised beds'] : ['Week'], at === 3 ? 1 : 0, at === 3 ? ['70%', '86%', '40%'] : ['60%', '60%', '90%', '30%'])}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="flex h-5 items-center gap-1.5 px-1 text-meta text-muted-foreground">{SPLIT_SAYS[at]}</div>
    </Col>
  )
}

/** A page open in Safari, shared with its Share button: it lands in the Inbox as a link to that exact page. */
const ShareDemo: Demo = ({ live }) => {
  const at = useSteps([1000, 1300, 2600], live, 2)
  return (
    <div className="relative h-[8.5rem] w-full max-w-[17rem]">
      <div className="flex items-center gap-2 rounded-lg border bg-background px-2.5 py-1.5">
        <span className="min-w-0 flex-1 truncate text-control text-muted-foreground">en.wikipedia.org/wiki/Commonplace_book</span>
        <Share className={`size-3.5 shrink-0 transition-colors ${at === 1 ? 'text-primary' : 'text-muted-foreground'}`} />
      </div>
      <AnimatePresence>
        {at === 1 && (
          <motion.div key="menu" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.06, ease: [0.42, 0, 0.58, 1] as const } }}
            className={`absolute top-8 right-0 z-10 rounded-[10px] border bg-popover p-1 text-control ${POP}`}>
            <div className="flex h-6 items-center rounded-md px-2 text-muted-foreground">Messages</div>
            <div className="flex h-6 items-center rounded-md bg-accent px-2 whitespace-nowrap text-foreground">{APP_NAME}</div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className={`absolute inset-x-0 bottom-0 rounded-lg border bg-background px-2.5 py-1.5 transition-opacity duration-300 ${at === 2 ? '' : 'opacity-0'}`}>
        <div className="text-meta text-muted-foreground">Inbox · just now</div>
        <div className="flex items-center gap-1.5 text-control text-foreground"><Link2 className="size-3.5 text-muted-foreground" />Commonplace book, Wikipedia</div>
      </div>
    </div>
  )
}

/** A file picked in Finder, sent by its right-click into Files. */
const FinderDemo: Demo = ({ live }) => {
  const at = useSteps([1000, 1300, 2600], live, 2)
  return (
    <div className="relative h-[8.5rem] w-full max-w-[17rem]">
      <div className="flex w-24 flex-col items-center gap-1 pt-2">
        <span className={`grid h-11 w-9 place-items-center rounded-[4px] border bg-background transition-colors ${at === 1 ? 'border-primary' : ''}`}><span className="text-[0.5rem] font-semibold" style={{ color: 'var(--tt-color-text-red)' }}>PDF</span></span>
        <span className={`rounded px-1 text-meta whitespace-nowrap ${at === 1 ? 'bg-primary text-primary-foreground' : 'text-foreground'}`}>Lecture 4.pdf</span>
      </div>
      <AnimatePresence>
        {at === 1 && (
          <motion.div key="menu" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.06, ease: [0.42, 0, 0.58, 1] as const } }} transition={{ duration: 0.15, ease: EASE }}
            className={`absolute top-4 left-24 z-10 rounded-[10px] border bg-popover p-1 text-control ${POP}`}>
            <div className="flex h-6 items-center gap-3 rounded-md px-2 text-muted-foreground">Quick Actions<ChevronRight className="ml-auto size-3" /></div>
            <div className="flex h-6 items-center rounded-md bg-accent px-2 whitespace-nowrap text-foreground">Send to {APP_NAME}</div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className={`absolute inset-x-0 bottom-0 rounded-lg border bg-background px-2.5 py-1.5 transition-opacity duration-300 ${at === 2 ? '' : 'opacity-0'}`}>
        <div className="text-meta text-muted-foreground">Files · no note made</div>
        <div className="flex items-center gap-1.5 text-control text-foreground"><FileText className="size-3.5 text-muted-foreground" />Lecture 4.pdf</div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- The welcome's Out of the box tiles

/** Quick capture's words read as a task: the day and time lit as the box lights them, then a task with that day (task-words.ts reads it, as the box does). */
const TASK_WORDS = 'call Sam tomorrow 3pm'
const TASK_WHEN = 'tomorrow 3pm'
const TaskWordsDemo: Demo = ({ live }) => {
  const at = useSteps([600, typeMs(TASK_WORDS), 900, 900, 2600], live, 4)
  const text = useTyped(TASK_WORDS, at === 1)
  const read = readTask(TASK_WORDS)
  const day = read.due ? when(read.due, read.allDay) : ''
  const shown = at === 1 ? text : at === 0 ? '' : TASK_WORDS
  const lit = at >= 2 && shown.endsWith(TASK_WHEN)
  return (
    <div className="relative h-[8.5rem] w-full max-w-[17rem]">
      <motion.div className="absolute inset-x-0 top-1" initial={false} animate={{ opacity: at === 4 ? 0 : 1, transform: at === 4 ? 'translateY(-4px)' : 'translateY(0px)' }} transition={{ duration: 0.3, ease: EASE }}>
        <div className="w-full rounded-xl border bg-popover px-3 pt-2 pb-1.5 text-control leading-snug text-foreground shadow-[0_6px_16px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_18%,transparent)]">
          {shown ? (lit ? <>{shown.slice(0, -TASK_WHEN.length)}<span className="tiptap-token" data-token-color="yellow">{TASK_WHEN}</span></> : shown) : <span className="text-muted-foreground">Write anything…</span>}
          <Caret key={shown.length} on={at <= 1} />
          <div className="mt-1.5 flex gap-1">
            <Chip>Note</Chip>
            <span className="transition-[filter] duration-200"><Chip tint={at >= 3 ? 'green' : undefined}><Check className="size-3" strokeWidth={3} />Task</Chip></span>
          </div>
        </div>
      </motion.div>
      <motion.div className="absolute inset-x-0 top-6 rounded-xl border bg-background px-3 py-2" initial={false}
        animate={{ opacity: at === 4 ? 1 : 0, transform: at === 4 ? 'translateY(0px)' : 'translateY(6px)' }} transition={{ duration: 0.35, ease: EASE, delay: at === 4 ? 0.15 : 0 }}>
        <div className="mb-1 text-meta text-muted-foreground">Tasks</div>
        <Row className="px-0"><Dot on={false} /><span className="min-w-0 flex-1 truncate">{read.title}</span>{day && <Chip tint="yellow">{day}</Chip>}</Row>
      </motion.div>
    </div>
  )
}

/** A PDF's picked words made a card: the words picked, "Make a card" (C) in the reader's menu, and the card, its answer the words and the page it came from. */
const PDF_BEFORE = 'I beheld the wretch, '
const PDF_PICK = 'the miserable monster'
const PDF_AFTER = ' whom I had created.'
const PdfCardDemo: Demo = ({ live }) => {
  const at = useSteps([700, 800, 1100, 2600], live, 3)
  return (
    <div className="relative h-[8.5rem] w-full max-w-[17rem]">
      <div className="absolute inset-y-0 left-0 w-[62%] overflow-hidden rounded-[4px] border bg-background px-2.5 py-2">
        <div className="flex flex-col gap-1.5"><Line w="90%" /><Line w="76%" /></div>
        <p className="my-1.5 font-heading text-[0.6875rem] leading-snug text-foreground">
          {PDF_BEFORE}
          <span className="rounded-[2px] bg-no-repeat transition-[background-size,background-color] duration-500" style={{ backgroundImage: 'linear-gradient(color-mix(in oklab, var(--primary) 30%, transparent), color-mix(in oklab, var(--primary) 30%, transparent))', backgroundSize: at >= 1 && at < 3 ? '100% 100%' : '0% 100%', backgroundColor: at === 3 ? 'var(--tt-color-highlight-yellow)' : 'transparent' }}>{PDF_PICK}</span>
          {PDF_AFTER}
        </p>
        <div className="flex flex-col gap-1.5"><Line w="84%" /><Line w="58%" /></div>
        <span className="absolute right-2 bottom-1.5 text-[0.5625rem] text-muted-foreground tabular-nums">58</span>
      </div>
      <AnimatePresence>
        {at === 2 && (
          <motion.div key="menu" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.08, ease: [0.42, 0, 0.58, 1] as const } }} transition={{ duration: 0.15, ease: EASE }}
            className={`absolute top-12 left-[30%] z-10 rounded-[10px] border bg-popover p-1 text-control ${POP}`}>
            <div className="flex h-6 items-center gap-3 rounded-md px-2 whitespace-nowrap text-muted-foreground">Keep as a gem<Kbd className="ml-auto h-4 min-w-4 text-[0.5625rem]">K</Kbd></div>
            <div className="flex h-6 items-center gap-3 rounded-md bg-accent px-2 whitespace-nowrap text-foreground">Make a card<Kbd className="ml-auto h-4 min-w-4 text-[0.5625rem]">C</Kbd></div>
          </motion.div>
        )}
      </AnimatePresence>
      <motion.div className="absolute top-3 right-0 w-[46%] rounded-[6px] border bg-popover px-2 py-1.5 shadow-[0_6px_16px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_22%,transparent)]" initial={false}
        animate={{ opacity: at === 3 ? 1 : 0, transform: at === 3 ? 'translateY(0px) rotate(1.5deg)' : 'translateY(8px) rotate(0deg)' }} transition={{ duration: 0.4, ease: EASE }}>
        <div className="text-[0.625rem] text-muted-foreground">Card · p. 58</div>
        <div className="mt-0.5 rounded-[4px] border border-dashed px-1 py-0.5 text-[0.625rem] leading-snug text-muted-foreground">Its question, in your words</div>
        <div className="mt-1 text-[0.6875rem] leading-snug font-medium text-foreground">{PDF_PICK}</div>
        <div className="mt-0.5 text-[0.5625rem] text-muted-foreground italic">Frankenstein</div>
      </motion.div>
    </div>
  )
}

/** The Feed: the day's own things as posts, a quote signed by its author and a note of yours from a year ago, then the day's end. */
const FEED_POSTS = [
  { who: 'Mary Shelley', said: 'Nothing is so painful to the human mind as a great and sudden change.', when: 'Quote' },
  { who: 'You', said: 'Walks fix more than they should. Try one before every hard call.', when: 'A year ago' }
]
const FeedDemo: Demo = ({ live }) => {
  const at = useSteps([500, 1300, 1300, 2400], live, 3)
  return (
    <div className="relative flex h-[8.5rem] w-full max-w-[17rem] flex-col gap-1.5 overflow-hidden">
      {FEED_POSTS.map((post, i) => (
        <motion.div key={post.who} className="rounded-lg border bg-background px-2.5 py-1.5" initial={false}
          animate={{ opacity: at >= i + 1 ? 1 : 0, transform: at >= i + 1 ? 'translateY(0px)' : 'translateY(8px)' }} transition={{ duration: 0.35, ease: EASE }}>
          <div className="flex items-center gap-1.5 text-meta"><span className="size-3.5 shrink-0 rounded-full bg-foreground/15" /><span className="font-medium text-foreground">{post.who}</span><span className="text-muted-foreground">· {post.when}</span></div>
          <div className="mt-0.5 line-clamp-2 text-control leading-snug text-foreground">{post.said}</div>
        </motion.div>
      ))}
      <motion.div className="mt-auto flex items-center justify-center gap-1.5 text-meta text-muted-foreground" initial={false} animate={{ opacity: at === 3 ? 1 : 0 }} transition={{ duration: 0.3, ease: EASE }}>
        <Check className="size-3" strokeWidth={3} />That's all for today
      </motion.div>
    </div>
  )
}

/** ⌘K: your own notes first, then "Look it up" in Wikipedia and Wiktionary (lib/free-sites.ts), for the same words. */
const LOOK_WORDS = 'stoicism'
const LookItUpDemo: Demo = ({ live }) => {
  const at = useSteps([500, typeMs(LOOK_WORDS, 70), 900, 2600], live, 3)
  const typed = useTyped(LOOK_WORDS, at === 1, 70)
  const words = at === 0 ? '' : at === 1 ? typed : LOOK_WORDS
  return (
    <div className="w-full max-w-[17rem] rounded-xl border bg-popover p-1.5 text-control">
      <p className="flex h-6 items-center gap-1.5 px-1 text-foreground"><Kbd>⌘K</Kbd>{words}<Caret key={words.length} on={at <= 1} /></p>
      <div className="mt-1 border-t pt-1">
        <motion.div initial={false} animate={{ opacity: at >= 2 ? 1 : 0 }} transition={{ duration: 0.25, ease: EASE }}>
          <div className="px-2 pt-0.5 text-meta text-muted-foreground">Notes</div>
          <Row className={`transition-colors duration-200 ${at === 2 ? 'bg-accent' : ''}`}><FileText className="size-3.5 text-muted-foreground" />Lecture 4: the Stoics</Row>
        </motion.div>
        <motion.div initial={false} animate={{ opacity: at === 3 ? 1 : 0 }} transition={{ duration: 0.3, ease: EASE }}>
          <div className="px-2 pt-0.5 text-meta text-muted-foreground">Look it up</div>
          <Row className={`transition-colors duration-200 ${at === 3 ? 'bg-accent' : ''}`}><span className="w-3.5 text-center font-heading text-[0.75rem] font-semibold text-muted-foreground">W</span>Stoicism<span className="ml-auto text-meta text-muted-foreground">Wikipedia</span></Row>
        </motion.div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Added 26 Nov

/** A drawing in a note, opened full screen. */
const DrawingsDemo: Demo = ({ live }) => {
  const at = useSteps([1600, 2200], live, 1)
  const full = at === 1
  return (
    <div className="relative flex h-32 w-full max-w-[17rem] items-center justify-center">
      <motion.div initial={false} animate={{ width: full ? '100%' : '62%', height: full ? '100%' : '64%' }} transition={{ duration: 0.45, ease: EASE }} className="relative rounded-lg border bg-background">
        <svg viewBox="0 0 120 60" className="absolute inset-2 h-[calc(100%-1rem)] w-[calc(100%-1rem)]" aria-hidden>
          <rect x="8" y="14" width="34" height="22" rx="4" fill="none" stroke="var(--foreground)" strokeOpacity="0.55" strokeWidth="1.4" />
          <path d="M44 25 C 58 25, 62 38, 76 38" fill="none" stroke="var(--tt-color-text-blue)" strokeWidth="1.4" />
          <circle cx="92" cy="38" r="12" fill="none" stroke="var(--foreground)" strokeOpacity="0.55" strokeWidth="1.4" />
        </svg>
        <span className="absolute top-1 right-1 rounded-md border bg-popover px-1.5 text-[0.625rem] whitespace-nowrap text-muted-foreground">{full ? 'Leave full screen' : 'Full screen'}</span>
      </motion.div>
    </div>
  )
}

const COPIED = ['“The map is not the territory.”', 'store.example/kettle', 'Korzybski, 1931']
/** Collect what I copy: each copy lands in the one note, the pill counting them. */
const CollectDemo: Demo = ({ live }) => {
  const at = useSteps([1000, 1000, 1000, 1800], live, 3)
  const n = Math.min(at + 1, 3)
  return (
    <Col>
      <div className="flex items-center gap-1.5 self-center rounded-full border bg-popover px-2.5 py-0.5 text-meta text-foreground">
        <span className="size-1.5 shrink-0 rounded-full" style={{ background: 'var(--tt-color-text-red)' }} />Collecting <Rolling text={n} className="tabular-nums" />
      </div>
      <div className="flex min-h-[4.75rem] flex-col rounded-lg border bg-background px-3 py-2 text-control text-foreground">
        <AnimatePresence initial={false}>
          {COPIED.slice(0, n).map((one) => <motion.div key={one} {...rise} className="truncate">{one}</motion.div>)}
        </AnimatePresence>
      </div>
    </Col>
  )
}

/** A paused video's words, picked like a picture's. */
const VideoTextDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 2200], live, 1)
  return (
    <div className="relative h-28 w-full max-w-[17rem] overflow-hidden rounded-lg border" style={{ background: 'color-mix(in oklab, var(--foreground) 82%, var(--background))' }}>
      <span className="absolute top-1.5 right-1.5 flex items-center gap-1 rounded-md bg-background px-1.5 text-[0.625rem] text-foreground"><ScanText className="size-3" />Live Text</span>
      <div className="absolute inset-x-4 top-9 text-center font-heading text-[0.9375rem] text-background">
        <span className={`rounded-[3px] px-0.5 transition-colors duration-300 ${at === 1 ? 'bg-[color-mix(in_oklab,var(--primary)_45%,transparent)]' : ''}`}>Mitochondria make ATP</span>
      </div>
      <div className="absolute inset-x-3 bottom-2 flex items-center gap-2 text-background/80"><Pause className="size-3" /><span className="h-0.5 flex-1 rounded-full bg-background/30"><span className="block h-full w-2/5 rounded-full bg-background/80" /></span></div>
    </div>
  )
}

const TINTS = ['blue', 'green', 'orange', 'purple', 'yellow']
/** Files' grid pinched: fewer across and larger, then more and smaller. */
const PinchDemo: Demo = ({ live }) => {
  const at = useSteps([1600, 1600], live, 0)
  const across = at === 0 ? 4 : 7
  return (
    <div className="grid w-full max-w-[13rem] gap-1" style={{ gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))` }}>
      {Array.from({ length: across * (at === 0 ? 2 : 4) }, (_, i) => (
        <motion.span layout key={i} transition={{ duration: 0.45, ease: EASE }} className="aspect-square rounded-[3px]" style={{ background: `color-mix(in oklab, var(--tt-color-text-${TINTS[i % 5]}) ${22 + (i % 3) * 8}%, transparent)` }} />
      ))}
    </div>
  )
}

const GEM_PICKS = ['Attention is the rarest form of generosity.', 'Well begun is half done.']
/** A folder's lines that could be gems: ↵ keeps one, ⌫ lets one go. */
const GemPicksDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 1300, 1800], live, 2)
  return (
    <Col>
      <div className="rounded-lg border bg-background py-1">
        <div className="px-2 pb-0.5 text-meta font-medium text-muted-foreground">Could be gems · 2</div>
        {GEM_PICKS.map((one, i) => (
          <Row key={one} className={(i === 0 && at === 0) || (i === 1 && at === 1) ? 'bg-foreground/[0.06]' : ''}>
            <span className={`truncate ${i === 1 && at === 2 ? 'text-muted-foreground line-through' : ''}`}>{one}</span>
            {i === 0 && at >= 1 && <Chip tint="purple" className="ml-auto">Gem</Chip>}
          </Row>
        ))}
      </div>
      <div className="flex justify-center gap-3 text-meta text-muted-foreground"><span><Kbd>↵</Kbd> keep</span><span><Kbd>⌫</Kbd> let go</span></div>
    </Col>
  )
}

const OLD_GEMS = ['Stoics on worry', 'Bread ratios', 'Why tides lag']
/** Let go: tick the old gems to keep; the rest go to the Bin, with Undo. */
const LetGoDemo: Demo = ({ live }) => {
  const at = useSteps([1100, 1100, 1800], live, 2)
  return (
    <Col>
      <div className="px-1 text-control font-semibold text-foreground">Let go</div>
      <div className="rounded-lg border bg-background py-1">
        {OLD_GEMS.map((one, i) => (
          <Row key={one}><Dot on={i === 0 || (i === 2 && at >= 1)} /><span className="truncate">{one}</span><span className="ml-auto text-meta text-muted-foreground">kept in July</span></Row>
        ))}
      </div>
      <div className={`px-1 text-meta text-muted-foreground transition-opacity duration-300 ${at === 2 ? '' : 'opacity-0'}`}>Keep 2, let 1 go</div>
    </Col>
  )
}

const PROJECT_TASK = 'Book the venue '
const PROJECTS = ['Wedding', 'Website', 'Writing group']
/** > in a task drops down the projects. */
const ProjectPickerDemo: Demo = ({ live }) => {
  const at = useSteps([typeMs(PROJECT_TASK, 50), 1300, 1800], live, 2)
  const text = useTyped(PROJECT_TASK, at === 0, 50)
  return (
    <Col>
      <div className="flex h-8 items-center gap-2 rounded-lg border bg-background px-2 text-control text-foreground">
        <Dot on={false} />
        <span className="truncate">{at === 0 ? text : PROJECT_TASK}{at >= 1 && <span className="tiptap-token" data-token-color="blue">{at === 2 ? '>Wedding' : '>W'}</span>}</span>
      </div>
      <div className={`rounded-lg border bg-popover py-1 shadow-[0_6px_16px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent)] transition-opacity duration-200 ${at === 1 ? '' : 'opacity-0'}`}>
        {PROJECTS.map((one, i) => <Row key={one} className={i === 0 ? 'bg-foreground/[0.06]' : ''}><Folder className="size-3.5 text-muted-foreground" />{one}</Row>)}
      </div>
    </Col>
  )
}

const TICK_PRIORITIES = [{ title: 'Pay the rent', tint: 'red', word: 'Urgent' }, { title: 'Draft the talk', tint: 'orange', word: 'High' }, { title: 'Water the ferns', tint: 'blue', word: '' }, { title: 'Read chapter 4', tint: '', word: '' }]
/** The tick's ring in its priority's colour, Urgent a little thicker. */
const PriorityTickDemo: Demo = ({ live }) => {
  const at = useSteps([700, 700, 700, 1800], live, 3)
  return (
    <Col>
      <div className="rounded-lg border bg-background py-1">
        {TICK_PRIORITIES.map((one, i) => (
          <Row key={one.title}>
            <span className="size-3.5 shrink-0 rounded-full transition-colors duration-300" style={{ border: `${one.tint === 'red' ? 2 : 1.25}px solid ${one.tint && at >= i ? `var(--tt-color-text-${one.tint})` : 'color-mix(in oklab, var(--foreground) 28%, transparent)'}` }} />
            <span className="truncate">{one.title}</span>
            {one.word && <span className={`ml-auto text-meta transition-opacity duration-300 ${at >= i ? '' : 'opacity-0'}`} style={{ color: `var(--tt-color-text-${one.tint})` }}>{one.word}</span>}
          </Row>
        ))}
      </div>
    </Col>
  )
}

const COLUMNS = [{ name: 'To book', cards: ['Venue', 'Band'] }, { name: 'Waiting', cards: ['Flowers'] }, { name: 'Done', cards: ['Rings'] }]
/** A project as columns; a card carried across. */
const ProjectBoardDemo: Demo = ({ live }) => {
  const at = useSteps([1400, 2000], live, 1)
  const moved = at === 1
  return (
    <div className="grid w-full max-w-[17rem] grid-cols-3 gap-1.5">
      <LayoutGroup>
        {COLUMNS.map((col, c) => (
          <div key={col.name} className="flex min-h-[6.5rem] flex-col gap-1 rounded-lg border bg-background p-1.5">
            <div className="truncate px-0.5 text-meta font-medium text-muted-foreground">{col.name}</div>
            {col.cards.filter((card) => card !== 'Band' || !moved).map((card) => <motion.div layout="position" layoutId={`pb-${card}`} transition={spring.slow} key={card} className="truncate rounded-md border bg-popover px-1.5 py-0.5 text-meta text-foreground">{card}</motion.div>)}
            {c === 1 && moved && <motion.div layout="position" layoutId="pb-Band" transition={spring.slow} className="truncate rounded-md border bg-popover px-1.5 py-0.5 text-meta text-foreground">Band</motion.div>}
          </div>
        ))}
      </LayoutGroup>
    </div>
  )
}

/**
 * A PDF's ribbon (pdf/ribbon.tsx), small: “Lay the ribbon here” on a page's right-click menu lays it across the page's
 * top edge, standing a little above it; read on, and ⇧⌘D brings you back, the book's line saying where it lies.
 */
const RibbonDemo: Demo = ({ live }) => {
  const at = useSteps([900, 1300, 1500, 1300, 2800], live, 4)
  const page = at === 3 ? 140 : 92
  const laid = at === 2 || at === 4
  return (
    <div className="relative w-full max-w-[15rem] pt-1.5">
      <div className="relative h-[6.75rem] rounded-[4px] border bg-background px-3 pt-3">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div key={page} className="flex flex-col gap-1.5" initial={{ opacity: 0, x: page === 140 ? 14 : -14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: page === 140 ? -14 : 14 }} transition={{ duration: 0.32, ease: EASE }}>
            <span className="font-[Times_New_Roman,serif] text-control text-foreground">{page === 92 ? 'Chapter X' : 'Chapter XVI'}</span>
            <Line w="92%" /><Line w="86%" /><Line w="90%" /><Line w="58%" />
            <span className="self-end text-meta text-muted-foreground tabular-nums">p. {page}</span>
          </motion.div>
        </AnimatePresence>
        {/* Out of the page's top edge, 6px above it as a ribbon comes out of the top of a book, and down over the page. */}
        <motion.span aria-hidden className="pw-ribbon absolute -top-1.5 right-[12%] w-3.5" initial={false}
          animate={{ height: laid ? 56 : 0, opacity: laid ? 1 : 0 }} transition={laid ? { duration: 0.35, ease: [0.42, 0, 0.58, 1] as const } : { duration: 0.2, ease: EASE }} />
      </div>
      <div className="mt-2 flex h-6 items-center gap-2 px-0.5 text-meta text-foreground">
        {at === 3 && <motion.span key="back" {...rise} className="flex items-center gap-1.5 text-muted-foreground"><Kbd>⇧⌘D</Kbd> back to the ribbon</motion.span>}
        {at === 4 && <motion.span key="where" {...rise} className="flex w-full items-center gap-2"><span aria-hidden className="pw-ribbon-mark" />Ribbon on p. 92<Btn className="ml-auto">Go to it</Btn></motion.span>}
      </div>
      <AnimatePresence>
        {at === 1 && (
          <motion.div key="menu" initial={{ opacity: 0, scale: 0.96, y: -4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18, ease: EASE }}
            className={`absolute top-12 left-10 z-10 w-48 rounded-lg border bg-popover p-1 text-meta ${POP}`}>
            <div className="flex items-center rounded bg-accent px-2 py-1 text-foreground">Lay the ribbon here<span className="ml-auto text-muted-foreground">⌘D</span></div>
          </motion.div>
        )}
      </AnimatePresence>
      {live && <Pointer x={at === 1 ? 44 : 200} y={at === 1 ? 40 : 120} press={at === 1} />}
    </div>
  )
}

/** Words typed in a field, one line after another, each with what the app makes of it: what a power you type has to show. `key`: the key that opens the field. */
const typedIn = (key: string | null, lines: [typed: string, made: string][]): Demo => function TypedInDemo({ live }) {
  const at = useSteps(lines.flatMap(([typed]) => [typeMs(typed, 60), 1900]), live, lines.length * 2 - 1)
  const [typed, made] = lines[Math.floor(at / 2)]
  const writing = at % 2 === 0
  const text = useTyped(typed, writing, 60)
  const shown = writing ? text : typed
  return (
    <Col className="h-[7.5rem] justify-center">
      <p className="flex min-h-9 items-center gap-1.5 rounded-xl border bg-popover px-3 py-2 text-control leading-snug text-foreground">{key && <Kbd>{key}</Kbd>}<span>{shown}<Caret key={shown.length} on={writing} /></span></p>
      <div className="h-7">
        <AnimatePresence mode="wait">{!writing && <motion.div key={typed} {...rise}><Row><Check className="size-3.5 shrink-0 text-(--mf-accent-words)" strokeWidth={3} /><span className="min-w-0 truncate">{made}</span></Row></motion.div>}</AnimatePresence>
      </div>
    </Col>
  )
}

/** A line with a slip underlined, what the underline says when pointed at, then the line put right. */
const ProofreadDemo: Demo = ({ live }) => {
  const at = useSteps([1300, 2200, 300], live)
  return (
    <Col className="h-[7.5rem] justify-center">
      <p className="flex min-h-9 items-center gap-1 rounded-xl border bg-popover px-3 py-2 text-control leading-snug text-foreground">I took a <span className={at < 2 ? 'mf-grammar' : undefined}>{at < 2 ? 'screen shot' : 'screenshot'}</span> of it.</p>
      <div className="h-12">
        <AnimatePresence mode="wait">
          {at === 1 && <motion.div key="why" {...rise} className="w-fit rounded-tip border bg-popover px-2.5 py-1.5 text-meta text-foreground">Word choice<span className="block text-muted-foreground">Right-click › Change to “screenshot”</span></motion.div>}
          {at === 2 && <motion.div key="put" {...rise}><Row><Check className="size-3.5 shrink-0 text-(--mf-accent-words)" strokeWidth={3} />Put right</Row></motion.div>}
        </AnimatePresence>
      </div>
    </Col>
  )
}
const SearchWordsDemo = typedIn('⌘K', [['rating:5', 'Dune, five stars'], ['author:le guin', 'The Dispossessed'], ['kind:quote', 'Only your quotes']])
const TypedMarksDemo = typedIn(null, [['- [ ] Water the fern', 'A box to tick'], ['[!tip] Soak it first', 'A callout'], ['Ferns like shade[^1]', 'A footnote']])
const AskKDemo = typedIn('⌘K', [['christmas', 'Go to 25 December'], ['20 min', 'The tasks that fit'], ['focus 20m', 'A session starts']])
const TellItDemo = typedIn('⌘K', [['friday 3pm', 'Moved to Friday 15:00'], ['+1h', 'Moved to Friday 16:00'], ['45 min', 'Takes 45 min']])
const EventWordsDemo = typedIn(null, [['Lunch with Sam fri 1-2pm @Cafe', 'Friday 13:00 to 14:00, at Cafe'], ['Band practice every other friday', 'Every 2 weeks, on Friday']])
const CreditDemo = typedIn(null, [['“So it goes.” - Kurt Vonnegut, Slaughterhouse-Five', 'Said by Kurt Vonnegut']])

export const DEMOS: Record<string, Demo> = {
  proofread: ProofreadDemo, searchwords: SearchWordsDemo, typedmarks: TypedMarksDemo, askk: AskKDemo, tellit: TellItDemo, eventwords: EventWordsDemo, credit: CreditDemo,
  ribbon: RibbonDemo, tilt: TiltDemo,
  taskwords: TaskWordsDemo, pdfcard: PdfCardDemo, feed: FeedDemo, lookitup: LookItUpDemo,
  calls: CallsDemo, voicenote: VoiceNoteDemo, untitled: UntitledDemo, writinghelp: WritingHelpDemo, faces: FacesDemo, reminders: RemindersDemo, away: AwayDemo,
  hint: HintDemo, chaptercards: ChapterCardsDemo, anotherway: AnotherWayDemo, weekparagraph: WeekParagraphDemo, sun: SunDemo, split: SplitDemo, finder: FinderDemo, share: ShareDemo,
  offers: OffersDemo,
  scan: ScanDemo,
  dates: DatesDemo,
  pace: PaceDemo, spotlight: SpotlightDemo, services: ServicesDemo, readaloud: ReadAloudDemo, picturewords: PictureWordsDemo, translate: TranslateDemo,
  box: BoxDemo, timer: TimerDemo, letter: LetterDemo, clue: ClueDemo, tagtask: TagTaskDemo, remind: RemindDemo, comingback: ComingBackDemo, onetask: OneTaskDemo, merge: MergeDemo,
  board: BoardDemo, versions: VersionsDemo, find: FindDemo, aliases: AliasesDemo, calc: CalcDemo, fold: FoldDemo, bit: BitDemo, glossary: GlossaryDemo,
  review: ReviewDemo, cloze: ClozeDemo, context: ContextDemo, queue: QueueDemo, wrong: WrongDemo, suspend: SuspendDemo, questions: QuestionsDemo,
  checkback: CheckBackDemo, properties: PropertiesDemo, kinds: KindsDemo, practiseit: PractiseItDemo, goals: GoalsDemo, goaltime: GoalTimeDemo, matrix: MatrixDemo, overdays: OverDaysDemo, routines: RoutinesDemo, focus: FocusDemo, later: LaterDemo,
  dailygem: DailyGemDemo, camefrom: CameFromDemo,
  pages: PagesDemo, year: YearDemo, milestones: MilestonesDemo, book: BookDemo, wrapped: WrappedDemo, map: MapDemo,
  stickies: StickiesDemo, recordings: RecordingsDemo, window: WindowDemo, safe: SafeDemo, lock: LockDemo,
  vault: VaultDemo, files: FilesDemo, embeds: EmbedsDemo,
  linecards: LineCardsDemo, slipping: SlippingDemo, practice: PracticeDemo, blurt: BlurtDemo, reviewreminder: ReminderDemo, learnhaligtree: LearnDemo,
  learnmode: LearnModeDemo, typed: MeaningDemo, practisetag: PractiseDemo, star: StarDemo, cardpicture: CardPictureDemo, studyyear: StudyYearDemo, howitdecides: HowDemo, tagpriority: PriorityDemo, listcards: ListDemo, strength: StrengthDemo, fit: FitDemo, daysinarow: DaysDemo,
  rounds: RoundsDemo, lengths: LengthsDemo, writeday: WriteDayDemo, linetasks: LineTasksDemo, closeday: CloseDayDemo, frog: FrogDemo, '135': OneThreeFiveDemo, pickup: PickupDemo, countin: CountInDemo,
  drawings: DrawingsDemo, collect: CollectDemo, videotext: VideoTextDemo, pinch: PinchDemo, gempicks: GemPicksDemo, letgo: LetGoDemo, projectpicker: ProjectPickerDemo, prioritytick: PriorityTickDemo, projectboard: ProjectBoardDemo,
  books: CoversDemo,
  calendar: MonthDemo, stats: StatsDemo, maccalendar: MacCalendarDemo, digest: DigestDemo, notch: TimerPlacesDemo, news: NewsDemo, bin: BinDemo
}
