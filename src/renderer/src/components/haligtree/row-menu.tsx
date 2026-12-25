import { glideWay } from '@/lib/motion'
import { MENU_HINT, MENU_LINE } from '@/lib/float'
import { useRef, useState, type ReactElement, type ReactNode } from 'react'

import { Swatch } from './dot'
import { MenuIsland } from './menu-island'
import { refuse, toast, Tip } from './ui'
import { cn } from '@/lib/cn'
import { fold, grouped } from '@/lib/menu-fold'
import { chime } from '@/lib/sound'
import { num } from '../../../../main/dates'
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuShortcut, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger, ContextMenuTrigger } from '@/components/ui/context-menu'
import { keyFor, keySaid } from '@/lib/keys'
import { lineChosen } from '@/components/ui/menu-blink'
import { noteLinkText } from '@/lib/capture-links'
import { MenuEnd, MenuGlyph } from '@/components/ui/menu-icon'
import { AliveIcon } from '@/components/ui/alive-icon'
import DotsHorizontalIcon from '@/components/ui/dots-horizontal-icon'
import { SEG_LIT, SEG_TRACK } from './tab-chips'

/** One line of a right-click menu, a line that opens a few more beside it, or a rule between groups. */
export type MenuItem = { label: string; /** What it means, on a quiet line under the name: the label stays a short name. */ hint?: string; run: () => void; keys?: string; danger?: boolean; /** Shown greyed, its hint saying why it cannot run now (“Move to top” with the top full). */ disabled?: boolean; icon?: ReactNode; trail?: ReactNode; /** A name for it on the page (data-menu-item), for a probe. */ id?: string
  /** About the whole list or picking in it, not the thing right-clicked (Select, Select all, every goal on a sticky): never in an item's menu, only in the list's own. */
  about?: 'list'
  /** Whether it can run here, read as the menu opens: false leaves it out, so a menu never offers what then refuses. */
  can?: () => boolean } | 'separator' | false | null | undefined
/** A row menu's line can also open a few more beside it (Group with…). */
/** A menu line with what it means on a quiet line under its name, the one way every menu draws one (a menu built by hand too). */
export const Hinted = ({ label, hint, icon, nameClass }: { label: string; hint: string; icon?: ReactNode; /** The name's own class where its menu reads it (the editor's menus: `tiptap-slash-menu-title`). */ nameClass?: string }): React.JSX.Element => (
  <>
    {icon ?? <MenuGlyph label={label} small />}
    <span className="flex min-w-0 flex-col"><span className={cn(MENU_LINE, nameClass)}>{label}</span><span data-menu-hint className={MENU_HINT}>{hint}</span></span>
  </>
)
export type RowItem = MenuItem | { label: string; items: RowItem[]; /** What choosing one does, for a list of names that comes down to one (“Move to “Space””, lib/menu-fold.ts). */ alone?: string; icon?: ReactNode; /** Said at its end, before the arrow: what it holds now (Kind's “Note”). */ trail?: ReactNode } | { heading: string }
  /** Lines that belong together in a labelled rounded island, as a page's “…” menu and the list's Sort and View menu group theirs (a task's menu: When, Do, Open, Move, Share). */
  | { island: string; rows: RowItem[]; /** False: drawn without its name (a group left with one line, lib/menu-fold.ts). */ said?: boolean }
  /** A line that opens a small tool beside it (a calendar to pick a card's day): it closes the menu itself once used. */
  | { label: string; panel: ReactNode; icon?: ReactNode }
  /** A row of colour swatches, the one in use ticked (an event's colour). Or a row of quick picks, each its icon
   *  (`icon`), named on pointing, as Todoist's task menu sets a date or a priority in one press; a pick that `closes`
   *  shuts the menu as a line does. `name` says what the row is, for a screen reader. */
  | { swatches: { color: string; label: string; on: boolean; run: () => void; own?: boolean; icon?: ReactNode; closes?: boolean; /** Its name, small under its icon: a row of bare icons read as a code (the user, 26 Nov: "cryptic"). */ word?: string }[]; name?: string; /** Drawn as one menu line instead: these words, then the picks as a small segmented control at its right (a two-way choice: the sidebar's side, its style). */ row?: string }
export type Shown = Exclude<RowItem, false | null | undefined>

