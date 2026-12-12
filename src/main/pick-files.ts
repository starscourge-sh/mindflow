import { BrowserWindow, dialog, ipcMain } from 'electron'
import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { filtersFor, kindOf } from './pick-kinds'

/** What a window asks to pick: `accept` as a web page says it (`image/*`, `.pdf`), and the sheet's title. */
type PickAsk = { accept?: string; multiple?: boolean; title?: string }
/** A picked file, read whole, as the window makes a `File` of it. */
export type Picked = { name: string; type: string; bytes: Uint8Array }

/**
 * The one file picker for the app's windows (renderer lib/pick-files.ts): the Mac's own Open sheet, on the window that
 * asked. Through `dialog.showOpenDialog`, so main counts it as a dialog that is up (index.ts `dialogs`): quick capture
 * stays while it is open, and Haligtree is brought forward when the box asked. The browser's `<input type="file">`
 * did none of that: the box put itself away behind it, and the file picked went to a box no longer there.
 *
 * The files are read here and handed back whole: every caller wants the bytes (a picture shrunk, cropped or lifted
 * from its background, a theme file read as words, a PDF kept), and a `File` is what they already took.
 */
export function registerPickFiles(): void {
  ipcMain.handle('haligtree:files:pick', async (event, ask: PickAsk | undefined): Promise<Picked[]> => {
    const owner = BrowserWindow.fromWebContents(event.sender)
    const options: Electron.OpenDialogOptions = {
      title: typeof ask?.title === 'string' && ask.title ? ask.title : 'Choose a file',
      properties: ask?.multiple ? ['openFile', 'multiSelections'] : ['openFile'],
      filters: filtersFor(typeof ask?.accept === 'string' ? ask.accept : undefined)
    }
    const picked = await (owner ? dialog.showOpenDialog(owner, options) : dialog.showOpenDialog(options))
    if (picked.canceled) return []
    return Promise.all(picked.filePaths.map(async (path) => {
      const bytes = await readFile(path).catch((cause: NodeJS.ErrnoException) => {
        throw new Error(`${basename(path)} could not be read${cause.code === 'EACCES' || cause.code === 'EPERM' ? ': this Mac does not let Haligtree open it' : ''}`)
      })
      return { name: basename(path), type: kindOf(path), bytes: new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength) }
    }))
  })
}
