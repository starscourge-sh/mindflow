import { useState } from "react"

import { ICON_MENU, IconMenu, type Choice } from "@/components/emoji/icon-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { BLOCK_COLORS, type BlockColor } from "@/extensions/block-color"

/**
 * An icon kept as an emoji, pressed to change it: a callout's, a marked day's.
 *
 * What is kept stays an emoji, so Obsidian and the menu bar can say it; the
 * ones in `choices` are drawn as line icons. Leave `color` out and the
 * swatches are not offered.
 */
export function EmojiButton({ icon, choices, color, className, drawn, onPick, locked = false }: {
  icon: string
  choices: Choice[]
  color?: BlockColor
  className?: string
  /** Shown in place of the emoji: a line icon drawn in the app's own look. */
  drawn?: React.ReactNode
  onPick: (change: { icon?: string; color?: BlockColor }) => void
  /** On a note locked for reading: shown, never changed. */
  locked?: boolean
}): React.JSX.Element {
  const [open, setOpen] = useState(false)

  return (
    <Popover open={open && !locked} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {/* `contentEditable={false}`, or inside an editor the caret can be put
            in the button and the emoji typed over. */}
        <button type="button" className={className} contentEditable={false} disabled={locked} aria-label="Change the icon">
          {drawn ?? icon}
        </button>
      </PopoverTrigger>

      {/* Open until Esc or a click elsewhere: the editor taking the focus back never closes it. */}
      <PopoverContent align="start" className={ICON_MENU} onFocusOutside={(event) => event.preventDefault()}>
        <IconMenu
          icon={icon}
          choices={choices}
          onIcon={(one) => onPick({ icon: one ?? "" })}
          colors={color && BLOCK_COLORS}
          color={color}
          onColor={(one) => onPick({ color: one as BlockColor })}
          onDone={() => setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  )
}
