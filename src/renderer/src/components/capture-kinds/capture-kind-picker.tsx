import { useCallback, useRef, useState } from "react"
import { CAPTURE_TYPES, PASSAGE, kindOf, type CaptureType } from "@/lib/kinds"
import { step } from "@/lib/sound"
import { keySaid } from "@/lib/keys"
import { ChevronDown, Sparkles } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Command,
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
 * The kinds to pick from, the one list of them: under a note's Kind and quick capture's chip, and over the page beside a
 * row ("Make it a", note-extras.tsx). Six rows, so no search box: its number picks a kind, or the start of its name goes
 * to it. Each says its name, as the note then wears it, and what it is; as tall as its rows are, and scrolled only where
 * the window has no room for them (the owner, 25 Dec: the last of six was cut).
 */
export function KindList({ value, onPick, className }: { value: string; onPick: (kind: CaptureType) => void; className?: string }): React.JSX.Element {
  // The row under the cursor, kept here so moving through the list can be heard: at first the kind it is now.
  const [row, setRow] = useState<string>(value === PASSAGE.id ? CAPTURE_TYPES[0].label : kindOf(value).label)
  const typed = useRef({ words: '', at: 0 })
  const to = (label: string): void => {
    const at = CAPTURE_TYPES.findIndex((type) => type.label === label)
    if (at >= 0 && label !== row) step(at)
    setRow(label)
  }
  return (
    <Command label="Make it a" value={row} onValueChange={to} className="outline-hidden"
      // The keys are its own from the first: there is no field to hold them.
      ref={useCallback((list: HTMLDivElement | null) => list?.focus({ preventScroll: true }), [])}
      onKeyDown={(event) => {
        if (event.metaKey || event.ctrlKey || event.altKey) return
        const key = keySaid(event)
        const picked = /^[1-9]$/.test(key) ? CAPTURE_TYPES[Number(key) - 1] : undefined
        if (picked) return void (event.preventDefault(), onPick(picked.id))
        if (!/^[a-z]$/i.test(key)) return
        event.preventDefault()
        // Letters typed close together are one word, as in the Mac's own menus.
        const { words, at } = typed.current
        typed.current = { words: (event.timeStamp - at < 800 ? words : '') + key.toLowerCase(), at: event.timeStamp }
        const found = CAPTURE_TYPES.find((type) => type.label.toLowerCase().startsWith(typed.current.words))
        if (found) to(found.label)
      }}>
      <Island compact title="Make it a">
        <CommandList className={className}>
          {CAPTURE_TYPES.map((type, index) => (
            // What it is under its name (the owner, 25 Dec); its sign, its tick and its number stand on the name's line.
            <CommandItem key={type.id} data-kind-row={type.id} value={type.label} onSelect={() => onPick(type.id)} className="items-start *:leading-5">
              <span className="flex h-5 items-center"><type.icon style={{ color: type.tint }} /></span>
              <span className="min-w-0 flex-1">
                {type.label}
                <span className="block text-meta leading-4 text-muted-foreground">{type.does}</span>
              </span>
              <span className="flex h-5 w-4 shrink-0 items-center">{type.id === value && <Check aria-label="Now" />}</span>
              <CommandShortcut className="ml-0 w-3 text-right tracking-normal tabular-nums">{index + 1}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandList>
      </Island>
    </Command>
  )
}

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
  const current = kindOf(value)
  // ⌃L, for label; ⌃T is a tag in the editor. Opened by the key, it is simply there.
  const [keyed, setKeyed] = useState(false)
  const byKey = useCallback((next: boolean) => void (setKeyed(true), setOwn(next)), [])
  useShortcut(asked ? null : 'l', byKey, open)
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
      {/* Closing, the focus goes back to the chip, unless the focus is already in another floating panel:
          taken back from it, that panel would see the focus leave and shut before it was seen. */}
      <PopoverContent data-keeps-size={pill ? undefined : ''} side="bottom" sideOffset={6} className={`w-80 gap-0 p-2 ${POP_ISLANDS}`} style={keyed || asked?.from ? { animation: 'none' } : undefined} align="start"
        // Asked for by ⌃L in the middle of a line, the keys go back to that line.
        onCloseAutoFocus={(event) => { if (asked?.from?.isConnected) return void (event.preventDefault(), asked.from.focus({ preventScroll: true })); if (document.activeElement?.closest('[data-radix-popper-content-wrapper]')) event.preventDefault() }}>
        <KindList value={value} onPick={(kind) => void (onChange(kind), setOpen(false))} />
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
