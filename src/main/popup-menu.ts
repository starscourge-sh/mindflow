import { BrowserWindow, ipcMain, screen } from 'electron'
import { join } from 'node:path'
import { inOutCubic, tween } from './sticky-place'

/**
 * A sticky's menus, drawn by Haligtree rather than the Mac. The Mac's own menus
 * are see-through glass, so a sticky's words showed through its menu, words
 * over words. This is one small window, made once and kept: no frame, no Dock
 * or window-list place, over everything, taking the keys only while a menu is
 * open. It covers the screen the pointer is on (its work area) while a menu is
 * open, so the menu sits at the pointer and a line that opens more beside it
 * (All stickies) has room to, flipping at the screen's edges as the main
 * window's menus do; a click anywhere off the menu only closes it, as a Mac
 * menu's does. The page draws the app's own menu (windows/menu.tsx).
 */

/** One line of a menu, as main writes it: a line, a rule, a heading, a row of colours, an island of lines, or a line that opens more. */
export type PopupLine =
  | { separator: true }
  | { heading: string }
  | { swatches: { color: string; label: string; on: boolean; run?: () => void }[] }
  /** `on`: one of a set, ticked when it is the one in use. */
  | { label: string; keys?: string; danger?: boolean; on?: boolean; run?: () => void; submenu?: PopupLine[] }
  /** Lines that belong together, in a labelled island as the app's own menus group theirs. */
  | { island: string; rows: PopupLine[] }

/** The same lines, without what they run: what goes to the page. */
const wire = (lines: PopupLine[]): unknown[] =>
  lines.map((line) => ('swatches' in line ? { swatches: line.swatches.map(({ color, label, on }) => ({ color, label, on })) } : 'label' in line ? { label: line.label, keys: line.keys, danger: line.danger, on: line.on, submenu: line.submenu && wire(line.submenu) } : 'island' in line ? { island: line.island, rows: wire(line.rows) } : line))

/** The line at a place in the menu (a row, then a row inside it, in its island, or a colour in a row of colours). */
export function lineAt(lines: PopupLine[], path: number[]): (() => void) | undefined {
  let list = lines
  for (let step = 0; step < path.length; step++) {
    const line = list[path[step]]
    if (!line) return undefined
    if ('swatches' in line) return line.swatches[path[step + 1]]?.run
    if ('island' in line) {
      list = line.rows
      continue
    }
    if (!('label' in line)) return undefined
    if (step === path.length - 1) return line.run
    if (!line.submenu) return undefined
    list = line.submenu
  }
  return undefined
}

let win: BrowserWindow | null = null
let ready: Promise<void> = Promise.resolve()
let open: { id: number; owner: BrowserWindow; lines: PopupLine[]; done: (path: number[] | null) => void } | null = null
let count = 0
/** Told as each menu is put away, with the window it belonged to. */
const shut = new Set<(owner: BrowserWindow) => void>()
/** Whether a menu belonging to this window is open now: the pointer on it counts as on the window. */
export const menuOpenFor = (owner: BrowserWindow): boolean => open?.owner === owner
/** Hear each menu put away, with the window it belonged to. */
export const onMenuShut = (listen: (owner: BrowserWindow) => void): void => void shut.add(listen)
/** For the probes: the last menu shown, where, and how it ended. */
const qa = (globalThis as { qaPopupMenu?: Record<string, unknown> })

/**
 * A menu fades in and out, gently at both ends (the owner, 16 Dec: "right click is pop in and out"). It is the window
 * that fades: its page is taken down the moment a menu is put away, so nothing drawn inside it could be seen leaving.
 * With Motion off, or opened by a key, it is there and gone at once.
 */
const FADE = { in: 140, out: 110 }
let still: () => boolean = () => false
let fading: (() => void) | null = null
// How far in the menu is, kept here: the window's own figure read 0 as a menu was put away, so it never faded out.
let level = 0
function fade(menu: BrowserWindow, to: 0 | 1, done?: () => void): void {
  fading?.()
  fading = null
  const from = level
  let frames = 0
  if (still() || from === to) return void ((level = to), menu.setOpacity(to), done?.())
  fading = tween(to ? FADE.in : FADE.out, (t) => {
    if (menu.isDestroyed()) return false
    frames += 1
    level = from + (to - from) * inOutCubic(t)
    menu.setOpacity(level)
    return true
  }, () => {
    fading = null
    qa.qaPopupMenu = { ...qa.qaPopupMenu, [to ? 'fadedIn' : 'fadedOut']: frames }
    done?.()
  })
}

