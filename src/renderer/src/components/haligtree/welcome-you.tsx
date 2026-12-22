import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Lightbulb } from 'lucide-react'
import { EASE, still as calm } from '@/lib/motion'
import { chime } from '@/lib/sound'
import type { Setup } from '@/lib/onboarding'
import { haligtree, unloaded, useLive, type Item } from '@/lib/haligtree'
import { keyFor } from '@/lib/keys'
import { Kbd, refuse, TYPED_MARKS, TypedMark } from './ui'
import { dated, dayjs } from '../../../../main/dates'
import { DatePicker } from './date-picker'
import { HashField, isTag } from './hash-field'
import { LogLine } from './goals-view'
import { GoalCardPreview } from './goal-beacon'
import { Float } from './memory-postcard'
import { sourceFrom } from './welcome-import'
import { seeded, typingWaits } from '@/lib/typing'
import { APP_NAME } from '../../../../main/name'
import { quoted } from '../../../../main/clip'

/**
 * The welcome's first questions, before anything is shown: what Haligtree is for
 * and what you used before; then a first space (a #tag, and for a course its
 * exam date) and a goal, both optional. Every answer is kept as it is given
 * (onboarding.ts, setup); Next then acts on them at once and says what was
 * done (Payoff), each with its own Undo. Nothing here is required: with
 * nothing answered, Next goes straight on.
 */

type Use = NonNullable<Setup['use']>
const USES: [Use, string][] = [['study', 'Study'], ['work', 'Work'], ['writing', 'Writing and reading'], ['life', 'Everyday life']]
const FROM = ['Anki', 'Obsidian', 'Notion', 'Todoist', 'Raycast', 'Apple Notes', 'Paper', 'Nothing yet']
/** A first #tag to start from, by what Haligtree is for. */
const SPACES: Record<Use, string[]> = {
  study: ['biology', 'history', 'maths'],
  work: ['project', 'clients', 'meetings'],
  writing: ['reading', 'essay', 'draft'],
  life: ['home', 'health', 'travel']
}

/** What was made from the answers, so it is made once, follows a changed answer, and can be taken back. */
type Made = NonNullable<Setup['made']>
/** A thing made from the answers that can be undone on its own. */
type Piece = 'sidebar' | 'exam' | 'goal'

/** The day a goal is for: the day asked, else the exam's, else three months on. */
// A day already gone (kept from a welcome seen before) is not a goal's day: three months on instead.
const goalDay = (setup: Setup): string => {
  const picked = setup.goalBy ?? setup.exam
  return dayjs(picked && !dayjs(picked).isBefore(dayjs(), 'day') ? picked : dayjs().add(3, 'month')).format('YYYY-MM-DD')
}

/**
 * What was answered, done: the first tag's exam date, and the goal. Every
 * book's sidebar is the same, so no answer changes it. Safe to
 * run again: each thing is made once, follows an answer changed since, and a
 * piece undone (`undone`) is taken back and left alone. Gives the answers back
 * with what was made, to keep.
 */
export async function applySetup(setup: Setup): Promise<Setup> {
  const made: Made = { ...setup.made }
  const off = new Set(setup.undone ?? [])
  // The exam date, on the tag it is for.
  const exam = setup.space && setup.exam && !off.has('exam') ? setup.space : null
  if (made.examTag && made.examTag !== exam) await haligtree.setTag(made.examTag, { examAt: null })
  if (exam) await haligtree.setTag(exam, { examAt: setup.exam })
  made.examTag = exam
  // The goal: made once; a changed name or day makes it again, undone takes it away.
  const title = !off.has('goal') ? setup.goal?.trim() || null : null
  // No day picked, or one gone by: the three months counted once, when it was made. Counted again from each new today,
  // it read as a changed answer every day, and leaving a replayed welcome took the goal away (its log too) and made it
  // again (10 Nov; 17 to 19 Nov "learn Spanish", picked for 14 Oct, was made again each day the welcome was left).
  const asked = setup.goalBy ?? setup.exam
  const by = asked && !dayjs(asked).isBefore(dayjs(), 'day') ? goalDay(setup) : made.goalBy ?? goalDay(setup)
  if (made.goalId && title && (title !== made.goalTitle || by !== made.goalBy)) {
    // A changed answer changes the goal it made, in place: its log, card and colour stay. One in the Bin stays there.
    const goal = await haligtree.item(made.goalId)
    if (goal && !(goal as { binnedAt?: string | null }).binnedAt) {
      if (title !== made.goalTitle) await haligtree.saveItem(made.goalId, { title })
      if (by !== made.goalBy) await haligtree.goalDates(made.goalId, { target: by })
      made.goalTitle = title
      made.goalBy = by
    } else if (goal || title !== made.goalTitle) made.goalId = null
    // Already gone: you took it away yourself, and the welcome never brings it back.
    else return { ...setup, undone: [...off, 'goal'], made: { ...made, goalId: null, goalTitle: null, goalBy: null } }
  } else if (made.goalId && !title) {
    // Undone on the summary, or its answer cleared: the one thing the welcome takes away, because you asked.
    await haligtree.dropGoal(made.goalId)
    made.goalId = null
  }
  if (title && !made.goalId) {
    made.goalId = await haligtree.newGoal(title, by)
    made.goalTitle = title
    made.goalBy = by
    // Its real card comes out on the desktop now, and stays out: the summary points at it (Welcome tucks it away on the other pages).
    if (made.goalId) await haligtree.setBeacon(made.goalId, 'always')
  }
  if (!made.goalId) made.goalTitle = made.goalBy = null
  return { ...setup, made }
}

