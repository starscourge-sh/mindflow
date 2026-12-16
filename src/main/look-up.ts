// Mac only: built on Apple's Visual Look Up (native/lookup.swift, macOS 14 and later). On Linux this feature is simply absent; no equivalent is built (the owner, 8 Dec).
import { existsSync } from 'node:fs'
import { release } from 'node:os'
import { join } from 'node:path'
import { BrowserWindow, ipcMain, type WebContents } from 'electron'
import lookupFile from '../../resources/lookup.node?asset&asarUnpack'
import { inWindow, type Measured } from './look-up-place'
import { assetsDir } from './pictures'
import { assetElsewhere } from './sandbox'

/**
 * Apple's Look Up on a picture in a note (the owner, 16 Dec: "add the look up badge to pictures"), as Photos and Quick Look
 * have it: while a picture is picked, Apple's own badge sits on it when Apple finds something to look up (a painting, a
 * plant, a pet, a landmark, a book), and clicking it opens Apple's own panel. "Look Up" in the picture's right-click menu
 * opens the same panel at once. The picture's file is read by VisionKit on this Mac; nothing of ours goes anywhere.
 * The page says where the picture is (lib/picture-look-up.ts) and keeps saying it as the note scrolls or the picture
 * changes size; the native view follows, and goes when the picture is no longer picked or in sight.
 *
 *   'found'        Apple found something: its badge is on the picture (and its panel open, when asked from the menu)
 *   'nothing'      Apple found nothing to look up: nothing is shown
 *   'hidden'       the picture is not in sight
 *   'unavailable'  not a Mac with macOS 14, or the picture is not one kept in the book
 *
 * A test run never reads a picture with Apple nor lays a view in its windows: each ask is kept in `lookUpAsked`
 * (the file and the place it would have used) for the probe to read, and answered 'found'.
 */
type Answer = 'found' | 'nothing' | 'hidden' | 'unavailable'
type Native = {
  listen: (told: (answer: { id: number; found: boolean }) => void) => void
  show: (handle: Buffer, path: string, id: number, x: number, y: number, w: number, h: number, cx: number, cy: number, cw: number, ch: number, open: boolean) => void
  move: (x: number, y: number, w: number, h: number, cx: number, cy: number, cw: number, ch: number) => void
  hide: () => void
}

const STORED = /^(?:haligtree|mindflow):\/\/assets\/([a-f0-9]{64}\.[a-z0-9]+)$/
const waiting = new Map<number, (found: boolean) => void>()
let asks = 0
/** The page whose picture is on show: only it may move or hide the view. */
let showing: WebContents | null = null
let native: Native | null | undefined

/** The native side, loaded the first time it is asked for; null where there is none (Linux, a Mac before macOS 14). */
function loaded(): Native | null {
  if (native !== undefined) return native
  native = null
  // Darwin 23 is macOS 14, the first with Visual Look Up's overlay view.
  if (process.platform !== 'darwin' || Number(release().split('.')[0]) < 23) return null
  try {
    const module = { exports: {} as Native }
    process.dlopen(module, lookupFile)
    module.exports.listen(({ id, found }) => {
      waiting.get(id)?.(found)
      waiting.delete(id)
    })
    native = module.exports
  } catch (error) {
    console.error('Look Up on pictures could not be loaded', error)
  }
  return native
}

const QA = !!process.env.HALIGTREE_QA_AWAY
const asked: unknown[] = []
if (QA) Object.assign(globalThis, { lookUpAsked: asked })

function fileOf(src: string): string | null {
  const name = STORED.exec(src)?.[1]
  if (!name) return null
  const file = join(assetsDir(), name)
  return existsSync(file) ? file : assetElsewhere(name)
}

function hide(from: WebContents): void {
  if (showing !== from) return
  showing = null
  if (QA) return void asked.push({ hide: true })
  native?.hide()
}

export function registerLookUp(): void {
  ipcMain.handle('haligtree:picture:lookup', async (event, src: unknown, measured: Measured, open: unknown): Promise<Answer> => {
    const file = fileOf(String(src ?? ''))
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!file || !win || (!QA && !loaded())) return 'unavailable'
    const place = inWindow(measured, event.sender.getZoomFactor())
    if (!place) return (hide(event.sender), 'hidden')
    showing = event.sender
    event.sender.once('destroyed', () => hide(event.sender))
    if (QA) return (asked.push({ file, ...place, open: !!open }), 'found')
    const id = ++asks
    const found = new Promise<boolean>((resolve) => waiting.set(id, resolve))
    const { picture, clip } = place
    native!.show(win.getNativeWindowHandle(), file, id, picture.x, picture.y, picture.width, picture.height, clip.x, clip.y, clip.width, clip.height, !!open)
    return (await found) ? 'found' : 'nothing'
  })
  ipcMain.handle('haligtree:picture:lookup:move', (event, measured: Measured) => {
    if (showing !== event.sender) return
    const place = inWindow(measured, event.sender.getZoomFactor())
    if (QA) return void asked.push({ moved: place })
    // Out of sight: an empty place, and the view stays hidden until the picture is back.
    const { picture, clip } = place ?? { picture: { x: 0, y: 0, width: 0, height: 0 }, clip: { x: 0, y: 0, width: 0, height: 0 } }
    native?.move(picture.x, picture.y, picture.width, picture.height, clip.x, clip.y, clip.width, clip.height)
  })
  ipcMain.handle('haligtree:picture:lookup:hide', (event) => hide(event.sender))
}
