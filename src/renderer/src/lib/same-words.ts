import { useEffect, useRef } from 'react'
import type { Editor, JSONContent } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'

import { toast, whyFailed } from '@/components/haligtree/ui'
import { notes, type WordsTable } from '@/lib/notes'
import { forget } from '@/lib/early-read'
import { call } from '@/lib/haligtree'
import { takeTyped } from '@/extensions/typed-words'
import { toMarkdown } from '@/lib/export'
import { writeOwedCopies } from '@/lib/owed-copies'
import { liftBlocks } from '@/lib/lift-blocks'
import { retryIn, saveFailed, saveLanded } from '@/lib/save-trouble'

/** Words you wrote in a note or a page, kept for the count of them (main/word-log.ts): each told once (extensions/typed-words.ts `takeTyped`). */
export const tellTyped = (table: WordsTable, id: string, typed: string): void => void (typed && call('words:wrote', table, id, typed))

/** What a save answers when the words changed elsewhere first; `copy` when a capture's Markdown copy is owed for it. */
type Answer = { conflict?: boolean; body?: unknown; copy?: number; stored?: unknown } | unknown

/**
 * A note's words as they are kept: the document written out as JSON, as UTF-8 bytes. A save hands main these, and
 * the words it was made from the same way, so main neither rebuilds two documents from the message nor writes
 * them out again (a 4 MB note's save held the whole app 120 to 150 ms; src/main/kept-words.ts).
 */
const encoder = new TextEncoder()
/** A note is long past this many letters as kept (about 20,000 words): its Markdown copy is then made apart from its saves. */
const LONG = 200_000
/** How long a long note rests after a save before its Markdown copy is made. */
const COPY_REST_MS = 2000

/**
 * The page is going: its window is closing, or the app is quitting. What an editor still has to say then (typing
 * not yet saved, a long note's Markdown copy still owed) is said with a call that main answers before the page is
 * gone (`captures.saveNow`), so neither is lost to the app ending, and the copy on disk after a quit is the one an
 * editor writes of the words in the book. Heard first of all the page's listeners (asked for as this file loads).
 */
let pageGoing = false
window.addEventListener('pagehide', () => void (pageGoing = true), { capture: true })
window.addEventListener('pageshow', () => void (pageGoing = false), { capture: true })
/** Said and answered before the page is gone; if a page may not wait for an answer as it goes, said the usual way. */
const sayNow = (id: string, patch: Parameters<typeof window.api.captures.saveNow>[1]): ReturnType<typeof window.api.captures.saveNow> => {
  try {
    return window.api.captures.saveNow(id, patch)
  } catch {
    void window.api.captures.save(id, patch)
    return null
  }
}

/**
 * A note's words as they stood at one moment, to ask later "are these still
 * its words?" without writing the whole note out as text. An editor's
 * document is never changed in place (each edit makes a new one that shares
 * every block it did not touch), so two moments of one note are told apart
 * block by block, the same blocks at a glance. Written out as text to be
 * compared, a megabyte note cost tens of milliseconds each time: as it
 * opened, on every save, and again on every write anywhere in the app.
 * Words that did not come from a live editor are kept as their text.
 */
type Words = { doc: ProseMirrorNode } | { text: string }
const wordsOf = (editor: Editor | undefined, body: unknown): Words => (editor && !editor.isDestroyed ? { doc: editor.state.doc } : { text: JSON.stringify(body) })
const asText = (words: Words): string => ('text' in words ? words.text : JSON.stringify(words.doc.toJSON()))
const sameWords = (a: Words, b: Words): boolean => ('doc' in a && 'doc' in b ? a.doc === b.doc || a.doc.eq(b.doc) : asText(a) === asText(b))

/** The note, day or week each editor was made for (`useSameWords` `ready`). */
const madeFor = new WeakMap<Editor, string>()
/**
 * The editor of the note a page is on now, or null while its own is still being drawn: the page keeps the editor it was
 * last told of, the note before's, until then (0.15 s), and what the page says of its note was read from that one: the
 * count in its bar, its board, a question's clues, the notes its foot offers (24 Dec).
 */
export const editorOf = (editor: Editor | null, id: string | undefined): Editor | null => (editor && madeFor.get(editor) === id ? editor : null)

/** The note, day or week an editor writes, by its id; none for one whose words are nowhere yet (quick capture's box). */
export const noteOf = (editor: Editor): string | undefined => madeFor.get(editor)

