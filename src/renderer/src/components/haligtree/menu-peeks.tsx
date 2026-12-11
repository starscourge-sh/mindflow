import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Book, BookOpen, Check, FlaskConical, Keyboard, Lightbulb, Bookmark, RotateCcw, Settings2, Sparkles, Undo2, Upload } from 'lucide-react'
import { BesidePeek, MCard, MChip, MRow, MTitle, PeekCard, carrying, previewsOff, tinted } from './peek'
import { APP_NAME } from '../../../../main/name'
import { Win, Words } from './settings-show'

/**
 * The Haligtree menu's previews, at the foot of the sidebar: pointed at or
 * arrowed to, a row shows a card beside the menu saying what it does, the
 * same card as a sidebar entry's (page-peeks.tsx). A row says which card is
 * its own with `data-peek`.
 */

export type MenuPeekEntry = { text: string; /** Left out for a card of words alone. */ art?: () => ReactNode; keys?: string; /** A quiet last line under the words (peek.tsx). */ foot?: ReactNode; /** Drawn to fit, so not faded at its foot. */ whole?: boolean; /** As tall as its picture: a few lines of words leave no empty box. */ fit?: boolean }

/** A small switch, drawn. */
const Toggle = ({ on }: { on: boolean }): React.JSX.Element => (
  <span className={`relative inline-block h-2.5 w-[18px] shrink-0 rounded-full ${on ? '' : 'bg-foreground/20'}`} style={on ? { backgroundColor: 'var(--tt-color-text-green)' } : undefined}>
    <span className={`absolute top-[1px] size-2 rounded-full bg-background ${on ? 'left-[9px]' : 'left-[1px]'}`} />
  </span>
)

/**
 * A little Home, with Safe mode off and on: off, a hint, an old capture and a
 * pinned note come up among the day; on, the same page with those three
 * simply not there. Every chip's words are short enough to end on a whole word.
 */
function SafeSide({ on }: { on: boolean }): React.JSX.Element {
  const chip = (icon: ReactNode, words: string): React.JSX.Element => (
    <div className="mb-0.5 flex items-center gap-1 rounded border px-1 text-[0.5588rem] leading-[0.7647rem] whitespace-nowrap" style={{ borderColor: 'color-mix(in oklab, var(--tt-color-text-orange) 35%, transparent)', backgroundColor: 'color-mix(in oklab, var(--tt-color-text-orange) 9%, transparent)' }}>
      {icon}{words}
    </div>
  )
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="mb-1 flex items-center gap-1.5 text-[0.6471rem] leading-4 font-semibold">{on ? 'On' : 'Off'} <Toggle on={on} /></div>
      <div className="flex-1 overflow-hidden rounded-md border border-foreground/10 px-1.5 py-1">
        <div className="mb-0.5 text-[0.5882rem] leading-[0.7647rem] font-semibold">Home</div>
        {!on && (<>
          {chip(<Lightbulb className="size-2.5 shrink-0" style={tinted('yellow')} />, 'A hint')}
          {chip(<RotateCcw className="size-2.5 shrink-0 text-muted-foreground" />, 'Old capture')}
          {chip(<Bookmark className="size-2.5 shrink-0 text-muted-foreground" />, 'Favorite')}
        </>)}
        <div className="flex items-center gap-1 py-px text-[0.5588rem]"><MCheckLite />Call Mum</div>
      </div>
    </div>
  )
}
const MCheckLite = (): React.JSX.Element => <span className="size-2 shrink-0 rounded-full border border-foreground/40" />