function made(load: (win: BrowserWindow, query: string) => void): BrowserWindow {
  if (win && !win.isDestroyed()) return win
  win = new BrowserWindow({
    // A panel, as a menu is: over a full-screen app too, and it can take the keys without bringing Haligtree forward.
    type: 'panel',
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    movable: false,
    fullscreenable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    hasShadow: false,
    // Takes the keys only while a menu is open.
    focusable: false,
    show: false,
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: false }
  })
  win.setAlwaysOnTop(true, 'pop-up-menu')
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
  // Clicked away from (another app, the desktop): the menu goes, choosing nothing.
  win.on('blur', () => finish(null, false))
  win.on('closed', () => {
    win = null
    finish(null, false)
  })
  // Ready once its page says it is listening for a menu, not once it has loaded: the page starts to listen after
  // its first drawing, a few milliseconds after the load ends, and a menu sent in between was dropped. The window
  // then came up over the whole screen with nothing in it and took every click: the first right-click on a sticky
  // after launch, about one time in three on a busy Mac (qa/spell-right-click.mjs, MENU_LATE).
  const page = win.webContents
  ready = new Promise((resolve) => {
    const listening = (event: Electron.IpcMainEvent): void => {
      if (event.sender !== page) return
      ipcMain.off('menu:listening', listening)
      resolve()
    }
    ipcMain.on('menu:listening', listening)
    page.once('destroyed', () => ipcMain.off('menu:listening', listening))
  })
  load(win, '?view=menu')
  qa.qaPopupMenu = { ...qa.qaPopupMenu, winId: win.id }
  return win
}

/** The menu put away, the line chosen (or none) told to whoever opened it, and the keys handed back to the sticky. */
function finish(path: number[] | null, back: boolean): void {
  if (!open) return
  const { owner, done } = open
  open = null
  if (win && !win.isDestroyed()) {
    const menu = win
    // Out of the way at once (it covers the screen): no clicks, no focus. Then it fades, and only then is put away.
    menu.setIgnoreMouseEvents(true)
    menu.setFocusable(false)
    fade(menu, 0, () => {
      if (menu.isDestroyed() || open) return
      menu.webContents.send('menu:hide')
      menu.hide()
    })
  }
  qa.qaPopupMenu = { ...qa.qaPopupMenu, open: false, picked: path, focusBack: back && !owner.isDestroyed() }
  if (back && !owner.isDestroyed()) owner.focus()
  done(path)
  if (!owner.isDestroyed()) for (const listen of shut) listen(owner)
}

/**
 * Open a menu at a point on the screen, over the window it belongs to.
 * Resolves to the place of the line chosen, or null when it was put away.
 */
export async function popupMenu(owner: BrowserWindow, at: { x: number; y: number }, lines: PopupLine[], load: (win: BrowserWindow, query: string) => void): Promise<number[] | null> {
  finish(null, false)
  const menu = made(load)
  await ready
  if (menu.isDestroyed() || owner.isDestroyed()) return null
  const id = ++count
  const area = screen.getDisplayNearestPoint(at).workArea
  return new Promise((resolve) => {
    open = { id, owner, lines, done: resolve }
    // One still fading out is taken down first, so the new menu never shows the old one's lines.
    fading?.()
    fading = null
    menu.webContents.send('menu:hide')
    level = 0
    menu.setOpacity(0)
    menu.setIgnoreMouseEvents(false)
    menu.setBounds(area)
    menu.setFocusable(true)
    menu.show()
    menu.focus()
    fade(menu, 1)
    // The menu is drawn inside this one screen's area: a point asked for past its edge (a window lying partly off the
    // screen, as a parked or half-dragged one does) is brought to the edge, or the menu opens where it cannot be
    // reached. A desk pill's menu stood 70 past the right edge and none of its rows could be pressed.
    const point = { x: Math.min(Math.max(0, Math.round(at.x - area.x)), area.width), y: Math.min(Math.max(0, Math.round(at.y - area.y)), area.height) }
    qa.qaPopupMenu = { ...qa.qaPopupMenu, open: true, id, at, area, point, picked: undefined, focusBack: undefined }
    menu.webContents.send('menu:show', { id, x: point.x, y: point.y, lines: wire(lines) })
  })
}

/** The page's answer: a line chosen (its place) or the menu put away (Esc, a click off it); or a colour tried, which leaves it open. */
export function registerPopupMenu(isStill: () => boolean = () => false): void {
  still = isStill
  // A colour shows on the note as it is picked, the menu still open for the next one: told only as the menu closed, the
  // note kept its old colour until you clicked away (the owner, 16 Dec: "why do i have to click away for the note to change color").
  ipcMain.on('menu:pick', (event, id: unknown, path: unknown) => {
    if (!open || open.id !== id || !win || event.sender !== win.webContents || !Array.isArray(path)) return
    lineAt(open.lines, path as number[])?.()
  })
  ipcMain.on('menu:done', (event, id: unknown, path: unknown) => {
    if (!open || open.id !== id || !win || event.sender !== win.webContents) return
    finish(Array.isArray(path) && path.every((n) => typeof n === 'number') ? (path as number[]) : null, true)
  })
}
