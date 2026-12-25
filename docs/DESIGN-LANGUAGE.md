# Haligtree's design language: the parts, and the numbers behind them

Start here before drawing any new screen, panel, menu or control (work list item 98). `DESIGN.md` says how the app should
feel and lists the rules. This file says which part to use for which job and what its real numbers are, so you guess less.
Every number below was read from the code on 11 Dec 2026 (the file is named at each part), not from memory. Nothing was
measured in a running window, so a part that looks off by a pixel is worth measuring, and this file corrected.

**See the parts live in a development build** (`npm run dev`; since 15 Dec the sold build leaves the page out): press ⌘K,
type “Design language” and press Return. That hidden page (never in the
sidebar; `components/haligtree/design-language.tsx`) draws every part below from the real components and tokens, in the
order this file lists them, each in an island named for the part with the file it lives in. It measures the type sizes
and corners as drawn and reads each colour token off the theme, so it follows the theme, style and app size you have on
(its “…” switches the theme). A new shared part is added there in the same change that adds it here.

Then look at the owner's reference board, `~/Documents/haligtree/Studio/ui references/` (the uiarc set, 9 Dec, is the
closest to what item 98 asks for), and put a shot of the nearest existing screen beside yours.

## How to read the numbers

- **Sizes are in rem. In the main window 1 rem is 17px at 100%** (`lib/haligtree.ts` `rootSizeAt`), and "Text and
  controls" in Settings moves it from 80% to 150%. So `h-7` (1.75rem) is 29.75px, not 28. `DESIGN.md` writes its pixel
  figures as if 1 rem were 16px: read them as the shape of the scale, and these figures as the real ones.
