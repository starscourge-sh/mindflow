import { motion } from 'motion/react'
import { Check, ChevronDown, FileText, Folder } from 'lucide-react'
import { haligtree, useLive, type Settings } from '@/lib/haligtree'
import { useShelf } from '@/lib/books'
import { spring } from '@/lib/motion'
import { pickSidebar, useSidebarLook, type SidebarLook } from '@/lib/sidebar-looks'
import { SECTIONS } from './places'
import { DRAWINGS, GRADIENTS, GrainFill, PAINTED } from './grain'
import { ProgressBar, type BarStyle } from './progress-bar'
import { AccentSwatches, Choices, Win, barChoices } from './settings-show'
import { CoverChoice } from './settings-looks'
import { Switch } from '@/components/ui/switch'

/**
 * The welcome's Make it yours, after the book is named: a short run of pages, each a choice or two, with a live
 * miniature of the person's own book beside it that changes as they pick, as Dia's and Arc's setup does. Every pick
 * writes the very setting Settings writes (the same pieces: the accent swatches, Covers, Progress bars), so there is
 * never a second copy of a setting. The sidebar's three looks go through lib/sidebar-looks.ts (helper L builds them).
 */

const set = (patch: Partial<Settings>): void => void haligtree.setSettings(patch)
const useSettings = (): Settings | null => useLive(haligtree.settings, null as Settings | null)

/** A step's group: its name over its choice, set as Settings sets a row's title. */
function Group({ name, line, children }: { name: string; line?: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div data-yours-group={name} className="flex flex-col">
      <p className="text-[0.9375rem] font-semibold text-foreground">{name}</p>
      {line && <p className="text-[0.875rem] leading-snug text-muted-foreground">{line}</p>}
      {children}
    </div>
  )
}

const GAP = 'flex w-[min(32rem,100%)] flex-col gap-[clamp(1rem,3vh,1.75rem)]'

// --- the steps' choices ------------------------------------------------------------

/** Accent and grain: the colour this book wears, and whether its frame has a fine grain. */
export function ColourChoices(): React.JSX.Element | null {
  const settings = useSettings()
  const book = useShelf()?.books.find((one) => one.current)
  if (!settings) return null
  const grain = settings.frameGrain !== false
  return (
    <div className={GAP}>
      {book && (
        <Group name="Accent" line="Links, ticks, the caret and what is chosen.">
          <AccentSwatches book={book} className="mt-2 -ml-1.5" />
        </Group>
      )}
      <Group name="Grain" line="A fine grain on the dark frame, like a notebook's cover. The pages stay clean.">
        <Choices label="Grain" min="9rem" on={(id) => (id === 'grain') === grain} pick={(id) => set({ frameGrain: id === 'grain', ...(id === 'grain' ? { darkFrame: true } : {}) })}
          options={[
            { id: 'grain', label: 'Grain', show: <span className="absolute inset-0 flex"><span data-frame="dark" data-frame-grain="" className="flex-1" /></span> },
            { id: 'clean', label: 'Clean', show: <span className="absolute inset-0 flex"><span data-frame="dark" className="flex-1" /></span> }
          ]} />
      </Group>
    </div>
  )
}

/** The three sidebar looks, each drawn small: what it holds, its side, inset or island (lib/sidebar-looks.ts: side and style are Settings' own; what it holds waits on helper L). */
export function SidebarChoices(): React.JSX.Element {
  const look = useSidebarLook()
  const pick = <K extends keyof SidebarLook>(key: K) => (id: string): void => pickSidebar({ [key]: id } as Partial<SidebarLook>)
  return (
    <div className={GAP}>
      <Group name="What it holds">
        <Choices label="What the sidebar holds" min="9rem" on={(id) => id === look.holds} pick={pick('holds')}
          options={[
            { id: 'everything', label: 'Everything in the sidebar', show: <Win className="absolute inset-1.5" /> },
            { id: 'notes', label: 'Notes first', show: <Win className="absolute inset-1.5"><NotesFirstSketch /></Win> }
          ]} />
      </Group>
      <Group name="Side">
        <Choices label="Sidebar side" min="9rem" on={(id) => id === look.side} pick={pick('side')}
          options={[
            { id: 'left', label: 'Left', show: <Win className="absolute inset-1.5" /> },
            { id: 'right', label: 'Right', show: <Win right className="absolute inset-1.5" /> }
          ]} />
      </Group>
      <Group name="Style">
        <Choices label="Sidebar style" min="9rem" on={(id) => id === look.style} pick={pick('style')}
          options={[
            { id: 'inset', label: 'Inset', show: <Win right={look.side === 'right'} className="absolute inset-1.5" /> },
            { id: 'island', label: 'Island', show: <Win sideCard right={look.side === 'right'} className="absolute inset-1.5" /> }
          ]} />
      </Group>
    </div>
  )
}

