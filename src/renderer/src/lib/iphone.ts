import type { Editor } from '@tiptap/core'
import type { Transaction } from '@tiptap/pm/state'
import { closeHistory } from '@tiptap/pm/history'

import { plural } from '../../../main/dates'
import { call } from './haligtree'
import { chime } from './sound'
import { undoIn } from './undo-in'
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

/** Opens the Mac's iPhone menu and holds `then` for what comes of it; false (and said, with its real cause) where it cannot. */
export async function askIphone(what: 'picture' | 'book', then: (made: Made) => void): Promise<boolean> {
  waiting = null
  // A failed ask said nothing at all: the window's error log held "No handler registered for 'haligtree:iphone:ask'"
  // (11 Dec, a window newer than the app behind it) while the person saw the line do nothing.
  const asked = await call<boolean>('iphone:ask', what).catch((cause: unknown) => (cause instanceof Error ? cause : new Error(String(cause))))
  if (asked instanceof Error) {
    refuse(`The iPhone could not be asked: ${asked.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')}`, 'error')
    return false
  }
  if (!asked) {
    refuse('This Mac cannot bring in from an iPhone')
    return false
  }
  waiting = then
  return true
}

/** Stops keeping the last ask's place: a second ask replaces the first. */
let unfollow: (() => void) | null = null

/**
 * "From your iPhone": the pictures it makes go into the note, each as a picture, at `at` (after the block whose menu it
 * was chosen from; the caret's place when not given). Their words are read as any picture's. The place is kept true while
 * the phone takes them, as the note can change meanwhile. Put in at the caret from a block's menu, they took the place
 * of the block itself, which the grip had picked (12 Dec).
 */
export async function fromIphone(editor: Editor, at?: number): Promise<void> {
  unfollow?.()
  let place = at ?? editor.state.selection.to
  const follow = ({ transaction }: { transaction: Transaction }): void => void (place = transaction.mapping.map(place))
  editor.on('transaction', follow)
  const stop = (): void => {
    editor.off('transaction', follow)
    if (unfollow === stop) unfollow = null
  }
  unfollow = stop
  const asked = await askIphone('picture', async (made) => {
    if (made.what !== 'picture' || editor.isDestroyed) return stop()
    try {
      const sources = await Promise.all(made.payload.map((one, index) => saveImage(new File([one.bytes as BlobPart], `iPhone ${index + 1}.${one.mime === 'image/jpeg' ? 'jpg' : 'png'}`, { type: one.mime }))))
      stop()
      // Its own step of ⌘Z, never joined to what was done just before: ⌘Z after changes to it takes back those changes,
      // one at a time, and only then the picture (picture-looks.ts setLook).
      editor.chain().focus().command(({ tr }) => (closeHistory(tr), true)).insertContentAt(Math.min(place, editor.state.doc.content.size), sources.map((src) => ({ type: 'image', attrs: { src } }))).run()
      chime('noted')
      toast(sources.length === 1 ? 'Added from your iPhone' : `Added ${plural(sources.length, 'page')} from your iPhone`, undoIn(editor, () => void editor.commands.undo()))
    } catch (cause) {
      stop()
      refuse(`Not added: ${cause instanceof Error && cause.message ? cause.message : 'the picture could not be kept'}`)
    }
  })
  if (!asked) stop()
}
