import { useCallback, useEffect, useState } from "react"
import { CAPTURE_TYPES, PASSAGE, kindOf, type CaptureType } from "@/lib/kinds"
import { step } from "@/lib/sound"
import { keySaid } from "@/lib/keys"
import { ChevronDown, Sparkles } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command"
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useShortcut } from "@/lib/use-shortcut"

import { Island, POP_ISLANDS, Tip } from '@/components/haligtree/ui'
import { chipLook } from '@/components/haligtree/tag-icon'
import { Check } from '@/components/ui/icons'

export * from "@/lib/kinds"

/**
 * A list of kinds to pick from (this picker, and "Make it a…" over the page): its search a field of its own, as the
 * marked day's name is (milestones.tsx), over the rows' island.
 */
export const KIND_LIST = '[&_[data-slot=command-input-wrapper]]:rounded-lg [&_[data-slot=command-input-wrapper]]:border [&_[data-slot=command-input-wrapper]]:focus-within:border-foreground/25 [&_[data-slot=command-input]]:h-9 [&_[data-slot=command-input]]:py-0 [&_[data-slot=command-input]]:text-body'

/** Quick capture's one-line pill: its kind mark, where ⌃L's list hangs from while the footer's chip is out of sight. */
const PILL_MARK = { current: { getBoundingClientRect: (): DOMRect => document.querySelector('[data-pill-kind]')?.getBoundingClientRect() ?? new DOMRect() } }

/**
 * The pill, and the list it opens. `onChange` answers the choice, sound and all: a sound of the list's own on top was
 * two for one choice (22 Dec: a note made a task).
 */
