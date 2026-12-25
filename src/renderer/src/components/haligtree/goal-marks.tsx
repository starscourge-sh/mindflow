import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import {
  AppWindow, Bike, BookOpen, Brain, Briefcase, Camera, Car, ChartLine, ChefHat, CirclePlay, Code, Coffee, Dog, Dumbbell, Flag, Footprints, GraduationCap, Guitar, Hammer,
  Heart, House, ImagePlus, Info, KeyRound, Languages, Leaf, Mic, Mountain, Music, Palette, PenLine, PiggyBank, Plane, Rocket, Snowflake, Star, Sun, Target, Telescope, Trophy, Waves, type LucideIcon
} from 'lucide-react'
import { Check } from '@/components/ui/icons'
import { IconPicker } from '@/components/emoji/icon-picker'
import { saveImage } from '@/extensions/image-drop'
import { pickFiles } from '@/lib/pick-files'
import { useTypedHint } from '@/lib/typed-hint'
import { chime } from '@/lib/sound'
import { plan } from '@/lib/goal-plan'
import type { Item } from '@/lib/haligtree'
import { Island, Tip, toast } from './ui'
import { Chips } from './display'
import { OnceHint } from './page-hint'
import './goals.css'

/**
 * The marks a goal's plan is drawn with, wherever it stands: a checkpoint's stone, the circle of everything that is
 * ticked, the goal's own icon, the (i) that says what a part is, and the field whose hint types itself.
 */
/** A checkpoint: a thin outline until it is reached, then a stone with one fold, lit on one side (the owner, 24 Dec, of
 *  eight faces: "a little tacky, i want minimalist yet premium"). `goal`: the one that ended the goal, in the lime a
 *  finished timer turns to. `fresh`: just now, so it catches the light once. */
export const Stone = ({ on, fresh, goal, className }: { on: boolean; fresh?: boolean; goal?: boolean; className?: string }): React.JSX.Element => (
  <svg viewBox="0 0 24 24" aria-hidden className={`g-stone ${className ?? ''}`} data-on={on || undefined} data-goal={(on && goal) || undefined} data-fresh={(on && fresh) || undefined}>
    <path d="M12 1.6 22.4 12 12 22.4 1.6 12Z" />
    <path d="M12 1.6 22.4 12 12 22.4Z" />
  </svg>
)

/** What is pressed when it is done. `stone`: a checkpoint's mark; else the circle a task has. */
export function Tick({ on, name, onPress, stone, tip, ...rest }: { on: boolean; name: string; onPress?: () => void; stone?: boolean; tip?: string } & { [data: `data-${string}`]: string | undefined }): React.JSX.Element {
  // Pressed here, it catches the light; one that was filled as the page came does not.
  const [pressed, setPressed] = useState(false)
  const mark = (
    <button type="button" role="checkbox" aria-checked={on} aria-label={name} disabled={!onPress} className="g-tick" data-own-focus="" {...rest}
      onClick={(event) => (event.stopPropagation(), setPressed(true), onPress?.())}>
      {stone ? <Stone on={on} fresh={pressed} /> : <i><Check /></i>}
    </button>
  )
  return tip ? <Tip label={tip}>{mark}</Tip> : mark
}

/* --- A goal's icon. ----------------------------------------------------------------------------------------------- */

const LINES: Record<string, LucideIcon> = {
  flag: Flag, target: Target, trophy: Trophy, star: Star, heart: Heart, sun: Sun, briefcase: Briefcase, code: Code, 'app-window': AppWindow, rocket: Rocket, 'chart-line': ChartLine, 'piggy-bank': PiggyBank,
  car: Car, house: House, 'key-round': KeyRound, plane: Plane, mountain: Mountain, telescope: Telescope, snowflake: Snowflake, leaf: Leaf, dumbbell: Dumbbell, footprints: Footprints, bike: Bike, waves: Waves,
  'book-open': BookOpen, 'pen-line': PenLine, languages: Languages, 'graduation-cap': GraduationCap, music: Music, guitar: Guitar, palette: Palette, camera: Camera, 'circle-play': CirclePlay, mic: Mic,
  coffee: Coffee, 'chef-hat': ChefHat, dog: Dog, brain: Brain, hammer: Hammer, info: Info
}
const NAMES = Object.keys(LINES).filter((one) => one !== 'info')
const isPicture = (icon: string): boolean => icon.includes('://')

/** A goal's icon as it was chosen: a line icon in the ink, an emoji or a small picture; a flag until one is. */
export function GoalFace({ icon, large }: { icon?: string | null; large?: boolean }): React.JSX.Element {
  const Line = LINES[icon || 'flag']
  return <i className="g-face" aria-hidden data-large={large || undefined} data-goal-face={icon || 'flag'}>{Line ? <Line strokeWidth={1.75} /> : isPicture(icon!) ? <img src={icon!} alt="" /> : <b>{icon}</b>}</i>
}

