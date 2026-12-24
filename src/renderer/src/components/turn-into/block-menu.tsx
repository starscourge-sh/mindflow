import { closeHistory } from "@tiptap/pm/history"
import { copyRange } from "@/lib/copy-blocks"
import { MenuGlyph } from "@/components/ui/menu-icon"
import { bleedAt, cutoutAt, labelAt } from "@/components/image/picture-looks"
import { shelvePicture } from "@/extensions/stickers"
import { Children, memo, useEffect, useRef, useState } from "react"
import { Selection, TextSelection, type Transaction } from "@tiptap/pm/state"
import { liftTarget } from "@tiptap/pm/transform"
import type { Node as PMNode } from "@tiptap/pm/model"
import { Check } from "lucide-react"
import type { Editor } from "@tiptap/react"

// --- UI Primitives ---
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/tiptap-ui-primitive/dropdown-menu"

// --- Items ---
import { slashItems } from "@/components/slash/slash-items"
import { onlyOf, takesPictures } from "@/extensions/only-blocks"
import { dockRoom } from "@/lib/dock-room"
import { lookAtSelected } from "@/components/image/image-look"
import { lookUpPicture } from "@/lib/picture-look-up"
import { monoAt, paintAt } from "@/components/image/image-menu"
import { mirrorAt, printAt, straightenAt } from "@/components/image/picture-turned"
import { startCaption } from "@/extensions/caption"
import { canKeep, keepPicture } from "@/extensions/image-drop"
import { marginTarget, startMarginNote, takesMarginNotes } from "@/extensions/margin-notes"
import { renameRecording } from "@/lib/sound-names"
import { isAudio, showTimes, spokenOf, transcribe } from "@/lib/transcribe"
import { BLOCK_COLORS, COLORABLE } from "@/extensions/block-color"
import { host, said } from "@/lib/host"
import { listDirection } from "@/lib/menu-keys"
import { fitToWidth } from "@/lib/table"
import { MenuPoint } from "./menu-point"
import { SpellingRows, takeFix, type Misspelling } from "./spelling"
import { BLOCK_TYPES, LIST_ITEMS, nameBlock } from "@/extensions/block-ids"
import { haligtree, isNote } from "@/lib/haligtree"
import { scrollerOf } from "@/lib/note-place"
import { lineUnderMenu } from "@/extensions/meeting"
import { isWebPage, openArticle } from "@/components/pdf/web-reader"
import { canSplit } from "@/lib/split"
import { cardQuestion, cardSource, openLineCard } from "@/extensions/line-cards"
import { ClickedRows, type Clicked } from "./clicked"
import { HOLDERS, isKept, keepInFiles, letGoSaid, noteTitle, putAtEnd } from "@/lib/media-files"
import { MOVE_TO, MOVES_HEARD, duplicatePicked, pickRun, pickedBlocks } from "@/extensions/picked-blocks"
import { blocksOf } from "@/extensions/columns"
import { NodeRangeSelection } from "@tiptap/extension-node-range"
import { isHistoryTransaction } from "@tiptap/pm/history"
import type { JSONContent } from "@tiptap/core"
import { createPortal } from "react-dom"
import { Search } from "@/components/search"
import { refuse, toast } from "@/components/haligtree/ui"
import { MenuIsland } from "@/components/haligtree/menu-island"
import { Hinted } from "@/components/haligtree/row-menu"
import { markdownOf } from "@/lib/export"
import { chime } from "@/lib/sound"
import { fromIphone } from "@/lib/iphone"
import { isMac } from "@/lib/tiptap-utils"
import { FLOAT_ROOM } from "@/lib/traffic-lights"
import { undoIn } from "@/lib/undo-in"
import { num, plural } from "../../../../main/dates"
import { quoted } from "../../../../main/clip"
import { PICTURE_END, VIDEO_END } from "../../../../main/media-words"

/**
 * What belongs to the whole table rather than to a row or a column.
 *
 * These were in the row and column menus, which is where they landed for want
 * of anywhere else - and reading "Delete table" under a column's own actions
 * is a good way to lose one. The handle points at the table, so this is the
 * menu that means the table.
 */
const TABLE_ACTIONS: Array<[string, (editor: Editor) => void, ((table: PMNode) => boolean)?]> = [
  // A header is on or off: said by its name with a tick when on, never "Toggle".
  ["Header row", (editor) => editor.chain().focus().toggleHeaderRow().run(), (table) => !!table.firstChild && [...Array(table.firstChild.childCount).keys()].every((i) => table.firstChild!.child(i).type.name === "tableHeader")],
  ["Header column", (editor) => editor.chain().focus().toggleHeaderColumn().run(), (table) => table.childCount > 0 && [...Array(table.childCount).keys()].every((i) => table.child(i).firstChild?.type.name === "tableHeader")],
  ["Fit to width", (editor) => void fitToWidth(editor)],
]


/** The same conversions `/` offers, minus everything that inserts. */
const CONVERSIONS = slashItems.filter((item) => item.turnInto)

/** Blocks that hold their lines in a bar or a panel, and the conversion that keeps each. */
const WRAPS: Record<string, string> = { blockquote: "Quote", callout: "Callout" }
/**
 * A quote or a callout turned into anything else lets go of its lines first, so it becomes that thing alone: a quote
 * turned into a bulleted list kept its bar and italics, the bullet inside it (item 115, the Grok hunt). Its lines stay
 * picked, so the conversion takes them all; one ⌘Z puts the quote back.
 */
function leaveWrap(editor: Editor, into: string): void {
  // A toggle's title line turned into anything but text or a toggle: first back to the line it was ("Text" knows how,
  // a levelled one to its heading), so the list or quote is made of that line, never inside the toggle's title.
  if (into !== "Toggle" && into !== "Text" && editor.state.selection.$from.parent.type.name === "detailsSummary") CONVERSIONS.find((one) => one.title === "Text")?.run(editor, "")
  const { $from } = editor.state.selection
  for (let depth = $from.depth; depth > 0; depth--) {
    const kept = WRAPS[$from.node(depth).type.name]
    if (!kept) continue
    if (kept === into) return
    const { doc } = editor.state
    const range = doc.resolve($from.start(depth)).blockRange(doc.resolve($from.end(depth)))
    const target = range && liftTarget(range)
    if (!range || target === null || target === undefined) return
    const caret = $from.pos
    const several = range.endIndex - range.startIndex > 1
    editor.chain().command(({ tr }) => {
      tr.lift(range, target)
      tr.setSelection(several
        ? TextSelection.between(tr.doc.resolve(tr.mapping.map(range.start)), tr.doc.resolve(tr.mapping.map(range.end, -1)))
        : TextSelection.near(tr.doc.resolve(tr.mapping.map(caret))))
      return true
    }).run()
    return
  }
}

/**
 * What takes the block away (Delete; a stored picture's Remove lines; a recording's sound), under a rule at the menu's
 * foot and apart from the islands, as every menu puts its "Move to the Bin" (row-menu.tsx dangerLast). Nothing is drawn
 * when none of its lines shows.
 */
function MenuFoot({ children }: { children: React.ReactNode }): React.JSX.Element | null {
  if (!Children.toArray(children).length) return null
  return (
    <div data-menu-foot>
      <div role="separator" className="-mx-1 my-1 h-px bg-border/50" />
      {children}
    </div>
  )
}

/**
 * The menu's rows, left as they were last drawn once it is on its way out. A line turned into something else is no longer
 * the block the menu was opened on, so the rows that belong to it went while the menu was still fading: it shrank to
 * four lines first, at every “Turn into” (read in a walk's frames, 22 Dec).
 */
const Rows = memo(
  ({ children }: { leaving: boolean; children: React.ReactNode }) => <div className="tiptap-block-menu-list mf-more">{children}</div>,
  (_was, now) => now.leaving
)
Rows.displayName = "Rows"