/**
 * The one rule every menu passes through: a line shows only where it fits.
 * An item's menu (a row, a pin, a card) leaves out what is about the whole
 * list, and every menu leaves out a line that cannot run where it was opened,
 * so nothing is offered that then says no. Nested lines are held to it too.
 */
export const fits = (items: RowItem[], list = false): RowItem[] => fold(keep(items, list))
/** What fits, before the groups left with one line are folded (lib/menu-fold.ts). */
const keep = (items: RowItem[], list: boolean): RowItem[] =>
  items.flatMap((item): RowItem[] => {
    if (!item || item === 'separator') return [item]
    if ('island' in item) {
      const inner = keep(item.rows, list)
      return inner.some((one) => one && one !== 'separator') ? [{ ...item, rows: inner }] : []
    }
    if ('items' in item) {
      const inner = keep(item.items, list)
      return inner.some((one) => one && one !== 'separator') ? [{ ...item, items: inner }] : []
    }
    if (!('run' in item)) return [item]
    return (item.about === 'list' && !list) || (item.can && !item.can()) ? [] : [item]
  })

/**
 * One order in every menu: a line that takes the thing away (Move to the Bin, Delete) comes last, wherever its menu put
 * it, in its red, as the last line of the group above it: never a group of its own at the foot (the owner, 17 Dec: "the
 * Bin alone at the foot of every “⋯”"). In a menu of islands, lib/menu-fold.ts puts it in the last island.
 */
export const dangerLast = (items: RowItem[]): RowItem[] => {
  const away = items.filter((item) => item && item !== 'separator' && 'run' in item && item.danger)
  if (!away.length) return items
  const rest = items.filter((item) => !away.includes(item))
  while (rest.length && (!rest[rest.length - 1] || rest[rest.length - 1] === 'separator')) rest.pop()
  return [...rest, ...away]
}

/** Rules only between groups of lines: never first, last or twice in a row, whatever was left out. */
export const tidy = <T,>(items: (T | 'separator')[]): (T | 'separator')[] =>
  // A rule is kept only with a line before it and a line after it: two rules ending a menu left one hanging (20 Nov).
  items.filter((item, index) => item !== 'separator' || (items.slice(0, index).some((one) => one !== 'separator') && items[index - 1] !== 'separator' && items.slice(index + 1).some((one) => one !== 'separator')))

/**
 * Lines that belong together, folded into one line that opens them beside it,
 * so a long menu reads as a few choices: where to open it, the queue, and the
 * copies. Only where two or more of a kind are there; one alone stays a line.
 */
const OPEN_IN = 'Open in…'
/** The other ways to open a thing, most used first: the order they take inside "Open in…". */
const WAYS_TO_OPEN = ['open over the page', 'open in a new tab', 'open to the side', 'open in a new window', 'stick on the desktop', 'read']
const NESTS: [string, RegExp][] = [
  // Every way to open it other than a click, in one place (11 Nov: "Open", "Open in…", "Read" and "Open in a new
  // tab" stood in four places down one menu). No menu has a plain "Open": a click or ↵ opens it (the owner, 19 Dec).
  [OPEN_IN, new RegExp(`^(${WAYS_TO_OPEN.join('|')})$`, 'i')],
  ['Reading queue', /^(add to queue|read next)$/i],
  // Its copies (Copy link, Copy text), never plain “Copy” itself (⌘C): folded in, it was the first line of a “Copy” that opened beside it (a calendar event's menu).
  ['Copy', /^copy\s/i]
]
const labelOf = (item: RowItem): string => (item && item !== 'separator' && 'run' in item ? item.label : '')
export function nest(items: RowItem[]): RowItem[] {
  const out = nestIn(items)
  twice(out)
  return out
}

/**
 * A line said twice in one menu, or twice in one submenu, is a bug: two builders fed the same menu (the owner, 6 Dec,
 * a gem's menu with “Move to…”, “Copy link” and both window lines twice each). Said as an error, so every probe
 * that opens a menu fails on it ("no errors on the page"), not only the one that looks.
 */
function twice(items: RowItem[]): void {
  const level = (list: RowItem[]): void => {
    const flat = list.flatMap((item) => (item && item !== 'separator' && 'island' in item ? item.rows : [item]))
    const seen = new Set<string>()
    for (const item of flat) {
      if (!item || item === 'separator' || !('label' in item)) continue
      if (seen.has(item.label)) console.error(`A menu has “${item.label}” twice`)
      seen.add(item.label)
      if ('items' in item) level(item.items)
    }
  }
  level(items)
}