/** Three stickies, scattered, gliding into a column down the right (still with Reduce motion). */
function Stickies(): React.JSX.Element {
  const notes: [string, string, number, number, number][] = [
    // words, tint, scattered left %, top px, tilt
    ['Call Mum', 'yellow', 6, 8, -6],
    ['Act 3 by Thursday', 'pink', 34, 62, 5],
    ['Naming a fear makes it smaller', 'blue', 14, 92, -3]
  ]
  return (
    <div className="relative h-full [container-type:inline-size]">
      {/* The screen, with the right middle where they go. */}
      <div className="absolute inset-0 rounded border border-foreground/10" />
      {notes.map(([words, tint, left, top, tilt], n) => (
        <div key={words} className="mf-sticky-tidy absolute w-[5.5rem] rounded-sm px-1.5 py-1 text-[0.5294rem] leading-tight shadow-[0_2px_4px_-2px_color-mix(in_oklab,var(--mf-shadow-ink)_40%,transparent)]"
          style={{
            backgroundColor: `color-mix(in oklab, var(--tt-color-text-${tint}) 30%, var(--background))`,
            '--from-left': `${left}cqw`, '--from-top': `${top}px`, '--from-tilt': `${tilt}deg`,
            '--to-top': `${10 + n * 34}px`, animationDelay: `${n * 90}ms`
          } as React.CSSProperties}>
          {words}
        </div>
      ))}
    </div>
  )
}

