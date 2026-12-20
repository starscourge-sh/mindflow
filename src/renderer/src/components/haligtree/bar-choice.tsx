import { useEffect, useRef, useState } from 'react'
import type { Editor } from '@tiptap/core'
import { Bold, Check, FileOutput, Italic, Link, MoreHorizontal, Search, Sparkles, Type } from 'lucide-react'
// The bar's own icons (selection-actions.tsx), so each choice wears the face its button wears on the bar.
import { Bookmark as BookmarkLine, Camera, HardDrive as Save, ListTodo } from '@/components/ui/icons'
import { chime } from '@/lib/sound'
import { haligtree, useLive, type Settings } from '@/lib/haligtree'
import { BAR_BUTTONS, wearBarHidden } from '@/lib/bar-hidden'
import { inOrder } from '@/lib/place-order'
import { BarMenu } from './sub-menu'
import { Choices } from './settings-show'
import { SortableList, SortableRow } from './sortable'
import { dropOrder } from './places'
import { Island, POP_ISLANDS, Tip, toast } from './ui'

/**
 * Choose what the selection bar shows, the way Safari's "Customize Toolbar…" does: the bar is the control. In
 * Settings, the bar itself: click a button to hide or show it, drag one to a new place. A right-click on the real bar
 * opens the same choices as a menu with checkmarks. A hidden button leaves the bar but not the app: the bar's "…"
 * still holds it, and its keys still work. Hidden and ordered by one stylesheet (lib/bar-hidden.ts), so the real bar
 * changes the moment a choice is made.
 */

type Part = { id: string; label: string; icon: React.ComponentType<{ className?: string }>; /** Keeps its word on the real bar, as “Keep” does. */ word?: boolean; /** Shown on the bar only for some words: when. */ when?: string }
/** Its button (or buttons) on the bar. */
const on = (part: Part): string => BAR_BUTTONS[part.id]

/** Every button, in the bar's usual order. */
const PARTS: Part[] = [
  { id: 'bold', label: 'Bold', icon: Bold },
  { id: 'italic', label: 'Italic', icon: Italic },
  { id: 'link', label: 'Link', icon: Link },
  { id: 'styles', label: 'Text styles', icon: Type },
  { id: 'bookmark', label: 'Link as a card', icon: BookmarkLine, when: 'On a link' },
  // One button on the bar since Capture and Gem became its rows (15 Dec): listed as two, their checkmarks hid nothing
  // and the list named buttons the bar did not have (the owner, 17 Dec: "something is off here").
  { id: 'keep', label: 'Keep', icon: Save, word: true },
  { id: 'task', label: 'Task', icon: ListTodo },
  { id: 'lines', label: 'Look up', icon: Search, when: 'On one to three words or a question' },
  { id: 'move', label: 'Move out', icon: FileOutput },
  { id: 'picture', label: 'Copy as picture', icon: Camera, when: 'On code, a table or numbers' },
  { id: 'help', label: 'Writing help', icon: Sparkles }
]
const USUAL = PARTS.map((part) => part.id)
const nameOf = (id: string): string | undefined => PARTS.find((part) => part.id === id)?.label
const ordered = (order: string[]): Part[] => inOrder(PARTS, order, (part) => part.id)

/** The buttons hidden, and their order, kept in Settings (worn on the page by lib/haligtree.ts as they load). */
function useBar(): { hidden: string[]; order: string[] } {
  const settings = useLive(haligtree.settings, null as Settings | null)
  return { hidden: settings?.selectionBarHidden ?? [], order: settings?.selectionBarOrder ?? [] }
}

/** Read and written whole, so two quick clicks never lose one. */
async function flip(id: string, show: boolean): Promise<void> {
  const settings = await haligtree.settings()
  const was = settings.selectionBarHidden ?? []
  const next = show ? was.filter((one) => one !== id) : [...was.filter((one) => one !== id), id]
  wearBarHidden(next, settings.selectionBarOrder ?? [])
  chime(show ? 'on' : 'off')
  await haligtree.setSettings({ selectionBarHidden: next })
}

/** Every button shown and in the usual order again, said with Undo. */
async function restore(): Promise<void> {
  const settings = await haligtree.settings()
  const was = { selectionBarHidden: settings.selectionBarHidden ?? [], selectionBarOrder: settings.selectionBarOrder ?? [] }
  if (!was.selectionBarHidden.length && !was.selectionBarOrder.length) return chime('nope')
  chime('settled')
  await haligtree.setSettings({ selectionBarHidden: [], selectionBarOrder: [] })
  toast('The selection bar is back as it came', () => void haligtree.setSettings(was).then(() => chime('shift')))
}

