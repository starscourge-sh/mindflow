# Found, 22 Dec

Every problem found while working through the queue, why, and where it stands. Newest last.

| # | Problem | Why | Status |
|---|---|---|---|
| 1 | The grip beside a line stays when the pointer is flicked out of the note | A pointer move still waiting for its frame ran after the pointer had left (the grip's library) | Fixed on `train-22dec`, 12 fast flicks in editor-walk |
| 2 | The grip stood on the words of a quote's or a callout's second line | Placed by the line's own box since b34e141b0, 18 Dec | Fixed on `train-22dec`, step in editor-walk (fails on the old build, passes on the new) |
| 3 | A picture's “Full width” broke onto two lines in the size menu | The menu took its width from the button it hangs from | Fixed on `train-22dec`, step in editor-walk |
| 4 | A margin note on the Day page and the week's notes was cut at its left edge, its mark too, and asked the day's own question | The words sat flush with a box that cuts off what passes its sides | Fixed on `train-22dec`, steps in editor-walk |
| 5 | That note's card lay over the tail of a “y”, and over a heading's words | Hung a fixed 1.25rem down, whatever the line's size | Fixed on `train-22dec`, waiting for its run |
| 6 | The timer's shut pill cut the task's name at Time's up | Larger words, a wider “+10 min”, and an unseen arrow that kept its room | Fixed on `train-22dec`; focus-overrun 30 passed, 0 failed |
| 7 | Month cut a goal's name and “+2 more” in half in a short window, and a bar across days | A day always claimed one free line, even with none left, and a week drew every bar however low it was | Fixed on `train-22dec`, waiting for its run |
| 8 | Moving the sidebar to the other side squashed every tab until the window was resized | The room kept for the corner's buttons was measured on the first frame of the glide, so it came out as wide as the whole row | Fixed on `train-22dec` (05042e77a) |
| 9 | The Map at 10,000 notes was a white glare | Every line drawn at one strength, however many | Fixed on `train-22dec`, waiting for its timing |
| 10 | Ticking a task with subtasks ticked only the parent in some places | Each place ticked in its own way | Fixed on `train-22dec`: done where every tick lands, step in tasks-tabs-walk |
| 11 | The milestone card's title is dark brown on the dark sidebar | Not found yet | Next helper (small ones) |
| 12 | With three panes, the drop places' words lie over each other (“Open betwe”) | Not found yet | Next helper |
| 13 | A narrow pane's contents line runs over the “A thought for later…” box | Not found yet | Next helper |
| 14 | A wrapped credit's second line starts with a stray “·” | Not found yet | Next helper |
| 15 | “Count 23 min” sets the total but the log still says “1 min of focus” | Not found yet | Next helper |
| 16 | ⇧⌘M does nothing with the caret in an open note | folder-picker.tsx | Open |
| 17 | Dead list-folder code left in items-view.tsx and kept-groups.tsx | Gems had its own folders once | Open, to delete |
| 18 | “New note” floats over “See on Map” in a note's Details | The pill floats over every page | Waiting for the owner, with 16 and 19 of 19 Dec |
| 19 | The Map's panel said “274 on their own” of 274 notes, though dozens hung on a source | Only joins between two notes counted, not a join to a source or a tag drawn on the Map | Fixed on `train-22dec`, unit test in map-look |
| 20 | After zooming the Map, some names stayed drawn over dots | A name left out never asked for its next drawing | Fixed and proven: in 54 zoom steps with Motion off, 128 names over a dot in sight on the old line, 0 on the new. The first check was wrong twice: other names fading hid the fault, and it counted names off the window's edge. The step in keep-walk zooms out with Motion off now |
| 21 | A subtask on another day than its task stood alone with no word of whose it was (quick capture, the matrix) | A task never carried its parent's name | Fixed on `train-22dec`, step in tasks-tabs-walk, waiting for its run |
| 22 | A weekly list came back with its subtasks already ticked | Only the task itself was put back | Fixed on `train-22dec`, step in tasks-tabs-walk, waiting for its run |
| 23 | With paintings off, an example was gone the moment your first task came in, where over a painting it fades | It found its box by counting two up from itself; with no painting that is the page | Fixed, step in start-fresh, waiting for its run |
| 24 | With an empty picture folder, the first empty page opened left room for a painting, then jumped up about 137px | "Still looking" was said before it was known whether the folder held any picture | Fixed, waiting for its run. Its first step passed on the old code too, so it now asks for the very answer that made the page jump (start-fresh) |
| 25 | A goal 1 or 2% of its way through showed an empty line beside its “2%” | Drawn at its exact share of a short hairline: about one dot | Fixed: never under 4px once begun, step in line-tasks, waiting for its run |
| 26 | On an empty page the painting and its “Example” line stood 13px wider on each side than the boxes over them (“Add a task”, “New goal”), and the made-up rows 21px outside where real rows stand | Each was placed by its own sum, left from when the painting stood further in (18 Dec) | Fixed: one edge for all three (scenery.tsx, example.tsx), step in start-fresh, waiting for its run |
| 27 | “New note” floats beside “New gem” while a gem is open | The pill floats over every page | Waiting for the owner, with 18 |
| 28 | In a very short window, Month cut 3px off the last name on a day that holds a picture | The hidden picture's own padding could not shrink, so the names above it did (month-plan.tsx) | Fixed on `train-22dec`, step in calendar-keys, waiting for its run |
| 29 | Eleven lines of the app's own words were untrue (Settings, the shortcuts, the list of features): the worst, Start fresh's “Nothing of yours is deleted”, deletes PDF highlights and the passages kept from them | The code moved on and the words did not; found by writing the site's docs from the code | Ten said right on `train-22dec`; “Make it a gem” can no longer be written (no-todo-word). The eleventh is 30 |
| 30 | “every other day”, “fortnightly” and “every morning” typed in a task did not repeat it, though the importer knows them | task-words.ts read only every day, week, month, year, a number of them, or named days | “every other day”, week, month or Friday and “fortnightly” repeat now, unit tests; “every morning” still open: which hour it means is not decided |
| 31 | Start fresh deletes PDF highlights and the passages kept from them, where it archives everything else | They were called test material when it was made for the owner's own book | Waiting for the owner: archive them like the rest |
| 32 | A session that ran 24 minutes past its time, once you counted them, still read “14:10 to 14:11 · 24 min” in Today by the hour and in Sessions | The end shown was always the planned one; only the length took the counted minutes | Fixed: one shared end for both (session-span.tsx sessionEnd), step in focus-overrun, passed (31 of 31) |
| 33 | After Start fresh, Home still counted “21 days to #astrophysics exam” | An exam's day is set on a tag, and only a tag's deck was put away | Fixed: put away with the rest and kept to give back (fresh-goals.ts), unit test |
| 34 | A project's number in the sidebar and on Projects was more than its own page's: Mars base said 3 there and “1 to go” inside | The sidebar's count took in light subtasks, which are counted nowhere as tasks | Fixed: the same count in both (projects.ts), step in tasks-tabs-walk, passed (70 of 70) |
| 35 | Opened some time after Start fresh, Home drew the old book's gem and notes for a moment | A page opened again starts on its last answer, and Start fresh never let go of those | Fixed: every kept answer dropped as Start fresh ends (haligtree.ts forgetSaid), step in start-fresh reads every frame, waiting for its run |
| 36 | In a task's right-click menu “Mark it done” and “Add a subtask” wore one tick, and the two timer lines one clock | The check for twins reads one file at a time, and that menu is put together from several | Fixed: a drawing each, unit test on the menu as read; other menus being looked through |
| 37 | Feed's menu said “Use this” and under it “Use this: puts a link to it…” | The icon's tip, which names it, was used under a line that already has its name | Fixed: the menu says only the rest |
