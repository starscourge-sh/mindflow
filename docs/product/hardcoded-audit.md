# Everything hardcoded: the audit, 22 Dec

Nothing here is changed. Every row is a value typed into the code where the app could read the real one, or the person
could set it. Line numbers are for commit `7004feb44`.

**Nine are bugs a person meets today**, marked **Bug**. Ranked by how often a person meets it, worst first.

## The ten worth doing first, and why

1. **H1: a task with no date, moved to a day, is set for 9:00.** Every person who plans tomorrow from a list meets it, the notice says something else, and with alerts on it rings at nine.
2. **H2: search with `rating:5` or `author:` looks through 60 finds only.** The bigger the book, the more it hides, and nothing says so.
3. **H3: any two notes in Russian, Greek or Japanese count as “the same idea”.** Quick capture says it on nearly every line such a person types.
4. **H4: the owner's own work tags are in everybody's book**, and order everybody's Tasks page.
5. **H5: the week starts on Monday and the months are British, whatever the Mac says.** Met daily by anyone in the US.
6. **H6: a new person's milestone cards play Ed, Edd n Eddy.** One person's cartoon, and a protected show in an app to be sold.
7. **H7: iPhone photos and voice notes in an Obsidian vault come in as text.** It is the first thing a new person does.
8. **H8: times typed by hand ignore the Mac's clock**, both ways round.
9. **H9: long lists cut short with nothing said** (the first 40 folders, the first 24 tags, the last 1,000 in the Bin).
10. **H10: windows open on a dark ground in the light look.** Small, and one shared part already does it right.

## How it was read

- `src/` holds 1,349 code files, of which 1,295 are the app's own `.ts` and `.tsx` files.
- **Read from top to bottom: about 15 of the 1,295.** Opened in parts: about 130 of the 1,295, and no big file whole.
- All 1,295 went through a script that lists every typed value file by file (numbers compared against, lists, colours, addresses, languages, text patterns). I read those lists, not a search for a word.
- **Not read:** `native/`, the numbers inside the drawing files (digest art, scenery, sounds), and most of the 22,518 lines of style files (only their colours and width rules).

“Proved” means I ran that one function by itself. “High” means I read the lines and what follows from them. “Medium” means
the code says so but I did not follow it to the screen. Nothing was seen in the running app. Size: small is one or two
files, medium three to ten, large more.

Short paths: `main/` is `src/main/`, `h/` is `src/renderer/src/components/haligtree/`, `c/` is
`src/renderer/src/components/`, `lib/` is `src/renderer/src/lib/`, `ext/` is `src/renderer/src/extensions/`, `App.tsx` and
`home.tsx` are in `src/renderer/src/`.

## The rows

