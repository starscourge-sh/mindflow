import type { Show } from './powers'
import { APP_NAME } from '../../../main/name'

/**
 * What's new, newest first: the one place the built-in What's new pages read
 * from (components/haligtree/whats-new.tsx). Each release is a dated page of its
 * own, shipped with the app and read only; add an entry at the top for
 * anything worth telling, with a bold lead-in, one sentence and where Show me
 * points. A new top entry is what makes the card come back on Home, once.
 */
type Release = { id: string; day: string; title: string; /** The beta it shipped in (0.4.0-beta.N), as package.json said that day; left out when not known, and no chip shows. */ version?: string }
export const RELEASES: Release[] = [
  { id: 'printed-cards', day: '2026-12-23', title: 'Study cards, printed' },
  { id: 'timer', day: '2026-12-23', title: 'A timer that sits where you want it' },
  { id: 'remembered', day: '2026-12-02', title: 'Search that remembers, and a calmer Feed' },
  { id: 'citations', day: '2026-11-27', title: 'Citations, columns and the writing desk' },
  { id: 'planning', day: '2026-10-10', title: 'Planning and sessions' },
  { id: 'map-and-gems', day: '2026-10-10', title: 'The Map, gems and Brutal' },
  { id: 'groups-and-books', day: '2026-10-08', title: 'Groups, books and thoughts on a note' }
]
export type News = {
  /** Which release page it is on. */
  release: string
  /** Stable and unique: the newest one seen is remembered by it. */
  id: string
  /** The day it shipped, "2026-10-10". */
  day: string
  lead: string
  text: string
  keys?: string[]
  show: Show
}


const ROW = '[data-row]'