/** Whether anything was answered that Haligtree can act on. */
export const answered = (setup: Setup): boolean =>
  !!(setup.use || setup.space || setup.goal?.trim() || setup.from.some((one) => one !== 'Nothing yet'))

/** What Haligtree will do for each use: the outcome a person came for, not how the app is arranged. */
const USE_DOES: Record<Use, string> = {
  study: 'Turn what you read into questions, and “Review” asks them back, waiting longer each time you remember them, up to the exam.',
  work: 'A task you jot down lands on its day. One made from a note keeps a link back to it.',
  writing: 'Lines you keep from your reading wait as gems, ready to pull into whatever you are drafting.',
  life: 'A recipe, a plan, a line from a film: one key from any app, and it is kept and findable.'
}
const USE_SAID: Record<Use, string> = { study: 'studying', work: 'work', writing: 'writing and reading', life: 'everyday life' }
/** For someone coming from each tool: one way of working that carries over. Advice, not something set up, so it is shown apart from the ticks. */
const FROM_SAID: Record<string, string> = {
  Anki: 'Cards still wait longer each time you remember them, and each one keeps the note it came from.',
  Obsidian: 'Type [[ or @ to link notes, and “Map” draws every note and its links.',
  Notion: 'Type / for headings, tables and more, as you are used to.',
  Todoist: 'Type a task with its day, like “call Sam friday 3pm”, and it lands on that day.',
  // Quick capture is opened, sent and put away the way Raycast is (App.tsx: ⌘↵ sends, the box is put away and the app you came from has the focus again). No import from Raycast is claimed: there is none.
  Raycast: 'Quick capture opens the same way: press ⌘. over any app, type, then ⌘↵, and you are back where you were.',
  'Apple Notes': 'One key from any app opens quick capture, with nothing to open first.',
  Paper: 'Write as freely as on paper, and everything stays searchable.'
}

/** The keys a tip names, as they are pressed now (changed in Settings, the new ones). */
const TIP_KEYS = ['⌘.', '⌘↵']
const keyNow = (keys: string): string => keyFor(keys) || keys

/** A tip for each tool you came from, the step to bring its notes over on the first. */
function tipsOf(setup: Setup): { tool: string; line: string }[] {
  const from = setup.from.filter((one) => one !== 'Nothing yet' && FROM_SAID[one])
  const source = sourceFrom(setup.from)
  // The step to bring notes over goes under the app they come from, never under one with nothing to bring (Raycast, Todoist).
  return from.map((tool) => ({ tool, line: `${TIP_KEYS.reduce((line, keys) => line.replaceAll(keys, keyNow(keys)), FROM_SAID[tool])}${tool === source ? ` Bringing your ${source} notes over is one step at the end.` : ''}` }))
}

/** A mark a tip says to type, standing alone between spaces, so a slash or @ inside a word stays text. */
const typedAlone = `(?<=\\s)(?:${TYPED_MARKS.map((mark) => mark.replace(/[[/]/g, '\\$&')).join('|')})(?=\\s)`

