import { MENU_HINT, MENU_LINE } from '@/lib/float'
import { Fragment, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { chime, soundOn, step } from '@/lib/sound'
import { AliveIcon } from '@/components/ui/alive-icon'
import DotsHorizontalIcon from '@/components/ui/dots-horizontal-icon'

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuShortcut,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { allThemes, applyTheme, currentTheme, themeName, type Theme } from '@/lib/theme'
import { useLive, haligtree, type Settings } from '@/lib/haligtree'
import { MenuRows, Tip } from './ui'
import { cn } from '@/lib/cn'
import { Swatch } from '../theme/theme-picker'
import { keyFor } from '@/lib/keys'
import { MenuGlyph } from '@/components/ui/menu-icon'
import { MenuIsland } from './menu-island'

/** One setting the box can have switched on or off. */
type Option = { label: string; /** What it means, as a tip on the line: the label stays a short name. */ hint?: string; on: boolean; keys?: string; set: (on: boolean) => void; icon?: ComponentProps<typeof AliveIcon>['icon'] }
/** Something to do rather than switch: a new box, a bigger window. */
export type Action = { label: string; hint?: string; keys?: string; run: () => void; /** Opens somewhere to type: run once the menu has closed, so the keys land there. */ typing?: boolean }
/** A choice that opens somewhere to type, waiting for its menu to close: run there, in place of giving the keys back. */
let afterClose: (() => void) | null = null
/**
 * One labelled part of a menu. 'sounds' and 'theme' are the app's own
 * switches, drawn where they stand in the list. Defined once, so the gear
 * menu and a right click on the note show the same items in the same words.
 */
export type Section = { label?: string; items: (Option | Action | Field | 'sounds' | 'theme')[] }
/** A control that lives in the menu itself (a number to drag or type), on a row with its name. Its keys stay its own. */
export type Field = { label: string; field: ReactNode }

/** Closed, the keys go back to the writing, not to the button. */
const backToWriting = (event: Event): void => {
  event.preventDefault()
  const run = afterClose
  afterClose = null
  if (run) return run()
  document.querySelector<HTMLElement>('.tiptap.ProseMirror')?.focus()
}

/** Sounds on or off: set first, so turning sound on is heard and turning it off is not. */
function SoundsItem(): React.JSX.Element | null {
  const settings = useLive(haligtree.settings, null as Settings | null)
  if (!settings) return null
  return (
    <DropdownMenuCheckboxItem checked={settings.sounds} onCheckedChange={(sounds) => {
      soundOn(sounds)
      void haligtree.setSettings({ sounds })
    }} onSelect={(event) => event.preventDefault()}>
      Sounds
    </DropdownMenuCheckboxItem>
  )
}

/**
 * The themes as one grid of swatches inline, never a submenu of radio lines: each is worn as you pass it, against your
 * own note, its name said under the grid; leaving the grid, or the menu shutting, without a pick puts back the one
 * that was on.
 */
function ThemeTiles(): React.JSX.Element {
  // Mounted as the menu opens, so it starts from the theme on now.
  const [theme, setTheme] = useState<Theme>(currentTheme())
  const [shown, setShown] = useState<Theme>(theme)
  const kept = useRef(theme)
  kept.current = theme
  // Shut while one was being tried: the one picked (or on before) is worn again.
  useEffect(() => () => applyTheme(kept.current, false), [])
  const back = (): void => (setShown(kept.current), applyTheme(kept.current, false))
  const themes = allThemes()
  return (
    // Put back only when the pointer is really off the grid: while a theme turns the window over (a view transition)
    // the page is a picture over everything, and the grid got a leave whenever the pointer moved on it, so the window
    // flickered back to yours mid-pass (the owner, 15 Dec, of the same in Settings' tiles).
    // A group itself, so its island keeps the name "Theme" (menu-island.tsx MenuIsland hides the name over one plain line).
    <div data-theme-tiles role="group" aria-label="Themes" onPointerLeave={(event) => {
      const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
      if (event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom) back()
    }}>
      <div className="grid grid-cols-7 gap-0.5 p-0.5">
        {themes.map((one, at) => (
          <DropdownMenuItem key={one} role="menuitemradio" aria-checked={one === theme} aria-label={themeName(one)} data-theme-pick={one}
            // Each theme has its own note, so passing through them is a scale.
            onFocus={() => (step(at), setShown(one), applyTheme(one, false))}
            onSelect={(event) => {
              event.preventDefault()
              chime('settled')
              applyTheme(one)
              setTheme(one)
            }}
            className={cn('min-h-0 justify-center rounded-md p-0 py-1.5', one === theme ? 'bg-accent' : 'focus:bg-accent/50')}>
            <Swatch theme={one} />
          </DropdownMenuItem>
        ))}
      </div>
      <div data-theme-name className="px-2 pt-0.5 pb-1 text-meta text-muted-foreground">{themeName(shown)}{shown !== theme && <span> · {themeName(theme)} now</span>}</div>
    </div>
  )
}

/** A line with more to say than its short name: the rest on a quiet second line under it, never a tip (a menu row shows no floating surface). */
const Named = ({ label, hint }: { label: string; hint?: string }): React.JSX.Element =>
  hint ? <span className="flex min-w-0 flex-col"><span className={MENU_LINE}>{label}</span><span data-menu-hint className={MENU_HINT}>{hint}</span></span> : <span className={MENU_LINE}>{label}</span>

/** One switch or action, as every part of the menu draws it, its hint under its name. */
function Item({ one }: { one: Option | Action }): React.JSX.Element {
  return 'on' in one ? (
    <DropdownMenuCheckboxItem checked={one.on} onCheckedChange={one.set} onSelect={(event) => event.preventDefault()}>
      {/* Its own drawing in the menu's one icon place, at the line's start, as every menu has it. */}
      {one.icon ? <AliveIcon key={String(one.on)} icon={one.icon} size={14} className="text-muted-foreground" /> : <MenuGlyph label={one.label} small />}
      <Named label={one.label} hint={one.hint} />
      {one.keys && keyFor(one.keys) && <DropdownMenuShortcut>{keyFor(one.keys)}</DropdownMenuShortcut>}
    </DropdownMenuCheckboxItem>
  ) : (
    // Room on the right like the tickable rows, so every shortcut lines up.
    <DropdownMenuItem onSelect={() => (one.typing ? (afterClose = one.run) : one.run())} className="pr-8">
      {/* Every line its drawing in the one icon place, as every menu row has it. */}
      <MenuGlyph label={one.label} small />
      <Named label={one.label} hint={one.hint} />
      {one.keys && keyFor(one.keys) && <DropdownMenuShortcut>{keyFor(one.keys)}</DropdownMenuShortcut>}
    </DropdownMenuItem>
  )
}

/** The sections, each in its labelled island (menu-island.tsx MenuIsland), as every menu groups its rows; the theme a
 *  grid of swatches in an island of its own, after the part it is listed in. */
function MenuSections({ sections }: { sections: Section[] }): React.JSX.Element {
  const shown = sections.filter((one) => one.items.length > 0)
  return (
    <>
      {shown.map((section, at) => {
        const rows = section.items.filter((one): one is Exclude<typeof one, 'theme'> => one !== 'theme')
        return (
          <Fragment key={section.label ?? at}>
            <MenuIsland title={section.label ?? ''} said={!!section.label}>
              {rows.map((one) =>
                one === 'sounds' ? <SoundsItem key="sounds" />
                : 'field' in one ? (
                  <div key={one.label} data-menu-field className="flex items-center justify-between gap-3 px-2 py-1 text-control" onKeyDown={(event) => event.stopPropagation()}>
                    <span>{one.label}</span>{one.field}
                  </div>
                )
                : <Item key={one.label} one={one} />
              )}
            </MenuIsland>
            {section.items.includes('theme') && <MenuIsland title="Theme"><ThemeTiles /></MenuIsland>}
          </Fragment>
        )
      })}
    </>
  )
}

/**
 * Everything about the box that is not the writing, behind one button: what
 * matters first (the words, their kind, Create) stays in view, the rest is a
 * click or its own key away. Each switch keeps its shortcut, shown here.
 */
export function OptionsMenu({ sections, options = [], actions = [], app = false, label = 'Options', icon = <AliveIcon icon={DotsHorizontalIcon} size={16} />, side = 'top', align = 'start', className = '', tip = true, heading }: {
  /** A line at the menu's top naming what it is for, whole: a deck's full name when its tile cuts it short. */
  heading?: string
  /** False on a thing that is itself a surface (a deck tile): a menu button says what it is by opening, one hover one surface. */
  tip?: boolean
  /** The menu in labelled parts; or, for a short one, options then actions. */
  sections?: Section[]
  options?: Option[]
  actions?: Action[]
  /** The app's own settings (sounds, theme), not the note's. */
  app?: boolean
  label?: string
  icon?: React.ReactNode
  side?: 'top' | 'bottom'
  align?: 'start' | 'end'
  className?: string
}): React.JSX.Element {
  const parts = sections ?? [{ items: [...options, ...(app ? (['sounds', 'theme'] as const) : [])] }, { items: actions }]
  return (
    <>
    {/* On a page's line that folds behind ⋯: its rows join that menu, never a menu behind a menu. */}
    <MenuRows group={label}><MenuSections sections={parts} /></MenuRows>
    <DropdownMenu modal={false}>
      <Tip label={tip ? label : ''}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={label}
            // A window control, not part of the note: out of the tab order, and
            // a click on it leaves the caret where it was.
            tabIndex={-1}
            onMouseDown={(event) => event.preventDefault()}
            className={cn('flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground', className)}>
            {icon}
          </button>
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align={align} side={side} collisionPadding={12} className="w-64 text-control" onCloseAutoFocus={backToWriting}>
        {heading && <DropdownMenuLabel data-menu-heading className="w-0 min-w-full px-2 pt-2 pb-1 text-control font-semibold whitespace-normal text-foreground hyphens-auto [overflow-wrap:break-word]">{heading}</DropdownMenuLabel>}
        <MenuSections sections={parts} />
      </DropdownMenuContent>
    </DropdownMenu>
    </>
  )
}

/** The same sections, opened where the pointer is: a right click on the note. */
export function PointMenu({ at, onClose, sections }: { at: { x: number; y: number } | null; onClose: () => void; sections: Section[] }): React.JSX.Element {
  return (
    <DropdownMenu modal={false} open={!!at} onOpenChange={(open) => void (!open && onClose())}>
      <DropdownMenuTrigger asChild>
        <span aria-hidden className="pointer-events-none fixed size-0" style={{ left: at?.x ?? 0, top: at?.y ?? 0 }} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="bottom" sideOffset={0} className="w-64 text-control" onCloseAutoFocus={backToWriting}>
        <MenuSections sections={sections} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
