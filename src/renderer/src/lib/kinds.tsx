import { Layers, SquareKanban, TextQuote, type LucideIcon } from "lucide-react"
import { useIsBoard } from "@/lib/boards"
import type { BlockColor } from "@/extensions/block-color"
import { Bookmark, FileText, Link, ListTodo, Orbit, Quote } from "@/components/ui/icons"

/*
 * The kinds of thing a book holds. In a file of its own that asks for nothing drawn: Home's cards and the digest's rows
 * read a kind as they load, and beside the picker the kinds waited for the whole app, which waits for those (24 Dec: the
 * window opened on nothing).
 */

/**
 * One of the nine the themes already tune for contrast, rather than a Tailwind
 * hue: a colour picked here has to stay readable when the palette changes
 * underneath it, and `text-orange-500` does not.
 *
 * A style rather than a class, because Tailwind only emits classes it can read
 * in the source - one built from a variable is never generated at all.
 */
const tint = (color: BlockColor): string => `var(--tt-color-text-${color})`

/**
 * What a capture can be, and in a line what each does.
 *
 * The number beside each is its place here, which is also the key that picks
 * it - so the list is the documentation for the shortcut and cannot drift from
 * it. Order implies purpose, and Haligtree is writing first: Note, then Task,
 * then the rest, here and everywhere kinds are listed (kindRank). A joke and a book are tags now (#bit, #book), a long paste a quote.
 * `job` is what the pickers ("Make it a…") show: the job in plain words, not the kind's name ("i see all of them as
 * notes", the owner); the name still finds it.
 */
export const CAPTURE_TYPES = [
  // The page sign Writing's pages wear: a plain note and a page are one thing to look at (signOf).
  { id: "note", label: "Note", job: "Note", many: "Notes", icon: FileText, hue: "gray", tint: tint("gray"), does: "Anything else" },
  { id: "todo", label: "Task", job: "A task", many: "Tasks", icon: ListTodo, hue: "orange", tint: tint("orange"), does: "Goes to your tasks" },
  { id: "quote", label: "Quote", job: "Someone's words", many: "Quotes", icon: Quote, hue: "purple", tint: tint("purple"), does: "Kept with who said it" },
  { id: "word", label: "Term", job: "A word to look up", many: "Terms", icon: Bookmark, hue: "green", tint: tint("green"), does: "Its meaning kept with it" },
  { id: "link", label: "Link", job: "A link", many: "Links", icon: Link, hue: "blue", tint: tint("blue"), does: "Kept as a card" },
  // A note that asks (kept things, 19 Dec): its first line the question, its clues the notes it links to. A kind like
  // any other, so making a note a question only changes its kind.
  { id: "question", label: "Question", job: "A question", many: "Questions", icon: Orbit, hue: "gray", tint: tint("gray"), does: "Gathers clues, and comes back to you" },
  // A date, then a question back to you: what a decision and an experiment both were.
] as const
/**
 * A line kept from a note, PDF or web page: a kind lists and a note's own Kind name, never one to pick (kindRank), so it
 * is no row of CAPTURE_TYPES. Its Kind said "Note" while Gems listed it under Passages (22 Dec).
 */
export const PASSAGE = { id: "passage", label: "Passage", many: "Passages", icon: TextQuote, hue: "brown", tint: tint("brown"), does: "A line kept from something you read" } as const
/**
 * A kind by its id, a passage among them; an unknown one reads as a Note. The one place a kind's name, sign and colour
 * are looked up: thirty lists each looked in CAPTURE_TYPES alone, so ⌘K showed “Note” beside a row under “Passages”,
 * and Recent, the Bin, a tag's page and Stats said the same (22 Dec).
 */
export const kindOf = (id?: string | null): (typeof CAPTURE_TYPES)[number] | typeof PASSAGE =>
  id === PASSAGE.id ? PASSAGE : CAPTURE_TYPES.find((type) => type.id === id) ?? CAPTURE_TYPES[0]

export type CaptureType = (typeof CAPTURE_TYPES)[number]["id"]

/**
 * A thing's sign in any list, by what it is, not where it came from (item 121): a note by its kind's own sign (a
 * quote's mark, a term's bookmark, a link's link), a Writing page by the page sign plain notes share, a plain gem by
 * the gem and a quote gem by the quote's mark, a study card by the cards' own. A list with signs of its own (a question's, a task's) looks those up
 * first: `OWN[type] ?? signOf(type, kind)`.
 */
export const signOf = (type: string, kind?: string | null, id?: string): LucideIcon =>
  type === "card" || type === "deck" ? Layers : type === "capture" ? (id && (kind ?? "note") === "note" ? pageSign(id) : kindOf(kind ?? "note").icon) : id ? pageSign(id) : CAPTURE_TYPES[0].icon
/**
 * A page's (or a plain note's) sign, given its id: the page sign, or the board sign its menu rows wear while it shows
 * as a board (lib/boards.ts), turning the moment its switch does. One per id, so a row keeps the same drawing.
 */
const PAGE_SIGNS = new Map<string, LucideIcon>()
function pageSign(id: string): LucideIcon {
  let made = PAGE_SIGNS.get(id)
  if (!made) {
    const PageSign = (props: React.ComponentProps<LucideIcon>): React.JSX.Element => {
      const Icon = useIsBoard(id) ? SquareKanban : CAPTURE_TYPES[0].icon
      return <Icon {...props} />
    }
    PAGE_SIGNS.set(id, (made = PageSign as unknown as LucideIcon))
  }
  return made
}
/** `signOf` drawn in place, for a row with nowhere to keep it first. */
export function Sign({ type, kind, id, className }: { type: string; kind?: string | null; id?: string; className?: string }): React.JSX.Element {
  const Icon = signOf(type, kind, id)
  return <Icon aria-hidden className={className} />
}

/**
 * A kind's place in every list of kinds (chips, groups, menus): the order of
 * CAPTURE_TYPES, by id or by name. A list's own tasks ('task', "Tasks") sit
 * where Task does; anything else after them all.
 */
export function kindRank(kind: string): number {
  // A passage (a line kept from a note, PDF or web page, kept things 19 Dec) is no kind to pick, but lists name it: after
  // Terms, before Links, as Gems' kinds are read (Notes, Quotes, Terms, Passages, Links).
  if (kind === "passage" || kind === "Passages") return kindRank("word") + 0.5
  const at = CAPTURE_TYPES.findIndex((type) => type.id === kind || type.label === kind || type.many === kind || (type.id === "todo" && (kind === "task" || kind === "Tasks")))
  return at < 0 ? CAPTURE_TYPES.length : at
}
/** Two kinds in that order, for a sort. */
export const byKind = (a: string, b: string): number => kindRank(a) - kindRank(b)
/** Every kind a list can hold, in that order: the ones to pick, and a passage. What a list's Kind filter offers. */
export const KINDS = [...CAPTURE_TYPES, PASSAGE].sort((a, b) => byKind(a.id, b.id))
