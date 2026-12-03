# The digest, roasted (work list 132, 3 Dec 2026)

The owner, 27 Nov: "roast the wrapped and figure out where it could be improved: from wording to ui ux, to stats to even
stats we are not making the most of: e.g there is a bunch of stuff available in the journal pages that a user can
capture ... figure out what expected and unexpected things we could give / show someone who journals with haligtree -
but dont stop there". Read with Studio/research/digest-review-2dec/OWNER-WORDS.md, VERDICT-2dec.md,
digest-refs-29nov/NOTES.md and digest-refs-all/REFS.md.

Walked as two people, on the month's digest of the sandbox (the newest frames of main, 3 Dec, from qa/digest-walk.mjs):

- **The journaler** writes on the Day page most days and closes the day: "What went well today?", "What did you learn
  today?", the season's habits ticked.
- **The keeper** mostly keeps notes and quotes, rarely the journal, never Close the day.

Pictures: `$S/digest5/` where `$S` is the session scratchpad
(/private/tmp/claude-501/-Users-starscourge-Documents-forge-mindflow/5b575690-5d8d-4c00-8355-6cbcae36c52e/scratchpad).
After the fixes the same pages are taken again by qa/digest-journal.mjs (QA_SHOTS), notes-* and journal-*.

## The one big miss: the journal's own fields were never read

What the Journal asks you every evening and keeps (main/journal.ts): `journal` (well, learned, one answer a night) and
`habit_days` (each habit ticked). The digest read neither. "What went well" read only the week pages' summary and wins,
so a journaler who answered "What went well today?" thirty nights saw nothing of it, or no page at all. "What I learned"
(week pages and nightly) was read nowhere in the app's recaps. Habits ticked at Close the day showed only in Stats.
There is no mood field in the app: mood is read from plain feeling words in the entries (wrap-book.ts LIFTS, WEIGHS),
which is the honest way and stays.

**Fixed:** `wrapBook` now returns `nights` (both answers, each with its night) and `habits` (each with its days). "What
went well" takes the nightly answers beside the week pages', each with its day. A new page "What it taught you" quotes
the lessons. A new page for habits counts each habit's days, gives its longest run with dates, and draws every day as
a dot (the Mono Charts card the owner kept for hours, "ok"). The journal page shows the span's weather day by day.

## Page by page

**Title page** (`month-light-1440-00-intro.png` is the arrival; the page is `pages-01-intro-light.png`)
- Suspense: none. The page spends every figure (48 things caught, 7 lines kept, 39 gems kept, 9 days in the journal),
  and the last page spends them again. Nothing is left to turn the page for. Spotify's title page names the year and
  holds everything back.
