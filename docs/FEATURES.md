# Every Haligtree feature, written down

Work list items 72 and 8. The owner, 8 Dec: "there are quite a few features that are buried into the app and ive forgotten
they even are in there." This file is the answer to "what can it do, and does each thing work?" It has three parts:

1. What has and has not been tried (kept by hand, below).
2. The app's own feature list, 110 entries, each checked against the code (generated, below).
3. What is built but not on that list, and what is promised but not built (kept by hand, at the foot).

Everything the app can do, item by item (2,492: every page, right-click menu, note option, slash command, key and
Settings row, each with where it lives in the code), is in `docs/product/everything-it-does.md`, made from the code and
reviewed by a second reader on 15 Dec. This file is the shorter list of headline features with their cards.

The website's docs page (`/docs`, in the site repo `haligtree-site`) is drawn from the same list and adds a few basics.
When a feature changes, change `src/renderer/src/lib/powers.ts`, run `node scripts/features-doc.mjs` here, then
`npm run powers` in the site repo. A new feature on the list needs a demo under the same id in
`components/haligtree/power-demos.tsx` (`test/power-demos.test.ts` fails without it).

## What "checked" means here

A feature is **wired** when the code agrees with its card: the card has a demo; the page it opens exists; the Settings
section and the setting it points at exist; every button or menu name in its words is somewhere in the app's own strings; and
every key it names is handled somewhere other than the list. That is a read of the code, run by
`scripts/features-doc.mjs` (`--check` fails when one breaks). It does not click anything. On 15 Dec all 112 were wired (on 11 Dec, 110, after
one fix, below).

