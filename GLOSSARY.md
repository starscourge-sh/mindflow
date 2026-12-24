# Haligtree

Haligtree is a commonplace book for students, readers and writers: you catch a thought in a second, keep what matters, and it comes back to you. These are the words the app uses on screen, the one to pick when several exist, and (where the code says it differently) the name a developer will find in the source.

The bold word is what a person sees. `Code:` names what to grep for. `Not:` says what it is easily mistaken for. `_Avoid_:` lists words that must not appear in the UI for it.

## Catching things

**Quick capture**:
The small window that opens over any app with ⌘. (or the menu bar) to write one thing down and send it with ⌘↵. Spoken of as "the box" only in passing.
Code: `App.tsx`, `box`, `prompt`.
Not: a page of the main window.
_Avoid_: prompt, popup, launcher

**Capture**:
Anything sent from quick capture (or imported), of any kind, from the moment it is caught. Every capture starts in the Inbox.
Code: `captures` table, `type: 'capture'`.
Not: a gem, question or goal; those are made *from* a capture and live apart from it. A page in Writing is a capture too, a note kept there (since 18 Dec).
_Avoid_: item, entry, record

**Kind**:
What a capture is, picked in quick capture or guessed from its words. One of: Note, Task, Quote, Term, Link, Question.
Changed from a note's menu with "Kind ›", which names the kind now on its row and ticks it in the list; Task there
turns an Inbox note into a task, and makes a task linked to a note in Writing, which stays.
Code: `kind`, `CAPTURE_TYPES`, `kindItem` (capture-list.tsx).
_Avoid_: type (in the UI), category

**Note** (kind):
A capture that is none of the other kinds; the default.
Code: kind `note`.
Not: the general word "note", which in sentences means anything with a page you can open and write in (a capture, gem, question or goal).
_Avoid_: memo, thought (as a kind name)

**Task** (kind):
A capture that is something to do. It goes straight to the task lists, its day, time and priority read from the words as you type.
Code: stored kind id `todo` (kept for old data and search; never shown).
Not: a "todo" or "to-do": that word is retired in the UI, though typing "todo" still finds tasks and checklists.
_Avoid_: todo, to-do, action, action item

**Quote**:
Someone else's words, kept with who said them and where.
Code: kind `quote` (old `excerpt` became a quote).
_Avoid_: excerpt, highlight, clipping