export const NEWS: News[] = [
  { id: 'cards-printed', release: 'printed-cards', day: '2026-12-23', lead: 'Study cards you can almost touch.', text: 'Each card is printed in its deck’s colour, with one worn ink for its words, its border and an engraving of one of the deck’s pictures. The answer is on paper, and the cards still to come lie under it.',
    show: { view: 'review', at: '[data-review-card]', text: 'Press Space to turn the card over.' } },
  { id: 'cards-loose-ink', release: 'printed-cards', day: '2026-12-23', lead: 'What you must recall is loose ink.', text: 'A missing word, and a covered part of a picture, stir as loose ink and come together as the answer. They stay covered in All cards too, until you turn the card.',
    show: { view: 'review', at: '[data-review-card]', text: 'A card with a missing word shows it as loose ink until you turn it over.' } },
  { id: 'cards-picture', release: 'printed-cards', day: '2026-12-23', lead: 'Choose a card’s picture.', text: 'Right-click a card or a deck and pick “Choose picture…”: one of the deck’s, one from Files or your Mac, or a pattern drawn from the deck’s name.',
    show: { view: 'review', at: '[data-review-card]', text: 'Right-click the card and choose “Choose picture…”.' } },
  { id: 'cards-year', release: 'printed-cards', day: '2026-12-23', lead: 'Your year of study in 3D.', text: 'Under Decks, choose “In 3D” over the year. Press a day to see it close up, then drag or scroll to move along the year.',
    show: { view: 'review', at: '[data-study-year-map]', text: 'Choose “In 3D”, then press a day.' } },
  { id: 'timer-places', release: 'timer', day: '2026-12-23', lead: 'The timer where you want it.', text: 'Drag the session timer onto the strip at the screen’s edge, up into the Mac’s notch, or leave it floating. It stays small, its ring closing as the time goes, and opens when you press it.',
    show: { view: 'today', at: ROW, text: 'Open a task, choose “Start a focus session”, then “Start”, and drag the timer.' } },
  { id: 'strip-today', release: 'timer', day: '2026-12-23', lead: 'Today, out of the strip.', text: 'Press Today’s ring at the edge of the screen and your tasks open right there, as a goal does, to tick, rename or move. “Keep on screen” leaves them out as a yellow sticky note.',
    show: { view: 'today', at: ROW, text: 'In the “More” menu at the top, choose “Stick Today on the desktop”. Its “–” folds it into the strip; press its ring.' } },
  { id: 'timer-bar', release: 'timer', day: '2026-12-23', lead: 'Your own bar on it.', text: 'The timer is drawn as your progress bar: a lightsaber, a line or a dinosaur, bent into a circle while it is small. Settings can make it a ring of ticks instead.',
    show: { view: 'settings', settings: 'Appearance', find: 'Session timer is drawn as', at: '[data-setting]', text: 'Choose the ring of ticks or your own bar.' } },
  { id: 'files-folders', release: 'timer', day: '2026-12-23', lead: 'Files, folder by folder.', text: 'Pictures, documents and audio are folders now, one under the other, with their newest things showing. They wear the colour you picked for folders in Settings.',
    show: { view: 'media', at: '[data-pile]', text: 'Point at a folder and what is in it comes up a little; press it to open it.' } },
  { id: 'tag-tasks', release: 'timer', day: '2026-12-23', lead: 'Every task with a tag.', text: 'A tag’s page lists its tasks as Tasks does: tick them, open them, right-click them. Those waiting in Maybe are counted on their own and folded under the rest.',
    show: { view: 'tags', at: ROW, text: 'Open a tag: its tasks stand under its notes, and “Maybe” opens at the foot.' } },
  { id: 'came-from', release: 'timer', day: '2026-12-23', lead: 'Where your gems came from.', text: 'Over your gems, a ring shows what you made them from. Press a part and it opens, down to one book and the gems you made from it.',
    show: { view: 'nuggets', at: '[data-kept-ring]', text: 'Press a part to open it, and the words over the ring to go back.' } },
  { id: 'tilt', release: 'timer', day: '2026-12-23', lead: 'Pictures you can tilt.', text: 'Pull just outside a picture’s corner to tilt it, pull a side through to mirror it, or choose “Taped print” in its bar; stickers take the same handles.', keys: ['⌥[', '⌥H'],
    show: { view: 'articles', at: ROW, text: 'Open a note with a picture, click the picture and pull from just outside a corner.' } },
  // Since 10 October, from the work list's done items and the commits that shipped them, newest first (3 Dec pass:
  // the page's newest entry was two months old).
  { id: 'suggested', release: 'remembered', day: '2026-12-02', lead: 'Search remembers.', text: 'Before you type, ⌘K offers what you open most, under “Suggested”, and what you picked after the same words before comes first.', keys: ['⌘K'],
    show: { view: 'home', text: 'Press ⌘K: “Suggested” is what you reach for most.' } },
  { id: 'feed-own', release: 'remembered', day: '2026-12-02', lead: 'Only your own book in the Feed.', text: 'The Feed brings back only what is still in your book: nothing you put away or binned returns, and lists of tasks stay out.',
    show: { view: 'feed', text: 'Your notes, quotes and cards, one at a time.' } },
  { id: 'feed-stretch', release: 'citations', day: '2026-11-27', lead: 'Stretch and Surprise me.', text: 'With Apple Intelligence, the Feed’s “Stretch” quotes a line of yours and the question it leaves open, and “Surprise me” finds what two far-apart things of yours share.',
    show: { view: 'feed', text: 'Look for “Stretch” and “Surprise me” among the day’s insights.' } },
  { id: 'cite', release: 'citations', day: '2026-11-27', lead: 'Citations.', text: 'Type / and choose “Cite a source” to cite a work in APA, MLA or Chicago, as footnotes or endnotes, from your own sources or Zotero, and a page sent to Word keeps them live.',
    show: { view: 'articles', at: ROW, text: 'Open a page, type / and choose “Cite a source”.' } },
  { id: 'columns', release: 'citations', day: '2026-11-27', lead: 'Columns.', text: 'Set blocks side by side in a page, two or three across or as cards in a row: pull the gap to resize, and take a column away from its grip.',
    show: { view: 'articles', at: ROW, text: 'Open a page, type / and choose “Columns”.' } },
  { id: 'random', release: 'citations', day: '2026-11-27', lead: 'A random note.', text: '⌥⌘J opens a page or gem by chance, to wander from.', keys: ['⌥⌘J'],
    show: { view: 'home', text: 'Press ⌘K and type “random”.' } },
  { id: 'came-by', release: 'citations', day: '2026-11-27', lead: 'How you got here.', text: 'A note reached by following links shows the trail you took to it above its name, each step a link back.',
    show: { view: 'articles', at: ROW, text: 'Follow a link from one note to another, then look above the name.' } },
  { id: 'live-text', release: 'citations', day: '2026-11-27', lead: 'Copy words from a video.', text: 'Pause a video and “Live Text” picks out the words in the frame, ready to copy into a note.',
    show: { view: 'media', text: 'Open a video and pause it: “Live Text” sits at the frame’s top corner.' } },
  { id: 'line-tasks', release: 'planning', day: '2026-10-12', lead: 'Lines into tasks.', text: 'Select several lines in a note and choose “3 tasks”: each line gets a box linked to its task, and ticking either ticks both. A long mixed page pasted in offers “Sort this out”.',
    show: { view: 'inbox', text: 'Open a note, select a few lines, and choose “tasks” in the bar that comes up.' } },
  { id: 'bin', release: 'planning', day: '2026-10-10', lead: 'One Bin for everything.', text: 'Captures, tasks closed without doing and notes you move to the Bin wait in one place, each with “Restore”, until you hold to empty it.', keys: ['G D'],
    show: { view: 'discarded', at: '[data-bin]', text: '“Restore” brings one back; “Hold to empty” lets them all go for good.' } },
  { id: 'frog', release: 'planning', day: '2026-10-10', lead: 'Eat the frog.', text: 'Right-click a task and choose “Date”, then “Do this first today”, and it leads Today and the day’s report until the day is out.',
    show: { view: 'today', at: ROW, text: 'Right-click a task and choose “Date”, then “Do this first today”.' } },
  { id: '135', release: 'planning', day: '2026-10-10', lead: '1-3-5.', text: 'Today can be laid out as one big thing, three medium and five small, in the order you give them.',
    show: { view: 'today', at: '[data-display]', text: 'Press F or click here, and pick “1-3-5” under “Grouping”.' } },
  { id: 'pickup', release: 'planning', day: '2026-10-10', lead: 'Where you pick up.', text: 'As a session ends, its timer asks where you will pick up, and the task shows it at the top when you next open it.',
    show: { view: 'today', at: ROW, text: 'Finish a focus session, and answer “Where do you pick up next time?”' } },
  { id: 'count-in', release: 'planning', day: '2026-10-10', lead: 'The five-second rule.', text: 'Turn on “Count in a session”, and a session counts 5, 4, 3, 2, 1 with a tick each before its clock starts.',
    show: { view: 'settings', settings: 'Appearance', find: 'Count in a session', at: '[data-setting]', text: 'Turn it on, then start a session.' } },
  { id: 'mac-calendar', release: 'planning', day: '2026-10-10', lead: 'Your Mac’s calendar.', text: 'Turn it on, and the day’s events show in Today’s report and the week, read only, after macOS asks you once.',
    show: { view: 'settings', settings: 'What comes back to you', find: 'calendar', at: '[data-setting]', text: 'Turn it on; macOS asks once.' } },
  { id: 'digest', release: 'planning', day: '2026-10-10', lead: 'A weekly digest.', text: 'On Sundays, your week’s digest arrives at the top of Home: what you wrote, added, read, remembered and finished, on one page, and a notification in the evening.',
    show: { view: 'settings', settings: 'What comes back to you', find: 'Your digest, on Home', at: '[data-setting]', text: 'On by default. Nothing is sent anywhere.' } },
  { id: 'close-day', release: 'planning', day: '2026-10-10', lead: 'Close the day.', text: `Each evening ${APP_NAME} offers a short look back: what got done, where each open task goes, a line for today’s page and the first task for tomorrow.`, keys: ['⌘K'],
    show: { view: 'settings', settings: 'What comes back to you', find: 'Close the day', at: '[data-setting]', text: 'Pick when it is offered, or press ⌘K and choose “Close the day”.' } },
  { id: 'rounds', release: 'planning', day: '2026-10-10', lead: 'Focus rounds.', text: 'Type 4x25 in quick capture for four 25-minute rounds with 5-minute breaks, a dot for each round on the session timer and a sound of its own for each break.', keys: ['⌘.'],
    show: { box: true, text: 'Type 4x25 essay and press ⌘↵.' } },
  { id: 'lengths', release: 'planning', day: '2026-10-10', lead: 'Task lengths.', text: 'Write ~30m or ~1h on a task, and with “Day progress and planning hints” on in Settings, Today says how many hours are planned against the hours left in the day.',
    show: { view: 'settings', settings: 'Tasks', find: 'Day progress and planning hints', at: '[data-setting]', text: 'Turn it on, then write ~30m on a task to plan it.' } },
  { id: 'month-calendar', release: 'planning', day: '2026-10-10', lead: 'A month at a glance.', text: 'Month’s page marks each day with its page, its reviews, its marked days, its exams and the cards still to come, with a key to read them by.', keys: ['G M'],
    show: { view: 'monthpage', at: '[data-month-legend]', text: 'What each mark means. Click a day to open it.' } },
  { id: 'map', release: 'map-and-gems', day: '2026-10-10', lead: 'The Map, redrawn.', text: 'Every linked note is a small chip coloured by its tag, the busiest named, and the links grow thicker the more two notes share.', keys: ['G X'],
    show: { view: 'map', text: 'Drag to move around. Click a dot to open it.' } },
  { id: 'gems', release: 'map-and-gems', day: '2026-10-10', lead: 'Gems.', text: 'A thought kept in your own words is now called a gem, and every gem can come back to you in Review.', keys: ['G N'],
    show: { view: 'nuggets', at: ROW, text: 'Your gems, each in your own words.' } },
  { id: 'brutal', release: 'map-and-gems', day: '2026-10-10', lead: 'The Brutal style.', text: 'Square corners, the theme’s ink as an outline and hard shadows, in light and dark.',
    show: { view: 'settings', settings: 'Appearance', find: 'Style', at: '[data-setting]', text: 'Pick “Brutal”, in any theme.' } },
  { id: 'tidy-stickies', release: 'map-and-gems', day: '2026-10-10', lead: 'Tidy stickies.', text: 'The menu bar gathers every sticky note into a neat column down the right of its screen, and puts them back after.',
    show: { view: 'inbox', at: ROW, text: 'Stick a note on the desktop from its right-click menu, then pick “Tidy them” in the menu bar’s “Sticky notes”.' } },
  { id: 'giphy', release: 'map-and-gems', day: '2026-10-10', lead: 'A GIF for a task done.', text: 'Finishing a task can celebrate with a GIF from Giphy, found by the words you choose.',
    show: { view: 'settings', settings: 'Scenery', find: 'Giphy', at: '[data-setting]', text: 'Pick “Giphy” for a moment, then the words to search for.' } },
  { id: 'session-log', release: 'map-and-gems', day: '2026-10-10', lead: 'The session log.', text: 'While a focus session runs, add a thought, a picture or a screenshot from the session timer, and it is kept with the task.',
    show: { view: 'today', at: ROW, text: 'Open a task and start a focus session, then press its timer.' } },
  { id: 'queue', release: 'map-and-gems', day: '2026-10-10', lead: 'A reading queue.', text: 'Line up what you mean to read or watch, and Home shows the next few with a way to start.', keys: ['G B'],
    show: { view: 'queue', at: ROW, text: 'Drag a note onto Queue in the sidebar to add it.' } },
  { id: 'marked-days', release: 'map-and-gems', day: '2026-10-10', lead: 'Marked days.', text: 'Give any day a purpose, like Exam or Launch, and count down to it from Today and the menu bar.',
    show: { view: 'yearpage', at: '[data-year-marks]', text: 'Right-click any day to mark it, or type !milestone Exam on 3 Dec in quick capture.' } },
  { id: 'split', release: 'map-and-gems', day: '2026-10-10', lead: 'Split view.', text: 'Open a page again beside itself, or a note beside another, each side with its own tabs.', keys: ['⌘\\'],
    show: { view: 'inbox', at: ROW, text: 'Press ⌥⌘\\ to open this page again beside it.' } },
  { id: 'thought-box', release: 'groups-and-books', day: '2026-10-09', lead: 'Thoughts on a note.', text: 'Under an open note, a line to add a dated thought without touching the note itself. The ; key puts the caret there.', keys: [';'],
    show: { view: 'inbox', at: ROW, text: 'Open a note, then press ; to add a thought under it.' } },
  { id: 'groups', release: 'groups-and-books', day: '2026-10-08', lead: 'Groups.', text: 'Gather notes in a list into named, coloured groups that fold away.', keys: ['G N'],
    show: { view: 'nuggets', at: ROW, text: 'Select a few rows and press ⌃⌘N, or right-click them and choose “New group”.' } },
  { id: 'books', release: 'groups-and-books', day: '2026-10-08', lead: 'Books.', text: 'Keep a separate book of notes for a project or a test, and switch between them from the menu under your book’s name, ⌘K or the menu bar.', keys: ['⌘K'],
    show: { view: 'day', text: 'Press ⌘K and choose “New book”. Once you have two, “Switch book” lists them, the one you were in last first.' } }
]

/** Where the newest entry seen is kept. */
export const SEEN_NEWS = 'whats-new:seen'
