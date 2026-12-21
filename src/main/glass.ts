// Mac only: built on the Mac's glass window material (native/glass). On Linux this feature is simply absent; no equivalent is built (the owner, 8 Dec).
import { app, BrowserWindow, ipcMain } from 'electron'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import glassFile from '../../resources/glass.node?asset&asarUnpack'

/**
 * Real glass, Raycast's way (native/glass.mm): the Mac's own blur of the desktop under the shapes a page draws, its
 * card and round controls, and nowhere else in the window. A page tells main its shapes as they move and change
 * (`glass:shapes`); none takes the glass away (Reduce Transparency, a solid look, the card put away).
 */
let glassy: ((handle: Buffer, dark: boolean, shapes: number[][]) => void) | null | undefined
type Watch = (listen: (kind: 'began' | 'ended', windowNumber: number) => void) => void
let watcher: Watch | null = null
type Force = (listen: (windowNumber: number) => void) => void
let forcer: Force | null = null
let claimer: ((on: boolean) => void) | null = null
let stayBehind: ((handle: Buffer) => boolean) | null = null
let markFloating: ((handle: Buffer, any?: boolean) => string) | null = null
let stayPut: ((handle: Buffer) => boolean) | null = null
/** What the Mac's own spellchecker says of a word where it stands in its text (native/glass.mm `spell`). */
export type Spelt = { flagged: boolean; guesses: string[]; language: string }
type Spell = (text?: string, start?: number, length?: number) => Spelt | undefined
type Learn = (word: string, how: 'learn' | 'unlearn' | 'ignore' | 'unignore') => boolean
let speller: Spell | null = null
let learner: Learn | null = null
type InUse = (listen: (mic: boolean, camera: boolean) => void) => void
let inUse: InUse | null = null
let mirroring: (() => boolean) | null = null
let listWindows: (() => number[][]) | null = null
let readNotch: ((display: number) => number[] | undefined) | null = null
let readFront: (() => number) | null = null
let giveFront: ((pid: number) => boolean) | null = null
function load(): typeof glassy {
  if (glassy !== undefined || process.platform !== 'darwin') return glassy ?? null
  try {
    const module = { exports: {} as { glass?: typeof glassy; watchScroll?: Watch; nonActivating?: typeof stayBehind; floatingPanel?: typeof markFloating; stationary?: typeof stayPut; spell?: Spell; learn?: Learn; watchInUse?: InUse; mirrored?: () => boolean; watchForce?: Force; claimForce?: (on: boolean) => void; windows?: () => number[][]; notch?: typeof readNotch; frontApp?: typeof readFront; handFront?: typeof giveFront } }
    process.dlopen(module, glassFile)
    speller = module.exports.spell ?? null
    learner = module.exports.learn ?? null
    inUse = module.exports.watchInUse ?? null
    mirroring = module.exports.mirrored ?? null
    listWindows = module.exports.windows ?? null
    readNotch = module.exports.notch ?? null
    readFront = module.exports.frontApp ?? null
    giveFront = module.exports.handFront ?? null
    glassy = module.exports.glass ?? null
    watcher = module.exports.watchScroll ?? null
    forcer = module.exports.watchForce ?? null
    claimer = module.exports.claimForce ?? null
    stayBehind = module.exports.nonActivating ?? null
    markFloating = module.exports.floatingPanel ?? null
    stayPut = module.exports.stationary ?? null
  } catch {
    glassy = null
  }
  return glassy
}

/** The trackpad's fingers touching and lifting, from the Mac's scroll events (native/glass.mm), for swipe back. Every listener hears every window's. */
const scrollListeners: Parameters<Watch>[0][] = []
export function watchScroll(listen: Parameters<Watch>[0]): void {
  load()
  if (!watcher) return
  if (!scrollListeners.length) watcher((kind, number) => scrollListeners.forEach((one) => one(kind, number)))
  scrollListeners.push(listen)
}

/**
 * A force click (the trackpad's hard press) in a window of this app, from the Mac's pressure events (native/glass.mm):
 * Chromium tells a page nothing of it. `claimForce` says the press is on a thing a force click opens, so the Mac's
 * Look Up stays away from that one press.
 */
const forceListeners: Parameters<Force>[0][] = []
export function watchForce(listen: (windowNumber: number) => void): void {
  load()
  if (!forcer) return
  if (!forceListeners.length) forcer((number) => forceListeners.forEach((one) => one(number)))
  forceListeners.push(listen)
}
export function claimForce(on: boolean): void {
  load()
  claimer?.(on)
}

/**
 * A panel (quick capture, a sticky, a card) that takes the keys and clicks while the app you were in stays the front
 * app, as Raycast's does. Electron's `type: 'panel'` only claims it (native/glass.mm says why); this tells the Mac.
 * Whether it took, for the probes.
 */