**Term**:
A word you want to learn; it comes back in Review asking what it means. Its meaning comes from the Mac's dictionary as you type.
Code: kind `word`, `word_meanings`.
_Avoid_: word (as the kind's name), vocab, definition

**Link**:
A web page kept as a card with why it is worth reading.
Code: kind `link`.
_Avoid_: bookmark, URL (in prose)

**Reminder that asks**:
A note with "Remind me…" and "Ask me then": on its day Home, the day's brief and quick capture ask its question and take the answer in place ("Reminder today"). The old Decision, Experiment and Check back kinds became notes like this on 15 Dec.
Code: properties `back`, `ask`, `answer`; `remind_at`; the old kind in `kind_was` (`main/properties.ts`).
_Avoid_: Check back, decision or experiment (as kinds)

**Tag**:
A `#word` in a capture's text that groups it with others; listed under Tags in the sidebar.
Code: `tags`, `tag_meta`.
_Avoid_: label, category, folder

## Where captures go next

**Inbox**:
The place every new capture waits until you deal with it. Capitalised as a place name. A note in the Inbox is not settled
yet, so its menus (right-click, its "…", ⌘K) offer only what it is ("What it is": Kind) and where it goes ("Where it
goes": "Move to Writing", "Move to folder in Writing…", "Add to a question as a clue…"; the Bin last). Remember,
Favorites, the lock, Open in and Export come once it is kept.
Code: view id `inbox`; captures with status `open` and not archived; its menu is `captureMenu` in capture-list.tsx.
_Avoid_: queue, unsorted, triage

**Everything**:
One list of all you have kept, notes and tasks together, with chips to choose what shows.
Code: view id `all`, `everything.tsx` (once called "All captures").
Not: the Inbox (Everything keeps things after they leave it).
_Avoid_: All captures, All notes, Library

**Remember** (once "Saved as a gem", "Remember this"):
A kept note marked to come back to you: it stays where it is and shows on Gems; a term comes back as a question in
Review. Key P on a note in Writing. An Inbox note is moved to Writing first; P there says so. "Stop remembering" takes
the mark off.
Code: capture status `promoted`, `rememberedAt`, `rememberLine` (lib/capture-links.tsx).
Not: a capture that went into a question, which shares the stored status but says where it went: "Made into a question", or "A clue in “…”" (code: `keptIn` on the capture list).
_Avoid_: promoted, kept as an idea, Saved as a gem

**Done with**:
What a capture made into tasks is, out of the Inbox but still in Everything; notes marked done with before 19 Dec stay
so. No longer a way out of the Inbox: a note there is kept (moved to Writing, into a folder, a clue under a question) or goes
to the Bin. A term kept in Words, its glossary, has the same stored status. R is unbound.
Code: capture status `resolved`.
_Avoid_: resolved, closed, dealt with, "Done with it" as a line in a menu

**Move to Writing**:
An Inbox note kept for good, as a Zettelkasten keeper turns a fleeting note into a permanent one: it moves to Writing's
top, the same note with its links. Key W. Its notice: "Moved to Writing, out of the Inbox", with Undo. Several: "Move
N to Writing". The drop on Writing says the same. "Move to folder in Writing…" (⇧⌘M) puts it in a folder instead,
through the one folder picker: find a folder, "Writing, at the top", "Used lately", or "All folders" as a tree. A note
already in Writing has "Move to…" for the same picker.
Code: exit `writing`, `toWriting` (lib/capture-links.tsx), folder-picker.tsx.
_Avoid_: Write it out, Keep as a permanent note, Keep in folder

**Made into tasks**:
A capture that became one or more tasks; Everything hides it behind the task it became until you pick the "Made into tasks" chip.
Code: status `resolved` plus `task_links`.
_Avoid_: converted, promoted

**Bin**:
The one place anything removed goes, of every kind, until you bring it back or delete it for good. The action is always "Move to the Bin".
Code: view id `discarded`; capture status `discarded`, task status `dropped`.
_Avoid_: Trash, Discard, Delete (except "Delete for good" inside the Bin), Let it go

**How it was before the Bin**:
What a thing was as it went into the Bin (a note filed or open, a task ticked and when, a gem pinned), kept with it so
every way back (Undo, ⌘Z, “Restore”, “Bring it back”) puts it back the same. Code: `binned_was`, `src/main/before-bin.ts`.
_Avoid_: restoring to "open" by hand

**Archived**:
Kept, but out of sight: not in the Inbox or lists, never in the Bin, back any time. For kept things that have served
their turn: an Inbox note is never archived by hand (it is kept or goes to the Bin). "Put old captures away" archives on
its own after a while.
Code: `archived_at`, view id `archived`, `put_away`.
Not: the Bin.
_Avoid_: hidden, shelved, stored

**Let go** (questions and goals only):
How a question or goal ends when you stop pursuing it. On screen: "Stop asking" for a question, "Give it up" for a goal.
Code: `closedHow: 'let go'`.
Not: moving something to the Bin.
_Avoid_: "Let go" as a label anywhere

## What you keep

**Gem**:
An idea kept in your own words, made from a capture or written fresh; it comes back to you and can be tested in Review.
Code: `nuggets` table, tier `nugget`, view id `nuggets`.
_Avoid_: nugget, idea, insight (in the UI)

**Today's gem** (a gem a day):
The one thing you kept that comes up on a stamp in the corner of the screen the first time the Mac is opened each day.
Code: `src/main/daily-gem.ts` (which one), `daily-gem.tsx` (its window), `gem-stamp.ts` (the print), table `daily_gems`.
_Avoid_: daily card, gem of the day

**Writing**:
The place that holds the notes you keep and write out, in folders or at its top. One item in it is a note, kept there:
in every list, search result and the Bin it is named and grouped as a note ("Notes" in ⌘K and "Move to…"), never as a
kind of its own. In a sentence about one, “page” is fine (“a page of Writing”, “New page”).
Code: view id `articles`; a capture with `status` 'filed' (the old tier `article` was folded into captures on 18 Dec,
`main/one-note.ts`).
Not: Settings' Writing section (how writing in a note behaves), nor the keys for writing in a note (the "Editing" group).

**Article**: no longer a kind of its own. A longer piece in your own words is a note kept in Writing (see Writing).
_Avoid_: article, essay, post, document (in the UI)

**Question**:
Something you are still working out and are not ready to answer; you hold it open and add clues as they turn up.
Questions are their own section, as Tasks are (the owner, 20 Dec): a question is held in Questions, never in the Inbox
or Writing's tree. “Kind” › “Question” (or “Make it a question”) takes a note there, said “Now a question”, with Undo; a
note made a question and turned back goes where it was. Clue notes stay in Writing.
“Answered” settles it with one line of what you concluded, its Answer, kept on the question above its clues. “Keep the
answer as a note” keeps that line as a note in Writing too, listed with the question's clues.
Code: a note of `kind` `question` with status `asked` (`src/main/questions-apart.ts`); how it stood before is
`question_was`. Its Answer is `answer`, settled by `closed_at` and `closed_how`.
_Avoid_: open question, problem, inquiry

**Clue**:
A line kept under a question because it may help answer it ("a piece of the answer"). Taken off with "Remove the clue", which never goes to the Bin.
Code: a row in `glosses` on a question; `addClue`, `cutClue`.
_Avoid_: note, evidence, gloss

**Goal**:
A day you are aiming for and the road of days to it, kept in sight by a goal card on the desktop. For bigger things than a task: anything two weeks or shorter is a task over days (the Week digest's answer is one). Month and year digests keep a goal for the next span, so a year goal leads to month goals and a month goal to the week's task.
Reached ("Made it", "Cross it off") from anywhere, confetti falls over the screen once.
Code: tier `goal`; confetti `confetti.tsx`, played in the glow window on main's `haligtree:goal-made`.
_Avoid_: target, objective, milestone (a milestone is a step on a goal's road)

**Step** (on a goal):
A task that is part of a goal, picked in the task's "Goal" row, its menu's "Part of a goal", or the Week digest's "Part of:". Listed under the goal's road as its Steps ("3 steps, 1 done"). What is done on a step (ticked done, a thought in its Log, a focus session) is one of the goal's logs too, named by its task, and counts as the goal being touched; a digest's "Your goals" page counts it ("2 steps done · 1 added").
Untouched: a goal with nothing done on it or its steps in a span; the page says for how long ("Untouched for 3 weeks") and asks "Keep it" or "Give it up".
Code: `tasks.goal_id`, `goal_linked_at`; `goal:steps`, `goal:trail`, `goals:attention`; `task-goal.tsx`.
Not: a subtask (a step is a whole task of its own), nor the old checklist steps inside a task.

**Log**:
One dated line kept against a goal or a task: what you did, where it stands, what you think. All of them are its logs ("2 logs", "kept with its logs"); one is taken off with "Remove the log".
Code: goal logs are `glosses` rows; a task's thoughts and a focus session's log (`session_log`) read into the task's logs.
_Avoid_: journal, diary, update, entry, "the log" for the whole list

**Thought**:
One dated line kept beside a note, gem or other kept thing, without changing the note itself: what it means to you now. They pile up newest first under "Thoughts on this note"; the ; key adds one. On a question the same line is a Clue, on a goal or a task a Log.
Code: a row in `glosses`; `GlossTimeline`, `keepGloss`, word note id `gloss`.
_Avoid_: gloss, comment, annotation, "note on an item"

**Goal card**:
A goal's small card on the desktop, with the days left.
Code: `goal-beacon.tsx`, setting `goalBeacon`, word note id `beacon`.
_Avoid_: beacon

**Old captures**:
A few captures you never dealt with that come back as cards when quick capture opens (Settings: "Captures that come back").
Code: `rot-cards.tsx`, word note id `rot`.
_Avoid_: rot cards, rot

**Queue**:
What you mean to read next, in order.
Code: view id `queue`, `reading_queue`.
Not: Review's set of cards for today.
_Avoid_: reading list, backlog

**Checklist**:
A list of boxes to tick inside a note. A checklist line can be linked to a task and ticks with it.
Code: Tiptap `taskList` / `taskItem`.
Not: a Task.
_Avoid_: to-do list, todo

**Sticky note**:
A note or list stuck on the desktop, outside the main window.
Code: `sticky-note.tsx`.
_Avoid_: widget, pin

## Review

**Review**:
The daily session where cards come back to you for recall, graded Again, Hard, Good or Easy, and spaced so each returns just before you would forget it.
Code: view id `review`, `review_log`.
_Avoid_: study, flashcards, quiz (as the page name)

**Paused** (in Review):
A card taken out of Review until you bring it back ("Pause", "Back in Review"), offered when a card keeps slipping and on the Struggling shelf.
Code: `suspended`.
Not: Set aside (Tidy's wait for deciding day), nor a card put off with Not today (back tomorrow).
_Avoid_: set aside, suspended, resting

**Card**:
One thing to recall in Review: a gem, a word, or a line written as a card in a note.
Code: tier `card` for a line card; `Due`.
Not: a board card (a row in a note's board), a link card (a web page's preview), or a goal card (on the desktop). Say those in full.
_Avoid_: flashcard, item

## Tasks

**Task**:
Something to do, with an optional day, time, length, priority and subtasks; it may be a Step on a goal. Made in quick capture, in Today, from a note's line, or from captures. One not done yet is Open (Everything's chips: Open, Done, Both); counts say "6 open · 1 done".
Code: `tasks` table.
_Avoid_: todo, to-do, action, "To do" (as the state or a count)

**Today**:
The tasks due today and any that are late. Shown as a List, a Page or the Matrix (the same three words in the Display menu).
Code: view id `today`; the Page way is group `page`.
Not: Today's page.
_Avoid_: Written out

**Upcoming**:
Tasks with a day ahead of today, by day.
Code: view id `upcoming`.
_Avoid_: Scheduled, Future

**This week's tasks**:
This week's tasks, day by day, with how full each day is.
Code: view id `week`.
Not: the Week's page.

**Later**:
Tasks with no day yet: This month, This year and, at the foot, Maybe (a task typed “someday” goes there).
Code: view id `later`.
_Avoid_: Someday (as the page name), Backlog

**Routines**:
Tasks that repeat.
Code: view id `routines`.
_Avoid_: Habits, Recurring

**Matrix**:
Tasks in four boxes, urgent by date and important by flag. A way to show Tasks' "All" tab (every task) or Today (today's tasks only), turned on from each one's "More" menu; never a page of its own.
Code: `matrix-view.tsx`; the `group: 'matrix'` way of showing a task list. An old `matrix` view id lands on All tasks with the matrix on.
_Avoid_: Eisenhower, Quadrants, Priority grid

**I have 15 minutes**:
The open tasks short enough for the time you have.
Code: `fits.tsx`.

**For tomorrow**:
The box at the end of Today and Today's page after the evening hour, where each line becomes a task for tomorrow.
Code: `tomorrow-lines.tsx`.
_Avoid_: brain dump, worry list

**Focus session**:
A timed stretch of work on one task, shown on the session timer, with breaks between.
Code: `focus-pill.tsx`, `sessions`, `focus`.
_Avoid_: pomodoro, timer (a timer has no task), pill (in the UI: it is the "bubble")

## Days and seasons

**Today's page**:
One page a day: a line you write, with what you caught, finished and reviewed that day gathered under it.
Code: view id `day`, `day_pages`.
Not: Today (the task list), nor Today's "Page" way of showing tasks.
_Avoid_: daily note, journal

**Week's page** / **Month's page** / **Year's page**:
A week, month or year in a few lines, written and gathered like Today's page.
Code: view ids `weekpage`, `monthpage`, `yearpage`; `period_pages`.

**Close the day**:
The short evening pass: what got done, each open task sent to tomorrow, next week or the Bin, anything for tomorrow, one line for Today's page, and tomorrow's first task.
Code: `close-day.tsx`.
_Avoid_: wrap up, shutdown, end of day review

**Close the week**:
The weekly pass: how the week went and whether next week fits.
Code: `close-week.tsx`.

**Close the season**:
The part Close the week grows once a quarter, a season being three months: how the goals stand now the season is over.
Code: `season.tsx`.
Not: a screen of its own, nor a month's story (the Month's page field once called "Season of life").
_Avoid_: quarterly review, season of life

**Tidy**:
A few minutes tagging your latest captures.
Code: `openPass('tidy')`, `pass.tsx`.

**Deciding day**:
The day each week you decide what waited: keep it, finish it, or move it to the Bin.
Code: `openPass('decide')`.

**Set aside**:
A capture marked in Tidy (or on a card that has waited) to wait for deciding day. Only that.
Code: `back_at`, `comeBack`.
Not: Paused, in Review.

## Coming back

**Hint**:
Something you kept, shown back to you in quick capture now and then.
Code: `hint-card.tsx`, `hint_events`.
Not: what a page is for (the one line explaining a page the first time you reach it; the setting "What pages are for", code `pageHints`).

**Memory**:
A hint from around this day in an earlier year ("A year ago today"), the way Photos brings them back.
Code: `memory`.

**Postcard**:
How a memory and the pictures in notes look: a print in a black border on the desk. Always on since the Postcards setting was cut on 15 Dec.
Code: `memory-postcard.tsx`.
_Avoid_: polaroid, print (as the name)

## The app

**Home**:
Where the main window opens and things come back to you.
Code: view id `home`.

**Sidebar**:
The main window's list of pages, in four parts: those at the top, the **Tasks** group, the **Saved** group, and those at the bottom. A page switched off is not in the sidebar at all; G and its letter or ⌘K still opens it.
Code: `SECTIONS`, `sidebarParts`, settings `sidebarShown`, `sidebarOrder`.

**Open over the page**:
One thing (a note, a quote, a task, a goal, a question, a source, a PDF, a web page, an event) opened in a large panel that floats over the page you are on, as Arc and Dia open a link: live and editable, drawn by the same parts as its own tab, the page still in sight around it and never dimmed. Its bar has Back and Forward for links followed inside it, then “Open to the side”, “Open in a new tab” and Close. Esc, a click on the page, or Space on a list puts it away. Reached from “Open in…” on any thing's right click, ⇧⌥-click or a force click (the trackpad's hard press) on a row, card or link, and Space on the row the keys are on. Pages of the app (Home, Writing, Gems, Tasks, Settings) never open over the page.
Code: `OverPage`, `over-page.tsx`, `lib/over-page.ts` (`openOver`, `fitsOver`).
Not: “Open in a small window” (a window of its own on the desktop); the hover card a link shows (`PeekCard`, `page-peeks.tsx`, read only).
_Avoid_: peek, popup, preview, modal, overlay

**Recent (in the sidebar)**:
The last five notes you opened, under Pinned, today's first. "Show all" opens the Recent panel (⇧⌘Y) beside the page; the sidebar never grows past five. It can be hidden in Customize or from its heading's right click.
Code: `OpenToday`, `lib/open-today.ts`, setting `sidebarRecent`.
_Avoid_: Opened today, Opened before, Earlier
_Avoid_: More, "3 more", folds (retired)

**Saved**:
The sidebar group (and quick capture tab) for what you keep: Gems, Writing, Questions, Goals, Queue.
Code: group `Saved`; box tab id `kept`.
_Avoid_: Library, Kept

**Hal AI** (short: **Hal**):
The app's own helper: Writing help, typed answers checked by meaning, hints, cards from a chapter, names, insights in the Feed. It runs on Apple Intelligence, on this Mac, and only ever suggests. Say "Apple Intelligence" only for what the Mac needs ("Needs Apple Intelligence", its switch in System Settings).
Code: `needs: 'ai'`, `caps.ai`, `main/understand.ts`, `main/write.ts`, setting `aiStudy`.
_Avoid_: Apple Intelligence (for what the helper does), the model, the AI

**Changed elsewhere**:
What a save is told when the words it was made from are no longer the ones kept: the same writing was saved in another window, pane or way first. Your typing is folded in, or kept in the page's history with “Restore”; never written over the newer words.
Code: `saveWords`, `useSameWords`.
_Avoid_: conflict (in UI copy), overwritten, lost

**Book**:
One set of your notes, in its own data folder.
Code: data folder.
_Avoid_: vault, workspace, account

**Sandbox**:
Someone else's book full of examples, to look around in without touching your own.
Code: `--sandbox`, `sandbox.ts`.
_Avoid_: demo, playground

**Welcome**:
The two-minute start on a fresh install: the one key, your first capture, and a few questions whose answers set up the sidebar.
Code: `welcome*.tsx`.
_Avoid_: onboarding (in the UI)
