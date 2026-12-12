# QA harness

Drives the built app with Playwright's Electron driver: the same code you run,
not jsdom and not the extensions in isolation.

```
npx electron-vite build --outDir out-x
QA_DATA=<a copy of the seeded sandbox> QA_ARGS=--sandbox QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/box-parity.mjs
```

The standing set is `standing.txt`; `gate.sh` runs it in one batch (three at a time, a red one rerun once alone) and
prints one line each. Every other probe is in `archive/`, not run and not kept green (see `archive/README.md`).

The probes walk the main journeys a person takes through the app, end to end
(capturing, writing, reading, studying, finding, organising), plus the checks a
rule or the app's own code names. The list of main journeys, and why every
other probe went on 18 Nov 2026, is in `REMOVED-18nov.md`. Several probes run
in one launch of the app with `batch.mjs`:
`node qa/batch.mjs --from <data to copy> --copies <folder> <probe> <probe> ...`.

Every probe stays well inside the ten minutes `solo.sh` allows (about five at a load of 5). The Calendar's grew past
it and is two probes since 6 Dec: `cal-add` (making things) and `cal-open` (opening and changing them), the same
parts, each with its own launch; each part prints `NOTE  time: <part> took Ns`.

`harness.mjs` opens the app and gives each case a few verbs: `reset`, `type`,
`line` (click the nth line), `press`, `shape` (the document as indented text),
`caretLine`, and `drain` (console output, for debugging a failure).

Tiptap hangs the editor off its own DOM node, so
`document.querySelector(EDITOR).editor` is the handle for anything the verbs
above do not cover: `editor.commands.setContent(json)` builds a document
through the real schema.

Two things it has to do that are easy to get wrong: type slowly enough that the
input rules keep up, and let each keypress settle before the next click: a
command re-renders the document, and acting too soon acts on the shape that was
there a moment ago.

## The owner setup (`+owner`) and the dev check (`+dev`)

`qa/run-one.sh out-x <probe>+owner` runs a probe as the owner has the app: on a copy of the book master, with their
look and keys planted in every window (read once from a copy of their book's Local Storage by `owner-look.cjs` into
`local.noindex/owner-look.json`; delete it to read again), their window's size, and `HALIGTREE_QA_FOCUS=1` (main keeps
which window has the keys and sends 'focus' and 'blur', never touching the Mac's own focus). `+dev` serves the windows
from `dev-server.mjs` (Vite only, port 5199, its own cache in `local.noindex/vite-dev`): React in development with
StrictMode. Under either, a page error fails the run; under any run, a window showing “This window stopped” does.
`gate.sh` runs `standing-owner.txt` with `+owner` and one probe with `+dev`; `docs/testing-plan.md` says why.
A red in either part fails the gate as a red in the standing set does, and a run with no PASS or FAIL line is red.
Under `+owner` quick capture's key (`showPrompt`) puts the box away when it is up with the keys, and with Vim on the
first Escape only leaves Insert: probes bring it up and put it away with `c.boxUp()` and `c.boxAway()`, and give the
main window the keys back with `c.mainUp()` (sandbox-lib.mjs), never with a bare `showPrompt` or one Escape. A probe
makes what it needs (a task ahead, a routine), never counts on the sample book's rows, names or folders.

## The test book shelf (`+book` probes)

`qa/run-one.sh out-x <probe>+book` runs a probe on a copy of `qa/local.noindex/book-master`, a data folder
holding a copy of every book the owner has, so book probes meet real variety: a large book (Garden of Loose
Ends, about 940 notes), an old-schema book from before the move to books (My book, about 1,225), a small one
(Haligtree, 59) and an empty one (Caelid).

Rebuild it whenever the owner's books change: `node qa/make-book-master.mjs` (or give another destination).
It reads the shelf in `~/Library/Application Support/haligtree/books.json` and every whole copy under
"deleted books" in the backup folders, clones each `haligtree.db` with its `-wal` into a temp folder, and has
SQLite write one clean copy from the clone into the master, then checks it (`PRAGMA quick_check`). It never
opens, writes or locks the originals, refuses a destination inside the owner's folders, and copies databases
only: no pictures, caches or window state. The old "My book" (id `default`) gets the id `b-d0fa017b00`.
