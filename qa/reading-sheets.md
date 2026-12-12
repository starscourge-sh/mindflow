# Reading a run's sheets

Every qa/run-one.sh run and every gate leaves contact sheets (qa/frame-sheets.sh). A check only asks what someone
thought to ask; the sheets are read the way the owner reads the app. Read every frame of every sheet, the whole window,
not only the part the change touched, and write down everything in these six kinds (the owner, 13 Dec: "look for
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

Each finding: the kind, what a person sees in plain words, the sheet and frame, and whether it is new. Nothing is
"by design" without the owner's own words saying so (docs/product/work-waiting.md, git log).
