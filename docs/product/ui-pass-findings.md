# The final UI pass: findings (items 324 and 325)

Each line: page, book (sb = sandbox, own = the owner's book copy), light/dark, what is wrong, the picture, severity, and fixed (commit) or not (why). The owner's book is private: findings there are told by page and place only.

## Journal, Calendar, Tasks

Pictures read: every frame of the 12 pages in `pass/sb/` and in `pass/own/`, light and dark (round two read the owner's dark frames, all 30). Dark matched light; the faults found in the owner's dark frames are under "Round two". The whole UI references board was read (152 pictures, as contact sheets).

### Numbers that do not add up
- [x] Later, sb and own, light and dark: the tag group's count is not its rows. sb "No tag yet 17" over five tasks beside "5 to go"; own "No tag yet 105" beside "16 to go" (`later-1top-light.png`). The count was taken before light subtasks were dropped and before a folded task's steps were tucked away. Broken. Fixed b46f3b050: counted after the subtasks are laid, from the rows drawn.
- [x] Matrix, sb and own: "37 tasks" (own "136") beside All's "26 to go": the Matrix counted Maybe and light subtasks, which no list shows as rows (`matrix-1top-light.png`, `alltasks-1top-light.png`). Inconsistent. Fixed adab517b8.
- [x] Tasks Today, sb and own: "Today's three 3" over three slots (`today-1top-light.png`). Small. Fixed ae9f6dcf5: the heading is its name alone; the slots show what is filled.
- [x] Matrix, own: "Plan 0 tasks" over "Nothing here", said twice (`matrix-1top-light.png`). Small. Fixed b69bd16b8.
- [ ] Week page and Month page, sb: "8 going at once, 1 past the 7 you set" over a Week list of two habits (`weekpage-3foot-light.png`). Not a fault: the 8 are the daily habits and the goals together, and the Month page lists the other six and says "The 2 daily ones are asked in the week's review instead". Left.

### One thing, one word, one look
- [x] Week page, sb: the day strip says "10 kept", "6 kept", "39 kept" under "Caught this week", beside earlier weeks' "21 caught" (`weekpage-2mid-light.png`). Inconsistent. Fixed f51f2861b: "caught".
- [x] Calendar, sb and own: "Week 49 · Nov 30 – Dec 6" (month first) where the Journal says "30 Nov – 6 Dec '26" and tasks say "Late · 30 Nov" (`calendar-1top-light.png`); the event popover said "Thu, Dec 3". Inconsistent. Fixed 3b3bf0ac2: day first in the Calendar's range, its Day title and the event panel.
- [x] Journal day, sb: an event reads "9:30 to 10:30" under "On the calendar" while the Calendar's block a step away reads "09:30 – 10:30" (`day-1top-light.png`, `calendar-1top-light.png`). Inconsistent. Fixed 3b3bf0ac2: the day says the Calendar's words.
- [x] Month page, sb: "Earlier months" cards say the month twice, "Nov '26" over "November", for every month with no page (`monthpage-3foot-light.png`). Duplication. Fixed a6cf60dd9: the line over a pageless month's name says only its year.

### Text and controls
- [x] Goals, sb and own, light and dark: on the floating tab bar the chosen pill's count is grey on the dark pill, "Goals 6" reads "Goals" (`goals-1top-light.png`, `goals-1top-dark.png`). Broken (contrast). Fixed b730e471d in tab-chips.tsx, so every floating bar with counts gains it (Goals, Questions, Review, Feed, Stats, Tasks).
- [x] Goals, sb: two hint lines at once, the drag line over the list and the page's own line at the foot (`goals-1top-light.png`). Duplication (one voice). Fixed 3ae954b47: the drag line waits until the page's line is put away (OnceHint's new `after`, the same rule deck-due already used).
- [ ] Year page, sb: the line under "2026" ends "...on its month's page," (`yearpage-1top-light.png`). Not a fault: the picture caught the sentence typing in (`Typed`); it ends "...as these examples do." Left.
- [ ] Month page, sb and own: the legend under the grid sits behind the floating Day/Week/Month bar at the top of the page (`monthpage-1top-light.png`). Not a fault: the page scrolls and the legend clears the bar; every page with a foot bar does the same at its first screen. Left.

### Looks (tacky or first-draft)
- [x] Day page and Tasks Today, sb and own: Today's three are numbered 1, 2, 3 under their tick circle, on the meta line, not beside the name (`day-2mid-light.png`, `today-1top-light.png`). Tacky. Fixed 9feb93e74: a hanging numeral in the margin left of the circle, level with the name, clear of the three's band (and the same in an empty slot); the row keeps the room the number had, so a slot and the task that fills it stay one height, and the drop target is unchanged. Probe lines in `qa/task-in-session.mjs` (check "0 ..." and the two session checks rewritten for the number staying put).
- [x] Day page, sb and own: a lone "Versions" button floats at the right on its own row, with an empty band above it (`day-1top-light.png`). Tacky. Fixed 2da0b659a: a clock beside the day's arrows in the bar, where the page's date is (tip "Earlier versions of this day's page"); the row is gone and only the stepper shows there while you look back.
- [x] Day page vs Week and Month pages: the Day's picture is a rounded card with the title over it; the Week's and Month's fade into the page with the title under it (`day-1top-light.png`, `weekpage-1top-light.png`). Inconsistent. Fixed a5e09a7c7: one hero, the Day's. Why: the board's Dia "Tuesday Brief" masthead (a painting set as an object with the page's name on it) and the 3D book's bar (a made thing with edges, not a wash fading into the page) both point at the card. Week, Month and Year now wear the painting card with their name in the heading face over it and their dates under it; with Scenery off the old title stands in its place.
- [x] Year page: no picture at all, where Week and Month have one (`yearpage-1top-light.png`). Inconsistent. Fixed a5e09a7c7: its own painting picked by the same code as the Week's and Month's (scenery.tsx `choose`, seed `year:2026`, from the same public-domain scenery folders, never a near-black one and never one another banner shows).

### Round two (owner's dark frames, and the lead's asks)
- [x] Journal day, own, dark: one note stood under "Captured" (struck through, "Resolved") and again under "Resolved" (`day-3foot-dark.png`); sb had the same shape (`day-3foot-light.png`). Duplication. Fixed 7f04e3f41: a note caught and settled the same day stands once, under "Resolved".
- [ ] Journal day, own, dark: a "What's new in Haligtree" panel sits in the day's page with news dated 12 Oct and 10 Oct, seven weeks old, and keycaps "G" "D" loose after a "Show me" (`day-2mid-dark.png`). Stale and tacky. Not fixed here: the panel is `whats-new.tsx`, the Home and capture helper's area (checklist "What's new"); passed to the lead.
- [ ] Calendar Month, own, dark: scrolled to its middle and foot the month view reads "December 2049" and "November 2199" (`calendar-2mid-dark.png`, `calendar-3foot-dark.png`): the months scroll on for centuries. Small (no one scrolls there by hand). Not fixed: the month list's length is the Calendar's scroller design; left for the lead to judge.
- [ ] Tasks, own, dark: "Maybe 30" at the foot of Later and "Maybe 31" at the foot of All (`later-3foot-dark.png`, `alltasks-3foot-dark.png`). Not a fault: each tab's Maybe holds the tasks whose home is that tab; All holds every one.

### Retake to see each fix
- Tasks › Later, sb and own, light: the tag group counts equal the rows and "to go".
- Tasks › Today, sb, light: "Today's three" heading with no number.
- Matrix, sb and own, light: the count beside All's "to go"; own's empty "Plan" box.
- Week page, sb, light, middle: the day strip says "caught".
- Month page, sb, light, foot: "Earlier months" cards ("2026" over "November").
- Calendar, Week, sb, light, top: "Week 49 · 30 Nov – 6 Dec"; Calendar Day view title; an event opened in the side panel.
- Journal day, sb, light, top: "09:30 – 10:30" under "On the calendar".
- Goals, sb, light and dark, top: "Goals 6" readable on the chosen pill; one hint line only (the page's), and after "Got it" the drag line.
- Tasks › Today and Journal day, sb and own, light and dark: the three's numbers in the margin, level with each name, clear of the band; an empty slot's number the same.
- Journal day, sb and own, light, top: no "Versions" row; the clock beside the arrows in the bar, and pressing it shows the stepper above the writing.
- Week, Month and Year pages, sb and own, light and dark, top: the painting card with the name over it; Year with its own painting. Also with Scenery off in Settings: the old titles in place.
- Journal day, own and sb, foot: a caught and settled note under "Resolved" only.
