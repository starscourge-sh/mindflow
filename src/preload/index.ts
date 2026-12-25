import type { GemAsk } from '../main/daily-gem'
import type { Stopped } from '../main/kept-things'
import type { NotchState, RingWords } from '../main/goal-glance'
import type { TimerPlace } from '../main/timer-place'
import { contextBridge, ipcRenderer, webFrame, webUtils } from 'electron'
import { channels } from './hear'
import { heardOf, hears, toldMore, toldNone, type Kinds, type Told } from './told'
import type { Frost, LinkMetadata, LookPicture } from './index.d'
import type { Capture, CaptureMeta, CapturePatch, Change, SaveResult } from '../main/captures'
import type { Moment } from '../main/celebrate'
import type { Slept } from '../main/session-log'
import type { PictureLines } from '../main/picture-words'
import { standInClipboard } from './stand-in-clipboard'
import { sayOwnCopies } from './say-own-copies'
import { encodeWebP, isShot, smaller, TURNS } from '../main/webp-encode'

// A test run's pages copy to and paste from main's stand-in, never the Mac's clipboard (main/pasteboard.ts).
if (process.env.HALIGTREE_QA_AWAY)
  contextBridge.executeInMainWorld({
    func: standInClipboard,
    args: [{ write: (items: Record<string, Uint8Array>[]) => ipcRenderer.invoke('qa:pasteboard-write', items), read: () => ipcRenderer.invoke('qa:pasteboard-read') }]
  })
// After the stand-in, so its writes are the ones said: what a page copies is the app's own, never collected again.
contextBridge.executeInMainWorld({ func: sayOwnCopies, args: [(said: string) => ipcRenderer.send('collect:ours', said)] })

// Every live view listens for changes; one IPC listener tells them all,
// rather than one each past Node's limit of ten.
// Each says which kinds of note it shows; none means everything.
// Every channel a page listens to goes through one listener on the wire
// (hear.ts), so many parts of a page hearing "shown" and "put away" at once
// (each looping picture, the beam, the glide, the box's notices) never pile
// up on IpcRenderer itself.
const heard = channels(ipcRenderer)
/** Where the focus pill hangs over this window (main's tellPillGap), kept from the page's first moment: told before the tab row is made, it is not lost. */
type PillGap = { left: number; top: number; right: number; bottom: number } | null
let pillGap: PillGap = null
heard.on('pill:gap', (_event, gap: PillGap) => void (pillGap = gap))

/** A listener: `what` is null for anything, else the notes named; `named` is every note named, even when `what` is null. */
type Listen = (what: Change[] | null, named: Change[]) => void
const changes = new Map<Listen, Kinds | undefined>()
// A burst of changes, an import or several saves in a row, is told once,
// with every note it touched (null: anything may have changed), the notes named kept beside a null (told.ts).
let telling: ReturnType<typeof setTimeout> | undefined
let told: Told = toldNone
heard.on('captures:changed', (_event, what: Change[] | null, tasks?: boolean) => {
  told = toldMore(told, what, tasks)
  clearTimeout(telling)
  telling = setTimeout(() => {
    const all = told
    const [now, named] = heardOf(all)
    told = toldNone
    changes.forEach((kinds, listen) => {
      if (hears(all, kinds)) listen(now, named)
    })
  }, 60)
})

let listed: { rows: CaptureMeta[]; version: number } | null = null

// A note opened in a window of its own, told by the main process to every
// other window, which closes it there: two editors on one note would each
// save over the other's words.
// Collect what I copy (main/collect.ts): what it is collecting into, a copy's cue, and its stop's notice.
heard.on('collect:state', (_event, state: unknown) => window.dispatchEvent(new CustomEvent('haligtree:collect-state', { detail: state })))
// Back from System Settings (main/permissions.ts): the Permissions rows read again.
heard.on('permissions:recheck', () => window.dispatchEvent(new Event('haligtree:permissions-recheck')))
// A book read (main/reading-shelf.ts): the Books page reads its shelf again.
heard.on('reading:read', () => window.dispatchEvent(new Event('haligtree:reading-read')))
heard.on('collect:cue', () => window.dispatchEvent(new CustomEvent('haligtree:collect-cue')))
heard.on('collect:missed', (_event, why: string) => window.dispatchEvent(new CustomEvent('haligtree:collect-missed', { detail: why })))
heard.on('collect:stopped', (_event, stopped: unknown) => window.dispatchEvent(new CustomEvent('haligtree:collect-stopped', { detail: stopped })))
heard.on('notes:opened-apart', (_event, id: string) => window.dispatchEvent(new CustomEvent('haligtree:opened-apart', { detail: id })))
// A note moving between the main window and its own (lib/apart.ts): its window
// closed, a caret carried in, or asked to go back home.
heard.on('notes:apart', (_event, what: string, link: string) => window.dispatchEvent(new CustomEvent('haligtree:apart', { detail: { what, link } })))
// A small window told something by main (main/small-window.ts): resized by hand, it stopped growing with the words.
heard.on('small:said', (_event, what: string, value: unknown) => window.dispatchEvent(new CustomEvent('haligtree:small', { detail: { what, value } })))
// The menu bar's Reset the sandbox: asked in the pill, where Start over is held.
heard.on('sandbox:ask-reset', () => window.dispatchEvent(new CustomEvent('haligtree:sandbox-reset')))
// The View menu's app size items, pressed or clicked: offered first to what is in
// front (a PDF zooms its pages), else the page steps the size (lib/editor-setup.ts).
heard.on('menu:app-size', (_event, way: 1 | -1 | 0) => {
  if (window.dispatchEvent(new CustomEvent('haligtree:zoom-key', { detail: way, cancelable: true }))) window.dispatchEvent(new CustomEvent('haligtree:app-size', { detail: way }))
})
// The web reader's pictures, each settled as it comes after the words (main/web-articles.ts), and how many are.
heard.on('article:picture', (_event, reading: string, href: string, at: number, html: string) => window.dispatchEvent(new CustomEvent('haligtree:article-picture', { detail: { reading, href, at, html } })))
heard.on('article:pictures', (_event, reading: string, href: string, settled: number, total: number) => window.dispatchEvent(new CustomEvent('haligtree:article-pictures', { detail: { reading, href, settled, total } })))
// View > Read the Page Again (⌘R): the reader in front takes it.
heard.on('menu:read-again', () => window.dispatchEvent(new Event('haligtree:read-again')))
// Edit > Select All from the menu bar: a list with the focus takes it
// (lib/select-all.ts cancels the event); otherwise the words, as before.
heard.on('menu:select-all', () => {
  if (window.dispatchEvent(new Event('haligtree:select-all', { cancelable: true }))) document.execCommand('selectAll')
})
// File > Close (⌘W): the page closes what is open in front if it can (it cancels the event); otherwise the window.
heard.on('menu:close', () => {
  if (window.dispatchEvent(new Event('haligtree:close-front', { cancelable: true }))) window.close()
})
// A note renamed and the links to it written again: the window it was renamed in says so, with an Undo.
heard.on('links:renamed', (_event, info: unknown) => window.dispatchEvent(new CustomEvent('haligtree:links-renamed', { detail: info })))
// How far into a recording its words have been made out (main/transcribe.ts), as each part comes.
heard.on('transcribe:heard', (_event, src: string, seconds: number) => window.dispatchEvent(new CustomEvent('haligtree:transcribe-heard', { detail: { src, seconds } })))
// What an iPhone made through Continuity Camera (main/iphone.ts): pictures for a note, or a book found from its barcode's photo.
heard.on('iphone:made', (_event, what: string, payload: unknown) => window.dispatchEvent(new CustomEvent('haligtree:iphone', { detail: { what, payload } })))
// A book made, renamed or deleted: every list of them looks again.
heard.on('books:changed', () => window.dispatchEvent(new CustomEvent('haligtree:books-changed')))
// A word learnt or unlearnt (spell-check.ts): what each page was told about spelling is asked afresh.
heard.on('spelling:changed', () => window.dispatchEvent(new CustomEvent('haligtree:spelling-changed')))
// A YouTube player YouTube would not serve here (sent on to its "sorry" page): the block says so (youtube-view.tsx).
heard.on('video:refused', (_event, src: string) => window.dispatchEvent(new CustomEvent('haligtree:video-refused', { detail: src })))