/** A tip's line with its keys drawn as keys and the marks you type drawn as code. */
function TipLine({ line }: { line: string }): React.JSX.Element {
  const keys = TIP_KEYS.map(keyNow).filter(Boolean)
  const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const parts = line.split(new RegExp(`(${[...keys.map(escape), typedAlone].join('|')})`)).filter(Boolean)
  return <>{parts.map((part, i) => (keys.includes(part) ? <Kbd key={i} className="mx-[0.1em] h-[1.3em] min-w-[1.3em] translate-y-[-0.08em] rounded-[0.3em] px-[0.3em] align-middle text-[0.72em]">{part}</Kbd> : TYPED_MARKS.includes(part) ? <TypedMark key={i}>{part}</TypedMark> : part))}</>
}

/** A line of the summary: what was done, in a bold lead-in and a plain line, and the piece Undo takes back. */
type Row = { id: string; lead: string; line: string; piece?: Piece; undone?: boolean; /** A goal's title: how to log progress on it is said under its line. */ goal?: string }

/** What Haligtree did with the answers, a line each, from what was made. */
export function rowsOf(setup: Setup): Row[] {
  const made = setup.made ?? {}
  const off = new Set(setup.undone ?? [])
  const rows: Row[] = []
  const use = setup.use
  // What Haligtree will do for what it is for: the outcome, not how the sidebar was arranged for it (Settings, Sidebar, changes that).
  if (use) rows.push({ id: 'use', lead: `Ready for ${USE_SAID[use]}.`, line: USE_DOES[use] })
  if (setup.space) {
    rows.push({ id: 'tag', lead: `#${setup.space} is ready when you need it.`, line: 'Add it to anything you catch. Tags are easy to rename or drop later.' })
    if (setup.exam) {
      const days = dayjs(setup.exam).startOf('day').diff(dayjs().startOf('day'), 'day')
      rows.push({ id: 'exam', lead: `#${setup.space} counts down to your exam.`, line: off.has('exam') ? 'No exam date on it now.' : `${dated(setup.exam, 'dddd D MMMM')}, ${days === 1 ? 'tomorrow' : `${days} days away`}. Its page shows how ready you are.`, piece: 'exam', undone: off.has('exam') })
    }
  }
  if (setup.goal?.trim()) {
    const by = made.goalBy ?? goalDay(setup)
    const days = dayjs(by).diff(dayjs().startOf('day'), 'day')
    rows.push({ id: 'goal', lead: `${quoted(setup.goal.trim(), 80)} is on your Goals page.`, line: off.has('goal') ? 'Taken off again.' : `${days} days to go, until ${dated(by, 'D MMMM')}.`, piece: 'goal', undone: off.has('goal'), goal: setup.goal.trim() })
  }
  return rows
}

/** What a log line says was done, in the example: anything fits after the colon. */
const DID = 'an hour on it today'

/**
 * The answers paid off, at once: each thing Haligtree just did with them, a line
 * each, coming in one after another, every one with its own Undo (and Redo),
 * and the goal on its road. Nothing here waits for the welcome to end.
 */
