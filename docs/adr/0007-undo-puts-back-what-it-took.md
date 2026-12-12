# Undo puts back what the delete took, from one record, and ⌘Z in a note is the note's

Each Undo of a delete used to write its own restore at the place of the delete, so each one put back a different part:
a ticked task closed from its row came back unticked (its Undo said only "open"), a folder deleted keeping its contents
came back without its decks, tasks and binned things, a Writing folder came back as a new folder at the end of the list,
and a Books collection came back under a new id at the end. Now:

- **One record of how a thing stood before the Bin**, kept on its own row (`binned_was`) as it goes in, for every kind
  the Bin changes more of than "in or out": a capture's place (open, filed, resolved, kept as a gem), a task's tick and
  when it was ticked, an item's pin and archive. Every way back, a notice's Undo, ⌘Z, the Bin's “Restore” and “Bring it
  back”, goes through `bin:restore` and puts it back from that record (`src/main/before-bin.ts`). Nothing in the renderer
  says what status to restore.
- **A delete that is not a move to the Bin keeps the whole of what it removed, and its Undo puts that back by id**: a
  folder's own row (every column), its place in the list, the folders in it, and every row of every kind and state that
  was in it (`src/main/folder-gone.ts`); a Writing folder's notes, folders and place (`groups:separate`); a Books
  collection's id, place and books (`restoreCollection`). An Undo never makes a new thing to stand in for the old one.
- **An Undo that would throw away later work refuses and says so**: Collect's Undo of a note written in since it
  stopped (“Changed since; nothing undone”).
- **Inside a note or a text field, ⌘Z is the notice's only while nothing was changed there since the notice came up;
  once anything was, it is that note's or field's own history.** Every change of a note counts, however it was made
  (keys, the toolbar, a menu, a checkbox: the editor calls `edited()` in ui.tsx), and any key in a field. Before, only
  keys counted, so ⌘Z after a toolbar bold took a note back out of the Bin and left the bold. A first try gave ⌘Z to
  the field always, and broke quick capture, whose field always has the keys: ⌘Z after ⌫ on its list did nothing.

## Consequences

- A new kind of thing that the Bin changes (archives, unpins, unticks) adds its fields to `before-bin.ts`, not to its
  callers' Undos. A new Undo of a Bin move calls `haligtree.restore` or `restoreMany`.
- A new delete returns everything its Undo needs to bring back the same ids in the same places.
- Tests: `test/undo-from-bin.test.ts` (a ticked subtask; a folder with every kind of thing), `test/reading-store.test.ts`
  (a collection), and the power-user step in `qa/gestures.mjs` (toolbar bold, then ⌘Z).
