import { useEffect, useRef } from 'react'
import type { Editor } from '@tiptap/core'
import { renameHere, toast } from '@/components/haligtree/ui'
import { chime } from '@/lib/sound'
import { call } from '@/lib/haligtree'
import { noteOf } from '@/lib/same-words'
import { quoted } from '../../../main/clip'
import { soundFile, soundName, unnamedSound } from '../../../main/sound-words'

/**
 * A recording's one name, wherever it is changed: in its note, in Files, by what was said (lib/transcribe.ts). An open
 * note takes it through its own editor, so ⌘Z there puts it back and nothing being typed is written over; every other
 * use of it, and Files, is written by main (main/sounds.ts).
 */

/** The recordings drawn in this window, each with its editor. */
const shown = new Map<object, { editor: Editor; src: string }>()
/** The editors here that hold a recording and can be written in; the one asked for first. */
export const editorsWith = (src: string, first?: Editor | null): Editor[] => {
  const all = new Set([...shown.values()].filter((one) => one.src === src && !one.editor.isDestroyed && one.editor.isEditable).map((one) => one.editor))
  return first && all.delete(first) ? [first, ...all] : [...all]
}

const nameIn = (editor: Editor, src: string): string | null => {
  let name: string | null = null
  editor.state.doc.descendants((node) => {
    if (name === null && node.type.name === 'attachment' && node.attrs.src === src) name = String(node.attrs.name ?? '')
    return name === null
  })
  return name
}
const setIn = (editor: Editor, src: string, name: string, step: boolean): void => {
  const tr = editor.state.tr
  editor.state.doc.descendants((node, pos) => void (node.type.name === 'attachment' && node.attrs.src === src && node.attrs.name !== name && tr.setNodeAttribute(pos, 'name', name)))
  if (tr.docChanged) editor.view.dispatch(step ? tr : tr.setMeta('addToHistory', false))
}
/** Every use of it but the ones written here: the other editors in this window, then main for the rest. */
const carry = (src: string, name: string): Promise<string | null> => {
  const here = editorsWith(src)
  for (const one of here) setIn(one, src, name, false)
  return call<string | null>('sounds:name', src, name, here.map(noteOf).filter(Boolean))
}

/** Its name as a note open here has it, or null where none does. */
export const nameHere = (src: string): string | null => {
  const [editor] = editorsWith(src)
  return editor ? nameIn(editor, src) : null
}

/** Called `title` everywhere. Gives back its way back, or null when nothing changed. */
export async function nameRecording(src: string, title: string, editor?: Editor | null): Promise<(() => Promise<unknown>) | null> {
  const [own] = editorsWith(src, editor)
  const had = own ? nameIn(own, src) : null
  if (own && had !== null) setIn(own, src, soundFile(title, had, src), true)
  const before = await carry(src, own && had !== null ? soundFile(title, had, src) : title)
  const was = had ?? before
  if (was === null || soundFile(title, was, src) === was) return null
  // One that had no name at all goes back to the plain “Voice note”.
  return () => nameRecording(src, was || 'Voice note')
}

/** “Rename…”: a field over its name where it shows (`at`); emptied, it goes back to being a plain voice note's. */
export async function renameRecording(src: string, name: string, at?: Element | null, editor?: Editor | null): Promise<void> {
  const title = soundName(name)
  const to = await renameHere(title, 'New name', at)
  if (editor && !editor.isDestroyed) editor.commands.focus()
  if (!to || to === title) return
  const undo = await nameRecording(src, to, editor)
  if (undo) toast(`Renamed ${quoted(to, 60)}`, () => void undo().then(() => chime('undo')))
}

/** Its block is drawn in this editor: it is one of the places `editorsWith` finds. A name changed in it, ⌘Z too, is carried to its other uses. */
export function useRecording(editor: Editor, src: string, name: string): void {
  useEffect(() => {
    const key = {}
    shown.set(key, { editor, src })
    return () => void shown.delete(key)
  }, [editor, src])
  const last = useRef({ src, name })
  useEffect(() => {
    const was = last.current
    last.current = { src, name }
    if (was.src === src && was.name !== name && editor.isEditable) void carry(src, name)
  }, [src, name]) // eslint-disable-line react-hooks/exhaustive-deps
}

export { soundName, unnamedSound }