- Wording: "You snagged more than last month." then "Things caught: 48, against 14 the month before." says one fact
  twice (the second line is item 210's, kept on purpose, so it stays).
- **Fixed:** the figures are held back. In their place, "In this issue": a contents page, each page's name and its
  number, written on one after another as the ticket is set down. Only a digest with nothing but its title and last
  page keeps the one leading figure.

**Lines you will want again** (`month-light-1440-01-lines.png`) Strong. The owner's verdict pages on it were "ok".
Nothing changed.

**A passage, and what you made of it** (`month-light-1440-02-thought.png`) Two papers, held. Nothing changed.

**In your own words** (`month-light-1440-03-own.png`)
- The line is the span's longest plain sentence (main `recap` study.line), so it is often a museum caption the
  person wrote while filing a picture ("One story told three times in one picture: Christ tells Peter to pay...")
  rather than a thought. "Longest" is not "most yours".
- It does not say where it was written, so it cannot be found again. The lower half of the left column is bare.
- **Not fixed** here: the line comes from main's recap, shared with Stats; choosing it by something other than length
  (a journal line first, a line with "I" in it) and naming its note needs that function changed. Left for the next
  pass on the recap.

**Where your lines came from** (`month-light-1440-04-reading.png`) The shelf reads well. Nothing changed.

**Who you met** (`month-light-1440-05-met.png`) Readable, owner "actually good". Nothing changed.

**Themes, Tag** (`month-light-1440-06-themes.png`, `month-light-1440-07-tag.png`) Nothing changed.

**The words you reach for** (`month-light-1440-08-words.png`)
- Stats that mean nothing: "three" 12×, "line" 12×, "left" 10×, "kept" 11× are filler, not what anyone reaches for.
- No word is shown where it was used, so the count reads as a tally, not as your writing. The left column's lower
  half is bare.
- **Fixed:** number words, left and right, line, kept, note, page and part are left out like "the" (wrap-book.ts
  STOP). The top word now comes with one sentence of yours that uses it, in hand, and the note it is from.

**What you saw** (`first-09-words.png` neighbours; the reel) Nothing changed.

**What your journal says** (`month-light-1440-09-journal.png`)
- "Tuesdays were your day: 2 of them." Two of nine is not a pattern; it reads as a fact made up to fill a line.
- "It leaned light: 6 words like “glad”, against 0 like “tired”." A figure of nothing, which work list 311 forbids.
- The torn calendar repeats the next page's torn calendar (`month-light-1440-10-days.png`): two calendars of days
  written, one page apart.
- Only two feeling words were ever shown, with room for three. The top right of the page is empty above the first
  quote at this size.
- For the journaler: nothing of Close the day, nothing of the habits, no sense of how the month felt over time.
- **Fixed:** a weekday is named only when it has three or more entries and a third of them. A side with no feeling
  words is said in words ("and nothing like “tired” or “anxious”"). The torn calendar is replaced by "Day by day":
  each day of the span a dot, in the wash where its words lifted, in ink where they weighed, split where both, ringed
  where written with neither, with a key. Up to three feeling words are quoted with their lines and days when there is
  no "this time last year" to show.

**The days you wrote** (`month-light-1440-10-days.png`)
- "30 days you wrote something on ... of the 30 days in November" then "Your longest run: 30 days in a row, 1 November
  to 30 November." The same fact twice, and the run's "Not a streak to keep" under a full month reads oddly.
- **Fixed:** with every day written it says so once: "You wrote every day", "30 days of 30 in November, without a gap",
  and the run block is left out.

**The month in figures** (`month-light-1440-11-figures.png`)
- "30 days you wrote on" and "30 days, longest run" side by side, the same fact again.
- Three stamps cut their own notes mid-word: "YOUR OWN, QUOTES L...", "1 NOVEMBER TO 30 N...", "50 THINGS WRITTEN ...".
- **Fixed:** the run stamp only when the run is shorter than the days written; the notes shortened so they fit:
  "quotes left out", "1 Nov to 30 Nov", "50 written then", and "every day, no gap" when it was every day.

**What went well** (not in the sandbox's month: the sandbox has no week page fields)
- The keeper never sees it. The journaler who answered "What went well today?" every night saw nothing of it.
- **Fixed:** the nightly answers join the week pages' lines, spread across the span (never only the first week), each
  with its day after it in small type; the page's note says where the lines came from.

**New: What it taught you** For the journaler: the fullest lesson copied out large with its night, up to five more on
a ruled leaf with their days. Never shown to someone with no answers.

**New: Your habits** For the journaler: "“Read twenty pages”, on 18 of 30 days", each habit's longest run with its
dates, and the Mono card of dots (one a day; a year one a week, brighter the more days it was ticked). "Not a streak to
keep: just how it went", as the days page says. No score, no grade.

## Rules kept

- Every new figure is next to the lines or the days it counts: answers quoted with their nights, habits with their
  dots and run dates, the top word with the sentence it is in.
- No diagnosis or label: only words found in your own entries, counted.
- Nothing new outside the notebook-page card: the new pages are Sheets with the same running head, margin tab, date
  stamp, hand and ruled leaf as their neighbours; the habit dots are the hours page's Mono card.
- A page with nothing to say is not made (kindsOf): no lessons page without lessons, no habits page without ticks.

## Not done, and why

- "In your own words" choosing a line by more than its length, and naming its note (main's recap, shared with Stats).
- "What you write about versus what you do" (journal against tasks closed) and "what you keep returning to across
  months": both need more than one span read at once; better as Hal AI insights (work list, Claude-only part, item 12).
- Clicking a quoted line to open its day: the digest is a sheet over the window, and leaving it mid-story needs its
  own design (Back to the page you left).