| Code | What a person meets | Where, and the value | The root fix | Size | How sure |
|---|---|---|---|---|---|
| H1 **Bug** | A task with no date is moved to tomorrow (T, M or W on the row, a drop on “Upcoming” or on a Month day, several picked). The notice says “Moved to Wednesday”, the task says 9:00, and with alerts on (they are off in a new book) the Mac rings at nine. The same for a task typed on a day ahead, or typed on “Upcoming”. A dated board card is set for noon | Nine o'clock stands in for “no time”, and “all day” is not saved with it: `h/tasks-view.tsx:519`, `h/tasks-view.tsx:1084`, `lib/calendar.ts:49`, `lib/calendar.ts:67`, `h/task-pick.tsx:89`, `h/sort-out.tsx:178`; noon at `h/board-view.tsx:884`. What rings: `main/task-alerts.ts:4`. It was fixed on 18 Dec in one place only, `h/tasks-view.tsx:488` | Main's `saveTask` marks a task all day when it is given a day, had none, and no time was said. The special case in `setDue` then goes | Small | High; that a dateless task is not stored as all day is proved |
| H2 **Bug** | `rating:5`, `author:…` or any property typed in ⌘K misses notes. The words are looked up first, cut to 60, and only those 60 are tested | `main/book-find.ts:212` (600), `main/book-find.ts:217` (60), `main/book-find.ts:220` (60), then the filter at `main/book-find.ts:221` | Test the filters inside `take`, before any cut | Small | High |
| H3 **Bug** | A person who writes in Russian, Greek, Arabic, Chinese or Japanese is told “you have written this before” about a note that has nothing to do with it, and Home's “same idea” row fills with unrelated notes | Letters are taken to be a to z: `main/haligtree.ts:5889`, `main/book-repeats.ts:12`. Everything else is thrown away, so all that is left to compare is the spaces | Keep any letter or number (`\p{L}\p{N}`), in one function used by both (C13 in the other audit) | Small | Proved: five unrelated lines in four languages all matched each other |
| H4 | “By how it gets done” on Tasks puts `professional`, `digital-admin`, `physical-admin`, `calls`, `orders` first, then the person's own tags. The same words are put into every new book as task tags, with colours | `h/tasks-view.tsx:847`; seeded at `main/haligtree.ts:1626` and `main/haligtree.ts:1627` | Order by the person's own tags, most used first. Whether a new book gets these tags at all is question 1 | Small | High |
| H5 | An American's week starts on the wrong day in the Calendar, Month, the date picker and the digest. Months read “Sept” | `main/dates.ts:15` (`weekStart: 1` and the month names). Day letters typed Monday first: `h/milestones.tsx:284`, `h/digest-planner.tsx:120`, `h/digest-gathered.tsx:51`, `h/digest-gathered.tsx:76`, `h/week-atlas.tsx:20`, `h/settings-view.tsx:1272`. Sunday first: `h/settings-view.tsx:1158`, `h/calendar-events.tsx:1277`, `lib/practices.ts:70` | Read the Mac's first weekday once, as `main/mac-clock.ts:8` reads the 12 or 24 hour clock, and build every row of day names from it | Large | High |
| H6 | A new person's first milestone plays a GIF of Ed, Edd n Eddy | `main/haligtree.ts:513`, typed again at `main/giphy.ts:39`, `h/settings-view.tsx:2232`, `h/settings-view.tsx:2503`. Giphy is what plays when nothing was chosen: `main/moment-source.ts:22` | One neutral set of words in one place. Whether Giphy plays before it is chosen is question 2 | Small | High |
| H7 **Bug** | A vault from an iPhone: `![[IMG_0412.HEIC]]` and `![[Recording.m4a]]` stay as those words in the note, while the import counts the photo as a picture | `main/embeds.ts:11` and `main/embeds.ts:13` list the endings by hand, tested at `main/embeds.ts:44`, `main/obsidian.ts:108`, `main/obsidian.ts:135`. The full list is `main/media-words.ts:11` | Build the two patterns from `media-words.ts`, and bring the file in the way a dropped photo comes in (turned to PNG) | Medium | High, read not run |
| H8 **Bug** | On a 12-hour Mac a long recording's name, “left in a meeting” lines and voice notes read “15:28” or “15.28”. On a 24-hour Mac, Focus, Stats and the digest say “3 pm” | By hand: `main/long-names.ts:177`, `main/meeting-left.ts:24`, `h/spoken-entry.tsx:90`, `h/voice-note.tsx:169`. Always am and pm: `main/dates.ts:174` | All go through `clock` in `main/dates.ts`, and `hourWords` asks the same switch | Small | High |
| H9 **Bug** | “Keep its notes in a folder” on a calendar shows 40 folders and “Colour from a tag” 24 tags, with no word of the rest and no search. The Bin stops at 1,000 | `h/calendar-events.tsx:562`, `h/calendar-events.tsx:558`; `main/haligtree.ts:2816`. More silent cuts: a goal's trail 500 at `main/haligtree.ts:3728`, pictures to make cards from 60 at `main/haligtree.ts:4331`, a folder's quotes 40 at `main/folder-gems.ts:194` and `main/folder-gems.ts:198`, names offered 50 at `main/haligtree.ts:2252`, Recent 500 at `h/recent-view.tsx:19` | The calendar menus use the folder picker and the tag picker. The rest read on as the list is scrolled, or say “Show 212 more” as the Queue does | Medium | High for the cuts; whether each page says so was read only for the Bin and the calendar |
| H10 **Bug** | In the light look, the main window, a note's window and a drawing's window open on near black before the page is drawn | `main/index.ts:2899`, `main/notes.ts:635`, `main/index.ts:883`: `#1c1c1c`. The small windows already wear the page's own colour: `main/small-window.ts:150`, whose note says the same flash was found there on 18 Nov | Every window is made in that one colour | Small | High for the code; the flash itself was not seen |
| H11 **Bug** | A person's own note about a vigil (“candlelight vigil for…”) never comes back in the Feed or on Home: it is taken for a note about this app, once called Vigil | `main/worth.ts:20`, used at `main/worth.ts:50` and `main/worth.ts:84` | Test for the app's present name only, from the one place the name is kept | Small | High |
| H12 **Bug** | “I have 1 hour” in ⌘K finds nothing, though “I have 20” does | `h/fits.tsx:49`: only minutes, up to three digits | One reader of typed lengths (C6 in the other audit) | Small | Proved |
| H13 | Nine in the morning is typed in about 24 lines of 15 files, for tasks with no time and for an all-day event's reminder, which nobody can set | A few: `main/haligtree.ts:1221`, `main/haligtree.ts:1331`, `main/haligtree.ts:5443`, `main/events.ts:496`, `main/task-words.ts:666`, `main/task-words.ts:706`, `h/calendar-view.tsx:726`, `h/day-side.tsx:226`, `h/items-view.tsx:1682`, `h/late-tasks.tsx:42`, `h/matrix-view.tsx:61`, `h/tasks-view.tsx:3771`, `lib/tasks.ts:561` | One named value. Whether it is a setting is question 3 | Medium | High |
| H14 | A block meant to keep a person off a site does nothing in Firefox, or in a browser made after this list | `main/site-block.ts:52`, 21 browsers by name; a second list at `h/meeting-card.tsx:28` | Ask macOS which apps open web links, and say plainly which of them cannot be blocked | Medium | High for the list; what macOS gives back was not tried |
| H15 | A tab's name, a note offered or a card's date reads in British English on every Mac: “Restored from Tuesday” | `main/index.ts:5111`, `h/home-view.tsx:762`, `h/source-page.tsx:799`, `h/map-view.tsx:485`, and American at `h/goals-view.tsx:258` | Go through `main/dates.ts`, then that one file follows the Mac (H5) | Medium | High |
| H16 | Settings' own values are typed again as stand-ins, so a changed default would be true in one place only | Day's end 22:00: `main/haligtree.ts:623`, `lib/day-plan.ts:17`, `h/week-fit.tsx:226`, `h/settings-view.tsx:1214`. Evening 18:00: `main/haligtree.ts:670`, `h/close-week.tsx:45`, `h/tomorrow-lines.tsx:37`, `lib/sun.ts:28`, `lib/sun.ts:31`. Practice 21:00: `main/practices.ts:75`, `main/practices.ts:164`, `main/properties.ts:128` | Read the settings' defaults, one export | Small | High |
| H17 | Turning on a second time zone picks New York for everyone (London for a New Yorker) before anything is asked | `h/calendar-events.tsx:1425` | Open the city list with nothing chosen | Small | High |
| H18 | Look up, a word's meaning and a person's facts come from the English Wikipedia and an English dictionary, whatever the note's language | `main/pdf-highlights.ts:369`, `main/pdf-highlights.ts:379`, `main/define.ts:22` | Use the language of the word (the app already finds it for spelling), then the Mac's | Medium | High |
| H19 | “Next Tuesday”, “every week”, “due friday” and a lecture's action items are understood in English only | `main/task-words.ts:188`, `main/event-words.ts:25`, `main/day-lines.ts:268`, `main/date-words.ts:13` | Not a small fix: say in the site and in Settings that typed dates are English for now, then add languages by table | Large | High |
| H20 | Boxes near a window's edge are placed by a typed width, so a longer label or bigger text puts them off the edge or away from their word | `h/link-editor.tsx:84` (352), `h/haligtree-editor.tsx:3065` (448), `c/pdf/pdf-reader.tsx:795` and `c/pdf/read-bar.tsx:134` (160), `h/note-preview.tsx:268` (280), `h/will-do.tsx:251` (300), `c/pdf/look-up.tsx:382` (180 and 470), `h/note-extras.tsx:96` (332) | Let the shared popover place them: it measures the box | Medium | Medium: the numbers are there, no box was seen misplaced |
| H21 | A picture's label is as wide as its letters times seven, so “WWW” and “ill” get the same room, and Chinese is cut | `lib/pictures.ts:174` | Measure the words with the font they are drawn in | Small | High |
| H22 | “Show in list” and a note's versions wait 0.6 seconds and hope the page is up. On a slow Mac the click does nothing | `home.tsx:2271`, `home.tsx:2274`; also `lib/sources.ts:58` (0.15 s), `App.tsx:2311` (0.25 s), `h/tasks-view.tsx:3750` (0.25 s) | The page says when it is up, and what was asked waits for that | Medium | High for the wait; the failure was not seen |
| H23 | The Map's search box closes its list 0.12 seconds after the field loses the caret, a race against the click on a row | `h/map-view.tsx:517` | Close on a press outside, as the shared picker does | Small | Medium |
| H24 | Marks on a PDF, its search light and its paper keep their own colours in every theme | `c/pdf/read-bar.tsx:26`, `c/pdf/pdf.css:618`; the paper's colours typed twice, `c/pdf/paper.ts:96` and `c/pdf/pdf.css:42`, `c/pdf/paper.ts:99` and `c/pdf/pdf.css:432` | Marks from the nine shared inks; the paper's colour set from `paper.ts` only | Medium | High |
| H25 | More colours outside the theme: “Close the day” at night, a mood, the weather, a saved page | `h/close-day.tsx:125`, `h/mood.tsx:15`, `h/sky.tsx:21`, `c/pdf/web-reader.tsx:867`, `lib/share-card.tsx:354` | Theme inks, except where a drawing means one colour (a night, a share picture): then a line saying so | Medium | Medium: some may be meant |
| H26 | Four rules for “a web address”: a link to a `.au` or `.de` site is a site in one place and words in another | `ext/link-tidy.ts:22`, `main/counts.ts:70`, `main/worth.ts:14`, `main/page-said.ts:17`, and `App.tsx:327` for “co.uk” names | One list of endings, the public one | Medium | High |
| H27 | A card you take over a minute on: Review's “about 12 minutes” and the plan's “12 minutes a day” come from different limits | 30 seconds typed three times, with ceilings of 300, 300 and 60 seconds: `main/study.ts:169`, `main/haligtree.ts:5688`, `h/review-view.tsx:1079` | `minutesFor` in `study.ts` gives the pace, the other two ask it | Small | High |
| H28 | “Forgotten often” means four times, typed again in four places though it has a name | Named at `main/study.ts:9`; typed at `h/items-view.tsx:188`, `h/items-view.tsx:1459`, `h/items-view.tsx:1893`, `main/haligtree.ts:6244` | Use `isLeech` | Small | High |
| H29 | A digest page stays up for a reader of 250 words a minute; everywhere else the app reads at 238 | `h/wrap-story.tsx:146`, `main/word-count.ts:10` | Use the named one | Small | High |
| H30 | Nothing yet: iCloud's folder is typed twice, so a change to one would leave the other behind | `main/backup.ts:29`, `main/old-data.ts:199` | One export | Small | High |
| H31 | Assistants cannot be let in while another app holds port 47321. The app knows why (“That port is already in use.”) and offers no other | `main/mcp-server.ts:9`, `main/mcp-server.ts:96` | Take a free port and write it where the assistant reads it | Medium | Medium: where the words show was not read |

