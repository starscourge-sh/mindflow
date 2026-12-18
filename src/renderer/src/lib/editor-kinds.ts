/**
 * Every editor in the app is one of these kinds, picked by name (`<HaligtreeEditor kind="day" />`), and its kind alone
 * says which of the page furniture it carries: line numbers (and with them the numbered room under a short note), the
 * block handles, the contents rail, find, typewriter scrolling, and what stands at its foot (the word count, Vim's
 * mode pill and the room kept under the words for them).
 *
 * Why one table: these parts were switched on and off page by page, so a fix reached only the page it was made on.
 * The Week page drew line numbers for a day after the Day page lost them (26432e7f0), and Vim's mode pill was fixed
 * five times from 9 to 12 Dec, each fix seeing one kind of note. A change made here reaches every editor of the kind.
 * docs/adr/0009-every-editor-is-one-of-the-named-kinds.md.
 *
 * Pure data, with nothing imported, so test/editor-kinds.test.ts reads it without the app.
 */

/** What stands at an editor's foot, under its last line. */
export type Foot =
  /** The whole note's count once it is long, and Vim's mode pill; room kept under the words for them. */
  | "count"
  /** Only the count of words picked, and Vim's mode pill: the note's own bar says its size (note-size.tsx). */
  | "picked"
  /** Nothing: no count, no Vim pill, no room kept for them. */
  | "none"

export type EditorParts = {
  /** Line numbers beside the words (Settings, “Line numbers”), with the numbered room under a short note. */
  lineNumbers: boolean
  /** The drag handle beside each block, and its menu. */
  handles: boolean
  /** The contents rail down the right edge. */
  outline: boolean
  /** Find, on ⌘F. */
  search: boolean
  /** Typewriter scrolling: true follows Settings › Writing, "always" holds the line whatever it says. */
  typewriter: boolean | "always"
  foot: Foot
  /** Vim's band behind the caret's line. Off where the words sit on the page itself, with no box round them. */
  cursorLine: boolean
  /** Read only, with no toolbar, no `/` menu and no caret put in on opening: an old version, a preview. */
  preview?: boolean
  /** The `/` menu's own short list, by title, where a page's whole set is too much (a journal's). */
  slashOnly?: readonly string[]
  /**
   * The only blocks the box makes, by their names in the editor, where `slashOnly` cuts the menu: what is not here no
   * typed mark (`# `, ```` ``` ````, `---`), key, paste or “Turn into” makes either (extensions/only-blocks.ts).
   */
  blocks?: readonly string[]
  /**
   * Said once when a picture, a sticker or a drawing is turned away from a box whose `blocks` leave them out, however
   * it was brought (extensions/only-blocks.ts, extensions/image-drop.ts).
   */
  noPictures?: string
}

/**
 * A journal's `/` menu: what a day's writing takes, a list, a quote, a voice, a link to a note. Headings, dividers,
 * columns, tables, code and layout are a page's tools for cutting a long page into parts, and a day's or a week's few
 * lines have none (the owner, 16 Dec: "why do i need all of this for journaling"; 17 Dec: "slash commands that dont make
 * sense in those inputs e.g ###"). Nor pictures, stickers or drawings: the journal keeps words (the owner, 18 Dec: "i
 * should not be able to use images on the journal", then "remove drawging too").
 */
export const JOURNAL_SLASH = ["Bulleted list", "Numbered list", "Checklist", "Quote", "Voice note", "Dictate", "Link to a note"] as const

/**
 * The blocks those make, and nothing else: a line of words, the three lists, a quote, a recording. A picture or a
 * drawing already kept in an old day stays as it is, and can be moved or taken out; no new one comes in.
 */
export const JOURNAL_BLOCKS = ["paragraph", "bulletList", "orderedList", "listItem", "taskList", "taskItem", "blockquote", "attachment"] as const

/** Said when a picture, a sticker or a drawing is turned away from a journal's page. */
export const JOURNAL_NO_PICTURES = "The journal keeps words, not pictures or drawings"

/** A field of plain words makes lines of words alone: what it keeps is its words, a line a paragraph. */
export const PLAIN_BLOCKS = ["paragraph"] as const

export type EditorKind = keyof typeof EDITOR_KINDS

/**
 * A journal's page: writing, not code. No line numbers (the owner, 6 Dec and 12 Dec), no rail, nothing at the foot, and
 * no Vim band behind the caret's line: the words sit on the page itself.
 */
const JOURNAL = { lineNumbers: false, handles: true, outline: false, search: true, foot: "none", cursorLine: false, slashOnly: JOURNAL_SLASH, blocks: JOURNAL_BLOCKS, noPictures: JOURNAL_NO_PICTURES } as const

/** A box inside something else (a form, a list row, a card): none of a page's furniture. */
const BOX = { lineNumbers: false, handles: false, outline: false, search: false, typewriter: false, cursorLine: true } as const

export const EDITOR_KINDS = {
  /** A note's page: a note in Writing or its own window, a gem, a page, a question. */
  note: { lineNumbers: true, handles: true, outline: true, search: true, typewriter: true, foot: "picked", cursorLine: true },
  /** Quick capture's box: a page's tools, but a box, so no numbers. */
  capture: { lineNumbers: false, handles: true, outline: true, search: true, typewriter: false, foot: "count", cursorLine: false },
  /** The Day page's writing. Its line stays put as you write, whatever Settings says (its sheet is made for it). */
  day: { ...JOURNAL, typewriter: "always" },
  /** A Week page's writing, the Day page's shape a week wide: the same parts, on open paper with no sheet to hold a typewriter's room. */
  period: { ...JOURNAL, typewriter: false },
  /** A task's description on its own page. */
  description: { lineNumbers: false, handles: true, outline: true, search: true, typewriter: false, foot: "count", cursorLine: true },
  /**
   * A box of a few lines in a form or a list: a task's details as it is added, a folder's description, a list row's
   * line. A few words, not a page: no count or Vim mode under them (an "Insert" chip sat under a folder's words).
   */
  field: { ...BOX, foot: "none" },
  /** A box with room for a page's worth, its count under it once long: a sticky note, a board's card, a card's answer. */
  box: { ...BOX, foot: "count" },
  /** A note shown inside another: one line of the note it sits in, numbered and counted there, not in itself. */
  embed: { ...BOX, foot: "none" },
  /**
   * Plain words in the one editor (presets.tsx PlainField): a field, keyed as a note is. It keeps plain words only, so it
   * makes lines of words and nothing else: a web page pasted into a Week's "Summary" showed its headings and pictures,
   * then lost the pictures and flattened the headings once kept.
   */
  plain: { ...BOX, foot: "none", blocks: PLAIN_BLOCKS },
  /** The same plain words on a journal's page (the Week's, Month's and Year's fields, closing a day or a week): a picture turned away there says the journal's own words. */
  journalPlain: { ...BOX, foot: "none", blocks: PLAIN_BLOCKS, noPictures: JOURNAL_NO_PICTURES },
  /** A note worked over in the queue's reader or a sort pass (one-at-a-time.tsx): its length is said under its title, so only words picked are counted at its foot. */
  read: { ...BOX, typewriter: true, foot: "picked" },
  /** Words to read, not write: an old version, a card's back, a search result's preview. */
  preview: { ...BOX, foot: "none", preview: true },
} as const satisfies Record<string, EditorParts>

/** The parts an editor of this kind carries. */
export const partsOf = (kind: EditorKind): EditorParts => EDITOR_KINDS[kind]
