# Reading a run's sheets

Every qa/run-one.sh run and every gate leaves contact sheets (qa/frame-sheets.sh). A check only asks what someone
thought to ask; the sheets are read the way the owner reads the app. Read every frame of every sheet, the whole window,
not only the part the change touched, and write down everything in these nineteen kinds (the owner, 13 Dec: "look for
everything that would fall in the category of visual bugs and general inconsistencies or lack of synergy and
duplication"):

1. Visual bugs: anything over anything else (a switch over the capture bar, a button over a row's words), words cut
   off or clipped, faint or unreadable text, something half drawn, empty when it should not be, a jump between two
   frames, a thing left behind from the page before, misaligned edges.
2. Inconsistencies: words that contradict what is shown ("14:10 to 14:11 · Now" at 14:35), numbers that do not add up
   ("14:11 to 14:35" called 23 min), the same thing called or drawn two ways, a page that looks unlike its siblings.
3. Lack of synergy: two features that ignore each other (a notice that takes the capture bar's place, a card that
   covers the list it sits in, a setting one page honours and the next does not).
4. Duplication: one thing listed twice, two controls for the same choice on one screen (the sidebar's Week, Month,
   Year and the page's own Day, Week, Month, Year switch), the same words said twice.

5. Vagueness: a label, notice or control that does not say plainly what it is or what will happen ("not counted yet"
   with no way to count it shown, a card whose point is in 6-point type, an icon with no word), a heading that names
   nothing, a page whose purpose a first-timer cannot read in three seconds.
6. Spacing (the owner, 13 Dec): too much padding or gap (an empty band, a box far taller than what is in it, a page
   that floats in white space) and too little (no breathing room: things pressed against each other or an edge);
   uneven gaps between siblings that should match; a column whose edge differs from its neighbours'.

Beyond the six, every frame is also held to the app's standing rules (AGENTS.md, DESIGN.md, the playbook):

7. Hierarchy: what matters most is unmissable (never small grey text far from what it is about); the open or current
   thing stands apart by place and size, not by a small label in a row like the others.
8. Edges: every part lines up with the page's one column (left edge, width) and with its neighbours.
9. Words: plain English, no jargon, no em dashes, button names in curly quotes inside a sentence, no other app named in
   the app's own words, no bland line under a header explaining the page.
10. Controls: built from the app's own look, never a stock browser control; no rectangular outline or focus ring round a
    shaped thing; every clickable thing shows the hand.
11. Lists and menus: nested things drawn as a tree with lines and a fold chevron; writing first, notes before tasks; no
    menu or submenu of one row; popovers group their rows in labelled islands.
12. What the app wrote: anything in a note that is not the person's words is set apart (a quiet panel or muted ink,
    labelled).
13. Waiting: always the orb with shimmering words, never grey bars; nothing that keeps moving or typing while the person
    is trying to read or write.
14. Both looks: a fault in the light look is looked for in the dark one too, and the other way round.
15. Dead ends and stale things: a page with no way back or on, a count or date that no longer matches what is shown, a
    notice about something already done.
16. Too many words (the owner, 13 Dec, on a task's "Focus so far" card: "looks like jsust text vomit"): a box that
    reads as a paragraph where a number, a bar or one line would do. Signs: the same number said twice ("1 h 4 min",
    then "1 h 4 min of ~30 min planned"); a sentence explaining a feature not yet shown ("From the next one, each
    session shows here as a bar"); words that contradict the number beside them ("ran its full length" on a session
    34 min over); a symbol in place of a plain word ("~30"). Say it once, show it as a mark if it can be one, and
    cut the rest.
17. One object, one look (the owner, 13 Dec, on a task's subtasks: "inconsistencies buddy"): the same thing drawn in
    two places must carry the same parts in the same order (the list's subtask had its priority ring, time spent,
    struck when done; the task page's had none of it), and its right-click menu must be the same menu with the same
    words in both (one gave four bare rows and "Delete", the other the full menu and "Move to the Bin"). Lay the two
    places' frames side by side; a walk that shows an object in one place opens it in the other too.
18. Hands on it (the owner, 13 Dec, on drags and hover): a drag card born away from the pointer or saying the wrong
    drop; a drop place that reads as a bare label, not a place; room kept blank for buttons that only show on hover,
    cutting the words beside it. Two-second frames miss motion: drags are checked by sampling every frame in the page,
    and a walk that drags or points takes its own picture mid-drag and mid-hover.
19. Type sizes (the owner, 13 Dec, on the quick capture box and the card under it: "the text sizes are weirdly different
    here arent they"): more sizes than a screen needs, or the wrong one bigger. Signs: a heading smaller than the words
    under it; three sizes for one row of controls; two things side by side (a box and its card) that do not read as one
    family. Every size comes from DESIGN-LANGUAGE.md's steps: one for labels and controls, one for writing.
20. Alike things spaced alike (the owner, 13 Dec: "padding and margin of the line seems to change if its a raw line
    versus a bullet. why? they are both just lines?"): two things a person sees as one kind (a plain line and a bullet
    line, a note typed and the same note reopened) sit at the same height and gap. Signs: rows of one kind whose gaps
    differ; a list standing apart from the lines round it.
21. Moved, not only at rest (the owner, 13 Dec: "when a line overflows horizontally, the code snippet loses padding";
    "what if i want line breaking ?"): once a box has scrolled, or the caret sits at the end of a long line, its padding,
    edges and controls still hold, and a way to see all of it is offered where it runs out of room. Signs: words flush
    against a box's edge; a line cut at the box's side with nothing offered to wrap it.

The run also writes "<frames>.seen.txt" (named on its last line): what qa/page-audit.mjs found plainly wrong in each
frame (a control under something else, two controls overlapping, words cut off without "…", "undefined" or an em dash
on screen, grey loading bars, the same row twice in a list, a clickable thing without the hand, and of kind 16 the same amount twice in one card, panel or row, or a panel holding over 45 words of running text). Each line names its
first frame. They are leads: look at that frame, judge it, and report or dismiss each with a reason.

Each finding: the kind, what a person sees in plain words, the sheet and frame, and whether it is new. Nothing is
"by design" without the owner's own words saying so (docs/product/work-waiting.md, git log).