**Tried by a person on a real Mac: none, in this pass.** Nobody can drive a Mac's own boxes, microphone or Spotlight from a
test without taking over the owner's screen, so this needs the owner or a quiet Mac. The nearest thing that exists is the
archived probe set `qa/archive/powers-claims.mjs` (parts a, b and c), which does every card's "Try it" in the sandbox and
reads back what happened. Its last known results (`docs/product/probe-verdicts-2.md`, `docs/HANDOVER.md`): part a 54 of 55
(one step clicked the page first and so opened a note), part b failed on setup (the day's new-card allowance was used up),
part c stopped at the card for the old Check back kind (folded into “Remind me…” with “Ask me then” on 15 Dec). None has been run since the 10 Dec test cleanup; the lead can run them once
(`PARTS=a,b,c node qa/archive/powers-claims.mjs`, built app, sandbox).

### Found and fixed in this pass

- "Send files from Finder" said “Send to Haligtree” in its first line. The Finder entry was renamed “Send files to Haligtree”
  on 10 Dec (item 47: macOS finds a service by its name, and two with one name sent a file to the words' handler and lost
  it). The line now says the new name.

### Not tried, and why it might not work

| Feature | What is known |
| --- | --- |
| Your notes in Spotlight (`spotlight`) | Built: `native/spotlight.mm`, `resources/spotlight.node`, `src/main/spotlight.ts`. Notes go into the Mac's own index a minute after the app starts, then every five minutes; private and `#bit` notes, the Bin and study cards never. Choosing one opens it (`index.ts:1093`). Only the installed app indexes: a dev build, and the sandbox, never do, so it cannot be seen from `npm run dev`. Nobody has searched for a note in ⌘Space and opened it. Held off the site (RETAKE.md). To try: install the built app, wait two minutes, press ⌘Space, type words from a note. |
| Send to Haligtree, from any app (`services`) | Item 47, 10 Dec: words from `NSPerformService` landed as a quote on a packaged app on an isolated data folder. Not seen through a real right-click menu in a browser; the name of the page it came from ("Dia") was not seen. With `npm run dev` also running, macOS starts the built app as a second copy and the box opens empty (the owner's setup only). Held off the site. |
| Send files from Finder (`finder`) | Same item: a PNG landed in Files from the real services call. Not driven from a real Finder right-click. Held off the site. |
| Record a call or lecture (`calls`), Words in your pictures (`picturewords`), Words in a paused video (`videotext`), A scanned book you can search (`scan`), Translate on this Mac (`translate`), Faces framed (`faces`), Writing help (`writinghelp`), A name for a note with none (`untitled`) | These lean on the Mac's microphone, Vision, Translation or Apple Intelligence. They are marked with the Macs that get them (the Needs column) and are never shown as working on a Mac that lacks them. The Mac's permission boxes were never seen in a test. |
| Hidden from screen recordings (`recordings`) | Its own words say "some recorders still show it, so try yours once." |
| Collect what I copy (`collect`), Quick capture from any app (`box`), Sticky notes (`stickies`) | Global keys (⌃⌥⌘C, ⌘., ⌃⌥⌘N) are registered in `src/main/index.ts`; macOS can refuse a key another app owns, and then the card's key does nothing. |

## The list (generated)

Edit `src/renderer/src/lib/powers.ts`, not this part. Run `node scripts/features-doc.mjs`.

<!-- features:start -->

129 features in 7 groups, read from `src/renderer/src/lib/powers.ts` by `node scripts/features-doc.mjs`. 129 pass every code check; 0 are flagged in the last column.

### Writing (22)

A note is more than a page of text.

| Feature | What it does | How to try it | Keys | Needs | Code check |
| --- | --- | --- | --- | --- | --- |
| Properties `properties` | Give a note a name and a value, like Author or Rating, and a tag can bring its own to every note it is on. | In any note, type Author:: Ursula Le Guin on a line of its own and press ↵. | ⌥⌘P |  | wired |
| Kinds `kinds` | Every note is a Note, a Task, a Quote, a Term, a Link or a Question. Change it under the title and the note goes where that kind lives. | Open a note, press the word under its title that says “Note”, and pick “Quote”. | ⌃L |  | wired |
| Dates lit as you write `dates` | A date or a time in a note lights up as you type it, and resting on it says the day it means. | In any note, write “Essay due Friday 3pm” and rest the pointer on the date. |  |  | wired |
| Offers from your own notes `offers` | Under a note, one quiet line offers what your other notes share with it: a link, a folder, a tag or a person. | Write a few lines that name another note’s title, then stop typing for a moment. |  |  | wired |
| Writing help `writinghelp` | Hal AI on your Mac fixes the slips in the words you pick, and ↵ takes the fix while Esc keeps yours. | Pick a few sentences in a note and choose “Writing help” on the bar over them, or press ⌃⌘W. | ⌃⌘W | Apple Intelligence (Apple silicon, macOS 26) | wired |
| A name for a note with none `untitled` | A note that starts with a picture or a long paragraph is offered a name by Hal AI, and ⌘Z takes it back. | Open a note that starts with a picture, or with a whole paragraph, and wait a moment. |  | Apple Intelligence (Apple silicon, macOS 26) | wired |
| Drawings and graphs, full screen `drawings` | Draw or plot a graph right inside a note, then open it full screen when it needs the room. | In a note, type /drawing or /graph on a new line, then press the arrows in its corner for the whole screen. |  |  | wired |
| Lists become a board `board` | A note of headings with lists under them flips into columns of cards, and back again. | Open a note of headings with lists under them, or of bullets with bullets under them, then press ⌥⌘B. | ⌥⌘B |  | wired |
| Every version, a slider away `versions` | Drag back through what a note has been: a version is kept every ten minutes you write, and before any big cut. A note with more than a hundred keeps its first draft, all of today’s, and fewer of those between. | Open a note, then “Version history” in its ··· menu. |  |  | wired |
| Tilt and mirror a picture `tilt` | Pull just outside a corner to tilt a picture, pull a side through to the other side to mirror it, or tape it to the page as a print. The words make room. | Click a picture in a note, then pull from just outside one of its corners. | ⌥[ ⌥H |  | wired |
| Read it to me `readaloud` | Your Mac reads a note, a Journal day or the words in a picture aloud, lighting each word as it says it. | Open a note, press ⌘K and choose “Read it to me”. | ⌘K |  | wired |
| Find and replace `find` | Find a word in a long note and change every one of them at once. | In any note, press ⌥⌘F. | ⌥⌘F |  | wired |
| Other names for a note `aliases` | Give a note its nicknames, and search, ⌘K and @ links find it by any of them. | Open a gem, click “Details” at its top right, open “Also called”, and add a name. |  |  | wired |
| Words that narrow a search `searchwords` | In ⌘K, kind:quote finds only quotes, rating:5 what you gave five stars, author:le guin what Le Guin wrote: any property works, in a list’s search too. | Press ⌘K, type rat, and pick “Search by rating”. “Search by…” under the box lists every one your notes have. | ⌘K |  | wired |
| Mistakes underlined `proofread` | A blue dotted line under words is a likely slip: point at it to see why, right-click it for the fix. “Proofread” goes through a whole note, one slip at a time. Both read your words on this computer only. | In a note of Writing, open its “⋯”, then “Writing tools”, and turn on “Mark mistakes as I write”. |  |  | wired |
| Blocks from a few characters `typedmarks` | Start a line with - [ ] for a box to tick, # for a heading, > for a quote or [!tip] for a callout. In a line, ==words== are highlighted, $$x^2$$ is maths and [^1] a footnote; [TOC] is the note’s contents. | On an empty line, type [!tip] and a space. |  |  | wired |
| Sums as you type `calc` | Write a sum and an equals sign, and the answer appears; Tab keeps it. Name a number to use it again, and turn 5 km in mi or $40 in EUR. | Type lunch = 25, then lunch * 2 = on the line under it. |  |  | wired |
| Fold a heading `fold` | Tuck everything under a heading out of the way while you work on the rest. | Put the cursor in a heading and press ⌥⌘[. | ⌥⌘[ |  | wired |
| Merge two notes into one `merge` | Merge one note into another, found by its words, and both sets of words stay. | Open a note’s “Details”, choose “Merge into another note…” and type a few of the other’s words. |  |  | wired |
| #bit keeps it to yourself `bit` | Tag a note #bit and it stays blurred in every list until you point at it. | Tag a note #bit, then point at it in a list. |  |  | wired |
| Faces framed `faces` | Wherever a picture is cut to a circle or a square, your Mac centres the cut on the face in it. | Give a person a photo: their round face is centred on them. |  |  | wired |
| Obsidian embeds come with it `embeds` | Paste a note with ![[picture.png]] in it, and the pictures and files it points to come in too. | Paste a note with ![[a picture]] into any page. |  |  | wired |

### Catching (15)

Quick capture does more than keep words, and the notes you already have come in whole.

| Feature | What it does | How to try it | Keys | Needs | Code check |
| --- | --- | --- | --- | --- | --- |
| Quick capture, from any app `box` | One key opens quick capture over whatever you are doing, and ⌘↵ puts it away, noting the app you were in. | Write anything and press ⌘↵. | ⌘. |  | wired |
| Collect what I copy `collect` | Turn it on, and everything you copy in any app goes into one note until you turn it off. | Press ⌃⌥⌘C, copy a few things in any app, then press ⌃⌥⌘C again. | ⌃⌥⌘C |  | wired |
| Send to Haligtree, from any app `services` | Pick words in any app, right-click and choose “Send to Haligtree” to keep them as a quote, with where they came from. | Pick some words in Safari, right-click them, and choose “Services”, then “Send to Haligtree”. |  |  | wired |
| Share to Haligtree, from Safari, Dia and most apps `share` | Share a page, or words picked on it, to Haligtree: it keeps the page’s exact address and name, as a quote or a link. | In Safari or Dia, click Share, then “Haligtree”. Not there? Turn it on in System Settings, Extensions. |  |  | wired |
| Record a call or lecture `calls` | Your microphone and your Mac’s sound kept as a page, each voice told apart, with nothing sent off this Mac. | Press ⌃⌥⌘M, or press ⌘K and choose “Record a call or lecture”. | ⌃⌥⌘M |  | wired |
| A voice note that writes itself down `voicenote` | Your Mac writes what you said under the recording and, with Hal AI on, names it by that. Click its name to change it. | Press ⌘K, choose “Record a voice note”, and say what is on your mind. | ⌘K |  | wired |
| Letters to future you `letter` | Add @1y, @6m or @2w to a note and it stays out of sight until then, then comes back on Home. | Type Will I still want the farm? @1y and press ⌘↵. | ⌘. |  | wired |
| Who said it, read from the words `credit` | End a quote with a dash and a name, then where it is from, and both are filled in for you. | In quick capture, type “So it goes.” - Kurt Vonnegut, Slaughterhouse-Five. | ⌘. |  | wired |
| The idea that keeps coming back `comingback` | Catch the same thought three times, in much the same words, and Haligtree puts it in front of you. | Write the same idea three times in much the same words, and it turns up in the Journal, under its tasks. |  |  | wired |
| Words in your pictures `picturewords` | Your Mac reads every screenshot, slide and photo of handwriting, so ⌘K finds a picture by what it says. | Press ⌘K and type a word written in one of your pictures. | ⌘K |  | wired |
| Words in a paused video `videotext` | Pause a video, your own or a YouTube one in a note, and the words in its frame can be picked, to copy them or look them up. | Open a video in Files, pause it, and choose “Live Text” at the frame’s top corner. |  |  | wired |
| Pinch Files, as in Photos `pinch` | Pinch the pictures in Files to see fewer and larger or more and smaller, down to a mosaic of every one. | In Files, pinch the pictures in or out with two fingers on your trackpad. |  |  | wired |
| An Obsidian vault or Notion export `vault` | Bring a whole folder of notes in at once, with its links and properties kept. “Undo import” takes it all out again, now or later from File › Import. | In Settings, “Import and backups”, choose “Obsidian or Notion…” and pick the folder. It is only read. |  |  | wired |
| Highlights and cards `files` | Bring in Readwise and Kindle highlights, Markdown files, bookmarks and Anki cards. | In Settings, “Import and backups”, choose “Files…”. |  |  | wired |
| A scanned book you can search `scan` | A PDF of pictures of pages is read by your Mac, so you can search, highlight and listen to it like any other. | Open a scanned PDF and choose “Read the text on these pages”. |  |  | wired |

### Reading and questions (10)

Books and the questions you are holding open.

| Feature | What it does | How to try it | Keys | Needs | Code check |
| --- | --- | --- | --- | --- | --- |
| Questions you are holding `questions` | Keep a question open for weeks while clues gather under it, until you can answer it. Any note becomes one: press its kind, under the title, and pick “Question”. “Write from this question” starts a note with its clues beside it to quote from. | Open a question and add a clue. |  |  | wired |
| Add a clue to a question `clue` | In quick capture, start with + and a question’s or a goal’s name, and what you write joins it. | In quick capture, type + and the start of a question’s name. | ⌘. |  | wired |
| A reading queue `queue` | Line up what you mean to read, then read it one after another with “Up next” under the page. | Right-click a note, point at “Reading queue”, and choose “Add to queue” or “Read next”. | G B |  | wired |
| Your books `books` | Every PDF and EPUB as a cover, with All, Want to Read, Finished and your own collections beside them. | Open Books and right-click a cover. | G ; |  | wired |
| A ribbon to keep your place `ribbon` | Lay a PDF’s one ribbon on a page and the book opens there, and ⇧⌘D takes you back to it. | In a PDF, right-click a page and choose “Lay the ribbon here”, or press ⌘D. | ⌘D ⇧⌘D |  | wired |
| Your pace through a book `pace` | After two days with a PDF, it says the day you will finish at the pages a day you read. | Read a PDF on two different days, then look under it on Home. |  |  | wired |
| Translate on this Mac `translate` | Words picked in a book, a web page or a picture, put into your own language by your Mac, with nothing sent anywhere. | Pick some words in a PDF, right-click them and choose “Translate”. |  | macOS 26 and later | wired |
| Look it up from ⌘K `lookitup` | In ⌘K, w and a word searches Wikipedia alone, wikt Wiktionary, pg Project Gutenberg and sep the Stanford Encyclopedia; define and a word gives its meaning. | Press ⌘K and type w stoicism, or define ephemeral. | ⌘K |  | wired |
| #book: stars and a takeaway `book` | Tag a note #book to give it a reading status, a rating out of five and what you will keep from it. | Tag a note #book, then give it stars under “Details” at the top right. |  |  | wired |
| A map of what links to what `map` | Every note you have linked, drawn as dots and lines. | Open the map and click a dot. | G X |  | wired |

### Remembering (30)

What you keep comes back, so it stays with you.

| Feature | What it does | How to try it | Keys | Needs | Code check |
| --- | --- | --- | --- | --- | --- |
| Gems come back to you `review` | Give a gem a question and it returns as you start to forget it, and waits longer each time you remember it. | Answer from memory, then say how well it came back. |  |  | wired |
| A gem a day `dailygem` | The first time you open your Mac each day, one thing you kept comes up in the corner, printed as a stamp. Press it to open it and again for its note; a question keeps its answer covered until you press. “−” has it wait at the screen’s edge until midnight, and “Today’s gem” in the menu bar brings it back. | Open your Mac tomorrow morning and press the stamp in the corner of the screen. | Esc ⌘Z |  | wired |
| Where your gems came from `camefrom` | Over your gems, a ring shows what you made them from: PDFs, books, web pages, people. Press a part and it opens, down to one book and the gems you made from it. | Open Gems and press a part of the ring at the top, then a book in it. |  |  | wired |
| Lines that could be gems `gempicks` | A folder offers the lines in it worth keeping, and ↵ keeps one as a gem while ⌫ lets it go. | Open a folder in Writing: when lines in it could be gems, its head offers to show them. | ↵ ⌫ |  | wired |
| Cards written in a note `linecards` | Write a line as question :: answer in any note and it becomes a review card, kept in step as you edit it. | Type a line like Capital of Peru :: Lima in any note. |  |  | wired |
| Paste a list, get cards `listcards` | Paste lines of “term - meaning” into any note and a notice offers to make each one a card. | Paste a few lines like Ephemeral - lasting a very short time. |  |  | wired |
| Terms and their meanings `glossary` | Keep a word with what it means; once you mark it to remember, Review asks you for it until it sticks. | In quick capture, write a word, pause for its meaning, take it with Tab and press ⌘↵. |  |  | wired |
| Fill in the blank `cloze` | Blank out a few words in a gem, and Review asks you to fill them back in. | Open a gem, select a word or two, click “Details” at its top right, then “Blank the selected words”. |  |  | wired |
| Behind the answer `context` | Add the picture and the story behind a gem, and Review shows it after the answer so it still makes sense. | Open a gem, click “Details” at its top right, and open “Behind the answer” to fill it in. |  |  | wired |
| Learn mode `learnmode` | New cards asked first as a choice of answers, then written out, until each is learnt and joins the schedule. | In Review, choose “Learn” at the top, beside “Extra rounds”; it says how many cards are not studied yet. | 1 2 3 4 |  | wired |
| Type the answer `typed` | Type your answer before you look, and Hal AI checks it by what it means and suggests a grade; the grade is yours. | In Review, type your answer in your own words before turning the card, then press ⌘↵. | ⌘↵ | Apple Intelligence (Apple silicon, macOS 26) | wired |
| A hint, not the answer `hint` | Stuck on a card, H gives a nudge built from the answer, never the answer itself; press it again for a stronger one. | Stuck on a card in Review, press H. | H | Apple Intelligence (Apple silicon, macOS 26) | wired |
| Ask another way `anotherway` | A on a card opens a new one under it with the same context, source and tags, so you write only the new question. | Press A on a card in Review. | A |  | wired |
| Choose a card’s picture `cardpicture` | Every card is printed with a picture: its own, one of its deck’s, or a pattern from the deck’s name. Choose another for one card or for a whole deck. | In Review, right-click a card or a deck and choose “Choose picture…”. |  |  | wired |
| Your year of study in 3D `studyyear` | A column for every day you reviewed cards. Press a day to bring it close, drag or scroll to move along the year, and hold ⇧ as you drag to turn it. | In Review, open “Decks” and choose “In 3D” over the year. Press a day, then drag or scroll. | ⇧ ← → ↵ Esc |  | wired |
| Star a card `star` | Press S to star a card, and “Starred” under “Extra rounds” gives your starred cards a round of their own. | Press S on a card in Review. | S |  | wired |
| Extra rounds by focus `practice` | “Extra rounds” at the top of Review opens short extra rounds: weak spots, ones still being learnt, old ones or new ones. | Choose “Extra rounds”, then a round of up to ten. Only a grade moves a card’s next date. |  |  | wired |
| Cards that keep slipping `slipping` | Miss a card a fourth time and Review offers to rewrite it, split it in two or pause it. | Every card missed four times or more, with a way to pause it or bring it back. | 1 2 3 |  | wired |
| Five cards from a chapter `chaptercards` | Hal AI drafts five cards from the chapter you are in, your highlights first, and none is made until you keep it. | In a PDF, choose the sparkles button in the reader’s bar, or right-click a page. |  | Apple Intelligence (Apple silicon, macOS 26) | wired |
| Blurt a tag `blurt` | Write all you remember about a tag in five minutes, then see which of its gems you left out. | Open a tag, choose “Study”, then “Blurt: write all you remember”. |  |  | wired |
| Practise without counting `practisetag` | Go through a tag’s cards one after another, the answer on Space, with nothing graded or scheduled. | Open a tag, choose “Study”, then “Practise its cards”. | Space J K |  | wired |
| Pause a tag, or keep it ticking `tagpriority` | Set a tag to “Maintaining” and its cards keep coming back but no new ones start; “Paused” stops them all. | Open a tag, choose “Manage”, then “Maintaining” or “Paused”. |  |  | wired |
| Wrong? Keep the truth `wrong` | When something you saved turns out wrong, write what is true, and the old one stays, marked “Replaced”. | Open a gem’s “Details”, open “Wrong?” and choose “This turned out wrong…” to write what is true. |  |  | wired |
| Keep showing me, or pause it `suspend` | Pause a gem until you want it back, or have one with no question come back often. | Open a gem’s “Details”, open “Comes back” and choose “Not at all”, or “Often” if it has no question. |  |  | wired |
| A card’s own history `strength` | Every gem you review keeps its dated grades, and a line of how long it would hold after each one. | Open a gem you have reviewed, click “Details”, and open “Comes back”. |  |  | wired |
| How it decides `howitdecides` | Under the grades, a fold says in plain words why this card comes back when it does. | Turn a card over in Review and open “How it decides”. |  |  | wired |
| Review fitted to your memory `fit` | After a thousand reviews, Haligtree works out how long a new card lasts for you. | In Settings, Review, choose “Fit now” once you have a thousand reviews. |  |  | wired |
| Days in a row, rest days in hand `daysinarow` | Review counts the days in a row you reviewed, and each full week banks a rest day, so one day off never ends the run. | The count sits at the top left of Review, and under Done, once you have two days in a row. |  |  | wired |
| A reminder to review `reviewreminder` | At the time you pick, a notification says how many cards are due, and stays quiet when none are. | In Settings, turn on “Review reminder” and pick a time. |  |  | wired |
| Learn Haligtree by reviewing it `learnhaligtree` | One click adds about twenty cards on what Haligtree does without showing it, a few a day. | Add the deck here, or from Getting started. |  |  | wired |

### Tasks and time (30)

Tasks, timers and goals that check in on you.

| Feature | What it does | How to try it | Keys | Needs | Code check |
| --- | --- | --- | --- | --- | --- |
| Write out your day `writeday` | Write Today’s list a task a line: ↵ for the next, ⇥ for a subtask, and O on a task starts one under it. | On Today, click the space under the list, then write a line and press ↵. | O ↵ ⇥ |  | wired |
| A task read from plain words `taskwords` | Say when as you would aloud: tomorrow 5pm, by friday, end of month, every other monday until June, snooze until friday, someday, or p1 for urgent. | Type Passport 3 March get ready 2 weeks before. |  |  | wired |
| A day, or the time you have, in ⌘K `askk` | Type a day in ⌘K to go to it on the Calendar, 20 min for the tasks that fit it, or focus 20m to start a session at once. | Press ⌘K and type christmas, or 20 min. | ⌘K |  | wired |
| Tell a task what to do `tellit` | With a task or an event picked on the Calendar, ⌘K does what you type to it: friday 3pm, +1h, 45 min, every last friday, duplicate to next week, delete. | Click a task on the Calendar, press ⌘K and type +1h. | ⌘K |  | wired |
| Put it in a project with > `projectpicker` | Type > in a task and pick a project from the list that drops down, or name a new one. In quick capture, a folder’s name keeps a note there. | Type a task, then > and the start of a project’s name, and pick it from the list. | > |  | wired |
| Priority on the tick `prioritytick` | A task’s tick wears its priority, red for Urgent, orange for High and blue for Medium, so the list reads at a glance. | End a task with !!! for Urgent, !! for High or ! for Medium. | !! |  | wired |
| A project as a board `projectboard` | See a project as columns, one for each section and “Done” last, and drag a task across to move it or tick it. | Open a project and choose “Board” at its top. |  |  | wired |
| Goals with a road there `goals` | Each goal has checkpoints on the way, steps under each one, and practices for every week. The list names the next checkpoint and your last log. S adds a checkpoint, L writes a log, → opens a goal’s checkpoints in place and ← folds them. | Right-click a task and choose “Turn into a goal…”. | G E |  | wired |
| Goals by day, week, month and year `goaltime` | What all your goals ask of one day, a week you rearrange by dragging (⌥← and ⌥→ on a card), a month with a line a day, and a year whose checkpoints you slide along. ← → go back and forward, T comes back to today. | In Goals choose “Week”, and drag a session to another day. | ← → T ⌥← ⌥→ |  | wired |
| Routines `routines` | Say every day, every Monday or every 3 days, and the task comes back by itself. | Type a task that ends with every Monday. | G O |  | wired |
| Practise a routine `practiseit` | Turn on “Practise it” on a repeating task, and at its time it offers the timer (“Start”, or “Try 5 min” to begin with), then asks “What stuck?”. | Open a repeating task and turn on “Practise it”. |  |  | wired |
| Later, not lost `later` | What has no day yet waits in This month, This year or Maybe. | Type a task that ends with this month, then in Later press F and group “By list”. | G Z |  | wired |
| Eisenhower matrix `matrix` | Your tasks in four boxes, by how soon and how much they matter. | Drag a task to another box, or pick one with J and K and press 1 to 4. | G Q |  | wired |
| 1-3-5 `135` | Lay Today out as one big thing, three medium and five small, in the order you give them. | In Today, press F and pick “1-3-5” under “Grouping”. |  |  | wired |
| A task over days `overdays` | Say monday to friday, or for 3 days, and one task runs over them all. Its circle, or E, puts a dot on each day you touched it; on the last day it finishes the task. | Type Paint the shed monday to friday, then press its circle. | E |  | wired |
| Eat the frog `frog` | Mark the one task to do first, and it leads Today until the day is out. | Right-click a task and choose “Date”, then “Do this first today”. |  |  | wired |
| How long a task takes `lengths` | Write ~30m on a task (or ~2p, two rounds of 25 minutes), and with planning hints on, Today sets the hours planned beside the hours left. | Type a task that ends with ~30m. |  |  | wired |
| Reminders, loud or quiet `remind` | End a task with !alert to be interrupted, !quiet to have it counted in the menu bar, or !pull to see it only when you look. | Open a task to set how it reminds you, or add !alert, !quiet or !pull as you write it. |  |  | wired |
| A task in your Reminders `reminders` | Put a task in your Mac’s Reminders to have it on your phone, and a tick in either place ticks both. | Right-click a task and choose “Add to Reminders”. |  |  | wired |
| Tags that make a task `tagtask` | Mark a tag as one that makes tasks, and anything you write with it lands in your tasks. A tag’s own page lists every task that wears it, ready to tick, with those in Maybe folded under them. | Open a tag, choose “Manage”, turn on “Tagged notes become tasks”, and pick a day beside “dated:”. |  |  | wired |
| One task from many notes `onetask` | Pick a few notes that are really one job, and turn them into one task that links back to each. | ⇧-click a few rows to pick them, then ⌘K and “Make one task”. | ⌘K |  | wired |
| Lines into tasks `linetasks` | Make several lines of a note tasks at once, each line keeping a box that ticks with its task. | Select three lines in a note and choose “3 tasks”. |  |  | wired |
| A reminder that asks `checkback` | Give a decision or a trial a day and a question, and on that day Haligtree asks you on Home and keeps your answer. | In a note’s details, choose “Remind me…”, write the question under “Ask me then” and pick a day. |  |  | wired |
| Close the day `closeday` | Each evening, a short look back sends each open task to tomorrow, next week or away, and picks tomorrow’s first. | Press ⌘K and choose “Close the day”. | ⌘K |  | wired |
| Welcome back `away` | Back after hours away, one line says what came due, and a day your Mac slept never breaks a streak. | On, unless you turn it off here. |  |  | wired |
| Timers in plain words `timer` | Type 5m tea in quick capture, or start 25m email, and a timer starts, with a bell when it is done. | Type 5m tea and press ⌘↵. | ⌘. |  | wired |
| Focus on one task `focus` | Start a session on a task, and its timer stays on your screen until you are done. Press the timer and it opens. | Open a task, choose “Start a focus session”, then “Start”. |  |  | wired |
| Focus rounds `rounds` | Type 4x25 in quick capture for four 25-minute rounds with breaks between, a dot for each on the timer; 4x25/10 makes each break ten minutes. | Type 4x25 essay and press ⌘↵. | ⌘. |  | wired |
| Where you pick up `pickup` | As a focus session ends, say where you will pick up, and the task shows it when you next open it. | Finish a focus session, and answer “Where do you pick up next time?” |  |  | wired |
| The five-second rule `countin` | A session counts 5, 4, 3, 2, 1 with a tick each before its clock starts. “Count in a session” in Settings turns it off. | Start a session on a task, and be at it by the time the count is done. |  |  | wired |

### Days and seasons (11)

Days add up to weeks, months and seasons.

| Feature | What it does | How to try it | Keys | Needs | Code check |
| --- | --- | --- | --- | --- | --- |
| A page for every day, week and month `pages` | Write on today’s page in the Journal, then step back to the week, the month and the year. | Switch between “Day”, “Week”, “Month” and “Year” at the foot of the Journal. | G P |  | wired |
| Your month’s digest `wrapped` | Your week, month or year on one page, in your book’s own numbers: what you wrote, added, read and remembered. Each is kept as it was the day it was made: ⌘K, then “Your digests”, lists them all, and “Save as PDF” makes one a file. | Press ⌘K and choose “Your month’s digest”. | ⌘K |  | wired |
| Am I changing over time? `stats` | Stats sets fourteen counts beside the same length of time before: notes, words, cards, pages, focus, tasks and goals. Open a line under a number for everything behind it. With the bars in focus, ← and → go along them and ↵ opens that digest. | Press a bar for the digest of its week or month. |  |  | wired |
| The month at a glance `calendar` | Each day on the Month page shows whether it has a page, your reviews, its marked days and the cards to come. | What each mark means. Click a day to open it. | G M |  | wired |
| An event in one line `eventwords` | Write a new event as you would say it, and the day, the hours, who is coming, the place after @ and every other friday are all read from it. | On the Calendar, make a new event and type Lunch with Sam fri 1-2pm @Cafe. |  |  | wired |
| Mark a day `milestones` | Give a day a purpose, like Exam or Mum’s birthday, and count down to it from the Journal and the menu bar. | Right-click any day on the year, month or week, or type !milestone Exam on 3 Dec in quick capture. |  |  | wired |
| Your year, month by month `year` | Write “The month's story” on each month’s page, and see the year as the story it was. | Write “The month's story” on a month’s page, and it shows here. |  |  | wired |
| Your week, in a paragraph `weekparagraph` | Hal AI writes your week in a few sentences from its notes as you open its page. It goes in the summary only when you say; until then the Calendar shows it, marked as Hal AI’s. | Open the Week page: it is written as the page opens. |  | Apple Intelligence (Apple silicon, macOS 26) | wired |
| Your Mac’s calendar `maccalendar` | Your calendar’s events in Today and the week, read only, once macOS has asked you. | In Settings, turn on “Your Mac's calendar”. |  |  | wired |
| Close the day at sunset `sun` | Close the day and the scenery’s light follow the sun where you are, from your time zone, never your location. | In Settings, set “Close the day” to “At sunset”. |  |  | wired |
| A weekly digest `digest` | On Sundays, your week’s digest arrives on Home and a notification says it is ready: what you wrote, added, read, remembered and finished. | On by default; turn it off here. |  |  | wired |

### Windows and your Mac (11)

Haligtree outside its own window.

| Feature | What it does | How to try it | Keys | Needs | Code check |
| --- | --- | --- | --- | --- | --- |
| Sticky notes on your desktop `stickies` | Put a note or today’s tasks on your desktop like paper. Folded, each is a ring at the edge of the screen: press Today’s and tick your tasks right there. ⌃⌥⌘N hides or shows them all. | Right-click a note in Writing and choose “Stick on the desktop”. Today’s page has it for its tasks. | ⌃⌥⌘N |  | wired |
| Splits and tabs `split` | Press ⌘\ to split the page, or ⌥⌘\ to pick what opens beside it, each side with its own tabs. | Press ⌥⌘\, type the name of a page, then ↵. | ⌘\ ⌥⌘\ ⌃Tab |  | wired |
| A note in its own window `window` | ⌥⌘-click a note in a list to open it in a window of its own, beside whatever you are doing. | ⌥⌘-click a row to open it in its own window. |  |  | wired |
| Your notes in Spotlight `spotlight` | ⌘Space finds your notes by their words from anywhere on your Mac, private and #bit notes never among them. | Press ⌘Space and type a few words from one of your notes. |  |  | wired |
| Send files from Finder `finder` | Right-click any file in Finder and “Send files to Haligtree” puts it in Files, or makes Markdown and text a note. | In Finder, right-click any file, then Quick Actions or Services, “Send files to Haligtree”. |  |  | wired |
| Hidden from screen recordings `recordings` | Hidden, Haligtree is left out of a shared screen while you still see it: one switch for every window. | Before you share your screen, turn on “Hide from recordings” in Settings, or from ⌘K. |  |  | wired |
| Safe mode `safe` | One key stops hints, old captures and favorites coming up on their own, for when someone is looking over your shoulder. | Press ⌥⌘S, and again to come back. | ⌥⌘S |  | wired |
| The timer where you want it `notch` | Drag the session timer onto the strip at the screen’s edge, up into the Mac’s notch, or leave it floating. Right-click it to send it there. | Start a focus session, then drag its timer to the edge of the screen. |  |  | wired |
| Lock a note `lock` | Lock a note as read only, so a stray key cannot change it. It stays locked in every window until you unlock it. | In a kept note’s ⋯ menu choose “Lock this note”; in quick capture, “Lock” in the gear menu. |  |  | wired |
| One Bin, with Restore `bin` | What you move to the Bin waits in one place, each with “Restore”, until you hold to empty it. | Press G D. | G D |  | wired |
| What’s new `news` | After an update, Home shows what changed once, and ⌘K opens the whole list any time. | Press ⌘K and choose “What's new”. | ⌘K |  | wired |

<!-- features:end -->

## Built, but not on the list yet

These work (by the work list) and have no card on "What Haligtree can do" yet, so the in-app list and the website's docs
page do not say them. Adding a card needs a demo each (`power-demos.tsx`), so they wait for that.

| Feature | Where it is | Item |
| --- | --- | --- |
| Journal moods, placed on a five-step scale by the Mac's own model (Apple Intelligence Macs) | `src/main/day-moods.ts`, the digest's “How the days felt” | 58 |
| A drawn sun, cloud, rain, storm or snow on each Calendar day and Journal day, and the day's weather under Today's name | `components/haligtree/sky.tsx`, `src/main/day-sky.ts` (MET Norway's forecast, free with credit under NLOD / CC BY 4.0) | 59 |
| Where you wrote it: each Journal day keeps its town (Mac only, off to start) | Settings › "Where you wrote it", `native/where.swift` | 63 |
| The Mac's Thesaurus, a "Like:" line of similar words under a word's meaning, offline (Mac only) | `native/thesaurus.swift`, `src/main/mac-thesaurus.ts` | 64 |
| Lock private notes with Touch ID or your Mac's password (Mac only, off to start) | Settings › "Lock private notes", `private-gate.tsx`, `src/main/private-lock.ts` | 65 |
| Links that land on the exact sentence (`#:~:text=`), with Settings › "Keep the words you had picked" on | `src/main/captures.ts` | 66 |
| One number on the Dock icon: cards due (to start), tasks due today, or none (Mac only) | Settings › "Dock number" | 70 |
| "Keep what you wrote as a note" when a task with real writing in its notes is done | `src/main/task-notes.ts` | 48 |
| "Like this note" says why ("Both say “rye”, “starter” and “flour”") | `src/main/likeness.ts` | 52 |
| A page's own width from its "…" menu (“Look”, then Narrow, Wide or Full), and a margin for notes beside a note's blocks | `note-extras.tsx`, `extensions/margin-notes.ts` | 108, 109 |
| A note's menu in the owner's islands (19 Dec): an Inbox item has “Kind”, “Move to Writing”, “Move to folder in Writing…” and “Add to a question as a clue…”; a note in Writing has “This note”, “Where it goes”, “Study and questions”, “Open and look” and “Keep a copy”. The folder picker finds a folder, offers “Writing, at the top”, the folders “Used lately” and “All folders” as a tree | `capture-list.tsx` `captureMenu`, `lib/one-or-many.ts` `noteIslands`, `folder-picker.tsx` | 19 Dec |
| Top tasks: 1 to 5 in Today's "…" menu and Settings | Settings › "Top tasks" | 92 |
| A task's length from a pick or any minutes | the task's length chip | 96 |

## Promised but not built

None, as read in the code on 15 Dec. The six once listed here are built: 62 a book from its barcode and 68 the iPhone's
camera (`src/main/iphone.ts`), 67 mood of writing on any Mac (`src/main/day-moods.ts`, the Mac's own sentiment score),
69 "Share › Haligtree" (`native/share/`), 71 the postcard to future you (`components/haligtree/postcard.tsx`), and 55's
statistics line (`components/haligtree/stats-view.tsx`). "You write brighter on sunny days", once promised with the
weather, was never built.

Not on the list on purpose: the 30 "basics" the website's docs page writes by hand (the "/" menu, links, tags, themes,
Vim keys and so on; also, since 11 Dec, a note's own page width, the Dock number and the Touch ID lock): they are in
`haligtree-site/lib/docs.ts`, each quoted label checked against the app's strings.