export function Payoff({ setup, onChange, onBack, still }: { setup: Setup; onChange: (next: Setup) => void; onBack: () => void; still: boolean }): React.JSX.Element {
  const [busy, setBusy] = useState<string | null>(null)
  // The goal the answers made, as it is in the book now: binned, archived or ended since, the page says so
  // (a welcome played again said "is on your Goals page" of a goal long gone).
  const goals = useLive(() => haligtree.items('goal'), [] as Item[], [], ['item'])
  const madeGoal = setup.made?.goalId
  const now = madeGoal && !unloaded(goals) ? goals.find((one) => one.id === madeGoal) : undefined
  const fate = !madeGoal || unloaded(goals) || (setup.undone ?? []).includes('goal') ? null
    : !now ? 'It is in the Bin now.' : now.archivedAt ? 'It is archived now.' : now.closedAt ? 'It has ended: kept under “Ended” in Goals.' : null
  const rows = rowsOf(setup).map((row) => (row.id === 'goal' && fate ? { ...row, lead: `${quoted(row.goal, 80)} was a goal.`, line: fate, goal: undefined, piece: undefined } : row))
  const tips = tipsOf(setup)
  const flip = async (piece: Piece, undo: boolean): Promise<void> => {
    setBusy(piece)
    const undone = undo ? [...new Set([...(setup.undone ?? []), piece])] : (setup.undone ?? []).filter((one) => one !== piece)
    try {
      onChange(await applySetup({ ...setup, undone }))
      chime(undo ? 'undo' : 'settled')
    } finally {
      setBusy(null)
    }
  }
  const goal = setup.made?.goalId && setup.made.goalBy && !fate ? setup.made : null
  return (
    <div data-payoff className="flex w-full max-w-[52rem] flex-col gap-[clamp(0.75rem,2.4vh,1.25rem)]">
      {rows.map((row, i) => (
        <motion.div key={row.id} data-made={row.id} className="flex items-start gap-3"
          initial={still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE, delay: still ? 0 : 0.15 + i * 0.22 }}>
          <span className={`mt-[0.3em] flex size-5 shrink-0 items-center justify-center rounded-full transition-colors duration-200 ${row.undone ? 'bg-foreground/10 text-(--mf-wl-quiet)' : 'bg-primary text-primary-foreground'}`}>
            <Check className="size-3.5" strokeWidth={2.6} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className={`font-heading text-[clamp(1.125rem,min(2.2vw,3.2vh),1.5rem)] leading-tight transition-colors duration-200 ${row.undone ? 'text-(--mf-wl-quiet) line-through decoration-foreground/30' : 'text-foreground'}`}>{row.lead}</p>
            <p className="text-[clamp(1rem,min(1.8vw,2.6vh),1.1875rem)] leading-snug text-(--mf-wl-body)">{row.line}</p>
            {/* How to log progress on it, with the line itself as quick capture shows it, and where it goes. */}
            {row.goal && !row.undone && (
              <p data-goal-how className="mt-1.5 text-[clamp(1rem,min(1.8vw,2.6vh),1.1875rem)] leading-relaxed text-foreground">
                <strong className="font-semibold">Made progress?</strong> Write it in quick capture, starting with the goal’s name: <LogLine goal={row.goal} did={DID} />. It is added to the goal’s progress log on your Goals page.
              </p>
            )}
            {/* The real card, out on the desktop: said on its own line, so it is looked for. */}
            {row.goal && !row.undone && goal && (
              <p data-goal-sticky className="mt-1.5 text-[clamp(1rem,min(1.8vw,2.6vh),1.1875rem)] leading-relaxed text-foreground">
                <strong className="font-semibold">Look at the right of your screen.</strong> Its card is on your desktop now, so the goal stays in sight. Drag it anywhere. On the next pages it folds into a pill at the edge, with its days left.
              </p>
            )}
          </div>
          {row.piece && (
            <button type="button" disabled={busy === row.piece} onClick={() => void flip(row.piece!, !row.undone)}
              className="mt-0.5 flex h-8 shrink-0 items-center rounded-[0.6rem] px-3 text-[0.9375rem] text-(--mf-wl-body) transition-colors hover:bg-foreground/[0.06] hover:text-foreground active:scale-[0.97] disabled:opacity-50">
              {row.undone ? 'Redo' : 'Undo'}
            </button>
          )}
        </motion.div>
      ))}
      {/* Tips for the tools you came from: advice, not something done, so no tick; set apart below. */}
      {tips.map((tip, i) => (
        <motion.div key={tip.tool} data-tip={tip.tool} className="flex max-w-[40rem] items-start gap-3 rounded-xl bg-foreground/[0.045] px-4 py-3"
          initial={still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE, delay: still ? 0 : 0.15 + (rows.length + i) * 0.22 }}>
          <Lightbulb className="mt-[0.2em] size-[1.125rem] shrink-0 text-(--mf-wl-body)" strokeWidth={2} />
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="text-[0.875rem] font-semibold text-(--mf-wl-body)">From {tip.tool}</p>
            <p className="text-[clamp(1rem,min(1.8vw,2.6vh),1.1875rem)] leading-snug text-foreground"><TipLine line={tip.line} /></p>
          </div>
        </motion.div>
      ))}
      <motion.p className="text-[clamp(1rem,min(1.8vw,2.6vh),1.1875rem)] text-(--mf-wl-body)" initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, delay: still ? 0 : 0.2 + (rows.length + tips.length) * 0.22, ease: [0.42, 0, 0.58, 1] as const }}>
        You can change all of it later in “Settings”.{' '}
        <button type="button" onClick={onBack} className="rounded-sm underline decoration-current/30 underline-offset-4 transition-colors hover:text-foreground hover:decoration-current/60">Change my answers</button>
      </motion.p>
    </div>
  )
}

/** Goals people set, typed into the empty goal field one after another: the one for what Haligtree is for first. */
const EXAMPLE_GOALS = ['Finish reading The Godfather', 'Watch every Studio Ghibli film', 'Read the whole Dune saga', 'Learn the Imperial March on piano', 'Run a 5K like Forrest Gump']

