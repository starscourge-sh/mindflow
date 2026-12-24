import {
  Rows3, BookA, SquareMinus, BringToFront, SendToBack,
  ArrowDownAZ, CalendarArrowDown, CalendarArrowUp, ClockArrowDown, ClockArrowUp,
  AlarmClock, AppWindow, PictureInPicture2, ArrowUpRight, BellOff, Archive, ArchiveRestore, BookPlus, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpDown, Ban, Bell, Braces, BookCopy, BookOpen, Bookmark, BookmarkMinus, BookmarkPlus, Brain, Calendar,
  CalendarClock, CalendarDays, CalendarPlus, CalendarX, Camera, CameraOff, ChartBar, CheckCheck, ChevronsDownUp, ChevronsUpDown, CircleCheck, CircleOff,
  MousePointerClick, CircleX, Clipboard, Clock, Folder, Columns2, Copy, CopyPlus, Dice5, DoorOpen, Download, GripVertical, Eraser, ExternalLink, Eye, EyeOff, FilePlus, FileText, Files, Flag,
  FolderCheck, FolderInput, FolderMinus, FolderPlus, Footprints, Gift, GraduationCap, Hash, History, Hourglass, House, Image, Images, Inbox, Keyboard, LayoutGrid,
  Library, Lightbulb, Link, List, ListChecks, ListPlus, ListStart, Lock, LockOpen, LogOut, Map as MapIcon, Maximize2, Merge, MessageCircleQuestion, MessageSquare, Minimize2, Monitor,
  Share2, MoveRight, NotebookText, Palette, Languages, Scissors, Pause, Play, Scale, ScanText, PanelLeft, PanelRight, Pencil, Pin, PinOff, Plus, Quote, Repeat, RotateCcw, Search, Settings, Shapes, Shield,
  ShieldCheck, Smile, Snowflake, Sparkles, Sprout, Sticker, SquareCheck, SquareSquare, SquareKanban, SquarePen, Star, StickyNote, Sun, Tag, Target, Timer, Trash2, Type, Undo2, Ungroup, Upload,
  PanelTop, PanelsTopLeft, Speech, ThumbsDown, ThumbsUp, Unlink, User, UserCheck, UserX, Video, Volume2, VolumeX, WandSparkles, Wrench, X, Zap, PenLine, SpellCheck, Mic, ArrowLeftRight, ClipboardPaste, Minus, Highlighter, Layers, Heart, StarOff, ArrowUpToLine, ArrowDownToLine, ToggleLeft, ToggleRight, FlipHorizontal2, FlipVertical2, GalleryVertical, File as FileIcon, Moon, ScrollText, Users, Magnet, Mountain, PaintBucket, Telescope, Cloud, ImagePlus, ImageOff, Crop, Brush, Contrast, Puzzle, type LucideIcon,
  Grid2x2, Blend, ArrowUpZA, ArrowDownWideNarrow, ArrowUpNarrowWide
} from 'lucide-react'
/** The projects' own cabinet and a picture's taped print, named here and drawn by menu-icon.tsx: their drawings are not
 * imported, so these rules stay plain words and lucide's icons, read by the tests under plain `node --test`. */
export const CABINET = 'cabinet'
export const TAPED = 'taped'

/**
 * One icon for every line of a menu, app-wide: a right click on a row, a ⋯
 * menu, a group's menu. Each line is matched by its words, so the menus
 * themselves stay lists of words and the drawing follows the meaning. The
 * first rule that fits wins, so the narrow ones come before the broad.
 */