/** Where `b` parts from `a`: the shared start, how much of `a` it cut, and what it put in. */
const edit = (a: string, b: string): { at: number; cut: number; put: string } => {
  let at = 0
  while (at < a.length && at < b.length && a[at] === b[at]) at++
  let end = 0
  while (end < a.length - at && end < b.length - at && a[a.length - 1 - end] === b[b.length - 1 - end]) end++
  return { at, cut: a.length - at - end, put: b.slice(at, b.length - end) }
}

/**
 * Your words folded into a note that changed elsewhere, or null when that
 * cannot be done safely. Only an addition is replayed (words typed, a line
 * added), and only where the other change did not touch: anything you cut or
 * rewrote is kept whole instead, by the caller.
 */
function foldIn(base: unknown, mine: unknown, theirs: unknown): unknown | null {
  const [was, yours, now] = [base, mine, theirs].map((doc) => JSON.stringify(doc ?? null))
  const own = edit(was, yours)
  if (own.cut) return null
  if (!own.put) return theirs
  const other = edit(was, now)
  const at = own.at <= other.at ? own.at : own.at >= other.at + other.cut ? own.at - other.cut + other.put.length : -1
  if (at < 0) return null
  try {
    return JSON.parse(now.slice(0, at) + own.put + now.slice(at))
  } catch {
    return null
  }
}

/**
 * An open editor shows `doc` now, as written elsewhere. Only the part that
 * differs is replaced, so the caret stays with the words around it. Not an
 * undo step: ⌘Z takes back your typing, not the other window's. Markdown (an
 * import never opened) is read whole.
 */
export function showIn(ed: Editor, given: unknown): void {
  if (ed.isDestroyed) return
  // Stored, so perhaps with a picture inside a line of words: on a line of its own, as an editor opening it shows it.
  const doc = given && typeof given === 'object' ? liftBlocks(given as JSONContent, ed.schema) : given
  try {
    if (typeof doc === 'string') throw new Error('markdown')
    const next = ed.schema.nodeFromJSON(doc ?? { type: 'doc', content: [] })
    const now = ed.state.doc
    const start = now.content.findDiffStart(next.content)
    if (start !== null) {
      let { a, b } = now.content.findDiffEnd(next.content) ?? { a: now.content.size, b: next.content.size }
      const overlap = start - Math.min(a, b)
      if (overlap > 0) {
        a += overlap
        b += overlap
      }
      ed.view.dispatch(ed.state.tr.replace(start, a, next.slice(start, b)).setMeta('addToHistory', false).setMeta('preventUpdate', true))
    }
  } catch {
    ed.chain().setMeta('addToHistory', false)
      .setContent((doc ?? '') as JSONContent | string, { emitUpdate: false, ...(typeof doc === 'string' ? { contentType: 'markdown' as const } : {}) })
      .run()
  }
}

/**
 * A note read again from the book for its page's `reread` (below): `then` with what is stored, or, if the read
 * fails, with null (the page then shows the words it had), the failure said with its own reason.
 */
export const readAgain = <T>(read: Promise<T>, then: (found: T | null) => void): Promise<void> =>
  read.then(then, (error: unknown) => (drawing(false), toast(`The note could not be read again: ${whyFailed(error)}`, undefined, 'error'), then(null)))

/**
 * The notices' clock (ui.tsx) waits while a note is opened again from the book, so the notice of what changed it
 * (and its Undo) is still there once it is drawn; the next editor on the page (haligtree-editor.tsx `tell`) lets it go on.
 */
const drawing = (on: boolean): boolean => window.dispatchEvent(new CustomEvent('haligtree:note-drawing', { detail: on }))

/**
 * A note open on a page, opened again from the book (`reread`, the one loader first) when the book puts its words in
 * whole: two notes joined, and that taken back (Change `whole`). Patched into the open editor instead, a join of two
 * 135,000-word notes held the window for 38 s (16 Nov); and an editor that saves without looking (a question's page)
 * would have written its old words back over the join. `useSameWords` takes it for every editor saved through it.
 */
export function useWhole(id: string | undefined, reread: ((id: string) => void) | undefined): void {
  const again = useRef(reread)
  again.current = reread
  useEffect(() => {
    if (!id) return
    // `named`, not `what`: a plain write told in the same moment makes `what` null, and the whole is still told beside it.
    return window.api.captures.onChange((_what, named) => {
      if (!again.current || !named.some((one) => one.id === id && one.whole)) return
      drawing(true)
      again.current(id)
    })
  }, [id])
}