/** Tags people make, typed into the empty field one after another. */
const OWN_TAGS = ['reading-list', 'side-project', 'big-ideas', 'chapter-3']

/**
 * A placeholder that types itself: each example typed in a person's rhythm
 * (lib/typing.ts), held to be read, cleared, and the next. `still` (Motion off,
 * the field focused or filled) stops it on `rest`; with Motion off from the
 * start it shows the first example whole.
 */
function useTypedHint(words: string[], still: boolean, rest: string): string {
  const [shown, setShown] = useState(() => (calm() ? words[0] : ''))
  const [stopped, setStopped] = useState(false)
  useEffect(() => {
    if (still) return void setStopped(true)
    setStopped(false)
    if (calm()) return void setShown(words[0])
    const random = seeded(7)
    const timers: ReturnType<typeof setTimeout>[] = []
    // It starts once the page's headline has been glanced at: nothing on the page moves while it is.
    let at = 1900
    // Four rounds through the list, then it rests on the first, whole.
    for (let round = 0; round < 4; round++) {
      for (const word of words) {
        typingWaits(word, random, 1.4).forEach((wait, i) => {
          at += wait
          timers.push(setTimeout(() => setShown(word.slice(0, i + 1)), at))
        })
        at += 1700
        timers.push(setTimeout(() => setShown(''), at))
        at += 350
      }
    }
    timers.push(setTimeout(() => setShown(words[0]), at))
    return () => timers.forEach(clearTimeout)
  }, [still]) // eslint-disable-line react-hooks/exhaustive-deps
  return stopped ? rest : shown
}

// The chips at the size of the step's one question: large enough to be the page, as Name it's field is.
const CHIP = 'flex h-11 cursor-pointer items-center gap-2 rounded-full border px-6 text-[1.0625rem] transition-[background-color,border-color,color,transform,scale] duration-150 active:scale-[0.97]'
export const FIELD = 'h-10 min-w-0 rounded-lg border border-foreground/15 bg-popover px-3 text-[0.9375rem] text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-foreground/30'
/** A written answer's field, as Name it's: tall, at the size of what is said in it. */
const BIG_FIELD = `${FIELD} h-14 w-full text-[1.25rem]`

/** One width ticked or not: the tick has its room, and the words slide over for it. Grown by it, “Apple Notes” dropped to the next line under the pointer (22 Dec). */
function Pick({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }): React.JSX.Element {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`${CHIP} relative ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-foreground/15 text-foreground hover:bg-foreground/[0.05]'}`}>
      <Check aria-hidden className={`absolute left-3.5 size-4 transition-opacity duration-150 ${on ? '' : 'opacity-0'}`} strokeWidth={2.6} />
      <span className={`transition-transform duration-150 ${on ? 'translate-x-2.5' : ''}`}>{children}</span>
    </button>
  )
}

/** The five questions, one to a page: each its title, the one line under it, and what is shown beside it. */
export type Question = 'mind' | 'use' | 'from' | 'tag' | 'goal'
export const QUESTIONS: Question[] = ['mind', 'use', 'from', 'tag', 'goal']
const ASKED: Record<Question, { title: string; line: (setup: Setup) => string }> = {
  mind: { title: 'What’s on your mind?', line: () => 'It becomes your first note. Old notes can come over at the end.' },
  use: { title: `What is ${APP_NAME} for, mostly?`, line: () => 'Pick the one that fits best, or none.' },
  from: { title: 'What did you use before?', line: () => 'Any that apply. Each brings a way of working that carries over.' },
  tag: { title: 'Your first tag.', line: (setup) => (setup.use === 'study' ? 'One word for a course, to gather its notes and count down to its exam.' : 'One word to gather the notes of a project, a book or a subject.') },
  goal: { title: 'A goal, if you have one.', line: () => 'It counts down on your desktop, so it stays in sight.' }
}
export const askedOf = (q: Question, setup: Setup): { title: string; line: string } => ({ title: ASKED[q].title, line: ASKED[q].line(setup) })

/**
 * One question of About you, as Name it is set: its answer under the step's words (`answer`), and beside them the one
 * thing it makes (`side`): your note in the Inbox, what Haligtree will do for what it is for, the way of working that carries
 * over, the tag on a note, the goal's card on the desktop. Before anything is answered the side shows an example,
 * lighter and said to be one. Return in a field keeps it and goes on (`onNext`), as on Name it.
 */