function nestIn(items: RowItem[]): RowItem[] {
  // An island's lines are folded among themselves: its copies stay in its own island.
  let out: RowItem[] = items.map((item) => (item && item !== 'separator' && 'island' in item ? { ...item, rows: nestIn(item.rows) } : item))
  for (const [label, rule] of NESTS) {
    const fits = (item: RowItem): boolean => rule.test(labelOf(item))
    const found = out.filter(fits)
    if (found.length < 2) continue
    const at = out.findIndex(fits)
    if (label === OPEN_IN) {
      found.sort((a, b) => WAYS_TO_OPEN.indexOf(labelOf(a).toLowerCase()) - WAYS_TO_OPEN.indexOf(labelOf(b).toLowerCase()))
    }
    const rest = out.filter((item, index) => index < at || !fits(item))
    rest.splice(at, 0, { label, items: found })
    out = rest
  }
  return out
}

/** A menu with its nested lines laid out flat again, for a menu that cannot open one beside it. */
export const flat = (items: RowItem[]): MenuItem[] => {
  const all = fits(items).flatMap((item): MenuItem[] => (item && item !== 'separator' && 'island' in item ? flat(item.rows) : item && item !== 'separator' && 'items' in item ? flat(item.items) : item && item !== 'separator' && ('heading' in item || 'swatches' in item || 'panel' in item) ? [] : [item as MenuItem]))
  // One action, one line: a submenu laid out flat can hold a line its menu has already (Home's ⋯ on a gem showed
  // "Add to queue", "Read next" and "Copy title" twice each), so each says itself once, where it first comes.
  const said = new Set<string>()
  return all.filter((item) => typeof item !== 'object' || !item?.label || (!said.has(item.label) && !!said.add(item.label)))
}

/**
 * A note's menu for its page's “⋯” (note-extras.tsx `NoteHeader`): its islands laid out as runs of lines between rules,
 * their submenus (“Kind”, “Export”) kept as submenus; the “⋯” groups them again by name.
 */
export const pageMenu = (items: RowItem[]): (MenuItem | { label: string; items: RowItem[] })[] =>
  items.flatMap((item): RowItem[] => (item && item !== 'separator' && 'island' in item ? ['separator', ...item.rows] : [item])).flatMap((item): (MenuItem | { label: string; items: RowItem[] })[] => (item && item !== 'separator' && 'items' in item ? [item] : flat([item])))

/** Lines a menu that opens beside another holds before its first row is a search, as Display's long menus have (display.tsx `Pick`). */
const FIND_PAST = 12
/**
 * The lines of a menu opened beside another, every one of them: past a dozen names (“Move to deck…”, sixty decks) its
 * first row is a search. ↓ goes into the rows, ↵ takes the first found, and every other key is the field's own.
 */
function FoundLines({ items, run }: { items: Shown[]; run: (go: () => void) => void }): React.JSX.Element {
  const [typed, setTyped] = useState('')
  const named = items.filter((one): one is Exclude<MenuItem, 'separator' | false | null | undefined> => one !== 'separator' && 'run' in one)
  if (named.length <= FIND_PAST) return <>{lines(items, run)}</>
  const words = typed.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const found = named.filter((one) => words.every((word) => one.label.toLowerCase().includes(word)))
  return (
    <>
      <input autoFocus data-menu-find type="text" value={typed} onChange={(event) => setTyped(event.target.value)} placeholder={`Find among ${num(named.length)}…`} aria-label="Find a line" spellCheck={false}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && found[0]) {
            event.preventDefault()
            // Chosen as a press on its row is, so the menu shuts the same way.
            event.currentTarget.parentElement?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-haspopup])')?.click()
          } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            const rows = event.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="menuitem"]')
            const to = rows?.[event.key === 'ArrowDown' ? 0 : rows.length - 1]
            if (to) (event.preventDefault(), to.focus())
          }
          if (event.key !== 'Escape' && event.key !== 'Tab') event.stopPropagation()
        }}
        className="mb-1 h-8 w-full shrink-0 border-b border-border/60 bg-transparent px-2 text-control text-foreground outline-none placeholder:text-muted-foreground" />
      {words.length ? (found.length ? lines(found, run) : <p className="px-2 py-1.5 text-control text-foreground">Nothing called “{typed.trim()}”</p>) : lines(items, run)}
    </>
  )
}