const PEEKS: Record<string, MenuPeekEntry> = {
  settings: {
    text: `**Settings: how ${APP_NAME} looks, sounds and behaves.** Every choice in one place, with a search.`,
    keys: '⌘,',
    art: () => (<>
      <MTitle>Settings</MTitle>
      {[['Theme', 'Paper'], ['Sounds', true], ['Blurring', true], ['Quiet hours', '22:00 to 7:00'], ['Open at login', true]].map(([name, value]) => (
        <div key={name as string} className="flex items-center gap-1.5 border-b border-foreground/[0.06] py-[0.1765rem] last:border-b-0">
          <Settings2 className="size-3 text-muted-foreground" />
          <span className="flex-1">{name as string}</span>
          {typeof value === 'boolean' ? <Toggle on={value} /> : <span className="text-[0.5588rem] text-muted-foreground">{value as string}</span>}
        </div>
      ))}
    </>)
  },
  import: {
    text: '**Import: bring your notes in from Obsidian or Notion.** Pick the vault or the export, and its pages become notes here.',
    art: () => (
      <div className="flex h-full items-center justify-center gap-3">
        <MCard className="w-[5.5rem]"><div className="mb-1 text-[0.5588rem] font-semibold">My vault</div>{['Dune.md', 'Hamlet.md', 'Reading list.md'].map((one) => <div key={one} className="truncate text-[0.5294rem] text-muted-foreground">{one}</div>)}</MCard>
        <Upload className="size-4 rotate-90 text-muted-foreground" />
        <MCard className="w-[5.5rem]"><div className="mb-1 text-[0.5588rem] font-semibold">{APP_NAME}</div>{['Dune', 'Hamlet', 'Reading list'].map((one) => <div key={one} className="flex items-center gap-1 truncate text-[0.5294rem]"><Check className="size-2.5" style={tinted('green')} />{one}</div>)}</MCard>
      </div>
    )
  },
  safe: {
    text: '**Safe mode: nothing comes up on its own.** No hints, old captures coming back or favorites: for screen shares and quiet moments.',
    keys: '⌥⌘S',
    whole: true,
    art: () => <div className="flex h-full gap-2.5 pb-1"><SafeSide on={false} /><SafeSide on /></div>
  },
  blur: {
    text: '**Blurring: notes you mark “Private” stay blurred until you point at them.** A window you step away from dims, and new text fades in from a soft blur.',
    art: () => (<>
      <MTitle count={4}>Inbox</MTitle>
      <MRow meta="Note">Frankenstein began as a ghost story</MRow>
      <MRow meta="Private"><span className="blur-[3px]">Ask about the job in Bath</span></MRow>
      <MRow meta="Quote">To be, or not to be</MRow>
      <MRow meta="Private"><span className="blur-[3px]">What I really think of Mr Collins</span></MRow>
      <div className="mt-1.5 flex items-center gap-1.5 text-[0.6471rem] text-muted-foreground"><span className="inline-block h-3 w-5 rounded-sm border border-foreground/20 bg-foreground/10 opacity-60" />A window you leave dims</div>
    </>)
  },
  tidy: {
    text: '**Tidy stickies: every sticky note into a neat column down the right of its screen.** Put them back after, from the same menu.',
    keys: '⌃⌥⌘T',
    art: () => <Stickies />
  },
  shortcuts: {
    text: `**Keyboard shortcuts: every key ${APP_NAME} knows, in one sheet.** Press ? anywhere in the window.`,
    keys: '?',
    art: () => (<>
      <MTitle>Keyboard shortcuts</MTitle>
      {[['Capture from anywhere', '⌘.'], ['Search', '⌘K'], ['Go to Gems', 'G N'], ['Safe mode', '⌥⌘S'], ['Back', '⌘[']].map(([what, keys]) => (
        <div key={what} className="flex items-center gap-1.5 border-b border-foreground/[0.06] py-[0.1765rem] last:border-b-0">
          <Keyboard className="size-3 text-muted-foreground" /><span className="flex-1">{what}</span>
          <span className="flex gap-0.5">{keys.split(' ').map((key) => <span key={key} className="rounded border border-foreground/20 px-1 text-[0.5294rem]">{key}</span>)}</span>
        </div>
      ))}
    </>)
  },
  welcome: {
    text: `**Show the welcome again: the short tour from your first day.** What ${APP_NAME} is for, in a minute.`,
    art: () => (
      <div className="flex h-full flex-col items-center justify-center gap-1 text-center">
        <Sparkles className="size-5" style={tinted('orange')} />
        <div className="font-serif text-[0.7647rem] font-semibold">Welcome to {APP_NAME}</div>
        <div className="text-[0.5588rem] text-muted-foreground">Catch a thought, keep what matters, and it comes back to you.</div>
        <div className="mt-1 flex gap-1">{[0, 1, 2, 3].map((n) => <span key={n} className={`size-1.5 rounded-full ${n ? 'bg-foreground/20' : 'bg-foreground/70'}`} />)}</div>
      </div>
    )
  },
  'new-book': {
    text: `**New book: an empty ${APP_NAME} of its own.** Its notes and settings are kept apart from this book's; your look comes along.`,
    art: () => (<>
      <MTitle>Your books</MTitle>
      {[['Reading', 'brown', true], ['Work', 'blue', false], ['The Hamlet course', 'purple', false]].map(([name, tint, on]) => (
        <MRow key={name as string} icon={Book} tint={tint as string} meta={on ? <MChip tint="green">Open</MChip> : ''}>{name as string}</MRow>
      ))}
    </>)
  },
  sandbox: {
    text: "**Open the sandbox: a peek into someone else's book.** Their reading, films and goals, to try anything on; your own notes are never touched.",
    art: () => (<>
      <div className="mb-1.5 flex items-center gap-1"><MChip tint="yellow"><FlaskConical className="size-2.5" />Sandbox</MChip></div>
      <MRow meta="Quote">Naming a fear makes it smaller</MRow>
      <MRow meta="Question">Is Hamlet mad, or only pretending?</MRow>
      <MRow meta="Link">The Rosetta Stone, found in 1799</MRow>
    </>)
  },
  back: {
    text: `**Back to my notes: leave the sandbox.** ${APP_NAME} restarts with your own book.`,
    art: () => <div className="flex h-full items-center justify-center gap-2"><MChip tint="yellow"><FlaskConical className="size-2.5" />Sandbox</MChip><Undo2 className="size-4 text-muted-foreground" /><MChip tint="brown"><BookOpen className="size-2.5" />My notes</MChip></div>
  },
  reset: {
    text: "**Reset the sandbox: their book as it was at the start.** What you tried there goes.",
    art: () => <div className="flex h-full items-center justify-center gap-2"><RotateCcw className="size-5 text-muted-foreground" /><div className="text-[0.5882rem]">Fresh examples,<br />as on day one</div></div>
  },
  // The book menu's two sidebar segments: the words a tip would give, and the window Settings' “Sidebar side” draws.
  'side-left': {
    text: "**Sidebar on the left: your pages down the window's left edge.** The same as Settings' “Sidebar side”.",
    art: () => <div className="relative h-full min-h-20"><Win tabs><Words width="80%" /></Win></div>
  },
  'side-right': {
    text: "**Sidebar on the right: your pages down the window's right edge.** The same as Settings' “Sidebar side”.",
    art: () => <div className="relative h-full min-h-20"><Win right tabs><Words width="80%" /></Win></div>
  },
  customize: {
    text: '**Customize sidebar: choose which pages it lists.** One switched off leaves the sidebar, still a G or ⌘K away.',
    art: () => (<>
      <MTitle>Customize sidebar</MTitle>
      {[['Inbox', true], ['Review', true], ['Goals', false], ['Map', false]].map(([name, on]) => (
        <div key={name as string} className="flex items-center gap-1.5 border-b border-foreground/[0.06] py-[0.1765rem] last:border-b-0"><span className="flex-1">{name as string}</span><Toggle on={on as boolean} /></div>
      ))}
    </>)
  }
}

