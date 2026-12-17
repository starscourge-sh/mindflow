import type { Editor } from "@tiptap/core"

/**
 * The small editor a margin note is written in (margin-notes.ts). A picture's caption was too, for a day, and went back
 * to its own plain field (caption.ts says why). At rest such a note is plain words in the page, cheap enough for a book of hundreds; entered, its words
 * are written in the app's one editor (a `PlainField`, components/haligtree/words-field.tsx), so they key as a note
 * does: Vim when Vim is on, the same undo, selection, spelling and right-click. Before, the field was a bare
 * `contentEditable` the page's editor never heard from, and a Vim user's j, d, u and e were typed into the note as
 * letters (the owner, 16 Dec: "also dont know why vim does not work there", a note reading "hey jdueajjk").
 *
 * This file holds no React, so the extensions that ask for a field stay readable by Node (the unit tests): the editor
 * component brings the part that draws it (`drawWith`).
 */

/** How a field was left: the caller says where the caret goes for each. */
export type Leave =
  /** ↵: done. */
  | "enter"
  /** Esc (in Vim, from normal mode: the first Esc goes to normal mode inside the field). */
  | "escape"
  | "tab"
  /** → at its very end, ↓ on its last line, Vim's j there: on into the page. */
  | "down"
  /** ⌘Z with nothing left of this visit to take back. */
  | "undo"
  /** ⌫ in a field with no words: the note is not wanted. */
  | "empty"
  /** The caret taken elsewhere in the window. */
  | "away"

export type WordsFieldAsk = {
  text: string
  label: string
  placeholder: string
  /** One line only (a caption): ⇧↵ adds none. */
  line?: boolean
  /** What it is, opening the notice when a picture is put on it: "A margin note", "A caption". */
  what: string
  /**
   * Left for good: its words as they stand. `normal` says Vim was in normal mode inside it, so the page is too on the
   * way out (Esc, Esc ends in normal mode, as anywhere).
   */
  onLeave: (text: string, how: Leave, normal: boolean) => void
  /**
   * Its words kept without leaving it: the window lost the keys, or the page was closed under it. `gone` says the
   * field itself is no longer there to come back to.
   */
  onKeep: (text: string, gone: boolean) => void
}

export type WordsField = {
  /** Put the caret in it: where a click landed (a place), at the end of its words (null), or back where it was (nothing given). */
  focus: (at?: { x: number; y: number } | null) => void
  /** Its words as they stand. */
  text: () => string
  /** Taken away with the widget that held it. */
  destroy: () => void
}

type Draw = (page: Editor, host: HTMLElement, ask: WordsFieldAsk) => WordsField
let draw: Draw | null = null
/** The editor component brings the drawing (components/haligtree/words-field.tsx), once. */
export const drawWith = (how: Draw): void => void (draw = how)

/** Open the small editor in `host`, in place of the resting words. Null where no editor component is loaded. */
export const openWordsField = (page: Editor, host: HTMLElement, ask: WordsFieldAsk): WordsField | null => draw?.(page, host, ask) ?? null

/** The small editor open in each page's editor, for the page's own Vim pill (count/word-count.tsx): the mode said is the mode of where you are writing. */
const open = new WeakMap<Editor, Editor>()
const heard = new Set<() => void>()
export const fieldIn = (page: Editor): Editor | null => {
  const one = open.get(page)
  return one && !one.isDestroyed ? one : null
}
export const setFieldIn = (page: Editor, field: Editor | null): void => {
  if (field) open.set(page, field)
  else open.delete(page)
  heard.forEach((listen) => listen())
}
/** Told whenever a field opens, closes, or changes (its mode, its focus). */
export const fieldChanged = (): void => heard.forEach((listen) => listen())
export const onFieldChange = (listen: () => void): (() => void) => (heard.add(listen), () => void heard.delete(listen))
