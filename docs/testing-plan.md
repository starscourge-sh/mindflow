# Testing plan: the tests see what the owner sees

12 Dec 2026, hardening round. The rule stays the owner's (16 Nov): fewer, intentional tests, each a real journey by a
real kind of person, nothing twice, never lengthen the run.

## The problem

The standing set ran a setup the owner never uses, so it passed while their app broke:

| The owner's app | What the tests ran | Got through |
| --- | --- | --- |
| One window has the keys; the others hear 'blur' | Focus switched off (`src/main/index.ts`, `proto.focus = function () {}`); Playwright has every page believe it is focused | “Collect what I copy” skipped every copy made while quick capture had the keys |
| `npm run dev`: React in development, StrictMode | Only the built app | The same crash twice, a week apart (2fc83a452, 5c71e663f) |
| Garden of Loose Ends, 1,007 notes, 460 tasks | The sandbox, about 65 notes | Pages that froze on a big book |
| Vim on, Relative numbers (they follow Vim) | Vim set on by 2 of 44 standing probes (line-vim, tasks-tabs-walk; editor-abuse sets it off, then walks it on), Relative never set | j on a short note's last line; the Week page's numbers |
| Window 1890 × 1175, theme Adwaita, start page Day, page width narrow | 1000 to 1440 wide, the default theme | Layouts only tried at one size |

And fixes left nothing behind: of 77 real fixes read by hand, 4 (5%) are still guarded by a test that runs.

## What runs, and how

`qa/gate.sh` runs three parts in one batch, each printing its time:

1. **The standing set** (`qa/standing.txt`, 44 journeys) on the sandbox, as before.
2. **The owner setup** (`qa/standing-owner.txt`, 8 journeys): `qa/run-one.sh <probe>+owner`.
   - Data: a copy of the book master (`qa/local.noindex/book-master`, the owner's books, databases only), which opens
     on Garden of Loose Ends. Its settings table comes with it (page width, start page, sounds and the rest).
     Databases only, never the 4 GB folder, and only inside a folder whose name ends `.noindex` so Spotlight skips it
     (12 Dec: Spotlight indexing whole-folder copies took the Mac's load to 300). The master lives in
     `qa/local.noindex`, each run's copy in `qa/local.noindex/runs`, the look's read copy in
     `$TMPDIR/haligtree-qa.noindex`; `run-one` refuses a `BOOK_MASTER` outside a `.noindex` folder.
   - Look and keys: everything the app keeps in localStorage (Vim, theme, the sidebar's state, view sorts), read once by
     `qa/owner-look.cjs` from a copy of their book's Local Storage, under the dev app's address (http://localhost:5173),
     into `qa/local.noindex/owner-look.json`, then planted in the test app's windows. Delete the file to read it again.
   - Window: the owner's own size (from their `main-window.json`), whatever size the probe asked for.
   - Focus: `HALIGTREE_QA_FOCUS=1`. Main keeps which window has the keys as its own record: `focus()` and `show()`
     give it, `hide()`, `minimize()` and `blur()` take it, each window hears 'focus' and 'blur', `isFocused()` and
     `getFocusedWindow()` agree, and the page is told (`document.hasFocus()`, its focused field's blur and focus, the
     window's events). The Mac's own focus is never touched: the native `focus()` is never called and `app.focus` stays
     off, so a run still never takes the keys from the person at the Mac.
   - Any page error fails the probe here (React's ResizeObserver note aside).
3. **The dev check**: one probe (`see-through`, which walks 26 pages) with `+dev`. A dev server for the windows only
   (`qa/dev-server.mjs`, Vite from the app's own renderer config; not `electron-vite dev --rendererOnly`, which still
   starts Electron on the owner's real folder) on port 5199, strict, with its own cache, so it never
   meets the owner's dev server on 5173 or its `node_modules/.vite`. The main process is the build's; the windows load
   React in development with StrictMode, as the owner's do. Any page error fails it.

In every run, a window showing “This window stopped” (`[data-broken]`) fails the probe, whatever its checks said.

### Why these 8

Each is a standing journey whose outcome the owner's setup changes, and each makes its own notes, so it runs on any book:

| Journey | What the owner setup changes |
| --- | --- |
| editor-abuse | Its Vim-on half with Relative numbers, at their window size, in their book (it sets Vim off for its first half itself) |
| long-note-safe | A long note in a real book, Vim on |
| save-keeps | Saving while the window loses the keys |
| box-shot-copy | “Collect what I copy” while quick capture has the keys |
| box-parity | The keys moving between quick capture and the main window |
| write-day-keys | The Day page (their start page) on the keys, Vim on |
| search-kinds | ⌘K over 1,007 notes |
| gestures | ⌘A, ⌫ and the menu on lists a thousand rows long |

## The time it costs

From each probe's last run on 12 Dec (its own time, the wait for a turn taken out): the standing set's 42 timed probes
took 1,966 s together. The 8 on the sandbox took about 352 s (box-shot-copy's time is a guess of 40 s); on a book 15
times larger they will take longer, to be measured at the first run. The dev check adds see-through's 74 s plus the dev
server's start (its first start prepares the libraries, up to two minutes; later ones take seconds).

So: about 1,966 s → about 2,400 s, up about 22%, measured at the first gate. `GATE_OWNER=instead` runs the 8 only
under the owner setup and not on the sandbox too (nothing twice): about 1,966 s → about 2,050 s, up about 4%, the dev
check only. That is the setting to use once the owner list is green.

## What still never runs

- The real clipboard and screen capture (a stand-in is used; the clipboard rule stands).
- One note open in two windows, and a day left open past midnight (the clock is pinned for probes that ask for an hour).
- Typing in a window the probe made unfocused still lands: Playwright sends keys to a page whatever has focus.

## Every fix leaves a check behind

A fix changes or adds one step in a test that runs: a unit test in `test/` where the logic can be reached, else one
step in a standing probe. `qa/fix-guard.sh` (default `main..HEAD`) lists the fixes in a range that changed no test
that runs; the lead reads it before merging. On main's last 200 commits (12 Dec): 64 read as fixes, 32 of them (50%)
changed no test that runs.
