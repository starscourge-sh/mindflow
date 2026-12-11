import { readFile, rm } from 'node:fs/promises'
import { BrowserWindow, ipcMain, type WebContents } from 'electron'
import { fromBarcode } from './cite'
import { askPhone, whenPhoned } from './services'

/**
 * Pictures from your iPhone through Continuity Camera (items 68 and 62, Mac only): the Mac's own menu ("Take Photo",
 * "Scan Documents", "Add Sketch") is popped where the pointer is (native/services.mm), the phone's camera opens, and what
 * it makes comes back as picture files. Each goes where the person asked for it, and only there:
 *   'picture'  into the note they right-clicked in, as a picture its words are read from by Live Text as any picture's
 *   'book'     a photo of a book's barcode, read by Vision, the book looked up by its ISBN (cite.ts fromBarcode)
 * The files are in the temporary folder and are deleted once read. Linux has no such thing: the line is not offered there.
 */
type Asked = { what: 'picture' | 'book'; to: WebContents | undefined }
let asked: Asked | null = null

const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' }

export function registerIphone(): void {
  whenPhoned(async (paths) => {
    // Chosen from the Services menu rather than from a line of ours: into the note in front, if there is one.
    const now: Asked = asked ?? { what: 'picture', to: (BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0])?.webContents }
    asked = null
    try {
      if (!now.to || now.to.isDestroyed()) return
      if (now.what === 'book') return void now.to.send('iphone:made', 'book', await fromBarcode(paths[0]))
      const pictures = await Promise.all(paths.map(async (path) => ({ mime: MIME[path.split('.').pop()?.toLowerCase() ?? ''] ?? 'image/png', bytes: new Uint8Array(await readFile(path)) })))
      now.to.send('iphone:made', 'picture', pictures)
    } finally {
      await Promise.all(paths.map((path) => rm(path, { force: true })))
    }
  })
  // True when the Mac's menu was asked for: the pictures come later, or never if the phone is put down.
  ipcMain.handle('haligtree:iphone:ask', (event, what: unknown) => {
    if (what !== 'picture' && what !== 'book') return false
    if (!askPhone()) return false
    asked = { what, to: event.sender }
    return true
  })
}