/** The lines of a menu, drawn: shared by the menu and the ones that open beside it, and by a sticky's menu window (windows/menu.tsx).
 * `run`: how a chosen line runs; a row's menu runs it once it has closed (RowMenu `later`), elsewhere at once. */
export const lines = (items: Shown[], run: (go: () => void) => void = (go) => go()): React.ReactNode =>
  tidy(items).map((item, index) =>
    item === 'separator' ? (
      <ContextMenuSeparator key={`separator-${index}`} />
    ) : 'swatches' in item && item.row ? (
      // A two-way choice on one line, as the book menu draws the sidebar's side (home.tsx data-side-pair): its words at
      // the rows' own edge, the picks as the app's boxed tabs at the right. Two rows of big tiles read as tacky (the
      // owner, 9 Dec).
      <div key={`pair-${index}`} role="group" aria-label={item.name ?? item.row} data-menu-pair={item.row} className="flex min-h-7 items-center gap-2 px-2">
        <MenuGlyph label={item.row} small />
        <span className="flex-1 text-control text-foreground">{item.row}</span>
        <span className={`flex items-center gap-0.5 ${SEG_TRACK}`}>
          {item.swatches.map((one) => (
            <ContextMenuItem key={one.label} aria-label={one.label} aria-checked={one.on} role="menuitemradio" data-pair-pick={one.word ?? one.label} onSelect={(event) => (one.on ? event.preventDefault() : (one.closes || event.preventDefault(), one.run()))}
              className={`flex h-5 min-h-0 w-7 justify-center rounded-md border p-0 transition-colors duration-[120ms] ${one.on ? `${SEG_LIT} text-foreground` : 'border-transparent text-muted-foreground focus:bg-foreground/[0.07] focus:text-foreground'}`}>
              {one.icon}
            </ContextMenuItem>
          ))}
        </span>
      </div>
    ) : 'swatches' in item ? (
      // Picks with words are an even grid, each column as wide as the longest word needs, and the menu as wide as the grid:
      // shared out evenly in a fixed width, "Tomorrow" and "Next week" were cut to "Tomorr…" and "Next w…" (work list 118).
      <div key={`swatches-${index}`} role="group" aria-label={item.name ?? 'Its colour'} className={`${item.swatches.some((one) => one.word) ? 'grid auto-cols-[minmax(max-content,1fr)] grid-flow-col' : 'flex items-center'} gap-1 px-1.5 py-1`}>
        {item.swatches.map((one) => (
          // A colour picked keeps the menu open, its tick moving to the one picked, so the next can be tried at once (the
          // user, 22 Nov: "I don't like that clicking on a colour closes the menu"); Esc or a click away shuts it.
          <Tip key={one.label} label={one.label}>
            <ContextMenuItem aria-label={one.label} aria-checked={one.on} role="menuitemradio" onSelect={(event) => (one.closes || event.preventDefault(), one.run())}
              className={`flex items-center justify-center ${one.word || one.icon ? 'rounded-md' : 'rounded-full'} p-0 focus:bg-accent ${one.word ? `h-11 flex-col gap-1 px-1 ${one.on ? 'bg-accent' : ''}` : one.icon ? `size-8 ${one.on ? 'bg-accent' : ''}` : 'size-6'}`}>
              {one.icon ?? <Swatch color={one.color} on={one.on} own={one.own} />}
              {one.word && <span className="text-[0.65rem] leading-none whitespace-nowrap text-muted-foreground">{one.word}</span>}
            </ContextMenuItem>
          </Tip>
        ))}
      </div>
    ) : 'island' in item ? (
      <MenuIsland key={`island-${item.island}-${index}`} title={item.island} said={item.said !== false}>{lines(item.rows.filter(Boolean) as Shown[], run)}</MenuIsland>
    ) : 'heading' in item ? (
      <ContextMenuLabel key={`heading-${item.heading}`}>{item.heading}</ContextMenuLabel>
    ) : 'panel' in item ? (
      <ContextMenuSub key={`${item.label}-${index}`}>
        <ContextMenuSubTrigger>{item.icon}{item.icon ? <span className={MENU_LINE}>{item.label}</span> : item.label}</ContextMenuSubTrigger>
        <ContextMenuSubContent className="p-0">{item.panel}</ContextMenuSubContent>
      </ContextMenuSub>
    ) : 'items' in item ? (
      <ContextMenuSub key={`${item.label}-${index}`}>
        <ContextMenuSubTrigger data-menu-line={item.label}>{item.icon}{item.icon ? <span className={MENU_LINE}>{item.label}</span> : item.label}{item.trail && <MenuEnd>{item.trail}</MenuEnd>}</ContextMenuSubTrigger>
        {/* Wider where a line carries a hint under its name, so the hint keeps to two lines. */}
        <ContextMenuSubContent className={item.items.some((one) => one && one !== 'separator' && 'hint' in one && one.hint) ? 'w-64' : 'w-52'}><FoundLines items={item.items.filter(Boolean) as Shown[]} run={run} /></ContextMenuSubContent>
      </ContextMenuSub>
    ) : (
      // Its hint on a quiet second line under its name, never a tip: a menu row shows no floating surface.
      <ContextMenuItem key={item.label} variant={item.danger ? 'destructive' : 'default'} disabled={item.disabled} onSelect={() => run(item.run)}>
        {/* A line with a hint under its name begins with markup, not words, so it is given its drawing here: every line has one. */}
        {item.hint ? <Hinted label={item.label} hint={item.hint} icon={item.icon} /> : item.icon ? <>{item.icon}<span className={MENU_LINE}>{item.label}</span></> : item.label /* Its words bare, never in a fragment: the menu draws their icon only for a line that starts with words. */}
        {(item.trail || item.keys) && <MenuEnd>{item.keys && keyFor(item.keys) && <ContextMenuShortcut>{keyFor(item.keys)}</ContextMenuShortcut>}{item.trail}</MenuEnd>}
      </ContextMenuItem>
    )
  )