type Drawn = LucideIcon | typeof CABINET | typeof TAPED
const RULES: [RegExp, Drawn][] = [
  // Folding, in every menu, the sidebar's own two (home.tsx's "Fold everything in the sidebar"): chevrons drawn together to
  // fold, apart to unfold. First, so the thing folded ("all subtasks", "every card") never lends its own drawing (the
  // owner, 6 Dec: "the app needs to be consistent please").
  [/^(fold|collapse)\b/i, ChevronsDownUp],
  [/^(unfold|expand all)\b|^open the cards it folded/i, ChevronsUpDown],
  // A note's own menu (the owner's, 19 Dec): its kind, where it goes, study and questions, each its own drawing.
  [/^kind$/i, Shapes],
  [/^keep the answer as a note$/i, StickyNote],
  // The session timer's own menu (main's focus:menu).
  [/^in the notch$/i, PanelTop],
  [/^on the strip at the edge$/i, PanelRight],
  [/^floating free$/i, SquareSquare],
  [/^back to its place$/i, Undo2],
  [/^end the break$/i, X],
  [/^move (\d[\d,]* )?to( a)? folder in writing…$|^move (\d[\d,]* )?to…$/i, FolderInput],
  [/^make study cards from it$/i, GraduationCap],
  [/^remember( \d[\d,]*)?$|^stop remembering( \d[\d,]*)?$/i, Lightbulb],
  // "Folder" as a way to group a list: the folder, never the fold's chevrons its first letters once matched.
  [/^folder$/i, Folder],
  // A list's own "Group" and the ways it groups and sorts, as lines of a submenu (the owner, 18 Dec: "no icon...?" on
  // Writing's "Group" and its "None"). "Date" as a way to group is the calendar, not "Add a date"'s plus.
  [/^group$/i, Rows3],
  [/^none$/i, CircleOff],
  [/^date$/i, CalendarDays],
  [/^first letter$/i, ArrowDownAZ],
  [/^highest rated$/i, Star],
  [/^next review$/i, CalendarClock],
  [/^(give it a|change its) length$/i, Hourglass],
  [/^link (another |a )?folder/i, Link],
  [/^part of a goal$/i, Target],
  [/^get ready/i, AlarmClock],
  // Tasks' "Move every open task to Maybe": a new start growing, never a task's tick or a move into a folder.
  [/^move every open task to maybe/i, Sprout],
  [/^painted$/i, Brush],
  // A sticker's own menu (extensions/stickers.tsx): raised over its neighbours, peeled off the note, or its shelf row removed.
  [/^bring to front$/i, BringToFront],
  [/^send to back$/i, SendToBack],
  [/^peel off$/i, Eraser],
  [/^take off the shelf$/i, SquareMinus],
  // Onto the shelf, from a sticker's menu or a picture's: the sticker itself, never the plain plus of adding a row.
  [/^add to sticker shelf$/i, Sticker],
  // A picture in its own colours, as it was taken (page-looks.tsx), beside “Painted” and “Black and white”.
  [/^as taken$/i, Camera],
  // The iPhone's camera, as the Mac offers it (Continuity Camera): "From your iPhone…" in a note's menu, "From its barcode, with your iPhone…" among the sources.
  [/\biphone\b/i, Camera],
  [/^(in )?black and white$/i, Contrast],
  // The other two looks a note's pictures can take (page-looks.tsx): old print browns, and the page's own two inks.
  [/^sepia$/i, Palette],
  [/^two inks$/i, Blend],
  // A picture run across the margin column, breaking the page's grid on purpose (page-looks.css).
  [/^across the margin$/i, ArrowLeftRight],
  [/^cut out the subject$/i, Scissors],
  // A picture or a sticker turned over and set straight, and a picture on paper under a strip of tape (image/picture-turned.ts).
  [/^mirror left to right$/i, FlipHorizontal2],
  [/^mirror top to bottom$/i, FlipVertical2],
  [/^set straight$/i, RotateCcw],
  [/^taped print$/i, TAPED],
  // The row that holds those three looks of a picture (block-menu.tsx), and its caption read as a museum's label.
  [/^effects$/i, WandSparkles],
  [/^as a museum label$/i, Tag],
  [/^header row$/i, PanelTop],
  [/^header column$/i, PanelLeft],
  [/^fit to width$/i, ArrowLeftRight],
  // A sort's own ways, each its own drawing: "Newest" took "New…"'s plus and the rest fell to the dot (the user, 22 Nov).
  [/^newest( first)?$/i, CalendarArrowDown],
  [/^oldest( first| binned)?$/i, CalendarArrowUp],
  // Files' other orders (files-table.tsx FILE_SORTS): by size, by length, by how many notes hold it.
  [/^(largest|longest)$/i, ArrowDownWideNarrow],
  [/^(smallest|shortest)$/i, ArrowUpNarrowWide],
  [/^in most notes$/i, Files],
  // Tasks in four boxes (tasks-view.tsx's ⋯ menu): it stood blank above "Your order" (the owner, 18 Dec).
  [/^eisenhower matrix$/i, Grid2x2],
  [/^counts$/i, Hash],
  // The Recent page, as the sidebar draws it.
  [/^recent$/i, History],
  [/^recently (changed|edited|opened)$/i, ClockArrowDown],
  [/^longest (unchanged|without a log)$|^least recently/i, ClockArrowUp],
  // Goals' Table in two parts: the ones with the nearest day first.
  [/^needs you now$/i, AlarmClock],
  [/^a to z$|^alphabetical|^by name$/i, ArrowDownAZ],
  [/^z to a$/i, ArrowUpZA],
  // A picture's own ways (a cover, a face): what happens to the picture, never the stock arrow or bin (the owner, 26 Nov:
  // "tacky looking overly used icons"). Paste keeps the clipboard: it says where the picture comes from.
  [/^(your own picture|(add|change|choose) (a |the )?(picture|photo|cover))/i, ImagePlus],
  [/^reposition/i, Crop],
  [/^(remove|take off) (the )?(picture|photo|cover)|^take the picture off/i, ImageOff],
  // Projects, where tasks live (side-projects.tsx, projects-view.tsx): a project wears its cabinet, as its row does.
  [/^all projects/i, CABINET],
  [/^new project/i, FolderPlus],
  // Moving a task into a project picked from the list (task-pick.tsx): the project's cabinet.
  [/^a project…?$/i, CABINET],
  // A project that gathers a tag's tasks to itself (side-projects.tsx, lib/projects.ts): drawn in, as by a magnet.
  [/^gathers? (a tag|them)/i, Magnet],
  // Wander (lib/wander.ts): on along a link, or another note by chance.
  [/^follow a link/i, Footprints],
  [/^another$/i, Dice5],
  // A sticky task's own menu (main's sticky menu): ticked off.
  [/^mark (it )?complete/i, CircleCheck],
  // Home's “Start here” card put away (home-brief.tsx).
  [/^don.t show/i, EyeOff],
  // A task grown into a goal (tasks-view.tsx): the goal's own flag.
  [/^turn into a goal/i, Flag],
  [/^i reached it$/i, CircleCheck],
  [/^not reached after all$/i, RotateCcw],
  [/^define a word/i, BookA],
  [/^take off the board/i, SquareMinus],
  [/^make a project for this folder/i, CABINET],
  [/^move (?:[0-9,]+ )?to project/i, FolderInput],
  [/^archive project$/i, Archive],
  [/^bring back from the archive$/i, ArchiveRestore],
  [/^group [0-9,]+$/i, Layers],
  // Writing help on picked words (writing-help.tsx), Hal AI's (Apple Intelligence on this Mac): the group, then each help.
  [/^writing help$/i, Sparkles],
  [/^fix it$/i, SpellCheck],
  [/^shorter$/i, Scissors],
  [/^friendlier$/i, Smile],
  [/^plainer$/i, Type],
  [/^in my words$/i, PenLine],
  [/^make it a card$/i, Layers],
  [/^pull the quote$/i, Quote],
  // A book's ribbon (pdf/ribbon.tsx): laid, gone to, taken out.
  [/^lay the ribbon/i, BookmarkPlus],
  [/^go to the ribbon/i, Bookmark],
  [/^take the ribbon out/i, BookmarkMinus],
  // Files: the pictures most like this one (picture-sight.ts).
  [/^more like this$/i, Images],
  // Lines found falling back to the dot (test/menu-icons.test.ts lists any new ones).
  // ⌘K's Actions and the lines menus build from a name (the owner, 27 Nov: "Go again: Chip at the wall…" on a bare dot).
  [/^go again\b/i, RotateCcw],
  // The sandbox's notice when its examples' dates have drifted: "Reset the sandbox" lays them down again, dated from today.
  [/^reset the sandbox\b/i, RotateCcw],
  [/^define\b|^what .+ means by\b/i, BookA],
  [/^what can .+ do\?$/i, Lightbulb],
  // A length on its own ("15 min", "1 h 30 min", "2 h"): how long a task takes, picked from its menu (the owner, 3 Dec).
  [/^i have \d+ minutes?$|^~\d|^\d+ (min|h)( \d+ min)?$/i, Hourglass],
  [/^keep “/i, Plus],
  [/^keep (it |[0-9,]+ )?in words$|^fill in (its meaning|[0-9,]+ meanings)$|^(make it )?a term$/i, BookA],
  [/^a project…$/i, FolderInput],
  [/^a section$/i, ListStart],
  // Each change its own drawing before the broad "change …" pencil, which "Rename…" beside them already wears: a folder's
  // "Rename…" and "Change icon…" both drew it (the owner, 16 Dec).
  [/^change (its |the )?icon/i, Smile],
  [/^change the work/i, BookOpen],
  [/^change its day/i, CalendarDays],
  [/^change .+…$/i, Pencil],
  [/^get [A-Z]/, Download],
  // One or many marked done wear the one tick; “Add a subtask” is a line added to a list, and the five minutes a first
  // step beside the session's clock: each pair stood in the task menu with one drawing (22 Dec).
  [/^mark ([0-9,]+|it) done$/i, CircleCheck],
  [/^add a subtask/i, ListPlus],
  [/^mark .+ as read$/i, CheckCheck],
  [/^take .+ out of (read|the queue)$/i, CircleX],
  [/^unlink\b/i, Unlink],
  [/^play from\b/i, Play],
  [/^don’t show\b|^don't show\b/i, EyeOff],
  [/^gathers a tag|^gather them$/i, Tag],
  [/^follow a link$|^another$/i, Footprints],
  // A link to a name two notes in the vault have (note-link.ts chooseNote): each note by its path, or neither.
  [/\.md$/i, FileText],
  [/^a new empty note instead$/i, FilePlus],
  // Home's goals (the strip's own menu, and ⌘K's “Goals on Home…”): which goals show there, by their day or by your choice.
  [/^choose what shows here/i, ListChecks],
  [/^the nearest (\S+ )?goals?$/i, CalendarClock],
  [/^only the goals i choose$/i, ListChecks],
  // The Calendar's panels, as lines of its ⋯ when the bar is narrow.
  [/^the small month and calendars$/i, PanelLeft],
  [/^upcoming$/i, PanelRight],
  // A row of columns in a note (block-menu.tsx): each column a card, or plain columns again.
  [/^show as cards$/i, LayoutGrid],
  [/^show as plain columns$/i, Columns2],
  // How many across, on a row's grip (cut list #28).
  [/^add a column$|^(two|three) columns$/i, Columns2],
  // A table's row and column menus (table-menu.tsx): where the new one goes.
  [/^insert row above$/i, ArrowUpToLine],
  [/^insert row below$/i, ArrowDownToLine],
  [/^insert column left$/i, ArrowLeft],
  [/^insert column right$/i, ArrowRight],
  [/^merge or split cells$/i, LayoutGrid],
  // Two notes made one (a capture's “Where it goes”): the same mark its row in the details wears.
  [/^merge into/i, Merge],
  [/^clear (row|column) contents$/i, Eraser],
  // A done task's long notes kept as a note of their own (tasks-view.tsx).
  [/^keep what you wrote as a note$/i, NotebookText],
  // A person made a character of a work, or a character a real person again (avatar.tsx).
  [/^make a character of a work/i, BookOpen],
  [/^make a real person$/i, User],
  [/^add as a character$/i, BookOpen],
  // A person marked as you, wearing your photo, or not you any more (avatar.tsx's markMe).
  [/^this is me$/i, UserCheck],
  [/^this is not me$/i, UserX],
  // Media: a file into a note, where it is used, and how to look at one.
  [/^put .*in a note/i, FilePlus],
  [/^used in$/i, Link],
  [/^show in media$/i, Image],
  [/^look at it$|^preview it$|^look over$/i, Eye],
  [/^play it$/i, Play],
  [/^a book with no file yet/i, BookOpen],
  // The PDF reader's Pages menu: how pages are laid out, and how they look.
  // Review's hint from Hal AI: a nudge, then a stronger one.
  [/^(give me a hint|a stronger hint)$/i, Lightbulb],
  [/^five cards from (this chapter|these pages)$/i, Sparkles],
  [/^continuous scroll/i, GalleryVertical],
  // A task in your Mac's Reminders.
  [/^add to reminders$/i, Bell],
  [/^take out of reminders$/i, BellOff],
  // The offers under a note (note-offers.tsx), named as their lines are.
  [/^you already wrote this/i, Copy],
  [/^join them$/i, Layers],
  [/^link it$/i, Link],
  [/^use this name$/i, Type],
  [/^(keep it as|add it to) the summary$/i, Sparkles],
  [/^single page$/i, FileIcon],
  [/^two pages$/i, BookOpen],
  [/^paper pages$/i, ScrollText],
  [/^white pages$/i, Sun],
  [/^dark pages$/i, Moon],
  // The PDF reader's View menu: the rail's other pages in grey.
  [/^only this page in colour$/i, Palette],
  [/^captures\b/i, Inbox],
  [/^no deck$/i, CircleOff],
  // A task that is a step on no goal (task-goal.tsx).
  [/^no goal$/i, CircleOff],
  [/^a landscape sketch/i, Mountain],
  [/^its colou?r$/i, PaintBucket],
  [/^backdrop/i, Mountain],
  [/^snap to other shapes/i, Magnet],
  [/^keep the tool/i, Lock],
  [/^put it first/i, ArrowUpToLine],
  [/^stop putting it first/i, ArrowDownToLine],
  [/^record a voice note/i, Mic],
  // A meeting: both sides of a call, who said what.
  [/^(record (a call or lecture|this meeting)|recordings$|note this moment|stop and keep the recording)/i, Users],
  [/^delete the recording/i, Trash2],
  // A misheard word in a meeting line, fixed in place.
  [/^fix this line$/i, SpellCheck],
  [/^keep asking/i, Repeat],
  [/^missed$/i, CircleX],
  // A goal's own lines: a someday goal wears the telescope wherever it shows; given a day, the calendar with a plus; settled, opened again.
  [/^make it someday$/i, Telescope],
  // The contents rail beside a long note: standing open, or the line until pointed at (a note's menu).
  [/^contents always open$|^contents when pointed at$/i, PanelRight],
  [/^smooth scrolling$/i, MousePointerClick],
  [/^what's new$|^what’s new$/i, Sparkles],
  [/^design language$/i, Shapes],
  // Maybe, one mark wherever it is offered: a cloud, a thought not yet a plan (the owner, 1 Dec: "cloud/thought icon for 'maybe'").
  [/^maybe$|^(move|put) (it |\d+ )?(in|into) maybe|^bring (it|all|\d+) back/i, Cloud],
  [/^give it a day…?$/i, CalendarPlus],
  [/^open it again$/i, RotateCcw],
  [/^switch$/i, ArrowLeftRight],
  [/^collect what i copy/i, ClipboardPaste],
  [/^set it aside/i, Archive],
  [/^no length$/i, CircleOff],
  [/^the session$|^i have \d+ min/i, Timer],
  [/^make it a line/i, Minus],
  [/^keep the link/i, Link],
  [/^look up$|^look up “/i, Search],
  [/^highlight$/i, Highlighter],
  [/^reopen what you closed/i, RotateCcw],
  // A read that failed, asked again (ui.tsx's notice, a tag's page).
  [/^try again$/i, RotateCcw],
  [/^decks$/i, Layers],
  [/^liked$/i, Heart],
  [/^make everything smaller/i, Minimize2],
  [/^tell it what to do/i, MessageSquare],
  [/^journal$/i, Sun],
  [/ style$/i, Palette],
  [/^turn .+ on$/i, ToggleRight],
  [/^turn .+ off$/i, ToggleLeft],
  [/^turn face up|^turn over/i, FlipVertical2],
  [/^bring (back|it|them)/i, Undo2],
  [/^make it a (step|subtask)/i, ListChecks],
  [/^mark it again|^name this day|^add another name/i, Flag],
  [/^take (the line|it) (out|off)/i, X],
  [/^mark mistakes/i, SpellCheck],
  [/^fit height/i, ArrowUpDown],
  // A small window's two switches: it grows with the words; it steps aside for the pointer.
  [/^auto-size/i, ArrowUpDown],
  [/^steps aside/i, ArrowUpRight],
  [/^keep on top/i, Layers],
  // A picture's quick look (Space), and its caption: the words under it.
  [/^look$/i, Eye],
  // A starred tag: a star, struck through to take it out.
  [/^unstar/i, StarOff],
  [/^star this/i, Star],
  // Favorites, the sidebar's shortcuts to notes: a bookmark, as their marks are.
  [/^remove .*from favorites/i, BookmarkMinus],
  [/^(add .*to|keep in|in) favorites/i, BookmarkPlus],
  // A link taken off its words: the words stay, so never the Bin's can.
  [/^remove link/i, Unlink],
  [/^go to the footnote/i, ArrowDownToLine],
  // A DOI made a citation; a work's details written in by hand.
  [/^make it a citation/i, Quote],
  [/^fill it in by hand/i, PenLine],
  // A file shown where it sits: the folder, never the eye of "Show".
  [/in finder$/i, Folder],
  [/^turn into/i, WandSparkles],
  // Menu lines that once fell back to the dot while the lines beside them had a drawing.
  [/^pause$/i, Pause],
  [/^writing tools/i, PenLine],
  // The sidebar's "Writing as" Tree or List: Writing's pen, beside "Sidebar look" and "Sidebar style" (the owner, 18 Dec).
  [/^writing as$/i, PenLine],
  // "Write from this folder", from a question or a clue (main/folder-gems.ts): a new page, the pen.
  [/^write from this (folder|question|clue)$/i, PenLine],
  [/^how it reads/i, BookOpen],
  [/^try it for/i, Footprints],
  [/^how long (it|each) takes/i, Hourglass],
  [/^hidden pages/i, EyeOff],
  [/^peek$|^details$/i, PanelRight],
  [/^window$/i, AppWindow],
  [/^choose another folder/i, FolderInput],
  [/word aim/i, Target],
  [/caption/i, Type],
  // A note of your own in the page's margin (extensions/margin-notes.ts).
  [/margin note/i, PenLine],
  // The Margin look: a column down the page's left for those notes (page-looks.tsx).
  [/^margin$/i, PanelLeft],
  // A recording into words: someone speaking, never the cc of a video's captions.
  [/^transcribe/i, Speech],
  // A recording's words with the times they were said beside them, or not (lib/transcribe.ts).
  [/^(show with|hide the) times$/i, Clock],
  [/^play from start$|^play$/i, Play],
  [/^save a copy$/i, Download],
  // Where notes come in from: each source by what it is, before any word in its name is read as an action.
  [/apple notes/i, NotebookText],
  [/obsidian|notion|\bvault\b/i, FolderInput],
  // Taking a date off is not deleting anything: a calendar crossed out, never the Bin's can.
  [/^clear the (date|due|deadline)/i, CalendarX],
  [/^reschedule/i, CalendarClock],
  // A goal chosen for Home, and the Bin from any menu, before "show" and "move" read them as something else.
  [/(on|off) home$/i, House],
  [/to the bin$/i, Trash2],
  [/(on|off) ice$/i, Snowflake],
  [/back into (a )?notes?$/i, Undo2],
  [/^show the session/i, Timer],
  // Pins and splits first: "Unpin" must not read as "Pin", nor "Open to the side" as "Open".
  [/^unpin|^pin off|^stop showing in quick capture|^hide from quick capture/i, PinOff],
  [/in quick capture/i, Pin],
  [/^pin\b|^keep .*on screen/i, Pin],
  // The ways to open a thing, each its own drawing (11 Nov: "Open" and "Open in…" shared the arrow, a new tab and the
  // side shared the two columns): the line that holds them is the window and its parts, a new tab is a pane under
  // its tab strip, the side is the two columns, a new window is the window (below), "Read" the open book.
  [/^open in…$|^open in\.\.\.$/i, PanelsTopLeft],
  [/over the page/i, SquareSquare],
  [/in a new tab/i, PanelTop],
  [/to the side|as split|^split|beside it|^add (left|right) split|pane to the (left|right)|^move to (the split|a new split)|^end the split|^open this split/i, Columns2],
  [/^separate|^ungroup/i, Ungroup],
  // Figma's ⌘G: notes gathered into a group in place, drawn as the stack a group starts with.
  [/^group (the picked|[0-9,]+ notes)/i, Layers],
  [/^decide/i, Scale],
  [/^queue$|^read( [0-9,]+)? next/i, ListStart],
  // The views of a note (the top of a note's "…"): each its own drawing.
  [/quiet room/i, PenLine],
  [/^read$/i, BookOpen],
  [/^read it to me|^read aloud/i, Volume2],
  [/^stop reading/i, VolumeX],
  [/^proofread/i, SpellCheck],
  [/^close others|^close to the right/i, CircleX],
  [/^close without/i, X],
  // Any other close (a tab, a window): the same plain ✕.
  [/^close\b(?! the (day|week))/i, X],
  [/^even out/i, Columns2],
  [/^back$/i, ArrowLeft],
  [/^forward$/i, ArrowRight],
  [/^join .*call/i, Video],
  [/^see the original/i, ExternalLink],
  // A note in a small window of its own, apart from quick capture: the small window over the big one.
  [/small window/i, PictureInPicture2],
  [/new window|own window|in a window/i, AppWindow],
  // A page opened in the app's own reader is a book opened; the arrow out stays for leaving the app ("Open in the default app").
  // A book's menu (book-menu.tsx bookMenu): on at its ribbon, back to page 1, finished, its panel on the Books page.
  [/^continue at your ribbon/i, Bookmark],
  [/^start from the beginning$/i, RotateCcw],
  [/^mark as finished$/i, CircleCheck],
  [/^show details$|^book details$/i, PanelRight],
  // The Books page's shelf lines (reading/use-reading.ts `shelfMenu`): the ribbon marks the want list, the pin the top row.
  [/^want to read$/i, BookmarkPlus],
  [/^take off want to read$/i, BookmarkMinus],
  [/^open at page|^open in the reader|^continue at p\./i, BookOpen],
  [/^open .*sandbox|sandbox/i, Shapes],
  // Reading on from a line is played, never opened: beside “Open” it wore the same arrow out (16 Dec).
  [/^read from here/i, Play],
  [/^open|^go to|^show .*note|^write in it/i, ExternalLink],
  // Groups.
  // A group made a folder (the one place its notes live) wears the folder; a folder made a group, the group's stack.
  [/^make it a folder$/i, Folder],
  [/^make it a group$/i, Layers],
  // Gems' "Your groups" as a way to group: the groups' own stack.
  [/^your groups$/i, Layers],
  // A new folder and a new page side by side in one menu (Writing's, a folder's) each wear their own sign.
  [/^new folder/i, FolderPlus],
  // Folders (side-folder-section.tsx, folder-view.tsx): kept in one, taken out, on or off the sidebar, archived, gone.
  [/^keep .*in (a )?folder|^gather a tag/i, FolderInput],
  [/^take out of /i, FolderMinus],
  [/^all folders/i, Folder],
  [/^show in the sidebar$/i, Star],
  [/^remove from the sidebar$/i, StarOff],
  [/^archive folder$/i, Archive],
  [/^unarchive folder$/i, ArchiveRestore],
  [/^delete folder, keep what/i, FolderMinus],
  [/^archive them$/i, Archive],
  [/^new page/i, FilePlus],
  // A page made already a board wears the board's sign, as the board's own rows and its pages in every list do.
  [/^new board/i, SquareKanban],
  [/^new group|^group with|new note in group/i, FolderPlus],
  [/remove from group|^out of its group/i, FolderMinus],
  [/^move (\d[\d,]* )?to writing$/i, FileText],
  [/^move to group|^move .*to (group|list)|^move to list/i, FolderInput],
  [/^move to (the )?top/i, ArrowUp],
  [/^move to bottom/i, ArrowDown],
  // A step in your own order: the way it goes.
  [/^move (section )?up$/i, ArrowUp],
  [/^move (section )?down$/i, ArrowDown],
  [/^move left$/i, ArrowLeft],
  [/^move right$/i, ArrowRight],
  [/^move|^send/i, MoveRight],
  // Copies.
  [/copy to book|into which book|another book/i, BookCopy],
  [/^copy text from (an )?image/i, ScanText],
  [/^text in it/i, ScanText],
  [/^make it a note|^a note$/i, NotebookText],
  [/^find this in my notes/i, Search],
  [/^translate/i, Languages],
  [/^copy .*links?$|^copy link|all links/i, Link],
  // A synced line: the mark its copies wear (note-embed-view.tsx).
  [/^copy as synced/i, Repeat],
  [/^sync (this line|a note) here/i, Repeat],
  [/^duplicate/i, CopyPlus],
  // The menu for the whole line a link or a word sits on: drawn as the grip that opens the same menu beside a line.
  [/^block$/i, GripVertical],
  [/^copy/i, Copy],
  // Names and looks.
  [/^rename|^give it a title|^edit|^add a page$|^change the question|^say who/i, Pencil],
  [/icon/i, Smile],
  [/^colou?r|theme|^paint/i, Palette],
  [/kind/i, Shapes],
  [/^tag|#|^add a tag/i, Tag],
  // Keeping and letting go.
  [/^unarchive|^restore/i, ArchiveRestore],
  [/^archive/i, Archive],
  // Letting a selection go removes nothing: a plain ✕, not the bin.
  [/^clear the selection/i, X],
  // Taken out of a folder, the queue or Read: out of that place only, nothing deleted.
  [/^remove from folder/i, FolderMinus],
  [/^remove from queue|^remove from note|^take out of/i, CircleOff],
  // A file kept in Files whether or not a note holds it.
  [/^keep in files/i, FolderCheck],
  [/^put (it|them) back|^bring it back/i, Undo2],
  [/^remove/i, Trash2],
  [/^delete|^discard|^clear|^let (it )?go|^drop/i, Trash2],
  [/^take the step out/i, Eraser],
  [/^not private|not private|unlock|^show private|blur private titles again/i, LockOpen],
  // Hidden until a day is away for a time, not blurred: the telescope its "Hidden until" chip wears on a row and in
  // the task box, never the closed eye that means private.
  [/^hide until|^hidden until/i, Telescope],
  // Private blurs, so its drawing is the closed eye; the lock is Lock's own.
  [/^private: blurred|^private$|^make (it|[0-9,]+) private$/i, EyeOff],
  [/^raw data|^show the source|^hide the source/i, Braces],
  [/word count/i, Type],
  [/private|^lock/i, Lock],
  [/^hide|out of view|^blur/i, EyeOff],
  [/^show|^keep .* in view|^reveal/i, Eye],
  // Tasks and time.
  // A running session's own lines, from a task's menu: before "task" and "done" catch them.
  [/^pause the session/i, Pause],
  [/^resume the session/i, Play],
  [/^end (session|it) early/i, CircleCheck],
  [/^abandon (the )?session|^give it up/i, CircleOff],
  [/^finish the session/i, CircleCheck],
  [/^name this/i, Pencil],
  [/^shorten the name$/i, WandSparkles],
  [/^not done/i, RotateCcw],
  [/^mark as read/i, CheckCheck],
  [/^unmark/i, RotateCcw],
  [/task|^complete|^done|^mark (it )?done|^finish it$/i, SquareCheck],
  [/^resolve|^made it|^cross it off|answered/i, CircleCheck],
  [/^remind|^alarm/i, AlarmClock],
  [/^due|deadline|exam date/i, CalendarClock],
  [/today|tomorrow|this week|next week|^later|^someday|come back|^plan|^schedule|^snooze/i, CalendarDays],
  [/^add a date|date/i, CalendarPlus],
  [/repeat|routine/i, Repeat],
  [/timer|^start .*focus|^focus/i, Timer],
  [/^hold/i, Hourglass],
  [/^stop/i, CircleOff],
  // Learning and thinking.
  [/^learn spelling/i, BookPlus],
  [/^spelling$/i, SpellCheck],
  // One drawing, one meaning (the owner, 28 Nov, item 183: "one question icon on four different lines"): an open
  // question is the bubble; a clue filed under one is a piece of its answer; study questions are for learning.
  [/clue/i, Puzzle],
  [/question|^test me|^ask/i, MessageCircleQuestion],
  [/^study|^review|tested/i, GraduationCap],
  [/thought|^comment/i, MessageSquare],
  // "Remember" and "Stop remembering" (with the menu's own, above): a gem is a remembered note, so the gem's bulb.
  [/^remember this$/i, Lightbulb],
  [/idea|\bgems?\b/i, Lightbulb],
  [/^goal|^set a goal|^make it a goal|^a goal/i, Target],
  [/^like$/i, ThumbsUp],
  [/^less of this/i, ThumbsDown],
  [/^play next|^go back to it/i, ListStart],
  [/^link this/i, Link],
  [/quote|who said/i, Quote],
  [/article|^read/i, BookOpen],
  // A sticky's own menu (main's popup-menu.ts): off the desktop, the desk's lines together, tidied back, laid flat.
  [/^take it down$/i, PinOff],
  [/^all stickies$/i, Layers],
  [/^put stickies back/i, Undo2],
  [/card/i, StickyNote],
  [/sticky|desktop|^stick all/i, StickyNote],
  // Pages and places.
  // A book's colour is a colour first: the palette, as "Colour" and the themes wear.
  [/^book colou?r/i, Palette],
  [/^new book|^switch book|book/i, Library],
  [/^new capture|^new note|^new|^add/i, Plus],
  [/version|history/i, History],
  // Bringing things in from outside (a deck's file, a vault): the same arrow in as “Import”.
  [/^import|^bring (in|your)/i, Download],
  [/^download/i, Download],

  [/^export|^save its|^save/i, Upload],
  // Customize has a tool of its own, so it is never taken for Settings' gear.
  [/^customi[sz]e/i, Wrench],
  [/settings/i, Settings],
  [/keyboard|shortcut|vim/i, Keyboard],
  [/welcome/i, DoorOpen],
  [/celebrat|^your digests$/i, Gift],
  [/^what .*haligtree|power/i, Sparkles],
  [/words|meaning/i, Type],
  [/safe mode/i, ShieldCheck],
  [/screen recording/i, CameraOff],
  [/camera/i, Camera],
  [/sound/i, Volume2],
  [/mute|silen/i, VolumeX],
  // Which side the sidebar sits on: a swap, never the sidebar's own drawing, which its two segments already show.
  [/^sidebar side$/i, ArrowLeftRight],
  [/sidebar|side panel|^panel/i, PanelLeft],
  [/outline|properties|source/i, PanelRight],
  [/fill the screen|expand|bigger/i, Maximize2],
  [/compact|shrink/i, Minimize2],
  [/^board|board view|as a board/i, SquareKanban],
  [/page width|width/i, ChevronsUpDown],
  [/^search|^find/i, Search],
  [/^tidy|^sweep/i, WandSparkles],
  [/^two at random|random|shuffle/i, Dice5],
  [/sort|order/i, ArrowUpDown],
  // Every line at once, apart from the one line picked beside it.
  [/^select all\b/i, ListChecks],
  [/^select|^unselect|^pick/i, CheckCheck],
  [/stat|recap/i, ChartBar],
  [/^map/i, MapIcon],
  [/^home/i, House],
  [/inbox/i, Inbox],
  [/grid|tiles/i, LayoutGrid],
  [/list/i, List],
  [/picture|image|photo/i, Image],
  [/file|markdown|page/i, FileText],
  [/year|month|week|day|calendar/i, Calendar],
  [/^undo/i, Undo2],
  [/^reset|^again|^redo/i, RotateCcw],
  [/notif|bell|nudge/i, Bell],
  [/morning|sun/i, Sun],
  [/^log|^track/i, ListChecks],
  [/person|people|someone/i, User],
  [/^star|favou?rite/i, Star],
  [/^bookmark/i, Bookmark],
  [/flag|important|priority|urgent/i, Flag],
  [/learn|struggl|memor/i, Brain],
  [/quick|^now|^do now/i, Zap],
  [/^leave|^quit|^back to my notes/i, LogOut],
  [/^cut$/i, Scissors],
  [/^paste|clipboard/i, Clipboard],
  [/^upload|^attach/i, FilePlus],
  [/^monitor|^present/i, Monitor],
  [/^share|^publish/i, Share2],
  [/^shield|^guard/i, Shield],
  [/^write|^draft|^compose|^edit/i, SquarePen],
  [/^untitled|^note/i, FileText],
  [/^tags?\b/i, Tag],
  [/^come|^walk|^step/i, Footprints],
  [/^never|^off$/i, Ban],
  [/time|^when|^age/i, Clock],
  [/^files?|^attachments?/i, Files],
  [/^eras/i, Eraser]
]

/** The drawing a menu line's words call for (the cabinet by its name), or null for words no rule knows yet. */
export function menuRule(label: string): Drawn | null {
  const words = label.replace(/\s+/g, ' ').trim()
  return RULES.find(([rule]) => rule.test(words))?.[1] ?? null
}
