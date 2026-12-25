import { useEffect, useRef, useState, type ReactNode } from 'react'
import { contrast } from '@/lib/on-accent'
import { cn } from '@/lib/cn'
import { chime } from '@/lib/sound'
import { keyFor } from '@/lib/keys'
import { smallPicture } from '@/lib/notes'
import { AliveIcon } from '@/components/ui/alive-icon'
import { MenuEnd } from '@/components/ui/menu-icon'
import DotsHorizontalIcon from '@/components/ui/dots-horizontal-icon'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuShortcut, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { grouped } from '@/lib/menu-fold'
import { MenuIsland } from './menu-island'
import { dangerLast, fits, type MenuItem } from './row-menu'
import { Tip } from './ui'

/**
 * A collection read as a page, the way a music app shows an album: a band
 * tinted from its cover, the cover, what it is, its name set large, a line of
 * counts, then a row of what you can do with it. The tag page and an open
 * question share it.
 */

type RGB = [number, number, number]

/** Any CSS colour, `var(--x)` and oklch too, as sRGB: the browser works it out, a canvas reads it. */
function rgbOf(css: string): RGB {
  const probe = document.createElement('i')
  probe.style.color = css
  document.body.append(probe)
  const said = getComputedStyle(probe).color
  probe.remove()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.fillStyle = said
  context.fillRect(0, 0, 1, 1)
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data
  return [r, g, b]
}

/**
 * A picture's colour: shrunk to a few pixels and averaged, the vivid pixels
 * counting for more, so a red cup on a grey table reads red, not grey. Once
 * per picture.
 */
const sampled = new Map<string, Promise<RGB | null>>()
function colourOf(src: string): Promise<RGB | null> {
  if (!sampled.has(src))
    // The small copy the main process makes for lists: a data URL, which a canvas may read, where the stored file is another origin.
    sampled.set(src, (src.startsWith('haligtree:') ? smallPicture(src) : Promise.resolve(src))
      .then(async (small) => {
        if (!small) throw new Error('no picture')
        const image = new Image()
        image.crossOrigin = 'anonymous'
        image.src = small
        await image.decode()
        return image
      })
      .then((image) => {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 16
        const context = canvas.getContext('2d', { willReadFrequently: true })!
        context.drawImage(image, 0, 0, 16, 16)
        const data = context.getImageData(0, 0, 16, 16).data
        const sum = [0, 0, 0, 0]
        for (let at = 0; at < data.length; at += 4) {
          const [r, g, b, a] = [data[at], data[at + 1], data[at + 2], data[at + 3]]
          const weight = (a / 255) * (0.08 + ((Math.max(r, g, b) - Math.min(r, g, b)) / 255) ** 1.5)
          sum[0] += r * weight
          sum[1] += g * weight
          sum[2] += b * weight
          sum[3] += weight
        }
        return sum[3] ? (sum.slice(0, 3).map((v) => Math.round(v / sum[3])) as RGB) : null
      })
      .catch(() => null))
  return sampled.get(src)!
}

/** Worked out again when the theme changes: a light band in a dark theme would shout. */
function useTheme(): number {
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    const watch = new MutationObserver(() => setTurn((n) => n + 1))
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-solid'] })
    return () => watch.disconnect()
  }, [])
  return turn
}

/**
 * The band's colour: the cover's (or the given colour), mixed into the page
 * colour only as far as the words, plain and grey, still read at 4.5 to 1
 * over it, in light themes and dark.
 */
export function useTint(src: string | null | undefined, colour: string | null | undefined): string | null {
  const theme = useTheme()
  const [tint, setTint] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    void (src ? colourOf(src) : Promise.resolve(null)).then((found) => {
      if (!live) return
      const from = found ?? (colour ? rgbOf(colour) : null)
      if (!from) return setTint(null)
      const style = getComputedStyle(document.documentElement)
      const page = rgbOf(style.getPropertyValue('--background'))
      const inks = [rgbOf(style.getPropertyValue('--foreground')), rgbOf(style.getPropertyValue('--muted-foreground'))]
      for (let share = 0.55; share > 0.04; share -= 0.01) {
        const mixed = page.map((c, i) => Math.round(share * from[i] + (1 - share) * c)) as RGB
        if (inks.every((ink) => contrast(ink, mixed) >= 4.6)) return setTint(`rgb(${mixed.join(' ')})`)
      }
      setTint(null)
    })
    return () => void (live = false)
  }, [src, colour, theme])
  return tint
}

/**
 * The top of a goal's page: its kind, then its icon and name on one line in the plain font, then its facts. A small name,
 * as the approved drawing has it: what you come for is under it (the owner, 25 Dec). It is never cut, only wrapped.
 */
