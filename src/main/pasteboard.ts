import { clipboard, ClipboardItem, ipcMain } from 'electron'

/**
 * The clipboard the app copies to and pastes from. On a person's Mac it is the Mac's own (Electron's clipboard).
 * Under a test run (HALIGTREE_QA_AWAY) it is a stand-in kept in memory, so a probe never reads or overwrites what
 * the person at the Mac copied (15 Nov 2026: every merge check emptied it, and two test lanes raced through it).
 * Every copy and paste in main goes through here, and under a test run so does every one a page makes (the
 * preload's bridge, standInClipboard): one stand-in, read and filled by probes as globalThis.qaPasteboard
 * (qa/pasteboard.mjs).
 */
export type Pasteboard = Pick<Electron.Clipboard, 'clear' | 'has' | 'read' | 'readText' | 'write' | 'writeText'>

/** One copy as it crosses to a page and back: each kind's bytes, by its type. */
export type Carried = Record<string, Uint8Array>

/** What a test run's clipboard holds: the last copy only, as on the Mac. */
let held: Carried[] = []

const words = new TextEncoder()

/** One copy's kinds as bytes (a bookmark, the one kind Electron hands back as an object, as its address). */
async function carry(item: Electron.ClipboardItem): Promise<Carried> {
  const kinds: Carried = {}
  for (const type of item.types) {
    const one = await item.getType(type)
    kinds[type] = one instanceof Blob ? new Uint8Array(await one.arrayBuffer()) : words.encode(one.url)
  }
  return kinds
}

const item = (kinds: Carried): Electron.ClipboardItem => new ClipboardItem(Object.fromEntries(Object.entries(kinds).map(([type, bytes]) => [type, new Blob([new Uint8Array(bytes)], { type })])))

const standIn: Pasteboard = {
  clear: () => void (held = []),
  has: async (type) => held.some((kinds) => type in kinds),
  read: async () => held.map(item),
  readText: async () => new TextDecoder().decode(held.find((kinds) => kinds['text/plain'])?.['text/plain'] ?? new Uint8Array()),
  write: async (items) => void (held = await Promise.all(items.map(carry))),
  writeText: async (text) => void (held = [{ 'text/plain': words.encode(text) }])
}

/** Who hears what the app itself puts on the clipboard (collect.ts: a copy made inside Haligtree is not collected). */
const written: ((items: Electron.ClipboardItem[]) => void)[] = []
export const whenWritten = (listen: (items: Electron.ClipboardItem[]) => void): void => void written.push(listen)

const board = process.env.HALIGTREE_QA_AWAY ? standIn : clipboard
export const pasteboard: Pasteboard = {
  clear: () => board.clear(),
  has: (type) => board.has(type),
  read: () => board.read(),
  readText: () => board.readText(),
  write: (items) => (written.forEach((listen) => listen(items)), board.write(items)),
  writeText: (text) => (written.forEach((listen) => listen([new ClipboardItem({ 'text/plain': text })])), board.writeText(text))
}

if (process.env.HALIGTREE_QA_AWAY) {
  // A probe's own copies stand for another app's, so they are not said as the app's (whenWritten).
  ;(globalThis as { qaPasteboard?: Pasteboard }).qaPasteboard = board
  // The pages' side of the same stand-in (preload standInClipboard): what a page copies, and what it reads to paste.
  ipcMain.handle('qa:pasteboard-write', (_event, items: Carried[]) => void (held = items))
  ipcMain.handle('qa:pasteboard-read', () => held)
}