type RoomHere = { left: number; top: number; right: number; bottom: number; shiftX?: number; shiftY?: number; side?: 'above' | 'below' | 'left' | 'right' | null; menu?: number; pill?: number }
/** Quick capture's window: the one page that is not another kind's (main's pages.ts), and the only one with room round its card.
 * A small window (main/small-window.ts) is the same page in a window that is all card: never the box's room. */
const boxHere = /\/index\.html$/.test(window.location.pathname) && !new URLSearchParams(window.location.search).has('small')
/**
 * The room round this window's card, known at once. The box reads it from its own environment, where main wrote it
 * before the page loaded (main's `roomInEnv`): no call that waits on main, which held the box still while main was
 * busy. Asked the old way only by a box whose process was started without it. Every other window is all card.
 */
const roomHere = (): RoomHere =>
  !boxHere ? { left: 0, top: 0, right: 0, bottom: 0 } : process.env.HALIGTREE_BOX_ROOM ? JSON.parse(process.env.HALIGTREE_BOX_ROOM) : ipcRenderer.sendSync('window:room')
// Main moves the room for a hint and tells the page (onRoomHint): kept here too, in this process's own environment,
// so the page loaded again in the same process reads the room as it is now, not as it was when the process began.
if (boxHere) heard.on('window:room-hint', (_event, room: Partial<RoomHere>) => void (process.env.HALIGTREE_BOX_ROOM = JSON.stringify({ ...roomHere(), ...room })))