/** Where the words right-clicked are: the field, and what was picked in it then. */
type Writing = { field: HTMLElement; from: number; to: number; picked: boolean }
const fieldOf = (target: EventTarget | null): HTMLElement | null => {
  const node = target instanceof Element ? target.closest<HTMLElement>('textarea, input, [contenteditable="true"]') : null
  return node instanceof HTMLInputElement && !/^(text|search|url|email)$/.test(node.type) ? null : node
}
const writingAt = (field: HTMLElement): Writing => {
  if (field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement) {
    const from = field.selectionStart ?? 0
    const to = field.selectionEnd ?? from
    return { field, from, to, picked: to > from }
  }
  const picked = !!window.getSelection()?.toString() && field.contains(window.getSelection()?.anchorNode ?? null)
  return { field, from: 0, to: 0, picked }
}
/** The field given its caret and pick back, as they were when it was right-clicked. */
const backTo = ({ field, from, to }: Writing): void => {
  if (!field.isConnected) return
  field.focus({ preventScroll: true })
  if (field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement) field.setSelectionRange(from, to)
}
/** Words pasted as a paste: the field's own paste (a list a line a task) first, plain words if it takes none. */
const pasteInto = (field: HTMLElement): void =>
  void navigator.clipboard.readText().then((text) => {
    if (!text) return
    const data = new DataTransfer()
    data.setData('text/plain', text)
    if (field.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))) document.execCommand('insertText', false, text)
  })

/**
 * What a right click on a row offers: the same things its keys and buttons
 * do, gathered where a mouse looks for them first.
 *
 * `writes`: the row holds words you write in (a line on Today's page). A right
 * click in them keeps Cut, Copy and Paste at the end of the menu, and the caret
 * goes back where it was once the menu shuts, unless a line chosen took you on.
 * Given an element, the lines act on it (a note's editor) whatever was clicked.
 * `items` may be read as the menu opens, from the field right-clicked.
 */
/** Whether any line of a menu would show, stopping at the first that does: what a row needs to know before its menu is built. */
const anyFits = (items: RowItem[], list: boolean): boolean =>
  items.some((item) => !!item && item !== 'separator' && ('island' in item ? anyFits(item.rows, list) : 'items' in item ? anyFits(item.items, list) : !('run' in item) || !((item.about === 'list' && !list) || (item.can && !item.can()))))