## Read and left out

- **Caps that say what they cut**: the folder picker's 150 and “Recent 3” (`h/folder-picker.tsx:28`, `h/folder-picker.tsx:30`), the subtask picker's 100, the Queue's 50, the Matrix's 40, the Map's 300. They show the rest on a press or a search.
- **Paths of the owner's own** (`Downloads/memes`, `Documents/img/…`): in `main/haligtree.ts:498` and beside it, used only when the app is run from source. No buyer gets them.
- **Already known**: the notch, picture sizes in words, names read only by Apple, tag pickers and the tasks' list not lighting tags. They have their own entries in `work-waiting.md`.

## Questions for the owner

1. The nine tags every new book starts with (`bug`, `fix`, `feature`, `improvement`, `professional`, `digital-admin`, `physical-admin`, `calls`, `orders`): keep them for you only, or give a new person fewer, or none? (`main/haligtree.ts:1626`)
2. Should Giphy play before a person has chosen it, or a drawing until then? (`main/moment-source.ts:22`)
3. Should “the time for things with no time” be a setting, or stay nine o'clock everywhere? (H13)
4. The digest says “You picked more pockets than last week” and “Even crooks take breaks”. For every buyer, or only in your book? (`main/wrap-lines.ts:134`)
5. The reader's card gives titles from Elden Ring and Dark Souls (“Tarnished”, “Elden Lord”, “Firekeeper”). The app will be sold: keep, or draw new ones? (`h/reader-card.tsx:34`, `h/reader-card.tsx:35`)
6. The weekly review falls on Thursday for everyone, with no reason written. Is that the day you want a new person to start with? (`main/haligtree.ts:456`)

## The second hunt (22 Dec, evening), and what neither has looked at

The first was not whole: it read about 15 of 1,295 files from end to end and had no list of the usual kinds. The second went by kind over every file: waits by a typed time, errors nobody is told of, checks switched off; silent limits, typed numbers in the words, English only, one kind of keyboard, clock or screen; the Mac parts, the style files, the outside services. Its finds are in `found-22dec.md` from 345 on.

Most of what its searches turned up was read as one line, not opened: about 470 of 607 waits, 413 of 488 swallowed errors, 956 of 986 limits, 497 of about 520 places with an a to z rule. Not looked at at all:

- a second screen, a small or turned one, a real notch;
- right-to-left writing, names with the family name first, decimal commas, the first day of the week, week 53, leap day;
- 407 colours typed in components and 275 `!important` lines;
- sounds, sky and weather drawings; `scripts/` and `build/`.
