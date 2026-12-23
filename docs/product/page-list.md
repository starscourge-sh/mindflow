# Every page of Haligtree, for a skills pass

Taken from the code on 22 Dec: the main window's pages are the `view.id` switch in `src/renderer/src/home.tsx`
(names as the sidebar says them, `SECTIONS`); the windows apart are `src/main` (`?view=`) and the quick capture box
(`App.tsx`). Go top to bottom; tick "Done" with the day.

Skills: Impeccable's `/impeccable <command>` (layout, audit, harden, clarify, distill, critique, polish, typeset,
onboard, animate), Emil's (`break-ui`, `review-animations`, `animation-performance`, `choreograph`, `gestures`,
`emil-design-eng`), Pocock's (`diagnosing-bugs`, `improve-codebase-architecture`). Every page also gets the app's own
gate (`playbook/handbook/3-check.md`) and the two artifacts (Mistakes, What the Pictures Check).

## 1. The frame, on every page (do first: every page inherits it)

| # | Part | Where in the code | Skills | Done |
|---|---|---|---|---|
| 1 | Sidebar and its rail (Inbox, Tasks, Questions, Gems, Books icons; folders; Favorites; Recent; book switcher) | `side-*.tsx` | layout, audit, polish | |
| 2 | Tab bar and Back / Forward | `tab-row.tsx` | polish, review-animations | |
| 3 | Each page's top bar (count, find, sort, "…", the main button) | per view | audit (one rule for the main button) | |
| 4 | Search ⌘K, and "Open anything here" (`pick`) | `components/search.tsx` | emil-design-eng, clarify | |
| 5 | Menus, right-click menus, popovers, notices (toasts), hover tips | `ui.tsx`, `float.ts` | distill, clarify, emil-design-eng | |
| 6 | "New note" button | `home.tsx` | polish | |

## 1b. Onboarding (the welcome's eleven steps are `welcome.tsx`; then `getting-started.tsx`, `page-hint.tsx`, `tour.tsx`, `whats-new.tsx`)

Welcome 1 Why, 2 You, 3 Catch, 4 Write, 5 Remember, 6 Out of the box, 7 Name it, 8 Make it yours, 9 Permissions,
10 Your notes (imports), 11 Ready; Getting started on Home; a page's first-visit line; every first-time empty page;
"Show me" and What's new. Skills: onboard, clarify, choreograph, review-animations. The owner's checklist page lists
them one row each (claude.ai/artifact/E5cNH1X5SbpJy9cjpFwuhL, 70 rows).

## 2. Pages in the main window (sidebar order)

| # | Page | `view.id` | Holds | Skills | Done |
|---|---|---|---|---|---|
| 7 | Home | `home` | desktop cards, digest corner card | layout, critique | |
| 8 | Inbox | `inbox` | captures list | layout, harden, break-ui | |
| 9 | Journal: a day | `day` | the day's page | typeset, layout | |
| 10 | Journal: week | `weekpage` | Summary, "This week in notes", tasks | critique, distill (the look-alike boxes) | |
| 11 | Journal: month | `monthpage` | month grid | layout | |
| 12 | Journal: year | `yearpage` | year grid | layout | |
| 13 | Writing and its folders | `articles`, `folders` | notes list, folders | layout, harden | |
| 14 | A note open (the editor, its side panel, page looks) | note | TipTap page, right panel | typeset, polish, review-animations | |
| 15 | Questions, and a question open | `questions` | open and answered, clues | audit (main button), layout | |
| 16 | Gems (and Terms, and its folders) | `nuggets` | gems, terms | critique (folders out of the sidebar, ask 11) | |
| 17 | Review | `review` | study cards | critique, polish (card redesign) | |
| 18 | Tasks: Today | `today` | week strip, Today's three, For tomorrow | layout, break-ui | |
| 19 | Tasks: Upcoming | `upcoming` | dated tasks | layout | |
| 20 | Tasks: Later | `later` | by tag | layout | |
| 21 | Tasks: Routines | `routines` | repeating tasks | clarify | |
| 22 | Tasks: All | `alltasks` | every task, Maybe, Done | harden, choreograph (folds) | |
| 23 | Tasks: New | none | a tab in your app's screenshots that main's code does not have (`TASK_TABS` holds Today to All, Projects, Goals): find where it comes from first | audit | |
| 24 | A task open | task | When, Practise it, Goal, Log | polish | |
| 25 | Projects, and a project open | `projects`, `project` | project list, project page | layout | |
| 26 | Goals (in Tasks and on its own), and a goal open | `goals`, `taskgoals` | table, cards, goal page | layout, audit, harden, distill (asks 1 to 8) | |
| 27 | Calendar | `calendar` | week and month, events | layout, gestures (drag events) | |
| 28 | Practices | `practices` | practice timer page | distill | |
| 29 | Feed | `feed` | resurfacing feed | critique | |
| 30 | Queue | `queue` | reading queue | layout | |
| 31 | Books | `reading` | books, PDFs, collections | layout, polish | |
| 32 | A PDF open | `pdf` | PDF reader | polish, animation-performance | |
| 33 | A web page open | `web` | web reader | polish | |
| 34 | Tags | `tags` | tag list, a tag's page | layout | |
| 35 | Sources, and a source open | `sources`, `source` | sources, source page | layout | |
| 36 | Stats, and its digests (week, month, year) | `stats` | numbers, Wrapped | critique, typeset | |
| 37 | Map (the graph) | `map` | links graph | critique (ask 9: closer to Obsidian's), animation-performance | |
| 38 | Files | `media` | images, audio, video | layout | |
| 39 | Recent | `recent` | recently opened | layout | |
| 40 | Archive | `archived` | put-away things | layout | |
| 41 | Bin | `discarded` | binned things | clarify | |
| 42 | What Haligtree can do | `powers` | the feature tour | onboard, clarify | |
| 43 | Settings | `settings` | every setting, the 3D book | polish (keep its shape) | |

## 3. Windows apart from the main one

| # | Window | Where | Skills | Done |
|---|---|---|---|---|
| 44 | Quick capture (note, task, question, word, signature) | `App.tsx` | emil-design-eng, gestures | |
| 45 | Sticky notes and goals on screen | `?view=sticky` | polish | |
| 46 | Focus timer | `?view=focus` | polish | |
| 47 | Notch | `?view=notch` | polish | |
| 48 | Nudge | `?view=nudge` | clarify | |
| 49 | Meeting | `?view=meeting` | layout | |
| 50 | Menu bar | `?view=menu` | distill | |
| 51 | Look Up card | `?view=look` | polish | |
| 52 | Guides and glow (the screen-edge overlays) | `?view=guides`, `?view=glow` | review-animations | |

## 4. Moments, walked as a person

| # | Moment | Skills | Done |
|---|---|---|---|
| 55 | "Start fresh…" | clarify | |
| 56 | Dark, light and the other looks, on every page above | audit (theming) | |
| 57 | A narrow window, on every page above | harden, break-ui | |