export function RowMenu({ items, writes, list = false, onOpenChange, children }: { items: RowItem[] | ((field: HTMLElement | null) => RowItem[]); writes?: boolean | HTMLElement; /** The list's own menu (its empty space, its heading): lines about the whole list belong here. */ list?: boolean; /** Told as it opens and shuts (a toast stays up while its menu is open). */ onOpenChange?: (open: boolean) => void; children: ReactElement }): React.JSX.Element {
  const [writing, setWriting] = useState<Writing | null>(null)
  // Built only while open, read again each time it opens: whether a line can run (a note on show to picture) is a
  // question of that moment. A list of hundreds of rows built hundreds of menus on every render and froze the window.
  const [open, setOpen] = useState(false)
  // A line chosen that moves on (Open, Pick a date…) keeps where it went; an edit line, or none, comes back to the words.
  const after = useRef<'back' | 'stay' | (() => void)>('back')
  // A line chosen runs once the menu has closed and handed the keys on (onCloseAutoFocus): run as it was chosen, what it
  // opened (a new note, a board's first card, a name to type) asked for the caret while the menu still held it, so the
  // menu kept it, then gave it to the row as it closed. The edit lines run at once: they say where the keys go.
  const pending = useRef<(() => void) | null>(null)
  // What had the keys as the menu opened: where they go back to.
  const before = useRef<Element | null>(null)
  const now = useRef(new WeakSet<() => void>())
  const later = (go: () => void): void => void (now.current.has(go) ? go() : (pending.current = go))
  // The lines last built: kept while the menu fades out, and read by its keys while it is open.
  const built = useRef<{ shown: Shown[]; drawn: ReactNode }>({ shown: [], drawn: null })
  const own = (field: HTMLElement | null): RowItem[] => dangerLast(fits(typeof items === 'function' ? items(field) : items, list))
  if (open) {
    const editable = !!writing && !(writing.field instanceof HTMLTextAreaElement || writing.field instanceof HTMLInputElement ? writing.field.readOnly || writing.field.disabled : false)
    const edits: MenuItem[] = writes && writing
      ? [
          'separator',
          editable && writing.picked && { label: 'Cut', keys: '⌘X', run: () => void (after.current = () => document.execCommand('cut')) },
          writing.picked && { label: 'Copy', keys: '⌘C', run: () => void (after.current = () => document.execCommand('copy')) },
          editable && { label: 'Paste', keys: '⌘V', run: () => void (after.current = () => pasteInto(writing.field)) }
        ]
      : []
    const mark = (list: RowItem[]): RowItem[] => list.map((item) => (item && item !== 'separator' && 'run' in item ? { ...item, run: () => ((after.current = 'stay'), item.run()) } : item && item !== 'separator' && 'items' in item ? { ...item, items: mark(item.items) } : item && item !== 'separator' && 'island' in item ? { ...item, rows: mark(item.rows) } : item))
    const mine = own(writing?.field ?? null)
    // The edit lines after the nesting: their Copy is the words', never folded in with the row's copies. Folded again
    // after it: two copies nested into one “Copy” line can leave their island with that one line.
    for (const one of edits) if (one && one !== 'separator') now.current.add(one.run)
    const rows = grouped(nest(writes ? mark(mine) : mine))
    // Under groups the edit lines are a group too, in line with their rows.
    const words = edits.filter((one) => one && one !== 'separator')
    const shown = [...rows, ...(words.length > 1 && rows.some((one) => !!one && one !== 'separator' && 'island' in one) ? [{ island: 'Words', rows: words, said: false }] : edits)].filter(Boolean) as Shown[]
    built.current = { shown, drawn: lines(shown, later) }
  }
  // Nothing to offer: the row's own right click, not an empty menu. Lines handed over as a list are asked without
  // building the menu; lines made as it opens (a function) are asked as it opens.
  if (!writes && typeof items !== 'function' && !anyFits(items, list)) return children
  return (
    <ContextMenu onOpenChange={(now) => (onOpenChange?.(now), now && ((after.current = 'back'), (pending.current = null)), setOpen(now))}>
      <ContextMenuTrigger asChild data-row-menu onContextMenuCapture={(event) => {
        // A row stays filled while its menu is open; anything taller (a deck's stack, a card, a tile) is ringed
        // instead (main.css), as Finder rings an icon: a fill behind a card read as the page dimming.
        event.currentTarget.toggleAttribute('data-menu-tall', event.currentTarget.getBoundingClientRect().height > 56)
        before.current = document.activeElement
        const shows = (field: HTMLElement | null): boolean => own(field).some((item) => item && item !== 'separator')
        if (!writes) {
          // Lines made as it opens, and none of them to show: no empty menu.
          if (typeof items === 'function' && !shows(null)) event.preventDefault()
          return
        }
        const field = writes instanceof HTMLElement ? writes : fieldOf(event.target)
        setWriting(field ? writingAt(field) : null)
        // Off the words with nothing of the row's own to offer: no empty menu.
        if (!field && !shows(null)) event.preventDefault()
      }}>{children}</ContextMenuTrigger>
      <ContextMenuContent
        // Opened over another open menu (a shelf book's own menu over the book menu): the pointer moving over that
        // menu moves its focus there, which a menu reads as a click away and shuts at the first move (the user,
        // 22 Nov). Only a press outside shuts it.
        onFocusOutside={(event) => event.preventDefault()}
        className="w-60"
        // An item that opens its own picker (“Make it a…”) keeps the keys
        // there: the menu would otherwise hand focus back to the row.
        onCloseAutoFocus={(event) => {
          // The line chosen, after the keys have gone back (Radix moves them as this returns): it opens with the caret.
          const go = pending.current
          pending.current = null
          if (go) queueMicrotask(go)
          // Handed back as a click hands them, never as keys do: the row put back under a visible focus read as one reached
          // by ↓ (reads-in.tsx `useFocusWhenShown`), which keeps its keys, so the note or board the line opened never took
          // the caret (one-note, 18 Dec). The row still has the keys for ↓ and the next press.
          if (go && !writes) {
            event.preventDefault()
            const back = before.current
            if (back instanceof HTMLElement && back.isConnected) back.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
            return
          }
          const then = go ? 'stay' : after.current
          if (writes && writing && then !== 'stay') {
            event.preventDefault()
            backTo(writing)
            if (typeof then === 'function') then()
            return
          }
          // A line chosen took you on (a panel, a calendar): the words do not take the caret back from it.
          if (writes) event.preventDefault()
          // A sheet over the page, or a popover a line opened to write in (the Calendar's new event): it keeps the keys.
          const picker = document.querySelector<HTMLElement>('[aria-modal="true"], [data-takes-keys]')
          if (!picker) return
          event.preventDefault()
          // A popover to write in gives the keys to its line, not to the first button over it.
          const field = (picker.matches('[data-takes-keys]') ? picker.querySelector<HTMLElement>('input, textarea') : null) ?? picker.querySelector<HTMLElement>('input, textarea, button')
          field?.scrollIntoView({ block: 'nearest', behavior: glideWay() })
          field?.focus({ preventScroll: true })
        }}
        // The key a row shows works here too, on the row that was
        // right-clicked: press R with the menu open and that row resolves.
        onKeyDown={(event) => {
          // ⌘X, ⌘C and ⌘V do as the edit lines say, with the menu open.
          const chord = event.metaKey && !event.ctrlKey && !event.altKey ? `⌘${keySaid(event).toUpperCase()}` : ''
          // A line folded into one beside it keeps its key too (Do it next week, W, under Later).
          const every = flat(built.current.shown)
          if ((event.ctrlKey || event.altKey || event.metaKey) && !every.some((one) => one && one !== 'separator' && one.keys === chord)) return
          const item = every.find((one) => one && one !== 'separator' && (chord ? one.keys === chord : one.keys?.length === 1 && one.keys.toLowerCase() === keySaid(event).toLowerCase()))
          if (!item || item === 'separator') return
          event.preventDefault()
          event.stopPropagation()
          // A line is chosen already and the menu is on its way out: a letter typed for what comes next (a folder's name,
          // after “Move to…”) is never another line. Its P took a gem's mark off, and the folder picker never came (25 Dec).
          if (!open || pending.current || lineChosen()) return
          // Closed as Escape closes it: the menu has no open switch of its own.
          later(item.run)
          event.currentTarget.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        }}
      >
        {built.current.drawn}
      </ContextMenuContent>
    </ContextMenu>
  )
}

