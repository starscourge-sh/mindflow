# The Books page (the Apple Books inspired reader): plan, 11 Dec 2026

The owner's words (7 Dec, item 1, and again 11 Dec: "begin work on the apple books inspired reader page"):
"removing pdfs and epubs from files and creating a dedicated reader (apple books inspired), then including its tab in
the ribbon ... perhaps with a.i generated metadata and genre so we can sort filter and group into collections".
Apple Books' references (7 Dec): Home (Continue, Want to Read, More to Explore), All (a grid of covers with progress and
NEW), its sidebar (Library: All, Want to Read, Finished, Books, PDFs; My Collections).

This file is the planning step the owner asked to begin. Nothing below is built. Questions for the owner are at the end.

## The references, all nine looked at (copied to Studio/research/reader-refs-11dec; the ninth is the first again)

| # | What it is | The one thing taken from it |
|---|---|---|
| r1 | A book store: category chips, "Popular Books" grid, a right panel for the chosen book | The **book panel**: cover, title, "By" and "Narrator" as links, Read and Sample buttons, Download / Save / Add to list, a small table (Rating, Length, Format, Publisher, Released), then the blurb. Structure only: its pixel-box skin is not ours. |
| r2 | A dark artist page: a big portrait, the name in a high-contrast serif, born and died, a row of works | The **author page** head: name huge in the book's serif, "born, died" with places under each, their works as a row at the right. |
| r3 | An author page for Mark Twain | The same, in the light: portrait with one rounded corner, name, a paragraph, "Biography", a row of covers each with a star count, the dates and places at the foot. |
| r4 | A paper planner, "Monthly favorites" | The **finished-this-year spread**: twelve month cards, a cover each, stars, a "finished" or "favorite" ribbon across the corner, and Genre / Released / Pages / Format in handwriting. |
| r5 | A virtual bookshelf of spines (photobooks) | The **shelf as a row of spines**; point at one and its cover shows; press for details. |
| r6 | Stripe Press: spines either side, the open book square in the middle | The **browse feel**: a row of spines that slide past, the chosen one turns to face you, its title large above, "Book details" and "Open book" over it, the same two at the foot. |
| r7 | The same idea for films, with decade chips | **Filter chips above the shelf** (All, then 1950s...), the centre one tilted forward, its title, original title and year under it, round arrows at each end. |
| r8 | A phone "My Shelf" | **Pinned** books standing on a wooden shelf, one leaning (the one you are in); Recents below; chips (All, Favorites) and a switch between shelf and grid. |

Not taken: r1's thick box borders and yellow bar (the app's own look stays; DESIGN.md), any real person's photograph
(see Art, below).

## The UI references board, read whole (176 files, four readers, 11 Dec)

`~/Documents/haligtree/Studio/ui references/` is the owner's board. Four helpers read every file (pictures one by one,
videos as frames); their notes are in the session scratchpad (`refs-notes-aa` to `-ad`). The board has no Apple Books
screens: its worth to this page is objects and habits. What the Books page answers to, with the file or kind named:

- **The spine is a narrow window onto the cover** (the stamp "70" on red, the koi stamp, the "NIPPON" stamp): title
  turned up the side, the year at its foot, a small coloured dot, the author in tiny letterspaced capitals. A spine's
  colour is taken from the cover; its type and rules are a darker or lighter step of the same colour, never a second hue.
- **One loud object on a calm ground** (the face-out book among flat spines; the pink cassette on black): the book in
  hand stands out by size, tilt and colour; the rest stay quiet.
- **Focus is a tilt or a lift, never a frame** (the chosen disc turned to face you; a scribbled ring): the chosen spine
  lifts a few pixels and shows its cover. No outline round a spine, ever (rule: No outlines).
- **Series of one shape** (thirteen cassettes on navy; nine stamps; the tall stamp at two sizes): the shelf's strength is
  that every spine is the same shape and the art carries the difference. Hand-set tilt of 1 to 2 degrees is allowed
  on the Home page's "Continue" book only, so the shelf stays calm.
- **The next thing is already visible but faded** (next years in pale grey-green cut by the edge): Browse shows the
  neighbours' spines faded on both sides.
- **Source written as a person writes it** ("book, 1990 / from The Heroine's Journey / by Maureen Murdock"): the
  panel's line is kind, year, title, author, in that order, small, in the book's own hand.
- **The number is the hero, a human sentence follows** ("3" then "we forgot to celebrate"): "212 of 340 pages, finish by
  9 Jan" with the 212 large; "Finished this year" shows its count large.
