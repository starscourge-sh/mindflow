import { useState, type ReactNode } from "react"
import { ImagePlus, type LucideIcon } from "lucide-react"

import { IconPicker } from "@/components/emoji/icon-picker"
import { Chips } from "@/components/haligtree/display"
import { Swatch } from "@/components/haligtree/dot"
import { Island, Tip, toast } from "@/components/haligtree/ui"
import { saveImage } from "@/extensions/image-drop"
import { isPicture } from "@/lib/line-icons"
import { pickFiles } from "@/lib/pick-files"
import { chime } from "@/lib/sound"

/** One icon drawn by the app: what is kept, its name, and its drawing. */
export type Choice = { icon: string | null; name: string; Icon?: LucideIcon; drawn?: ReactNode }

/** The popover an icon menu stands in, wherever it opens. */
export const ICON_MENU = "w-80 gap-0 p-1.5 text-control [&_.mf-island]:rounded-sm"

const ACROSS = 8
/** The arrows walk the icons as they stand: along a row, and from row to row. */
const walk = (event: React.KeyboardEvent<HTMLDivElement>): void => {
  const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: ACROSS, ArrowUp: -ACROSS }[event.key]
  const all = [...event.currentTarget.children] as HTMLElement[]
  const next = by && all[all.indexOf(document.activeElement as HTMLElement) + by]
  if (!next) return
  event.preventDefault()
  next.focus()
}

/**
 * The one menu an icon is chosen in, wherever a thing has one: a goal, a folder, a group, a project, a callout, a marked
 * day. The app's own icons first, any emoji beside them, and a picture of your own where the thing can wear one; its
 * colour in an island under them. There were three of these, each laid out its own way (the owner, 25 Dec: "make sure
 * all other icon selections feel consistent with this"). A press keeps it open, to see the icon land and to give it a
 * colour; ↵ on an emoji found by its name, or a picture chosen, closes it (`onDone`).
 */
export function IconMenu({ icon, choices, picture = false, onIcon, colors, color, onColor, onDone }: {
  icon: string | null
  /** The app's own icons this thing can wear. */
  choices: Choice[]
  /** Whether it can wear a picture of your own. */
  picture?: boolean
  onIcon: (icon: string | null) => void
  colors?: readonly string[]
  color?: string | null
  onColor?: (color: string) => void
  onDone?: () => void
}): React.JSX.Element {
  const [tab, setTab] = useState<"line" | "emoji" | "own">(choices.some((one) => one.icon === icon) ? "line" : isPicture(icon) ? "own" : "emoji")
  const own = async (): Promise<void> => {
    const [file] = await pickFiles({ title: "Choose an icon", accept: "image/png,image/jpeg,image/gif,image/webp,image/svg+xml,image/avif" })
    if (!file) return
    try {
      onIcon(await saveImage(file))
      onDone?.()
    } catch (cause) {
      chime("nope")
      toast((cause as Error).message, undefined, "error")
    }
  }
  return (
    <div data-icon-menu className="contents">
      <Island compact title="Its icon">
        <div className="flex flex-col gap-1.5 p-1.5">
          <Chips
            options={[{ id: "line", label: "Icons" }, { id: "emoji", label: "Emoji" }, ...(picture ? [{ id: "own", label: "Your own" }] : [])]}
            on={(id) => id === tab}
            pick={(id) => (chime("tap"), setTab(id as typeof tab))}
          />
          {tab === "line" ? (
            <div role="group" aria-label="Icons" className="mf-icon-grid" onKeyDown={walk}>
              {choices.map(({ icon: one, name, Icon, drawn }) => (
                <button key={one ?? ""} type="button" title={name} aria-label={name} aria-pressed={one === icon} data-icon-choice={one ?? ""} onClick={() => one !== icon && onIcon(one)}>
                  {Icon ? <Icon strokeWidth={1.75} /> : drawn}
                </button>
              ))}
            </div>
          ) : tab === "emoji" ? (
            <IconPicker icon={icon ?? ""} onPick={(one, done) => (one !== icon && onIcon(one), done && onDone?.())} />
          ) : (
            <div className="flex items-start gap-3 px-1 py-1">
              {isPicture(icon) && <img src={icon} alt="" className="size-6 shrink-0 rounded-sm object-cover" />}
              <span className="min-w-0 flex-1 text-meta leading-snug text-muted-foreground">A picture or a GIF. It is shown small, so a simple one works best.</span>
              <button type="button" data-icon-own className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md bg-accent px-2 py-1 transition-colors hover:bg-foreground/15 [&>svg]:size-4" onClick={() => void own()}>
                <ImagePlus />Choose…
              </button>
            </div>
          )}
        </div>
      </Island>
      {colors && onColor && <Island compact title="Its colour"><Colours colors={colors} color={color} onPick={onColor} className="px-2 py-1.5" /></Island>}
    </div>
  )
}

/** A row of colours, the one in use ticked. */
export function Colours({ colors, color, onPick, className = "" }: { colors: readonly string[]; color?: string | null; onPick: (color: string) => void; className?: string }): React.JSX.Element {
  return (
    <div role="group" aria-label="Its colour" className={`flex flex-wrap items-center gap-0.5 ${className}`}>
      {colors.map((one) => (
        <Tip key={one} label={one[0].toUpperCase() + one.slice(1)}>
          <button type="button" aria-label={one} aria-pressed={color === one} data-color-dot={one} onClick={() => onPick(one)}
            className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md transition-colors hover:bg-accent motion-reduce:transition-none">
            <Swatch color={`var(--tt-color-text-${one})`} on={color === one} />
          </button>
        </Tip>
      ))}
    </div>
  )
}