export function useYouQuestion({ q, setup, onChange, still, onNext }: { q: Question; setup: Setup; onChange: (next: Setup) => void; still: boolean; onNext: () => void }): { answer: ReactNode; side: ReactNode } {
  const set = (patch: Partial<Setup>): void => {
    chime('tap')
    onChange({ ...setup, ...patch })
  }
  const use = setup.use ?? 'life'
  const picks = SPACES[use]
  const space = setup.space ?? ''
  // Your own tag as it is typed; kept (Enter, or leaving the field) it becomes a chip.
  const [own, setOwn] = useState('')
  const [focused, setFocused] = useState(false)
  // Examples type themselves into the empty field, as quick capture's hints do; it stops once you are in it.
  const hint = useTypedHint(OWN_TAGS, still || q !== 'tag' || focused || !!own, 'your own tag')
  // The goal field types its examples the same way, until you are in it.
  const [inGoal, setInGoal] = useState(false)
  const goalHint = useTypedHint(EXAMPLE_GOALS, still || q !== 'goal' || inGoal || !!setup.goal, 'Your goal')
  // While an example types itself into the empty field, the card shows it too, marked as an example, so the card is seen
  // before a goal comes to mind. Between examples it keeps the last one, so it never blinks out. Never saved: only shown.
  const lastExample = useRef(EXAMPLE_GOALS[0])
  if (goalHint && goalHint !== 'Your goal') lastExample.current = goalHint
  const example = !setup.goal && !inGoal ? (goalHint && goalHint !== 'Your goal' ? goalHint : lastExample.current) : ''
  // The goal as its card on the desktop, once typing pauses: what will sit there, in your words.
  const [shownGoal, setShownGoal] = useState(setup.goal?.trim() ?? '')
  useEffect(() => {
    const goal = setup.goal?.trim() ?? ''
    const timer = setTimeout(() => setShownGoal(goal), goal ? 400 : 0)
    return () => clearTimeout(timer)
  }, [setup.goal])
  // The first note's words as typed, and the line kept as it: held here, not in the field, so Back to the question finds
  // them as they were left (the field is drawn again for each visit).
  const [mind, setMind] = useState('')
  const [mindKept, setMindKept] = useState('')
  // The answers as they are now, for a keeping that ends after its question has turned (Return goes on at once): it adds
  // the first note to these, never to the answers as they were when Return was pressed.
  const latest = useRef(setup)
  latest.current = setup
  const keepOwn = (): boolean => {
    const tag = own.replace(/-+$/, '')
    if (!tag) return true
    if (!isTag(tag)) return (chime('nope'), false)
    setOwn('')
    set({ space: tag })
    return true
  }
  const lastFrom = [...setup.from].reverse().find((one) => FROM_SAID[one])
  const answer: Record<Question, ReactNode> = {
    mind: <FirstCapture setup={setup} text={mind} onText={setMind} kept={mindKept} onKept={setMindKept} onMade={(firstId) => onChange({ ...latest.current, made: { ...latest.current.made, firstId } })} onNext={onNext} />,
    use: <Chips>{USES.map(([id, label]) => <Pick key={id} on={setup.use === id} onClick={() => set({ use: setup.use === id ? null : id })}>{label}</Pick>)}</Chips>,
    from: (
      <Chips>
        {FROM.map((name) => {
          const on = setup.from.includes(name)
          // Nothing yet stands alone; anything else takes it away.
          const next = on ? setup.from.filter((one) => one !== name) : name === 'Nothing yet' ? [name] : [...setup.from.filter((one) => one !== 'Nothing yet'), name]
          return <Pick key={name} on={on} onClick={() => set({ from: next })}>{name}</Pick>
        })}
      </Chips>
    ),
    tag: (
      <div className="flex flex-col gap-3">
        <Chips>
          {picks.map((tag) => <Pick key={tag} on={space === tag} onClick={() => set({ space: space === tag ? null : tag })}>#{tag}</Pick>)}
          {/* Your own, once kept: a chip like the others, picked. */}
          {space && !picks.includes(space) && <Pick on onClick={() => set({ space: null })}>#{space}</Pick>}
        </Chips>
        <HashField aria-label="Your own tag" placeholder={hint} value={own} maxLength={41}
          onFocus={() => setFocused(true)}
          className={`${FIELD} h-11 w-[min(16rem,100%)] text-[1.0625rem] focus-within:border-foreground/30`}
          onChange={setOwn}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            event.stopPropagation()
            // Kept, then on; refused (not a tag), it stays to be put right.
            if (keepOwn() && !own) onNext()
          }}
          onBlur={() => (setFocused(false), keepOwn())} />
        {use === 'study' && space && (
          <DatePicker value={setup.exam} onChange={(exam) => set({ exam })} placeholder="Exam date" suggest={['in 1 month', 'in 3 months']} className="h-11 w-fit border border-foreground/15 bg-popover" />
        )}
      </div>
    ),
    goal: (
      <div className="flex flex-col gap-3">
        <input aria-label="A goal" autoFocus className={BIG_FIELD} placeholder={goalHint} value={setup.goal ?? ''} maxLength={120}
          onFocus={() => setInGoal(true)} onBlur={() => (setInGoal(false), setShownGoal(setup.goal?.trim() ?? ''))}
          onKeyDown={(event) => void (event.key === 'Enter' && (event.preventDefault(), event.stopPropagation(), setShownGoal(setup.goal?.trim() ?? ''), onNext()))}
          onChange={(event) => onChange({ ...setup, goal: event.target.value || null })} />
        {setup.goal && (
          // Read as one sentence, "Finish reading The Godfather by 26 Oct": the "by" said once, here, and not
          // again when the goal already has one ("…by June") or in the picker's own empty words.
          <span className="flex items-center gap-2">
            {!/\bby\b/i.test(setup.goal) && <span data-goal-by className="text-[1.125rem] text-(--mf-wl-body)">by</span>}
            <DatePicker value={setup.goalBy ?? setup.exam ?? null} onChange={(goalBy) => (goalBy && dayjs(goalBy).isBefore(dayjs(), 'day') ? refuse('Pick a day from today on') : set({ goalBy }))} placeholder="a date" suggest={['in 1 month', 'in 3 months', 'in 6 months']} className="h-11 border border-foreground/15 bg-popover" />
          </span>
        )}
      </div>
    )
  }
  const tagShown = space || own.replace(/-+$/, '')
  const side: Record<Question, ReactNode> = {
    mind: <Slip head="Inbox · just now" said={mind.trim() || 'Call the dentist before Friday'} example={!mind.trim()} caption="It waits in your Inbox, with everything you catch later." still={still} />,
    use: <Slip head={`For ${USE_SAID[setup.use ?? 'study']}`} said={USE_DOES[setup.use ?? 'study']} example={!setup.use} caption="What it will do for you, from the first day." still={still} />,
    from: <Slip head={`From ${lastFrom ?? 'Obsidian'}`} said={<TipLine line={tipsOf({ ...setup, from: [lastFrom ?? 'Obsidian'] })[0]?.line ?? ''} />} example={!lastFrom} caption="A way of working that carries over." still={still} />,
    tag: <Slip head="A note, tagged" said={<>Chapter notes, and the questions they raised <span className="text-[color-mix(in_oklab,var(--primary)_80%,var(--foreground))]">#{tagShown || picks[0]}</span></>} example={!tagShown} caption="Add it to anything you catch. Tags are easy to rename or drop later." still={still} />,
    goal: <GoalOnDesk title={shownGoal || example} example={!shownGoal && !!example} by={goalDay(setup)} still={still} />
  }
  return { answer: answer[q], side: side[q] }
}

/** A question's choices, a wrapping row under its words. */
function Chips({ children }: { children: ReactNode }): React.JSX.Element {
  return <div className="flex flex-wrap items-center gap-2.5">{children}</div>
}

/**
 * What an answer makes, shown beside it as a card on the paper, floating a little as the welcome's postcard does,
 * with one line under it saying where it goes. Before an answer, an example: lighter, and said to be one.
 */
function Slip({ head, said, caption, example, still }: { head: string; said: ReactNode; caption: string; example: boolean; still: boolean }): React.JSX.Element {
  return (
    <motion.figure data-you-side data-you-example={example || undefined} className="flex w-[min(20rem,100%)] flex-col items-start gap-4"
      initial={still ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={still ? { duration: 0 } : { duration: 0.5, ease: [0.42, 0, 0.58, 1] as const, delay: 0.1 }}>
      <Float hold={false}>
        <div className="w-full -rotate-1 rounded-[8px] bg-popover px-5 py-4 shadow-(--mf-panel-shadow) transition-opacity duration-300" style={{ opacity: example ? 0.62 : 1 }}>
          <p className="text-[0.8125rem] font-semibold text-(--mf-wl-body)">{head}</p>
          <p className="mt-1.5 font-heading text-[1.25rem] leading-snug text-pretty text-foreground">{said}</p>
        </div>
      </Float>
      <figcaption className="text-[1.0625rem] leading-snug font-medium text-pretty text-foreground">
        {example && <span className="mb-1 block text-[0.8125rem] font-semibold tracking-wide text-(--mf-wl-body) uppercase">Example</span>}
        {caption}
      </figcaption>
    </motion.figure>
  )
}

/** One line, kept as your first capture once you press Return or move on; changed, the same capture changes. */
function FirstCapture({ setup, text, onText, kept, onKept, onMade, onNext }: { setup: Setup; /** Its words as typed. */ text: string; onText: (text: string) => void; /** The line kept as the first note. */ kept: string; onKept: (line: string) => void; /** The first note made: its id, kept with the answers. */ onMade: (id: string) => void; /** Return: kept, and on to the next question. */ onNext: () => void }): React.JSX.Element {
  // A welcome played again, the thought kept the first time: in its field again, never a blank one.
  const firstId = setup.made?.firstId
  useEffect(() => {
    if (!firstId || text) return
    let live = true
    void window.api.captures.list().then((rows) => {
      const line = rows.find((one) => one.id === firstId)?.label.split('\n')[0].trim()
      if (live && line) (onText(line), onKept(line))
    })
    return () => void (live = false)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // The line being kept now: Return then the field's blur as the page turns would keep it twice.
  const keeping = useRef('')
  const keep = async (): Promise<void> => {
    const line = text.trim()
    if (!line || line === kept || line === keeping.current) return
    keeping.current = line
    const body = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: line }] }] }
    if (firstId) await window.api.captures.save(firstId, { body })
    else onMade(await window.api.captures.create({ kind: 'note', body }))
    chime('send')
    onKept(line)
  }
  return (
    <span className="flex w-full min-w-0 flex-col gap-3">
      <input data-welcome-first aria-label="What's on your mind?" autoFocus className={`${BIG_FIELD} text-ellipsis`} placeholder="A thought, a worry, a reminder" value={text} maxLength={400}
        onChange={(event) => onText(event.target.value)} onBlur={() => void keep()}
        onKeyDown={(event) => void (event.key === 'Enter' && (event.preventDefault(), event.stopPropagation(), void keep(), onNext()))} />
      {/* Its room kept whether it shows, so nothing moves as it is kept. */}
      <span className="flex h-7 items-center">
        {kept && kept === text.trim() && <span data-welcome-first-kept className="flex shrink-0 items-center gap-1.5 text-[1.0625rem] font-medium whitespace-nowrap text-foreground"><Check className="size-4" /> In your Inbox</span>}
      </span>
    </span>
  )
}