// Custom APIs for renderer
const api = {
  /** The Mac tells the time on a 12-hour clock ("9:05 PM"); read by dates.ts `clock`. */
  // Read from this window's own environment, where main put it before any window started (main/index.ts): no
  // call that waits on main. Asked the old way only by a window whose process was started without it.
  twelveHour: process.env.HALIGTREE_TWELVE ? process.env.HALIGTREE_TWELVE === '1' : ipcRenderer.sendSync('clock:twelve') === true,
  /** A test run: nothing is said aloud (read-aloud.ts). */
  quiet: !!process.env.HALIGTREE_QA_AWAY && !process.env.HALIGTREE_QA_SOUND,
  /** A test run: a page names what held it past its limit, for the probes (lib/reads-in.tsx). */
  testRun: !!process.env.HALIGTREE_QA_AWAY,
  /** A test run may name the welcome's story (welcome-stories.ts): who the sandbox's characters are depends on which is told. */
  story: (process.env.HALIGTREE_USER_DATA && process.env.HALIGTREE_QA_STORY) || '',
  /** The main window's start: the page chosen and the sidebar it is picked from, as main made the window (main haligtree.ts startLook). */
  startLook: ((arg) => { try { return arg ? (JSON.parse(decodeURIComponent(arg.slice('--haligtree-start='.length))) as { startPage: string; sidebarShown: string[]; sidebarOrder: string[]; quiet: boolean } | null) : null } catch { return null } })(process.argv.find((one) => one.startsWith('--haligtree-start='))),
  /** The book open now (or the sandbox), known at once: what a page drew last time is kept per book. */
  book: (): string => process.env.HALIGTREE_BOOK_HERE ?? String(ipcRenderer.sendSync('book:here')),
  fetchLinkMetadata: (url: string): Promise<LinkMetadata> =>
    ipcRenderer.invoke('fetch-link-metadata', url),
  /** A card's picture and icon kept with the notes: each comes back local, or as it was. */
  keepCardPictures: (image: string, icon: string): Promise<{ image: string; icon: string }> =>
    ipcRenderer.invoke('keep-card-pictures', image, icon),

  /** Store image bytes and get back the URL that reads them again. A PNG goes as WebP, turned here (main/webp-encode.ts). */
  saveImage: async (mime: string, bytes: Uint8Array): Promise<string> => {
    const small = TURNS.has(mime) ? await smaller(bytes, encodeWebP) : null
    // The picture's own bytes as a hash, sent with the smaller copy: the same file added from Media later is met, not
    // kept twice (main/media.ts turnedFrom).
    const from = small ? [...new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes)))].map((one) => one.toString(16).padStart(2, '0')).join('') : undefined
    return ipcRenderer.invoke('save-image', small ? 'image/webp' : mime, small ?? bytes, from, isShot(bytes))
  },

  /** Store any file and get back the URL that reads it again. */
  saveFile: (name: string, bytes: Uint8Array): Promise<string> =>
    ipcRenderer.invoke('save-file', name, bytes),
  /** A PDF on the web, kept in the book's files once: where it is kept now, and its name. Or why there is none. */
  fetchPdf: (href: string): Promise<{ src: string; name: string } | { why: string } | null> => ipcRenderer.invoke('pdf-fetch', href),
  fetchArticle: (href: string, again?: boolean): Promise<{ article: { id: string; href: string; title: string; byline: string; site: string; published: string; html: string; savedAt: string }; reading?: string; error?: string; stale?: true } | { error: string } | { stopped: true }> => ipcRenderer.invoke('article-fetch', href, again),

  /** Write text to a file the user picks. */
  exportText: (name: string, text: string): Promise<boolean> =>
    ipcRenderer.invoke('export-text', name, text),

  /** Write bytes (a Word document) to a file the user picks. */
  exportBytes: (name: string, bytes: Uint8Array): Promise<boolean> =>
    ipcRenderer.invoke('export-bytes', name, bytes),

  /** Render HTML to a PDF at a path the user picks. */
  exportPdf: (name: string, html: string): Promise<boolean> =>
    ipcRenderer.invoke('export-pdf', name, html),

  /** A digest ("week:2026-12-14") as a PDF at a path the user picks; false when they cancel. */
  digestPdf: (id: string, name: string): Promise<boolean> => ipcRenderer.invoke('digest-pdf', id, name),

  /** Copy a stored file somewhere the user picks, under its original name. */
  saveFileAs: (src: string, name: string): Promise<boolean> =>
    ipcRenderer.invoke('save-file-as', src, name),

  /** Open a copy of a stored file, under `name`, outside Haligtree's own folder, with whatever the system uses for it. */
  openFile: (src: string, name?: string): Promise<boolean> => ipcRenderer.invoke('open-file', src, name),

  /** What this window shows inside `rect` (CSS pixels), as a PNG: one slice of a note drawn as a picture (lib/note-picture.ts). */
  pictureOfRect: (rect: { x: number; y: number; width: number; height: number }): Promise<Uint8Array | null> =>
    ipcRenderer.invoke('picture-of-rect', rect),

  /** A whole page (`html`, `width` × `height` CSS pixels) drawn in a hidden window, as a PNG: nothing shows on screen. */
  pictureOfPage: (html: string, width: number, height: number): Promise<Uint8Array | null> =>
    ipcRenderer.invoke('picture-of-page', html, width, height),

  /** A PNG on the system clipboard, ready to paste anywhere. */
  copyPicture: (bytes: Uint8Array): Promise<boolean> => ipcRenderer.invoke('copy-picture', bytes),

  /** A PNG saved where the user picks: where that is, or false when they cancel. */
  savePicture: (name: string, bytes: Uint8Array): Promise<string | false> => ipcRenderer.invoke('save-picture', name, bytes),
  /** The picture saved last, picked out in Finder. */
  showSavedPicture: (): void => ipcRenderer.send('saved-picture:show'),

  /** Put a stored image on the system clipboard. */
  copyImage: (src: string): Promise<boolean> => ipcRenderer.invoke('copy-image', src),

  /** The words in a stored picture, read by the Mac (Apple's Vision): '' with none, null when it could not be read. */
  imageText: (src: string): Promise<string | null> => ipcRenderer.invoke('image-text', src),
  /** A photo of a page read whole (macOS 26): its title, paragraphs, lists and tables, top to bottom; null elsewhere. */
  imagePage: (src: string): Promise<({ heading: string } | { paragraph: string } | { list: string[]; ordered: boolean } | { table: string[][] })[] | null> => ipcRenderer.invoke('image-page', src),
  /** The same words with where each lies in the picture, for selecting them in place; kept after the first reading. */
  imageLines: (src: string): Promise<PictureLines | null> => ipcRenderer.invoke('image-lines', src),
  /** A paused video's frame (a PNG's bytes), its words where they lie: [] with none, null when it could not be read. */
  frameLines: (png: Uint8Array): Promise<PictureLines['lines'] | null> => ipcRenderer.invoke('frame-lines', png),

  /** One light tap on a Force Touch trackpad (main/haptic.ts): a dragged row reached a new place. */
  /** A PDF or web reader opened or closed in this window: the View menu greys its rows when none is (lib/menu-readers.ts). */
  readerOpen: (kind: 'pdf' | 'web', on: boolean): void => ipcRenderer.send('menu:reader', kind, on),
  tap: (): void => ipcRenderer.send('haptic:tap'),
  /** The firmer tap (the Mac's level change): a dial's stop clicking into place under the finger. */
  tapHard: (): void => ipcRenderer.send('haptic:tap', 'level'),

  /** Drag a stored picture or file out to another app: called from dragstart, the system drag starts from here. */
  dragOut: (src: string, name: string, face?: string): void => ipcRenderer.send('drag-out', src, name, face),
  /** Where a dropped file lies on disk, so a picture dragged out and back in is known as the same one. */
  pathOf: (file: File): string => webUtils.getPathForFile(file),

  /**
   * Whether the word at `start` in `text` is misspelt, what it might be, and the language the text was read as.
   * Asked without waiting: on a Mac of the Mac's own checker, the one that draws the underline, in the main
   * process (spell-check.ts), with the text round the word so the language is judged as the underline's is. Never
   * `webFrame.isWordMisspelled` there: that call holds the whole window until the main process answers, and froze
   * it on a caret move whenever main was busy. Other systems check in the page itself, the word alone.
   */
  spelling: (text: string, start: number, length: number): Promise<{ flagged: boolean; guesses: string[]; language: string } | null> => {
    if (process.platform === 'darwin') return ipcRenderer.invoke('spell:check', text, start, length)
    const word = text.slice(start, start + length)
    const flagged = webFrame.isWordMisspelled(word)
    return Promise.resolve({ flagged, guesses: flagged ? webFrame.getWordSuggestions(word) : [], language: '' })
  },
  /** “Learn spelling”: the word into the Mac's dictionary (`on` false: out of it again, the notice's Undo). Every window is told. */
  learnSpelling: (word: string, on = true): Promise<boolean> => ipcRenderer.invoke('spell:learn', word, on),
  /** A right-click the writing took to ask about its word, and has no menu for: the window's own menu, where main draws one (a sticky's). */
  ownMenu: (x: number, y: number, picked: string): void => ipcRenderer.send('menu:own', x, y, picked),

  /** The picture on the system clipboard, read by the system rather than from a pasted file that may not open. */
  clipboardImage: (): Promise<{ mime: string; bytes: Uint8Array } | null> => ipcRenderer.invoke('clipboard-image'),
  /** Collect what I copy, anywhere on the Mac, into a new note or `into` one (main/collect.ts). */
  collect: {
    now: (): Promise<{ id: string; title: string; count: number; made: boolean } | null> => ipcRenderer.invoke('collect:now'),
    start: (into?: string): Promise<{ id: string; title: string; count: number; made: boolean } | null> => ipcRenderer.invoke('collect:start', into ?? null),
    stop: (): Promise<void> => ipcRenderer.invoke('collect:stop'),
    undo: (id: string): Promise<boolean> => ipcRenderer.invoke('collect:undo', id)
  },

  /** Read a linked image, which the renderer's own content policy forbids. */
  fetchImage: (href: string): Promise<{ mime: string; bytes: Uint8Array } | { why: string } | null> =>
    ipcRenderer.invoke('fetch-image', href),

  /** Find pictures a note from Obsidian points at in the vaults Obsidian knows, and store them. */
  bringEmbeds: (refs: string[]): Promise<({ src: string; name: string; size: number; image: boolean } | { name: string; size: number; tooBig: true } | null)[]> =>
    ipcRenderer.invoke('obsidian:bring', refs),

  /** Swap the window between the capture size and the roomier one. */
  setExpanded: (expanded: boolean): Promise<boolean> =>
    ipcRenderer.invoke('window:expand', expanded),
  /**
   * The side panel shown or shut: main puts the card at its new place inside the window it already has and gives back
   * the room round it and the window's size, for the page to draw the change (lib/box-morph.ts). Null for no card.
   */
  setPanel: async (open: boolean): Promise<(RoomHere & { width: number; height: number }) | null> => {
    const room = await ipcRenderer.invoke('window:panel', open)
    // Kept as main's room-hint is, for the page loaded again in this process.
    if (boxHere && room) process.env.HALIGTREE_BOX_ROOM = JSON.stringify({ ...roomHere(), left: room.left, top: room.top, right: room.right, bottom: room.bottom })
    return room
  },
  /** The box to the middle of its screen (⌃⌘C). */
  centreBox: (): void => ipcRenderer.send('window:centre'),
  /** The box's height as its writing needs it: it grows down to it, up to its full size. */
  fitBox: (height: number, snap = false): void => ipcRenderer.send('window:fit', height, snap),
  /** The room main keeps round this window's card (quick capture's overhang), 0 for a window that is all card. */
  room: roomHere(),
  /** Main put the card somewhere new in the window (the room round it): an open somewhere else, or the card moved or grown where it is (`moving`). The page draws it there and says so once drawn. */
  onRoomHint: (listen: (room: { top: number; left: number; right: number; bottom: number; shiftX?: number; shiftY?: number; side: 'above' | 'below' | 'left' | 'right' | null; moving?: boolean }) => void): (() => void) => {
    const relay = (_event: unknown, room: Parameters<typeof listen>[0]): void => listen(room)
    heard.on('window:room-hint', relay)
    return () => heard.off('window:room-hint', relay)
  },
  /** How many parts of this page listen on each channel from main now (a count that climbs as notes open and close is a leak). */
  listening: (): Record<string, number> => heard.counts(),
  roomDrawn: (): void => ipcRenderer.send('window:room-drawn'),
  /** A digest opened or closed: the corner's cards wait while it is read (main's showNudge). */
  wrapReading: (on: boolean): void => ipcRenderer.send('wrap:reading', on),
  /** When the box's draft turns into a leftover (null for no draft), told as the box goes away. */
  leftoverAt: (at: number | null): void => ipcRenderer.send('box:leftover-at', at),
  /** Main asks, before the box shows, for an old draft set aside; the page says once it has drawn the fresh box. */
  onSetAside: (listen: () => void): (() => void) => {
    const relay = (): void => listen()
    heard.on('window:set-aside', relay)
    return () => heard.off('window:set-aside', relay)
  },
  asideDrawn: (): void => ipcRenderer.send('window:set-aside-drawn'),
  /**
   * This window picked up by the hand (quick capture's grabber, a sticky's card), at a point on the screen; carried to
   * each point the pointer moves to; put down. Screen points (an event's screenX and screenY): see lib/carry.ts.
   */
  grab: (screenX: number, screenY: number): void => ipcRenderer.send('window:grab', screenX, screenY),
  carry: (screenX: number, screenY: number): void => ipcRenderer.send('window:carry', screenX, screenY),
  letGo: (): void => ipcRenderer.send('window:let-go'),
  /** Quick capture back to where it first opens, the top middle of its screen. */
  boxHome: (): void => ipcRenderer.send('window:home'),
  /** Room below the card for a pop-up to hang into, the card staying put; false where the screen has none. */
  roomBelow: (px: number): Promise<boolean> => ipcRenderer.invoke('window:room-below', px),
  /** The box at `height` at once; answers with the window's inner height once it is there (null: no box window). */
  fitNow: (height: number): Promise<number | null> => ipcRenderer.invoke('window:fit-now', height),
  /** The main window: fill the screen, or back to its compact size. */
  fillHome: (fill: boolean | 'toggle'): Promise<boolean> => ipcRenderer.invoke('home:fill', fill),
  /** Told whenever the main window fills the screen or comes back from it. */
  onFilled: (listen: (filled: boolean) => void): (() => void) => {
    const relay = (_event: unknown, filled: boolean): void => listen(filled)
    heard.on('home:filled', relay)
    return () => heard.off('home:filled', relay)
  },
  /**
   * Where the focus pill hangs over this window, in the page's own pixels (null: nowhere): heard at once with the last
   * place told, then at every change, so a tab row made after the pill came up still leaves its gap.
   */
  onPillGap: (listen: (gap: PillGap) => void): (() => void) => {
    const relay = (_event: unknown, gap: PillGap): void => listen(gap)
    listen(pillGap)
    heard.on('pill:gap', relay)
    return () => heard.off('pill:gap', relay)
  },
  /** The floating focus timer, shown or put away. */
  showFocus: (on: boolean): void => ipcRenderer.send('focus:show', on),
  /** How long the computer has gone untouched, in seconds. */
  idleSeconds: (): Promise<number> => ipcRenderer.invoke('idle:seconds'),
  /** The focus pill's right-click menu: resolves to what was chosen, or null. */
  focusMenu: (x: number, y: number, finish: boolean, endBreak: boolean): Promise<'finish' | 'end' | TimerPlace['where'] | null> => ipcRenderer.invoke('focus:menu', x, y, finish, endBreak),
  /** The pill's window, as tall as the island needs: it grows down from where it hangs. */
  focusSize: (height: number): Promise<boolean> => ipcRenderer.invoke('focus:size', height),
  /** Whether the pointer is over the pill's window right now, asked of the Mac rather than the page. */
  focusPointer: (): Promise<boolean> => ipcRenderer.invoke('focus:pointer'),
  /** Put the timer where it was last put, and say where that is; the Mac's notch's height and width while it sits there. */
  focusPlace: (): Promise<TimerPlace> => ipcRenderer.invoke('focus:place'),
  /** On the strip: its card open, and whether it was pressed for (the strip has the keys then). */
  timerKeys: (open: boolean, pressed: boolean): void => ipcRenderer.send('timer:keys', open, pressed),
  /** On the strip: about to be carried off it, so the hand's moves are the timer's. */
  liftTimer: (): void => ipcRenderer.send('timer:lift'),
  /** Told when where the pill sits has changed, or the screens have (`again`: woken, or a screen changed). */
  onFocusPlaced: (listen: (why?: 'again') => void): (() => void) => {
    const relay = (_event: unknown, why?: 'again'): void => listen(why)
    heard.on('focus:placed', relay)
    return () => heard.off('focus:placed', relay)
  },
  /** The Mac woke after sleeping in a session that Settings ended there: what ended, and how. */
  onFocusSlept: (listen: (slept: Slept) => void): (() => void) => {
    const relay = (_event: unknown, slept: Parameters<typeof listen>[0]): void => listen(slept)
    heard.on('focus:slept', relay)
    return () => heard.off('focus:slept', relay)
  },
  /** A screenshot of the pill's screen for the session's log, stored; denied without Screen Recording. */
  focusShot: (): Promise<{ url: string } | { denied: true; asked?: boolean; restart?: boolean; blank?: boolean } | null> => ipcRenderer.invoke('focus:shot'),
  /** A screenshot of the box's screen for its note, without Haligtree's windows; with the app in front there. */
  screenShot: (area = false): Promise<{ url: string; app: string } | { denied: true; asked: boolean; restart?: boolean } | { cancelled: true } | null> => ipcRenderer.invoke('shots:screen', area),
  /** The camera, asked for before its first use: granted or denied. */
  cameraAccess: (): Promise<'granted' | 'denied'> => ipcRenderer.invoke('shots:camera'),
  /** macOS's Privacy settings, at the camera's page or Screen Recording's. */
  privacySettings: (what: 'camera' | 'screen'): void => ipcRenderer.send('shots:privacy', what),
  /** Whether Haligtree can see the screen now: on, allowed but needing a restart, or off. */
  screenAccess: (): Promise<'on' | 'restart' | 'off'> => ipcRenderer.invoke('shots:access'),
  /** Haligtree started again, as it was (a permission turned on since becomes live). */
  restart: (): void => ipcRenderer.send('app:restart'),
  /** Light around the edge of the screen: a session or timer finished, or called off. */
  glow: (tone: 'done' | 'cancel'): void => ipcRenderer.send('glow', tone),
  /** The glow's window has nothing more to show (the confetti has fallen): main puts it away. */
  glowOver: (): void => ipcRenderer.send('glow:over'),
  /** In the glow's own window: each glow, including one asked for while it loaded. */
  /** `rounded`: the screen is a Mac's own, with rounded corners and a notch, which the light follows. */
  /** `confetti`: a goal reached, played over the whole screen; `glowOver` puts the window away once it has fallen. */
  onGlow: (listen: (tone: 'done' | 'cancel' | 'confetti', rounded?: boolean) => void): (() => void) => {
    const relay = (_event: unknown, tone: 'done' | 'cancel' | 'confetti', rounded?: boolean): void => listen(tone, rounded)
    heard.on('glow', relay)
    void (ipcRenderer.invoke('glow:waiting') as Promise<{ tone: 'done' | 'cancel' | 'confetti'; rounded: boolean } | null>).then((was) => was && listen(was.tone, was.rounded))
    return () => heard.off('glow', relay)
  },
  /** In the meeting card's own window (and any window that cares): the meeting as it goes, and how loud each side is. */
  onMeeting: (listen: (live: unknown, level: { you: number; others: number } | null) => void): (() => void) => {
    const relay = (_event: unknown, live: unknown, level: { you: number; others: number } | null): void => listen(live, level)
    heard.on('meeting:live', relay)
    void (ipcRenderer.invoke('haligtree:meeting:state') as Promise<unknown>).then((live) => listen(live, null))
    return () => heard.off('meeting:live', relay)
  },
  /** The recordings left behind by a crash have changed: a recording ended, or another began. */
  onMeetingLeft: (listen: () => void): (() => void) => {
    const relay = (): void => listen()
    heard.on('meeting:left', relay)
    return () => heard.off('meeting:left', relay)
  },
  /** In the nudge card's own window: each nudge, including those told while it loaded. */
  onNudge: (listen: (nudge: unknown) => void): (() => void) => {
    const relay = (_event: unknown, nudge: unknown): void => listen(nudge)
    heard.on('nudge', relay)
    void (ipcRenderer.invoke('nudge:waiting') as Promise<unknown[]>).then((all) => all.forEach(listen))
    return () => heard.off('nudge', relay)
  },
  /** In the nudge card's own window: a practice's offer is over (started or answered elsewhere, or now asked inside the main window), so its card goes. */
  onNudgeDrop: (listen: (id: string) => void): (() => void) => {
    const relay = (_event: unknown, id: string): void => listen(id)
    heard.on('nudge:drop', relay)
    return () => heard.off('nudge:drop', relay)
  },
  /** From the nudge card's window: a practice's card has left the corner, answered or let go. */
  practiceCardGone: (id: string): void => ipcRenderer.send('nudge:practice-gone', id),
  /** In the main window: the practice the corner's card is asking about now (null for none), now and as it changes. */
  practiceCorner: (): Promise<string | null> => ipcRenderer.invoke('practice:corner'),
  onPracticeCorner: (listen: (id: string | null) => void): (() => void) => {
    const relay = (_event: unknown, id: string | null): void => listen(id)
    heard.on('practice:corner', relay)
    return () => heard.off('practice:corner', relay)
  },
  /** In the sandbox's main window: its review reminder, said inside the window and never over the desktop. */
  onReviewOffered: (listen: (text: string, again: boolean) => void): (() => void) => {
    const relay = (_event: unknown, text: string, again: boolean): void => listen(text, again)
    heard.on('review:offered', relay)
    return () => heard.off('review:offered', relay)
  },
  /** In the main window: a practice is offered while this window is the place to ask it (it is in front, or it is the sandbox's). */
  onPracticeOffered: (listen: () => void): (() => void) => {
    const relay = (): void => listen()
    heard.on('practice:offered', relay)
    return () => heard.off('practice:offered', relay)
  },
  /** In the daily gem's own window: each thing main asks of it, the first told once it listens. */
  onGem: (listen: (what: GemAsk) => void): (() => void) => {
    const relay = (_event: unknown, what: GemAsk): void => listen(what)
    heard.on('gem', relay)
    void ipcRenderer.invoke('gem:ready')
    return () => heard.off('gem', relay)
  },
  /** Where the gem is now; `landed`: in the strip; `rest`: nothing of it is drawn, so its window can go. */
  gemAt: (at: 'none' | 'corner' | 'open' | 'kept' | 'landed' | 'rest'): void => ipcRenderer.send('gem:at', at),
  /** Room made for it in the strip, and where that is in its window; null when it cannot fly there. */
  gemToStrip: (): Promise<{ x: number; y: number } | null> => ipcRenderer.invoke('gem:strip'),
  gemNote: (id: string): void => ipcRenderer.send('gem:note', id),
  /** Its mark taken off, giving back what it was; with that, put back as it was. */
  gemStop: (id: string, was?: Stopped): Promise<Stopped | null> => ipcRenderer.invoke('gem:stop', id, was),
  gemMenu: (x: number, y: number): void => ipcRenderer.send('gem:menu', x, y),
  /** The nudge card's height as its cards change; 0 hides it. */
  nudgeSize: (height: number): void => ipcRenderer.send('nudge:size', height),
  /** An answer that can be taken back on something floating on its own, told to the main window so its ⌘Z can (and asked back from it). */
  floatUndoable: (words: string): void => ipcRenderer.send('float:undoable', words),
  onFloatUndoable: (listen: (words: string) => void): (() => void) => {
    const relay = (_event: unknown, words: string): void => listen(words)
    heard.on('float:undoable', relay)
    return () => heard.off('float:undoable', relay)
  },
  floatUndo: (): void => ipcRenderer.send('float:undo'),
  onFloatUndo: (listen: () => void): (() => void) => {
    const relay = (): void => listen()
    heard.on('float:undo', relay)
    return () => heard.off('float:undo', relay)
  },
  /** Show a nudge card from another window (the pill, when it is not on screen). */
  nudge: (nudge: unknown): void => ipcRenderer.send('nudge:show', nudge),
  /** Stick a note on the desktop in a small window of its own, or take it down. */
  stick: (type: string, id: string, on: boolean): void => ipcRenderer.send('sticky', type, id, on),
  /** Every sticky to the screen in front of you: the way back for one lost off an edge. */
  gatherStickies: (): void => ipcRenderer.send('stickies:gather'),
  /** Every sticky tidied down the right middle of its screen, and put back where it was. */
  tidyStickies: (): void => ipcRenderer.send('stickies:tidy'),
  untidyStickies: (): void => ipcRenderer.send('stickies:untidy'),
  /** Told, in the one window main picks, how many were tidied: for the toast with "Put them back". */
  onStickiesTidied: (listen: (count: number) => void): (() => void) => {
    const relay = (_event: unknown, count: number): void => listen(count)
    heard.on('stickies:tidied', relay)
    return () => heard.off('stickies:tidied', relay)
  },
  /** A note renamed by the app in the background (a recording named by what was said, long-names.ts): for its notice with Undo. */
  onRenamed: (listen: (renamed: { id: string; from: string; to: string; was: unknown[]; quiet?: boolean; fromEvent?: boolean }) => void): (() => void) => {
    const relay = (_event: unknown, renamed: { id: string; from: string; to: string; was: unknown[]; quiet?: boolean; fromEvent?: boolean }): void => listen(renamed)
    heard.on('names:renamed', relay)
    return () => heard.off('names:renamed', relay)
  },
  /** How many stickies are out on the screen, so Tidy stickies is offered only when there is something to tidy. */
  stickiesOut: (): Promise<number> => ipcRenderer.invoke('stickies:out'),
  onStickiesOut: (listen: (count: number) => void): (() => void) => {
    const relay = (_event: unknown, count: number): void => listen(count)
    heard.on('stickies:out', relay)
    return () => heard.off('stickies:out', relay)
  },
  /** A picture folder of the person's own, from Settings, in Finder: '' when it opened, otherwise why not. */
  showFolder: (path: string): Promise<string> => ipcRenderer.invoke('folder:show', path),
  /** A sticky's pictures in Haligtree's own Quick Look, in a window over its screen rather than inside the small one. */
  look: (pictures: LookPicture[], at: number): void => ipcRenderer.send('look', pictures, at),
  /** The look window's own: what to show, and that it is done. */
  lookWhat: (): Promise<{ pictures: LookPicture[]; at: number } | null> => ipcRenderer.invoke('look:what'),
  lookDone: (): void => ipcRenderer.send('look:done'),
  /** The sticky's: its picture is back from the look window. */
  onLookOver: (listen: () => void): (() => void) => {
    const relay = (): void => listen()
    heard.on('look:over', relay)
    return () => heard.off('look:over', relay)
  },
  /** A hidden sticky out again, from the nudge card's “Bring it back”. */
  unhideSticky: (key: string): void => ipcRenderer.send('sticky:unhide', key),
  /** A sticky sized from its corner grip. */
  resizeSticky: (width: number, height: number, done = false): void => ipcRenderer.send('sticky:resize', width, height, done),
  /** A sticky's own X or ⌘W: it peels off, and the window in sight offers "Put it back". */
  takeDownSticky: (title: string): void => ipcRenderer.send('sticky:takedown', title),
  putStickyBack: (): void => ipcRenderer.send('sticky:putback'),
  /** A sticky's own paper colour, kept by main; null for plain. */
  stickyTint: (): Promise<string | null> => ipcRenderer.invoke('sticky:tint'),
  /** A sticky's paper colour chosen on its own foot (plain, butter, rose, sage, sky). */
  setStickyTint: (tint: string): void => ipcRenderer.send('sticky:tint:set', tint),
  /** "Open it": the note in the main window, growing out of the sticky; with `alt`, the sticky comes down. */
  openSticky: (tier: string, id: string, title: string, alt: boolean): void => ipcRenderer.send('sticky:open', tier, id, title, alt),
  /** A menu over a sticky, drawn in Haligtree's menu window at `at` (a point in this window); resolves to the place of the line chosen, or null. */
  stickyMenu: (items: unknown[], at?: { x: number; y: number }): Promise<number[] | null> => ipcRenderer.invoke('sticky:menu', items, at),
  /** A sticky's own lines chosen in its menu: open it, or take it down at once. */
  onStickyDo: (listen: (what: 'open' | 'down' | 'complete' | 'bin') => void): (() => void) => {
    const relay = (_event: unknown, what: 'open' | 'down' | 'complete' | 'bin'): void => listen(what)
    heard.on('sticky:do', relay)
    return () => void heard.off('sticky:do', relay)
  },
  /** The menu window's page (windows/menu.tsx): a menu to show, at a point, and told when to put it away. */
  onPopupMenu: (listen: (menu: { id: number; x: number; y: number; lines: unknown[] } | null) => void): (() => void) => {
    const show = (_event: unknown, menu: { id: number; x: number; y: number; lines: unknown[] }): void => listen(menu)
    const hide = (): void => listen(null)
    heard.on('menu:show', show)
    heard.on('menu:hide', hide)
    // Said to main, which sends a menu only to a page that hears it (popup-menu.ts).
    ipcRenderer.send('menu:listening')
    return () => void (heard.off('menu:show', show), heard.off('menu:hide', hide))
  },
  /** A colour picked in the menu, which stays open: done at once. */
  popupMenuPick: (id: number, path: number[]): void => ipcRenderer.send('menu:pick', id, path),
  /** The menu window's answer: the place of the line chosen, or null when it was put away. */
  popupMenuDone: (id: number, path: number[] | null): void => ipcRenderer.send('menu:done', id, path),
  /** A sticky's page: told as its window comes in, peels off, is picked up or let go (`held`), or changes colour. */
  /** The pointer is over something drawn (true) or the clear room round the card (false): clicks there pass to the app behind (lib/clear-room.ts). */
  solid: (on: boolean): void => ipcRenderer.send('window:solid', on),
  dragging: (on: boolean): void => ipcRenderer.send('window:dragging', on),
  /** Main asking, while clicks pass through, whether this point (in the window) sits over something drawn: an outside drag sends no moves. */
  onProbe: (listen: (x: number, y: number, carried: boolean) => void): (() => void) => {
    const relay = (_event: unknown, x: number, y: number, carried: boolean): void => listen(x, y, carried)
    heard.on('window:probe', relay)
    return () => void heard.off('window:probe', relay)
  },
  /** A sticky's page has drawn what it holds: it may come onto the desktop now. */
  stickyReady: (): void => ipcRenderer.send('sticky:ready'),
  onStickyMotion: (listen: (what: 'arrive' | 'peel' | 'held' | 'tint', value?: unknown) => void): (() => void) => {
    const relays = (['arrive', 'peel', 'held', 'tint'] as const).map((what) => [`sticky:${what}`, (_event: unknown, value?: unknown): void => listen(what, value)] as const)
    for (const [channel, relay] of relays) heard.on(channel, relay)
    return () => { for (const [channel, relay] of relays) heard.off(channel, relay) }
  },
  /** In the window in sight: a sticky was taken down from its own X or ⌘W, by its title. */
  onStickyTaken: (listen: (title: string) => void): (() => void) => {
    const relay = (_event: unknown, title: string): void => listen(title)
    heard.on('sticky:taken', relay)
    return () => heard.off('sticky:taken', relay)
  },
  /** In the main window: the note just opened grows out of a small window's place on the screen (main/grow.ts). */
  onHomeGrow: (listen: (grow: { from: { x: number; y: number; width: number; height: number }; title: string; tint?: string; round?: number }) => void): (() => void) => {
    const relay = (_event: unknown, grow: { from: { x: number; y: number; width: number; height: number }; title: string; tint?: string; round?: number }): void => listen(grow)
    heard.on('home:grow', relay)
    return () => heard.off('home:grow', relay)
  },
  /** The pointer resting on a goal's card (it stays), or off it. */
  holdBeacon: (on: boolean): void => ipcRenderer.send('beacon:hold', on),
  /** The card's “–”: folded into its ring in the notch (false); out of it as a card of its own (true). */
  pinSticky: (on: boolean): void => ipcRenderer.send('sticky:pin', on),
  /** A card on the desk by its key ("goal:…"), folded into its ring (true) or pinned open (false): the welcome's goal card. */
  deskPill: (key: string, on: boolean): void => ipcRenderer.send('desk:pill', key, on),
  /** The notch's page: what it holds and where, as it starts listening and on each change. */
  onNotch: (listen: (now: NotchState) => void): (() => void) => {
    // A newer word than the answer to the question below always wins.
    let told = false
    const relay = (_event: unknown, now: NotchState): void => ((told = true), listen(now))
    heard.on('notch', relay)
    void (ipcRenderer.invoke('notch:now') as Promise<NotchState | null>).then((now) => now && !told && listen(now), () => undefined)
    return () => void heard.off('notch', relay)
  },
  /** A card's page: what its ring in the notch reads. */
  ringWords: (words: RingWords): void => ipcRenderer.send('notch:words', words),
  /** Whether this card is on the screen now, not folded into its ring. */
  cardSeen: (): Promise<boolean> => ipcRenderer.invoke('sticky:seen'),
  /** A ring pressed, by its card's key, at this point; null folds the goal open in the notch. */
  notchPress: (key: string | null, x = 0, y = 0): void => ipcRenderer.send('notch:press', key, x, y),
  /** A ring right-clicked: its card's own menu, at this point. */
  notchMenu: (key: string, x: number, y: number): void => ipcRenderer.send('notch:menu', key, x, y),
  /** How many goals on screen have no ring of their own, past the third: what the goals' one ring says ("+2"). */
  goalsPast: (): Promise<number> => ipcRenderer.invoke('goals:past') as Promise<number>,
  /** The notch's “+”: a new empty note, out on the desktop. */
  newStickyNote: (): void => ipcRenderer.send('notch:new-note'),
  /** A sticky's frost: the desktop picture blurred, its screen and where the window is; asked once, then told on each change. */
  frost: (): Promise<Frost | null> => ipcRenderer.invoke('frost'),
  /** The main screen's desktop picture, small, for Settings' sticky material previews; null when it can't be read. */
  onFrost: (listen: (frost: Frost) => void): (() => void) => {
    const relay = (_event: unknown, frost: Frost): void => listen(frost)
    heard.on('frost', relay)
    return () => heard.off('frost', relay)
  },
  /** Whether AeroSpace, the tiling window manager, is on this Mac (Settings shows its rule for the stickies). */
  aerospace: (): Promise<boolean> => ipcRenderer.invoke('aerospace:here'),
  /**
   * The desk (stickies, goal cards, their tabs) away for a meeting or quiet hours, or not: why, whether they are hidden
   * now, what “Step away in meetings” sees, and what the row under “Quiet hours” says. Asked once, then told on each change.
   */
  deskAway: (): Promise<{ why: 'meeting' | 'quiet' | null; hidden: boolean; seen: string; quiet: string }> => ipcRenderer.invoke('desk:away'),
  onDeskAway: (listen: (said: { why: 'meeting' | 'quiet' | null; hidden: boolean; seen: string; quiet: string }) => void): (() => void) => {
    const relay = (_event: unknown, said: { why: 'meeting' | 'quiet' | null; hidden: boolean; seen: string; quiet: string }): void => listen(said)
    heard.on('desk:away', relay)
    return () => heard.off('desk:away', relay)
  },
  /** “Show anyway”: the stickies and goal cards out again for this meeting (or these quiet hours) only; false hides them again. */
  showDeskAnyway: (on = true): void => ipcRenderer.send('desk:anyway', on),
  /** Writing alone in this window (a day's writing mode or a quiet room): the stickies, goal cards and notch step away till false. */
  deskWriting: (on: boolean): void => ipcRenderer.send('desk:writing', on),
  onFrostAt: (listen: (at: { x: number; y: number }) => void): (() => void) => {
    const relay = (_event: unknown, at: { x: number; y: number }): void => listen(at)
    heard.on('frost:at', relay)
    return () => heard.off('frost:at', relay)
  },
  /** Told when every sticky is shown or put away, for its sound. */
  onStickiesShown: (listen: (shown: boolean) => void): (() => void) => {
    const relay = (_event: unknown, shown: boolean): void => listen(shown)
    heard.on('stickies:shown', relay)
    return () => heard.off('stickies:shown', relay)
  },

  /** The main window's page has drawn itself, so it may be shown. */
  homeDrawn: (): void => ipcRenderer.send('home:drawn'),
  /** Whether this window is on screen now. */
  isShown: (): Promise<boolean> => ipcRenderer.invoke('window:is-shown'),

  /** Each time the window is about to be put away. */
  onHiding: (listen: () => void): (() => void) => {
    const relay = (): void => listen()
    heard.on('window:hiding', relay)
    return () => heard.off('window:hiding', relay)
  },

  /** An import has landed: told shown or hidden, so its notes are read into documents at once. */
  onImported: (listen: () => void): (() => void) => {
    const relay = (): void => listen()
    heard.on('imports:ready', relay)
    return () => heard.off('imports:ready', relay)
  },

  /** In the main window: each time the box is brought up, whichever app had the keys. For the welcome. */
  onBoxShown: (listen: () => void): (() => void) => {
    const relay = (): void => listen()
    heard.on('onboarding:box', relay)
    return () => heard.off('onboarding:box', relay)
  },
  /** In any window: a key held back while the welcome runs, to say so in a line. */
  onHeld: (listen: () => void): (() => void) => {
    const relay = (): void => listen()
    heard.on('onboarding:held', relay)
    return () => heard.off('onboarding:held', relay)
  },
  /** In the main window: each time the box is put away. For the welcome. */
  onBoxAway: (listen: () => void): (() => void) => {
    const relay = (): void => listen()
    heard.on('onboarding:box-away', relay)
    return () => heard.off('onboarding:box-away', relay)
  },

  /** Talk to type: each line the listening helper says (main/dictation.ts), as it says it. */
  onDictation: (listen: (line: Record<string, unknown>) => void): (() => void) => {
    const relay = (_event: unknown, line: Record<string, unknown>): void => listen(line)
    heard.on('dictate:line', relay)
    return () => heard.off('dictate:line', relay)
  },
  /** How much work main has under way (an import, a backup, an export): the beam turns while any is. */
  onBusy: (listen: (count: number) => void): (() => void) => {
    const relay = (_event: unknown, count: number): void => listen(count)
    heard.on('work:busy', relay)
    return () => heard.off('work:busy', relay)
  },
  /** How far an import has got, for the main window's chip; null once it is over. */
  onImportProgress: (listen: (at: { done: number; total: number; what: 'notes' | 'opening' | 'pictures' | 'cards' | 'files'; stop?: boolean; source?: { small: string; name: string } | null } | null) => void): (() => void) => {
    const relay = (_event: unknown, at: { done: number; total: number; what: 'notes' | 'opening' | 'pictures' | 'cards' | 'files'; stop?: boolean; source?: { small: string; name: string } | null } | null): void => listen(at)
    heard.on('import:progress', relay)
    return () => heard.off('import:progress', relay)
  },
  /** In the main window: the daily backup has failed twice in a row (a reason), or works again (null). */
  onBackupTrouble: (listen: (reason: string | null) => void): (() => void) => {
    const relay = (_event: unknown, reason: string | null): void => listen(reason)
    heard.on('backup:trouble', relay)
    return () => heard.off('backup:trouble', relay)
  },
  /** The box's own colour behind the page, or null for the frosted backing: see setSurface in main. `page`: the page's colour, worn by an opaque window (main/small-window.ts). */
  setSurface: (color: string | null, page?: string | null): void => ipcRenderer.send('window:surface', color, page),
  /** In the box: the welcome starting or ending (it wears no side panel while it runs). */
  onWelcoming: (listen: (on: boolean) => void): (() => void) => {
    const relay = (_event: unknown, on: boolean): void => listen(on)
    heard.on('box:welcoming', relay)
    return () => heard.off('box:welcoming', relay)
  },
  /** Each time the window is brought up: the moment the rot cards reshuffle and a hint may show. */
  onShown: (listen: () => void): (() => void) => {
    const relay = (): void => listen()
    heard.on('window:shown', relay)
    return () => heard.off('window:shown', relay)
  },

  /** Hints: one gem at a time, with up and down. */
  hints: {
    next: (): Promise<{ id: string; captureId: string | null; kind: string; title: string; body: unknown; /** A gem; else a note still in the Inbox. */ gem: boolean } | null> =>
      ipcRenderer.invoke('hints:next'),
    react: (event: number, id: string, reaction: 'up' | 'down'): Promise<void> =>
      ipcRenderer.invoke('hints:react', event, id, reaction),
    /** How long it was on screen before the window went. */
    dwell: (event: number, ms: number): Promise<void> => ipcRenderer.invoke('hints:dwell', event, ms)
  },

  /** This window can show a celebration (or no longer can); told once it is listening. */
  celebrateHere: (on: boolean): void => ipcRenderer.send('celebrate:host', on),
  /** A milestone quick capture could not show (it was leaving): the main window shows it instead. */
  celebrateInHome: (moment: unknown): void => ipcRenderer.send('celebrate:home', moment),
  /** A notice quick capture could not show (it was leaving): the main window says it instead (lib/tasks.ts). */
  sayInHome: (said: unknown): void => ipcRenderer.send('say:home', said),
  onSay: (listen: (said: unknown) => void): (() => void) => {
    const relay = (_event: unknown, said: unknown): void => listen(said)
    heard.on('say', relay)
    return () => heard.off('say', relay)
  },
  /** A milestone reached by something done in this window. */
  onCelebrate: (listen: (moment: Moment) => void): (() => void) => {
    const relay = (_event: unknown, moment: Moment): void => listen(moment)
    heard.on('celebrate', relay)
    return () => heard.off('celebrate', relay)
  },

  /** Back at the Mac after four hours or more locked or asleep (main/away.ts): how long, for the catch-up line. */
  onBack: (listen: (ms: number) => void): (() => void) => {
    const relay = (_event: unknown, ms: number): void => listen(ms)
    heard.on('haligtree:back', relay)
    return () => heard.off('haligtree:back', relay)
  },

  /** A scanned book's pages being read (main/pdf-text.ts): each page as it is read, then done or why not. */
  onPdfReading: (listen: (said: { src: string; page?: number; of?: number; done?: boolean; lines?: number; pages?: number; error?: string }) => void): (() => void) => {
    const relay = (_event: unknown, said: Parameters<typeof listen>[0]): void => listen(said)
    heard.on('pdf:reading', relay)
    return () => heard.off('pdf:reading', relay)
  },

  /** Everything past the capture, by channel. Only `haligtree:` channels pass. `T` is what the channel answers with. */
  haligtree: <T = unknown>(channel: string, ...args: unknown[]): Promise<T> =>
    ipcRenderer.invoke(`haligtree:${channel}`, ...args),

  /** Bring up the capture prompt, from any window. */
  showPrompt: (text?: string): void => ipcRenderer.send('prompt:show', text),
  /** Real glass under these rounded shapes ([x, y, width, height, radius] in the page's pixels, and a notch's flare), dark or light; none takes it away (main/glass.ts). */
  glass: (dark: boolean, shapes: number[][]): void => ipcRenderer.send('glass:shapes', dark, shapes),
  /** The box shown again if it has gone, never put away: an undone send brought back. */
  revealPrompt: (): void => ipcRenderer.send('prompt:reveal'),
  /** The app's log in Finder (main-errors.log, where a window's error is kept): '' when shown, otherwise why not. From the crash screen (main.tsx). */
  revealLogs: (): Promise<string> => ipcRenderer.invoke('logs:reveal'),
  /** In the box: words sent to finish here (⌘K's "in quick capture"), now and from here on. */
  /** A picture from ⇧⌘.'s area pick, to put in the note with the caret under it. */
  onPicture: (listen: (shot: { url: string; app: string } | { denied: true; asked: boolean }) => void): (() => void) => {
    const relay = (_event: Electron.IpcRendererEvent, shot: { url: string; app: string } | { denied: true; asked: boolean }): void => listen(shot)
    heard.on('box:picture', relay)
    void (ipcRenderer.invoke('box:picture') as Promise<{ url: string; app: string } | { denied: true; asked: boolean } | null>).then((shot) => shot && listen(shot))
    return () => heard.off('box:picture', relay)
  },
  onSeed: (listen: (text: string) => void): (() => void) => {
    const relay = (_event: unknown, text: string): void => listen(text)
    heard.on('box:seed', relay)
    void (ipcRenderer.invoke('box:seed') as Promise<string | null>).then((text) => text && listen(text))
    return () => heard.off('box:seed', relay)
  },
  /** In the box: ⌘O was pressed, asking for what is open here to go to the main window. */
  onPromoteAsked: (listen: () => void): (() => void) => {
    const relay = (): void => listen()
    heard.on('box:promote-asked', relay)
    return () => heard.off('box:promote-asked', relay)
  },
  /** The box grows toward the main window and fades, and the main window opens on this one thing (or Home). */
  promote: (type: string | null, id: string | null): void => ipcRenderer.send('box:promote', type, id),
  hidePrompt: (): void => ipcRenderer.send('prompt:hide'),
  /** The welcome about to arrive: main puts this window in the middle of the screen for it (placeForWelcome). */
  welcomeArrive: (): void => ipcRenderer.send('welcome:arrive'),
  /** The welcome over, this window grown to the app's own size (main: growAfterWelcome). */
  onWelcomeGrown: (listen: () => void): (() => void) => {
    const relay = (): void => listen()
    heard.on('welcome:grown', relay)
    return () => heard.off('welcome:grown', relay)
  },
  /** The menu bar's importers, from a window: an Obsidian vault, or files (Readwise, Kindle and the rest). */
  importFrom: (what: 'vault' | 'files' | 'apple-notes', from?: string | null, whole?: boolean): Promise<void> => ipcRenderer.invoke('import:run', what, from, whole),
  /** Anki decks (.apkg) dropped on a note: imported as cards, not attached. */
  importDecks: (files: File[]): Promise<void> => ipcRenderer.invoke('import:decks', files.map((file) => webUtils.getPathForFile(file))),
  /** Markdown, text and Word files dropped on Writing: notes there, as the menu bar's import makes them. Each by its path, or a Markdown or text file with none by its words. */
  importWriting: (files: ({ path: string } | { name: string; text: string })[]): Promise<void> => ipcRenderer.invoke('import:writing', files),
  /** The menu bar's restore, from a window: pick a day's copy, and the app starts again on it. */
  restoreBackup: (): Promise<void> => ipcRenderer.invoke('backup:restore'),
  /** The answer to Haligtree's own "Go back to this copy?" sheet. */
  answerRestore: (token: string, ok: boolean): void => ipcRenderer.send('backup:restore-answer', token, ok),
  /** The frosted backing follows the theme: dark under a dark theme. */
  setAppearance: (mode: 'light' | 'dark', solid = false): void => ipcRenderer.send('appearance', mode, solid),
  /** Bring up the main window with one thing open in it. */
  openInHome: (type: string, id: string, heading?: string): void => ipcRenderer.send('home:open', type, id, heading),
  /** In the main window: where the prompt sent you, now and from here on. */
  onSentTo: (listen: (type: string, id: string, heading?: string) => void): (() => void) => {
    const relay = (_event: unknown, type: string, id: string, heading?: string): void => listen(type, id, heading)
    heard.on('home:open', relay)
    void (ipcRenderer.invoke('home:sent') as Promise<[string, string, string?] | null>).then((sent) => sent && listen(...sent))
    return () => heard.off('home:open', relay)
  },
  /** In the main window: how the next thing sent here was found (a notification, quick capture, another window), for the usage counts. */
  onUsageVia: (listen: (via: string) => void): (() => void) => {
    const relay = (_event: unknown, via: string): void => listen(via)
    heard.on('usage:via', relay)
    return () => heard.off('usage:via', relay)
  },

  /** Whether the Mac scrolls naturally (the wheel's deltas run against the fingers), read fresh from the system. */
  naturalScrolling: (): Promise<boolean> => ipcRenderer.invoke('scroll:natural') as Promise<boolean>,
  /** In the main window: the trackpad's fingers touched ('began') or lifted ('ended'), from the Mac's scroll events, for swipe back. */
  onSwipePhase: (listen: (kind: 'began' | 'ended') => void): (() => void) => {
    const relay = (_event: unknown, kind: 'began' | 'ended'): void => listen(kind)
    heard.on('swipe:phase', relay)
    return () => heard.off('swipe:phase', relay)
  },

  /** In the main window: a force click (the trackpad's hard press), which a page never hears itself (native/glass.mm). */
  onForceClick: (listen: () => void): (() => void) => {
    const relay = (): void => listen()
    heard.on('force:click', relay)
    return () => heard.off('force:click', relay)
  },
  /** Whether this press is on a thing a force click opens, so the Mac's Look Up keeps away from it. */
  claimForce: (on: boolean): void => ipcRenderer.send('force:claim', on),

  /** Put the window away. It keeps its contents and its place on screen. */
  hideWindow: (): void => ipcRenderer.send('window:hide'),

  /** Open a drawing in a window of its own, or bring that window forward. */
  openDrawing: (id: string, scene: unknown, name?: string, picture?: string): void =>
    ipcRenderer.send('drawing:open', id, scene, name, picture),
  /** The note's picture of a drawing, shown while its window's canvas loads. */
  drawingPicture: (id: string): Promise<string | null> => ipcRenderer.invoke('drawing:picture', id),

  /** What that window has drawn, for the block it came from to write down. */
  onDrawingChange: (listen: (id: string, scene: unknown) => void): (() => void) => {
    const relay = (_event: unknown, id: string, scene: unknown): void => listen(id, scene)
    heard.on('drawing:changed', relay)
    return () => heard.off('drawing:changed', relay)
  },

  /** Whether a drawing is open in a window of its own, as that changes. */
  onDrawingWindow: (listen: (id: string, open: boolean) => void): (() => void) => {
    const relay = (_event: unknown, id: string, open: boolean): void => listen(id, open)
    heard.on('drawing:open', relay)
    return () => heard.off('drawing:open', relay)
  },

  /** The other side: a drawing window asking what it is meant to show. */
  drawingScene: (id: string): Promise<unknown> => ipcRenderer.invoke('drawing:scene', id),

  /** And telling the note what it has become. */
  saveDrawing: (id: string, scene: unknown): void =>
    ipcRenderer.send('drawing:change', id, scene),

  /** Every capture, kept by the main process. */
  captures: {
    // The list as this window last had it: asked again, the main process says
    // only whether it changed, and sends it whole only when it did.
    list: async (): Promise<CaptureMeta[]> => {
      const got = (await ipcRenderer.invoke('captures:list', listed?.version)) as typeof listed
      if (got) listed = got
      return listed!.rows
    },
    get: (id: string): Promise<Capture | null> => ipcRenderer.invoke('captures:get', id),
    /** The same, its `body` and `original` as the book keeps them (JSON text): the page parses them, one copy instead of three. */
    getRaw: (id: string): Promise<(Omit<Capture, 'body' | 'original'> & { body: string; original: string | null }) | null> => ipcRenderer.invoke('captures:get-raw', id),
    /** Links and captures holding a card, to tidy: read without counting as an open. */
    cards: (): Promise<{ id: string; body: unknown }[]> => ipcRenderer.invoke('captures:cards'),
    /** Search the titles and bodies, newest first. */
    /** `asker` names the one search box asking: of its asks, one main has not begun gives way to a newer one. */
    find: (query: string, /** Only these types are looked through. */ only?: string[], asker?: string, /** ⌘K's chips, and how many rows to bring (main/book-find.ts `Narrow`). */ narrow?: { titles?: boolean; chips?: string[]; kinds?: string[]; most?: number }): Promise<{ type: 'capture' | 'pdf' | 'highlight' | 'web' | 'media' | 'work' | 'nugget' | 'question' | 'goal' | 'task' | 'event' | 'day'; id: string; number: number | null; kind: string; status: string; source: string; attribution: string | null; label: string; capturedAt: string; /** A note marked to remember: a gem. */ remembered?: number | boolean; /** The line the words were found on, when not in the name. */ line?: string; /** The picture that line was read in. */ picture?: string; /** How it matched: its name, its words, a picture's words, or only a close spelling of them. */ match?: 'name' | 'words' | 'picture' | 'near'; /** Its name holds the words, but apart from each other. */ loose?: true; /** Found only by a close spelling: the words in it that stood in for those typed. */ near?: string[]; /** How much ⌘K has seen it picked lately, and picked after these same words (main/picks.ts). */ used?: number; picked?: number; /** On the last row of an answer cut short: how many more were found. */ left?: number }[]> => ipcRenderer.invoke('captures:find', query, only, asker, narrow),
    /** What a link written by name, or `@`, points at, in one ask: notes and pages of that name, and the PDFs and kept articles (`exact`: only by their names). */
    named: (query: string, exact: boolean): Promise<{ captures: (CaptureMeta & { aliases?: string | null })[]; items: { id: string; tier: 'goal'; title: string; updatedAt?: string; goalAt?: string | null; closedHow?: string | null; aliases?: string | null }[]; files: { type: 'capture' | 'pdf' | 'web' | 'media' | 'work' | 'nugget' | 'question' | 'goal' | 'task' | 'event' | 'day'; id: string; number: number | null; kind: string; status: string; source: string; attribution: string | null; label: string; capturedAt: string; /** The line the words were found on, when not in the name. */ line?: string; /** The picture that line was read in. */ picture?: string }[] }> => ipcRenderer.invoke('captures:named', query, exact),
    /** Three open captures, leaning old: the rot sampler. */
    rot: (): Promise<Capture[]> => ipcRenderer.invoke('captures:rot'),
    /** What `@` offers for the text typed after it. */
    search: (query: string): Promise<CaptureMeta[]> => ipcRenderer.invoke('captures:search', query),
    /** The start of one note, for search's preview. */
    /** `words`: searched for; the preview shows the part of a long note they first stand in. */
    peek: (type: string, id: string, words?: string[]): Promise<unknown> => ipcRenderer.invoke('captures:peek', type, id, words),
    create: (patch: CapturePatch): Promise<string> => ipcRenderer.invoke('captures:create', patch),
    save: (id: string, patch: CapturePatch): Promise<SaveResult> =>
      ipcRenderer.invoke('captures:save', id, patch),
    /** The same, answered before this returns, for a page on its way out: its last words and the Markdown copy it owes reach main, and the disk, before it is gone. Null if it did not land. */
    saveNow: (id: string, patch: CapturePatch): SaveResult | null => ipcRenderer.sendSync('captures:save-now', id, patch),
    /** Many saved in one write, the windows told once: each its own patch, the results in the same order. */
    saveMany: (saves: { id: string; patch: CapturePatch }[]): Promise<SaveResult[]> =>
      ipcRenderer.invoke('captures:save-many', saves),
    /** Every note's #tags moved out of its name to its last line, once a book, on the first ask: how many, and when. */
    tagsMoved: (): Promise<{ at: string; count: number } | null> => ipcRenderer.invoke('captures:tags-moved'),
    tagsMovedUndo: (): Promise<number> => ipcRenderer.invoke('captures:tags-moved-undo'),
    /**
     * Any window's write, as it happens: told which notes, or null for
     * anything. With `kinds`, only writes that could touch those.
     */
    onChange: (listen: Listen, kinds?: Kinds): (() => void) => {
      changes.set(listen, kinds)
      return () => void changes.delete(listen)
    }
  }
}

// Context isolation is on, so this is the only way across.
export type Api = typeof api

contextBridge.exposeInMainWorld('api', api)

// The Mac's own full screen hides a window's traffic lights, so the page marks
// itself and closes up the room its toolbar keeps for them.
heard.on('window:fullscreen', (_event, on: boolean) => document.documentElement.toggleAttribute('data-fullscreen', on))