/**
 * Kept in place when the desktop is shown (a click on the wallpaper, Show Desktop): the focus pill and the stickies
 * belong to the desktop, so the Mac leaves them where they are while it pushes every other window aside. Whether it took.
 */
export function stationary(win: BrowserWindow): boolean {
  load()
  return !!stayPut && !win.isDestroyed() && stayPut(win.getNativeWindowHandle())
}

/**
 * Mac only: a panel marked to the Mac's accessibility as a system floating window, which every window manager
 * (AeroSpace, yabai, Amethyst) leaves alone: never tiled, moved, resized, filed under a workspace, or reached by its keys
 * for moving between windows (AeroSpace's ⌥ h j k l), even after it was written in (native/glass.mm says why). `any`
 * marks a window that is not a panel too (the focus pill). The subrole the window now reports, for the probes; empty
 * where nothing was marked (not a panel, or not a Mac).
 */
export function floatingPanel(win: BrowserWindow, any = false): string {
  load()
  return (!!markFloating && !win.isDestroyed() && markFloating(win.getNativeWindowHandle(), any)) || ''
}

export function nonActivating(win: BrowserWindow): boolean {
  load()
  return !!stayBehind && !win.isDestroyed() && stayBehind(win.getNativeWindowHandle())
}

/** The Mac's spellchecker asked about the word at `start` in `text` (spell-check.ts); with nothing, woken. Null where there is no checker to ask. */
export function spell(text?: string, start?: number, length?: number): Spelt | null {
  load()
  return (text === undefined ? speller?.() : speller?.(text, start, length)) ?? null
}
/** A word into the Mac's dictionary or out of it again; or, writing nothing, let by until the app quits and no longer let by. */
export function learn(word: string, how: 'learn' | 'unlearn' | 'ignore' | 'unignore'): boolean {
  load()
  return !!learner?.(word, how)
}

/**
 * A microphone in use by an app other than Haligtree, a camera by any (in-meeting.ts): said as they are now, then on
 * every change. Only the Mac's own "in use" flags are read, on a thread of the module's own; nothing is opened, so
 * there is no permission to ask for and no prompt (native/glass.mm says how).
 */
export function watchInUse(listen: Parameters<InUse>[0]): void {
  load()
  inUse?.(listen)
}
/** Whether one screen is showing another's picture this moment (a projector, a television). */
export function mirrored(): boolean {
  load()
  return !!mirroring?.()
}

/** Mac only: a screen's notch as the Mac says it, from the screen's own left and top; null for a screen without one. */
export function notchOn(display: Electron.Display): { left: number; width: number; height: number } | null {
  load()
  const said = readNotch?.(display.id)
  return said ? { left: said[0], width: said[1], height: said[2] } : null
}
/** Mac only: the app in front now, by its process id; 0 for none, or not a Mac. */
export function frontApp(): number {
  load()
  return readFront?.() ?? 0
}
/** Mac only: the front handed to the app with this process id. Whether the Mac took the ask. */
export function handFront(pid: number): boolean {
  load()
  return !!giveFront?.(pid)
}

/** Mac only: where the ordinary windows on the screen are, every app's, read without a permission (their places only); none anywhere else. */
export function windowsNow(): { x: number; y: number; width: number; height: number }[] {
  load()
  return (listWindows?.() ?? []).map(([x, y, width, height]) => ({ x, y, width, height }))
}

/** What each window last asked for, for a probe (qa/glass.mjs). */
export const glassShapes = new Map<number, { dark: boolean; shapes: number[][] }>()

export function registerGlass(): void {
  ipcMain.on('glass:shapes', (event, dark: unknown, shapes: unknown) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win || win.isDestroyed() || !Array.isArray(shapes)) return
    // The page measures in its own pixels; the window's are those times the page's zoom (the app size, ⌘+).
    const zoom = event.sender.getZoomFactor() || 1
    const scaled = shapes
      .filter((one): one is number[] => Array.isArray(one) && (one.length === 5 || one.length === 6) && one.every((n) => Number.isFinite(n)))
      .map((one) => one.map((n) => Math.round(n * zoom * 100) / 100))
    glassShapes.set(win.id, { dark: dark === true, shapes: scaled })
    const native = load()
    native?.(win.getNativeWindowHandle(), dark === true, scaled)
    // What the glass is doing, in the data folder (glass.json): whether the Mac's blur is on, and under what, in each window.
    try {
      const said = Object.fromEntries([...glassShapes].map(([id, one]) => [BrowserWindow.fromId(id)?.webContents.getURL().replace(/^.*\?/, '?').slice(0, 80) ?? String(id), { blur: !!native && one.shapes.length > 0, ...one }]))
      writeFileSync(join(app.getPath('userData'), 'glass.json'), JSON.stringify({ nativeLoaded: !!native, at: new Date().toISOString(), windows: said }, null, 1))
    } catch {
      // A read-only data folder: the glass goes on all the same.
    }
  })
}
