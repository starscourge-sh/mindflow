import * as React from "react"
import { FLOAT } from '@/lib/float'
import { cn } from "@/lib/cn"
import { onScrollAway } from "@/lib/scroll-away"
import { Tooltip as TooltipPrimitive } from "radix-ui"
import { roomFrom } from "@/lib/traffic-lights"

function TooltipProvider({
  delayDuration = 0,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delayDuration={delayDuration}
      {...props}
    />
  )
}

// Something opened (a menu, a popover, a sheet, a dialog) is what you are
// looking at: no tip draws over it. Only the tips of its own controls show
// while it is open, and a tip already showing goes when one opens.
const OPENED = '[data-state="open"]:is([role="menu"],[role="dialog"],[role="alertdialog"],[role="listbox"],[data-slot="popover-content"],[data-slot="sheet-content"])'
const covered = (trigger: Element | null): boolean => [...document.querySelectorAll(OPENED)].some((one) => !trigger || !one.contains(trigger))
/** What shows a card on hover (note-preview.tsx, pdf-peek.tsx, a note's link: haligtree-editor.tsx LinkPreview): no tip over it as well. */
export const CARDED = '[data-note-hover][data-note], a.tiptap-note-link[data-note], [data-pdf-peek], .ProseMirror:not(.web-reader-body) a[href]'
/**
 * A floating surface: a menu, a list, a popover, a hover card, a row's
 * preview. One hover shows one thing: inside one, no tip opens. A menu row's
 * extra words go in the row or in its preview card (taste.md, "Hovers have
 * two looks only").
 */