/**
 * One editor saving without ever writing over someone else's words: a note's, a day's page, a week's or month's, a
 * task's description (`table`, src/main/saved-words.ts). Every editor of writing saves through this, and follows
 * changes made elsewhere through it: the one way (docs/adr/0008-every-save-says-what-it-last-saw.md).
 *
 * Each save says which body it was made from; the main process writes it
 * only if that is still what is stored. When it is not (the note open in the
 * other window too, a capture merged into it, a tag renamed), your addition
 * is folded into what is there now, or, when it cannot be, your version is
 * kept in the note's history and the editor shows what is there now, with a
 * Restore. And a note open with nothing waiting to save follows changes made
 * elsewhere, so the next keystroke builds on them rather than on old words.
 *
 * `reread`: how the page holding the editor opens the note again from the book, the one loader first, for words
 * the book put in whole (two notes joined, and that taken back: Change `whole`). Patched into this editor instead,
 * a join of two 135,000-word notes held the window for 38 s (16 Nov). Without it, those are patched in as any change is.
 */
export function useSameWords(table: WordsTable, id: string | undefined, loaded: unknown, /** `words` and `base` as they are kept (`encoder` above); `markdown` is a capture's copy, when it goes with its words. */ send: (id: string, words: Uint8Array, base: Uint8Array, markdown?: string) => Promise<Answer>, reread?: (id: string) => void): {
  ready: (editor: Editor) => void
  /** `editor` is the one the words came from, never left out: the words are its note's, whichever is open now. */
  save: (body: JSONContent, editor: Editor) => void
} {
  // The note each editor was built on, one at a time: a change that arrives
  // late from one already closed still goes to that note, from its own base.
  // `sent` is its words as last saved or shown; anything else is typing still to save.
  // `baseText` is `base` written out, and `baseKept` that as bytes, each kept once made: a save that lands
  // leaves its own behind as the next one's base, so only a note's first save writes its base out.
  // `long` says its last save was of a long note (LONG); `farewell` is such a note's Markdown as its editor went,
  // for a save still on its way then.
  type Note = { id: string; base: unknown; baseText?: string; baseKept?: Uint8Array; sent: Words; editor: Editor; long?: boolean; farewell?: string }
  const open = useRef<Note | null>(null)
  const seen = useRef<Note[]>([])
  const queue = useRef<{ note: Note; body: JSONContent; words: Words }[]>([])
  const rebase = (note: Note, base: unknown): void => {
    note.base = base
    note.baseText = undefined
    note.baseKept = undefined
  }
  const running = useRef(false)

  // A capture's Markdown copy (kept beside the backups). An ordinary note's goes with its words, as it always
  // has. A long note's (LONG) is made apart from its saves, where it held the window 100 ms each time: once the
  // note has rested, or at once when its editor goes, and sent under the number its save was answered with.
  // Main takes it only while those are still the last words saved. Only an editor ever writes one: a page on its
  // way out hands its copies over before it goes (`pageGoing`), and one still owed when the app dies is written
  // by the first editor on a page after the next launch (lib/owed-copies.ts).
  const copied = (editor: Editor): string | undefined => ((editor.storage as { markdown?: unknown }).markdown ? toMarkdown(editor) : undefined)
  const copies = useRef(new Map<Note, { copy: number; timer: ReturnType<typeof setTimeout> }>())
  const settle = (note: Note): number | undefined => {
    const owed = copies.current.get(note)
    clearTimeout(owed?.timer)
    copies.current.delete(note)
    return owed?.copy
  }
  const copyNow = (note: Note, markdown = note.editor.isDestroyed ? undefined : copied(note.editor)): void => {
    const copy = settle(note)
    if (copy === undefined || markdown === undefined) return
    if (pageGoing) sayNow(note.id, { markdown, copy })
    else void window.api.captures.save(note.id, { markdown, copy })
  }
  const owe = (note: Note, copy: number): void => {
    settle(note)
    copies.current.set(note, { copy, timer: setTimeout(() => copyNow(note), COPY_REST_MS) })
    // Its editor went while the save was on its way: the copy made as it went is sent now.
    if (note.farewell !== undefined) copyNow(note, note.farewell)
    note.farewell = undefined
  }
  /** An editor is going (another note opened, its window closed): what is owed for its note is made while it can be. */
  const leaving = (editor: Editor): void => {
    const note = seen.current.find((one) => one.editor === editor)
    if (!note) return
    tellTyped(table, note.id, takeTyped(editor, true))
    if (copies.current.has(note)) copyNow(note, copied(editor))
    else if (note.long && (running.current || queue.current.some((one) => one.note === note))) note.farewell = copied(editor)
  }
  // The window is closing, or this editor's owner is: the same for every copy still owed.
  useEffect(() => {
    const all = (): void => {
      for (const note of [...copies.current.keys()]) copyNow(note)
      const now = open.current
      if (now && !now.editor.isDestroyed) tellTyped(table, now.id, takeTyped(now.editor, true))
    }
    window.addEventListener('pagehide', all)
    return () => {
      window.removeEventListener('pagehide', all)
      all()
    }
  }, [])
  const latest = useRef(send)
  latest.current = send
  const again = useRef(reread)
  again.current = reread
  useWhole(id, reread)
  const read = useRef({ id, loaded })
  read.current = { id, loaded }

  // The editor shows `doc` from now on, which its saves then start from.
  const show = (note: Note, doc: unknown): void => {
    rebase(note, doc)
    if (note.editor.isDestroyed) return
    showIn(note.editor, doc)
    note.sent = wordsOf(note.editor, doc)
  }

  const once = async (note: Note, body: JSONContent, words: Words): Promise<void> => {
    const text = JSON.stringify(body)
    const kept = encoder.encode(text)
    const from = (note.baseKept ??= encoder.encode((note.baseText ??= JSON.stringify(note.base ?? null))))
    note.long = text.length > LONG
    // The copy goes with an ordinary note's words; and with a long note's too once the page is going, when there
    // will be no rest to make it after.
    const markdown = table === 'captures' && (!note.long || pageGoing) && !note.editor.isDestroyed ? copied(note.editor) : undefined
    const answer = (pageGoing && table === 'captures'
      ? sayNow(note.id, { words: kept, wordsBase: from, markdown })
      : await latest.current(note.id, kept, from, markdown)) as { conflict?: boolean; body?: unknown; copy?: number; stored?: unknown } | undefined
    if (!answer?.conflict) {
      // Kept as something else than was sent: a day's page with no words is not kept at all (main/notes.ts), and its
      // saves start from that. Taken as these words, the page's next change found no page where they should be,
      // read that as written elsewhere, and put the empty page back over a "/" just typed, its menu with it (the
      // owner, 18 Dec, rec-slash-18dec.mov).
      if (answer && typeof answer === 'object' && 'stored' in answer) {
        rebase(note, answer.stored)
        note.sent = words
        if (markdown !== undefined) settle(note)
        return
      }
      rebase(note, body)
      note.baseText = text
      note.baseKept = kept
      note.sent = words
      // Saved with its copy: nothing is owed for an earlier save of it any more.
      if (markdown !== undefined) settle(note)
      if (answer?.copy !== undefined) owe(note, answer.copy)
      return
    }
    // Changed elsewhere first. Read the editor now: it holds any typing since.
    const mine = note.editor.isDestroyed ? body : note.editor.getJSON()
    const theirs = answer.body
    const merged = foldIn(note.base, mine, theirs)
    queue.current = queue.current.filter((one) => one.note !== note)
    if (merged) {
      // Shown at once, and saved over what is there now.
      show(note, merged)
      rebase(note, theirs)
      queue.current.unshift({ note, body: merged as JSONContent, words: wordsOf(note.editor, merged) })
      return
    }
    // Shown at once, before anything more is typed over the old words.
    show(note, theirs)
    const version = await notes.keep(table, note.id, mine)
    toast(`${table === 'day' || table === 'period' ? 'This page' : table === 'tasks' ? 'This description' : 'This note'} changed elsewhere; your words are saved in its history`, undefined, 'warning', {
      label: 'Restore',
      key: 'R',
      run: () => void notes.restore(table, note.id, version)
    })
  }

  // A save that fails keeps its words here and tries again, sooner at first,
  // while one line for the whole window says so (save-trouble.tsx). Nothing
  // typed is ever dropped because the database said no once.
  const who = useRef(Symbol('editor'))
  const tries = useRef(0)
  const retry = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pump = async (): Promise<void> => {
    if (running.current) return
    running.current = true
    clearTimeout(retry.current)
    try {
      for (let next = queue.current.shift(); next; next = queue.current.shift()) {
        try {
          await once(next.note, next.body, next.words)
        } catch (error) {
          // Back at the front, unless newer words of the same note are already waiting.
          if (!queue.current.some((one) => one.note === next?.note)) queue.current.unshift(next)
          tries.current++
          saveFailed(who.current, error)
          retry.current = setTimeout(() => void pump(), retryIn(tries.current))
          return
        }
        if (tries.current && !queue.current.length) {
          tries.current = 0
          saveLanded(who.current)
        }
      }
    } finally {
      running.current = false
    }
  }
  // Back online or back to the window: words still waiting try again at once.
  useEffect(() => {
    const now = (): void => void (tries.current && queue.current.length && pump())
    window.addEventListener('online', now)
    window.addEventListener('focus', now)
    return () => {
      window.removeEventListener('online', now)
      window.removeEventListener('focus', now)
    }
  })

  // Something else wrote: with nothing of yours waiting, show what is there now.
  useEffect(() => {
    if (!id) return
    return window.api.captures.onChange(async (what, named) => {
      const note = open.current
      // Another note's write (named) is none of this one's: nothing is read or compared for it.
      if (!note || (what && !what.some((one) => one.id === note.id))) return
      // Put in whole by the book: opened again from there by its page (`useWhole`, below), never patched in here.
      if (again.current && named.some((one) => one.id === note.id && one.whole)) return
      const idle = (): boolean => note === open.current && !note.editor.isDestroyed && !running.current && !queue.current.length && sameWords(wordsOf(note.editor, null), note.sent)
      if (!idle()) return
      // Asked of the book where the words lie, "still these?": they are read back (a long note's 4 MB, rebuilt on
      // both sides, after every save of it) only when they are no longer the ones this editor holds.
      const held = (note.baseKept ??= encoder.encode((note.baseText ??= JSON.stringify(note.base ?? null))))
      if (await notes.still(table, note.id, held)) return
      const now = await notes.body(table, note.id)
      if (!idle() || JSON.stringify(now ?? null) === (note.baseText ??= JSON.stringify(note.base ?? null))) return
      show(note, now)
    })
  }, [id, table])

  // The page's words read again, different from what the editor was built on, with nothing of yours waiting: the
  // editor shows them and saves from them. A page opened again starts on what its read last said (lib/haligtree.ts
  // useLive), and a save still landing as it was left (the editor's last words go as it closes) is not in that:
  // typed on, the week's box saved from words that were no longer stored and said "This page changed elsewhere"
  // over the person's own typing, with the words they wrote last missing from the box (the owner, 17 Dec).
  useEffect(() => {
    const note = open.current
    if (!note || note.id !== id || note.editor.isDestroyed) return
    if (JSON.stringify(loaded ?? null) === (note.baseText ??= JSON.stringify(note.base ?? null))) return
    if (running.current || queue.current.length || !sameWords(wordsOf(note.editor, null), note.sent)) return
    show(note, loaded)
  }, [id, loaded]) // eslint-disable-line react-hooks/exhaustive-deps

  return {
    // The editor is built from what was read, so that is what its saves start from.
    ready: (editor) => {
      const { id: at, loaded: body } = read.current
      open.current = at ? { id: at, base: body, sent: wordsOf(editor, body), editor } : null
      if (at) madeFor.set(editor, at)
      if (open.current) seen.current = [open.current, ...seen.current.slice(0, 4)]
      if (open.current) editor.on('destroy', () => leaving(editor))
      // The editor's own shape of the words is not an edit: a step that changed nothing itself, followed by the line it
      // puts after a closing list or picture (trailingNode), leaves what was sent as what the page holds. Left as sent,
      // a note ending in a list was never "idle", so the same note in the other pane never followed what was typed here.
      const note = open.current
      if (note) editor.on('transaction', ({ transaction, appendedTransactions }) => {
        if (!transaction.docChanged && appendedTransactions.some((one) => one.docChanged) && 'doc' in note.sent && note.sent.doc.eq(transaction.before)) note.sent = { doc: editor.state.doc }
      })
      // An editor is on the page: copies still owed from the app's last run can be written now.
      writeOwedCopies()
    },
    save: (body, editor) => {
      const note = seen.current.find((one) => one.editor === editor)
      if (!note) return
      // The words it already holds, with nothing else on the way: nothing to
      // save. An editor reports a note it has only opened (its own spelling of
      // the same words), and that is not an edit.
      const words = wordsOf(editor, body)
      if (!running.current && !queue.current.some((one) => one.note === note) && sameWords(words, note.sent)) return
      // Only the newest words of a note need sending: older ones waiting are dropped.
      queue.current = [...queue.current.filter((one) => one.note !== note), { note, body, words }]
      // The words typed since, told before the save that carries them, so what that save has read again counts them.
      tellTyped(table, note.id, takeTyped(note.editor))
      // What this window read of it before is old now: Back reads it again.
      forget(note.id)
      void pump()
    }
  }
}
