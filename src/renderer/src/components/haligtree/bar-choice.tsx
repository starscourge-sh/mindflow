import { useEffect, useRef, useState } from 'react'
import type { Editor } from '@tiptap/core'
import { Bold, Bookmark as BookmarkLine, Camera, FileOutput, Gem, Inbox, Italic, Link, ListTodo, MoreHorizontal, Quote, Repeat2, Search, Sparkles, Type } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { chime } from '@/lib/sound'
import { haligtree, useLive, type Settings } from '@/lib/haligtree'
import { BAR_BUTTONS, wearBarHidden } from '@/lib/bar-hidden'
import { BarMenu } from './sub-menu'
import { Island, POP_ISLANDS } from './ui'

/**
 * Choose what the selection bar shows, as "Customize sidebar…" chooses the sidebar's pages: each of its buttons
 * switched on or off, from the bar's own right-click and from Settings › Look. A button switched off leaves the bar
 * but not the app: the bar's "…" still holds it, and its keys still work. Hidden by one stylesheet, so the bar under
 * the panel changes the moment a switch is flicked: the preview is the bar itself.
 */

type Part = { id: string; label: string; icon: React.ComponentType<{ className?: string }> }
/** Its button (or buttons) on the bar. */
const on = (part: Part): string => BAR_BUTTONS[part.id]
type Group = { title: string; parts: Part[] }

export const BAR_GROUPS: Group[] = [
  { title: 'Format', parts: [
    { id: 'bold', label: 'Bold', icon: Bold },
    { id: 'italic', label: 'Italic', icon: Italic },
    { id: 'link', label: 'Link', icon: Link },
    { id: 'styles', label: 'More text styles (Aa)', icon: Type },
    { id: 'bookmark', label: 'Link as a card', icon: BookmarkLine }
  ] },
  { title: 'Keep', parts: [
    { id: 'capture', label: 'Capture', icon: Inbox },
    { id: 'gem', label: 'Gem', icon: Gem },
    { id: 'task', label: 'Task', icon: ListTodo },
    { id: 'lines', label: 'Look up, or captures by line', icon: Search }
  ] },
  { title: 'Move and share', parts: [
    { id: 'move', label: 'Move out', icon: FileOutput },
    { id: 'sync', label: 'Sync', icon: Repeat2 },
    { id: 'picture', label: 'Copy as picture', icon: Camera },
    { id: 'card', label: 'Card', icon: Quote },
    { id: 'help', label: 'Writing help', icon: Sparkles }
  ] }
]
const PARTS = BAR_GROUPS.flatMap((group) => group.parts)

/** The buttons switched off, kept in Settings (worn on the page by lib/haligtree.ts as they load). */
export function useBarHidden(): string[] {
  const settings = useLive(haligtree.settings, null as Settings | null)
  const hidden = settings?.selectionBarHidden ?? []
  return hidden
}

/** Read and written whole, so two quick flicks never lose one. */
async function flip(id: string, show: boolean): Promise<void> {
  const was = (await haligtree.settings()).selectionBarHidden ?? []
  const next = show ? was.filter((one) => one !== id) : [...was.filter((one) => one !== id), id]
  wearBarHidden(next)
  chime(show ? 'on' : 'off')
  await haligtree.setSettings({ selectionBarHidden: next })
}

/** Every button, by group, each with its switch: in the bar's own panel and in Settings. */
export function BarChoices({ hidden, wide = false }: { hidden: string[]; /** Settings' page: the groups side by side. */ wide?: boolean }): React.JSX.Element {
  return (
    <div data-bar-choices className={`${wide ? 'grid items-start gap-2 sm:grid-cols-3' : 'flex flex-col gap-1'} ${POP_ISLANDS}`}>
      {BAR_GROUPS.map((group) => (
        <Island key={group.title} compact title={group.title}>
          <div className="flex flex-col p-1">
            {group.parts.map(({ id, label, icon: Icon }) => (
              <label key={id} data-bar-choice={id} className="flex min-h-7 cursor-pointer items-center gap-2 rounded-sm py-1 pr-1 pl-1.5 text-control text-foreground hover:bg-accent">
                <Icon className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                <Switch size="sm" checked={!hidden.includes(id)} onCheckedChange={(show) => void flip(id, show)} aria-label={`Show ${label} on the bar`} />
              </label>
            ))}
          </div>
        </Island>
      ))}
    </div>
  )
}

/** Settings' picture of the bar: the buttons switched on, in their order, changing as each switch is flicked. */
export function BarSample({ hidden }: { hidden: string[] }): React.JSX.Element {
  return (
    <span aria-hidden data-bar-sample className="flex flex-wrap items-center gap-0.5 rounded-lg border px-1 py-1 text-muted-foreground shadow-xs" style={{ background: 'color-mix(in srgb, var(--accent) 55%, var(--background))' }}>
      {PARTS.filter((part) => !hidden.includes(part.id)).map((part) => (
        <span key={part.id} className="grid size-7 place-items-center rounded-md"><part.icon className="size-4" /></span>
      ))}
      <span className="grid size-7 place-items-center rounded-md"><MoreHorizontal className="size-4" /></span>
    </span>
  )
}

/** Set by the bar's right-click just before it opens the "…": open straight on the switches. */
let toChoose = false

/**
 * The bar's "…": the buttons switched off, each still one click away, and "Customize selection bar…" at its foot. A
 * right-click anywhere on the bar opens it on the switches.
 */
export function BarMore({ editor }: { editor: Editor }): React.JSX.Element {
  const hidden = useBarHidden()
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
        tip={<>More<span className="block text-muted-foreground">Buttons switched off, and a right-click on the bar chooses which show</span></>}>
        {(close) => <MorePanel editor={editor} hidden={hidden} close={close} bar={() => box.current?.closest<HTMLElement>('[data-selection-bar]') ?? null} />}
      </BarMenu>
    </span>
  )
}

function MorePanel({ hidden, close, bar }: { editor: Editor; hidden: string[]; close: () => void; bar: () => HTMLElement | null }): React.JSX.Element {
  const [choosing, setChoosing] = useState(() => {
    const now = toChoose || hidden.length === 0
    toChoose = false
    return now
  })
  // What is switched off and on offer for these words just now (a Look up only for one word, say).
  const here = PARTS.filter((part) => hidden.includes(part.id) && bar()?.querySelector(on(part)))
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
      <div data-bar-customize className="flex max-h-[min(70vh,560px)] w-64 flex-col gap-1 overflow-y-auto p-1">
        <span className="px-1.5 pt-0.5 text-control font-semibold text-foreground">Customize selection bar</span>
        <BarChoices hidden={hidden} />
      </div>
    )
  return (
    <div className={`flex w-60 flex-col gap-1 p-1 ${POP_ISLANDS}`}>
      {here.length > 0 && (
        <Island compact title="Switched off">
          <div className="flex flex-col p-1">
            {here.map((part) => (
              <button key={part.id} type="button" role="menuitem" data-bar-use={part.id} onClick={() => use(part)}
                className="flex min-h-7 w-full cursor-pointer items-center gap-2 rounded-sm py-1 pr-2 pl-1.5 text-left text-control text-foreground hover:bg-accent">
                <part.icon className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">{part.label}</span>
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
