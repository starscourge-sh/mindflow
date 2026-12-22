import { app, ipcMain, type BrowserWindow } from 'electron'
import { readFileSync } from 'fs'
import { join } from 'path'
import { writeWholeSync } from './write-whole'

/**
 * The page's colour as the windows tell it (lib/theme.ts tellSurface): the one theme every window wears. An opaque
 * window shows its own colour until its page is drawn, and at the edge a resize uncovers, so it is that. The main
 * window, a note's own window and a drawing's opened near black whatever the theme: on a light page, a dark flash.
 * Kept on disk, for the next start's first window, made before any page is there to tell it.
 */

const file = (): string => join(app.getPath('userData'), 'page-colour')
/** Never told yet: a first run opens on the Paper theme (lib/theme.ts DEFAULT_THEME), in this cream. */
const FIRST = '#f3ead7'
const HEX = /^#[0-9a-f]{6}$/i
let colour: string | null = null

export function pageColour(): string {
  if (colour) return colour
  try {
    const kept = readFileSync(file(), 'utf8').trim()
    return (colour = HEX.test(kept) ? kept : FIRST)
  } catch {
    return (colour = FIRST)
  }
}

const wearers = new Set<BrowserWindow>()
/** A window made in the page's colour follows it when the theme changes. */
export function wearsPage(win: BrowserWindow): void {
  wearers.add(win)
  win.once('closed', () => wearers.delete(win))
}

export function registerPageColour(): void {
  ipcMain.on('window:surface', (_event, _solid: unknown, page: unknown) => {
    if (typeof page !== 'string' || !HEX.test(page) || page === pageColour()) return
    colour = page
    writeWholeSync(file(), page)
    for (const win of wearers) if (!win.isDestroyed()) win.setBackgroundColor(page)
  })
}