/**
 * A row's grip, clicked (not dragged): its right-click menu, opened under the
 * grip, as the editor's block handle and Notion's do. A right click on the
 * words would put the caret in them first; the grip never does. A "…" too
 * near the window's right edge for a menu to open rightward (menus are up to
 * 20rem wide) hangs it from its right edge instead, as the app's "More"
 * dropdowns do (align end): opened from its left edge, the menu turned back at
 * that point and ended left of the button.
 */
export function openFromGrip(event: React.MouseEvent<HTMLElement>): void {
  event.preventDefault()
  event.stopPropagation()
  const box = event.currentTarget.getBoundingClientRect()
  const right = window.innerWidth - box.left < 20 * parseFloat(getComputedStyle(document.documentElement).fontSize)
  event.currentTarget.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: right ? box.right : box.left, clientY: box.bottom + 4, button: 2 }))
}

/**
 * A "…" inside a RowMenu that opens that menu under itself: the same grouped menu a right click shows, its islands and
 * rows of dots and chips, fitted to the window. Never a second, flat copy of it (Home's newest card ran 21 bare lines
 * off the window's foot, the owner, 20 Dec: "it does not match any of our recent work").
 */
export function RowMenuButton({ label = 'More', className }: { label?: string; className?: string }): React.JSX.Element {
  return (
    <Tip label={label}>
      <button type="button" aria-label={label} data-row-menu-button onClick={openFromGrip}
        className={cn('flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/[0.08] hover:text-foreground', className)}>
        <AliveIcon icon={DotsHorizontalIcon} size={16} />
      </button>
    </Tip>
  )
}