/** Notes first, drawn in a tile: a thin ribbon of marks down the page's edge, the note's lines beside it. */
function NotesFirstSketch(): React.JSX.Element {
  return (
    <span className="flex h-full gap-[3px] p-[3px]">
      <span className="flex w-[6px] flex-col gap-[3px] pt-[2px]">{[0, 1, 2, 3].map((n) => <i key={n} className="block size-[4px] rounded-[1px] bg-foreground/30" />)}</span>
      <span className="flex flex-1 flex-col gap-[3px] pt-[2px]">{[90, 70, 85, 60].map((w) => <i key={w} className="block h-[2px] rounded-full bg-foreground/30" style={{ width: `${w}%` }} />)}</span>
    </span>
  )
}

/** Covers (Settings' own choice), torn edges, and how a bar fills. */
export function CoverChoices(): React.JSX.Element | null {
  const settings = useSettings()
  if (!settings) return null
  return (
    <div className={GAP}>
      <Group name="Covers" line="What a note with no picture of its own wears on its card.">
        <CoverChoice settings={settings} set={set} three />
      </Group>
      <label data-yours-torn className="-mt-2 flex cursor-pointer items-center gap-3">
        <span className="relative h-9 w-12 shrink-0"><GrainFill cover={PAINTED[3]} shade="none" deep={3} /></span>
        <span className="flex flex-1 flex-col">
          <span className="text-[0.9375rem] font-semibold text-foreground">Torn edges</span>
          <span className="text-[0.875rem] leading-snug text-muted-foreground">Every cover torn round its edge, as if pulled from an old book.</span>
        </span>
        <Switch aria-label="Torn edges" checked={settings.coverTorn !== false} onCheckedChange={(coverTorn) => set({ coverTorn })} />
      </label>
      <Group name="Progress bars" line="How every bar that fills is drawn, from goals to Getting started.">
        <Choices label="Progress bars" min="5.75rem" options={barChoices} on={(id) => id === (settings.progressBars ?? 'line')} pick={(progressBars) => set({ progressBars: progressBars as Settings['progressBars'] })} />
      </Group>
    </div>
  )
}

// --- the book, small -------------------------------------------------------------

/** The painting the little book is shown on, as Arc shows its window on a painted canvas: Turner's Norham Castle, public domain (assets/painted/SOURCES.txt). */
const GROUND = PAINTED.find((one) => one.url.includes('norham')) ?? PAINTED[0]

/** The little book, on a painted ground: a real object on a canvas, never a bare box on the page. */
export function BookOnGround({ big = false }: { big?: boolean }): React.JSX.Element {
  return (
    <div data-book-ground="" className={`relative isolate overflow-hidden rounded-[18px] p-[5%] shadow-(--mf-panel-shadow) ${big ? 'w-[min(56rem,100%,calc((100vh-21rem)*1.45))]' : 'w-full'}`}>
      <GrainFill cover={GROUND} large shade="none" />
      <div className="relative flex justify-center"><BookMini big={big} /></div>
    </div>
  )
}