/**
 * The goal you typed, as its card will sit on your desktop: the real card,
 * floating a little like the postcard, beside the question, with one line
 * saying where it goes.
 */
function GoalOnDesk({ title, by, still, example = false }: { title: string; by: string; still: boolean; /** One of the typed-in examples, not your goal: shown lighter, and said to be an example. */ example?: boolean }): React.JSX.Element {
  return (
    <div aria-live="polite" inert className="pointer-events-none">
      <AnimatePresence>
        {title && (
          <motion.figure key="goal" data-goal-desk className="flex w-[15rem] flex-col items-start gap-4"
            initial={still ? { opacity: 0 } : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: still ? 0 : 8, transition: { duration: 0.18, ease: EASE } }}
            transition={still ? { duration: 0.2, ease: [0.42, 0, 0.58, 1] as const } : { duration: 0.7, ease: [0.42, 0, 0.58, 1] as const }}>
            <Float hold={false}>
              {/* Level, as a goal's card stands on the desktop (no tape and no lean: those are a note's), in the room it
                  always had here: the card is 300 by 372 now, so it is set down at two thirds. */}
              <div className="relative h-[246px] w-[201px] transition-opacity duration-300" style={{ opacity: example ? 0.62 : 1 }}>
                <div className="origin-top-left scale-[0.66]"><GoalCardPreview title={title} goalAt={by} /></div>
              </div>
            </Float>
            <figcaption data-goal-example={example || undefined} className="text-[1.0625rem] leading-snug font-medium text-pretty text-foreground">
              {example ? <><span className="mb-1 block text-[0.8125rem] font-semibold tracking-wide text-(--mf-wl-body) uppercase">Example</span>Your goal sits on your desktop like this, so it stays in sight.</> : 'It sits on your desktop, so the goal stays in sight.'}
            </figcaption>
          </motion.figure>
        )}
      </AnimatePresence>
    </div>
  )
}
