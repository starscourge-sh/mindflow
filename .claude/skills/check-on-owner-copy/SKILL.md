---
name: check-on-owner-copy
description: Check a Haligtree change or bug the way the owner meets it, on a read-only copy of their own book, the same way every time. That means their ~1,000-note book, their look and keys (Vim on, Relative numbers, their theme), their window size, focus kept as events, the built or the dev (StrictMode) app, off screen, one journey, frames read by eye. Use it whenever a Haligtree bug "only happens for the owner", a fix is about to be called done, a screenshot from the owner shows something the sandbox does not, or you need to reproduce on their data, see a change in their setup, or check the dev version (npm run dev). Also use it for "repro on a copy", "owner's book", "my setup" and "in dev mode". It never touches their real folder, screen, clipboard or dev app.
---

# Check on a copy of the owner's book

The sandbox has 65 notes, Vim off, a 1000 px window, focus switched off, and only ever runs the built app. That is not
what the owner uses, and most of the bugs that got through on 12 Dec only showed in their setup. This skill is the one
way to look at their setup, so every helper does it the same way.

## Rules that never bend

- The owner's folder (`~/Library/Application Support/haligtree`) and the Obsidian vault are read only. Always copy
  first. Never point an app or SQLite at the original.
- Stay off screen. Runs go through `qa/run-one.sh`, which parks the windows, mutes them and sets `HALIGTREE_QA_AWAY=1`.
  Never use `HALIGTREE_QA_ONSCREEN`, `screencapture`, `osascript`, System Events or the clipboard. Take pictures with
  `page.screenshot` only.
- One heavy job at a time: `qa/run-one.sh` and builds go through `qa/solo.sh`.
- Never kill or restart the owner's `electron-vite dev`, which serves http://localhost:5173. The dev check uses 5199.
- Helpers do not run test suites. One throwaway journey to see a change is fine; the standing probes are the lead's
  to run.
- Clean up afterwards: the throwaway probe, its shots, `out-*` builds and any book copy you made.

## 1. Build (inside the repo)

A worktree has no `node_modules`, so link the main checkout's first:
`ln -s <main checkout>/node_modules node_modules` (git ignores it). Run `uptime` before any build: above a load of 15,
wait for it to come down (`qa/solo.sh` holds your turn) instead of piling on. Then:

```bash
qa/solo.sh ./node_modules/.bin/electron-vite build --outDir out-<you>
```

## 2. Copy the owner's data

Copy the database only, never the whole 4 GB folder unless the journey needs its PDFs or pictures. Every copy sits
inside a folder whose name ends `.noindex`, so Spotlight skips it: on 12 Dec Spotlight indexing whole-folder copies
took the Mac's load to 300. `run-one` refuses a book master outside such a folder.

- **The book master (the default)**: `qa/local.noindex/book-master` holds every book's database and opens on Garden
  of Loose Ends. Rebuild it when it is old with `node qa/make-book-master.mjs`, which reads clones, never the
  originals. In a worktree, point at the main checkout's copy:
  `BOOK_MASTER=<main checkout>/qa/local.noindex/book-master`.
- **One book, fresh from today**: its database and nothing else.
  ```bash
  B="$HOME/Library/Application Support/haligtree"; C="$TMPDIR/owner-book-<you>.noindex"
  mkdir -p "$C/books/b-3c09086d61" && cp "$B/books.json" "$C/"
  cp "$B/books/b-3c09086d61"/haligtree.db* "$C/books/b-3c09086d61/"      # the .db with its -wal and -shm
  ```
  Then run with `BOOK_MASTER=$C`.
- **The whole folder**, only when the journey needs the PDFs or pictures: the same `.noindex` folder, the Singleton*
  files deleted from the copy, and the copy deleted as soon as you are done.

Their look and keys live in localStorage, stored under the dev app's address, which a built app cannot see.
`qa/owner-look.cjs` reads them from a copy into `qa/local.noindex/owner-look.json`. `run-one` does this the first time
it needs them. Delete the file to read them again after the owner changes a setting. Check that it says `vim=on` and
names their theme.

## 3. Run one journey, set up as the owner has the app

Use the standing probe for the journey if there is one. If not, write a throwaway probe `qa/zz-<you>.mjs`. It opens
the app with `sandbox()` from `qa/sandbox-lib.mjs` and walks only the steps of the bug, the way the owner would (on
the keys, if they use keys). It must cap every loop and call `close()`.

```bash
qa/run-one.sh out-<you> <probe>+owner QA_SHOTS=$TMPDIR/shots-<you>          # the built app
qa/run-one.sh out-<you> <probe>+owner+dev QA_SHOTS=$TMPDIR/shots-<you>      # the dev version: React in development, StrictMode
```

What `+owner` sets up:
- the copied book;
- their look, planted in every window, with the windows reloaded;
- their window size, in place of the probe's own;
- focus as events (`HALIGTREE_QA_FOCUS=1`). `isFocused`, `getFocusedWindow`, 'focus', 'blur' and
  `document.hasFocus()` all agree, and the Mac's own focus is never taken.

Any page error, or a window showing “This window stopped”, prints a FAIL line. `+dev` starts a dev server for the
windows on 5199, with its own cache, and stops it afterwards.

## 4. Read frames

- Take a frame at every change of state: ``await h.screenshot({ path: `${process.env.QA_SHOTS}/NN-step.png` })``.
- For motion or a jump, take a burst every 50 ms through the second after the action.
- Use the `look(name)` helper to get light and dark.
- Open each frame with the Read tool and say what it shows, one frame at a time. A green line is not a look; the
  frames are.

## 5. Report

- The exact command, the build (its commit), the data (the book-master's date, or the copy) and whether it was the
  built or the dev app.
- What each frame showed, plus the FAIL lines and the log's path (`qa/local.noindex/logs/<probe>+owner.log`).
- Whether it differs from the same journey on the sandbox (`qa/run-one.sh out-<you> <probe>`), when that matters.
- Then delete `qa/zz-<you>.mjs`, the shots, `out-<you>` and any `$TMPDIR/owner-book-<you>.noindex`.