/** What a goal's icon can be: one of the line icons, any emoji, or a picture of your own. */
export function GoalIcons({ item, onDone }: { item: Pick<Item, 'id' | 'goalIcon'>; onDone?: () => void }): React.JSX.Element {
  const now = item.goalIcon || 'flag'
  const [tab, setTab] = useState<'line' | 'emoji' | 'own'>(LINES[now] ? 'line' : isPicture(now) ? 'own' : 'emoji')
  const set = (icon: string): void => {
    if (icon === now) return
    chime('tap')
    void plan(item.id, 'setGoal', [{ icon: icon === 'flag' ? null : icon }])
  }
  const own = async (): Promise<void> => {
    const [file] = await pickFiles({ title: 'Choose an icon', accept: 'image/*' })
    if (!file) return
    try {
      set(await saveImage(file))
      onDone?.()
    } catch (cause) {
      chime('nope')
      toast((cause as Error).message, undefined, 'error')
    }
  }
  return (
    <div data-goal-icons className="flex flex-col gap-1.5 p-1.5">
      <Chips options={[{ id: 'line', label: 'Icons' }, { id: 'emoji', label: 'Emoji' }, { id: 'own', label: 'Your own' }]} on={(id) => id === tab} pick={(id) => (chime('tap'), setTab(id as typeof tab))} />
      {tab === 'line' ? (
        <div className="g-icons">
          {NAMES.map((name) => { const Line = LINES[name]; return <button key={name} type="button" aria-label={name.replace('-', ' ')} aria-pressed={now === name} onClick={() => set(name)}><Line strokeWidth={1.75} /></button> })}
        </div>
      ) : tab === 'emoji' ? (
        <IconPicker icon={LINES[now] || isPicture(now) ? '' : now} className="w-full! rounded-none! border-0! bg-transparent! p-0! shadow-none!" onPick={({ icon }) => icon && set(icon)} />
      ) : (
        <div className="flex items-start gap-3 px-1 py-1 text-control">
          {isPicture(now) && <GoalFace icon={now} large />}
          <span className="min-w-0 flex-1 text-meta leading-snug text-muted-foreground">A picture or a GIF. It is shown small, so a simple one works best.</span>
          <button type="button" className="g-go" onClick={() => void own()}><ImagePlus />Choose…</button>
        </div>
      )}
    </div>
  )
}

/* --- What each part is. ------------------------------------------------------------------------------------------- */

/** One line a part, said under it until “Got it”, and behind its (i) from then on. The part that asks for something comes first: what it is. */
export const WHAT = {
  done: 'One sentence you can check: what is true on the day you reach this goal.',
  points: 'Results on the way to the goal, in the order you expect them. A date is optional. The steps under one are the smaller things that lead to it. A step can belong to one of your weekly sessions, or have a day of its own; then it is also a task in Today.',
  weekly: 'Practices: what you do for this goal in a normal week, and for how long. With a time, the app asks you then; without one, it waits in Today. They stop when the goal is reached, unless you keep one going.',
  tasks: 'What is in Tasks for this goal: your practices of the next seven days, steps with a day, and any task you add here.',
  off: 'Nothing is lost: its checkpoints and its log stay with it, and you can take it back.',
  log: 'What happened, in words or a picture. Link it to a checkpoint or a step if it belongs to one. The newest one shows in the list of goals.',
  week: 'Each card is one session. Press it when it is done. Drag it to another day and only this week changes.',
  month: 'Each line is one day, and the taller it is, the more time you planned for it. Press one to see that day’s work and tick it off. A tick counts the planned time, or the timer’s if you ran it.',
  hours: 'The time of everything under “Every week”, added up for each week of the year. Drag the line to the hours you have.'
}
export type What = keyof typeof WHAT

/** The quiet (i) beside a part's name. */
export const About = ({ what }: { what: What }): React.JSX.Element => (
  <Tip label={WHAT[what]}><button type="button" data-goal-about={what} aria-label="What this is" className="g-about"><Info strokeWidth={1.75} /></button></Tip>
)
/** A part's name with its (i), and what stands at its right. */
export const PartHead = ({ what, title, children }: { what?: What; title: ReactNode; children?: ReactNode }): React.JSX.Element => (
  <h3 className="g-head">{title}{what && <About what={what} />}{children !== undefined && <span className="ml-auto flex items-center gap-2 pl-3">{children}</span>}</h3>
)
/** The same words in the page, once, for whoever sees the part for the first time. */
export const Told = ({ what, when = true, after }: { what: What; when?: boolean; after?: What }): React.JSX.Element => <OnceHint name={`goal-${what}`} said={WHAT[what]} when={when} after={after && `goal-${after}`} plain />

/* --- The fields' hints. ------------------------------------------------------------------------------------------- */

