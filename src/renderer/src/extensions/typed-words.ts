import { Extension, type Editor } from "@tiptap/core"
import { Plugin } from "@tiptap/pm/state"
import type { Transaction } from "@tiptap/pm/state"
import type { Node as ProseMirrorNode } from "@tiptap/pm/model"

import { wordsOf } from "../../../main/word-count.ts"

/** A stretch of a note, as places in it. */
export type Stretch = { from: number; to: number }
type Kept = { stretches: Stretch[]; key: { doc: ProseMirrorNode; length: number } | null }

declare module "@tiptap/core" {
  interface Storage {
    typedWords: Kept
  }
}

/**
 * The words you wrote, known apart from every other word in the note. The editor is the one place that can tell: a
 * letter you type comes to it as typed (`handleTextInput`: keys, another alphabet's input, the Mac's dictation), and
 * words spoken into the app are handed over by the one place that puts them in (`markSpoken`, talk.tsx). A paste, a
 * drop, a quote carried in, a block moved, ⌘Z and ⇧⌘Z, a menu's insert: all come as something else, and count nothing.
 *
 * Kept as the stretches typed since the words were last taken (`takeTyped`, as the note is saved), carried along by
 * every change after; anything put into the middle of one is cut out of it. So a word typed and taken out again before
 * then was never written, a "/table" that became a table neither, and words taken once are never counted again.
 */
export const TypedWords = Extension.create<object, Kept>({
  name: "typedWords",
  // Told of a key before Vim, the brackets and the rest, which may put the letter in themselves.
  priority: 3000,

  addStorage: () => ({ stretches: [], key: null }),

  addProseMirrorPlugins() {
    const kept = this.storage
    return [
      new Plugin({
        props: {
          handleTextInput: (view, _from, _to, text) => {
            // Whoever puts the letter in does it now, in this same turn; a key that puts nothing in is forgotten after it.
            kept.key = { doc: view.state.doc, length: text.length }
            queueMicrotask(() => void (kept.key = null))
            return false
          }
        }
      })
    ]
  },

  onTransaction({ transaction, appendedTransactions }) {
    const { key } = this.storage
    for (const one of [transaction, ...appendedTransactions])
      if (one.docChanged) this.storage.stretches = carried(this.storage.stretches, one, key?.doc === one.before ? key.length : 0)
  }
})

/** The stretches after a change: `typed` letters long when a key made it, 0 when anything else did. */
function carried(stretches: Stretch[], { mapping }: Transaction, typed: number): Stretch[] {
  const put: Stretch[] = []
  mapping.maps.forEach((map, at) => map.forEach((_from, _to, from, to) => {
    const rest = mapping.slice(at + 1)
    put.push({ from: rest.map(from, 1), to: rest.map(to, -1) })
  }))
  const moved = stretches.map((one) => ({ from: mapping.map(one.from, 1), to: mapping.map(one.to, -1) })).filter((one) => one.to > one.from)
  // Of what a key put in, the letters typed are its last ones: a pause's “[10:32] ” before them is the app's.
  if (typed) return joined([...moved, ...put.map((one) => ({ from: Math.max(one.from, one.to - typed), to: one.to }))])
  return put.reduce((left, cut) => left.flatMap((one) => without(one, cut)), moved)
}

/** A stretch with another cut out of it: what is left on either side. */
const without = (one: Stretch, cut: Stretch): Stretch[] =>
  cut.to <= one.from || cut.from >= one.to ? [one] : [{ from: one.from, to: cut.from }, { from: cut.to, to: one.to }].filter((part) => part.to > part.from)

/** Stretches in order, those that touch made one. */
const joined = (stretches: Stretch[]): Stretch[] => stretches.filter((one) => one.to > one.from).sort((a, b) => a.from - b.from).reduce<Stretch[]>((all, one) => {
  const last = all.at(-1)
  if (last && one.from <= last.to) last.to = Math.max(last.to, one.to)
  else all.push({ ...one })
  return all
}, [])

/** Words spoken into the note, put in from `from` to `to`: yours, as typed ones are. */
export function markSpoken(editor: Editor, from: number, to: number): void {
  const kept = editor.storage.typedWords
  if (kept) kept.stretches = joined([...kept.stretches, { from, to }])
}

/**
 * The words written since they were last asked for, with a space between each, and given only once. A word is written
 * where it begins: letters added to the end of an old one write nothing new. The word the caret is still at the end of
 * waits for the next time, so a pause in the middle of it never keeps half a word; `all` takes it too (the note is
 * closing, or being sent). `within`: only those in one part of the note, the rest left for next time.
 */
export function takeTyped(editor: Editor | null | undefined, all = false, within: Stretch = { from: 0, to: Infinity }): string {
  const kept = editor?.storage.typedWords
  if (!editor || !kept?.stretches.length) return ""
  const { doc, selection } = editor.state
  const said: string[] = []
  const waiting: Stretch[] = []
  for (const typed of kept.stretches) {
    const one = { from: Math.max(typed.from, within.from), to: Math.min(typed.to, within.to, doc.content.size) }
    waiting.push(...without(typed, one))
    if (one.to <= one.from) continue
    doc.nodesBetween(one.from, one.to, (node, pos) => {
      if (!node.isTextblock) return true
      for (const { at, word } of wordsOf(node.textBetween(0, node.content.size, "\n", "\n"))) {
        const from = pos + 1 + at
        if (from < one.from || from >= one.to) continue
        if (!all && from + word.length === selection.head) waiting.push({ from, to: selection.head })
        else said.push(word)
      }
      return false
    })
  }
  kept.stretches = waiting
  return said.join(" ")
}
