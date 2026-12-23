import { forwardRef, useMemo } from "react"

// --- Tiptap UI Primitive ---
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/tiptap-ui-primitive/tooltip"

import { Kbd, TipText } from "@/components/ui/kbd"

// --- Icons ---
import { CheckIcon } from "@/components/tiptap-icons/check-icon"

// --- Lib ---
import { cn, parseShortcutKeys } from "@/lib/tiptap-utils"

import "@/components/tiptap-ui-primitive/button/button-colors.scss"
import "@/components/tiptap-ui-primitive/button/button.scss"

type ButtonStyle = "ghost" | "primary"
type ButtonVariant = ButtonStyle | "check"
type ButtonSize = "small" | "default" | "large"

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  showTooltip?: boolean
  tooltip?: React.ReactNode
  shortcutKeys?: string
  /**
   * Visual treatment or feature variant.
   *
   * The `check` variant is a checkbox-style toggle button. It defaults to
   * the ghost style and small size, supplies `role="checkbox"`, and renders
   * its own check indicator. Set `aria-checked` to control its state.
   *
   * @example
   * ```tsx
   * <Button
   *   variant="check"
   *   aria-checked={checked}
   *   onClick={() => setChecked((value) => !value)}
   * >
   *   <FilterIcon className="tiptap-button-icon" />
   *   <span className="tiptap-button-text">Only active items</span>
   * </Button>
   * ```
   */
  variant?: ButtonVariant
  size?: ButtonSize
}

/** ⌃⌥⇧⌘, then the key; words (“Ctrl”, off a Mac) with a plus between. */
const chordOf = (keys: string[]): string => {
  const said = keys.map((key) => (key.length > 1 && /^[A-Z]+$/.test(key) ? key[0] + key.slice(1).toLowerCase() : key))
  const at = (key: string): number => ("⌃⌥⇧⌘".includes(key) ? "⌃⌥⇧⌘".indexOf(key) : 4)
  return keys.some((key) => key.length > 1 && /^(ctrl|alt|shift)$/i.test(key)) ? said.join("+") : said.sort((a, b) => at(a) - at(b)).join("")
}

export const ShortcutDisplay: React.FC<{ shortcuts: string[] }> = ({
  shortcuts,
}) => {
  if (shortcuts.length === 0) return null

  return (
    // Beside the name, on its line, in the one keycap every other tip has its keys in (ui/kbd.tsx), written as the Mac
    // writes them: ⌥⌘M. A word key reads as a word ("Space"), not shouted.
    <span className="tiptap-tooltip-keys">
      <Kbd className="bg-foreground/10 text-popover-foreground">{chordOf(shortcuts)}</Kbd>
    </span>
  )
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      children,
      tooltip,
      showTooltip = true,
      shortcutKeys,
      variant,
      size,
      role,
      "aria-checked": ariaChecked,
      ...props
    },
    ref
  ) => {
    const isCheckVariant = variant === "check"
    const buttonStyle: ButtonStyle | undefined = isCheckVariant
      ? "ghost"
      : variant
    const buttonSize = isCheckVariant ? (size ?? "small") : size
    const buttonRole = isCheckVariant ? (role ?? "checkbox") : role
    const buttonAriaChecked = isCheckVariant
      ? (ariaChecked ?? false)
      : ariaChecked
    const shortcuts = useMemo<string[]>(
      () => parseShortcutKeys({ shortcutKeys }),
      [shortcutKeys]
    )
    const content = (
      <>
        {children}
        {isCheckVariant && (
          <span className="tiptap-button-check" aria-hidden="true">
            <CheckIcon />
          </span>
        )}
      </>
    )

    if (!tooltip || !showTooltip) {
      return (
        <button
          // A button, never a form's submit: inside a form (the add-a-task box's description), a picture's "S" sent the
          // task off half written (the user, 23 Nov). A caller's own type still wins.
          type="button"
          data-slot="tiptap-button"
          className={cn("tiptap-button", className)}
          ref={ref}
          data-style={buttonStyle}
          data-size={buttonSize}
          data-variant={isCheckVariant ? "check" : undefined}
          role={buttonRole}
          aria-checked={buttonAriaChecked}
          {...props}
        >
          {content}
        </button>
      )
    }

    return (
      <Tooltip delay={200}>
        <TooltipTrigger
          type="button"
          data-slot="tiptap-button"
          className={cn("tiptap-button", className)}
          ref={ref}
          data-style={buttonStyle}
          data-size={buttonSize}
          data-variant={isCheckVariant ? "check" : undefined}
          role={buttonRole}
          aria-checked={buttonAriaChecked}
          {...props}
        >
          {content}
        </TooltipTrigger>
        <TooltipContent>
          {typeof tooltip === 'string' ? <TipText text={tooltip} /> : tooltip}
          <ShortcutDisplay shortcuts={shortcuts} />
        </TooltipContent>
      </Tooltip>
    )
  }
)

Button.displayName = "Button"