/** What each empty field types, one example after another: what is asked for first, then things people really set themselves. */
export const HINTS = {
  goal: ['Name the goal', 'Run a half marathon by 9 July', 'Read 12 books', 'Ten piano pieces by heart', 'Bake bread with real holes'],
  point: ['Name the checkpoint', '5 km without walking', 'The first three chapters', 'One piece played for somebody'],
  step: ['What has to be true by then?', 'Shoes that fit', 'The left hand on its own', 'Two quiet evenings kept free'],
  practice: ['What will you do?', 'Easy run', 'One chapter', 'Scales, slowly'],
  task: ['Name the task, and a day if it has one', 'Buy the right shoes by 12 august', 'Ask Ana to listen', 'Book the hall for 3 october'],
  log: ['What happened?', 'Twenty minutes, and it felt short', 'The hard part is done', 'Two steps back, and I know why', 'Did it tired. Still counts'],
  why: ['Why? Only if you want to say', 'It was somebody else’s goal, not mine', 'I learned what I wanted from it', 'The year turned out differently'],
  done: ['What will be true when you have reached it?', 'I cross the line, however slowly', 'Ten pieces played without the page']
}
/** An empty field's hint, typing itself one example after another (lib/typed-hint.ts); still once something is typed. */
export const useHint = (what: keyof typeof HINTS, empty: boolean): string => useTypedHint(HINTS[what], !empty, HINTS[what][0], 500)
/** The same, laid over a field that is an editor of its own (presets.tsx `PlainField`, given no placeholder). */
export function HintOver({ what, empty, className = '', children }: { what: keyof typeof HINTS; empty: boolean; className?: string; children: ReactNode }): React.JSX.Element {
  const hint = useHint(what, empty)
  return (
    <span className={`relative block min-w-0 ${className}`}>
      {children}
      {empty && <span aria-hidden data-goal-hint className="pointer-events-none absolute inset-x-0 top-0 truncate text-muted-foreground">{hint || '\u200b'}</span>}
    </span>
  )
}

/**
 * Words changed where they stand: read as words, a field once pressed. It wraps as it did and grows as you type; ↵ or a
 * press away keeps them, Esc puts them back, and emptied they are gone (`onEmpty`) or come back.
 */
export function Word({ value, label, done, onSave, onEmpty, hidden, className = '', field }: {
  value: string; label: string; done?: boolean; onSave: (words: string) => void; onEmpty?: () => void; /** Its goal is private: blurred as every private name is. */ hidden?: boolean; className?: string; field?: React.Ref<HTMLTextAreaElement>
}): React.JSX.Element {
  const [words, setWords] = useState<string | null>(null)
  const dropped = useRef(false)
  return (
    <textarea ref={field} rows={1} spellCheck={false} aria-label={label} value={words ?? value} className={`g-word ${done ? 'g-done' : ''} ${hidden ? 'private-text' : ''} ${className}`}
      onChange={(event) => setWords(event.target.value.replace(/\n+/g, ' '))}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation()
        if (event.key === 'Escape') dropped.current = true
        if (event.key === 'Enter' || event.key === 'Escape') (event.preventDefault(), event.currentTarget.blur())
        if (event.key === 'Backspace' && words === '' && onEmpty) (event.preventDefault(), event.currentTarget.blur())
      }}
      onBlur={() => {
        const now = words?.trim()
        const back = dropped.current
        dropped.current = false
        setWords(null)
        if (back || now === undefined || now === value) return
        if (now) onSave(now)
        else onEmpty?.()
      }} />
  )
}

/* --- Which line is being added. ----------------------------------------------------------------------------------- */

/** The one dashed line open to type into on a page (“cp:<goal>”, “step:<checkpoint>”…): opening one closes the other. */
export const Adding = createContext<{ on: string | null; set: (key: string | null) => void }>({ on: null, set: () => undefined })
export const useAdding = (): { on: string | null; set: (key: string | null) => void } => useContext(Adding)
export function AddingHere({ children }: { children: ReactNode }): React.JSX.Element {
  const [on, set] = useState<string | null>(null)
  return <Adding.Provider value={{ on, set }}>{children}</Adding.Provider>
}

/** A popover of a goal's plan: its groups in islands, wearing the plan's own values. */
export const POP = 'mf-goals w-64 gap-0 p-1.5 text-control [&_.mf-island]:rounded-sm'
/** One line of such a popover: its icon, its words with a quieter line under them, and a tick when it is the one. */
export function Pick({ icon, label, note, on, onPick, many }: { icon?: ReactNode; label: ReactNode; note?: ReactNode; on?: boolean; onPick: () => void; many?: boolean }): React.JSX.Element {
  return (
    <button type="button" role={many ? 'menuitemcheckbox' : 'menuitemradio'} aria-checked={!!on} onClick={onPick}
      className="flex w-full cursor-pointer items-start gap-2 rounded-sm px-2 py-1.5 text-left leading-5 transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0">
      {icon}
      <span className="min-w-0 flex-1 text-pretty">{label}{note && <span className="block text-meta leading-4 text-muted-foreground">{note}</span>}</span>
      {on && <Check />}
    </button>
  )
}
export { Island as PopIsland }