const COVERS = { painted: PAINTED, paper: DRAWINGS, gradients: GRADIENTS } as const
const TINTS = ['var(--tt-color-text-blue)', 'var(--tt-color-text-pink)', 'var(--tt-color-text-green)']
const CARDS = ['On reading slowly', 'Petrichor', 'Notes on Middlemarch']
const ROWS = SECTIONS.filter((one) => ['home', 'inbox', 'day', 'articles', 'nuggets', 'review', 'today'].includes(one.id))
const TREE = [{ folder: 'Reading', notes: ['Middlemarch', 'On reading slowly'] }, { folder: 'Essays', notes: ['Petrichor'] }]

/**
 * The person's own book, small and live: its name, their sidebar (side, island or inset, everything or notes first),
 * the frame and its grain, cards in the covers they chose (torn or not), a goal's bar in their style, all in their
 * theme and accent. Drawn with the app's own frame (data-frame, data-on-frame), so it is the same look, not a copy.
 * Every change glides (layout), never jumps.
 */
export function BookMini({ big = false }: { /** The last page's: larger, the book whole. */ big?: boolean }): React.JSX.Element | null {
  const settings = useSettings()
  const look = useSidebarLook()
  const book = useShelf()?.books.find((one) => one.current)
  if (!settings) return null
  const covers = COVERS[settings.coverStyle === 'paper' ? 'paper' : settings.coverStyle === 'gradients' ? 'gradients' : 'painted']
  const grain = settings.darkFrame !== false && settings.frameGrain !== false
  const island = look.style === 'island'
  const right = look.side === 'right'
  const name = book?.name ?? 'My book'
  const glide = { layout: true, transition: spring.moderate } as const
  return (
    <div data-book-mini="" data-mini-side={look.side} data-mini-style={look.style} data-mini-holds={look.holds} data-mini-grain={grain ? 'on' : 'off'}
      data-frame={settings.darkFrame === false ? undefined : 'dark'} data-frame-grain={grain ? '' : undefined}
      style={{ '--mf-frame-depth': settings.frameDepth ?? 75 } as React.CSSProperties}
      className={`relative isolate aspect-[16/10] w-full overflow-hidden [container-type:inline-size] rounded-[14px] border border-foreground/10 bg-accent shadow-(--mf-panel-shadow) ${big ? 'max-w-[52rem]' : 'max-w-[40rem]'}`}>
      <div className={`absolute inset-0 flex gap-[clamp(4px,1%,8px)] p-[clamp(4px,1%,8px)] text-[clamp(0.5625rem,1.15cqi,0.75rem)] ${right ? 'flex-row-reverse' : ''}`}>
        {look.holds === 'notes' && (
          <motion.div {...glide} data-on-frame="" className="flex w-[5%] shrink-0 flex-col items-center gap-[0.9em] pt-[2.6em] text-muted-foreground">
            {ROWS.slice(0, 6).map((row) => <row.icon key={row.id} className="size-[1.15em]" strokeWidth={1.8} />)}
          </motion.div>
        )}
        <motion.aside {...glide} data-on-frame={island ? undefined : ''}
          className={`flex w-[27%] shrink-0 flex-col gap-[0.25em] overflow-hidden px-[0.6em] pt-[0.7em] pb-[0.6em] transition-colors duration-300 ${island ? 'rounded-[10px] border bg-background text-foreground' : 'text-foreground'}`}>
          <span className={`mb-[0.6em] flex gap-[0.35em] ${right ? 'invisible' : ''}`}>{['#ff5f57', '#febc2e', '#28c840'].map((one) => <i key={one} className="block size-[0.7em] rounded-full" style={{ background: one }} />)}</span>
          {look.holds === 'everything'
            ? ROWS.map((row, n) => (
              <span key={row.id} className={`flex items-center gap-[0.55em] rounded-[0.4em] px-[0.45em] py-[0.3em] ${n === 0 ? 'bg-accent text-foreground' : 'text-muted-foreground'}`}>
                <row.icon className="size-[1.1em] shrink-0" strokeWidth={1.8} style={n === 0 ? { color: 'var(--primary)' } : undefined} />
                <span className="truncate">{row.label}</span>
              </span>
            ))
            : TREE.map((one) => (
              <span key={one.folder} className="flex flex-col">
                <span className="flex items-center gap-[0.4em] px-[0.3em] py-[0.25em] text-foreground"><ChevronDown className="size-[1em] shrink-0" /><Folder className="size-[1.05em] shrink-0" strokeWidth={1.8} />{one.folder}</span>
                {/* Children drawn as a tree: a line down from the folder, each note on it. */}
                <span className="ml-[0.85em] flex flex-col border-l border-foreground/15 pl-[0.5em]">
                  {one.notes.map((note, n) => (
                    <span key={note} className={`flex items-center gap-[0.4em] rounded-[0.35em] px-[0.3em] py-[0.2em] ${one.folder === 'Reading' && n === 0 ? 'bg-accent text-foreground' : 'text-muted-foreground'}`}><FileText className="size-[1em] shrink-0" strokeWidth={1.8} /><span className="truncate">{note}</span></span>
                  ))}
                </span>
              </span>
            ))}
          <span data-mini-name className="mt-auto truncate px-[0.3em] text-[1.5em] leading-none text-foreground [font-family:'Haligtree_Signature',cursive]">{name}</span>
        </motion.aside>
        <motion.main {...glide} className="flex min-w-0 flex-1 flex-col gap-[0.9em] overflow-hidden rounded-[10px] bg-background px-[1.4em] pt-[1.3em] text-foreground">
          <span className="text-[0.85em] text-muted-foreground">Saturday 5 December</span>
          <span className="-mt-[0.5em] truncate font-heading text-[1.9em] leading-tight font-semibold">{look.holds === 'notes' ? 'Middlemarch' : name}</span>
          <span className="grid grid-cols-3 gap-[0.8em]">
            {CARDS.map((title, n) => (
              <span key={title} className="flex flex-col gap-[0.35em]">
                <span className="relative aspect-[4/3] overflow-hidden rounded-[0.4em]" style={{ background: `color-mix(in oklab, ${TINTS[n]} 22%, var(--background))` }}><GrainFill cover={covers[(n * 3 + 1) % covers.length]} tint={TINTS[n]} shade="none" /></span>
                <span className="truncate text-[0.95em] font-medium">{title}</span>
              </span>
            ))}
          </span>
          <span className="flex flex-col gap-[0.45em]">
            <span className="flex items-baseline justify-between"><span className="font-medium">Read twelve books this year</span><span className="text-muted-foreground tabular-nums">7 of 12</span></span>
            <ProgressBar as={(settings.progressBars ?? 'line') as BarStyle} silent value={7 / 12} label="Read twelve books this year" thick={4} fill="var(--primary)" blade="var(--primary)" />
          </span>
          <span className="flex items-center gap-[0.5em]">
            <span className="flex size-[1.2em] items-center justify-center rounded-full" style={{ background: 'var(--primary)' }}><Check className="size-[0.85em] text-primary-foreground" strokeWidth={3} /></span>
            <span className="text-muted-foreground line-through">Finish chapter three</span>
            <span className="ml-auto font-medium" style={{ color: 'var(--primary)' }}>3 to review</span>
          </span>
          <span className="grid grid-cols-[1.4fr_1fr] gap-[0.8em]">
            <span className="flex flex-col gap-[0.3em] rounded-[0.5em] bg-accent/60 px-[0.9em] py-[0.7em]">
              <span className="text-[0.85em] text-muted-foreground">A gem, from Middlemarch</span>
              <span className="font-heading text-[1.1em] leading-snug">“What do we live for, if it is not to make life less difficult to each other?”</span>
            </span>
            <span className="flex flex-col gap-[0.3em] rounded-[0.5em] border px-[0.9em] py-[0.7em]">
              <span className="text-[0.85em] text-muted-foreground">Review · 3 due</span>
              <span className="font-heading text-[1.1em] leading-snug font-semibold">What does “petrichor” mean?</span>
            </span>
          </span>
        </motion.main>
      </div>
    </div>
  )
}