/**
 * Put inside a menu's content: shows the highlighted row's card once a row
 * has been highlighted a moment, then swaps at once as you move. Nothing
 * while something is being carried.
 */
export function MenuPeek({ entries = PEEKS }: { /** Another menu's own cards (the readers' menu on picked words); the Haligtree menu's when not given. */ entries?: Record<string, MenuPeekEntry> } = {}): React.JSX.Element {
  const probe = useRef<HTMLSpanElement>(null)
  const [id, setId] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const seen = useRef(false)
  useEffect(() => {
    const menu = probe.current?.closest<HTMLElement>('[role="menu"]')
    if (!menu) return
    // One floating thing at a time: a row that opens a submenu ("Make a card") shows the submenu and no card, and
    // while a submenu is up (open, or still going) no card shows, so the two never stand side by side or over each
    // other. A submenu is drawn in a portal of its own, a child of the page's body: its coming and going is heard there.
    const sub = '[data-slot="context-menu-sub-content"], [data-slot="dropdown-menu-sub-content"]'
    // No card while a row of the menu is a name being typed (name-in-place.tsx NAMING_MENU).
    const read = (): void => setId(menu.classList.contains('mf-naming-menu') || menu.querySelector('[aria-haspopup="menu"][data-state="open"]') || document.querySelector(sub) ? null
      : menu.querySelector('[data-highlighted][data-peek]:not([aria-haspopup="menu"])')?.getAttribute('data-peek') ?? null)
    const watch = new MutationObserver(read)
    watch.observe(menu, { attributes: true, subtree: true, childList: true, attributeFilter: ['data-highlighted', 'data-state', 'class'] })
    watch.observe(document.body, { childList: true })
    read()
    return () => watch.disconnect()
  }, [])
  useEffect(() => {
    if (!id || ready) return
    const timer = setTimeout(() => setReady(true), 450)
    return () => clearTimeout(timer)
  }, [id, ready])
  useEffect(() => void (ready && id && (seen.current = true)))
  const peek = ready && id && !carrying() && !previewsOff() ? entries[id] : undefined
  return (<>
    <span ref={probe} hidden />
    {peek && (
      <BesidePeek menu={() => probe.current?.closest<HTMLElement>('[role="menu"]') ?? null} row={(menu) => menu.querySelector('[data-highlighted]')} fresh={!seen.current}>
        <PeekCard art={peek.art?.()} text={peek.text} keys={peek.keys} foot={peek.foot} fit={peek.fit} whole={peek.whole} />
      </BesidePeek>
    )}
  </>)
}

