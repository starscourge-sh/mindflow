import type { Editor } from '@tiptap/core'

import { plural } from '../../../main/dates'
import { call } from './haligtree'
import { chime } from './sound'
import { refuse, toast } from '@/components/haligtree/ui'
import { saveImage } from '@/extensions/image-drop'

/**
 * Pictures from your iPhone through Continuity Camera (main/iphone.ts, Mac only): the Mac's own menu opens where the pointer is
 * ("Take Photo", "Scan Documents", "Add Sketch"), and what the phone makes arrives later, or never if it is put down. Asked
 * for by a line in a menu, answered once, and only for the one who asked: a second ask replaces the first.
 */
type Made = { what: 'picture'; payload: { mime: string; bytes: Uint8Array }[] } | { what: 'book'; payload: unknown }
let waiting: ((made: Made) => void) | null = null
if (typeof window !== 'undefined')
  window.addEventListener('haligtree:iphone', (event) => {
    const take = waiting
    waiting = null
    take?.((event as CustomEvent<Made>).detail)
  })

/** Opens the Mac's iPhone menu and holds `then` for what comes of it; false (and said) where this Mac has none. */
export async function askIphone(what: 'picture' | 'book', then: (made: Made) => void): Promise<boolean> {
  waiting = null
  if (!(await call<boolean>('iphone:ask', what))) {
    refuse('This Mac cannot bring in from an iPhone')
    return false
  }
  waiting = then
  return true
}

/** "From your iPhone": the pictures it makes go into the note, each as a picture, at the caret. Their words are read as any picture's. */
export async function fromIphone(editor: Editor): Promise<void> {
  await askIphone('picture', async (made) => {
    if (made.what !== 'picture' || editor.isDestroyed) return
    try {
      const sources = await Promise.all(made.payload.map((one, at) => saveImage(new File([one.bytes as BlobPart], `iPhone ${at + 1}.${one.mime === 'image/jpeg' ? 'jpg' : 'png'}`, { type: one.mime }))))
      editor.chain().focus().insertContent(sources.map((src) => ({ type: 'image', attrs: { src } }))).run()
      chime('noted')
      toast(sources.length === 1 ? 'Added from your iPhone' : `Added ${plural(sources.length, 'page')} from your iPhone`, () => editor.commands.undo())
    } catch (cause) {
      chime('nope')
      refuse(`Not added: ${cause instanceof Error && cause.message ? cause.message : 'the picture could not be kept'}`)
    }
  })
}
