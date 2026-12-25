import { reached, startTimes } from './start-times'
import './main-errors'
import './timers'
import './stalls'
import { ANCHOR } from './tagline'
import { registerWrite } from './write'
import { registerReminders } from './reminders'
import { registerAway } from './away'
import { registerFutureNotes } from './future-notes'
import { registerMacCalendar } from './mac-calendar'
import { fileURLToPath, pathToFileURL } from 'url'
import { app, shell, BrowserWindow, ClipboardItem, dialog, globalShortcut, ipcMain, Menu, nativeImage, nativeTheme, net, powerMonitor, protocol, screen, session, systemPreferences, Tray } from 'electron'
/*
 * app - Control your application's event lifecycle.
 *     - app.on('window-all-closed', () => { app.quit() })
 *     - emits events like:
 *        - 'window-all-closed': Emitted when all windows have been closed.
 *        - 'did-become-active': Emitted when all windows have been closed.
 *        - Emitted when the application becomes active. This differs from the activate event in that did-become-active is emitted every time the app becomes active, not only when Dock icon is clicked or application is re-launched. It is also emitted when a user switches to the app via the macOS App Switcher.
 *
 * BrowserWindow: Create and control browser windows.
 *        - const { BrowserWindow } = require('electron')
 *        -   const win = new BrowserWindow({ width: 800, height: 600 })
 *        - Load a remote URL
 *        -   win.loadURL('https://github.com')
 *        - Or load a local HTML file
 *        -   win.loadFile('index.html')
 *
 * shell - The shell module provides functions related to desktop integration.
 *       - An example of opening a URL in the user's default browser:
 *       - shell.showItemInFolder(fullPath): Show the given file in a file manager. If possible, select the file.
 *       - shell.openPath(path): Open the given file in the desktop's default manner.
 *       - shell.trashItem(path): This moves a path to the OS-specific trash location (Trash on macOS, Recycle Bin on Windows, and a desktop-environment-specific location on Linux).
 *
 * net - Issue HTTP/HTTPS requests using Chromium's native networking library
 *     - The net module is a client-side API for issuing HTTP(S) requests.
 *     - It is similar to the HTTP and HTTPS modules of Node.js but uses Chromium's native networking library instead of the Node.js implementation, offering better support for web proxies.
 *     - It also supports checking network status.
*/

import { createHash, randomUUID } from 'crypto'
import { execFile } from 'child_process'
import { constants, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'fs'
import { catchFreezes } from './freeze-catch'
import { appendFile, copyFile, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'fs/promises'
import { convertOnMac, MAC_CONVERTS } from './mac-convert'
import { inPage, isShot, smaller, TURNS } from './webp'
import { keepShot } from './own-pictures'
import { writeWhole, writeWholeSync } from './write-whole'
import { basename, dirname, join, relative } from 'path'
import { uptime } from 'os'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
// The mark alone, black on clear at twice the menu bar's 18 points, for its template image.
import trayIcon from '../../resources/tray.png?asset'
import iconBronze from '../../resources/icon-bronze.png?asset'
import iconGold from '../../resources/icon-gold.png?asset'
import { registerUsage, type Via } from './usage'
import { resolveWaiting, resolveWithin } from './renames'
import { importApkg, HOLD_OVER, type ApkgAsk, type ApkgChoice } from './anki-apkg'
import { alreadyImported, blankNote, sourceChanged, captureText, changed, tellFolded, rescueDrawing, database, bookOpen, shutDatabase, importAnki, importBookmarks, importHighlights, importMarkdown, importNote, linkImported, recordOpen, registerCaptures, registerImportConversion, whenChanged, dropDuplicateTags, setImporting, quietly, type Imported } from './captures'
import { isPrivateFile, looksPrivate, withoutNotionId } from './import'
import { warmChrono } from './lazy/chrono'
import { warmEmoji } from './lazy/emoji'
import { warmZod } from './lazy/zod'
import { backupBase, backupDir } from './backup'
import { pageFor } from './pages'
import { lineAt, menuOpenFor, popupMenu, registerPopupMenu, type PopupLine } from './popup-menu'
import { hintRoom, type HintSide } from './hint-room'
import { registerLongNames } from './long-names'
import { registerSounds } from './sounds'
import { dailyGemOn, pillSits, putPill, timerRuns, nameLongOn, aiStudyOn, activeSession, extendRunning, whenNudge, atLogin, badge, tempusDots, boxAutoHide, boxOneLine, boxPlacement, gate, motionOn, openGoals, registerHome, registerHaligtree, tasksOutOfInbox, showStickies, stickyPrefs, wasTucked, toggleSafeMode, whenKeys, whenRecordings, whenIcon, appIcon, dockBadgeIs, recordingPrefs, type Recordings, type OpenGoal, whenSafeMode, whenStepAway, meetingSeen, quietSeen, whenGoals, setGoalBeacon, whenStickies, focusBubbleShown, focusToolsOn, whenFocusShows, sleepChoice, startLook, sunPlace } from './haligtree'
import { daysLeft, percent, tempus, wayThrough } from './goal-days'
import { cardComesDown } from './goal-tuck'
import { buttonDown, cursorAgain, cursorInBackground, cursorShown, sinceClick, tap, tapKinds, taps } from './haptic'
import { QUIET, fetchOutside, isOutside, setOutsideAgent, whyNot } from './outside'
import { registerNotes } from './notes'
import { pageColour, registerPageColour, wearsPage } from './page-colour'
import { fitSmall, isSmall, registerSmallWindows } from './small-window'
import { registerGroups } from './groups'
import { registerSections } from './sections'
import { registerFolders } from './folders'
import { oneNoteAtStart } from './one-note-start'
import { linkOpened } from './link-opens'
import { keptThingsAtStart, questionsApartAtStart } from './kept-things-start'
import { forgetGonePicks } from './picks'
import { registerProjects } from './projects'
import { registerStartFresh } from './start-fresh'
import { registerArchive } from './archive'
import { registerFolderGems } from './folder-gems'
import { registerPeriods } from './periods'
import { registerReport } from './report-ask'
import { nextMilestones, registerMilestones } from './milestones'
import { peopleNow, registerEvents, whenEvents } from './events'
import { followEvents, forgetAnyway, setSignal, showAnyway, shownAnyway, watchMac, whenMeeting } from './in-meeting'
import { anywayKept, deskAway } from './meeting-away'
import { registerReadingQueue } from './reading-queue'
import { registerReadTime } from './read-time'
import { registerStatsMore } from './stats-more'
import { registerPractices, whenPracticeOffer, type Offer } from './practices'
import { registerIssues } from './issues'
import { brief, clock, dayKey, dayMonth, dayName, daysAgo, howLong, num, useTwelveHour, plural } from './dates'
import { macTwelveHour } from './mac-clock'
import { registerScenery, sceneryDir, startCopies } from './scenery'
import { celebrationFile, registerCelebrations } from './celebrate'
import type { Nudge } from './nudge'
import { firstRun, isWelcoming, keepWindowBeforeWelcome, noteChord, welcomeBoxSpot, windowBeforeWelcome, pretendTaken, registerOnboarding, whenWelcoming, whereTray } from './onboarding'
import { registerUnused } from './unused'
import { registerSmallerPictures } from './smaller-pictures'
import { registerMedia } from './media'
import { registerPickFiles } from './pick-files'
import { collecting, keepPicturesWith, registerCollect, startCollect, stop as stopCollect, toggleCollect, whenCollecting } from './collect'
import { registerTranscribe } from './transcribe'
import { meetingNow, meetingState, registerMeeting, startMeeting, stopMeeting, type Live } from './meeting'
import { Stopped, begin, end as endJob, registerJobs } from './jobs'
import { registerLabels } from './labels'
import { registerLookUp } from './look-up'
import { registerDefaultApp } from './default-app'
import { readCopy, registerPdfText } from './pdf-text'
import { registerStudyAi, registerUnderstand } from './understand'
import { registerServices, whenFilesSent } from './services'
import { registerShare } from './share'
import { registerIphone } from './iphone'
import { registerSpotlight, SPOTLIGHT_ITEM } from './spotlight'
import { registerDictation } from './dictation'
import { floatingPanel, glassShapes, nonActivating, registerGlass, claimForce, stationary, watchForce, watchScroll, windowsNow, notchOn, frontApp, handFront } from './glass'
import { coversScreen, fillsEdge, NOTCH, NOTCH_WINDOW, notchMiddle, notchTall, STEP, TIMER_ROOM } from './notch-place'
import { timerDrop, type TimerPlace, type TimerWhere } from './timer-place'
import { dailyGem, dailyState, dailyWaits, gemSaid, stillGem, type DailyGem, type GemAsk } from './daily-gem'
import { plainOf, stopGem, unstopGem, type Stopped as GemStopped } from './kept-things'
import { keyIds } from './book-feed'
import type { NotchRing, NotchState, RingWords } from './goal-glance'
import { registerPeople } from './people'
import { registerSources } from './sources'
import { registerCite } from './cite'
import { registerDated } from './dated-notes'
import { registerMoods } from './day-moods'
import { registerDaySky } from './day-sky'
import { registerFeed } from './feed'
import { noteTyped, registerInsights } from './insights'
import { growFrom } from './grow'
import { grab, whenLetGo } from './hand'
import { hideGuides, readyGuides, showGuides } from './guides'
import { CARRIED, LEAVE, SNAP, cameOnto, guideLines, lineUp, type Held, type Line, type Lined, type Reach } from './snap-lines'
import { throwSpot } from './throw-spot'
import { CORNERS, REST_MS, beside, besidePill, clearPlace, cornerPlace, overlaps, topPlaces, type Corner } from './step-aside'
import { stickyKindWord } from './sticky-kind'
import { cardInView, cardOf, inOutCubic, onFrames, outCubic, outQuart, paceBy, rubber, settle as overshoot, tween, type Inset } from './sticky-place'
import { registerDefine } from './define'
import { registerPrivateLock } from './private-lock'
import { findVaultNotes, isVault, keepFile, registerObsidian, vaultChoices, vaultRoots, whyShut } from './obsidian'
import { bringAppleNotes, notesReader, type NotesFolder } from './apple-notes'
import { keepImport, lastImport } from './import-undo'
import { fileIntoGroups, filedSaid, folderFinder, importFolder, registerNoteImports, type ImportKind } from './note-imports'
import { assetsDir, known, lookAhead, registerPictures, smallCopy } from './pictures'
import { coveredPicture, engraving } from './engraved'
import { registerPictureSight } from './picture-sight'
import { registerContacts } from './contacts'
import { registerPermissions } from './permissions'
import { letWebPictures } from './web-pictures'
import { registerSessionLog, sleptThrough } from './session-log'
import { registerOverrun } from './overrun'
import { registerSiteBlock } from './site-block'
import { cameraAccess, displayOf, noteScreenAtStart, privacySettings, screenAccess, shootArea, shootScreen, tuckedWindow, unseen } from './shots'
import { registerFocusStats } from './focus-stats'
import { registerSimilar } from './similar'
import { registerOffers } from './offers'
import { allPlaces, sunToday } from './sun'
import { registerJournal } from './journal'
import { registerPdfHighlights } from './pdf-highlights'
import { registerReadingShelf } from './reading-shelf'
import { kindByEnd, pdfsToFind } from './find-files'
import { addMedia, keptSmaller, keptWhole, turnedCopy } from './media'
import { PICTURE_END, PICTURE_ENDS, addSaid, anyOf } from './media-words'
import { registerWebArticles } from './web-articles'
import type { Missed } from './article-clean'
import { articleNames } from './article-names'
import { registerFreeSites } from './free-sites'
import { registerWordLog } from './word-log'
import { registerSite } from './site'
import { frostWindow, registerFrost } from './frost'
import { BOOK, SANDBOX, arrived, barsHere, assetElsewhere, carriesWelcome, handedOff, windingDown, onHandOff, realRoot, registerSandbox, relaunch, restartNow, useDataFolder } from './sandbox'
import { shortPath, untoldMove } from './old-data'
import { openOutside, showOutside } from './app-folder'
import { books, copyBook, here, nameOf, nextImport, registerBooks } from './books'
import { idThumbs, videoId, wideThumb } from './video-thumbs'
import { DOC_ENDINGS, importBib, importEpub, importWord, isBib, isEpub, isWord } from './doc-imports'
import { busy } from './busy'
import { decodeHTML } from 'entities'
import { setAppMenu, wearReaders } from './app-menu'
import { pasteboard } from './pasteboard'
import { clip, cut, quoted } from './clip'
import { ANSWER } from './waits'
import { APP_NAME } from './name'
import { registerSpelling, wakeSpelling } from './spell-check'
import { siteIcon, siteSaid } from './site-hosts'
import { byPlace, heldInWelcome, isKey, readLayout, stepOf } from './key-press'

// Every module above has run: main's code is read (start-times.ts).
reached('code')

/* The standard electron app file structure:
 * One folder, named after your app
 `app.getPath('userData')` - That is the only place you write. It resolves per machine:
        macos - `~/Library/Application Support/haligtree`
        linux - `~/.config/haligtree`
        windows - `%APPDATA%\haligtree`
 `userData` is a label you ask for, not a folder name. The name on disk is your app's name from `package.json`.
 You share it with Chromium
 Chromium writes a bunch of its own housekeeping items/files into that same folder:
        `Cache`, `Cookies`, `Preferences`, `Local State`, `Local Storage`, `Session Storage`, `GPUCache`, `blob_storage` and friends. Your files sit beside them. There is no way around that, because there is one folder.

 rule of thumb:
 - One clearly-named entry per kind of thing.
 - Note: Renaming after you ship strands data.
```
 haligtree/
 ├── assets/          ← one entry, holds hundreds of images, audios etc
 ├── {any other custom folder e.g notes/, tasks/ }/           ← one entry, holds every note
 ├── app.db           ← one file, obviously yours
 └── Cache/  Cookies  Preferences  …Chromium's
 ```
 At some point folders stop being the right shape.
        One file per record works because a note stands alone.
        Once you have tasks that belong to projects, that carry labels, that reference each other, you start wanting questions like "every task due this week across all projects".
        Answering that by opening every file and checking it works until it does not.
 That is when a database takes over:
 ---
 haligtree/
 ├── app.db      ← tasks, projects, labels, notes, all of it
 ├── assets/     ← images stay as files
 └── Cache/  Cookies  …
        notes/ does not get renamed then.
        It disappears, and notes become rows alongside everything else.
        assets/ stays, because images are the one thing that does not belong in a database.
 ---
 A single file at the top is fine. Two hundred is not. A lone `app.db` needs no folder wrapped round it.
 The only hard part is never reusing a name Chromium already took, from the list above.
  Which label for which job:
        userData: database, settings, user files
        cache: thumbnails, downloaded previews
        temp: scratch files you delete yourself
 The system can clear `cache` without asking. Nothing you would miss goes there.
 ---
 Big files and databases
  A database is one file at the top of `userData`.
  Keep large binary things out of it. Save the image as a file in `assets/` and store only its name in the database, which is what haligtree already does. Past roughly 100KB a file beats a database row, and it keeps the database small enough to copy and back up.
 Two things that will bite you
  Never write next to the app itself.** On a Mac the app bundle is signed and read-only, and the code sits inside a sealed archive. It works while you develop and fails on a real install.
        Renaming the app orphans everyone's data.
        The folder is named after the app. Change the name and every user gets a fresh empty folder, with their old one stranded.

 Where haligtree stands:
       You have `assets/` and `notes/`, and nothing else. No database, no settings file.
       If you add either, they go at the top of the same folder as `app.db` and `config.json`, and nothing else moves.

 The escape hatch, for later
 ```app.setPath('sessionData', somewhereElse)```
        Those two dozen files in your folder are not yours.
        They belong to the browser engine inside Electron.
        Your app is a browser window, so it quietly builds up the things browsers build up: cookies, caches, local storage, preferences.
        Electron calls that whole pile the session data, and it has to live somewhere.
        By default, that somewhere is the same folder as your own files.
        That is the only reason Cookies and Cache sit next to notes/ and assets/.
        It is a default, not a law.
**/
// Where dropped and pasted images live.

/**
 * Images are addressed by the hash of their bytes, not by name.
 *
 * A pasted image has no filename at all, and the same screenshot dropped into
 * three notes should not be stored three times. The hash solves both, and makes
 * the write idempotent: the same bytes always produce the same file.
 */
/** The largest picture a link card keeps, in bytes. */
const PICTURE_CAP = 10_000_000
/** Run in a hidden page before it is printed or pictured: every picture loaded and decoded, every face in. */
const PICTURES_IN = "Promise.all([...document.images].map((one) => one.decode().catch(() => 0))).then(() => document.fonts.ready)"

const EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  // Not a registered type, but common: plenty of servers send it.
  'image/jpg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/avif': 'avif',
  'image/bmp': 'bmp',
  'image/apng': 'png',
  'image/vnd.microsoft.icon': 'ico',
  'image/x-icon': 'ico'
}

// A test run's app goes when the run does: if the probe that launched it is
// killed outright (kill -9, a crashed runner), nothing is left to close it,
// and it sat on as "Sandbox · 1 due" in the menu bar. Its parent gone, it quits.
// A run started by a book switch (sandbox.ts relaunch) is the child of the run it replaces, which goes on purpose.
if (process.env.HALIGTREE_QA_AWAY && !process.env.HALIGTREE_ARRIVAL) {
  const parent = process.ppid
  setInterval(() => process.ppid !== parent && app.exit(0), 2000).unref()
}

// invents custom 'scheme' (address type) like https:// but private to haligtree
// allows app to point to assets without specififying absolute locations on disc
// instead of file:///Users/{username}/Library/Application Support/haligtree/assets/abc.png this allows for
// haligtree://assets/abc.png
// obviously the 'file://' path would only work on my machine
// when the window asks for an address, app will look up where its data folder lives and read the file
// `standard: true` - dicates that address is shaped like a normal web address, e.g haligtree://assets/abc.png splits into a part before the slash and a part after
//                    without it, the string is treated like one lump of text
// `secure: true` - says treat it as trustworthy (like https) , without it browser will refuse and not trust files from this scheme
// needs to run before the app (outside of app.whenReady()) is ready because, the browser engine builds its list of known address types once, as it starts
protocol.registerSchemesAsPrivileged([
  // `stream`, so a stored video or recording can play (and seek) in a note;
  // `supportFetchAPI`, so the PDF reader can fetch a stored PDF's bytes.
  { scheme: 'haligtree', privileges: { standard: true, secure: true, stream: true, corsEnabled: true, supportFetchAPI: true } },
  // The first name, still answered: older backups and exported notes hold
  // mindflow:// links, and a restored one should still show its pictures.
  { privileges: { standard: true, secure: true, stream: true, corsEnabled: true, supportFetchAPI: true }, scheme: 'mindflow' }
])

/** The capture box's sizes: the toolbar's expander changes the height, the side panel the width. */
// Wide enough for the box and its side panel, open to start; just the box once ⌘\ hides it.
const WIDTH = 640
const WITH_PANEL = 1080
const SIZES = {
  compact: { width: WIDTH, height: 600 },
  expanded: { width: WIDTH, height: 816 }
}
/**
 * The box opens short, as Linear's "New issue" does: room for two lines, the
 * fields and the footer. It grows down with what is written, up to the
 * compact size, and the note scrolls from there. The page measures what it
 * needs and says so (window:fit); the panel and the expander go to their full
 * height whatever is written.
 */
const FIT_MIN = 280
/** "One line to start": the pill, as short as its one line (PILL in fit-box). */
const PILL = 56
/** What the writing asks for, as the page last measured it. */
let fit = FIT_MIN
/** The side panel and the expander, as the page last asked. */
let panelOpen = false
let expandedNow = false
/**
 * The side panel as the box wears it now: never while the welcome runs, which
 * teaches the small box alone. Your own choice (panelOpen) is kept for after. "One line to start" says the panel is
 * open only when ⌘\ (or its button, or the pinned chip) grows the pill into the box with it.
 */
const panelShown = (): boolean => panelOpen && !isWelcoming()
/** How wide the box should be now: one of its two widths, never one a glide left it at. */
const boxWidth = (): number => (panelShown() ? WITH_PANEL : WIDTH)
/** How tall the box should be now. */
const boxHeight = (): number =>
  expandedNow ? SIZES.expanded.height : panelShown() ? SIZES.compact.height : Math.round(Math.min(SIZES.compact.height, Math.max(boxOneLine() && !isWelcoming() ? PILL : FIT_MIN, fit)))
/** For the probes: what main holds of the box's size, to set beside what the page shows (qa/pill-polish.mjs). */
;(globalThis as { haligtreeGlass?: () => unknown }).haligtreeGlass = () => [...glassShapes.entries()]
/** For the probes: the box stepping aside as a click close by makes it (stepAside reads the pointer, which a parked run
 * cannot place), that way (qa/box-place.mjs). */
;(globalThis as { haligtreeBoxStepAside?: (dx: number, dy: number) => void }).haligtreeBoxStepAside = (dx, dy) => void (prompt && !prompt.isDestroyed() && throwBox(prompt, dx, dy, 0, true))
;(globalThis as { haligtreeBoxSize?: () => Record<string, unknown> }).haligtreeBoxSize = () => ({ fit, expanded: expandedNow, panelOpen, panelShown: panelShown(), height: boxHeight(), card: prompt && !prompt.isDestroyed() ? prompt.getBounds() : null, focused: BrowserWindow.getFocusedWindow()?.webContents.getURL().replace(/^.*\//, '') ?? null })

/** Keys as Settings writes them (⌥⌘S) in Electron's words (Alt+Command+S); null for none, or two in a row. */
function accelerator(keys: string | null | undefined): string | null {
  if (!keys || keys.includes(' ')) return null
  const base = keys.replace(/^[⌃⌥⇧⌘]+/, '')
  const mods = keys.slice(0, keys.length - base.length)
  const names: Record<string, string> = { '↵': 'Return', Esc: 'Escape', '⇥': 'Tab', '⌫': 'Backspace', '↑': 'Up', '↓': 'Down', '←': 'Left', '→': 'Right', '+': 'Plus', '−': '-', '?': 'Shift+/', '#': 'Shift+3' }
  const words = [['⌃', 'Control'], ['⌥', 'Alt'], ['⇧', 'Shift'], ['⌘', 'Command']].filter(([glyph]) => mods.includes(glyph)).map(([, word]) => word)
  return [...words, names[base] ?? base].join('+')
}

/** The keys you chose in Settings (default keys: yours, or null for none), for the menus' labels. */
let chosenKeys: Record<string, string | null> = {}
/** Takes the shortcuts heard in every app again, once they are first taken. */
let takeAgain = (): void => undefined
let layoutNow = ''
// What each key types on this keyboard, told as a window comes to the front (lib/keys.ts): a person switches keyboards.
ipcMain.handle('haligtree:keys:layout', (_event, typed: [string, string][]) => {
  const now = JSON.stringify(typed)
  if (now === layoutNow) return
  layoutNow = now
  readLayout(new Map(typed))
  takeAgain()
})
/** A menu item's key as you press it now: your own if you changed it, none if you cleared it. */
const chordFor = (made: string): string | undefined => accelerator(made in chosenKeys ? chosenKeys[made] : made) ?? undefined

/**
 * Where the window was when it was last put away.
 *
 * macOS usually hands a hidden window back where it was, but not always: shown
 * again it lands on whatever Space is in front, and a tiling manager or a
 * second display can have moved it in the meantime. Remembering it here means
 * the window comes back where you left it however it was hidden - the key, the
 * red dot or Escape.
 */
let lastBounds: Electron.Rectangle | null = null

/**
 * Dialogs open right now. The box closes itself when it loses the focus, and
 * a file or message dialog takes it, so while one is up that waits.
 */
let dialogs = 0
/**
 * The Mac's own dialogs, under the count. A test run gets them as globalThis.nativeDialog, to put a stand-in in place
 * of the sheet while the count and the box's staying stay real (a stand-in for `dialog.showOpenDialog` itself skips
 * both, and the box going away behind a dialog went unseen).
 */
const nativeDialog: Record<string, (...args: unknown[]) => Promise<unknown>> = {}
if (process.env.HALIGTREE_QA_AWAY) (globalThis as { nativeDialog?: typeof nativeDialog }).nativeDialog = nativeDialog
for (const name of ['showOpenDialog', 'showSaveDialog', 'showMessageBox'] as const) {
  nativeDialog[name] = dialog[name].bind(dialog) as (...args: unknown[]) => Promise<unknown>
  ;(dialog as unknown as Record<string, unknown>)[name] = async (...args: unknown[]) => {
    dialogs += 1
    // Asked for from the box, which takes the keys without making Haligtree the
    // active app: brought forward first, or the dialog can open behind.
    if (prompt?.isFocused()) app.focus({ steal: true })
    try {
      return await nativeDialog[name](...args)
    } finally {
      dialogs -= 1
    }
  }
}

/** The Haligtree window that had the keys when the box was summoned; none when another app had them. */
let cameFrom: BrowserWindow | null = null
/** The app in front when the box was summoned, by its process id. */
let cameFromApp = 0

/** Put it away, keeping its place. Shared by the key, Escape and the dot. */
function hideWindow(win: BrowserWindow): void {
  // A glide under way lands first, so the window is put away at its new size.
  if (pending?.win === win) (arriving?.(), settle())
  // A throw under way lands too: put away where it was going, never left gliding while away.
  if (win === prompt) throwLand?.()
  // Where the welcome put it is the welcome's, not where you left it.
  if (!(win === prompt && welcomeBoxSpot())) {
    lastBounds = win === prompt ? placedAt(boundsOf(win)) : boundsOf(win)
    if (win === prompt) (keepPlace(lastBounds), (dodged = null))
    // A screen it was thrown to keeps where it was left there, moved since or not.
    const on = screen.getDisplayMatching(lastBounds).id
    if (thrownSpots().has(on)) keepSpot(on, lastBounds)
  }
  // Told before it goes, so the page can clear itself while hidden and come
  // back already blank rather than showing the old note for a frame.
  win.webContents.send('window:hiding')
  // Put away, the box hands the focus back to the app you came from, not to a
  // sticky: macOS passes it to the app's next window, so for a moment no
  // sticky can take it (the main window still can, if you came from there).
  // Put away by a key while it had the keys: back to the Haligtree window you
  // came from, if you came from one. From another app, there is nothing to
  // hand back: the box never took the focus from it (see `type: 'panel'`).
  const back = win === prompt && win.isFocused() && cameFrom && !cameFrom.isDestroyed() && cameFrom.isVisible() ? cameFrom : null
  // Made the active app while the box was up (a dialog asked from it, a press on the Dock), Haligtree has the front to
  // hand back after all: to the app you came from, by name. Left to the Mac it went to whichever app was next in its own
  // order, and a window manager followed that one to another workspace (the owner, 20 Dec: from the browser on
  // workspace 1, ⌘. "took me" to Ghostty on 2).
  if (win === prompt && win.isFocused() && !back && cameFromApp && cameFromApp !== process.pid) {
    const from = cameFromApp
    const active = app.isActive()
    if (active) handFront(from)
    // Another app in front after all: kept in the logs (box-front.log), since it happens to the owner only now and then.
    setTimeout(() => {
      const to = frontApp()
      if (to !== from) void appendFile(join(app.getPath('logs'), 'box-front.log'), `${new Date().toISOString()} came from ${from}, went to ${to}, Haligtree active: ${active}\n`).catch(() => undefined)
    }, 600)
  }
  cameFrom = null
  const notes = win === prompt ? [...stickies.values()].filter((one) => one !== back && !one.isDestroyed() && one.isFocusable()) : []
  for (const one of notes) one.setFocusable(false)
  win.hide()
  back?.focus()
  if (notes.length) setTimeout(() => notes.forEach((one) => one.isDestroyed() || one.setFocusable(true)), 400)
  // The welcome brings its words back where the box was.
  if (win === prompt && home && !home.isDestroyed()) home.webContents.send('onboarding:box-away')
}

/**
 * The box is summoned many times a day, so it appears at once with the caret
 * ready, never fading up: the sound alone says it is alive (Rauno: what is
 * done hundreds of times should barely move). A resize glides instead (reshape),
 * on the display's own frames (the clock in sticky-place.ts); this stops it.
 */
let arriving: (() => void) | undefined
/**
 * The size a glide is on its way to, before it lands: what the next
 * resize must start from, or two quick presses read the old size and undo
 * each other.
 */
let pending: { win: BrowserWindow; bounds: Electron.Rectangle } | null = null
/** Where the window is, or is about to be. */
const boundsOf = (win: BrowserWindow): Electron.Rectangle => (pending?.win === win ? pending.bounds : win.getBounds())
/** A glide cut short (the window hidden, or shown again) still lands its size. */
function settle(): void {
  if (pending && !pending.win.isDestroyed()) pending.win.setBounds(pending.bounds, false)
  pending = null
  const done = landed
  landed = null
  done?.()
}
/** Told when the glide under way lands, or is cut short. */
let landed: (() => void) | null = null
function arrive(win: BrowserWindow): void {
  arriving?.()
  settle()
  win.setOpacity(1)
  // Haligtree stays in the Dock while the box is up: it is marked a floating panel (floatingPanel, below), which window
  // managers leave alone whatever kind of app it belongs to. It used to step out of the Dock for the moment it was up,
  // AeroSpace's rule for a window it leaves alone, and to be moved to your workspace when AeroSpace had filed it anyway.
  win.show()
}

/** The Dock wears the icon chosen in Settings; run from source, it would otherwise be Electron's own. Not before the settings are open. */
let iconReady = false
// Each picture read once, at the Dock's largest size (128 points, 256 pixels on a Retina screen):
// handed the 1024px file, every putting-on held up the whole app for about 65ms.
const dockIcons = new Map<string, Electron.NativeImage>()
function wearIcon(): void {
  // Never once the book is shut: switching books shuts the one left just before its run exits, and a redraw queued as
  // quick capture went away then read the icon setting from the shut book and crashed the run on its way out (the
  // owner, 7 Dec: "why does the app crash now, when i try to switch to the sandbox").
  if (!iconReady || !app.dock || !bookOpen()) return
  const path = appIcon() === 'gold' ? iconGold : iconBronze
  if (!dockIcons.has(path)) dockIcons.set(path, nativeImage.createFromPath(path).resize({ width: 256, quality: 'best' }))
  app.dock.setIcon(dockIcons.get(path)!)
}

/** Motion off in Settings, or Reduce motion on in the Mac's Accessibility settings. */
// The app's theme decides the frosting behind every window, not the system's: see-through, the text sits on it.
// A solid theme hides it, so then the Mac's own look is followed and its dialogs (Save, Open) and menus match the
// Mac. Worn again when that setting changes.
let worn = { mode: 'dark', solid: false }
const wear = (): void => void (nativeTheme.themeSource = worn.solid ? 'system' : worn.mode === 'light' ? 'light' : 'dark')
/**
 * A sticky chord from anywhere (⌃⌥⌘N) is under way: what it does lands at once, as Motion off
 * does, since a key is pressed many times a day and should never wait on a glide. The menu bar's items still glide.
 */
let byKey = false
const keyed = (run: () => void) => (): void => {
  byKey = true
  try {
    run()
  } finally {
    byKey = false
  }
}
const stillness = (): boolean => byKey || !motionOn() || systemPreferences.getAnimationSettings().prefersReducedMotion
/** How long a glide takes: quick, since a key asks for it, but long enough for the eye to follow. */
const GLIDE = 240

/**
 * A new size or place as one continuous glide, the way a Mac window zooms.
 *
 * The box's card moves a little every display frame inside its window, which
 * itself never moves (overhang), easing out (most of the way at once,
 * settling gently), and stays fully drawn throughout: no fade, no blink.
 *
 * Started again mid-way, it starts from where the card is now, never from
 * where it was going, so pressing twice turns it round without a jump. At
 * once with Motion off, Reduce motion on, or the window not on screen.
 * Resolves once the card has its new bounds.
 */
function reshape(win: BrowserWindow, bounds: Electron.Rectangle, snap = false): Promise<void> {
  arriving?.()
  // Turned round mid-way: the old target is dropped, not landed.
  const before = landed
  landed = null
  pending = null
  before?.()
  if (snap || stillness() || !win.isVisible()) {
    win.setBounds(bounds, false)
    return Promise.resolve()
  }
  const from = win.getBounds()
  pending = { win, bounds }
  return new Promise((resolve) => {
    landed = resolve
    // Paced on the display's frames, shared with every other window glide.
    arriving = tween(GLIDE, (t) => {
      if (win.isDestroyed()) {
        arriving = undefined
        pending = null
        landed = null
        resolve()
        return false
      }
      // Ease-out quart: quick off the mark, as anything a key asks for should be.
      const k = outQuart(t)
      const at = (a: number, b: number): number => Math.round(a + (b - a) * k)
      const next = { x: at(from.x, bounds.x), y: at(from.y, bounds.y), width: at(from.width, bounds.width), height: at(from.height, bounds.height) }
      const now = win.getBounds()
      if (!sameBox(now, next)) win.setBounds(next, false)
      return true
    }, () => ((arriving = undefined), settle()))
  })
}

/** The box's page has drawn itself (its first size report): until then ⌘. waits, or it shows an empty frosted panel. */
let promptPainted = false
let promptWaiting: (() => void) | null = null

/**
 * Show it, or put it away if it is already in front.
 *
 * Only when it is *in front*: pressing the key while another app has the
 * focus should bring this one forward, not hide the window you were about to
 * type into. A window can be visible and still be behind everything.
 */
function toggleWindow(): void {
  // Not made yet (it is made just after the main window) or still loading (a
  // first run after a build parses all the code afresh): shown the moment it
  // has drawn itself, never as an empty frosted panel.
  if (!prompt) createWindow()
  const win = prompt
  if (!win) return
  if (!promptPainted) {
    promptWaiting = () => toggleWindow()
    // A page that never reports (it crashed) still comes up, rather than ⌘. doing nothing.
    setTimeout(() => !promptPainted && promptWaiting && ((promptPainted = true), (promptWaiting = null), toggleWindow()), 4000)
    return
  }

  if (win.isVisible() && win.isFocused()) {
    hideWindow(win)
    return
  }

  // Which Haligtree window had the keys, if any, before the box takes them.
  const before = BrowserWindow.getFocusedWindow()
  if (before !== win) cameFrom = before
  if (!win.isVisible()) cameFromApp = frontApp()
  // Summoned while thrown aside and still on its way (kept open, it steps aside as you click away): there first.
  throwLand?.()
  // Before showing it, or you watch it arrive in one place and move to another.
  // Checked against the screen as it is now: a display can have been unplugged
  // while the window was away.
  // Where Settings says, the screen you are on by default.
  const { place, top } = summonedAt(win)
  dodged = null
  // Its top is where it was put, unless the screen's bottom pushed it up.
  anchor = { y: top, became: place.y }
  const now = boundsOf(win)
  const moved = !sameBox(place, now)
  if (moved) {
    // Where the panel opened from moves with it, so closing the panel
    // still lands where it should.
    const dx = place.x - now.x
    if (panelFrom) panelFrom = { x: panelFrom.x + dx, became: panelFrom.became + dx }
    placeCard(win, place, true)
  }
  // The card's new place and its hint's side, drawn by the page while the box is still away, and shown only once it
  // has, so the card never jumps as it opens (qa/hint-room.mjs).
  const roomed = roomForHint(win, place, moved)
  // An old draft set aside, the box drawn fresh at its new size, before it shows.
  const aside = win.isVisible() ? null : asideFirst(win)
  if (roomed || aside) return void Promise.all([roomed, aside]).then(() => win.isDestroyed() || showPrompt(win))
  showPrompt(win)
}

/** The box shown where it was just put. */
function showPrompt(win: BrowserWindow): void {
  // For the probes: what the box showed as it came on screen (qa/pill-first-open.mjs).
  if (process.env.HALIGTREE_QA_TRACE && !win.isVisible()) win.once('show', () => qaTrace('prompt', win, { painted: promptPainted }))
  arrive(win)
  // Its guides ready before it can be carried (guides.ts).
  readyGuides()
  recordOpen('prompt')
  beaconMoment('open')
  win.webContents.send('window:shown')
  // The welcome listens for the box, so its keycaps press down even when the
  // key went to another app.
  if (home && !home.isDestroyed()) home.webContents.send('onboarding:box')
  // The keys, without bringing Haligtree forward: the box is a panel, so the app
  // you are in stays the active one and the main window stays where it is,
  // behind it. No `app.focus` here, which would raise every Haligtree window.
  win.focus()
}

/**
 * Load the app's page into a window. The query says which view it is, since
 * that is the one thing a fresh renderer can read about itself before any of
 * ours has run. Each kind of window has a page of its own (`pageFor`), so it
 * loads only its own code.
 */
/**
 * Quick capture's window, out of every window manager's reach (the owner, 7 Dec: "hate that we have had to run multiple
 * patch jobs just to get haligtree to work well with aerospace ... dont want this to become the norm"): one see-through
 * window the size of the whole screen the box is on, made once and never moved or resized by the app while it is there,
 * so a window manager has nothing to follow, tile or put back. The card is what you see and move: the page draws it
 * inside the window (the room round it is #root's padding, main.css), and every click off the card passes through to
 * the app under it (passThrough). Every size and place main reads or sets on the window (getBounds, setBounds,
 * getPosition, setPosition, getSize, setSize) is its card's: setting one moves the card inside the frame and tells the
 * page (`window:room-hint`), which draws it there on its next frame. Only a card taken to another screen takes the
 * frame with it, to that whole screen. Its page's own frame (getContentBounds) stays the window's.
 *
 * `shiftX`, `shiftY`: how far the card runs past the screen's edge (carried there, or tucked aside for a screenshot,
 * shots.ts). It keeps its size: laid out against that edge, and the whole page shifted past it (main.css, data-shifted),
 * as a window past the edge was.
 */
type Room = { left: number; top: number; right: number; bottom: number; shiftX?: number; shiftY?: number }
const rooms = new WeakMap<BrowserWindow, Room>()
/** Each such window's frame, as the app set it: never read back from the window, which a test run parks off screen. */
const frames = new WeakMap<BrowserWindow, Electron.Rectangle>()
/** The room the box keeps round its card on every side: its controls above it (Spotlight's way), a menu's foot and its shadow. */
// Above, exactly the round controls' row and its 8px gap over the card (main.css, .mf-top): main keeps that much of the
// screen above the card (BOX_ABOVE), so the controls are never under the menu bar.
const BOX_ROOM: Room = { left: 48, top: 40, right: 48, bottom: 48 }
const evenRoom = (px: number): Room => ({ left: px, top: px, right: px, bottom: px })
/** The frame a card at `card` is drawn in: the one it has while the card's middle is on it, else the whole screen the card is on. */
function frameFor(win: BrowserWindow, card: Electron.Rectangle): Electron.Rectangle {
  const was = frames.get(win)
  const x = card.x + card.width / 2
  const y = card.y + card.height / 2
  // A screen since unplugged or set to another size is no frame to keep.
  if (was && x >= was.x && x < was.x + was.width && y >= was.y && y < was.y + was.height && screen.getAllDisplays().some((one) => sameBox(one.bounds, was))) return was
  return screen.getDisplayMatching(card).bounds
}
/**
 * The card put at `to` inside its window: the room round it changes, the frame stays. Told to the page unless `quiet`
 * (⌘\'s move hands the page the room and draws the change itself, lib/box-morph.ts). True when the card went to
 * another screen and the frame with it.
 */
function placeCard(win: BrowserWindow, to: Electron.Rectangle, quiet = false): boolean {
  const frame = frameFor(win, to)
  const was = frames.get(win)
  const moved = !was || !sameBox(was, frame)
  if (moved) (frames.set(win, frame), BrowserWindow.prototype.setBounds.call(win, frame))
  const x = Math.max(frame.x, Math.min(to.x, frame.x + frame.width - to.width))
  const y = Math.max(frame.y, Math.min(to.y, frame.y + frame.height - to.height))
  rooms.set(win, { left: x - frame.x, top: y - frame.y, right: frame.x + frame.width - x - to.width, bottom: frame.y + frame.height - y - to.height, shiftX: to.x - x, shiftY: to.y - y })
  roomInEnv()
  // `moving`: the card moved or changed size where it is, never an open somewhere else (box.tsx).
  if (!quiet) win.webContents.send('window:room-hint', { ...rooms.get(win), side: hintSide ?? null, moving: true })
  return moved
}
function overhang(win: BrowserWindow, room: Room, frame: Electron.Rectangle): void {
  rooms.set(win, { ...room })
  frames.set(win, frame)
  const card = (): Electron.Rectangle => {
    const at = frames.get(win) ?? frame
    const r = rooms.get(win) ?? evenRoom(0)
    return { x: at.x + r.left + (r.shiftX ?? 0), y: at.y + r.top + (r.shiftY ?? 0), width: at.width - r.left - r.right, height: at.height - r.top - r.bottom }
  }
  const put = (next: Partial<Electron.Rectangle>): void => void placeCard(win, { ...card(), ...next })
  win.getBounds = card
  win.setBounds = put
  win.getPosition = () => [card().x, card().y]
  win.setPosition = (x: number, y: number) => put({ x, y })
  win.getSize = () => [card().width, card().height]
  win.setSize = (width: number, height: number) => put({ width, height })
}
/**
 * A window's own right-click menu, drawn by main (a sticky's). Chromium asks for it when the page leaves a right-click
 * alone. A right-click on a word is taken by the writing first, to ask whether the word is misspelt (its spelling rows
 * are the page's own menu); spelt right, the page passes the right-click on here (`menu:own`) and the same menu opens.
 */
type OwnMenuAsk = Pick<Electron.ContextMenuParams, 'x' | 'y' | 'isEditable' | 'selectionText'> & { editFlags: Pick<Electron.EditFlags, 'canCut' | 'canCopy' | 'canPaste'> }
const ownMenus = new WeakMap<Electron.WebContents, (params: OwnMenuAsk) => void>()
ipcMain.on('menu:own', (event, x: unknown, y: unknown, picked: unknown) => {
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return
  // The page's pixels to the window's (the app size, ⌘+). Asked from words you can write in: Paste is always there,
  // Cut and Copy when words are picked (the Mac picks the word under a right-click), as Chromium itself says it.
  const zoom = event.sender.getZoomFactor() || 1
  ownMenus.get(event.sender)?.({ x: Math.round(x * zoom), y: Math.round(y * zoom), isEditable: true, selectionText: typeof picked === 'string' ? picked : '', editFlags: { canCut: !!picked, canCopy: !!picked, canPaste: true } })
})
/**
 * What the box's page knows as it loads: the room its window keeps round the card, and with it
 * `side`: which side its hint room is on, set as it was made (createWindow);
 * `menu`: the room below the card it keeps for its own menus' feet, whatever a hint below adds to it (fit-box.ts);
 * `pill`: the pill's own width, so the page measures words wrapping only once the card is at it (App.tsx).
 */
const boxRoom = (): (Room & { side: HintSide; menu: number; pill: number }) | null => {
  const room = prompt && !prompt.isDestroyed() ? rooms.get(prompt) : undefined
  return room ? { ...room, side: hintSide ?? null, menu: BOX_ROOM.bottom, pill: WIDTH } : null
}
/**
 * The box's room written where its page reads it as it loads: the environment a window's process starts with, as
 * the book and the clock are (HALIGTREE_BOOK_HERE). The page asked for it with a call that waits on main, once per
 * load: the box stood still for as long as main was busy. Only the box has room (every other window is all card and
 * asks nothing); written before its page loads and again whenever the room or its hint's side changes, so a process
 * started later reads it as it is now. Not on the command line: a renderer process can be shared, and its arguments
 * with it.
 */
const roomInEnv = (): void => {
  const room = boxRoom()
  if (room) process.env.HALIGTREE_BOX_ROOM = JSON.stringify(room)
}
// The old way, for a box whose process was somehow started without it: a call that waits.
ipcMain.on('window:room', (event) => void (event.returnValue = (BrowserWindow.fromWebContents(event.sender) === prompt && boxRoom()) || evenRoom(0)))
/**
 * The side of the card its hint goes on (hint-room.ts says which), set as the box opens, and the card's new place if it
 * has one (`moved`), drawn by the page while the box is away. Resolves once it is drawn, so the card never jumps as it
 * opens; null when nothing changed, the usual case: the box opens where it did.
 */
function roomForHint(win: BrowserWindow, place: Electron.Rectangle, moved: boolean): Promise<void> | null {
  if (!rooms.has(win)) return null
  const { side } = hintRoom(place, screen.getDisplayMatching(place).workArea, BOX_ROOM, boxOneLine() && !isWelcoming())
  if (hintSide === side && !moved) return null
  hintSide = side
  roomInEnv()
  return drawnAway(win, 'window:room-hint', 'window:room-drawn', { ...rooms.get(win), side })
}
/** Asked of the box's page while it is away; resolves once the page says it has drawn what was asked. */
function drawnAway(win: BrowserWindow, ask: string, answer: string, payload?: unknown): Promise<void> {
  return new Promise((resolve) => {
    const done = (): void => (clearTimeout(late), ipcMain.removeListener(answer, heard), resolve())
    const heard = (event: Electron.IpcMainEvent): void => void (event.sender === win.webContents && done())
    // A page that never answers (it crashed) still shows.
    const late = setTimeout(done, 250)
    ipcMain.on(answer, heard)
    win.webContents.send(ask, payload)
  })
}
/**
 * When the box's draft turns into a leftover (an hour untouched, App.tsx LEFTOVER_AFTER), as its page said when it was
 * last put away. Opened after that, the page sets the draft aside and draws the box fresh before it shows: set aside
 * as it came on screen, the box showed the old words at their old height for a frame, then shrank to the empty pill.
 */
let leftoverAt: number | null = null
ipcMain.on('box:leftover-at', (event, at: unknown) => {
  if (prompt && event.sender === prompt.webContents) leftoverAt = typeof at === 'number' && Number.isFinite(at) ? at : null
})
/** The draft set aside before the box shows, when it is due; null when it is not. */
function asideFirst(win: BrowserWindow): Promise<void> | null {
  if (leftoverAt === null || Date.now() < leftoverAt) return null
  leftoverAt = null
  return drawnAway(win, 'window:set-aside', 'window:set-aside-drawn')
}
/** The side of the card the last open put its hint on. */
let hintSide: HintSide | undefined
/** The box's left edge at a new width as its panel opens or shuts: about its middle with Settings' "centred", else where it is. */
// Opening the side panel grows the box out on both sides, so it stays centred where it was; up and down it grows from its top.
const panelX = (card: Electron.Rectangle, width: number): number => Math.round(card.x - (width - card.width) / 2)
/**
 * The box's card at its new place inside its window (`to`, else where it is), for ⌘\'s move: main moves nothing on
 * screen and the page draws the change (lib/box-morph.ts). Gives back the room round the card and the window's size,
 * which the page lays itself out from; `resized` when the card went to another screen and the window with it.
 */
function within(win: BrowserWindow, to?: Electron.Rectangle): Room & { width: number; height: number; resized: boolean } {
  arriving?.()
  settle()
  const resized = !!to && placeCard(win, to, true)
  const frame = frames.get(win) ?? BrowserWindow.prototype.getBounds.call(win)
  return { ...(rooms.get(win) ?? evenRoom(0)), width: frame.width, height: frame.height, resized }
}
/**
 * The box's card at a new size or place in one frame (a line written, ⌃⇧F: keys, so at once): the page draws it, the
 * window stays exactly as it is. False while the welcome or a glide under way has it: main glides the card as before.
 */
function keptRoom(win: BrowserWindow, next: Electron.Rectangle): boolean {
  // A glide under way goes on from where it is.
  if (win !== prompt || !rooms.has(win) || isWelcoming() || win.isFullScreen() || pending?.win === win) return false
  placeCard(win, next)
  return true
}

function load(win: BrowserWindow, query = ''): Promise<void> {
  // The sandbox says so in every window's address, the one thing a page knows before it runs.
  if (SANDBOX) query = `${query || '?'}${query ? '&' : ''}sandbox=1`
  // Just restarted into (or out of) the sandbox: the main window finishes the moment the last run began.
  if (process.argv.includes('--show-home') && query.includes('view=home')) query += `&arrived=1&bars=${barsHere()}`
  const page = pageFor(query)
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    return win.loadURL(`${process.env['ELECTRON_RENDERER_URL'].replace(/\/$/, '')}/${page}${query}`)
  } else {
    return win.loadFile(join(__dirname, '../renderer', page), { search: query })
  }
}

/**
 * A drawing open in a window of its own.
 *
 * The note that opened it is remembered alongside, because the point is that
 * what you draw over there lands back in the block over here. The scene is
 * held too: the window asks for it once it has loaded, rather than being
 * handed it before it can listen.
 */
const drawings = new Map<
  string,
  {
    window: BrowserWindow
    note: Electron.WebContents
    scene: unknown
    picture?: string
    /** Whether the note took the last change: false once it went, and nothing is lost for that. */
    kept: boolean | Promise<boolean>
  }
>()

/** Open a drawing in its own window, or bring the one already open forward. */
function openDrawing(id: string, scene: unknown, note: Electron.WebContents, name = '', picture?: string): void {
  const open = drawings.get(id)
  if (open && !open.window.isDestroyed()) {
    open.scene = scene
    open.window.focus()
    return
  }

  const window = new BrowserWindow({
    width: 900,
    height: 650,
    show: false,
    title: 'Drawing',
    backgroundColor: pageColour(),
    autoHideMenuBar: true,
    // The app's own bar, as the main window has, not a grey system strip saying "Drawing".
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 14, y: 11 },
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: false }
  })

  wearsPage(window)
  const entry = { window, note, scene, picture, kept: true as boolean | Promise<boolean> }
  drawings.set(id, entry)
  window.on('ready-to-show', () => window.show())

  // The note has stepped back to being a picture while this is open, so it has
  // to be told when it can be drawn in again.
  const tell = (open: boolean): void => {
    if (!note.isDestroyed()) note.send('drawing:open', id, open)
  }
  tell(true)
  window.on('closed', () => {
    tell(false)
    // A moment for the last stroke, sent as the window closes, to arrive. If
    // the note was gone for it (closed, binned, or the block deleted), the
    // drawing is kept as a note of its own and the main window says so.
    setTimeout(() => {
      if (drawings.get(id) === entry) drawings.delete(id)
      void Promise.resolve(entry.kept).then((kept) => {
        if (kept) return
        rescueDrawing(entry.scene)
        const said = { text: 'Its note was gone, so the drawing is kept in the Inbox as “Drawing, rescued”', ok: true }
        void home?.webContents.executeJavaScript(`dispatchEvent(new CustomEvent('haligtree:said', { detail: ${JSON.stringify(said)} }))`).catch(() => undefined)
      })
    }, 600)
  })

  guard(window)
  // The note's name, for the window's own bar to say where the drawing lives.
  load(window, `?drawing=${encodeURIComponent(id)}${name ? `&in=${encodeURIComponent(cut(name, 80))}` : ''}`)
}

/**
 * What every window with an editor in it needs: links leave for the browser,
 * nothing navigates the page away, and Cmd+Q quits.
 */
function guard(win: BrowserWindow): void {
  const page = win.webContents
  // In safe mode no window is named after a note: a shared screen shows titles.
  page.on('page-title-updated', (event) => {
    if (!gate().blackout) return
    event.preventDefault()
    win.setTitle(page.getURL().includes('note=') ? 'Note' : APP_NAME)
  })
  // A file dropped outside the editable would otherwise navigate the window to
  // it, and nothing here is saved.
  page.on('will-navigate', (event, url) => {
    if (url !== page.getURL()) event.preventDefault()
    // An Anki deck dropped anywhere outside a note is imported.
    if (url.startsWith('file:') && /\.(apkg|colpkg)$/i.test(url)) void importFiles([fileURLToPath(url)])
  })

  // Editor content reaches this through window.open, so file: and whatever else
  // the OS would happily launch is dropped. The list mirrors the editor's own
  // isAllowedUri, minus the schemes nothing can open.
  const OPENABLE = ['http:', 'https:', 'mailto:', 'tel:', 'sms:', 'callto:', 'ftp:', 'ftps:']
  page.setWindowOpenHandler(({ url }) => {
    if (!OPENABLE.includes(URL.parse(url)?.protocol ?? '')) return { action: 'deny' }
    // Opened is read: a link of yours naming this page leaves Writing's "To read" (link-opens.ts).
    linkOpened(url)
    shell.openExternal(url)
    return { action: 'deny' }
  })

  // An accessory app has no menu bar of its own, so the one chord everybody
  // expects to end a program is not bound to anything. Taken from the window
  // rather than globally: Cmd+Q belongs to whichever app is in front.
  page.on('before-input-event', (event, input) => {
    // While the welcome runs, the keys that would open a panel, a search or
    // another page wait, in the box and the main window alike: a first-timer
    // pressing one by mistake is told so in a line, never taken somewhere else.
    // ⌘[ and ⌘] in the main window are the welcome's own Back and Next: they go on to its page, which holds them from the app.
    const step = page === home?.webContents && stepOf(input, true) !== 0
    if (input.type === 'keyDown' && isWelcoming() && !step && heldInWelcome(input, page === prompt?.webContents)) {
      event.preventDefault()
      page.send('onboarding:held')
      return
    }
    // A key typed: the Feed's insights ask nothing of Apple Intelligence while the person writes (insights.ts).
    if (input.type === 'keyDown' && !input.meta) noteTyped()
    if (input.type !== 'keyDown') return
    // Cmd+, opens Settings, as in every Mac app: from any window, typing or not.
    if (isKey(input, '⌘,')) {
      event.preventDefault()
      return sendHome('view', 'settings')
    }
    // Cmd+O opens the main window from the box, a sticky or a note's own window.
    // From the box it carries what you are writing with it (Arc's "Open in
    // Arc"): the page saves it and asks for the glide (`box:promote`).
    if (isKey(input, '⌘O') && home?.webContents !== page) {
      event.preventDefault()
      // A small window (small-window.ts) is the box's page: it carries its note to the main window the same way.
      if ((page === prompt?.webContents && prompt.isVisible()) || isSmall(win)) return page.send('box:promote-asked')
      return openHome()
    }
    if (!isKey(input, '⌘Q')) return
    event.preventDefault()
    quit()
  })
}

/** The capture prompt. Every other window is something else. */
let prompt: BrowserWindow | null = null
/** Notes in small windows of their own (small-window.ts), once the book is open. */
let smallWindows: ReturnType<typeof registerSmallWindows> | null = null
/** Words for the box to write in, sent before its page was listening. */
let seed: string | null = null
/** The box's promote glide under way (`box:promote`). */
let promoting: (() => void) | undefined

/**
 * The main window: every note, and one open beside the list.
 *
 * An ordinary window, buttons and all, so a tiling window manager files it
 * like any other. The prompt stays out of its reach because it has no close
 * button; this one has one, and is meant to be tiled.
 */
let home: BrowserWindow | null = null

/**
 * Open the main window on one thing. A page already listening is told now;
 * one still starting picks it up when it asks (`home:sent`), and only once.
 */
// A note chosen in Spotlight (spotlight.ts): opened in the main window. Its id is "type:id".
app.on('continue-activity', (event, type, info) => {
  if (type !== SPOTLIGHT_ITEM) return
  const id = String((info as Record<string, unknown>)?.kCSSearchableItemActivityIdentifier ?? '')
  const at = id.indexOf(':')
  if (at < 0) return
  event.preventDefault()
  sendHome(id.slice(0, at), id.slice(at + 1), undefined, 'other')
})

function sendHome(type: string, id: string, heading?: string, via?: Via): void {
  openHome()
  // A heading link's heading goes along, so the note opens there.
  const sent: [string, string, string?] = heading ? [String(type), String(id), String(heading)] : [String(type), String(id)]
  // How it was found again, for the usage counts (usage.ts): told just before, so the page it opens is counted with it.
  if (homeAsked && home) (via && home.webContents.send('usage:via', via), home.webContents.send('home:open', ...sent))
  else (sentTo = sent, (sentVia = via ?? null))
}

/**
 * ⌃⌥⌘S from anywhere: ⌘K comes up on “Start focus”'s lengths to pick (25 min,
 * 45 min, 1 h, or one typed) where quick capture's own ⌘K opens it, in the
 * main window; quick capture, up or away, is put away as for that ⌘K.
 */
function askFocus(): void {
  // The focus timer turned off: the key does nothing.
  if (!focusToolsOn()) return
  sendHome('search', 'focus')
}

/**
 * The focus timer: a small pill that floats over everything, the way Raycast
 * Focus shows one, until the session ends. Dragged anywhere; remembered.
 */
let focusPill: BrowserWindow | null = null
/** The pill's window at rest, the pill with room over it for its grabber and under it for its shadow (timer-shell.tsx); it grows down while the pill opens, and back after. */
const PILL_REST = 88
/** The pill itself in that window, at rest. */
const PILL_DRAWN = { x: 20, y: 14, width: 316, height: 46 }
/** Whether a session wants the pill up: safe mode hides it without forgetting. */
let focusWanted = false
/** The pill on screen: a session wants it, Settings has the bubble showing, and safe mode is off. */
// Never over the welcome: it fills the window, and a real session's bubble hanging over the film reads as part of it (and was cut off at its edge).
const pillUp = (): boolean => focusWanted && focusBubbleShown() && !gate().blackout && !isWelcoming()
// The welcome opening puts the bubble away; closing it brings the bubble back if a session still runs.
whenWelcoming((on) => {
  // The box draws its side panel only when the welcome is not running: told as it changes.
  if (prompt && !prompt.isDestroyed()) prompt.webContents.send('box:welcoming', on)
  // The welcome over, finished or skipped: its window, put in the middle of the screen for it, grows to the app's own size.
  if (!on) void growAfterWelcome()
  if (!focusPill || focusPill.isDestroyed()) return
  placeFocus()
  if (on) focusPill.hide()
  else if (pillUp() && timerWhere !== 'strip') focusPill.showInactive()
})
// The notch waits for the welcome too, unless a card made in it already has its ring there.
whenWelcoming(() => tellNotch())
type NotchBox = { left: number; width: number; height: number }
/**
 * A screen's notch, as the Mac says it (glass.ts `notchOn`), the menu bar beside it as its height. It was guessed from
 * a menu bar of 30 points or more, which larger text or a scaled screen has with no notch at all (the owner, 20 Dec:
 * "i smell hardcoding"). HALIGTREE_QA_NOTCH stands one in, for testing on a Mac without; set to "none", it takes the
 * notch away, for walking the pill where it hangs free on a Mac that has one (the test Mac does).
 */
function notchOf(display: Electron.Display): NotchBox | null {
  const bar = display.workArea.y - display.bounds.y
  const stood = process.env.HALIGTREE_QA_NOTCH
  if (stood === 'none') return null
  if (stood) return { left: display.bounds.width / 2 - 100, width: 200, height: Math.max(bar, 32) }
  const notch = notchOn(display)
  // The menu bar put away (it hides itself, or an app fills the screen): the notch's own depth.
  return notch && { ...notch, height: Math.max(bar, notch.height) }
}
/** The screen with a notch, if there is one. */
const notchScreen = (): ({ display: Electron.Display } & NotchBox) | null => {
  for (const display of screen.getAllDisplays()) {
    const notch = notchOf(display)
    if (notch) return { display, ...notch }
  }
  return null
}
/** The pill's window: this wide, or, in the notch, as wide as it and a wing at each side ask (timer-shell.tsx). */
const PILL_WIDE = PILL_DRAWN.width + 2 * PILL_DRAWN.x
/** The pill hung free: the top middle of the screen you are on, just under the menu bar. */
const pillFree = (height: number): Electron.Rectangle => {
  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  return { x: Math.round(workArea.x + (workArea.width - PILL_WIDE) / 2), y: workArea.y + 6, width: PILL_WIDE, height }
}
/**
 * Where the timer sits now: where it was last put, or, while the hand has it, where it would be if let go. One timer,
 * two pages: on the strip the strip's own page draws it (notch.tsx), anywhere else the pill's window does, and each asks
 * `focus:place` whether it is the one.
 */
let timerWhere: TimerWhere = 'free'
/** Carried over the strip now: it makes room, the pill still under the hand. */
let timerNear = false
/** The hand has it. */
let timerHeld = false
/** Lifted off the strip: the strip's page goes on hearing the hand that lifted it, so its moves carry the pill. */
let timerLifted = false
/** Where it was put, as far as this Mac and this moment allow: the strip only while the timer shows there, the notch only on a Mac with one. */
function timerPlace(): TimerWhere {
  const sits = pillSits()
  if (sits === 'strip' && pillUp() && !handedOff()) return 'strip'
  return sits === 'notch' && notchScreen() ? 'notch' : 'free'
}
/** Both pages ask again where it sits. `again`: the screens were set up afresh. */
function tellPlaced(why?: 'again'): void {
  for (const win of [focusPill, notch]) if (win && !win.isDestroyed()) win.webContents.send('focus:placed', why)
}
/** The timer's page: the strip's while it sits there. */
const timerPage = (): BrowserWindow | null => {
  const win = timerWhere === 'strip' ? notch : focusPill
  return win && !win.isDestroyed() ? win : null
}
/** Put the timer where it sits: in the notch, over the menu bar; on the strip; or floating, where it was left. */
function placeFocus(): TimerPlace {
  const was = timerWhere
  if (!timerHeld) timerWhere = timerPlace()
  const placed = focusPill && !focusPill.isDestroyed() ? placeFocusOn(focusPill, was) : { where: timerWhere, notch: 0, notchWidth: 0 }
  // The strip makes room for it, or closes over the room it had.
  if ((was === 'strip') !== (timerWhere === 'strip')) placeNotch()
  if (was !== timerWhere) tellPlaced()
  // Test runs park windows out of sight: where the pill was put is kept for them to read.
  if (process.env.HALIGTREE_QA_NOTCH) (globalThis as { pillPlaced?: unknown }).pillPlaced = { ...placed, at: focusPillAt }
  tellPillGap()
  return placed
}
/**
 * Where a window is. A test run parks every window off screen, so there it is the place the app last asked for
 * (kept as `qaBounds` by the parking below), the place a person's screen would show it at.
 */
const parkedForTests = !!process.env.HALIGTREE_USER_DATA && !!process.env.HALIGTREE_QA_AWAY && !process.env.HALIGTREE_QA_ONSCREEN
const placeOf = (win: BrowserWindow): Electron.Rectangle =>
  parkedForTests ? { ...win.getBounds(), ...(win as { qaBounds?: Partial<Electron.Rectangle> }).qaBounds } : win.getContentBounds()
/** The last gap told to the main window, so a pill gliding past does not tell it the same thing every frame. */
let pillGapSaid = ''
/**
 * Where the pill hangs over the main window, in the page's own pixels, told to the page so its tab row leaves a gap
 * there and no tab or button is ever under the pill (14 Dec: a window tiled to fill the screen had the pill over its
 * tabs). None while the pill is down, opened into its island, or tucked under the notch, where it sits in the menu bar.
 * Told again whenever either window moves or changes size, and as the pill comes up or goes away.
 */
function tellPillGap(): void {
  const win = home
  if (!win || win.isDestroyed()) return
  const box = focusPill && !focusPill.isDestroyed() && focusPill.isVisible() && timerWhere === 'free' ? placeOf(focusPill) : null
  // What is drawn, its grabber too, not the clear room round it.
  const pill = box && { x: box.x + PILL_DRAWN.x - 4, y: box.y, width: PILL_DRAWN.width + 8, height: box.height - PILL_REST + PILL_DRAWN.y + PILL_DRAWN.height + 4 }
  const page = placeOf(win)
  let gap: { left: number; top: number; right: number; bottom: number } | null = null
  if (pill && box!.height <= PILL_OPEN) {
    const [left, right] = [Math.max(pill.x, page.x), Math.min(pill.x + pill.width, page.x + page.width)]
    const [top, bottom] = [Math.max(pill.y, page.y), Math.min(pill.y + pill.height, page.y + page.height)]
    if (right > left && bottom > top) gap = { left: left - page.x, top: top - page.y, right: right - page.x, bottom: bottom - page.y }
  }
  const said = JSON.stringify(gap)
  if (said === pillGapSaid) return
  pillGapSaid = said
  win.webContents.send('pill:gap', gap)
}
let focusPillAt: Electron.Rectangle | null = null
function placeFocusOn(focusPill: BrowserWindow, was: TimerWhere): TimerPlace {
  const tucked = timerWhere === 'notch' ? notchScreen() : null
  const { height } = focusPill.getBounds()
  if (tucked) {
    const { bounds } = tucked.display
    focusPill.setAlwaysOnTop(true, 'screen-saver')
    const width = Math.max(PILL_WIDE, Math.ceil(tucked.width) + 140)
    focusPillAt = { x: Math.round(bounds.x + tucked.left + (tucked.width - width) / 2), y: bounds.y, width, height }
    focusPill.setBounds(focusPillAt)
    if (was === 'strip' && pillUp()) focusPill.showInactive()
    return { where: 'notch', notch: tucked.height, notchWidth: tucked.width }
  }
  focusPill.setAlwaysOnTop(true, 'floating')
  if (timerWhere === 'strip') focusPill.hide()
  // Out of the notch or off the strip by its menu: back to the top middle, under the menu bar. By the hand, it is under the hand.
  else if (was !== 'free' && !timerHeld) {
    focusPillAt = pillFree(PILL_REST)
    focusPill.setBounds(focusPillAt)
    if (was === 'strip' && pillUp()) focusPill.showInactive()
  }
  return { where: timerWhere, notch: 0, notchWidth: 0 }
}
/**
 * The bubble steps aside (step-aside.ts): when the pointer comes to rest beside it without being on it, it glides,
 * whole, to the nearest of its three places (the left, middle and right of the top of its screen) that is clear of
 * the pointer, and stays there: it never creeps back.
 * Only where it sits free: under the notch it is in the menu bar, over nothing of yours. A test run's pointer is
 * the Mac's real one, so the rule runs there only when asked for (HALIGTREE_QA_STEPASIDE, as quick capture's does).
 */
const stepsAside = (): boolean => !(process.env.HALIGTREE_QA_AWAY && !process.env.HALIGTREE_QA_STEPASIDE)
/**
 * Taller than this, its window is not at rest: the pill has opened, or is asking how a session went. At rest the
 * window is PILL_REST, or that and a tip's room under it.
 */
const PILL_OPEN = 124
/** The room a tip takes under the pill at rest (TIP_ROOM in timer-shell.tsx): kept on screen wherever the pill is put. */
const PILL_TIP_ROOM = 34
/** Where it was before it stepped aside: its place, where it is again at the next session or when sent back. */
let pillHome: Point | null = null
/** Put somewhere by hand in this session: it stays there until the session is over, wherever the pointer rests. */
let pillByHand = false
let pillGliding: (() => void) | null = null
/** Where it sat before it rose to open whole above the screen's bottom edge (`focus:size`): it goes back there as it shuts. */
let pillRaisedFrom: number | null = null
/** Where the glide under way for a change of size (`focus:size`) is taking the pill: null when none is. */
let pillSizedTo: number | null = null
const pillGlide = (to: Point): void => {
  if (!focusPill || focusPill.isDestroyed()) return
  pillGliding?.()
  pillSizedTo = null
  pillGliding = glideTo(focusPill, to, () => void (pillGliding = null))
}
function pillStepsAside(at: Point): void {
  const pill = focusPill
  if (!pill || pill.isDestroyed() || !pill.isVisible() || pillByHand || timerWhere !== 'free' || pillGliding) return
  const box = pill.getBounds()
  // Opened into the island, written in, or the pointer on anything it draws (a button held too): you are using it.
  if (box.height > PILL_OPEN || pill.isFocused() || !through.get(pill) || !beside(at, box)) return
  const to = clearPlace(box, at, topPlaces(box, screen.getDisplayMatching(box).workArea))
  if (!to) return
  pillHome ??= { x: box.x, y: box.y }
  pillGlide(to)
}
/** Back to its place: at once as a new session brings it up, or gliding when sent back from its menu. */
function pillGoesHome(glide: boolean): void {
  const to = pillHome
  pillHome = null
  if (!to || !focusPill || focusPill.isDestroyed() || timerWhere !== 'free') return
  if (glide) return pillGlide(to)
  pillGliding?.()
  pillGliding = null
  focusPill.setPosition(to.x, to.y)
}
function showFocus(on: boolean): void {
  // A new session (the bubble was down): it starts in its place again, and whatever was put by hand last time is that place.
  if (on && !focusWanted) (pillByHand = false, pillGoesHome(false))
  focusWanted = on
  // With the time in the note only, the pill is still made and kept hidden:
  // it is what rings and glows when the time is up.
  if (!on || !focusBubbleShown()) focusPill?.hide()
  // Put away, its window goes back to the pill's own size for next time.
  if (!on && focusPill && !focusPill.isDestroyed()) {
    const to = pillRaisedFrom ?? pillSizedTo ?? focusPill.getBounds().y
    if (pillSizedTo !== null) (pillGliding?.(), (pillGliding = null), (pillSizedTo = null))
    focusPill.setBounds({ ...focusPill.getBounds(), y: to, height: PILL_REST })
    pillRaisedFrom = null
  }
  // Over: the strip closes over the room it had.
  if (!on) return void placeFocus()
  if (focusPill && !focusPill.isDestroyed()) return void (placeFocus(), pillUp() && timerWhere !== 'strip' && focusPill.showInactive())
  // Top centre of the screen you are on, hung just under the menu bar the way
  // the island hangs under the notch: the work area starts below both, so
  // the notch is never covered.
  const free = pillFree(PILL_REST)
  focusPill = new BrowserWindow({
    ...free,
    frame: false,
    transparent: true,
    // Nothing of the window's own around the pill: no backing colour, and no
    // rounded window shape for macOS to draw a second box with.
    backgroundColor: '#00000000',
    roundedCorners: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    closable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    // Under the notch it sits over the menu bar, where a window is otherwise kept from.
    enableLargerThanScreen: true,
    show: false,
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: false }
  })
  focusPill.setAlwaysOnTop(true, 'floating')
  // Its place said again once made, as a sticky's is: a QA run's parked window keeps it as its own (HALIGTREE_QA_VIRTUAL,
  // and `qaBounds`, where the main window's tab row reads it from: tellPillGap), and the place such a window is first
  // given is the middle of the screen, not the one asked for. Anywhere else it is already there, and nothing moves.
  focusPill.setBounds(free)
  // Moved, opened, brought up or put away: the main window's tab row is told where the pill now hangs over it.
  for (const change of ['move', 'resize', 'show', 'hide'] as const) focusPill.on(change as 'move', tellPillGap)
  // The window is wider and taller than the pill: the room round it lets clicks through to the app behind.
  passThrough(focusPill, true)
  placeFocus()
  focusPill.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
  // A click on the wallpaper (the desktop shown) leaves it where it is (native/glass.mm, `stationary`).
  stationary(focusPill)
  // Mac only: marked to window managers as the panels are (floatingPanel, below), though it is an ordinary window, so
  // a click on its name field never makes it one of AeroSpace's windows that ⌥ h j k l lands on.
  floating.set(focusPill.id, floatingPanel(focusPill, true))
  focusPill.once('ready-to-show', () => pillUp() && timerWhere !== 'strip' && focusPill?.showInactive())
  guard(focusPill)
  carriedByHand(focusPill)
  // A drag always wins: it stops a step aside part way, and where the bubble is put down is its place for this session.
  const pill = focusPill
  const hand = handDrags.get(pill)!
  let liftedAt: Electron.Rectangle | null = null
  /** Out of the notch or off the strip: the floating pill, with this point of it (from its drawn corner) under the hand. */
  const underHand = (at: Point, grip: Point): void => {
    timerWhere = 'free'
    pillByHand = true
    pillHome = null
    pill.setAlwaysOnTop(true, 'floating')
    hand.letGo()
    pill.setBounds({ x: at.x - PILL_DRAWN.x - grip.x, y: at.y - PILL_DRAWN.y - grip.y, width: PILL_WIDE, height: PILL_REST })
    hand.grab(at)
    tellPlaced()
    if (pillUp()) pill.showInactive()
  }
  /** Where it would go if let go here: it takes the notch's shape at once, and the strip makes room for it (timer-place.ts). */
  const wouldDrop = (at: Point): TimerWhere => {
    if (!timerRuns()) return 'free'
    const tucked = notchScreen()
    const { area, middle } = notchPlace()
    const half = notchTall(notchRings.length) / 2
    const { x, y } = pill.getBounds()
    return timerDrop(at, { x: x + PILL_DRAWN.x, y: y + PILL_DRAWN.y, width: PILL_DRAWN.width, height: PILL_DRAWN.height },
      tucked && { middle: tucked.display.bounds.x + tucked.left + tucked.width / 2, top: tucked.display.bounds.y },
      { side: notchSide, area, top: middle - half - TIMER_ROOM, bottom: middle + half })
  }
  handDrags.set(pill, {
    grab: (at) => {
      if (pill.isDestroyed()) return
      pillGliding?.()
      pillGliding = null
      timerHeld = true
      // Off the strip, held near its strip side end as it was held by its ring there.
      if (timerWhere === 'strip') return (underHand(at, { x: notchSide === 'right' ? PILL_DRAWN.width - 24 : 24, y: 26 }), placeNotch())
      liftedAt ??= pill.getBounds()
      hand.grab(at)
    },
    carry: (at) => {
      if (pill.isDestroyed() || !timerHeld) return
      if (timerWhere === 'free') hand.carry(at)
      const drop = wouldDrop(at)
      if (drop === 'notch' && timerWhere !== 'notch') {
        timerWhere = 'notch'
        hand.letGo()
        placeFocusOn(pill, 'free')
        tellPlaced()
      } else if (drop !== 'notch' && timerWhere === 'notch') underHand(at, { x: PILL_DRAWN.width / 2, y: 8 })
      if (timerNear !== (drop === 'strip')) ((timerNear = drop === 'strip'), placeNotch())
    },
    letGo: () => {
      hand.letGo()
      if (!timerHeld) return
      timerHeld = timerLifted = false
      const put: TimerWhere = timerNear ? 'strip' : timerWhere
      timerNear = false
      // Kept where it was put down; left where it already was, nothing is written.
      if (put !== pillSits() && (put !== 'free' || timerPlace() !== 'free')) putPill(put)
      if (put !== 'free') return void ((liftedAt = null), placeFocus(), placeNotch())
      const now = pill.isDestroyed() ? null : pill.getBounds()
      if (liftedAt && now && (now.x !== liftedAt.x || now.y !== liftedAt.y)) (pillByHand = true, pillHome = null)
      liftedAt = null
      // Put down part off the screen, or so near its foot that a tip under it would be cut (3 Dec, the bottom right):
      // it glides in until it is whole with that room under it. Its island, taller, rises on its own as it opens (focus:size).
      if (!now) return
      const area = screen.getDisplayMatching(now).workArea
      const clear = PILL_DRAWN.x - 8
      const to = {
        x: Math.max(area.x - clear, Math.min(now.x, area.x + area.width - now.width + clear)),
        y: Math.max(area.y, Math.min(now.y, area.y + area.height - PILL_REST - PILL_TIP_ROOM))
      }
      if (to.x !== now.x || to.y !== now.y) pillGlide(to)
    }
  })
  load(focusPill, '?view=focus')
  // Made now, hidden, so the glow at the end has nothing to load.
  makeGlow()
}

/**
 * The glow at the end of a session or a timer, Raycast's way: light around the
 * whole edge of the screen for a moment, over everything and never in the
 * way. One window, see-through and click-through, kept hidden between glows.
 */
let glow: BrowserWindow | null = null
/** A glow asked for before the page could listen: it asks for this once it can. */
let glowWaiting: { tone: string; rounded: boolean } | null = null
let glowHide: ReturnType<typeof setTimeout> | undefined
function makeGlow(): BrowserWindow {
  if (glow && !glow.isDestroyed()) return glow
  glow = new BrowserWindow({
    // A panel, like the box: over a full-screen app too.
    type: 'panel',
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    focusable: false,
    // Never a full-screen window of its own: one the size of the screen that
    // the Mac may make full screen is given a Space of its own, and the glow
    // took you to a black desktop and back. It joins the Space you are on.
    fullscreenable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    hasShadow: false,
    enableLargerThanScreen: true,
    show: false,
    // Left to idle while hidden: its glow has faded to nothing before it is put away.
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: false }
  })
  glow.setIgnoreMouseEvents(true)
  // Above the menu bar and full-screen apps too: the edge is the whole screen's.
  glow.setAlwaysOnTop(true, 'screen-saver')
  glow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
  load(glow, '?view=glow')
  return glow
}
function showGlow(tone: string): void {
  const win = makeGlow()
  // The screen you are on: where the pointer is.
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  win.setBounds(display.bounds)
  win.showInactive()
  // A Mac's own screen has rounded corners (and a notch): the light follows them rather than being cut off there.
  const rounded = display.internal || !!process.env.HALIGTREE_QA_NOTCH
  if (win.webContents.isLoading()) glowWaiting = { tone, rounded }
  else win.webContents.send('glow', tone, rounded)
  clearTimeout(glowHide)
  // Confetti runs its own length: the page says when it has fallen (glow:over) and the window is put away then.
  if (tone !== 'confetti') glowHide = setTimeout(() => glow?.hide(), 2200)
}
// A goal reached (haligtree.ts goal:close): confetti over the screen you are on, from the glow's see-through window, which
// takes no clicks. Never in a test run (HALIGTREE_QA_AWAY): its window is parked off screen and nothing should play.
app.on('haligtree:goal-made' as 'ready', () => void (!process.env.HALIGTREE_QA_AWAY && showGlow('confetti')))
ipcMain.on('glow:over', () => void (glow && !glow.isDestroyed() && glow.hide()))

/**
 * The nudge card: Haligtree's own small card at the top right of the screen you
 * are on, over everything, for a task due now, the daily review, or a session
 * that ended while you were away. Its answers are its own buttons (Done, In
 * 10 min, Review now...), not the Mac's notification buttons. Hidden between
 * nudges; the cards it holds wait in the page until answered or let go. A
 * website blocked is said in a card window of its own, just under the pill,
 * so it never carries the corner's cards off with it, nor they it.
 */
type NudgeSpot = 'corner' | 'pill'
const nudgeWins = new Map<NudgeSpot, { win: BrowserWindow; waiting: Nudge[] }>()
const NUDGE_WIDTH = 360
/** The screen locked: no card can be seen, so the Mac's own notification goes instead. */
let screenLocked = false
/**
 * A digest is being read (digest-page.tsx): cards that come up wait, and those up step out of the way, so nothing sits
 * over the book; all of them come back as it closes.
 */
let reading: { cards: Nudge[]; hid: BrowserWindow[] } | null = null
/** The window whose answer ⌘Z in the main window would take back (float:undoable). */
let floatUndoFrom: Electron.WebContents | null = null
/**
 * The corner the corner's cards are in. The top right to start, as ever; the next corner round while Haligtree's own
 * window is in front with its top there (its tabs, “New” and the sound button are never under a card), or while the
 * pointer is at rest there. The window keeps its corner as it grows: down from a top corner, up from a bottom one.
 */
let cardCorner: Corner = 'top-right'
let cardGliding: (() => void) | null = null
/**
 * A practice's offer up in the corner now: asked inside the main window instead the moment that comes to the front.
 * The main window is told which, so its “Now” card waits while the corner has it: one surface, never both.
 */
let cornerOffer: Offer | null = null
const cornerHolds = (offer: Offer | null): void => {
  cornerOffer = offer
  if (home && !home.isDestroyed()) home.webContents.send('practice:corner', offer?.id ?? null)
}
/** How tall the top of the main window is, at its own size: the row with “New” and the sound button, and the tabs under it (they end 85 points down). */
const HOME_BAR = 88
const homeInFront = (): boolean => !!home && !home.isDestroyed() && home.isVisible() && !home.isMinimized() && home.isFocused()
const homeBar = (): Electron.Rectangle | null => {
  if (!home || !homeInFront()) return null
  const { x, y, width } = home.getBounds()
  return { x, y, width, height: Math.round(HOME_BAR * home.webContents.getZoomFactor()) }
}
const cardAt = (corner: Corner, height: number, area: Electron.Rectangle): Electron.Rectangle =>
  ({ ...cornerPlace(corner, { width: NUDGE_WIDTH, height }, area), width: NUDGE_WIDTH, height })
/** The corners a card of this height may be in now: every one that is off Haligtree's own bar. */
const freeCorners = (height: number, area: Electron.Rectangle): { corner: Corner; x: number; y: number }[] => {
  const bar = homeBar()
  return CORNERS.map((corner) => ({ corner, ...cardAt(corner, height, area) })).filter((box) => !(bar && overlaps({ ...box, width: NUDGE_WIDTH, height }, bar)))
}
function cardStepsAside(at: Point): void {
  const win = nudgeWins.get('corner')?.win
  // The pointer on a card (anything it draws) is you reaching for it: it stays.
  if (!win || win.isDestroyed() || !win.isVisible() || cardGliding || !through.get(win)) return
  const box = win.getBounds()
  if (!beside(at, box)) return
  const to = clearPlace(box, at, freeCorners(box.height, screen.getDisplayMatching(box).workArea))
  if (!to) return
  cardCorner = to.corner
  cardGliding = glideTo(win, to, () => void (cardGliding = null))
}
/**
 * Haligtree's main window has come to the front. What the corner was offering is asked inside the window instead
 * (one surface, never both), and a card still up (a task due) moves off the window's own bar.
 */
function homeCameForward(): void {
  const win = nudgeWins.get('corner')?.win
  // Really in front: a window is told 'focus' at other moments too (as it loads again), with another app still in front.
  if (!homeInFront() || !win || win.isDestroyed() || !win.isVisible()) return
  if (cornerOffer) {
    win.webContents.send('nudge:drop', cornerOffer.id)
    cornerHolds(null)
    home?.webContents.send('practice:offered')
  }
  const box = win.getBounds()
  const free = freeCorners(box.height, screen.getDisplayMatching(box).workArea)
  if (!free.length || free.some((one) => one.corner === cardCorner)) return
  cardCorner = free[0].corner
  cardGliding?.()
  cardGliding = glideTo(win, free[0], () => void (cardGliding = null))
}
/**
 * A practice offered (practices.ts): Haligtree volunteers it, so it waits through a meeting and quiet hours. With the
 * main window in front it is asked inside the window (Home's “Now” card, or the window's own notice from any other
 * page), never as a card over the window's tabs and buttons. The sandbox's offers are the example person's and never
 * leave its window: nothing of the sandbox is raised over your desktop. Otherwise, the corner card.
 */
function offerPractice(offer: Offer): void {
  if (home && !home.isDestroyed() && home.isVisible() && (SANDBOX || homeInFront())) return void home.webContents.send('practice:offered')
  if (SANDBOX) return
  if (showNudge({ kind: 'practice', id: offer.id, offer })) cornerHolds(offer)
}
/** A practice started, answered or past its time, anywhere: its card in the corner goes, with nothing more said. */
function offerOver(id: string): void {
  if (cornerOffer?.id === id) cornerHolds(null)
  dropCard(id)
}
/** What a card in the corner is about is settled some other way: it goes, with nothing more said. */
function dropCard(id: string): void {
  const win = nudgeWins.get('corner')?.win
  if (win && !win.isDestroyed()) win.webContents.send('nudge:drop', id)
}
/**
 * The pill as a site's notice came up beside it (null: no pill up), and whether the notice hangs above it: the card
 * keeps to both as it grows and shrinks, until its last card has gone.
 */
let pillCardFrom: (Electron.Rectangle & { above: boolean }) | null = null
/** How tall the site's notice is taken to be when choosing under or above the pill: a card and its room, one line more. */
const PILL_CARD_ROOM = 150
/**
 * The site's notice, whole on screen: under the pill, above it near the screen's foot, slid in from a side (step-aside.ts,
 * besidePill). With no pill up, the top middle of the screen. Above the pill it grows upward, so the cards already up stay put.
 */
const pillCardAt = (height: number, area: Electron.Rectangle): Electron.Rectangle => {
  const pill = pillCardFrom
  if (!pill) return { x: Math.round(area.x + area.width / 2 - NUDGE_WIDTH / 2), y: area.y + 8, width: NUDGE_WIDTH, height }
  const { x, y } = besidePill(pill, { width: NUDGE_WIDTH, height }, screen.getDisplayMatching(pill).workArea, PILL_REST, pill.above)
  return { x, y, width: NUDGE_WIDTH, height }
}
function showNudge(nudge: Nudge): boolean {
  if (screenLocked) return false
  if (reading) {
    reading.cards.push(nudge)
    return true
  }
  // The sandbox keeps what it volunteers to its own window: its review reminder is said by that window's notice, never
  // by a card over your desktop (a practice's offer goes the same way, offerPractice). With its window closed, nothing.
  if (SANDBOX && nudge.kind === 'review') {
    if (home && !home.isDestroyed() && home.isVisible()) home.webContents.send('review:offered', nudge.text, nudge.again)
    return true
  }
  const spot: NudgeSpot = nudge.kind === 'blocked' ? 'pill' : 'corner'
  let held = nudgeWins.get(spot)
  if (!held || held.win.isDestroyed()) {
    const win = new BrowserWindow({
      // Named and unclosable like the focus pill, so AeroSpace never files it under one workspace (it is only hidden).
      title: APP_NAME, closable: false,
      type: 'panel', width: NUDGE_WIDTH, height: 150, frame: false, transparent: true, backgroundColor: '#00000000', roundedCorners: false,
      resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, focusable: false, skipTaskbar: true, hasShadow: false, show: false,
      // Left to idle while hidden: it hides only once its last card has slid away.
      webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: false }
    })
    win.setAlwaysOnTop(true, 'floating')
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
    // The room round and between its cards lets clicks through to the app behind.
    passThrough(win, true)
    load(win, spot === 'pill' ? '?view=nudge&at=pill' : '?view=nudge')
    held = { win, waiting: [] }
    nudgeWins.set(spot, held)
  }
  const { win } = held
  // Which kinds of card it holds, until it is empty again: only what Haligtree offered on its own goes with the desk.
  nudgeKinds.set(win, (nudgeKinds.get(win) ?? new Set<string>()).add(nudge.kind))
  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  // A site blocked is said by the pill, where the eye already goes for the session (top middle with no pill up).
  // Chosen as the card comes up, and kept while it is up: a card never swaps sides of the pill under your eye.
  if (spot === 'pill' && !win.isVisible()) {
    const pill = focusPill && !focusPill.isDestroyed() && focusPill.isVisible() ? { ...focusPill.getBounds(), height: PILL_REST - 16 } : null
    pillCardFrom = pill && { ...pill, above: besidePill(pill, { width: NUDGE_WIDTH, height: PILL_CARD_ROOM }, screen.getDisplayMatching(pill).workArea, PILL_REST - 16).above }
  }
  if (nudge.kind === 'blocked') nudge = { ...nudge, above: !!pillCardFrom?.above }
  if (spot === 'corner') {
    // Coming up: the first corner that is off Haligtree's own bar and clear of a pointer at rest. Up already: it keeps its corner.
    const tall = win.getBounds().height
    if (!win.isVisible()) {
      const resting = stepsAside() && rested >= REST_MS ? screen.getCursorScreenPoint() : null
      const free = freeCorners(tall, workArea)
      cardCorner = (free.find((one) => !(resting && beside(resting, { ...one, width: NUDGE_WIDTH, height: tall }))) ?? free[0])?.corner ?? 'top-right'
    }
    cardGliding?.()
    cardGliding = null
    win.setBounds(cardAt(cardCorner, tall, workArea))
  } else win.setBounds(pillCardAt(win.getBounds().height, workArea))
  if (win.webContents.isLoading()) held.waiting.push(nudge)
  else win.webContents.send('nudge', nudge)
  nudgeSent.add(win)
  win.showInactive()
  return true
}
/**
 * A meeting being recorded (meeting.ts): its live card in a small window of its own, over every app and every Space,
 * at the bottom middle of the screen you are on, where a call's own controls are not; moved anywhere by its body,
 * tucked to a pill. Seen in a screen share or not as Settings says for Haligtree's windows, like every other one.
 */
let meetingWin: BrowserWindow | null = null
const MEETING_ROOM = 16
let meetingSize = { width: 420, height: 228 }
let meetingShape = ''
function meetingWindow(): BrowserWindow {
  if (meetingWin && !meetingWin.isDestroyed()) return meetingWin
  const win = new BrowserWindow({
    // Named for AeroSpace's floating rule and with no close button, like the focus pill and the stickies: a window
    // with any window button left is filed under one workspace and hidden on the others, so the card stayed behind
    // when you moved to the call's workspace (6 Nov). Its own Stop takes it down (closable again first).
    title: APP_NAME, closable: false,
    type: 'panel', width: meetingSize.width, height: meetingSize.height, frame: false, transparent: true, backgroundColor: '#00000000', roundedCorners: false,
    resizable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, hasShadow: false, show: false,
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: false }
  })
  win.setAlwaysOnTop(true, 'floating')
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
  passThrough(win, true)
  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  win.setBounds({ x: Math.round(workArea.x + (workArea.width - meetingSize.width) / 2), y: workArea.y + workArea.height - meetingSize.height - 24 + MEETING_ROOM, ...meetingSize })
  carriedByHand(win)
  load(win, '?view=meeting')
  win.on('closed', () => (meetingWin = null))
  meetingWin = win
  return win
}
const sendMeeting = (live: Live, level?: { you: number; others: number }): void => {
  const win = meetingWin
  if (win && !win.isDestroyed() && !win.webContents.isLoading()) win.webContents.send('meeting:live', live, level ?? null)
  // The menu bar's lines follow what the meeting is doing, not its every word.
  const shape = `${live.state}`
  if (shape !== meetingShape) (meetingShape = shape, updateTray())
  // Haligtree's own recorder running is a meeting: the desk steps away for it (in-meeting.ts).
  setSignal('recording', meetingNow())
}

/** The card window a page belongs to, if it is one. */
const nudgeHeld = (sender: Electron.WebContents): { win: BrowserWindow; waiting: Nudge[] } | undefined =>
  [...nudgeWins.values()].find((one) => !one.win.isDestroyed() && one.win.webContents === sender)

/**
 * A note stuck on the desktop: a small window of its own, over everything,
 * dragged anywhere and closed with its own button. Remembered, place and all,
 * so the desktop looks the same after a restart.
 */
const stickies = new Map<string, BrowserWindow>()
// Switching book or into the sandbox: everything of the book being left that floats on the desktop
// (its stickies and their tabs, the focus pill, nudge cards, a note's own window) goes at once, while
// its main window stays up until the new run's is on screen; the new run's are dealt in after it
// (afterHome). gate() is a blackout from here on, so none of them comes back while this run lingers.
onHandOff(() => { for (const win of BrowserWindow.getAllWindows()) if (!win.isDestroyed() && win !== home) win.hide() })
/**
 * Where Haligtree itself last put a sticky (a lift, a glide). A window found there
 * was moved by Haligtree, not by you: not kept as its place, nor nudged on screen.
 */
const placed = new WeakMap<BrowserWindow, { x: number; y: number }>()
/** A point on the screen, in the Mac's points: where the pointer is, as a page says (its event's screenX and screenY). */
type Point = { x: number; y: number }
/**
 * A window carried by Haligtree's own hand: picked up where the pointer pressed, carried to each place the page says
 * the pointer has moved to on the screen, and put down. Screen points, never the page's own: the window moves under
 * the pointer, so a point inside the page would shift with it and feed back into the next move.
 */
type Carry = { grab: (at: Point) => void; carry: (at: Point) => void; letGo: () => void }
/** The windows carried by hand (lib/carry.ts): stickies, the focus pill, the meeting card; quick capture's is in the window:grab handler. */
const handDrags = new WeakMap<BrowserWindow, Carry>()
/** A point a page sent, if it is one. */
const pointFrom = (x: unknown, y: unknown): Point | null =>
  typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y) ? { x: Math.round(x), y: Math.round(y) } : null
/**
 * A plain floating window (the focus pill, the meeting card) carried by Haligtree on a press of its body or its
 * grabber (lib/carry.ts), as stickies are: it follows the pointer from where it was picked up until let go. Moved
 * by the Mac before (a drag region), the pointer over it was never seen, so its grabber could not show.
 */
function carriedByHand(win: BrowserWindow): void {
  let hold: { from: Electron.Rectangle; start: Point } | null = null
  handDrags.set(win, {
    grab: (at) => void (win.isDestroyed() || hold || (hold = { from: win.getBounds(), start: at })),
    carry: (now) => {
      if (!hold || win.isDestroyed()) return
      const x = hold.from.x + now.x - hold.start.x
      const y = hold.from.y + now.y - hold.start.y
      const at = win.getBounds()
      if (at.x !== x || at.y !== y) win.setPosition(x, y)
    },
    letGo: () => void (hold = null)
  })
}
const ours = (win: BrowserWindow): boolean => {
  const at = placed.get(win)
  const now = win.getBounds()
  return !!at && at.x === now.x && at.y === now.y
}
const stickyFile = (): string => join(app.getPath('userData'), 'stickies.json')
// Hidden: put away on its own ("Hide this one") until the stickies are next shown.
// Tint: its paper's colour from its right-click menu (STICKY_TINTS); yellow when none (STICKY_TINT).
// Bounds: the card's own frame, not its window's (paper keeps room round it).
// Asked: a goal's own card stuck by a page's ask (window.api.stick), not put up by the goal's “Goal on screen”: yours,
// so it stays until you take it down, as any sticky does, whatever the goal's setting says (beacons).
// Pill: folded to its one-line pill in the desk's stack (its “–”, the menu bar's fold, or made as one); none, or false, is open, pinned
// where it stands. Touched: when it was last folded, pinned or stuck, which orders the notes in the notch.
type Stuck = { type: string; id: string; bounds?: Electron.Rectangle; hidden?: boolean; tint?: string; asked?: boolean; pill?: boolean; touched?: number }
let stuck: Stuck[] = []
const keepStuck = (): void => void writeWhole(stickyFile(), JSON.stringify(stuck)).catch(() => undefined)
const stuckAs = (key: string): Stuck | undefined => stuck.find((one) => `${one.type}:${one.id}` === key)
/** The paper colours a sticky can have, in the order Tidy keeps them: yellow first, the one a note starts with (the owner, 16 Dec: "please make the yellow the default"). */
const STICKY_TINT = 'butter'
const STICKY_TINTS = [['butter', 'Yellow'], ['plain', 'Plain'], ['rose', 'Rose'], ['sage', 'Sage'], ['sky', 'Sky']] as const
/** Each paper colour as a swatch in a sticky's menu: the very stock it gives (main.css), so the dot is never brighter than the note. */
const tintDot = (tint: string): string => (tint === 'plain' ? 'rgb(240, 233, 219)' : `var(--mf-sticky-${tint})`)
/** A sticky's paper colour now; null for a goal's card and the goals together, which keep their own look. */
const tintOf = (key: string): string | null => (/^goals?:/.test(key) ? null : stuckAs(key)?.tint ?? STICKY_TINT)
/** The sticky a window's address says it is ("today:today"), whether or not it is listed. */
function keyInAddress(win: BrowserWindow): string | null {
  const url = win.webContents.getURL()
  if (!/[?&]view=sticky/.test(url)) return null
  const query = new URLSearchParams(url.slice(url.indexOf('?')))
  return `${query.get('type')}:${query.get('id')}`
}
/** The sticky a window is, by its key ("capture:…", "today:today"). */
const keyOfSticky = (win: BrowserWindow | null): string | undefined =>
  win ? [...stickies].find(([, one]) => one === win)?.[0] ?? (win === nextNote?.win ? `capture:${nextNote.id}` : undefined) : undefined
type Box = Electron.Rectangle
/**
 * One drag's guides (snap-lines.ts, guides.ts), the same for every window carried with them: a sticky or a goal's card
 * carried by the hand or by the Mac, and quick capture's box. The places it lines up along (`places`, for the screen
 * the card is on: the box's home, or a sticky's neighbours) and every line it can settle on are taken at its first
 * step and kept until it is let go, so from the first move to the last no line moves, comes, goes or changes (a card
 * gliding in the meantime included); coming onto one, the trackpad taps. Carried onto another screen, they are taken
 * again for that screen.
 */
function dragGuides(places: (card: Box) => Box[], reach: Reach = { snap: SNAP, leave: LEAVE }): { from: (card: Box) => void; to: (card: Box) => Lined; rest: (card: Box, area: Box) => Lined } {
  let fixed: { display: number; area: Box; cards: Box[]; lines: Line[] } | null = null
  let held: Held = {}
  // A screen attached since: its sheet made now.
  readyGuides()
  const on = (card: Box): NonNullable<typeof fixed> => {
    const display = screen.getDisplayMatching(card)
    if (fixed?.display !== display.id) {
      const near = places(card).filter((one) => screen.getDisplayMatching(one).id === display.id)
      fixed = { display: display.id, area: display.workArea, cards: near, lines: guideLines(card, near, display.workArea, reach) }
    }
    return fixed
  }
  return {
    // Picked up already on a line: held there, with no tap.
    from: (card) => {
      const here = on(card)
      held = lineUp(card, here.cards, here.area, {}, reach).held
    },
    // Carried: where it goes (drawn onto a line within reach, if the hand carries it), a tap coming onto a line, and
    // every line drawn, on the same step.
    to: (card) => {
      const here = on(card)
      const lined = lineUp(card, here.cards, here.area, held, reach)
      if (cameOnto(held, lined.held)) tap('level')
      held = lined.held
      showGuides(card, here.lines, lined.lines)
      return lined
    },
    // Let go (moved into view first): where it settles, on the line it was held to.
    rest: (card, area) => lineUp(card, fixed?.cards ?? places(card), area, held, reach)
  }
}
/** How far in from its window the card is drawn: paper keeps room round it for its lean and shadow (sticky-note.tsx, goal-beacon.tsx). */
const insetOf = (_key?: string): Inset => ({ left: 20, top: 20, right: 20, bottom: 20 })
/** The cards on the screen now that a dragged sticky or quick capture lines up with: every sticky up, and the box when it is out; never `but`. */
function stickyCards(but?: BrowserWindow): ReturnType<typeof cardOf>[] {
  // A card folded into its ring is no card to line up with.
  const cards = [...stickies].filter(([key, one]) => one !== but && !one.isDestroyed() && one.isVisible() && stickyUp(key) && !peeking.has(key)).map(([key, one]) => cardOf(one.getBounds(), insetOf(key)))
  if (prompt && prompt !== but && !prompt.isDestroyed() && prompt.isVisible()) cards.push(prompt.getBounds())
  return cards
}

/**
 * Windows drawn larger than their card (paper stickies): clicks on the clear
 * room round the card go to the app behind, never an invisible wall. The
 * pointer's moves still reach the page there (forward), which says when it
 * crosses onto anything drawn (lib/clear-room.ts). Whether clicks pass through
 * now, by window, for the probes (haligtreeThrough). A QA run's windows stay
 * unclickable throughout (HALIGTREE_QA_AWAY): only the record changes there.
 */
const through = new WeakMap<BrowserWindow, boolean>()
/**
 * A file dragged in from another app (a screenshot's thumbnail, Finder) sends no pointer moves while clicks pass
 * through, so the page never heard it cross onto the card and the drop fell to the app behind (the user, 5 Nov:
 * a screenshot dropped on quick capture opened in the browser under it). So while a window lets clicks through,
 * main asks it every 100 ms whether the pointer, where it now is, sits over something drawn (lib/clear-room.ts).
 */
const watched = new Set<BrowserWindow>()
let lastPoint = ''
/**
 * The pointer at the last reading, and where it last leapt from and when: a pointer carried by another app (AeroSpace's
 * move-mouse, which puts it in the middle of the screen a workspace switch lands on) arrives at once, as no hand does.
 */
let pointerSeen: { x: number; y: number } | null = null
let leap = { from: { x: 0, y: 0 }, at: 0 }
/** How long the pointer has lain exactly where it is, counted on the same readings. */
let rested = 0
setInterval(() => {
  if (!watched.size) return
  if (keptAside.size) heardPress()
  const at = screen.getCursorScreenPoint()
  const key = `${at.x},${at.y}`
  if (key === lastPoint) {
    // Come to rest: what floats beside it steps aside, once for each rest (step-aside.ts). A pass across never gets here.
    if ((rested += 100) === REST_MS && stepsAside()) (pillStepsAside(at), cardStepsAside(at))
    return
  }
  lastPoint = key
  rested = 0
  if (pointerSeen && Math.hypot(at.x - pointerSeen.x, at.y - pointerSeen.y) > 300) leap = { from: pointerSeen, at: Date.now() }
  pointerSeen = at
  for (const win of watched) {
    if (win.isDestroyed()) { watched.delete(win); continue }
    if (!win.isVisible()) continue
    const box = win.getContentBounds()
    // Asked whether it lets the pointer through or holds it: the Mac sends a page no moves while something is carried,
    // from this app or another, so only this tells it the pointer left the card for the clear room. Asked only while it
    // let the pointer through, a picture carried across the notch to a terminal beside it made the notch's whole window
    // a wall until it was dropped (the owner, 24 Dec: "ghostty struggles to accept anything i drop in this area").
    const inside = at.x >= box.x && at.x < box.x + box.width && at.y >= box.y && at.y < box.y + box.height
    if (inside || !through.get(win)) win.webContents.send('window:probe', at.x - box.x, at.y - box.y, carrying.has(win) || buttonDown() === true)
  }
}, 100).unref?.()
/** Windows a drag began in (a picture carried out of quick capture), asked where the pointer is until it ends. */
const carrying = new WeakSet<BrowserWindow>()
ipcMain.on('window:dragging', (event, on: unknown) => {
  const win = BrowserWindow.fromWebContents(event.sender)
  if (win) on ? carrying.add(win) : carrying.delete(win)
})
/** The cursor each such window's page last asked for: the hand over a button, the I-beam over writing. */
const cursorAsked = new WeakMap<BrowserWindow, string>()
const cursorGiven = (globalThis as { haligtreeCursorGiven?: Record<string, number> })
const passThrough = (win: BrowserWindow, on: boolean): void => {
  const was = through.get(win)
  through.set(win, on)
  // Asked for while the window already has the pointer, it is set again by hand too: the page's ask and the window's
  // taking the pointer back cross on the way here, and one that left before the window took it was lost.
  if (!watched.has(win)) win.webContents.on('cursor-changed', (_event, type) => {
    cursorAsked.set(win, type)
    if (through.get(win) === false && !process.env.HALIGTREE_QA_AWAY) cursorAgain(type)
  })
  watched.add(win)
  win.setIgnoreMouseEvents(on || !!process.env.HALIGTREE_QA_AWAY, { forward: true })
  // Taking the pointer back: the Mac sets a window's cursor only as the pointer moves in, and a pill that grows out
  // under a resting pointer never sees it come, so it kept the arrow (the owner, 16 Dec: "why is it not cursor
  // pointer?"). The page's own last ask is set by hand. Mac only (haptic.ts).
  if (was && !on) {
    const type = cursorAsked.get(win)
    // A test run never touches the real pointer: it only counts what would have been set.
    const set = process.env.HALIGTREE_QA_AWAY ? ['default', 'pointer', 'text'].includes(type ?? '') : cursorAgain(type)
    if (set && type) cursorGiven.haligtreeCursorGiven = { ...cursorGiven.haligtreeCursorGiven, [type]: (cursorGiven.haligtreeCursorGiven?.[type] ?? 0) + 1 }
  }
}
ipcMain.on('window:solid', (event, solid: unknown) => {
  const win = BrowserWindow.fromWebContents(event.sender)
  if (win && !win.isDestroyed() && through.has(win)) passThrough(win, !solid)
  // The pointer on the strip: the “+” may be next.
  if (solid && win && win === notch) readyNote()
})
;(globalThis as { haligtreeThrough?: (id: number) => boolean | null }).haligtreeThrough = (id) => {
  const win = BrowserWindow.fromId(id)
  return win && through.has(win) ? !!through.get(win) : null
}

/** A sticky's card, on the screen: what is kept as its place. */
const cardFrame = (key: string, win: BrowserWindow): Electron.Rectangle => cardOf(win.getBounds(), insetOf(key))
/** The window that draws a card at this frame, with the room round it its material keeps. */
const windowAround = (card: Electron.Rectangle, inset: Inset): Electron.Rectangle =>
  ({ x: card.x - inset.left, y: card.y - inset.top, width: card.width + inset.left + inset.right, height: card.height + inset.top + inset.bottom })

/** Stickies waiting to come in: each 40ms after the last one really did, so a busy moment never lands two at once. */
const arrivals: (() => void)[] = []
let arrivalTimer: ReturnType<typeof setTimeout> | null = null
const nextArrival = (): void => {
  arrivalTimer = null
  const go = arrivals.shift()
  if (!go) return
  go()
  arrivalTimer = setTimeout(nextArrival, 40)
}
/**
 * A sticky coming onto the desktop fades in over 180ms, dropping the last 8
 * points and settling, as a card laid down does; paper lands with its lean
 * overshooting by a degree (drawn in the page, told by `sticky:arrive`).
 * Several at once (Show sticky notes, a restart) come one after another,
 * 40ms apart, as Tidy deals them. At once with Motion off.
 */
/** Each sticky's page, waited for until it says its words are in. */
const readyWaits = new Map<number, () => void>()
/**
 * How long a window waits to have drawn itself before it is shown anyway.
 * Short in a built run; long in a development run, whose pages are compiled
 * as they first load, and in a run just started into (or out of) the sandbox,
 * whose last run keeps its own window up, showing the moment, until this one
 * is on screen: shown early, the main window was a blank dark frame and the
 * stickies empty grey cards.
 */
const PATIENCE = is.dev || process.env.HALIGTREE_ARRIVAL ? 9000 : 3000
/** Stickies whose page has drawn what it holds: only these are ever shown. */
const stickyReady = new WeakSet<BrowserWindow>()
/** Shows a card whose page never says it has drawn: called PATIENCE after the card was asked for. */
const comesAnyway = new WeakMap<BrowserWindow, () => void>()
/**
 * For the probes only (HALIGTREE_QA_TRACE, a folder): what a window showed in
 * its first frame on screen, and when, from any run, a relaunched one too.
 */
function qaTrace(name: string, win: BrowserWindow, more: Record<string, unknown> = {}): void {
  const dir = process.env.HALIGTREE_QA_TRACE
  if (!dir || win.isDestroyed()) return
  const at = Date.now()
  const stem = join(dir, `${process.pid}-${at}-${name}`)
  void appendFile(join(dir, 'trace.jsonl'), JSON.stringify({ pid: process.pid, at, name, sandbox: SANDBOX, ...more }) + '\n').catch(() => undefined)
  void win.webContents.capturePage().then((image) => writeFile(`${stem}.png`, image.toPNG())).catch(() => undefined)
}
/** A dragged row came over a new place in a list: one light tap (renderer's slotTicker throttles it). */
// Swipe back reads the fingers' way: with natural scrolling the wheel's deltas run against them.
ipcMain.handle('scroll:natural', () => process.platform === 'darwin' && naturalScrolling())
ipcMain.on('haptic:tap', (_event, kind: unknown) => tap(kind === 'level' ? 'level' : 'align'))
ipcMain.on('sticky:ready', (event) => {
  const go = readyWaits.get(event.sender.id)
  readyWaits.delete(event.sender.id)
  go?.()
})
/**
 * Once the main window is on screen, if it is on its way; at once if it is not opening.
 * On screen, not only painted: a switch into the sandbox or a book paints the
 * new main window well before it shows (the run before keeps its own up until
 * then), and the cards came in over the old one. Never later than 5 seconds.
 * Only as the app starts: once it has been waited for, a main window that is not on screen is one closed or put in the
 * Dock, not one on its way, and nothing waits for it (every new card did, those 5 seconds, 23 Dec).
 */
let homeCame = false
function afterHome(go: () => void): void {
  const home = BrowserWindow.getAllWindows().find((one) => !one.isDestroyed() && /[?&]view=home/.test(one.webContents.getURL()))
  if (home?.isVisible()) homeCame = true
  if (!home || homeCame) return go()
  let done = false
  const once = (): void => void (!done && ((done = homeCame = true), setTimeout(go, 250)))
  home.once('show', once)
  setTimeout(once, PATIENCE + 2000)
}
/** When each sticky came on screen, beside the main window's own times, for a probe (qa/stickies-after-home.mjs). */
const stickyTimes: number[] = []
;(globalThis as { haligtreeStickyTimes?: number[] }).haligtreeStickyTimes = stickyTimes
/** Where a sticky on its way comes in from, when not from just above its place (the notch); `keys`: asked for to write in, so it has them as it comes. */
const arriveFrom = new Map<string, Electron.Point & { keys?: boolean }>()
function arriveSticky(win: BrowserWindow): void {
  if (win.isDestroyed()) return
  // Folded, it is its ring in the notch: that comes in, never its window.
  if (peeking.has(keyOfSticky(win) ?? '')) return tellNotch()
  if (win.isVisible()) return
  stickyTimes.push(Math.round(performance.now()))
  // Its guides ready before it can be carried (guides.ts).
  readyGuides()
  // A card out of the notch (a ring pressed, the “+”) comes from there, in one short glide to its place beside it.
  const from = arriveFrom.get(keyOfSticky(win) ?? '')
  arriveFrom.delete(keyOfSticky(win) ?? '')
  // The “+”'s note has the keys from its first moment, as quick capture has (it is a panel: the app you are in stays
  // where it is), and once it lies there the next one is made.
  const come = (): void => (win.showInactive(), from?.keys ? win.focus() : undefined)
  const landed = (): void => void (from?.keys && readyNote())
  if (stillness()) return (come(), landed())
  const drop = 8
  const go = (): void => {
    // Put away while it waited its turn (Show sticky notes unticked as they came): it stays away.
    const key = keyOfSticky(win)
    if (win.isDestroyed() || win.isVisible() || (key && (!stickyUp(key) || peeking.has(key)))) return
    const rest = win.getBounds()
    const start = from ?? { x: rest.x, y: rest.y - drop }
    win.setOpacity(0)
    placed.set(win, start)
    win.setPosition(start.x, start.y)
    come()
    qaTrace(`sticky-${(key ?? '').replace(/[^a-z0-9]+/gi, '-')}`, win, { ready: stickyReady.has(win), key, bounds: rest, peek: peeking.has(key ?? '') })
    win.webContents.send('sticky:arrive')
    moving.add(win)
    tween(from ? 360 : 180, (t) => {
      if (win.isDestroyed()) return false
      win.setOpacity(outCubic(Math.min(1, t * 1.4)))
      // Taken by your hand on the way: it stays where you have it.
      if (!ours(win)) return true
      // Out from the “+” it eases in and out (the owner, 16 Dec: "ease in out"): on an ease-out alone it left at full speed.
      const at = from ? { x: Math.round(start.x + (rest.x - start.x) * inOutCubic(t)), y: Math.round(start.y + (rest.y - start.y) * inOutCubic(t)) } : { x: rest.x, y: Math.round(rest.y - drop + drop * overshoot(t)) }
      placed.set(win, at)
      win.setPosition(at.x, at.y)
      return true
    }, () => (moving.delete(win), !win.isDestroyed() && win.setOpacity(1), landed()))
  }
  arrivals.push(go)
  if (!arrivalTimer) nextArrival()
}

/**
 * Taken down: the card peels off, lifting 10 points and fading over 200ms
 * (paper turns 3° as it goes, drawn in the page), then the window is gone.
 * At once with Motion off.
 */
/** Stickies on their way out (peeling): the one window left for a key besides its own. */
const leaving = new WeakSet<BrowserWindow>()
function peelSticky(win: BrowserWindow): void {
  if (win.isDestroyed()) return
  leaving.add(win)
  if (stillness() || !win.isVisible()) return win.destroy()
  win.webContents.send('sticky:peel')
  const from = win.getBounds()
  placed.set(win, { x: from.x, y: from.y })
  moving.add(win)
  tween(160, (t) => {
    if (win.isDestroyed()) return false
    win.setOpacity(1 - outCubic(t))
    const y = Math.round(from.y - 10 * outCubic(t))
    placed.set(win, { x: from.x, y })
    win.setPosition(from.x, y)
    return true
  }, () => !win.isDestroyed() && win.destroy())
}

/** The last sticky taken down from its own X or ⌘W, for "Put it back" while it is fresh. */
// Beacon: its goal's “Goal on screen” as it was, when taking the card down turned it off (see takeDownSticky).
let takenDown: (Stuck & { title: string; until: number; beacon?: { was: OpenGoal['beacon'] } }) | null = null
const canPutBack = (): boolean => !!takenDown && takenDown.until > Date.now() && !stickies.has(`${takenDown.type}:${takenDown.id}`)
/** A sticky taken down by its own hand: peeled off, said where it is seen, and kept a while for "Put it back". */
function takeDownSticky(win: BrowserWindow | null, title: string): void {
  const key = keyOfSticky(win)
  if (!win || !key) return
  const [type, ...rest] = key.split(':')
  const id = rest.join(':')
  // Taken down folded, it is kept folded, with its card's own place.
  const ownPlace = peeking.get(key)
  takenDown = { type, id, bounds: ownPlace ? cardOf(ownPlace, insetOf(key)) : cardFrame(key, win), tint: stuckAs(key)?.tint, asked: stuckAs(key)?.asked, pill: stuckAs(key)?.pill, title, until: Date.now() + ANSWER }
  // A goal's card that its goal's “Goal on screen” put up stays down once taken down: the goal's setting goes to off,
  // so its page says what is true (“The menu bar and Home still show it”). Left as it was, the next look at the
  // goals put the card straight back (beacons: as a goal changes, and every half minute), seen as “Take it down”
  // doing nothing. One only stuck by hand, on a goal that asks for no card of its own, is just unstuck.
  const goal = type === 'goal' && ownCards.has(key) ? openGoals().find((one) => one.id === id) : undefined
  if (goal) takenDown.beacon = { was: goal.beacon }
  stick(type, id, false)
  if (goal) setGoalBeacon(id, 'off')
  // Said by the window you are in; with neither in front, by the corner's card, over whatever you are doing.
  const voice = homeInFront() ? home : prompt && !prompt.isDestroyed() && prompt.isFocused() ? prompt : null
  if (voice) voice.webContents.send('sticky:taken', title)
  else showNudge({ kind: 'sticky', id: key, title, words: stickyWords(type, id), tint: goal || /^goals?$/.test(type) ? null : takenDown.tint ?? STICKY_TINT, count: 1 })
  updateTray()
  setTimeout(updateTray, ANSWER + 50)
}
/** A note's first words, for the small picture of its sticky; none for what is private or is no note. */
function stickyWords(type: string, id: string): string {
  if (type !== 'capture') return ''
  const note = database().prepare('select body, private from captures where id = ?').get(id) as { body: string; private: number } | undefined
  return !note || note.private ? '' : plainOf(note.body).replace(/\s+/g, ' ').trim().slice(0, 140)
}
/** The stickies shown or hidden by the key or a menu. Hidden, the corner's card says how many went, with the way back. */
function turnStickies(on = !stickyPrefs().shown): void {
  const out = [...stickies].filter(([key, win]) => !win.isDestroyed() && (win.isVisible() || peeking.has(key))).length
  showStickies(on)
  if (on) dropCard('all')
  else if (out) showNudge({ kind: 'sticky', id: 'all', title: '', words: '', tint: STICKY_TINT, count: out })
}
/** Back where it was, with its colour, coming in as any sticky does. */
function putStickyBack(): void {
  if (!canPutBack() || !takenDown) return
  const { type, id, bounds, tint, asked, beacon, pill } = takenDown
  takenDown = null
  dropCard(`${type}:${id}`)
  byHand(`${type}:${id}`)
  stuck.push({ type, id, bounds, tint, ...(asked ? { asked } : {}), ...(pill ? { pill } : {}) })
  stick(type, id, true, bounds)
  // Its goal's “Goal on screen” as it was, after the card is up again where it was (the look that follows finds it there).
  if (beacon) setGoalBeacon(id, beacon.was)
  updateTray()
}
/**
 * Stuck or brought back by hand while the desk is away (a meeting, or quiet hours set to take it): asked for, so it shows. Forgotten
 * when the desk comes back.
 */
const askedFor = new Set<string>()
/**
 * The windows where someone is writing alone now (a day's writing mode or a quiet room, told by desk:writing): while any
 * is, every sticky, goal card and the notch step away, and come back as they were after (the owner, 17 Dec). Not a
 * reason the desk is away (a meeting, quiet hours): nothing in Settings or the menus speaks of it.
 */
const writingAlone = new Set<number>()
const writingWatched = new WeakSet<Electron.WebContents>()
/** The desk is away: a meeting, or quiet hours where Settings says so, and “Show anyway” not asked for (meeting-away.ts). */
const deskIsAway = (): boolean => deskAway(gate().away, shownAnyway())
/** Done by hand (stuck, put back, brought back): while the desk is away, that one shows all the same. */
const byHand = (key: string): void => void (deskIsAway() && askedFor.add(key))
/**
 * Whether a sticky is on the desktop now: not in safe mode, nor away for a meeting or for quiet hours set to take the
 * desk (unless asked for by hand in them), the stickies shown, and not put away on its own.
 */
const stickyUp = (key: string): boolean => {
  const { blackout, away } = gate()
  return !blackout && !writingAlone.size && (!deskAway(away, shownAnyway()) || askedFor.has(key)) && stickyPrefs().shown && !stuckAs(key)?.hidden && (tucked.get(key) ?? 0) <= Date.now()
}
/** How many stickies are out on the screen: Tidy stickies is offered only when there is one to tidy. */
const stickiesOut = (): number => [...stickies].filter(([key, win]) => !win.isDestroyed() && stickyUp(key) && win.isVisible() && !peeking.has(key)).length
let toldOut = -1
let toldSeen = false
/** Whether any sticky is on the screen this moment, whatever the setting says: what "Show sticky notes" ticks. */
const stickiesSeen = (): boolean => [...stickies].some(([key, win]) => !win.isDestroyed() && (win.isVisible() || (peeking.has(key) && stickyUp(key))))
/** "Show sticky notes" ticked: one is on the screen, or they are meant to be and nothing (safe mode) keeps them in. */
const stickiesTicked = (): boolean => stickiesSeen() || (stickyPrefs().shown && !gate().blackout)
/** The menus' fold: every open card folded into its pill, or the ones it folded opened again; nothing when there is neither. */
const foldWay = (): 'fold' | 'open' | null => (openCards().length || notchOpen ? 'fold' : foldedByKey.some((key) => stuckAs(key)?.pill) ? 'open' : null)
const tuckItems = (): Electron.MenuItemConstructorOptions[] => tuckLines().map(({ label, run }) => ({ label, accelerator: chordFor(FOLD_KEY), registerAccelerator: false, click: run }))
/** The fold's key, from anywhere (the owner, 16 Dec: "why isnt there a shortcut button to fold"): shown on its line in both menus. */
const FOLD_KEY = '⌃⌥⌘F'
/** The same line for a sticky's own menu (popup-menu.ts), with the keys it answers to. */
const tuckLines = (): (PopupLine & { label: string; run: () => void })[] => {
  const way = foldWay()
  return way === 'fold' ? [{ label: 'Fold every card into its pill', keys: FOLD_KEY, run: foldDesk }] : way === 'open' ? [{ label: 'Open the cards it folded', keys: FOLD_KEY, run: foldDesk }] : []
}
/** Each window told when that count changes, and the menu bar rebuilt to match. */
function tellStickiesOut(): void {
  setTimeout(() => {
    const now = stickiesOut()
    const seen = stickiesSeen()
    if (now === toldOut && seen === toldSeen) return
    toldOut = now
    toldSeen = seen
    updateTray()
    for (const win of BrowserWindow.getAllWindows()) if (!win.isDestroyed()) win.webContents.send('stickies:out', now)
  }, 0)
}
/** The stickies and the Look over one: kept by their own rule, never the main window's. */
const shielded = new WeakSet<BrowserWindow>()
/** A sticky, a goal card or the Look over one, shown in screen recordings as their switch says. */
const shield = (win: BrowserWindow): void => (shielded.add(win), protect(win))
/**
 * Every sticky as the settings say now: shown or away. `atOnce`: back from a meeting or quiet hours, each is simply
 * there again where it was, with no drop, fade or sound: nobody asked for a show.
 */
function applyStickies(atOnce = false): void {
  // Put away for writing alone keeps its shape as for a meeting: a pill stays a pill.
  const away = deskIsAway() || writingAlone.size > 0
  for (const [key, win] of stickies) {
    if (win.isDestroyed()) continue
    const up = stickyUp(key)
    // Going away, it is out of sight before anything about it changes shape: a pill at the edge is made its whole
    // card again below, and that must never be seen on the way out (a call just started).
    if (!up) win.hide()
    // Away for a meeting or quiet hours, it keeps the shape it has (a pill stays a pill, its page still drawn as one),
    // so it is back exactly as it was, with nothing to draw again in front of you.
    if (!up && away) continue
    // Its ring in the notch or its whole card, as it is and as the clock says, before it comes in: it arrives as what it is.
    shapeCard(key, win, false)
  }
  // The folded ones' rings, once for them all.
  tellNotch()
  // Coming out, each fades in and settles, one after another.
  for (const [key, win] of stickies) {
    // One still drawing comes in by itself once it has (see stick): never shown empty.
    if (win.isDestroyed() || !stickyUp(key) || !stickyReady.has(win) || peeking.has(key)) continue
    if (atOnce) void (win.isVisible() || (win.setOpacity(1), win.showInactive()))
    else arriveSticky(win)
  }
  tellStickiesOut()
}
/**
 * The desk as a meeting, quiet hours (where Settings' “Sticky notes and goal cards step away too” is on) and “Show
 * anyway” say now (in-meeting.ts, meeting-away.ts). Away: every sticky
 * note, the Today sticky, every goal card and tab hides at once, and a card Haligtree offered on its own with them. Back:
 * each where it was, at once and silent, and no moment missed is made up for. Run when a signal comes or goes, when
 * the setting or quiet hours are changed, when “Show anyway” is chosen, and by the clock (quiet hours' start and end).
 */
let deskWhy: 'meeting' | 'quiet' | null = null
let deskHidden = false
/** What the windows were last told, so they are told again only when it changes. */
let deskTold = ''
/**
 * Nudge cards on the screen as the desk went away: back with it, if they still hold a card. Only a window whose
 * cards Haligtree offered on its own (the review reminder, a practice): a task's alert is yours, and stays up in a
 * meeting as it would with none, as does an answer to something you just did (a sticky hidden, a site sent away).
 */
const nudgesAway = new Set<BrowserWindow>()
const nudgeTall = new WeakMap<BrowserWindow, number>()
/** A card window sent a card it has not yet said it shows (its height above none): its "empty" until then is old. */
const nudgeSent = new WeakSet<BrowserWindow>()
const nudgeKinds = new WeakMap<BrowserWindow, Set<string>>()
const OFFERED = ['review', 'practice']
const onlyOffered = (win: BrowserWindow): boolean => [...(nudgeKinds.get(win) ?? [])].every((kind) => OFFERED.includes(kind))
type DeskSaid = { why: 'meeting' | 'quiet' | null; hidden: boolean; seen: string; quiet: string }
const deskSaid = (): DeskSaid => ({ why: deskWhy, hidden: deskHidden, seen: meetingSeen(), quiet: quietSeen(deskHidden) })
function applyDesk(): void {
  const { away: why, blackout } = gate()
  // “Show anyway”, and what was stuck by hand, last only while what hid the rest stays the same: a call starting in
  // quiet hours hides them again.
  if (!anywayKept(true, deskWhy, why)) (forgetAnyway(), askedFor.clear())
  const hidden = deskAway(why, shownAnyway())
  const same = why === deskWhy && hidden === deskHidden
  deskWhy = why
  deskHidden = hidden
  // What a signal says is in Settings as it changes, whether or not the desk moved: told only when the words did
  // (the clock runs this every half minute, and no window is to draw again for nothing).
  const said = JSON.stringify(deskSaid())
  if (said !== deskTold) {
    deskTold = said
    for (const win of BrowserWindow.getAllWindows()) if (!win.isDestroyed()) win.webContents.send('desk:away', deskSaid())
  }
  if (same) return gemComes()
  if (!blackout) {
    applyStickies(true)
    if (hidden) {
      for (const { win } of nudgeWins.values()) if (!win.isDestroyed() && win.isVisible() && onlyOffered(win)) (nudgesAway.add(win), win.hide())
    } else {
      for (const win of nudgesAway) if (!win.isDestroyed() && (nudgeTall.get(win) ?? 0) > 0) win.showInactive()
      nudgesAway.clear()
    }
  }
  gemDesk()
  updateTray()
}
/**
 * A window began or stopped writing alone: going, the stickies and the notch fade out together, then are put away as for a
 * meeting; back, each comes in as it does when shown (arriveSticky) and the notch fades in. At once with Motion off.
 */
function deskWriting(id: number, on: boolean): void {
  const was = writingAlone.size > 0
  if (on) writingAlone.add(id)
  else writingAlone.delete(id)
  const now = writingAlone.size > 0
  if (now === was) return
  if (!now) return applyStickies()
  const shown = [...stickies.values(), ...(notch ? [notch] : [])].filter((win) => !win.isDestroyed() && win.isVisible())
  const away = (): void => {
    applyStickies(true)
    placeNotch()
    for (const win of shown) if (!win.isDestroyed()) win.setOpacity(1)
  }
  if (stillness() || !shown.length) return away()
  tween(220, (t) => void shown.forEach((win) => !win.isDestroyed() && win.setOpacity(1 - outCubic(t))), () => {
    // Left again before the fade ended: as they were.
    if (writingAlone.size) away()
    else for (const win of shown) if (!win.isDestroyed()) win.setOpacity(1)
  })
}

/** The menus' lines while the desk is away, beside “Show sticky notes”: why, and the way to have them out all the same. */
const awayItems = (): Electron.MenuItemConstructorOptions[] =>
  !deskWhy ? [] : deskHidden
    ? [{ label: deskWhy === 'meeting' ? 'Hidden for a meeting' : 'Hidden for quiet hours', enabled: false }, { label: 'Show anyway', click: () => showAnyway(true) }]
    : [{ label: deskWhy === 'meeting' ? 'Shown anyway for this meeting' : 'Shown anyway for these quiet hours', enabled: false }, { label: 'Hide them again', click: () => showAnyway(false) }]


/** What every window that lives on the desk is made as: a sticky's, and the notch's. */
const DESK_WINDOW: Electron.BrowserWindowConstructorOptions = {
  // See-through: what it holds is drawn by its page, with clear room round it.
  backgroundColor: '#00000000',
  transparent: true,
  frame: false,
  hasShadow: false,
  // Named for AeroSpace's floating rule, and with no close button and on every Space, like the box: such a window is
  // never tiled at all. Its own menu takes it down; quitting makes it closable first.
  title: APP_NAME,
  closable: false,
  // A panel, like the box: over a full-screen app too, and written in without bringing Haligtree, and its main window, to the front.
  type: 'panel',
  // Not resizable either: a resizable window keeps its zoom button in the style mask, and while any window button is left
  // AeroSpace counts it as a real window, files it under one workspace and hides it on the others.
  resizable: false,
  minimizable: false,
  maximizable: false,
  fullscreenable: false,
  skipTaskbar: true,
  show: false,
  webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: false }
}
/** Over other apps, on every Space, kept where it is when the desktop is shown, seen in recordings as its switch says, its clear room letting clicks through. */
function onDesk(win: BrowserWindow): void {
  win.setAlwaysOnTop(true, 'floating')
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
  // Kept on the screen when the desktop is shown, as the focus pill is (native/glass.mm, `stationary`).
  stationary(win)
  shield(win)
  passThrough(win, true)
}
function stick(type: string, id: string, on: boolean, bounds?: Electron.Rectangle): void {
  // A run that handed off to another book never puts a sticky up again: they belong to the book it left.
  if (on && (quitting || handedOff())) return
  const key = `${type}:${id}`
  const open = stickies.get(key)
  // A goal's page says whether its card is up, so it hears when that changes.
  if (type === 'goal') setTimeout(() => changed({ kind: 'item', id }), 0)
  if (!on) {
    stuck = stuck.filter((one) => `${one.type}:${one.id}` !== key)
    keepStuck()
    // It peels off rather than vanishing; already gone from the list, so stuck again mid-peel makes a new one.
    stickies.delete(key)
    forgetRing(key)
    if (open && !open.isDestroyed()) peelSticky(open)
    return
  }
  if (open && !open.isDestroyed()) {
    // Stuck again while put away: it comes back, and with the rest put away, they all do.
    const one = stuckAs(key)
    if (one?.hidden) (one.hidden = false), keepStuck()
    if (!stickyPrefs().shown) return void showStickies(true)
    // Still drawing what it holds: it comes in by itself once it has, never shown empty.
    return void (gate().blackout || (deskIsAway() && !askedFor.has(key)) || !stickyReady.has(open) || arriveSticky(open))
  }
  // The “+”'s note, its window made before it was asked for.
  const made = nextNote?.id === id && !nextNote.win.isDestroyed() ? nextNote.win : null
  if (made) nextNote = null
  // One window per sticky, ever: a copy left behind (not its own, not on its way out) goes now.
  for (const other of BrowserWindow.getAllWindows())
    if (other !== made && !other.isDestroyed() && !leaving.has(other) && keyInAddress(other) === key) other.destroy()
  const { workArea } = screen.getPrimaryDisplay()
  // A new one lands top right, each fanned a little down and to the side of the last.
  // The window is the note plus room for its lean and shadow.
  // A saved place is brought back onto a screen that exists now: a display
  // unplugged, or a note dragged past an edge, never leaves it out of reach.
  // A goal's card is taller than a note: the days left and the road. The
  // goals together (type 'goals') a little wider: their lanes and the legend.
  // Today's list is a little taller than a note: a few tasks under its title.
  const size = madeSize(type)
  // A goal's card and the goals together keep their own size.
  const fixed = type === 'goal' || type === 'goals'
  // A saved place keeps the card itself on a screen: paper's clear room round it may hang past the edge.
  const frame = bounds && windowAround(bounds, insetOf(key))
  const place = frame
    ? cardInView({ ...frame, ...stickySize(fixed ? size.width : frame.width, fixed ? size.height : frame.height, frame) }, insetOf(key), screen.getDisplayMatching(frame).workArea)
    : freeSpot(workArea, size.width, size.height, insetOf(key))
  const win = made ?? makeCard(type, id, place)
  made?.setBounds(place)
  // Counted from here, not from when its window was made: one made ahead had used its wait up before it was asked for,
  // and stood there without its page, losing the first words typed (23 Dec).
  setTimeout(() => comesAnyway.get(win)?.(), PATIENCE)
  stickies.set(key, win)
  for (const event of ['show', 'hide', 'closed'] as const) win.on(event as 'show', tellStickiesOut)
  tellStickiesOut()
  // A new note starts open, pinned where it lands; Today and a goal's card start as rings in the notch.
  if (!stuck.some((one) => `${one.type}:${one.id}` === key)) stuck.push({ type, id, bounds: cardOf(place, insetOf(key)), touched: Date.now(), ...(!handStuck.delete(key) && (pillWish.get(key) ?? (type === 'today' || fixed)) ? { pill: true } : {}) })
  keepStuck()
  // Drawn already: it comes in now. One still drawing comes in by itself once it has.
  if (stickyReady.has(win) && stickyUp(key)) dealCard(key, win)
}
/** A drawn card onto the desk, whole or as its ring, after the main window if that is on its way. */
const dealCard = (key: string, win: BrowserWindow): void => afterHome(() => (shapeCard(key, win), arriveSticky(win)))
/**
 * A card's window, hidden, its page loading: everything a card is but its place on the desk. It comes in once `stick` has
 * put it there and its page has drawn what it holds. `ahead`: made for a note that is not in the book yet (readyNote).
 */
function makeCard(type: string, id: string, place: Electron.Rectangle, ahead = false): BrowserWindow {
  const key = `${type}:${id}`
  const fixed = type === 'goal' || type === 'goals'
  const onDeskNow = (): boolean => stickies.get(key) === win && stickyUp(key)
  const win = new BrowserWindow({
    ...place,
    // 6 points either side of its limits, for the corner grip's give (see sticky:resize).
    minWidth: 214,
    minHeight: 124,
    maxWidth: 486,
    maxHeight: 526,
    ...DESK_WINDOW
  })
  // Its place said again once made: the same, but a QA run's parked window keeps it as its own (HALIGTREE_QA_VIRTUAL).
  if (process.env.HALIGTREE_QA_VIRTUAL) win.setBounds(place)
  onDesk(win)
  // The desktop picture, blurred, behind its paper (frost.ts).
  frostWindow(win, onDeskNow)
  // Shown once its page has drawn what it holds (sticky:ready, a blank card was seen first) and the main window, if it
  // is opening, has painted: the desk comes in first, the cards are dealt onto it. Never later than PATIENCE.
  let painted = false
  let filled = false
  const arrive = (): void => void (painted && filled && (stickyReady.add(win), onDeskNow()) && dealCard(key, win))
  win.once('ready-to-show', () => ((painted = true), arrive()))
  readyWaits.set(win.webContents.id, () => ((filled = true), arrive()))
  comesAnyway.set(win, () => ((filled = true), (painted = true), arrive()))
  // Where you leave it is where it comes back.
  const remember = (): void => {
    // Folded, its window is away: the card's own place is kept as it was.
    if (peeking.has(key)) return
    const one = stuck.find((each) => `${each.type}:${each.id}` === key)
    if (one && !win.isDestroyed()) one.bounds = cardFrame(key, win)
    keepStuck()
  }
  // Carried by Haligtree, not the Mac: the page asks on a press (window:grab), then says where the pointer is on the
  // screen as it moves (window:carry, once a frame), and the card follows from where it was picked up, drawn onto a
  // guide when near and held there, rigid, until the hand takes it well past, as Raycast's window does. Carried by
  // the Mac it could not be held, and slid along under the line (10 Nov).
  let hold: { from: Electron.Rectangle; start: Point } | null = null
  // Picked up while risen on hover (glass): it is carried exactly under the hand, still risen, its guides judged by
  // where it would lie, and it settles down onto its place only once let go. Before, the guides took the rise for
  // being off its line and pulled the card 6 points away from the pointer.
  let rise = 0
  handDrags.set(win, {
    grab: (at) => {
      if (hold || win.isDestroyed()) return
      rise = unlift.get(win)?.() ?? 0
      if (!held.has(win)) (held.add(win), win.webContents.send('sticky:held', true))
      hold = { from: win.getBounds(), start: at }
      drag = dragGuides(others)
      drag.from(cardOf({ ...hold.from, y: hold.from.y + rise }, insetOf(key)))
    },
    carry: (now) => {
      if (!hold || !drag || win.isDestroyed()) return
      const { from, start } = hold
      const want = { ...from, x: from.x + now.x - start.x, y: from.y + now.y - start.y }
      const card = cardOf({ ...want, y: want.y + rise }, insetOf(key))
      const lined = drag.to(card)
      const to = { x: want.x + lined.x - card.x, y: want.y + lined.y - card.y }
      const at = win.getBounds()
      // Marked as Haligtree's own move before it is made: the Mac says 'moved' inside setPosition, and marked after,
      // each step of the carry read as a move by some other hand and started a second watch for the let-go
      // (whenLetGo), which put the card down a second time once the button came up.
      if (at.x !== to.x || at.y !== to.y) (placed.set(win, to), win.setPosition(to.x, to.y))
    },
    letGo: () => {
      if (!hold) return
      hold = null
      placed.delete(win)
      letGo()
    }
  })
  // Picked up by your hand: the page lifts the card (a deeper shadow; paper
  // straightens). Any move of Haligtree's own (a lift on hover, a glide) stops
  // there, so nothing pulls against your hand.
  win.on('will-move', () => {
    // Our own step of a drag by hand (carry's setPosition) is no new pick-up: taking the guides again from the card's
    // place on each step is what made them move while lining up (the user, 25 Nov).
    if (win.isDestroyed() || hold) return
    unlift.get(win)?.()
    grab(win)
    // Watched from the start on a Mac: picked up and put down without moving,
    // it is set down too. Elsewhere 'moved' comes once, at the end (hand.ts).
    // Picked up already on a line, it is held there without a tick.
    if (process.platform === 'darwin') {
      // Its guides are taken once, as it is first picked up; a later 'will-move' in the same carry keeps them.
      if (!drag || !held.has(win)) {
        drag = dragGuides(others, CARRIED)
        drag.from(cardOf(win.getBounds(), insetOf(key)))
      }
      whenLetGo(win, letGo, lining)
    }
    if (held.has(win)) return
    held.add(win)
    win.webContents.send('sticky:held', true)
  })
  // Moved by your hand: nothing happens until you let go (hand.ts), so it follows the pointer exactly.
  win.on('moved', () => {
    if (win.isDestroyed() || ours(win)) return
    if (held.has(win)) whenLetGo(win, letGo)
    // On a Mac a drag by hand always says 'will-move' first: a move without
    // one is a window manager's (AeroSpace hiding it on another workspace,
    // in the screen's corner). Left where it put it, never pulled back on
    // screen, which fought it, glitching in and out from the corner; and if
    // it was hidden, brought to the workspace you are on.
    else if (process.platform === 'darwin') parkedBy(win)
    else letGo()
  })
  // Carried into line with another card's edge, the trackpad taps once
  // (haptic.ts), as the Mac's own guides do; out of line and back, once again.
  // From its first move, Raycast's grey dashed guides show every line it can settle on (snap-lines.ts, guides.ts),
  // fixed until it is let go: a sticky has no home of its own, so they run along the other cards up on its screen
  // (another sticky, a goal's card, quick capture), down each one's left and right edges and across its top. The Mac
  // moves the window under your hand, so it follows the pointer exactly and is drawn onto the line as it is let go.
  let drag: ReturnType<typeof dragGuides> | null = null
  const others = (): ReturnType<typeof cardOf>[] => stickyCards(win)
  const lining = (now: Electron.Rectangle): void => void drag?.to(cardOf(now, insetOf(key)))
  // Let go: the card settles with a soft tap. Past an edge, it glides back
  // until the card is all in view; near the screen's edge or another sticky,
  // it glides into line with it (sticky-place.ts).
  const letGo = (): void => {
    if (win.isDestroyed()) return
    if (held.delete(win)) win.webContents.send('sticky:held', false)
    hideGuides()
    const carried = drag
    drag = null
    const risen = rise
    rise = 0
    if (ours(win)) return
    const real = win.getBounds()
    const now = { ...real, y: real.y + risen }
    const inset = insetOf(key)
    const area = besideNotch(screen.getDisplayMatching(now).workArea, cardOf(now, inset))
    const inView = cardInView(now, inset, area)
    // On the line the drag drew it on; put down by anything else (a move with no drag, off a Mac), onto one within reach.
    const pulled = carried ? carried.rest(cardOf(inView, inset), area) : lineUp(cardOf(inView, inset), others(), area, {}, CARRIED)
    const { x, y } = cardInView({ ...now, x: pulled.x - inset.left, y: pulled.y - inset.top }, inset, area)
    if (x !== real.x || y !== real.y) moveStickies([[key, win, { x, y }]], false)
    else remember()
  }
  win.on('resized', remember)
  // Its right-click menu, drawn by Haligtree (popup-menu.ts): the writing's own Cut, Copy and Paste where
  // you can write, then this sticky's own lines, its paper's colour, and the whole desk under "All stickies".
  const ownLines = (params: OwnMenuAsk): PopupLine[] => {
    const page = win.webContents
    // The edit runs in the sticky, its keys handed back first.
    const edit = (what: 'cut' | 'copy' | 'paste') => (): void => void (win.isDestroyed() || page[what]())
    const writing: PopupLine[] = params.isEditable
      ? [
          ...(params.editFlags.canCut ? [{ label: 'Cut', keys: '⌘X', run: edit('cut') }] : []),
          ...(params.editFlags.canCopy ? [{ label: 'Copy', keys: '⌘C', run: edit('copy') }] : []),
          ...(params.editFlags.canPaste ? [{ label: 'Paste', keys: '⌘V', run: edit('paste') }] : [])
        ]
      : params.selectionText ? [{ label: 'Copy', keys: '⌘C', run: edit('copy') }] : []
    // Its own: open it (its ↗) and take it down (its X, at once from here: choosing the line is the asking).
    // It says what it is first (a note, a task, a gem, a goal), so its lines are read as that kind's.
    const kind = type === 'capture' ? (database().prepare('select kind from captures where id = ?').get(id) as { kind?: string } | undefined)?.kind : undefined
    const own: PopupLine[] = [
      { heading: stickyKindWord(type, kind) },
      // Its ring's menu is its card's, and the way to keep the card open.
      ...(peeking.has(key) ? [{ label: 'Keep on screen', run: () => pinCard(key, win) }] : []),
      { label: `Open in ${APP_NAME}`, run: () => page.send('sticky:do', 'open') },
      { label: 'Take it down', keys: '⌘W', run: () => page.send('sticky:do', 'down') },
      // A note's own end, as its foot has them: kept out of sight (into the Archive), or into the Bin; each says so on the card with “Bring it back”.
      ...(type === 'capture' ? [
        { label: 'Archive', run: () => page.send('sticky:do', 'complete') },
        { label: 'Delete', danger: true, run: () => page.send('sticky:do', 'bin') }
      ] : [])
    ]
    // Its paper's colour, kept with it; a goal's card and the goals together keep their own.
    const now = tintOf(key)
    const colours: PopupLine[] = fixed ? [] : [
      { heading: 'Paper colour' },
      { swatches: STICKY_TINTS.map(([tint, label]) => ({ color: tintDot(tint), label, on: now === tint, run: () => tintSticky(key, tint) })) }
    ]
    const all: PopupLine[] = [
      { label: 'Tidy stickies down the right edge', run: () => void tidyStickies(page) },
      ...(canUntidy() ? [{ label: 'Put stickies back where they were', run: untidyStickies }] : []),
      ...tuckLines()
    ]
    // Every sticky's lines in the menu itself: two or three lines folded behind "All stickies" were a step for nothing (10 Nov).
    const groups = [writing, own, colours, all].filter((group) => group.length)
    return groups.flatMap((group, n): PopupLine[] => (n ? [{ separator: true }, ...group] : group))
  }
  const ownMenu = (params: OwnMenuAsk): void => {
    if (win.isDestroyed()) return
    const lines = ownLines(params)
    const at = win.getBounds()
    void popupMenu(win, { x: at.x + params.x, y: at.y + params.y }, lines, load).then((path) => path && lineAt(lines, path)?.())
  }
  win.webContents.on('context-menu', (_event, params) => ownMenu(params))
  ownMenus.set(win.webContents, ownMenu)
  stickyLines.set(win, ownLines)
  // Closed any way but quitting is taken down, so it stays down after a restart.
  // One peeling off after it was taken down is already gone from the lists.
  win.on('closed', () => {
    if (stickies.get(key) !== win) return
    stickies.delete(key)
    if (quitting) return
    forgetRing(key)
    stuck = stuck.filter((one) => `${one.type}:${one.id}` !== key)
    keepStuck()
    if (type === 'goal') changed({ kind: 'item', id })
  })
  guard(win)
  // Its place in line, so neighbours lean opposite ways.
  const listed = stuck.findIndex((one) => `${one.type}:${one.id}` === key)
  const nth = listed < 0 ? stuck.length : listed
  const tint = tintOf(key)
  load(win, `?view=sticky&type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}&nth=${nth}${tint && tint !== 'plain' ? `&tint=${tint}` : ''}${ahead ? '&ahead=1' : ''}`)
  return win
}
/**
 * The “+”'s next note, made before it is pressed: its card's window, hidden, its page drawn and its editor open, on an id
 * that is written into the book only once the “+” is. A card made at the press took a window, a page and an editor
 * to load first, and stood there a second and more later (the owner, 23 Dec: "why is there such a delay in opening").
 * Made as the pointer comes to the strip, and again once one is used; with the strip left alone ten minutes it is let go,
 * so whoever never uses the “+” carries nothing for it.
 */
let nextNote: { id: string; win: BrowserWindow } | null = null
let nextNoteRests: ReturnType<typeof setTimeout> | undefined
function readyNote(): void {
  if (!notchUp()) return
  clearTimeout(nextNoteRests)
  if (!nextNote || nextNote.win.isDestroyed()) {
    const id = randomUUID()
    nextNote = { id, win: makeCard('capture', id, besideStrip(notchRings.length, madeSize('capture'), insetOf()), true) }
  }
  nextNoteRests = setTimeout(() => {
    if (nextNote && !nextNote.win.isDestroyed()) nextNote.win.destroy()
    nextNote = null
  }, 10 * 60_000)
}
/** A sticky's paper in another colour: kept, and the card told so it can change before your eyes. */
function tintSticky(key: string, tint: string): void {
  const one = stuckAs(key)
  if (!one) return
  one.tint = tint
  keepStuck()
  const win = stickies.get(key)
  if (win && !win.isDestroyed()) win.webContents.send('sticky:tint', tint)
}
/**
 * Whether the stickies left last time have been read back yet. Until then no goal card is made: one made first
 * (the goals told as the book opens) landed in a fresh spot, and the place kept for it was lost, so after a
 * restart (into the sandbox and back, say) a card could come back where another had been.
 */
let stickiesRestored = false
/** The stickies left on the desktop last time, back where they were. */
async function restoreStickies(): Promise<void> {
  try {
    // A gem's card left up from before kept things (19 Dec) was named 'nugget': it is a note's, read as one.
    const read = (JSON.parse(await readFile(stickyFile(), 'utf8')) as Stuck[]).map((one) => (one.type === 'nugget' ? { ...one, type: 'capture' } : one))
    // The goal stack, from before each goal had a card of its own: its place is the first card's.
    stackWas = read.find((one) => one.type === 'goal' && one.id === 'stack')?.bounds
    // A note's sticky whose note is gone (deleted or in the Bin while the app was down, or a hard quit before its card
    // came off the list) is left over, an empty card: it stays down.
    // An old page's card ('article') is a note's, as a gem's is.
    const gone = (one: Stuck): boolean => one.type === 'capture' || one.type === 'article'
      ? !database().prepare("select 1 from captures where id = ? and status != 'discarded'").get(one.id) : false
    const saved = read.filter((one) => !(one.type === 'goal' && one.id === 'stack') && !gone(one))
    // Kept as each was: one left open stays open, pinned; with every sticky tucked at the edge before pills, each is a pill.
    if (wasTucked()) for (const one of saved) one.pill ??= true
    stuck = saved
    if (saved.length + (stackWas ? 1 : 0) < read.length) keepStuck()
    // One that covers more than half of an earlier one is fanned out from it, and kept there.
    const covers = (a: Electron.Rectangle, b: Electron.Rectangle): boolean =>
      Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
        Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)) >
      (a.width * a.height) / 2
    saved.forEach((one, i) => {
      const { bounds } = one
      if (bounds && saved.slice(0, i).some((before) => before.bounds && covers(bounds, before.bounds)))
        one.bounds = onScreen({ ...bounds, x: bounds.x + 24, y: bounds.y + 64 })
    })
    for (const one of saved) stick(one.type, one.id, true, one.bounds)
  } catch {
    // None yet.
  }
  stickiesRestored = true
  tellNotch()
}

/**
 * Safe mode puts away every window that floats a note over your screen: the
 * stickies, the focus pill, notes in windows of their own. They come back as
 * they were when it ends. Their titles go plain too, in case anything lists them.
 */
function safeWindows(on: boolean): void {
  placeFocus()
  for (const win of BrowserWindow.getAllWindows()) {
    const url = win.webContents.getURL()
    if (win !== focusPill && !/[?&](view=sticky|note=)/.test(url)) continue
    if (on) {
      win.hide()
      if (url.includes('note=')) win.setTitle('Note')
    } else if ((win !== focusPill || (focusWanted && focusBubbleShown() && !isWelcoming() && timerWhere !== 'strip')) && (!url.includes('view=sticky') || [...stickies].some(([key, one]) => one === win && stickyUp(key) && !peeking.has(key)))) {
      win.setTitle(win.webContents.getTitle())
      win.showInactive()
    }
  }
  gemDesk()
}

/**
 * Seen by screen recorders and shares (the default), or kept out of them,
 * each kind of window by its own switch in Settings: the main window (and
 * every other window of Haligtree's: a note on its own, a drawing), quick
 * capture, the stickies and goal cards, and the session bubble with its glow.
 */
const groupOf = (win: BrowserWindow): keyof Recordings =>
  win === prompt ? 'box' : shielded.has(win) ? 'stickies' : win === focusPill || win === glow ? 'bubble' : 'main'
/** Kept out of shares and recordings, or not, as its kind's switch says. */
const protect = (win: BrowserWindow): void => win.setContentProtection(!recordingPrefs()[groupOf(win)])
// Kept out from the moment it is made, then set to its kind's switch once it
// is known which kind it is (before anything is shown): never seen by a camera in between.
app.on('browser-window-created', (_event, win) => {
  win.setContentProtection(true)
  setImmediate(() => !win.isDestroyed() && protect(win))
})

let homePainted = false
/**
 * The main window's page has drawn itself (its first render, then a frame):
 * not just Chromium's first paint, which comes before any of the app's code
 * has run and is a blank window. It is shown only once drawn, so arriving in
 * the sandbox (or anywhere) is never a blank screen for a moment.
 */
let homeDrawn = false
const drawnWaits: (() => void)[] = []
/** `then` once the main window's page has drawn itself; three seconds at most, whatever happens. */
function whenHomeDrawn(then: () => void): void {
  if (homeDrawn) return then()
  let done = false
  const go = (): void => void (done || ((done = true), then()))
  drawnWaits.push(go)
  setTimeout(go, PATIENCE)
}
/** How many trackpad taps were asked for (haptic.ts): what the stickies' probe reads. */
;(globalThis as { haligtreeTaps?: () => number }).haligtreeTaps = () => taps
/** Whether the window server shows Haligtree's cursor while it is not the active app: what the hand probe reads. */
;(globalThis as { haligtreeCursorShown?: () => boolean }).haligtreeCursorShown = () => cursorShown
/** Each tap's kind, in order ('align' or 'level'): what the scrub probe reads. */
;(globalThis as { haligtreeTapKinds?: () => string[] }).haligtreeTapKinds = () => [...tapKinds]
/** What the main window was sent to while it was not yet listening. */
let sentTo: [string, string, string?] | null = null
let sentVia: Via | null = null
/** The main window's page has asked for what it was sent: it is listening. */
let homeAsked = false

/**
 * The sandbox from the menu bar, in or out: the main window comes up and goes
 * the same way as its own buttons do (the blade and its sound, your look
 * carried), so there is one way it happens.
 */
const openSandbox = (): void => inHome('haligtree:sandbox-enter')
const leaveSandbox = (): void => inHome('haligtree:sandbox-leave')

/** Something the main window does, asked for from the menu bar: a book switched to, a new one named. */
function inHome(event: string, detail: unknown = null): void {
  const win = makeHome()
  const go = (): void => void win.webContents.executeJavaScript(`window.dispatchEvent(new CustomEvent(${JSON.stringify(event)}, { detail: ${JSON.stringify(detail)} }))`).catch(() => undefined)
  // Once the page has drawn itself, not just painted: its listeners are on by then, so nothing said
  // at the start (a restore, an import's end) is lost while the window is still coming up.
  // Told before the window is brought forward (openHome puts the box away and, where AeroSpace is installed, starts
  // asking it where you are): the page answers while that goes on, as the welcome played again shows its loader.
  whenHomeDrawn(go)
  openHome()
}

/** Told to the main window if it is drawn, without bringing it forward: a file sent from Finder says so where you are not looking. */
function inHomeQuietly(event: string, detail: unknown): void {
  if (home && !home.isDestroyed()) whenHomeDrawn(() => void home!.webContents.executeJavaScript(`window.dispatchEvent(new CustomEvent(${JSON.stringify(event)}, { detail: ${JSON.stringify(detail)} }))`).catch(() => undefined))
}

/**
 * The main window shown with its page already in it. A window kept hidden has its page drawn, but the Mac puts up the
 * window a frame or three (17 to 54 ms) before the page's picture reaches it, so the window's bare dark ground showed
 * first. So it comes up see-through and turns solid once the page has drawn a frame since being shown: one moment,
 * the whole window. A page that never answers (it broke) is shown all the same after PATIENCE.
 */
function showWhole(win: BrowserWindow): void {
  if (win.isVisible()) return win.show()
  win.setOpacity(0)
  win.show()
  let solid = false
  const done = (): void => void (solid || win.isDestroyed() || ((solid = true), win.setOpacity(1)))
  void win.webContents.executeJavaScript('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))').then(done, done)
  setTimeout(done, PATIENCE)
}

function openHome(): void {
  if (!home?.isVisible()) recordOpen('home')
  beaconMoment('open')
  // One window at a time: going to the main app puts the prompt away.
  if (prompt?.isVisible()) hideWindow(prompt)
  // Asked for from the menu bar or the box while another app is in front,
  // showing the window alone does not always bring Haligtree forward: `steal` does.
  app.focus({ steal: true })
  // Made ahead of time and kept when closed (see `makeHome`), so this is a
  // show, never a load: no wait, no blank frame.
  const win = makeHome()
  // Painted already (it was made in the background), or the first paint is
  // still to come: either way it shows the moment there is something to see.
  // Your workspace is read before the window shows, since showing it may
  // take you to its own. A hidden window may not be listed yet: then it is
  // moved once it shows, and your workspace is brought back.
  const reveal = (): void =>
    void (async () => {
      const here = AEROSPACE ? await aerospace('list-workspaces', '--focused') : ''
      const seen = await bringHere(win, here)
      if (win.isDestroyed()) return
      // A first run's window waits for its welcome (welcome:arrive): shown at once in the middle of the screen
      // (placeForWelcome). If its page never asks (it broke), it is shown all the same a moment later.
      if (firstRun() && !startTimes.shown) setTimeout(() => void (!win.isDestroyed() && !win.isVisible() && win.show()), 4000)
      else showWhole(win)
      // Started by a run that is waiting to go: it can now, with this window up in its place.
      arrived()
      if (!seen) setTimeout(() => void bringHere(win, here).then((now) => void (now && aerospace('workspace', here))), 60)
    })()
  whenHomeDrawn(reveal)
}

// AeroSpace, a tiling window manager, keeps a window on the workspace it was
// first seen on. The main window is made once and kept, so opening it would
// take you back to that workspace instead of coming to the one you are on.
// Where AeroSpace is installed, it is asked to move the window here first.
// A test run never asks the real one anything (it could move the person's windows or change their workspace): only a
// stand-in it names (qa/box-aerospace.mjs, qa/sticky-follow.mjs), or none.
const AEROSPACE = process.env.HALIGTREE_QA_AWAY ? process.env.HALIGTREE_AEROSPACE || undefined : ['/opt/homebrew/bin/aerospace', '/usr/local/bin/aerospace'].find((path) => existsSync(path))
const aerospace = (...args: string[]): Promise<string> =>
  new Promise((done) => execFile(AEROSPACE!, args, { timeout: 1500 }, (error, out) => done(error ? '' : out.trim())))

/** Move the main window to workspace `here`; false when AeroSpace does not list it yet. */
async function bringHere(win: BrowserWindow, here: string): Promise<boolean> {
  if (!AEROSPACE || !here || win.isDestroyed()) return true
  const rows = await aerospace('list-windows', '--all', '--format', '%{window-id}|%{app-pid}|%{workspace}|%{window-title}')
  const mine = rows.split('\n').map((row) => row.split('|')).find(([, pid, , title]) => Number(pid) === process.pid && title === win.getTitle())
  if (!mine) return false
  if (mine[2] !== here) await aerospace('move-node-to-workspace', '--window-id', mine[0], here)
  return true
}

/**
 * A sticky moved by a window manager. AeroSpace hides a window on another
 * workspace by moving it almost off its screen; a sticky is meant for every
 * workspace, so once it is parked like that each sticky it hid is moved to
 * the workspace in view, which AeroSpace then shows where it was. Without
 * AeroSpace, nothing is done. True when it was parked like that.
 */
function parkedBy(win: BrowserWindow): boolean {
  const b = win.getBounds()
  const area = screen.getDisplayMatching(b).bounds
  const seenW = Math.max(0, Math.min(b.x + b.width, area.x + area.width) - Math.max(b.x, area.x))
  const seenH = Math.max(0, Math.min(b.y + b.height, area.y + area.height) - Math.max(b.y, area.y))
  if (seenW * seenH > b.width * b.height * 0.1) return false
  // A glide of ours under way (a small window stepping aside as you left it) would pull it back out of hiding.
  stopAside(win)
  followWorkspace()
  return true
}
/** A window's number as AeroSpace names it (the Mac's own window number). */
const windowNumber = (win: BrowserWindow): string => win.getMediaSourceId().split(':')[1]
let following: ReturnType<typeof setTimeout> | null = null
function followWorkspace(): void {
  // A test run's windows are parked past the screen's edge on purpose: never sent anywhere, unless the run asks (HALIGTREE_QA_FOLLOW).
  if (!AEROSPACE || following || (process.env.HALIGTREE_QA_AWAY && !process.env.HALIGTREE_QA_FOLLOW)) return
  following = setTimeout(async () => {
    following = null
    const here = await aerospace('list-workspaces', '--focused')
    if (!here) return
    // Each sticky, and each small window, by AeroSpace's own name for its window: the Mac's window number.
    const ours = new Set([...[...stickies].filter(([key, one]) => !one.isDestroyed() && stickyUp(key)).map(([, one]) => one), ...(notch && !notch.isDestroyed() ? [notch] : []), ...BrowserWindow.getAllWindows().filter((one) => isSmall(one) && one.isVisible())].map((one) => one.getMediaSourceId().split(':')[1]))
    const rows = await aerospace('list-windows', '--all', '--format', '%{window-id}|%{app-pid}|%{workspace}')
    for (const [id, pid, workspace] of rows.split('\n').map((row) => row.split('|')))
      if (Number(pid) === process.pid && ours.has(id) && workspace !== here) await aerospace('move-node-to-workspace', '--window-id', id, here)
  }, 150)
}

/**
 * Where the main window opens: where you last left it, or, the first time,
 * filling the usable part of the screen the pointer is on (under the menu
 * bar, beside the Dock), the way Spotify opens: large, but not full screen.
 * A saved place on a screen that is gone is not used.
 */
const homeFile = (): string => join(app.getPath('userData'), 'main-window.json')
function homePlace(): Electron.Rectangle {
  try {
    const saved = JSON.parse(readFileSync(homeFile(), 'utf8')) as Electron.Rectangle
    const area = screen.getDisplayMatching(saved).workArea
    const seen = Math.min(saved.x + saved.width, area.x + area.width) - Math.max(saved.x, area.x) >= 120 && Math.min(saved.y + saved.height, area.y + area.height) - Math.max(saved.y, area.y) >= 80
    if ([saved.x, saved.y, saved.width, saved.height].every(Number.isFinite) && seen) return saved
  } catch {
    // Never opened yet: it fills the screen.
  }
  return { ...screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea }
}
/** Its size and place kept a moment after it stops changing; never full screen's, nor a glide's on the way. */
let homeKeep: ReturnType<typeof setTimeout> | null = null
function keepHomePlace(win: BrowserWindow): void {
  if (homeKeep) clearTimeout(homeKeep)
  homeKeep = setTimeout(() => {
    homeKeep = null
    if (win.isDestroyed() || win.isFullScreen() || !win.isVisible() || pending?.win === win || welcomePlaced || isWelcoming()) return
    void writeWhole(homeFile(), JSON.stringify(win.getBounds())).catch(() => undefined)
  }, 400)
}

/**
 * The welcome's window: put in the middle of the screen at once, the welcome playing in it, and grown to the app's own
 * size only when the welcome ends (growAfterWelcome).
 *
 * Under AeroSpace the welcome's window floats while the welcome plays (AeroSpace tiles a window whose full-screen
 * button works, and leaves one whose button is off where it was put; AxUiElementWindowType.swift), and is given back
 * to its tiling when it grows.
 */
/** The main window stands in the middle of the screen for the welcome, to grow when it ends. */
let welcomePlaced = false
/** Floated for the welcome under AeroSpace (or made so from the start, a first run's): tiled again as it grows. */
let floated = false
/**
 * Each placing and each grow takes a turn: a grow outrun by a newer placing (the page made again mid-welcome, a
 * development run's reload, and the welcome back at once) leaves the window to it, and a placing during a grow puts
 * the window back in the middle with where it stood kept again.
 */
let welcomeTurn = 0
/** A grow under way: where the window stood before the welcome. */
let growing: { was: ReturnType<typeof windowBeforeWelcome> } | null = null

/**
 * The welcome's window on a screen: in the middle of its usable part, about Dia's share of it, never smaller than its
 * pages need (1100 by 748: the Write and Remember pages' cards and curves fit there, not at 960 by 600; the last page's
 * two choices were cut at 0.625 of the width, the user, 15 Nov 2026: "we can afford to make the welcome a little bit
 * taller"), the desktop showing round it on any screen.
 */
function welcomePlace(display: Electron.Display): Electron.Rectangle {
  const area = display.workArea
  const width = Math.min(area.width - 64, Math.max(1100, Math.min(1280, Math.round(area.width * 0.62))))
  const height = Math.min(area.height - 64, Math.max(748, Math.round(width * 0.68)))
  return { x: area.x + Math.round((area.width - width) / 2), y: area.y + Math.round((area.height - height) / 2), width, height }
}

/**
 * The welcome's window, put in the middle of the screen for the welcome (where it stood is kept, to grow back to), and
 * shown at once if it was not.
 */
async function placeForWelcome(rect: Electron.Rectangle): Promise<void> {
  const win = home
  if (!win || win.isDestroyed() || win.isFullScreen()) return
  const turn = ++welcomeTurn
  if (growing) {
    // Growing back from a welcome just left: stopped where it is, and placed again, where it stood kept as before.
    if (growing.was) keepWindowBeforeWelcome(growing.was)
    growing = null
    welcomePlaced = false
  }
  if (!welcomePlaced) {
    welcomePlaced = true
    if (!windowBeforeWelcome()) keepWindowBeforeWelcome({ bounds: win.getNormalBounds(), maximized: win.isMaximized() })
    if (win.isMaximized()) win.unmaximize()
    if (AEROSPACE && !floated) {
      floated = true
      await aerospace('layout', 'floating', '--window-id', windowNumber(win))
      if (win.isDestroyed() || turn !== welcomeTurn) return
    }
    win.setFullScreenable(false)
    win.setBounds(rect)
  }
  if (!win.isVisible()) win.show()
}

/**
 * The welcome over: its window takes the app's own size (where it stood before the welcome; a first run's, where it
 * was last left or the whole usable screen) in one move, is given back to AeroSpace's tiling, and the page is told, to
 * bring the app up in it (welcome.tsx). The page under it is the welcome's plain ground while it grows (the app is not
 * laid out yet), so the move shows nothing being drawn again. One move, at once: a resize every frame from a timer
 * stuttered and redrew the window's edges and shadow each time, and under AeroSpace ended in a second jump into its
 * tile (the user, 15 Nov 2026: "expansion from welcome to main app looks wack and laggy, i shouldnt be able to see it
 * glitchily expand"); the Mac's own animated resize says it has ended ('resized') only for a window it animates on
 * screen, so a window off it waited 3 s for an end that never came. Under AeroSpace the tiling places it.
 */
async function growAfterWelcome(): Promise<void> {
  const win = home
  if (!win || win.isDestroyed()) return
  // Never put in the middle (full screen, or the plain way on another platform): nothing to grow, the app comes up at once.
  if (!welcomePlaced || growing) return void (welcomePlaced || win.webContents.send('welcome:grown'))
  const turn = ++welcomeTurn
  const was = windowBeforeWelcome()
  keepWindowBeforeWelcome(null)
  const from = win.getBounds()
  growing = { was }
  win.setFullScreenable(true)
  if (floated) {
    floated = false
    await aerospace('layout', 'tiling', '--window-id', windowNumber(win))
  }
  // Where it stood before the welcome; a first run's, the app's own place. Not where tiling has put it already.
  const to = was && !was.maximized ? was.bounds : homePlace()
  if (!win.isDestroyed() && turn === welcomeTurn && sameBox(win.getBounds(), from)) win.setBounds(to)
  // A placing took the window over meanwhile (the welcome back at once): it keeps it.
  if (win.isDestroyed() || turn !== welcomeTurn) return
  growing = null
  welcomePlaced = false
  if (was?.maximized) win.maximize()
  keepHomePlace(win)
  win.webContents.send('welcome:grown')
}

/**
 * Whether a window covers its screen's work area, read from where it is (or
 * is gliding to), never from `isMaximized`: a Mac's maximize is a zoom that a
 * tiling manager or a second screen can stop short while it still says yes.
 */
function fillsScreen(win: BrowserWindow): boolean {
  const bounds = boundsOf(win)
  return win.isFullScreen() || sameBox(bounds, screen.getDisplayMatching(bounds).workArea)
}
const tellFilled = (win: BrowserWindow): void => void (!win.isDestroyed() && win.webContents.send('home:filled', fillsScreen(win)))

/**
 * The red dot or ⌘W: the main window is put away, not closed, and comes
 * back the size and place it was put away at (see homePlace).
 *
 * Done here, never on the window's 'hide': on a Mac Electron also says
 * 'hide' whenever the window is merely covered, and going full screen moves
 * it to a Space of its own, as does switching Spaces or a tiling manager
 * parking it. Read as a put-away, that took the window straight back out of
 * full screen, so the green button and ⌃⇧F never held. Covered, the page
 * learns it from the browser's own visibility.
 */
function putHomeAway(): void {
  if (!home || home.isDestroyed()) return
  // Out of full screen first, then away: hidden while full screen, it would
  // leave its own Space behind, empty and black.
  if (home.isFullScreen()) return void (home.once('leave-full-screen', putHomeAway), home.setFullScreen(false))
  // Hidden, a page still reads as visible here: told, so its looping
  // effects (beams, orbs) stop until it is back.
  home.webContents.send('window:hiding')
  home.hide()
}


/**
 * The main window, made hidden: soon after start, so the first open is as
 * quick as every other, and again only if it is ever really gone. Closing it
 * (the red dot, ⌘W) hides it, as Todoist's does: Haligtree keeps running in the
 * Dock and the menu bar, and only quitting closes it for good.
 */
function makeHome(): BrowserWindow {
  if (home) return home

  // Large to start, filling the screen's usable part, then where you leave it. A first run (or the sandbox opened to
  // play the welcome, carriesWelcome) is made as the welcome's window: in the middle of the screen, its full-screen
  // button off so a tiling manager leaves it there (placeForWelcome), to grow to the whole usable screen as it ends.
  const opening = firstRun() || carriesWelcome()
  const place = opening ? welcomePlace(screen.getDisplayNearestPoint(screen.getCursorScreenPoint())) : homePlace()
  if (opening) (welcomePlaced = true), (floated = !!AEROSPACE)
  const made = (home = new BrowserWindow({
    ...place,
    show: false,
    title: APP_NAME,
    backgroundColor: pageColour(),
    fullscreenable: !opening,
    autoHideMenuBar: true,
    // The app draws its own toolbar, with the traffic lights set into it the
    // way Claude's and Linear's are, rather than a grey strip saying "Electron".
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 20, y: 20 },
    // The page it opens on, known before its first frame (haligtree.ts startLook): never the Day page first.
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: false, additionalArguments: [`--haligtree-start=${encodeURIComponent(JSON.stringify(startLook()))}`] }
  }))
  // Small enough to sit in a corner, not so small its pages fold up.
  home.setMinimumSize(560, 400)
  wearsPage(home)
  // Swipe back (swipe-back.tsx): the page hears the wheel but never the fingers. The Mac's scroll event says when
  // they touch and lift (its phase, native/glass.mm); resting still says nothing. Passed on for this window only.
  const sideways = home
  const number = Number(sideways.getMediaSourceId().split(':')[1])
  watchScroll((kind, windowNumber) => {
    if (!sideways.isDestroyed() && windowNumber === number) sideways.webContents.send('swipe:phase', kind)
  })
  // A force click on a thing opens it over the page (over-page.tsx), as Safari's opens a link's preview. The page
  // hears no force click, so the Mac's pressure events say it (native/glass.mm).
  // Sent when the press is in this window: by its number, or, when the Mac gives a pressure event no window (0), by
  // this window being the one in front, so a missing number never drops the press.
  watchForce((windowNumber) => {
    const here = !sideways.isDestroyed() && (windowNumber === number || (!windowNumber && sideways.isFocused()))
    if (here) sideways.webContents.send('force:click')
  })
  // Its place said again once made: a window made before it is shown can be
  // put in the middle of the screen instead of where it was asked to be.
  home.setBounds(place)
  home.on('focus', homeCameForward)
  home.on('close', (event) => {
    if (quitting || made !== home) return
    event.preventDefault()
    // Mid-welcome, ⌘W or the red dot would leave it half done, so it stays
    // until it is finished or skipped.
    if (isWelcoming()) return void home?.webContents.send('onboarding:held')
    putHomeAway()
  })
  home.on('closed', () => {
    if (made !== home) return
    home = null
    homePainted = false
    homeDrawn = false
    homeAsked = false
  })
  reached('made')
  home.once('ready-to-show', () => ((homePainted = true), reached('painted')))
  home.once('show', () => void (reached('shown'), qaTrace('home', home!, { drawn: homeDrawn, url: home!.webContents.getURL() })))
  // The fill icon follows the window, however it was filled or brought back:
  // the green button, a drag, a tiling manager. Not while it glides.
  for (const change of ['maximize', 'unmaximize', 'resized', 'moved', 'enter-full-screen', 'leave-full-screen'] as const)
    home.on(change as 'resized', () => void (home === made && pending?.win !== home && (tellFilled(home), keepHomePlace(home))))
  // Moved or resized, however (a tiling manager too): its tab row is told where the focus pill hangs over it now.
  // A page loaded afresh is told again: it remembers nothing from before.
  for (const change of ['move', 'resize', 'show', 'enter-full-screen', 'leave-full-screen'] as const) home.on(change as 'move', tellPillGap)
  home.webContents.on('did-finish-load', () => ((pillGapSaid = ''), tellPillGap()))
  guard(home)
  load(home, '?view=home')
  // A freeze in a development run says where it was stuck (src/main/freeze-catch.ts).
  catchFreezes(home, 'main window')
  return home
}

/** Same place, same size. */
function sameBox(a: Electron.Rectangle, b: Electron.Rectangle): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
}

/**
 * Where the box's top edge wants to be, and where it was last put.
 *
 * The box grows and shrinks downward from its top, so the writing never moves
 * on screen. Only near the bottom of the screen is it pushed up, just enough;
 * shrinking again, it goes back down to its top. The second half is how "has
 * it been moved since" is answered: a box no longer where it was put was
 * dragged, and its top is wherever it is now.
 */
let anchor: { y: number; became: number } | null = null

/** The box at a new size, its top where it wants to be, kept on the screen. */
function anchored(win: BrowserWindow, x: number, width: number, height: number): Electron.Rectangle {
  const bounds = boundsOf(win)
  if (!anchor || anchor.became !== bounds.y) anchor = { y: bounds.y, became: bounds.y }
  // Never taller than its screen holds under its controls' row: ⌃⇧F's 816 on a 1280 by 800 screen ran the card's foot
  // off the bottom, cut flat.
  if (win === prompt) height = Math.min(height, screen.getDisplayMatching({ ...bounds, height }).workArea.height - BOX_ABOVE - 8)
  const next = onScreen({ x, y: anchor.y, width, height }, win === prompt ? BOX_ABOVE : 0)
  anchor.became = next.y
  return next
}

/** The box to the height its content (or the panel, or the expander) asks for, in one glide. */
function refit(win: BrowserWindow, snap = false): Promise<void> {
  const bounds = boundsOf(win)
  // Not while the promote glide has it on its way to the main window: that size is the glide's, not the box's.
  if (promoting && win === prompt) return Promise.resolve()
  // Nor while it is tucked away for an area pick: fitted once it is back (shots:screen).
  if (tuckedWindow === win) return Promise.resolve()
  const next = anchored(win, bounds.x, win === prompt && !win.isFullScreen() ? boxWidth() : bounds.width, boxHeight())
  // Already there, or on its way: a glide under way is never restarted.
  if (sameBox(next, bounds) && !(snap && pending)) return Promise.resolve()
  if (keptRoom(win, next)) return Promise.resolve()
  return reshape(win, next, snap)
}
/** Where the box's left edge was before the side panel opened, and where opening put it: the same test, sideways. */
let panelFrom: { x: number; became: number } | null = null

/**
 * A sticky's size kept to a note's: never smaller than reads, never bigger
 * than about a postcard (480 by 520), and never more than half the screen it
 * is on, so one can't swallow the desk.
 */
function stickySize(width: number, height: number, at: Electron.Rectangle): { width: number; height: number } {
  const { workArea } = screen.getDisplayMatching(at)
  return {
    width: Math.round(Math.min(480, workArea.width * 0.5, Math.max(220, width))),
    height: Math.round(Math.min(520, workArea.height * 0.6, Math.max(130, height)))
  }
}

/**
 * A goal's beacon, kept as its goal says. Always: up on every Space. Now and
 * then: tucked away, out at a few moments (the first wake or unlock of the
 * day, the first time Haligtree is opened that day, and every three hours or so
 * of being at the Mac), then tucked again a minute later unless the pointer
 * is on it. Off: none. In a goal's last week, or past its day, now and then
 * stays up as always does. Quiet hours, safe mode and the stickies put away
 * all keep it down, as for any sticky.
 *
 * Each goal's beacon is a card of its own (a sticky of type 'goal'), with
 * only that goal on it. All of them together, each in its own colour with a
 * legend, is one more sticky, 'goals:all', put up by hand like a note, or by
 * itself when there are too many goals for cards of their own.
 */
/**
 * A goal's card in a window of its own: 300 points wide, a small
 * widget, with the 20 points of room round it that every card's window keeps for its shadow. Tall enough for the line
 * of its share of time gone and its logs to stand by itself above “Log progress” without taking the grid's room.
 */
const GOAL_SIZE = { width: 340, height: 436 }
const GOALS_SIZE = { width: 340, height: 400 }
/** A sticky's window as it is made, by its kind (stick). */
const madeSize = (type: string): { width: number; height: number } =>
  type === 'goal' ? GOAL_SIZE : type === 'goals' ? GOALS_SIZE : type === 'today' ? { width: 280, height: 300 } : { width: 300, height: 220 }
/**
 * A card's own paper width, the one it opens at: a goal's card and the goals' are their design width, always; Today and a note keep the width they
 * were given (their saved place), never under a note's least (stickySize). Never read from a window, which a squeezed
 * card made narrow once and so made every card after it narrow (21 Nov 23:15: "Fini / s…").
 */
function cardWide(key: string): number {
  const inset = insetOf(key)
  const room = inset.left + inset.right
  const type = key.slice(0, key.indexOf(':'))
  const made = madeSize(type).width - room
  if (type === 'goal' || type === 'goals') return made
  const saved = stuckAs(key)?.bounds?.width
  return saved ? Math.round(Math.max(220 - room, Math.min(480 - room, saved))) : made
}
/** At most this many goal cards on their own; more share the goals sticky. */
const GOAL_CARDS = 3
/** How long a goal just made waits for others before its card comes out. */
const FRESH_MS = 2000
let freshWait: ReturnType<typeof setTimeout> | undefined
/** The goals share the goals sticky now, and whether it was put up for that. */
let gathered = false
let gatheredOurs = false
/** Where the old goal stack sat, for the first goal card made after it. */
let stackWas: Electron.Rectangle | undefined
/** When each beacon may show again; Infinity is "at its next moment". */
const tucked = new Map<string, number>()
const beaconModes = new Map<string, 'always' | 'sometimes'>()
/** The goals whose “Goal on screen” asks for a card of their own, as of the last look at the goals (beacons). */
let ownCards = new Set<string>()
/** How many goals on screen have no ring of their own (past the third): what the goals' one ring says, "+2". */
let goalsPast = 0
ipcMain.handle('goals:past', () => goalsPast)
/** The goal cards the pointer is on: they never tuck away. */
const beaconHeld = new Set<string>()
const tuckTimers = new Map<string, ReturnType<typeof setTimeout>>()
/**
 * Which of the day's moments have come (wake, open), by the day they came, kept in the book's folder: a run started
 * by the one before (into the sandbox and back, another book, a restore) is not a new opening of the day, so a
 * now-and-then card tucked away stays tucked through it.
 */
const momentsFile = (): string => join(app.getPath('userData'), 'beacon-moments.json')
let momentsDone: Map<string, string> | null = null
const moments = (): Map<string, string> => {
  if (momentsDone) return momentsDone
  try {
    momentsDone = new Map(Object.entries(JSON.parse(readFileSync(momentsFile(), 'utf8')) as Record<string, string>))
  } catch {
    momentsDone = new Map()
  }
  return momentsDone
}
let lastAppear = Date.now()
/**
 * A goal's beacon as it should be now. Off until asked for on the goal itself: one setting for every goal at once put
 * each new goal on the desktop by itself, and 14 were turned off one by one (the owner, 22 Dec: "why do goals just
 * appear here if i did not explicitly put them on desk top?").
 */
const beaconMode = (goal: { goalAt: string; beacon: 'always' | 'sometimes' | 'off' | null }): 'always' | 'sometimes' | 'off' => {
  const mode = goal.beacon ?? 'off'
  return mode === 'sometimes' && daysLeft(goal.goalAt) <= 7 ? 'always' : mode
}
/** Every goal's beacon made, taken down or tucked as its goal says now. */
function beacons(): void {
  // Read back first (restoreStickies then calls this): each card where it was left, never a fresh spot.
  if (!stickiesRestored) return
  // Open goals come nearest day first, so one past its day is first of all.
  const goals = openGoals()
  const want = new Map(goals.map((goal) => [goal.id, beaconMode(goal)]))
  for (const key of [...beaconModes.keys()]) {
    const mode = want.get(key.slice(5))
    if (!mode || mode === 'off') (beaconModes.delete(key), tucked.delete(key))
  }
  for (const [id, mode] of want) {
    if (mode === 'off') continue
    const key = `goal:${id}`
    // Turned to now and then (or new), it waits for its moment; turned to always, it comes out.
    if (beaconModes.get(key) !== mode) {
      if (mode === 'sometimes') tucked.set(key, Infinity)
      else tucked.delete(key)
      beaconModes.set(key, mode)
    }
  }
  // A window for each goal with a beacon, nearest day first so they fan down in that order; none for the rest.
  // Never a flood: past GOAL_CARDS beacons (an import, say) the rest share the one goals sticky.
  // A goal made a moment ago waits a breath, so one made with others is never
  // put up only to be taken down again; one set to "Always" was asked for and
  // comes at once (the sandbox's Dune card, so it is the first in its column).
  const now = Date.now()
  const made = (goal: OpenGoal): number => Date.parse(goal.createdAt) || 0
  const fresh = goals.filter((goal) => now - made(goal) < FRESH_MS)
  if (fresh.length) (clearTimeout(freshWait), (freshWait = setTimeout(beacons, FRESH_MS)))
  const out = goals.filter((goal) => beaconModes.has(`goal:${goal.id}`))
  const crowded = out.length > GOAL_CARDS
  // The nearest three have a ring each (one set to "Always" by hand before the rest); more fold into the goals' one
  // ring, which says how many ("+2"). A ring is small, so a crowd no longer sends every goal to the shared card.
  const asked = out.filter((goal) => goal.beacon === 'always')
  const own = new Set([...asked, ...out.filter((goal) => goal.beacon !== 'always' && !fresh.includes(goal))].slice(0, GOAL_CARDS).map((goal) => `goal:${goal.id}`))
  goalsPast = out.filter((goal) => !own.has(`goal:${goal.id}`)).length
  // None for the rest, but one: a card stuck by hand (a page asked for it) is the person's own, and stays while its
  // goal is open. Taken down here it went by itself at the next look, half a minute at most after it was stuck
  // (the menu bar's clock runs this), with nothing changed: seen as a card that vanishes.
  ownCards = own
  const open = new Set(goals.map((goal) => `goal:${goal.id}`))
  for (const key of [...stickies.keys()]) if (key.startsWith('goal:') && cardComesDown(own.has(key), stuckAs(key)?.asked === true, open.has(key))) stick('goal', key.slice(5), false)
  for (const goal of goals) {
    if (!own.has(`goal:${goal.id}`) || stickies.has(`goal:${goal.id}`)) continue
    const at = stackWas
    stackWas = undefined
    stick('goal', goal.id, true, at)
  }
  // The goals sticky comes out once as they gather, and goes when it is no longer needed. Taken down by its X, it stays
  // down until they gather again. Nothing is said in the main window: it gathers a moment after a goal is made, when that
  // is not what the person is thinking about (the owner, 21 Dec: "what is this toast that appears very breifly right
  // after creating a new goal"). Which goals stand on their own is said where it is chosen (goals-view.tsx BeaconPick).
  if (!fresh.length) {
    const gather = crowded || out.some((goal) => !own.has(`goal:${goal.id}`))
    if (gather && !gathered) {
      gatheredOurs = true
      if (!stickies.has('goals:all')) stick('goals', 'all', true)
    }
    if (!gather && gathered && gatheredOurs) (stick('goals', 'all', false), (gatheredOurs = false))
    gathered = gather
  }
  applyStickies()
}
/** Tucked a minute from now, unless the pointer is on it then. */
function tuckLater(key: string): void {
  clearTimeout(tuckTimers.get(key))
  tuckTimers.set(key, setTimeout(() => {
    if (beaconHeld.has(key) || notchOpen === key || beaconModes.get(key) !== 'sometimes') return
    tucked.set(key, Infinity)
    applyStickies()
  }, 60_000))
}
/** A moment for the now-and-then beacons to come out: each kind once a day, the three-hourly one as it comes. */
function beaconMoment(kind: 'wake' | 'open' | 'active'): void {
  const { blackout, held } = gate()
  if (blackout || held || !stickyPrefs().shown) return
  if (kind !== 'active') {
    if (moments().get(kind) === dayKey()) return
    moments().set(kind, dayKey())
    void writeWhole(momentsFile(), JSON.stringify(Object.fromEntries(moments()))).catch(() => undefined)
  }
  const keys = [...beaconModes].filter(([, mode]) => mode === 'sometimes').map(([key]) => key)
  if (!keys.length) return
  lastAppear = Date.now()
  for (const key of keys) {
    tucked.delete(key)
    tuckLater(key)
  }
  applyStickies()
}

/** The cards folded into their rings now, each with the place its whole card rests at: its window is away. */
const peeking = new Map<string, Electron.Rectangle>()
/**
 * The notch: one strip of frosted glass flush with the screen's edge, holding a ring for every card folded away (Today
 * first, then the goals nearest first, then the notes most lately touched) and under them a “+” for a new note. Pointing
 * at a ring says its name beside it; a goal or Today pressed swells the notch itself into its card; a note comes out as
 * a card of its own beside it, and so does any of them asked to stay (“Keep on screen”) (notch.tsx draws all of it, notch-place.ts has the measures).
 *
 * One window for the whole of it, of one size for good, its middle the notch's own. Carried, only that window moves, so
 * its rings, its glass and an open card can never trail one another; with a window to each ring, every step of a carry
 * moved them one after another. Its folded cards' own windows stay hidden: their pages say what their rings read.
 */
let notch: BrowserWindow | null = null
let notchReady = false
/** The card open in the notch, by its key: a goal, the goals together, or Today. */
let notchOpen: string | null = null
/** Its rings as last worked out, and the cards its last ring stands for past the sixth (that ring's own first). */
let notchRings: NotchRing[] = []
let notchMore: string[] = []
/** An app's window fills the screen up to its edge (notch-place.ts fillsEdge): it steps into the edge until the pointer is near. */
let notchFills = false
/** What its page was last told, asked for again as it loads. */
let notchSaid: NotchState | null = null
ipcMain.handle('notch:now', () => notchSaid)
/** What each card's ring reads, as its own page last said (useRingWords). */
const ringWords = new Map<string, RingWords>()
ipcMain.on('notch:words', (event, words: unknown) => {
  const key = keyOfSticky(BrowserWindow.fromWebContents(event.sender))
  if (!key || !words || typeof words !== 'object') return
  ringWords.set(key, words as RingWords)
  if (peeking.has(key)) tellNotch()
})
/** Whether a card is on the screen, for what it plays only where it is seen: a folded one goes on reading, for its ring. */
ipcMain.handle('sticky:seen', (event) => BrowserWindow.fromWebContents(event.sender)?.isVisible() ?? false)
/** A sticky's right-click lines, by its window: its ring's menu is the same. */
const stickyLines = new WeakMap<BrowserWindow, (params: OwnMenuAsk) => PopupLine[]>()
/** The most rings the notch shows: past it, the last says how many more and lists them in the app's own menu. */
const RINGS_MAX = 6
/**
 * Where the notch stands: its edge, its middle and its screen. The middle of the main screen's right edge to begin
 * with; carried, it stays where it was put, kept in desk-notch.json.
 */
let notchSide: 'left' | 'right' = 'right'
let notchAt: number | null = null
let notchDisplay: number | null = null
let notchRead = false
const notchFile = (): string => join(app.getPath('userData'), 'desk-notch.json')
function readNotchPlace(): void {
  if (notchRead) return
  notchRead = true
  try {
    const read = JSON.parse(readFileSync(notchFile(), 'utf8')) as { side?: string; middle?: number; display?: number }
    if (read.side === 'left' || read.side === 'right') notchSide = read.side
    if (typeof read.middle === 'number') notchAt = read.middle
    if (typeof read.display === 'number') notchDisplay = read.display
  } catch {
    // Never carried: where it begins.
  }
}
/** The screen the notch stands on, and its middle there. */
function notchPlace(): { area: Electron.Rectangle; display: number; middle: number } {
  readNotchPlace()
  const display = screen.getAllDisplays().find((one) => one.id === notchDisplay) ?? screen.getPrimaryDisplay()
  return { area: display.workArea, display: display.id, middle: notchMiddle(notchAt, notchRings.length, display.workArea, timerOnStrip()) }
}
/** The session timer's room at the top of the strip: while it sits there, or is carried over it. */
const timerOnStrip = (): number => (timerNear || (timerWhere === 'strip' && !timerHeld) ? TIMER_ROOM : 0)
/** Whether the notch is up: with the session timer or any ring, or with the stickies shown at all (its “+” alone), never over the welcome. */
const notchUp = (): boolean => {
  const { blackout, away } = gate()
  return !quitting && !handedOff() && !blackout && (timerOnStrip() > 0 || (!writingAlone.size && (notchRings.some((one) => !one.gem) || (notchRings.length > 0 && !deskAway(away, shownAnyway())) || (stickiesRestored && stickyPrefs().shown && !deskAway(away, shownAnyway()) && !isWelcoming()))))
}
/** A screen's room for cards, without the notch's strip while it stands there; `card`: only where that card is level with it. */
function besideNotch(area: Electron.Rectangle, card?: Electron.Rectangle): Electron.Rectangle {
  if (!notchUp()) return area
  const { area: its, middle } = notchPlace()
  if (its.x !== area.x || its.y !== area.y) return area
  const half = notchTall(notchRings.length) / 2 + NOTCH.flare
  if (card && (card.y > middle + half || card.y + card.height < middle - half - timerOnStrip())) return area
  return { ...area, x: area.x + (notchSide === 'left' ? NOTCH.wide : 0), width: area.width - NOTCH.wide }
}
/** A small window faded in where it now stands: the notch as it first comes or changes edge, the pill as it changes place. */
function fadeInPlace(win: BrowserWindow | null): void {
  if (!win || win.isDestroyed()) return
  win.setOpacity(0)
  // Clear for the first few frames, while its page draws itself for the edge it is on now.
  tween(stillness() ? 60 : 240, (t) => void (!win.isDestroyed() && win.setOpacity(stillness() ? (t < 1 ? 0 : 1) : outCubic(Math.max(0, (t - 0.25) / 0.75)))))
}
/** The notch's window in its place, and its page told what it holds; nothing is asked of the book, so a carry runs at the hand's pace. */
function placeNotch(): void {
  if (!notchUp()) return void (notch && !notch.isDestroyed() && notch.hide())
  const { area, middle } = notchPlace()
  const { width, height } = NOTCH_WINDOW
  const box = { x: notchSide === 'right' ? area.x + area.width - width : area.x, y: middle - height / 2, width, height }
  const win = notch && !notch.isDestroyed() ? notch : (notch = makeNotch(box))
  const now: NotchState = { side: notchSide, rings: notchRings, open: notchOpen, room: [area.y - box.y, area.y + area.height - box.y], fills: notchFills, timer: timerNear ? 'near' : timerOnStrip() ? 'here' : null }
  const was = notchSaid
  if (was && was.side !== now.side) fadeInPlace(notch)
  if (JSON.stringify(now) !== JSON.stringify(notchSaid)) {
    notchSaid = now
    win.webContents.send('notch', now)
  }
  const at = win.getBounds()
  // The timer put on a strip at the very top of the screen: it glides down to make the room, as everything in it glides.
  if (at.x === box.x && at.y !== box.y && !notchHold && was && was.timer !== now.timer && win.isVisible()) glideTo(win, box, () => undefined)
  else if (at.x !== box.x || at.y !== box.y) win.setBounds(box)
  if (notchReady && !win.isVisible()) (fadeInPlace(notch), win.showInactive())
}
/** The notch's rings worked out again from the cards folded now, and the notch laid for them. */
function tellNotch(): void {
  const all = stackKeys().filter((key) => ringWords.has(key))
  notchMore = all.length > RINGS_MAX ? all.slice(RINGS_MAX - 1) : []
  notchRings = all.slice(0, RINGS_MAX).map((key): NotchRing => {
    const tint = tintOf(key)
    return {
      key,
      words: { ...ringWords.get(key)!, ...(tint ? { dot: tintDot(tint) } : {}) },
      ...(key === notchMore[0] ? { more: notchMore.length } : {})
    }
  })
  // Today's gem, waiting: after the first of them, its own small stamp and never a ring of the six.
  const waiting = gemWaiting()
  if (waiting) notchRings.splice(Math.min(1, notchRings.length), 0, { key: GEM_RING, words: { words: 'Today’s gem' }, gem: waiting, ...(gemComing ? { coming: true } : {}) })
  // Its goal ended, taken down, or past the sixth: the notch closes.
  // The keys go with it, as when it is folded (openInNotch): left able to take them, it was a window to switch to.
  if (notchOpen && !notchRings.some((one) => one.key === notchOpen && !one.more)) {
    notchOpen = null
    notchKeys(false)
  }
  placeNotch()
}
/** A card taken down or closed: its ring goes with it. */
function forgetRing(key: string): void {
  peeking.delete(key)
  ringWords.delete(key)
  tellNotch()
}
function makeNotch(box: Electron.Rectangle): BrowserWindow {
  // Larger than the screen allowed: carried to the screen's end, its clear room hangs past it, and the Mac leaves it there.
  const win = new BrowserWindow({ ...DESK_WINDOW, ...box, enableLargerThanScreen: true })
  win.setBounds(box)
  onDesk(win)
  // It never takes the keys while nothing in it asks for them: able to, it was the window macOS gave the keys back to as
  // AeroSpace's ⌥ h j k l moved between windows, and a ring focused from a click long ago showed its name by itself on a
  // workspace switch (the owner, 18 Dec). A goal's card open in it takes them while it is open (openInNotch), so a click
  // elsewhere still folds it; a click on a ring and a right-click menu need no keys.
  win.setFocusable(false)
  handDrags.set(win, carryNotch)
  // A click anywhere else closes the goal open in it: heard as the window losing the keys, never while a menu of its own took them.
  win.on('blur', () => menuOpenFor(win) || openInNotch(null))
  // Hidden by a window manager on a workspace switch (AeroSpace parks it in the screen's corner), it is sent to the
  // workspace you are on, as an open card is (parkedBy): only the cards listened, so with every goal folded into a ring
  // the notch stayed gone (the owner, 17 Dec: "tends to disappear as i switch workspaces").
  win.on('moved', () => notchHold || (process.platform === 'darwin' && parkedBy(win)))
  win.on('closed', () => notch === win && ((notch = null), (notchReady = false), (notchSaid = null)))
  // Shown once its page has drawn it, after the main window if that is on its way.
  const ready = (): void => afterHome(() => notch === win && !notchReady && ((notchReady = true), placeNotch()))
  readyWaits.set(win.webContents.id, ready)
  setTimeout(ready, PATIENCE)
  guard(win)
  load(win, '?view=notch')
  return win
}
/** The notch carried: up and down its edge, or over to the other edge, on the screen the pointer is on. */
let notchHold: { start: Point; middle: number } | null = null
const carryNotch: Carry = {
  grab: (at) => void (notchHold = { start: at, middle: notchPlace().middle }),
  carry: (now) => {
    if (!notchHold) return
    const display = screen.getDisplayNearestPoint(now)
    notchDisplay = display.id
    notchSide = now.x < display.workArea.x + display.workArea.width / 2 ? 'left' : 'right'
    notchAt = notchHold.middle + now.y - notchHold.start.y
    placeNotch()
  },
  letGo: () => {
    if (!notchHold) return
    notchHold = null
    // Kept where it stands now (held inside the screen).
    const { middle, display } = notchPlace()
    notchAt = middle
    void writeWhole(notchFile(), JSON.stringify({ side: notchSide, middle, display })).catch(() => undefined)
  }
}
/** The session timer is open on the strip: its card's fields need the keys as a goal's card does. */
let timerOpen = false
/** The strip takes the keys only while a card is open in it, a goal's or the timer's; `now`: it has them at once, asked for by a press. */
function notchKeys(now: boolean): void {
  if (!notch || notch.isDestroyed()) return
  notch.setFocusable(notchOpen !== null || timerOpen)
  if (now) notch.focus()
}
ipcMain.on('timer:keys', (event, open: unknown, pressed: unknown) => {
  if (BrowserWindow.fromWebContents(event.sender) !== notch) return
  timerOpen = open === true
  notchKeys(timerOpen && pressed === true)
})
/** The timer's ring pressed and moved: the pill comes off the strip into the hand (the pill's own grab, showFocus). */
ipcMain.on('timer:lift', (event) => void (BrowserWindow.fromWebContents(event.sender) === notch && focusPill && !focusPill.isDestroyed() && (timerLifted = true)))
/** A goal's card open in the notch, another in its place, or none: it stays its ring's own until it is folded. */
function openInNotch(key: string | null): void {
  if (notchOpen === key) return
  const was = notchOpen
  notchOpen = key
  placeNotch()
  // The keys only while a card is open in it: Esc and the click elsewhere that folds it (makeNotch).
  notchKeys(!!key)
  // One out now and then, let go: it tucks a minute later, as when the pointer leaves it.
  if (was && beaconModes.get(was) === 'sometimes') tuckLater(was)
  updateTray()
}
/** The cards the strip itself opens (notch.tsx draws them): Today, a goal and the goals together. A note is paper, and comes out of it. */
const opensInStrip = (key: string): boolean => key === 'today:today' || /^goals?:/.test(key)
/** A ring pressed (null: the open card folded): a goal or Today opens in the notch or folds, a note comes out as its paper, and the last past six lists the rest. */
ipcMain.on('notch:press', (event, key: unknown, x: unknown, y: unknown) => {
  if (BrowserWindow.fromWebContents(event.sender) !== notch || !notch) return
  if (typeof key !== 'string') return openInNotch(null)
  if (key === GEM_RING) return gemUp(true)
  const win = stickies.get(key)
  if (!win || win.isDestroyed()) return
  if (key !== notchMore[0]) return opensInStrip(key) ? openInNotch(notchOpen === key ? null : key) : pinCard(key, win)
  const goals = new Map(openGoals().map((goal) => [`goal:${goal.id}`, goal.title] as [string, string]))
  const lines: PopupLine[] = notchMore.flatMap((one) => {
    const card = stickies.get(one)
    if (!card || card.isDestroyed()) return []
    const name = one === 'today:today' ? 'Today' : one.startsWith('goals:') ? 'Goals' : goals.get(one) || card.webContents.getTitle() || 'A sticky note'
    return [{ label: `Open “${cut(name, 40)}”`, run: () => pinCard(one, card) }]
  })
  notchMenu(lines, x, y)
})
/** A ring right-clicked: its card's own menu. */
ipcMain.on('notch:menu', (_event, key: unknown, x: unknown, y: unknown) => {
  if (key === GEM_RING) return notchMenu(gemLines(), x, y)
  const win = stickies.get(String(key))
  const lines = win && !win.isDestroyed() ? stickyLines.get(win)?.({ x: 0, y: 0, isEditable: false, selectionText: '', editFlags: { canCut: false, canCopy: false, canPaste: false } }) : undefined
  if (lines) notchMenu(lines, x, y)
})
function notchMenu(lines: PopupLine[], x: unknown, y: unknown): void {
  if (!notch || notch.isDestroyed()) return
  const at = notch.getBounds()
  void popupMenu(notch, { x: at.x + (Number(x) || 0), y: at.y + (Number(y) || 0) }, lines, load).then((path) => path && lineAt(lines, path)?.())
}
/**
 * Beside the strip: a card's window level with the ring it comes out of (the `nth` down the strip; the “+” is the one past
 * the last), clear of the cards already there (freeSpot).
 */
function besideStrip(nth: number, size: { width: number; height: number }, inset: Inset): Electron.Rectangle {
  const { area, middle } = notchPlace()
  return freeSpot(area, size.width, size.height, inset, { side: notchSide, y: middle - notchTall(notchRings.length) / 2 + NOTCH.pad + nth * STEP })
}
/** Where a card coming to this place beside the strip sets out from: a little way back toward it. */
const outOfStrip = (at: Electron.Point): Electron.Point => ({ x: at.x + (notchSide === 'right' ? 40 : -40), y: at.y })
/**
 * The daily gem (daily-gem.ts picks it, daily-gem.tsx draws it): one thing you kept, on a stamp in the corner of the screen
 * you are on, the first time the Mac is opened each day. It has one see-through window over that screen's work area, up only
 * while something of it is drawn: the stamp flies across it, from the corner to the middle or to the strip at the edge.
 *
 * It waits through whatever has the screen or your attention: a meeting, quiet hours, safe mode, a full-screen app, writing
 * alone, Wrapped, the welcome. Left alone it waits in the strip until midnight; closed, only the menu bar still has it.
 */
const GEM_RING = 'gem:today'
let gemWin: BrowserWindow | null = null
/** Its page has loaded and hears what it is told; what was asked before that waits here. */
let gemHears = false
let gemAsked: GemAsk | null = null
/** Where it is now, as its page last said. */
let gemPlace: 'none' | 'corner' | 'open' | 'kept' = 'none'
/** The Mac was opened (started, woken, unlocked, or come back to after an hour) and its gem has not come yet. */
let gemDue = false
let gemIdled = false
/** Flying to the strip: its room is made there, and its small stamp shows as it lands. */
let gemComing = false
/** The gem as printed for the strip, read again only when its day or the book moves on. */
let gemKept: { day: string; gem: DailyGem | null } | null = null
/** For the probes, which bring it themselves: never by itself over a test that is about something else. */
const gemQa = globalThis as { haligtreeGem?: (full?: boolean) => { place: string; due: boolean; shown: boolean }; haligtreeGemFull?: boolean }

/** Nothing of it may be up over the person now: turned off, safe mode, a meeting, quiet hours set to take it, or a book being left. */
const gemHidden = (): boolean => {
  const { blackout, away } = gate()
  return quitting || !dailyGemOn() || handedOff() || blackout || !!writingAlone.size || deskAway(away, shownAnyway())
}
/** Whether an app has this screen to itself. */
const gemCovered = (display: Electron.Display): boolean =>
  process.env.HALIGTREE_QA_AWAY ? gemQa.haligtreeGemFull === true : coversScreen(windowsNow(), display.bounds, display.workArea, notchOn(display)?.height)
/** Today's, once it has come and while it is still a gem: what the menu bar's line opens. */
function gemToday(): DailyGem | null {
  if (!bookOpen() || !dailyGemOn()) return null
  const came = dailyState(database())
  if (!came || !stillGem(database(), came.id)) return null
  if (gemKept?.day !== dayKey() || gemKept.gem?.id !== came.id) gemKept = { day: dayKey(), gem: gemSaid(database(), came.id) }
  return gemKept.gem
}
/** Today's, waiting in the strip: not while it is up, and not once it was opened and closed. */
const gemWaiting = (): DailyGem | null => (gemPlace === 'corner' || gemPlace === 'open' || !bookOpen() || !dailyState(database())?.waits ? null : gemToday())
/** Tries again whenever what held it back may have gone: each signal of the desk, and the half minute. */
function gemComes(): void {
  if (!gemDue || !bookOpen() || !dailyGemOn() || (SANDBOX && !process.env.HALIGTREE_QA_AWAY)) return
  if (gemHidden() || gate().held || screenLocked || reading || isWelcoming()) return
  if (dailyState(database())) return void (gemDue = false)
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  if (gemCovered(display)) return
  const gem = quietly(() => dailyGem(database(), dayKey(), keyIds))
  gemDue = false
  if (!gem) return
  gemKept = { day: dayKey(), gem }
  gemTell({ do: 'come', gem, at: 'corner' }, display)
  updateTray()
}
/** The Mac was just opened: a gem comes if today's has not. */
function gemOpened(): void {
  if (process.env.HALIGTREE_QA_AWAY) return
  gemDue = true
  gemComes()
}
/** The half minute: a day gone by, and a Mac left awake that you have come back to. */
function gemTick(): void {
  const idle = powerMonitor.getSystemIdleTime()
  if (idle >= 3600) gemIdled = true
  else if (idle < 60 && gemIdled) (gemIdled = false, gemOpened())
  gemComes()
  // Midnight: yesterday's is in the strip no longer.
  if (notchRings.some((one) => one.gem) !== !!gemWaiting()) tellNotch()
}
/** What the desk's going away does to one that is up: it is in the strip when the desk comes back, the day not lost. */
function gemDesk(): void {
  if (gemHidden() && (gemPlace === 'corner' || gemPlace === 'open')) {
    gemTell({ do: 'away' })
    gemPlace = 'none'
    gemWin?.hide()
    gemKeys(false)
  }
  tellNotch()
  gemComes()
}
/** Opened from the strip (it flies from its place there) or fetched from the menu bar. */
function gemUp(strip: boolean): void {
  const gem = gemToday()
  if (!gem || gemPlace === 'open' || gate().blackout) return
  const from = strip ? gemSpot() : null
  const display = strip ? screen.getDisplayMatching(notchPlace().area) : screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  gemTell({ do: 'come', gem, at: 'open', from }, display)
}
/** The middle of its place in the strip, on that screen's work area; null with no strip up. */
function gemSpot(): Point | null {
  const nth = notchRings.findIndex((one) => one.gem)
  if (nth < 0 || !notchUp()) return null
  const { area, middle } = notchPlace()
  return { x: notchSide === 'right' ? area.width - NOTCH.wide / 2 : NOTCH.wide / 2, y: middle - notchTall(notchRings.length) / 2 + NOTCH.pad + nth * STEP + NOTCH.ring / 2 - area.y }
}
/** The keys, only while it is open: so Esc and a press anywhere else close it, and nothing is taken from what you were typing in before that. */
function gemKeys(on: boolean): void {
  if (!gemWin || gemWin.isDestroyed()) return
  gemWin.setFocusable(on)
  if (on) gemWin.focus()
}
function gemTell(what: GemAsk, display?: Electron.Display): void {
  if (what.do !== 'come' && (!gemWin || gemWin.isDestroyed())) return
  if (!gemWin || gemWin.isDestroyed()) {
    const win = (gemWin = new BrowserWindow({ ...DESK_WINDOW, ...(display ?? screen.getPrimaryDisplay()).workArea, focusable: false }))
    gemHears = false
    onDesk(win)
    win.on('blur', () => menuOpenFor(win) || (gemPlace === 'open' && gemTell({ do: 'left' })))
    // Filed away by a window manager as the workspace changed (parkedBy): brought to the one you are on, as the strip is.
    win.on('moved', () => win.isVisible() && process.platform === 'darwin' && parkedBy(win))
    win.on('closed', () => gemWin === win && ((gemWin = null), (gemPlace = 'none'), (gemHears = false)))
    guard(win)
    load(win, '?view=gem')
  }
  if (display) {
    gemWin.setBounds(display.workArea)
    gemWin.showInactive()
  }
  if (gemHears) gemWin.webContents.send('gem', what)
  else gemAsked = what
}
/** Its menu, on the stamp and on the small one in the strip: opened in the app's own menu window. */
function gemLines(): PopupLine[] {
  const gem = gemToday()
  if (!gem) return []
  const up = gemPlace === 'corner' || gemPlace === 'open'
  const note = (type: string): void => {
    gemOver()
    gemTell({ do: 'close' })
    sendHome(type, gem.id, undefined, 'window')
  }
  return [
    ...(up ? [] : [{ label: 'Open it', run: () => gemUp(true) }]),
    { label: 'Open its note', run: () => note('capture') },
    { label: 'Add a thought', run: () => note('thought') },
    ...(up ? [{ label: 'Later today', run: () => gemTell({ do: 'later' }) }] : [{ label: 'Close it for today', run: () => gemOver() }]),
    // A question you asked is kept until you answer or drop it: there is no mark on it to take off.
    ...(gem.asked ? [] : [{ separator: true } as const, { label: 'Stop remembering', run: () => (up ? gemTell({ do: 'stop' }) : void gemStop(gem.id)) }])
  ]
}
/** Closed: nothing of it waits in the strip any more. */
function gemOver(): void {
  if (bookOpen()) quietly(() => dailyWaits(database(), false))
  tellNotch()
}
/** Its mark taken off, or (`was`) put back exactly as it was. */
function gemStop(id: string, was?: GemStopped): GemStopped | null {
  const done = was ? (unstopGem(database(), id, was), was) : stopGem(database(), id)
  gemKept = null
  changed({ kind: 'capture', id })
  tellNotch()
  updateTray()
  return done
}
app.on('haligtree:daily-gem' as 'ready', () => (gemDesk(), updateTray()))
ipcMain.handle('gem:ready', (event) => {
  if (event.sender !== gemWin?.webContents) return
  gemHears = true
  if (gemAsked) event.sender.send('gem', gemAsked)
  gemAsked = null
})
ipcMain.on('gem:at', (event, at: unknown) => {
  if (event.sender !== gemWin?.webContents) return
  if (at === 'rest') return void ((gemPlace === 'none' || gemPlace === 'kept') && (gemKeys(false), gemWin.hide()))
  if (at === 'landed') return void ((gemComing = false), tellNotch())
  if (at !== 'none' && at !== 'corner' && at !== 'open') return
  const was = gemPlace
  gemPlace = at
  // Back from “Closed for today”, it waits again until it is closed; opened and closed, it does not.
  if (bookOpen()) quietly(() => dailyWaits(database(), at !== 'none'))
  if (at === 'open') gemKeys(true)
  else if (was === 'open' && at === 'corner') gemKeys(false)
  tellNotch()
  updateTray()
})
/** Off to the strip: its room made there now, and where that is. Null when the strip is on another screen, or none is up. */
ipcMain.handle('gem:strip', (event) => {
  if (event.sender !== gemWin?.webContents) return null
  gemPlace = 'kept'
  gemComing = true
  gemKeys(false)
  tellNotch()
  const { area } = notchPlace(), its = gemWin.getBounds()
  return its.x === area.x && its.y === area.y ? gemSpot() : null
})
ipcMain.on('gem:note', (event, id: unknown) => void (event.sender === gemWin?.webContents && sendHome('capture', String(id), undefined, 'window')))
ipcMain.handle('gem:stop', (_event, id: unknown, was: unknown) => gemStop(String(id), (was as GemStopped | null) ?? undefined))
ipcMain.on('gem:menu', (event, x: unknown, y: unknown) => {
  if (!gemWin || event.sender !== gemWin.webContents) return
  const at = gemWin.getBounds(), lines = gemLines()
  void popupMenu(gemWin, { x: at.x + (Number(x) || 0), y: at.y + (Number(y) || 0) }, lines, load).then((path) => path && lineAt(lines, path)?.())
})
if (process.env.HALIGTREE_QA_AWAY) gemQa.haligtreeGem = (open) => {
  if (open) (gemDue = true, gemComes())
  return { place: gemPlace, due: gemDue, shown: !!gemWin && !gemWin.isDestroyed() && gemWin.isVisible() }
}

/** The “+”: a new empty note, stuck on the desktop open and with the keys. It comes out of the “+” to stand beside it. */
ipcMain.on('notch:new-note', () => {
  const id = blankNote(nextNote && !nextNote.win.isDestroyed() ? nextNote.id : undefined)
  const key = `capture:${id}`
  const at = besideStrip(notchRings.length, madeSize('capture'), insetOf(key))
  arriveFrom.set(key, { ...outOfStrip(at), keys: true })
  byHand(key)
  handStuck.add(key)
  stick('capture', id, true, cardOf(at, insetOf(key)))
  handStuck.delete(key)
})
/**
 * Mac only: whether an app fills the screen beside the notch (glass.ts windowsNow), looked at while the notch is up. The
 * Mac tells no app that another's window grew, so it is asked: a list of places, about a millisecond. A test run never
 * reads the owner's windows: a probe says it (haligtreeFills).
 */
let fillsForced = false
;(globalThis as { haligtreeFills?: (on: boolean) => void }).haligtreeFills = (on) => void (fillsForced = on)
setInterval(() => {
  if (!notch || notch.isDestroyed() || !notch.isVisible() || notchHold) return
  const fills = process.env.HALIGTREE_QA_AWAY ? fillsForced : fillsEdge(windowsNow(), notchPlace().area, notchSide)
  if (fills !== notchFills) ((notchFills = fills), placeNotch())
}, 700).unref?.()
/** Whether a card is its ring now: folded (its “–”, the menu bar's fold, or made as one). */
const pillWanted = (key: string): boolean => stuckAs(key)?.pill === true
/** The open cards on the desk: what the menu bar's fold folds. */
const openCards = (): string[] => [...stickies].filter(([key, win]) => !win.isDestroyed() && stickyUp(key) && !pillWanted(key)).map(([key]) => key)
/** What the fold last folded, opened again by the next. */
let foldedByKey: string[] = []
/** The menu bar's fold: every open card folded into its pill; pressed again with none open, the ones it folded open again. */
function foldDesk(): void {
  // A goal open in the notch folds with them: one motion, the notch closing as the rings join it.
  const out = notchOpen !== null
  openInNotch(null)
  const open = openCards()
  const back = open.length || out ? [] : foldedByKey
  for (const key of open) {
    const one = stuckAs(key)
    if (one) one.pill = true
  }
  for (const key of back) {
    const one = stuckAs(key)
    if (one?.pill) delete one.pill
  }
  if (open.length || !out) foldedByKey = open
  keepStuck()
  for (const key of [...open, ...back]) beaconHeld.delete(key)
  applyStickies()
  updateTray()
}
/** Each card on the desk by name, with what it is now (“folded”, a ring in the notch, or “open”); chosen, it changes. */
function deskLines(): Electron.MenuItemConstructorOptions[] {
  const cards = [...stickies].filter(([key, win]) => !win.isDestroyed() && stickyUp(key))
  if (!cards.length) return []
  const goals = new Map(openGoals().map((goal) => [`goal:${goal.id}`, goal.title] as [string, string]))
  return [{ type: 'separator' }, ...cards.map(([key, win]): Electron.MenuItemConstructorOptions => {
    const name = key === 'today:today' ? 'Today' : key.startsWith('goals:') ? 'Goals' : goals.get(key) || win.webContents.getTitle() || 'A sticky note'
    const folded = peeking.has(key)
    return { label: `${cut(name, 32)}: ${folded ? 'folded' : 'open'}`, click: () => (folded ? pinCard(key, win) : foldCard(key, win)) }
  })]
}
/** The folded cards in the notch's order: Today, the goals nearest first, the notes last touched first. */
function stackKeys(): string[] {
  const keys = [...stickies.keys()].filter((key) => peeking.has(key) && stickyUp(key))
  if (!keys.length) return keys
  let goals: OpenGoal[] = []
  try {
    goals = openGoals()
  } catch {
    // The book shut (a quit under way): the goals keep the order they had.
  }
  const days = new Map<string, number>(goals.map((goal) => [`goal:${goal.id}`, goal.goalAt ? daysLeft(goal.goalAt) : Infinity]))
  const rank = (key: string): number => (key.startsWith('today:') ? 0 : key.startsWith('goal:') ? 1 : key.startsWith('goals:') ? 2 : 3)
  const near = (key: string): number => days.get(key) ?? Infinity
  return keys.sort((a, b) => rank(a) - rank(b) || (rank(a) === 1 ? near(a) - near(b) : (stuckAs(b)?.touched ?? 0) - (stuckAs(a)?.touched ?? 0)) || a.localeCompare(b))
}
/** A card folded into the notch: its window fades as it slips toward it, and is put away. */
function slipAway(key: string, win: BrowserWindow): void {
  const away = (): void => void (!win.isDestroyed() && (peeking.has(key) && win.hide(), win.setOpacity(1)))
  if (stillness() || !win.isVisible()) return away()
  const from = win.getBounds()
  const shape = reshaped.get(win)
  moving.add(win)
  tween(180, (t) => {
    // Opened again on the way: whoever opened it has the window now.
    if (win.isDestroyed() || reshaped.get(win) !== shape) return (moving.delete(win), false)
    win.setOpacity(1 - outCubic(t))
    const to = { x: Math.round(from.x + (notchSide === 'right' ? 40 : -40) * outCubic(t)), y: from.y }
    placed.set(win, to)
    win.setPosition(to.x, to.y)
    return true
  }, () => (moving.delete(win), away()))
}
/**
 * A card's window put away for its ring in the notch, or its whole card, as the card is (folded or pinned) and as the
 * clock says. `lay`: the notch told now (applyStickies tells it once for every card).
 */
function shapeCard(key: string, win: BrowserWindow, lay = true): void {
  if (win.isDestroyed()) return
  if (stickyUp(key) && pillWanted(key) && !beaconHeld.has(key)) {
    if (!peeking.has(key)) {
      madeOver(win)
      // Its whole card's place is kept while it is folded. Always its own width (cardWide), whatever its window was: a
      // card squeezed once never stays squeezed.
      const inset = insetOf(key)
      peeking.set(key, { ...win.getBounds(), width: cardWide(key) + inset.left + inset.right })
      slipAway(key, win)
    }
  } else {
    const rest = peeking.get(key)
    if (!rest) return
    // Opened by the menu bar's fold or by the clock, or away with the desk: its whole card at its own place.
    showCard(key, win, rest)
  }
  if (lay) tellNotch()
}
/** A folded card whole again at `at`, its window still put away: whoever asked brings it in (arriveSticky). */
function showCard(key: string, win: BrowserWindow, at: Electron.Rectangle): void {
  madeOver(win)
  peeking.delete(key)
  win.hide()
  win.setOpacity(1)
  placed.set(win, { x: at.x, y: at.y })
  win.setBounds(at)
}
/**
 * Opened and kept on screen (a note's ring pressed, “Keep on screen”, or a page's ask): a folded card comes out of the notch beside it,
 * level with its ring, and is yours to carry anywhere, as any sticky is. Its place is kept from now on.
 */
function pinCard(key: string, win: BrowserWindow): void {
  const one = stuckAs(key)
  if (!one || win.isDestroyed()) return
  delete one.pill
  one.touched = Date.now()
  beaconHeld.delete(key)
  const rest = peeking.get(key)
  if (rest) {
    const inset = insetOf(key)
    const at = besideStrip(Math.max(0, notchRings.findIndex((ring) => ring.key === key)), { width: cardWide(key) + inset.left + inset.right, height: rest.height }, inset)
    showCard(key, win, at)
    one.bounds = cardFrame(key, win)
    arriveFrom.set(key, outOfStrip(at))
    if (stickyUp(key)) arriveSticky(win)
  }
  keepStuck()
  tellNotch()
  tellStickiesOut()
  updateTray()
}
/** Its “–”: folded into its ring in the notch, its card's place kept for when it opens again. */
function foldCard(key: string, win: BrowserWindow): void {
  const one = stuckAs(key)
  if (!one || win.isDestroyed()) return
  one.pill = true
  one.touched = Date.now()
  keepStuck()
  beaconHeld.delete(key)
  shapeCard(key, win)
  tellStickiesOut()
  updateTray()
}
/**
 * A card folded or pinned by a page of the main window (the welcome's goal card), by its key. Asked before its card
 * is made (the goal is still being saved), or made again (Undo, then Redo), the card is made as asked.
 */
const pillWish = new Map<string, boolean>()
/** Stuck by hand from a page a moment ago and not made yet: made open. */
const handStuck = new Set<string>()
ipcMain.on('desk:pill', (_event, key: unknown, on: unknown) => {
  pillWish.set(String(key), on === true)
  const win = stickies.get(String(key))
  if (!win || win.isDestroyed()) return
  if (on === true) foldCard(String(key), win)
  else pinCard(String(key), win)
})
/** The card a page speaks for, and its window: a sticky's own, or, asked from the strip, the one open in it. */
function cardAsking(page: Electron.WebContents): { key: string; win: BrowserWindow } | null {
  const from = BrowserWindow.fromWebContents(page)
  const key = from && from === notch ? notchOpen : keyOfSticky(from)
  const win = from && from === notch ? stickies.get(key ?? '') : from
  return key && win && !win.isDestroyed() ? { key, win } : null
}
/** A card's “–” folds it into its ring in the notch; “Keep on screen”, on a card open in the strip, brings it out as a card of its own. */
ipcMain.on('sticky:pin', (event, on: unknown) => {
  const card = cardAsking(event.sender)
  if (card) on === false ? foldCard(card.key, card.win) : pinCard(card.key, card.win)
})

/**
 * Where a new sticky goes when it has no place of its own: down the right of
 * the screen, under the ones already there with a small gap, then the next
 * column to the left when a column is full. Never on top of another.
 * `beside`: out of the strip instead, from its own edge of the screen inward, each column's free place nearest to `y`.
 */
function freeSpot(area: Electron.Rectangle, width: number, height: number, inset: Inset, beside: { side: 'left' | 'right'; y: number | null } = { side: 'right', y: null }): Electron.Rectangle {
  const gap = 16
  // Cards apart and on screen, not windows: a paper card's clear room may overlap a neighbour's and hang past the edge.
  // A folded card is none: the notch's own strip is left out of the room instead, so no card is laid over it.
  area = besideNotch(area)
  const taken = [...stickies].filter(([key, win]) => !win.isDestroyed() && !peeking.has(key)).map(([key, win]) => cardOf(win.getBounds(), insetOf(key)))
  const card = cardOf({ x: 0, y: 0, width, height }, inset)
  const clear = (spot: Electron.Rectangle): boolean =>
    taken.every((one) => spot.x + spot.width + gap <= one.x || one.x + one.width + gap <= spot.x || spot.y + spot.height + gap <= one.y || one.y + one.height + gap <= spot.y)
  const windowAt = (x: number, y: number): Electron.Rectangle => ({ x: x - inset.left, y: y - inset.top, width, height })
  const { side, y: level } = beside
  const top = area.y + gap
  const foot = Math.max(top, area.y + area.height - gap - card.height)
  // Down the column from its top; or from the height asked for, outward both ways.
  const heights: number[] = []
  for (let y = top; y <= area.y + area.height - card.height; y += 8) heights.push(y)
  if (level !== null) (heights.push(Math.round(Math.max(top, Math.min(level, foot)))), heights.sort((a, b) => Math.abs(a - level) - Math.abs(b - level)))
  // Columns lined up on their outer edges, as the Mac's notifications are: the next column starts inward of the
  // cards already in this one, whatever their widths.
  const first = side === 'right' ? area.x + area.width - gap - card.width : area.x + gap
  for (let x = first; x >= area.x && x + card.width <= area.x + area.width;) {
    const y = heights.find((one) => clear({ x, y: one, width: card.width, height: card.height }))
    if (y !== undefined) return windowAt(x, y)
    const inColumn = taken.filter((one) => one.x < x + card.width && one.x + one.width > x)
    x = side === 'right' ? Math.min(x, ...inColumn.map((one) => one.x)) - gap - card.width : Math.max(x + card.width, ...inColumn.map((one) => one.x + one.width)) + gap
  }
  return windowAt(first, level === null ? top : Math.round(Math.max(top, Math.min(level, foot))))
}

/**
 * Every sticky to the screen the pointer is on, fanned from its top right: the
 * way back for one lost off an edge. Those out glide there one after another,
 * as Tidy's do; one put away by Show sticky notes is placed, then comes in.
 */
function gatherStickies(): void {
  const workArea = besideNotch(screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea)
  let n = 0
  const moves: [string, BrowserWindow, { x: number; y: number }][] = []
  for (const [key, win] of stickies) {
    // Only those meant to be up: never one put away, nor any in safe mode.
    if (win.isDestroyed() || !stickyUp(key) || peeking.has(key)) continue
    // The card fanned from the top right; its window's clear room round it may hang past the edge.
    const inset = insetOf(key)
    const { width, height } = cardOf(win.getBounds(), inset)
    const card = onScreen({ width, height, x: workArea.x + workArea.width - width - (n % 2) * 24, y: workArea.y + n * 64 })
    const bounds = { x: card.x - inset.left, y: card.y - inset.top }
    n += 1
    if (win.isVisible()) {
      moves.push([key, win, { x: bounds.x, y: bounds.y }])
      continue
    }
    placed.set(win, { x: bounds.x, y: bounds.y })
    win.setPosition(bounds.x, bounds.y)
    const one = stuckAs(key)
    if (one) one.bounds = cardFrame(key, win)
    arriveSticky(win)
  }
  keepStuck()
  moveStickies(moves)
}

/** Stickies Haligtree is moving now, and those your hand has picked up: a move of either is never taken for the other. */
const moving = new WeakSet<BrowserWindow>()
const held = new WeakSet<BrowserWindow>()
/** A sticky's lift on hover, called off when your hand picks it up. */
const unlift = new WeakMap<BrowserWindow, () => number>()
/**
 * How many times each sticky's window was made over (a card folded into its ring, opened out of it):
 * a glide started before (a lift and its settling) stops there, so it never carries a card back to where it stood.
 */
const reshaped = new WeakMap<BrowserWindow, number>()
/** A window made over by shapeCard: any lift called off and any glide under way stopped. */
const madeOver = (win: BrowserWindow): void => {
  unlift.get(win)?.()
  reshaped.set(win, (reshaped.get(win) ?? 0) + 1)
}

/**
 * Move a sticky's window along a path, a step every display frame on the one
 * clock all glides share (sticky-place.ts), so several move together without
 * stutter; it stops if your hand takes it on the way.
 */
function glide(win: BrowserWindow, ms: number, at: (t: number) => { x: number; y: number }, done?: () => void): void {
  moving.add(win)
  const shape = reshaped.get(win)
  tween(ms, (t) => {
    if (win.isDestroyed() || held.has(win) || (placed.has(win) && !ours(win)) || reshaped.get(win) !== shape) return (moving.delete(win), false)
    const to = at(t)
    const now = win.getBounds()
    placed.set(win, to)
    if (now.x !== to.x || now.y !== to.y) win.setPosition(to.x, to.y)
    return true
  }, () => {
    moving.delete(win)
    done?.()
  })
}

/**
 * Each sticky to a place, gliding one after another (40ms apart, the later
 * ones laid on top as cards dealt down a table are), or at once with Motion
 * off; kept as its place once there. `deal` false: one sticky put in line
 * where it lies, not brought to the top.
 */
function moveStickies(moves: [string, BrowserWindow, { x: number; y: number }][], deal = true): void {
  const still = stillness()
  moves.forEach(([key, win, to], nth) => {
    const land = (): void => {
      if (win.isDestroyed()) return
      const one = stuckAs(key)
      if (one) (one.bounds = cardFrame(key, win)), keepStuck()
    }
    const go = (): void => {
      if (win.isDestroyed()) return
      const from = win.getBounds()
      // Marked as Haligtree's own move first, so the glide is never taken for a drag.
      placed.set(win, { x: from.x, y: from.y })
      if (deal) win.moveTop()
      if (still) return (placed.set(win, to), win.setPosition(to.x, to.y), land())
      // Ease-out quart, as the box's own glide (reshape): most of the way at once, then settling.
      glide(win, 320, (t) => ({ x: Math.round(from.x + (to.x - from.x) * outQuart(t)), y: Math.round(from.y + (to.y - from.y) * outQuart(t)) }), land)
    }
    if (still || nth === 0) go()
    else setTimeout(go, nth * 40)
  })
}

/** Where each sticky was before the last tidy, for "Put them back", while it is fresh. */
let untidy: { moves: [string, BrowserWindow, { x: number; y: number }][]; until: number } | null = null
const canUntidy = (): boolean => !!untidy && untidy.until > Date.now()

/**
 * Every sticky out now, tidied on its own screen: a neat column down the
 * right edge, 24 points in, centred on the screen's height but never in its
 * top quarter, where other apps keep their buttons at the top right. Too many
 * for one column, they overlap as a fan, each peeking out below the last, and
 * every second one a little to the left so the edges read apart.
 * Each screen keeps its own: one plugged in for slides keeps the ones put there.
 * Said with "Put them back" by the window you asked from, or another one in sight.
 */
function tidyStickies(asker?: Electron.WebContents): number {
  const MARGIN = 24
  const GAP = 12
  const up = [...stickies].filter(([key, win]) => !win.isDestroyed() && stickyUp(key) && win.isVisible() && !peeking.has(key))
  const screens = new Map<number, { area: Electron.Rectangle; wins: [string, BrowserWindow][] }>()
  for (const [key, win] of up) {
    const display = screen.getDisplayMatching(win.getBounds())
    const one = screens.get(display.id) ?? { area: besideNotch(display.workArea), wins: [] }
    one.wins.push([key, win])
    screens.set(display.id, one)
  }
  const moves: [string, BrowserWindow, { x: number; y: number }][] = []
  const back: [string, BrowserWindow, { x: number; y: number }][] = []
  for (const { area, wins } of screens.values()) {
    // Each colour together (yellow first), and top to bottom as they were within it, so the order you had them in is kept.
    const shade = (key: string): number => STICKY_TINTS.findIndex(([tint]) => tint === tintOf(key))
    wins.sort(([one, a], [two, b]) => shade(one) - shade(two) || a.getBounds().y - b.getBounds().y || a.getBounds().x - b.getBounds().x)
    // Measured by the cards, not their windows: a paper card's clear room round it may overlap its neighbour's and hang past the edge.
    const sizes = wins.map(([key, win]) => cardOf(win.getBounds(), insetOf(key)))
    const top = area.y + Math.round(area.height * 0.25)
    const bottom = area.y + area.height - MARGIN
    const room = bottom - top
    const whole = sizes.reduce((sum, one) => sum + one.height, 0) + GAP * (sizes.length - 1)
    // One column if it fits; otherwise each steps down just enough for the last to end at the bottom.
    const fan = whole > room
    const last = sizes[sizes.length - 1].height
    const step = fan ? Math.max(8, Math.floor((room - last) / Math.max(1, sizes.length - 1))) : 0
    const tall = fan ? step * (sizes.length - 1) + last : whole
    let y = Math.max(top, Math.min(bottom - tall, Math.round(area.y + (area.height - tall) / 2)))
    wins.forEach(([key, win], nth) => {
      const { width, height } = sizes[nth]
      const { left, top: above } = insetOf(key)
      const right = area.x + area.width - MARGIN - width - (fan && nth % 2 ? 16 : 0)
      const was = win.getBounds()
      back.push([key, win, { x: was.x, y: was.y }])
      moves.push([key, win, { x: right - left, y: y - above }])
      y += fan ? step : height + GAP
    })
  }
  if (!moves.length) return 0
  untidy = { moves: back, until: Date.now() + ANSWER }
  moveStickies(moves)
  // The menu bar offers the way back while it is fresh, then drops it.
  updateTray()
  setTimeout(updateTray, ANSWER + 50)
  // Said where it will be seen: the window that asked if it is out, else the
  // main window or the box. Never inside a sticky: a notice on a card reads as
  // part of the note, and the move says itself, with "Put stickies back" in the menu bar.
  const seen = (win: BrowserWindow | null | undefined): boolean => !!win && !win.isDestroyed() && win.isVisible() && !keyOfSticky(win)
  const from = asker ? BrowserWindow.fromWebContents(asker) : null
  ;[from, home, prompt].find(seen)?.webContents.send('stickies:tidied', moves.length)
  return moves.length
}

/** "Put them back": each sticky to where it was before the last tidy. */
function untidyStickies(): void {
  if (!untidy) return
  const { moves } = untidy
  untidy = null
  moveStickies(moves.filter(([key, win]) => !win.isDestroyed() && stickies.get(key) === win))
  updateTray()
}

/**
 * Nudge a rectangle back onto the screen it is mostly on.
 *
 * There is no built-in for this. macOS keeps a window on screen when a person
 * drags it, but `setBounds` is not a drag and is taken literally - so growing
 * a window parked near an edge pushes half of it off. Pinned to the top left
 * of the work area if it is somehow bigger than the screen, which is the half
 * worth keeping.
 */
function onScreen(bounds: Electron.Rectangle, above = 0): Electron.Rectangle {
  const { workArea } = screen.getDisplayMatching(bounds)
  return {
    ...bounds,
    x: Math.round(
      Math.max(workArea.x, Math.min(bounds.x, workArea.x + workArea.width - bounds.width))
    ),
    y: Math.round(
      Math.max(workArea.y + above, Math.min(bounds.y, workArea.y + workArea.height - bounds.height))
    )
  }
}

/**
 * Quick capture's window is kept on its screen from the top of its controls' row (BOX_ROOM.top above the card), not
 * from the card's top: thrown, carried or opened at the top, the row stands just under the menu bar, never behind it.
 * The pill keeps it too, whose controls sit beside it: it then grows into the box where it is, with nothing moving.
 */
const BOX_ABOVE = BOX_ROOM.top
/** The box's card kept on its screen, with its controls' row above it on the screen too. */
const boxOnScreen = (bounds: Electron.Rectangle): Electron.Rectangle => onScreen(bounds, BOX_ABOVE)
/** A screen's work area less the controls' row above the box's card: where the box may be thrown. */
const boxArea = (area: Electron.Rectangle): Electron.Rectangle => ({ ...area, y: area.y + BOX_ABOVE, height: area.height - BOX_ABOVE })

/**
 * The top middle of a screen, the way Spotlight sits: across from the eye,
 * a quarter of the spare height down. Where the box first appears.
 */
function topMiddle(area: Electron.Rectangle, width: number, height: number): Electron.Rectangle {
  return { width, height, x: Math.round(area.x + (area.width - width) / 2), y: Math.round(area.y + Math.max(0, area.height - height) / 4) }
}

/** The box at the top middle or the middle of a screen, placed by its full height, so its top is the same however tall it opens. */
function opensAt(place: 'top' | 'centre', area: Electron.Rectangle, width: number, height: number): Electron.Rectangle {
  const full = SIZES.compact.height
  const { x, y } = place === 'top' ? topMiddle(area, width, full) : { x: Math.round(area.x + (area.width - width) / 2), y: Math.round(area.y + (area.height - full) / 2) }
  return { x, y, width, height }
}

/**
 * Quick capture's home, as Raycast's window has its own (the place it opens by default, which its guides mark and a
 * drag back near snaps to): where Settings opens it, the middle of its screen if that is “the middle”, else the top
 * middle, where it first opens. On the screen `box` is on, at its size: what its guides mark while it is carried and
 * where it settles carried near, and where a double-click on its grabber sends it.
 */
const boxHome = (box: Electron.Rectangle): Electron.Rectangle =>
  boxOnScreen(opensAt(boxPlacement().place === 'centre' ? 'centre' : 'top', screen.getDisplayMatching(box).workArea, box.width, box.height))

/** The work area of the screen the pointer is on. */
const pointerArea = (): Electron.Rectangle => screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea

/**
 * Where the box turns up when summoned, as Settings says: where you left it
 * (the default), or always the top middle or the middle of the screen; on the
 * screen the pointer is on (the default) or the one it was last on. Left on
 * another screen, it keeps its place relative to the screen it moves to.
 * Never off the screen.
 */
/**
 * Where the box was thrown to on each screen (⌘ and a two-finger flick, or
 * ⌃⌥ and an arrow), by the screen's id, kept across restarts in a small file
 * beside the data: summoned on that screen again, it comes back there.
 */
let spots: Map<number, { x: number; y: number }> | null = null
const spotsFile = (): string => join(app.getPath('userData'), 'box-spots.json')
function thrownSpots(): Map<number, { x: number; y: number }> {
  if (spots) return spots
  try {
    spots = new Map(Object.entries(JSON.parse(readFileSync(spotsFile(), 'utf8')) as Record<string, { x: number; y: number }>).map(([id, at]) => [Number(id), at]))
  } catch {
    spots = new Map()
  }
  return spots
}
function keepSpot(display: number, at: { x: number; y: number }): void {
  thrownSpots().set(display, { x: at.x, y: at.y })
  try {
    writeWholeSync(spotsFile(), JSON.stringify(Object.fromEntries(thrownSpots())))
  } catch {
    // Kept for this run only.
  }
}

/**
 * Where the box stood before it last stepped aside (stepAside: kept open, a click close by), and where the step took
 * it. A step aside is the box getting out of the way, not you placing it: while it still stands where the step left
 * it, its place is the one it left.
 */
let dodged: { from: { x: number; y: number }; to: { x: number; y: number } } | null = null
/** The box's place as you left it: where it stood before stepping aside, while it has not been moved since. */
function placedAt(bounds: Electron.Rectangle): Electron.Rectangle {
  if (!dodged || bounds.x !== dodged.to.x) return bounds
  // Grown in the corner, the screen's foot pushed it up from where the step put it (anchored): the same place still.
  const there = bounds.y === dodged.to.y || (anchor?.y === dodged.to.y && anchor.became === bounds.y)
  return there ? { ...bounds, ...dodged.from } : bounds
}

/**
 * Where the box was last put away, kept across restarts beside the thrown spots: the first open after a start comes
 * up there, not at the top middle again. Read once; pulled whole onto a screen as any place is (summonedAt).
 */
const lastPlaceFile = (): string => join(app.getPath('userData'), 'box-place.json')
let storedPlace: { x: number; y: number } | null | undefined
function lastPlace(): { x: number; y: number } | null {
  if (storedPlace !== undefined) return storedPlace
  try {
    const at = JSON.parse(readFileSync(lastPlaceFile(), 'utf8')) as { x?: unknown; y?: unknown }
    storedPlace = typeof at.x === 'number' && typeof at.y === 'number' && Number.isFinite(at.x) && Number.isFinite(at.y) ? { x: Math.round(at.x), y: Math.round(at.y) } : null
  } catch {
    storedPlace = null
  }
  return storedPlace
}
function keepPlace(at: { x: number; y: number }): void {
  if (storedPlace && storedPlace.x === at.x && storedPlace.y === at.y) return
  storedPlace = { x: at.x, y: at.y }
  try {
    writeWholeSync(lastPlaceFile(), JSON.stringify(storedPlace))
  } catch {
    // Kept for this run only.
  }
}

/**
 * Which way the wheel reads on this Mac. With natural scrolling (macOS's own
 * default, so on when the setting was never touched) a page's wheel deltas
 * run against the fingers; with it off they run with them. Chromium's pages
 * are not told which (no webkitDirectionInvertedFromDevice), so it is read
 * from the system's setting, fresh each time, as it can change at any moment.
 */
const naturalScrolling = (): boolean => !['0', 'false', 'NO'].includes(String(systemPreferences.getUserDefault('com.apple.swipescrolldirection', 'string') ?? ''))

/**
 * Thrown: the box glides along the way given until it is flush with the
 * screen's edge, and rests there. One curve from start to end on the
 * display's own frames, easing out, slowing to a stop, never past and back.
 * Only stepping aside throws it now (the keys and the flick were cut). At once
 * with Motion off or Reduce motion.
 */
let throwing: (() => void) | null = null
/** The throw under way stops where it is, and forgets where it was going, so a later hide never lands it there. */
function stopThrow(): void {
  throwing?.()
  throwing = throwLand = null
}
function throwBox(win: BrowserWindow, dx: number, dy: number, speed = 0, aside = false): void {
  if (win.isDestroyed() || (!dx && !dy)) return
  if (pending?.win === win) (arriving?.(), settle())
  const from = win.getBounds()
  const display = screen.getDisplayMatching(from)
  const to = throwSpot(from, win === prompt ? boxArea(display.workArea) : display.workArea, dx, dy)
  // A small window (the same page, App.tsx's ⌘ and two fingers) is thrown the same way, on the glide that steps it
  // aside; only quick capture remembers where it was thrown, for the next time it opens.
  if (win !== prompt) {
    stopAside(win)
    const stop = glideTo(win, to, () => asides.delete(win), speed)
    if (stop) asides.set(win, stop)
    return
  }
  stopThrow()
  const land = (): void => {
    throwing = null
    throwLand = null
    anchor = { y: to.y, became: to.y }
    // Stepped aside, it went out of the way of a click, not where you put it: its place stays the one it left
    // (placedAt), and the screen's thrown spot is not changed. The dev log of 30 Nov ("box thrown to 12,630") was such
    // a step: kept as the place, every later open came up in the screen's lower left corner.
    if (aside) {
      dodged = { from: { x: from.x, y: from.y }, to }
      if (!app.isPackaged) console.log(`[haligtree] box stepped aside to ${to.x},${to.y} on screen ${display.id}`)
      return
    }
    dodged = null
    lastBounds = { ...from, x: to.x, y: to.y }
    keepSpot(display.id, to)
    if (!app.isPackaged) console.log(`[haligtree] box thrown to ${to.x},${to.y} on screen ${display.id}`)
  }
  const stop = glideTo(win, to, land, speed)
  throwing = stop
  throwLand = stop && ((): void => (stop(), win.isDestroyed() || win.setPosition(to.x, to.y), land()))
}
/**
 * The throw under way landed at once where it was going. Put away or summoned mid-throw, the box was shown where it
 * was placed and the throw's glide went on from there, carrying it off a frame later (qa/box-reopen-still.mjs).
 */
let throwLand: (() => void) | null = null
/**
 * One window gliding, whole, to a place: the one clock for everything of Haligtree's that moves out of the way
 * (quick capture thrown or stepping aside, the session bubble and the corner's cards stepping aside). One curve from
 * start to end on the display's own frames, easing out, never past and back: 300 ms and a little more for a long
 * way, 520 at most, or a flick's own speed (`speed`, px a ms). At once with Motion off or Reduce motion. Gives back
 * the way to stop it part way; null when it is there already.
 */
function glideTo(win: BrowserWindow, to: { x: number; y: number }, land: () => void, speed = 0): (() => void) | null {
  const from = win.getBounds()
  const far = Math.hypot(to.x - from.x, to.y - from.y)
  if (stillness() || far < 1) return (win.setPosition(to.x, to.y), land(), null)
  // An ease-out sine leaves at pi/2 times the average speed: matched to the fingers' when flicked.
  const ms = Math.round(speed > 0 ? Math.max(120, Math.min(560, ((Math.PI / 2) * far) / speed)) : Math.min(520, 300 + far * 0.12))
  // A frame in already: the first step comes at once, a frame's worth, so the fingers' last move flows straight on.
  const lead = 1000 / 60 / ms
  return tween(ms, (t) => {
    if (win.isDestroyed()) return false
    const k = Math.sin((Math.min(1, t + lead) * Math.PI) / 2)
    win.setPosition(Math.round(from.x + (to.x - from.x) * k), Math.round(from.y + (to.y - from.y) * k))
    return true
  }, () => (!win.isDestroyed() && win.setPosition(to.x, to.y), land()))
}

/**
 * Kept open, and you click or switch to something under it or close by (quick capture: a click anywhere that takes its focus): the window glides, whole, to the corner of its
 * screen furthest from the pointer, so what you went to use is free (10 Nov). Quick capture with "Close when you click
 * away" off, and a small window with its "Steps aside" on (small-window.ts): `may` says whether it is on. The Mac tells a
 * window where the pointer is, not where another app's clicks or keys land, so this is the moment it can act on.
 */
const asides = new WeakMap<BrowserWindow, () => void>()
/** That glide stopped where it is, and forgotten: left in the map, no step aside started again. */
const stopAside = (win: BrowserWindow): void => void (asides.get(win)?.(), asides.delete(win))
function stepAside(win: BrowserWindow, may: () => boolean, lost = false): void {
  setImmediate(() => {
    // Not while it is already on its way (the box thrown, a small window stepping aside).
    if (win.isDestroyed() || !win.isVisible() || win.isFocused() || !may() || dialogs || (win === prompt ? throwing : asides.has(win))) return
    if (process.env.HALIGTREE_QA_AWAY && !process.env.HALIGTREE_QA_STEPASIDE) return
    const focused = BrowserWindow.getFocusedWindow()
    if (focused && focused.getParentWindow() === win) return
    const at = screen.getCursorScreenPoint()
    const b = win.getBounds()
    const near = 48
    // Quick capture that just lost the focus to a click goes wherever on the screen the click was (the owner, 6 Dec: "i
    // click around it and it still does not move out of the way... take any kind of focus away of the prompt as the
    // signal"); a key taking the focus still leaves it be (below). Any other window, and a press past it unfocused, only close by.
    const anywhere = lost && win === prompt
    if (!anywhere && (at.x < b.x - near || at.x > b.x + b.width + near || at.y < b.y - near || at.y > b.y + b.height + near)) return
    // Over a solid part of it, a click would have landed on the window itself, so the focus left by a key: ⌥ and a
    // number switching AeroSpace workspaces, or ⌘-Tab. Nothing needs to get out of the way (the owner, 4 Dec: the
    // box moved itself to the corner on every workspace switch). Only its see-through rim lets a click through.
    if (at.x >= b.x && at.x < b.x + b.width && at.y >= b.y && at.y < b.y + b.height && !through.get(win)) return
    // Only a hand's click moves it: the Mac's count of time since a mouse button went down (haptic.ts sinceClick). A
    // key switching AeroSpace workspaces or ⌘-Tab presses none, and AeroSpace's move-mouse carries the pointer with no
    // press (the owner, 4 Dec: "i didnt click anything"). Guessing it from how the pointer moved (the 4 Dec guard) also
    // turned away real clicks made by a quick hand (the owner, 5 Dec: "hit or miss").
    const clicked = sinceClick()
    if (clicked !== null) {
      if (clicked > CLICK_FRESH) return
    } else {
      // The Mac could not say: the pointer carried there, away from it at the last reading or there by a leap of 300
      // points in the last 300 ms, is taken as no hand.
      const close = (p: { x: number; y: number }): boolean => p.x >= b.x - near && p.x <= b.x + b.width + near && p.y >= b.y - near && p.y <= b.y + b.height + near
      if ((!anywhere && pointerSeen && !close(pointerSeen)) || (Date.now() - leap.at < 300 && (anywhere || !close(leap.from)))) return
    }
    const area = screen.getDisplayMatching(b).workArea
    const ways = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([dx, dy]) => {
      const to = throwSpot(b, area, dx, dy)
      return { dx, dy, far: Math.hypot(to.x + b.width / 2 - at.x, to.y + b.height / 2 - at.y) }
    })
    const best = ways.reduce((a, w) => (w.far > a.far ? w : a))
    // The box goes as a throw does, but keeps the place it left for its next opening (throwBox, placedAt); any other
    // window simply goes there.
    if (win === prompt) return throwBox(win, best.dx, best.dy, 0, true)
    const stop = glideTo(win, throwSpot(b, area, best.dx, best.dy), () => asides.delete(win))
    if (stop) asides.set(win, stop)
  })
}
/** A press this many seconds ago or less is the one that took the focus (a blur comes as the button goes down). */
const CLICK_FRESH = 0.5
/**
 * Windows that step aside, each with its switch. Its focus leaving says a click went elsewhere; a click past it while it
 * was not focused says nothing to it, so the pointer's watch (above) also hears each new press and asks them all.
 */
const keptAside = new Map<BrowserWindow, () => boolean>()
function keepAside(win: BrowserWindow, may: () => boolean): void {
  keptAside.set(win, may)
  win.on('blur', () => stepAside(win, may, true))
  win.once('closed', () => keptAside.delete(win))
}
let lastPress = 0
/** A new press of a mouse button since the last reading: each window kept aside gets out of its way if it was close by. */
function heardPress(): void {
  const since = sinceClick()
  if (since === null || since > CLICK_FRESH) return
  const at = Date.now() - since * 1000
  if (Math.abs(at - lastPress) < 50) return
  lastPress = at
  for (const [win, may] of keptAside) stepAside(win, may)
}

function summonedAt(win: BrowserWindow): { place: Electron.Rectangle; top: number } {
  // Its size now, which the content may have changed while it was away; its
  // top where it was left, not where the screen's bottom last pushed it.
  const { height } = boundsOf(win)
  const width = boxWidth()
  // Still up (kept open, behind another app's window): where it is now, carried since or not. Where it was last put
  // away pulled it back there as it came forward.
  // Stepped aside since (kept open, a click close by): back where it was placed. Never put away since a start: where
  // the last run put it away (box-place.json).
  const stored = lastBounds || win.isVisible() ? null : lastPlace()
  const kept = placedAt((win.isVisible() ? null : lastBounds) ?? (stored ? { ...boundsOf(win), ...stored } : boundsOf(win)))
  const left = { ...kept, y: anchor && anchor.became === kept.y ? anchor.y : kept.y, width, height }
  const { place, screen: which } = boxPlacement()
  const was = screen.getDisplayMatching(left).workArea
  const area = which === 'pointer' ? pointerArea() : was
  const put = (at: Electron.Rectangle): { place: Electron.Rectangle; top: number } => ({ place: boxOnScreen({ ...at, width, height }), top: at.y })
  // While the welcome runs, over the welcome's own picture of the box, under the step's words: never on top of them.
  const welcomeSpot = welcomeBoxSpot()
  if (welcomeSpot && home && !home.isDestroyed() && home.isVisible()) {
    // Its page fills the window to the top (hiddenInset).
    const content = home.getBounds()
    const zoom = home.webContents.getZoomFactor()
    return put({ width, height, x: Math.round(content.x + (welcomeSpot.x + welcomeSpot.width / 2) * zoom - width / 2), y: Math.round(content.y + welcomeSpot.y * zoom) })
  }
  if (place !== 'last') return put(opensAt(place, area, width, height))
  if (sameBox(area, was)) return put(left)
  // Thrown to a place on this screen before: back there.
  const spot = thrownSpots().get(screen.getDisplayMatching(area).id)
  if (spot) return put({ width, height, x: spot.x, y: spot.y })
  const along = (at: number, from: number, span: number, size: number, to: number, room: number): number =>
    Math.round(to + ((at - from) / Math.max(1, span - size)) * Math.max(0, room - size))
  return put({ width, height, x: along(left.x, was.x, was.width, width, area.x, area.width), y: along(left.y, was.y, was.height, SIZES.compact.height, area.y, area.height) })
}

function createWindow(): void {
  reached('box')
  // Create the browser window.
  promptPainted = false
  // The card first seen at the top middle of the screen you are on, short until the page says how much it needs (see
  // FIT_MIN); the window made once at that whole screen's size, never moved or resized while it is there (overhang).
  const first = { ...topMiddle(pointerArea(), SIZES.compact.width, SIZES.compact.height), height: FIT_MIN }
  const frame = screen.getDisplayMatching(first).bounds
  const mainWindow = (prompt = new BrowserWindow({
    ...frame,

    resizable: false,
    // A panel, the kind of window Spotlight and Raycast use: it takes the keys
    // without making Haligtree the active app. Summoned over Safari, Safari stays
    // in front and the main window stays behind it; put away, the keys are
    // simply Safari's again. An ordinary window would have to bring Haligtree
    // forward, and with it every Haligtree window, the main one included.
    type: 'panel',
    // Its frame is the whole screen, the menu bar's strip too: without this macOS would push it down under the bar and
    // shorten it, and the card inside, laid out from the frame, would come out shorter than main had made it.
    enableLargerThanScreen: true,
    // No window buttons at all: with none, and marked a floating panel to the
    // Mac (floatingPanel, on every panel as it is made), a window manager reads
    // it as a popup, not a window, and never tiles, moves, resizes or files it
    // (Mac only: AeroSpace, yabai, Amethyst). A window button left would make it
    // a dialog that AeroSpace files under one workspace.
    //
    // All three, not just `closable`: macOS drops the button row only when the
    // style mask has none of them left, and until then the close button is
    // merely disabled, which the accessibility tree still counts as a button.
    //
    // Nothing is lost by it. The traffic lights were already hidden, the
    // window has its own dot to put it away, and `quit` makes them closable
    // again on the way out.
    closable: false,
    minimizable: false,
    fullscreenable: false,
    // See-through and the whole screen round the card it draws (overhang, below):
    // the page paints the card, its surface, corners and shadow, and its menus
    // may hang past the card's edge into the clear room round it. macOS's own
    // frost and shadow would fill the whole window, so neither is used.
    transparent: true,
    hasShadow: false,
    roundedCorners: false,
    backgroundColor: '#00000000',

    show: false,
    alwaysOnTop: true,
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      // Keep painting while hidden: a page that clears itself on the way out
      // must have that frame ready, or the stale one shows on the way back in.
      backgroundThrottling: false
    }
  }))
  // Kept out of screen shares and recordings unless its switch says otherwise,
  // so a call never shows what you are jotting. Honoured by older capture;
  // recorders on Apple's newer ScreenCaptureKit may still see it.
  protect(mainWindow)
  // From here every size and place is the card's, drawn inside the window, clicks passing through round it. Made with
  // the hint's side its first open will want (roomForHint): opened where it was made, nothing changes.
  hintSide = hintRoom(first, screen.getDisplayMatching(first).workArea, BOX_ROOM, boxOneLine() && !isWelcoming()).side
  overhang(mainWindow, BOX_ROOM, frame)
  // Its page reads the room from its environment as it loads (roomInEnv, in placeCard): there before the page is.
  placeCard(mainWindow, first, true)
  // Moved while a size glide is under way (carried by hand, or put somewhere by main): the glide stops, landing its
  // size where the box is now. Left going, its target kept the old place, and putting the box away landed it there
  // (hideWindow settles a pending glide): it came back where it was before the drag (qa/box-move-glide.mjs).
  const card = mainWindow
  const dropGlide = (): void => {
    if (pending?.win !== card) return
    arriving?.()
    arriving = undefined
    const now = card.getBounds()
    pending = { win: card, bounds: { ...pending.bounds, x: now.x, y: now.y } }
    settle()
  }
  const placeAt = card.setPosition.bind(card)
  card.setPosition = (x: number, y: number, animate?: boolean) => (dropGlide(), placeAt(x, y, animate))
  passThrough(mainWindow, true)

  // the ready-to-show event on the BrowserWindow class will be emitted when the renderer process has rendered the page for the first time if the window has not been shown yet.
  // Showing the window after this event will have no visual flash:
  // Like Raycast: the app starts in the background, ready, and the box shows
  // only when summoned (the shortcut or the menu bar). A test run, which
  // drives the window directly, still gets it on screen.
  // Clicked away from, the box puts itself away, as Raycast's does. Not for
  // a window of its own (a picture it opened) or a dialog it asked for, and
  // not in a test run, whose box sits parked while another window is driven.
  // Told by where the focus went, not by a wait: another app came to the front
  // (the app resigned), or another of Haligtree's windows took the keys.
  const box = mainWindow
  const boxMayGo = (): boolean =>
    boxAutoHide() && dialogs === 0 && !(process.env.HALIGTREE_QA_AWAY && !process.env.HALIGTREE_QA_AUTOHIDE) &&
    !box.isDestroyed() && box.isVisible() && !box.isFocused() && !box.webContents.isDevToolsFocused()
  const toOtherApp = (): void => void (boxMayGo() && hideWindow(box))
  const toOtherWindow = (_e: Electron.Event, win: BrowserWindow): void => {
    if (win !== box && win.getParentWindow() !== box && boxMayGo()) hideWindow(box)
  }
  // A blur with none of the app's windows focused: the click went to another app or the desktop. On macOS too: summoned
  // over another app, the box is a panel that never makes Haligtree the active app (`type: 'panel'`), so there is no
  // "resigned" to hear, and a click away left it standing (the owner's missed ask, 27 Nov). Its words are safe: they
  // are kept as they are typed (App.tsx `putDraft`), and a hidden box keeps its page.
  const blurred = (): void => void (!BrowserWindow.getFocusedWindow() && toOtherApp())
  app.on('did-resign-active', toOtherApp)
  app.on('browser-window-focus', toOtherWindow)
  mainWindow.on('blur', blurred)
  // Kept open (auto-hide off) and you click or switch to something under it or close by: it glides, whole, to the
  // corner of its screen furthest from the pointer, so what you went to use is free (10 Nov). Only a hand's click moves it,
  // never a key or a workspace switch (stepAside); a click past it while it was not focused is heard too (heardPress).
  keepAside(box, () => !boxAutoHide())
  mainWindow.once('closed', () => {
    // Forgotten as it goes, so ⌘. makes a new box rather than reaching for one already destroyed ("Object has been destroyed", 20 Nov).
    if (prompt === mainWindow) (prompt = null), (promptPainted = false)
    app.off('did-resign-active', toOtherApp)
    app.off('browser-window-focus', toOtherWindow)
  })
  mainWindow.on('ready-to-show', () => {
    // HALIGTREE_QA_COLD: a test run's box waits for ⌘. as a person's does, for a probe of the first open.
    if (!process.env.HALIGTREE_USER_DATA || process.env.HALIGTREE_QA_COLD) return
    arrive(mainWindow)
    recordOpen('prompt')
    mainWindow.webContents.send('window:shown')
  })


  // macOS-only: kill the traffic lights that titleBarStyle:'hidden' leaves behind
  if (process.platform === 'darwin') {
    mainWindow.setWindowButtonVisibility(false);
    // macOS brings them back when the window is shown as a child of another, or
    // its level, size or space changes (opened from "New" in the main window):
    // put away again each time, so the box never shows lights that do nothing.
    const lightsOff = (): void => void (!mainWindow.isDestroyed() && mainWindow.setWindowButtonVisibility(false))
    for (const when of ['show', 'focus', 'resize', 'move', 'restore', 'enter-full-screen', 'leave-full-screen'] as const) mainWindow.on(when as 'show', lightsOff)

    // Over a full-screen app too.
    //
    // Native full screen puts an app on a Space of its own, and an ordinary
    // window - even one that is always on top - belongs to the Space it was
    // opened on, so summoning it there did nothing you could see. These two
    // say the window has no Space of its own and sits above the level a
    // full-screen app occupies.
    //
    // `pop-up-menu`, not `screen-saver`: at the screen-saver level macOS never
    // delivers a drop to the window, so a block picked up by its grip went
    // nowhere and no ghost of it followed the pointer. Every level below that
    // drags fine; this is the highest of them.
    //
    // `skipTransformProcessType` here and on every window put on all Spaces:
    // without it Electron turns Haligtree into a menu bar app to do this, and the
    // Dock icon vanishes. Being a panel is what lets the box over a
    // full-screen app instead (the stickies and the glow are panels too). The
    // session pill is not: as a panel its screenshot button broke, so it no
    // longer shows over another app's full-screen Space.
    mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
    mainWindow.setAlwaysOnTop(true, 'pop-up-menu')
  }

  guard(mainWindow)
  load(mainWindow)
}

// Web requests say they come from plain Chrome: the app's name and Electron/x come
// off the browser line, since sites often send a stripped page (or none) to a name
// they do not know, and link previews fetch with it. Set before the app is ready.
app.userAgentFallback = app.userAgentFallback
  .replace(/ Electron\/[\d.]+/, '')
  .replace(new RegExp(` ${app.getName()}\\/[\\d.]+`, 'i'), '')
setOutsideAgent(app.userAgentFallback)

// An ordinary app, the way Todoist is one: a Dock icon, a place in ⌘Tab, the
// main window opened when you open Haligtree and put away (not closed) by the red
// dot, until ⌘Q. Quick capture stays apart from all that: ⌘. and the menu bar
// icon summon it whether the main window is open or not, and it is a panel
// that never brings the main window forward or gets tiled (see the box's
// window). Started at login, Haligtree waits in the Dock and the menu bar with
// no window open.
if (process.platform === 'darwin') app.setActivationPolicy('regular')

// Started by the Mac at login rather than by you, so no window opens. Read as
// the launch finishes, while macOS can still say how it was launched. Where
// it does not say (its newer login items may not), a start in the first three
// minutes after the Mac booted, with Open at login on, counts too: opened by
// you that early, Haligtree would already be running, and your click reopens it.
// `--at-login` says so outright, for the tests.
let startedAtLogin = process.argv.includes('--at-login')
app.once('ready', () => {
  if (process.platform !== 'darwin' || startedAtLogin) return
  const login = app.getLoginItemSettings()
  startedAtLogin = login.wasOpenedAtLogin || (app.isPackaged && login.openAtLogin && uptime() < 180)
})

// Somewhere else to keep everything, for the QA runs: they drive this same app,
// and must never open the database your real captures are in.
// The app is called Haligtree (it was Vigil, and mindflow before that), and
// so is its data folder (realRoot in sandbox.ts). The old folder,
// ~/Library/Application Support/mindflow, is left as it was, as a backup;
// the first launch after the rename copies it in (old-data.ts, from sandbox.ts).
app.setName(APP_NAME)
// The sandbox (a restart with --sandbox) keeps everything in a folder of its
// own inside this one, so it is apart by path alone: see sandbox.ts.
const locked = useDataFolder()
// Every window says when it goes into the Mac's full screen or comes out (and
// after a reload while in it): full screen has no traffic lights, so the page
// closes up the room its toolbar keeps for them (see the preload).
app.on('browser-window-created', (_, win) => {
  const tell = (on: boolean): void => void (!win.isDestroyed() && win.webContents.send('window:fullscreen', on))
  win.on('enter-full-screen', () => tell(true))
  win.on('leave-full-screen', () => tell(false))
  win.webContents.on('did-finish-load', () => void (win.isFullScreen() && tell(true)))
})
// Every panel (quick capture, the stickies, the cards) takes the keys and clicks while the app you were in stays the
// front app, so AeroSpace never follows Haligtree to the main window's workspace (glass.ts nonActivating). Ordinary
// windows are left as they are. What took, by window, for the probes (qa/box-stays-behind.mjs).
const behind = new Map<number, boolean>()
;(globalThis as { haligtreeBehind?: Map<number, boolean> }).haligtreeBehind = behind
// Mac only: and every panel is marked to the Mac as a system floating window before it is ever shown, which window
// managers (AeroSpace, yabai, Amethyst) leave alone: never tiled, moved, resized, filed under a workspace or reached by
// AeroSpace's ⌥ h j k l, even once written in, with no rule or patch of ours per manager (glass.ts floatingPanel). The
// subrole each window reports, by window, for the probes (qa/windows-walk.mjs).
const floating = new Map<number, string>()
;(globalThis as { haligtreeFloating?: Map<number, string> }).haligtreeFloating = floating
app.on('browser-window-created', (_, win) => {
  const id = win.id
  behind.set(id, nonActivating(win))
  floating.set(id, floatingPanel(win))
  win.once('closed', () => (behind.delete(id), floating.delete(id)))
})
// Test runs only: every window sits past the screen's right edge, unseen,
// unclickable and never focused, so a run never lands on top of anyone's work.
if (process.env.HALIGTREE_USER_DATA && process.env.HALIGTREE_QA_AWAY) {
  /** Where every window is parked: just past the main screen's right edge. */
  const parkedAt = (): Electron.Point => {
    const { bounds } = screen.getPrimaryDisplay()
    return { x: bounds.x + bounds.width - 6, y: bounds.y + 40 }
  }
  const away = (win: BrowserWindow): void => {
    // The window's own size, not a card's inside it (overhang).
    const [width, height] = proto.getSize.call(win)
    setBounds.call(win, { ...parkedAt(), width, height })
    // Where the screen will not let it go past the edge, unseen and unclickable all the same.
    win.setOpacity(0)
    win.setIgnoreMouseEvents(true)
  }
  const proto = BrowserWindow.prototype
  const setBounds = proto.setBounds
  // HALIGTREE_QA_ONSCREEN: windows stay where the app puts them, seen, for a probe that must watch real windows
  // (qa/sticky-paper-onscreen.mjs); still silent, unfocused and dialog-free.
  const onscreen = !!process.env.HALIGTREE_QA_ONSCREEN
  if (!onscreen) {
  proto.show = function (this: BrowserWindow) { away(this); this.showInactive() }
  proto.focus = function () {}
  // Where it was asked to be is kept for the checks to read too (qa/welcome-intro.mjs).
  const asked = (win: BrowserWindow, next: Partial<Electron.Rectangle>): void => {
    const kept = win as { qaBounds?: Partial<Electron.Rectangle>; qaBoundsSeen?: Partial<Electron.Rectangle>[] }
    // A place read back from the window and handed in again (`{ ...win.getBounds(), height }`, as the focus pill's
    // change of size does) is the parking spot, not a place the app chose: left out, so the place it was last put at
    // stays kept. Kept, it wrote the parked place over the pill's own (14 Dec, the pill-gap step read x 1914, y 40).
    // Told apart from the parking spot itself, never from where the window stands now: a window just made may not be
    // parked yet and still stand where it was asked to be, and that place, the pill's own, was thrown away as an echo.
    const { x, y } = parkedAt()
    const chosen = { ...next }
    if (chosen.x === x && chosen.y === y) (delete chosen.x, delete chosen.y)
    kept.qaBounds = { ...kept.qaBounds, ...chosen }
    ;(kept.qaBoundsSeen ??= []).push(kept.qaBounds)
  }
  // Its size taken, never its place, not even for a moment. Set where it was asked and parked after, a window was
  // seen on the screen by a tiling window manager (AeroSpace), which took it into the person's own workspace and
  // kept it in a tile for two minutes, their windows made room for it (14 Nov, a welcome probe asking for the whole
  // screen).
  const resize = (win: BrowserWindow, next: Partial<Electron.Rectangle>): void => {
    if (next.width === undefined && next.height === undefined) return
    // Where it is parked (the window's own place, never the one a check keeps for it), at the size it was asked for.
    const [x, y] = proto.getPosition.call(win)
    const [width, height] = proto.getSize.call(win)
    setBounds.call(win, { x, y, width: next.width ?? width, height: next.height ?? height })
  }
  proto.setBounds = function (this: BrowserWindow, next: Partial<Electron.Rectangle>) { asked(this, next); resize(this, next); away(this) }
  proto.setPosition = function (this: BrowserWindow) { away(this) }
  proto.center = function (this: BrowserWindow) { away(this) }
  // Faded in or out, a window stays unseen: what was asked for is kept for the checks to read.
  const setOpacity = proto.setOpacity
  proto.setOpacity = function (this: BrowserWindow, value: number) { (this as { qaOpacity?: number }).qaOpacity = value; setOpacity.call(this, 0) }
  // HALIGTREE_QA_VIRTUAL: each window keeps the place it was given as its own,
  // while really parked, so glides and placing can be checked off screen.
  if (process.env.HALIGTREE_QA_VIRTUAL) {
    const virtual = new WeakMap<BrowserWindow, Electron.Rectangle>()
    const getBounds = proto.getBounds
    proto.getBounds = function (this: BrowserWindow) { return { ...(virtual.get(this) ?? getBounds.call(this)) } }
    // Where a window stands when not filling its screen, as the app keeps it before the welcome (placeForWelcome):
    // its own place too, never where it is parked (a test window is never really maximised).
    proto.getNormalBounds = function (this: BrowserWindow) { return this.getBounds() }
    proto.setBounds = function (this: BrowserWindow, next: Partial<Electron.Rectangle>) { asked(this, next); virtual.set(this, { ...this.getBounds(), ...next }); resize(this, next); away(this) }
    // Parked already: only the place it keeps as its own moves.
    proto.setPosition = function (this: BrowserWindow, x: number, y: number) { virtual.set(this, { ...this.getBounds(), x, y }) }
    app.on('browser-window-created', (_, win) => virtual.set(win, getBounds.call(win)))
  }
  app.on('browser-window-created', (_, win) => away(win))
  // Shown and hidden are what the app did, never what the Mac can see. Electron says 'show' and 'hide' as macOS
  // reports a window visible or covered: with the screen locked (12 Nov, 20:30 to 21:13, the screen saver after an
  // hour idle) no 'show' ever came, so whatever waited for one waited for good (a sticky made again as glass kept
  // its old window beside the new: two cards for one goal; the main window's own "shown" was never noted) and three
  // checks failed on every build until the screen was unlocked. In a test run a window says 'show' once when the app
  // shows it and 'hide' once when the app hides it, a turn later as the Mac's own word comes; what the Mac says of
  // either is dropped, so a run reads the same with the screen locked, covered or in view.
  const up = new WeakSet<BrowserWindow>()
  const emit = proto.emit as (this: BrowserWindow, name: string | symbol, ...args: unknown[]) => boolean
  ;(proto as { emit: typeof emit }).emit = function (this: BrowserWindow, name: string | symbol, ...args: unknown[]) {
    return name === 'show' || name === 'hide' ? false : emit.call(this, name, ...args)
  }
  const say = (win: BrowserWindow, name: 'show' | 'hide'): void => {
    if ((name === 'show') === up.has(win)) return
    if (name === 'show') up.add(win)
    else up.delete(win)
    setImmediate(() => win.isDestroyed() || emit.call(win, name))
  }
  // Made already showing (no show() of its own): said once it exists, so its listeners are on by then.
  const isVisible = proto.isVisible
  app.on('browser-window-created', (_, win) => setImmediate(() => !win.isDestroyed() && isVisible.call(win) && say(win, 'show')))
  // Shown without show(), parked all the same: the pill, the glow and the stickies call showInactive themselves.
  const showInactive = proto.showInactive
  proto.showInactive = function (this: BrowserWindow) { away(this); showInactive.call(this); say(this, 'show') }
  proto.show = function (this: BrowserWindow) { away(this); showInactive.call(this); say(this, 'show') }
  const hide = proto.hide
  proto.hide = function (this: BrowserWindow) { hide.call(this); say(this, 'hide') }
  // HALIGTREE_QA_FOCUS (the gate's owner setup, qa/run-one.sh <probe>+owner): which window has the keys is kept as the
  // app's own record instead of switched off, so code that asks (isFocused, getFocusedWindow, a 'blur' handler) meets
  // the answers a person's Mac gives. With focus off, every isFocused() said no and every 'focus' and 'blur' never came:
  // "Collect what I copy" skipped each copy made while quick capture had the keys and no run could see it (12 Dec).
  // Never the Mac's own focus: the native focus() is never called, app.focus stays off (below) and no window is made
  // key, so a run still never takes the keys from whoever is at the Mac. The page inside is told as well
  // (document.hasFocus(), its focused field's blur and focus, the window's own events): Playwright otherwise has every
  // page believe it has the keys at once.
  if (process.env.HALIGTREE_QA_FOCUS) {
    let front: BrowserWindow | null = null
    // `quiet`: a page just loaded learns where the keys are without hearing an event, as a real one would.
    const tellPage = (win: BrowserWindow, on: boolean, quiet = false): void => {
      if (win.isDestroyed()) return
      void win.webContents.executeJavaScript(`(() => {
        const was = window.__qaFocus
        window.__qaFocus = ${on}
        if (!window.__qaFocusKept) { window.__qaFocusKept = true; Document.prototype.hasFocus = function () { return window.__qaFocus !== false } }
        if (${quiet} || was === ${on}) return
        const field = document.activeElement && document.activeElement !== document.body ? document.activeElement : null
        if (field) { field.dispatchEvent(new FocusEvent(${on} ? 'focus' : 'blur')); field.dispatchEvent(new FocusEvent(${on} ? 'focusin' : 'focusout', { bubbles: true })) }
        window.dispatchEvent(new FocusEvent(${on} ? 'focus' : 'blur'))
      })()`).catch(() => {})
    }
    const take = (win: BrowserWindow | null): void => {
      if (front === win) return
      const was = front
      front = win
      if (was && !was.isDestroyed()) {
        was.emit('blur')
        app.emit('browser-window-blur', { preventDefault: () => {} }, was)
        tellPage(was, false)
      }
      if (win && !win.isDestroyed()) {
        win.emit('focus')
        app.emit('browser-window-focus', { preventDefault: () => {} }, win)
        tellPage(win, true)
      }
    }
    // As on a Mac: focus() brings a hidden window up too, show() gives it the keys, showInactive() does not.
    proto.focus = function (this: BrowserWindow) { if (!isVisible.call(this)) proto.showInactive.call(this); take(this) }
    proto.blur = function (this: BrowserWindow) { if (front === this) take(null) }
    proto.isFocused = function (this: BrowserWindow) { return front === this }
    BrowserWindow.getFocusedWindow = () => (front && !front.isDestroyed() ? front : null)
    const shown = proto.show
    proto.show = function (this: BrowserWindow) { shown.call(this); take(this) }
    const hidden = proto.hide
    proto.hide = function (this: BrowserWindow) { hidden.call(this); if (front === this) take(null) }
    const minimize = proto.minimize
    proto.minimize = function (this: BrowserWindow) { minimize.call(this); if (front === this) take(null) }
    app.on('browser-window-created', (_, win) => {
      win.webContents.on('dom-ready', () => tellPage(win, front === win, true))
      win.once('closed', () => void (front === win && (front = null)))
    })
  }
  // Full screen is a Space of its own, past any parking: only what was asked is kept, for the checks to read.
  const full = new WeakMap<BrowserWindow, boolean>()
  proto.setFullScreen = function (this: BrowserWindow, on: boolean) { if (full.get(this) === on) return; full.set(this, on); this.emit(on ? 'enter-full-screen' : 'leave-full-screen') }
  proto.isFullScreen = function (this: BrowserWindow) { return full.get(this) ?? false }
  proto.setSimpleFullScreen = function () {}
  proto.setKiosk = function () {}
  // A screen plugged in or taken out puts windows back on a screen: parked again at once.
  const repark = (): void => BrowserWindow.getAllWindows().forEach((win) => !win.isDestroyed() && away(win))
  app.whenReady().then(() => { screen.on('display-added', repark); screen.on('display-removed', repark); screen.on('display-metrics-changed', repark) })
  } else proto.show = function (this: BrowserWindow) { this.showInactive() }
  // Never in the Dock or the ⌘Tab list, never brought forward: a change of policy made the run the front app,
  // taking the keys from whoever was typing. What was asked is kept for the checks to read.
  if (process.platform === 'darwin') app.setActivationPolicy('accessory')
  const asked = globalThis as { qaPolicy?: string }
  asked.qaPolicy = 'regular'
  app.setActivationPolicy = (policy) => void (asked.qaPolicy = policy)
  if (app.dock) app.dock.isVisible = () => asked.qaPolicy === 'regular'
  // Never the Mac's own keys: a run that took ⌘. took it from the Haligtree in use. The chords are still run by
  // the checks (globalThis.haligtreeChords).
  const keysHeld = new Set<string>()
  globalShortcut.register = (accelerator) => (keysHeld.add(accelerator), true)
  globalShortcut.registerAll = (accelerators) => accelerators.forEach((one) => keysHeld.add(one))
  globalShortcut.isRegistered = (accelerator) => keysHeld.has(accelerator)
  globalShortcut.unregister = (accelerator) => void keysHeld.delete(accelerator)
  globalShortcut.unregisterAll = () => keysHeld.clear()
  app.focus = () => {}
  // Parked in the same spot, two runs side by side cover each other's windows,
  // and macOS then stops a covered window's frames: its page waits forever for
  // the next one. Every window keeps drawing, covered or not.
  app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
  app.commandLine.appendSwitch('disable-renderer-backgrounding')
  app.on('web-contents-created', (_, contents) => contents.setBackgroundThrottling(false))
  // Silent too: a run's chimes never reach the speakers (the sounds still
  // play inside the page, so checks on them hold). HALIGTREE_QA_SOUND=1 to hear them.
  if (!process.env.HALIGTREE_QA_SOUND) app.on('web-contents-created', (_, contents) => contents.setAudioMuted(true))
  // And never a dialog on the screen of whoever is at the Mac: an error in a
  // run goes to the run's output, where the checks read it.
  process.on('uncaughtException', (error) => console.error('Uncaught exception in a test run:', error))
  process.on('unhandledRejection', (error) => console.error('Unhandled rejection in a test run:', error))
  // Nor a browser tab, a Finder window or a Settings pane: what a run would
  // open is kept in globalThis.opened, where the checks read it.
  const opened: string[] = ((globalThis as { opened?: string[] }).opened = [])
  shell.openExternal = async (url) => void opened.push(url)
  shell.openPath = async (path) => (opened.push(path), '')
  shell.showItemInFolder = (path) => void opened.push(path)
}
// Test runs only: a folder picked without the dialog, and the report said without a box, for Import into….
if (process.env.HALIGTREE_USER_DATA && process.env.HALIGTREE_QA_PICK) {
  const picked = process.env.HALIGTREE_QA_PICK
  dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog
  dialog.showMessageBox = (async (...args: unknown[]) => (console.log('[qa] message', JSON.stringify(args.at(-1))), { response: 0, checkboxChecked: false })) as typeof dialog.showMessageBox
}

// From a terminal, without the window: `open -n -a haligtree --args --capture "buy milk"`,
// or the binary itself with the same flags. One copy of the app runs; a second
// launch hands its words to the first and leaves.
const fromCli = (argv: string[]): string | null => {
  const at = argv.indexOf('--capture')
  return at < 0 ? null : argv.slice(at + 1).join(' ').trim() || null
}
// A QA run is its own app on its own data, and may start while the last one closes.
if (!locked) app.quit()
app.on('second-instance', (_event, argv) => {
  const text = fromCli(argv)
  const files = argv.slice(1).filter(isFinderFile)
  if (text) captureText(text)
  else if (files.length) files.forEach(fromFinder)
  else toggleWindow()
})

/**
 * A Markdown file or a PDF opened with Haligtree from Finder ("Open With", a
 * double-click once it is the default, or dropped on the Dock icon). A PDF
 * opens in the reader, kept in a note named after it; Markdown comes in as
 * one page in Writing named after its file. Either opened again is the same one, never
 * a second copy. Asked before the app is ready (it was opened by the file),
 * they wait for it here.
 */
const isFinderFile = (path: string): boolean => /\.(md|markdown|pdf)$/i.test(path)
const finderFiles: string[] = []
let openFinderFile: ((path: string) => Promise<boolean>) | null = null
function fromFinder(path: string): void {
  if (!isFinderFile(path)) return
  if (openFinderFile) void openFinderFile(path)
  else finderFiles.push(path)
}
app.on('open-file', (event, path) => {
  event.preventDefault()
  fromFinder(path)
})
// Windows and Linux hand the file to a first launch as an argument.
if (process.platform !== 'darwin') process.argv.slice(1).filter(isFinderFile).forEach(fromFinder)

/**
 * A whole Obsidian vault, each note one capture (or an article, from a
 * `permanent` folder). Its settings, its trash and files that hold
 * credentials themselves are left out, and the dialog says which. What a
 * note's frontmatter says comes with it: every property, its tags as #tags,
 * its date, its aliases as other names to link by. Its pictures and files come
 * too, into the app's own store, and its [[links]] become links to what those
 * pages became here. A note imported before, by the same path, is left as it is.
 */
async function importVault(given?: string, picked?: string | null, whole = false): Promise<void> {
  // Obsidian's own vaults first, in a picker in the main window; the folder
  // dialog is for anything else (picked is null when it asks for it).
  if (given === undefined && picked === undefined) {
    const found = await vaultChoices()
    // Outside the sandbox it can also go into a new book of its own (vault-picker.tsx).
    if (found.length) return inHome('haligtree:vault-pick', { into: SANDBOX ? 'the sandbox' : BOOK ? nameOf(here()) : null, here: SANDBOX ? 'the sandbox' : nameOf(here()), apart: !SANDBOX, vaults: found })
  }
  const root = given ?? picked ?? (await dialog.showOpenDialog({ title: SANDBOX ? 'Import into the sandbox: an Obsidian vault or a Notion export (unzipped)' : BOOK ? `Import into ${nameOf(here())}: an Obsidian vault or a Notion export (unzipped)` : 'Import an Obsidian vault or a Notion export (unzipped)', properties: ['openDirectory'] })).filePaths[0]
  if (!root) return
  // An Obsidian vault: which of its folders, first, each then a folder in Writing (see importFolders).
  // Asked for whole (vault-picker.tsx “Bring in 1,240 notes”), every folder is chosen and nothing more is asked.
  if (given === undefined && !whole && (await stat(join(root, '.obsidian')).then((one) => one.isDirectory(), () => false)))
    return inHome('haligtree:import-folders', { from: 'Obsidian', root, name: basename(root), folders: await vaultFolders(root) })
  // Its notes wait to become documents until their links are in; then every
  // window hears of it, and one of them turns them into documents.
  if (stopping) return
  const signal = (stopping = new AbortController()).signal
  setImporting(true)
  try {
    // A test run's vault comes in as if every folder were chosen, as the chooser would offer them.
    const every = (given !== undefined || whole) && (await stat(join(root, '.obsidian')).then((one) => one.isDirectory(), () => false))
    await busy(async () => bringVault(root, given !== undefined, every ? { folders: (await vaultFolders(root)).map((one) => one.id), signal } : undefined, signal, undefined, [], () => importVault(undefined, root, whole)))
  } finally {
    stopping = null
    setImporting(false)
    changed()
    // The box turns them into documents, hidden or not: not only once it is next opened.
    for (const win of BrowserWindow.getAllWindows()) win.webContents.send('imports:ready')
  }
}

/**
 * How far an import has got, for the main window's chip: "312 of 1,240".
 * Said at most every 120ms, and always at the first and last (each loop counts
 * the one it is on, so the last is "241 of 241"); null when over.
 */
let importToldAt = 0
function importProgress(at: { done: number; total: number; what: 'notes' | 'opening' | 'pictures' | 'cards' | 'files'; /** It can be stopped from the chip. */ stop?: boolean } | null): void {
  const now = Date.now()
  if (at && at.done > 0 && at.done < at.total && now - importToldAt < 120) return
  importToldAt = now
  if (home && !home.isDestroyed()) home.webContents.send('import:progress', at && { ...at, source: importSource })
}

/**
 * A vault's folders at its top, each with how many notes it holds (however
 * deep), for choosing which to bring in. Notes at the top of the vault are
 * the folder with no name, said as the vault's own. One the Mac will not let
 * the app read is a row of its own, with why, never fewer notes and no word.
 */
async function vaultFolders(root: string): Promise<NotesFolder[]> {
  const counts = new Map<string, number>()
  const shut: NotesFolder[] = []
  const walk = async (folder: string, top: string): Promise<void> => {
    const entries = await readdir(folder, { withFileTypes: true }).catch((error: unknown) => {
      const path = relative(root, folder)
      shut.push({ id: path, name: path.split('/').join(' / ') || basename(root), count: 0, unread: whyShut(error) })
      return []
    })
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue
      if (entry.isDirectory()) await walk(join(folder, entry.name), top || entry.name)
      else if (entry.name.endsWith('.md')) counts.set(top, (counts.get(top) ?? 0) + 1)
    }
  }
  await walk(root, '')
  return [...[...counts].map(([id, count]): NotesFolder => ({ id, name: id || basename(root), count })), ...shut].sort((a, b) => (a.id ? 1 : 0) - (b.id ? 1 : 0) || a.name.localeCompare(b.name))
}

/** Where an import comes from, as its ticket prints it: "From your Obsidian vault" over the vault's own name. */
type ImportSource = { small: string; name: string }
let importSource: ImportSource | null = null
const vaultSource = (root: string, paths: string[]): ImportSource => {
  const kind = kindOfVault(root, paths)
  return { small: kind === 'Obsidian' ? 'From your Obsidian vault' : kind === 'Notion' ? 'From your Notion export' : 'From a folder of Markdown', name: basename(root) }
}
/** One file's, by what it is; `text` tells Readwise's own list of highlights from any other. */
const fileSource = (name: string, text = ''): ImportSource => {
  const named = name.replace(/\.[a-z0-9]+$/i, '')
  const small = /\.(apkg|colpkg)$/i.test(name) ? 'From an Anki deck'
    : isWord(name) ? 'From a Word document'
      : isEpub(name) ? 'From an EPUB book'
        : isBib(name) ? 'From a BibTeX file'
          : /\.html?$/i.test(name) ? 'From your bookmarks'
            : /\.csv$/i.test(name) ? (/^\uFEFF?"?Highlight"?,.*(Amazon Book ID|Readwise)/i.test(text) ? 'From your Readwise highlights' : 'From a list of highlights')
              : /\.json$/i.test(name) ? 'From a list of highlights'
                : /\.txt$/i.test(name) && text.includes('==========') ? 'From your Kindle'
                  : /\.txt$/i.test(name) ? 'From a text file' : 'From a Markdown file'
  return { small, name: named }
}

/** What an import says it did, each part a count its ticket prints (import-done.tsx). */
type Said = { from: string; source: ImportSource; made: number; folder: { id: string; name: string } | null; filed?: string; notes: string[] } & Partial<Record<'inbox' | 'writing' | 'gems' | 'decks' | 'pictures' | 'files' | 'links' | 'already', number>> & { missing?: { link: string; title: string; names: string[] }[] }
/** A stopped import carried on (“Go on”): what it had brought in before, so its ticket, and “Undo import”, are of the whole. */
let carried: { ids: string[]; folders: string[]; said: Said } | null = null
/** Carries on the one that was stopped, until another import begins or its ticket is put away. */
let goOn: (() => Promise<void>) | null = null
const STOPPED = 'Stopped before the end'
/** `again`: the second part went over the first part's notes again and found them here; the rest of a list of files did not. */
const joined = (one: Said, two: Said, again: boolean): Said => {
  const sum: Partial<Said> = {}
  for (const key of ['inbox', 'writing', 'gems', 'decks', 'pictures', 'files', 'links'] as const) sum[key] = (one[key] ?? 0) + (two[key] ?? 0)
  return {
    ...two, ...sum, from: one.from, source: one.source, folder: two.folder ?? one.folder, made: one.made + two.made,
    already: again ? Math.max(one.already ?? 0, (two.already ?? 0) - one.made) : (one.already ?? 0) + (two.already ?? 0),
    missing: [...(one.missing ?? []), ...(two.missing ?? [])],
    // Its folders counted a part each: neither count is of the whole.
    filed: undefined,
    notes: [...new Set([...one.notes.filter((line) => !line.startsWith(STOPPED)), ...two.notes])]
  }
}
/** An import over: what it made is kept for “Undo import” (import-undo.ts), and its ticket says what came in. `rest` carries on one that was stopped. */
function importOver(madeIds: string[], madeFolders: string[], part: Said, rest?: () => Promise<void>, again = true): void {
  const before = carried
  carried = null
  const ids = [...new Set([...(before?.ids ?? []), ...madeIds])]
  const folders = [...new Set([...(before?.folders ?? []), ...madeFolders])]
  const said = before ? joined(before.said, part, again) : part
  const undo = keepImport(database(), { ...said, at: new Date().toISOString() }, ids, folders)
  goOn = rest ? async () => {
    carried = { ids, folders, said }
    // Stopped again with nothing more in, or refused: its ticket as it stood.
    try { await rest() } finally { if (carried) (carried = null, inHome('haligtree:import-done', { ...said, undo })) }
  } : null
  inHome('haligtree:import-done', { ...said, undo, goOn: !!rest })
}

/** The import under way, stopped from its chip: Apple Notes, a vault (chosen folders or the whole folder), or files and Anki decks. */
let stopping: AbortController | null = null

/**
 * The chosen folders of Apple Notes or an Obsidian vault, into Pages: a
 * folder for each, every note kept in it. Stopped from the chip, what
 * came in so far stays and is filed the same way.
 */
async function importFolders(from: 'Apple Notes' | 'Obsidian', folders: NotesFolder[], root?: string): Promise<void> {
  if (stopping || !folders.length) return
  const signal = (stopping = new AbortController()).signal
  setImporting(true)
  try {
    await busy(async () => {
      if (from === 'Obsidian' && root) return bringVault(root, false, { folders: folders.map((one) => one.id), signal }, undefined, undefined, [], () => importFolders(from, folders, root))
      importSource = { small: 'From the Notes app', name: 'Apple Notes' }
      const got = await bringAppleNotes(notesReader(), folders, signal, (done, total) => importProgress({ done, total, what: 'notes', stop: true }))
      importProgress(null)
      const names = new Map(folders.map((one) => [one.id, one.name]))
      const madeFolders: string[] = []
      const groups = fileIntoGroups([...got.byFolder].map(([id, ids]) => ({ path: [names.get(id) ?? 'Notes'], ids })), madeFolders, 'Apple Notes')
      if (got.denied && !got.made.length) return inHome('haligtree:import-folders', { from: 'Apple Notes', refused: 'denied' })
      importOver(got.made, madeFolders, {
        from: 'Apple Notes',
        source: importSource,
        already: got.already,
        filed: filedSaid(groups, got.made.length),
        folder: groups.length ? importFolder('Apple Notes') : null,
        made: got.made.length,
        writing: got.made.length,
        pictures: got.pictures,
        notes: [
          got.stopped ? 'Stopped before the end: bring the same folders in again to carry on. Notes already here are skipped.' : '',
          got.failed ? 'Notes stopped answering before the end: bring the same folders in again to carry on. Notes already here are skipped.' : '',
          got.unread.length ? `${plural(got.unread.length, 'note')} could not be read out of Notes and ${got.unread.length === 1 ? 'is' : 'are'} not here: ${got.unread.map((one) => quoted(one, 60)).join(', ')}. Bring the same folders in again to try ${got.unread.length === 1 ? 'it' : 'them'} again.` : '',
          got.locked ? `${num(got.locked)} locked ${got.locked === 1 ? 'note was' : 'notes were'} left in Notes: unlock ${got.locked === 1 ? 'it' : 'them'} there to bring ${got.locked === 1 ? 'it' : 'them'} in.` : '',
          got.missing ? `${plural(got.missing, 'picture or file', 'pictures and files')} could not be read out of Notes and ${got.missing === 1 ? 'was' : 'were'} left out.` : '',
          got.empty ? `${num(got.empty)} empty ${got.empty === 1 ? 'note was' : 'notes were'} skipped.` : ''
        ].filter(Boolean)
      }, got.stopped ? () => importFolders(from, folders, root) : undefined)
    })
  } finally {
    stopping = null
    setImporting(false)
    importProgress(null)
    changed()
    for (const win of BrowserWindow.getAllWindows()) win.webContents.send('imports:ready')
  }
}

/** The folders this book's imports came from, newest first: where a link to a note not here yet looks (vaultRoots). */
const VAULTS_KEPT = 'importedVaults'
const keptVaults = (): string[] => {
  try {
    const row = database().prepare('select value from settings where key = ?').get(VAULTS_KEPT) as { value: string } | undefined
    const list = JSON.parse(row?.value ?? '[]') as unknown
    return Array.isArray(list) ? list.filter((one): one is string => typeof one === 'string') : []
  } catch {
    return []
  }
}

/**
 * `only`: these notes alone (a link to one not here yet, brought in from its
 * vault), each the way the import brings any note: its pictures and files, its
 * tags, its links. Hands back what came in.
 */
/** Where a folder of notes came from, by what it holds: Obsidian keeps a `.obsidian` folder, Notion ends each name in a 32-character id. */
const kindOfVault = (root: string, paths: string[]): ImportKind =>
  existsSync(join(root, '.obsidian')) ? 'Obsidian' : paths.some((path) => path.split('/').some((part) => withoutNotionId(part.replace(/\.md$/i, '')) !== part.replace(/\.md$/i, ''))) ? 'Notion' : 'Markdown'

async function bringVault(root: string, quiet: boolean, pick?: { folders: string[]; signal: AbortSignal }, stop?: AbortSignal, only?: string[], groups: string[] = [], rest?: () => Promise<void>): Promise<Imported[]> {
  // Where it came from, so a link to one of its notes not brought in yet can bring it later.
  database().prepare('insert or replace into settings (key, value) values (?, ?)').run(VAULTS_KEPT, JSON.stringify([root, ...keptVaults().filter((one) => one !== root)].slice(0, 8)))
  // “Stop” on the chip, chosen folders or the whole folder: each note already in is whole, and stays.
  const signal = pick?.signal ?? stop
  const notes: string[] = []
  // Only the chosen folders' notes, when some were chosen; every file still, for their pictures.
  const chosen = (path: string): boolean => (only ? only.includes(path) : !pick || pick.folders.includes(relative(root, path).includes('/') ? relative(root, path).split('/')[0] : ''))
  // Attachments by file name: Obsidian embeds them by name alone, wherever
  // they are; and by their path from the vault's top, for the ones that say it.
  const files = new Map<string, string>()
  const everyFile = new Set<string>()
  const kept: string[] = []
  // Folders the Mac would not open: each named at the end, with why.
  const shut: string[] = []
  const walk = async (folder: string): Promise<void> => {
    const entries = await readdir(folder, { withFileTypes: true }).catch((error: unknown) => {
      // The whole folder unread is no import at all: said as it fails. One inside it is left behind, and the rest comes in.
      if (folder === root) throw error
      shut.push(`${relative(root, folder)} (${whyShut(error)})`)
      return []
    })
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue
      const path = join(folder, entry.name)
      // Key files themselves stay behind; a note or folder only named like
      // one comes in, marked private (see `looksPrivate`).
      if (entry.isFile() && !entry.name.endsWith('.md') && isPrivateFile(entry.name, false)) {
        kept.push(relative(root, path))
        continue
      }
      if (entry.isDirectory()) await walk(path)
      else if (!entry.isFile()) continue
      else if (entry.name.endsWith('.md')) chosen(path) && notes.push(path)
      else {
        files.set(entry.name.toLowerCase(), path)
        everyFile.add(path)
      }
    }
  }
  await walk(root)
  if (!quiet) importSource = vaultSource(root, notes.map((path) => relative(root, path)))
  const fileFor = (note: string, target: string): string | undefined => {
    const name = target.trim()
    if (name.includes('/')) {
      const found = [join(dirname(note), name), join(root, name)].find((one) => everyFile.has(one))
      if (found) return found
    }
    return files.get(name.split('/').pop()!.toLowerCase())
  }

  let pictures = 0
  let attached = 0
  // There in the folder, but it could not be read or kept: named at the end, never counted as not found.
  const unkept = new Set<string>()
  // As a pasted embed is kept (obsidian.ts), and counted for the report.
  const keep = async (path: string): Promise<{ src: string; size: number; image: boolean } | null> => {
    const stored = await keepFile(path)
    if (stored) stored.image ? (pictures += 1) : (attached += 1)
    else unkept.add(relative(root, path))
    return stored
  }
  // What a match becomes, worked out one at a time because storing a file waits.
  const swap = async (text: string, pattern: RegExp, to: (match: RegExpMatchArray) => Promise<string | null>): Promise<string> => {
    let out = ''
    let from = 0
    for (const match of text.matchAll(pattern)) {
      const next = await to(match)
      if (next === null) continue
      out += text.slice(from, match.index) + next
      from = match.index! + match[0].length
    }
    return out + text.slice(from)
  }
  /**
   * A stored file as Markdown: a picture, its width kept the way Obsidian
   * writes it (`![|300](...)`), or a link the editor turns into a file card.
   * In a table row the bar is escaped, or it would end the cell.
   */
  const shown = (stored: { src: string; size: number; image: boolean }, name: string, width: string | undefined, inTable: boolean): string =>
    stored.image
      ? `![${width ? `${inTable ? '\\|' : '|'}${width}` : ''}](${stored.src})`
      : `[${name.replace(/[[\]]/g, '')}](${stored.src} "${stored.size}")`
  const listed = (front: string, key: string): string[] => {
    const inline = new RegExp(`^${key}:[ \\t]*(.+)$`, 'm').exec(front)?.[1]?.trim()
    if (inline) return inline.replace(/^\[|\]$/g, '').split(/[,\s]+/).map((one) => one.replace(/^["'#]|["']$/g, '')).filter(Boolean)
    const block = new RegExp(`^${key}:\\s*\\n((?:\\s*-\\s*.+\\n?)+)`, 'm').exec(front)?.[1] ?? ''
    return [...block.matchAll(/-\s*(.+)/g)].map((match) => match[1].trim().replace(/^["'#]|["']$/g, '')).filter(Boolean)
  }

  const made: Imported[] = []
  const byName = new Map<string, string>()
  const known: Imported[] = []
  let already = 0
  // Brought before and changed in the source since: their words are the new ones (captures.ts `importNote`).
  let updated = 0
  let empty = 0
  let marked = 0
  const unread: string[] = []
  // Pictures a note shows that are nowhere in the folder: said at the end, by note.
  const missingHere: string[] = []
  const missing: { link: string; title: string; names: string[] }[] = []
  for (const [at, path] of notes.entries()) {
    if (signal?.aborted) break
    if (!quiet) importProgress({ done: at + 1, total: notes.length, what: 'notes', stop: !!signal })
    missingHere.length = 0
    // Known by its path, so its pictures are not read again; new notes may still link to it.
    const before = alreadyImported(relative(root, path))
    // Changed in the vault since it came: read again, and its words updated where it is kept (captures.ts `importNote`).
    if (before && !sourceChanged(relative(root, path), (await stat(path)).mtime)) {
      already += 1
      known.push(before)
      if (!byName.has(before.title.toLowerCase())) byName.set(before.title.toLowerCase(), before.link)
      continue
    }
    const read = await readFile(path, 'utf8').catch(() => null)
    // One that cannot be opened, or a picture or a program renamed .md, is not a note.
    if (read === null || read.includes('\u0000')) {
      unread.push(relative(root, path))
      continue
    }
    let text = read.replace(/\r\n/g, '\n')
    const front = /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1] ?? ''
    const tags = listed(front, 'tags')
    // Notion's asides are callouts; the little picture it starts them with is its icon, not content.
    text = text.replace(/<aside>\s*(?:<img [^>]*>\s*)?([\s\S]*?)\s*<\/aside>/g, (_, inside: string) =>
      `> [!note]\n${inside.trim().split('\n').map((line) => `> ${line}`.trimEnd()).join('\n')}`)
    // %%comments%% are hidden in Obsidian, so they are left behind; code is
    // stepped over, where %% is just a printf's percent sign.
    text = text.split(/(^ {0,3}(?:`{3,}|~{3,})[^\n]*\n[\s\S]*?\n {0,3}(?:`{3,}|~{3,})[ \t]*$|`[^`\n]+`)/m)
      .map((part, at) => (at % 2 ? part : part.replace(/%%[\s\S]*?%%[ \t]*/g, ''))).join('')
    // Line by line, to know when a picture sits in a table row.
    const lines: string[] = []
    for (const line of text.split('\n')) {
      // A table row, in a callout or not.
      const inTable = /^\s*(>\s*)*\|/.test(line)
      // ![[name.png|300]], by name anywhere in the vault or by path. Up to the
      // first ]] not followed by another, so a name holding a ] is whole; a
      // bar written \| in a table still splits off the width.
      let next = await swap(line, /!\[\[(.+?)\]\](?!\])/g, async (match) => {
        const [target, width] = match[1].split(/\\?\|/)
        // A note, or a part of one, is a link to it: that comes later.
        if (/#/.test(target) || /\.md$/i.test(target.trim()) || !/\.[a-z0-9]{1,12}$/i.test(target.trim())) return null
        const found = fileFor(path, target)
        const stored = found && (await keep(found))
        const name = target.trim().split('/').pop()!
        // Not in the vault: its name in words, rather than the syntax that pointed at it.
        if (!stored) return (found || missingHere.push(name), name)
        return shown(stored, name, /^\d+(x\d+)?$/.test(width?.trim() ?? '') ? width.trim().split('x')[0] : undefined, inTable)
      })
      // [[report.pdf]] or [[photo.png|alias]], no "!": Obsidian's link to a file in the vault. The file comes
      // in as an embedded one does (a picture shows, anything else is a link that opens it); one that is not
      // in the vault, or a note's name with a dot in it, stays a note link.
      next = await swap(next, /(?<!!)\[\[(.+?)\]\](?!\])/g, async (match) => {
        const [target, alias] = match[1].split(/\\?\|/)
        if (/#/.test(target) || /\.md$/i.test(target.trim()) || !/\.[a-z0-9]{1,12}$/i.test(target.trim())) return null
        const found = fileFor(path, target)
        const stored = found && (await keep(found))
        if (!stored) return null
        return shown(stored, alias?.trim() || target.trim().split('/').pop()!, undefined, inTable)
      })
      // ![][address]: a video by its address, the way some plugins embed one.
      next = next.replace(/!\[\]\[\]/g, '').replace(/!\[\]\[(https?:[^\]\s]+)\]/g, (_, href: string) => (/youtu\.?be/.test(href) ? `![](${href})` : `[${href}](${href})`))
      // ![](path) and [file](path) beside the note, written with %20 for spaces.
      next = await swap(next, /(!?)\[([^\]]*)\]\((?!https?:|haligtree:|#)([^)\s]+)\)/g, async (match) => {
        let local = match[3]
        try {
          local = decodeURIComponent(local)
        } catch {
          // Not encoded after all.
        }
        // A note is a link to it, which comes later; an address with no file at the end is left alone.
        if (/\.md$/i.test(local) || !/\.[a-z0-9]{1,12}$/i.test(local)) return null
        const found = fileFor(path, local)
        const stored = found && (await keep(found))
        if (!stored) return (match[1] && !found && missingHere.push(local.split('/').pop()!), null)
        return stored.image ? `![${match[2]}](${stored.src})` : shown(stored, match[2] || local.split('/').pop()!, undefined, inTable)
      })
      // <img src="..." width="40px">, as Notion writes them: a picture with its width.
      next = await swap(next, /<img\s[^>]*?src="([^"]+)"[^>]*?>/gi, async (match) => {
        const width = /width="(\d+)/i.exec(match[0])?.[1]
        let src = match[1]
        if (!/^https?:/.test(src)) {
          try {
            src = decodeURIComponent(src)
          } catch {
            // Not encoded after all.
          }
          const found = fileFor(path, src)
          const stored = found && (await keep(found))
          if (!stored) return (found || missingHere.push(src.split('/').pop()!), '')
          src = stored.src
        }
        return `![${width ? `${inTable ? '\\|' : '|'}${width}` : ''}](${src})`
      })
      lines.push(next)
    }
    text = lines.join('\n')
    if (tags.length) text = `${text.trimEnd()}\n\n${tags.map((tag) => `#${tag.replace(/\s+/g, '-')}`).join(' ')}\n`
    const hidden = looksPrivate(relative(root, path))
    const one = importNote(relative(root, path), text, (await stat(path)).mtime, hidden, !!pick)
    if (one === 'already here') already += 1
    else if (one === 'updated') updated += 1
    else if (one === 'empty') empty += 1
    else {
      made.push(one)
      if (missingHere.length) missing.push({ link: one.link, title: one.title, names: [...new Set(missingHere)] })
      if (one.private) marked += 1
      byName.set(one.title.toLowerCase(), one.link)
      for (const alias of listed(front, 'aliases')) byName.set(alias.toLowerCase(), one.link)
    }
  }
  // The last count is always said, however fast the notes came in.
  if (!quiet && !signal?.aborted) importProgress({ done: notes.length, total: notes.length, what: 'notes', stop: !!signal })
  // A folder of pictures whose notes show none (none at all, or a stray
  // README): each picture is a note of its own, named after its file. In a
  // vault whose notes show pictures, the loose ones stay attachments.
  let showsPictures = false
  const named = new RegExp(`${anyOf(PICTURE_ENDS)}\\b`, 'i')
  for (const path of notes)
    if (named.test(await readFile(path, 'utf8').catch(() => ''))) {
      showsPictures = true
      break
    }
  // Chosen folders bring their notes, never loose pictures as notes of their own.
  if (!showsPictures && !pick && !signal?.aborted) {
    let seen = 0
    for (const path of everyFile) {
      if (signal?.aborted) break
      if (!quiet) importProgress({ done: ++seen, total: everyFile.size, what: 'pictures', stop: !!signal })
      if (!PICTURE_END.test(path)) continue
      const stored = await keep(path)
      if (!stored) continue
      // Known by the picture's own bytes and name, not its place in this folder:
      // IMG_0001.jpg from two folders is two notes, the same one brought twice is one.
      const name = `pictures/${stored.src.split('/').pop()!.split('.')[0]}/${basename(path)}`
      if (alreadyImported(name)) {
        already += 1
        pictures -= 1
        continue
      }
      const one = importNote(name, shown(stored, basename(path), undefined, false), (await stat(path)).mtime, looksPrivate(relative(root, path)))
      if (one === 'already here') already += 1
      else if (one !== 'empty' && one !== 'updated') made.push(one)
    }
    if (!quiet && !signal?.aborted) importProgress({ done: everyFile.size, total: everyFile.size, what: 'pictures', stop: !!signal })
  }
  const linked = linkImported(made, byName, known)
  // And links already here, from an earlier import or typed by hand, waiting for a page that came in only now.
  await resolveWaiting(...made.map((one) => one.link))
  // And what they link to that was here before them, a note made by hand among it.
  resolveWithin(...made.map((one) => one.link))
  // Everything brought in lands in one folder named after where it came from ("Obsidian", "Notion", "Markdown"), its
  // own folders kept inside it; notes at the vault's top go in that folder itself. A second import of the same kind
  // goes into the same folder. Inbox notes filed there leave the Inbox, as filing one by hand does.
  // A loose picture brought in as a note of its own is filed under its stored name ("pictures/<hash>/…"): at the top.
  const dirOf = (path: string): string => (path.includes('/') && /\.md$/i.test(path) ? path.slice(0, path.lastIndexOf('/')) : '')
  const filing = !quiet || !!pick
  const filed = !filing ? [] : fileIntoGroups([...new Set(made.map((one) => dirOf(one.path)))].map((dir) => ({
    path: dir ? dir.split('/').map(withoutNotionId) : [],
    // Every one a note (a quote or a word brought as a gem is a note marked to remember): its link is its id.
    ids: [],
    captures: made.filter((one) => dirOf(one.path) === dir).map((one) => one.link)
  })), groups, kindOfVault(root, made.map((one) => one.path)))
  // Counted as the Inbox holds them: a one-line to-do came in as a task (captures.ts `insert`), in Tasks, and a quote or
  // word kept as a gem is filed, marked; neither is here.
  const waits = database().prepare("select 1 from captures where id = ? and status = 'open'")
  const inbox = filing ? 0 : made.filter((one) => waits.get(one.link)).length
  const report = [
    `${num(made.length)} new ${made.length === 1 ? 'note' : 'notes'} from ${basename(root)}, with ${num(pictures)} pictures, ${num(attached)} files and ${num(linked)} links.`,
    // Where they went, said plainly: the Inbox, with time to sort it.
    inbox ? `${plural(inbox, 'note is', 'notes are')} in your Inbox to sort through; ${inbox === 1 ? 'it' : 'they'} won't come back to you as old notes to tidy for 30 days.` : '',
    updated ? `${plural(updated, 'was', 'were')} changed in ${basename(root)} since the last import: ${updated === 1 ? 'its' : 'their'} words are the new ones, where${updated === 1 ? 'ver it is' : 'ver they are'} kept here.` : '',
    empty ? `${num(empty)} empty ${empty === 1 ? 'file was' : 'files were'} skipped.` : '',
    marked ? `${plural(marked, 'note came', 'notes came')} in marked private: ${marked === 1 ? 'its name sounds' : 'their names sound'} like passwords or logins.` : '',
    kept.length ? `Left out because ${kept.length === 1 ? 'it looks' : 'they look'} like passwords or keys: ${kept.join(', ')}.` : '',
    unread.length ? `Left out because ${unread.length === 1 ? 'it could not be read as text' : 'they could not be read as text'}: ${unread.join(', ')}.` : '',
    shut.length ? `${plural(shut.length, 'folder')} could not be read, so nothing in ${shut.length === 1 ? 'it' : 'them'} came in: ${shut.join(', ')}.` : '',
    unkept.size ? `${plural(unkept.size, 'picture or file', 'pictures and files')} could not be read and stayed behind: ${[...unkept].join(', ')}.` : '',
    signal?.aborted ? `Stopped before the end: bring the same ${pick ? 'folders' : 'folder'} in again to carry on. Notes already here are skipped.` : ''
  ].filter(Boolean)
  if (!quiet) importProgress(null)
  if (quiet) {
    if (!only) console.log(`imported ${made.length} new, ${updated} updated, ${already} already here, ${empty} empty, ${kept.length} left out, ${marked} marked private, ${pictures} pictures, ${attached} files, ${linked} links${kept.length ? ` [${kept.join(', ')}]` : ''}`)
    return made
  }
  // Said in the main window, on a card of its own, while the notes become documents behind it.
  // The app's name with the vault's own ("Obsidian vault “Garden”"): the folder name alone ("From Garden") read as
  // another app beside the “Obsidian” button and folder that brought it in (13 Dec, read in a test's frames).
  const vaultKind = kindOfVault(root, made.map((one) => one.path))
  importOver(made.map((one) => one.link), groups, {
    from: vaultKind === 'Markdown' ? basename(root) : `${vaultKind} ${vaultKind === 'Obsidian' ? 'vault' : 'export'} “${basename(root)}”`,
    // Its own folder in Imports, which the card opens (Folders: "the import's last notice opens its folder").
    source: importSource ?? vaultSource(root, made.map((one) => one.path)),
    already,
    filed: filed.length ? filedSaid(filed, made.length - inbox) : undefined,
    folder: filed.length ? importFolder(kindOfVault(root, made.map((one) => one.path))) : null,
    made: made.length,
    inbox,
    writing: made.length - inbox,
    pictures,
    files: attached,
    links: linked,
    missing,
    // The card says the count and the Inbox itself: the rest of the report is what is left to say.
    notes: pick ? report.slice(1) : report.slice(inbox ? 2 : 1)
  }, signal?.aborted ? rest : undefined)
  return made
}

/**
 * A link to a note not in the book, clicked: the note of that name in the
 * vault this book's notes came from (or one Obsidian knows), brought in as the
 * import brings one, and opened. Several of that name: which, asked by path.
 * None, or no vault to look in, or the vault gone: said, so the link can make
 * an empty note and say why. Nothing in a vault is ever written to.
 */
async function bringLinked(name: string, path?: string): Promise<{ found: 'brought' | 'here'; link: string; title: string; path: string; groups?: string[] } | { found: 'several'; paths: string[]; names: string[] } | { found: 'none'; vault: boolean; unread: string[]; empty?: boolean } | { found: 'busy' }> {
  const roots = await vaultRoots(keptVaults())
  if (!roots.length) return { found: 'none', vault: false, unread: [] }
  const { found, unread } = await findVaultNotes(name, roots)
  const one = path ? found.find((note) => note.path === path) : found.length === 1 ? found[0] : undefined
  // One long gone is said only when no vault could be looked in; one that is there and cannot be read, always: the note may be in it.
  // Several: each named as Obsidian's own list of files names it, by its vault and its folders there.
  if (!one) return found.length > 1 ? { found: 'several', paths: found.map((note) => note.path), names: found.map((note) => join(basename(note.root), relative(note.root, note.path))) } : { found: 'none', vault: true, unread: (unread.length === roots.length ? unread : unread.filter((one) => !one.gone)).map((one) => `${shortPath(one.path)} (${one.why})`) }
  // Brought in before (and renamed since, so its old name finds nothing): that one.
  const before = alreadyImported(relative(one.root, one.path))
  if (before) return { found: 'here', link: before.link, title: before.title, path: one.path }
  // An import under way has the store: the link waits for it rather than bringing one note in the middle of it.
  if (stopping) return { found: 'busy' }
  // As an import: its words become a document once its links are in, in whichever window opens it.
  setImporting(true)
  try {
    // The folders filing it made, for the notice's Undo to take back with it.
    const groups: string[] = []
    const made = await busy(() => bringVault(one.root, true, { folders: [], signal: new AbortController().signal }, undefined, [one.path], groups))
    if (made[0]) return { found: 'brought', link: made[0].link, title: made[0].title, path: one.path, groups }
    // Nothing came in: a file that cannot be read fails here, and is said with why; else it holds no words (as the import skips one).
    await readFile(one.path)
    return { found: 'none', vault: true, unread: [], empty: true }
  } finally {
    setImporting(false)
    changed()
    for (const win of BrowserWindow.getAllWindows()) win.webContents.send('imports:ready')
  }
}

/** Left by a restore for the next start to say "Restored from Tuesday 14:00", then taken away. */
const RESTORED = 'restored.json'
async function tellRestored(): Promise<void> {
  const file = join(app.getPath('userData'), RESTORED)
  const kept = await readFile(file, 'utf8').catch(() => null)
  if (!kept) return
  await rm(file, { force: true })
  try {
    const { made } = JSON.parse(kept) as { made: string }
    const at = new Date(made)
    const days = daysAgo(at)
    const day = days === 0 ? 'today' : days === 1 ? 'yesterday' : days < 7 ? at.toLocaleDateString('en-GB', { weekday: 'long' }) : dayName(at)
    inHome('haligtree:restored', `${day}, ${clock(at)}`)
  } catch {
    // Not readable: nothing to say.
  }
}

/** Brought in from the old folder at this launch or the last: said once, with the old folder's place (old-data.ts). */
function tellMovedIn(): void {
  if (SANDBOX) return
  const moved = untoldMove(realRoot())
  if (moved) inHome('haligtree:moved-in', shortPath(moved.from))
}

/**
 * Put a day's copy back. What you have now is copied first, beside the
 * backups, so a restore can itself be undone; then the app starts again on
 * the copy you chose.
 */
/** "Go back to 12 December?", asked in the main window (restore-ask.tsx): true for “Go back”. */
function askRestore(name: string, made: Date): Promise<boolean> {
  const token = `${Date.now()}-${Math.random()}`
  return new Promise((resolve) => {
    const answer = (_event: unknown, said: string, ok: boolean): void => {
      if (said !== token) return
      ipcMain.off('backup:restore-answer', answer)
      resolve(!!ok)
    }
    ipcMain.on('backup:restore-answer', answer)
    inHome('haligtree:restore-ask', { name, token, made: made.toISOString() })
  })
}

async function restore(): Promise<void> {
  // The sandbox would only restore itself, but a restore reads as a risk to your notes there.
  if (SANDBOX) return
  const { filePaths: [chosen] } = await dialog.showOpenDialog({
    title: 'Restore from a backup',
    defaultPath: join(backupDir(), 'database'),
    properties: ['openFile'],
    filters: [{ name: `${APP_NAME} database`, extensions: ['db'] }]
  })
  if (!chosen) return
  // When the copy was made: asked about by its day, and said again once the app is back on it.
  const made = (await stat(chosen).catch(() => null))?.mtime ?? new Date()
  if (!(await askRestore(basename(chosen), made))) return
  const live = join(app.getPath('userData'), 'haligtree.db')
  // On the copy thread, as the day's backup is: the window stays answering while the book is copied.
  await copyBook(live, join(backupDir(), 'database', `before-restore-${Date.now()}.db`))
  // Said once the app is back: which copy it is now on.
  await writeFile(join(app.getPath('userData'), RESTORED), JSON.stringify({ made: made.toISOString(), name: basename(chosen) })).catch(() => undefined)
  windingDown()
  shutDatabase()
  await copyFile(chosen, live)
  for (const extra of ['-wal', '-shm']) await rm(`${live}${extra}`, { force: true })
  restartNow()
}

/**
 * Jottings from Markdown files - an inbox note, a file of jokes - as captures.
 * A file with "joke" or "bit" in its name gives notes tagged #bit (private); anything else, notes.
 * An HTML file is a bookmarks export, from Raindrop or a browser: links. A
 * CSV or JSON file, or Kindle's clippings, is highlights; any other text file
 * is Anki's plain-text export, cards to be tested on.
 */
/** Sheets asking how a deck comes in, waiting for their answer from the main window. */
const apkgAsked = new Map<string, (choice: ApkgChoice | null) => void>()
ipcMain.handle('haligtree:apkg:answer', (_event, id: string, choice: ApkgChoice | null) => {
  apkgAsked.get(id)?.(choice && { keepReviews: !!choice.keepReviews, hold: !!choice.hold })
  apkgAsked.delete(id)
})

/**
 * Ask, in the main window's own sheet, how a deck comes in: a stranger's past
 * reviews kept or started fresh (fresh by default, kept for your own
 * collection), and a big deck started whole or held until each topic is
 * started (held by default over HOLD_OVER new cards). Null: Cancel, and nothing of it comes in.
 */
function askApkg(ask: ApkgAsk & { own: boolean }): Promise<ApkgChoice | null> {
  const id = randomUUID()
  return new Promise((resolve) => {
    apkgAsked.set(id, resolve)
    inHome('haligtree:apkg-ask', { id, ...ask, holdOver: HOLD_OVER })
  })
}

/** A file to import: its path, or (dropped from a place that gave no path) a Markdown or text file's name and words. */
type ImportFile = string | { name: string; text: string }
const importName = (one: ImportFile): string => (typeof one === 'string' ? basename(one) : one.name)

async function importFiles(dropped?: ImportFile[]): Promise<void> {
  const filePaths: ImportFile[] = dropped ?? (await dialog.showOpenDialog({
    title: SANDBOX ? 'Import into the sandbox' : BOOK ? `Import into ${nameOf(here())}` : 'Import',
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Markdown, Word, EPUB, BibTeX, bookmarks, highlights (Readwise, Kindle) or Anki cards and decks', extensions: ['md', 'html', 'htm', 'csv', 'json', 'txt', 'apkg', 'colpkg', ...DOC_ENDINGS] }]
  })).filePaths
  const lines: string[] = []
  // The beam turns in every window while the files are read in.
  let total = 0
  let inbox = 0
  let deckFrom = ''
  let decked = 0
  let gems = 0
  // How many came in to each kind's folder ("Markdown", "Anki", "Files"): files of two kinds go to two.
  const kept = new Map<ImportKind, number>()
  // What came in and the folders made for it, for “Undo import”.
  const brought = { ids: [] as string[], folders: [] as string[] }
  const keep = (into: ImportKind, n: number): void => void kept.set(into, (kept.get(into) ?? 0) + n)
  if (stopping || !filePaths.length) return
  const signal = (stopping = new AbortController()).signal
  // A deck stopped part way: nothing of it is kept (anki-apkg.ts); files before it stay, each whole.
  let stoppedAt = ''
  // The files not come to yet, for “Go on”.
  let left: ImportFile[] = []
  let already = 0
  importSource = filePaths.length === 1 ? fileSource(importName(filePaths[0])) : { small: 'From your files', name: `${num(filePaths.length)} files` }
  try {
  await busy(async () => {
    for (const [at, one] of filePaths.entries()) {
      if (signal.aborted) {
        left = filePaths.slice(at)
        break
      }
      importProgress({ done: at + 1, total: filePaths.length, what: 'files', stop: true })
      const path = typeof one === 'string' ? one : ''
      const name = importName(one)
      // One file that cannot be read is said so, and the rest still come in.
      try {
        // An Anki deck package: cards with their pictures, sounds and schedules.
        if (/\.(apkg|colpkg)$/i.test(name)) {
          // A whole collection (.colpkg) is your own: its reviews are yours. A shared deck's are a stranger's: fresh by default, as Anki does.
          const own = /\.colpkg$/i.test(name)
          // Filed in Writing under "Anki" too, as every import lands in its kind's folder: a folder a deck, its
          // sub-decks inside it (Biology::Cells is Anki › Biology › Cells). The cards stay on Review's Decks shelf. Each
          // card is put in its folder as it is written: filed after, 30,000 cards were a second pass that held the app.
          const inFolder = folderFinder('Anki', brought.folders)
          const before = (database().prepare('select coalesce(max(rowid), 0) as at from nuggets').get() as { at: number }).at
          const filedDecks = new Set<string>()
          const got = await importApkg(path, {
            signal,
            // The cards go in as one write of a second or two: no “Stop” while it runs, since it could not be stopped.
            progress: (done, all, what) => importProgress({ done, total: all, what, stop: what !== 'cards' }),
            // Asked in the app's own sheet (apkg-ask.tsx), before anything is kept.
            choose: (ask) => askApkg({ ...ask, own }),
            folderOf: (deck) => (filedDecks.add(deck), inFolder(deck.split('::').map((part) => part.trim()).filter(Boolean)))
          })
          // The deck's own cards alone: something kept by hand while it came in is not the import's.
          brought.ids.push(...(database().prepare("select id from nuggets where rowid > ? and source like 'anki:%'").all(before) as { id: string }[]).map((one) => one.id))
          total += got.cards
          decked += got.cards
          // Said under the counts; the card's button still opens Decks, where a deck is studied.
          if (filedDecks.size && !lines.some((line) => line.startsWith('Filed in Writing'))) lines.push('Filed in Writing › Anki too, one folder for each deck, beside your other imports.')
          const parts = [`${plural(got.cards, 'card')}`,
            got.pictures && `${plural(got.pictures, 'picture')}`, got.sounds && `${plural(got.sounds, 'sound')}`].filter(Boolean)
          // Named as the deck calls itself, not by its file: "Great Works of Art: Artists, Titles".
          const deckName = got.names.join('; ') || name.replace(/\.(apkg|colpkg)$/i, '').replace(/_/g, ' ')
          // One deck: its name heads the notice ("From Great Works of Art: Artists, Titles"), said once.
          // Nothing new from it: no count of "0 cards" beside its pictures and sounds, which were there already too
          // ("Nothing new came in" over "0 cards, 1 picture, 1 sound", R1, 13 Dec).
          if (filePaths.length === 1) (deckFrom = deckName, got.cards && lines.push(parts.join(', ')))
          else lines.push(got.cards ? `${deckName}: ${parts.join(', ')}` : `${deckName}: nothing new`)
          if (got.held) lines.push(`${num(got.held)} new ${got.held === 1 ? 'card waits' : 'cards wait'}, held: start each topic from Review › Decks when you study it.`)
          // Which of the deck's fields became links, said so a wrong guess is caught: changed from the deck on Review › Decks.
          const linkedBy = [got.links.who.size && `“${[...got.links.who].join('”, “')}” became each card’s who, a Sources page each`, got.links.kinds.size && `“${[...got.links.kinds].join('”, “')}” became #tags`].filter(Boolean)
          if (linkedBy.length) lines.push(`Linked from the deck’s own fields: ${linkedBy.join('; ')}. Wrong guess? “Links” on the deck in Review › Decks changes it.`)
          if (got.updated) lines.push(`${plural(got.updated, 'card was', 'cards were')} changed by this newer version, keeping your progress.`)
          if (got.paused) lines.push(`${plural(got.paused, 'card was', 'cards were')} suspended in Anki: paused here too, out of Review until you bring ${got.paused === 1 ? 'it' : 'them'} back.`)
          already += got.already
          if (got.skipped) lines.push(`${plural(got.skipped, 'card')} left out: picture-hiding cards, or a side with nothing on it.`)
          // One card as Review will ask it, so what came in is seen before it is studied.
          // Its pictures said in words after it ("with a picture"), never a raw "[picture]" inside the card's own words.
          const asWords = (side: string): string => {
            const pictures = side.match(/!\[\]\([^)]*\)/g)?.length ?? 0
            const words = clip(side.replace(/!\[\]\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim(), 90)
            return `“${words || 'a picture'}”${pictures && words ? ` with ${pictures === 1 ? 'a picture' : `${num(pictures)} pictures`}` : ''}`
          }
          if (got.sample) lines.push(`A card as Review asks it: ${asWords(got.sample.question)}. Answer: ${asWords(got.sample.answer)}`)
          // Coming from Anki: what each thing is called here, once under the counts however many decks came in.
          if (!lines.some((line) => line.startsWith('Coming from Anki?'))) {
            // Where the deck sits is said once, first (`went`): this line said “Review › Decks, out of Gems” again (13 Dec frames).
            lines.push('Coming from Anki? A deck is a #tag here too (Biology::Cells is #biology-cells), and Anki’s Browser is Review › All cards.')
            lines.push('More shared decks are at ankiweb.net/shared/decks: download a .apkg and drop it on this window.')
          }
          continue
        }
        // A Word document or an EPUB book: pages in Writing, filed under "Files" (a book in a folder of its own).
        if (isWord(name) || isEpub(name)) {
          const got = isWord(name) ? await importWord(path) : await importEpub(path)
          if (got.already) {
            lines.push(`${name}: already here, from an earlier import`)
            continue
          }
          total += got.ids.length
          const filedDoc = fileIntoGroups([{ path: got.path, ids: got.ids }], brought.folders, 'Files')
          brought.ids.push(...got.ids)
          if (filedDoc.length) keep('Files', got.ids.length)
          const extra = [got.pictures && plural(got.pictures, 'picture'), got.missing && `${plural(got.missing, 'picture')} left out`].filter(Boolean).join(', ')
          lines.push(`${name}: ${isEpub(name) ? plural(got.ids.length, 'chapter') : 'one page'}${extra ? `, ${extra}` : ''}`)
          continue
        }
        // A BibTeX file: its entries as works in Sources, where citations find them.
        if (isBib(name)) {
          const got = await importBib(path)
          lines.push(`${name}: ${plural(got.added, 'work')} added to Sources${got.already ? `, ${num(got.already)} already there` : ''}`)
          continue
        }
        const text = typeof one === 'string' ? await readFile(path, 'utf8') : one.text
        if (filePaths.length === 1) importSource = fileSource(name, text)
        // A picture or a program renamed .md is not words to keep.
        if (text.includes('\u0000')) {
          lines.push(`${name}: skipped, it is not a text file`)
          continue
        }
        // Anki cards become gems; everything else comes in as captures, in the Inbox. A text file is Anki's export only
        // when it has its lines of question, tab, answer: plain words in a .txt are a note, as a .md's are (it came in
        // as nothing at all, read as cards that were not there).
        const anki = /\.txt$/i.test(name) && !text.includes('==========') && /^[^#\t\n][^\t\n]*\t[^\t\n]*\S/m.test(text)
        // What this file made, read from where each table stood before it, files into its kind's folder.
        const db = database()
        const last = (table: string): number => (db.prepare(`select coalesce(max(rowid), 0) as at from ${table}`).get() as { at: number }).at
        const since = { captures: last('captures'), nuggets: last('nuggets') }
        const added = /\.html?$/i.test(name)
          ? importBookmarks(name, text)
          : /\.(csv|json)$/i.test(name) || (/\.txt$/i.test(name) && text.includes('=========='))
            ? importHighlights(name, text)
            : anki
              ? importAnki(text)
              : importMarkdown(name, text, /joke|bit/i.test(name))
        total += added
        const newIds = (table: 'captures' | 'nuggets'): string[] => (db.prepare(`select id from ${table} where rowid > ?`).all(since[table]) as { id: string }[]).map((one) => one.id)
        const into: ImportKind = anki ? 'Anki' : /\.(md|markdown)$/i.test(name) ? 'Markdown' : 'Files'
        const filedHere = added ? fileIntoGroups([{ path: [], ids: newIds('nuggets'), captures: newIds('captures') }], brought.folders, into) : []
        brought.ids.push(...newIds('nuggets'), ...newIds('captures'))
        if (filedHere.length) keep(into, added)
        else if (anki) gems += added
        // Only what waits there: a one-line to-do in it came in as a task (captures.ts `insert`), in Tasks.
        else inbox += added - newIds('captures').filter((id) => db.prepare("select 1 from captures where id = ? and kind = 'todo' and status = 'resolved'").get(id)).length
        // Said per file only when there were several: one file's count is the card's own headline.
        if (filePaths.length > 1) lines.push(`${plural(added, 'new note', 'new notes')} from ${name}`)
      } catch (error) {
        if (error instanceof Stopped) {
          // Its sheet's Cancel ends the import as “Stop” does: what came before it stays.
          stopping?.abort()
          stoppedAt = name
          left = filePaths.slice(at)
          break
        }
        lines.push(`${name}: could not be read (${/\.json$/i.test(name) ? 'it is not a list of highlights in JSON' : whyShut(error)})`)
      }
    }
    if (!signal.aborted) importProgress({ done: filePaths.length, total: filePaths.length, what: 'files' })
  })
  } finally {
    stopping = null
  }
  importProgress(null)
  if (signal.aborted && !total && !carried) return inHome('haligtree:job-stopped', 'Stopped: nothing was imported')
  if (signal.aborted) lines.push(stoppedAt ? `Stopped at ${stoppedAt}: nothing of it was kept. Bring it in again to carry on.` : `${STOPPED}: bring the rest in again to carry on.`)
  // Bookmarks come in as cards holding their sites' pictures: the windows keep copies (link-card.ts cardsUp).
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send('imports:ready')
  // Where they went, said first, and the card's button opens it.
  // Some of them: "1 is", "4 are".
  const some = (n: number): string => (n === total ? (total === 1 ? 'It is' : 'They are') : `${plural(n, 'is', 'are')}`)
  // The folder as the sidebar shows it: under Writing (there is no place called Folders).
  // Each folder by its name, the fullest first, which the card's button opens: two files in two folders were both said to
  // be in the last one (22 Dec).
  const folders = [...kept].sort((a, b) => b[1] - a[1])
  const went = [folders.length ? `${new Intl.ListFormat('en-GB').format(folders.map(([name, n], at) => (at ? `${num(n)} in “${name}”` : `${some(n)} kept in “${name}”`)))}, in Writing.` : '', inbox ? `${some(inbox)} in your Inbox.` : '', gems ? `${some(gems)} in Gems, as cards to review.` : '',
    decked ? `${some(decked)} on Review’s Decks shelf, out of Gems: start a topic when you study it.` : ''].filter(Boolean)
  const source = importSource ?? { small: 'From', name: importName(filePaths[0]) }
  const from = deckFrom || (filePaths.length === 1 ? importName(filePaths[0]) : `${num(filePaths.length)} files`)
  importOver(brought.ids, brought.folders, { from, source: deckFrom ? { ...source, name: deckFrom } : source, already, made: total, inbox, gems, decks: decked, folder: folders.length ? importFolder(folders[0][0]) : null, notes: [...went, ...lines] }, left.length ? () => importFiles(left) : undefined, false)
}

/**
 * End the program.
 *
 * `app.quit()` on its own does nothing here: it works by closing every window,
 * and these windows are `closable: false` - which is half of what keeps a
 * tiling window manager off them. So they are made closable first, and only
 * then asked to go.
 */
// Said once, and for good: whatever holds a quit back for a moment quits again by itself. From here no card and no notch is
// made: one made while the others closed could not close itself, and kept the app, and itself, on screen (23 Dec).
let quitting = false
// However the app is told to quit (the menu bar, ⌘Q in any window, the
// system at log out, Ctrl+C in a terminal), every window may close first:
// stickies and the box have no close button, and a window that can't close
// keeps the app, and itself, on screen.
// Quitting mid-meeting: what was recorded is kept first, then the app goes.
app.on('before-quit', (event) => {
  if (!meetingNow()) return
  event.preventDefault()
  void stopMeeting().then(() => app.quit())
})
app.on('before-quit', () => {
  quitting = true
  for (const win of BrowserWindow.getAllWindows()) if (!win.isDestroyed()) win.closable = true
})
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => quit())

function quit(): void {
  for (const win of BrowserWindow.getAllWindows()) win.closable = true
  app.quit()
}

/**
 * The menu bar icon.
 *
 * Quick capture's way in by mouse, beside the Dock icon: there whether or not
 * the main window is open, with the way to the main window and the way to
 * stop Haligtree. Held in a variable because a Tray that nothing
 * refers to is collected, and the icon vanishes a few seconds after launch.
 */
let tray: Tray | null = null
// What the menu bar's menu last said (updateTray), so the same words are not built again.
let trayShape = ''
/** The menu bar icon as drawn (a template, in the menu bar's own colour), and while collecting, tinted (trayTinted). */
let trayPlain: Electron.NativeImage | null = null
let trayTint: { colour: string; image: Electron.NativeImage } | null = null
let trayWorn: 'plain' | 'tinted' = 'plain'
/** The icon in the Mac's accent colour, so collecting is seen from the corner of the eye with no window open. */
function trayTinted(): Electron.NativeImage | null {
  if (!trayPlain) return null
  const colour = process.platform === 'darwin' ? systemPreferences.getAccentColor() : '0a84ffff'
  if (trayTint?.colour === colour) return trayTint.image
  const [r, g, b] = [0, 2, 4].map((at) => parseInt(colour.slice(at, at + 2), 16) || 0)
  const size = trayPlain.getSize()
  const pixels = Buffer.from(trayPlain.toBitmap({ scaleFactor: 2 }))
  // Each pixel keeps its cover (alpha) and takes the colour, premultiplied as the bitmap is (BGRA).
  for (let at = 0; at < pixels.length; at += 4) {
    const alpha = pixels[at + 3] / 255
    pixels[at] = Math.round(b * alpha)
    pixels[at + 1] = Math.round(g * alpha)
    pixels[at + 2] = Math.round(r * alpha)
  }
  const image = nativeImage.createFromBitmap(pixels, { width: size.width * 2, height: size.height * 2, scaleFactor: 2 })
  trayTint = { colour, image }
  return image
}

function createTray(): void {
  const image = nativeImage.createFromBuffer(readFileSync(trayIcon), { scaleFactor: 2 })
  // A template image is drawn in the menu bar's own colour, so it follows the
  // system between light and dark instead of being a small photograph.
  image.setTemplateImage(true)

  tray = new Tray(image)
  trayPlain = image
  trayShape = ''
  onHandOff(() => tray?.destroy())
  whereTray(() => (tray && !tray.isDestroyed() ? tray.getBounds() : null))
  updateTray()
  // Collecting what you copy: the icon in the Mac's accent colour and the count in the menu, while it is on.
  whenCollecting(updateTray)
  // Kept current without a window open: the count changes as the day goes on.
  setInterval(() => (gemTick(), updateTray(), beacons()), 30_000)
  // A task done, moved or renamed, a goal renamed, anywhere: the menu bar says so at once, not at the next half minute.
  whenChanged(updateTray)
  tellFolded((win) => peeking.has(keyOfSticky(win) ?? ''))
}

let tempusDrawn: { key: string; images: Electron.NativeImage[] } | null = null

/** Draw the four Tempus rows in the main window's page, then put them in the menu. */
async function drawTempus(key: string, rows: { label: string; share: number }[], dots: boolean, widest: string[]): Promise<void> {
  const page = home && !home.isDestroyed() && homePainted ? home.webContents : null
  if (!page) return
  const urls = (await page.executeJavaScript(`(${tempusRows.toString()})(${JSON.stringify([rows, dots, widest])})`).catch(() => null)) as string[] | null
  if (!urls?.length) return
  tempusDrawn = { key, images: urls.map((url) => {
    // Drawn at twice the size for a sharp Retina menu: said so, or the Mac shows it twice as big.
    const image = nativeImage.createFromBuffer(Buffer.from(url.split(',')[1], 'base64'), { scaleFactor: 2 })
    image.setTemplateImage(true)
    return image
  }) }
  updateTray()
}

/**
 * Run in a page: each row as a PNG as wide as the menu's widest words, in the
 * menu's own font, black on clear so macOS can colour it as a template.
 */
function tempusRows([rows, dots, widest]: [{ label: string; share: number }[], boolean, string[]]): string[] {
  const scale = 2
  const font = '13px -apple-system, system-ui'
  const measure = document.createElement('canvas').getContext('2d')!
  measure.font = font
  // Across the menu's full width, the percent at its right edge with the menu's
  // own shortcuts; as tall as a line of menu text, so the menu's padding makes
  // it a row like the others rather than a taller, blown-up one.
  const width = Math.ceil(Math.max(260, ...widest.map((words) => measure.measureText(words).width)))
  const height = 16
  return rows.map(({ label, share }) => {
    const canvas = document.createElement('canvas')
    canvas.width = width * scale
    canvas.height = height * scale
    const pen = canvas.getContext('2d')!
    pen.scale(scale, scale)
    pen.font = font
    pen.textBaseline = 'middle'
    pen.fillStyle = '#000'
    pen.fillText(label, 0, height / 2)
    // “83% gone”: the words say it is time used up, never a goal's progress.
    const said = `${Math.round(share * 100)}% gone`
    pen.textAlign = 'right'
    pen.fillText(said, width, height / 2)
    // The track runs from after the longest row name to before the widest percent.
    const from = Math.max(...rows.map((row) => measure.measureText(row.label).width)) + 14
    const to = width - measure.measureText('100% gone').width - 14
    if (dots) {
      const count = Math.max(8, Math.floor((to - from) / 11))
      const lit = Math.round(share * count)
      const step = (to - from) / count
      for (let n = 0; n < count; n++) {
        const x = from + step * n + step / 2
        pen.beginPath()
        pen.arc(x, height / 2, 3, 0, Math.PI * 2)
        if (n < lit) {
          pen.globalAlpha = 1
          pen.fill()
        } else {
          pen.globalAlpha = 0.55
          pen.lineWidth = 1.2
          pen.stroke()
        }
      }
    } else {
      const bar = (end: number, alpha: number): void => {
        pen.globalAlpha = alpha
        pen.beginPath()
        pen.roundRect(from, height / 2 - 2.5, Math.max(5, end - from), 5, 2.5)
        pen.fill()
      }
      bar(to, 0.28)
      if (share > 0) bar(from + (to - from) * share, 1)
    }
    pen.globalAlpha = 1
    return canvas.toDataURL('image/png')
  })
}

/**
 * A bar for the menu, 80 by 6 points, drawn as a template image so macOS
 * colours it to suit a light or dark menu: the part gone solid, the rest faint.
 */
function tempusBar(share: number): Electron.NativeImage {
  const scale = 2
  const [width, height] = [80 * scale, 6 * scale]
  const radius = height / 2
  const filled = Math.round(Math.min(1, Math.max(0, share)) * width)
  const pixels = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Rounded ends: how far a pixel's centre is inside the capsule, as cover.
      const cx = Math.min(Math.max(x + 0.5, radius), width - radius)
      const inside = radius - Math.hypot(x + 0.5 - cx, y + 0.5 - radius)
      const cover = Math.min(1, Math.max(0, inside + 0.5))
      const alpha = Math.round(cover * (x < filled ? 255 : 70))
      pixels.writeUInt32LE(alpha << 24 >>> 0, (y * width + x) * 4)
    }
  }
  const image = nativeImage.createFromBitmap(pixels, { width, height, scaleFactor: scale })
  image.setTemplateImage(true)
  return image
}

/**
 * The menu bar: how many reviews are due beside the icon, and "Safe" while
 * safe mode is on, so a quiet app is never mistaken for a broken one. The menu
 * carries the toggle, for when no window is open to reach it from.
 */
/**
 * The Dock icon's menu (right-click, or a long press): the few things you
 * reach for without the main window, each the same as its menu bar twin.
 */
let dockShape = ''
function updateDock(): void {
  if (!app.dock || !app.isReady()) return
  // Built again only when what it says changed, as the menu bar's is: it was built afresh every half minute and on every write.
  const shape = JSON.stringify([awayItems().map((item) => [item.label, item.checked]), stickiesTicked()])
  if (shape === dockShape) return
  dockShape = shape
  app.dock.setMenu(
    Menu.buildFromTemplate([
      { label: 'Quick capture', click: () => void (prompt?.isFocused() || toggleWindow()) },
      // A page in Writing, as the File menu's "New note" makes one.
      { label: 'New note', click: () => inHome('haligtree:new-page') },
      // Apart from quick capture, which stays free: as the File menu and ⌥⌘. have it.
      { label: 'New note in a small window', click: () => smallWindows?.open(null) },
      { label: 'Today', click: () => sendHome('view', 'today', undefined, 'window') },
      ...awayItems(),
      { label: 'Show sticky notes', type: 'checkbox', checked: stickiesTicked(), click: (item) => turnStickies(item.checked) }
    ])
  )
}

/** The menu bar, its items the same as the tray's and the Dock's twins (app-menu.ts); built again when the keys change. */
function appMenu(): void {
  setAppMenu({
    // macOS's About panel shows the app's icon, and Electron does not pass `iconPath` on to it on a Mac (only on Windows
    // and Linux): a run from source would show Electron's atom (the user, 13 Nov: "why isnt this using my logo?"). Put
    // Haligtree's own on just before it opens. A built app's bundle already carries it (build/icon.icns).
    about: () => (wearIcon(), app.showAboutPanel()),
    name: APP_NAME,
    captureKey: chordFor('⌘.'),
    capture: () => void (prompt?.isFocused() || toggleWindow()),
    smallNote: () => smallWindows?.open(null),
    smallKey: chordFor('⌥⌘.'),
    inHome,
    view: (id) => sendHome('view', id, undefined, 'window'),
    importVault: () => void importVault(),
    importFiles: () => void importFiles(),
    lastImport: () => {
      const last = lastImport(database())
      inHome('haligtree:import-done', last ? { ...(last.said as object), undo: true, undone: last.undone ? last.taken : undefined } : { none: true })
    },
    safeKey: chordFor('⌥⌘S'),
    safeMode: () => (toggleSafeMode(), updateTray()),
    readers: readersNow
  })
}

/** Which windows have a PDF or a web page open (lib/menu-readers.ts), by their page's id: the View menu's reader rows act only then. */
const readersIn = new Map<number, { pdf: boolean; web: boolean }>()
function readersNow(): { pdf: boolean; web: boolean } {
  const front = BrowserWindow.getFocusedWindow()
  return {
    pdf: !!(home && !home.isDestroyed() && readersIn.get(home.webContents.id)?.pdf),
    web: !!(front && !front.isDestroyed() && readersIn.get(front.webContents.id)?.web)
  }
}
ipcMain.on('menu:reader', (event, kind: unknown, on: unknown) => {
  if (kind !== 'pdf' && kind !== 'web') return
  const page = event.sender
  if (!readersIn.has(page.id)) {
    readersIn.set(page.id, { pdf: false, web: false })
    // A page loaded again starts with no reader open; a closed one is forgotten.
    page.on('did-navigate', () => void (readersIn.set(page.id, { pdf: false, web: false }), wearReaders(readersNow())))
    page.once('destroyed', () => void (readersIn.delete(page.id), wearReaders(readersNow())))
  }
  readersIn.get(page.id)![kind] = on === true
  wearReaders(readersNow())
})
app.on('browser-window-focus', () => wearReaders(readersNow()))

/**
 * The Dock icon's one number (Mac only: the Dock is Apple's, and Linux has nothing like it): the cards due now, or the
 * tasks due today, or none, as Settings says. The tasks are counted by the main window's page, which holds the rule
 * Today counts by (lib/tasks.ts onTodayIn), and sent here whenever the number changes; the cards are counted here.
 * A count past 9,999 goes short ("12k"). Set only when it differs, and cleared to nothing at zero.
 */
let todayTasks = 0
function wearBadge(due = badge().due): void {
  if (!app.dock || !app.isReady() || !bookOpen()) return
  const choice = dockBadgeIs()
  const count = choice === 'cards' ? due : choice === 'tasks' ? todayTasks : 0
  const text = count > 0 ? brief(count) : ''
  if (app.dock.getBadge() !== text) app.dock.setBadge(text)
}

function updateTray(): void {
  // The Dock's menu says the same as the menu bar's: rebuilt with it.
  updateDock()
  if (!tray || tray.isDestroyed()) return
  const { due, tasks, safe } = badge()
  wearBadge(due)
  // A running session shows how long it has run ("● 11 h 20 min"), so the menu bar says what you are on. Counts past 9,999 go short ("12k").
  const session = activeSession()
  const minutes = session ? Math.floor((Date.now() - new Date(session.startedAt).getTime()) / 60000) : 0
  const goals = openGoals()
  // The menu bar shows one short thing at most, the most pressing: tasks due now.
  // "Sandbox" leads only in the sandbox, so it is never taken for your own notes.
  // Everything else (goals, the session, reviews, the book) is in the menu.
  const title = [SANDBOX ? 'Sandbox' : '', tasks ? `${brief(tasks)} due` : ''].filter(Boolean).join(' · ')
  tray.setTitle(title, { fontType: 'monospacedDigit' })
  const gathering = collecting()
  const wear = gathering ? 'tinted' : 'plain'
  if (wear !== trayWorn) {
    const image = gathering ? trayTinted() : trayPlain
    if (image) (tray.setImage(image), (trayWorn = wear))
  }
  tray.setToolTip(`${SANDBOX ? `${APP_NAME} sandbox` : `${APP_NAME} · ${nameOf(here())}`}${tasks ? ` · ${plural(tasks, 'task')} due now` : ''}${due ? ` · ${due} to review` : ''}${safe ? ' · safe mode on' : ''}`)
  // Tempus: how far through the day, week, month and year, each a drawn bar
  // of one width, so the four line up whatever their words.
  const time = tempus()
  const hidden = safe || gate().held
  const marked = nextMilestones()
  // The nearest three: the rest are a click away in the app.
  const goalItems: Electron.MenuItemConstructorOptions[] = goals.slice(0, 3).map((goal) => {
    const left = daysLeft(goal.goalAt)
    const name = goal.private && hidden ? 'A private goal' : clip(goal.title, 34)
    const when = left < 0 ? 'did you make it?' : left === 0 ? 'today' : `${plural(left, 'day')} left`
    // The goal on its own line and where it stands under it, smaller: a menu
    // taller and narrower, rather than one long line setting its width.
    return { label: name, sublabel: `${when}  ·  ${percent(wayThrough(goal.goalFrom, goal.goalAt))} of the time gone`, click: () => sendHome('goal', goal.id, undefined, 'window') }
  })
  // Each row as one picture the menu's width: the unit at the left, the bar or
  // dots across, the percent at the right edge. Drawn by a page, since the
  // main process cannot set text; until it is, the plain bar stands in.
  // Said as time passing, under a heading of their own, so they are never read as the goal's bars above.
  const rows = (['day', 'week', 'month', 'year'] as const).map((unit) => ({ label: unit === 'day' ? 'Today' : `This ${unit}`, share: Math.round(time[unit] * 100) / 100 }))
  const widest = [...goalItems.flatMap((item) => [item.label ?? '', item.sublabel ?? '']), 'Import from Obsidian or Notion…']
  const tempusKey = JSON.stringify([rows, tempusDots(), widest])
  if (tempusDrawn?.key !== tempusKey) void drawTempus(tempusKey, rows, tempusDots(), widest)
  // What the menu bar used to say beside its counts, each on its own line here.
  const now: Electron.MenuItemConstructorOptions[] = [
    // Until midnight today's gem is a press away, wherever it went.
    ...(!safe && gemToday() ? [{ label: 'Today’s gem', click: () => gemUp(false) }] : []),
    ...(tasks ? [{ label: `${plural(tasks, 'task')} due now`, click: () => sendHome('view', 'today', undefined, 'window') }] : []),
    ...(due ? [{ label: `${num(due)} to review`, click: () => sendHome('view', 'review', undefined, 'window') }] : []),
    ...(session ? [{ label: `Session running, ${howLong(minutes)}`, click: openHome }] : [])
  ]
  const template: Electron.MenuItemConstructorOptions[] = [
      ...(now.length ? [...now, { type: 'separator' } as const] : []),
      ...(goalItems.length ? [{ label: 'Goals', enabled: false }, ...goalItems, { type: 'separator' } as const] : []),
      // The next two marked days, each with its count of days: off in Settings, none.
      ...marked.slice(0, 2).flatMap((one, at) => [
        ...(at === 0 ? [{ label: 'Marked days', enabled: false }] : []),
        { label: `${one.icon ? `${one.icon}  ` : ''}${hidden ? 'A marked day' : clip(one.title, 34)}`, sublabel: `${dayMonth(`${one.day}T12:00`)}  ·  ${daysLeft(one.day) === 0 ? 'today' : `${num(daysLeft(one.day))} ${daysLeft(one.day) === 1 ? 'day' : 'days'} to go`}`, click: () => (daysLeft(one.day) > 0 ? sendHome('view', 'yearpage', undefined, 'window') : sendHome('day', one.day, undefined, 'window')) }
      ]),
      { type: 'separator' },
      // In the sandbox the way out comes first; from your notes, the way in.
      // A reset cannot be undone, so it is asked in the main window, where Start over is held.
      ...(SANDBOX ? [{ label: 'Back to my notes', click: leaveSandbox }, { label: 'Reset the sandbox…', click: () => (openHome(), makeHome().webContents.send('sandbox:ask-reset')) }, { type: 'separator' } as const] : []),
      // A meeting: started here, and while it records, its moment and its end.
      ...(meetingNow() ? [
        { label: meetingState().state === 'saving' ? 'Keeping the recording…' : 'Recording', enabled: false },
        { label: 'Note this moment', accelerator: chordFor('⌃⌥⌘M'), enabled: meetingState().state === 'live', click: () => void startMeeting() },
        { label: 'Stop and keep the recording', enabled: meetingState().state !== 'saving', click: () => void stopMeeting() }
      ] : [{ label: 'Record a call or lecture', accelerator: chordFor('⌃⌥⌘M'), click: () => void startMeeting() }]),
      // Collect what I copy: on, into a new note; while on, how many came in, the note, and the way to stop.
      ...(gathering ? [
        { label: `Collecting · ${plural(gathering.count, 'copy', 'copies')}`, enabled: false },
        { label: `Open ${quoted(gathering.title, 34)}`, click: () => sendHome('capture', gathering.id, undefined, 'window') },
        { label: 'Stop collecting', accelerator: chordFor('⌃⌥⌘C'), click: () => void stopCollect() }
      ] : [{ label: 'Collect what I copy', sublabel: 'Everything you copy goes into a new note, until you stop', accelerator: chordFor('⌃⌥⌘C'), click: () => void startCollect() }]),
      // The main window, as its name says; ⌘. is quick capture, said by its own name as the Dock's menu says it (it read
      // “Open Haligtree” and opened quick capture, the owner, 17 Dec).
      { label: `Open ${APP_NAME}`, click: openHome },
      { label: 'Quick capture', accelerator: chordFor('⌘.'), click: () => toggleWindow() },
      // A note apart from quick capture, as the File menu, the Dock and ⌥⌘. have it.
      { label: 'New note in a small window', accelerator: chordFor('⌥⌘.'), click: () => smallWindows?.open(null) },
      { label: 'Close the day…', click: () => inHome('haligtree:close-day') },
      // How far through the day, week, month and year: a look away, not in the way.
      {
        label: 'Time gone',
        submenu: (['day', 'week', 'month', 'year'] as const).map((unit, at) => {
          const drawn = tempusDrawn?.key === tempusKey ? tempusDrawn.images[at] : null
          // The words drawn in the picture, kept as its tooltip so a probe (and a reader) can find them.
          const words = `${rows[at].label}  ${Math.round(rows[at].share * 100)}% gone`
          return drawn ? { label: '', icon: drawn, enabled: false, toolTip: words } : { label: `${rows[at].label}: ${percent(time[unit])} gone`, icon: tempusBar(time[unit]), enabled: false, toolTip: words }
        })
      },
      // The book open now, ticked, and the way to each of the others.
      {
        label: SANDBOX ? 'Book: Sandbox' : `Book: ${nameOf(here())}`,
        submenu: [
          // Your books in the order every list of them keeps (the open one, then the one you were just in). In the
          // sandbox none of them is open, so none is a ticked choice: plain lines, each a way out to that book.
          ...books().map((book) => (SANDBOX
            ? { label: book.name, click: () => inHome('haligtree:book-switch', book.id) }
            : { label: book.name, type: 'radio' as const, checked: book.current, click: () => void (book.current || inHome('haligtree:book-switch', book.id)) })),
          { type: 'separator' as const },
          { label: 'New book…', enabled: !SANDBOX, click: () => inHome('haligtree:book-new') },
          // The sandbox is someone else's book, never one of yours: its own line, as in the sidebar's menu. In it, the way back is at this menu's top.
          ...(SANDBOX ? [] : [{ label: 'Open the sandbox…', click: () => openSandbox() }, { label: 'Restore from a backup…', click: () => void restore() }])
        ]
      },
      { type: 'separator' },
      { label: 'Safe mode', type: 'checkbox', checked: safe, accelerator: chordFor('⌥⌘S'), click: () => (toggleSafeMode(), updateTray()) },
      // Everything about the stickies, together under one name.
      {
        label: 'Sticky notes',
        submenu: [
          // Away for a meeting or quiet hours: said first, with the way to have them out all the same.
          ...awayItems(),
          // Ticked as they are on the screen; chosen, they come out or go away as the tick now says.
          { label: 'Show sticky notes', type: 'checkbox', checked: stickiesTicked(), accelerator: chordFor('⌃⌥⌘N'), click: (item) => turnStickies(item.checked) },
          { label: 'Bring them here', enabled: !safe && !deskHidden && stickies.size > 0, click: () => gatherStickies() },
          ...(safe ? [] : tuckItems()),
          // What is on the desk, each by name with what it is now: chosen, a pill opens and stays, an open card folds.
          ...(safe ? [] : deskLines()),
          // Only with a sticky out to tidy; the key does nothing then either.
          ...(!safe && stickiesOut() > 0 ? [{ label: 'Tidy them', click: () => void tidyStickies() }] : []),
          ...(canUntidy() ? [{ label: 'Put them back', click: untidyStickies }] : []),
          ...(canPutBack() && takenDown ? [{ label: takenDown.title ? `Put back ${quoted(takenDown.title, 28)}` : 'Put back the sticky', click: putStickyBack }] : [])
        ]
      },
      { type: 'separator' },
      { label: `Quit ${APP_NAME}`, accelerator: 'Command+Q', click: quit }
  ]
  // A test run keeps the menu's words where a probe can read them.
  if (process.env.HALIGTREE_QA_AWAY) (globalThis as { trayTitle?: string }).trayTitle = title
  if (process.env.HALIGTREE_QA_AWAY) (globalThis as { trayMenu?: unknown }).trayMenu = template.flatMap((item) => [item, ...((Array.isArray(item.submenu) ? item.submenu : []) as Electron.MenuItemConstructorOptions[])]).map((item) => ({ type: item.type ?? 'normal', label: item.label ?? '', sublabel: item.sublabel ?? '', toolTip: item.toolTip ?? '', enabled: item.enabled !== false, checked: item.checked === true, drawn: !!item.icon && !item.label }))
  // Told of every change, it builds the menu again only when what it says changed: a hundred moved to the Bin build it once, not a hundred times.
  const shape = JSON.stringify([template, goals.slice(0, 3).map((goal) => goal.id), tempusDrawn?.key === tempusKey], (key, value) => (key === 'icon' ? !!value : value))
  if (shape === trayShape) return
  trayShape = shape
  const menu = Menu.buildFromTemplate(template)
  // And the menu itself, so a probe can choose an item as a click would.
  if (process.env.HALIGTREE_QA_AWAY) (globalThis as { trayBuilt?: unknown }).trayBuilt = menu
  tray.setContextMenu(menu)
}

// Asked once, by the main process as it starts and by each window's preload as it loads.
let twelve: boolean | null = null
const twelveHour = (): boolean => (twelve ??= macTwelveHour())
// What every window knows before it draws (its book, the Mac's clock) rides in its environment: a window's process
// starts with main's, so its preload reads them there. They were asked with calls that wait on main (`sendSync`),
// the book's at every list a page kept: a window stood still for as long as main was busy. The two channels stay
// for a window whose process was somehow started without them. (A test run's quiet is read from its own flags.)
process.env.HALIGTREE_BOOK_HERE = here()
ipcMain.on('clock:twelve', (event) => void (event.returnValue = twelveHour()))
// The main window's press is on a thing a force click opens (over-page.tsx): its force click is kept from Look Up.
ipcMain.on('force:claim', (event, on: boolean) => void (event.sender === home?.webContents && claimForce(!!on)))
ipcMain.on('book:here', (event) => void (event.returnValue = here()))
// The welcome's first sound plays as it arrives, before anything has been clicked (renderer's lib/sound.ts, ambience).
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
app.whenReady().then(() => {
  reached('ready')
  // The hand and the I-beam in quick capture, which has the keys while Haligtree is not the active app (haptic.ts).
  cursorInBackground()
  // Every time Haligtree writes, here and in each window, on the Mac's own clock (12 or 24 hours).
  process.env.HALIGTREE_TWELVE = twelveHour() ? '1' : '0'
  useTwelveHour(twelveHour())
  // The Leaves marks draw on a Noun Project icon used under CC BY 3.0, which asks for this credit.
  // Haligtree's own version and icon, said outright: a dev run is Electron's own app, whose bundle says Electron's
  // (44.3.0). The line goes in the copyright place, which macOS centres under the name; credits are set flush left.
  app.setAboutPanelOptions({
    applicationVersion: app.getVersion(), version: '', iconPath: iconBronze,
    copyright: ANCHOR
  })
  // Haligtree's own menu bar; Edit > Select All asks the page first: a list picks every row (app-menu.ts).
  appMenu()
  // YouTube will not play an embed that comes from no page at all (its
  // "Error 153"), and Haligtree's pages are files. Say where it is shown from.
  session.defaultSession.webRequest.onBeforeSendHeaders({ urls: ['https://www.youtube-nocookie.com/*', 'https://www.youtube.com/embed/*'] }, (details, done) =>
    done({ requestHeaders: { ...details.requestHeaders, Referer: 'https://haligtree.app/' } }))
  letWebPictures(session.defaultSession)
  // YouTube turning the player away (its "unusual traffic" page, or anywhere off YouTube): the block is told, so it
  // says so with a way to watch it on YouTube, rather than showing an empty frame.
  session.defaultSession.webRequest.onBeforeRedirect({ urls: ['https://www.youtube-nocookie.com/embed/*', 'https://www.youtube.com/embed/*'] }, (details) => {
    if (/^https:\/\/(www\.)?(youtube-nocookie\.com|youtube\.com)\//.test(details.redirectURL)) return
    for (const win of BrowserWindow.getAllWindows()) win.webContents.send('video:refused', details.url)
  })
  // The microphone only for a voice note, which asks macOS first (media.ts,
  // `mic:ask`, with the sentence in electron-builder.yml); the camera for a
  // selfie. Only Haligtree's own pages: a web page shown inside never gets either.
  session.defaultSession.setPermissionRequestHandler((wc, permission, allow) =>
    allow(permission !== 'media' || /^(file|http:\/\/localhost)/.test(wc.getURL())))
  registerCaptures()
  reached('book')
  registerImportConversion()
  registerUsage()
  registerHaligtree()
  // Notes imported before front-matter tags stopped coming in twice: tidied as it starts, a no-op once done. After
  // registerHaligtree, which gives a new book's notes their `fields` column: before it, every new book's first start
  // printed "no such column: fields".
  try {
    dropDuplicateTags()
  } catch (error) {
    console.error('Could not tidy imported tags', error)
  }
  // To-dos left in the Inbox as notes of the task kind become the tasks they are: tasks never wait there (haligtree.ts).
  try {
    tasksOutOfInbox()
  } catch (error) {
    console.error('Could not move the Inbox’s tasks to Tasks', error)
  }
  whenIcon(wearIcon)
  registerSessionLog()
  // Time's up and kept going: the active minutes past the end, counted only while the Mac is in use.
  registerOverrun()
  registerFocusStats()
  // Websites blocked while a focus round runs: said under the pill.
  registerSiteBlock({ notify: (notice) => void showNudge(notice) })
  registerSimilar()
  registerOffers()
  registerAway()
  registerReminders()
  registerWrite()
  // Your sun (sun.ts): today's sunrise and sunset for the city picked, or this Mac's time zone's.
  ipcMain.handle('haligtree:sun', () => sunToday(sunPlace()))
  // Private notes behind Touch ID, when Settings says so (private-lock.ts).
  registerPrivateLock()
  // The tasks due today, as the main window counts them, for the Dock's number when it is set to count them.
  ipcMain.handle('haligtree:dock:tasks', (_event, n: unknown) => {
    todayTasks = typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0
    wearBadge()
  })
  app.on('haligtree:dock-badge' as 'ready', () => wearBadge())
  ipcMain.handle('haligtree:sun:places', () => allPlaces().map(({ zone, city }) => ({ zone, city })))
  registerJournal()
  registerPdfHighlights()
  registerReadingShelf()
  registerSandbox()
  atLogin()
  registerHome()
  registerFutureNotes()
  registerSpelling()
  registerNotes({ load, guard, home: (type, id) => sendHome(type, id, undefined, 'window'), homeWindow: () => (home && !home.isDestroyed() ? home : null) })
  smallWindows = registerSmallWindows({ load, guard, keepAside, passThrough, parked: parkedBy })
  smallWindows.restore()
  registerGroups()
  registerSections()
  registerFolders()
  // After Folders: its tasks move into projects once (projects.ts `moveTasksToProjects`).
  registerProjects()
  registerStartFresh()
  registerArchive()
  registerFolderGems()
  registerNoteImports()
  registerPeriods()
  registerReport()
  // Words written, counted as you save, for Stats: once every page's table is there.
  registerWordLog()
  registerSite()
  registerMilestones()
  registerEvents((type, id) => sendHome(type, id, undefined, 'notification'))
  registerReadingQueue()
  registerReadTime()
  registerStatsMore()
  registerPractices()
  // A practice's offer is asked in one place at a time: inside the main window when that is in front, else the corner's
  // card with the other asks. It never starts by itself.
  whenPracticeOffer(offerPractice, offerOver)
  registerIssues()
  registerScenery()
  registerCelebrations()
  registerOnboarding()
  registerUnused()
  registerSmallerPictures()
  registerMedia()
  registerSounds()
  registerPickFiles()
  registerCollect(() => (home && !home.isDestroyed() ? home : null))
  registerTranscribe()
  registerMeeting({
    send: sendMeeting,
    open: () => {
      // One of Haligtree's floating windows at a time: quick capture goes as the recording's card comes (its draft
      // kept), and opens again on its key as ever.
      if (prompt && !prompt.isDestroyed() && prompt.isVisible()) hideWindow(prompt)
      const win = meetingWindow()
      if (win.webContents.isLoading()) win.webContents.once('did-finish-load', () => (sendMeeting(meetingState()), win.showInactive()))
      else win.showInactive()
    },
    close: () => { if (meetingWin && !meetingWin.isDestroyed()) (meetingWin.setClosable(true), meetingWin.close()) },
    openNote: (id) => sendHome('capture', id, undefined, 'window'),
    inFront: homeInFront,
    // Told, not brought forward: the notice waits in the main window for whenever it is next looked at.
    leftChanged: () => void (home && !home.isDestroyed() && home.webContents.send('meeting:left'))
  })
  // The card tucked to a pill and back: its window the card's size, its bottom middle where it was.
  ipcMain.handle('haligtree:meeting:size', (_event, width: unknown, height: unknown) => {
    const win = meetingWin
    if (!win || win.isDestroyed()) return
    const was = win.getBounds()
    meetingSize = { width: Math.round(Number(width)), height: Math.round(Number(height)) }
    win.setBounds({ x: Math.round(was.x + was.width / 2 - meetingSize.width / 2), y: was.y + was.height - meetingSize.height, ...meetingSize })
  })
  registerJobs()
  registerLabels()
  registerLookUp()
  registerDefaultApp()
  registerPdfText()
  registerUnderstand()
  registerStudyAi(aiStudyOn)
  registerLongNames(nameLongOn, aiStudyOn, () => (home && !home.isDestroyed() ? home : null))
  registerServices()
  void registerShare()
  registerIphone()
  registerSpotlight()
  registerDictation()
  registerGlass()
  registerObsidian()
  // A link to a note not here yet, clicked: brought in from its vault if it is there (bringLinked).
  ipcMain.handle('haligtree:vault:bring', (_event, name: unknown, path?: unknown) =>
    typeof name === 'string' && name.trim() && name.length <= 1024 ? bringLinked(name, typeof path === 'string' ? path : undefined) : { found: 'none', vault: false, unread: [] })
  registerPictures()
  registerPictureSight()
  registerContacts()
  registerPermissions()
  registerPeople()
  registerSources()
  registerCite()
  registerDated()
  registerMoods()
  registerDaySky()
  registerFeed()
  registerInsights(aiStudyOn)
  registerDefine()
  registerMacCalendar()
  // Writing's pages become notes, once a book (one-note.ts): every table and column is there, and no window has asked for a note yet.
  oneNoteAtStart()
  // Gems and questions become notes, a gem a note marked to remember, once a book (kept-things.ts): after one kind of note.
  keptThingsAtStart()
  // Questions are their own section, as tasks are: once a book, those kept in Writing or the Inbox are held there (questions-apart.ts).
  questionsApartAtStart()
  // The picks ⌘K remembers of things deleted for good let go, once every table they name is there (picks.ts).
  forgetGonePicks(database())
  // Last, once every table is there: what other books sent this one is taken in.
  registerBooks(backupBase, () => updateTray())
  void tellRestored()
  tellMovedIn()
  const first = fromCli(process.argv)
  if (first) captureText(first)

  /**
   * A file from disk, a range of it answered as a web server would: 206 Partial
   * Content, saying which bytes of how many. Chromium's own file loader sends the
   * bytes asked for but calls them 200 and says no Content-Range, and a video or
   * recording given that cannot seek: asked for 0:30, it starts again at 0.
   */
  const servedFile = async (path: string, request: Request): Promise<Response> => {
    const asked = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '')
    if (!asked || (!asked[1] && !asked[2])) {
      const whole = await net.fetch(pathToFileURL(path).toString())
      const headers = new Headers(whole.headers)
      headers.set('accept-ranges', 'bytes')
      // Open to the app's own pages, so a paused video's frame can be drawn on a canvas and read (Live Text on a film).
      headers.set('access-control-allow-origin', '*')
      return new Response(whole.body, { status: whole.status, headers })
    }
    const { size } = await stat(path)
    // "bytes=-500" is the last 500 bytes; an end past the file is the file's end.
    const start = asked[1] ? Number(asked[1]) : Math.max(0, size - Number(asked[2]))
    const end = asked[1] && asked[2] ? Math.min(Number(asked[2]), size - 1) : size - 1
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } })
    const part = await net.fetch(pathToFileURL(path).toString(), { headers: { range: `bytes=${start}-${end}` } })
    const headers = new Headers(part.headers)
    headers.set('accept-ranges', 'bytes')
    headers.set('content-range', `bytes ${start}-${end}/${size}`)
    headers.set('content-length', String(end - start + 1))
    headers.set('access-control-allow-origin', '*')
    return new Response(part.body, { status: 206, statusText: 'Partial Content', headers })
  }

  // Serve the asset store. The pathname is the only thing trusted: anything
  // with a separator in it is refused, so a crafted src cannot walk the disk.
  // Both names: see registerSchemesAsPrivileged above.
  for (const scheme of ['haligtree', 'mindflow']) protocol.handle(scheme, async (request) => {
    // A standard scheme parses `haligtree://assets/x.png` as host `assets` and
    // path `/x.png`, so the store name is the host, not part of the path.
    const { host, pathname } = new URL(request.url)
    const name = pathname.replace(/^\/+/, '')

    // The drawing editor's hand-drawn fonts, out of the app's own folder (copied beside the pages at build time,
    // electron.vite.config.ts). It reads them with fetch to put them inside a drawing's picture, and a page opened
    // from a file may not fetch a file: it went on to a CDN, which the app's policy refuses. Only a font's own name.
    if (host === 'app') {
      if (!/^fonts\/[A-Za-z]+\/[A-Za-z0-9_-]+\.woff2$/.test(name)) return new Response('not found', { status: 404 })
      try {
        const file = await net.fetch(pathToFileURL(join(__dirname, '../renderer', name)).toString())
        const headers = new Headers(file.headers)
        headers.set('content-type', 'font/woff2')
        headers.set('access-control-allow-origin', '*')
        return new Response(file.body, { status: file.status, statusText: file.statusText, headers })
      } catch {
        return new Response('not found', { status: 404 })
      }
    }

    // Scenery's smaller copies, named the same careful way.
    if (host === 'scenery') {
      if (!/^[a-f0-9]{32}(-s)?\.(jpg|png)$/.test(name)) return new Response('not found', { status: 404 })
      try {
        return await net.fetch(pathToFileURL(join(sceneryDir(), name)).toString())
      } catch {
        return new Response('not found', { status: 404 })
      }
    }

    // Celebrations, read straight from the chosen folder so a GIF keeps moving.
    // Only a name handed out for a file found in that folder is served.
    if (host === 'celebrate') {
      const path = /^[a-f0-9]{32}\.(gif|png|jpe?g|webp|svg|mp4|mov|webm)$/.test(name) ? celebrationFile(name) : null
      if (!path) return new Response('not found', { status: 404 })
      try {
        // An SVG is only ever shown in an <img>, which runs none of its
        // scripts; it is said to be one, and opened on its own it may run
        // nothing and load nothing either.
        if (name.endsWith('.svg')) {
          return new Response(await readFile(path), { headers: { 'content-type': 'image/svg+xml', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:", 'x-content-type-options': 'nosniff' } })
        }
        // A range answered as 206, so a clip can loop and seek.
        const file = await servedFile(path, request)
        // Open to the app's own pages, so a recording can be listened to as it plays (Media's moving waveform reads
        // its loudness through Web Audio, which hears only silence from a file another origin has not opened to it).
        const headers = new Headers(file.headers)
        headers.set('access-control-allow-origin', '*')
        return new Response(file.body, { status: file.status, statusText: file.statusText, headers })
      } catch {
        return new Response('not found', { status: 404 })
      }
    }

    // What study cards are printed with (engraved.ts), each made once and kept: an engraved picture or a deck's crest, and
    // a picture card's own picture with its covers on.
    if (host === 'engraved' || host === 'covered') {
      const asked = new URL(request.url).searchParams
      const file = await (host === 'covered' ? coveredPicture(name, asked.has('shown'), asked.has('large')) : engraving(decodeURIComponent(name), asked.get('as') ?? '', asked.get('ink') ?? 'dark', asked.get('or'))).catch(() => null)
      if (!file) return new Response('not found', { status: 404 })
      const drawn = await servedFile(file, request)
      // Not read again while the app runs: what is kept under an address never changes.
      drawn.headers.set('cache-control', 'max-age=31536000, immutable')
      return drawn
    }

    // Only a bare hash and extension. Anything with a separator in it, or any
    // attempt to walk out of the store, fails this and is refused.
    if (host !== 'assets' || !/^[a-f0-9]{64}\.[a-z0-9]+$/.test(name)) {
      return new Response('not found', { status: 404 })
    }
    try {
      // Awaited inside the try: a missing asset rejects, and letting that
      // escape prints a stack instead of the 404 the line above returns.
      const file = join(assetsDir(), name)
      // Not in this book's store: a picture copied from another book or the sandbox is fetched from there and kept
      // here, so the note keeps it whichever book is open next (assetElsewhere).
      if (!existsSync(file)) {
        const other = assetElsewhere(name)
        if (other) await mkdir(assetsDir(), { recursive: true }).then(() => copyFile(other, file))
      }
      // A small copy asked for (`?w=256`): made once by macOS from the picture and kept beside the store (smallCopy), so
      // a grid of 120px squares never decodes 3,000px screenshots (a picker of them took a second or two to fill), and
      // a picture opened to look at comes at the screen's size (`?w=` its long side), its original only once zoomed into.
      const width = Number(new URL(request.url).searchParams.get('w'))
      if (width && /\.(png|jpe?g|webp|heic|tiff?)$/i.test(name)) {
        const small = await smallCopy(name, width <= 256 ? 256 : width <= 640 ? 640 : width <= 2048 ? 2048 : 4096)
        if (small) {
          // Open to the app's own pages, so a stamp can take its two colours from the picture on it (lib/gem-stamp.ts).
          const copy = await servedFile(small, request)
          copy.headers.set('access-control-allow-origin', '*')
          return copy
        }
      }
      // A scanned book whose pages were read (pdf-text.ts): its copy with the words on it, wherever it opens.
      const read = readCopy(name)
      return await servedFile(read && existsSync(read) ? read : file, request)
    } catch {
      return new Response('not found', { status: 404 })
    }
  })

  // Save bytes dropped or pasted into the editor, and hand back the URL that
  // reads them again.
  ipcMain.on('drawing:open', (event, id: unknown, scene: unknown, name: unknown, picture: unknown) => {
    if (typeof id === 'string') openDrawing(id, scene, event.sender, typeof name === 'string' ? name : '', typeof picture === 'string' && picture.length < 4_000_000 ? picture : undefined)
  })
  /** The note's picture of the drawing, for its window to show while the canvas loads. */
  ipcMain.handle('drawing:picture', (_event, id: unknown) => (typeof id === 'string' ? (drawings.get(id)?.picture ?? null) : null))

  /** What the drawing window asks for once it is ready to be told. */
  ipcMain.handle('drawing:scene', (_event, id: unknown) =>
    typeof id === 'string' ? (drawings.get(id)?.scene ?? null) : null
  )

  /** And what it sends back, which the note writes down. */
  ipcMain.on('drawing:change', (_event, id: unknown, scene: unknown) => {
    if (typeof id !== 'string') return
    const open = drawings.get(id)
    if (!open) return
    open.scene = scene
    if (open.note.isDestroyed()) return void (open.kept = false)
    open.note.send('drawing:changed', id, scene)
    // Taken only if the block is still on the page to write it down.
    open.kept = open.note
      .executeJavaScript(`!!document.querySelector('[data-drawing="' + CSS.escape(${JSON.stringify(id)}) + '"]')`)
      .then((found) => found === true, () => false)
  })

  // The main window's "new" button: the same prompt the key brings up.
  // With words (⌘K's "in quick capture"): the box comes up, never put away,
  // and they are written in it, waiting if the page is not listening yet.
  ipcMain.on('prompt:show', (_event, text?: unknown) => {
    if (typeof text !== 'string' || !text.trim()) return toggleWindow()
    seed = text
    if (!prompt?.isVisible() || !prompt.isFocused()) toggleWindow()
    if (prompt && !prompt.webContents.isLoading()) (prompt.webContents.send('box:seed', text), (seed = null))
  })
  // An undone send: the box back if it had gone, left as it is if it is up.
  ipcMain.on('prompt:reveal', () => void (!(prompt?.isVisible() && prompt.isFocused()) && toggleWindow()))
  // The crash screen's "Show the log": main-errors.log picked out in Finder (main-errors.ts keeps a window's error there,
  // with where it broke), or the log folder when nothing is kept yet. '' when shown, otherwise why not.
  ipcMain.handle('logs:reveal', () => {
    const file = join(app.getPath('logs'), 'main-errors.log')
    return existsSync(file) ? showOutside(file) : openOutside(app.getPath('logs'))
  })
  ipcMain.handle('box:seed', () => {
    const was = seed
    seed = null
    return was
  })
  // ⌘O in the box, after it saved what was open: Little Arc's promote. The
  // box moves a quarter of the way toward the main window and fades as it
  // goes, then the main window opens on the same note. At once with Motion
  // off or Reduce motion on.
  ipcMain.on('box:promote', (event, type: unknown, id: unknown) => {
    const go = (): void => (typeof type === 'string' && typeof id === 'string' ? sendHome(type, id, undefined, 'capture') : openHome())
    const win = prompt
    // From a small window: the note opens in the main window, and the small window closes itself (App.tsx).
    if (!win || win.isDestroyed() || !win.isVisible() || isSmall(BrowserWindow.fromWebContents(event.sender))) return go()
    // With Motion off or Reduce motion on: no glide, but the box still goes.
    if (stillness()) return void (go(), win.isVisible() && hideWindow(win))
    if (pending?.win === win) (arriving?.(), settle())
    const from = win.getBounds()
    const to = makeHome().getBounds()
    const start = Date.now()
    const PROMOTE = 200
    promoting?.()
    // On the shared display-frame clock, in step with every other glide.
    promoting = onFrames(() => {
      if (win.isDestroyed()) return ((promoting = undefined), false)
      const t = Math.min(1, (Date.now() - start) / PROMOTE)
      const k = 1 - (1 - t) ** 3
      // A quarter of the way toward the main window's middle, its size kept: a window changing
      // size lays its page out again each frame, which judders (the same as a note's own window).
      const at = (a: number, b: number): number => Math.round(a + (b - a) * k * 0.25)
      win.setBounds({ x: at(from.x, to.x + (to.width - from.width) / 2), y: at(from.y, to.y + (to.height - from.height) / 2), width: from.width, height: from.height }, false)
      win.setOpacity(1 - k)
      if (t < 1) return true
      promoting = undefined
      // Back to its own place, unseen, so it comes up there next time.
      win.setBounds(from, false)
      // Whatever opening the note does, the box is never left see-through on screen.
      try {
        go()
      } catch (error) {
        console.error('box:promote', error)
      } finally {
        if (win.isVisible()) hideWindow(win)
        win.setOpacity(1)
      }
      return false
    })
  })
  // The welcome about to arrive: its window put in the middle of the screen.
  ipcMain.on('welcome:arrive', (event) => {
    const win = home
    if (win && !win.isDestroyed() && event.sender === win.webContents) void placeForWelcome(welcomePlace(screen.getDisplayMatching(win.getBounds())))
  })
  ipcMain.on('prompt:hide', () => void (prompt?.isVisible() && hideWindow(prompt)))
  // The first-run step and Settings import the way the menu bar does.
  // From the vault picker too: one of the vaults it showed, or null for the folder dialog.
  ipcMain.handle('import:decks', (_event, paths: unknown) =>
    Array.isArray(paths) ? importFiles(paths.filter((path): path is string => typeof path === 'string' && /\.(apkg|colpkg)$/i.test(path))) : undefined)
  // Writing's own drop (folder-view.tsx): Markdown, text and Word files become notes there, by the menu's own import. By
  // path, as Finder gives them; a Markdown or text file with no path (handed over by another app) by its words.
  ipcMain.handle('import:writing', (_event, items: unknown) => {
    const takes = (name: string): boolean => /\.(md|markdown|txt)$/i.test(name) || isWord(name)
    const files = (Array.isArray(items) ? items : []).flatMap((one): ImportFile[] => {
      const { path, name, text } = (one ?? {}) as { path?: unknown; name?: unknown; text?: unknown }
      if (typeof path === 'string' && path && takes(path)) return [path]
      return typeof name === 'string' && typeof text === 'string' && /\.(md|markdown|txt)$/i.test(name) ? [{ name, text }] : []
    })
    return files.length ? importFiles(files) : undefined
  })
  ipcMain.handle('import:run', async (_event, what: unknown, from?: unknown, whole?: unknown) => {
    if (what === 'apple-notes') return inHome('haligtree:import-folders', { from: 'Apple Notes' })
    if (what !== 'vault') return importFiles()
    if (from === null) return importVault(undefined, null)
    if (typeof from === 'string') return (await isVault(from)) ? importVault(undefined, from, whole === true) : undefined
    return importVault()
  })
  // Apple Notes and a vault's folders: asked for, chosen in the main window's sheet, brought in, or stopped.
  // “Stop” while Notes is asked (main/jobs.ts): the helper ends, and nothing was read.
  ipcMain.handle('haligtree:notes-import:folders', () => {
    const signal = begin('notes-folders')
    return notesReader().folders(signal).finally(() => endJob('notes-folders', signal))
  })
  ipcMain.handle('haligtree:notes-import:run', (_event, from: unknown, folders: unknown, root: unknown) =>
    void importFolders(from === 'Obsidian' ? 'Obsidian' : 'Apple Notes', Array.isArray(folders) ? (folders as NotesFolder[]) : [], typeof root === 'string' ? root : undefined))
  ipcMain.handle('haligtree:notes-import:stop', () => void stopping?.abort())
  // “Go on”: the import just stopped, carried on from where it was; its ticket ends as one.
  ipcMain.handle('haligtree:notes-import:go-on', () => {
    const more = goOn
    goOn = null
    void more?.()
  })
  ipcMain.handle('haligtree:notes-import:privacy', () => void shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Automation'))
  ipcMain.handle('backup:restore', () => restore())
  ipcMain.on('appearance', (_event, mode: string, solid: unknown) => ((worn = { mode, solid: solid === true }), wear()))
  // The box's backing, as its theme says. A solid theme (Paper, Light,
  // Midnight) paints the page fully, so the frosting under it only ever showed
  // where the page had not painted yet: the strip a growing window uncovers
  // for a frame, grey under a paper page. There the window's own colour is the
  // theme's instead, so a new edge is the page's colour from its first frame.
  // A see-through theme keeps the frosting, which is its look.
  registerPageColour()
  const surfaces = new WeakMap<BrowserWindow, string | null>()
  ipcMain.on('window:surface', (event, color: unknown) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    // Drawn as a card in clear room (overhang): the card paints its own surface, and the window stays see-through
    // round it whatever the theme; a backing colour or frost here filled the room too.
    if (!win || win !== prompt || win.isDestroyed() || rooms.has(win)) return
    const next = typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? color : null
    if (surfaces.has(win) && surfaces.get(win) === next) return
    surfaces.set(win, next)
    if (next) {
      win.setVibrancy(null)
      win.setBackgroundColor(next)
    } else {
      win.setBackgroundColor('#00000000')
      win.setVibrancy('under-window')
    }
  })
  // The prompt sends you to one thing in the main window: a task's notes and
  // sessions live there. Kept until the window asks, in case it is still
  // starting; sent at once if it is already up.
  // Asked from another window: quick capture, a sticky or a note's own window; with no window at all, a notification.
  // The main window's own asks say for themselves how they were found.
  ipcMain.on('home:open', (event, type: string, id: string, heading?: string) => {
    const from = (event as { sender?: Electron.WebContents } | undefined)?.sender
    const via: Via | undefined = !from ? 'notification' : from === prompt?.webContents ? 'capture' : from === home?.webContents ? undefined : 'window'
    sendHome(type, id, heading, via)
  })
  // A notice quick capture could not show as it went, said in the main window instead, without bringing it forward.
  ipcMain.on('say:home', (_event, said: unknown) => void (home && !home.isDestroyed() && home.webContents.send('say', said)))
  ipcMain.handle('home:sent', (event) => {
    homeAsked = true
    const was = sentTo
    if (was && sentVia) event.sender.send('usage:via', sentVia)
    sentTo = null
    sentVia = null
    return was
  })

  // Put the window away without closing it, so it comes back as it was.
  ipcMain.on('window:hide', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win) hideWindow(win)
  })

  // ⌃⌘C: the box glides to the middle of the screen it is on (at once with
  // Motion off), where it then stays as if dragged there.
  // Quick capture's grabber (App.tsx, data-grabber): held, the box follows the pointer from where it was picked up,
  // a move like any other (it stops a size glide, and where it is let go is where it opens next); let go, it stays.
  // From its first move, Raycast's three grey dashed guides mark its home (boxHome), down its left and right edges and
  // across its top, and stay there until it is let go; carried near its home, it is drawn onto it with one haptic
  // tick; taken on past it, it follows again.
  // The page says where the pointer is on the screen (window:carry, once a frame while held): main never asks the
  // screen on a timer, so the box moves on the page's own frames, only when the pointer does.
  let boxHold: { win: BrowserWindow; from: Electron.Rectangle; start: Point; drag: ReturnType<typeof dragGuides> } | null = null
  const boxCarry: Carry = {
    grab: (start) => {
      const win = prompt
      if (!win || win.isDestroyed()) return
      const from = win.getBounds()
      boxHold = { win, from, start, drag: dragGuides((card) => [boxHome(card)]) }
      boxHold.drag.from(from)
    },
    carry: (now) => {
      if (!boxHold || boxHold.win.isDestroyed()) return void (boxHold = null)
      const { win, from, start, drag } = boxHold
      const at = win.getBounds()
      const lined = drag.to({ ...at, x: from.x + now.x - start.x, y: from.y + now.y - start.y })
      // Carried up to a screen's top, it stops with its controls' row under the menu bar, as the Mac stops a window
      // there; at an edge with another screen above, it goes on to that one (and is set down below its bar, letGo).
      const card = { ...at, x: lined.x, y: lined.y }
      const { bounds, workArea } = screen.getDisplayMatching(card)
      const roof = screen.getAllDisplays().some((one) => one.bounds.y + one.bounds.height === bounds.y && one.bounds.x < card.x + card.width && one.bounds.x + one.bounds.width > card.x)
      const y = roof ? lined.y : Math.max(lined.y, workArea.y + BOX_ABOVE)
      if (at.x !== lined.x || at.y !== y) win.setPosition(lined.x, y)
    },
    letGo: () => {
      const win = boxHold?.win
      boxHold = null
      hideGuides()
      // Let go with its controls' row under a menu bar (carried across from the screen below): it glides down clear of it.
      if (!win || win.isDestroyed()) return
      const at = win.getBounds()
      const y = screen.getDisplayMatching(at).workArea.y + BOX_ABOVE
      if (at.y < y) glideTo(win, { x: at.x, y }, () => undefined)
    }
  }
  const carrierOf = (event: Electron.IpcMainEvent): Carry | null => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win === notch && timerLifted) return focusPill && !focusPill.isDestroyed() ? handDrags.get(focusPill) ?? null : null
    return !win ? null : (handDrags.get(win) ?? (win === prompt ? boxCarry : null))
  }
  ipcMain.on('window:grab', (event, x: unknown, y: unknown) => {
    const at = pointFrom(x, y)
    if (at) carrierOf(event)?.grab(at)
  })
  ipcMain.on('window:carry', (event, x: unknown, y: unknown) => {
    const at = pointFrom(x, y)
    if (at) carrierOf(event)?.carry(at)
  })
  ipcMain.on('window:let-go', (event) => carrierOf(event)?.letGo())
  // Double-clicked: back to its home, where its guides show it (boxHome).
  ipcMain.on('window:home', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win || win !== prompt || win.isFullScreen()) return
    const home = boxHome(boundsOf(win))
    anchor = null
    win.setPosition(home.x, home.y)
  })
  ipcMain.on('window:centre', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win || win !== prompt || win.isFullScreen()) return
    const bounds = boundsOf(win)
    const { x, y } = opensAt('centre', screen.getDisplayMatching(bounds).workArea, bounds.width, bounds.height)
    const next = boxOnScreen({ ...bounds, x, y })
    anchor = { y, became: next.y }
    panelFrom = null
    lastBounds = next
    void reshape(win, next)
  })

  // The side panel, asked for. Centred (the default in Settings), the box grows
  // about its middle, so it stays centred where it was; otherwise it grows to
  // the right and the writing stays exactly where the eye is. Either way the
  // screen's edge pushes it back on, and closing puts it back exactly where it
  // was before, unless it was moved in between.
  // Its new place is inside the window it already has (`within`): main moves
  // nothing on screen, and the page draws the change of shape itself, on one
  // curve (lib/box-morph.ts), from the room it is given back.
  ipcMain.handle('window:panel', async (event, open: unknown) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win || !rooms.has(win)) return null
    panelOpen = Boolean(open)
    const bounds = boundsOf(win)
    const width = boxWidth()
    // Wide already: only the height may be owed (the box opened short).
    if (width === bounds.width) return (await refit(win), within(win))
    const back = !open && panelFrom && panelFrom.became === bounds.x ? panelFrom.x : undefined
    const x = back ?? panelX(bounds, width)
    const next = anchored(win, x, width, boxHeight())
    panelFrom = open ? { x: bounds.x, became: next.x } : null
    // Changed while away (a look at a list folded back as it was put away, or Settings): the place it opens at next is
    // the box's new one, never the wide box's left edge with the narrow box's width.
    if (win === prompt && !win.isVisible() && lastBounds) (lastBounds = { ...lastBounds, x: next.x, y: next.y, width: next.width, height: next.height }, keepPlace(lastBounds))
    return within(win, next)
  })

  // Seen by screen recorders and shares, or kept out of them (the default).
  ipcMain.on('focus:show', (_event, on: unknown) => showFocus(Boolean(on)))
  // Where the pill sits, asked by the pill as it starts and as the setting
  // changes: put there, and told how tall the notch is (0 for none).
  ipcMain.handle('focus:place', () => placeFocus())
  // The pill's gleam rests while nobody is at the computer.
  ipcMain.handle('idle:seconds', () => powerMonitor.getSystemIdleTime())
  // The Mac asleep in a session: Settings (“When the Mac sleeps”) says whether
  // it runs on, is abandoned, or is finished at the moment it slept; the pill
  // says which once it wakes. A nap under a minute (the lid closed by
  // mistake) changes nothing.
  let sleptAt: number | null = null
  // The lid closed or the Mac asleep mid-meeting: stopped cleanly, what was recorded kept.
  powerMonitor.on('suspend', () => void ((sleptAt = Date.now()), stopMeeting()))
  // Woken, or a screen added, taken away or changed: the pill is put back
  // where it sits (beside the notch, never under it) and told so, so it
  // measures the notch again and lays itself out afresh. After a sleep the
  // screens are set up again, and a pill left where it was worked out before
  // could end up under the notch, its time and tips out of sight.
  const replace = (): void => {
    if (!focusPill || focusPill.isDestroyed()) return
    placeFocus()
    tellPlaced('again')
  }
  let replaced: ReturnType<typeof setTimeout> | undefined
  // The Mac settles its screens over a moment after waking: once now, and once that is done.
  const replaceSoon = (): void => (replace(), clearTimeout(replaced), void (replaced = setTimeout(replace, 1500)))
  screen.on('display-added', replaceSoon)
  screen.on('display-removed', replaceSoon)
  screen.on('display-metrics-changed', replaceSoon)
  // The notch keeps its place on whatever screens there are now.
  screen.on('display-removed', () => placeNotch())
  screen.on('display-metrics-changed', () => placeNotch())
  powerMonitor.on('unlock-screen', replaceSoon)
  powerMonitor.on('resume', () => {
    replaceSoon()
    const at = sleptAt
    sleptAt = null
    if (at === null || Date.now() - at < 60_000) return
    const ended = sleptThrough(at, sleepChoice())
    const said = ended.find((one) => !one.timer) ?? ended[0]
    if (said) timerPage()?.webContents.send('focus:slept', said)
  })
  // The pill's right-click: the app's own menu, holding only what the card itself has no button for. Nothing opens
  // where there is nothing to say (a plain timer on a Mac without a notch).
  ipcMain.handle('focus:menu', async (event, x: unknown, y: unknown, finish: unknown, endBreak: unknown) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return null
    let picked: 'finish' | 'end' | TimerWhere | null = null
    const lines: PopupLine[] = [
      ...(finish || endBreak ? [{ island: 'This session', rows: [
        ...(finish ? [{ label: 'Finish it and its task', run: () => (picked = 'finish') }] : []),
        ...(endBreak ? [{ label: 'End the break', run: () => (picked = 'end') }] : [])
      ] }] : []),
      // Dragged there too.
      { island: 'Where it sits', rows: [
        ...(notchScreen() ? [{ label: 'In the notch', on: timerWhere === 'notch', run: () => (picked = 'notch') }] : []),
        { label: 'On the strip at the edge', on: timerWhere === 'strip', run: () => (picked = 'strip') },
        { label: 'Floating free', on: timerWhere === 'free', run: () => (picked = 'free') }
      ] },
      // Stepped aside for the pointer: sent back where it was by a press (it is back by itself at the next session).
      ...(pillHome && timerWhere === 'free' ? [{ label: 'Back to its place', run: () => pillGoesHome(true) }] : [])
    ]
    if (!lines.length) return null
    const at = win.getBounds()
    const path = await popupMenu(win, { x: at.x + (Number(x) || 0), y: at.y + (Number(y) || 0) }, lines, load)
    if (path) lineAt(lines, path)?.()
    return picked
  })
  // The pill opening into the island: its window grows down first, from
  // the top it hangs from, and goes back once the pill has closed again.
  // The pill naming a session left running in another book: clicked, back to that book, by the main window's own switch.
  // Whether the pointer is over the pill's window now, asked once as its right-click menu is put away: the page
  // heard nothing while the Mac's menu was over it (focus-pill.tsx hears the rest from its own pointer events).
  ipcMain.handle('focus:pointer', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win || (win !== focusPill && win !== notch) || !win.isVisible()) return true
    // Test runs park the pill off screen, where the pointer never is: the probe's own moves say where it is.
    if (process.env.HALIGTREE_QA_AWAY) return false
    const at = screen.getCursorScreenPoint()
    const { x, y, width, height } = win.getBounds()
    return at.x >= x && at.x < x + width && at.y >= y && at.y < y + height
  })
  ipcMain.handle('focus:size', (event, height: unknown) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win || win !== focusPill) return false
    const bounds = win.getBounds()
    const next = Math.round(Math.max(PILL_REST, Math.min(640, Number(height) || PILL_REST)))
    // Opened where the screen's bottom would cut it (put at the bottom right by hand, 17 Nov: its lower half went off
    // the screen): it rises as far as it must to show whole, and comes back to its place as it shuts. It glides there,
    // never jumps (26 Nov: "the position of the pill jumps as i move my cursor about"): the window takes its new height
    // where it is, then glides up or down, whole. Mid-glide, where it is going counts as where it is.
    const at = pillGliding && pillSizedTo !== null ? pillSizedTo : bounds.y
    const { workArea } = screen.getDisplayMatching({ ...bounds, y: at })
    const home = pillRaisedFrom ?? at
    const onScreen = home >= workArea.y && home < workArea.y + workArea.height
    const y = next > PILL_OPEN && onScreen ? Math.max(workArea.y, Math.min(home, workArea.y + workArea.height - next)) : home
    pillRaisedFrom = y !== home ? home : null
    if (next !== bounds.height) win.setBounds({ ...bounds, height: next })
    if (y !== at) {
      pillGliding?.()
      pillSizedTo = y
      pillGliding = glideTo(win, { x: bounds.x, y }, () => void ((pillGliding = null), (pillSizedTo = null)))
      if (!pillGliding) pillSizedTo = null
    }
    // Back at rest with the pointer already lying beside it (it opens for a moment as a session begins, and whenever
    // it is pointed at): it steps aside now, as it would have had it been at rest when the pointer stopped.
    if (bounds.height > PILL_OPEN && next <= PILL_OPEN && rested >= REST_MS && stepsAside()) pillStepsAside(screen.getCursorScreenPoint())
    return true
  })
  // A screenshot for the session's log: the screen the pill is on, without
  // the pill or Haligtree's other floating windows (shootScreen). It needs Screen Recording;
  // refused or never granted, the pill says so and offers paste or drop instead.
  ipcMain.handle('focus:shot', async (event) => {
    const shot = await shootScreen(displayOf(BrowserWindow.fromWebContents(event.sender)))
    if ('denied' in shot) return shot
    const url = await storeImage('image/png', new Uint8Array(shot.png), undefined, true)
    return url ? { url } : null
  })
  // The same for quick capture's note: the screen the box is on, and the app
  // in front there, for its caption.
  ipcMain.handle('shots:screen', async (event, area?: unknown) => {
    const box = BrowserWindow.fromWebContents(event.sender)
    // The crosshair takes the keys from the box: that is not a click away, so it stays open (like a dialog).
    if (area === true) dialogs += 1
    // A resize glide under way lands first, or it keeps pulling the box back while it tucks away.
    if (area === true && pending?.win === box) (arriving?.(), settle())
    const shot = await (area === true ? shootArea(box) : unseen(box, () => shootScreen(displayOf(box), box))).finally(() => {
      if (area !== true) return
      dialogs -= 1
      if (box && box === prompt && !box.isDestroyed()) void refit(box)
    })
    if ('denied' in shot || 'cancelled' in shot) return shot
    const url = await storeImage('image/png', new Uint8Array(shot.png), undefined, true)
    return url ? { url, app: shot.app } : null
  })
  /**
   * ⇧⌘. from anywhere: pick an area of the screen at once, then quick capture
   * comes up with the picture in, under the first line, and the caret there. Esc in
   * the pick is nothing saved and no box. Refused Screen Recording, the box
   * comes up and says so.
   */
  let picking = false
  async function areaIntoBox(): Promise<void> {
    if (picking) return
    picking = true
    if (!prompt) createWindow()
    const box = prompt && prompt.isVisible() ? prompt : null
    dialogs += 1
    try {
      const shot = await shootArea(box)
      if ('cancelled' in shot) return
      const sent = 'denied' in shot ? shot : await storeImage('image/png', new Uint8Array(shot.png), undefined, true).then((url) => (url ? { url, app: shot.app } : null))
      if (!sent) return
      shotWaiting = sent
      if (!prompt?.isVisible() || !prompt.isFocused()) toggleWindow()
      if (prompt && !prompt.webContents.isLoading()) (prompt.webContents.send('box:picture', sent), (shotWaiting = null))
    } finally {
      dialogs -= 1
      picking = false
    }
  }
  // For the probes, which cannot press a key the whole Mac hears.
  if (process.env.HALIGTREE_QA_AWAY) (globalThis as { areaIntoBox?: () => Promise<void> }).areaIntoBox = areaIntoBox
  let shotWaiting: { url: string; app: string } | { denied: true; asked: boolean } | null = null
  // A picture taken before the box's page could listen: handed over once it asks.
  ipcMain.handle('box:picture', () => {
    const was = shotWaiting
    shotWaiting = null
    return was
  })
  // The camera, for a selfie in a session's log: asked for before its first use.
  ipcMain.handle('shots:camera', () => cameraAccess())
  // The main window's page has drawn itself: it may be shown now (whenHomeDrawn).
  ipcMain.on('home:drawn', (event) => {
    if (!home || event.sender !== home.webContents || homeDrawn) return
    homeDrawn = true
    reached('drawn')
    for (const go of drawnWaits.splice(0)) go()
  })
  ipcMain.handle('aerospace:here', () => !!AEROSPACE)
  // Whether the asking window is on screen: the sandbox's blade waits for it before its sound.
  ipcMain.handle('window:is-shown', (event) => !!BrowserWindow.fromWebContents(event.sender)?.isVisible())
  ipcMain.on('shots:privacy', (_event, what: unknown) => void privacySettings(what === 'camera' ? 'camera' : 'screen'))
  // Whether the screen can be seen now, asked again whenever a notice about it is in view and its window comes to the front.
  noteScreenAtStart()
  ipcMain.handle('shots:access', () => screenAccess())
  // Started again so a permission turned on since is live: the same book, sandbox or not.
  ipcMain.on('app:restart', () => (SANDBOX ? relaunch('sandbox') : restartNow()))
  // The end of a session or timer, said around the edge of the screen.
  ipcMain.on('glow', (_event, tone: unknown) => showGlow(tone === 'cancel' ? 'cancel' : 'done'))
  powerMonitor.on('lock-screen', () => void (screenLocked = true))
  powerMonitor.on('unlock-screen', () => void (screenLocked = false))
  // The nudge card: what it was told before it could listen, its height as its cards change, and gone once empty.
  whenNudge(showNudge)
  ipcMain.handle('nudge:waiting', (event) => nudgeHeld(event.sender)?.waiting.splice(0) ?? [])
  // A practice's card has left the corner (answered, or let go after its two minutes): the main window's “Now” card has it from here.
  ipcMain.on('nudge:practice-gone', (_event, id: unknown) => void (cornerOffer?.id === id && cornerHolds(null)))
  ipcMain.handle('practice:corner', () => cornerOffer?.id ?? null)
  ipcMain.on('nudge:size', (event, height: unknown) => {
    const win = nudgeHeld(event.sender)?.win
    if (!win) return
    const area = screen.getDisplayMatching(win.getBounds()).workArea
    const next = Math.round(Math.max(0, Math.min(area.height - 16, Number(height) || 0)))
    // "Empty" said before the page had the card just sent is old news: its last card slid away as the new one was on
    // its way (late on a locked Mac, where the page draws no frames and its slide ends late). Taken as said, it hid the
    // window with the new card in it, and that card was never seen. The page says its new height once the card is in.
    if (!next && nudgeSent.has(win)) return
    if (next) nudgeSent.delete(win)
    nudgeTall.set(win, next)
    if (!next) nudgeKinds.delete(win)
    if (!next) return void win.hide()
    const bounds = win.getBounds()
    if (nudgeWins.get('corner')?.win !== win) return void win.setBounds(pillCardAt(next, screen.getDisplayMatching(bounds).workArea))
    // The corner's cards keep their corner as they come and go: down from a top corner, up from a bottom one.
    cardGliding?.()
    cardGliding = null
    win.setBounds(cardAt(cardCorner, next, screen.getDisplayMatching(bounds).workArea))
  })
  // An answer that can be taken back on something floating on its own (a nudge card's Done, the pill's
  // "Session abandoned"): ⌘Z in the main window takes it back too, since those windows rarely have the keys.
  // The newest one is the one taken back; words of '' let it go.
  ipcMain.on('float:undoable', (event, words: unknown) => {
    const said = typeof words === 'string' ? words : ''
    if (!said && floatUndoFrom !== event.sender) return
    floatUndoFrom = said ? event.sender : null
    if (home && !home.isDestroyed() && event.sender !== home.webContents) home.webContents.send('float:undoable', said)
  })
  ipcMain.on('float:undo', () => {
    const from = floatUndoFrom
    floatUndoFrom = null
    if (from && !from.isDestroyed()) from.send('float:undo')
  })
  // A session ended while away, said by the pill when the pill itself is not on screen (the time kept in the note).
  ipcMain.on('nudge:show', (_event, nudge: Nudge) => nudge && typeof nudge === 'object' && showNudge(nudge))
  // A digest opened or closed in the main window: the corner's cards wait while it is read, then come back.
  ipcMain.on('wrap:reading', (_event, on: unknown) => {
    if (on === true && !reading) {
      reading = { cards: [], hid: [...nudgeWins.values()].map((one) => one.win).filter((win) => !win.isDestroyed() && win.isVisible()) }
      for (const win of reading.hid) win.hide()
    } else if (on !== true && reading) {
      const was = reading
      reading = null
      for (const win of was.hid) if (!win.isDestroyed()) win.showInactive()
      for (const card of was.cards) showNudge(card)
      gemComes()
    }
  })
  ipcMain.handle('glow:waiting', () => {
    const was = glowWaiting
    glowWaiting = null
    return was
  })
  // A note stuck to the desktop, or taken down.
  // Every glide paced on the screen's own frames, 60 or 120 a second as it runs.
  paceBy(() => 1000 / Math.max(30, Math.min(240, screen.getPrimaryDisplay().displayFrequency || 60)))
  ipcMain.on('stickies:gather', () => gatherStickies())
  // Taken down from its own X or ⌘W: it peels off, and the window you can see
  // says so with the way back; the menu bar keeps "Put back" a little longer.
  ipcMain.on('sticky:takedown', (event, title: unknown) => {
    takeDownSticky(cardAsking(event.sender)?.win ?? null, String(title ?? ''))
  })
  ipcMain.on('sticky:putback', () => putStickyBack())
  // A sticky's page asks its paper's colour as it starts (a reload keeps it too).
  ipcMain.handle('sticky:tint', (event) => tintOf(keyOfSticky(BrowserWindow.fromWebContents(event.sender)) ?? 'goal:'))
  // A swatch on the note's own foot (sticky-note.tsx StickyFoot): the same colour its right-click menu gives.
  ipcMain.on('sticky:tint:set', (event, tint: unknown) => {
    const key = keyOfSticky(BrowserWindow.fromWebContents(event.sender))
    if (key && typeof tint === 'string' && STICKY_TINTS.some(([one]) => one === tint)) tintSticky(key, tint)
  })
  // A task's right-click menu is taller and wider than a sticky's small window, so it opens in the menu
  // window over it (popup-menu.ts), at the point right-clicked; the place of the line chosen goes back to the page.
  // A heading (a task's When, Do, Elsewhere) goes through as one: made a line, it was a blank row you could pick.
  type Line = { label?: string; keys?: string; danger?: boolean; separator?: boolean; heading?: string; submenu?: Line[] }
  ipcMain.handle('sticky:menu', (event, items: unknown, at: unknown) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win || !Array.isArray(items)) return null
    const lines = (list: Line[]): PopupLine[] => list.map((one) => (one.separator ? { separator: true } : typeof one.heading === 'string' ? { heading: one.heading } : { label: String(one.label ?? ''), keys: typeof one.keys === 'string' ? one.keys : undefined, danger: one.danger === true, submenu: Array.isArray(one.submenu) ? lines(one.submenu) : undefined }))
    const point = at && typeof at === 'object' && 'x' in at && 'y' in at ? { x: win.getBounds().x + Number(at.x), y: win.getBounds().y + Number(at.y) } : screen.getCursorScreenPoint()
    return popupMenu(win, point, lines(items as Line[]), load)
  })
  // "Open it": the note opens in the main window, its page growing out of where
  // the sticky is (grow.ts). With ⌥ held, the sticky comes down as it does.
  ipcMain.on('sticky:open', (event, tier: unknown, id: unknown, title: unknown, alt: unknown) => {
    const card = cardAsking(event.sender)
    if (!card || typeof tier !== 'string' || typeof id !== 'string') return
    const { key, win } = card
    const from = cardOf(win.getBounds(), insetOf(key))
    sendHome(tier, id, undefined, 'window')
    // Out of the strip it only opens, as a goal's does: its own window is put away somewhere else.
    if (!peeking.has(key)) growFrom(home, from, { title: String(title ?? ''), tint: tintOf(key) ?? undefined, round: 8 })
    if (alt) takeDownSticky(win, String(title ?? ''))
  })
  ipcMain.on('stickies:tidy', (event) => void tidyStickies(event.sender))
  registerPopupMenu(stillness)
  ipcMain.handle('stickies:out', () => stickiesOut())
  ipcMain.on('stickies:untidy', () => untidyStickies())
  ipcMain.on('sticky', (_event, type: unknown, id: unknown, on: unknown) => {
    if (typeof type !== 'string' || typeof id !== 'string') return
    const key = `${type}:${id}`
    // Stuck by hand in a meeting or quiet hours: this one was asked for, so it shows.
    if (on) byHand(key)
    // Stuck by hand from a page, the person asked to see it: it comes open (a Today or goal card that comes out by
    // itself starts as a pill), and one that is a pill already opens where it stands, pinned.
    if (on && !stickies.has(key)) handStuck.add(key)
    stick(type, id, Boolean(on))
    handStuck.delete(key)
    const made = stickies.get(key)
    if (on && made && peeking.has(key)) pinCard(key, made)
    // A goal's own card stuck by hand is kept as asked for, so the look at the goals leaves it up (beacons).
    const one = on && type === 'goal' ? stuckAs(`${type}:${id}`) : undefined
    if (one && !one.asked) ((one.asked = true), keepStuck())
  })
  // Beacons once the stickies are back, then as goals change, and at their moments.
  registerFrost()
  void restoreStickies().then(beacons)
  whenGoals(() => (beacons(), updateTray()))
  // The bubble comes or goes with Settings' "Session timer shows in".
  whenFocusShows(() => {
    const was = timerWhere
    if (focusWanted) showFocus(true)
    else placeFocus()
    // Sent somewhere else: it fades in at its new place, never a jump (the strip makes its room, notch.tsx).
    if (was !== timerWhere && timerWhere !== 'strip' && pillUp()) fadeInPlace(focusPill)
    tellPlaced()
  })
  powerMonitor.on('unlock-screen', () => (beaconMoment('wake'), gemOpened()))
  powerMonitor.on('resume', () => (beaconMoment('wake'), gemOpened()))
  // The app started: the gem comes once the main window has, if it is on its way.
  afterHome(gemOpened)
  // Quiet hours start and end by the clock.
  setInterval(applyDesk, 30_000)
  // Three hours since the last, and you at a pause: still at the Mac (touched in the last two minutes) but not in the
  // middle of something (nothing typed or moved for ten seconds). A card never slides out under a sentence being
  // typed (the desk's second stage, 12 Nov: "only about 60% happy"). The Mac keeps the idle time; reading it is free.
  setInterval(() => {
    const idle = powerMonitor.getSystemIdleTime()
    if (idle >= 10 && idle < 120 && Date.now() - lastAppear >= 3 * 3600_000) beaconMoment('active')
  }, 60_000)
  // A meeting or quiet hours: the desk steps away, and comes back as it was (applyDesk). Each signal is an event:
  // the Mac's own (a camera or microphone in use, the screen mirrored), the Calendar's, the recorder's (sendMeeting).
  whenMeeting(applyDesk)
  // No recording is offered or started when a call begins: recording is on demand only (the owner, 2 Dec, "too hit or miss,
  // if i want it it'll be on demand").
  whenStepAway(applyDesk)
  watchMac()
  const lookAtEvents = followEvents(peopleNow)
  whenEvents(lookAtEvents)
  lookAtEvents()
  applyDesk()
  ipcMain.handle('desk:away', () => deskSaid())
  ipcMain.on('desk:anyway', (_event, on: unknown) => showAnyway(on !== false))
  ipcMain.on('desk:writing', (event, on: unknown) => {
    const page = event.sender
    const { id } = page
    // A window closed, reloaded or crashed while writing alone never says it stopped: watched for that once per window.
    if (!writingWatched.has(page)) {
      writingWatched.add(page)
      const gone = (): void => deskWriting(id, false)
      page.once('destroyed', gone)
      page.on('did-navigate', gone)
      page.on('render-process-gone', gone)
    }
    deskWriting(id, on === true)
  })
  // Pointed at, a goal's card stays; let go, one out now and then tucks a minute later. A pill pointed at opens.
  ipcMain.on('beacon:hold', (event, on: unknown) => {
    const key = keyOfSticky(BrowserWindow.fromWebContents(event.sender))
    if (!key) return
    const win = stickies.get(key)
    // A pill only opens by a click (sticky:pin): pointed at, it stays a pill. Held here, the next look at the desk
    // (applyStickies, every half minute by the clock's rules) opened it on its own (25 Nov: "turns into pill then
    // expands on its own again").
    if (on) return void (win && !peeking.has(key) && beaconHeld.add(key))
    beaconHeld.delete(key)
    if (beaconModes.get(key) === 'sometimes') tuckLater(key)
  })
  // Shown again, every sticky comes back, those put away on their own too. A quiet
  // sound whichever way it went, from the window in front if it is Haligtree's, else the box: never a sticky being hidden.
  let stickiesShown = stickyPrefs().shown
  whenStickies(() => {
    wear()
    const { shown } = stickyPrefs()
    if (shown && stuck.some((one) => one.hidden)) stuck.forEach((one) => delete one.hidden), keepStuck()
    const front = BrowserWindow.getFocusedWindow()
    const voice = front && ![...stickies.values()].includes(front) ? front : prompt
    if (shown !== stickiesShown && voice && !voice.isDestroyed()) voice.webContents.send('stickies:shown', shown)
    stickiesShown = shown
    applyStickies()
    updateTray()
  })
  // “Bring it back”, from the nudge card: the sticky just taken down, or all of them hidden.
  ipcMain.on('sticky:unhide', (_event, key: unknown) => void (key === 'all' ? showStickies(true) : putStickyBack()))
  // Its corner grip: the window is not resizable (see stick), so the size is set
  // here, once a frame at most (the page sends no more). Pulled past its least or
  // most, it gives up to 6 points, as a rubber band would, and springs back to
  // the limit when let go (`done`).
  ipcMain.on('sticky:resize', (event, width: unknown, height: unknown, done: unknown) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const key = keyOfSticky(win)
    if (!win || !key || typeof width !== 'number' || typeof height !== 'number') return
    const at = win.getBounds()
    const exact = stickySize(width, height, at)
    if (!done) {
      const least = stickySize(0, 0, at)
      const most = stickySize(Infinity, Infinity, at)
      const give = stillness() ? exact : { width: Math.round(rubber(width, least.width, most.width)), height: Math.round(rubber(height, least.height, most.height)) }
      if (give.width !== at.width || give.height !== at.height) win.setBounds({ ...at, ...give })
      return
    }
    // Grown past the screen's edge, it glides back until the card is all in view; kept where it ends.
    const keep = (): void => {
      if (win.isDestroyed()) return
      const now = win.getBounds()
      const { x, y } = cardInView(now, insetOf(key), screen.getDisplayMatching(now).workArea)
      if (x !== now.x || y !== now.y) return moveStickies([[key, win, { x, y }]], false)
      const one = stuckAs(key)
      if (one) (one.bounds = cardOf(now, insetOf(key))), keepStuck()
    }
    if (stillness() || (exact.width === at.width && exact.height === at.height)) return (win.setBounds({ ...at, ...exact }), keep())
    tween(200, (t) => {
      if (win.isDestroyed()) return false
      const k = overshoot(t)
      // Where it is now, not where it was: a size settling never pulls the window back.
      const { x, y } = win.getBounds()
      win.setBounds({ x, y, width: Math.round(at.width + (exact.width - at.width) * k), height: Math.round(at.height + (exact.height - at.height) * k) })
      return true
    }, keep)
  })
  // A sticky's picture in Haligtree's own Quick Look: a see-through window over the
  // sticky's screen, there only while it is looked at. The window asks for what
  // it shows, the note's pictures with each one's place given in its own terms.
  type Rect = { x: number; y: number; width: number; height: number }
  type Shown = { src: string; width: number; height: number; caption: string; rect?: Rect }
  const looks = new Map<number, { pictures: Shown[]; at: number }>()
  const lookDone = new Map<number, () => void>()
  ipcMain.on('look', (event, pictures: unknown, at: unknown) => {
    const sticky = BrowserWindow.fromWebContents(event.sender)
    if (!sticky || !Array.isArray(pictures) || !pictures.length || typeof at !== 'number') return
    const { workArea } = screen.getDisplayMatching(sticky.getBounds())
    const win = new BrowserWindow({
      ...workArea,
      // As a sticky is: named for AeroSpace's floating rule, with no window
      // buttons at all, so it is never tiled or filed under one workspace.
      title: APP_NAME,
      type: 'panel',
      closable: false,
      resizable: false,
      movable: false,
      frame: false,
      transparent: true,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      hasShadow: false,
      enableLargerThanScreen: true,
      // The desktop behind goes soft, as a note's page does behind the viewer in a window, with the page's own dim
      // over it. Never tied to "Blur private notes", which blurs private notes alone (cut list #95).
      vibrancy: 'fullscreen-ui',
      visualEffectState: 'active',
      show: false,
      webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: false }
    })
    win.setAlwaysOnTop(true, 'pop-up-menu')
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
    shield(win)
    guard(win)
    const shown = (pictures as Shown[]).map((one) => ({
      src: String(one.src),
      width: Number(one.width),
      height: Number(one.height),
      caption: String(one.caption ?? ''),
      rect: one.rect && { ...one.rect, x: one.rect.x - workArea.x, y: one.rect.y - workArea.y }
    }))
    const id = win.webContents.id
    looks.set(id, { pictures: shown, at })
    // Put away (Escape, a click, or the window left for another app): the
    // sticky shows its picture again, and has the keys back if it had them.
    // The desktop's blur is the window's, not the page's, so it can't fade
    // with the dim: the whole window fades out over ~70ms instead of the
    // blur vanishing in one frame.
    const done = (): void => {
      if (win.isDestroyed()) return
      const refocus = win.isFocused()
      const finish = (): void => {
        if (win.isDestroyed()) return
        win.destroy()
        if (!sticky.isDestroyed() && refocus) sticky.focus()
      }
      if (!motionOn()) return finish()
      let step = 0
      const fade = setInterval(() => {
        step += 1
        if (win.isDestroyed() || step >= 5) return (clearInterval(fade), finish())
        win.setOpacity(1 - step / 5)
      }, 14)
    }
    lookDone.set(id, done)
    win.on('closed', () => {
      looks.delete(id)
      lookDone.delete(id)
      if (!sticky.isDestroyed()) sticky.webContents.send('look:over')
    })
    win.once('ready-to-show', () => (win.show(), win.focus()))
    load(win, '?view=look')
  })
  ipcMain.handle('look:what', (event) => looks.get(event.sender.id) ?? null)
  ipcMain.on('look:done', (event) => lookDone.get(event.sender.id)?.())

  // A switch changed: each window set once, to where it ends up, so one kept from shares never shows in between.
  whenRecordings(() => {
    for (const win of BrowserWindow.getAllWindows()) if (!win.isDestroyed()) protect(win)
  })
  whenSafeMode((on) => {
    safeWindows(on)
    updateTray()
  })

  // The main window fills the screen's work area, or goes back to where it
  // was. A press mid-glide reads where it is going, so two quick presses
  // turn it round rather than undo each other.
  // Filling is the Mac's own full screen, a Space of its own, as the green
  // button does: setting the window's size by hand fought a tiling manager
  // (AeroSpace put it straight back), so it never looked filled.
  ipcMain.handle('home:fill', (event, fill: unknown) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return false
    const on = fill === 'toggle' ? !win.isFullScreen() : Boolean(fill)
    if (win.isFullScreen() !== on) win.setFullScreen(on)
    return on
  })

  ipcMain.handle('window:expand', (event, expanded: unknown) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return false
    expandedNow = Boolean(expanded)
    // No `setResizable` dance around this: `setBounds` is honoured on a window
    // that is not resizable, and toggling the flag rebuilds the title bar -
    // which is the traffic lights appearing for a moment in the wrong place
    // halfway through the resize.
    //
    // Down from its top edge, so the first line stays where the eye is, and
    // back up to what the writing needs; near the bottom of the screen it
    // grows up just enough instead. One glide, like the panel.
    void refit(win)
    return expandedNow
  })

  // What the writing needs, measured by the page: the box grows down to it,
  // or comes back up, in the same glide. The panel and the expander keep
  // their full height whatever it says.
  // A pop-up waiting for room asks for it at once (snap): see fit-box.
  // A pop-up (the "…" menu, a picker) open in a short box: whether the screen has room below the card for it to hang
  // past the card's foot while the card stays as it is. Asked with 0 once it has closed.
  ipcMain.handle('window:room-below', (event, extra: unknown) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win || win !== prompt || !rooms.has(win) || typeof extra !== 'number' || !Number.isFinite(extra)) return false
    const want = Math.max(0, Math.round(extra))
    const card = boundsOf(win)
    const { workArea } = screen.getDisplayMatching(card)
    // Off the screen's foot the room would hide the pop-up: the box grows instead (window:fit), as before.
    // Elsewhere it hangs into the room the window already has under the card: nothing changes but the page.
    return !want || card.y + card.height + BOX_ROOM.bottom + want <= workArea.y + workArea.height
  })
  // The box at a height at once, answered once the window is there with its inner height, so the page can draw what
  // needs that room in the frame the window has it (a word's meaning grown out of the pill, fit-box's prepare).
  ipcMain.handle('window:fit-now', async (event, height: unknown) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win || win !== prompt || typeof height !== 'number' || !Number.isFinite(height)) return null
    fit = height
    await refit(win, true)
    return win.isDestroyed() ? null : win.getContentBounds().height
  })
  ipcMain.on('window:fit', (event, height: unknown, snap: unknown) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    // A small window grows with its words by the same ask (small-window.ts).
    if (win && typeof height === 'number' && Number.isFinite(height) && fitSmall(win, height)) return
    if (!win || win !== prompt || typeof height !== 'number' || !Number.isFinite(height)) return
    fit = height
    void refit(win, snap === true)
    if (!promptPainted) {
      promptPainted = true
      reached('boxDrawn')
      const waiting = promptWaiting
      promptWaiting = null
      waiting?.()
    }
  })

  ipcMain.handle('save-image', (_event, mime: unknown, bytes: unknown, from: unknown, shot: unknown) =>
    typeof mime === 'string' && bytes instanceof Uint8Array ? storeImage(mime, bytes, typeof from === 'string' && /^[a-f0-9]{64}$/.test(from) ? from : undefined, shot === true || undefined) : '')
  keepPicturesWith((mime, bytes) => storeImage(mime, bytes))
  /**
   * `from`: the hash of the picture's own bytes when these are its smaller WebP copy, written down so Media knows them as one.
   * `shot`: it is a screenshot, by the mark in it or because Haligtree took it: written down too, as its copy cannot say so.
   */
  async function storeImage(mime: string, bytes: Uint8Array, from?: string, shot = isShot(bytes)): Promise<string> {
    // The same picture kept whole already (added from Media): that file, never a second copy of it.
    const whole = from && keptWhole(from)
    if (whole) return whole
    // A picture kind no page can show (an iPhone's HEIC, a scan's TIFF) is turned into one by the Mac itself on its way
    // in, never refused (the user, 22 Nov: "Not added: cannot store image/heic").
    const into = MAC_CONVERTS[mime]
    if (into && bytes.byteLength) {
      const shown = await convertOnMac(bytes, into).catch(() => null)
      return shown ? storeImage(into === 'jpeg' ? 'image/jpeg' : 'image/png', shown, undefined, shot) : ''
    }

    // A PNG taken here (the clipboard collector, a snip, a picture from the web) is kept as WebP, about a fifth the
    // size (webp.ts); a page's own pictures were turned already, in the preload.
    if (TURNS.has(mime) && bytes.byteLength) {
      const small = await inPage((encode) => smaller(bytes, encode)).catch(() => null)
      if (small) return storeImage('image/webp', small, createHash('sha256').update(bytes).digest('hex'), shot)
    }
    const extension = EXTENSIONS[mime]
    if (!extension) return ''
    if (!bytes.byteLength) return ''

    const hash = createHash('sha256').update(bytes).digest('hex')
    const destination = join(assetsDir(), `${hash}.${extension}`)

    await mkdir(assetsDir(), { recursive: true })
    // Same bytes, same file, so writing it again is harmless - but writing it
    // in place truncates the copy the open document is already showing. Write
    // beside it and rename, which is atomic, and whose temporary name cannot
    // pass the guard above while it is half written.
    const temporary = `${destination}.${randomUUID()}.tmp`
    await writeFile(temporary, bytes)
    await rename(temporary, destination)
    // Its size and colours worked out now, so the note it lands in keeps its place.
    lookAhead(`${hash}.${extension}`)
    if (from) keptSmaller(from, `haligtree://assets/${hash}.${extension}`)
    if (shot) keepShot(`${hash}.${extension}`)

    return `haligtree://assets/${hash}.${extension}`
  }

  // The same store, for files that are not pictures. The extension is taken
  // from the name rather than a mime type, because a dropped file carries no
  // trustworthy one, and anything unrecognised is stored as .bin.
  ipcMain.handle('save-file', async (_event, name: unknown, bytes: unknown) =>
    typeof name === 'string' && bytes instanceof Uint8Array ? storeFile(name, bytes) : '')
  async function storeFile(name: string, bytes: Uint8Array): Promise<string> {
    if (!bytes.byteLength) return ''

    const extension = (name.split('.').pop() ?? '').toLowerCase()
    const suffix = /^[a-z0-9]{1,12}$/.test(extension) ? extension : 'bin'
    const hash = createHash('sha256').update(bytes).digest('hex')
    const destination = join(assetsDir(), `${hash}.${suffix}`)

    await mkdir(assetsDir(), { recursive: true })
    const temporary = `${destination}.${randomUUID()}.tmp`
    await writeFile(temporary, bytes)
    await rename(temporary, destination)

    return `haligtree://assets/${hash}.${suffix}`
  }

  // Files opened with Haligtree from Finder (fromFinder, above), now that the store and the book are up.
  // Whether it came in, for “Send files to Haligtree” to count by: a note made or here already, a book kept.
  openFinderFile = async (path) => {
    const name = basename(path)
    try {
      if (/\.pdf$/i.test(name)) {
        // Into Media with no note, as every file sent from Finder goes, then open. Stored by its bytes, so the same book opened again, under any name, is the one already kept.
        const told = await addMedia([{ path }])
        const book = [...told.added, ...told.revived, ...told.met][0]
        if (!book) return (inHome('haligtree:toast', { text: addSaid(told), tone: 'warning' }), false)
        return (sendHome('pdf', pdfsToFind(database()).find((one) => one.id.startsWith(`${book.src}|`))?.id ?? `${book.src}|${name}`), true)
      }
      const before = alreadyImported(path)
      const made = before ?? importNote(path, await readFile(path, 'utf8'), (await stat(path)).mtime, false, true)
      if (made === 'empty') return (inHome('haligtree:toast', { text: `${name} is empty, so there was nothing to bring in.`, tone: 'info' }), false)
      if (made === 'already here' || made === 'updated') return true
      if (!before) {
        changed()
        for (const win of BrowserWindow.getAllWindows()) win.webContents.send('imports:ready')
      }
      // A gem brought in is a note too: its link is its id.
      sendHome('capture', made.link)
      return true
    } catch (error) {
      inHome('haligtree:toast', { text: `${name} could not be opened: ${whyShut(error)}`, tone: 'error' })
      return false
    }
  }
  for (const path of finderFiles.splice(0)) void openFinderFile(path)
  // Files sent from Finder's right-click ("Send files to Haligtree", services.ts): any file but Markdown or text goes into Media
  // as Media's own "Add" takes them, no note made, saying the same words; Markdown or text comes in as one opened with Haligtree does.
  whenFilesSent(async (paths) => {
    const words = paths.filter((path) => /\.(md|markdown|txt)$/i.test(path))
    let came = 0
    for (const path of words) if (await openFinderFile!(path)) came += 1
    const files = paths.filter((path) => !words.includes(path))
    const told = files.length ? await addMedia(files.map((path) => ({ path }))) : null
    if (told) {
      // Said in the main window, with Undo, as any add is.
      inHomeQuietly('haligtree:media-told', told)
    }
    return { words: came, said: told ? addSaid(told) : '' }
  })
  // ⌘K on a file with no note, from any window: Media, on that tile.
  ipcMain.handle('haligtree:media:show', (_event, src: unknown) => {
    // On the file's own kind (a GIF or a video is a picture), written into the step it opens, so its tile is drawn and Back finds it there.
    const kind = kindByEnd(String(src))
    // A book is on the Books page, never in Files.
    if (kind === 'pdf') return void (sendHome('view', 'reading'), inHome('haligtree:book-shown', String(src)))
    sendHome('view', 'media', kind ? `kind:${kind === 'gif' || kind === 'video' ? 'picture' : kind}` : undefined)
    inHome('haligtree:media-file', String(src))
  })
  // A book (a PDF or EPUB) is never in Files: asked for by a menu's "Show details", it is the Books page with its panel up.
  ipcMain.handle('haligtree:book:show', (_event, src: unknown) => {
    sendHome('view', 'reading')
    inHome('haligtree:book-shown', String(src))
  })

  // A link to a PDF on the web, opened in the reader: fetched once into the
  // book's own files, as a card's picture is, and kept by its address, so
  // opening it again needs no trip and works offline.
  ipcMain.handle('pdf-fetch', async (_event, href: unknown) => {
    if (typeof href !== 'string' || !/^https?:\/\//i.test(href)) return null
    database().exec('create table if not exists pdf_downloads (href text primary key, src text not null, name text not null)')
    const kept = database().prepare('select src, name from pdf_downloads where href = ?').get(href) as { src: string; name: string } | undefined
    if (kept && existsSync(join(assetsDir(), kept.src.replace('haligtree://assets/', '')))) return kept
    let bytes: Uint8Array
    try {
      const response = await fetchOutside(href, { quiet: QUIET })
      if (!response.ok) return { why: `status ${response.status}` }
      bytes = new Uint8Array(await response.arrayBuffer())
    } catch (error) {
      return { why: whyNot(error) }
    }
    // A PDF by its first bytes, whatever the server called it.
    if (Buffer.from(bytes.subarray(0, 5)).toString('latin1') !== '%PDF-') return { why: 'type page' }
    let last = new URL(href).pathname.split('/').pop() ?? ''
    try {
      last = decodeURIComponent(last)
    } catch {
      // A stray % in the address: its name as it is written.
    }
    const name = /\.pdf$/i.test(last) ? last : `${last || 'document'}.pdf`
    // Not stored (a full disk): the error goes to the window as it is.
    const src = await storeFile(name, bytes)
    database().prepare('insert or replace into pdf_downloads (href, src, name) values (?, ?, ?)').run(href, src, name)
    return { src, name }
  })

  // Write text the renderer produced to a file the user picks: JSON, markdown
  // or HTML. The renderer does the converting; this only puts bytes on disk.
  ipcMain.handle('export-text', async (_event, name: unknown, text: unknown) => {
    if (typeof name !== 'string' || typeof text !== 'string') return false

    const { canceled, filePath } = await dialog.showSaveDialog({ defaultPath: name })
    if (canceled || !filePath) return false

    await busy(() => writeFile(filePath, text, 'utf8'))
    return true
  })

  // Bytes the renderer made (a Word document) to a file the user picks, as export-text does.
  ipcMain.handle('export-bytes', async (_event, name: unknown, bytes: unknown) => {
    if (typeof name !== 'string' || !(bytes instanceof Uint8Array)) return false
    const { canceled, filePath } = await dialog.showSaveDialog({ defaultPath: name })
    if (canceled || !filePath) return false
    await busy(() => writeFile(filePath, bytes))
    return true
  })

  // Letter where the Mac is set to a country that uses it, A4 everywhere else.
  const paperHere = (): string => (/[-_](US|CA|MX|PH|CL|CO|VE)$/i.test(app.getLocaleCountryCode() ? `-${app.getLocaleCountryCode()}` : app.getLocale()) ? 'letter' : 'A4')
  const escaped = (text: string): string => text.replace(/[&<>"]/g, (one) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[one]!)
  /** What it is and its page number, at the foot of every page, as wide as its words. */
  const pdfFoot = (title: string, wide = '352pt'): string => `<div style="width:100%;font:8pt -apple-system,system-ui,sans-serif;color:#8d877c"><div style="width:${wide};margin:0 auto;display:flex;justify-content:space-between"><span>${escaped(title)}</span><span class="pageNumber"></span></div></div>`

  // A digest as a PDF: a page of its own (src/renderer/digest.html) draws all of it on white paper in a hidden window,
  // and that is what is printed, so nothing on the page you are reading moves or changes.
  ipcMain.handle('digest-pdf', async (_event, id: unknown, name: unknown) => {
    if (typeof id !== 'string' || typeof name !== 'string') return false
    const { canceled, filePath } = await dialog.showSaveDialog({ defaultPath: `${name}.pdf`, filters: [{ name: 'PDF', extensions: ['pdf'] }] })
    if (canceled || !filePath) return false
    return busy(async () => {
      const printer = new BrowserWindow({ show: false, width: 860, height: 1100, webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: false, offscreen: true, backgroundThrottling: false } })
      try {
        await load(printer, `?${new URLSearchParams({ view: 'digest', id, paper: paperHere() })}`)
        // It says when it is whole (windows/digest.tsx), or what stopped it.
        const why = (await printer.webContents.executeJavaScript('window.digestDrawn')) as string | null
        if (why) throw new Error(why)
        await writeFile(filePath, await printer.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true, scale: 0.86, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: pdfFoot(name, '516pt') }))
        return true
      } finally {
        printer.destroy()
      }
    })
  })

  // A PDF, laid out by the same engine that drew the document on screen. An
  // offscreen window rather than the real one, so printing cannot disturb what
  // is on the page, and a small sheet because the editor's own styles are not
  // loaded in it.
  ipcMain.handle('export-pdf', async (_event, name: unknown, html: unknown) => {
    if (typeof name !== 'string' || typeof html !== 'string') return false

    const { canceled, filePath } = await dialog.showSaveDialog({ defaultPath: name })
    if (canceled || !filePath) return false

    // Set as a book page is (the user: "pdf export looks like dogshit"): a serif at 11pt on a 32em measure, headings
    // that step down in size with more room above than below, task boxes drawn, quotes and callouts in a quiet
    // band, pictures whole and never cut across a page, the title and page number at the foot of every page.
    const title = name.replace(/\.pdf$/i, '')
    const sheet = `@page{size:${paperHere()};margin:22mm 0 20mm}
      html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
      body{font:11pt/1.55 "New York","Iowan Old Style",Charter,Georgia,serif;color:#1c1b19;margin:0 auto;max-width:32em;padding:0 2em;
        font-variant-numeric:oldstyle-nums proportional-nums;hanging-punctuation:first;text-rendering:optimizeLegibility;orphans:3;widows:3}
      h1,h2,h3,h4{font-family:-apple-system,"SF Pro Display",system-ui,sans-serif;line-height:1.2;letter-spacing:-.01em;break-after:avoid;text-wrap:balance;font-weight:650}
      h1{font-size:22pt;margin:0 0 .6em}h2{font-size:15pt;margin:1.8em 0 .5em}h3{font-size:12.5pt;margin:1.5em 0 .4em}h4{font-size:11pt;margin:1.3em 0 .3em}
      p{margin:0 0 .75em}a{color:inherit;text-decoration:underline;text-decoration-color:#b9b2a5;text-underline-offset:.15em}
      strong{font-weight:650}mark{background:#f6e7a8;color:inherit;padding:0 .1em;border-radius:2px}
      ul,ol{margin:0 0 .75em;padding-left:1.4em}li{margin:.15em 0}li>p{margin:0}
      ul[data-type=taskList]{list-style:none;padding-left:0}
      ul[data-type=taskList] li{display:flex;gap:.55em;align-items:baseline}
      ul[data-type=taskList] li>label{flex:none}ul[data-type=taskList] li>div{flex:1}
      ul[data-type=taskList] input{appearance:none;width:.8em;height:.8em;border:1.2px solid #8d877c;border-radius:50%;margin:0;position:relative;top:.08em}
      ul[data-type=taskList] li[data-checked=true]>div{color:#8d877c;text-decoration:line-through;text-decoration-color:#b9b2a5}
      ul[data-type=taskList] li[data-checked=true] input{background:#8d877c}
      blockquote{margin:1em 0;padding:.1em 0 .1em 1em;border-left:2px solid #d6d0c4;color:#4a463f;font-style:italic}
      [data-callout]{margin:1em 0;padding:.7em 1em;background:#f4f1ea;border-radius:6px;break-inside:avoid}
      [data-callout]>:last-child,blockquote>:last-child{margin-bottom:0}
      hr{border:0;border-top:1px solid #d6d0c4;margin:1.8em 25%}
      html{--mf-paper-gap:1em}
      img,video{display:block;max-width:100%;max-height:220mm;height:auto;margin:1em auto;border-radius:4px;break-inside:avoid}
      img[data-mono]{filter:grayscale(1)}
      figure{margin:1em 0;break-inside:avoid}figure>img{margin-bottom:.5em}figcaption{font:9pt/1.4 -apple-system,system-ui,sans-serif;color:#6b665d;text-align:center;margin-top:.4em}
      code{font:.88em ui-monospace,"SF Mono",Menlo,monospace;background:#f4f1ea;padding:.05em .3em;border-radius:3px}
      pre{font:9pt/1.5 ui-monospace,"SF Mono",Menlo,monospace;background:#f4f1ea;padding:.8em 1em;border-radius:6px;white-space:pre-wrap;break-inside:avoid}
      pre code{background:none;padding:0;font-size:inherit}
      table{border-collapse:collapse;width:100%;margin:1em 0;font-size:.92em;break-inside:avoid}
      td,th{border-bottom:1px solid #e2ddd3;padding:.4em .6em;text-align:left;vertical-align:top}th{font-weight:650;border-bottom-color:#b9b2a5}
      [data-margin]{position:relative}
      [data-margin]::before{content:attr(data-margin);position:absolute;right:calc(100% + 1.2em);top:.2em;width:8em;font:italic 8.5pt/1.35 "New York","Iowan Old Style",Charter,Georgia,serif;
        color:#6b665d;text-align:right;white-space:pre-wrap;overflow-wrap:anywhere;font-variant-numeric:normal}
      .tiptap-note-link-icon,[data-drag-handle],button{display:none}`

    // The beam turns in every window while the PDF is laid out and written.
    return busy(async () => {
      const printer = new BrowserWindow({ show: false, webPreferences: { offscreen: true } })
      // The page from a file of its own, never a `data:` address: the largest notes' pages (1.7 million characters
      // of HTML) are past Chromium's 2 MB limit for an address, and their export failed (ERR_INVALID_URL).
      const page = join(app.getPath('temp'), `haligtree-print-${randomUUID()}.html`)
      try {
        await writeFile(page, `<!doctype html><html lang="en"><meta charset="utf-8"><title>${escaped(title)}</title><style>${sheet}</style><body>${html}</body></html>`)
        await printer.loadFile(page)
        // Every picture drawn before the page is printed: one still loading printed as a blank box.
        await printer.webContents.executeJavaScript(`${PICTURES_IN}.then(() => 0)`)
        const pdf = await printer.webContents.printToPDF({
          printBackground: true,
          preferCSSPageSize: true,
          displayHeaderFooter: true,
          headerTemplate: '<span></span>',
          footerTemplate: pdfFoot(title)
        })
        await writeFile(filePath, pdf)
        return true
      } finally {
        printer.destroy()
        await rm(page, { force: true })
      }
    })
  })

  // Copy a stored file somewhere the user picks. The store names everything by
  // its hash, so the original name has to be handed back in for the dialog.
  ipcMain.handle('save-file-as', async (_event, src: unknown, name: unknown) => {
    const stored = typeof src === 'string' ? src.replace('haligtree://assets/', '') : ''
    if (!/^[a-f0-9]{64}\.[a-z0-9]+$/.test(stored)) return false

    const { canceled, filePath } = await dialog.showSaveDialog({
      // A name someone typed may hold a slash, which would be a folder here.
      defaultPath: typeof name === 'string' && name ? name.replace(/[/\\:\0]/g, ' ') : stored
    })
    if (canceled || !filePath) return false

    await copyFile(join(assetsDir(), stored), filePath)
    return true
  })

  // A stored file reaches another app only as a copy outside Haligtree's own
  // folder (app-folder.ts): the store names files by their hash, so the copy
  // takes the name it was shown with (or "Picture"), in a temporary folder.
  // `fresh`: made again from the stored file, so a copy changed in another
  // app never stands in for it. A clone where the disk can make one (APFS):
  // no bytes copied, however large the file. null: no such stored file.
  const copyOut = (src: unknown, name: unknown, fresh: boolean): { stored: string; from: string; to: string } | null => {
    const stored = typeof src === 'string' ? src.replace('haligtree://assets/', '') : ''
    if (!/^[a-f0-9]{64}\.[a-z0-9]+$/.test(stored)) return null
    const from = join(assetsDir(), stored)
    if (!existsSync(from)) return null
    const extension = stored.split('.').pop()!
    const said = (typeof name === 'string' ? name : '').replace(/[/\\:\0]/g, ' ').trim().slice(0, 120)
    const file = said ? (said.toLowerCase().endsWith(`.${extension}`) || (extension === 'jpg' && /\.jpe?g$/i.test(said)) ? said : `${said}.${extension}`) : `${PICTURE_ENDS.includes(extension) ? 'Picture' : 'File'}.${extension}`
    const dir = join(app.getPath('temp'), 'haligtree-drag', stored.slice(0, 12))
    const to = join(dir, file)
    try {
      mkdirSync(dir, { recursive: true })
      if (fresh) rmSync(to, { force: true })
      if (!existsSync(to)) copyFileSync(from, to, constants.COPYFILE_FICLONE)
    } catch {
      return null
    }
    return { stored, from, to }
  }

  // "Import as a note" from Files' preview of a Markdown or text file: a copy under its own name, brought in and opened
  // exactly as the same file opened from Finder is (openFinderFile), so its name, words and notice are the same.
  ipcMain.handle('haligtree:media:as-note', async (_event, src: unknown, name: unknown) => {
    if (!/\.(md|markdown|txt|text)$/i.test(String(name ?? '')) || !openFinderFile) return false
    const copy = copyOut(src, name, true)
    if (!copy) return false
    // Not brought in (it is empty, or will not open): said already, with why.
    return (await openFinderFile(copy.to)) || 'said'
  })
  // "Open in its app": a copy, never the stored file, handed to whatever the system opens it with.
  ipcMain.handle('open-file', async (_event, src: unknown, name: unknown) => {
    const copy = copyOut(src, name, true)
    return !!copy && (await openOutside(copy.to)) === ''
  })

  // A stored picture or file dragged out of a note to another app (Finder, a
  // chat, a browser): the system drag starts here, with a copy (copyOut).
  ipcMain.on('drag-out', async (event, src: unknown, name: unknown, card: unknown) => {
    const copy = copyOut(src, name, false)
    if (!copy) return
    const { stored, to } = copy
    const extension = stored.split('.').pop()!
    // What follows the pointer: the picture itself, small, or for any other
    // file the small card the note drew of it (drag-out.ts); Haligtree's icon
    // only if neither could be made.
    const PNG = 'data:image/png;base64,'
    // Drawn at twice its size, for sharp edges on a Retina screen.
    const drawn = typeof card === 'string' && card.startsWith(PNG) ? nativeImage.createFromBuffer(Buffer.from(card.slice(PNG.length), 'base64'), { scaleFactor: 2 }) : nativeImage.createEmpty()
    // A picture's own small copy, drawn by the Mac outside this thread (opened here whole, a 10,446 by 13,522 painting
    // held every window for seconds as the drag began), in the picture's own shape: asked for in a square, the Mac pads
    // it out to one. Its shape is the one kept for it (pictures.ts), or taken as square when none is kept yet.
    const [w, h] = known(stored) ?? [1, 1]
    const box = w >= h ? { width: 192, height: Math.max(1, Math.round((192 * h) / w)) } : { width: Math.max(1, Math.round((192 * w) / h)), height: 192 }
    const small = PICTURE_ENDS.includes(extension) ? await smallCopy(stored, 256) : null
    let face = small ? nativeImage.createFromPath(small).resize(box) : drawn
    if (!face.isEmpty() && face !== drawn) face = face.resize({ width: Math.min(96, face.getSize().width) })
    if (face.isEmpty()) face = nativeImage.createFromPath(icon).resize({ width: 64 })
    if (face.isEmpty()) face = nativeImage.createFromBitmap(Buffer.alloc(32 * 32 * 4, 128), { width: 32, height: 32 })
    event.sender.startDrag({ file: to, icon: face })
  })

  // Put a stored image on the system clipboard, so it can be pasted into any
  // app rather than only back into this one. Done here because the renderer
  // cannot read the store: its own content policy forbids fetching a custom
  // scheme, and the file is not reachable any other way.
  ipcMain.handle('copy-image', async (_event, src: unknown) => {
    const name = typeof src === 'string' ? src.replace('haligtree://assets/', '') : ''
    const extension = name.split('.').pop()
    const mime = Object.keys(EXTENSIONS).find((type) => EXTENSIONS[type] === extension)
    if (!/^[a-f0-9]{64}\.[a-z0-9]+$/.test(name) || !mime) return false

    // As a PNG, the picture type every app pastes (WhatsApp, Messages, Slack,
    // Preview); a GIF or WebP written as itself went on the clipboard under a
    // type most apps never ask for, so nothing pasted. A PNG goes as its own
    // bytes; any other picture is turned into one at its own size by the Mac's
    // `sips` in a process of its own (media.ts), a GIF as its first frame. Read
    // whole and written out again on this thread, a 24-megapixel photograph held
    // every window (qa/main-holds.mjs). What sips can't read (an SVG) the system's
    // thumbnailer may draw; anything else goes as its own type.
    const path = join(assetsDir(), name)
    const turned = extension === 'png' ? null : await turnedCopy(path, null, name)
    try {
      const drawn = extension === 'png' || turned ? null : await nativeImage.createThumbnailFromPath(path, { width: 4096, height: 4096 }).catch(() => null)
      const png = extension === 'png' ? await readFile(path) : turned ? await readFile(turned) : drawn && !drawn.isEmpty() ? drawn.toPNG() : null
      await pasteboard.write([new ClipboardItem(png ? { 'image/png': new Blob([new Uint8Array(png)], { type: 'image/png' }) } : { [mime]: new Blob([await readFile(path)], { type: mime }) })])
      return true
    } catch {
      return false
    } finally {
      if (turned) await rm(turned, { force: true })
    }
  })

  // A note drawn as a picture (renderer lib/note-picture.ts): the renderer lays
  // the blocks out over the window in a frame of their own, and this takes what
  // the window shows there, at the screen's own sharpness.
  ipcMain.handle('picture-of-rect', async (event, rect: unknown) => {
    const { x, y, width, height } = (rect ?? {}) as Record<string, unknown>
    if (![x, y, width, height].every((one) => typeof one === 'number' && Number.isFinite(one)) || (width as number) <= 0 || (height as number) <= 0) return null
    const image = await event.sender.capturePage({ x: Math.round(x as number), y: Math.round(y as number), width: Math.round(width as number), height: Math.round(height as number) })
    return image.isEmpty() ? null : new Uint8Array(image.toPNG())
  })

  // A page drawn as a picture where nothing shows (the reader card's book): the renderer hands over a whole page, its
  // own styles linked, laid out at the size wanted; a hidden window of that size draws it off screen, see-through
  // where the page paints nothing, and this takes what it drew. Nothing flashes on the screen.
  ipcMain.handle('picture-of-page', async (_event, html: unknown, width: unknown, height: unknown) => {
    if (typeof html !== 'string' || ![width, height].every((one) => typeof one === 'number' && Number.isFinite(one) && one > 0 && one <= 8000)) return null
    const page = join(app.getPath('temp'), `haligtree-picture-${randomUUID()}.html`)
    const drawer = new BrowserWindow({ show: false, width: Math.ceil(width as number), height: Math.ceil(height as number), transparent: true, frame: false, backgroundColor: '#00000000', enableLargerThanScreen: true,
      webPreferences: { offscreen: true, sandbox: true, backgroundThrottling: false } })
    try {
      await writeFile(page, html)
      await drawer.loadFile(page)
      // Its fonts and pictures in, and two frames painted, before it is taken: a face still loading drew in the fallback.
      await drawer.webContents.executeJavaScript(`${PICTURES_IN}.then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(0)))))`)
      // Taken at the size asked: the hidden window also draws at the screen's own scale, so on a Retina screen a page
      // asked at twice its size came out at four times (a picture saved 4,488px wide, not 2,244; 18 Dec).
      const taken = await drawer.webContents.capturePage()
      const [w, h] = [Math.ceil(width as number), Math.ceil(height as number)]
      const image = taken.isEmpty() || taken.getSize().width === w ? taken : taken.resize({ width: w, height: h, quality: 'best' })
      return image.isEmpty() ? null : new Uint8Array(image.toPNG())
    } finally {
      drawer.destroy()
      await rm(page, { force: true })
    }
  })

  ipcMain.handle('copy-picture', async (_event, bytes: unknown) => {
    if (!(bytes instanceof Uint8Array) || nativeImage.createFromBuffer(Buffer.from(bytes)).isEmpty()) return false
    await pasteboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(bytes)], { type: 'image/png' }) })])
    return true
  })

  // Where the last picture was saved: the one file “Show in Finder” beside it may point at.
  let pictureAt = ''
  ipcMain.on('saved-picture:show', () => void (pictureAt && showOutside(pictureAt)))
  ipcMain.handle('save-picture', async (_event, name: unknown, bytes: unknown) => {
    if (typeof name !== 'string' || !(bytes instanceof Uint8Array)) return false
    const { canceled, filePath } = await dialog.showSaveDialog({ defaultPath: name, filters: [{ name: 'PNG picture', extensions: ['png'] }] })
    if (canceled || !filePath) return false
    await writeFile(filePath, bytes)
    return (pictureAt = filePath)
  })

  // The clipboard's picture as the system draws it. A paste from Apple Notes
  // hands the page a file that points into Notes' own folder and cannot be
  // read; the picture itself is still on the clipboard, and this reads it.
  // A TIFF (what Notes often offers) goes through the system's reader into a PNG.
  // (Files copied in Finder are in the paste itself, each with where it lies: the page takes them from there,
  // extensions/image-drop.ts. Their names were asked here, with a call that waited on main at every paste.)
  ipcMain.handle('clipboard-image', async () => {
    try {
      for (const item of await pasteboard.read()) {
        const mime = item.types.find((type) => type.startsWith('image/'))
        if (!mime) continue
        const bytes = new Uint8Array(await ((await item.getType(mime)) as Blob).arrayBuffer())
        if (!bytes.length) continue
        if (mime === 'image/png' || mime === 'image/jpeg' || mime === 'image/gif' || mime === 'image/webp') return { mime, bytes }
        const image = nativeImage.createFromBuffer(Buffer.from(bytes))
        if (!image.isEmpty()) return { mime: 'image/png', bytes: new Uint8Array(image.toPNG()) }
      }
    } catch {
      // Nothing readable on the clipboard: the caller falls back to the HTML.
    }
    return null
  })

  // An image dragged or copied from a web page arrives as a link. Fetching it
  // here rather than in the renderer, which its own content policy forbids,
  // is what lets the note keep a copy instead of a remote dependency.
  ipcMain.handle('fetch-image', async (_event, href: unknown) => {
    if (typeof href !== 'string' || !/^https?:\/\//i.test(href)) return null

    try {
      const response = await fetchOutside(href, { quiet: QUIET })
      const mime = (response.headers.get('content-type') ?? '').split(';')[0].trim()
      if (!response.ok) return { why: `status ${response.status}` }
      if (!EXTENSIONS[mime]) return { why: `type ${mime}` }

      const bytes = new Uint8Array(await response.arrayBuffer())
      return bytes.byteLength ? { mime, bytes } : { why: 'empty' }
    } catch (error) {
      return { why: whyNot(error) }
    }
  })

  // Set app user model id for windows
  electronApp.setAppUserModelId('com.starskourge.haligtree')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    // Without this the toolkit blocks Cmd+- outright, so the page never hears
    // it and the app could only grow. See @electron-toolkit/utils watchWindowShortcuts.
    optimizer.watchWindowShortcuts(window, { zoom: true })
    // No page zoom, ever: ⌘+ and ⌘− are the app's own size (a saved setting).
    // Chromium keeps a zoom per address and remembers it, so one grown before
    // would come back in a window drawn to a size in pixels, the pill cut off
    // at its right edge: each page is put back at 1 as it loads, and pinching
    // does nothing.
    const { webContents } = window
    const unzoom = (): void => {
      if (webContents.isDestroyed()) return
      if (webContents.getZoomFactor() !== 1) webContents.setZoomFactor(1)
      void webContents.setVisualZoomLevelLimits(1, 1).catch(() => undefined)
    }
    webContents.on('did-finish-load', unzoom)
    webContents.on('zoom-changed', unzoom)
  })

  // Link previews are fetched here: the renderer cannot, being subject to CORS
  // and its own content policy.
  const lookUp = async (url: unknown): Promise<{ href: string; title: string; description: string; image: string; icon: string; site: string; failed?: 'unreachable' | 'missing' | 'none' }> => {
    const empty = { href: '', title: '', description: '', image: '', icon: '', site: '' }
    if (typeof url !== 'string') return empty

    const target = URL.parse(url)
    if (!target || !['http:', 'https:'].includes(target.protocol)) return empty

    const fallback = {
      ...empty,
      href: target.href,
      title: target.href,
      icon: siteIcon(target.href, new URL('/favicon.ico', target.origin).href),
      site: siteSaid(target.hostname)
    }

    // YouTube builds its page in the browser, so the HTML that arrives holds
    // an empty title and no og:image: a card made from it comes out blank.
    // Its oEmbed endpoint needs no key and answers with both. The page does
    // not advertise the endpoint, so there is nothing to discover and the
    // address has to be named.
    //
    // oEmbed carries no description. The channel is the next most useful thing
    // to put under a video's title, and it is the one field that is there.
    const fromOembed = async (): Promise<{ title: string; description: string; image: string } | null> => {
      if (!/(^|\.)(youtube\.com|youtu\.be)$/i.test(target.hostname)) return null
      try {
        const response = await fetchOutside(
          `https://www.youtube.com/oembed?url=${encodeURIComponent(target.href)}&format=json`,
          { signal: AbortSignal.timeout(8000) }
        )
        if (!response.ok) return null

        const data: unknown = await response.json()
        const field = (name: string): string => {
          const value = (data as Record<string, unknown>)?.[name]
          return typeof value === 'string' ? value : ''
        }
        return { title: decodeHTML(field('title')), description: decodeHTML(field('author_name')), image: field('thumbnail_url') }
      } catch {
        return null
      }
    }

    try {
      // Never somewhere on this machine or its network, however it redirects.
      const response = await fetchOutside(target, {
        headers: { 'user-agent': app.userAgentFallback },
        signal: AbortSignal.timeout(8000)
      })
      // Only read the body once it is known to be a page of a sane size -
      // otherwise a link to a video or an archive is downloaded in full to
      // find no tags.
      // No page there (a 404, a server error): said as that, never as a page with nothing to show.
      if (!response.ok) return { ...fallback, failed: 'missing' }
      if (!/text\/html|application\/xhtml/i.test(response.headers.get('content-type') ?? '')) {
        return { ...fallback, failed: 'none' }
      }
      if (Number(response.headers.get('content-length')) > 1_500_000) return fallback

      const html = await response.text()
      // Redirects are followed, so relative URLs belong to wherever we landed.
      const base = new URL(response.url || target.href)

      // Every entity a page may write, named or numbered: "What&#x27;s new" reads "What's new".
      const decode = (text: string): string => decodeHTML(text).trim()

      // Match the whole tag, then pull the value with the quote character
      // back-referenced: one pattern covers either attribute order, and a
      // value is free to contain the other kind of quote. Quoted runs are
      // skipped whole, so a `>` inside a value does not end the tag, and the
      // name has to start an attribute - `content` must not match
      // `data-content`.
      // The `[^>"']` is load-bearing: allowing quotes in the last branch makes
      // the alternation ambiguous, and a page can then hang this process for
      // minutes on a few dozen bytes of quotes.
      const TAG_BODY = `(?:"[^"]*"|'[^']*'|[^>"'])*`

      const attr = (tag: string | undefined, name: string): string =>
        decode(
          tag?.match(new RegExp(`[\\s"'/]${name}\\s*=\\s*(["'])([^]*?)\\1`, 'i'))?.[2] ?? ''
        )

      const meta = (property: string): string =>
        attr(
          html.match(
            new RegExp(
              `<meta${TAG_BODY}(?:property|name)=["']${property}["']${TAG_BODY}>`,
              'i'
            )
          )?.[0],
          'content'
        )

      const resolve = (value: string): string =>
        value ? (URL.parse(value, base)?.href ?? '') : ''

      // Named as the reader names the page (article-names.ts): a front page calling itself only "Home" by its next name,
      // its og:title, its <title> or its first heading, without the site's name, which the card shows on its own line.
      const titles = [
        meta('og:title'),
        decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? ''),
        decode((html.match(/<h1[^>]*>([^]*?)<\/h1>/i)?.[1] ?? '').replace(/<[^>]+>/g, ''))
      ]
      const scraped = {
        href: target.href,
        title: titles.some((one) => one.trim()) ? articleNames({ titles, siteName: meta('og:site_name'), publisher: '', hostname: base.hostname }).title : target.href,
        description: meta('og:description'),
        image: resolve(meta('og:image')),
        icon: siteIcon(
          target.href,
          resolve(
            attr(
              html.match(new RegExp(`<link${TAG_BODY}rel=["'][^"']*icon[^"']*["']${TAG_BODY}>`, 'i'))?.[0],
              'href'
            )
          ) || new URL('/favicon.ico', base).href
        ),
        site: siteSaid(meta('og:site_name') || base.hostname)
      }

      // Only where the page left a gap, so a site that does answer properly
      // keeps its own words.
      const extra = await fromOembed()
      if (!extra) return scraped
      return {
        ...scraped,
        title: extra.title || scraped.title,
        description: scraped.description || extra.description,
        image: scraped.image || extra.image
      }
    } catch {
      // The page may be unreachable while oEmbed still answers.
      const extra = await fromOembed()
      return extra
        ? { ...fallback, title: extra.title || fallback.title, description: extra.description, image: extra.image }
        : { ...fallback, failed: 'unreachable' }
    }
  }
  // A card's picture and icon are kept with your notes, not fetched each time
  // from the site: offline, or after the site changes, the card still looks
  // as it did. Either one that cannot be fetched stays a link to the site.
  // The reader's pictures (web-articles.ts) are kept the same way, told why one was not, and stopped with the reading.
  const keepWhy = async (src: string, stop?: AbortSignal): Promise<string | Missed> => {
    if (!/^https?:/.test(src)) return src
    try {
      // A picture on this machine or its network is not one to show, either.
      if (!(await isOutside(new URL(src)))) return ''
      const response = await fetchOutside(src, { quiet: 8000, signal: stop })
      const mime = (response.headers.get('content-type') ?? '').split(';')[0].trim()
      // Only a picture, and only one of a sane size: a card is no reason to download a film.
      if (!response.ok || !EXTENSIONS[mime] || Number(response.headers.get('content-length')) > PICTURE_CAP) return { why: 'refused' }
      const bytes = new Uint8Array(await response.arrayBuffer())
      return (bytes.byteLength <= PICTURE_CAP && (await storeImage(mime, bytes))) || { why: 'refused' }
    } catch (error) {
      return { why: stop?.aborted ? 'stopped' : (error as Error)?.name === 'TimeoutError' ? 'slow' : 'unreached' }
    }
  }
  const keep = async (src: string): Promise<string> => {
    const kept = await keepWhy(src)
    return typeof kept === 'string' ? kept : src
  }
  // A YouTube thumbnail in 16:9, without the black bands its 4:3 ones carry:
  // the sharpest size where the video has one, else the size every video has.
  const keepWide = async (src: string): Promise<string> => {
    const max = wideThumb(src, 'maxresdefault')
    if (!max) return keep(src)
    const kept = await keep(max)
    return /^https?:/.test(kept) ? keep(wideThumb(src)!) : kept
  }
  // The site's own addresses go along as imageSource and iconSource, so
  // nothing is lost by keeping the copies.
  // A few pages at a time: about 60 links pasted at once were all asked together, waited behind one another for the
  // network, and each ran out its 8 seconds before its page answered, so every card fell back to its plain link, while
  // one link alone came through. Each waits its turn here, its 8 seconds counted from when it is asked.
  const AT_ONCE = 4
  let asking = 0
  const turns: (() => void)[] = []
  const inTurn = async <T,>(job: () => Promise<T>): Promise<T> => {
    // A turn ending hands its place straight to the next in line.
    if (asking >= AT_ONCE) await new Promise<void>((go) => turns.push(go))
    else asking++
    try {
      return await job()
    } finally {
      const next = turns.shift()
      if (next) next()
      else asking--
    }
  }
  ipcMain.handle('fetch-link-metadata', (_event, url: unknown) => inTurn(async () => {
    const found = await lookUp(url)
    // A video's picture from the id in its address when its page gave none (YouTube's oEmbed out of reach, a short
    // link): YouTube serves one for every video with no key, and it is kept in the book as any card's picture is.
    const id = !found.image && typeof url === 'string' ? videoId(url) : null
    if (id) found.image = idThumbs(id)[0]
    const [image, icon] = await Promise.all([keepWide(found.image), keep(found.icon)])
    return { ...found, image, icon, imageSource: found.image, iconSource: found.icon }
  }))
  // A web page in the reader: its article kept offline, its pictures kept as a card's are.
  registerWebArticles(keepWhy)
  // Wikipedia and the other free sites, searched from ⌘K when asked (free-sites.ts).
  registerFreeSites()
  // A card made before its pictures were kept, or imported with the site's
  // addresses: the very pictures it shows, kept now. Each one that cannot be
  // fetched comes back as it was.
  ipcMain.handle('keep-card-pictures', async (_event, image: unknown, icon: unknown) => {
    const [kept, keptIcon] = await Promise.all([keepWide(typeof image === 'string' ? image : ''), keep(typeof icon === 'string' ? icon : '')])
    return { image: kept, icon: keptIcon }
  })

  // Opening Haligtree opens the main window, as any app's does. Started at login
  // it is made in the background instead, once the prompt is up, and waits
  // for the Dock icon, the menu bar or ⌘. to be asked for. A brand-new Haligtree
  // opens it for the welcome either way, and arriving in or back from the
  // sandbox opens it too: that is where you were.
  // The window you will see is made first; what can wait (the box, the menu
  // bar icon, the Dock's picture) is made once it has painted, so none of it
  // holds up the first screen. Every handler above is already listening.
  let later = false
  const theRest = (): void => {
    if (later) return
    later = true
    if (!prompt) createWindow()
    createTray()
    iconReady = true
    wearIcon()
    // Dates, emoji and the check of a save (src/main/lazy), read a moment later while nothing waits, so their first
    // use is instant; the Mac's spellchecker woken with them (spell-check.ts), and new pictures' copies begun (scenery.ts).
    setTimeout(() => (warmChrono(), void warmEmoji(), warmZod(), wakeSpelling(), startCopies()), 1000)
  }
  if (!startedAtLogin || firstRun() || process.argv.includes('--show-home')) {
    openHome()
    // Once it is on screen; should macOS not say so, a moment after its page has drawn itself (three seconds at most,
    // whenHomeDrawn), never before it: counted from its first paint, quick capture and the menu bar icon were made
    // before the main window showed once it waited for its whole first screen (windows/home.tsx).
    makeHome().once('show', () => setImmediate(theRest))
    whenHomeDrawn(() => setTimeout(theRest, 1000))
  } else {
    theRest()
    setTimeout(makeHome, 1500)
  }
  // The QA harness imports a test vault without the folder dialog.
  if (process.env.HALIGTREE_QA_VAULT) void importVault(process.env.HALIGTREE_QA_VAULT)
  // Arrived by Import into…: the import asked for, once the main window is up.
  void nextImport().then((next) => next && setTimeout(() => void (next.what === 'vault' ? (next.root ? importVault(undefined, next.root, next.whole) : importVault()) : importFiles()), 1200))

  /**
   * The key that summons it from anywhere, and puts it away again.
   *
   * A scratch space you have to go and find is not a scratch space: the whole
   * point is that the thought arrives while you are somewhere else. Hidden
   * rather than closed, so the window comes back exactly as you left it.
   *
   * Registering can fail - another app may already hold the chord - and it
   * fails quietly, so it says so rather than leaving you pressing a dead key.
   */
  // Safe mode from anywhere, before a screen share, with no window to open:
  // the menu bar says it took. Both keys can be changed in Settings, so they
  // are taken again whenever the keys change.
  // What each chord from anywhere runs, for a probe to press it (qa/sticky-keys.mjs): the Mac's own keys cannot be sent from a test.
  const chordRuns = new Map<string, () => void>()
  ;(globalThis as { haligtreeChords?: Map<string, () => void> }).haligtreeChords = chordRuns
  const anywhere = (keys: Record<string, string | null>): void => {
    // The menus say the keys as they are now.
    chosenKeys = keys
    updateTray()
    appMenu()
    globalShortcut.unregisterAll()
    const take = (made: string, run: () => void): void => {
      const now = made in keys ? keys[made] : made
      const chord = accelerator(now && byPlace(now))
      // Told to the welcome, which offers another key when the one it teaches is taken.
      const ok = !!chord && !pretendTaken(now) && globalShortcut.register(chord, run)
      chordRuns.set(made, run)
      if (chord && !ok) console.error(`Could not register ${chord}: something else already has it`)
      noteChord(made, now, ok)
    }
    take('⌘.', toggleWindow)
    // A new note in a small window of its own, quick capture left free.
    take('⌥⌘.', () => smallWindows?.open(null))
    take('⇧⌘.', () => void areaIntoBox())
    // Safe mode's ⌥⌘S is the menu bar's (app-menu.ts), not the whole Mac's: taken here, it was VS Code's and Xcode's “Save All” too.
    take('⌃⌥⌘N', keyed(() => turnStickies()))
    // Every open card folded into its pill, and pressed again, the ones it folded opened: the menus' line, from anywhere.
    take(FOLD_KEY, () => foldDesk())
    // Only while the timer is on (Settings, Focus): off, these two keys stay every other app's.
    if (focusToolsOn()) {
      // Ten more minutes on the session or break running, from anywhere; the pill rolls its time up and says so.
      take('⌃⌥⌘=', () => void extendRunning(10 * 60_000))
      // A bare focus session from anywhere, no task first: ⌘K opens on “Start focus”'s lengths.
      take('⌃⌥⌘S', askFocus)
    }
    // Record a meeting from anywhere; while one records, the same key notes the moment.
    take('⌃⌥⌘M', () => void startMeeting())
    // Collect what I copy, on or off, from anywhere: on, into a new note in the Inbox (collect.ts).
    take('⌃⌥⌘C', toggleCollect)
  }
  anywhere(whenKeys(anywhere))
  takeAgain = () => anywhere(chosenKeys)

  // The Dock icon clicked, or Haligtree opened again while it runs: the main
  // window, back from wherever it was put away. The sticky notes and the
  // box count as windows to macOS, so this does not wait for there to be none.
  app.on('activate', () => openHome())
  updateDock()
})

// A global shortcut outlives the window, so it has to be handed back or it
// stays registered against a process that is gone. The database folds its
// log of saves into the file and closes, so no -wal is left beside it: a
// plain copy of the folder is whole, and the other-book backup sees no change.
app.on('will-quit', () => {
  globalShortcut.unregisterAll()
  shutDatabase()
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.