/** A tiny bar for the "Icons" and "Icons and text" choice: what the real bar's buttons look like either way. */
function TinyBar({ words }: { words: boolean }): React.JSX.Element {
  const parts = PARTS.filter((part) => ['bold', 'italic', 'task'].includes(part.id))
  return (
    <span className="absolute inset-0 grid place-items-center">
      <span className="flex items-center gap-0.5 rounded-md border px-1 py-0.5 text-[0.6471rem] leading-none text-muted-foreground shadow-xs" style={{ background: 'color-mix(in srgb, var(--accent) 55%, var(--background))' }}>
        {parts.map((part) => (
          <span key={part.id} className="flex h-5 items-center gap-1 rounded px-1"><part.icon className="size-3" />{words && part.label}</span>
        ))}
      </span>
    </span>
  )
}

/**
 * Settings' Selection bar: the two looks to choose between, each drawn as a tiny bar, and under them the bar itself,
 * every button in your order. Click one to hide or show it (a hidden one stays in its place, faint, struck through);
 * drag one along the bar to move it.
 */
export function BarCustomize({ words, setWords }: { words: boolean; setWords: (words: boolean) => void }): React.JSX.Element {
  const { hidden, order } = useBar()
  return (
    <div data-bar-customize-settings className="@container flex flex-col gap-3">
      <Choices label="Buttons show" min="9rem" options={[{ id: 'icons', label: 'Icons', show: <TinyBar words={false} /> }, { id: 'words', label: 'Icons and text', show: <TinyBar words /> }]}
        on={(id) => (id === 'words') === words} pick={(id) => setWords(id === 'words')} />
      <div data-bar-live role="toolbar" aria-label="The selection bar" className="@container/bar flex w-full items-center gap-0 @[40rem]/bar:gap-0.5 overflow-x-auto rounded-xl border p-1 text-control text-muted-foreground shadow-xs" style={{ background: 'color-mix(in srgb, var(--accent) 55%, var(--background))' }}>
        <SortableList axis="x" items={ordered(order)} keyOf={(part) => part.id} onMove={dropOrder('selectionBarOrder', USUAL, nameOf)}>
          {(row) => row.map((part) => {
            const off = hidden.includes(part.id)
            return (
              <SortableRow key={part.id} id={part.id} glide={`bar-live-${part.id}`} className="flex shrink-0">
                <Tip label={<>{part.label}<span className="block text-muted-foreground">{off ? 'Hidden, kept in the bar’s “…”. Click to show' : 'Click to hide'}</span></>}>
                  <button type="button" data-bar-live-button={part.id} aria-pressed={!off} aria-label={part.label} onClick={() => void flip(part.id, off)}
                    className="relative flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-1.5 @[40rem]/bar:px-2 text-foreground transition-[opacity,background-color] duration-150 hover:bg-foreground/[0.07]"
                    style={{ opacity: off ? 0.4 : 1 }}>
                    <part.icon className="size-4 shrink-0" />{part.word && <span className="hidden @[34rem]/bar:inline">{part.label}</span>}
                    {/* A hidden one is struck through, as a muted bell is. */}
                    {off && <span aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 h-[1.5px] w-6 -translate-x-1/2 -translate-y-1/2 -rotate-45 rounded-full bg-current" />}
                  </button>
                </Tip>
              </SortableRow>
            )
          })}
        </SortableList>
        <span aria-hidden className="ml-auto grid h-8 w-7 shrink-0 place-items-center rounded-md"><MoreHorizontal className="size-4" /></span>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-1">
        <p className="text-meta text-muted-foreground">Click a button to hide or show it. Drag to reorder.</p>
        <button type="button" data-bar-restore onClick={() => void restore()} className="cursor-pointer text-meta text-muted-foreground transition-colors hover:text-foreground">Restore defaults</button>
      </div>
    </div>
  )
}

/** The real bar's right-click: every button with a checkmark when it shows, as a macOS toolbar's menu has. A hint under
 * its name stays whole on one line and the menu widens to it, never broken mid-phrase (the owner, 20 Dec, "weve talked
 * about this": "On one to three words or / a question" in a menu fixed at 14rem; the 12 Dec line-break rule). */
function BarChecks({ hidden, order }: { hidden: string[]; order: string[] }): React.JSX.Element {
  return (
    <div data-bar-choices className="flex flex-col p-1">
      {ordered(order).map((part) => {
        const shown = !hidden.includes(part.id)
        return (
          <button key={part.id} type="button" role="menuitemcheckbox" aria-checked={shown} data-bar-choice={part.id} onClick={() => void flip(part.id, !shown)}
            className="flex min-h-7 w-full cursor-pointer items-center gap-2 rounded-sm py-1 pr-2 pl-1.5 text-left text-control text-foreground hover:bg-accent">
            <Check className={`size-3.5 shrink-0 ${shown ? '' : 'invisible'}`} />
            <part.icon className="size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">{part.label}{part.when && <span className="block whitespace-nowrap text-meta text-muted-foreground">{part.when}</span>}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Set by the bar's right-click just before it opens the "…": open straight on the checkmarks. */
let toChoose = false

/**
 * The bar's "…": the hidden buttons, each still one click away, and "Customize selection bar…" at its foot. A
 * right-click anywhere on the bar opens it on the checkmarks.
 */
export function BarMore({ editor }: { editor: Editor }): React.JSX.Element {
  const { hidden, order } = useBar()
  const box = useRef<HTMLSpanElement>(null)
  const [event] = useState(() => `haligtree:bar-more:${crypto.randomUUID()}`)
  useEffect(() => {
    const bar = box.current?.closest<HTMLElement>('[data-selection-bar]')
    if (!bar) return
    const choose = (click: MouseEvent): void => {
      click.preventDefault()
      click.stopPropagation()
      toChoose = true
      dispatchEvent(new CustomEvent(event))
    }
    bar.addEventListener('contextmenu', choose)
    return () => bar.removeEventListener('contextmenu', choose)
  }, [event])
  return (
    <span ref={box} className="contents" data-bar-more>
      <BarMenu label="More on the bar" icon={MoreHorizontal} lit={false} openOn={event}
        tip={<>More<span className="block text-muted-foreground">Hidden buttons. Right-click the bar to choose which show</span></>}>
        {(close) => <MorePanel editor={editor} hidden={hidden} order={order} close={close} bar={() => box.current?.closest<HTMLElement>('[data-selection-bar]') ?? null} />}
      </BarMenu>
    </span>
  )
}

function MorePanel({ hidden, order, close, bar }: { editor: Editor; hidden: string[]; order: string[]; close: () => void; bar: () => HTMLElement | null }): React.JSX.Element {
  const [choosing, setChoosing] = useState(() => {
    const now = toChoose || hidden.length === 0
    toChoose = false
    return now
  })
  // What is hidden and on offer for these words just now (a Look up only for one word, say).
  const here = ordered(order).filter((part) => hidden.includes(part.id) && bar()?.querySelector(on(part)))
  // Brought back into the bar to be used, so a menu it opens (Aa, Writing help) opens from it; it goes again with the bar.
  const use = (part: Part): void => {
    const button = bar()?.querySelector<HTMLElement>(on(part))
    if (!button) return
    button.setAttribute('data-bar-brought', '')
    close()
    requestAnimationFrame(() => button.click())
  }
  if (choosing)
    return (
      <div data-bar-customize className="flex max-h-[min(70vh,560px)] w-max min-w-56 flex-col overflow-y-auto p-1">
        <span className="px-2 pt-1 pb-0.5 text-meta font-medium text-muted-foreground">Show on the bar</span>
        <BarChecks hidden={hidden} order={order} />
      </div>
    )
  return (
    <div className={`flex w-60 flex-col gap-1 p-1 ${POP_ISLANDS}`}>
      {here.length > 0 && (
        <Island compact title="Hidden">
          <div className="flex flex-col p-1">
            {here.map((part) => (
              <button key={part.id} type="button" role="menuitem" data-bar-use={part.id} onClick={() => use(part)}
                className="flex min-h-7 w-full cursor-pointer items-center gap-2 rounded-sm py-1 pr-2 pl-1.5 text-left text-control text-foreground hover:bg-accent">
                <part.icon className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">{part.label}</span>
              </button>
            ))}
          </div>
        </Island>
      )}
      <button type="button" role="menuitem" data-bar-customize-open onClick={() => setChoosing(true)}
        className="flex min-h-7 w-full cursor-pointer items-center rounded-sm px-2 py-1 text-left text-control text-foreground hover:bg-accent">
        Customize selection bar…
      </button>
    </div>
  )
}