/** Put text on the clipboard and say so. */
export const copy = (text: string, said = 'Copied'): void => void navigator.clipboard.writeText(text).then(() => {
    chime('copy')
    toast(said)
  }, () => refuse('Could not copy it', 'error'))

/** A link to anything (a note, a task, an event, a day), put on the clipboard to paste into a note. */
export const copyLink = (key: string, words: string): void => copy(noteLinkText(key, words), 'Copied a link: paste it into any note')
/** "Copy link", as every kind's menu says it. */
export const copyLinkItem = (key: string, words: string): MenuItem => ({ label: 'Copy link', hint: 'Paste it into any note to link here', run: () => copyLink(key, words) })

/**
 * The same lines in Haligtree's menu window over a sticky (main's popup-menu.ts), for a window too small to
 * hold the menu itself: opened at `at`, where it was right-clicked, and the line chosen runs as it would in
 * the row's menu.
 */
export async function stickyMenu(items: RowItem[], point?: { x: number; y: number }, list = false): Promise<void> {
  // Folded as the row's menu folds them, at the top only: what is folded in stays as it is.
  // A row of picks and a line opening a small tool have no line to draw in the menu window: left out, never a blank line.
  const shown = (list: RowItem[]): Shown[] => tidy(list.filter((one) => one && !(one !== 'separator' && ('heading' in one || 'swatches' in one || 'panel' in one))) as Shown[])
  // An island (a task's When, Do, Elsewhere) laid out as the menu window can draw it: its name as a heading over its
  // own lines, a rule between islands. Sent as they were, each island was one blank line, and a task's menu on Today's
  // sticky read as four empty rows and “Move to the Bin” (6f148a654 grouped the task's menu in islands, 30 Nov).
  const islands = (list: RowItem[]): Shown[] => tidy(list.flatMap((one): Shown[] => {
    if (!one || one === 'separator' || !('island' in one)) return one ? [one] : []
    const rows = shown(one.rows).filter((row) => row !== 'separator')
    return rows.length ? ['separator', ...(one.said === false ? [] : [{ heading: one.island }]), ...rows] : []
  }))
  const lines = (list: Shown[]): unknown[] => list.map((one) => (one === 'separator' ? { separator: true } : 'heading' in one ? { heading: one.heading } : 'items' in one ? { label: one.label, submenu: lines(shown(one.items)) } : 'run' in one ? { label: one.label, keys: one.keys, danger: one.danger } : { label: '' }))
  const top = islands(fold(nest(dangerLast(fits(items, list)))))
  const path = await window.api.stickyMenu(lines(top), point)
  if (!path) return
  let at: Shown | undefined = top[path[0]]
  for (const step of path.slice(1)) at = at && at !== 'separator' && 'items' in at ? shown(at.items)[step] : undefined
  if (at && at !== 'separator' && 'run' in at) at.run()
}