- Small windows (quick capture, the pill, stickies) stay at 100% whatever the setting.
- The default theme is Paper (cream page, brown ink, golden brown accent); there are 14 themes and three styles
  (Soft, Brutal, Paper). Never write a hex in a component: use the tokens (`bg-background`, `text-foreground`,
  `text-muted-foreground`, `bg-accent`, `bg-primary`, `border-border`). The Paper theme's real colours are in
  `assets/styles/_variables.scss` (page #f3ead7, ink #4a4034, accent #8f5c0c).

## The scale

| What | Value in code | At 100% | File |
| --- | --- | --- | --- |
| Type, `text-meta` | 0.75rem / 1rem | 12.8px | `assets/main.css` |
| `text-key` (keycaps, tiny counts) | 0.6875rem | 11.7px | same |
| `text-control` (buttons, menu rows, chips) | 0.8125rem / 1.125rem | 13.8px | same |
| `text-body` | 0.875rem / 1.25rem | 14.9px | same |
| `text-heading` | 0.9375rem / 1.25rem | 15.9px | same |
| `text-reading` | 1.0625rem / 1.625rem | 18.1px | same |
| `text-lead` | 1.25rem / 1.5rem | 21.3px | same |
| `text-title` | 1.5rem / 1.875rem | 25.5px | same |
| Corner base `--radius` | 0.8rem | 13.6px | `main.css:160` |
| `rounded-sm` (menu rows, small marks) | radius x 0.4 | 5.4px | `main.css:259` |
| `rounded-md` (buttons, inputs, field boxes) | radius x 0.8 | 10.9px | same |
| `rounded-lg` | radius x 1 | 13.6px | same |
| `rounded-xl` (an Island) | radius x 1.4 | 19.0px | same |
| `rounded-float` (menus, popovers, hover cards) | radius x 0.6 | 8.2px | `main.css:164` |
| `rounded-tip` (tooltips) | radius x 0.4 | 5.4px | `main.css:165` |
| `rounded-full` | circles, chips and tabs | | |
| The one curve `--mf-ease` | `cubic-bezier(0.42, 0, 0.58, 1)` (ease in and out) | | `main.css:377` |
| Default transition | 120ms on that curve | | `main.css:254` |
| Motion library default | 0.2s on that curve | | `main.tsx:190` |
| Press | `active:scale-[0.97]` | | `ui/button.tsx` |
| Floating material `FLOAT` | `mf-frost bg-popover text-popover-foreground shadow-(--mf-panel-shadow) ring-1 ring-foreground/10` | | `lib/float.ts:10` |
| Panel shadow | `0 1px 2px` ink 16% + `0 12px 32px -6px` ink 32% | | `main.css:378` |
| Room from a window edge | menus and popovers 12px, 52px from the top; tooltips 8px | | `ui/dropdown-menu.tsx:19`, `ui/tooltip.tsx:141` |
| List insets | boxes 0.75rem in, words 1.25rem in (`--list-edge`, `--list-ink`) | | `main.css:122` |

Squares: in the Paper and Brutal styles `--radius` is 0, so every corner above goes square by itself. Never write a pixel
radius; use these names so a style can square them.

## The parts

Each part: the component to use, its sizes, its states, and what not to do. If a job is not here, find the nearest
screen in the app, use its parts, and add the new part here in the same change.

### Button (`components/ui/button.tsx`)
- Sizes: `default` h-7 (29.75px), `sm` h-6 (25.5px, corners `rounded-float`), `xs` h-5 (21.3px, `rounded-sm`), `lg` h-8 (34px); icon buttons are square at the
  same sizes (`icon`, `icon-sm`, `icon-xs`, `icon-lg`). Icons 14px (`size-3.5`) in the default size. `text-control`,
  weight 500, 8px side padding.
- Variants: `default` (accent fill, 80% on hover), `secondary`, `outline`, `ghost` (washes on hover), `destructive` (a red
  tint, never solid), `link`.
- States: press scales to 0.97; keyboard focus draws a 2px ring of the accent at 30% (`focus-visible` only); disabled is
  50% and says why in words nearby.
- For an action in a page header that must fold into the page's ⋯ menu at a narrow width, use `Act` (`ui.tsx:215`), never
  a bare Button.
- Don't: put text and a count in a button that changes width (reserve the widest); wrap or cut a button's label.
- Don't: make a button that holds words a full oval (the owner, 22 Dec: it looks machine-made). One drawn by hand takes the
  same corners: `rounded-md` from 28px high, `rounded-float` at 24px, `rounded-sm` under that. Ovals are for chips (a choice
  that stays picked, a tag, a person), tabs, and a round button with only an icon.

### A page's main button (`ui.tsx`, `NewButton`)
- One filled button on a page, the thing it is for (“New goal”, “New gem”, “Study now”); every other one beside it is
  `quiet`, outlined. Beside something open, it stands at the foot of the list (`ListFoot`), clear of the round ↓.

### The head over what is open beside its list (`ui.tsx`, `OpenHead`; a note's, `NoteHeader`)
- Its place in the list and ↓ ↑ on the left; its “…”, the menu its row's right click opens, and the ✕ on the right. The
  ✕ comes from the page the list is on (`BesideContext`, `lib/show-in-list.ts`), so no head goes without one.

### Close button (`ui.tsx`, `CloseBeside`)
- A square of `size-7` (29.75px), `rounded-md`, a 14px ✕ drawn by `AliveIcon`, quiet ink that turns to full ink with an
  accent wash on hover. Its tip says "Close  Esc" (only "Close" on a note, where Esc is the editor's). It plays the fold sound. ✕ only ever means gone; "hide for now" is −.

### Page tabs (`components/haligtree/tab-chips.tsx`, `TabChips`)
- One switch for every page's own tabs (Review, Stats, Goals, Tasks, Questions, the Feed). Fixed at the left of the page's
  line; per-view actions sit in their own group on the right.
- One look: a 32px (`h-8`) row of fully round tabs `h-7 px-3`, the chosen one a pill of `bg-accent`. (The boxed look and
  its "Page tabs" row in Settings › Appearance were cut on 15 Dec: how a tab is drawn is the app's job.) The other,
  `float`, is a pill of the page's paper with the chosen tab in solid ink, used where a switch floats at a pane's foot.
- States: the chosen pill glides to the next tab over 0.35s on the one curve; the tab text changes colour in 120ms; a
  press scales to 0.97. ← and → move along the row. A count after the label rolls; it takes the pill's own ink on the
  `float` look.
- Don't: switch tabs with a pop or a fade-in of the pill's shape; move the row when a tab is chosen.

### Pane tabs (`components/haligtree/tab-row.tsx`)
- The row over each pane in the window: the open tab is part of its page (page fill, rounded top corners), other tabs are
  quiet ink on the frame. Switching never animates; a press scales to 0.97. Back and Forward at the left, "+" and the
  list of tabs at the right. Never reuse its `data-tabs` attributes for page tabs (those are `data-chips`).

### Chips and single-choice rows (`Chips` in `components/haligtree/display.tsx`, `Choices` in `settings-show.tsx`)
- Filter chips are fully round, hairline border, `text-control`; on, they take an accent border and a faint accent fill
  and keep the same width on or off (the tick takes the mark's place). Single-choice rows are one row of round choices
  with one highlight that glides between them. `Choices` takes a `label`, `options`, `on`, `pick`, and a `min` width.
- Don't: show 100 or more tags or groups as a wrap of chips; put a chip row where a tab row is expected.

### A colour circle (`components/haligtree/dot.tsx`, `InkDot` and `Swatch`)
- One small round of the colour in a soft halo of itself: a quarter of its size more on each side, at 18%. `InkDot` marks a
  thing's own colour (a calendar, a tag, a group on the map, a goal); `Swatch` is one to pick, 14px in a 24px press.
- The one picked has a tick and a wider, stronger halo. Never a ring round it.
- Don't: draw a plain coloured round by hand (`test/round-dots.test.ts` finds it).

### Switch (`components/ui/switch.tsx`)
- 28 x 16.6px (24 x 14px small), round, the thumb 3.5 (3) units. Off is `bg-input`, on is `bg-primary`. It plays an "on" or
  "off" sound, up for on and down for off, after the change. Its hit area reaches 0.75rem past each side and 0.5rem above and below.
- Use it for a setting that is on or off and takes effect at once. A choice of three or more is `Choices`.

### Text field (`components/ui/input.tsx`, `PropInput` in `ui.tsx`)
- `h-7`, `rounded-md`, `border-input`, `bg-input/20`, 8px side padding; placeholder in `text-muted-foreground`. Focus turns
  the border to `foreground/25`. Invalid is a red border and a 20% red ring. No stock spinners, clocks or datalist arrows.
- Never fade a placeholder or hint with an alpha on the ink (`text-foreground/70`): they fall under 4.5:1 on Paper.

### Menus: context menu, "…" menu, options menu
- Shared by `components/ui/dropdown-menu.tsx`, `components/ui/context-menu.tsx`, `components/haligtree/row-menu.tsx`
  (an item's right-click and its "…" are the same menu: one list, `RowItem`) and `options-menu.tsx`.
- The sheet is `rounded-float` (8.2px) in the `FLOAT` material. A row is `min-h-7`, `rounded-sm`, `px-2 py-1`, `text-control`,
  14px icon, `gap-2`; keys sit at the right as keycaps (`Kbd`). A row's own name is `MENU_LINE` (one line, cut with …); what
  it means goes under it as `MENU_HINT`. Danger rows use `variant="destructive"` (red text and icon), never a red fill.
- Group related rows in a labelled island (`{ island, rows }`), as the list's Sort and View menu does; one gliding
  highlight per menu. A menu made by hand uses the same part, `MenuIsland` (`menu-island.tsx`). Lines parted only by
  `'separator'` become unnamed groups by themselves (`lib/menu-fold.ts` `grouped`): never bare rows with hairlines between. They open at once and fade out in 60ms (`duration-60` in `dropdown-menu.tsx` and `context-menu.tsx`). A right-clicked row stays lit while its menu is
  open.
- Rules: never a menu or submenu of one row; a row may be left out (`can`) or greyed with a hint saying why, but never
  offered and then refused.
- Menus and popovers stay 12px from the window's edges and 52px below its top.

### Island, panel rows and section heads (`ui.tsx`)
- `Island` (`ui.tsx:3563`): a title (`text-body`, semibold, 8px under it) over a `rounded-xl` box that has a hairline,
  `bg-accent/25`, and rows divided by hairlines at 60% (`ISLAND`). `compact` is for a narrow side column: `rounded-lg`, square
  child rows, smaller title.
- Inside a popover, use `PanelRow` (a name column `4.75rem` or wider, and the field on the right, `px-2 py-1`) and put its
  islands at `rounded-sm` (`POP_ISLANDS`). Inside a page, use `IslandRow` (`px-4 py-2.5`, name `text-body`, a note under it
  in `text-meta` quiet ink). An action among a popover's rows (“Copy link”) is a `PanelAction` (`ui.tsx`): a 14px icon, its
  name, `px-2 py-1.5`, the accent wash on hover.
- A place to write in the Journal (the Day's page, the Week's notes, every field of the Week, Month and Year) is one
  `WRITE_BOX` (`ui.tsx`) with `data-write-box`, its name at its top in `WRITE_LABEL`: never a bare editor, dashed lines
  or italic examples beside it. Fields stand a step apart (`gap-3`) on the page's box edge, never inside an island.
- Every popover and panel groups its rows in islands; a bare run of rows reads dry. A gap or a divider between groups needs a
  one-line reason; no reason, no gap.
- `SectionHead` (`ui.tsx:3792`) heads a section on a page that holds several kinds of thing: a small letterspaced chip,
  the part's number in an ink dot, over the heading in the italic serif (`--mf-display`). The chip's word names the kind of
  part and never repeats the heading (“Tasks” over “Next up”). The number comes from the page's counter: put `mf-sections`
  on the page's scroller or sheet (`main.css`), and a part hidden or empty leaves no gap. `n` sets a number outright (What
  Haligtree can do, its tab's place); `numbered={false}` is for a part alone on its page (Review's end). Used on: Home (every part, the two lists side by side included, their chips level), the Feed, Review's end,
  What Haligtree can do, and the Journal's Week and Month pages (every part). Not for list group heads
  (`note-list.tsx`, `kept-groups.tsx`, Goals' “Needs you now”) or the Stats islands, which fold by their heads; the
  digests keep their own type.

### Tooltip (`Tip`, `ui.tsx:2796`, built on `components/ui/tooltip.tsx`)
- `rounded-tip` (5.4px), `px-2.5 py-1.5`, `text-xs`, the `FLOAT` material, no wider than 20rem. Opens after 600ms of rest (at once if another tip closed in the last 400ms; `main.tsx:194`), 8px from the window's edge. It fades and grows in over 150ms and out over 100ms (`mf-pop`, `main.css:3826 to 3828`). Text is the action and its keys, two spaces apart: `"Close  Esc"`.
- One floating thing at a time. Never on a menu row, never over an open menu or dialog, never on the thing a hover card
  already covers. Every clickable thing without a visible name gets one.

### Hover card (`components/haligtree/note-preview.tsx`)
- For any hover that has content. `w-80` (20rem, 340px), `p-3`, `text-control`, the `FLOAT` material, a 150ms fade. A kind
  line, a bold title with a small square picture (a person's is round), then up to six lines of the note. One per hover,
  and no tip beside it.

### Notice (`toast`, `ui.tsx:1229`)
- `toast(text, undo?, tone?)`, the one notice, with Undo. A tone is `success`, `info`, `warning` or `error`; the colour means that
  kind of event and no other (a plain fact is never a green success). Undo for a notice stays available on ⌘Z after it
  goes. `news` is the quiet form. A failed save says "Not saved: …" with the real cause (`whyFailed`, `refuse`).
- Its look is `.mf-notice` (`main.css`), which the lines beside it wear too (a recording left, words not saved yet): 42px
  tall on one line, 13px corners, the popover's colour with the page's grain, a 1px edge at 11% ink, words at 0.8125rem
  and 500. Its buttons are `.mf-notice-act`: 32px tall, 9px corners, 9% ink (15% under the pointer), 5px in from the
  end, the key in quiet ink after the word. Plain news has no mark; a warning and an error have theirs.

### Bar over a page (`Toolbar variant="floating"`, `components/tiptap-ui-primitive/toolbar/toolbar.scss`)
- Every bar that floats over a page: a picture's, picked words', a table's, a film's, a file's, a reader's. The notice's
  own material, 42px tall, 15px corners. Buttons 34px with 11px corners, 2px apart, words and 17px icons in one quiet ink
  (`--mf-muted-strong`); under the pointer full ink on 8% ink; lit, the accent's words on 17% of the accent.
  A divider is 1px by 18px. The tip names the button, its key in the one keycap (`Kbd`).

### Handles on a picture or a sticker (`components/image/picture-hands.ts`, `picture-hands.css`)
- One part for both. A 9px square at each corner sizes, a 4 by 18px bar on each side pulls through to mirror, and the
  34px just outside a corner turns. A thin 1.5px edge of the accent on the picture's own shape; a sticker, which has a
  shape of its own, has none. All of it hides while the thing is in the hand.

### Questions and confirmations (`ask`, `askSure`, `renameHere`, `ui.tsx:1399`, `1620`, `1568`)
- Never a browser `confirm` or `prompt`. `askSure(question, detail, yes, { danger, at })` for a delete or a replace (a
  red button when it deletes); `ask` and `renameHere` for a typed answer, anchored at the thing (`at`) when there is one.

### A large question (`AskSheet`, `sheet.tsx` and `sheet.css`)

For what is worth stopping for: which vault, which folders, how a deck comes in, what is deleted for good, going back to
a backup. In the middle of the window, 340 to 520 wide; its heading, rows, ticks and keys are the working sheet's (below).
Esc leaves, Tab goes round inside it, and what had the focus has it again after. A long list scrolls inside it, its heading
and keys staying put; past a dozen rows `ListSearch` stands over them. What it asks about is shown: a deck as a pile of its
cards, two days as calendar leaves, each note by its name.

### The one key (`Key`, `key.tsx`; its look in `timer.css`)

30 high, 7px corners, 13px semibold. `main` is filled with the ink, one to a sheet or a card; `bare` is the way out, nothing round
it; a plain one is a shade of the ink. A keycap (`cap`) follows its word. The timer, the cards over the desktop, the sheets,
an import's ticket and a word's slip all use this one.

### An import's ticket (`import-done.tsx`, `import-ticket.css`)

One printed ticket for every import, coming out of a slot as the notes arrive. Straight edges, a dotted line and a hole
punched at each end of it. A count that asks something (“Pictures not found”) turns it over to the list. No sheet round it:
the page behind goes nearly out.

### Keycap (`components/ui/kbd.tsx`, `Kbd` and `Pressed`)
- `h-5`, `min-w-5`, `rounded-xs`, `bg-muted`, 0.625rem type, medium. Always draw a key as a keycap, even inside a sentence.

### Empty state (`Empty`, `ui.tsx:609`)
- A title (`text-title`, or `text-heading` in a narrow panel) over one plain line (typed in), and the one action with a small
  hand-drawn arrow. A page of nothing says nothing: a figure of zero is left out. "Found nothing" (`found`) is words
  alone, no painting.

### Loading (`Orb`, `components/haligtree/orb.tsx`)
- Every real wait (an import, an export, a search, a preview) is the dotted 20px orb with shimmering words beside it, and a
  "Stop" after them where the job can be given up. A wait of a blink gets nothing. Never grey bars
  (`test/no-grey-bars.test.ts`).
- Every orb also turns the window's edge light (below), so a wait shows even when the orb is out of sight.

### The window's edge light (`beam`, `components/haligtree/beam.tsx`)
- The app's one wordless signal: a light that travels round the window's edge. A wait (`working(promise)`,
  `useWorking(busy)`, `startWorking()`, main's own work over `work:busy`) turns it slowly and faint for as long as the
  work lasts, after 250 ms so quick work never flickers it. An answer (`beam(tone)`) sends it once round in the toast's
  colour: green done, blue news, amber careful, red not done, warm orange a timer.
- Done by a key, or while paper crumples on screen, a plain done or news sends no sweep (the sound and toast say it); a
  failure always does. A voice note recording makes the whole edge breathe soft red. Nothing at rest, and nothing with
  Motion off or Reduce motion on (`beam.css`).
- Use it with a notice, never instead of one: the edge says "something happened", the toast says what.

### Lists and rows
- Long lists use `VirtualList` (`ui.tsx:2942`: `estimate` 48px, rows `pb-0.5`); rows you can reorder use `SortableList`
  (`sortable.tsx`); every drag uses `carry.tsx` and nothing else. Nested things are a tree: a trunk line and a fold chevron,
  drawn without being asked.
- A row is one shape: icon or thumbnail, a title on one line cut with …, one quiet line under it at most. Search rows
  show a kind icon, the title, at most two tags then "+N", and the kind word at the right. Rows of one kind are one height.
- Top edge: every page's first thing starts 1rem (17px) under its bar, `--page-top`, given by the page itself (`Page` in ui.tsx). A page adds no top margin of its own.
- Left edge: every block on a page starts on the one left edge, hover or not, and matches every other page within 2px.
- An icon beside words that can wrap starts with them at the top: `items-start`, the icon lined up with the first line,
  never centred on the block (`items-center`, `self-center`), where it stands beside the middle of a long title. Centring
  is only for a line that cannot wrap: a button, a menu row, a chip, a title cut with … (the owner, 17 Dec, a source's
  three-line title: "they should start together from the top").

### A quote in a note (`components/tiptap-node/blockquote-node/blockquote-node.scss`, `extensions/quote-credit.ts`)
- Someone else's words are in another voice than the person's own: the display face (`--mf-display`) in italic, weight
  380, at 1.15em of the writing round it, line height 1.45, in full ink. Never the note's own face slanted, never muted.
- It is set in 1.6em from the page's left edge. Its opening mark hangs out before the first line at the words' own size
  and ink, as in the owner's commonplace book; none where the words open with a mark of their own. No bar, no stem, no
  colour, no big mark (16 Dec: "tacky"). A quote inside a quote is set in once more, with no second mark.
- The line that says who said it is the credit: back in the note's own upright face at 0.7em of the quote (about
  `text-control`), weight 500, `--mf-muted-strong`, 0.85em under the words, after a drawn rule 1.5em long in the
  credit's own ink at half strength (no rule when the line opens with a dash of its own). The app's own caption of where a copy came from
  (`data-said-from`) and a web page's `<cite>` are set the same, in `--muted-foreground`.
- Which line is the credit is told from its words (`lib/quote-credit.ts`, `test/quote-credit.test.ts`): the last line of
  two or more, a name or a title and not a sentence, or any line that opens with a dash. A line being written is not
  turned into a credit under the caret: it is set as the caret leaves it, with a 0.22s fade. A full stop at its end
  makes it a line of the quote again.
- Don't: put a quote in a box or a tinted panel, or set it in the note's own face slanted.

### Printed things (`components/haligtree/print.css` and `print.tsx`; their colours, `lib/stock.ts`)

What the app prints on cut paper: worn ink, real paper, the bordered card and the stamp (the owner, 23 Dec: "add to design
language, especially textured text and paper and bordered cards like this"; 24 Dec, of the tickets: "lets keep the textured
version/worn"). One style each, shared: study cards, stamps and tickets wear them. Anything new that is printed starts here.

- **When.** Cut paper you look at: a card, a stamp, a ticket. Never a menu, a panel, a list, a button or a note.
- **The bordered card** (`.mf-cut`, `data-stock` = one of the theme's nine colours, or `plain`). Corners 0. One ink a card:
  the words, the engraving, the line round the picture and the border are all `--in`. The border stands 0.6% of the
  card's width in from the edge (3px at least) and is 0.3% thick (1.5px at least). Everything drawn inside takes that ink
  by itself (`--foreground`, `--border`, `--primary`, the note editor's words), so never colour a thing on a card.
- **Its colours** are worked out from the theme, one style sheet a theme: the stock is the hue at OKLCH lightness 0.69 with
  dark ink (0.2), or, for a cold or dark hue, at 0.43 to 0.53 with pale ink (0.97). Never a hex, never a colour of your own.
- **Which class.** Worn words on cut paper: `mf-stockpaper` on the paper (its colour as `--st`), `mf-printed` on the large words,
  `mf-clear` on what must stay whole (small print, a painting, a barcode). A coloured, bordered card: `mf-cut`, which has all
  of it. A large figure on the bare page: `mf-worn`. Nothing else is needed, and never a second fleck picture.
- **Worn ink**: the stock shows through the ink in small flecks. One picture (`assets/print/flecks.webp`, 420px across) laid
  over the whole card at 0.7, so words, figures, engraving and border wear alike. Small print (under about 1rem) and a
  painting in its own colours lie over it (`.mf-clear`), whole. Off a card, a large figure takes `.mf-worn`: weight 750,
  letters -0.06em, from about 2.5rem up.
- **Paper** (`data-paper`): the answer's side, and a stamp that ends the day. `--mf-print-paper` under `paper.webp` (480px,
  bumps lit from the top left, pressed fibres), the deck's colour as its ink (lightness 0.37). Meaning: the plain side is
  asked, the paper side is told.
- **An engraved picture** (`<Engraved>`, `main/engrave.ts`): any picture as lines of one ink, or, for a deck with none, a
  crest drawn from its name (`{ name }`). Cut on a worker once, kept as a file, coloured by the card: never drawn in the page. A deck's
  picture that lines would show nothing of (a night sky, fog: `faint()`) gives way to the crest, `{ src, or: name }`; one chosen by hand never does.
- **The stamp** (`.mf-stamp` round a `.mf-cut`): the same card with its holes bitten out, `--nx` by `--ny` of them (41 by
  25 on a card, 15 by 9 on a small one; odd counts read as cut), no border. For a card that says something: “That is
  today’s cards finished”, “Nothing due right now”. `<MiniStamp>` is 60 by 36: a deck in a table, a card of a sheet, with no
  line round it.
- **What is hidden is under loose ink**, never a black box or a blur: a missing word (`loose-word.tsx`) and a covered part of
  a picture (`covered-picture.tsx`), everywhere they show.
- **`data-close`** adds the paper's tooth and mixes the ink into it. For the one card in front of you, never in a grid.
- The font is the plain interface font, upright, tight (-0.043em at large sizes). No serif, no italic.
- Don't: put a page or a panel round it, tint a box to match it, round its corners, tilt it, add a chip.

### A study card (`components/haligtree/card-face.tsx` and `.css`; in a grid, `card-shelves.tsx`)

Two sides of a printed card, 40 by 24 (20 by 27 under 34rem, and never so tall that its answers leave the window: 26rem less than the window, 20 to 34rem). In a short window the card and its answers draw in together for the same reason. The question's words large on the left, its deck under them,
its place in the sitting at the foot (“3/21”), one framed picture on the right.

- **Which picture**, the first there is: its own, in full colour; on the answer's side, that of the note it came from; one of
  its deck's, engraved; a pattern drawn from the deck's name. “Choose picture…” in a card's and a deck's menu overrules it.
- **Where**: about 1.7 times as wide as tall, or wider, across the top (49%); else on the right (39%). Never stretched.
- **Words by how many there are**: 7.4% of the card's width for a few, down to 2.4% for a paragraph. Then the picture gives
  way twice (30%, 20%) and goes; then the words scroll, faded at the foot, and a small card says “Read it all”. An answer
  is the largest of 7.4, 4.2, 3.4, 2.6 and 1.93% its length asks for and its card has room for, settled before it is seen.
- **In a grid**: 18rem at least, 1.25rem apart each way, words 0.875rem to 1.2rem. It costs one box, one shared fleck sheet,
  one picture and a plain shadow: no canvas, no filter, no grain; its back is drawn only once it is turned.
- **Under it**, up to three more cards of the sitting show as a pile. The four answers are plain boxes with a coloured word
  and when each brings it back; the one Space gives is filled.

### A face in the Feed (`box-extras.css`, `components/haligtree/feed-view.tsx`)

Every face there wears one sepia, so portraits of any kind read as one set with a little warmth; pointed at, a face
shows its own colours. What the app asks you (a question, a poll, a stretch) wears the drawing of clasped hands, in the
same sepia, never a “?” in a circle.

### The notch at the screen's edge (`components/haligtree/notch.tsx`, `main/notch-place.ts`, `[data-notch]` in `main.css`)

Every card folded off the desktop is a ring in one strip of frosted glass that is part of the screen's edge. It is one
window, and carrying it moves only that window: never give a ring or its card a window of its own there.

- **Its shape:** 54px wide, inner corners 20, and where it meets the edge it flares out 14 above and below. Rings 40
  across, 8 apart, 7 from the edge, straight on the glass with no disc. Px, not rem: it stays the same at every app size.
- **The glass:** light `rgb(239 230 212 / 0.79)`, dark `rgb(36 28 23 / 0.77)`, over the Mac's blur cut to the same curves
  (`native/glass.mm` `NotchPath`: change one, change both). One soft shadow. Paper is flat with a hairline; Reduce
  Transparency, and any computer but a Mac, is the theme's solid paper.
- **A name** comes out beside a ring only while it is pointed at: its own piece of the same glass, 40 tall, 15px with the
  days at 14px. In over 0.2s as it rises 10px, out in 0.1s, so two never show. The notch and its numbers never move.
- **A goal pressed** swells the glass itself to 390 wide, corners 26, over 0.42s on `cubic-bezier(0.22, 1, 0.36, 1)`; the
  card fades in after 0.14s with no paper of its own. Rings stay put, the open one gold. Notes and Today come out as
  cards of their own beside it.
- **An app filling the screen** sends it into the edge, 9px left showing, until the pointer is within 90px (0.34s).

### The timer, and anything else that comes up over the desktop (`components/haligtree/timer.tsx` and `.css`)

The owner's bar for a small thing on the desktop (24 Dec, of the notices that do not have it yet: "bland components ... that
look like a.i generated first drafts"). A box with an icon, a line, a chip and a filled button is a first draft.

- **One thing leads**: the time, a dial, the object it is about. Never an icon in front of a sentence.
- **The glass**, light or dark by the theme, and one set of keys: the main one filled with the ink (`.timer-main`), the
  others a shade of it (`.timer-key`), 24 tall when small (`.timer-small`). Words beside, never a chip.
- **One state, one colour, on every mark of it**: at work `--timer-work` (dark #ec6a43, light #b2481b), a break
  `--timer-break` (#7fd6a0, #2c7a4f), time up `--timer-up` (#e3f69a, #46600a). The ring, the bar and the blade agree.
- **Finished is a sheet of textured paper** in that colour (`--timer-sheet`), not a box with a tick in it.
- It arrives in 0.42s on `--timer-out` and leaves in 0.26s; Motion off, it is there and gone.

### A working sheet: `sheet.tsx` and `sheet.css`

For a sheet you do a job in and leave: Sort this out, the brain dump, shorter names, unused files, marking a day, closing
the week (24 Dec). Start any new one here.

- **`<Sheet width>`**: 460 to 540px, 20px of padding, no lines under the heading or over the keys. The heading says the result
  so far ("94 shorter names for your Inbox") and counts as you choose. The heading and the keys stay; the rows scroll between.
- **`<SheetRows>`**: a `VirtualList` in a box of its own, 296px at most past a dozen, faded at an edge with
  more past it. One list from first row to last, so a press never moves you. A row is lit 10px out from its words.
- Its keys are the one key (`Key`, above).
- **`<SheetTick>`, `<SheetCheck>`, `<TickAll>`**: 17px, filled with the ink. "Tick all" only past a dozen (`MANY`).
- **`.sht-seg`**: a few choices side by side, the one taken a filled patch in bold. **`.sht-ruled`**: a line to
  write on, the words on the sheet over a thin dashed line, one line tall and growing.
- **`<DayLeaf>`**: a day as a page off a calendar: a band with its month, the day in worn ink, a line under it. 118px, 96px
  where two stand side by side (`.sht-leaves`). The band is printed as the page is, with its grain; `color` is one of the nine.
- One ink. The only colours are ones the person picks (a day's) and a task's own quadrant mark.

### A goal's marks (`components/haligtree/goal-marks.tsx`, `goals.css`, `goal-span.css`)

- **A checkpoint is a stone, a step is a circle**, everywhere: two kinds of thing never share a mark. The stone (`Stone`) is
  a thin outline until it is reached, then one ink with a single fold. More faces than that read as "a little tacky" (the
  owner, 24 Dec: "minimalist yet premium"). It catches the light once as it is reached.
- **Only a goal reached has a colour**: the lime a finished timer turns to (`--g-lime`: dark #e3f69a, light #a8c935).
- **Finished looks finished** (`.g-done`): ticked, struck through, quieter.
- **What is under a goal is a tree** (`.g-tree`), folded open in place with its lines and a chevron.
- **A lit row** reaches 0.75rem past the column on both sides; its words stay on the column and its "+" stands just outside.
- **A field being added** is a "+" and a hint that types itself (`Adder`), never a row that looks like the ones there.
- **By time** (`GoalSpan`): a day adds its hours up, a week is cards you drag, a month is a line a day, a year is one line a
  goal with its stones on it. The same goal, stone and tick in all five.

### The digest and its printed things (`digest-page.tsx`, `digest-ticket.tsx`, `digest-postcard.tsx`, `ring-calendar.tsx`, `wrap-stamp.tsx`)
The digest is one page you read, laid over the app, its parts under each other in the app's own part headings
(`digest-parts.tsx`). Every number on it comes from the report (`src/main/report.ts`) and nowhere else. Two things on it are
printed: the ticket at its top and the postcard at its foot.
A print lies flat and still: no drawn thickness, no lit edge, no tilt under the pointer, no tear line its reference lacks; at
most a faint film over its picture. Its paper is square. A painting's credit stands once, on the print. Nothing on it is said
again beside it (the owner, 23 Dec). A run of pages is one move, slow at both ends (2.3s for a week); a plane flies in one arc
into its pin, growing small over its last 1.15s, and is never seen to stop.
- **The ticket**: one design each for a week, a month and a year, plainly one family: the same cream stock, ink, worn
  bold letters (`mf-stockpaper`, `mf-printed`; never the serif) and strip of figures, whatever the theme. The small ones of before too.
  Whose it is stands large and white at the foot of its painting, the leaves and “Haligtree”, as the Rijksmuseum's name does on its own.
- **The ticket printed to keep** (`ticket-out.tsx`; the owner, 26 Dec: the download “feels as much of an experience”, as in
  Wrapped): “Get your ticket”, or a press on the ticket. The room goes dark, its painting far out of focus behind; the ticket comes
  out of a steel slot in four pulls (1.7s, a rasp each), is let go, and the light passes over it once. Then “Save picture” and
  “Copy picture”. A press while it prints has it out at once; with Motion off it is simply there. Files are named “Haligtree
  digest · 2026.png” and “.pdf”: the app, the thing, its time.
- **Its charts** wear the theme's own colours, with nothing to choose (the owner, 26 Dec).
- **The postcard to yourself** wears the theme's paper, ink and colours. Sent, it folds into a plane, and the ring
  calendar that comes up in its place turns to the day it lands. A real object there may answer the pointer: its pins lean away.
- **The stamp** that says a digest is out (`wrap-stamp.tsx`): one of the ticket's own figures and what it counts.

### The digest: a plain report, and what stands in it (`digest-page.tsx`, `digest-page.css`)

- **It is a page of facts**: rows with their numbers, each with one line that says what counts. A graph is added beside a
  row and never replaces it. The plain font, one ink.
- **A digest is a ticket** (`digest-ticket.tsx`): one design each for a week, a month and a year, one family: the same
  warm paper, worn ink, a painting of its own, the facts ruled apart in the same order. Sizes are shares of its own width,
  so the small one in a list is the large one, smaller. It lies flat, corners 0, and never changes once its span is over.
- **The words used most are a landscape** (`digest-land.tsx`, `lib/words-land-draw.ts`): thin lines round each hill as on a
  map, the taller the hill the more often the word. Turned by dragging, a hill pressed comes close, its list always beside
  it. It draws only while something moves.
- **On paper** (`digest-print.css`): white, one size, all of it there; a PDF repeats no tile of a mask and turns shadows
  into pictures, so textures there are one flat picture or gone.

### Charts and reports
- What is measured is settled first, in plain words, as a table: the number's name, what counts, what doesn't, and whether
  the app really keeps it. A chart draws rows of that table and nothing else; a new number is asked for, never slipped in
  (the owner, 22 Dec: "i want to first lockdown what information we are tracking and what it means").
- Every chart carries one plain sentence, part of the chart itself, that says what makes something count, in the app's own
  words (passages, quotes, gems, deck, kind). “Shown” is never called “seen”. One row explained: all of them are.
- Its sides or parts are something every item has by itself (its kind, where it came from), never tags. A list says by which
  number it is sorted and never picks a “top”. It reads with two items, with hundreds, and after a year of growing.
- One mark for how far along one thing is. Only the mark takes a colour for a state, never the words. A dot beside words
  that wrap stands on their first line. The picked choice in a switch has the thin border its frame has.
- Nothing to press in a chart but the chart's own parts.
- When a person does a thing is a habit only where `habitOf` (`main/habit.ts`) says so: it counts days, never times, and says
  nothing that luck would do once in twenty. Before that the page says what happened and that it is no habit yet. No other
  place works out a “usually” or a “busiest” of its own (the owner, 25 Dec: "have you actually validated every single claim?").
- `leftOut` (`lib/report-words.ts`) says what a count of words leaves out, true for the days it is over.

### Stats (`stats-view.tsx`, `stats-measures.tsx`, `stats-section.tsx`, `stats.css`; approved 25 Dec)
- Six parts, fourteen numbers, one switch: “3 months”, “A year”, “Everything”. Counted in `main/over-time.ts` as the digest counts.
- `MeasureBox`: 12px corners, a hairline, a fill of a quarter of `--accent`. Its name 600, what makes it count in `--mf-muted-strong`,
  its figure in worn ink (2.6rem in a part's first box, 2rem in a pair), the change in 600 over the number before, its bars
  (6.6rem and 4.4rem tall, one ink, the running one striped, a dot for a week with none).
- `Fold`: a row 2.6rem high under the number it explains, a chevron at its left, how many at its right; its rows reach the box's
  edges, and more than twelve scroll in their own box.
- A part with nothing says “Nothing to count yet.” and what would start it. The clock of hours needs eight notes.
- What a chart says never pops: a value, a name or an axis that changes as you point, change a tab or a span is wrapped in
  `Fades` (`ui.tsx`), so the old fades out where it stands as the new fades in (the owner, 23 Dec: "new values and label
  just pops in"). A count that only grew rolls (`Rolling`).

### The sound of something opening (`lib/sound.ts`)

The panel, menu or sheet that opens plays it, once. What opened it stays silent: both playing was heard as a double.

## What to check before a new screen is called done

1. A part of this file exists for each thing you drew, and you used it, not a copy.
2. Beside the nearest existing screen: same left edge, same column width, same type size (`playbook/handbook/3-check.md`).
3. Light, dark, Paper, Soft, Brutal; 100% and 150%; narrow window.
4. At scale, drawn and looked at before anybody asks (the owner, 24 Dec: "what doe sthis look like at scale?"): with
   nothing, one, three, three hundred and thousands in it, and with a very long name. A long list says how many, scrolls in a
   box of its own with its heading and keys still in sight, and can be searched.
5. Hand cursor on everything clickable; every move glides or fades, none jumps; nothing moves under the pointer; no outline
   round a shaped thing.
6. Words: plain English, no em dashes, every named button in curly quotes, every number formatted.
7. Every icon beside words that wrap starts on their first line, with the longest words you can give it (Lists and rows).

## Where this file and `DESIGN.md` disagree

`DESIGN.md` was last brought in line with the code on 1 Nov. These are the places the code has moved since; the code
wins until `DESIGN.md` is rewritten (the first three were edited into it on 11 Dec):
1. The one curve is ease in and out, `cubic-bezier(0.42, 0, 0.58, 1)` (382 uses; 1 left over: a comment in `mono-card.tsx`),
   not `(0.16, 1, 0.3, 1)`. The playbook's `reference/tokens.md` line 132 still says the old curve.
2. Pixel figures in `DESIGN.md` are at a 16px rem; the app is 17px.
3. Page tabs have one look, the plain pills; the boxed track was cut on 15 Dec (`DESIGN.md`'s "Chip tabs" says so since 17 Dec).
4. Corners: `DESIGN.md` says 4 / 8 / 10 / 14. In code at 100%: tooltips 5.4, menu rows 5.4, menus 8.2, buttons and inputs
   10.9, islands 19. The comment on `rounded-float` in `lib/float.ts` says "6px"; at the current radius it is 8.2.
5. `lib/theme.ts` says "the default first" over a list that starts with GitHub, while `DEFAULT_THEME` is `paper`.

## Not built yet (item 98's larger plan)

The live page is built (above). Still to come: a copy of this file as an artifact for the owner. The hover card
(`note-preview.tsx`) and the pane tabs are not on the live page: the first needs a real note under the pointer, the
second is the row over every page already.

## How long a notice stays

Three lengths, by what the notice asks of you, all in `src/main/waits.ts` (24 Dec). A notice never has a number of its own;
`test/waits.test.ts` fails on one that does.

| It asks you to | It stays | Name |
|---|---|---|
| take it back (“Undo”, “Bring it back”) | 6 seconds; confetti waits as long | `TAKE_BACK` |
| read it (a problem, a blocked site, a notice with a button) | 12 seconds | `READ` |
| answer it (a practice, a review, a task, the end of a session) | 2 minutes; 10 when asked while you were away | `ANSWER`, `ANSWER_AWAY` |

A plain word that something was done (“Copied”) asks nothing and goes after about 3 seconds (`SAID`). Pointing at any of
them holds its time (`usePatience`). “Undo” stands only beside something that changed: opening a thing, or closing a
notice, has none.