- **A year or decade line** (a poster's diagonal 1890 to 1960 with small covers): the Shelf's chips by decade can
  turn into this as a later option.
- **An empty shelf is a drawn library** (the stamp of shelves in the sky): the empty state is a small drawing, never
  grey bars (rule: One loader; orb for waits).
- **Stamp and ticket details must be real** (rule: Realism in replicas): if a "Finished" postmark or a stub is drawn, it
  has a serial, a notch or perforation, a year. Fewer, finished.
- **Motion** (the Granola and Jitter films; the cassette's reels): one thing moves at a time, about 0.5 s a beat, rests
  between; a resting shelf is still until the pointer is on it. Every move glides or fades; the board's hard cuts are not
  copied.

Rules the board's pictures would break, and so are not copied: real book covers and film stills (fair use, Art below);
a live backdrop blur for a glass plate (no blur in the main window: use an opaque frosted plate); rounded study-card
corners (covers and cards stay at 2 to 8 px); a rectangular ring round a selected stamp; an unconnected tree (collections
draw lines and a fold chevron); grain and blur overlays times thousands of books (spines are drawn, not textured, and
the shelf is a `VirtualList`); three type voices on one screen (two: the book's serif for names, the app's sans for
facts).

Beside it, the app's own best parts: the 3D hardback `BookBox` and the sidebar `BookShelf` (`components/haligtree/books.tsx`,
`book-box.tsx`) already draw a spine in cloth and foil; the Books page's spine reuses `clothOf`, `inked` and `spineType`
rather than a second drawing. A side-by-side sheet of the new spine against the references and the 3D book is required
before step 3 is merged (rule: Beside the reference).

## What the app already has (read from the code, 11 Dec)

- Books are PDFs and EPUBs kept as files. `pdf:library` already returns, per book: title, author, pages, page, ribbon,
  readAt, addedAt, highlights, gems, bytes, and `finishBy` ("at your pace") (`components/pdf/book-head.tsx` `Book`).
- A Library panel for them lives inside the Files page (`components/pdf/pdf-library.tsx`, 9,740 lines across
  `components/pdf/`), with a book menu: ribbon, back to page 1, "Mark as finished", details.
- Covers: `components/pdf/pdf-cover.ts`. EPUBs open in `epub-reader.tsx`, PDFs in `pdf-reader.tsx`.
- The ribbon's pages are `components/haligtree/places.tsx`; "Library" is already a sidebar heading (Feed, Queue, Sources,
  Stats, Map, Files), so the new page's name must not clash with it.
- Sources already has a page for every person (`source-page.tsx`): the author page is that page dressed, not a new one.
- Not there: a status (Want to Read, Reading, Finished) kept as a state, a genre, collections, a spine drawing, a
  shelf page.

## The pages

1. **Books** (a new ribbon page, in Library). Tabs, fixed on the left: Home, Shelf, All. Home: Continue (the book in
   hand, leaning), Want to Read, Finished lately. Shelf: spines, chips (All, Reading, Want to Read, Finished, then
   genres and decades), pinned books on a wooden shelf, a switch to the grid. All: covers with a progress bar and
   "NEW" for what has not been opened. A sidebar-style filter list inside the page: All, Want to Read, Finished, Books,
   PDFs, then My Collections.
2. **A book's panel** (r1): opens beside the shelf, or as a page. Read / Continue, Want to Read, Finished, collection,
   the small table, the person's own words about it (notes, highlights and gems counted, from the app's own data, which
   no store has), and the blurb when there is one.
3. **The author page** (r2, r3): Sources' person page with the head from r3: portrait only if public domain, name,
   dates and places, their books you hold as a row.
4. **Finished this year** (r4): a spread in the page's All tab (and later Wrapped), one card a month.
5. **Browse** (r6, r7): the spine row sliding past with the chosen one facing you; arrow keys and trackpad glide, never
   jump.

## Data

- One status per book: want, reading (has a place), finished (the existing "Mark as finished"); kept by the person.
- Genre, decade, original title, year: typed by the person, or **suggested by the on-Mac model** (Apple Intelligence,
  optional, off where the Mac has none, and drawn as app-made, quiet and labelled, never written over the person's own).
- Collections: the person's own, many per book, the same machinery as folders if it fits (a book in a collection is
  not hidden elsewhere).
- Spines: drawn by the app from the cover's main colour, the title set up the side in the book's serif; books with no
  cover get a plain coloured spine.

## Steps (helper-sized, in order; each ends with frames read by eye and the probes)

1. The data: status, genre, collections, spine colour, for PDFs and EPUBs; the sandbox's twelve books (public domain
   covers and titles).
2. The Books page shell, Home and All, in the ribbon and sidebar, with the book's panel.
3. The Shelf (spines, chips, pinned, the leaning book, the shelf and grid switch) and Browse.
4. Files stops listing PDFs and EPUBs (pictures, GIFs, recordings stay); every link into the old place (search, Quick
   Look, the Details panel's strip, a note's embedded book) is moved; the old Library panel is deleted, with grep as proof.
5. The author page and the finished-this-year spread. **Written 15 Dec, not yet seen working** (reading/author-view.tsx,
   reading/year-spread.tsx): a book's author under its title in its details is a link to their page on the shelf (their
   face as Sources keeps it, their name large in the serif, what you hold of them in figures, their books as the page's own
   covers, every passage you highlighted in them with your note, each opening the book at its page; “Their page” goes to
   Sources; Back and Esc return). "Finished" opens on the year's spread: the count large, twelve month cards, each with the
   covers finished in it (three at most, the newest in front), a past empty month a blank page, other years a step away.
   Checked by reading-everyday's step 7b.
6. The on-Mac suggestions of genre and collection, last, behind a switch.

Rough size in agent time: steps 1 to 3 are the bulk (three helpers over two rounds); step 4 is the risky one (it
touches search and links and the gate's pdf probes), so it goes alone.

## Art

Nothing shipped may use a fair-use image. The sandbox's covers and portraits are public domain (Wikimedia Commons, Project
Gutenberg). A person's own books show their own covers, which are their own files.

## Decided (the owner, 11 Dec)

1. The page is called **Books** ("Books"), in the ribbon and the sidebar. "Library" stays the sidebar heading's name.
2. PDFs and EPUBs leave Files entirely (the owner's 7 Dec words: "removing pdfs and epubs from files"); Files keeps pictures,
   GIFs and recordings. No "Books" link is left behind in Files, only the page's own place in the ribbon.
3. Steps 1 to 3 start now ("begin work on the apple books inspired reader page", 11 Dec); step 4 goes alone after them.