export const FLOATING = '[role="menu"], [role="listbox"], .tiptap-slash-menu, [data-slot="popover-content"], [data-radix-popper-content-wrapper], [data-note-preview], [data-menu-peek], [data-slash-peek]'
/** Whether a tip on this control would open over a floating surface it sits in. */
export const inFloating = (control: Element | null | undefined): boolean => !!control?.closest?.(FLOATING)
let watching = false
const watchOpened = (): void => {
  if (watching) return
  watching = true
  // Looked at once a frame at most, never on every change: on a page whose
  // parts change often (a note opening beside its list), a look on every
  // change took all the time there was and the page froze.
  let frame = 0
  new MutationObserver(() => {
    frame ||= requestAnimationFrame(() => {
      frame = 0
      if (document.querySelector(OPENED)) window.dispatchEvent(new Event("haligtree:opened"))
    })
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-state"] })
}
// One tip at a time: a tip opening shuts the one before it. Going straight
// from one control onto the next (or from a count onto the row around it)
// otherwise left the first one showing beside the second.
let showing: (() => void) | null = null
const TriggerRef = React.createContext<React.RefObject<HTMLElement | null> | null>(null)
// Pressed, or something opened over it: the tip is gone at once, with no fade. Fading out as its control's menu came in,
// it stood over the menu's first line for a moment ("More" over the note's "⋯" menu, 22 Dec).
const Gone = React.createContext<{ gone: boolean; press: () => void }>({ gone: false, press: () => {} })

function Tooltip({
  open: given,
  defaultOpen = false,
  onOpenChange,
  // A tip is read, never hovered: it shuts the moment the pointer leaves its
  // control, rather than staying while the pointer heads its way.
  disableHoverableContent = true,
  card = false,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Root> & { /** A preview card (peek.tsx), not a label: the one thing a hover inside a list may show. */ card?: boolean }) {
  const trigger = React.useRef<HTMLElement | null>(null)
  const [own, setOwn] = React.useState(defaultOpen)
  const open = given ?? own
  const [gone, setGone] = React.useState(false)
  const press = React.useCallback(() => setGone(true), [])
  const change = (next: boolean): void => {
    if (next && covered(trigger.current)) return
    // One hover shows one thing: where a card shows (a note's, a person's, a PDF's), the card says it and no tip opens too.
    if (next && trigger.current?.closest(CARDED)) return
    // Nor inside a menu, a popover or a card: that surface is the one thing showing.
    if (next && !card && inFloating(trigger.current)) return
    if (next) setGone(false)
    setOwn(next)
    onOpenChange?.(next)
  }
  const changeNow = React.useRef(change)
  changeNow.current = change
  React.useEffect(() => {
    if (!open) return
    watchOpened()
    const mine = (): void => changeNow.current(false)
    if (showing) showing()
    showing = mine
    const shut = (): void => void (covered(trigger.current) && (press(), changeNow.current(false)))
    // The pointer left the window (off its edge, or the window lost the keys):
    // no move comes after to close the tip, so it goes now.
    const left = (): void => changeNow.current(false)
    // What it points at scrolled away under a resting pointer: no move comes to close it, so it goes now.
    const away = onScrollAway(() => trigger.current, left)
    window.addEventListener("haligtree:opened", shut)
    document.documentElement.addEventListener("mouseleave", left)
    window.addEventListener("blur", left)
    return () => {
      away()
      window.removeEventListener("haligtree:opened", shut)
      document.documentElement.removeEventListener("mouseleave", left)
      window.removeEventListener("blur", left)
      if (showing === mine) showing = null
    }
  }, [open, press])
  const going = React.useMemo(() => ({ gone, press }), [gone, press])
  return (
    <TriggerRef.Provider value={trigger}>
      <Gone.Provider value={going}>
        <TooltipPrimitive.Root data-slot="tooltip" open={open} onOpenChange={change} disableHoverableContent={disableHoverableContent} {...props} />
      </Gone.Provider>
    </TriggerRef.Provider>
  )
}

function TooltipTrigger({
  ref,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  const trigger = React.useContext(TriggerRef)
  const { press } = React.useContext(Gone)
  // The same function from one draw to the next while what it sets is the same. Made anew in every draw, it was a new
  // ref each time, so Radix took the trigger off and put it back on every draw (its trigger state to null and back):
  // two updates in every commit of every tip. On a board carrying a card into another list, whose drag draws its lists
  // again many times in one go, that went past React's limit and stopped the window (qa/one-drag.mjs, the board).
  const set = React.useCallback((node: HTMLButtonElement | null) => {
    if (trigger) trigger.current = node
    if (typeof ref === "function") ref(node)
    else if (ref) ref.current = node
  }, [trigger, ref])
  return (
    <TooltipPrimitive.Trigger
      data-slot="tooltip-trigger"
      ref={set}
      {...props}
      onPointerDown={(event) => (press(), props.onPointerDown?.(event))}
      // A tip opens on focus only when the focus can be seen (the keyboard put it there). Focus a panel hands its
      // first button as it opens would open that button's tip, and the first Esc would close the tip, not the panel.
      onFocus={(event) => {
        props.onFocus?.(event)
        if (!(event.currentTarget as HTMLElement).matches(':focus-visible')) event.preventDefault()
      }}
    />
  )
}

const TIP_ROOM = roomFrom(8)

function TooltipContent({
  className,
  sideOffset = 4,
  children,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content>) {
  const { gone } = React.useContext(Gone)
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        data-tip-card=""
        data-keyed={gone || undefined}
        sideOffset={sideOffset}
        collisionPadding={TIP_ROOM}
        // Inside the window always: slid along its side, or turned to the other side, never cut at an edge.
        avoidCollisions
        sticky="always"
        className={cn(
          FLOAT,
          // In and out by `mf-pop` (main.css), as a popover is: a short fade and grow out of the side its trigger is on.
          // The same room at both sides, with a key in it or without: a key was pulled toward the edge (6px against 10 on
          // the words' side), which read as an uneven tip (12 Nov).
          "mf-pop z-[100] inline-flex w-fit max-w-[min(20rem,calc(100vw-1rem))] [overflow-wrap:anywhere] items-center gap-1.5 rounded-tip px-2.5 py-1.5 text-xs **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-50 **:data-[slot=kbd]:rounded-sm",
          className
        )}
        {...props}
      >
        {children}
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  )
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }
