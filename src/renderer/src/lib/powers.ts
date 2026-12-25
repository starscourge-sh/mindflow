import { useEffect, useState } from 'react'
import { haligtree, isNote, isQuestion, type AnyKept } from './haligtree'
import { notes } from './notes'
import { onboarding } from './onboarding'
import { SANDBOX } from './sandbox'
import { APP_NAME, LEARN_TAG } from '../../../main/name'
import type { Need } from '../../../main/needs'

/**
 * What Haligtree can do, one card each: the powers the app never shows until you
 * need them, grouped by what they are for. The page that lists them is
 * components/haligtree/powers-view.tsx; each card's moving picture is in
 * power-demos.tsx, under the same id.
 */
export type Group = 'Writing' | 'Catching' | 'Reading and questions' | 'Remembering' | 'Tasks and time' | 'Days and seasons' | 'Windows and your Mac'

/**
 * Where Show me takes you. `view` (and `focus`) opens a page; `at` is what to
 * point at there, a selector, or `find` the first of those holding these
 * words. `settings` opens that section of Settings first. `box` opens the
 * box itself, which is its own window: nothing to point at, so `text` says
 * what to type.
 */
export type Show = {
  view?: string
  focus?: () => Promise<string | undefined>
  at?: string
  find?: string
  settings?: string
  box?: boolean
  text: string
}

export type Power = {
  id: string
  group: Group
  name: string
  line: string
  /** The card's italic Try it line, where Show me's words describe the place rather than say what to do. */
  tryIt?: string
  keys?: string[]
  show: Show
  /** Whether you have used it, from your own data; left out where no cheap, honest sign exists. */
  used?: (seen: Signs) => boolean
  /** Which Macs get it (main/needs.ts); left out, every Mac. A Mac that lacks it is told so, never shown it as working. */
  needs?: Need
}

/** In the page's tab order: writing first, then what feeds it, then what it turns into. */
export const GROUPS: { id: Group; line: string }[] = [
  { id: 'Writing', line: 'A note is more than a page of text.' },
  { id: 'Catching', line: 'Quick capture does more than keep words, and the notes you already have come in whole.' },
  { id: 'Reading and questions', line: 'Books and the questions you are holding open.' },
  { id: 'Remembering', line: 'What you keep comes back, so it stays with you.' },
  { id: 'Tasks and time', line: 'Tasks, timers and goals that check in on you.' },
  { id: 'Days and seasons', line: 'Days add up to weeks, months and seasons.' },
  { id: 'Windows and your Mac', line: `${APP_NAME} outside its own window.` }
]

/** The first row of a list on the page. */
const ROW = '[data-row]'

/** The powers of the focus timer: left out while it is turned off (Settings, Tasks). */
export const FOCUS_POWERS = new Set(['timer', 'rounds', 'focus', 'pickup', 'countin', 'notch'])

/** Files opened on one shelf: on All its kinds sit in folders, and the tiles Try it points at are drawn on their own shelf. */
const shelf = (kind: 'picture' | 'audio') => async (): Promise<undefined> => void (await import('@/components/haligtree/media-view')).showMediaKind(kind)

export const POWERS: Power[] = [
  // Writing
  { id: 'properties', group: 'Writing', name: 'Properties', tryIt: 'In any note, type Author:: Ursula Le Guin on a line of its own and press ↵.', line: 'Give a note a name and a value, like Author or Rating, and a tag can bring its own to every note it is on.', keys: ['⌥⌘P'],
    show: { view: 'inbox', at: ROW, text: 'Open a note: its properties sit under the title. Press ⌥⌘P or type Name:: value to add one.' } },
  { id: 'kinds', group: 'Writing', name: 'Kinds', tryIt: 'Open a note, press the word under its title that says “Note”, and pick “Quote”.', line: 'Every note is a Note, a Task, a Quote, a Term, a Link or a Question. Change it under the title and the note goes where that kind lives.', keys: ['⌃L'],
    show: { view: 'inbox', at: ROW, text: 'Open a note: its kind is the first thing under the title. Press it, or ⌃L, to change it.' } },
  { id: 'dates', group: 'Writing', name: 'Dates lit as you write', needs: 'every', tryIt: 'In any note, write “Essay due Friday 3pm” and rest the pointer on the date.', line: 'A date or a time in a note lights up as you type it, and resting on it says the day it means.',
    show: { view: 'settings', settings: 'Writing', find: 'Dates and times lit', at: '[data-setting]', text: 'On, unless you turn it off here.' } },
  { id: 'offers', group: 'Writing', name: 'Offers from your own notes', needs: 'every', tryIt: 'Write a few lines that name another note’s title, then stop typing for a moment.', line: 'Under a note, one quiet line offers what your other notes share with it: a link, a folder, a tag or a person.',
    show: { view: 'settings', settings: 'What comes back to you', find: 'Offers from your notes', at: '[data-setting]', text: 'On, unless you turn it off here.' } },
  { id: 'writinghelp', group: 'Writing', name: 'Writing help', needs: 'ai', tryIt: 'Pick a few sentences in a note and choose “Writing help” on the bar over them, or press ⌃⌘W.', line: 'Hal AI on your Mac fixes the slips in the words you pick, and ↵ takes the fix while Esc keeps yours.', keys: ['⌃⌘W'],
    show: { view: 'inbox', at: ROW, text: 'Open a note, pick a few sentences, and choose “Writing help” on the bar over them.' } },
  { id: 'untitled', group: 'Writing', name: 'A name for a note with none', needs: 'ai', tryIt: 'Open a note that starts with a picture, or with a whole paragraph, and wait a moment.', line: 'A note that starts with a picture or a long paragraph is offered a name by Hal AI, and ⌘Z takes it back.',
    show: { view: 'inbox', text: 'Under such a note, a quiet line offers a name.' } },
  { id: 'drawings', group: 'Writing', name: 'Drawings and graphs, full screen', tryIt: 'In a note, type /drawing or /graph on a new line, then press the arrows in its corner for the whole screen.', line: 'Draw or plot a graph right inside a note, then open it full screen when it needs the room.',
    show: { view: 'day', at: '.tiptap.ProseMirror', text: 'Type /drawing on a new line, then press the arrows in its corner for the whole screen.' } },
  { id: 'board', group: 'Writing', name: 'Lists become a board', line: 'A note of headings with lists under them flips into columns of cards, and back again.', keys: ['⌥⌘B'],
    show: { view: 'inbox', at: ROW, text: 'Open a note of headings with lists under them, or of bullets with bullets under them, then press ⌥⌘B.' }, used: (s) => s.board },
  { id: 'versions', group: 'Writing', name: 'Every version, a slider away', line: 'Drag back through what a note has been: a version is kept every ten minutes you write, and before any big cut. A note with more than a hundred keeps its first draft, all of today’s, and fewer of those between.',
    show: { view: 'inbox', at: ROW, text: 'Open a note, then “Version history” in its ··· menu.' } },
  { id: 'tilt', group: 'Writing', name: 'Tilt and mirror a picture', tryIt: 'Click a picture in a note, then pull from just outside one of its corners.', line: 'Pull just outside a corner to tilt a picture, pull a side through to the other side to mirror it, or tape it to the page as a print. The words make room.', keys: ['⌥[', '⌥H'],
    show: { view: 'articles', at: ROW, text: 'Open a note with a picture, click the picture and pull from just outside a corner.' } },
  { id: 'readaloud', group: 'Writing', name: 'Read it to me', needs: 'every', tryIt: 'Open a note, press ⌘K and choose “Read it to me”.', line: 'Your Mac reads a note, a Journal day or the words in a picture aloud, lighting each word as it says it.', keys: ['⌘K'],
    show: { view: 'inbox', at: ROW, text: 'Open a note, then “Read it to me” in its ··· menu or in ⌘K. Esc stops it.' } },
  { id: 'find', group: 'Writing', name: 'Find and replace', line: 'Find a word in a long note and change every one of them at once.', keys: ['⌥⌘F'],
    show: { view: 'day', at: '.tiptap.ProseMirror', text: 'In any note, press ⌥⌘F.' } },
  { id: 'aliases', group: 'Writing', name: 'Other names for a note', line: 'Give a note its nicknames, and search, ⌘K and @ links find it by any of them.',
    show: { view: 'nuggets', at: ROW, text: 'Open a gem, click “Details” at its top right, open “Also called”, and add a name.' } },
  { id: 'searchwords', group: 'Writing', name: 'Words that narrow a search', tryIt: 'Press ⌘K, type rat, and pick “Search by rating”. “Search by…” under the box lists every one your notes have.', line: 'In ⌘K, kind:quote finds only quotes, rating:5 what you gave five stars, author:le guin what Le Guin wrote: any property works, in a list’s search too.', keys: ['⌘K'],
    show: { view: 'inbox', text: 'Press ⌘K and choose “Search by…” under the box: each search word, with one to copy.' } },
  { id: 'proofread', group: 'Writing', name: 'Mistakes underlined', line: 'A blue dotted line under words is a likely slip: point at it to see why, right-click it for the fix. “Proofread” goes through a whole note, one slip at a time. Both read your words on this computer only.', tryIt: 'In a note of Writing, open its “⋯”, then “Writing tools”, and turn on “Mark mistakes as I write”.',
    show: { view: 'inbox', at: ROW, text: 'Open a note, then its “⋯” › “Writing tools” › “Proofread”: ⇥ takes a fix, ↓ skips it.' } },
  { id: 'typedmarks', group: 'Writing', name: 'Blocks from a few characters', tryIt: 'On an empty line, type [!tip] and a space.', line: 'Start a line with - [ ] for a box to tick, # for a heading, > for a quote or [!tip] for a callout. In a line, ==words== are highlighted, $$x^2$$ is maths and [^1] a footnote; [TOC] is the note’s contents.',
    show: { view: 'day', at: '.tiptap.ProseMirror', text: 'Type - [ ] and a space on an empty line, or press ? for the whole list.' } },
  { id: 'calc', group: 'Writing', name: 'Sums as you type', tryIt: 'Type lunch = 25, then lunch * 2 = on the line under it.', line: 'Write a sum and an equals sign, and the answer appears; Tab keeps it. Name a number to use it again, and turn 5 km in mi or $40 in EUR.',
    show: { view: 'day', at: '.tiptap.ProseMirror', text: 'Type 12 × 4 = on any line.' } },
  { id: 'fold', group: 'Writing', name: 'Fold a heading', line: 'Tuck everything under a heading out of the way while you work on the rest.', keys: ['⌥⌘['],
    show: { view: 'day', at: '.tiptap.ProseMirror', text: 'Put the cursor in a heading and press ⌥⌘[.' } },
  { id: 'merge', group: 'Writing', name: 'Merge two notes into one', line: 'Merge one note into another, found by its words, and both sets of words stay.',
    show: { view: 'inbox', at: ROW, text: 'Open a note’s “Details”, choose “Merge into another note…” and type a few of the other’s words.' } },
  { id: 'bit', group: 'Writing', name: '#bit keeps it to yourself', tryIt: 'Tag a note #bit, then point at it in a list.', line: 'Tag a note #bit and it stays blurred in every list until you point at it.',
    show: { view: 'tags', find: '#bit', at: ROW, text: 'Anything tagged #bit is blurred in lists and never comes back as a hint.' }, used: (s) => s.tags.includes('bit') },
  { id: 'faces', group: 'Writing', name: 'Faces framed', needs: 'every', line: 'Wherever a picture is cut to a circle or a square, your Mac centres the cut on the face in it.',
    show: { view: 'sources', text: 'Give a person a photo: their round face is centred on them.' } },
  { id: 'embeds', group: 'Writing', name: 'Obsidian embeds come with it', line: 'Paste a note with ![[picture.png]] in it, and the pictures and files it points to come in too.',
    show: { view: 'day', at: '.tiptap.ProseMirror', text: 'Paste a note with ![[a picture]] into any page.' } },

  // Catching
  { id: 'box', group: 'Catching', name: 'Quick capture, from any app', line: 'One key opens quick capture over whatever you are doing, and ⌘↵ puts it away, noting the app you were in.', keys: ['⌘.'],
    show: { box: true, text: 'Write anything and press ⌘↵.' }, used: (s) => s.steps.catch },
  { id: 'collect', group: 'Catching', name: 'Collect what I copy', tryIt: 'Press ⌃⌥⌘C, copy a few things in any app, then press ⌃⌥⌘C again.', line: 'Turn it on, and everything you copy in any app goes into one note until you turn it off.', keys: ['⌃⌥⌘C'],
    show: { view: 'inbox', text: 'Press ⌃⌥⌘C, copy a few things in any app, then ⌃⌥⌘C again: they wait in one note.' } },
  { id: 'services', group: 'Catching', name: 'Send to Haligtree, from any app', needs: 'every', tryIt: 'Pick some words in Safari, right-click them, and choose “Services”, then “Send to Haligtree”.', line: 'Pick words in any app, right-click and choose “Send to Haligtree” to keep them as a quote, with where they came from.',
    show: { view: 'inbox', at: ROW, text: 'What you send lands at the top of the Inbox, as a quote.' } },
  { id: 'share', group: 'Catching', name: 'Share to Haligtree, from Safari, Dia and most apps', needs: 'every', tryIt: 'In Safari or Dia, click Share, then “Haligtree”. Not there? Turn it on in System Settings, Extensions.', line: 'Share a page, or words picked on it, to Haligtree: it keeps the page’s exact address and name, as a quote or a link.',
    show: { view: 'inbox', at: ROW, text: 'What you share lands at the top of the Inbox, with the exact page it came from.' } },
  { id: 'calls', group: 'Catching', name: 'Record a call or lecture', needs: 'every', tryIt: 'Press ⌃⌥⌘M, or press ⌘K and choose “Record a call or lecture”.', line: 'Your microphone and your Mac’s sound kept as a page, each voice told apart, with nothing sent off this Mac.', keys: ['⌃⌥⌘M'],
    show: { view: 'inbox', at: ROW, text: 'A recording lands in the Inbox as a page of its own.' } },
  { id: 'voicenote', group: 'Catching', name: 'A voice note that writes itself down', needs: 'every', tryIt: 'Press ⌘K, choose “Record a voice note”, and say what is on your mind.', line: 'Your Mac writes what you said under the recording and, with Hal AI on, names it by that. Click its name to change it.', keys: ['⌘K'],
    show: { view: 'media', focus: shelf('audio'), at: '[data-media="audio"]', text: 'Right-click a recording: “Rename…”. “Transcribe” gives an older one its words.' } },
  { id: 'letter', group: 'Catching', name: 'Letters to future you', line: 'Add @1y, @6m or @2w to a note and it stays out of sight until then, then comes back on Home.', keys: ['⌘.'],
    show: { box: true, text: 'Type Will I still want the farm? @1y and press ⌘↵.' } },
  { id: 'credit', group: 'Catching', name: 'Who said it, read from the words', tryIt: 'In quick capture, type “So it goes.” - Kurt Vonnegut, Slaughterhouse-Five.', line: 'End a quote with a dash and a name, then where it is from, and both are filled in for you.', keys: ['⌘.'],
    show: { box: true, text: 'Type “So it goes.” - Kurt Vonnegut, Slaughterhouse-Five and press ⌘↵.' } },
  { id: 'comingback', group: 'Catching', name: 'The idea that keeps coming back', line: `Catch the same thought three times, in much the same words, and ${APP_NAME} puts it in front of you.`,
    show: { view: 'day', text: 'Write the same idea three times in much the same words, and it turns up in the Journal, under its tasks.' } },
  { id: 'picturewords', group: 'Catching', name: 'Words in your pictures', needs: 'every', tryIt: 'Press ⌘K and type a word written in one of your pictures.', line: 'Your Mac reads every screenshot, slide and photo of handwriting, so ⌘K finds a picture by what it says.', keys: ['⌘K'],
    show: { view: 'media', focus: shelf('picture'), at: '[data-media="picture"]', text: 'Right-click a picture: “Copy text from image”, “Make it a note” or “Find this in my notes”.' } },
  { id: 'videotext', group: 'Catching', name: 'Words in a paused video', needs: 'every', tryIt: 'Open a video in Files, pause it, and choose “Live Text” at the frame’s top corner.', line: 'Pause a video, your own or a YouTube one in a note, and the words in its frame can be picked, to copy them or look them up.',
    show: { view: 'media', text: 'Open a video and pause it: “Live Text” sits at the frame’s top corner.' } },
  { id: 'pinch', group: 'Catching', name: 'Pinch Files, as in Photos', tryIt: 'In Files, pinch the pictures in or out with two fingers on your trackpad.', line: 'Pinch the pictures in Files to see fewer and larger or more and smaller, down to a mosaic of every one.',
    show: { view: 'media', focus: shelf('picture'), at: '[data-media="picture"]', text: 'Pinch the grid with two fingers on your trackpad.' } },
  { id: 'vault', group: 'Catching', name: 'An Obsidian vault or Notion export', tryIt: 'In Settings, “Import and backups”, choose “Obsidian or Notion…” and pick the folder. It is only read.', line: 'Bring a whole folder of notes in at once, with its links and properties kept. “Undo import” takes it all out again, now or later from File › Import.',
    show: { view: 'settings', settings: 'Import and backups', find: 'Obsidian', at: '[data-setting]', text: 'Pick the folder, then choose which of its folders to bring in. Each becomes a folder in Writing, and nothing in the vault is changed.' } },
  { id: 'files', group: 'Catching', name: 'Highlights and cards', tryIt: 'In Settings, “Import and backups”, choose “Files…”.', line: 'Bring in Readwise and Kindle highlights, Markdown files, bookmarks and Anki cards.',
    show: { view: 'settings', settings: 'Import and backups', find: 'Files…', at: '[data-setting]', text: '“Files…” takes any of these.' } },
  { id: 'scan', group: 'Catching', name: 'A scanned book you can search', needs: 'every', tryIt: 'Open a scanned PDF and choose “Read the text on these pages”.', line: 'A PDF of pictures of pages is read by your Mac, so you can search, highlight and listen to it like any other.',
    show: { view: 'reading', at: '[data-reading-cover]', text: 'Open a scanned PDF: the line under its bar offers to read it.' } },

  // Reading and questions
  { id: 'questions', group: 'Reading and questions', name: 'Questions you are holding', tryIt: 'Open a question and add a clue.', line: 'Keep a question open for weeks while clues gather under it, until you can answer it. Any note becomes one: press its kind, under the title, and pick “Question”. “Write from this question” starts a note with its clues beside it to quote from.',
    show: { view: 'questions', at: ROW, text: 'Every open question, with its clues.' }, used: (s) => s.items.some(isQuestion) },
  { id: 'clue', group: 'Reading and questions', name: 'Add a clue to a question', tryIt: 'In quick capture, type + and the start of a question’s name.', line: 'In quick capture, start with + and a question’s or a goal’s name, and what you write joins it.', keys: ['⌘.'],
    show: { view: 'questions', at: ROW, text: 'Each question here gathers clues. In quick capture, type + and the start of its name.' }, used: (s) => s.items.some((item) => isQuestion(item) && item.clues > 0) },
  { id: 'queue', group: 'Reading and questions', name: 'A reading queue', tryIt: 'Right-click a note, point at “Reading queue”, and choose “Add to queue” or “Read next”.', line: 'Line up what you mean to read, then read it one after another with “Up next” under the page.', keys: ['G B'],
    show: { view: 'queue', at: '[data-queue-row]', text: 'Drag to reorder, then “Start reading”. ] skips on, ⇧→ marks one read and goes to the next.' } },
  { id: 'books', group: 'Reading and questions', name: 'Your books', tryIt: 'Open Books and right-click a cover.', line: 'Every PDF and EPUB as a cover, with All, Want to Read, Finished and your own collections beside them.', keys: ['G ;'],
    show: { view: 'reading', at: '[data-reading-book]', text: 'Right-click a cover to put it on your Want to Read list, in a collection, or mark it finished.' } },
  { id: 'ribbon', group: 'Reading and questions', name: 'A ribbon to keep your place', needs: 'every', tryIt: 'In a PDF, right-click a page and choose “Lay the ribbon here”, or press ⌘D.', line: 'Lay a PDF’s one ribbon on a page and the book opens there, and ⇧⌘D takes you back to it.', keys: ['⌘D', '⇧⌘D'],
    show: { view: 'reading', at: '[data-reading-cover]', text: 'Open a PDF, right-click a page and choose “Lay the ribbon here”.' } },
  { id: 'pace', group: 'Reading and questions', name: 'Your pace through a book', needs: 'every', tryIt: 'Read a PDF on two different days, then look under it on Home.', line: 'After two days with a PDF, it says the day you will finish at the pages a day you read.',
    show: { view: 'home', at: '[data-reading-row]', text: 'Under each book you are reading: your page, and the day you finish it at your pace.' } },
  { id: 'translate', group: 'Reading and questions', name: 'Translate on this Mac', needs: 'macos26', tryIt: 'Pick some words in a PDF, right-click them and choose “Translate”.', line: 'Words picked in a book, a web page or a picture, put into your own language by your Mac, with nothing sent anywhere.',
    show: { view: 'media', focus: shelf('picture'), at: '[data-media="picture"]', text: 'Right-click a picture and choose “Translate the text”.' } },
  { id: 'lookitup', group: 'Reading and questions', name: 'Look it up from ⌘K', tryIt: 'Press ⌘K and type w stoicism, or define ephemeral.', line: 'In ⌘K, w and a word searches Wikipedia alone, wikt Wiktionary, pg Project Gutenberg and sep the Stanford Encyclopedia; define and a word gives its meaning.', keys: ['⌘K'],
    show: { view: 'home', text: 'Press ⌘K and type w stoicism: only Wikipedia is asked, once you press ↵.' } },
  { id: 'book', group: 'Reading and questions', name: '#book: stars and a takeaway', tryIt: 'Tag a note #book, then give it stars under “Details” at the top right.', line: 'Tag a note #book to give it a reading status, a rating out of five and what you will keep from it.',
    show: { view: 'tags', find: '#book', at: ROW, text: 'Notes tagged #book get a status, stars and a takeaway.' }, used: (s) => s.rated },
  { id: 'map', group: 'Reading and questions', name: 'A map of what links to what', tryIt: 'Open the map and click a dot.', line: 'Every note you have linked, drawn as dots and lines.', keys: ['G X'],
    show: { view: 'map', text: 'Drag to move around. Click a dot to open it.' } },

  // Remembering
  { id: 'review', group: 'Remembering', name: 'Gems come back to you', line: 'Give a gem a question and it returns as you start to forget it, and waits longer each time you remember it.',
    show: { view: 'review', text: 'Answer from memory, then say how well it came back.' }, used: (s) => s.steps.review },
  { id: 'dailygem', group: 'Remembering', name: 'A gem a day', tryIt: 'Open your Mac tomorrow morning and press the stamp in the corner of the screen.', line: 'The first time you open your Mac each day, one thing you kept comes up in the corner, printed as a stamp. Press it to open it and again for its note; a question keeps its answer covered until you press. “−” has it wait at the screen’s edge until midnight, and “Today’s gem” in the menu bar brings it back.', keys: ['Esc', '⌘Z'],
    show: { view: 'settings', settings: 'What comes back to you', find: 'A gem a day', at: '[data-setting]', text: 'On, unless you turn it off here.' } },
  { id: 'camefrom', group: 'Remembering', name: 'Where your gems came from', tryIt: 'Open Gems and press a part of the ring at the top, then a book in it.', line: 'Over your gems, a ring shows what you made them from: PDFs, books, web pages, people. Press a part and it opens, down to one book and the gems you made from it.',
    show: { view: 'nuggets', at: '[data-kept-ring]', text: 'Press a part to open it, and the words over the ring to go back.' } },
  { id: 'gempicks', group: 'Remembering', name: 'Lines that could be gems', tryIt: 'Open a folder in Writing: when lines in it could be gems, its head offers to show them.', line: 'A folder offers the lines in it worth keeping, and ↵ keeps one as a gem while ⌫ lets it go.', keys: ['↵', '⌫'],
    show: { view: 'articles', text: 'Open a folder: when lines in it could be gems, its head offers to show them.' } },
  { id: 'linecards', group: 'Remembering', name: 'Cards written in a note', tryIt: 'Type a line like Capital of Peru :: Lima in any note.', line: 'Write a line as question :: answer in any note and it becomes a review card, kept in step as you edit it.',
    show: { view: 'day', at: '.tiptap.ProseMirror', text: 'Type a line like Capital of Peru :: Lima. Review asks the words before ::, and R there opens the note at that line.' } },
  { id: 'listcards', group: 'Remembering', name: 'Paste a list, get cards', tryIt: 'Paste a few lines like Ephemeral - lasting a very short time.', line: 'Paste lines of “term - meaning” into any note and a notice offers to make each one a card.',
    show: { view: 'day', at: '.tiptap.ProseMirror', text: 'Paste three lines of term - meaning, then choose “Make 3 cards”.' } },
  { id: 'glossary', group: 'Remembering', name: 'Terms and their meanings', tryIt: 'In quick capture, write a word, pause for its meaning, take it with Tab and press ⌘↵.', line: 'Keep a word with what it means; once you mark it to remember, Review asks you for it until it sticks.',
    show: { view: 'inbox', text: 'Terms fold together under “Terms”; press W on one to move it to Writing, then choose “Remember” in its menu there, and Review asks you for it.' }, used: (s) => s.kinds.has('word') },
  { id: 'cloze', group: 'Remembering', name: 'Fill in the blank', line: 'Blank out a few words in a gem, and Review asks you to fill them back in.',
    show: { view: 'nuggets', at: ROW, text: 'Open a gem, select a word or two, click “Details” at its top right, then “Blank the selected words”.' }, used: (s) => s.items.some((item) => item.prompt?.includes('_____')) },
  { id: 'context', group: 'Remembering', name: 'Behind the answer', line: 'Add the picture and the story behind a gem, and Review shows it after the answer so it still makes sense.',
    show: { view: 'nuggets', at: ROW, text: 'Open a gem, click “Details” at its top right, and open “Behind the answer” to fill it in.' }, used: (s) => s.items.some((item) => !!item.context || !!item.why) },
  { id: 'learnmode', group: 'Remembering', name: 'Learn mode', tryIt: 'In Review, choose “Learn” at the top, beside “Extra rounds”; it says how many cards are not studied yet.', line: 'New cards asked first as a choice of answers, then written out, until each is learnt and joins the schedule.', keys: ['1', '2', '3', '4'],
    show: { view: 'review', at: '[data-learn-new]', text: 'Learn the new cards before they join the schedule.' } },
  { id: 'typed', group: 'Remembering', name: 'Type the answer', needs: 'ai', tryIt: 'In Review, type your answer in your own words before turning the card, then press ⌘↵.', line: 'Type your answer before you look, and Hal AI checks it by what it means and suggests a grade; the grade is yours.', keys: ['⌘↵'],
    show: { view: 'review', at: '[data-typed-lines]', text: 'Type your answer in your own words here, then press ⌘↵.' } },
  { id: 'hint', group: 'Remembering', name: 'A hint, not the answer', needs: 'ai', tryIt: 'Stuck on a card in Review, press H.', line: 'Stuck on a card, H gives a nudge built from the answer, never the answer itself; press it again for a stronger one.', keys: ['H'],
    show: { view: 'review', at: '[data-hint-ask]', text: 'Stuck? Press H for a nudge, and again for a stronger one.' } },
  { id: 'anotherway', group: 'Remembering', name: 'Ask another way', tryIt: 'Press A on a card in Review.', line: 'A on a card opens a new one under it with the same context, source and tags, so you write only the new question.', keys: ['A'],
    show: { view: 'review', at: '[data-review-card]', text: 'Press A on the card in front: the new card keeps its context, source and tags.' } },
  { id: 'cardpicture', group: 'Remembering', name: 'Choose a card’s picture', tryIt: 'In Review, right-click a card or a deck and choose “Choose picture…”.', line: 'Every card is printed with a picture: its own, one of its deck’s, or a pattern from the deck’s name. Choose another for one card or for a whole deck.',
    show: { view: 'review', at: '[data-review-card]', text: 'Right-click the card and choose “Choose picture…”.' } },
  { id: 'studyyear', group: 'Remembering', name: 'Your year of study in 3D', tryIt: 'In Review, open “Decks” and choose “In 3D” over the year. Press a day, then drag or scroll.', line: 'A column for every day you reviewed cards. Press a day to bring it close, drag or scroll to move along the year, and hold ⇧ as you drag to turn it.', keys: ['⇧', '←', '→', '↵', 'Esc'],
    show: { view: 'review', at: '[data-study-year-map]', text: 'Choose “In 3D”, press a day, then drag or scroll along the year.' } },
  { id: 'star', group: 'Remembering', name: 'Star a card', tryIt: 'Press S on a card in Review.', line: 'Press S to star a card, and “Starred” under “Extra rounds” gives your starred cards a round of their own.', keys: ['S'],
    show: { view: 'review', at: '[data-practise]', text: '“Starred” is the last round under “Extra rounds”. S stars the card in front.' }, used: (s) => s.items.some((item) => !!item.starredAt && (isNote(item) || item.tier !== 'goal')) },
  { id: 'practice', group: 'Remembering', name: 'Extra rounds by focus', line: '“Extra rounds” at the top of Review opens short extra rounds: weak spots, ones still being learnt, old ones or new ones.',
    show: { view: 'review', at: '[data-practise]', text: 'Choose “Extra rounds”, then a round of up to ten. Only a grade moves a card’s next date.' } },
  { id: 'slipping', group: 'Remembering', name: 'Cards that keep slipping', line: 'Miss a card a fourth time and Review offers to rewrite it, split it in two or pause it.', keys: ['1', '2', '3'],
    show: { view: 'review', at: '[data-struggling]', text: 'Every card missed four times or more, with a way to pause it or bring it back.' }, used: (s) => s.items.some((item) => item.lapses >= 4) },
  { id: 'chaptercards', group: 'Remembering', name: 'Five cards from a chapter', needs: 'ai', tryIt: 'In a PDF, choose the sparkles button in the reader’s bar, or right-click a page.', line: 'Hal AI drafts five cards from the chapter you are in, your highlights first, and none is made until you keep it.',
    show: { view: 'reading', at: '[data-reading-cover]', text: 'Open a PDF, then choose the sparkles in its bar.' } },
  { id: 'blurt', group: 'Remembering', name: 'Blurt a tag', tryIt: 'Open a tag, choose “Study”, then “Blurt: write all you remember”.', line: 'Write all you remember about a tag in five minutes, then see which of its gems you left out.',
    show: { view: 'tags', at: ROW, text: 'Open a tag, choose “Study”, then “Blurt: write all you remember”. What you write is kept on today’s page.' } },
  { id: 'practisetag', group: 'Remembering', name: 'Practise without counting', tryIt: 'Open a tag, choose “Study”, then “Practise its cards”.', line: 'Go through a tag’s cards one after another, the answer on Space, with nothing graded or scheduled.', keys: ['Space', 'J', 'K'],
    show: { view: 'tags', at: ROW, text: 'Open a tag, choose “Study”, then “Practise its cards (nothing counted)”.' } },
  { id: 'tagpriority', group: 'Remembering', name: 'Pause a tag, or keep it ticking', tryIt: 'Open a tag, choose “Manage”, then “Maintaining” or “Paused”.', line: 'Set a tag to “Maintaining” and its cards keep coming back but no new ones start; “Paused” stops them all.',
    show: { view: 'tags', at: ROW, text: 'Open a tag, choose “Manage”, and pick “Learning”, “Maintaining” or “Paused”.' }, used: (s) => s.priority },
  { id: 'wrong', group: 'Remembering', name: 'Wrong? Keep the truth', line: 'When something you saved turns out wrong, write what is true, and the old one stays, marked “Replaced”.',
    show: { view: 'nuggets', at: ROW, text: 'Open a gem’s “Details”, open “Wrong?” and choose “This turned out wrong…” to write what is true.' }, used: (s) => s.items.some((item) => !!item.supersededBy) },
  { id: 'suspend', group: 'Remembering', name: 'Keep showing me, or pause it', tryIt: 'Open a gem’s “Details”, open “Comes back” and choose “Not at all”, or “Often” if it has no question.', line: 'Pause a gem until you want it back, or have one with no question come back often.',
    show: { view: 'nuggets', at: ROW, text: 'Open a gem, click “Details”, open “Comes back” and choose “Not at all”, or “Often” if it has no question.' }, used: (s) => s.items.some((item) => !!item.suspended) },
  { id: 'strength', group: 'Remembering', name: 'A card’s own history', tryIt: 'Open a gem you have reviewed, click “Details”, and open “Comes back”.', line: 'Every gem you review keeps its dated grades, and a line of how long it would hold after each one.',
    show: { view: 'nuggets', focus: async () => (await haligtree.gems()).find((item) => item.prompt && item.reviewed > 0 && !item.suspended)?.id, at: '[data-strength]', text: 'Its dated grades and strength line, under “Comes back” in “Details”.' } },
  { id: 'howitdecides', group: 'Remembering', name: 'How it decides', tryIt: 'Turn a card over in Review and open “How it decides”.', line: 'Under the grades, a fold says in plain words why this card comes back when it does.',
    show: { view: 'review', text: 'Turn a card over, then open “How it decides” under the grades.' } },
  { id: 'fit', group: 'Remembering', name: 'Review fitted to your memory', tryIt: 'In Settings, Review, choose “Fit now” once you have a thousand reviews.', line: `After a thousand reviews, ${APP_NAME} works out how long a new card lasts for you.`,
    show: { view: 'settings', settings: 'Review', find: 'Fit to my memory', at: '[data-setting]', text: 'It counts your reviews until there are enough.' } },
  { id: 'daysinarow', group: 'Remembering', name: 'Days in a row, rest days in hand', line: 'Review counts the days in a row you reviewed, and each full week banks a rest day, so one day off never ends the run.',
    show: { view: 'review', text: 'The count sits at the top left of Review, and under Done, once you have two days in a row.' } },
  { id: 'reviewreminder', group: 'Remembering', name: 'A reminder to review', tryIt: 'In Settings, turn on “Review reminder” and pick a time.', line: 'At the time you pick, a notification says how many cards are due, and stays quiet when none are.',
    show: { view: 'settings', settings: 'Review', find: 'Review reminder', at: '[data-setting]', text: 'Turn it on and pick a time. Never in quiet hours.' } },
  { id: 'learnhaligtree', group: 'Remembering', name: `Learn ${APP_NAME} by reviewing it`, line: `One click adds about twenty cards on what ${APP_NAME} does without showing it, a few a day.`,
    show: { view: 'powers', at: '[data-learn]', text: 'Add the deck here, or from Getting started.' }, used: (s) => s.tags.includes(LEARN_TAG) },

  // Tasks and time
  { id: 'writeday', group: 'Tasks and time', name: 'Write out your day', tryIt: 'On Today, click the space under the list, then write a line and press ↵.', line: 'Write Today’s list a task a line: ↵ for the next, ⇥ for a subtask, and O on a task starts one under it.', keys: ['O', '↵', '⇥'],
    show: { view: 'today', at: '[data-write-here]', text: 'Click here, then write a line and press ↵.' } },
  { id: 'taskwords', group: 'Tasks and time', name: 'A task read from plain words', tryIt: 'Type Passport 3 March get ready 2 weeks before.', line: 'Say when as you would aloud: tomorrow 5pm, by friday, end of month, every other monday until June, snooze until friday, someday, or p1 for urgent.',
    show: { view: 'today', at: '[data-write-here]', text: 'Click here and write Call Sam tomorrow 3pm: the day and time light up as you type.' } },
  { id: 'askk', group: 'Tasks and time', name: 'A day, or the time you have, in ⌘K', tryIt: 'Press ⌘K and type christmas, or 20 min.', line: 'Type a day in ⌘K to go to it on the Calendar, 20 min for the tasks that fit it, or focus 20m to start a session at once.', keys: ['⌘K'],
    show: { view: 'calendar', text: 'Press ⌘K and type next tuesday, or 20 min.' } },
  { id: 'tellit', group: 'Tasks and time', name: 'Tell a task what to do', tryIt: 'Click a task on the Calendar, press ⌘K and type +1h.', line: 'With a task or an event picked on the Calendar, ⌘K does what you type to it: friday 3pm, +1h, 45 min, every last friday, duplicate to next week, delete.', keys: ['⌘K'],
    show: { view: 'calendar', text: 'Click a task or an event, press ⌘K, and type friday 3pm.' } },
  { id: 'projectpicker', group: 'Tasks and time', name: 'Put it in a project with >', tryIt: 'Type a task, then > and the start of a project’s name, and pick it from the list.', line: 'Type > in a task and pick a project from the list that drops down, or name a new one. In quick capture, a folder’s name keeps a note there.', keys: ['>'],
    show: { view: 'today', at: ROW, text: 'Type a task with > and the start of a project’s name, then pick it.' } },
  { id: 'prioritytick', group: 'Tasks and time', name: 'Priority on the tick', tryIt: 'End a task with !!! for Urgent, !! for High or ! for Medium.', line: 'A task’s tick wears its priority, red for Urgent, orange for High and blue for Medium, so the list reads at a glance.', keys: ['!!'],
    show: { view: 'today', at: ROW, text: 'End a task with !!!, !! or ! and its tick takes the colour.' } },
  { id: 'projectboard', group: 'Tasks and time', name: 'A project as a board', tryIt: 'Open a project and choose “Board” at its top.', line: 'See a project as columns, one for each section and “Done” last, and drag a task across to move it or tick it.',
    show: { view: 'projects', text: 'Open a project and choose “Board” at its top.' } },
  { id: 'goals', group: 'Tasks and time', name: 'Goals with a road there', tryIt: 'Right-click a task and choose “Turn into a goal…”.', line: 'Each goal has checkpoints on the way, steps under each one, and practices for every week. The list names the next checkpoint and your last log. S adds a checkpoint, L writes a log, → opens a goal’s checkpoints in place and ← folds them.', keys: ['G E'],
    show: { view: 'goals', at: ROW, text: 'Each goal, with how far along it is.' }, used: (s) => s.items.some((item) => !isNote(item) && item.tier === 'goal') },
  { id: 'goaltime', group: 'Tasks and time', name: 'Goals by day, week, month and year', tryIt: 'In Goals choose “Week”, and drag a session to another day.', line: 'What all your goals ask of one day, a week you rearrange by dragging (⌥← and ⌥→ on a card), a month with a line a day, and a year whose checkpoints you slide along. ← → go back and forward, T comes back to today.', keys: ['←', '→', 'T', '⌥←', '⌥→'],
    show: { view: 'goals', text: 'Choose “Day”, “Week”, “Month” or “Year” at the foot of Goals. In “Year”, drag a checkpoint, a whole line, or the line of the hours you have.' }, used: (s) => s.items.some((item) => !isNote(item) && item.tier === 'goal') },
  { id: 'routines', group: 'Tasks and time', name: 'Routines', tryIt: 'Type a task that ends with every Monday.', line: 'Say every day, every Monday or every 3 days, and the task comes back by itself.', keys: ['G O'],
    show: { view: 'routines', at: ROW, text: 'Every task that repeats.' }, used: (s) => s.tasks.some((task) => !!task.recurrence) },
  { id: 'practiseit', group: 'Tasks and time', name: 'Practise a routine', tryIt: 'Open a repeating task and turn on “Practise it”.', line: 'Turn on “Practise it” on a repeating task, and at its time it offers the timer (“Start”, or “Try 5 min” to begin with), then asks “What stuck?”.',
    show: { view: 'routines', at: ROW, text: 'Open a routine: “Practise it” is in its details.' } },
  { id: 'later', group: 'Tasks and time', name: 'Later, not lost', tryIt: 'Type a task that ends with this month, then in Later press F and group “By list”.', line: 'What has no day yet waits in This month, This year or Maybe.', keys: ['G Z'],
    show: { view: 'later', at: ROW, text: 'Tasks without a day.' } },
  { id: 'matrix', group: 'Tasks and time', name: 'Eisenhower matrix', line: 'Your tasks in four boxes, by how soon and how much they matter.', keys: ['G Q'],
    show: { view: 'matrix', at: '[data-quadrant]', text: 'Drag a task to another box, or pick one with J and K and press 1 to 4.' } },
  { id: '135', group: 'Tasks and time', name: '1-3-5', tryIt: 'In Today, press F and pick “1-3-5” under “Grouping”.', line: 'Lay Today out as one big thing, three medium and five small, in the order you give them.',
    show: { view: 'today', at: '[data-display]', text: 'Press F or click here, and pick “1-3-5” under “Grouping”.' } },
  { id: 'overdays', group: 'Tasks and time', name: 'A task over days', tryIt: 'Type Paint the shed monday to friday, then press its circle.', line: 'Say monday to friday, or for 3 days, and one task runs over them all. Its circle, or E, puts a dot on each day you touched it; on the last day it finishes the task.', keys: ['E'],
    show: { view: 'today', at: '[data-write-here]', text: 'Click here and write Paint the shed monday to friday. Press its circle on each day you work on it.' }, used: (s) => s.tasks.some((task) => !!task.spanEnd) },
  { id: 'frog', group: 'Tasks and time', name: 'Eat the frog', tryIt: 'Right-click a task and choose “Date”, then “Do this first today”.', line: 'Mark the one task to do first, and it leads Today until the day is out.',
    show: { view: 'today', at: ROW, text: 'Right-click a task and choose “Date”, then “Do this first today”.' } },
  { id: 'lengths', group: 'Tasks and time', name: 'How long a task takes', tryIt: 'Type a task that ends with ~30m.', line: 'Write ~30m on a task (or ~2p, two rounds of 25 minutes), and with planning hints on, Today sets the hours planned beside the hours left.',
    show: { view: 'settings', settings: 'Tasks', find: 'Day progress and planning hints', at: '[data-setting]', text: 'Turn it on, then write ~30m on a task to plan it.' }, used: (s) => s.tasks.some((task) => !!task.estimate) },
  { id: 'remind', group: 'Tasks and time', name: 'Reminders, loud or quiet', line: 'End a task with !alert to be interrupted, !quiet to have it counted in the menu bar, or !pull to see it only when you look.',
    show: { view: 'upcoming', at: ROW, text: 'Open a task to set how it reminds you, or add !alert, !quiet or !pull as you write it.' }, used: (s) => s.tasks.some((task) => !!task.notify) },
  { id: 'reminders', group: 'Tasks and time', name: 'A task in your Reminders', needs: 'every', tryIt: 'Right-click a task and choose “Add to Reminders”.', line: 'Put a task in your Mac’s Reminders to have it on your phone, and a tick in either place ticks both.',
    show: { view: 'today', text: 'Right-click a task and choose “Add to Reminders”.' } },
  { id: 'tagtask', group: 'Tasks and time', name: 'Tags that make a task', tryIt: 'Open a tag, choose “Manage”, turn on “Tagged notes become tasks”, and pick a day beside “dated:”.', line: 'Mark a tag as one that makes tasks, and anything you write with it lands in your tasks. A tag’s own page lists every task that wears it, ready to tick, with those in Maybe folded under them.',
    show: { view: 'tags', at: ROW, text: 'Open a tag, choose “Manage”, turn on “Tagged notes become tasks”, and pick a day beside “dated:”.' }, used: (s) => s.actionTag },
  { id: 'onetask', group: 'Tasks and time', name: 'One task from many notes', line: 'Pick a few notes that are really one job, and turn them into one task that links back to each.', keys: ['⌘K'],
    show: { view: 'inbox', at: ROW, text: '⇧-click a few rows to pick them, then ⌘K and “Make one task”.' } },
  { id: 'linetasks', group: 'Tasks and time', name: 'Lines into tasks', tryIt: 'Select three lines in a note and choose “3 tasks”.', line: 'Make several lines of a note tasks at once, each line keeping a box that ticks with its task.',
    show: { view: 'inbox', text: 'Open a note, select a few lines, and choose “tasks” in the bar.' } },
  { id: 'checkback', group: 'Tasks and time', name: 'A reminder that asks', tryIt: 'In a note’s details, choose “Remind me…”, write the question under “Ask me then” and pick a day.', line: `Give a decision or a trial a day and a question, and on that day ${APP_NAME} asks you on Home and keeps your answer.`,
    show: { view: 'home', text: 'On its day, a reminder with a question comes back on Home, to be answered in place.' } },
  { id: 'closeday', group: 'Tasks and time', name: 'Close the day', tryIt: 'Press ⌘K and choose “Close the day”.', line: 'Each evening, a short look back sends each open task to tomorrow, next week or away, and picks tomorrow’s first.', keys: ['⌘K'],
    show: { view: 'settings', settings: 'What comes back to you', find: 'Close the day', at: '[data-setting]', text: 'Pick when it is offered each evening, or press ⌘K and choose “Close the day”.' } },
  { id: 'away', group: 'Tasks and time', name: 'Welcome back', needs: 'every', line: 'Back after hours away, one line says what came due, and a day your Mac slept never breaks a streak.',
    show: { view: 'settings', settings: 'What comes back to you', find: 'Welcome back', at: '[data-setting]', text: 'On, unless you turn it off here.' } },
  { id: 'timer', group: 'Tasks and time', name: 'Timers in plain words', line: 'Type 5m tea in quick capture, or start 25m email, and a timer starts, with a bell when it is done.', keys: ['⌘.'],
    show: { box: true, text: 'Type 5m tea and press ⌘↵.' } },
  { id: 'focus', group: 'Tasks and time', name: 'Focus on one task', line: 'Start a session on a task, and its timer stays on your screen until you are done. Press the timer and it opens.',
    show: { view: 'today', at: ROW, text: 'Open a task, choose “Start a focus session”, then “Start”.' }, used: (s) => s.steps.focus },
  { id: 'rounds', group: 'Tasks and time', name: 'Focus rounds', line: 'Type 4x25 in quick capture for four 25-minute rounds with breaks between, a dot for each on the timer; 4x25/10 makes each break ten minutes.', keys: ['⌘.'],
    show: { box: true, text: 'Type 4x25 essay and press ⌘↵.' } },
  { id: 'pickup', group: 'Tasks and time', name: 'Where you pick up', line: 'As a focus session ends, say where you will pick up, and the task shows it when you next open it.',
    show: { view: 'today', at: ROW, text: 'Finish a focus session, and answer “Where do you pick up next time?”' } },
  { id: 'countin', group: 'Tasks and time', name: 'The five-second rule', tryIt: 'Start a session on a task, and be at it by the time the count is done.', line: 'A session counts 5, 4, 3, 2, 1 with a tick each before its clock starts. “Count in a session” in Settings turns it off.',
    show: { view: 'settings', settings: 'Appearance', find: 'Count in a session', at: '[data-setting]', text: 'It is on from the start. Off, a session starts at once.' } },

  // Days and seasons
  { id: 'pages', group: 'Days and seasons', name: 'A page for every day, week and month', tryIt: 'Switch between “Day”, “Week”, “Month” and “Year” at the foot of the Journal.', line: 'Write on today’s page in the Journal, then step back to the week, the month and the year.', keys: ['G P'],
    show: { view: 'day', at: '[aria-label="Week"]', text: 'Switch between “Day”, “Week”, “Month” and “Year” here.' } },
  { id: 'wrapped', group: 'Days and seasons', name: 'Your month’s digest', tryIt: 'Press ⌘K and choose “Your month’s digest”.', line: 'Your week, month or year on one page, in your book’s own numbers: what you wrote, added, read and remembered. Each is kept as it was the day it was made: ⌘K, then “Your digests”, lists them all, and “Save as PDF” makes one a file.', keys: ['⌘K'],
    show: { view: 'stats', text: 'Press ⌘K and choose “Your month’s digest”, or “Your year’s digest”.' } },
  { id: 'stats', group: 'Days and seasons', name: 'Am I changing over time?', tryIt: 'Press a bar for the digest of its week or month.', line: 'Stats sets fourteen counts beside the same length of time before: notes, words, cards, pages, focus, tasks and goals. Open a line under a number for everything behind it. With the bars in focus, ← and → go along them and ↵ opens that digest.',
    show: { view: 'stats', at: '[data-measure]', text: 'Press a bar, or a line under a number.' } },
  { id: 'calendar', group: 'Days and seasons', name: 'The month at a glance', line: 'Each day on the Month page shows whether it has a page, your reviews, its marked days and the cards to come.', keys: ['G M'],
    show: { view: 'monthpage', at: '[data-month-legend]', text: 'What each mark means. Click a day to open it.' } },
  { id: 'eventwords', group: 'Days and seasons', name: 'An event in one line', tryIt: 'On the Calendar, make a new event and type Lunch with Sam fri 1-2pm @Cafe.', line: 'Write a new event as you would say it, and the day, the hours, who is coming, the place after @ and every other friday are all read from it.',
    show: { view: 'calendar', text: 'Press N, then type Lunch with Sam fri 1-2pm @Cafe.' } },
  { id: 'milestones', group: 'Days and seasons', name: 'Mark a day', tryIt: 'Right-click any day on the year, month or week, or type !milestone Exam on 3 Dec in quick capture.', line: 'Give a day a purpose, like Exam or Mum’s birthday, and count down to it from the Journal and the menu bar.',
    show: { view: 'yearpage', at: '[data-year-marks]', text: 'Each marked day stands tall here. Right-click any day to mark it.' } },
  { id: 'year', group: 'Days and seasons', name: 'Your year, month by month', line: 'Write “The month\'s story” on each month’s page, and see the year as the story it was.',
    show: { view: 'yearpage', text: 'Write “The month\'s story” on a month’s page, and it shows here.' }, used: (s) => s.season },
  { id: 'weekparagraph', group: 'Days and seasons', name: 'Your week, in a paragraph', needs: 'ai', tryIt: 'Open the Week page: it is written as the page opens.', line: 'Hal AI writes your week in a few sentences from its notes as you open its page. It goes in the summary only when you say; until then the Calendar shows it, marked as Hal AI’s.',
    show: { view: 'weekpage', at: '[data-ai-week]', text: 'Written as the page opens: it goes in the summary only when you say.' } },
  { id: 'maccalendar', group: 'Days and seasons', name: 'Your Mac’s calendar', tryIt: 'In Settings, turn on “Your Mac\'s calendar”.', line: 'Your calendar’s events in Today and the week, read only, once macOS has asked you.',
    show: { view: 'settings', settings: 'What comes back to you', find: 'calendar', at: '[data-setting]', text: 'Turn it on; macOS asks once.' } },
  { id: 'sun', group: 'Days and seasons', name: 'Close the day at sunset', needs: 'every', tryIt: 'In Settings, set “Close the day” to “At sunset”.', line: 'Close the day and the scenery’s light follow the sun where you are, from your time zone, never your location.',
    show: { view: 'settings', settings: 'What comes back to you', find: 'Close the day', at: '[data-setting]', text: 'Pick “At sunset”, and a city if the time zone’s is far from you.' } },
  { id: 'digest', group: 'Days and seasons', name: 'A weekly digest', line: 'On Sundays, your week’s digest arrives on Home and a notification says it is ready: what you wrote, added, read, remembered and finished.',
    show: { view: 'settings', settings: 'What comes back to you', find: 'Your digest, on Home', at: '[data-setting]', text: 'On by default; turn it off here.' } },

  // Windows and your Mac
  { id: 'stickies', group: 'Windows and your Mac', name: 'Sticky notes on your desktop', line: 'Put a note or today’s tasks on your desktop like paper. Folded, each is a ring at the edge of the screen: press Today’s and tick your tasks right there. ⌃⌥⌘N hides or shows them all.', keys: ['⌃⌥⌘N'],
    show: { view: 'articles', at: ROW, text: 'Right-click a note in Writing and choose “Stick on the desktop”. Today’s page has it for its tasks.' }, used: (s) => s.steps.stick },
  { id: 'split', group: 'Windows and your Mac', name: 'Splits and tabs', line: 'Press ⌘\\ to split the page, or ⌥⌘\\ to pick what opens beside it, each side with its own tabs.', keys: ['⌘\\', '⌥⌘\\', '⌃Tab'],
    show: { view: 'inbox', at: ROW, text: 'Press ⌥⌘\\, type the name of a page, then ↵.' } },
  { id: 'window', group: 'Windows and your Mac', name: 'A note in its own window', line: '⌥⌘-click a note in a list to open it in a window of its own, beside whatever you are doing.',
    show: { view: 'inbox', at: ROW, text: '⌥⌘-click a row to open it in its own window.' } },
  { id: 'spotlight', group: 'Windows and your Mac', name: 'Your notes in Spotlight', needs: 'every', tryIt: 'Press ⌘Space and type a few words from one of your notes.', line: `⌘Space finds your notes by their words from anywhere on your Mac, private and #bit notes never among them.`,
    show: { view: 'settings', settings: 'What comes back to you', find: 'Your notes in Spotlight', at: '[data-setting]', text: 'On, unless you turn it off here.' } },
  { id: 'finder', group: 'Windows and your Mac', name: 'Send files from Finder', needs: 'every', tryIt: 'In Finder, right-click any file, then Quick Actions or Services, “Send files to Haligtree”.', line: 'Right-click any file in Finder and “Send files to Haligtree” puts it in Files, or makes Markdown and text a note.',
    show: { view: 'media', text: 'In Finder: right-click, Quick Actions or Services, “Send files to Haligtree”.' } },
  { id: 'recordings', group: 'Windows and your Mac', name: 'Hidden from screen recordings', tryIt: 'Before you share your screen, turn on “Hide from recordings” in Settings, or from ⌘K.', line: `Hidden, ${APP_NAME} is left out of a shared screen while you still see it: one switch for every window.`,
    show: { view: 'settings', settings: 'What comes back to you', find: 'Hide from recordings', at: '[data-setting]', text: 'Every window stays out of a shared screen while this is on. Some recorders still show it, so try yours once.' } },
  { id: 'safe', group: 'Windows and your Mac', name: 'Safe mode', line: 'One key stops hints, old captures and favorites coming up on their own, for when someone is looking over your shoulder.', keys: ['⌥⌘S'],
    show: { view: 'inbox', at: ROW, text: 'Press ⌥⌘S, and again to come back.' } },
  { id: 'notch', group: 'Windows and your Mac', name: 'The timer where you want it', tryIt: 'Start a focus session, then drag its timer to the edge of the screen.', line: 'Drag the session timer onto the strip at the screen’s edge, up into the Mac’s notch, or leave it floating. Right-click it to send it there.',
    show: { view: 'today', at: ROW, text: 'Open a task, choose “Start a focus session”, then “Start”, and drag the timer.' } },
  { id: 'lock', group: 'Windows and your Mac', name: 'Lock a note', line: 'Lock a note as read only, so a stray key cannot change it. It stays locked in every window until you unlock it.',
    show: { box: true, text: 'In a kept note’s ⋯ menu choose “Lock this note”; in quick capture, “Lock” in the gear menu.' } },
  { id: 'bin', group: 'Windows and your Mac', name: 'One Bin, with Restore', tryIt: 'Press G D.', line: 'What you move to the Bin waits in one place, each with “Restore”, until you hold to empty it.', keys: ['G D'],
    show: { view: 'discarded', at: '[data-bin]', text: '“Restore” brings one back; “Hold to empty” lets them all go for good.' } },
  { id: 'news', group: 'Windows and your Mac', name: 'What’s new', tryIt: 'Press ⌘K and choose “What\'s new”.', line: `After an update, Home shows what changed once, and ⌘K opens the whole list any time.`, keys: ['⌘K'],
    show: { view: 'day', text: 'Press ⌘K and choose “What\'s new”.' } }
]

/** What your own notes say you have done: each cheap to read, and only what is certain. */
type Signs = {
  steps: Record<string, boolean>
  items: AnyKept[]
  tasks: { notify: string | null; recurrence: string | null; estimate?: number | null; spanEnd?: string | null }[]
  tags: string[]
  actionTag: boolean
  kinds: Set<string>
  board: boolean
  season: boolean
  rated: boolean
  /** A tag set to Maintaining or Paused. */
  priority: boolean
}

async function read(): Promise<Signs> {
  const [state, items, tasks, tags, captures, year] = await Promise.all([
    onboarding.state(),
    Promise.all([haligtree.gems(), haligtree.questions(), haligtree.items('goal')]).then((all): AnyKept[] => all.flat()),
    haligtree.tasks(),
    haligtree.tags(),
    window.api.captures.list(),
    haligtree.year(String(new Date().getFullYear())).catch(() => [])
  ])
  let board = false
  try {
    for (let i = 0; i < localStorage.length && !board; i++) {
      const key = localStorage.key(i)
      board = !!key?.startsWith('board:') && localStorage.getItem(key) === 'on'
    }
  } catch {
    // Not known: no tick.
  }
  // A #book rated: only the books, and at most a few dozen of them.
  let rated = false
  if (tags.some((one) => one.tag === 'book')) {
    const books = (await haligtree.tag('book')).slice(0, 40)
    for (const book of books) {
      const fields = await notes.fields(book.type === 'capture' ? 'captures' : 'nuggets', book.id).catch(() => ({}) as Record<string, unknown>)
      if (Number(fields.rating) > 0) {
        rated = true
        break
      }
    }
  }
  return {
    steps: state.steps,
    items,
    tasks,
    tags: tags.map((one) => one.tag),
    actionTag: tags.some((one) => one.action),
    kinds: new Set(captures.filter((one) => one.status !== 'discarded').map((one) => one.kind)),
    board,
    season: year.some((month) => !!month.season?.trim()),
    rated,
    priority: tags.some((one) => !!one.priority)
  }
}

/**
 * Which powers you have used, by id. Nothing in the sandbox: its examples
 * would tick everything, and none of it would be yours.
 */
export function useUsed(): Set<string> | null {
  const [used, setUsed] = useState<Set<string> | null>(null)
  useEffect(() => {
    if (SANDBOX) return
    let live = true
    void read().then((signs) => live && setUsed(new Set(POWERS.filter((power) => power.used?.(signs)).map((power) => power.id)))).catch(() => {})
    return () => void (live = false)
  }, [])
  return used
}

/** The page has been opened: Home stops offering it. */
export const SEEN_KEY = 'powers:seen'