/** What the menu is titled for the block it is on, in Notion's words: never "Block". */
const KIND_NAMES: Record<string, string> = {
  paragraph: "Paragraph", heading: "Heading", listItem: "List item", taskItem: "Task", bulletList: "List", orderedList: "Numbered list", taskList: "Tasks",
  blockquote: "Quote", callout: "Callout", codeBlock: "Code", table: "Table", horizontalRule: "Divider", columns: "Columns", bookmark: "Link card",
  image: "Picture", youtube: "Video", noteEmbed: "Embedded note", details: "Toggle", math: "Maths", blockMath: "Maths",
}
const kindTitle = (name: string, level?: number): string =>
  name === "heading" && level ? `Heading ${level}` : KIND_NAMES[name] ?? name.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (one) => one.toUpperCase())

export interface BlockTarget {
  pos: number
  name: string
  level?: number
}

/**
 * What you can do to one block, reached from its handle.
 *
 * The handle already knows which block it points at, so nothing here needs a
 * selection - it puts the cursor in the block first, then runs the same command
 * the `/` menu would. The rows borrow that menu's classes, so two lists of the
 * same blocks look like one feature rather than two.
 */
export function BlockMenu({
  editor,
  targetRef,
  open,
  onOpenChange,
  at: point,
  spelling,
  clicked,
  clickedOnly = false,
  documentId,
}: {
  editor: Editor
  /** A ref, so tracking the pointer does not re-render the editor. */
  targetRef: { current: BlockTarget | null }
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Where a right-click happened: the menu opens there, at the pointer, not at the grip (a whole block's too). */
  at?: { x: number; y: number } | null
  /** A right-click on a misspelt word: its suggestions come first. */
  spelling?: Misspelling | null
  /** A right-click on a link, a PDF or picked words: its own lines come first, the block's under them. */
  clicked?: Clicked | null
  /** Only the clicked thing's lines: where there is no block to act on (no handles, or read-only). */
  clickedOnly?: boolean
  /** The note this editor shows (`capture-…`, `item-…`), for a link to one of its lines. */
  documentId?: string | number | null
}) {
  // The handle keeps following the pointer, so read it once, on open, and hold
  // that - otherwise the target drifts out from under the menu.
  const [block, setBlock] = useState<BlockTarget | null>(null)
  /** Opened on one of several picked blocks (extensions/picked-blocks.ts): how many, and every line acts on them all. */
  const [many, setMany] = useState(0)
  /** Opened on a picked block (the grip picks its own): the keys a pick answers are shown on their lines. */
  const [keyed, setKeyed] = useState(false)
  const [query, setQuery] = useState("")
  /** "Move to…": the note picker is up for this many picked blocks (the pick is the editor's own while it waits). */
  const [moving, setMoving] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  /** A row has been taken: every row closes this menu, so from here on it is on its way out. */
  const taken = useRef(false)
  const anchor = useRef<HTMLSpanElement | null>(null)
  // ⇧⌘P on picked blocks asks for the same picker as the line below (extensions/picked-blocks.ts tells the note).
  useEffect(() => {
    if (clickedOnly) return
    const ask = (event: Event): void => void (event.target === editor.view.dom && setMoving(pickedBlocks(editor.state.selection).length))
    window.addEventListener(MOVE_TO, ask, true)
    const dom = editor.view.dom
    MOVES_HEARD.add(dom)
    return () => {
      window.removeEventListener(MOVE_TO, ask, true)
      MOVES_HEARD.delete(dom)
    }
  }, [editor, clickedOnly])
  // Beside the grip in the margin when the margin holds the menu; else under the grip, so it never
  // covers its own line or the list of notes beside the page.
  const gripSide = () => {
    const at = anchor.current, pane = at && scrollerOf(at)
    if (!at || !pane) return "left"
    return at.getBoundingClientRect().left - pane.getBoundingClientRect().left >= 236 ? "left" : "bottom"
  }
  const underFirstLine = () => {
    const at = anchor.current, found = resolve(), dom = found && editor.view.nodeDOM(found.pos)
    if (!at || !(dom instanceof HTMLElement)) return 6
    const top = dom.getBoundingClientRect().top
    const line = parseFloat(getComputedStyle(dom).lineHeight) || 26
    // A picture or card has no line of words: its top is enough to stay clear of.
    const first = dom.matches("p, h1, h2, h3, h4, h5, h6, li") ? top + Math.min(line, dom.getBoundingClientRect().height) : at.getBoundingClientRect().bottom
    return Math.max(6, first - at.getBoundingClientRect().bottom + 6)
  }

  const term = query.trim().toLowerCase()
  const matches = (label: string) => label.toLowerCase().includes(term)
  // A box with its own short `/` list (a journal's) turns a line into only what that list makes, or back into words.
  const only = onlyOf(editor).slash
  const conversions = CONVERSIONS.filter(
    (item) => (!only || item.title === "Text" || only.includes(item.title)) && (matches(item.title) || (item.hint ? matches(item.hint) : false))
  )

  // Opening from the grip sets `open` directly, and Radix does not call
  // `onOpenChange` for a change it did not make - so the target has to be read
  // here or every action lands on nothing.
  // Read afresh on each opening, and held as it closes: cleared on close, the menu still fading out was drawn again for
  // no block, a right-clicked picture's menu turning into a bare “Picture” island and a “Block ›” row with no name
  // (the owner, 17 Dec).
  useEffect(() => {
    if (!open) return
    taken.current = false
    setQuery("")
    setBlock(targetRef.current)
    const { selection } = editor.state
    const target = targetRef.current
    const picked = pickedBlocks(selection).length
    const holds = !!target && !!picked && target.pos >= selection.from && target.pos < selection.to
    setKeyed(holds)
    setMany(holds && picked > 1 ? picked : 0)
    // Opened again while it was still fading out, the field is the same one, so `autoFocus` (below) is not run again.
    input.current?.focus()
    // A change to the note while the menu is open (a save, a word typed elsewhere) moves the block with it: the menu
    // still acts on the block it was opened for, and goes once that block does.
    let at = target
    const follow = ({ transaction }: { transaction: Transaction }): void => {
      if (!transaction.docChanged || !at) return
      const { pos, deleted } = transaction.mapping.mapResult(at.pos, 1)
      at = deleted ? null : { ...at, pos }
      if (at) setBlock(at)
      else if (!holds || picked < 2) onOpenChange(false)
    }
    editor.on("transaction", follow)
    return () => void editor.off("transaction", follow)
  }, [open, targetRef, editor, onOpenChange])

  /**
   * Mark the row Enter would take, so it looks picked the way a cmdk row does.
   *
   * Radix gives its highlight to whatever holds the focus, and the focus is in
   * the filter box - so nothing is highlighted until you press an arrow. This
   * marks the first row instead, and the stylesheet only shows it while the
   * box still has the focus, which is exactly until an arrow moves off it.
   */
  useEffect(() => {
    const rows = input.current?.parentElement?.querySelectorAll<HTMLElement>('[role="menuitem"]')
    // Only once something is typed: opened by the mouse, no row looks picked before a key is pressed.
    rows?.forEach((row, index) => row.toggleAttribute("data-first", !!query && index === 0))
  })

  /** The row Enter takes: the first one still showing, whatever kind it is. */
  const takeFirst = () => {
    input.current?.parentElement?.querySelector<HTMLElement>('[role="menuitem"]')?.click()
  }

  /** The block the handle pointed at, re-read now and checked for identity. */
  const resolve = () => {
    const { doc } = editor.state
    if (!block || block.pos < 0 || block.pos > doc.content.size) return null
    const node = doc.nodeAt(block.pos)
    // The handle re-reports the top-level ancestor after a document change, so
    // a mismatch means the position no longer names the block that was clicked.
    return node && node.type.name === block.name ? { node, pos: block.pos } : null
  }

  /** The block it was opened for is another kind now, or not there: every row of this menu closes it, so it is leaving. */
  const gone = !!block && !many && !resolve()

  /** Commands read the selection, so move it into the handle's block first. */
  const at = (run: () => void) => {
    // Said before the row runs: a callout draws itself at once, and with it this menu, for the line now inside it.
    taken.current = true
    // Several picked: the pick is what every command reads.
    if (many) return void (editor.commands.focus(), run())
    const found = resolve()
    if (!found) return
    const { node, pos } = found

    if (node.isAtom || node.isLeaf) {
      // An image, a rule or a card holds no text position to put a cursor in.
      editor.chain().focus().setNodeSelection(pos).run()
    } else {
      // `pos + 1` is inside a container but not inside a textblock, and a
      // selection there makes every conversion a silent no-op.
      const inside = Selection.near(editor.state.doc.resolve(pos + 1), 1)
      editor.chain().focus().setTextSelection(inside.from).run()
    }
    run()
  }

  // Whatever a row of this menu does is its own step for ⌘Z: the menu opening and closing each end the step before.
  // A row pressed soon after another change was joined to it, so ⌘Z after a picture's “Duplicate” took the copy and
  // the change before it (editor-stress, 17 Dec), as ⌘Z after a picture's effects took the whole picture (the owner,
  // 17 Dec: "it didnt undo the change, it disappeard the whole image").
  useEffect(() => {
    if (!editor.isDestroyed) editor.view.dispatch(closeHistory(editor.state.tr))
  }, [open, editor])

  const thing = many ? undefined : resolve()?.node
  // A picture or a file kept in the book's own store: it can stay in Files without a note, or go to the Bin with it.
  const stored = (thing?.type.name === "image" || thing?.type.name === "attachment") && /^(haligtree|mindflow):\/\/assets\//.test(String(thing.attrs.src ?? "")) ? String(thing.attrs.src) : null
  const storedWhat = thing?.type.name === "image" ? "Picture" : "File"
  const kept = stored ? isKept(stored) : false
  const undoRemove = () => void editor.chain().focus().undo().run()

  /**
   * Is there a line of text here to turn into something else?
   *
   * Asking whether the block is an atom was a proxy for this, and it was only
   * ever right about images. A table is not an atom either, so it was offered
   * nine conversions that all act on whatever cell the cursor lands in. The
   * question is what the block holds: text, or other blocks.
   */
  const convertible = (many ? pickedBlocks(editor.state.selection).map((one) => one.node) : thing ? [thing] : []).some((one) =>
    one.isTextblock || ["listItem", "taskItem", "blockquote", "callout", "details"].includes(one.type.name))
  const imageSrc: string | undefined =
    thing?.type.name === "image" ? thing.attrs.src : undefined
  // The file the picture shows now: its cut-out or its painted copy while one is on, as the note draws it. "Copy image"
  // and "Save a copy" on a cut-out gave the whole uncut picture.
  const shownSrc: string | undefined = !imageSrc ? undefined
    : thing?.attrs.cutoutOn && thing.attrs.cutout ? String(thing.attrs.cutout)
    : thing?.attrs.paintedOn && thing.attrs.painted ? String(thing.attrs.painted)
    : imageSrc
  // A recording has no caption shown: its words, written under it, are what it offers instead.
  const recording = isAudio(thing)
  // A line, heading, quote or list on a note's page can carry a note of its own in the margin (extensions/margin-notes.ts).
  const marginal = !many && thing && takesMarginNotes(editor) ? marginTarget(editor.state, block ? block.pos + 1 : 0) : null
  const captionable =!!thing && !recording && ["image", "youtube", "attachment", "graph", "excalidraw"].includes(thing.type.name)
  /** A file block's own name for itself, the heading its own actions sit under, as Notion's menu does. */
  const fileName = String(thing?.attrs.name || thing?.attrs.src || "")
  const kindName: string | null = recording ? "Voice note"
    : thing?.type.name === "meeting" ? "Recording"
    : thing?.type.name === "image" ? "Picture"
    : thing?.type.name === "graph" ? "Graph"
    : thing?.type.name !== "attachment" ? null
    : VIDEO_END.test(fileName) ? "Video"
    : /\.pdf$/i.test(fileName) ? "PDF"
    : "File"
  const fileSrc: string | undefined = thing?.type.name === "attachment" ? thing.attrs.src : undefined
  const isMeeting = thing?.type.name === "meeting"
  /** "Fix this line" chosen: the line to open once the menu is gone. */
  const fixAfter = useRef<string | null>(null)
  /**
   * A row that puts the caret in a field of words (a caption, a margin note) runs once the menu is gone and has let go
   * of the keys. Run at once, the field took the caret while the menu was still up, and the menu stayed open beside
   * it (the owner, 17 Dec: “Caption as a label” on a picture with no caption).
   */
  const runAfter = useRef<(() => void) | null>(null)
  const later = (run: () => void): void => void (runAfter.current = run)
  /** The meeting line right-clicked, when the menu is a meeting's. */
  const meetingLine = isMeeting ? lineUnderMenu() : null
  /** The recording's own player, back to its start and playing. */
  const playFromStart = (): void => {
    const found = resolve()
    const dom = found && editor.view.nodeDOM(found.pos)
    const player = dom instanceof HTMLElement ? dom.querySelector("audio, video") : null
    if (!(player instanceof HTMLMediaElement)) return
    player.currentTime = 0
    void player.play()
  }
  /** A card's address. Opened through `window.open`, which the app hands to the browser. */
  const href: string | undefined = thing?.attrs.href || undefined

  /**
   * An attachment holding a picture, which can be shown as one instead.
   *
   * The store keeps every file the same way, so the card and the thumbnail are
   * two ways of drawing the same bytes. Only the extension says which is
   * possible: the slash menu's file picker makes a card out of anything.
   */
  // Never in a box that takes no pictures (a journal's page, extensions/only-blocks.ts).
  const asImage: string | undefined =
    thing?.type.name === "attachment" &&
    takesPictures(editor) &&
    PICTURE_END.test(thing.attrs.src ?? "")
      ? thing.attrs.src
      : undefined

  /** Swap the card for a picture of the same file, in place. */
  const showAsImage = (): void => {
    const found = resolve()
    if (!found || !asImage) return
    editor
      .chain()
      .focus()
      .insertContentAt(
        { from: found.pos, to: found.pos + found.node.nodeSize },
        { type: "image", attrs: { src: asImage } }
      )
      .run()
  }

  /**
   * Would a colour land anywhere?
   *
   * `setBlockColor` walks up for the outermost block that can hold one, so the
   * question is whether the target or any of its ancestors is such a block. An
   * image holds no text and no surface, and a collapsible section does not
   * declare the attributes, so on either of those every swatch was a no-op.
   */
  const colorable = (() => {
    // Several picked: each that holds a colour takes it (block-color.ts colours the pick).
    if (many) return pickedBlocks(editor.state.selection).some((one) => COLORABLE.includes(one.node.type.name))
    const found = resolve()
    if (!found) return false
    if (COLORABLE.includes(found.node.type.name)) return true

    const $at = editor.state.doc.resolve(found.pos)
    for (let depth = $at.depth; depth > 0; depth--) {
      if (COLORABLE.includes($at.node(depth).type.name)) return true
    }
    return false
  })()

  /**
   * A colour picked: on the block, and the menu closed, as every other row closes it. The swatches are plain buttons, not
   * menu rows, so nothing of the menu's own closed it after one: it went away on a quote, and stayed open on a heading,
   * a line, a list item, a task and a callout (together-actions, 12 Dec).
   */
  const paint = (color: Parameters<typeof editor.commands.setBlockColor>[0]): void => {
    at(() => editor.commands.setBlockColor(color))
    onOpenChange(false)
  }

  /** A copy of the block, right after it. */
  const duplicate = () => {
    if (many) return void (duplicatePicked(editor.view), editor.commands.focus())
    const found = resolve()
    if (!found) return
    editor
      .chain()
      .focus()
      // The copy is a new line: it does not take the original's lasting name.
      .insertContentAt(found.pos + found.node.nodeSize, { ...found.node.toJSON(), attrs: { ...found.node.attrs, blockId: null } })
      .run()
  }

  /**
   * The block on the clipboard, to paste somewhere else.
   *
   * The block as ⌘C on it would copy it (lib/copy-blocks.ts), so a paste back
   * rebuilds the node instead of re-reading its markup.
   */
  const copy = async () => {
    const found = resolve()
    const { from, to } = editor.state.selection
    const range = many ? { from, to } : found ? { from: found.pos, to: found.pos + found.node.nodeSize } : null
    if (!range) return
    const done = await copyRange(editor.view, range.from, range.to)
    said(done ? (many ? `${many} blocks copied` : "Block copied") : "Could not copy it", done)
  }

  /** The picture itself on the clipboard, not a link to it. */
  const copyImage = async () => {
    if (!shownSrc) return
    const kept = await keepPicture(editor, shownSrc).catch((error: Error) => void said(`Could not copy the picture: ${error.message}`, false))
    if (!kept) return
    const done = !!(await host().copyImage?.(kept))
    said(done ? "Picture copied" : "Could not copy the picture", done)
  }

  /**
   * A link to this one line, or the line itself shown elsewhere, live (a
   * block reference): the line is given its lasting name, and what pastes
   * as the link or the embed goes on the clipboard. Only in a note that is
   * saved somewhere a link can find it.
   */
  const lineOf = /^(capture|item)-(.+)$/.exec(String(documentId ?? ""))
  // A paragraph or heading, or a list item by the line it opens with: the same Copy rows on a bullet as on a paragraph.
  const lineable = !!lineOf && !!thing && (BLOCK_TYPES.includes(thing.type.name) || (LIST_ITEMS.includes(thing.type.name) && !!thing.firstChild && BLOCK_TYPES.includes(thing.firstChild.type.name))) && !!thing.textContent.trim()
  // The block is a card line: its question, which finds its card.
  const cardAsked = cardQuestion(thing)
  const copyLine = async (embed: boolean): Promise<void> => {
    const found = resolve()
    if (!found || !lineOf) return
    const block = nameBlock(editor, found.pos)
    const [, type, id] = lineOf
    const note = type === "capture"
      ? await window.api.captures.get(id).then((one) => one && { link: id, title: one.label || one.title || "New note" })
      : await haligtree.item(id).then((one) => one && { link: isNote(one) ? id : `${one.tier}:${id}`, title: one.title || "New note" })
    if (!block || !note) return said("Could not copy it", false)
    const text = `${embed ? "!" : ""}[[@${note.link}#^${block}|${note.title.replace(/[[\]|\n]+/g, " ").trim().slice(0, 80)}]]`
    await navigator.clipboard.writeText(text).then(
      () => said(embed ? "Copied and synced: paste it into any note, and a change in either place shows in both" : "Link to block copied: paste it in any note"),
      () => said("Could not copy it", false),
    )
  }

  /** Delete by range: `deleteNode` looks for an ancestor and misses atoms. Whether anything went. */
  const remove = (): boolean => {
    if (many) return editor.chain().focus().deleteSelection().run()
    const found = resolve()
    if (!found) return false
    return editor
      .chain()
      .focus()
      .deleteRange({ from: found.pos, to: found.pos + found.node.nodeSize })
      .run()
  }

  /** Just after the block the menu is on (after the last of several picked): where what the menu adds goes. */
  const after = (): number | undefined => {
    if (many) return editor.state.selection.to
    const found = resolve()
    return found ? found.pos + found.node.nodeSize : undefined
  }

  /** "Move to…" chosen: the block the menu is on picked as blocks are (several are already), then the note asked for. */
  const askMove = () => {
    const found = many ? null : resolve()
    if (found) editor.view.dispatch(editor.state.tr.setSelection(pickRun(editor.state.doc, found.pos, found.pos)))
    setMoving(many || 1)
  }

  /**
   * The picked blocks at the end of the note picked, and gone from here: one step, whichever Undo takes it back (the
   * notice's, ⌘Z here, or ⌘Z away from the note), both notes back as they were.
   */
  const moveTo = async (type: string, id: string): Promise<void> => {
    setMoving(0)
    const { selection, doc } = editor.state
    if (!(selection instanceof NodeRangeSelection)) return void refuse("Nothing is picked to move: pick the blocks again")
    const count = pickedBlocks(selection).length
    const content = blocksOf(doc, selection.from, selection.to)
    const blocks = content.toJSON() as JSONContent[]
    const [title, putBack] = await Promise.all([noteTitle(type, id), putAtEnd(type, id, blocks, markdownOf(editor, { type: "doc", content: blocks }), count === 1 ? "A block goes" : "Blocks go")])
    if (!putBack) return
    const there = quoted(title || "New note", 41)
    /** The other note as it was, said plainly when it could not be written. */
    const takeBack = (then: () => void): void => void putBack().then(then, () => refuse(`Could not take them out of ${there} again: they are in both notes`, "error"))
    // Changed while the other note was written (closed, or the pick let go): that note is put back, nothing moves.
    const now = editor.isDestroyed ? null : editor.state.selection
    if (!(now instanceof NodeRangeSelection) || !blocksOf(editor.state.doc, now.from, now.to).eq(content)) return takeBack(() => refuse("The picked blocks changed before they could move: nothing moved"))
    const before = editor.state.doc
    editor.chain().focus().deleteSelection().run()
    const after = editor.state.doc
    // Taken back here (⌘Z, or the notice's Undo below): out of the other note too, once.
    const back = ({ transaction }: { transaction: Transaction }): void => {
      if (!transaction.docChanged || !isHistoryTransaction(transaction) || !editor.state.doc.eq(before)) return
      editor.off("transaction", back)
      takeBack(() => chime("undo"))
    }
    editor.on("transaction", back)
    chime("noted")
    toast(`Moved ${count === 1 ? "the block" : plural(count, "block")} to ${there}`, () => {
      // Closed since: its own Undo went with it, so the blocks stay where they went rather than be lost.
      if (editor.isDestroyed) return void refuse(`This note was closed: the blocks stay in ${there}`)
      // Written on since: the blocks come back at the note's end, and the other note is put back as it was.
      if (editor.state.doc.eq(after)) return void editor.commands.undo()
      editor.off("transaction", back)
      editor.chain().focus().insertContentAt(editor.state.doc.content.size, blocks).run()
      takeBack(() => chime("undo"))
    }, "success", { label: "Open", key: "O", run: () => window.api.openInHome(type, id) })
  }

  /**
   * Rows that belong together under one row: a submenu, or flat while the search narrows the menu (as "Turn into" is)
   * and where only one is left (never a submenu of one row).
   */
  const grouped = (rows: React.ReactNode[], name: string, data: string, hint?: string): React.ReactNode => {
    const shown = rows.filter(Boolean)
    if (shown.length === 0) return null
    if (term || shown.length === 1) return <>{shown}</>
    return (
      <DropdownMenuSub>
        <DropdownMenuSubTrigger {...{ [data]: "" }}>
          <MenuGlyph label={name} />
          <span className="tiptap-slash-menu-title">{name}</span>
          {hint ? <span className="tiptap-slash-menu-hint">{hint}</span> : null}
          <span className="tiptap-slash-menu-hint">&rsaquo;</span>
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="tiptap-block-menu tiptap-block-menu-sub">
          <div className="tiptap-block-menu-list mf-more">{shown}</div>
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    )
  }
  /** A row that is on or off, as every look of a picture is. */
  const toggleRow = (label: string, data: string, on: boolean, run: () => void): React.ReactNode => matches(label) ? (
    <DropdownMenuItem key={label} asChild>
      <button type="button" {...{ [data]: "" }} aria-checked={on} role="menuitemcheckbox" onClick={run}>
        <MenuGlyph label={label} />
        <span className="tiptap-slash-menu-title">{label}</span>
        <span className="tiptap-slash-menu-hint">{on ? "On" : "Off"}</span>
      </button>
    </DropdownMenuItem>
  ) : null
  const posOf = (): number | undefined => resolve()?.pos
  const ownPicture = canKeep(imageSrc)
  /** A row that does its one thing at once, with its key. */
  const actRow = (label: string, data: string, keys: string, run: () => void): React.ReactNode => matches(label) ? (
    <DropdownMenuItem key={label} asChild>
      <button type="button" {...{ [data]: "" }} onClick={run}>
        <MenuGlyph label={label} />
        <span className="tiptap-slash-menu-title">{label}</span>
        {keys ? <span className="tiptap-slash-menu-hint">{keys}</span> : null}
      </button>
    </DropdownMenuItem>
  ) : null
  const effectRows: React.ReactNode[] = !imageSrc || !editor.isEditable ? [] : [
    // Turned and mirrored, as its handles do by hand (image/picture-turned.ts).
    actRow("Mirror left to right", "data-mirror-line", "⌥H", () => { const at = posOf(); if (at != null) mirrorAt(editor, at, "x") }),
    actRow("Mirror top to bottom", "data-mirror-line", "⌥V", () => { const at = posOf(); if (at != null) mirrorAt(editor, at, "y") }),
    !!thing?.attrs.turn && actRow("Set straight", "data-straight-line", "", () => { const at = posOf(); if (at != null) straightenAt(editor, at) }),
    // Painted, as the picture's brush has it: on or off, with a plain edge (lib/painted.ts; no tear choices, cut list #44).
    ownPicture && toggleRow("Painted", "data-painted-line", !!thing?.attrs.paintedOn, () => { const at = posOf(); if (at != null) void paintAt(editor, at, thing?.attrs.paintedOn ? null : "none") }),
    toggleRow("Black and white", "data-mono-line", !!thing?.attrs.mono, () => { const at = posOf(); if (at != null) monoAt(editor, at) }),
    toggleRow("Taped print", "data-print-line", !!thing?.attrs.print && !thing?.attrs.cutoutOn, () => { const at = posOf(); if (at != null) printAt(editor, at) }),
    // Lifted from its background by the Mac's Vision, kept as a copy (picture-looks.ts); it says "Cutting out…" while it works.
    ownPicture && isMac() && toggleRow("Cut out the subject", "data-cutout-line", !!thing?.attrs.cutoutOn, () => { const at = posOf(); if (at != null) void cutoutAt(editor, at) }),
  ]
  const captionRows: React.ReactNode[] = !imageSrc || !editor.isEditable ? [] : [
    matches("Caption") ? (
      <DropdownMenuItem key="caption" asChild>
        <button type="button" data-caption-line onClick={() => at(() => { const pos = editor.state.selection.from; later(() => startCaption(editor, pos)) })}>
          <MenuGlyph label="Caption" />
          <span className="tiptap-slash-menu-title">{thing?.attrs.caption ? "Edit the caption" : "Write a caption"}</span>
          <span className="tiptap-slash-menu-hint">⌥⌘M</span>
        </button>
      </DropdownMenuItem>
    ) : null,
    // Its caption read as a museum's label (item 252): small, under it, its source and date (picture-looks.ts).
    // With no caption yet, turning it on opens the caption to write the label in, once the menu has closed.
    toggleRow("As a museum label", "data-label-line", !!thing?.attrs.label, () => { const at = posOf(); if (at == null) return; if (!thing?.attrs.label && !thing?.attrs.caption) later(() => labelAt(editor, at)); else labelAt(editor, at) }),
  ]

  const conversionRows = conversions.map((item) => (
    <DropdownMenuItem key={item.title} asChild>
      <button type="button" onClick={() => at(() => (!many && leaveWrap(editor, item.title), item.run(editor, "")))}>
        {item.icon}
        <span className="tiptap-slash-menu-title">{item.title}</span>
        {item.hint ? <span className="tiptap-slash-menu-hint">{item.hint}</span> : null}
      </button>
    </DropdownMenuItem>
  ))

  // A picture right-clicked is its block: one menu, the same however it opens (a right-click, the grip),
  // its own lines first and the block's after, never its lines on top and the rest folded under a second "Picture ›"
  // (tracker: "what is the reasoning for the differentiation").
  const itself = !clickedOnly && clicked?.kind === "picture" && !!imageSrc
  const apart = itself ? null : clicked
  /**
   * Under a clicked thing (a link, a PDF page), the block's own lines fold into one "Block ›" row:
   * the menu is about what was clicked, and the line it sits in is one step away. A filter shows them all, flat.
   */
  const underClicked = (rows: React.ReactNode): React.ReactNode =>
    apart && !term ? (
      <DropdownMenuSub>
        <DropdownMenuSubTrigger data-block-sub>
          <MenuGlyph label="Block" />
          <span className="tiptap-slash-menu-title">{lineTitle ?? title}</span>
          <span className="tiptap-slash-menu-hint">&rsaquo;</span>
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="tiptap-block-menu tiptap-block-menu-sub">
          <div className="tiptap-block-menu-list mf-more">{rows}</div>
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    ) : rows

  /** What it is titled for: the block it is on in Notion's words ("Link card", "Picture", "Paragraph"), or "3 blocks". */
  const title = many ? `${many} blocks` : kindName ?? (thing ? kindTitle(thing.type.name, Number(thing.attrs.level) || undefined) : "")
  // Under a clicked thing that sits inside a line (a citation, a footnote), the folded row names the line it is in: it
  // said "Citation ›" inside the "Citation" island, the thing's own name a second time (13 Dec, read in a test's frames).
  const lineTitle = (() => {
    const found = apart && thing?.isInline ? resolve() : null
    if (!found) return null
    const line = editor.state.doc.resolve(found.pos).parent
    return kindTitle(line.type.name, Number(line.attrs.level) || undefined)
  })()
  // Measured only while open: worked out on every draw of every note, it read the page's layout each time.
  const grip = open && !point ? gripSide() : "left"
  // Quick capture's card, which its picker is drawn on and no further.
  const card = moving ? editor.view.dom.closest<HTMLElement>(".app-container") : null
  return (
    <>
    <DropdownMenu
      modal={false}
      open={open}
      onOpenChange={onOpenChange}
    >
      {/* The grip cannot be the trigger: Radix preventDefaults its pointerdown,
          which kills the handle's native drag. This anchors the menu instead. */}
      {point ? <MenuPoint at={point} /> : (
        <DropdownMenuTrigger asChild>
          <span className="tiptap-block-menu-anchor" ref={anchor} />
        </DropdownMenuTrigger>
      )}

      <DropdownMenuContent
        align="start"
        // From the grip it opens beside it in the margin (gripSide), never over the line it acts on;
        // a right-click opens at the pointer, as on the Mac.
        side={point ? "right" : grip}
        // Under the block's FIRST line, attached to what was pressed: that line stays clear, and a tall block (a link card,
        // a picture, a long paragraph) is covered below it, as Notion's is. Under the whole block it stood a card's height
        // from the grip (21 Nov). With no room under it, Radix turns it upward.
        sideOffset={!point && grip === "bottom" ? underFirstLine() : 6}
        // From the grip, the note's own pane is its edge, never the list of notes beside it; at the pointer, the window.
        collisionBoundary={open && !point ? scrollerOf(editor.view.dom) : undefined}
        // The "Add a thought…" bar's top is the window's foot (dock-room.ts): low on the page, the menu goes up.
        collisionPadding={{ ...FLOAT_ROOM, top: 8, bottom: open ? dockRoom() : 8 }}
        className="tiptap-block-menu"
        // Closing hands focus back to the anchor by default, which took it
        // straight out of a caption just opened from here (an empty caption
        // goes when it loses focus). The action that ran keeps its focus.
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          const run = runAfter.current
          runAfter.current = null
          if (run) return run()
          if (fixAfter.current) {
            window.dispatchEvent(new CustomEvent("haligtree:meeting-fix", { detail: { id: fixAfter.current, editor } }))
            fixAfter.current = null
            return
          }
          // What it ran asks for words ("Edit formula…", "Edit link"): that field keeps the keys (quietClose hands it the focus).
          // The editor's focus lands a frame later, so asked for here it took the keys back from the field.
          if (document.querySelector("[data-ask], [data-name-in-place], [data-sure], [data-link-editor]")) return
          // Closed without an action (Escape, a click away): back to the note. On Escape the keys are still on the menu's
          // own search field as it goes, so that counts as nowhere: left there, they went nowhere once it was gone, and
          // ⌫ on the block the grip had picked did nothing (together-actions, 12 Dec).
          const at = document.activeElement
          if (!at || at === document.body || at.closest(".tiptap-block-menu")) editor.commands.focus()
        }}
      >
        {/* Focused as it is drawn, so Radix's focus scope finds the keys already inside and leaves them here, where it
            would put them on the menu itself; typed words narrow the rows at once (together-actions, grip). */}
        <input
          ref={input}
          autoFocus
          type="text"
          placeholder="Search actions…"
          data-quiet={!query ? "" : undefined}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            // Radix owns the arrows, so a Ctrl chord is handed on as one rather
            // than moving the selection here, which would leave two ideas of
            // where the list is. Chords only - passing a real arrow on would
            // match again on the way back and never stop.
            const direction = event.ctrlKey ? listDirection(event) : null
            if (direction) {
              event.preventDefault()
              event.currentTarget.dispatchEvent(
                new KeyboardEvent("keydown", {
                  key: direction === "down" ? "ArrowDown" : "ArrowUp",
                  bubbles: true,
                })
              )
              return
            }
            // Enter takes the top match; arrows and Escape belong to Radix, and
            // everything else has to be kept from its own typeahead.
            if (event.key === "Enter") {
              event.preventDefault()
              takeFirst()
              return
            }
            // Radix walks the rows only once one of them has the keys: from the search field ↓ and ↑ did nothing,
            // so the rows (and "Spelling ›") could not be reached by keys. Hand the keys to the first or last row.
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              const rows = event.currentTarget.closest('[role="menu"]')?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([data-disabled])')
              const to = rows?.[event.key === "ArrowDown" ? 0 : rows.length - 1]
              if (to) {
                event.preventDefault()
                to.focus()
              }
              return
            }
            if (!["ArrowDown", "ArrowUp", "Escape", "Tab"].includes(event.key)) {
              event.stopPropagation()
            }
          }}
        />

        <Rows leaving={!open || gone || taken.current}>
        {/* A misspelt word: its fixes one step away under "Spelling ›", so the block's own lines stay where they always are. */}
        {spelling?.fix && !term ? (
          // An underlined slip has the one fix: its own line, first, as it is what the right-click landed on.
          <DropdownMenuItem asChild>
            <button type="button" data-fix-slip onClick={() => takeFix(editor, spelling, spelling.suggestions[0])}>
              <MenuGlyph label="Spelling" />
              <span className="tiptap-slash-menu-title">{spelling.fix}</span>
            </button>
          </DropdownMenuItem>
        ) : spelling && !term ? (
          <>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger data-spelling-sub>
                <MenuGlyph label="Spelling" />
                <span className="tiptap-slash-menu-title">Spelling</span>
                <span className="tiptap-slash-menu-hint">&rsaquo;</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="tiptap-block-menu tiptap-block-menu-sub">
                <div className="tiptap-block-menu-list mf-more"><SpellingRows editor={editor} spelling={spelling} titled={false} /></div>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </>
        ) : null}

        {/* What the click landed on first; the block's lines after, so nothing is lost. */}
        {apart ? <ClickedRows editor={editor} clicked={apart} matches={matches} onDone={() => onOpenChange(false)} /> : null}

        {/* A note with no block handles (read-only, a card, a sticky): the clicked thing's lines alone. */}
        {clickedOnly ? null : underClicked(<>
        {term ? null : <div className="tiptap-slash-menu-group" data-kind-heading={title}>{title}</div>}
        {/* What the block's own thing offers (look at it, play it, the other ways into what it links), unnamed under the
            kind's heading: named “Open”, it stood over “Look”, “Play from start” and “Copy link”, and no line in it is a
            plain “Open” (a click does that; the owner, 19 Dec). */}
        <MenuIsland title={title || "This block"} said={false}>
          {/* The picture's own toolbar, here too: a right-click should never offer less. */}
          {imageSrc && matches("Look") ? (
            <DropdownMenuItem asChild>
              <button type="button" onClick={() => at(() => lookAtSelected(editor))}>
                <MenuGlyph label="Look" />
                <span className="tiptap-slash-menu-title">Look</span>
                <span className="tiptap-slash-menu-hint">Space</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {recording && matches("Play from start") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-play-start onClick={playFromStart}>
                <MenuGlyph label="Play" />
                <span className="tiptap-slash-menu-title">Play from start</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {/* Opened from the grip, the same lines as from a right-click on the picture. */}
          {itself && clicked ? <ClickedRows within editor={editor} clicked={clicked} matches={matches} onDone={() => onOpenChange(false)} />
            : !clicked && imageSrc ? <ClickedRows within editor={editor} clicked={{ kind: "picture", src: imageSrc }} matches={matches} onDone={() => onOpenChange(false)} /> : null}
          {fileSrc && host().openFile && matches("Open in the default app") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-open-default onClick={() => void host().openFile?.(fileSrc, String(thing?.attrs.name || ""))}>
                <MenuGlyph label="Open in the default app" />
                <span className="tiptap-slash-menu-title">Open in the default app</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {/* No “Open in the browser”: a click on the card opens the browser (bookmark-node-view.ts; the owner, 14 Dec, 19 Dec). */}
          {href && isWebPage(href) && matches("Open in the reader") ? (
            <DropdownMenuItem asChild>
              <button type="button" onClick={() => openArticle(href)}>
                <MenuGlyph label="Open in the reader" />
                <span className="tiptap-slash-menu-title">Open in the reader</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {/* Beside the note the card is in, as ⌥-click on the card's book does. */}
          {href && isWebPage(href) && canSplit() && matches("Open in the reader to the side") ? (
            <DropdownMenuItem asChild>
              <button type="button" onClick={() => openArticle(href, undefined, "aside", editor.view.dom.closest("[data-pane]")?.getAttribute("data-pane"))}>
                <MenuGlyph label="Open in the reader to the side" />
                <span className="tiptap-slash-menu-title">Open in the reader to the side</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {/* A "question :: answer" line: its card, as a click on its mark opens it (extensions/line-cards.ts). */}
          {cardAsked && matches("Open its card") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-open-line-card onClick={() => void openLineCard(cardSource(documentId), cardAsked)}>
                <MenuGlyph label="Open its card" />
                <span className="tiptap-slash-menu-title">Open its card</span>
              </button>
            </DropdownMenuItem>
          ) : null}
        </MenuIsland>
        <MenuIsland title="Change">
          {/* Filtered, its conversions are found flat with the rest; otherwise they wait in "Turn into ›", after the actions. */}
          {convertible && term ? conversionRows : null}
          {/* The actions first, as Notion and Craft have them; the block's other shapes are one step away. */}
          {convertible && !term ? (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger data-turn-into-sub>
                <MenuGlyph label="Turn into" />
                <span className="tiptap-slash-menu-title">Turn into</span>
                <span className="tiptap-slash-menu-hint">&rsaquo;</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="tiptap-block-menu tiptap-block-menu-sub">
                <div className="tiptap-block-menu-list mf-more">{conversionRows}</div>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          ) : null}
          {/* An image or a rule holds no text and no surface, so the whole
              submenu was a dead end on one: every swatch left the node exactly
              as it found it. */}
          {colorable && (matches("Colour") || matches("Color")) ? (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <MenuGlyph label="Colour" />
                <span className="tiptap-slash-menu-title">Colour</span>
              <span className="tiptap-slash-menu-hint">&rsaquo;</span>
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="tiptap-block-colors">
              <div className="tiptap-block-colors-label">Text</div>
              {BLOCK_COLORS.map((color) => (
                <button
                  key={`text-${color}`}
                  type="button"
                  data-color={color}
                  title={`${color} text`}
                  onClick={() => paint({ text: color })}
                >
                  A
                </button>
              ))}
              <div className="tiptap-block-colors-label">Background</div>
              {BLOCK_COLORS.map((color) => (
                <button
                  key={`bg-${color}`}
                  type="button"
                  data-background={color}
                  title={`${color} background`}
                  onClick={() => paint({ background: color })}
                />
              ))}
              <button
                type="button"
                className="tiptap-block-colors-clear"
                onClick={() => paint({ background: null, text: null })}
              >
                Clear
              </button>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          ) : null}
          {thing?.type.name === "table"
            ? TABLE_ACTIONS.filter(([label]) => matches(label)).map(([label, run, on]) => (
                <DropdownMenuItem key={label} asChild>
                  <button type="button" role={on ? "menuitemcheckbox" : "menuitem"} aria-checked={on ? on(thing) : undefined} onClick={() => at(() => run(editor))}>
                    <MenuGlyph label={label} />
                    <span className="tiptap-slash-menu-title">{label}</span>
                    {on?.(thing) && <Check aria-hidden className="ml-auto size-3.5 text-muted-foreground" />}
                  </button>
                </DropdownMenuItem>
              ))
            : null}
          {/* A row of columns: each column a card of its own, or plain again. */}
          {thing?.type.name === "columns" && matches(thing.attrs.look === "cards" ? "Show as plain columns" : "Show as cards") ? (
            <DropdownMenuItem asChild>
              <button type="button" onClick={() => at(() => {
                const found = resolve()
                if (found) editor.view.dispatch(editor.state.tr.setNodeMarkup(found.pos, undefined, { ...found.node.attrs, look: found.node.attrs.look === "cards" ? null : "cards" }))
              })}>
                <MenuGlyph label={thing.attrs.look === "cards" ? "Show as plain columns" : "Show as cards"} />
                <span className="tiptap-slash-menu-title">{thing.attrs.look === "cards" ? "Show as plain columns" : "Show as cards"}</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {/* How many across, chosen here, not in "/" (cut list #28: "/" has one "Columns" and one "Newsletter columns"). A row
              of columns gains an empty third; a column is taken away from its own grip. */}
          {thing?.type.name === "columns" && thing.childCount < 3 && editor.isEditable && matches("Add a column") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-add-column onClick={() => at(() => {
                const found = resolve()
                if (!found) return
                const end = found.pos + found.node.nodeSize - 1
                editor.chain().focus().insertContentAt(end, { type: "column", content: [{ type: "paragraph" }] }).setTextSelection(end + 2).run()
              })}>
                <MenuGlyph label="Add a column" />
                <span className="tiptap-slash-menu-title">Add a column</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {thing?.type.name === "textColumns" && editor.isEditable && matches(thing.attrs.count === 3 ? "Two columns" : "Three columns") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-text-columns-count onClick={() => at(() => {
                const found = resolve()
                if (found) editor.view.dispatch(editor.state.tr.setNodeMarkup(found.pos, undefined, { ...found.node.attrs, count: found.node.attrs.count === 3 ? 2 : 3 }))
              })}>
                <MenuGlyph label={thing.attrs.count === 3 ? "Two columns" : "Three columns"} />
                <span className="tiptap-slash-menu-title">{thing.attrs.count === 3 ? "Two columns" : "Three columns"}</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {/* A link card back to a plain link in its line, its title the words (Notion's "Turn into link"). */}
          {href && thing?.type.name === "bookmark" && editor.isEditable && matches("Turn into link") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-turn-into-link onClick={() => {
                const found = resolve()
                if (!found) return
                const words = String(found.node.attrs.title || href)
                editor.chain().focus().insertContentAt({ from: found.pos, to: found.pos + found.node.nodeSize }, { type: "paragraph", content: [{ type: "text", text: words, marks: [{ type: "link", attrs: { href } }] }] }).run()
              }}>
                <MenuGlyph label="Link it" />
                <span className="tiptap-slash-menu-title">Turn into link</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {asImage && matches("Show as image") ? (
            <DropdownMenuItem asChild>
              <button type="button" onClick={showAsImage}>
                <MenuGlyph label="Show as image" />
                <span className="tiptap-slash-menu-title">Show as image</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {/* A meeting's recording let go, its words kept (meeting-page.tsx does it, with Undo). */}
          {/* The meeting line right-clicked, its words opened to fix a misheard word (meeting-page.tsx); its time and voice stay. */}
          {meetingLine && editor.isEditable && matches("Fix this line") ? (
            <DropdownMenuItem asChild>
              {/* Opened once the menu has closed and let go of the focus, so the line's words keep it. */}
              <button type="button" data-meeting-fix-line onClick={() => void (fixAfter.current = meetingLine)}>
                <MenuGlyph label="Fix this line" />
                <span className="tiptap-slash-menu-title">Fix this line</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {/* Its words' times, as the note's own menu has them for every recording in it (lib/transcribe.ts). */}
          {recording && spokenOf(thing).length > 0 && matches(thing?.attrs.times ? "Hide the times" : "Show with times") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-transcript-times onClick={() => at(() => showTimes(editor, !thing?.attrs.times, String(thing?.attrs.src ?? "")))}>
                <MenuGlyph label="Show with times" />
                <span className="tiptap-slash-menu-title">{thing?.attrs.times ? "Hide the times" : "Show with times"}</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {/* The one picture that runs across the margin (components/image/picture-looks.ts). */}
          {imageSrc && editor.isEditable && !thing?.attrs.sticker && matches("Across the margin") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-bleed-line aria-checked={!!thing?.attrs.bleed} role="menuitemcheckbox"
                onClick={() => { const pos = resolve()?.pos; if (pos != null) bleedAt(editor, pos) }}>
                <MenuGlyph label="Across the margin" />
                <span className="tiptap-slash-menu-title">Across the margin</span>
                <span className="tiptap-slash-menu-hint">{thing?.attrs.bleed ? "On" : "Off"}</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {/* Painted, black and white and cut out: three looks of the same picture, under one row (the owner, 17 Dec:
              "painted, black and white, and cutout could probably be grouped into a submenu"). */}
          {grouped(effectRows, "Effects", "data-effects-sub")}
          {/* Apple's own Look Up on the picture (Mac only, lib/picture-look-up.ts): its panel opened at once, as its badge does. */}
          {imageSrc?.startsWith("haligtree://assets/") && navigator.platform.startsWith("Mac") && matches("Look Up") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-look-up-line onClick={() => at(() => { const pos = resolve()?.pos; if (pos != null) void lookUpPicture(editor, pos, true) })}>
                <MenuGlyph label="Look Up" />
                <span className="tiptap-slash-menu-title">Look Up</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {stored && editor.isEditable && matches("Keep in Files") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-keep-in-files aria-checked={kept} role="menuitemcheckbox" onClick={() => at(() => void keepInFiles(stored, !kept))}>
                <MenuGlyph label="Keep in Files" />
                <span className="tiptap-slash-menu-title">Keep in Files</span>
                <span className="tiptap-slash-menu-hint">{kept ? "On" : "Off"}</span>
              </button>
            </DropdownMenuItem>
          ) : null}
        </MenuIsland>
        <MenuIsland title="Add">
          {/* One word with the picture's bar and Notion's menu, and its key (extensions/caption.ts). A picture's caption can
              also read as a museum's label: one "Caption" row with both inside, never "Caption" here and "Caption as a
              label" in another island (the owner, 17 Dec: "why is there 'caption as a lable' and 'caption'?"). */}
          {imageSrc && editor.isEditable ? grouped(captionRows, "Caption", "data-caption-sub", "⌥⌘M") : null}
          {!imageSrc && captionable && matches("Caption") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-caption-line onClick={() => at(() => { const pos = editor.state.selection.from; later(() => startCaption(editor, pos)) })}>
                <MenuGlyph label="Caption" />
                <span className="tiptap-slash-menu-title">Caption</span>
                <span className="tiptap-slash-menu-hint">⌥⌘M</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {marginal && matches("Margin note") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-margin-note-line onClick={() => at(() => { const pos = marginal.pos; later(() => startMarginNote(editor, pos)) })}>
                <MenuGlyph label="Margin note" />
                <span className="tiptap-slash-menu-title">{marginal.text ? "Edit the margin note" : "Margin note"}</span>
                <span className="tiptap-slash-menu-hint">⌥⌘M</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {marginal?.text && matches("Take away the margin note") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-margin-note-away onClick={() => at(() => void editor.chain().command(({ tr }) => (tr.setNodeAttribute(marginal.pos, "margin", null), true)).run())}>
                <MenuGlyph label="Take away the margin note" />
                <span className="tiptap-slash-menu-title">Take away the margin note</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {recording && !thing?.attrs.quiet && editor.isEditable && matches("Rename…") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-rename-recording onClick={() => at(() => { const found = resolve(); if (found && thing) void renameRecording(String(thing.attrs.src), String(thing.attrs.name ?? ""), editor.view.nodeDOM(found.pos) as Element | null, editor) })}>
                <MenuGlyph label="Rename…" />
                <span className="tiptap-slash-menu-title">Rename…</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {recording && editor.isEditable && matches("Transcribe") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-transcribe onClick={() => at(() => void transcribe(editor, String(thing?.attrs.src ?? "")))}>
                <MenuGlyph label="Transcribe" />
                <span className="tiptap-slash-menu-title">Transcribe</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {/* Mac only (item 68): the iPhone's camera as the Mac offers it, "Take Photo" or "Scan Documents"; the page lands here as a picture, its words read as any picture's. */}
          {!isMeeting && editor.isEditable && isMac() && takesPictures(editor) && matches("From your iPhone…") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-from-iphone onClick={() => void fromIphone(editor, after())}>
                <MenuGlyph label="From your iPhone…" />
                <span className="tiptap-slash-menu-title">From your iPhone…</span>
              </button>
            </DropdownMenuItem>
          ) : null}
        </MenuIsland>
        <MenuIsland title="Copy and move">
          {matches("Copy") ? (
            <DropdownMenuItem asChild>
              <button type="button" onClick={() => void copy()}>
                <MenuGlyph label="Copy" />
                <span className="tiptap-slash-menu-title">Copy</span>
                {keyed ? <span className="tiptap-slash-menu-hint">⌘C</span> : null}
              </button>
            </DropdownMenuItem>
          ) : null}
          {imageSrc && matches("Copy image") ? (
            <DropdownMenuItem asChild>
              <button type="button" onClick={() => void copyImage()}>
                <MenuGlyph label="Copy image" />
                <span className="tiptap-slash-menu-title">Copy image</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {/* Notion's words: "Copy link" is the card's own address, "Copy link to block" a link to the block in this note. */}
          {href && matches("Copy link") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-copy-link onClick={() => void navigator.clipboard.writeText(href).then(() => said("Link copied"), () => said("Could not copy the link", false))}>
                <MenuGlyph label="Copy link" />
                <span className="tiptap-slash-menu-title">Copy link</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {lineable && matches("Copy link to block") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-copy-line-link onClick={() => void copyLine(false)}>
                <MenuGlyph label="Copy link to block" />
                <span className="tiptap-slash-menu-title">Copy link to block</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {lineable && matches("Copy as synced") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-copy-line-embed onClick={() => void copyLine(true)}>
                <MenuGlyph label="Copy as synced" />
                <span className="tiptap-slash-menu-title">Copy as synced</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {canKeep(imageSrc) && host().saveFileAs && matches("Save a copy") ? (
            <DropdownMenuItem asChild>
              {/* One name with a file's and the picture toolbar's: "Save a copy", never "Download" in one place and that in another. */}
              <button type="button" data-save-copy onClick={() => void keepPicture(editor, shownSrc ?? "").then((file) => host().saveFileAs?.(file, thing?.attrs.alt ? `${thing.attrs.alt}.${file.split(".").pop()}` : file.split("/").pop() ?? "Picture"), (error: Error) => said(`Could not save a copy: ${error.message}`, false))}>
                <MenuGlyph label="Download" />
                <span className="tiptap-slash-menu-title">Save a copy</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {/* Onto the book's sticker shelf, to stick on any note (extensions/stickers.tsx): the words a sticker's own menu uses. */}
          {canKeep(imageSrc) && thing?.type.name === "image" && editor.isEditable && matches("Add to sticker shelf") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-shelve-picture onClick={() => { const pos = resolve()?.pos; if (pos != null) void shelvePicture(editor, pos) }}>
                <MenuGlyph label="Add to sticker shelf" />
                <span className="tiptap-slash-menu-title">Add to sticker shelf</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {fileSrc && host().saveFileAs && matches("Save a copy") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-save-copy onClick={() => void host().saveFileAs?.(fileSrc, String(thing?.attrs.name || "File"))}>
                <MenuGlyph label="Download" />
                <span className="tiptap-slash-menu-title">Save a copy</span>
              </button>
            </DropdownMenuItem>
          ) : null}
          {/* A meeting is one of a kind: never two of it in a note, never taken out by a key (extensions/meeting.ts). */}
          {!isMeeting && matches("Duplicate") ? (
            <DropdownMenuItem asChild>
              <button type="button" onClick={duplicate}>
                <MenuGlyph label="Duplicate" />
                <span className="tiptap-slash-menu-title">Duplicate</span>
                {keyed ? <span className="tiptap-slash-menu-hint">⌘D</span> : null}
              </button>
            </DropdownMenuItem>
          ) : null}
          {/* Notion's "Move to": another note, picked from the notes' own search. */}
          {!isMeeting && editor.isEditable && matches("Move to…") ? (
            <DropdownMenuItem asChild>
              <button type="button" data-move-to onClick={askMove}>
                <MenuGlyph label="Move to…" />
                <span className="tiptap-slash-menu-title">Move to…</span>
                {keyed ? <span className="tiptap-slash-menu-hint">⇧⌘P</span> : null}
              </button>
            </DropdownMenuItem>
          ) : null}
        </MenuIsland>
        {/* What takes the block away, at the foot and apart, in the red every menu gives it (the Tasks menu's "Move to the Bin"). */}
        <MenuFoot>
          {/* The recording's sound goes for good (meeting-page.tsx asks first); its words stay in the note. */}
          {thing?.type.name === "meeting" && thing.attrs.audio && editor.isEditable && matches("Delete the recording, keep the words") ? (
            <DropdownMenuItem asChild variant="destructive">
              <button type="button" data-meeting-drop-audio onClick={() => at(() => window.dispatchEvent(new CustomEvent("haligtree:meeting-drop-audio", { detail: editor })))}>
                <Hinted label="Delete the recording, keep the words" hint="Its words stay in the note" nameClass="tiptap-slash-menu-title" />
              </button>
            </DropdownMenuItem>
          ) : null}
          {/* A stored picture or file: out of the note, with Undo (lib/media-files.tsx). A picture no other note holds goes
              to the Bin by itself, unless kept in Files (cut list #89, the owner 18 Dec); a file stays in Files. */}
          {stored && editor.isEditable && matches("Remove from note") ? (
            <DropdownMenuItem asChild variant="destructive">
              <button type="button" data-remove-from-note onClick={() => at(() => remove() && storedWhat !== "Picture" && letGoSaid(stored, storedWhat, undoRemove))}>
                <Hinted label="Remove from note" hint={storedWhat === "Picture" && !kept ? "To the Bin if no other note has it" : "It stays in Files"} nameClass="tiptap-slash-menu-title" />
              </button>
            </DropdownMenuItem>
          ) : null}
          {/* A block is deleted, not binned: it leaves this note, nothing goes to the Bin, and ⌘Z (or the notice's Undo) puts it back where it was. */}
          {!isMeeting && !stored && editor.isEditable && matches("Delete") ? (
            <DropdownMenuItem asChild variant="destructive">
              <button type="button" data-block-delete onClick={() => remove() && (chime("off"), toast(many ? `${num(many)} blocks deleted` : `${title} deleted`, undoIn(editor, undoRemove)))}>
                <Hinted label="Delete" hint="Out of this note; Undo puts it back" nameClass="tiptap-slash-menu-title" />
                {keyed ? <span className="tiptap-slash-menu-hint ml-auto">⌫</span> : null}
              </button>
            </DropdownMenuItem>
          ) : null}
        </MenuFoot>
        </>)}
        </Rows>

      </DropdownMenuContent>
    </DropdownMenu>
    {/* "Move to…": the notes' own search as the picker, as "Put in a note…" asks (media-view.tsx); in quick capture, on its card, as its own ⌘K was. */}
    {moving ? createPortal(
      <Search
        menus={false}
        takes={HOLDERS}
        // The note the blocks are in is no place to move them to.
        leaveOut={(type, id) => String(documentId ?? "") === `${type === "capture" || type === "day" ? type : "item"}-${id}`}
        inCard={!!card}
        placeholder={moving === 1 ? "Move the block to which note?" : `Move ${num(moving)} blocks to which note?`}
        onClose={() => (setMoving(0), editor.commands.focus())}
        onOpen={(type, id) => void moveTo(type, id)}
      />,
      card ?? document.body,
    ) : null}
    </>
  )
}