export function CollectionHeader({ label, face, title, meta, actions }: {
  /** What kind of page it is, small over the name. */
  label: string
  face: ReactNode
  title: ReactNode
  /** Its facts, the first in the ink colour. */
  meta: ReactNode[]
  actions?: ReactNode
}): React.JSX.Element {
  return (
    <header data-collection-header className="page-column flex flex-col gap-2 px-5 pt-6 pb-4 @[44rem]/note:px-8 @[44rem]/note:pt-8">
      <span className="text-meta font-medium text-muted-foreground">{label}</span>
      <div className="flex items-start gap-2.5">
        {face}
        {/* The page's own name, as its heading: what a screen reader lands on and lists. */}
        <h1 className="min-w-0 flex-1 font-sans text-lead leading-[1.8rem] font-semibold tracking-[-0.012em] break-words text-foreground">{title}</h1>
      </div>
      <p className="text-control text-muted-foreground">
        {/* Each part whole on its line ("4 logs", never "4" then "logs"): the line breaks only between parts, after the dot. */}
        {meta.map((part, index) => (
          <span key={index}>
            <span data-meta-part className={`whitespace-nowrap ${index === 0 ? 'font-medium text-foreground' : ''}`}>{part}</span>
            {index < meta.length - 1 && <><span aria-hidden className="mx-1.5">·</span>{'\u200B'}</>}
          </span>
        ))}
      </p>
      {/* No row at all when there is nothing to do here: an empty row read as a gap under the date line. */}
      {actions && <div className="flex flex-wrap items-center gap-1 pt-1 @[44rem]/note:gap-2">{actions}</div>}
    </header>
  )
}

const QUIET = 'flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-[color,background-color,scale] duration-150 ease-in-out hover:bg-foreground/[0.06] hover:text-foreground active:scale-[0.94] data-[state=open]:text-foreground aria-pressed:text-primary aria-pressed:[&_svg]:fill-current [&_svg]:size-5'

/** ··· as a button: the same lines a right click gives. */
export function MenuButton({ items, label = 'More', small = false, name, icon, className }: { /** Or made as it opens, so a button on every card of a list makes no menu until one is opened. */ items: MenuItem[] | (() => MenuItem[]); label?: string; small?: boolean; /** Its data-menu, for a probe. */ name?: string; /** In place of the three dots (a post's ×). */ icon?: React.ReactNode; className?: string }): React.JSX.Element {
  // Its lines made only while it is open (a right click's menu does the same, row-menu.tsx), kept while it fades out.
  const [open, setOpen] = useState(false)
  type Line = Exclude<MenuItem, 'separator' | false | null | undefined>
  const built = useRef<(Line | 'separator' | { island: string; rows: Line[] })[]>([])
  // The same rule as a right click: a page's own ⋯ is the list's menu, so only lines that cannot run here are left out.
  if (open) built.current = grouped(dangerLast(fits(typeof items === 'function' ? items() : items, true))).filter(Boolean) as typeof built.current
  const line = (item: Line): React.JSX.Element => (
    <DropdownMenuItem key={item.label} data-menu-item={item.id} variant={item.danger ? 'destructive' : 'default'} onSelect={item.run}>
      {item.icon}
      {item.label}
      {(item.trail || item.keys) && <MenuEnd>{item.keys && keyFor(item.keys) && <DropdownMenuShortcut>{keyFor(item.keys)}</DropdownMenuShortcut>}{item.trail}</MenuEnd>}
    </DropdownMenuItem>
  )
  return (
    <DropdownMenu modal={false} onOpenChange={setOpen}>
      <Tip label={label}>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label={label} data-menu={name} className={cn(small ? 'flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/[0.08] hover:text-foreground data-[state=open]:text-foreground' : QUIET, className)}>
            {icon ?? <AliveIcon icon={DotsHorizontalIcon} size={small ? 16 : 20} />}
          </button>
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align={small ? 'end' : 'start'} className="w-56">
        {/* Groups with no name for its runs of lines, as a right click's (lib/menu-fold.ts grouped). */}
        {built.current.map((item, index) => (item === 'separator' ? null : 'island' in item ? <MenuIsland key={index} title={item.island} said={false}>{item.rows.map(line)}</MenuIsland> : line(item)))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The view switch on the right of the actions, in words, the way a music app says "List". */
export function ViewSwitch<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string; icon: ReactNode }[]; onChange: (to: T) => void }): React.JSX.Element {
  return (
    <span className="ml-auto flex items-center rounded-full p-0.5 text-control">
      {options.map((one) => (
        <button
          key={one.id}
          type="button"
          aria-pressed={value === one.id}
          onClick={() => void (value !== one.id && (chime(one.id === options[0].id ? 'fold' : 'slide'), onChange(one.id)))}
          className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-colors [&_svg]:size-3.5 ${value === one.id ? 'bg-foreground/[0.07] text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
        >
          {one.icon}
          <span className="hidden @[30rem]/band:inline">{one.label}</span>
        </button>
      ))}
    </span>
  )
}

/** The first picture in a note's body, or nothing. */
export function pictureIn(body: unknown): string | null {
  let found: string | null = null
  const walk = (node: unknown): void => {
    if (found || !node || typeof node !== 'object') return
    const { type, attrs, content } = node as { type?: string; attrs?: { src?: string }; content?: unknown[] }
    if (type === 'image' && attrs?.src && /^(haligtree|https?):/.test(attrs.src)) found = attrs.src
    content?.forEach(walk)
  }
  walk(body)
  return found
}