export function CaptureKindPicker({ value, onChange, suggested = false, asked, pill = false }: {
  value: CaptureType | typeof PASSAGE.id
  /** Shown as quick capture's one-line pill: the footer, and this chip in it, are out of sight. */
  pill?: boolean
  onChange: (kind: CaptureType) => void
  /**
   * A note's Kind among its Properties (property-strip.tsx): a chip in the kind's colour, as the tags under it are. The
   * strip opens it, as ⌃L has to unfold the strip first; `from` is where the keys were when ⌃L was pressed.
   */
  asked?: { open: boolean; from: HTMLElement | null; set: (open: boolean) => void }
  /** Guessed from the wording, not chosen: a small sparkle after its name until you pick. */
  suggested?: boolean
}): React.JSX.Element {
  const [own, setOwn] = useState(false)
  const open = asked?.open ?? own
  const setOpen = asked?.set ?? setOwn
  // The row under the cursor, kept here so moving through the list can be heard.
  const [row, setRow] = useState('')
  // As tall as its rows, each whole, where the room allows; the fade at the
  // foot when it scrolls is CommandList's own (mf-more), as on every menu.
  const watchList = useCallback((list: HTMLDivElement | null) => {
    if (!list) return
    // Row to row, gaps between them included, against the room the popover has under it.
    // Measured in the list's own size: while the popover grows in, the screen sizes are scaled down.
    const size = (): void => {
      const [first, second] = [...list.querySelectorAll<HTMLElement>('[cmdk-item]')]
      if (!first || !second) return
      const box = list.getBoundingClientRect()
      const scale = box.height / (list.offsetHeight || 1) || 1
      const top = (first.getBoundingClientRect().top - box.top) / scale + list.scrollTop
      const pitch = (second.getBoundingClientRect().top - first.getBoundingClientRect().top) / scale
      const above = (box.top - (list.closest<HTMLElement>('[data-slot="popover-content"]')?.getBoundingClientRect().top ?? box.top)) / scale
      // Less what sits under the list inside the popover too (its island's edge, the popover's own padding).
      const pop = list.closest<HTMLElement>('[data-slot="popover-content"]')
      const under = pop ? Math.max(0, (pop.getBoundingClientRect().bottom - box.bottom) / scale) : 0
      const room = (parseFloat(getComputedStyle(list).getPropertyValue('--radix-popover-content-available-height')) || innerHeight) - above - under
      // Every row whole where they all fit, in the pill and the grown box alike: cut at three and a half, the fourth
      // ("Word") showed faded and cut off with room to spare below it. Short of room, as many rows as fit, each whole,
      // the list scrolling for the rest with its own fade at the foot (mf-more) saying there are more.
      const rows = list.querySelectorAll('[cmdk-item]').length
      const all = top + pitch * (rows - 1) + first.offsetHeight + 4
      if (all <= room) return void (list.style.maxHeight = `${all}px`)
      const whole = Math.max(1, Math.min(rows, Math.floor((room - top - first.offsetHeight - 4) / pitch) + 1))
      list.style.maxHeight = `${top + pitch * (whole - 1) + first.offsetHeight + 4}px`
    }
    size()
    const watch = new ResizeObserver(size)
    watch.observe(list)
    if (list.firstElementChild) watch.observe(list.firstElementChild)
    // The window growing room under the list (the pill's, for its pop-ups) gives it more rows to show.
    addEventListener('resize', size)
    return () => (watch.disconnect(), removeEventListener('resize', size))
  }, [pill])
  const current = kindOf(value)
  // Always the one order (kindRank), Note first: each kind keeps its own number for ⌘1-9.
  const order: CaptureType[] = CAPTURE_TYPES.map((type) => type.id)

  // ⌃L, for label; ⌃T is a tag in the editor. Opened by the key, it is simply there.
  const [keyed, setKeyed] = useState(false)
  const byKey = useCallback((next: boolean) => void (setKeyed(true), setOwn(next)), [])
  useShortcut(asked ? null : 'l', byKey, open)
  // Opened by click or ⌃L, the cursor starts on the type it is now.
  useEffect(() => void (open && setRow(current.id === PASSAGE.id ? CAPTURE_TYPES[0].job : current.job)), [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const Icon = current.icon

  return (
    <Popover open={open} onOpenChange={(next) => void (setKeyed(false), setOpen(next))}>
      <Tip label={suggested ? `${current.does}. Suggested from what you typed: ⌃L or ⌘1-${CAPTURE_TYPES.length} to choose` : asked ? `${current.does}. ⌃L changes it` : current.does}>
      <PopoverTrigger asChild>
        {asked ? (
          <button type="button" data-kind-property={current.id} aria-label={`Kind: ${current.label}`} style={chipLook(current.hue)}
            className="mf-hit relative inline-flex h-6 cursor-pointer items-center gap-0.5 rounded-full pr-1.5 pl-2.5 outline-none transition-shadow hover:shadow-[inset_0_0_0_9rem_color-mix(in_oklab,currentColor_12%,transparent)] focus-visible:shadow-[inset_0_0_0_9rem_color-mix(in_oklab,currentColor_12%,transparent)] aria-expanded:shadow-[inset_0_0_0_9rem_color-mix(in_oklab,currentColor_12%,transparent)]">
            {current.label}<ChevronDown aria-hidden className="size-3 opacity-70" />
          </button>
        ) : (
        // One look whether you chose it or it was read from your words: a guess only adds a small sparkle after
        // its name (app-made, set apart), never a dashed border beside the solid ones.
        <Button variant="outline" size="sm" data-kind-chip="" data-guessed={suggested || undefined} className="gap-1.5 rounded-full cursor-pointer">
          <Icon className="size-4" style={{ color: current.tint }} />
          {current.label}
          {suggested && <Sparkles aria-label="guessed" data-kind-guessed className="-ml-0.5 size-3 text-muted-foreground" />}
        </Button>)}
        </PopoverTrigger>
      </Tip>

      {/* In the pill the chip is out of sight: the list hangs from the pill's kind mark, under it, in room the window
          makes below the pill as it does for "/" (lib/fit-box.ts). */}
      {pill && <PopoverAnchor virtualRef={PILL_MARK} />}
      {/* In the box, it opens over the box at the size it is, scrolling inside itself when short (lib/fit-box.ts KEEPS). */}
      {/* The list's Sort / View popover's anatomy (display.tsx): the search a field on top, the kinds under a small
          heading in an island (KIND_LIST, shared with "Make it a…" in note-extras.tsx). */}
      {/* Closing, the focus goes back to the chip, unless the focus is already in another floating panel:
          taken back from it, that panel would see the focus leave and shut before it was seen. */}
      <PopoverContent data-keeps-size={pill ? undefined : ''} side="bottom" sideOffset={6} className={`w-80 gap-0 p-2 ${POP_ISLANDS}`} style={keyed || asked?.from ? { animation: 'none' } : undefined} align="start"
        // Asked for by ⌃L in the middle of a line, the keys go back to that line.
        onCloseAutoFocus={(event) => { if (asked?.from?.isConnected) return void (event.preventDefault(), asked.from.focus({ preventScroll: true })); if (document.activeElement?.closest('[data-radix-popper-content-wrapper]')) event.preventDefault() }}>
        <Command
          className={KIND_LIST}
          // Each type its own note as you move through them, as the themes
          // have: a scale under the list. Picking one lands with a chord.
          value={row}
          onValueChange={(label) => {
            const at = CAPTURE_TYPES.findIndex((type) => type.job === label)
            if (at >= 0 && label !== row) step(at)
            setRow(label)
          }}
          // The number beside each row picks it. Taken before the
          // input sees it, or the digit is typed into the search instead - no
          // type has one in its name, so nothing is lost by claiming them.
          onKeyDown={(event) => {
            const picked = /^[1-9]$/.test(keySaid(event)) ? CAPTURE_TYPES[Number(keySaid(event)) - 1] : undefined
            if (!picked) return
            event.preventDefault()
            onChange(picked.id)
            setOpen(false)
          }}
        >
          <CommandInput placeholder="Make it a…" shortcut="⌃L" />
          <Island compact title="Kinds">
          <CommandList
            ref={watchList}
          >
            <CommandEmpty>No kind</CommandEmpty>
            {order.map((id) => {
              const index = CAPTURE_TYPES.findIndex((type) => type.id === id)
              const type = CAPTURE_TYPES[index]
              const Mark = type.icon
              return (
                <CommandItem
                  key={type.id}
                  // `value` is what the search matches on: the label, not the
                  // id, because the label is what was typed.
                  value={type.job}
                  // Found by its kind's name and old names too: "Quote" still finds Someone's words, "todo" A task.
                  keywords={[type.label, ...(type.id === "todo" ? ["todo", "to-do", "to do"] : [])]}
                  onSelect={() => {
                    onChange(type.id)
                    setOpen(false)
                  }}
                >
                  <Mark style={{ color: type.tint }} />
                  {/* What it does, in a few words on the same line: the difference between them, said where you choose. */}
                  <span className="flex min-w-0 items-baseline gap-1.5">
                    <span className="shrink-0 text-xs">{type.job}</span>
                    <span className="text-meta text-muted-foreground">{type.does}</span>
                  </span>
                  {type.id === value && <Check className="ml-auto size-4" />}
                  <CommandShortcut className={type.id === value ? "ml-2" : ""}>
                    {index + 1}
                  </CommandShortcut>
                </CommandItem>
              )
            })}
          </CommandList>
          </Island>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

/**
 * What each kind asks for besides its words: who and where, named the way that
 * kind would say it. A kind without one does not ask; a note or a todo asks for neither.
 * Nothing nags under the fields: the box asks only through its fields.
 */
export const ASKS: Record<CaptureType, { who?: string; where?: string }> = {
  // A plain note asks for nothing: where it came from is in the gear menu.
  note: {},
  todo: {},
  // A question asks for nothing either: its first line asks it.
  question: {},
  quote: { who: 'Who said it', where: 'Where from' },
  word: { where: 'Where you met it' },
  link: { who: 'Who made it', where: 'Site' },
}

/** What the box asks, by kind and by the words: tagged #book, any kind asks who wrote it. */
export const asksFor = (kind: CaptureType, text: string): (typeof ASKS)[CaptureType] =>
  /(?:^|\s)#book(?![\w-])/i.test(text) ? { ...ASKS[kind], who: 'Who wrote it', where: ASKS[kind]?.where ?? 'Where you heard of it' } : ASKS[kind] ?? {}
