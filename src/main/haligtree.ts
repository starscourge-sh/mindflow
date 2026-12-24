import { nameIfLong } from './long-names'
import { withMarginNotes } from './blocks'
import { withoutStickers } from './first-pictures'
import { ASKED_CARD, CARD_READ, cardOfRow, everyCard, ownCount, type CardListed, type CardRead, type StudyRead } from './book-cards'
import { gradesInOrder } from './grade-days'
import { NameBook, everyday, nameFrom, unlinkable } from './name-match'
import { decksList } from './deck-tree'
import { chipLabel } from './cite-ids'
import { mediaForget, mediaFromBin, mediaInBin, mediaPeek } from './media'
import { foldMeeting, transcriptLines, voiceName, type MeetingLine } from './meeting-doc'
import { awayDays } from './away'
import { keepShown, makeShownDays } from './shown-days'
import { makeDailyGems } from './daily-gem'
import { ADDED_NOTE, NOTES_IN_BOOK, countSpan, freshSince, sessionMs, sinceFresh, spanBounds, type SpanName } from './counts'
import { overIntoWorked, settleOver } from './overrun'
import { BrowserWindow, Notification, app, dialog, ipcMain, session } from 'electron'
import { createHash, randomBytes, randomUUID } from 'crypto'
import { copyFile, cp, mkdir, readdir, rename, rm, writeFile } from 'fs/promises'
import { begin, end as endJob } from './jobs'
import { constants, existsSync, readFileSync, watch, type FSWatcher } from 'fs'
import { basename, dirname, join } from 'path'
import { homedir } from 'os'
import { reviewsADay } from './review-cost'
import { StrategyMode, createEmptyCard, default_w, forgetting_curve, fsrs, generatorParameters, type Card, type Grade } from 'ts-fsrs'

import { rollOver } from './held'
import type { TimerWhere } from './timer-place'
import { LABEL, LIST, atomically, bookStamp, changed, database, keepTaskNotes, keptNote, movedOn, owedNoMore, quietly, rememberedNote, saveNote, whenAnyChanged, writes, type Change } from './captures'
import { LOOKUP, MEANING } from './book-words'
import { fileThings } from './folders'
import { deleteNoteForGood, forgetBeforeBin, freeOrphan, itemIntoBin, noteBeforeBin, putBackFromBin } from './before-bin'
import { realNotes } from './task-notes'
import { setStatus } from './task-done'
import { dissolveSmallGroups, groupsOf, reviveGroups } from './groups'
import { ask as askReader, left as leftReader } from './reader'
import { named as timed } from './stalls'
import { docList, tasksSaid } from './day-lines'
import { advance, dateIn, leadingTag, lengthApart, readTask } from './task-words'
import { linkTaskPeople } from './sources'
import { linkName, linkOut, wordsLeft } from './task-links'
import { clock, dayKey, dayjs, daysApart, daysFromToday, monthName, noon, num, startOfDay, plural } from './dates'
import { backUpWatched, backupBase, backupDir, backupStatus, checkMarkdown, chooseFolder, why, writeMarkdown } from './backup'
import { copyBook, here as hereBook, nameOf as nameOfBook } from './books'
import { bookFolder, bookIn, clearOldCopy, keepFolder, kept as keptFolder, oldCopyFiles, writeBack } from './book-folder'
import { SANDBOX, bookRoot, handedOff, readShelf, writeShelf } from './sandbox'
import { deletedName, differences, listDeleted, listSnapshots, pruneDeleted, safeFolder, saidDay, snapshotRow, snapshotRows, snapshotText } from './snapshots-read'
import { openOutside } from './app-folder'
import { addressInWords, nameInWords } from './page-address'
import { retireKinds, tagged as hasTag } from './kinds'
import { cardWords, plain } from './card-words'
import { noteTags } from './book-tags'
import type { Days, KeptSpan } from './book-charts'
import { keptTagsDo } from './kept-tags-do'
import { TAGS_KEY, isTagsName, keptWith, tagsBeside, tagsKept } from './property-tags'
import { defineWord } from './wordnet'
import { startMcp, stopMcp } from './mcp-server'
import { layoutBook, type ExportPreview } from './premium-export'
import { bookHome } from './book-home'
import { bookMentions } from './book-mentions'
import { foldKept, goalsOut, toReminders } from './properties'
import { celebrateAfter, cheerSoon, goalPassed, watches, type MomentKind } from './celebrate'
import { meetingSignals } from './in-meeting'
import { awayWhy, inMeeting, quietSaid, seenSaid } from './meeting-away'
import type { MomentSource } from './moment-source'
import { keepPins, warmGiphy } from './giphy'
import { YEAR, daysBetween, daysLeft, leftSaid } from './goal-days'
import { hintedTimes } from './study-ai'
import { LEECH_AT, balancedDay, bucketOf, withinTagLimits, daysInARow, fitFirstDays, minutesFor, shuffleNew, struggling, siblingsOf, burySiblings, type Bucket } from './study'
import { lineCardsSoon, syncLineCards } from './line-cards'
import { keptTagged, readKept, textOf, wordsOf, type SavedWords } from './kept-words'
import { GEM_NOTE, LIFTED_NOTE, OWN_NOTE, QUESTION_NOTE, stopGem, termCard, termOf, unstopGem, type Stopped } from './kept-things'
import { askIt, unaskIt } from './questions-apart'
import { PLACES, saveWords } from './saved-words'
import { busy } from './busy'
import { LEARN_DECK, LEARN_EARLIER, LEARN_TAG } from './learn-deck'
import { EXAMPLE_DECK, EXAMPLE_TAG, FORGETTING_CURVE } from './example-deck'
import { assetsDir } from './pictures'
import { asHtml, deckPackage } from './anki-export'
import { ALERT_AT, againAlerts, dueAlerts } from './task-alerts'
import { eventFromBin, eventToBin, eventsInBin, forgetEvents } from './events'
import { forgetPractices, practiceFromBin, practiceTables, practiceToBin, practicesInBin } from './practices'
import { goalWork } from './goal-work'
import { RESTING, didsOf, goalPlanTables, noted, planActs, plansOf, pushCheckpoints, putBack, ruleKept, sessionAfter, wake, type PlanActs, type Was } from './goal-plan'
import type { Nudge } from './nudge'
import { isTagWord, nameWithoutTags, tagWritten, tagsIn, withoutTags } from './tag-words'
import { tagLine } from './tags-off-name'
import { linkOpened } from './link-opens'
import { clueCount, mentionsIn } from './notes'
import { cut, fittedTitle, quoted } from './clip'
import { onlyList, siteAt, withAlways } from './site-hosts'
import { endFocus } from './session-log'
import { PASSING, PLAIN, allRunning, dueAt, onTop, sessionsRenamed, type Running } from './running'
import { SIDEBAR_SHAPE } from './sidebar-shape'
import { linkOf, resolveWaiting, watchName } from './renames'
import { APP_NAME, NOTE_KEY, OLDER_CAPTURES } from './name'
import { grams, overlap } from './near'
import { STORED_PICTURE } from './media-words'
import { bookName } from './clean-title'
import { bookNamer } from './find-files'
import { broughtBack } from './start-fresh'
import { LIGHT, LONE_STEP } from './light-subtask'
import { gatherTagged } from './projects'
import { ROT_AT_ONCE, backOf, type BackDials } from './come-back'

// A note as words lives in card-words.ts (the reading thread reads it too); named here for the files that always found it here.
export { cardWords, plain }

/**
 * Everything past the capture: gems, the review queue, tasks, tags, pins,
 * privacy, the numbers, and the five settings the plan allows.
 *
 * Every note is a capture, in the Inbox ('open') or kept in Writing ('filed');
 * a page of Writing is a note like any other (one-note.ts, 18 Dec). Gems,
 * cards, questions and goals share one table, `nuggets`, told apart by `tier`.
 * Every channel here starts `haligtree:`, and the preload passes only those
 * through.
 */

const now = (): string => new Date().toISOString()
const ago = (days: number): string => dayjs().subtract(days, 'day').toISOString()
const body = <T extends { body?: unknown }>(row: T): T => ({ ...row, body: JSON.parse((row.body as string) ?? 'null') })

/** A document's words, whether it is Markdown or the editor's JSON. */

/** A goal's state changing, said in the dev terminal with its book and process, to find changes that do not stick
 *  (9 Nov 2026: a goal iced and binned came back open). Off in a packaged app. */
const goalLog = (what: string, id: string, note = ''): void => {
  if (app.isPackaged) return
  const row = database().prepare("select title, tier from nuggets where id = ?").get(id) as { title: string; tier: string } | undefined
  if (row?.tier !== 'goal') return
  console.log(`[goal] ${new Date().toISOString()} pid ${process.pid} ${what}: "${row.title}" ${note} in ${app.getPath('userData')}`)
}

/** A picture chosen for a card or a deck: a stored picture's address, or `~`, the deck's pattern; anything else is none. */
const artOf = (art: string | null): string | null => (art === '~' || /^haligtree:\/\/assets\/[a-f0-9]{64}\.[a-z0-9]+$/.test(art ?? '') ? art : null)

type Doc = { type?: string; text?: string; attrs?: Record<string, unknown>; marks?: { type: string; attrs?: Record<string, unknown> }[]; content?: Doc[] }
/**
 * A document as Markdown, the way any editor would read it back: headings,
 * lists, quotes, code, links and emphasis kept. Markdown already is.
 */
/**
 * `linkless` (the export you open in another app, premium-export.ts): a link to a note that is not in the export (in
 * the Bin, replaced, never written) is written as its words, and a "[[" typed in the words is kept as words, so the
 * other app makes no empty note of either. The live Markdown copies keep them as links: an unwritten link is a note
 * to write there, as in Obsidian.
 */
export function markdown(value: unknown, nameOf: (id: string) => string | undefined = () => undefined, linkless: false | { has: (name: string) => boolean } = false): string {
  // Outside code: a web address in Obsidian's brackets, or a picture an import kept as "![][https://…]]" words, as a
  // plain link; a [[Name]] or ![[file]] that opens nothing in the export as its words.
  const loose = (text: string): string => !linkless ? text : text.split(/(```[\s\S]*?```|`[^`\n]*`)/).map((part, at) => (at % 2 ? part : part
    .replace(/!\[\]\[\[(https?:\/\/[^\]\s]+)\]\]\((https?:\/\/[^)\s]+?)\]?\)\]?/g, (_, url: string) => `<${url}>`)
    .replace(/(?<!\\)!?\[\[(https?:\/\/[^\]|\s]+)(?:\|([^\]]*))?\]\]/g, (_, url: string, words?: string) => (words?.trim() ? `[${words.trim()}](${url})` : `<${url}>`))
    .replace(/(?<!\\)(!?)\[\[([^\]|#\n]+)((?:#[^\]|\n]*)?)(?:\|([^\]\n]*))?\]\]/g, (whole: string, bang: string, name: string, _at: string, words?: string) =>
      (!bang || !/\.[a-z0-9]{2,5}$/i.test(name.trim())) && linkless.has(name) ? whole : (words?.trim() && !/^\d+(x\d+)?$/.test(words.trim()) ? words.trim() : name.trim()))
  )).join('')
  // A link names the file it leads to, with its own words after a bar when
  // they differ, so it opens in Obsidian or any other Markdown tool.
  // A heading it lands on follows a #, a line #^ and its name, as Obsidian has them.
  const link = (id: string, label: string, at = ''): string => {
    // A PDF or a kept article is a file or a page, not a note: a plain link to it, as an attachment is written.
    const file = /^(pdf|web):(.+)$/.exec(id)
    if (file) return `[${label}](${file[2]})`
    const name = nameOf(id.replace(/^[a-z]+:/, ''))
    if (!name && linkless) return label
    return name ? (name === label ? `[[${name}${at}]]` : `[[${name}${at}|${label}]]`) : `[[${label}${at}]]`
  }
  if (typeof value === 'string') return loose(value.replace(/\[\[@([^|\]]+)\|([^\]]+)\]\]/g, (_, id: string, label: string) => link(id, label)))
  if (!value) return ''
  const inline = (nodes: Doc[] = []): string =>
    nodes.map((node) => {
      if (node.type === 'hardBreak') return '  \n'
      if (node.type === 'noteLink') return link(String(node.attrs?.id ?? ''), String(node.attrs?.text || node.attrs?.label || ''), node.attrs?.block ? `#^${node.attrs.block}` : node.attrs?.heading ? `#${node.attrs.heading}` : '')
      // A width goes after a bar, the way Obsidian writes one.
      if (node.type === 'image') return `![${node.attrs?.alt ?? ''}${node.attrs?.width ? `|${parseInt(String(node.attrs.width))}` : ''}](${node.attrs?.src ?? ''})`
      if (node.type === 'inlineMath') return `$${node.attrs?.latex ?? ''}$`
      if (node.type === 'footnoteReference') return `[^${node.attrs?.n || 1}]`
      if (node.type === 'citation') return chipLabel((node.attrs ?? {}) as Record<string, string>)
      if (node.type === 'emoji') return `:${node.attrs?.name ?? ''}:`
      let text = node.text ?? inline(node.content)
      if (linkless && node.text && !node.marks?.some((mark) => mark.type === 'code')) text = text.replace(/\[\[/g, '\\[\\[')
      for (const mark of node.marks ?? []) {
        if (mark.type === 'highlight') text = `==${text}==`
        else if (mark.type === 'bold') text = `**${text}**`
        else if (mark.type === 'italic') text = `*${text}*`
        else if (mark.type === 'strike') text = `~~${text}~~`
        else if (mark.type === 'code') text = `\`${text}\``
        else if (mark.type === 'link') text = `[${text}](${mark.attrs?.href ?? ''})`
      }
      return text
    }).join('')
  // A caption is the italic line under its picture or video, as it is written by hand.
  const captioned = (text: string, node: Doc): string =>
    node.attrs?.caption ? `${text}\n\n*${String(node.attrs.caption).replace(/([*_])/g, '\\$1')}*` : text
  // A line a link lands on ends in its `^id`, as Obsidian writes one.
  const named = (node: Doc): string => (node.attrs?.blockId ? ` ^${node.attrs.blockId}` : '')
  const block = (node: Doc, indent = ''): string => {
    const kids = node.content ?? []
    switch (node.type) {
      case 'heading': return `${'#'.repeat(Number(node.attrs?.level ?? 1))} ${inline(kids)}${named(node)}`
      case 'paragraph': return indent + inline(kids) + named(node)
      case 'blockquote': return kids.map((child) => block(child)).join('\n\n').split('\n').map((line) => `> ${line}`).join('\n')
      case 'codeBlock': return `\`\`\`${node.attrs?.language ?? ''}\n${inline(kids)}\n\`\`\``
      case 'horizontalRule': return '---'
      case 'joinedFrom': return `---\n\n*Joined from “${String(node.attrs?.title ?? '')}”, ${String(node.attrs?.date ?? '')}: ${String(node.attrs?.lines ?? '')} lines it had that this didn't*`
      case 'image': return captioned(inline([node]), node)
      // A picture from Obsidian not found here: pointed at again, the way Obsidian wrote it.
      case 'imagePlaceholder': return node.attrs?.embed ? `![[${node.attrs.embed}]]` : ''
      case 'blockMath': return `$$\n${node.attrs?.latex ?? ''}\n$$`
      // Footnotes as Obsidian writes them: `[^1]: words`, a second paragraph indented under the first.
      case 'footnotes': return kids.map((note, n) => `[^${n + 1}]: ${(note.content ?? []).map((child) => block(child)).join('\n\n').split('\n').map((line, at) => (at && line ? `    ${line}` : line)).join('\n')}`).join('\n')
      case 'youtube': return captioned(`![](${node.attrs?.src ?? ''})`, node)
      case 'attachment': return captioned(`[${node.attrs?.name || 'Attachment'}](${node.attrs?.src ?? ''})`, node)
      // Markdown has no columns: each one's blocks in turn, between marks Haligtree reads back.
      case 'columns': return [node.attrs?.look === 'cards' ? '<!-- columns cards -->' : '<!-- columns -->', kids.map((column) => block(column)).join('\n\n<!-- column -->\n\n'), '<!-- /columns -->'].join('\n\n')
      // A link card as Obsidian's cardlink block, which is what it came in as.
      case 'bookmark': return ['```cardlink', ...Object.entries({ url: node.attrs?.href, title: node.attrs?.title, description: node.attrs?.description, host: node.attrs?.site, favicon: node.attrs?.icon, image: node.attrs?.image })
        .filter(([, value]) => value).map(([key, value]) => `${key}: ${JSON.stringify(value)}`), '```'].join('\n')
      // A callout as Obsidian writes one: its type, whether it folds, its title, then its lines.
      case 'meeting': return transcriptLines(((node.attrs?.lines ?? []) as MeetingLine[]), (node.attrs?.names ?? {}) as Record<string, string>).map((line) => `> ${line}`).join('\n>\n')
      case 'callout': {
        const head = node.attrs?.type ? `[!${node.attrs.type}]${node.attrs.fold ?? ''}${node.attrs.title ? ` ${node.attrs.title}` : ''}` : `[!note] ${node.attrs?.icon ?? ''}`.trimEnd()
        return [head, ...kids.map((child) => block(child)).join('\n\n').split('\n')].map((line) => `> ${line}`.trimEnd()).join('\n')
      }
      // A table as GFM pipes: the first row is its header, and a cell's own
      // lines and bars are kept as <br> and \| so the row stays one line.
      case 'table': {
        const rows = kids.map((row) => (row.content ?? []).map((cell) => (cell.content ?? []).map((child) => block(child)).join('<br>').replace(/\n/g, '<br>').replace(/\|/g, '\\|')))
        const width = Math.max(...rows.map((row) => row.length))
        const line = (cells: string[]): string => `${indent}| ${[...cells, ...Array(width - cells.length).fill('')].join(' | ')} |`
        return [line(rows[0] ?? []), line(Array(width).fill('---')), ...rows.slice(1).map(line)].join('\n')
      }
      case 'bulletList':
      case 'orderedList':
      case 'taskList':
        return kids.map((item, n) => {
          const mark = node.type === 'orderedList' ? `${n + 1}.` : node.type === 'taskList' ? `- [${item.attrs?.checked ? 'x' : ' '}]` : '-'
          const [first, ...rest] = item.content ?? []
          // An item that starts with something other than words, a rule say, keeps it: "- ---".
          const lead = !first ? '' : first.type === 'paragraph' ? inline(first.content) + named(first) : block(first).trim()
          return [`${indent}${mark} ${lead}`, ...rest.map((child) => block(child, indent + '  '))].join('\n')
        }).join('\n')
      default: return kids.length ? kids.map((child) => block(child, indent)).join('\n\n') : inline([node])
    }
  }
  // A margin note goes out on the line it stands beside (blocks.ts): none of these copies carried it (16 Dec).
  return loose(block(withMarginNotes(value as Doc) as Doc).trim()) + '\n'
}


// --- settings and the privacy gate ----------------------------------------

/**
 * A folder of the developer's own, used only while Haligtree is run from its
 * source: an installed app starts with none. Named, never looked at here: a
 * check that it exists would reach into Downloads or Documents on launch and
 * ask macOS for leave. A folder that is not there reads as empty. Never
 * carried into another book (devOnly, settings()).
 */
function devFolder(path: string): string {
  return ownData() ? join(homedir(), path) : ''
}
/** The settings whose default is one of the developer's own folders. */
const DEV_KEYS = ['sceneryFolders', 'coversFolder', 'celebrationsFolder'] as const

/**
 * The developer's own Haligtree: run from source, on the usual data folder. A
 * fresh or test folder (HALIGTREE_USER_DATA) and the sandbox start like a
 * stranger's copy, so a demo recorded from source shows none of their files.
 */
const ownData = (): boolean => !app.isPackaged && !process.env.HALIGTREE_USER_DATA && !process.argv.includes('--sandbox')

/** The files picked for each kind of moment, one of which plays at random. */
type Picks = Partial<Record<MomentKind, string[]>>
/** A GIF from Giphy pinned for a moment: enough to download it again and show it. */
export type Pin = { id: string; title: string; mp4: string; still: string; width: number; height: number }
type Pins = Partial<Record<MomentKind, Pin>>
/** Saved pins, each one whole, or passed over. */
const asPins = (saved: unknown): Pins =>
  saved && typeof saved === 'object'
    ? Object.fromEntries(Object.entries(saved).filter(([, pin]) => pin && typeof pin === 'object' && typeof (pin as Pin).id === 'string' && typeof (pin as Pin).mp4 === 'string'))
    : {}

/** Saved picks as lists: a single path, as the one-file-per-kind version saved them, reads as a list of one. */
const asLists = (saved: unknown): Picks =>
  saved && typeof saved === 'object'
    ? Object.fromEntries(Object.entries(saved).map(([kind, files]) => [kind, (Array.isArray(files) ? files : [files]).filter((file) => typeof file === 'string')]))
    : {}

/**
 * The developer's own files for each moment, under the same rule as
 * devFolder: named in dev-picks.json at the top of the source (kept out of
 * git), as paths under the home folder for each kind of moment.
 */
function devPicks(): Picks {
  if (!ownData()) return {}
  let files: unknown = {}
  try {
    files = JSON.parse(readFileSync(join(app.getAppPath(), 'dev-picks.json'), 'utf8'))
  } catch {
    // No file of picks: the folder alone.
  }
  return Object.fromEntries(Object.entries(asLists(files)).map(([kind, list]) => [kind, list!.map(devFolder).filter(Boolean)]).filter(([, list]) => list.length))
}
const DEV_PICKS = devPicks()

/**
 * While run from source, the developer's files fill each kind with nothing
 * saved, or with only the first of them (the one file the one-per-kind
 * version saved). Anything chosen in Settings is kept, an emptied kind too.
 */
function withDevPicks(saved: Picks): Picks {
  const out = { ...saved }
  for (const [kind, list] of Object.entries(DEV_PICKS) as [MomentKind, string[]][]) {
    const mine = out[kind]
    if (!mine || (mine.length === 1 && mine[0] === list[0])) out[kind] = list
  }
  return out
}

/** A focus session, on a task or bare (kind 'focus'), as SQL on the sessions table. */
const FOCUSED = "(task_id != '' or kind = 'focus')"

/**
 * The settings and their defaults. The plan budgeted five; the argument for
 * the rest is that you asked for them, and each is one value read in one place.
 */
const DEFAULTS = {
  // Pages sit in a centred column, as Notion lays them out, unless this is on.
  fullWidth: false,
  // The small sounds on complete, promote and grade.
  sounds: true,
  // Other apps on this Mac may read this book. Off until it is switched on. Private notes are never read.
  mcp: false,
  // A light tap on a Force Touch trackpad as a value steps or a page comes into place.
  haptics: true,
  // How loud they are, from silent to full.
  volume: 1,
  // The digest's music, its own switch (the speaker in the digest's foot, and Settings › Sound): the app's Sounds and
  // Volume leave it alone.
  wrapMusic: true,
  // Where the session timer sits: in the Mac's notch (where the Mac has one), at the top of the strip at the screen's
  // edge, or floating free where it is put. Dragged there, or switched in its own right-click menu.
  pillSits: 'notch' as TimerWhere,
  // What the timer's time is drawn as: a ring of ticks, or your own progress bar bent into one. Not chosen yet, it is your
  // own bar, and the ring while that is still the plain line.
  timerMark: null as null | 'ring' | 'bar',
  // A clock ticking while a focus session runs (never in a break), and how
  // loud, under the Volume above. On to start; anyone who turned it off keeps
  // their own saved choice. Off, its last ten seconds are silent too.
  sessionTick: true,
  /** Under a cinematic session sound, the made clock ticks quietly too. */
  sessionTickUnder: false,
  sessionTickVolume: 0.5,
  // Which tick, from the recordings in Settings.
  sessionTickSound: 'wall' as 'made' | 'wall' | 'pulse' | 'heartbeat' | 'tense-loop' | 'approaching' | 'braam' | 'ominous' | 'drone' | 'grandfather',
  // A soundscape while you write on today's page or in the quiet room, off at first.
  writingSound: 'off' as 'off' | 'shore' | 'rain' | 'hearth',
  // Things ease in and out rather than appearing at once.
  motion: true,
  // Raycast's way, on to start: the box puts itself away when you click into another app, so a new
  // user who does not know Esc or the key is never left with a window that will not go (it has no
  // traffic lights). Off, it stays up beside what you are reading until Esc or the key.
  boxAutoHide: true,
  // Which apps and pages notes came from, counted in Settings. Off until asked. A private window is never in it.
  captureApps: false,
  // The words you had picked in the app in front as quick capture came up, kept on the note. Off until asked, it needs the
  // Mac's Accessibility permission, and a private browser window is never read.
  captureSelection: false,
  // Where "Book as a folder" keeps this book when chosen with "Change…" (null: ~/Documents/Haligtree/<book>).
  bookFolderAt: null as string | null,
  // Left for another app and not closing itself (boxAutoHide off), the box dims to half; off, it stays at full strength.
  boxDim: false,
  // Quick capture's buttons out of sight until pointed at (⌥⌘,). Off to start, so nobody is left looking for them.
  boxHideButtons: false,
  // Quick capture opens as one line (a pill) and grows only once there is more to show. Off to start.
  boxOneLine: false,
  // The Dock's icon: the leaves in bronze or gold.
  appIcon: 'bronze' as 'bronze' | 'gold',
  // The one number on the Dock icon (Mac only: the Dock is Apple's, and Linux has no such badge): the cards due now, or
  // the tasks due today, or none. Cards to start, as the owner said (8 Dec, "cards or tasks").
  dockBadge: 'cards' as 'cards' | 'tasks' | 'off',
  // A private note's page opens only after Touch ID (or the Mac's password) (main/private-lock.ts). Mac only. Off to
  // start: a fingerprint box nobody asked for would greet a first-time person, and turning it off asks it first.
  privateLock: false,
  // A single word's meaning, faint under it in quick capture, from the Mac's
  // own Dictionary: whenever the box holds one word, only once Word is picked,
  // or never. On to start: it is local and instant, takes no room, and is
  // kept only when taken with Tab.
  wordMeanings: 'one-word' as 'one-word' | 'word-kind' | 'off',
  // Where it turns up when summoned: where you left it, or always the top
  // middle or the middle of the screen. And on which screen: the one the
  // pointer is on, or the one it was last on.
  boxPlace: 'last' as 'last' | 'top' | 'centre',
  boxScreen: 'pointer' as 'pointer' | 'same',
  // What the empty box says: a tip a time it opens, typed in (box-tips.tsx), or its one quiet line.
  boxHint: 'tips' as 'tips' | 'quiet',
  // Which of the nine packs they play through.
  soundPack: 'soft' as string,
  // The share of prompt opens that show a hint.
  hintRate: 0.1,
  // What comes back and how often, kind by kind (come-back.ts): a switch and Rarely, Sometimes or Often for each.
  // Only what was changed is kept; the rest reads BACK_START.
  comeBack: {} as BackDials,
  retention: 0.9,
  newPerDay: 10,
  // No limit on reviews: a capped review waits past its day and fades. Fewer
  // new cards is the lever; 0 here means no limit.
  reviewsPerDay: 0,
  // Weekdays (0 Sunday to 6 Saturday) kept lighter: cards due then move to a nearby day when they can.
  lighterDays: [] as number[],
  // Anki's four out of the box (Again, Hard, Good, Easy), as every video a beginner learns from shows; or two (Forgot, Got it).
  grades: 4 as 2 | 4,
  // A card made while reading (C, Snip, Make your marked cards, Ask another way, Paste cards) is a study card,
  // in Review only; 'gem' keeps it as a gem as well, back in Gems, the Feed, Home and hints.
  readCards: 'study' as 'study' | 'gem',
  quietStart: '22:00',
  quietEnd: '07:00',
  safeMode: false,
  // The plan's fifth setting: how a task with a time tells you it is time.
  // Pull: it rises in Today. Quiet: the menu bar counts it. Alerts: a system
  // notification over your work, useful for "leave now", corrosive by default.
  notify: 'quiet' as 'pull' | 'quiet' | 'alerts',
  // Notes: a line ending in = shows its answer; the first line rides in the
  // top bar once scrolled away; the font notes are written in, and its size.
  calc: true,
  // A note's video pauses while you type in the note, and the line gets the time.
  typePause: true,
  topTitle: true,
  // Misspelt words underlined as you write, in the languages picked; none
  // picked means the Mac's own.
  spellcheck: false,
  spellLanguages: [] as string[],
  // Notes and the app in the Mac's own font, under headings in Fraunces (headingFont), unless another is chosen.
  noteFont: 'system' as string,
  // Headings in a font of their own, the way Dia sets a serif over plain text; 'same' follows the text.
  headingFont: 'default' as string,
  // The pen's hand for whole lines of your words (Wrapped's lines, a note's thoughts): caveat, dancing, kalam, patrick, nanum or aurore.
  handFont: 'caveat' as 'caveat' | 'dancing' | 'kalam' | 'patrick' | 'nanum' | 'aurore',
  // The rail beside a note: standing open where there is room, or the line alone until pointed at; and whether its
  // head says how long is left (the owner, 9 Dec, from a note's "…" menu).
  tocOpen: 'stay' as 'stay' | 'hover',
  tocMinutes: true,
  // The paper a page is written on, as a notebook's: plain, dotted or squared.
  paper: 'plain' as 'plain' | 'dots' | 'grid',
  // How wide a picture shows in a note when it was given no size of its own (its menu gives one).
  pictureSize: 'full' as 'full' | 'medium' | 'small',
  // Where a note's Properties sit: 'above' the text, under the title, or 'beside' the page, in its right margin
  // (above the text all the same when the window has no room for it).
  propsPlace: 'above' as 'above' | 'beside',
  // The selection bar's buttons with their words beside their icons; off, icons only, the tooltips saying what each does.
  barWords: false,
  // The selection bar's buttons switched off (bar-choice.tsx), by name; still in the bar's "…".
  selectionBarHidden: [] as string[],
  // The selection bar's buttons in your own order, by name (bar-choice.tsx); empty is the usual order.
  selectionBarOrder: [] as string[],
  // "What Haligtree can do" kept at the top of Pinned for a newcomer, until they unpin it.
  powersPinned: true,
  // A picture's caption rides beside the pointer while it is on the picture.
  captionFollows: true,
  // "Blur private notes": private words blurred in lists until pointed at. The dims and the word fade are their own.
  blur: true,
  // How big the whole app is, in percent (⌘+ and ⌘−). Small, medium or large
  // were the old sizes; they are read as 95, 100 and 110.
  interfaceSize: 100 as number | 'small' | 'medium' | 'large',
  textSize: 1,
  // Once a week, on this day (0 is Sunday), the box suggests walking the
  // inbox through its exits.
  weeklyReview: true,
  weeklyDay: 4,
  // Once a day the box offers a few minutes' tidy of the last days' captures:
  // tags and formatting only, nothing decided.
  dailyTidy: true,
  // A tag with an exam date says so in the box when its cards fall behind.
  examNudges: true,
  // A Mac notification at this time ("09:00") when cards are due; null is off.
  reviewReminder: null as string | null,
  // How long a new card lasts after each first grade, fitted to your own reviews (Settings, Fit to my memory); null is the defaults.
  fsrsFirst: null as number[] | null,
  // Hints can be memories: this day last year, things from one source.
  memories: true,
  // Tasks and notes hidden until a later day show in the lists anyway.
  showSnoozed: false,
  // A new task lands at the top of its part in your own order (the user, 26 Nov: "feels more natural if new ones go
  // to the top"); off, at the bottom.
  newTasksTop: true,
  // A note's first picture, small, at the end of its row in every list.
  thumbnails: true,
  // Scenery: pictures from your own folders at the quiet moments, in every
  // place, following the hour. Where they come from, how far they are dimmed,
  // and a number "Show another" turns over.
  scenery: true,
  sceneryFolders: [devFolder('Documents/img/Elden Ring Environments')].filter(Boolean) as string[],
  sceneryDim: 0.5,
  sceneryShuffle: 0,
  // Covers: soft grainy pictures from one folder, behind whatever has no
  // picture of its own (a tag, a text-only note), each thing always the same
  // one. Empty is none: the plain colour tiles.
  coversFolder: devFolder('Documents/img/gradients'),
  // A note's own cover: one of the painted landscapes bundled with the app (each tile torn along a side), 'paper': the
  // paper drawings, or 'gradients': the bundled gradients, or the Covers folder's when one is set.
  coverStyle: 'painted' as 'painted' | 'paper' | 'gradients',
  // Every cover's tile torn round its edge, in turns, whichever covers are chosen; off, square tiles.
  coverTorn: true,
  // Folders with no colour of their own: the theme's colour, or the Mac's neutral blue (the owner, 16 Dec: "we should be
  // able to tint the folders (default folders) to the theme", "lets keep the neutral look as an option").
  folderTint: 'theme' as 'theme' | 'neutral',
  // Review's finish: satin metal, or paper (the card stock of "Add many at once") on every deck, panel and card.
  // Celebrations: a card on the rare milestones, playing something from this
  // folder (a GIF, a picture, a short clip). Empty is none: a grainy cover.
  celebrate: true,
  celebrationsFolder: devFolder('Downloads/memes'),
  // Files of its own for each kind of milestone, one played at random in
  // place of one from the folder. A file no longer there is passed over.
  celebrationPicks: DEV_PICKS,
  // Read back only: the picks chosen in Settings, without the developer's own (see settings()).
  ownPicks: {} as Picks,
  // Read back only: the settings still on the developer's own folders (devFolder), never to be carried.
  devOnly: [] as string[],
  // A goal reached, and a checkpoint of one: confetti over the screen, a card, or nothing (celebrate.ts cheerSoon).
  goalCheer: 'confetti' as 'confetti' | 'card' | 'none',
  checkpointCheer: 'card' as 'confetti' | 'card' | 'none',
  // The hours a week you have for your goals, said by you on their Year; 0 until you do.
  goalHours: 0,
  // What each kind of celebration plays: Haligtree's drawing, your file or Giphy
  // (moment-source.ts). Never chosen, Giphy; a task done, just its tick.
  celebrationSources: {} as Partial<Record<MomentKind, MomentSource>>,
  // Giphy: a random GIF for these words when a moment has none pinned, found
  // with Haligtree's key or your own, and the ones you starred to see more often.
  // Your key is kept here, in your settings, and nowhere else.
  giphyKey: '',
  giphyWords: 'ed edd n eddy celebrate',
  giphyStars: [] as string[],
  // The sticker shelf: pictures kept to stick on notes again (“/sticker”, extensions/stickers.tsx), newest first, each a
  // picture kept in the book.
  stickerShelf: [] as string[],
  // One GIF from Giphy pinned for a kind of moment, kept downloaded so it plays offline too (giphy.ts).
  giphyPins: {} as Pins,
  // Goals at the top of Home and of today's Journal page. Off until asked for (the user, 12 Nov: "showing goals on
  // home should be opt in and i should be able to pick"); then the nearest two, or only the ones
  // chosen, in the order they were put (goalsChosen, their ids).
  goalsOnHome: 'off' as 'off' | 'nearest' | 'chosen',
  goalsChosen: [] as string[],
  // ⌘K asks these sites as you type, under your own results: off until chosen, since every word typed in ⌘K then goes
  // to them. Only sites whose terms let a paid app do that (lib/free-sites.ts `asYouType`), ticked in Settings.
  lookAsYouSearch: false,
  lookSources: ['wikipedia', 'wiktionary'] as string[],
  // Private notes and gems in the Feed's Notes, each with its lock mark: off to start, private ones stay out of what comes back.
  feedPrivate: false,
  // Home's month calendar marks the days you opened Haligtree; off until chosen.
  monthOpened: false,
  // The same calendar's other mark: how many things you captured each day, and the days with none.
  monthCaptures: false,
  // A goal with no log for a week says so in the box, more plainly as it goes on.
  goalNudges: true,
  // One thing you kept, back in the screen's corner the first time you open the Mac each day (daily-gem.ts).
  dailyGem: true,
  // Every bar that fills: the plain line (the Goals page's, to start), a
  // plain bar, a lightsaber, or a dinosaur running along it.
  progressBars: 'line' as 'line' | 'plain' | 'saber' | 'dino',
  // How many top tasks a day holds on Today, 1 to 5 (the owner, 9 Dec: "i might want a top 5 instead of 3").
  topTasks: 3,
  // Where a session's time shows: the timer on the desktop, a quiet footer under
  // the note being written in (the timer then stays away), or both.
  focusShows: 'bubble' as 'bubble' | 'note' | 'both',
  // The five-second rule: a session counts 5, 4, 3, 2, 1 with a tick before its clock starts.
  // On to start; anyone who turned it off keeps their own saved choice.
  countIn: true,
  // A voice note turned into words on this Mac as soon as it is kept, then named by them (main/transcribe.ts, long-names.ts).
  // On to start (the owner, 24 Dec); anyone who turned it off keeps their own saved choice.
  transcribeAsYouRecord: true,
  // The Journal's "Speak" keeps its recording after the words, as one quiet line (spoken-entry.tsx). Off to start: the words are what is kept.
  keepSpokenRecording: false,
  // Talk to type: hold a key in any text field and what you say is typed at the caret (main/dictation.ts).
  talkToType: true,
  // The key held (or tapped, with talkTaps) to talk: ⌥Space, or the right-hand ⌥ alone.
  talkKey: 'alt-space' as 'alt-space' | 'right-alt',
  // Tap the key once to start and again to stop, instead of holding it.
  talkTaps: false,
  // After a break runs out, the session before it starts again by itself, with no click. Off to start.
  autoNextRound: false,
  // The Mac going to sleep in a session: finished there, counted up to that
  // moment (the default, so a session left overnight is not nine hours of
  // focus), abandoned there, or left running on real time.
  sessionSleep: 'finish' as 'nothing' | 'abandon' | 'finish',
  // The focus timer and website blocking, as one: off, nothing of either shows
  // (no pill, no ⌘K commands, no "5m tea" in the box, no Home card). Off for a
  // new book; a book that has ever run a session or listed a site to block
  // keeps them on (settings() writes that down the first time it reads).
  focusTools: false,
  // Websites sent away while a focus round runs (site-block.ts): on, with none to start.
  siteBlock: true,
  // The sites blocked: "x.com", a collection ("@social"), or one taken out of it ("-reddit.com").
  blockSites: [] as string[],
  // Allow-only (site-hosts.ts, ONLY): in a session every site is blocked except these, such as Wikipedia and Google's
  // search page, so a search and its summaries still show. Off to start; the list is the two the owner named (7 Dec).
  blockOnly: false,
  allowSites: ['wikipedia.org', 'google.com'] as string[],
  // Work hours: the same blocking on its own through set days and hours, with no session started (site-hosts.ts, hoursEnd).
  blockHours: { on: false, days: [1, 2, 3, 4, 5], from: '09:00', to: '17:00' } as { on: boolean; days: number[]; from: string; to: string },
  // YouTube, Twitter (x.com) and LinkedIn blocked in every session whatever the list says
  // (site-hosts.ts, ALWAYS_BLOCKED). Off to start, on in the developer's own book.
  alwaysBlock: ownData(),
  // A span's wrap arrives on Home once it ends (the week on Sunday, a month in its first week, a year in January's first
  // fortnight) until it is seen; `wrapsSeen` holds the ones opened or put aside, newest last ("week:2026-11-23").
  wrapOffer: true,
  wrapsSeen: [] as string[],
  // A week's digest (and a month's) carries Hal AI's read of a week whose summary was never kept, set apart as Hal AI's,
  // with "Keep it" beside it (wrap-story.tsx DraftWeeks); only where Hal AI is on this Mac.
  digestDrafts: true,
  // Arc's Today tabs, for the Inbox: at the start of a day, a capture left
  // untouched this many days moves to Archived on its own (0: never).
  autoArchive: 30 as number,
  // Your Mac's calendar on Today and the week, read only; off until you ask for it.
  macCalendar: false,
  // Your notes in Spotlight (spotlight.ts): on, never private ones; off takes them all out.
  spotlight: true,
  // Apple Intelligence in Review and the reader (understand.ts): answers checked by meaning, hints, cards from a chapter.
  aiStudy: true,
  // Hal AI guesses a genre for each book with none of its own, kept apart and shown as its guess on the Books page (reading-genres.ts). On to start (the owner, 16 Dec: "turn it on by default"); Mac only.
  suggestGenres: true,
  // Hal AI's genre written as the book's own for one with none, marked as set by Hal AI, never over the person's (reading-genres.ts). Off until asked.
  genresForMe: false,
  // Long names made short by Apple Intelligence as each note or task is made, the long one kept (long-names.ts). Off until asked.
  nameLong: false,
  // A shorter name offered under a long note, from Hal AI (note-offers.tsx), on its own switch: “Notes first” turns the
  // other offers off, and the name went with them (the owner, 16 Dec: "what happend to the long name renamer suggestion").
  nameOffers: true,
  // Dates and times lit in notes as they are written, each saying the day it means (extensions/date-words.ts).
  datesLit: true,
  // Back after four hours or more locked or asleep: one line saying what came due (away.ts, back-line.ts).
  backLine: true,
  // Where your sun is reckoned for: a time zone city from zone.tab ('Europe/Lisbon'), or '' for this Mac's own (sun.ts).
  sunPlace: '',
  // One quiet offer under a note from your own book: a link, a note it repeats, its folder, a person (offers.ts).
  noteOffers: true,
  // The bar at a note's foot for a thought to come back to ("A thought for later…", thought-bar.tsx); a question's clue bar stays.
  thoughtBar: true,
  // When the working day ends, for Today's "4 h left today".
  dayEnd: '22:00',
  // About how long a working day is, in hours: a day's meetings and tasks are weighed against it.
  workHours: 8,
  /** Today's soft cap: the one big thing plus this many more (3 to 6). Past it Today says so, and never stops you. */
  todayCap: 3,
  /** Words to write each day, for Today's "120 of 500 words today" line that fills as you write; 0 for none. */
  writeTarget: 0,
  /** Today's "2 of 5 done", its hours planned and left, and the note past a short day: off until turned on in Settings. */
  dayHints: false,
  /** Carried over this many times, a task asks to be scheduled, dropped or put in Maybe. */
  carryAsk: 5,
  /** Away this many days, Haligtree opens with only capture and Today until the next start. */
  gapDays: 7,
  // Closing the day: offered once an evening, after this hour.
  closeDay: true,
  // Settings' theme tiles: pointing at one wears it for a moment. Off, so a pointer resting there as Settings opens changes nothing.
  themePreview: false,
  // The strip round the sidebar and the page is dark (near black in a dark theme), so the page stands out on it (main.css).
  darkFrame: true,
  // The sidebar's rows straight on the window's ground, the page the one raised sheet (the owner, 29 Nov); off, the
  // sidebar is a card of its own beside the page's.
  sidebarOnWindow: true,
  // The tabs not on show drawn as the open one's shape, their fill fading down into the bar (the owner, 1 Dec: pills
  // against the page looked amateur up close); off, each is a pill on the bar's middle line.
  tabsFade: true,
  // How dark that frame is, 0 to 100: a deep shade of the theme to all but black.
  frameDepth: 75,
  /** A fine grain on the dark frame, as a notebook's cover: on by default. */
  frameGrain: true,
  // How much of the day, week, month and year has gone, on Home: off until turned on in Settings.
  /** Each Journal day's mood, read by Hal AI on this Mac or set by you (main/day-moods.ts): on until turned off. */
  dayMood: true,
  /** The town each Journal entry was written in, asked of this Mac's own location (main/day-sky.ts): off until turned on. */
  journalPlace: false,
  /** Today's weather asked of MET Norway for your time zone's city, or the place when that is on (main/day-sky.ts): on from the start. */
  journalWeather: true,
  /** What the digest notices about you across your journal and tasks, counted on this Mac (main/about-you.ts): on until turned off. */
  aboutYou: true,
  // What the Week page shows, from its ⋯ (the owner, 6 Dec: "i dont want to keep the eye sore for people who did not want
  // it at all"). The week's subject board is off until asked for, except in a book that already filled one in (settings()).
  weekSubject: false,
  weekGoals: true,
  weekTasks: true,
  weekRead: true,
  homeTimeGone: false,
  // Home's "Start here" card: on until turned off (its right-click, or Settings).
  homeStartHere: true,
  closeDayAt: '18:00',
  // Tomorrow's first task, picked when the day was closed: it leads Today and the day brief that day.
  frog: null as { id: string; day: string } | null,
  // The menu bar's day, week, month and year as rows of dots instead of bars.
  tempusDots: false,
  // The book also kept as a real folder, ~/Documents/Haligtree/<book>/, as you write (book-folder.ts). Off until turned on.
  bookFolder: false,
  // How far back the Newest panel reaches, in days: changed only by its own − and + (Settings' slider was cut).
  recentDays: 8,
  // The questions you keep in view, shown small while you capture and tidy.
  pinnedQuestions: true,
  // Headings fold away what is under them, as a view: the note never changes.
  foldHeadings: true,
  // A note's lines numbered in its left margin, as Obsidian does.
  lineNumbers: true,
  // Those numbers counted out from the caret's line, as Vim's relativenumber: the caret's line keeps its own. Unset
  // (null), it follows Vim keys, on with them and off without, so no margin changed the day it came; set, it stays.
  relativeLineNumbers: null as boolean | null,
  // What the main window's sidebar lists (the same as places.tsx, SHAPE), the same in every book to start;
  // one switched off is not in it at all, still a G or ⌘K away.
  sidebarShown: SIDEBAR_SHAPE as string[],
  // The pages (feed, stats) whose goal was met and said once: real from then on, whatever the counts do.
  readyShown: [] as string[],
  // What "New" at the top of the main window and ⌘N there make: a blank page, or a capture in quick capture.
  newMakes: 'page' as 'page' | 'capture',
  // "New" floating at the main window's bottom right, as Notion's and Todoist's; off, ⌘N and ⌘K still make one.
  newButton: true,
  // What a new tab opens on, and the main window with no tabs left open: a section by its id, or 'new', a blank note.
  startPage: 'day',
  // The sidebar on the window's left, as in Finder, or its right.
  sidebarSide: 'left' as 'left' | 'right',
  // The sidebar's look (the welcome sets it too, place-homes.tsx LOOK_KEYS): 'haligtree', every place a row in the
  // sidebar, or 'notes', every place an icon in the ribbon and the sidebar given to Writing's tree under Favorites.
  sidebarLook: 'haligtree' as 'haligtree' | 'notes',
  // Notes first's Writing in the sidebar: 'tree', its folders and pages as a file tree, or 'list', Writing's own list
  // (pictures, ages, folders named, groups, Display, sort and filters), as Haligtree drew it before the tree (16 Dec).
  sidebarWritingView: 'tree' as 'tree' | 'list',
  // The sidebar's width dragged by its right edge, in px; 0 is its look's own (the owner, 16 Dec).
  sidebarWidth: 0,
  // A place moved by hand to the ribbon, the sidebar or the top, by its id; the rest follow the look. Picking a look clears it.
  placeHomes: {} as Record<string, 'ribbon' | 'sidebar' | 'top'>,
  // The ribbon's icons and the top's tabs in your own order, dragged; empty is the usual order.
  ribbonOrder: [] as string[],
  topOrder: [] as string[],
  // With the sidebar hidden, pointing at the window's edge slides it out over the page until you leave.
  sidebarPeek: true,
  // The numbers beside the sidebar's pages, folders and tags: all of them, and the pages switched off one by one.
  sidebarCounts: true,
  sidebarCountsOff: [] as string[],
  // Pinned and Recent switched off (places.tsx, SIDE_GROUPS): none to start, so every book shows both.
  sidebarGroupsOff: [] as string[],
  // The book's Passages folder (kept-things.ts `passagesFolder`, written there as it is made) and whether Writing shows
  // it: hidden to start, Writing's menu shows it (the owner, 19 Dec: "make it initially hidden").
  passagesFolder: null as string | null,
  showPassages: false,
  // The sidebar's sections under the places, top to bottom, as dragged by their headings.
  sideSections: ['library', 'look', 'pinned', 'recent', 'tags'] as string[],
  // The box's tabs, Recent among them: a note filed away as it was kept is found there (the owner, 7 Dec).
  boxTabs: ['inbox', 'today', 'review', 'kept', 'recent'] as string[],
  // The sidebar's places, the box's tabs and the pins (type:id) in your own order; empty is the usual one.
  sidebarOrder: [] as string[],
  // A sidebar page dragged into another block (Write, Do, or the rest: "rest"), by its id; one not here is in its own.
  sidebarGroups: {} as Record<string, string>,
  // Gems, Sources and Files went into Library once, out of whatever run they had been dragged to before it existed.
  libraryOnce: false,
  sidebarByUseOnce: false,
  // Writing's folders under its row in the sidebar (Writing's old name, `article`).
  sidebarFolders: { article: true } as Record<'article', boolean>,
  // Writing's and Gems' folders, and the tags, unfolded while their page is open and folded away once you leave it.
  boxTabsOrder: [] as string[],
  pinOrder: [] as string[],
  // The sidebar's tags in your own order, by name; the rest follow by how often they are used.
  tagOrder: [] as string[],
  // The tags the sidebar shows, as chosen (lib/side-tags.ts); null until first chosen.
  sideTags: null as string[] | null,
  // Sticky notes on the desktop: shown or all put away (⌃⌥⌘N).
  stickiesShown: true,
  // Which windows show in screen shares, recordings and screenshots: every one
  // to start, so a screenshot taken during the welcome has Haligtree in it. Hidden
  // (blank to a camera, still there for you) in Settings, all at once in ⌘K.
  inRecordings: { main: true, box: true, stickies: true, bubble: true } as Recordings,
  // A capture box and sticky notes are only any use if they are there after a restart.
  openAtLogin: true,
  // Read once only, by the move to inRecordings (App.tsx): sticky notes kept out while the rest showed.
  stickiesUnshared: true,
  // Stickies and goal cards out of sight while a call may be on (in-meeting.ts), back the moment it ends.
  stepAway: true,
  // And in quiet hours too, only if asked: off to start, quiet hours leave the stickies and goal cards as they are.
  quietDesk: false,
  // Keys you changed: { the keys it came with: yours, or null for none }.
  keys: {} as Record<string, string | null>
}
/**
 * Every setting as the windows read it (one type for both sides): the
 * defaults above, and the few saved only once chosen, with no row until then.
 */
export type Settings = typeof DEFAULTS & {
  /** A Journal page's own cover, by its page ("day:2026-11-25", a week's or a month's seed): one of the paintings (its
   *  scene id) or your own picture (a stored image URL), and how far down it is shown (0 to 100, the image's top to its
   *  bottom). Unset, the page wears the day's painting, picked for it (scenery.tsx). */
  pageCovers?: Record<string, { painting?: string; url?: string; y?: number; /** Its label, when the picture is a known painting (the sandbox's day cover); else it is “Your picture”. */ name?: string }>
  /** The Map's own settings (its gear): what it shows, its colours, its look and its layout. See map-look.ts. */
  mapLook?: Record<string, unknown>
  /** “I have N minutes”: the length last asked for. */
  fitMinutes?: number
  /** The last season closed (or skipped) in Close the week, as "2026-Q4". */
  seasonClosed?: string
  /** Narrow, Wide or Full; unset, it follows fullWidth (see widthOf in reading.ts). */
  pageWidth?: 'narrow' | 'wide' | 'full'
  /** How wide an article in the reader is: as wide as notes (the usual), or a book's narrow column. */
  readerWidth?: 'notes' | 'book'
  /** A face with no picture: a shape from Coolshapes with the initials over it, or the initials in a circle. */
  avatars?: 'shapes' | 'initials'
  /** Pages and notes glide when scrolled (Lenis); off, they move as the Mac moves them. On unless turned off. */
  smoothScroll?: boolean
  /** How citations are written (cite-style.ts): APA unless chosen, and in the text unless footnotes or endnotes are. */
  citeStyle?: 'apa' | 'mla' | 'chicago'
  citeMode?: 'in-text' | 'footnote' | 'endnote'
  /** A line about you, up to 160 letters, shown with your face. */
  bio?: string
  /** The person who is you (“This is me” on their page): they wear your photo everywhere a face is shown. Unset or '', no one. */
  me?: string
  /** The next marked days in the menu bar's menu, under the bars (read by milestones.ts). */
  milestonesInMenu?: boolean
  /** After `closeDayAt`, a “For tomorrow” box at the end of Today and Today's page. */
  tomorrowBox?: boolean
  /** The Calendar's second hour column: an IANA time zone ("America/New_York"); unset, none. */
  secondZone?: string
  /** The Calendar's layers switched off: "tasks", or "mac:<calendar name>" for one of your Mac's calendars. */
  calendarHidden?: string[]
  /** The reader card's draw (Settings): its title and colours follow from it; unset, from the book's name. */
  readerSeed?: number
}

/** Told when safe mode goes on or off, however it was flipped: the windows follow it. */
let safeModeTold: (on: boolean) => void = () => undefined
export const whenSafeMode = (tell: (on: boolean) => void): void => void (safeModeTold = tell)

/** Told of each in-app nudge (see nudge.ts): the card window shows it. */
/** Gives back whether the card could be shown (not with the screen locked): if not, the Mac's notification goes instead. */
let nudgeTold: (nudge: Nudge) => boolean = () => false
export const whenNudge = (tell: (nudge: Nudge) => boolean): void => void (nudgeTold = tell)

/** Told when a goal is made, moved, settled or taken back, or set to show or not: the goals on the desktop follow. */
let goalsTold: () => void = () => undefined
export const whenGoals = (tell: () => void): void => void (goalsTold = tell)
/** The goal cards read the goals again now: one went to the Bin, the archive, or back. */
export const tellGoals = (): void => goalsTold()
/**
 * One goal's “Goal on screen”: 'always', 'sometimes' or 'off'; null, never asked, is off. From its page
 * (goal:beacon:set), and from its card on the desktop: taken down by hand, its goal's goes to off (index.ts
 * takeDownSticky), and “Put it back” makes it what it was.
 */
export function setGoalBeacon(id: string, mode: 'always' | 'sometimes' | 'off' | null): boolean {
  const done = database().prepare("update nuggets set goal_beacon = ? where id = ? and tier = 'goal'").run(['always', 'sometimes', 'off'].includes(mode ?? '') ? mode : null, id).changes > 0
  goalsTold()
  return done
}
export const tempusDots = (): boolean => settings().tempusDots === true

/** The kinds of window that show in screen recordings, or not, each on its own. */
export type Recordings = { main: boolean; box: boolean; stickies: boolean; bubble: boolean }
let iconTold: () => void = () => undefined
export const whenIcon = (tell: () => void): void => void (iconTold = tell)
let recordingsTold: () => void = () => undefined
export const whenRecordings = (tell: () => void): void => void (recordingsTold = tell)
/** Which windows show in screen recordings; one never chosen shows. */
export const recordingPrefs = (): Recordings => {
  const saved = (settings().inRecordings ?? {}) as Partial<Recordings>
  return { main: saved.main !== false, box: saved.box !== false, stickies: saved.stickies !== false, bubble: saved.bubble !== false }
}
let focusShowsTold: () => void = () => undefined
export const whenFocusShows = (tell: () => void): void => void (focusShowsTold = tell)
/** Whether the floating bubble shows during a session, or only the note's footer does. */
export const focusBubbleShown = (): boolean => settings().focusShows !== 'note'
/** The city your sun is reckoned for ('' for this Mac's time zone): sun.ts. */
export const sunPlace = (): string => settings().sunPlace ?? ''
/** What a session does when the Mac sleeps in it (Settings, “When the Mac sleeps”). */
export const sleepChoice = (): Settings['sessionSleep'] => settings().sessionSleep
/** The focus timer and website blocking on (Settings, Tasks): off, nothing of either is offered. */
export const spotlightOn = (): boolean => settings().spotlight !== false
export const aiStudyOn = (): boolean => settings().aiStudy !== false
export const nameLongOn = (): boolean => settings().nameLong === true
/** Settings' “Suggest a genre for books” (reading-genres.ts): Hal AI's guess shown beside a book with no genre. */
export const suggestGenresOn = (): boolean => settings().suggestGenres !== false
/** Settings' “Set the genre for me” (reading-genres.ts): Hal AI's genre written as the book's own where it has none. */
export const genresForMeOn = (): boolean => settings().genresForMe === true
export const focusToolsOn = (): boolean => settings().focusTools === true
/** Quick capture keeps the words you had picked in the app in front (Settings, “Keep the words you had picked”). */
export const pickedOn = (): boolean => settings().captureSelection === true
/** Whether websites are blocked in a focus round, and which (Settings, “Blocking websites”). */
export const blockPrefs = (): Pick<Settings, 'siteBlock' | 'blockSites' | 'blockHours'> => {
  const { siteBlock, blockSites, alwaysBlock, focusTools, blockOnly, allowSites, blockHours } = settings()
  // Allow-only: the list is the sites let through, marked so that everything else is blocked (site-hosts.ts, blockedSite).
  const sites = blockOnly ? onlyList(allowSites) : alwaysBlock ? withAlways(blockSites) : blockSites
  return { siteBlock: siteBlock && focusTools, blockSites: sites, blockHours }
}

/** Told when the stickies are shown or put away, or kept in or out of screen shares. */
let stickiesTold: () => void = () => undefined
export const whenStickies = (tell: () => void): void => void (stickiesTold = tell)
/** Open at login, as the setting says. Only the installed app: in development it would register Electron itself. */
export function atLogin(): void {
  // Never from the sandbox: its settings are practice, and the login item is your Mac's.
  if (SANDBOX) return
  if (process.platform === 'darwin' && app.isPackaged) app.setLoginItemSettings({ openAtLogin: settings().openAtLogin !== false })
}
export const stickyPrefs = (): { shown: boolean } => ({ shown: settings().stickiesShown })
/**
 * Whether every sticky was tucked at the screen's edge before each card had a pill of its own: read once as the
 * stickies are read back, so a desk left tucked comes back as pills. The user's desk, not a setting.
 */
export const wasTucked = (): boolean => {
  const row = database().prepare("select value from settings where key = 'stickiesTucked'").get() as { value: string } | undefined
  return !!row && row.value !== '"off"'
}
/** Every sticky shown or put away at once; they keep their places. */
export function showStickies(on = !settings().stickiesShown): boolean {
  database().prepare("insert or replace into settings (key, value) values ('stickiesShown', ?)").run(JSON.stringify(on))
  stickiesTold()
  changed()
  return on
}

/** Told when the keys change, so the two that work from anywhere are taken again. */
let keysTold: (keys: Settings['keys']) => void = () => undefined
export const whenKeys = (tell: (keys: Settings['keys']) => void): Settings['keys'] => ((keysTold = tell), settings().keys)

/**
 * The spellchecker on or off, in the languages picked. Only those this build
 * knows are passed on; the Mac ignores the list and picks its own languages
 * as you type, so there the picks only matter on another system.
 */
function spelling(): void {
  session.defaultSession.setSpellCheckerEnabled(settings().spellcheck)
  const picked = spellingLanguages()
  if (picked.length) session.defaultSession.setSpellCheckerLanguages(picked)
}
/** The languages picked, or with none picked the system's, each as this build names it ("en" for "en-ZA"). */
function spellingLanguages(): string[] {
  const known = new Set(session.defaultSession.availableSpellCheckerLanguages)
  const picked = settings().spellLanguages
  const mac = app.getPreferredSystemLanguages().map((one) => (known.has(one) ? one : one.split('-')[0]))
  return [...new Set(picked.length ? picked : mac)].filter((one) => known.has(one))
}

/** Whether milestones are celebrated, from which folder, and the files picked for each kind. */
export const celebrationPrefs = (): { on: boolean; folder: string; picks: Picks; pins: Pins; sources: Settings['celebrationSources']; goalCheer: Settings['goalCheer']; checkpointCheer: Settings['checkpointCheer']; giphyKey: string; giphyWords: string; giphyStars: string[] } => {
  const now = settings()
  return {
    on: now.celebrate !== false, goalCheer: now.goalCheer, checkpointCheer: now.checkpointCheer, folder: now.celebrationsFolder || '', picks: now.celebrationPicks ?? {}, pins: asPins(now.giphyPins),
    sources: now.celebrationSources && typeof now.celebrationSources === 'object' ? now.celebrationSources : {}, giphyKey: typeof now.giphyKey === 'string' ? now.giphyKey : '',
    giphyWords: typeof now.giphyWords === 'string' ? now.giphyWords : '', giphyStars: Array.isArray(now.giphyStars) ? now.giphyStars : []
  }
}

/** The Motion setting, for the window's own arrival. */
export const motionOn = (): boolean => settings().motion
/** The daily gem comes up (Settings, “A gem a day”). */
export const dailyGemOn = (): boolean => settings().dailyGem !== false
/** The app's small sounds, and the welcome's music, are on. */
export const soundsOn = (): boolean => settings().sounds !== false
export const appIcon = (): 'bronze' | 'gold' => settings().appIcon
/** What the Dock icon's number counts: cards due now, tasks due today, or nothing. */
export const dockBadgeIs = (): 'cards' | 'tasks' | 'off' => settings().dockBadge
/** Private notes open only after Touch ID (main/private-lock.ts). */
export const privateLockOn = (): boolean => settings().privateLock === true
/** Where the session timer was last put (index.ts timerPlace says where it can sit now). */
export const pillSits = (): TimerWhere => settings().pillSits
/** Whether anything is being timed in this book: only then can the timer be carried somewhere else (never what it asks once it is over). */
export const timerRuns = (): boolean => !!database().prepare('select 1 from sessions where ended_at is null limit 1').get()
/** Put down somewhere by the hand: kept, as the setting is. */
export const putPill = (where: TimerWhere): void => quietly(() => void database().prepare('insert or replace into settings (key, value) values (?, ?)').run('pillSits', JSON.stringify(where)))
/** Whether the box puts itself away when it loses the focus. */
export const boxAutoHide = (): boolean => settings().boxAutoHide !== false
/** Quick capture opens as one line: no side panel, and as short as the line. */
export const boxOneLine = (): boolean => settings().boxOneLine === true
/** Where the box goes: see boxPlace and boxScreen above. */
export const boxPlacement = (): { place: 'last' | 'top' | 'centre'; screen: 'pointer' | 'same' } => {
  const now = settings()
  return { place: now.boxPlace ?? 'last', screen: now.boxScreen ?? 'pointer' }
}

/**
 * A book never asked about the focus timer: on if it was ever used here (a
 * session run, a site listed to block) or it is the sandbox, written down so
 * the answer stays.
 */
function focusToolsUsed(blockSites: unknown): boolean {
  // The sandbox is a peek at everything, the timer too.
  let used = SANDBOX || (Array.isArray(blockSites) && blockSites.length > 0)
  try {
    used ||= !!database().prepare('select 1 from sessions limit 1').get()
  } catch {
    // No sessions table yet: a new book.
  }
  database().prepare("insert or replace into settings (key, value) values ('focusTools', ?)").run(JSON.stringify(used))
  return used
}

/**
 * A book never asked about the week's subject board (it moved behind the Week page's ⋯, 6 Dec): on if any week's board
 * already holds a picture, a name or lines, so nobody's board goes quietly out of sight; written down so the answer stays.
 */
function weekSubjectUsed(): boolean {
  let used = false
  try {
    used = !!database().prepare(`select 1 from period_pages where period like 'week:%' and json_valid(fields)
      and (json_extract(fields, '$.atlas') like '%"picture"%' or json_extract(fields, '$.atlas') like '%"name"%' or json_extract(fields, '$.atlas') like '%"words"%') limit 1`).get()
  } catch {
    // No week pages yet: a new book.
  }
  database().prepare("insert or replace into settings (key, value) values ('weekSubject', ?)").run(JSON.stringify(used))
  return used
}

/** Back after a long gap (`return:quiet`), set once the book is open. */
let quietNow: () => boolean = () => false
/**
 * What the main window opens on, handed to it as it is made (index.ts makeHome): the page chosen in Settings and the
 * sidebar it is picked from, and whether this start is a return after a long gap (then Today). Read only once the book
 * is open; null before. The window drew the Day page under a tab already named "Home" until its settings came back.
 */
export const startLook = (): { startPage: string; sidebarShown: string[]; sidebarOrder: string[]; quiet: boolean } | null => {
  try {
    const { startPage, sidebarShown, sidebarOrder } = settings()
    return { startPage, sidebarShown, sidebarOrder, quiet: quietNow() }
  } catch {
    return null
  }
}
/**
 * As they were last read, until anything at all is written: they are asked for by every timer, gate and list, dozens of
 * times a second, and each asking read and parsed the whole table, one row of it 86 KB (the notes' words kept for an
 * Undo): a quarter of what held main on the owner's book (23 Dec).
 */
let settled: { of: ReturnType<typeof database>; writes: number; all: Settings } | null = null
function settings(): Settings {
  // In the middle of a write that may yet be taken back whole, they are read as they stand and not kept.
  if (database().isTransaction) return readSettings()
  if (settled?.of !== database() || settled.writes !== writes()) {
    const all = readSettings()
    // Counted after: reading them the first time writes down what was never asked.
    settled = { of: database(), writes: writes(), all }
  }
  return { ...settled.all }
}
function readSettings(): Settings {
  const rows = database().prepare('select key, value from settings').all() as { key: string; value: string }[]
  // A row that no longer reads (a damaged file) falls back to its default,
  // rather than every window failing to start.
  const read = (value: string): unknown => {
    try {
      return JSON.parse(value)
    } catch {
      return undefined
    }
  }
  const all: Settings = { ...DEFAULTS, ...Object.fromEntries(rows.map((row) => [row.key, read(row.value)]).filter(([, value]) => value !== undefined)) }
  if (!rows.some((row) => row.key === 'focusTools')) all.focusTools = focusToolsUsed(all.blockSites)
  if (!rows.some((row) => row.key === 'weekSubject')) all.weekSubject = weekSubjectUsed()
  // ownPicks: only what was chosen in Settings, without the developer's own files,
  // for the sandbox to carry (it is someone else's book, not the developer's).
  const chosen = rows.find((row) => row.key === 'celebrationPicks')
  all.appIcon = all.appIcon === 'gold' ? 'gold' : 'bronze'
  const devOnly = ownData() ? DEV_KEYS.filter((key) => !rows.some((row) => row.key === key)) : []
  return { ...all, celebrationPicks: withDevPicks(asLists(all.celebrationPicks)), ownPicks: asLists(chosen ? read(chosen.value) : {}), devOnly }
}

/**
 * What may surface unasked right now. Safe mode is a blackout on everything
 * the app volunteers; quiet hours, and a meeting, keep private items back
 * (a meeting takes the stickies and goal cards away too, and quiet hours where Settings says so: index.ts, applyDesk). Search, lists
 * and a review you opened are never gated: you can hide what the app offers,
 * never what you asked for.
 */
/** Whether the Feed's Notes takes pages too, beside gems and notes (Settings, or the switch on the Feed itself). */
export const feedTakesPages = (): boolean => backOf(settings().comeBack, 'pages').on
/** What comes back and how often, kind by kind (Settings' "What comes back"). */
export const comeBackDials = (): BackDials => settings().comeBack ?? {}
/** Whether the Feed's Notes takes private ones too (Settings, or the switch on the Feed itself); never while quiet hours or safe mode hold private things back. */
/** How many old captures are offered at a time: the captures' dial in "What comes back" (Settings). */
const rotAtOnce = (): number => (backOf(settings().comeBack, 'captures').on ? ROT_AT_ONCE[backOf(settings().comeBack, 'captures').level] : 0)
export const feedTakesPrivate = (): boolean => settings().feedPrivate === true && !gate().hidePrivate

/**
 * `hidePrivate`: quiet hours by the clock (and safe mode), as it always was. What you set for a time yourself, a
 *   task's alert and an event's or a task's reminder, waits for these alone.
 * `meeting`: a call may be on (in-meeting.ts, Settings' “Step away in meetings”).
 * `held`: either of the two. What Haligtree volunteers on its own waits in both: hints, old captures and questions
 *   coming back, memories, offers, the review reminder, the Sunday digest, a goal card's moments, private names in
 *   the menu bar. A reminder never waits for a meeting: the one to join the next call is needed most during the call
 *   before it.
 * `quiet`: quiet hours by the clock alone.
 * `away`: why the stickies and goal cards would be off the desktop now (index.ts, applyDesk): a meeting, or quiet
 *   hours where Settings' “Sticky notes and goal cards step away too” is on; null when neither.
 */
export function gate(): { blackout: boolean; hidePrivate: boolean; meeting: boolean; held: boolean; quiet: boolean; away: 'meeting' | 'quiet' | null } {
  // Handed off to another book or the sandbox: nothing of this one surfaces any more.
  if (handedOff()) return { blackout: true, hidePrivate: true, meeting: false, held: true, quiet: false, away: null }
  const { safeMode, quietStart, quietEnd, stepAway, quietDesk } = settings()
  const meeting = inMeeting(meetingSignals(), stepAway !== false)
  const time = new Date().toTimeString().slice(0, 5)
  const quiet =
    quietStart <= quietEnd ? time >= quietStart && time < quietEnd : time >= quietStart || time < quietEnd
  const away = awayWhy(meeting, quiet, quietDesk === true)
  if (safeMode) return { blackout: true, hidePrivate: true, meeting, held: true, quiet, away }
  return { blackout: false, hidePrivate: quiet, meeting, held: quiet || meeting, quiet, away }
}
/** Told when “Step away in meetings” is switched: the desk follows at once. */
let stepAwayTold: () => void = () => undefined
export const whenStepAway = (tell: () => void): void => void (stepAwayTold = tell)
/** What “Step away in meetings” sees now, for its row in Settings. */
export const meetingSeen = (): string => seenSaid(meetingSignals())
/** What the row under “Quiet hours” says now: whether it is quiet hours, and where the stickies are (`hidden`: off the desktop this moment). */
export const quietSeen = (hidden: boolean): string => quietSaid(gate().quiet, settings().quietDesk === true, hidden)
// An untriaged capture counts as private, the plan's fail-safe: you have not
// looked at it since you wrote it, so in quiet hours it is not volunteered.
// Taking an exit is what clears it, so the default resolves itself.

// --- spaced repetition ----------------------------------------------------

/** A stored card back as `ts-fsrs` wants it: its dates are Dates again. */
const cardOf = (state: string | null): Card => {
  if (!state) return createEmptyCard()
  const card = JSON.parse(state)
  // A review dated after now (the clock set back, a time zone change, a copy
  // from another Mac) would be a negative gap the scheduler refuses, and the
  // whole Review list with it: it counts as reviewed just now instead.
  const last = card.last_review ? new Date(Math.min(Date.parse(card.last_review), Date.now())) : undefined
  return { ...card, due: new Date(card.due), last_review: last }
}
// The plan's learning steps, ten minutes then a day, and fuzz so cards learnt
// together spread over the days around their due date instead of landing at once.
export const scheduler = (retention?: number | null): ReturnType<typeof fsrs> =>
  fsrs(generatorParameters({ request_retention: retention || settings().retention, learning_steps: ['10m', '1d'], enable_fuzz: true, w: weights() }))
    // The day or two of spread (fuzz) is drawn from the card as it was before the grade, never from the clock: the
    // days a grade button promises and the day the grade then sets are the same draw. Seeded by the moment, the
    // buttons said "in 4 days" and the grade, pressed a little later, set 6 (5 Dec, a Feed review card).
    .useStrategy(StrategyMode.SEED, function () {
      const card = Reflect.get(this, 'last') as Card
      return `${card.reps}_${card.difficulty * card.stability}_${card.last_review ? new Date(card.last_review).getTime() : 0}`
    })
/** The scheduler's parameters: its defaults, with how long a new card lasts fitted to you once Settings has done it. */
const weights = (): number[] => {
  const first = settings().fsrsFirst
  return Array.isArray(first) && first.length === 4 ? [...first, ...default_w.slice(4)] : [...default_w]
}

/**
 * How many cards are due on each day from today (0 today, 1 tomorrow), read in one pass, for `landed`; with what every
 * preview of one queue shares, read once too: your lighter weekdays and the scheduler for each retention. Read again for
 * each of a big deck's 700 cards and its four grades, Settings took most of the half second "Study now" waited on.
 */
type DayLoad = ((day: number) => number) & { lighter: number[]; scheduler: (retention?: number | null) => ReturnType<typeof fsrs> }
const dueLoad = (): DayLoad => {
  const from = startOfDay()
  const counts = new Map<number, number>()
  // Counted by your own calendar day in SQLite: a big deck has 20,000 cards ahead, and placing each one's day here took
  // 6 ms of every grade.
  for (const { day: on, n } of database().prepare("select date(due_at, 'localtime') as day, count(*) as n from nuggets where due_at >= ? and suspended = 0 and archived_at is null group by 1").all(new Date(from).toISOString()) as { day: string; n: number }[]) {
    const day = daysFromToday(on)
    counts.set(day, (counts.get(day) ?? 0) + n)
  }
  const made = new Map<number, ReturnType<typeof fsrs>>()
  return Object.assign((day: number) => counts.get(day) ?? 0, {
    lighter: settings().lighterDays,
    scheduler: (retention?: number | null) => {
      let one = made.get(retention || 0)
      if (!one) made.set(retention || 0, (one = scheduler(retention)))
      return one
    }
  })
}

/** Heavy days spread out: a card coming back in 3 days or more lands on the lightest day near its own, and off a lighter weekday if one is set. */
const landed = (due: Date, load: DayLoad): Date => {
  const days = daysFromToday(due)
  const moved = balancedDay(days, load, (day) => load.lighter.includes(new Date(startOfDay(day)).getDay()))
  return moved === days ? due : dayjs(due).add(moved - days, 'day').toDate()
}

/**
 * When each of the four grades would bring an item back, for the buttons: the scheduler's date, moved off a heavy day
 * and brought inside an exam's date, exactly as `review:grade` then sets it, so a button never promises one day and
 * the grade sets another. `load` is shared by a whole queue's cards, so the days are read once.
 */
const preview = (state: string | null, cap: (due: Date) => Date = (due) => due, retention?: number | null, load: DayLoad = dueLoad()): Record<number, string> => {
  const at = new Date()
  const record = load.scheduler(retention).repeat(cardOf(state), at)
  // Each grade later than the one under it (grade-days.ts): Good and Easy never both "in 24 hours".
  const days = gradesInOrder(Object.fromEntries([1, 2, 3, 4].map((grade) => [grade, landed(record[grade as Grade].card.due, load)])), at)
  return Object.fromEntries([1, 2, 3, 4].map((grade) => [grade, cap(days[grade]).toISOString()]))
}

// --- tasks ----------------------------------------------------------------

type Node = { type?: string; text?: string; content?: Node[] }
const plainOf = (node: Node): string => node.text ?? (node.content ?? []).map(plainOf).join('')
/** Whether a block holds anything: words, or a picture, file or other thing with no words. */
const filled = (node: Node): boolean => !!plainOf(node).trim() || (node.type !== 'text' && node.type !== 'paragraph' && node.type !== 'hardBreak' && !node.content) || (node.content ?? []).some(filled)
/**
 * What a capture holds beyond its name, as a task's notes: its pictures,
 * files and every line after the first, so a task made from it still has
 * everything that was in it. Null when the name is all there is.
 */
function bodyAsNotes(captureId: string): string | null {
  const row = database().prepare(`select title, body, ${LABEL} as label from captures where id = ?`).get(captureId) as { title: string | null; body: string | null; label: string | null } | undefined
  if (!row?.body) return null
  let doc: Node | null = null
  try { doc = JSON.parse(row.body) as Node } catch { /* Markdown: line by line */ }
  const blocks: Node[] = doc?.type === 'doc' ? [...(doc.content ?? [])]
    : row.body.split('\n').map((line) => (line.trim() ? { type: 'paragraph', content: [{ type: 'text', text: line }] } : { type: 'paragraph' }))
  // With no title of its own, its first line of words is its name, which the task already has.
  if (!row.title?.trim()) {
    const first = blocks.findIndex((block) => !!plainOf(block).trim())
    const name = (row.label ?? '').trim().slice(0, 24)
    if (first >= 0 && ['paragraph', 'heading'].includes(blocks[first].type ?? '') && !(blocks[first].content ?? []).some((one) => one.type !== 'text' && one.type !== 'hardBreak')
      && (!name || plainOf(blocks[first]).includes(name) || name.includes(plainOf(blocks[first]).trim().slice(0, 24)))) blocks.splice(first, 1)
  }
  while (blocks.length && !filled(blocks[0])) blocks.shift()
  while (blocks.length && !filled(blocks[blocks.length - 1])) blocks.pop()
  return blocks.length ? JSON.stringify({ type: 'doc', content: blocks }) : null
}
/** A new task made from one capture carries what the capture held. */
const carryBody = (task: Made, captureId: string): void => {
  if (task.existed) return
  const notes = bodyAsNotes(captureId)
  if (notes) database().prepare('update tasks set notes = ? where id = ? and notes is null').run(notes, task.id)
}

/** What making a task gave back: the task, and whether it was already there. */
export type Made = { id: string; number: number; existed: boolean }

/**
 * A capture made a task. A capture written as a list ("camping:" and its lines, a checklist) makes a task a line, its
 * indented lines their steps, the same as quick capture's Create (main/day-lines.ts docList); `whole` keeps it one
 * task, as the box says when a tag makes the task. A page of mixed lines makes nothing: it is given back to be sorted.
 * Nothing is said to the windows here: the caller tells them once (the `toTask` handler, an import's one `changed`).
 */
export function captureToTask(id: string, plain?: { from: number; to: number; text: string }[], whole?: boolean):
  | (Made & { resolved: string[]; also?: { id: string; existed: boolean }[]; said?: string; steps?: number }) | { mixed: string } | 'not-open' | null {
  const db = database()
  const capture = db.prepare(`select ${LABEL} as title, status, kind, body from captures where id = ?`).get(id) as { title: string; status: string; kind: string; body: string | null } | undefined
  if (!capture) return null
  // A note in the Bin makes nothing. One filed out of the Inbox (kept in a folder, made a gem) still makes its
  // tasks, linked to it, and stays where it was: only an Inbox capture is moved on by becoming a task (the owner,
  // 18 Dec: "Make 7 tasks" on seven notes in a folder said "Nothing to make: all 7 are out of the Inbox").
  if (capture.status === 'discarded') return 'not-open'
  const filed = capture.status !== 'open'
  let doc: unknown = null
  try { doc = JSON.parse(capture.body ?? 'null') } catch { /* Markdown or nothing: one task */ }
  // The tags a name dropped onto the note's last line (tags-off-name.ts), bare ("work"): every task made here has them
  // for its day, and that line is never read as a task of its own ("#work" made a task of a to-do's two lines).
  const tail = tagLine(capture.body ?? '').split(' ').filter(Boolean)
  const blocks = (doc as { content?: unknown[] } | null)?.content
  const listed = tail.length && Array.isArray(blocks) && blocks.length > 1 ? { ...(doc as object), content: blocks.slice(0, -1) } : doc
  const shaped = whole ? null : docList(listed, capture.kind === 'todo')
  if (shaped?.mixed) return { mixed: shaped.text }
  // Made by a tag that says where its tasks land, and given no day of its own: that day.
  const land = (task: Made, title: string, more: string[] = []): void => {
    if (task.existed) return
    const tags = [...new Set([...tagsIn(title), ...more])]
    const lands = tags.length
      ? (db.prepare(`select lands from tag_meta where action = 1 and lands is not null and tag in (${tags.map(() => '?').join(',')})`).all(...tags) as { lands: string }[])
        .map((row) => Number(row.lands)).find((days) => Number.isInteger(days) && days >= 0 && days <= 365)
      : undefined
    if (lands !== undefined)
      db.prepare('update tasks set due_at = ?, all_day = 1 where id = ? and due_at is null and plan_for is null and recurrence is null')
        .run(dayjs().add(lands, 'day').hour(9).startOf('hour').toISOString(), task.id)
  }
  if (shaped) {
    const made = shaped.list.map((line) => {
      const task = addTask(line.text, id)
      if (!task.existed && line.steps.length) lightKids(task.id, line.steps)
      if (!task.existed && line.done) db.prepare("update tasks set status = 'done', completed_at = ? where id = ?").run(now(), task.id)
      land(task, line.text, tail)
      return task
    })
    if (!filed) db.prepare("update captures set status = 'resolved' where id = ?").run(id)
    return { ...made[0], resolved: filed ? [] : [id], also: made.slice(1).map(({ id, existed }) => ({ id, existed })), said: tasksSaid(shaped.list), steps: shaped.list.reduce((sum, line) => sum + line.steps.length, 0) }
  }
  const task = addTask(capture.title, id, false, keptIn(capture.title, plain))
  // Its tags read from its last line too: a name drops the tags that end it (tags-off-name.ts), so "Fix the
  // printer #work" is named "Fix the printer", and #work's day was never found.
  // tagLine gives the tags bare ("work"), never with their "#": read as words, they were no tags at all, so the
  // earlier fix still found no day (powers-claims-a, 27 Nov). Passed as tags.
  land(task, capture.title, tail)
  carryBody(task, id)
  if (!filed) db.prepare("update captures set status = 'resolved' where id = ?").run(id)
  return { ...task, resolved: filed ? [] : [id] }
}

/**
 * A capture let go by its task (the task taken back, or turned back into a note) is open again in the Inbox, as a note:
 * its words wait there, and a task never does. Only one still resolved: one taken elsewhere since keeps that.
 */
const BACK_AS_NOTE = "update captures set status = 'open', kind = case when kind = 'todo' then 'note' else kind end where id = ? and status = 'resolved'"

/**
 * Tasks never wait in the Inbox (the owner, 19 Dec: "not even sure why i tasks in inbox"; new ones are found in Tasks ›
 * New). A to-do left there from before, as a note of the task kind (a vault or an old inbox brought in, the command
 * line, a kept checklist line, or "Task" picked as a note's kind), is made the task it is, whole, its words its notes.
 * Each of those ways makes the task at once now; this reads only rows of the old shape, so every start is safe.
 */
export function tasksOutOfInbox(): number {
  const db = database()
  const waiting = db.prepare("select id from captures where kind = 'todo' and status = 'open' and archived_at is null").all() as { id: string }[]
  // A plain loop, never a transaction of its own: a book's opening may already hold one (7 Dec, a nested transaction).
  for (const { id } of waiting) captureToTask(id, undefined, true)
  if (waiting.length) changed()
  return waiting.length
}

/**
 * A task written as these words: its parts read, its name, and the open task of that name it joins instead of being
 * made twice. Quick capture asks it before a send (`taskTwin`), so its "This will" line says what this will do.
 */
function taskOf(text: string, plain: { from: number; to: number }[] = []) {
  const db = database()
  // A link in the words is kept beside the task, not in its name (task-links.ts): read without it.
  const { text: words, href } = linkOut(text)
  const task = readTask(words, new Date(), plain)
  // A #word at the front that is no tag in use and runs on into the sentence is its first word.
  const inUse = (tag: string): boolean => !!db.prepare(
    `select 1 from tag_meta where tag = ?1 union all select 1 from tasks where lower(title) like ?2
     union all select 1 from captures where status != 'discarded' and lower(body) like ?2 union all select 1 from nuggets where lower(body) like ?2 limit 1`
  ).get(tag, `%#${tag}%`)
  // A pasted paragraph is no title: its first line (cut near 500 letters)
  // names the task, and the words in full are kept in its notes.
  // A link alone is named by its site and path until its page's title comes (fillTaskLink).
  const said = leadingTag(href ? wordsLeft(task.title) || linkName(href) : task.title || text, inUse)
  const fitted = fittedTitle(said)
  const title = fitted ?? said
  // The same name with no date or repeat of its own is the same task; one
  // that brings a date or a repeat is meant as a new one.
  // A link is the same task when it is the same link, whatever either is called.
  const twin = task.due || task.recurrence || task.deadline || task.plan || task.snooze ? undefined
    : href ? (db.prepare(`select id, number, title from tasks where status = 'open' and not ${LIGHT} and link = ? and (? or lower(trim(title)) = lower(trim(?)))`).get(href, wordsLeft(task.title) ? 0 : 1, title) as { id: string; number: number; title: string } | undefined)
    : (db.prepare(`select id, number, title from tasks where status = 'open' and not ${LIGHT} and lower(trim(title)) = lower(trim(?))`).get(title) as { id: string; number: number; title: string } | undefined)
  return { task, fitted, title, twin, href }
}
/** Words the box kept as plain text in a capture's name, found where they stand in it now, or wherever they moved to. */
const keptIn = (title: string, plain?: { from: number; text: string }[]): { from: number; to: number }[] =>
  (Array.isArray(plain) ? plain : []).flatMap((one) => {
    if (typeof one?.text !== 'string' || !one.text) return []
    const from = title.slice(one.from, one.from + one.text.length) === one.text ? one.from : title.indexOf(one.text)
    return from < 0 ? [] : [{ from, to: from + one.text.length }]
  })

/** A task made from, or joined by, a private note is private too: its words came from it. Never made public again here. */
function privateFrom(task: string, origin: string | null): void {
  if (origin) database().prepare('update tasks set private = 1 where id = ? and exists (select 1 from captures where id = ? and private = 1 union all select 1 from nuggets where id = ? and private = 1)').run(task, origin, origin)
}

/**
 * A task from a line of text. The same task twice is one task: an open one
 * with the same name is returned instead, and what this one came from is
 * linked to it, so nothing is lost and nothing is doubled.
 */
function addTask(text: string, origin: string | null = null, today = false, plain: { from: number; to: number }[] = []): Made {
  const db = database()
  const read = taskOf(text, plain)
  const { task, twin } = read
  if (twin) {
    if (origin) db.prepare('insert or ignore into task_links (task_id, item_id) values (?, ?)').run(twin.id, origin)
    privateFrom(twin.id, origin)
    // A reminder word said again ("!alert") is still heard.
    if (task.notify) db.prepare('update tasks set notify = ? where id = ?').run(task.notify, twin.id)
    // So is a priority said again ("call mum p1"): the open task takes it, as the box's This will line says.
    // And a length said again ("~30m").
    if (task.estimate) db.prepare('update tasks set estimate = ? where id = ?').run(task.estimate, twin.id)
    if (task.spans.some((span) => span.kind === 'priority'))
      db.prepare('update tasks set priority = ?, important = ? where id = ?').run(task.priority, [1, 2].includes(task.priority) ? 1 : 0, twin.id)
    return { id: twin.id, number: twin.number, existed: true }
  }
  // Typed into Today with no date, it is for today, as in Todoist: all day,
  // not dropped into a backlog the list you typed it in does not show.
  if (today && !task.due && !task.plan) Object.assign(task, { due: dayjs().hour(9).startOf('hour').toISOString(), allDay: true })
  return { ...putTask(read, text, origin, plain), existed: false }
}

/** A task's row, a subtask's too, with everything its words said: its name, days, repeat, priority, reminder, length and link. */
function putTask({ task, fitted, title, href }: ReturnType<typeof taskOf>, text: string, origin: string | null = null, plain: { from: number; to: number }[] = []): { id: string; number: number } {
  const db = database()
  const id = randomUUID()
  const notes = fitted ? JSON.stringify({ type: 'doc', content: text.trim().split('\n').map((line) => (line.trim() ? { type: 'paragraph', content: [{ type: 'text', text: line }] } : { type: 'paragraph' })) }) : null
  const { number } = db
    .prepare(
      `insert into tasks (id, number, title, notes, due_at, all_day, recurrence, repeat_until, origin_capture_id, created_at, deadline_at, priority, important, plan_for, deadline_timed, notify, estimate)
       values (?, (select coalesce(max(number), 0) + 1 from tasks), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) returning number`
    )
    .get(id, title, notes, task.due, task.allDay ? 1 : 0, task.recurrence, task.until, origin, now(), task.deadline, task.priority, [1, 2].includes(task.priority) ? 1 : 0, task.plan, task.deadlineTimed ? 1 : 0, task.notify, task.estimate) as { number: number }
  // "show again monday", "get ready 1 week before".
  if (task.snooze || task.getReady) db.prepare('update tasks set snoozed_until = ?, get_ready = ? where id = ?').run(task.snooze, task.getReady, id)
  // "monday to friday": it runs over those days.
  if (task.spanEnd) db.prepare('update tasks set span_end = ? where id = ?').run(task.spanEnd, id)
  if (href) db.prepare('update tasks set link = ? where id = ?').run(href, id)
  privateFrom(id, origin)
  // The people and sources its words name, as the field lit them (task-people.ts): "meeting with Shaun" shows on Shaun's page.
  void linkTaskPeople(id, linkOut(text).text, [...plain, ...task.spans])
  return { id, number }
}

/**
 * Steps put under a task as subtasks (item 286: one kind of subtask): a task row each, under it (step_of), its words read
 * as any task's are, its tick kept, in the task's project, after the subtasks it has already. With no day or priority in
 * its words it is a light one (light-subtask.ts). "Wrap the plates today" lit its day as it was typed, then kept the word
 * in its name and no day (22 Dec). What every "steps" way in makes: a line typed under a task, pasted "- [ ]" lines, the
 * box's words, a sorted-out list, the one-time move.
 */
function lightKids(parent: string, steps: unknown): string[] {
  const db = database()
  const list = (Array.isArray(steps) ? steps : []).flatMap((one) => {
    const text = typeof one?.text === 'string' ? one.text.trim() : ''
    return text ? [{ text, done: !!one.done, plain: Array.isArray(one.plain) ? one.plain : [] }] : []
  })
  const owner = db.prepare('select project_id as project, created_at as at, status, completed_at as closed from tasks where id = ?').get(parent) as { project: string | null; at: string; status: string; closed: string | null } | undefined
  if (!list.length || !owner) return []
  // Under a task already done or dropped, an unticked step closes with it: the one-time move (2 Dec) gave each such step
  // its own open row, and quick capture listed 65 of them as fresh work under tasks finished long before.
  const shut = owner.status === 'done' || owner.status === 'dropped' ? owner.status : null
  // In the steps' order, after any subtasks already there: their order is their sort order.
  const last = (db.prepare('select max(sort_order) as n from tasks where step_of = ?').get(parent) as { n: number | null }).n ?? 0
  const under = db.prepare('update tasks set status = ?, completed_at = ?, project_id = ?, step_of = ?, sort_order = ? where id = ?')
  return list.map((one, n) => {
    const { id } = putTask(taskOf(one.text, one.plain), one.text, null, one.plain)
    const status = one.done ? 'done' : shut ?? 'open'
    under.run(status, status === 'done' ? (one.done ? now() : owner.closed ?? now()) : null, owner.project, parent, last + n + 1, id)
    return id
  })
}

// --- the registration -----------------------------------------------------

export function registerHaligtree(): void {
  // A picture folder of the person's own in Finder, from its row in Settings: only one of the
  // folders Settings holds, never a path the window names, and never one inside the app's folder.
  ipcMain.handle('folder:show', (_event, path: unknown) => {
    const { sceneryFolders, coversFolder, celebrationsFolder } = settings()
    return typeof path === 'string' && [...(sceneryFolders ?? []), coversFolder, celebrationsFolder].includes(path) ? openOutside(path) : 'Not a folder Settings holds'
  })
  const db = database()
  const column = (table: string, definition: string): void => {
    try {
      db.exec(`alter table ${table} add column ${definition}`)
    } catch {
      // Already there.
    }
  }
  // The tables first, so a new database gets every column added below.
  db.exec(`
    create table if not exists tasks (
      id text primary key, number integer, title text not null, notes text,
      status text not null default 'open', due_at text, all_day integer not null default 0,
      recurrence text, origin_capture_id text, created_at text not null, completed_at text
    );
    create table if not exists task_done (task_id text not null, done_at text not null);
    create table if not exists glosses (id text primary key, item_id text not null, body text not null, author text not null default 'user', created_at text not null);
    create table if not exists review_log (item_id text not null, grade integer not null, reviewed_at text not null, ms integer, first integer not null default 0, hints integer not null default 0);
    create table if not exists settings (key text primary key, value text not null);
  `)
  // Renamed in place, so what was typed as a source is kept as attribution.
  for (const table of ['captures', 'nuggets']) {
    try {
      db.exec(`alter table ${table} rename column cite to attribution`)
    } catch {
      // Already renamed, or never had it.
    }
  }
  column('captures', 'private integer not null default 0')
  column('captures', 'pinned_at text')
  column('nuggets', "tier text not null default 'nugget'")
  column('nuggets', "title text not null default ''")
  column('nuggets', 'prompt text')
  column('nuggets', 'private integer not null default 0')
  column('nuggets', 'pinned_at text')
  // Where a gem came from (a book, a site), as its capture had it: added later, empty on older ones.
  column('nuggets', 'medium text')
  column('nuggets', 'state text')
  column('nuggets', 'due_at text')
  column('nuggets', 'suspended integer not null default 0')
  column('nuggets', 'origins text')
  column('nuggets', 'updated_at text')
  column('captures', 'remind_at text')
  column('nuggets', 'remind_at text')
  column('tasks', 'waiting_on text')
  // Made from a private note: as private as it, wherever tasks are shown or shared (the owner, 19 Dec).
  column('tasks', 'private integer not null default 0')
  column('hint_events', 'dwell_ms integer')
  column('captures', 'attribution text')
  column('captures', 'medium text')
  column('captures', 'exited_at text')
  column('captures', 'session_id text')
  column('captures', 'first_used_at text')
  column('captures', 'surfaced_at text')
  column('captures', 'device text')
  column('captures', 'original_body text')
  column('captures', 'elapsed_ms integer')
  column('captures', 'weather text')
  // What you were in as quick capture came up: its window's (or page's) name, and the page's address.
  column('captures', 'window_title text')
  column('captures', 'page_url text')
  // A gem's own page and its address, when it was lifted from one in the reader (a capture's, when it was made from one,
  // is read through `capture_id`): the exact place the words came from.
  column('nuggets', 'page_url text')
  column('nuggets', 'page_name text')
  // The words you had picked there, with “Keep the words you had picked” on.
  column('captures', 'picked_text text')
  column('captures', 'surfacing_weight real not null default 1')
  column('captures', 'origin_id text')
  // Tags the box was told to keep as plain text when it was sent ("#book"
  // that is only a word): they do nothing for this capture.
  column('captures', 'plain_tags text')
  // Where a capture was before the Bin (resolved, saved as a gem), so Restore puts it back there.
  column('captures', 'binned_was text')
  // How a task stood before the Bin (ticked, and when), so every way back puts it back so (before-bin.ts).
  column('tasks', 'binned_was text')
  // Kept by the database, so no exit can forget them: when a capture left the
  // inbox, and when it was first used (opened, exited or given a who or where),
  // which time to first use is measured by. Not in its first minute: that is
  // still the capturing.
  const stamp = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')"
  db.exec(`create trigger if not exists capture_exit after update of status on captures when new.status is not old.status begin
      update captures set exited_at = case when new.status = 'open' then null else ${stamp} end where id = new.id; end;
    -- Back in the Inbox, by any way (“Back to the Inbox”, an Undo): an Inbox note carries no mark made for kept notes,
    -- neither Favorites nor the lock (the owner, 19 Dec: "inbox items should not have attributes made for permanent
    -- notes. cannot be an inbox and a favourite"). Private stays: it hides the note, wherever it is.
    create trigger if not exists capture_back_unmarked after update of status on captures
      when new.status = 'open' and old.status is not 'open' begin
      update captures set pinned_at = null,
        fields = case when fields like '%_locked%' and json_valid(fields) then json_remove(fields, '$._locked') else fields end
      where id = new.id; end;
    drop trigger if exists capture_original;
    create trigger if not exists capture_used after update of status, attribution, medium on captures
      when new.first_used_at is null and julianday('now') - julianday(new.captured_at) > 1.0 / 1440 begin
      update captures set first_used_at = ${stamp} where id = new.id; end;`)
  column('nuggets', 'attribution text')
  column('nuggets', 'context text')
  column('nuggets', "mode text not null default 'encounter'")
  column('tasks', 'subtasks text')
  column('tasks', 'estimate integer')
  column('tasks', 'sort_order real')
  column('tasks', 'notified_at text')
  column('tasks', 'repeat_until text')
  // The day of the month a monthly series began on, kept once it first moves on.
  column('tasks', 'repeat_day integer')
  // The day a series was anchored to before a move by hand, for that move's undo.
  column('tasks', 'repeat_day_was integer')
  column('tasks', 'important integer not null default 0')
  column('tasks', 'deadline_at text')
  // "by 5pm" has a time that matters; "by friday" is only a day.
  column('tasks', 'deadline_timed integer not null default 0')
  column('tasks', 'blocker text')
  // The task in the way, when what blocks it is one of your own: its id. The
  // words in "blocker" stay as a plain note when it is not.
  column('tasks', 'blocked_by text')
  column('tasks', 'reschedules integer not null default 0')
  column('tasks', 'notify text')
  // Linear's four priorities, 1 Urgent to 4 Low, 0 for none. Important was
  // the one flag before them: it is High, and stays in step with them, so
  // nothing that reads it loses anything. Safe to run every start.
  column('tasks', 'priority integer not null default 0')
  // Carried over: how many days a task was left undone past its day, and the
  // last day that was counted, so each day counts once.
  column('tasks', 'rollovers integer not null default 0')
  column('tasks', 'rolled_on text')
  // A routine's times in a row passed over with Skip; a real tick sets it back to none.
  column('tasks', 'skips integer not null default 0')
  // Put on hold by a fresh start: out of every list until its day comes, or it is opened.
  column('tasks', 'held_at text')
  // The line a task was made a step of: its words live there now, so the Bin never offers a second copy back.
  column('tasks', 'step_of text')
  // A task named by a link keeps it here, as a bookmark (task-links.ts): its address, the site's icon kept with the
  // book, and 1 once its page was asked for its title, so it is asked once.
  column('tasks', 'link text')
  column('tasks', 'link_icon text')
  column('tasks', 'link_asked integer not null default 0')
  // The linked page's own title, kept apart from the task's name: the chip that shows the link says it (task-site.tsx).
  // Tasks linked before it was kept ask their page once more, for its title.
  if (!(db.prepare("select 1 from pragma_table_info('tasks') where name = 'link_title'").get())) {
    column('tasks', 'link_title text')
    db.exec('update tasks set link_asked = 0 where link is not null')
  }
  // Tasks made before that, named by their address: the address taken out of the name the same way. Safe every start.
  for (const task of db.prepare("select id, title from tasks where link is null and (title like '%http://%' or title like '%https://%' or title like '%www.%')").all() as { id: string; title: string }[]) {
    const { text, href } = linkOut(task.title)
    if (href) db.prepare('update tasks set title = ?, link = ? where id = ?').run(wordsLeft(text) || linkName(href), href, task.id)
  }
  db.exec('update tasks set priority = 2 where important = 1 and priority = 0')
  // Tasks made before a front "#tag," lost its comma: the same words without it. Safe to run every start.
  for (const task of db.prepare("select id, title from tasks where title like '#%'").all() as { id: string; title: string }[]) {
    const fixed = leadingTag(task.title)
    if (fixed !== task.title) db.prepare('update tasks set title = ? where id = ?').run(fixed, task.id)
  }
  // A when with no day: "someday", a month ("2026-10") or a year ("2026").
  column('tasks', 'plan_for text')
  // Someday is Maybe (the owner, 30 Nov: one word and one place for "not committed"): a task planned for someday, however
  // it got there (the box's words, a menu, an import), goes into its tab's Maybe at the foot, held as a fresh start holds,
  // and counted nowhere; the ones already planned so are moved there once.
  db.exec(`update tasks set held_at = coalesce(held_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), plan_for = null where plan_for = 'someday' and status = 'open'`)
  for (const when of ['insert', 'update of plan_for']) db.exec(`create trigger if not exists someday_is_maybe_${when.startsWith('insert') ? 'add' : 'set'} after ${when} on tasks
    when new.plan_for = 'someday' begin
      update tasks set held_at = coalesce(held_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), plan_for = null where id = new.id;
    end`)
  // Hidden until a day ("2026-11-03"), and how many days before its due-by date it comes up to get ready for.
  column('tasks', 'snoozed_until text')
  // Its project and the group inside it (projects.ts): here too, so every read of a task finds them from the first.
  column('tasks', 'project_id text')
  column('tasks', 'task_group text')
  column('tasks', 'task_section text')
  column('tasks', 'get_ready integer')
  // A task that runs over days (item 307): it starts on its due day and ends on this one ("2026-12-11"); the days it was
  // touched on the way are a JSON list of days. It is on Today every day between, never late until this day has gone.
  column('tasks', 'span_end text')
  column('tasks', 'touched text')
  // The goal a task is a step toward (the Week digest's "Part of", 6 Dec): the goal's page lists it under its road.
  column('tasks', 'goal_id text')
  // Sites let through while a session runs on this task, with spaces between (site-hosts.ts throughOf).
  column('tasks', 'sites_through text')
  // When it was made a step on that goal (a digest counts the steps added in its span), and the goal's own reads by it.
  column('tasks', 'goal_linked_at text')
  // A goal's checkpoints, and what its steps and logs say of them (goal-plan.ts).
  goalPlanTables(db)
  db.exec('create index if not exists tasks_by_goal on tasks(goal_id) where goal_id is not null; create index if not exists tasks_under on tasks(step_of) where step_of is not null')
  // One kind of subtask (item 286): every task's steps become light subtasks under it, words, ticks and order kept, and
  // its steps are cleared, in one write. Safe every start: a task whose steps are gone is never read again.
  {
    const stepped = db.prepare("select id, subtasks from tasks where subtasks is not null and subtasks not in ('', '[]')").all() as { id: string; subtasks: string }[]
    if (stepped.length) {
      db.exec('begin')
      try {
        for (const task of stepped) {
          let steps: unknown = []
          try { steps = JSON.parse(task.subtasks) } catch { /* Unreadable: nothing to carry over. */ }
          lightKids(task.id, steps)
          db.prepare('update tasks set subtasks = null where id = ?').run(task.id)
        }
        db.exec('commit')
      } catch (error) {
        db.exec('rollback')
        throw error
      }
    }
  }
  column('task_done', 'session_id text')
  // Every tick of one task, found by it: a goal's list reads the ticks of each habit that is part of it (goal-work.ts).
  db.exec('create index if not exists task_done_by_task on task_done(task_id, done_at)')
  column('nuggets', 'superseded_by text')
  column('nuggets', 'revisions integer not null default 0')
  column('nuggets', 'edited_since_review integer not null default 0')
  // A card written inside a note ("question :: answer"): the note it lives in. See line-cards.ts.
  column('nuggets', 'line_of text')
  // Every save of a note looks for the cards made from its lines: found by this, not by reading through every gem's and page's words to reach the column.
  db.exec('create index if not exists nuggets_by_line_of on nuggets(line_of) where line_of is not null')
  // Starred in Review (S): a card you want to come back to, with a round of its own.
  column('nuggets', 'starred_at text')
  // What lineage looks up on every change: where each gem and task came from.
  // A note's card is asked for by the note and the kind together: with an index on each alone, SQLite took the kind's and
  // read every card in the book for every gem, five times over (652 gems, 200 cards: 103 ms of main after each write; 2 now).
  db.exec('create index if not exists nuggets_by_capture_kind on nuggets(capture_id, tier, created_at); drop index if exists nuggets_by_capture; create index if not exists tasks_by_capture on tasks(origin_capture_id); create index if not exists captures_by_origin on captures(origin_id)')
  // Every list of gems counts each one's lapses and clues, and review counts
  // today's grades: without these each count read the whole log, 100 ms a list.
  // A new book is given `archived_at` here as notes.ts gives it, since the index on what is due holds it and is made first.
  column('nuggets', 'archived_at text')
  db.exec(`create index if not exists review_log_by_item on review_log(item_id);
    create index if not exists review_log_by_time on review_log(reviewed_at);
    create index if not exists glosses_by_item on glosses(item_id, created_at);
    create index if not exists hint_events_by_time on hint_events(shown_at);
    create index if not exists review_log_by_item_time on review_log(item_id, reviewed_at, grade, first, ms);
    create index if not exists nuggets_by_due on nuggets(due_at, suspended, archived_at);
    create index if not exists nuggets_by_tier on nuggets(tier);
    create index if not exists nuggets_by_pin on nuggets(pinned_at) where pinned_at is not null;
    create index if not exists nuggets_by_remind on nuggets(remind_at) where remind_at is not null`)
  // Above, the last four: what is due by when (Review's count, its new-card limit, the menu bar's next moment, a grade's
  // days ahead), the gems, questions and goals of a book that is mostly cards, and its pins and reminders. Without them
  // each read all 30,000 cards of a big deck, 9 to 15 ms each, several times for every grade (beside the count: 13 to
  // 0.5 ms, next 11 to 0, a day's load 15 to 4, goals, pins and each list of gems 9 to 0).
  // Above: each card's reviews in order, with all the card browser, Known and lapses read, so those walk the index
  // and never sort or open the log (30,000 cards, 100,000 reviews: Known 112 to 73 ms, lapses 28 to 7, pace 45 to 22).
  db.exec('create table if not exists task_links (task_id text not null, item_id text not null, primary key (task_id, item_id))')
  // A tag's colour, and whether it makes a task: the plan's labels, a colour
  // and a string with one behaviour you choose. Seeded with the four labels
  // the plan collapses into todo, because seeded beats empty.
  db.exec(`create table if not exists tag_meta (tag text primary key, color text, action integer not null default 0);
    insert or ignore into tag_meta (tag, color, action) values ('bug', 'red', 1), ('fix', 'orange', 1), ('feature', 'blue', 1), ('improvement', 'green', 1);
    insert or ignore into tag_meta (tag, color, action) values ('professional', 'blue', 1), ('digital-admin', 'purple', 1), ('physical-admin', 'orange', 1), ('calls', 'green', 1), ('orders', 'yellow', 1);`)
  column('tag_meta', 'alias_of text')
  // An exam or deadline on a tag: review paces everything carrying it to be ready by then.
  column('tag_meta', 'exam_at text')
  // How Review treats a tag's cards: null learns them, 'maintaining' brings no new ones, 'paused' none at all.
  column('tag_meta', 'priority text')
  // Where a task made by a tag lands: null with no date (as always), else that
  // many days from today ('0' today, '1' tomorrow, '7' a week on).
  column('tag_meta', 'lands text')
  // What stands behind a tag page's header: 'colour', 'picture' (one from its notes) or 'sketch'; null picks for itself.
  // Kept off Home's "More from" rows: the person asked never to see this tag's row there.
  column('tag_meta', 'home_hidden integer not null default 0')
  // The language a tag's answers are read aloud in when they show ("es", "ja"), or null for silent.
  column('tag_meta', 'speak text')
  // How strictly its typed answers are checked (exact, meaning; usual when empty), and its own new cards a day.
  column('tag_meta', 'typed text')
  column('tag_meta', 'new_per_day integer')
  // How much of a deck to remember, its own (0.7 to 0.99), as Anki's desired retention per preset; null as in Settings.
  column('tag_meta', 'retention real')
  // A deck made by hand in Review (New deck): shown as a deck before it holds a card.
  column('tag_meta', 'deck integer not null default 0')
  // A deck's place in the order you dragged it to (null: by due, then size, then name).
  column('tag_meta', 'place integer')
  // What a deck's two sides are called ("English|Spanish"); null: question and answer.
  column('tag_meta', 'sides text')
  // Seconds a deck's card may take before its answer shows by itself; null: no timer.
  column('tag_meta', 'timer integer')
  // The picture its cards are printed with, chosen by hand (a stored picture, or `~` for the deck's pattern); null: the app's own choice.
  column('tag_meta', 'art text')
  // A study set: a name for an occasion ("Biology exam, Friday") and the deck it drills.
  db.exec('create table if not exists study_sets (name text primary key, tag text not null, made_at text not null)')
  // Why the answer is so, one line under it in review.
  column('nuggets', 'why text')
  // A question held open: when it was settled, and how ('answered' or 'let go').
  // Open while both are empty, for years if that is what it takes.
  column('nuggets', 'closed_at text')
  column('nuggets', 'closed_how text')
  // What an answered question concluded, one line in your words, kept on the question itself (the owner, 17 Dec:
  // "since when are answers notes"); null when it was answered with no line.
  column('nuggets', 'answer text')
  // A clue that came from a capture keeps which, so taking it back reopens it.
  column('glosses', 'source_id text')
  // A clue that is a whole note keeps the note as it was (its stored body), headings, pictures and links, and is drawn
  // as the note; `body` stays its words, which lists, search and copying read (the owner, 19 Dec: "maintain question
  // content"). Null for a clue that is only words.
  column('glosses', 'doc text')
  // Which question a capture went into, read with every list of captures (captures.ts, keptIn).
  db.exec('create index if not exists glosses_by_source on glosses(source_id)')
  // A goal: the day it is for and the day it was set, as "2026-12-14". It is
  // settled as a question is, by closed_at and closed_how ('made it',
  // 'missed' or 'let go'); why it matters is its `why`, its logs are glosses.
  column('nuggets', 'goal_at text')
  column('nuggets', 'goal_from text')
  // How often it shows on the desktop; null is not at all, until the person puts it there.
  column('nuggets', 'goal_beacon text')
  // Its colour, the same names a tag's take: its items wear it where goals are shown together.
  column('nuggets', 'goal_color text')
  // Every open goal without one is given one, each a different colour while there are colours to go round.
  for (const { id } of db.prepare("select id from nuggets where tier = 'goal' and goal_color is null and closed_at is null order by goal_at, created_at").all() as { id: string }[])
    db.prepare('update nuggets set goal_color = ? where id = ?').run(freeGoalColor(), id)
  // Which day each gentle nudge was last given, so none comes twice in a day.
  db.exec('create table if not exists nudges (key text primary key, day text not null)')
  // When a capture's age starts counting: when it was written, or for one
  // imported, thirty days after it came in, so a vault does not arrive rotting.
  const AGED = "max(captured_at, coalesce(strftime('%Y-%m-%dT%H:%M:%fZ', imported_at, '+30 days'), ''))"
  // Where a note is old enough to be owed: rot cards, the old-capture hint,
  // deciding. One imported never is: an archive is not a debt. It comes back
  // in the Feed instead, "From the archives".
  const OWED = "(case when imported_at is null then captured_at else '9999' end)"
  // Promote once read "Book:" or "Shopping list:" at the start of any note as
  // the person who said it, and saved it without asking. Those guesses go, so
  // they never reach the Who autocomplete, recaps or memories. Safe every start.
  db.exec(`update captures set attribution = null where kind != 'quote' and attribution is not null and substr(${LABEL}, 1, length(attribution) + 1) = attribution || ':';
    update nuggets set attribution = null where kind != 'quote' and attribution is not null and substr(title, 1, length(attribution) + 1) = attribution || ':'`)

  // One-time changes, counted in the file itself. Bits default private: the
  // plan's one fail-safe kind, where the screen-share risk actually lives.
  const version = (db.prepare('pragma user_version').get() as { user_version: number }).user_version
  // A book starting now, empty and never opened before: its sidebar grows with it (set out below, once the older moves are done).
  const newBook = !SANDBOX && version === 0 && !db.prepare("select 1 from settings where key = 'sidebarAllOnce'").get()
    && !db.prepare('select 1 from captures limit 1').get() && !db.prepare('select 1 from nuggets limit 1').get()
  if (version < 1) {
    db.exec("update captures set private = 1 where kind = 'bit'; update nuggets set private = 1 where kind = 'bit'; pragma user_version = 1")
  }
  // The eight kinds: a kind is what you can tell apart, at capture and at
  // review. Tip, idea and question failed that and become notes; a turn of
  // phrase is a quote. Keep-or-offload is gone: everything open waits.
  if (version < 2) {
    db.exec(`
      update captures set kind = 'quote' where kind = 'saying';
      update captures set kind = 'note' where kind in ('tip', 'idea', 'question', 'self');
      update nuggets set kind = 'quote' where kind = 'saying';
      update nuggets set kind = 'note' where kind in ('tip', 'idea', 'question', 'self');
      pragma user_version = 2`)
  }
  // The font pairing is the notes' own now, headings in Fraunces over the
  // Mac's text font, so a choice saved under the old meaning starts on it once.
  if (version < 3) {
    db.exec("delete from settings where key in ('noteFont', 'headingFont'); pragma user_version = 3")
  }
  // Goals arrived: a sidebar already set up shows them too, under Kept.
  if (version < 4) {
    const saved = db.prepare("select value from settings where key = 'sidebarShown'").get() as { value: string } | undefined
    let shown: unknown = null
    try { shown = saved && JSON.parse(saved.value) } catch { /* Unreadable: the default, which has them. */ }
    if (Array.isArray(shown) && !shown.includes('goals'))
      db.prepare("update settings set value = ? where key = 'sidebarShown'").run(JSON.stringify([...shown, 'goals']))
    db.exec('pragma user_version = 4')
  }
  // Seven kinds, not ten: a bit is a note tagged #bit (private), an excerpt a
  // long quote, a book a note tagged #book. What each was is kept in
  // kind_was, so it can be put back.
  column('captures', 'kind_was text')
  column('nuggets', 'kind_was text')
  if (version < 5) {
    for (const id of retireKinds(db)) checkMarkdown(id)
    db.exec('pragma user_version = 5')
  }
  // The subtasks the one-time move of 2 Dec (item 286) left open under tasks already finished or dropped (65 in the
  // owner's book: quick capture listed them as fresh work): each closes as its task did, once (the owner's OK, 3 Dec).
  if (version < 6) {
    db.exec(`update tasks set status = (select p.status from tasks p where p.id = tasks.step_of),
        completed_at = (select case when p.status = 'done' then coalesce(p.completed_at, tasks.created_at) end from tasks p where p.id = tasks.step_of)
      where status = 'open' and step_of is not null and due_at is null and priority = 0 and recurrence is null
        and (select p.status from tasks p where p.id = tasks.step_of) in ('done', 'dropped');
      pragma user_version = 6`)
  }
  // Subtasks written before their words were read for a length ("design gurus ~2h") kept "~2h" in their name, where a
  // task shows it as its length pill: read out once, as a new subtask's is (lightKids; the owner, 8 Dec, item 90).
  if (version < 7) {
    const said = db.prepare("select id, title from tasks where step_of is not null and estimate is null and title like '%~%'").all() as { id: string; title: string }[]
    const give = db.prepare('update tasks set title = ?, estimate = ? where id = ?')
    // A plain loop, never a transaction of its own: a book's opening may already hold one (7 Dec, a nested transaction).
    for (const one of said) {
      const apart = lengthApart(one.title)
      if (apart.minutes !== null) give.run(apart.text, apart.minutes, one.id)
    }
    db.exec('pragma user_version = 7')
  }
  // Notes kept while a page of x.com was named by that address, or by what it calls itself: Twitter, as everywhere
  // (site-hosts.ts siteSaid; the owner, 22 Dec: "global rule, x.com is twitter"). Reads only rows of the old shape, so
  // every start is safe. Never a numbered step: 8 and 9 are the two moves' (one-note.ts, kept-things.ts), which run after
  // these; a step here that took 8 marked an older book as moved, and its pages were never brought into Writing (24 Dec).
  const twitter = "set medium = case lower(trim(medium)) when 'x.com' then 'twitter.com' else 'Twitter' end where lower(trim(medium)) in ('x.com', 'x (formerly twitter)')"
  db.exec(`update captures ${twitter}; update nuggets ${twitter}`)
  // Properties on any note (properties.ts): fields a change of kind hid come
  // back, decisions, experiments and Check backs are notes with a reminder and its question, and a goal is made from
  // Goals only. Each reads only rows of the old shape, so every start is safe.
  column('captures', 'fields text')
  column('nuggets', 'fields text')
  // A shared deck's card: the Anki deck it came from ("Great Works of Art::Artists"), and whether it waits, held, for its topic to be started.
  column('nuggets', 'deck text')
  column('nuggets', 'held integer not null default 0')
  // An Anki import asks, card by card, whether the card is here already (by its Anki id): without this, each ask read every gem, and a 1,448-card deck into a big book took minutes.
  db.exec('create index if not exists nuggets_by_source on nuggets(source); create index if not exists nuggets_by_deck on nuggets(deck)')
  foldKept(db)
  // A meeting kept before it was its own kind (its lines open to the keyboard in the note): its lines folded into the
  // meeting's own data, every word kept. Reads only rows of the old shape, so every start is safe.
  for (const row of db.prepare(`select id, body from captures where body like '%"meetingLine"%'`).all() as { id: string; body: string }[]) {
    try {
      const body = JSON.parse(row.body)
      const folded = foldMeeting(body)
      if (folded !== body) (db.prepare('update captures set body = ? where id = ?').run(JSON.stringify(folded), row.id), checkMarkdown(row.id))
    } catch { /* Not JSON: not a meeting. */ }
  }
  toReminders(db)
  goalsOut(db, (capture) => {
    const named = dateIn(capture.title ?? '')
    const target = dayKey(named && named.getTime() > Date.now() ? named : startOfDay(30))
    db.prepare("insert into nuggets (id, capture_id, tier, kind, title, body, goal_at, goal_from, goal_color, private, created_at, updated_at) values (?, ?, 'goal', 'note', ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(randomUUID(), capture.id, cut(String(capture.title ?? '').trim(), 300) || 'Untitled', capture.body ?? 'null', target, dayKey(), freeGoalColor(), capture.private, now(), now())
  })
  // The welcome's "Writing and reading" and "Study" sidebars once left out the
  // task pages altogether, so a replayed welcome took Today, This week and
  // Upcoming away. A sidebar with none of them gets them back, once.
  if (!db.prepare("select 1 from settings where key = 'sidebarTasksBack'").get()) {
    const saved = db.prepare("select value from settings where key = 'sidebarShown'").get() as { value: string } | undefined
    let shown: unknown = null
    try { shown = saved && JSON.parse(saved.value) } catch { /* Unreadable: the default, which has them. */ }
    if (Array.isArray(shown) && !['today', 'week', 'upcoming'].some((id) => shown.includes(id)))
      db.prepare("update settings set value = ? where key = 'sidebarShown'").run(JSON.stringify([...shown, 'today', 'week', 'upcoming']))
    db.prepare("insert or replace into settings (key, value) values ('sidebarTasksBack', 'true')").run()
  }
  // Gems lifted from a page in the reader hold its address in their words: each gets it as its own, once (item 51).
  // Gems made from a capture read the capture's page, so they need nothing here.
  if (!db.prepare("select 1 from settings where key = 'gemPageUrlOnce'").get()) {
    for (const gem of db.prepare("select id, body from nuggets where page_url is null and body like '%haligtree://article?href=%'").all() as { id: string; body: string }[]) {
      const address = addressInWords(String(gem.body))
      if (address) db.prepare('update nuggets set page_url = ? where id = ?').run(address, gem.id)
    }
    // A link note's address is its property (link-facts.ts), never copied here as its page.
    db.prepare("insert or replace into settings (key, value) values ('gemPageUrlOnce', 'true')").run()
  }
  // The Calendar page arrived: a sidebar already set up shows it too, once.
  if (!db.prepare("select 1 from settings where key = 'sidebarCalendarOnce'").get()) {
    const saved = db.prepare("select value from settings where key = 'sidebarShown'").get() as { value: string } | undefined
    let shown: unknown = null
    try { shown = saved && JSON.parse(saved.value) } catch { /* Unreadable: the default, which has it. */ }
    if (Array.isArray(shown) && !shown.includes('calendar'))
      db.prepare("update settings set value = ? where key = 'sidebarShown'").run(JSON.stringify([...shown, 'calendar']))
    db.prepare("insert or replace into settings (key, value) values ('sidebarCalendarOnce', 'true')").run()
  }
  // The Books page arrived (the owner, 7 Dec: "including its tab in the ribbon"): a sidebar already set up shows it too, once.
  if (!db.prepare("select 1 from settings where key = 'sidebarBooksOnce'").get()) {
    const saved = db.prepare("select value from settings where key = 'sidebarShown'").get() as { value: string } | undefined
    let shown: unknown = null
    try { shown = saved && JSON.parse(saved.value) } catch { /* Unreadable: the default. */ }
    if (Array.isArray(shown) && !shown.includes('reading'))
      db.prepare("update settings set value = ? where key = 'sidebarShown'").run(JSON.stringify([...shown, 'reading']))
    db.prepare("insert or replace into settings (key, value) values ('sidebarBooksOnce', 'true')").run()
  }
  // Questions left Writing's row for a row of its own: a sidebar set up before shows it too, once, just under Writing.
  if (!db.prepare("select 1 from settings where key = 'sidebarQuestionsOnce'").get()) {
    const read = (key: string): unknown => { try { return JSON.parse((db.prepare('select value from settings where key = ?').get(key) as { value: string } | undefined)?.value ?? 'null') } catch { return null } }
    const shown = read('sidebarShown')
    if (Array.isArray(shown) && !shown.includes('questions')) db.prepare("update settings set value = ? where key = 'sidebarShown'").run(JSON.stringify([...shown, 'questions']))
    const order = read('sidebarOrder')
    if (Array.isArray(order) && !order.includes('questions')) {
      const at = order.indexOf('articles')
      db.prepare("update settings set value = ? where key = 'sidebarOrder'").run(JSON.stringify(at < 0 ? [...order, 'questions'] : [...order.slice(0, at + 1), 'questions', ...order.slice(at + 1)]))
    }
    db.prepare("insert or replace into settings (key, value) values ('sidebarQuestionsOnce', 'true')").run()
  }
  // Home went above the Inbox (the user, 20 Nov): an order kept from before with the Inbox over Home gets Home put just
  // above it, once; anything else in it stays where it was.
  if (!db.prepare("select 1 from settings where key = 'sidebarHomeFirstOnce'").get()) {
    let order: unknown = null
    try { order = JSON.parse((db.prepare("select value from settings where key = 'sidebarOrder'").get() as { value: string } | undefined)?.value ?? 'null') } catch { /* Unreadable: the default, which has it. */ }
    if (Array.isArray(order) && order.includes('home') && order.indexOf('inbox') >= 0 && order.indexOf('inbox') < order.indexOf('home')) {
      const rest = order.filter((one) => one !== 'home')
      const at = rest.indexOf('inbox')
      db.prepare("update settings set value = ? where key = 'sidebarOrder'").run(JSON.stringify([...rest.slice(0, at), 'home', ...rest.slice(at)]))
    }
    db.prepare("insert or replace into settings (key, value) values ('sidebarHomeFirstOnce', 'true')").run()
  }
  // Every page shows in the sidebar now, so a sidebar set up before gets them all, once.
  // Only which ones show goes back to the default; your order (sidebarOrder) stays.
  if (!db.prepare("select 1 from settings where key = 'sidebarAllOnce'").get()) {
    db.prepare("delete from settings where key = 'sidebarShown'").run()
    db.prepare("insert or replace into settings (key, value) values ('sidebarAllOnce', 'true')").run()
  }
  // Spellcheck off in every book once, the owner's own too: its red lines while writing go, and “Fix it” on picked words
  // (writing-help.tsx, Apple Intelligence) fixes spelling and grammar when asked (the owner, 17 Dec: "i dont really need
  // realtime spellcheck", "make spellcheck default to off on all books, including mine"). Turned on again, it stays on.
  if (!db.prepare("select 1 from settings where key = 'spellcheckOffOnce'").get()) {
    db.prepare("delete from settings where key = 'spellcheck'").run()
    db.prepare("insert or replace into settings (key, value) values ('spellcheckOffOnce', 'true')").run()
  }
  // A new book: "New" makes a blank page, as in Obsidian. The Queue's own move (reading-queue.ts) is marked done, so it does not add its page.
  if (newBook) {
    const put = db.prepare('insert or replace into settings (key, value) values (?, ?)')
    for (const [key, value] of Object.entries({ newMakes: 'page', queueShownOnce: true })) put.run(key, JSON.stringify(value))
  }
  // Every book's sidebar takes the one shape once (sidebar-shape.ts): writing first, then
  // Tasks and Calendar. What it showed, its order and the old growing sidebar's lists go.
  if (!db.prepare("select 1 from settings where key = 'sidebarShapeOnce'").get()) {
    db.prepare("delete from settings where key in ('sidebarShown', 'sidebarOrder', 'sidebarGrows', 'sidebarMet', 'sidebarRaised', 'sidebarWritingOnce')").run()
    db.prepare("insert or replace into settings (key, value) values ('sidebarShapeOnce', 'true'), ('queueShownOnce', 'true')").run()
  }

  // A write that may reach a milestone is looked at once it is done, and the
  // window it came from is the one that celebrates.
  /** The channels whose writes can make a task or tag one: a task's own, a note's (tasks made from its lines), tags', imports'. */
  const GATHERS_AFTER = /^(task|tasks|capture|captures|tag|tags|import|quick)[:-]/
  const handle = (channel: string, run: (...args: never[]) => unknown): void =>
    void ipcMain.handle(`haligtree:${channel}`, (event, ...args) => {
      const result = run(...(args as never[]))
      // A write that can make a task or give one a tag: a project gathering that tag takes it in (projects.ts
      // `gatherTagged`), whichever way it came, once the write is done.
      if (GATHERS_AFTER.test(channel)) void Promise.resolve(result).then(() => gatherTagged(), () => undefined)
      if (watches(channel)) void Promise.resolve(result).then((done) => celebrateAfter(channel, event.sender, args, done), () => undefined)
      return result
    })
  // Above zero while a batch writes many: each one's telling is left to the batch's one.
  let quiet = 0
  /** `tasks`: tasks and nothing else were written (captures.ts `changed`). */
  const write = <T>(result: T, what?: Change, tasks = false): T => (quiet || changed(what, tasks), result)
  /** The tier a card made while reading is kept in: a study card, or a gem when ⌥ was held or Settings says so. */
  // A card made while reading keeps its words as a passage too when ⌥ is held or Settings says so (kept things, 19 Dec).
  const keepsPassage = (gem = false): boolean => gem || settings().readCards === 'gem'

  // --- settings and privacy
  handle('settings', () => settings())
  // The confetti a goal reached plays, tried as it is chosen (Goals' Display, Settings).
  handle('confetti:try', () => void app.emit('haligtree:goal-made'))
  /**
   * How long each theme has been worn in this book, in seconds, by theme id (the owner, 16 Dec: "im curious to see what
   * themes i rarely use"). Kept with the book's settings, added to by the main window when a stretch ends (the theme
   * changed, the window left the front, the window closed), never on a timer. Counted from 16 Dec 2026, no backfill.
   */
  const themesWorn = (): Record<string, number> => {
    const row = db.prepare("select value from settings where key = 'themeWorn'").get() as { value: string } | undefined
    try {
      const kept = row ? (JSON.parse(row.value) as Record<string, number>) : {}
      return kept && typeof kept === 'object' ? kept : {}
    } catch {
      return {}
    }
  }
  handle('themes:worn', () => themesWorn())
  handle('themes:wore', (theme: string, seconds: number) => {
    if (typeof theme !== 'string' || !(seconds > 0)) return themesWorn()
    const all = themesWorn()
    all[theme] = (all[theme] ?? 0) + Math.round(seconds)
    // A count is in no list and no search: kept without moving the book's stamp or telling the windows (captures.ts).
    quietly(() => db.prepare("insert or replace into settings (key, value) values ('themeWorn', ?)").run(JSON.stringify(all)))
    return all
  })
  /** Which apps and pages notes came from. Empty until the switch is on. A private window never has a page stored. */
  handle('captures:from-stat', () => {
    if (!settings().captureApps) return { apps: [], pages: [] }
    const db = database()
    // Imports keep their file or service in `source` too (imported_at set): only notes caught in an app count.
    const apps = db.prepare("select source as name, count(*) as n from captures where ifnull(source, '') != '' and imported_at is null and status != 'discarded' group by source order by n desc limit 8").all() as { name: string; n: number }[]
    const pages = db.prepare("select page_url as url, count(*) as n from captures where ifnull(page_url, '') != '' and imported_at is null and status != 'discarded' group by page_url order by n desc limit 8").all() as { url: string; n: number }[]
    return { apps, pages }
  })
  // The welcome's Permissions step: alerts turned on, one sample sent at once, so macOS asks now (it asks on an app's
  // first notification) rather than in the middle of a task's time. A test run sends none to the screen: it counts it.
  let samples = 0
  handle('notify:sample', () => {
    samples += 1
    if (process.env.HALIGTREE_QA_AWAY || !Notification.isSupported()) return { sent: false, samples }
    new Notification({ title: APP_NAME, body: 'A task’s alert looks like this, at its time.', silent: !settings().sounds }).show()
    return { sent: true, samples }
  })
  db.exec('create table if not exists mcp_log (id integer primary key, at text not null, client text not null, what text not null)')
  const mcpBook = {
    // The search ⌘K has (book-find.ts), without anything private. Read out of the notes as they are stored, "text" or
    // "paragraph" gave twenty notes with no such word in them: every note's own JSON says both.
    search: async (query: string) => (await askReader('find', [bookStamp(), query, ['capture', 'goal'], { forOthers: true }]))
      .filter((one) => one.match !== 'near').slice(0, 20).map(({ id, label }) => ({ id, title: label.trim() || 'Note' })),
    read: (id: string) => {
      const cap = db.prepare(`select ${LABEL} as title, body, private from captures where id = ?`).get(id) as { title: string; body: string | null; private: number } | undefined
      const nug = cap ? undefined : db.prepare('select title, body, private from nuggets where id = ?').get(id) as { title: string; body: string | null; private: number } | undefined
      const row = cap ?? nug
      if (!row) return 'missing' as const
      if (row.private) return 'private' as const
      let body: unknown = row.body
      try { body = JSON.parse(row.body ?? 'null') } catch { /* as kept */ }
      return { title: row.title?.trim() || 'Note', text: plain(body) }
    },
    note: (client: string, what: string) => {
      db.prepare('insert into mcp_log (at, client, what) values (?, ?, ?)').run(new Date().toISOString(), client, what)
      db.prepare('delete from mcp_log where id not in (select id from mcp_log order by id desc limit 40)').run()
    }
  }
  if (settings().mcp) startMcp(mcpBook)
  handle('mcp:log', () => db.prepare('select at, client, what from mcp_log order by id desc limit 20').all())
  handle('settings:set', (patch: Partial<Settings>) => {
    const wasSafe = settings().safeMode
    // A setting is in no list and no search: kept without moving the book's stamp (captures.ts).
    quietly(() => {
      for (const [key, value] of Object.entries(patch))
        db.prepare('insert or replace into settings (key, value) values (?, ?)').run(key, JSON.stringify(value))
    })
    // Snoozed things, or the Passages folder, shown or hidden: every list looks again.
    if ('showSnoozed' in patch || 'showPassages' in patch) changed()
    if (patch.safeMode !== undefined && patch.safeMode !== wasSafe) safeModeTold(patch.safeMode)
    if ('stepAway' in patch || 'quietDesk' in patch || 'quietStart' in patch || 'quietEnd' in patch) stepAwayTold()
    // The focus keys from anywhere are taken only while the timer is on, so turning it on or off takes or frees them.
    if (patch.keys || 'focusTools' in patch) keysTold(settings().keys)
    // Spotlight's switch: notes put in or taken out now (spotlight.ts).
    if ('spotlight' in patch) app.emit('haligtree:spotlight')
    // Genres guessed (or set) for the books with none: begun now, and every window's shelf shows or drops the guesses.
    if ('suggestGenres' in patch || 'genresForMe' in patch) (app.emit('haligtree:suggest-genres'), changed())
    if ('mcp' in patch) patch.mcp ? startMcp(mcpBook) : stopMcp()
    if ('stickiesShown' in patch) stickiesTold()
    if ('spellcheck' in patch || 'spellLanguages' in patch) spelling()
    if ('openAtLogin' in patch) atLogin()
    if ('tempusDots' in patch) goalsTold()
    if ('focusShows' in patch || 'focusTools' in patch || 'pillSits' in patch) focusShowsTold()
    if ('inRecordings' in patch) recordingsTold()
    if ('appIcon' in patch) iconTold()
    // The Dock's number counts something else, or nothing: worn at once (index.ts wearBadge).
    if ('dockBadge' in patch) app.emit('haligtree:dock-badge')
    // The daily gem turned off: one that is up, or waiting in the strip, goes at once (index.ts gemDesk).
    if ('dailyGem' in patch) app.emit('haligtree:daily-gem')
    // The lock turned on or off: private notes are shut again, to be checked afresh (private-lock.ts).
    if ('privateLock' in patch) app.emit('haligtree:private-lock')
    // Celebrations turned on, or Giphy asked for other words: a few fetched now, so the next card has one ready.
    if ('giphyWords' in patch || 'giphyKey' in patch || patch.celebrate === true) warmGiphy(0)
    // A GIF pinned for a moment: kept downloaded straight away, so it plays offline.
    if ('giphyPins' in patch) keepPins(0)
    return write(settings())
  })
  // Spelling: the languages there are and the ones in use, and a word kept as
  // spelt right. One session serves every window, so it is set once.
  spelling()
  handle('spelling:languages', () => ({ all: session.defaultSession.availableSpellCheckerLanguages, on: spellingLanguages() }))
  // A note (a gem and a question too) in captures, a card or goal in nuggets, a task in tasks: as the window says.
  handle('private', (table: 'captures' | 'nuggets' | 'tasks', id: string, on: boolean) => {
    const result = db.prepare(`update ${table === 'nuggets' ? 'nuggets' : table === 'tasks' ? 'tasks' : 'captures'} set private = ? where id = ?`).run(on ? 1 : 0, id)
    // A task (privateFrom): its lists read again; it has no backup copy and no one row to tell.
    if (table === 'tasks') return write(result)
    // Made private, its plain-text backup copy goes at once.
    if (table !== 'nuggets') checkMarkdown(id)
    // Told which note it was, so the windows read that one row again rather than the whole book: made private, the
    // note showed so only after every list was laid out anew, a third of a second after the click (editor-stress).
    return write(result, { kind: table === 'nuggets' ? 'item' : 'capture', id })
  })
  // Where the backups go, for Settings to say plainly.
  handle('backups:where', () => backupDir().replace(homedir(), '~'))
  // When the last copy was made and whether backups are failing now, for Settings.
  handle('backups:status', () => backupStatus())
  // A copy made now, from Settings, rather than waiting for tonight's.
  handle('backups:now', async () => {
    if (!SANDBOX) await busy(() => backUpWatched(true))
    return backupStatus()
  })
  // Another folder for the backups (null: back to the usual place), and a copy made there at once, so you know it works.
  handle('backups:choose', async (usual: boolean) => {
    if (SANDBOX) return backupStatus()
    if (usual) chooseFolder(null)
    else {
      const { filePaths } = await dialog.showOpenDialog({ title: 'Choose where backups go', buttonLabel: 'Back up here', properties: ['openDirectory', 'createDirectory'] })
      if (!filePaths[0]) return null
      chooseFolder(filePaths[0])
    }
    await busy(() => backUpWatched(true))
    return backupStatus()
  })

  const copiesDir = (): string => join(backupDir(), 'database')
  const copyFileOf = (day: unknown): string | null => {
    const key = String(day ?? '')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null
    const file = join(copiesDir(), `haligtree-${key}.db`)
    return existsSync(file) ? file : null
  }
  /** Today's whole copy, so Settings can list it. The sandbox makes one too: a probe looks at its own book, never yours. */
  handle('snapshots:copy', async () => {
    const dir = copiesDir()
    await mkdir(dir, { recursive: true })
    const today = join(dir, `haligtree-${dayKey()}.db`)
    // As every daily copy is made (books.ts `copyBook`): under a passing name, read back and counted, then renamed in.
    // Written straight to its own name here, a quit mid-copy left a half copy standing as the day's.
    if (!existsSync(today)) await copyBook(join(app.getPath('userData'), 'haligtree.db'), today)
    return listSnapshots(dir)
  })
  handle('snapshots:list', () => listSnapshots(copiesDir()))
  handle('snapshots:rows', (day: unknown) => {
    const file = copyFileOf(day)
    return file ? snapshotRows(file) : []
  })
  handle('snapshots:read', (day: unknown, table: unknown, id: unknown) => {
    const file = copyFileOf(day)
    const which = table === 'nuggets' ? 'nuggets' : table === 'captures' ? 'captures' : null
    return file && which ? snapshotText(file, which, String(id ?? '')) : null
  })
  /** One note from a copy, written into the open book as its own note. The open book is left as it was apart from that one note. */
  handle('snapshots:bring', (day: unknown, table: unknown, id: unknown): { id: string; table: 'captures' | 'nuggets' } | null => {
    const file = copyFileOf(day)
    const which = table === 'nuggets' ? 'nuggets' : table === 'captures' ? 'captures' : null
    if (!file || !which) return null
    const row = snapshotRow(file, which, String(id ?? ''))
    if (!row) return null
    const db = database()
    // A gem or a question from a copy made before kept things: back as a note, remembered or asking, as they are now.
    if (which === 'nuggets' && (row.tier === 'nugget' || row.tier === 'question')) {
      const back = rememberedNote({ title: String(row.title ?? ''), kind: row.tier === 'question' ? 'question' : String(row.kind ?? 'note'), body: readKept(row.body as string | null),
        attribution: (row.attribution as string | null) ?? null, medium: (row.medium as string | null) ?? null, private: !!row.private, remember: row.tier !== 'question' })
      changed()
      return { id: back.id, table: 'captures' }
    }
    const live = (db.prepare(`pragma table_info(${which})`).all() as { name: string }[]).map((col) => col.name)
    const cols = live.filter((name) => name !== 'id' && name !== 'number' && name in row)
    const newId = randomUUID()
    const number = which === 'captures' && live.includes('number') ? Number((db.prepare('select coalesce(max(number), 0) + 1 as n from captures').get() as { n: number }).n) : null
    const names = ['id', ...cols, ...(number != null ? ['number'] : [])]
    const cell = (value: unknown): string | number | bigint | null | Uint8Array => {
      if (value == null) return null
      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'bigint' || value instanceof Uint8Array) return value
      return String(value)
    }
    const values = [newId, ...cols.map((name) => cell(row[name])), ...(number != null ? [number] : [])]
    try {
      db.prepare(`insert into ${which} (${names.join(', ')}) values (${names.map(() => '?').join(', ')})`).run(...values)
    } catch (error) {
      console.error('Bringing a note back failed:', error)
      return null
    }
    changed()
    return { id: newId, table: which }
  })
  // Undo of a bring: `table` is the one the bring said it went into (an old gem comes back as a note).
  handle('snapshots:unbring', (table: unknown, id: unknown) => {
    const which = table === 'nuggets' || table === 'captures' ? table : null
    if (!which) return false
    database().prepare(`delete from ${which} where id = ?`).run(String(id ?? ''))
    changed()
    return true
  })
  /**
   * The copy becomes a new book on the shelf. The open book is never replaced.
   * The sandbox refuses: a new book would be written into the real shelf.
   */
  handle('snapshots:restore', async (day: unknown): Promise<string | { failed: string } | null> => {
    if (SANDBOX) return null
    const file = copyFileOf(day)
    if (!file) return null
    const id = `b-${randomBytes(5).toString('hex')}`
    const folder = bookRoot(id)
    // Copied under a passing name and counted against the copy, table by table, before it is renamed in and put on
    // the shelf: a quit or a full disk mid-restore leaves no half book standing, and nothing goes on the shelf unproven.
    const part = join(folder, `haligtree.db.${process.pid}.part`)
    try {
      await mkdir(folder, { recursive: true })
      await copyFile(file, part)
      const short = differences(file, part)
      if (short.length) throw new Error(`the restored book did not match its copy (${short.slice(0, 3).join(', ')})`)
      // Its pictures and files too, or every picture in the new book is a broken frame: those kept with the backups,
      // then the open book's own. Named by their contents, so one already there is the same file; cloned, not copied.
      for (const from of [join(backupDir(), 'assets'), join(app.getPath('userData'), 'assets')])
        if (existsSync(from)) await cp(from, join(folder, 'assets'), { recursive: true, force: false, mode: constants.COPYFILE_FICLONE })
      await rename(part, join(folder, 'haligtree.db'))
    } catch (error) {
      await rm(folder, { recursive: true, force: true }).catch(() => undefined)
      console.error('Restore failed:', error)
      // A full disk or a folder that refuses is said in its own words, never as the sandbox's polite no.
      return { failed: why(error, 'the folder your books are kept in', 'the restored book') }
    }
    const shelf = readShelf()
    writeShelf({ ...shelf, books: [...shelf.books, { id, name: `Book from ${saidDay(String(day))}`, createdAt: new Date().toISOString() }] })
    return id
  })

  const removedBooks = (): string => join(SANDBOX ? backupDir() : backupBase(), 'deleted books')
  handle('deleted-books:list', async () => {
    await pruneDeleted(removedBooks())
    return listDeleted(removedBooks())
  })
  /** A deleted book back on the shelf, as a new book. Never over the open one. The sandbox refuses, same as a restore. */
  handle('deleted-books:bring', async (folder: unknown): Promise<string | { failed: string } | null> => {
    if (SANDBOX) return null
    const name = safeFolder(String(folder ?? ''))
    const from = name && join(removedBooks(), name, 'haligtree.db')
    if (!from || !existsSync(from)) return null
    const id = `b-${randomBytes(5).toString('hex')}`
    const dest = bookRoot(id)
    try {
      await mkdir(dest, { recursive: true })
      await cp(join(removedBooks(), name), dest, { recursive: true })
    } catch (error) {
      await rm(dest, { recursive: true, force: true }).catch(() => undefined)
      console.error('Bring back failed:', error)
      return { failed: why(error, 'the folder your books are kept in', 'the book') }
    }
    const shelf = readShelf()
    const title = deletedName(name) || 'A book'
    writeShelf({ ...shelf, books: [...shelf.books, { id, name: title, createdAt: new Date().toISOString() }] })
    return id
  })
  handle('deleted-books:drop', async (folder: unknown) => {
    const name = safeFolder(String(folder ?? ''))
    if (!name || !existsSync(join(removedBooks(), name))) return false
    await rm(join(removedBooks(), name), { recursive: true, force: true })
    return true
  })

  // A few capture fields set one at a time from the properties column.
  const CAPTURE_FIELDS = { attribution: 'attribution', medium: 'medium', capturedAt: 'captured_at', origin: 'origin_id', weather: 'weather' } as const
  // Many at once, from a selection: a tag added to each, or one date for all,
  // for filling in when a batch of old things was really written.
  handle('captures:bulk', (ids: string[], change: { tag?: string; capturedAt?: string }) => {
    // One write for the lot: a hundred rows are one change, not a hundred.
    atomically(() => { for (const id of ids) {
      if (change.capturedAt) db.prepare('update captures set captured_at = ? where id = ?').run(change.capturedAt, id)
      if (!change.tag) continue
      // Gone meanwhile, from another window: nothing to tag. The tag stays in Properties, as one added on the note does, and the words are left as they were.
      const row = db.prepare('select fields from captures where id = ?').get(id) as { fields: string | null } | undefined
      if (!row) continue
      const next = keptWith(row.fields, change.tag)
      if (next.added) db.prepare('update captures set fields = ? where id = ?').run(next.fields, id)
      // #bit makes it private, as typed does (kept-tags-do.ts).
      keptTagsDo(db, 'captures', id, row.fields, next.fields)
    } })
    return write(ids.length)
  })
  // One task from several notes: each is linked from it, so the task can say why it exists. Any note not in the Bin
  // takes part, wherever it is kept; only one still in the Inbox is moved on by it (its exit, 'resolved'), and
  // `resolved` says which were, so the undo opens those and no others (the owner, 18 Dec: no "artificial seperateion").
  handle('tasks:from', (ids: string[], text: string) => {
    const status = (id: string): string | undefined => (db.prepare('select status from captures where id = ?').get(id) as { status: string } | undefined)?.status
    const open = ids.filter((id) => { const now = status(id); return !!now && now !== 'discarded' })
    if (!open.length) return null
    const inbox = open.filter((id) => status(id) === 'open')
    const task = addTask(String(text), open[0])
    if (open.length === 1) carryBody(task, open[0])
    for (const id of open) db.prepare('insert or ignore into task_links (task_id, item_id) values (?, ?)').run(task.id, id)
    for (const id of inbox) db.prepare("update captures set status = 'resolved' where id = ? and status = 'open'").run(id)
    // A new one's notes list each capture as a link, so what it is made of is one click away.
    if (!task.existed && open.length > 1) {
      const rows = open.map((id) => db.prepare(`select id, number, ${LABEL} as label from captures where id = ?`).get(id) as { id: string; number: number | null; label: string })
      const line = (content: unknown[]): unknown => ({ type: 'paragraph', content })
      const notes = { type: 'doc', content: [
        line([{ type: 'text', text: `Made from ${num(rows.length)} captures:` }]),
        { type: 'bulletList', content: rows.map((row) => ({ type: 'listItem', content: [line([{ type: 'noteLink', attrs: { id: row.id, label: row.label || 'Untitled', key: row.number ? `${NOTE_KEY}-${row.number}` : '' } }])] })) }
      ] }
      db.prepare('update tasks set notes = ? where id = ? and notes is null').run(JSON.stringify(notes), task.id)
    }
    return write({ ...task, resolved: inbox })
  })
  handle('capture:set', (id: string, field: keyof typeof CAPTURE_FIELDS, value: string | number | null) => {
    const column = CAPTURE_FIELDS[field]
    if (!column) return null
    return write(db.prepare(`update captures set ${column} = ? where id = ?`).run(value, id))
  })
  // A capture made while a session runs belongs to it: what you noticed while
  // doing the work is the work's record too.
  handle('capture:session', (id: string) => {
    db.prepare(`update captures set session_id = (select id from sessions where ended_at is null and ${FOCUSED} order by started_at desc limit 1) where id = ?`).run(id)
  })

  // --- the capture exits
  // Remember: the note itself is marked (kept things, 19 Dec: a gem is a note marked to remember). Nothing is copied
  // and nothing moves: remembering and keeping are two actions, so a note in the Inbox stays there until it is kept.
  // A word is asked as a card, so it needs its meaning, its "Meaning or answer" property.
  const promote = (id: string, line?: string, bare = false): string | null => {
    const capture = db.prepare(`select kind, body, private, attribution, status, remembered_at as marked, ${LABEL} as title from captures where id = ?`).get(id) as Record<string, string | null> | undefined
    if (!capture) return null
    // Not one in the Bin, and once only: marked twice is still one gem.
    if (capture.status === 'discarded' || capture.marked) return 'not-open'
    // A quote's whole claim is "someone said this", so it is not remembered until it says who. A name in its words
    // ("…" - Alan Kay) is only offered as the answer when asked, never saved without asking.
    if (capture.kind === 'quote' && !capture.attribution) return 'needs-source'
    // Nor until it says something in your own words: those words become its first thought. Asked, never forced:
    // passed over (`bare`), it is remembered with no line beside it.
    if (capture.kind === 'quote' && !line?.trim() && !bare) return 'needs-words'
    // A goal kept is a goal: on the Goals page, aiming for the day its words name, or a month on.
    if (capture.kind === 'goal') {
      const named = dateIn(capture.title ?? '')
      const target = dayKey(named && named.getTime() > Date.now() ? named : startOfDay(30))
      const goal = randomUUID()
      db.prepare("insert into nuggets (id, capture_id, tier, kind, title, body, why, goal_at, goal_from, goal_color, private, created_at, updated_at) values (?, ?, 'goal', 'note', ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run(goal, id, cut(String(capture.title ?? '').trim(), 300) || 'Untitled', capture.body ?? 'null', line?.trim() || null, target, dayKey(), freeGoalColor(), capture.private, now(), now())
      db.prepare("update captures set status = 'promoted' where id = ? and status = 'open'").run(id)
      goalPassed(goal)
      goalsTold()
      return write(goal)
    }
    // A term's meaning is its "Meaning or answer" property. Without one, asked for here; a meaning given (`line`) is written there.
    if (capture.kind === 'word') {
      if (!meaningOf(id) && !line?.trim()) return 'needs-meaning'
      if (!meaningOf(id)) meaningInto(id, line!.trim())
    }
    const at = now()
    db.prepare("update captures set remembered_at = ?, mode = coalesce(mode, 'encounter') where id = ?").run(at, id)
    // A term is asked: its card, asking the term and answering with its meaning, kept in step with its words.
    if (capture.kind === 'word') termCard(db, id)
    // Anything else's line is its first thought, of the mark's own moment: by that the mark's Undo knows it.
    else if (line?.trim()) db.prepare('insert into glosses (id, item_id, body, created_at) values (?, ?, ?, ?)').run(randomUUID(), id, line.trim(), at)
    return write(id, { kind: 'capture', id })
  }
  handle('promote', promote)
  // A term's meaning, read and written where it lives: its "Meaning or answer" property (`definition`), never its words,
  // which are the person's own (the owner, 19 Dec: "for terms, the body then becomes the place i choose to brain dump").
  const fieldsOf = (id: string): { fields: string | null } | undefined => db.prepare("select fields from captures where id = ? and kind = 'word'").get(id) as { fields: string | null } | undefined
  const meaningOf = (id: string): string => termOf(null, fieldsOf(id)?.fields).meaning
  /** The meaning written into the property, only where it has none yet; gives back the properties as they were, or null. */
  const meaningInto = (id: string, meaning: string): { was: string | null } | null => {
    const row = fieldsOf(id)
    const said = meaning.replace(/\s+\n/g, '\n').trim()
    if (!row || !said || termOf(null, row.fields).meaning) return null
    const fields = { ...(JSON.parse(row.fields ?? 'null') as Record<string, unknown> | null), definition: said }
    db.prepare('update captures set fields = ? where id = ?').run(JSON.stringify(fields), id)
    termCard(db, id)
    return { was: row.fields }
  }
  // Taken from the dictionary's offer, or asked for and given: written as its meaning. Gives back what Undo puts back.
  handle('term:meaning', (id: string, meaning: string) => {
    const done = meaningInto(id, String(meaning ?? ''))
    return done ? write(done, { kind: 'capture', id }) : null
  })
  handle('term:meaning:undo', (id: string, was: string | null) => {
    db.prepare("update captures set fields = ? where id = ? and kind = 'word'").run(was, id)
    termCard(db, id)
    return write(true, { kind: 'capture', id })
  })
  // The Undo of a mark just made: it comes off with the thought it was given, as if never marked. Thoughts added since stay.
  // A source asked for only to remember it (`forgetWho`) goes too: it had none before.
  handle('promote:undo', (captureId: string, gemId: string, forgetWho = false) => {
    if (gemId === captureId) {
      db.prepare('delete from glosses where item_id = ? and created_at = (select remembered_at from captures where id = ?)').run(captureId, captureId)
      stopGem(db, captureId)
    } else {
      // A goal made from it: the goal goes, and the note is in the Inbox again.
      db.prepare('delete from glosses where item_id = ?').run(gemId)
      db.prepare("delete from nuggets where id = ? and capture_id = ? and tier = 'goal'").run(gemId, captureId)
      db.prepare("update captures set status = 'open' where id = ? and status = 'promoted'").run(captureId)
    }
    if (forgetWho) db.prepare('update captures set attribution = null where id = ?').run(captureId)
    return write(true)
  })
  // “Stop remembering”, and with `was` its Undo: the mark is put back as it stood.
  handle('forget', (id: string, was?: Stopped) => write(was ? (unstopGem(db, id, was), was) : stopGem(db, id), { kind: 'capture', id }))
  // A note's synced lines: for each of its lines shown live in other notes ("Copy as synced", a `noteEmbed` with a
  // `block`), the notes it is shown in, so the line can say where else it lives. Asked once as the note opens.
  handle('synced:in', (id: string) => {
    const wanted = `%${id}"%`
    const rows = [
      ...(db.prepare(`select 'capture' as type, id, ${LABEL} as title, body from captures where status != 'discarded' and body like '%"noteEmbed"%' and body like ?`).all(wanted) as { type: string; id: string; title: string; body: string }[]),
      ...(db.prepare(`select tier as type, id, title, body from nuggets where binned_at is null and body like '%"noteEmbed"%' and body like ?`).all(wanted) as { type: string; id: string; title: string; body: string }[])
    ]
    const out: Record<string, { type: string; id: string; title: string }[]> = {}
    type Node = { type?: string; attrs?: Record<string, unknown>; content?: Node[] }
    for (const row of rows) {
      if (row.id === id) continue
      const blocks = new Set<string>()
      const walk = (node: Node | undefined): void => {
        if (!node || typeof node !== 'object') return
        const to = String(node.attrs?.id ?? '')
        if (node.type === 'noteEmbed' && node.attrs?.block && (to === id || to.endsWith(`:${id}`))) blocks.add(String(node.attrs.block))
        node.content?.forEach(walk)
      }
      try {
        walk(JSON.parse(row.body))
      } catch {
        continue
      }
      for (const block of blocks) (out[block] ??= []).push({ type: row.type, id: row.id, title: row.title || 'New note' })
    }
    return out
  })
  // Where something came from and what it became, for a note's Details and under a card in Review: every note's words are
  // looked through for it, so the reading thread does it (book-lineage.ts).
  handle('lineage', (id: string) => askReader('lineage', [id]))
  // Backlinks the way Obsidian lists them under a note (book-mentions.ts), read on the reading thread: they read
  // every note in the book. One ask a window: a newer one from the same window takes the older's place (a note you
  // have already left is not matched to the end; one saved again is answered once, with the newer reading).
  const { titleOf } = bookMentions(db, timed)
  const NO_MENTIONS = { linked: [], unlinked: [], out: [], named: [], more: { unlinked: false, named: false }, me: 'capture' }
  const asked = new Map<number, { id: string; found: Promise<unknown> }>()
  ipcMain.handle('haligtree:mentions', (event, id: string) => {
    const from = event.sender
    const slot = `mentions:${from.id}`
    if (!asked.has(from.id)) from.once('destroyed', () => (asked.delete(from.id), leftReader(slot)))
    leftReader(slot)
    const mine: { id: string; found: Promise<unknown> } = { id, found: null as never }
    asked.set(from.id, mine)
    mine.found = askReader('mentions', [id], slot).then((found) => {
      if (found) return found
      const newer = asked.get(from.id)
      return newer && newer !== mine && newer.id === id ? newer.found : NO_MENTIONS
    })
    return mine.found
  })
  // Turn the first plain mention of a note in another into a real link.
  handle('mention:link', (sourceType: string, sourceId: string, targetId: string) => {
    const me = titleOf(targetId)
    if (!me) return false
    const table = sourceType === 'capture' ? 'captures' : 'nuggets'
    const row = db.prepare(`select body from ${table} where id = ?`).get(sourceId) as { body: string } | undefined
    if (!row?.body) return false
    const stored = JSON.parse(row.body) as Doc | string | null
    // A body kept as plain text becomes a document, a paragraph a line.
    const doc: Doc = typeof stored === 'string'
      ? { type: 'doc', content: stored.split('\n').map((line) => ({ type: 'paragraph', content: line ? [{ type: 'text', text: line }] : [] })) }
      : stored ?? { type: 'doc', content: [] }
    const own = nameFrom(targetId, me.title)
    if (!own) return false
    const one = new NameBook([own], everyday)
    let done = false
    // The words the mention was found by (name-match.ts): whole words, never in code or a link. First where they read
    // as the name; then, a name set apart by bold or italics (a piece of its own), wherever they stand.
    const walk = (node: Doc, strict: boolean): void => {
      if (done || !node.content || node.type === 'codeBlock') return
      const next: Doc[] = []
      for (const child of node.content) {
        const hit = !done && child.type === 'text' && !unlinkable(child) ? one.find([child.text ?? ''], new Set(), strict)[0] : undefined
        if (!hit) {
          next.push(child)
          walk(child, strict)
          continue
        }
        const text = child.text ?? ''
        if (hit.from > 0) next.push({ ...child, text: text.slice(0, hit.from) })
        // A gem is linked as `tier:id`, the way @ links them; a note by its bare id. The words stay as written ("protocols").
        next.push({ type: 'noteLink', attrs: { id: me.link, label: me.title, key: me.key, ...(hit.words !== me.title ? { text: hit.words } : {}) } })
        if (hit.to < text.length) next.push({ ...child, text: text.slice(hit.to) })
        done = true
      }
      node.content = next
    }
    walk(doc, true)
    if (!done) walk(doc, false)
    if (!done) return false
    // Captures keep no edit time; gems do.
    if (table === 'captures') db.prepare('update captures set body = ? where id = ?').run(JSON.stringify(doc), sourceId)
    else db.prepare('update nuggets set body = ?, updated_at = ? where id = ?').run(JSON.stringify(doc), now(), sourceId)
    // The words as they were and as they are now, for Undo to put back.
    return write({ was: row.body, linked: JSON.stringify(doc) })
  })
  // Undo for the above: the other note's words as they were, if nothing else changed them since.
  handle('mention:unlink', (sourceType: string, sourceId: string, was: string, linked: string) => {
    const table = sourceType === 'capture' ? 'captures' : 'nuggets'
    const row = db.prepare(`select body from ${table} where id = ?`).get(sourceId) as { body: string } | undefined
    if (!row || typeof was !== 'string') return false
    if (linked && row.body !== linked) return false
    db.prepare(`update ${table} set body = ? where id = ?`).run(was, sourceId)
    return write(true)
  })

  // What @ offers besides notes: gems, questions and goals by name.
  // Every gem's and page's name is read for it, so it is asked of the reading thread (reader.ts, book-find.ts).
  handle('items:find', (query: unknown) => askReader('items', [query]))
  // "New page" in Writing: a note of your own from nothing (notes on linear algebra, say), kept in Writing, never in the
  // Inbox: in the folder you are in (`folder`), or at Writing's top. Its id is a note's (a capture's), opened as one.
  handle('article:new', (folder?: string | null) => {
    const inFolder = typeof folder === 'string' && db.prepare("select 1 from note_groups where id = ? and list = 'folders'").get(folder) ? folder : null
    return write(keptNote({ folder: inFolder }).id)
  })
  // Resolve elsewhere: the capture becomes a task, and remembers it did.
  // `plain`: words the box was told to keep as plain text ("tomorrow", "p1"),
  // by where they sit in its first line, with the words, so a name read a
  // little differently here still finds them.
  // A capture made a task: captureToTask, the one way, which a to-do brought in from outside takes too.
  handle('toTask', (id: string, plain?: { from: number; to: number; text: string }[], whole?: boolean) => {
    const made = captureToTask(id, plain, whole)
    return made && made !== 'not-open' && !('mixed' in made) ? write(made) : made
  })
  // Before quick capture sends a task, for its "This will" line: the open task it would join (toTask's own addTask),
  // the note named as it will be (label(), its first line), or null.
  handle('taskTwin', (doc: unknown, plain?: { from: number; text: string }[]) => {
    const { title } = db.prepare("select label('', ?, 0) as title").get(JSON.stringify(doc ?? null)) as { title: string }
    return (title && taskOf(title, keptIn(title, plain)).twin?.title) || null
  })

  // Not hidden until a later day, nor back from it today (Home has that one): a letter to future
  // you ("@1y") never turns up early as an old card or a hint.
  const SHOWN = "coalesce(snoozed_until, '') < date('now', 'localtime')"
  // Three open captures, leaning old: the rot sampler. Random, so a sample and
  // never a queue to finish. Gated: nothing in safe mode, no private ones in
  // quiet hours.
  ipcMain.handle('captures:rot', () => {
    const { blackout, held } = gate()
    if (blackout) return []
    // Not one whose gem was a hint in the last three days, and the same the
    // other way: the same thing twice in a row is a nag, not a surprise.
    const rot = db
      .prepare(
        // Fair by kind, as the hints are: each kind's own best first, then taken
        // in turns, so a pile of bits cannot fill every card.
        `select * from (select ${LIST}, body, back_at as backAt, row_number() over (partition by kind order by (julianday('now') - julianday(${AGED}) + 1) * (abs(random()) % 1000) desc) as turn
         from captures where status = 'open' and archived_at is null and back_at is null and ${OWED} < ? and ${SHOWN} ${held ? 'and 0' : ''}
         and id not in (select nugget_id from hint_events where shown_at >= ?))
         order by turn, abs(random()) limit ${rotAtOnce()}`
      )
      // Only what has sat a day: anything newer is in the list right below,
      // and a card for it would only say the same thing twice.
      .all(ago(1), ago(3))
      .map(body)
    return rot
  })

  // One hint: a gem or article, picked at random but leaning towards the
  // ones not seen for longest and the ones voted up. Logged, so a stop rate can
  // be worked out. Gated like everything else that arrives unasked.
  ipcMain.handle('hints:next', () => {
    const { blackout, held } = gate()
    if (blackout) return null
    // A third of the time, a note-to-self on rotation: the one that has gone
    // longest unseen, unconditionally. Otherwise a weighted random encounter.
    const pushed = Math.random() < 1 / 3
      ? (db.prepare(`select id, id as captureId, kind, title, body from captures where ${GEM_NOTE} and mode = 'pushed' and kind != 'question' and archived_at is null and coalesce(surfaced_at, '') < ? and private = 0
          order by coalesce(surfaced_at, '') limit 1`).get(ago(3)) as Record<string, string> | undefined)
      : undefined
    // Half the time, or always while there are few gems, an old capture
    // still open: the link you meant to read, the thing you meant to look up.
    // Never one a rot card showed in the last three days.
    const few = (db.prepare(`select count(*) n from captures where ${GEM_NOTE}`).get() as { n: number }).n < 20
    // Fair by kind: a kind is drawn first, each with the same chance, and
    // then one of its captures, so three hundred bits do not crowd out the
    // dozen links and words. Within a kind, older and voted-up come first.
    const candidates = `from captures where status = 'open' and remembered_at is null and archived_at is null and coalesce(surfaced_at, '') < ? and ${SHOWN}
      and ${OWED} < ? and private = 0 ${held ? 'and 0' : ''}
      and id not in (select nugget_id from hint_events where shown_at >= ?)
      and ${LABEL} not like 'http%'`
    // A bare address says nothing at a glance: a link comes up as a hint once
    // it has a name, its page's or yours.
    const kinds = (db.prepare(`select distinct kind ${candidates}`).all(ago(3), ago(7), ago(3)) as { kind: string }[]).map((row) => row.kind)
    const kind = kinds[Math.floor(Math.random() * kinds.length)]
    const old = !pushed && kind && (few || Math.random() < 0.5)
      ? (db.prepare(`select id, id as captureId, kind, title, body ${candidates} and kind = ?
          order by (julianday('now') - julianday(${AGED})) * surfacing_weight * (abs(random()) % 1000) desc limit 1`).get(ago(3), ago(7), ago(3), kind) as Record<string, string> | undefined)
      : undefined
    // Gems the same way: a kind drawn first, then one of its own.
    const kept = `from captures where ${GEM_NOTE} and archived_at is null and coalesce(mode, 'encounter') != 'pushed' and kind != 'question' and coalesce(surfaced_at, '') < ? and private = 0`
    const keptKinds = (db.prepare(`select distinct kind ${kept}`).all(ago(3)) as { kind: string }[]).map((row) => row.kind)
    const keptKind = keptKinds[Math.floor(Math.random() * keptKinds.length)]
    const hint = pushed ?? old ?? (keptKind === undefined ? undefined : db
      .prepare(
        `select id, id as captureId, kind, title, body ${kept} and kind is ?
         order by (julianday('now') - julianday(coalesce(surfaced_at, '2000-01-01'))) * surfacing_weight * (abs(random()) % 1000) desc
         limit 1`
      )
      .get(ago(3), keptKind) as Record<string, string> | undefined)
    if (!hint) return null
    // Both are notes, so the card is told which it is: a gem (pushed, or drawn from the gems), or a note still in the Inbox.
    return { ...body(hint), gem: !old }
  })
  // Older notes the app has put on your screen (lib/shown.ts), told once they are really there, never as they are picked:
  // a hint is picked while quick capture is still away. `rests`: a hint, or one of Home's to tidy, not to come up again
  // for a few days; a note's one "last seen" is `surfaced_at`, the Feed's too (kept things).
  // Kept quietly (captures.ts): no list, search or kept answer reads it, and moving the book's stamp for it read every
  // list again after each hint (a big book's Inbox, files and focus totals, on every page).
  makeShownDays(db)
  makeDailyGems(db)
  const shown = (ids: string[], rests: boolean): void => quietly(() => {
    keepShown(db, dayKey(), ids)
    if (rests) for (const id of ids) db.prepare('update captures set surfaced_at = ? where id = ?').run(now(), id)
  })
  handle('shown', (ids: string[], rests?: boolean) => void (Array.isArray(ids) && shown(ids.map(String), rests === true)))
  // A hint on the screen: its line in the record of hints, for how long it stayed and what you made of it.
  handle('hints:shown', (id: string): number => {
    shown([String(id)], true)
    return Number(quietly(() => db.prepare('insert into hint_events (nugget_id, shown_at) values (?, ?)').run(String(id), now())).lastInsertRowid)
  })
  // Dwell: how long the hint was in front of you before the window went. The
  // signal every hint produces, where a vote is the rare one.
  // A card picked while quick capture was hidden, asked again as it shows: still in sight? (The owner, 18 Dec: Start
  // fresh archived everything, and the box then showed a gem it had picked before.)
  handle('hints:alive', (id: string) =>
    !!db.prepare("select 1 from captures where id = ? and archived_at is null and (status = 'open' or (remembered_at is not null and status != 'discarded'))").get(id))
  ipcMain.handle('hints:dwell', (_event, event: number, ms: number) =>
    void quietly(() => db.prepare('update hint_events set dwell_ms = ? where rowid = ? and dwell_ms is null').run(Math.round(ms), event)))
  // The hint rate, tuned by its own instrument: if hints have stopped stopping
  // you (under one in ten over the last month, with enough shown to tell),
  // half as many are shown. Legible: it says so, rather than going quiet.
  handle('hints:rate', () => {
    const { hintRate } = settings()
    const { shown, stopped } = db.prepare(
      "select count(*) shown, sum(reaction = 'up' or dwell_ms >= 4000) stopped from hint_events where shown_at >= ?"
    ).get(ago(30)) as { shown: number; stopped: number | null }
    const low = shown >= 20 && (stopped ?? 0) / shown < 0.1
    return { rate: low ? hintRate / 2 : hintRate, tuned: low, shown, stopped: stopped ?? 0 }
  })
  // Up makes it come back more, down less. Never a schedule, never a grade.
  ipcMain.handle('hints:react', (_event, event: number, id: string, reaction: 'up' | 'down') => {
    // Up: this one comes back half as often again; down, two-thirds as often.
    // A hint is a gem or an old capture, so whichever it is.
    db.prepare('update captures set surfacing_weight = surfacing_weight * ? where id = ?').run(reaction === 'up' ? 1.5 : 1 / 1.5, id)
    quietly(() => db.prepare('update hint_events set reaction = ? where rowid = ?').run(reaction, event))
  })

  // --- gems and articles
  // A gem with no name of its own is named from its words, or for what it holds.
  // `line`: one still called the “Untitled” it began with shows its first line in lists instead.
  // A fill-in-the-blank card named by its question ("E = _____.") is listed by its whole sentence, its words' first
  // line: the blank belongs to Review alone.
  const ITEM = `id, tier, kind, case when instr(title, '_____') > 0 then coalesce(nullif(label('', body), ''), title) else gem_name(title, body) end as title, case when trim(coalesce(title, '')) in ('', 'Untitled') then label('', body) end as line, prompt, private, pinned_at as pinnedAt, due_at as dueAt, suspended,
    state is not null as reviewed, created_at as createdAt, updated_at as updatedAt, capture_id as captureId, remind_at as remindAt,
    (select count(*) from review_log where item_id = nuggets.id and grade = 1 and first = 0) as lapses, attribution, medium, context, mode, superseded_by as supersededBy, archived_at as archivedAt, revisions, why,
    closed_at as closedAt, closed_how as closedHow, case when closed_how = 'answered' then nullif(trim(answer), '') end as answer, passage, (select count(*) from glosses where item_id = nuggets.id) as clues,
    goal_at as goalAt, goal_from as goalFrom, goal_beacon as beacon, goal_color as goalColor, goal_icon as goalIcon, goal_done as goalDone, closed_why as closedWhy, case when tier = 'goal' then ${goalTouched('nuggets.id')} else (select max(created_at) from glosses where item_id = nuggets.id) end as lastLog, line_of as lineOf, starred_at as starredAt, fields, unsorted, nullif(deck, '') as deck,
    coalesce((select remembered_at is not null from captures where captures.id = nuggets.capture_id), 0) as gem,
    coalesce(nullif(page_url, ''), (select page_url from captures where captures.id = nuggets.capture_id)) as pageUrl, case when nullif(page_url, '') is not null then page_name else (select window_title from captures where captures.id = nuggets.capture_id and page_url is not null) end as pageName`
  /** A kept note's card, where it is asked: its prompt, due day and the rest (a card made from the note, not a line in it). */
  const CARD_OF = (column: string): string => `(select ${column} from nuggets k where k.tier = 'card' and k.capture_id = captures.id and k.line_of is null order by k.created_at limit 1)`
  /**
   * A gem or a question as Gems and Questions list it: a note (kept things, 19 Dec), opened and sent as one (`type`
   * 'capture'), a gem by its mark (`rememberedAt`), a question by its kind. With its card's prompt and due day where it
   * is asked, and a term's state and meaning (book-words.ts).
   */
  const KEPT_ROW = `id, 'capture' as type, kind, ${LABEL} as title, ${CARD_OF('prompt')} as prompt,
    private, pinned_at as pinnedAt, ${CARD_OF('due_at')} as dueAt, coalesce(${CARD_OF('suspended')}, 0) as suspended, ${CARD_OF('state')} is not null as reviewed,
    coalesce(remembered_at, captured_at) as createdAt, captured_at as capturedAt, coalesce(edited_at, captured_at) as updatedAt, origin_id as captureId, remind_at as remindAt,
    coalesce((select count(*) from review_log where item_id = ${CARD_OF('id')} and grade = 1 and first = 0), 0) as lapses, attribution, medium, context, mode,
    superseded_by as supersededBy, archived_at as archivedAt, revisions, why, closed_at as closedAt, closed_how as closedHow,
    case when closed_how = 'answered' then nullif(trim(answer), '') end as answer, passage, (select count(*) from glosses where item_id = captures.id) as clues,
    (select max(created_at) from glosses where item_id = captures.id) as lastLog, starred_at as starredAt, fields, status = 'open' as unsorted,
    page_url as pageUrl, window_title as pageName, remembered_at as rememberedAt, question_pinned_at as questionPinnedAt, named, status,
    ${LOOKUP} as lookup, ${MEANING} as meaning`
  // One list, kept until anything at all is written (a page asks for goals, questions and gems three or four times as
  // it draws; each ask read the whole table past every note's words: 60 to 116 ms of main on a big book).
  const listsKept = new Map<string, { changes: number; rows: unknown }>()
  const keptList = (name: string, read: () => unknown): unknown => {
    const changes = writes()
    const kept = listsKept.get(name)
    if (kept?.changes === changes) return kept.rows
    const rows = read()
    listsKept.set(name, { changes, rows })
    return rows
  }
  // Goals, cards and decks: rows of their own (nuggets).
  handle('items', (tier: string) =>
    keptList(`items:${tier}`, () => (['goal', 'card', 'deck'].includes(tier) ? db.prepare(`select ${ITEM} from nuggets where tier = ? and binned_at is null order by created_at desc`).all(tier) : [])))
  // Gems: the notes marked to remember, newest mark first.
  handle('gems', () => keptList('gems', () => db.prepare(`select ${KEPT_ROW} from captures where ${GEM_NOTE} order by remembered_at desc`).all()))
  // Questions: the notes of the kind 'question'. A question's row says its answer (`answer`, kept on it as it was
  // answered) and when it may come back to you: a fortnight after it last did (question:back), or any day if it never has.
  handle('questions', () => keptList('questions', () => {
    const rows = db.prepare(`select ${KEPT_ROW}, body from captures where ${QUESTION_NOTE} order by captured_at desc`).all() as { id: string; body: string | null; named: number; clues: number }[]
    const back = new Map((db.prepare("select nugget_id as id, max(shown_at) as at from hint_events where nugget_id in (select id from captures where kind = 'question') group by nugget_id").all() as { id: string; at: string }[]).map((one) => [one.id, one.at]))
    // Its clues: the lines and links under it, and any it kept before its clues were its words.
    return rows.map(({ body, ...row }) => ({ ...row, clues: clueCount(body, !!row.named) + (row.clues ?? 0), backAt: back.get(row.id) ?? null }))
  }))

  // --- the weekly digest: the seven days to now, caught, kept, reviewed and finished. Nothing leaves the Mac.
  // The week as Wrapped reads it, Monday to now (dates.ts weekStart), so its card and its wrap count the same days.
  // Counted by the one count of a span (counts.ts, work list 303), so Home's week card, Close the week, Stats and the
  // digest say the same numbers: caught = captures, kept = gems and pages, reviewed = reviews, finished = tasks done.
  type Week = { caught: number; kept: number; pages: number; reviewed: number; finished: number; lifted: { passages: number; notes: number }; from: string }
  // Bounded as Stats bounds "This week" (counts.ts spanBounds), so the two never count the same week differently: to now,
  // a stamp later in the week (a clock moved, a test set to Sunday evening) was in Stats and not here (week walk, 14 Dec).
  const digest = (from = spanBounds('week').from, to = spanBounds('week').to): Week => {
    const counted = countSpan(db, from, to)
    // Kept in one go, not over the week: ten or more gems lifted out of notes in the same minute (a pass over saved
    // links, each quoted passage a gem), said apart as what it was, never as a week of keeping (the owner, 29 Nov).
    const lifted = db.prepare(`select count(*) passages, count(distinct origin_id) notes from captures where remembered_at >= ? and remembered_at <= ? and ${LIFTED_NOTE} and status != 'discarded' and archived_at is null and origin_id is not null
      and substr(remembered_at, 1, 16) in (select substr(remembered_at, 1, 16) from captures where remembered_at >= ? and remembered_at <= ? and ${LIFTED_NOTE} and origin_id is not null group by 1 having count(*) >= 10)`).get(from, to, from, to) as { passages: number; notes: number }
    return { lifted, caught: counted.captures, kept: counted.gems + counted.pages, pages: counted.pages, reviewed: counted.reviews, finished: counted.tasksDone, from }
  }
  // A week's figures, Monday to Sunday: this week's to now, or a past one's whole.
  const weekOf = (monday = dayKey(dayjs().startOf('week'))): Week => {
    const end = dayjs(monday).add(1, 'week')
    // The whole week to its last moment, as Stats bounds "This week" (counts.ts spanBounds): ended at now, a stamp later
    // in the week (a clock moved) counted in Stats and not in Close the week (week walk, 14 Dec: 15 closed against 11).
    return digest(dayjs(monday).toISOString(), end.subtract(1, 'millisecond').toISOString())
  }
  handle('digest:week', (monday?: string) => weekOf(monday))

  // --- back after a long time away: when Haligtree was last opened before this
  // start, read once, so the quiet first session lasts until the next start.
  const lastSeen = (db.prepare('select max(opened_at) as at from app_opens').get() as { at: string | null } | undefined)?.at ?? null
  let showAll = false
  handle('return:quiet', () => {
    const days = lastSeen ? Math.floor((Date.now() - Date.parse(lastSeen)) / 86_400_000) : 0
    return { days, quiet: !showAll && days >= Math.max(1, Number(settings().gapDays ?? 7)) }
  })
  quietNow = () => !showAll && (lastSeen ? Math.floor((Date.now() - Date.parse(lastSeen)) / 86_400_000) : 0) >= Math.max(1, Number(settings().gapDays ?? 7))
  handle('return:show-all', () => write((showAll = true)))

  // --- old captures put away on their own, once at the start of each day:
  // open, not pinned or waiting on a reminder (nor any of KEPT_OUT), and untouched (neither written
  // nor edited, nor back from hiding, as a letter to future you comes back) for Settings' days. Each run is kept, so its Undo brings back
  // exactly what it moved and nothing archived by hand.
  db.exec('create table if not exists put_away (id text primary key, at text not null)')
  // Never put away on its own, however old: one that became a task or is linked
  // to one, one with a thought written under it, and one holding a date (a
  // check back, an event, a date property).
  const KEPT_OUT = `not exists (select 1 from tasks where origin_capture_id = captures.id)
    and not exists (select 1 from task_links where item_id = captures.id)
    and not exists (select 1 from glosses where item_id = captures.id)
    and not (exists (select 1 from json_tree(case when json_valid(captures.fields) then captures.fields else '{}' end) where type = 'text' and atom glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]*'))`
  // The captures untouched for `days` that a run would put away now.
  const oldOnes = (days: number): string[] =>
    (db.prepare(`select id from captures where status = 'open' and archived_at is null and pinned_at is null and remind_at is null and max(${AGED}, coalesce(edited_at, ''), coalesce(snoozed_until, '')) < ? and ${KEPT_OUT}`).all(ago(days)) as { id: string }[]).map((row) => row.id)
  // `chosen`: picked in Settings just now, so it runs again today with the new days.
  const putAwayOld = (chosen = false): void => {
    const days = Number(settings().autoArchive ?? 0)
    const day = dayKey()
    // Never in the sandbox: its lived-in Inbox is there to be looked through (unless a probe asks, qa/older-captures.mjs).
    if ((SANDBOX && !process.env.HALIGTREE_QA_PUTAWAY) || !days || (!chosen && (db.prepare("select day from nudges where key = 'put-away'").get() as { day: string } | undefined)?.day === day)) return
    db.prepare("insert or replace into nudges (key, day) values ('put-away', ?)").run(day)
    const ids = oldOnes(days)
    if (!ids.length) return
    const at = now()
    atomically(() => {
      for (const id of ids) {
        db.prepare("update captures set archived_at = ?, archived_was = json_object('pinned_at', pinned_at, 'remind_at', remind_at) where id = ?").run(at, id)
        db.prepare('insert or replace into put_away (id, at, folder) values (?, ?, ?)').run(id, at, OLDER_CAPTURES)
      }
    })
    changed()
  }
  // Once everything is set up (Archived's columns come later) and every quarter hour after; never in the way of starting.
  const tryPutAway = (chosen = false): void => {
    try {
      putAwayOld(chosen)
    } catch (error) {
      console.error('Putting old captures away failed:', error)
    }
  }
  setTimeout(tryPutAway, 8_000)
  setInterval(tryPutAway, 15 * 60_000)
  // Chosen in Settings: the old ones go now, not at the next quarter hour.
  handle('putaway:now', () => tryPutAway(true))
  // How many would go now, for each choice Settings offers, before one is picked.
  // Null in the sandbox, where nothing is put away on its own (putAwayOld), so Settings never promises a move there.
  handle('putaway:would', (choices: number[]) => (SANDBOX && !process.env.HALIGTREE_QA_PUTAWAY) ? null : Object.fromEntries((Array.isArray(choices) ? choices : []).map((days) => [days, Number(days) > 0 ? oldOnes(Number(days)).length : 0])))
  // Put away by hand: every open capture from before a day, into one folder
  // named for that day, in Archived and still found by search. Never sorted,
  // never deleted; Undo (putaway:undo with the run's time) brings them back.
  handle('putaway:before', (day: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(day))) return { at: '', moved: 0, folder: '' }
    const folder = `Before ${dayjs(day).format('D MMMM YYYY')}`
    const ids = (db.prepare("select id from captures where status = 'open' and archived_at is null and pinned_at is null and remind_at is null and coalesce(snoozed_until, '') < ? and captured_at < ?")
      .all(dayKey(), dayjs(day).startOf('day').toISOString()) as { id: string }[]).map((row) => row.id)
    const at = now()
    atomically(() => {
      for (const id of ids) {
        db.prepare("update captures set archived_at = ?, archived_was = json_object('pinned_at', pinned_at, 'remind_at', remind_at) where id = ?").run(at, id)
        db.prepare('insert or replace into put_away (id, at, folder) values (?, ?, ?)').run(id, at, folder)
      }
    })
    return write({ at, moved: ids.length, folder })
  })
  // Today's run, if there was one: how many it moved, how many are still away, and after how many days.
  handle('putaway:today', () => {
    const last = db.prepare('select at, count(*) as n from put_away where at >= ? group by at order by at desc limit 1').get(dayjs().startOf('day').toISOString()) as { at: string; n: number } | undefined
    if (!last) return null
    const still = (db.prepare('select count(*) as n from put_away join captures using (id) where put_away.at = ? and captures.archived_at = ? and captures.status != \'discarded\'').get(last.at, last.at) as { n: number }).n
    return { at: last.at, moved: last.n, still, days: Number(settings().autoArchive ?? 0) }
  })
  // Undo: back in the Inbox, only those still archived by that run.
  handle('putaway:undo', (at: string) => write(atomically(() => {
    const back = db.prepare("update captures set archived_at = null, archived_was = null where archived_at = ? and id in (select id from put_away where at = ?)").run(String(at), String(at)).changes
    db.prepare('delete from put_away where at = ?').run(String(at))
    return back
  })))
  // The same four for today alone, since midnight: Close the day's look back.
  handle('digest:day', () => digest(dayjs().startOf('day').toISOString()))
  // A digest out (wrap-story.tsx WrapCorner: its span has ended and there is enough in it to tell), said once in a
  // notification so it is known with the app in the background (the owner, 13 Dec: "digests should trigger a macos
  // notification so i know its ready even if i was not on the app"); clicked, the digest opens. Never in quiet hours or
  // a meeting (asked again later, so it comes once they end), never with "Your digest, on Home" off, and not shown over
  // a Haligtree window in front, where the digest's ticket lands in the sidebar's corner instead. Under test nothing is
  // shown: what would have been is kept in `wrapTold`, for a probe to read (wrap:told).
  const wrapTold: { id: string; title: string; body: string; shown: boolean }[] = []
  handle('wrap:ready', (id: string, title: string, body: string) => {
    if (!/^(week|month|year):[\d-]+$/.test(String(id)) || settings().wrapOffer === false) return false
    const { blackout, held } = gate()
    if (blackout || held) return false
    const key = `wrap-told:${id}`
    if (db.prepare('select 1 from nudges where key = ?').get(key)) return false
    db.prepare('insert or replace into nudges (key, day) values (?, ?)').run(key, dayKey())
    const shown = !process.env.HALIGTREE_QA_AWAY && Notification.isSupported() && !BrowserWindow.getFocusedWindow()
    if (wrapTold.push({ id, title: String(title), body: String(body), shown }) > 20) wrapTold.shift()
    if (!shown) return true
    const note = new Notification({ title: String(title), body: String(body), silent: !settings().sounds })
    note.on('click', () => void ipcMain.emit('home:open', {}, 'wrap', id))
    note.show()
    return true
  })
  handle('wrap:told', () => wrapTold)

  // --- the Bin: everything let go, of every kind, until it is restored or the Bin is emptied.
  // A capture discarded, a task closed without doing, and a gem, a piece of
  // writing, a question or a goal put in the Bin (archived too, so every list
  // that leaves out the archived leaves it out).
  column('nuggets', 'binned_at text')
  // `line`: a row with no name of its own (none, or the “Untitled” a new
  // article or question starts with) shows its first line of words instead.
  handle('bin:list', () => db.prepare(`select * from (
      select 'capture' as type, id, ${LABEL} as title, kind, coalesce(exited_at, captured_at) as at, null as line, private from captures where status = 'discarded'
      union all
      select 'task', id, title, 'todo', coalesce(completed_at, created_at), case when trim(title) in ('', 'Untitled') then label('', notes) end, private from tasks where status = 'dropped'
        -- A subtask binned on its own is listed (it keeps its task, to go back under it); one whose task is binned too goes and comes back with that task.
        and coalesce((select p.status from tasks p where p.id = tasks.step_of), '') != 'dropped'
      union all
      select tier, id, gem_name(title, body), kind, binned_at, case when trim(coalesce(title, '')) in ('', 'Untitled') then label('', body) end, private from nuggets where binned_at is not null
    ) order by at desc`).all().concat(eventsInBin(), practicesInBin(), mediaInBin()).sort((a, b) => String((b as { at: string }).at).localeCompare(String((a as { at: string }).at))))
  // One thing in the Bin, to look inside before it is restored or deleted:
  // its words whole, its tags, its kind, and when it was made and binned.
  // Read only: nothing here counts as opening it.
  handle('bin:peek', (type: string, id: string) => {
    if (type === 'media') return mediaPeek(id)
    // An event, a calendar or a practice: what it was set for, said a line each, its notes as its words.
    const facts: string[] = []
    if (type === 'event') {
      const one = db.prepare('select e.title, e.notes, e.start_at as startAt, e.end_at as endAt, e.all_day as allDay, e.place, e.people, e.repeat, e.created_at as madeAt, e.binned_at as binnedAt, c.name as calendar from events e left join calendars c on c.id = e.calendar_id where e.id = ?').get(id) as
        { title: string; notes: string | null; startAt: string; endAt: string; allDay: number; place: string | null; people: string | null; repeat: string | null; madeAt: string; binnedAt: string | null; calendar: string | null } | undefined
      if (!one) return null
      const day = dayjs(one.startAt)
      facts.push(one.allDay ? `${day.format('dddd D MMMM YYYY')}, all day` : `${day.format('dddd D MMMM YYYY')}, ${clock(one.startAt)} to ${clock(one.endAt)}`)
      if (one.repeat) facts.push('Repeats')
      if (one.place) facts.push(`At ${one.place}`)
      let people: string[] = []
      try { people = (JSON.parse(one.people ?? '[]') as string[]).filter(Boolean) } catch { /* none */ }
      if (people.length) facts.push(`With ${people.join(', ')}`)
      if (one.calendar) facts.push(`In the ${one.calendar} calendar`)
      let doc: unknown = one.notes
      try { doc = JSON.parse(one.notes ?? 'null') } catch { /* plain words */ }
      return { type, id, title: one.title, kind: 'event', body: doc, private: false, madeAt: one.madeAt, binnedAt: one.binnedAt, attribution: null, tags: tagsIn(`${one.title} ${plain(doc)}`), facts }
    }
    if (type === 'calendar') {
      const one = db.prepare('select name, created_at as madeAt, binned_at as binnedAt, (select count(*) from events where calendar_id = calendars.id and series_id is null) as n from calendars where id = ?').get(id) as { name: string; madeAt: string; binnedAt: string | null; n: number } | undefined
      if (!one) return null
      facts.push(`${plural(one.n, 'event')} in it, in the Bin with it`)
      return { type, id, title: one.name, kind: 'calendar', body: null, private: false, madeAt: one.madeAt, binnedAt: one.binnedAt, attribution: null, tags: [], facts }
    }
    if (type === 'practice') {
      const one = db.prepare('select name, days, at, target_min as minutes, load, last_note as note, created_at as madeAt, binned_at as binnedAt from practices where id = ?').get(id) as { name: string; days: string; at: string; minutes: number; load: string | null; note: string | null; madeAt: string; binnedAt: string | null } | undefined
      if (!one) return null
      let days: number[] = []
      try { days = JSON.parse(one.days) as number[] } catch { /* every day */ }
      const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
      facts.push(`${days.length === 7 || !days.length ? 'Every day' : days.map((day) => names[day]).join(', ')} at ${one.at}, ${num(one.minutes)} minutes`)
      if (one.load) facts.push(`Working on ${one.load}`)
      return { type, id, title: one.name, kind: 'practice', body: one.note ?? null, private: false, madeAt: one.madeAt, binnedAt: one.binnedAt, attribution: null, tags: tagsIn(one.name), facts }
    }
    const row = (type === 'capture'
      ? db.prepare(`select ${LABEL} as title, kind, body, private, captured_at as madeAt, exited_at as binnedAt, attribution, fields from captures where id = ?`).get(id)
      : type === 'task'
        ? db.prepare("select title, 'todo' as kind, notes as body, private, created_at as madeAt, completed_at as binnedAt, null as attribution, null as fields from tasks where id = ?").get(id)
        : db.prepare("select gem_name(title, body) as title, kind, body, private, created_at as madeAt, binned_at as binnedAt, attribution, fields from nuggets where id = ?").get(id)) as
      { title: string; kind: string; body: string | null; private: number; madeAt: string; binnedAt: string | null; attribution: string | null; fields: string | null } | undefined
    if (!row) return null
    let doc: unknown = row.body
    try { doc = JSON.parse(row.body ?? 'null') } catch { /* Markdown, as it is */ }
    return { type, id, title: row.title ?? '', kind: row.kind, body: doc, private: !!row.private, madeAt: row.madeAt, binnedAt: row.binnedAt, attribution: row.attribution, tags: tagsBeside(tagsIn(`${row.title ?? ''} ${plain(doc)}`), row.fields), facts }
  })
  // What it was before the Bin (pinned, already archived), so taking it out puts both back.
  column('nuggets', 'binned_was text')
  // The exact words a gem was lifted from, as selected, so its card can show them and find them in the note.
  column('nuggets', 'passage text')
  // Words kept from a PDF once named the book and page as the gem's person ("The Law Book, p. 12"): the book is its source, the page its place.
  for (const gem of db.prepare("select id, attribution from nuggets where medium is null and body like '%#page=%&mark=%' and attribution like '%, p. %'").all() as { id: string; attribution: string }[]) {
    const [, book, page] = gem.attribution.match(/^(.*), p\. (\d+)$/) ?? []
    if (book) db.prepare("update nuggets set kind = 'quote', medium = ?, passage = coalesce(passage, ?), attribution = null where id = ?").run(book, `p. ${page}`, gem.id)
  }
  // The link in a gem's body is the one truth of which page of a PDF it came from: a page
  // kept beside it that says otherwise ("p. 93" by a link to p. 83), or one left on the
  // book's name ("The Law Book, p. 93"), is put right from the link.
  for (const gem of db.prepare("select id, body, medium, passage from nuggets where body like '%.pdf#%page=%'").all() as { id: string; body: string; medium: string | null; passage: string | null }[]) {
    const page = Number(/(?:haligtree|mindflow):\/\/assets\/[^#?)\s"\\]+\.pdf#[^)\s"\\]*?\bpage=(\d+)/i.exec(gem.body)?.[1])
    if (!page) continue
    const book = gem.medium?.replace(/,\s*p\.\s*\d+\s*$/, '').trim() || gem.medium
    const passage = gem.passage == null || /^p\. \d+$/.test(gem.passage) ? `p. ${page}` : gem.passage
    if (book !== gem.medium || passage !== gem.passage) db.prepare('update nuggets set medium = ?, passage = ? where id = ?').run(book, passage, gem.id)
  }
  // Brought in from Apple Notes or Obsidian and not yet kept, tagged, moved or binned (note-imports.ts).
  column('nuggets', 'unsorted integer not null default 0')
  // A goal in the Bin takes its desktop card with it at once.
  // One into the Bin, or back out: the windows are told by the caller, once for one or for many.
  // `how`: which door it came by, said in a goal's line so a goal binned unasked can be traced (17 Nov "learn Spanish").
  const putInBin = (id: string, how = 'one'): unknown => {
    // A calendar event goes by the same door (events.ts).
    if (eventToBin(id)) return true
    if (practiceToBin(id)) return true
    // A note (every page of Writing is one): 'discarded', from wherever it was kept, which the one record says (before-bin.ts).
    const note = db.prepare("select 1 from captures where id = ? and status != 'discarded'").get(id)
    if (note) {
      noteBeforeBin(db, 'capture', id)
      db.prepare("update captures set status = 'discarded' where id = ?").run(id)
      checkMarkdown(id)
      return true
    }
    const done = itemIntoBin(db, id, now())
    goalLog('to the Bin', id, `(${how}${done ? '' : ', no row changed'})`)
    return done
  }
  // Every way out of the Bin (Undo, ⌘Z, “Restore”, “Bring it back”) comes here, and is put back from the one record
  // kept as it went in (before-bin.ts). A subtask goes back under its task, still in the Bin or not.
  const outOfBin = (type: string, id: string): void => {
    if (type === 'capture' || type === 'task') putBackFromBin(db, type, id)
    else if (type === 'event' || type === 'calendar') eventFromBin(id)
    else if (type === 'practice') practiceFromBin(id)
    else if (type === 'media') mediaFromBin(id)
    // A note asked back by an older name of its kind is a note all the same.
    else if (!putBackFromBin(db, 'item', id)) putBackFromBin(db, 'capture', id)
  }
  // A note's group left with fewer than two notes comes apart as the note goes to the Bin, and is back with it (groups.ts).
  handle('bin:put', (id: string) => {
    const groups = groupsOf([id])
    const done = write(putInBin(id))
    dissolveSmallGroups(groups)
    goalsTold()
    return done
  })
  handle('bin:restore', (type: string, id: string) => {
    outOfBin(type, id)
    reviveGroups([id])
    // A goal back asks for its practices from today, never for the days it was gone.
    wake(db, id)
    if (type !== 'capture' && type !== 'task' && type !== 'media') goalsTold()
    return write(true)
  })
  // Many at once, picked rows of a list and their Undo: one write and one telling for the lot.
  handle('bin:put-many', (ids: string[]) => {
    const groups = groupsOf(ids)
    atomically(() => ids.forEach((id) => putInBin(id, `${num(ids.length)} at once`)))
    dissolveSmallGroups(groups)
    goalsTold()
    return write(true)
  })
  handle('bin:restore-many', (list: { type: string; id: string }[]) => {
    atomically(() => list.forEach((one) => (outOfBin(one.type, one.id), wake(db, one.id))))
    reviveGroups(list.map((one) => one.id))
    if (list.some((one) => one.type !== 'capture' && one.type !== 'task')) goalsTold()
    return write(true)
  })
  // For good: what is in the Bin, and what hangs off it.
  // One thing in the Bin let go for good, the way emptying lets them all go;
  // only one that is in the Bin, never anything still in use.
  handle('bin:forget', (type: string, id: string) => {
    if (type === 'event' || type === 'calendar') return write(forgetEvents(id) > 0)
    if (type === 'practice') return write(forgetPractices(id) > 0)
    if (type === 'media') return write(mediaForget(id) > 0)
    const gone = atomically(() => {
      const there = type === 'capture' ? db.prepare("select 1 from captures where id = ? and status = 'discarded'").get(id)
        : type === 'task' ? db.prepare("select 1 from tasks where id = ? and status = 'dropped'").get(id)
          : db.prepare('select 1 from nuggets where id = ? and binned_at is not null').get(id)
      if (!there) return 0
      if (type === 'task') {
        for (const table of ['task_links', 'task_done']) db.prepare(`delete from ${table} where task_id = ?`).run(id)
        db.prepare('delete from tasks where id = ?').run(id)
        return 1
      }
      // A note goes with its cards, thoughts and the mark it left on a PDF (before-bin.ts).
      if (type === 'capture') return (deleteNoteForGood(db, id), 1)
      db.prepare('delete from glosses where item_id = ?').run(id)
      db.prepare('delete from task_links where item_id = ?').run(id)
      db.prepare('delete from nuggets where id = ?').run(id)
      return 1
    })
    return write(gone > 0)
  })
  handle('bin:empty', () => {
    const gone = atomically(() => {
      const captures = (db.prepare("select id from captures where status = 'discarded'").all() as { id: string }[]).map((row) => row.id)
      const tasks = (db.prepare("select id from tasks where status = 'dropped'").all() as { id: string }[]).map((row) => row.id)
      const items = (db.prepare('select id from nuggets where binned_at is not null').all() as { id: string }[]).map((row) => row.id)
      for (const id of items) {
        db.prepare('delete from glosses where item_id = ?').run(id)
        db.prepare('delete from task_links where item_id = ?').run(id)
      }
      for (const id of captures) deleteNoteForGood(db, id)
      for (const id of items) db.prepare('delete from nuggets where id = ?').run(id)
      for (const id of tasks) for (const table of ['task_links', 'task_done']) db.prepare(`delete from ${table} where task_id = ?`).run(id)
      for (const id of tasks) db.prepare('delete from tasks where id = ?').run(id)
      return captures.length + tasks.length + items.length + forgetEvents() + forgetPractices() + mediaForget()
    })
    return write(gone)
  })
  /**
   * A remembered note asked as a card (its study-card question, "Make a card"): its card, made from it, holds the
   * question and the answer it is reviewed on, as every card made from a note does; an empty question takes a card
   * never reviewed away, and leaves one with a history out of Review. `suspended` takes it out of Review or back.
   */
  const askedOn = (id: string, prompt: string | null | undefined, suspended?: boolean): void => {
    const card = db.prepare("select id, state from nuggets where tier = 'card' and capture_id = ? and line_of is null order by created_at, rowid limit 1").get(id) as { id: string; state: string | null } | undefined
    const asked = prompt?.trim()
    if (prompt !== undefined && !asked) {
      if (card && !card.state) db.prepare('delete from nuggets where id = ?').run(card.id)
      else if (card) db.prepare("update nuggets set prompt = '', updated_at = ? where id = ?").run(now(), card.id)
    } else if (asked && card) db.prepare('update nuggets set prompt = ?, updated_at = ? where id = ?').run(asked, now(), card.id)
    else if (asked) {
      const note = db.prepare(`select ${LABEL} as title, body, private, attribution, medium from captures where id = ?`).get(id) as { title: string; body: string | null; private: number; attribution: string | null; medium: string | null }
      db.prepare(`insert into nuggets (id, tier, kind, title, body, prompt, capture_id, origins, private, attribution, medium, created_at, updated_at)
        values (?, 'card', 'note', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(randomUUID(), note.title, note.body ?? 'null', asked, id, JSON.stringify([id]), note.private, note.attribution, note.medium, now(), now())
    }
    if (suspended !== undefined) db.prepare("update nuggets set suspended = ? where tier = 'card' and capture_id = ? and line_of is null").run(suspended ? 1 : 0, id)
  }
  handle('item', (id: string) => {
    // A gem or a question is a note (kept things, 19 Dec): read as one (type 'capture'), with its words and thoughts.
    const note = db.prepare(`select ${KEPT_ROW}, title as own, body, origins, case when status = 'discarded' then exited_at end as binnedAt from captures where id = ? and (${GEM_NOTE.replace(" and status != 'discarded'", '')} or kind = 'question')`).get(id) as Record<string, unknown> | undefined
    // Its own title, not the name lists give it: an untitled one's title box stays empty rather than showing its
    // first line as if it were set.
    // Whether it is in the Bin too: a sticky of it says so and comes down (sticky-note.tsx).
    const row = note ?? db.prepare(`select ${ITEM}, title as own, body, origins, binned_at as binnedAt from nuggets where id = ?`).get(id) as Record<string, unknown> | undefined
    if (!row) return null
    const glosses = (db.prepare(`select id, body, doc, author, created_at as createdAt, source_id as sourceId, about,
      (select '${NOTE_KEY}-' || number from captures where id = glosses.source_id) as sourceKey from glosses where item_id = ? order by created_at`).all(id) as { doc: string | null }[])
      .map((one) => ({ ...one, doc: one.doc === null ? null : JSON.parse(one.doc) }))
    return { ...body(row), title: row.own, origins: JSON.parse((row.origins as string) ?? '[]'), glosses }
  })
  handle('item:save', (id: string, patch: { body?: unknown; base?: unknown; words?: Uint8Array; wordsBase?: Uint8Array; title?: string; prompt?: string | null; kind?: string; suspended?: boolean; attribution?: string | null; medium?: string | null; context?: string | null; mode?: string; why?: string | null; answer?: string | null }) => {
    // A gem or a question is a note: its words, name, kind and source saved as a note's are (captures.ts `saveOne`); what
    // a note has no editor for (how it comes back, its line of context, an answer) on the note; a prompt on its card.
    if (db.prepare('select 1 from captures where id = ?').get(id)) {
      const { prompt, suspended, context, mode, why, answer, ...rest } = patch
      const saved = Object.values(rest).some((value) => value !== undefined)
        ? saveNote(null, id, { ...rest, attribution: rest.attribution === null ? '' : rest.attribution, medium: rest.medium === null ? '' : rest.medium, kind: rest.kind as never })
        : null
      const own = Object.entries({ context, mode, why, answer }).filter(([, value]) => value !== undefined)
      for (const [key, value] of own) db.prepare(`update captures set ${key} = ? where id = ?`).run(value as string | null, id)
      if (prompt !== undefined || suspended !== undefined) askedOn(id, prompt, suspended)
      if (own.length || prompt !== undefined || suspended !== undefined) write(true, { kind: 'capture', id })
      return saved?.conflict ? { conflict: true, body: saved.body } : true
    }
    // The words as they are kept, and the words they were made from: an editor's arrive that way, as bytes, and a
    // document is written out once (kept-words.ts), as for a capture.
    const { kept, base } = wordsOf(patch, false)
    // Words written since this editor last looked are never written over: it
    // is told what is there now, as a capture's editor is. The database is asked, where the words lie; the slow,
    // exact look only when it says no.
    const still = kept === null || base === null || !!(db.prepare('select body is cast(? as text) as same from nuggets where id = ?').get(base, id) as { same: number } | undefined)?.same
    const moved = still ? null : movedOn('nuggets', id, base!)
    const words = moved ? null : kept
    const allowed = ['title', 'prompt', 'kind', 'suspended', 'attribution', 'medium', 'context', 'mode', 'why', 'answer']
    const sets = Object.entries(patch).filter(([key, value]) => value !== undefined && allowed.includes(key))
    // A meaningful change to something you are tested on brings it back sooner,
    // a 30% cut to what is left of its interval, never a reset: fixing a
    // sentence should not cost months. Once per review, not once per save, or
    // typing would shrink it to nothing. "Meaningful" is more than a few
    // letters: what differs once the shared start and end are taken off.
    const before = db.prepare("select prompt, state, due_at, edited_since_review, updated_at, unsorted, private, gem_name(title, body) as name from nuggets where id = ?").get(id) as
      { prompt: string | null; state: string | null; due_at: string | null; edited_since_review: number; updated_at: string | null; unsorted: number; private: number; name: string } | undefined
    // The words as they were and as they are now, each read out of its document once, and only for a question
    // below that needs them (does it come back sooner, was it rewritten, did it gain a tag, is #bit new): the
    // stored words are left where they lie by every other save. All four are asked before the write.
    let stored: { body: string | null } | undefined, were: string | undefined, are: string | undefined
    const wordsStored = (): string | null => (stored ??= { body: (db.prepare('select body from nuggets where id = ?').get(id) as { body: string | null } | undefined)?.body ?? null }).body
    const wordsWere = (): string => (were ??= plain(JSON.parse(wordsStored() ?? 'null')))
    const wordsNow = (): string => (are ??= plain(words === null ? undefined : patch.words ? JSON.parse(textOf(words)) : patch.body))
    const changed = (a: string, b: string): boolean => {
      let start = 0
      while (start < a.length && a[start] === b[start]) start++
      let end = 0
      while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++
      return Math.max(a.length, b.length) - start - end > 12
    }
    if (before?.state && !before.edited_since_review && before.due_at && new Date(before.due_at).getTime() > Date.now() &&
      ((words !== null && changed(wordsWere(), wordsNow())) ||
        (patch.prompt !== undefined && changed(before.prompt ?? '', patch.prompt ?? '')))) {
      const left = new Date(before.due_at).getTime() - Date.now()
      db.prepare('update nuggets set due_at = ?, edited_since_review = 1 where id = ?').run(new Date(Date.now() + left * 0.7).toISOString(), id)
    }
    // Rewritten, counted: the one sign an item got better. Once per sitting,
    // not once per autosave: only when the last change is ten minutes old.
    if (before && words !== null && Date.now() - new Date(before.updated_at ?? 0).getTime() > 600000 && changed(wordsWere(), wordsNow()))
      db.prepare('update nuggets set revisions = revisions + 1 where id = ?').run(id)
    // A tag written in sorts an imported note: it has a place now. Asked only of one still unsorted.
    if (words !== null && before?.unsorted) {
      const had = new Set(tagsIn(wordsWere()))
      if (tagsIn(wordsNow()).some((tag) => !had.has(tag))) db.prepare('update nuggets set unsorted = 0 where id = ? and unsorted = 1').run(id)
    }
    // #bit written in makes it private, once, as it would a capture: asked of the words as they were only for
    // one not private yet whose new words carry the tag.
    const bit = words !== null && !!before && !before.private && keptTagged(words, 'bit') && !hasTag(wordsStored(), 'bit')
    if (words !== null) timed('save: the write', () => db.prepare('update nuggets set body = cast(? as text), updated_at = ? where id = ?').run(words, now(), id))
    for (const [key, value] of sets) {
      const stored = key === 'suspended' ? (value ? 1 : 0) : value
      db.prepare(`update nuggets set ${key} = ?, updated_at = ? where id = ?`).run(stored as string, now(), id)
    }
    if (bit) db.prepare('update nuggets set private = 1 where id = ?').run(id)
    // Its "question :: answer" lines kept as cards, after this has answered for an editor's words; a card's own
    // body is only its answer.
    if (words !== null && patch.words) lineCardsSoon('nuggets', id)
    else if (words !== null) {
      const own = db.prepare('select tier, private from nuggets where id = ?').get(id) as { tier: string; private: number } | undefined
      if (own && own.tier !== 'card') syncLineCards(`nugget:${id}`, patch.body, own.private)
    }
    // Renamed: once the new name rests, every link to it says it (renames.ts), looked at once this has answered.
    if (before && (words !== null || patch.title !== undefined)) setImmediate(() => timed('save: the name watched', () => watchName(linkOf('nuggets', id), before.name ?? '')))
    // Said to be this item, so lists of captures do not read every body again.
    return write(moved ? { conflict: true, body: moved.body } : true, { kind: 'item', id })
  })
  // A page from gems, a note kept in Writing: their bodies in order, the first one's title, and the derivation edge
  // kept (`origins`) so the note knows what it was made from.
  handle('article', (ids: string[]) => {
    // Gems are notes (kept things, 19 Dec); a card made from one is read where it is.
    const read = (id: string): { title: string; body: string; fields: string | null; attribution: string | null } =>
      (db.prepare(`select ${LABEL} as title, body, fields, attribution from captures where id = ?`).get(id) ??
        db.prepare('select title, body, fields, attribution from nuggets where id = ?').get(id)) as { title: string; body: string; fields: string | null; attribution: string | null }
    const parts = ids.map(read)
    // Your glosses on each: the words already in your own voice are where a page starts.
    const glossed = (id: string): string[] =>
      (db.prepare("select body from glosses where item_id = ? and author = 'user' order by created_at").all(id) as { body: string }[]).map((row) => row.body)
    // One gem is the page's start as it was. Several are a scaffold, written as
    // Markdown the editor reads: the question that joins them, then each as a
    // quote with who said it under it, then your glosses on it.
    const quoted = (part: (typeof parts)[number], at: number): string =>
      [[plain(JSON.parse(part.body)), ...(part.attribution ? [`*${part.attribution}*`] : [])].join('\n\n').split('\n').map((line) => `> ${line}`.trimEnd()).join('\n'), ...glossed(ids[at])].join('\n\n')
    const text = parts.length > 1
      ? ['What ties these together? Say it in your own words here.', ...parts.map(quoted)].join('\n\n')
      : parts.map((part, at) => [plain(JSON.parse(part.body)), ...glossed(ids[at])].join('\n\n')).join('\n\n')
    // Never the first gem's title over several, which made the page read as a copy of it:
    // the tag they all share, or "On" the first.
    const tagsOf = (part: (typeof parts)[number]): string[] => noteTags(part.title, part.body, part.fields)
    const shared = parts.length > 1 ? parts.slice(1).reduce((common, part) => common.filter((tag) => tagsOf(part).includes(tag)), tagsOf(parts[0]))[0] : undefined
    const title = parts.length > 1 ? (shared ? `On ${shared.replace(/[-_]/g, ' ')}` : `On ${parts[0].title}`) : (parts[0]?.title ?? 'Untitled')
    const { id } = keptNote({ title, body: text, origins: ids })
    void resolveWaiting(linkOf('captures', id))
    return write(id)
  })
  // Words picked out of a note, a PDF or a web page and remembered: a passage, a note of its own in the Passages
  // folder, marked, pointing back at where it came from (kept things, 19 Dec). Made as a study card while reading
  // instead (Settings, or no ⌥), it is a card and no note.
  // `kind`: what the words are kept as (the selection bar's Note, Quote or Term); `remember`: false keeps it unmarked.
  handle('gem:from', (text: string, origin: { captureId?: string; attribution?: string | null; medium?: string | null; passage?: string | null; kind?: 'note' | 'quote' | 'word'; remember?: boolean; /** Made as a card while reading; `gem`: ⌥ held, kept as a gem too. */ card?: { gem?: boolean } }) => {
    // Who said it and where it is from, the note's own when the caller names none: a card or passage made from a note keeps its source, as `askedOn` does.
    const said = origin.captureId ? db.prepare('select attribution, medium from captures where id = ?').get(origin.captureId) as { attribution: string | null; medium: string | null } | undefined : undefined
    const attribution = origin.attribution !== undefined ? origin.attribution : said?.attribution ?? null
    const medium = origin.medium !== undefined ? origin.medium : said?.medium ?? null
    // The page it was lifted from, exactly: the reader's own address, else the last web link in the words (item 51).
    const address = addressInWords(text)
    const from = origin.captureId && db.prepare('select 1 from captures where id = ?').get(origin.captureId) ? origin.captureId : null
    const passageOf = (): string => rememberedNote({ kind: origin.kind === 'quote' || origin.kind === 'word' ? origin.kind : 'note', body: text, attribution, medium, remember: origin.remember !== false,
      private: !!from && !!(db.prepare('select private from captures where id = ?').get(from) as { private: number }).private,
      passage: { from, key: origin.passage, pageUrl: address || null, pageName: (address && nameInWords(text)) || null } }).id
    // A card made while reading is a card; ⌥ held (or Settings' "Cards made while reading: a passage") keeps its words
    // as a passage too, the card made from it. Gives back the card.
    if (origin.card) {
      const note = keepsPassage(origin.card.gem) ? passageOf() : null
      // No words of its own: made from the note, it answers with the note's (and follows them, kept-things.ts).
      const body = !text.trim() && from ? (db.prepare('select body from captures where id = ?').get(from) as { body: string | null }).body ?? 'null' : JSON.stringify(text)
      const id = randomUUID()
      db.prepare("insert into nuggets (id, tier, capture_id, origins, kind, title, body, attribution, medium, passage, page_url, page_name, created_at, updated_at) values (?, 'card', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run(id, note ?? origin.captureId ?? null, note ? JSON.stringify([note]) : from && !text.trim() ? JSON.stringify([from]) : null, origin.kind === 'quote' ? 'quote' : 'note', cut(text.split('\n')[0], 160), body, attribution?.trim() || null, medium?.trim() || null, origin.passage?.trim() || null, address || null, (address && nameInWords(text)) || null, now(), now())
      if (note && from) db.prepare("update captures set status = 'filed' where id = ? and status = 'open'").run(from)
      void resolveWaiting(linkOf('nuggets', id))
      return write(id)
    }
    const id = passageOf()
    void resolveWaiting(id)
    // The note it was lifted from has done its job in the Inbox: it is kept in Writing, where its passage points.
    if (from) db.prepare("update captures set status = 'filed' where id = ? and status = 'open'").run(from)
    return write(id)
  })
  // A gem or a study card, one click either way and nothing lost: 'card' is in Review only (out of Gems, the Feed,
  // Home and hints); 'gem' is a gem again. On a note (kept things), 'card' takes its mark off and asks it as a card
  // made from it, 'gem' marks it again; a card made while reading (no note) is a gem by being kept as a passage.
  // Says what it was, for Undo. A card a note's own "question :: answer" line keeps is left alone: the note owns it.
  handle('item:tier', (id: string, tier: unknown) => {
    if (tier !== 'card' && tier !== 'gem') return write(null)
    // Given a card or a note: a card's own note is the one marked (a gem is a note marked to remember, kept things).
    const card = db.prepare("select id, title, body, private, line_of as line, capture_id as note from nuggets where id = ? and tier = 'card'").get(id) as
      { id: string; title: string | null; body: string | null; private: number; line: string | null; note: string | null } | undefined
    if (card?.line) return write(null)
    const noteId = card ? card.note : id
    const note = noteId ? db.prepare('select id, remembered_at as marked, body, origins, edited_at as edited from captures where id = ?').get(noteId) as
      { id: string; marked: string | null; body: string | null; origins: string | null; edited: string | null } | undefined : undefined
    if (card && !note) {
      if (tier === 'card') return write('card')
      // A card made in Review, kept as a gem: a note of its own, marked, made from it (`origins`), the card now its card.
      const made = rememberedNote({ title: card.title ?? '', kind: 'note', body: readKept(card.body), private: !!card.private })
      db.prepare('update captures set origins = ? where id = ?').run(JSON.stringify([card.id]), made.id)
      db.prepare('update nuggets set capture_id = ?, origins = ? where id = ?').run(made.id, JSON.stringify([made.id]), card.id)
      return write('card', { kind: 'capture', id: made.id })
    }
    if (!note) return write(null)
    const was = note.marked ? 'gem' : 'card'
    if (tier === 'gem') db.prepare("update captures set remembered_at = coalesce(remembered_at, ?), mode = coalesce(mode, 'encounter') where id = ?").run(now(), note.id)
    else if (card && note.origins === JSON.stringify([card.id]) && !note.edited) {
      // Its Undo: the note made from the card a moment ago, never written in since, goes, and the card is as it was.
      db.prepare('update nuggets set capture_id = null, origins = null where id = ?').run(card.id)
      db.prepare('delete from captures where id = ?').run(note.id)
      checkMarkdown(note.id)
    } else {
      db.prepare('update captures set remembered_at = null where id = ?').run(note.id)
      // Study only: asked as a card made from it, made now if it had none.
      if (!db.prepare("select 1 from nuggets where tier = 'card' and capture_id = ? and line_of is null").get(note.id)) askedOn(note.id, plain(readKept(note.body)).split('\n')[0] || 'What is this?')
    }
    return write(was, { kind: 'capture', id: note.id })
  })
  // Taken back straight after: words lifted out of a note as a capture or a passage (Undo on its toast). Called only
  // with what that lift just made; a passage must still be only a passage to go.
  handle('lifted:undo', (type: 'capture' | 'card', id: string) => {
    // A capture or a passage goes as a note deleted for good does: the mark it put on a PDF and a term's card with it
    // (before-bin.ts).
    if (type === 'capture') deleteNoteForGood(db, id)
    else {
      const row = db.prepare("select id, capture_id as note, origins from nuggets where id = ? and tier = 'card' and line_of is null and state is null").get(id) as { id: string; note: string | null; origins: string | null } | undefined
      if (!row) return write(false)
      db.prepare('delete from glosses where item_id = ?').run(id)
      db.prepare('delete from nuggets where id = ?').run(id)
      // Made with a passage of its words (gem:from, ⌥): the passage goes with it.
      if (row.note && row.origins === JSON.stringify([row.note]) && db.prepare(`select 1 from captures where id = ? and ${LIFTED_NOTE}`).get(row.note)) deleteNoteForGood(db, row.note)
    }
    return write(true)
  })
  // Wrong, and corrected: the correction becomes its own gem, the wrong one leaves review at once and points to it.
  // Nothing is deleted: the wrong version beside the right one teaches more than either alone.
  handle('supersede', (id: string, truth: string) => {
    const old = db.prepare('select kind, attribution, medium, private, folder_id as folder from captures where id = ?').get(id) as { kind: string; attribution: string | null; medium: string | null; private: number; folder: string | null }
    const { id: fixed } = rememberedNote({ kind: old.kind === 'passage' ? 'note' : old.kind, body: truth, attribution: old.attribution, medium: old.medium, private: !!old.private, folder: old.folder })
    db.prepare('update captures set superseded_by = ? where id = ?').run(fixed, id)
    db.prepare("update nuggets set suspended = 1 where tier = 'card' and capture_id = ?").run(id)
    return write(fixed)
  })
  // A correction taken back with Undo: the new gem goes, and the old one is as it was, in review if it was.
  handle('unsupersede', (id: string, fixed: string, suspended: boolean) => {
    atomically(() => {
      deleteNoteForGood(db, fixed)
      if (db.prepare('update captures set superseded_by = null where id = ? and superseded_by = ?').run(id, fixed).changes)
        db.prepare("update nuggets set suspended = ? where tier = 'card' and capture_id = ?").run(suspended ? 1 : 0, id)
    })
    return write(true)
  })
  // Two notes made one, by every way there is (lib/join-notes.ts): "Join them" under a note that nearly repeats
  // another (note-offers.tsx), and "Merge into another note…" (merge-picker.tsx). Done here, on the notes as
  // stored, never through an open editor: two 135,000-word notes joined through the editor held its window for
  // 38 s and never finished (16 Nov). The one kept holds its own words, a rule, then the other's; the other goes to
  // the Bin. What the other's words hold comes with them (its pictures, tags and links); and its plain tags, its
  // properties and who and where it is from, where the one kept has none. An open editor of the one kept is told
  // its words came whole (`whole`), and opens it again from here. One Undo puts both back exactly as they were.
  type Side = { table: 'captures' | 'nuggets'; id: string }
  type Joined = { keep: Side; other: Side; rows: [Record<string, unknown>, Record<string, unknown>]; joined: string; versions: number; linking: { table: 'captures' | 'nuggets'; id: string; was: string; now: string }[] }
  const joins = new Map<number, Joined>()
  let joinsMade = 0
  const storedBody = (text: unknown): unknown => {
    try {
      return JSON.parse(String(text ?? 'null'))
    } catch {
      return text
    }
  }
  /** Words that hold nothing: no body, an empty string, a document of empty lines. */
  const blank = (body: unknown): boolean => body == null || (typeof body === 'string' ? !body.trim() : !((body as Doc).content ?? []).some((block) => block.type !== 'paragraph' || block.content?.length))
  const listOf = (text: unknown): string[] => {
    const read = storedBody(text)
    return Array.isArray(read) ? read.map(String) : []
  }
  const changeOf = (side: Side, whole = false): Change => ({ kind: side.table === 'captures' ? 'capture' : 'item', id: side.id, ...(whole ? { whole } : {}) })
  /**
   * `given`: a side kept as the Markdown it came in as, read by the asking window as its editor reads it (only
   * a window has the reader), with the stored words it was read from: used only while those are still stored.
   */
  handle('notes:join', (keep: Side, other: Side, given?: Partial<Record<'keep' | 'other', { doc: Doc; from: string }>>) => {
    const tables = ['captures', 'nuggets']
    if (!tables.includes(keep?.table) || !tables.includes(other?.table) || (keep.table === other.table && keep.id === other.id)) return { why: 'same' }
    const rowOf = (side: Side): Record<string, unknown> | undefined => db.prepare(`select * from ${side.table} where id = ?`).get(side.id) as Record<string, unknown> | undefined
    const a = rowOf(keep)
    const b = rowOf(other)
    if (!a || !b) return { why: 'gone' }
    const binnedNow = (side: Side, row: Record<string, unknown>): boolean => (side.table === 'captures' ? row.status === 'discarded' : !!row.binned_at)
    if (binnedNow(keep, a) || binnedNow(other, b)) return { why: 'bin' }
    const bodyOf = (row: Record<string, unknown>, side: 'keep' | 'other'): unknown => {
      const read = given?.[side]
      return read && row.body === JSON.stringify(read.from) ? read.doc : storedBody(row.body)
    }
    const one = bodyOf(a, 'keep')
    const two = bodyOf(b, 'other')
    // The two "say nearly the same" (the offer), so they are not doubled (the lead, 18 Nov): this note stays whole, and
    // of the other's blocks only those whose words this note holds nowhere come over, in their order, under a rule.
    // Nothing new, no rule. Nothing is lost: the other stays whole in the Bin.
    let joined: unknown = one
    let added = 0
    // The divider's own name, so the window can find it and show it once the note opens again.
    const mark = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
    const titleOf = (row: Record<string, unknown>): string => String((db.prepare('select label(?, ?) as name').get((row.title ?? null) as string | null, (row.body ?? null) as string | null) as { name: string | null } | undefined)?.name ?? '').trim() || 'another note'
    if (blank(two)) joined = one
    else if (blank(one)) (joined = two), (added = typeof two === 'string' ? two.split('\n').filter((line) => line.trim()).length : ((two as Doc).content ?? []).reduce((sum, block) => sum + linesOf(block), 0))
    // A side still the Markdown it came in as: the window reads it as its editor would, and asks again with it.
    else if (typeof one === 'string' || typeof two === 'string') return typeof one === 'string' ? { markdown: 'keep', text: one } : { markdown: 'other', text: two as string }
    else {
      const first = [...((one as Doc).content ?? [])]
      // The empty lines a note ends on stay at its end, under what comes over; and a note never ends on anything but a
      // line of words, as the editor has it (haligtree-editor.tsx `trailingNode`): left to the editor, it added that
      // line as the joined note opened, a change of its words that Undo then had to leave be (the 135k-word pair, 18 Nov).
      const ends: Doc[] = []
      while (first.length && first.at(-1)?.type === 'paragraph' && !first.at(-1)?.content?.length) ends.unshift(first.pop()!)
      const held = new Set(first.map(keyOf))
      const fresh = ((two as Doc).content ?? []).filter((block) => !(block.type === 'paragraph' && !blockWords(block).trim()) && !held.has(keyOf(block)))
      added = fresh.reduce((sum, block) => sum + linesOf(block), 0)
      const last = ends.length ? ends : ['paragraph', 'footnotes'].includes(fresh.at(-1)?.type ?? '') ? [] : [{ type: 'paragraph' }]
      // Where it came in, said in the note itself and kept with it: a labelled divider (extensions/joined-from.ts), the
      // other's name, the day, and how many lines came over ("can't tell what happened", 20 Nov). Nothing new, none.
      if (fresh.length) joined = { ...(one as Doc), content: [...first, { type: 'joinedFrom', attrs: { title: titleOf(b), date: now().slice(0, 10), lines: added, at: mark } }, ...fresh, ...last] }
    }
    // Its words change only when something came over (or it held none): otherwise they stay as stored, letter for letter.
    const grew = joined !== one
    const text = grew ? JSON.stringify(joined ?? null) : String(a.body ?? 'null')
    // Links elsewhere to the other lead to this one now, as Undo leads them back: every other note's words naming it.
    const refOf = (side: Side, row: Record<string, unknown>): string => (side.table === 'captures' ? side.id : `${String(row.tier)}:${side.id}`)
    const from = refOf(other, b)
    const to = refOf(keep, a)
    const lead = (body: string): string => body.split(`"id":"${from}"`).join(`"id":"${to}"`).split(`[[@${from}`).join(`[[@${to}`)
    const linking = (['captures', 'nuggets'] as const).flatMap((table) => (db.prepare(`select id, body from ${table} where instr(body, ?) > 0 and id not in (?, ?)`).all(other.id, keep.id, other.id) as { id: string; body: string }[])
      .flatMap((row) => { const now = lead(row.body); return now === row.body ? [] : [{ table, id: row.id, was: row.body, now }] }))
    const links = linking.reduce((sum, one) => sum + one.was.split(`"id":"${from}"`).length - 1 + one.was.split(`[[@${from}`).length - 1, 0)
    // What the other carries, where the one kept has none of its own.
    const sets: Record<string, unknown> = grew ? { body: text } : {}
    const both = (name: string): boolean => name in a && name in b
    for (const name of ['attribution', 'medium']) if (both(name) && !String(a[name] ?? '').trim() && String(b[name] ?? '').trim()) sets[name] = b[name]
    const objectOf = (text: unknown): object => { const read = storedBody(text); return read && typeof read === 'object' && !Array.isArray(read) ? read : {} }
    if (both('fields') && b.fields) {
      const fields = { ...objectOf(b.fields), ...objectOf(a.fields) }
      if (JSON.stringify(fields) !== JSON.stringify(objectOf(a.fields))) sets.fields = JSON.stringify(fields)
    }
    for (const name of ['plain_tags', 'aliases']) {
      const all = [...new Set([...listOf(a[name]), ...listOf(b[name])])]
      if (both(name) && all.length > listOf(a[name]).length) sets[name] = JSON.stringify(all)
    }
    // Private words in it make the whole of it private.
    if (both('private') && Number(b.private) > Number(a.private)) sets.private = b.private
    const versions = (db.prepare('select coalesce(max(id), 0) as n from versions').get() as { n: number }).n
    atomically(() => {
      const names = Object.keys(sets)
      // An edit of its words like any other: as first written kept, and when (captures.ts `saveOne`).
      const edit = !grew ? [] : keep.table === 'captures' ? ['original_body = coalesce(original_body, body)', 'edited_at = ?'] : ['updated_at = ?']
      if (names.length || grew) db.prepare(`update ${keep.table} set ${[...names.map((name) => `${name} = ?`), ...edit].join(', ')} where id = ?`).run(...(names.map((name) => sets[name]) as string[]), ...(grew ? [now()] : []), keep.id)
      if (other.table === 'captures') (noteBeforeBin(db, 'capture', other.id), db.prepare("update captures set status = 'discarded' where id = ?").run(other.id))
      else putInBin(other.id, 'joined into another')
      for (const one of linking) db.prepare(`update ${one.table} set body = ? where id = ?`).run(one.now, one.id)
    })
    joins.set(++joinsMade, { keep, other, rows: [a, b], joined: text, versions, linking })
    // Only the last few are kept for their Undo: each holds both notes as they were.
    for (const token of joins.keys()) if (joins.size > 4) joins.delete(token)
    if (other.table === 'captures') checkMarkdown(other.id)
    if (grew) rewritten(keep, a.number)
    changed(changeOf(other))
    for (const one of linking) changed(changeOf({ table: one.table, id: one.id }))
    // Its words put in whole: an editor showing it opens it again from here. Unchanged, only what the list shows.
    // Where to show it: the divider's name when one was put in, and how the note kept opens (a note as one, else its tier).
    const opens = keep.table === 'captures' ? 'capture' : String(a.tier)
    return write({ token: joinsMade, added, links, mark: grew && added ? mark : null, opens }, changeOf(keep, grew))
  })
  /** A block's words, all of them, to tell whether a note already holds it. */
  const blockWords = (node: Doc): string => node.text ?? (node.content ?? []).map(blockWords).join(node.content?.some((one) => one.text !== undefined) ? '' : '\n')
  /** What a block is matched by: its exact words, or, with none (a picture, a rule), the block itself without its own name. */
  const keyOf = (block: Doc): string => {
    const words = blockWords(block).trim()
    return words ? `w:${words}` : `b:${JSON.stringify({ ...block, attrs: { ...block.attrs, blockId: undefined } })}`
  }
  /** How many lines a block is to read: each line of words in it (a list's items each), or one for a picture or a rule. */
  const linesOf = (block: Doc): number => (block.content?.length && !block.content.some((one) => one.text !== undefined || one.type === 'hardBreak') ? block.content.reduce((sum, one) => sum + linesOf(one), 0) : 1)
  /**
   * What is worked out of a note's words, once a join or its undo has answered: its cards from "question :: answer"
   * lines (`cards`), and a capture's Markdown copy, made here from the stored words as any save without an editor's is.
   */
  const rewritten = (side: Side, number: unknown, cards = true): void => {
    if (cards) lineCardsSoon(side.table, side.id)
    if (side.table === 'captures') owedNoMore(side.id)
    if (side.table === 'captures') setImmediate(() => {
      const stored = db.prepare('select body from captures where id = ?').get(side.id) as { body: string | null } | undefined
      if (stored) void writeMarkdown(Number(number), markdown(storedBody(stored.body)))
    })
  }
  // Taken back: both rows as they were, every column, and the versions of their words the join and this undo kept.
  // Unless the one kept was written in since: then its words stay as they are (nothing of theirs is lost), and the
  // other comes back out of the Bin beside it.
  handle('notes:join:undo', (token: number) => {
    const made = joins.get(token)
    if (!made) return false
    joins.delete(token)
    const put = (side: Side, row: Record<string, unknown>): void => {
      const names = Object.keys(row).filter((name) => name !== 'id')
      db.prepare(`update ${side.table} set ${names.map((name) => `${name} = ?`).join(', ')} where id = ?`).run(...(names.map((name) => row[name]) as string[]), side.id)
      // What the database sets itself as a status changes (haligtree.ts `capture_exit`, `capture_used`), as it was too.
      if (side.table === 'captures') db.prepare('update captures set exited_at = ?, first_used_at = ? where id = ?').run(row.exited_at as string | null, row.first_used_at as string | null, side.id)
    }
    const still = !!db.prepare(`select 1 from ${made.keep.table} where id = ? and body is ?`).get(made.keep.id, made.joined)
    const grew = made.joined !== String(made.rows[0].body ?? 'null')
    // The links led here go back to the other, each in a note not written in since.
    const back = made.linking.filter((one) => !!db.prepare(`select 1 from ${one.table} where id = ? and body is ?`).get(one.id, one.now))
    atomically(() => {
      if (still) put(made.keep, made.rows[0])
      put(made.other, made.rows[1])
      for (const one of back) db.prepare(`update ${one.table} set body = ? where id = ?`).run(one.was, one.id)
      const ids = [...(still ? [made.keep.id] : []), made.other.id, ...back.map((one) => one.id)]
      db.prepare(`delete from versions where id > ? and item_id in (${ids.map(() => '?').join(', ')})`).run(made.versions, ...ids)
    })
    if (still && grew) rewritten(made.keep, made.rows[0].number)
    // Out of the Bin: its copy is written again, as it had one before.
    rewritten(made.other, made.rows[1].number, false)
    for (const one of back) changed(changeOf({ table: one.table, id: one.id }))
    if (!still) return write('both', changeOf(made.other))
    changed(changeOf(made.other))
    return write(true, changeOf(made.keep, grew))
  })
  // A gloss is a row, never an edit: past-you stays readable beside present-you.
  // Any item's: a gem, an article or a capture, so its id is all it needs.
  // Gives back the new row's id, so the toast can take it back.
  handle('gloss', (itemId: string, text: string) => {
    const id = randomUUID()
    db.prepare('insert into glosses (id, item_id, body, created_at) values (?, ?, ?, ?)').run(id, itemId, text, now())
    return write(id)
  })
  // Reworded from the composer's history: the same row, its words put right.
  handle('gloss:edit', (gloss: string, text: string) => {
    const words = String(text ?? '').trim()
    if (!words) return write(false)
    return write(db.prepare('update glosses set body = ? where id = ?').run(words, gloss).changes > 0)
  })
  // The timeline of what you thought of it, newest first: what every surface
  // shows the latest of, and a detail panel shows whole.
  handle('glosses', (itemId: string) =>
    db.prepare('select id, body, author, created_at as createdAt from glosses where item_id = ? order by created_at desc').all(itemId)
  )

  // --- questions: what you keep circling and cannot name yet. Held open on purpose, for years if need be: no prompt,
  // no review, no rot. A question is a note of the kind 'question' (kept things, 19 Dec); its clues are links to notes
  // and lines in its words. It ends when answered (a line on it) or let go; both stay readable.
  // A line that only says where words came from ("From HTOP, under "Dream Weaver".") is never a question's name.
  const ORIGIN = /^from\s+.{1,120}?(,\s*under\s+["“'‘].+["”'’])?\.?$/i
  /** A question's name from its words: its first line that asks something, else its first line that is not where it came from. */
  const askedIn = (text: string): string => {
    const lines = text.split('\n').map((one) => one.replace(/(^|\s)#[\p{L}\p{N}_/-]+/gu, '$1').replace(/\s+/g, ' ').trim()).filter((one) => one && !ORIGIN.test(one))
    return lines.find((one) => one.endsWith('?')) ?? lines[0] ?? ''
  }
  // Questions named by that line before (an import's notes started with it): named once from their own words.
  if (!db.prepare("select 1 from settings where key = 'questionOriginNamesOnce'").get()) {
    for (const row of db.prepare("select id, title from nuggets where tier = 'question'").all() as { id: string; title: string }[]) {
      if (!ORIGIN.test(row.title.trim())) continue
      const words = (db.prepare('select body from glosses where item_id = ? order by created_at limit 1').get(row.id) as { body: string } | undefined)?.body ?? ''
      const named = askedIn(words)
      if (named) db.prepare('update nuggets set title = ? where id = ?').run(cut(named, 300), row.id)
    }
    db.prepare("insert or replace into settings (key, value) values ('questionOriginNamesOnce', 'true')").run()
  }
  // A question is a note of the kind 'question', held in Questions, its own section as Tasks is (the owner, 20 Dec):
  // status 'asked', never in the Inbox or Writing's tree. "Make it a question" takes a note there, as "Make it a task"
  // takes one to Tasks; a new one is a note whose first line asks it (questions-apart.ts).
  handle('question:new', (title: string, captureId?: string) => {
    if (captureId) {
      const named = (db.prepare('select named from captures where id = ?').get(captureId) as { named: number } | undefined)?.named
      if (!askIt(db, captureId, now())) return null
      // Named by what it asks, unless you named it already.
      if (title?.trim() && !named) db.prepare('update captures set title = ?, named = 1 where id = ?').run(cut(title.trim(), 300), captureId)
      return write(captureId, { kind: 'capture', id: captureId })
    }
    const asked = cut((title || 'Untitled').trim(), 300)
    const { id } = keptNote({ title: asked, body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: asked }] }] } })
    // Named by its first line, as a note is: the question is the first line of its words, changed where it is written.
    db.prepare("update captures set kind = 'question', status = 'asked', named = 0 where id = ?").run(id)
    void resolveWaiting(id)
    return write(id)
  })
  // Notes moved to Writing: each note itself, kept ('filed'), in the folder named or at Writing's top with none, or in
  // one of Writing's groups when a group is named. Every note is one kind now (the owner, 18 Dec), so nothing is
  // copied: its id, number, links, pin and reminder are the note's own. From the Inbox, or from a folder (carried onto
  // Writing's top, it is out of the folder: the owner, 14 Dec, "moving pages out of a folder and onto the top level is
  // buggy"). Gives back, for each, where it was, for the Undo. One or many in one write.
  type ToWriting = { capture: string; id: string; folder: string | null; from: string | null; status: string; group: string | null; order: number | null }
  handle('capture:toWriting', (captureIds: string | string[], folder?: string | null) => {
    const target = folder ? (db.prepare('select id, name, list from note_groups where id = ?').get(folder) as { id: string; name: string; list: string } | undefined) : undefined
    const isFolder = target?.list === 'folders'
    const group = target && !isFolder ? target : undefined
    const read = db.prepare('select status, folder_id as folder, group_id as "group", group_order as "order" from captures where id = ?')
    const end = group ? ((db.prepare('select max(group_order) as at from captures where group_id = ?').get(group.id) as { at: number | null }).at ?? -1) : -1
    const put = db.prepare("update captures set status = 'filed', folder_id = ?, group_id = ?, group_order = ? where id = ?")
    const made: ToWriting[] = []
    atomically(() => {
      for (const captureId of [captureIds].flat()) {
        const from = read.get(captureId) as { status: string; folder: string | null; group: string | null; order: number | null } | undefined
        // A note in the Bin, or one that left the Inbox as a gem or tasks, stays where it went.
        if (!from || (from.status !== 'open' && from.status !== 'filed')) continue
        put.run(isFolder ? target!.id : null, group?.id ?? null, group ? end + 1 + made.length : null, captureId)
        made.push({ capture: captureId, id: captureId, folder: target?.name ?? null, from: from.folder, status: from.status, group: from.group, order: from.order })
      }
    })
    return made.length ? write(made) : made
  })
  // Taken back: each note where it was, in the Inbox or its folder and group, as it stood.
  handle('capture:toWriting:undo', (pairs: { capture: string; from?: string | null; status?: string; group?: string | null; order?: number | null }[]) => {
    const back = db.prepare('update captures set status = ?, folder_id = ?, group_id = ?, group_order = ? where id = ? and status = \'filed\'')
    atomically(() => {
      for (const one of pairs) {
        const status = one.status === 'open' || one.status === 'filed' ? one.status : one.from ? 'filed' : 'open'
        back.run(status, status === 'open' ? null : one.from ?? null, one.group ?? null, one.order ?? null, one.capture)
      }
    })
    return write(true)
  })
  // Taken back: a note made a question is the note it was, where it was, named as it was; a question made from nothing goes.
  handle('question:drop', (id: string) => {
    const row = db.prepare("select kind_was from captures where id = ? and kind = 'question'").get(id) as { kind_was: string | null } | undefined
    if (!row) return write(false)
    if (row.kind_was) unaskIt(db, id, { name: true })
    else db.prepare('delete from captures where id = ?').run(id)
    return write(true)
  })
  // A clue: a line of the question's words, or a link to the note it is (never a copy of it). `doc`: words not kept as
  // a note yet (quick capture's draft, words picked in a note), as the editor holds them. Gives back the clue's key,
  // which takes exactly what it added back out again.
  type Block = Doc
  const questionWords = (id: string): Doc | null => {
    const row = db.prepare("select body from captures where id = ? and kind = 'question'").get(id) as { body: string | null } | undefined
    if (!row) return null
    const kept = readKept(row.body)
    return kept && typeof kept === 'object' ? (kept as Doc) : { type: 'doc', content: typeof kept === 'string' && kept.trim() ? kept.split(/\n{2,}/).map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })) : [] }
  }
  const putQuestionWords = (id: string, doc: Doc): void => {
    db.prepare('update captures set body = ?, edited_at = ? where id = ?').run(JSON.stringify(doc), now(), id)
  }
  // A goal's log (goals stay rows of their own, kept things): a dated row of its own, as it always was, the note it came
  // from taken out of the Inbox into it. Its key is the row's id.
  const logToGoal = (id: string, text: string, sourceId?: string, doc?: unknown, about?: string | null): string | null => {
    if (!db.prepare("select 1 from nuggets where id = ? and tier = 'goal'").get(id)) return null
    const from = sourceId ? db.prepare('select body from captures where id = ?').get(sourceId) as { body: string | null } | undefined : undefined
    if (sourceId && !from) return null
    const words = from ? plain(readKept(from.body)).trim() : String(text ?? '').trim()
    const kept = from ? from.body ?? null : doc && typeof doc === 'object' && (doc as Doc).content?.length ? JSON.stringify(doc) : null
    if (!words && !kept) return null
    const log = randomUUID()
    db.prepare('insert into glosses (id, item_id, body, doc, created_at, source_id, about) values (?, ?, ?, ?, ?, ?, ?)').run(log, id, words, kept, now(), sourceId ?? null, about ?? null)
    db.prepare('update nuggets set updated_at = ? where id = ?').run(now(), id)
    if (sourceId) db.prepare("update captures set status = 'promoted' where id = ? and status = 'open'").run(sourceId)
    return write(log)
  }
  // `about`: the checkpoint or step of the goal a log is about.
  handle('clue', (id: string, text: string, sourceId?: string, doc?: unknown, about?: string | null) => {
    const words = questionWords(id)
    if (!words) return logToGoal(id, text, sourceId, doc, about)
    const source = sourceId ? db.prepare(`select id, ${LABEL} as label, number from captures where id = ?`).get(sourceId) as { id: string; label: string; number: number } | undefined : undefined
    if (sourceId && !source) return null
    const blocks: Block[] = source
      ? [{ type: 'paragraph', content: [{ type: 'noteLink', attrs: { id: source.id, label: source.label || 'Untitled', key: `${NOTE_KEY}-${source.number}` } }] }]
      : doc && typeof doc === 'object' && (doc as Doc).content?.length ? (doc as Doc).content!
        : String(text ?? '').trim() ? String(text).trim().split(/\n{2,}/).map((one) => ({ type: 'paragraph', content: [{ type: 'text', text: one.trim() }] })) : []
    if (!blocks.length) return null
    putQuestionWords(id, { ...words, content: [...(words.content ?? []), ...blocks] })
    // A note given as a clue is kept in Writing, linked from the question; its key says so, for the Undo to put it back.
    const filed = source ? db.prepare("update captures set status = 'filed' where id = ? and status = 'open'").run(source.id).changes > 0 : false
    // The note moved too: said as its own change, or the lists kept their read of it and showed it still in the Inbox
    // (captures.ts `changed` reads again only the rows it is told of).
    if (filed) write(null, { kind: 'capture', id: source!.id })
    return write(JSON.stringify({ q: id, blocks: JSON.stringify(blocks), ...(filed ? { filed: source!.id } : {}) }), { kind: 'capture', id })
  })
  // A clue taken back by its key: the lines it added go from the question's words, the last of them that match. A key
  // that is a row's id is a goal's log, or a clue a question kept before its clues were its words: that row goes.
  type LogRow = { id: string; item_id: string; body: string; doc: string | null; created_at: string; source_id: string | null; about: string | null }
  const logRow = (clue: string): LogRow | undefined => db.prepare('select id, item_id, body, doc, created_at, source_id, about from glosses where id = ?').get(clue) as LogRow | undefined
  const cutLog = (row: LogRow): void => {
    if (row.source_id) db.prepare("update captures set status = 'open' where id = ? and status = 'promoted'").run(row.source_id)
    db.prepare('delete from glosses where id = ?').run(row.id)
  }
  const cutClue = (clue: string): boolean => {
    const row = logRow(clue)
    if (row) return (cutLog(row), true)
    let said: { q?: string; blocks?: string; filed?: string }
    try { said = JSON.parse(clue) as { q?: string; blocks?: string; filed?: string } } catch { return false }
    const words = said.q ? questionWords(said.q) : null
    const blocks = JSON.parse(said.blocks ?? '[]') as Block[]
    if (!words || !blocks.length) return false
    const content = words.content ?? []
    const want = blocks.map((one) => JSON.stringify(one))
    for (let at = content.length - blocks.length; at >= 0; at--)
      if (want.every((one, step) => JSON.stringify(content[at + step]) === one)) {
        putQuestionWords(said.q!, { ...words, content: [...content.slice(0, at), ...content.slice(at + blocks.length)] })
        // The note it linked, back in the Inbox it came from.
        if (said.filed) db.prepare("update captures set status = 'open' where id = ? and status = 'filed'").run(said.filed)
        return true
      }
    return false
  }
  handle('clue:drop', (clue: string) => write(cutClue(clue)))
  // A clue deleted, kept whole for its undo: gives back what puts it back (a log's whole row, its own id and day).
  handle('clue:cut', (clue: string) => {
    const row = logRow(clue)
    if (row) return (cutLog(row), write(row))
    return write(cutClue(clue) ? { id: clue } : null)
  })
  handle('clue:put', (row: { id: string; item_id?: string; body?: string; doc?: string | null; created_at?: string; source_id?: string | null; about?: string | null }) => {
    if (row?.item_id) {
      db.prepare('insert or ignore into glosses (id, item_id, body, doc, created_at, source_id, about) values (?, ?, ?, ?, ?, ?, ?)').run(row.id, row.item_id, row.body ?? '', row.doc ?? null, row.created_at ?? now(), row.source_id ?? null, row.about ?? null)
      if (row.source_id) db.prepare("update captures set status = 'promoted' where id = ? and status = 'open'").run(row.source_id)
      return write(true)
    }
    let said: { q?: string; blocks?: string; filed?: string }
    try { said = JSON.parse(row?.id ?? '') as { q?: string; blocks?: string; filed?: string } } catch { return write(false) }
    const words = said.q ? questionWords(said.q) : null
    if (!words) return write(false)
    putQuestionWords(said.q!, { ...words, content: [...(words.content ?? []), ...(JSON.parse(said.blocks ?? '[]') as Block[])] })
    if (said.filed) db.prepare("update captures set status = 'filed' where id = ? and status = 'open'").run(said.filed)
    return write(true)
  })
  // Answered, with what you concluded in one line (`answer`, kept on the question; empty, none), or let go. No page is
  // made: an answer is the question's, not a note of its own (the owner, 17 Dec). `again` is an undo putting back how it
  // was settled: the line it had is kept as it was. `at`: an undo of a reopen, settled again on the day it first was.
  handle('question:close', (id: string, how: 'answered' | 'let go', again = false, at?: string | null, answer?: string | null) => {
    if (!db.prepare("select 1 from captures where id = ? and kind = 'question'").get(id)) return write(false)
    db.prepare('update captures set closed_at = ?, closed_how = ? where id = ?').run(again && at ? at : now(), how, id)
    if (how === 'answered' && !again) db.prepare('update captures set answer = ? where id = ?').run(String(answer ?? '').replace(/\s+/g, ' ').trim() || null, id)
    return write(true)
  })
  // Answered, the answer kept as a note too: a note in Writing whose words are the line, linked from the question as its
  // clues are, so the question's page lists it with them. Gives back what the Undo takes away (the note and its link).
  handle('question:answer:note', (id: string, answer: string) => {
    const line = String(answer ?? '').replace(/\s+/g, ' ').trim()
    const words = questionWords(id)
    if (!line || !words) return write(null)
    let made: { note: string; clue: string } | null = null
    atomically(() => {
      db.prepare('update captures set closed_at = ?, closed_how = ?, answer = ? where id = ?').run(now(), 'answered', line, id)
      const { id: note, number } = keptNote({ title: line, body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: line }] }] } })
      // Named by its first line, as a note is.
      db.prepare('update captures set named = 0 where id = ?').run(note)
      const blocks: Block[] = [{ type: 'paragraph', content: [{ type: 'noteLink', attrs: { id: note, label: cut(line, 300), key: `${NOTE_KEY}-${number}` } }] }]
      putQuestionWords(id, { ...words, content: [...(words.content ?? []), ...blocks] })
      made = { note, clue: JSON.stringify({ q: id, blocks: JSON.stringify(blocks) }) }
    })
    return write(made)
  })
  // Its Undo: the question open again, the link out of its words, the note gone.
  handle('question:answer:note:undo', (id: string, made: { note: string; clue: string }) => {
    atomically(() => {
      cutClue(made.clue)
      db.prepare('delete from captures where id = ?').run(made.note)
      db.prepare("update captures set closed_at = null, closed_how = null where id = ? and kind = 'question'").run(id)
    })
    return write(true)
  })
  // Held again: open once more. Its answer's line is kept, unseen while it is open, for an undo to put back.
  handle('question:reopen', (id: string) => write(db.prepare("update captures set closed_at = null, closed_how = null where id = ? and kind = 'question'").run(id)))
  // Now and then, a question still open comes back as a nudge, never a graded card: things come back to you. Gated like
  // a nudge (never in quiet hours or safe mode), off in Settings, at most one a day, never the same one twice in a fortnight.
  handle('question:back', () => {
    const { blackout, held } = gate()
    if (blackout || held || !backOf(settings().comeBack, 'questions').on) return null
    const row = db.prepare(`select id, ${LABEL} as title, captured_at as createdAt, body, named from captures
      where ${QUESTION_NOTE} and closed_at is null and archived_at is null and private = 0 and id not in (select nugget_id from hint_events where shown_at >= ?)
      order by random() limit 1`).get(ago(14)) as { id: string; title: string; createdAt: string; body: string | null; named: number } | undefined
    if (!row || nudgedToday('question')) return null
    const kept = (db.prepare('select count(*) as n from glosses where item_id = ?').get(row.id) as { n: number }).n
    return { id: row.id, title: row.title, createdAt: row.createdAt, clues: clueCount(row.body, !!row.named) + kept }
  })

  // --- goals: a day you are working toward, and the road to it. A goal
  // lives beside the questions, a gem row with its own tier: dated logs
  // (glosses, kept by the same 'clue' channel), never reviewed, never rotting.
  // It ends when you say how it went: made it, missed, or let go.
  const isDay = (day: unknown): day is string => typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day)
  // A null `target` is a someday goal: on the life list, no day to it, no countdown.
  handle('goal:new', (title: string, target: string | null, from?: string | null, why?: string | null) => {
    if (target !== null && !isDay(target)) return null
    const start = isDay(from) ? from : dayKey()
    const id = randomUUID()
    db.prepare("insert into nuggets (id, tier, kind, title, body, why, goal_at, goal_from, goal_color, created_at, updated_at) values (?, 'goal', 'note', ?, 'null', ?, ?, ?, ?, ?, ?)")
      .run(id, cut(String(title ?? '').trim(), 300) || 'Untitled', why?.trim() || null, target, target && start > target ? target : start, freeGoalColor(), now(), now())
    goalPassed(id)
    goalsTold()
    return write(id)
  })
  // Its dates moved: the start never after the target. Milestones it has
  // already passed on the new dates are marked, so none floods in.
  // `target: null` takes its day away: a someday goal. One given a day starts its road today.
  handle('goal:dates', (id: string, dates: { target?: string | null; from?: string }) => {
    const row = db.prepare("select goal_at, goal_from from nuggets where id = ? and tier = 'goal'").get(id) as { goal_at: string | null; goal_from: string | null } | undefined
    if (!row) return null
    const target = dates.target === null ? null : isDay(dates.target) ? dates.target : row.goal_at
    const from = isDay(dates.from) ? dates.from : !row.goal_at && target ? dayKey() : row.goal_from ?? dayKey()
    db.prepare('update nuggets set goal_at = ?, goal_from = ?, updated_at = ? where id = ?').run(target, target && from > target ? target : from, now(), id)
    goalPassed(id)
    goalsTold()
    return write(true)
  })
  // `at`: an undo of a reopen, settled again on the day it first was.
  // 'on ice' is a pause, kept the same way: closed since it was put there, so
  // every open list (the strip, the stickies, the nudges) leaves it out.
  // `why`: given up with a reason, if the person wants to say one. It is its log's last line too, so it is read where the
  // rest of its story is.
  handle('goal:close', (id: string, how: 'made it' | 'missed' | 'let go' | 'on ice', at?: string | null, why?: string | null, spent?: boolean) => {
    if (!['made it', 'missed', 'let go', 'on ice'].includes(how)) return null
    const said = cut(String(why ?? '').replace(/\s+/g, ' ').trim(), 300)
    const done = db.prepare("update nuggets set closed_at = ?, closed_how = ?, closed_why = ? where id = ? and tier = 'goal'").run(at || now(), how, said || null, id).changes > 0
    goalLog('close', id, `${how}${done ? '' : ' (no row changed)'}`)
    goalsTold()
    // Reached, from any way in (its page, its card on the desktop, a menu): what plays is Settings' to say, once the
    // notice's Undo has gone (celebrate.ts); never for an undo putting back how it was settled (`at`).
    if (done && how === 'made it' && !at) cheerSoon('goal', id, null, spent)
    return write(done, undefined, true)
  })
  // Off ice: open again, its day moved out by the days it was on ice, so the
  // pause cost it none. Gives back the days moved and the day it was for, for Undo.
  handle('goal:thaw', (id: string) => {
    const row = db.prepare("select goal_at, closed_at from nuggets where id = ? and tier = 'goal' and closed_how = 'on ice'").get(id) as { goal_at: string | null; closed_at: string } | undefined
    if (!row) return null
    // A someday goal has no day to move: it is simply open again.
    const days = row.goal_at ? Math.max(0, daysBetween(dayKey(row.closed_at), dayKey())) : 0
    const target = row.goal_at && dayKey(noon(row.goal_at).add(days, 'day').toDate())
    const { was: plan } = noted(db, id, () => {
      db.prepare('update nuggets set closed_at = null, closed_how = null, closed_why = null, goal_at = ?, updated_at = ? where id = ?').run(target, now(), id)
      // Its checkpoints wait as long as it did, and its practices ask from today.
      pushCheckpoints(db, id, row.goal_at ? days : Math.max(0, daysBetween(dayKey(row.closed_at), dayKey())))
      wake(db, id)
    })
    // One “Start fresh…” put on ice is back: its record says so (start-fresh.ts).
    broughtBack('goal', id)
    goalPassed(id)
    goalsTold()
    return write({ days, was: row.goal_at, iced: row.closed_at, plan }, undefined, true)
  })
  handle('goal:reopen', (id: string) => {
    const done = db.prepare("update nuggets set closed_at = null, closed_how = null, closed_why = null where id = ? and tier = 'goal'").run(id).changes > 0
    if (done) wake(db, id)
    goalLog('reopen', id, done ? '' : '(no row changed)')
    goalsTold()
    return write(done, undefined, true)
  })
  // The tasks that are steps toward it (a task's `goal_id`), out of the Bin, by their first day.
  // What its steps came to, read from the tasks themselves (no copies kept): each step ticked done, each thought in a
  // step's Log and each focus session ended on one, newest first, every line named by its task. The goal's page lists
  // them in its log beside its own logs (the owner, 6 Dec: "task updates are also goal logs").
  handle('goal:trail', (id: string) => db.prepare(`select * from (${goalWork('?1')}) order by at desc`).all(String(id)))
  // Each goal under way in a span (a digest's "Your goals this week"), with what it got in it, its own logs and its
  // steps' work alike, and when it was last touched at all. Under way: not settled, or reached within the span.
  handle('goals:attention', (from: string, to: string) => db.prepare(`select n.id, n.title, n.goal_at as goalAt, n.created_at as createdAt, n.closed_how as closedHow,
      (select count(*) from (${goalWork('n.id')}) where kind = 'done' and at between ?1 and ?2) as done,
      (select count(*) from tasks t where t.goal_id = n.id and t.status != 'dropped' and coalesce(t.goal_linked_at, t.created_at) between ?1 and ?2) as added,
      (select count(*) from tasks t where t.goal_id = n.id and t.status != 'dropped') as steps,
      (select count(*) from (${goalWork('n.id')}) where kind = 'session' and at between ?1 and ?2) as sessions,
      (select coalesce(sum(ms), 0) from (${goalWork('n.id')}) where kind = 'session' and at between ?1 and ?2) as ms,
      (select count(*) from glosses g where g.item_id = n.id and g.created_at between ?1 and ?2)
        + (select count(*) from (${goalWork('n.id')}) where kind = 'thought' and at between ?1 and ?2) as logs,
      ${goalTouched('n.id')} as touched
    from nuggets n where n.tier = 'goal' and n.archived_at is null and n.created_at <= ?2
      and (n.closed_at is null or (n.closed_how = 'made it' and n.closed_at between ?1 and ?2))
    order by n.goal_at is null, n.goal_at, n.created_at`).all(String(from), String(to)))
  handle('goal:steps', (id: string) => db.prepare("select id, title, status, due_at as dueAt, span_end as spanEnd from tasks where goal_id = ? and status != 'dropped' order by due_at is null, due_at, created_at").all(String(id)))
  // Its colour, one of GOAL_COLORS.
  handle('goal:color:set', (id: string, color: string) => {
    if (!GOAL_COLORS.includes(color)) return write(false)
    const done = db.prepare("update nuggets set goal_color = ? where id = ? and tier = 'goal'").run(color, id).changes > 0
    goalsTold()
    return write(done)
  })
  // How often this goal shows on the desktop; null is not at all.
  handle('goal:beacon:set', (id: string, mode: 'always' | 'sometimes' | 'off' | null) => write(setGoalBeacon(id, mode)))
  // Taken back: the goal and its logs go, and a capture logged in it is open again.
  handle('goal:drop', (id: string) => {
    if (!db.prepare("select 1 from nuggets where id = ? and tier = 'goal'").get(id)) return write(false)
    for (const log of db.prepare('select source_id from glosses where item_id = ? and source_id is not null').all(id) as { source_id: string }[])
      db.prepare("update captures set status = 'open' where id = ?").run(log.source_id)
    db.prepare('delete from glosses where item_id = ?').run(id)
    db.prepare('delete from nuggets where id = ?').run(id)
    // Its plan goes with it: its steps under a checkpoint too, which stand nowhere else; its tasks and practices stay in Tasks.
    db.prepare('delete from checkpoints where goal_id = ?').run(id)
    db.prepare(`delete from tasks where goal_id = ? and ${LIGHT}`).run(id)
    db.prepare('update tasks set goal_id = null, checkpoint_id = null, step_in = null where goal_id = ?').run(id)
    goalsTold()
    return write(true, undefined, true)
  })
  // --- its plan (goal-plan.ts): checkpoints, steps and practices, what was done of them, and each change with its Undo.
  handle('goals:plan', () => plansOf(db))
  handle('goals:did', (from: string, to: string) => (isDay(from) && isDay(to) ? didsOf(db, from, to) : []))
  const plan = planActs(db, { add: (text, plain) => putTask(taskOf(text, plain), text, null, plain).id, finish: (id) => finish(id) })
  ipcMain.handle('haligtree:goal:plan', (event, goal: string, act: keyof PlanActs, ...args: unknown[]) => {
    if (!Object.hasOwn(plan, act) || !db.prepare("select 1 from nuggets where id = ? and tier = 'goal'").get(goal)) return null
    const done = many(() => noted(db, goal, () => (plan[act] as (goal: string, ...args: unknown[]) => unknown)(goal, ...args)))
    if (act === 'reach' && args[1] === true) cheerSoon('checkpoint', String(args[0]), event.sender)
    goalsTold()
    return done
  })
  handle('goal:plan:undo', (was: Was) => {
    many(() => putBack(db, Array.isArray(was) ? was : []))
    goalsTold()
    return true
  })

  // --- review
  // Due items with a prompt, most at risk first, inside the day's two limits so
  // the queue can always be finished.
  // The new-item cap, tuned by its own instrument: when reviews more than a
  // day overdue outnumber a day's limit, the queue is not being finished, and
  // half as many new ones come in until it is. Said in Settings, never silent.
  const newCap = (): { cap: number; tuned: boolean; behind: number } => {
    const { newPerDay, reviewsPerDay } = settings()
    const behind = (db.prepare(`select count(*) n from nuggets where coalesce(prompt, '') != '' and suspended = 0 and archived_at is null and state is not null and due_at <= ?`)
      .get(ago(1)) as { n: number }).n
    // With no limit on reviews, behind means more than ten days' worth of new cards.
    const tuned = behind > (reviewsPerDay || newPerDay * 10)
    return { cap: tuned ? Math.floor(newPerDay / 2) : newPerDay, tuned, behind }
  }
  handle('review:tuning', newCap)
  // Today's sitting in two honest numbers: seconds a card (60 at most each),
  // and the card you still knew after the longest gap, with the gap in days.
  handle('review:today', () => {
    const since = new Date(startOfDay()).toISOString()
    const pace = (db.prepare('select avg(min(ms, 60000)) ms from review_log where ms is not null and reviewed_at >= ?').get(since) as { ms: number | null }).ms
    const best = db.prepare(`select r.item_id as id, julianday(r.reviewed_at) - julianday((select max(p.reviewed_at) from review_log p where p.item_id = r.item_id and p.reviewed_at < r.reviewed_at)) as gap
      from review_log r where r.reviewed_at >= ? and r.grade > 1 order by gap desc limit 1`).get(since) as { id: string; gap: number | null } | undefined
    const card = best?.gap && best.gap >= 7 ? (db.prepare("select prompt, label('', body) as answer from nuggets where id = ?").get(best.id) as { prompt: string | null; answer: string | null } | undefined) : undefined
    // A fill-in card is said by its whole sentence (its words, as lists name it), never with the blank: "daughters of
    // Zeus and Mnemosyne", not "and _____".
    const prompt = card?.prompt?.includes('_____') ? card.answer?.trim() || card.prompt : card?.prompt
    // How many were reviewed today, and when the last was: Review counts the day, not the sitting.
    const day = db.prepare('select count(*) n, max(reviewed_at) last from review_log where reviewed_at >= ?').get(since) as { n: number; last: string | null }
    // Days reviewed in the last seven, today included: one day off cannot break it, unlike a run.
    const week = (db.prepare("select count(distinct date(reviewed_at, 'localtime')) n from review_log where reviewed_at >= ?").get(new Date(startOfDay(-6)).toISOString()) as { n: number }).n
    return { seconds: pace ? Math.round(pace / 1000) : null, kept: prompt ? { prompt, days: Math.floor(best!.gap!) } : null, done: day.n, last: day.last, week }
  })
  // How long a card takes you, from your last 200 reviews, each counted as 60 seconds at most (a card left open is not a slow card).
  handle('review:pace', () => (db.prepare('select avg(min(ms, 60000)) as ms from (select ms from review_log where ms is not null order by reviewed_at desc limit 200)').get() as { ms: number | null }).ms)
  /**
   * Whether a card is about a goal under way (begun, not yet closed): it
   * shares a tag with the goal's name or its logs, links to the goal, or is
   * linked from its logs. Null when no goal is under way, or none has any.
   */
  const goalLift = (): ((row: Record<string, unknown>) => boolean) | null => {
    const goals = db.prepare("select id, title from nuggets where tier = 'goal' and closed_at is null and archived_at is null and goal_from <= ?").all(dayKey()) as { id: string; title: string }[]
    if (!goals.length) return null
    const logs = db.prepare('select body from glosses where item_id = ?')
    const tags = new Set<string>()
    const linked = new Set<string>()
    for (const goal of goals) {
      const said = (logs.all(goal.id) as { body: string }[]).map((one) => one.body)
      for (const tag of tagsIn([goal.title, ...said].join(' '))) tags.add(tag)
      for (const body of said) for (const link of mentionsIn(JSON.stringify(body)).keys()) linked.add(link.includes(':') ? link.split(':')[1] : link)
    }
    const ids = new Set(goals.map((goal) => goal.id))
    if (!tags.size && !linked.size && !db.prepare("select 1 from nuggets where tier != 'goal' and body like '%goal:%' limit 1").get()) return null
    return (row) => {
      if (linked.has(String(row.id))) return true
      const body = typeof row.body === 'string' ? row.body : null
      if ([...mentionsIn(body).keys()].some((link) => link.startsWith('goal:') && ids.has(link.slice(5)))) return true
      if (!tags.size) return false
      let words = body ?? ''
      try { words = plain(JSON.parse(words)) } catch { /* Markdown, as it is */ }
      return tagsBeside(tagsIn(`${row.title ?? ''} ${words}`), row.fields).some((tag) => tags.has(tag))
    }
  }
  // The cards' own stamp: it moves with a write to a card (a row that asks), a review, a deck's rules, a thought on
  // a card or a setting, and with nothing else. Kept by triggers of this connection's own (temp: nothing is written
  // to the book's file). On the book's stamp, every note saved while typing read every card again at the menu bar's
  // next half minute: 100 to 500 ms of main, all windows waiting (freeze logs 19 to 25 Nov, `timer every 30000 ms`).
  db.exec("create temp table if not exists card_stamp (n integer not null); insert into card_stamp select 0 where not exists (select 1 from card_stamp)")
  const asks = (row: 'new' | 'old'): string => `coalesce(${row}.prompt, '') != ''`
  for (const [table, op, when] of [
    ['nuggets', 'insert', asks('new')], ['nuggets', 'update', `${asks('old')} or ${asks('new')}`], ['nuggets', 'delete', asks('old')],
    ...['review_log', 'tag_meta', 'settings', 'glosses'].flatMap((table) => ['insert', 'update', 'delete'].map((op) => [table, op, '1'])),
  ] as const)
    db.exec(`create temp trigger if not exists card_stamp_${table}_${op} after ${op} on main.${table} when ${when} begin update card_stamp set n = n + 1; end`)
  const cardStamp = (): number => (db.prepare('select n from card_stamp').get() as { n: number }).n
  // Every card that asks, read once and then kept row by row. A write to a card, to its reviews or to its thoughts
  // marks that card (card_touched, by triggers of this connection's own), and only the cards marked are read again;
  // a deck's rules or dates (tag_meta) mark them all. Read whole on every grade, 30,000 cards' rows and words held main
  // for 300 ms three times over (the count, the menu bar, the shelf's buckets): the next card waited two seconds.
  // Each card marked with the moment (a count, `card_seq`) it was last written, so every list kept of the cards (here,
  // and the card browser's, `allCards`) reads again only the cards written since it was read. The count moves when a
  // list is read, not with each write: an import writes 120,000 rows, and moving it with each made the import slower.
  db.exec(`create temp table if not exists card_touched (id text primary key, at integer not null);
    create index if not exists temp.card_touched_by_at on card_touched(at);
    create temp table if not exists card_seq (n integer not null); insert into card_seq select 0 where not exists (select 1 from card_seq);
    create temp table if not exists card_whole (n integer not null); insert into card_whole select 0 where not exists (select 1 from card_whole)`)
  const TOUCH = 'insert or replace into card_touched'
  for (const [table, op, when, id] of [
    ['nuggets', 'insert', asks('new'), 'new.id'], ['nuggets', 'update', `${asks('old')} or ${asks('new')}`, 'new.id'], ['nuggets', 'delete', asks('old'), 'old.id'],
    ...['review_log', 'glosses'].flatMap((table) => [['insert', 'new'], ['update', 'new'], ['delete', 'old']].map(([op, row]) => [table, op, '1', `${row}.item_id`]))
  ] as const)
    db.exec(`create temp trigger if not exists card_touched_${table}_${op} after ${op} on main.${table} when ${when} begin ${TOUCH} values (${id}, (select n from card_seq)); end`)
  for (const op of ['insert', 'update', 'delete']) db.exec(`create temp trigger if not exists card_whole_tag_meta_${op} after ${op} on main.tag_meta begin update card_whole set n = n + 1; end`)
  // A card kept from a page shows the page's address and name, read off its capture.
  db.exec(`create temp trigger if not exists card_touched_captures after update of page_url, window_title on main.captures
    begin ${TOUCH} select id, (select n from card_seq) from nuggets where capture_id = new.id and coalesce(prompt, '') != ''; end`)
  // A card as kept: its row, and what every count reads of it on every card, as fields of its own (a row from SQLite is
  // slow to read field by field: going through 30,000 of them took 20 ms a count). What it was worked out to be (its
  // exam and its tag's rule, for the day `seen`; its tags; its schedule) is kept with it until it is read again.
  type CardKept = {
    row: Record<string, unknown>; id: string; state: string | null; dueAt: string | null; createdAt: string; off: boolean; superseded: boolean; shared: boolean
    seen: string | null; exam: Exam | null; rule: 'paused' | 'maintaining' | null; tags: string[] | null; card: Card | null | undefined
    lapses: number | null; last: number | null
  }
  const keepCard = (row: Record<string, unknown>): CardKept => ({
    row, id: String(row.id), state: (row.state as string | null) ?? null, dueAt: (row.dueAt as string | null) ?? null, createdAt: String(row.createdAt ?? ''),
    off: !!row.suspended || !!row.archivedAt, superseded: !!row.supersededBy,
    // From a shared deck (Anki) or the example deck: kept in the deck's own order, never shuffled in with yours.
    shared: String(row.origin ?? '').startsWith('anki:') || String(row.body ?? '').endsWith(`#${EXAMPLE_TAG}"`),
    seen: null, exam: null, rule: null, tags: null, card: undefined, lapses: null, last: null
  })
  let cardsRead: { whole: number; at: number; rows: Map<string, CardKept> } | null = null
  /**
   * The cards written since `at` (a moment of card_seq, from an earlier read), and the moment for the next read: the
   * count moves on (quietly, as no list shows it), so every write after this one is marked later than it.
   */
  const touchedSince = (at: number): { ids: string[]; now: number } => {
    const ids = (db.prepare('select id from card_touched where at >= ?').all(at) as { id: string }[]).map((one) => one.id)
    const now = quietly(() => (db.prepare('update card_seq set n = n + 1 returning n').get() as { n: number }).n)
    return { ids, now }
  }
  // Only what deciding which cards come reads: a card's name as lists show it, its misses and its thoughts are read for
  // the cards put up (`shownRows`). Read with all of that, every card of a 30,000-card deck took 300 ms; this, 60.
  const CARD_ROW = `select id, title, prompt, body, state, due_at as dueAt, created_at as createdAt, suspended, archived_at as archivedAt,
      superseded_by as supersededBy, source as origin, line_of as lineOf, starred_at as starredAt, fields
    from nuggets where coalesce(prompt, '') != ''`
  // Where each card is from, said on it: your gems (made from a note you remembered), an imported deck, or made here.
  const CAME_FROM = `case when deck is not null then 'deck' when exists (select 1 from captures c where c.id = nuggets.capture_id and c.remembered_at is not null) then 'gems' else 'here' end`
  const CARD_SHOWN = `select ${ITEM}, body, state, source as origin, ${CAME_FROM} as cameFrom,
      (select grade from review_log where item_id = nuggets.id order by reviewed_at desc limit 1) as last,
      (select body from glosses where item_id = nuggets.id and author = 'user' order by created_at desc limit 1) as gloss
    from nuggets where id in (select value from json_each(?))`
  /** The cards to put up, each read whole as a card is shown, in the order given. */
  const shownRows = (rows: Record<string, unknown>[]): Record<string, unknown>[] => {
    const whole = new Map((db.prepare(CARD_SHOWN).all(JSON.stringify(rows.map((row) => row.id))) as Record<string, unknown>[]).map((row) => [String(row.id), row]))
    return rows.map((row) => whole.get(String(row.id)) ?? row)
  }
  /** Each card's misses after it was learnt and its last grade, for the practice rounds: read for the cards that lack them. */
  const missesOf = (cards: CardKept[]): void => {
    const need = cards.filter((kept) => kept.lapses === null)
    if (!need.length) return
    // Many: one pass over the log for every card (the last grade is the one beside each card's newest review).
    const many = need.length > 200
    const lapses = many ? new Map((db.prepare('select item_id as id, count(*) n from review_log where grade = 1 and first = 0 group by item_id').all() as { id: string; n: number }[]).map((row) => [row.id, row.n])) : null
    const last = many ? new Map((db.prepare('select item_id as id, grade, max(reviewed_at) from review_log group by item_id').all() as { id: string; grade: number }[]).map((row) => [row.id, row.grade])) : null
    const lapsesOf = db.prepare('select count(*) n from review_log where item_id = ? and grade = 1 and first = 0')
    const lastOf = db.prepare('select grade from review_log where item_id = ? order by reviewed_at desc limit 1')
    for (const kept of need) {
      kept.lapses = lapses ? lapses.get(kept.id) ?? 0 : (lapsesOf.get(kept.id) as { n: number }).n
      kept.last = last ? last.get(kept.id) ?? null : ((lastOf.get(kept.id) as { grade: number } | undefined)?.grade ?? null)
    }
  }
  const cardRows = (): Map<string, CardKept> => {
    const whole = (db.prepare('select n from card_whole').get() as { n: number }).n
    const { ids: touched, now: at } = touchedSince(cardsRead?.at ?? Infinity)
    // Many at once (an import, a deck reset) reads them all in one go: one read beats thousands of single ones.
    if (!cardsRead || cardsRead.whole !== whole || touched.length > 2000) {
      cardsRead = { whole, at, rows: new Map((db.prepare(CARD_ROW).all() as Record<string, unknown>[]).map((row) => [String(row.id), keepCard(row)])) }
      return cardsRead.rows
    }
    cardsRead.at = at
    const one = db.prepare(`${CARD_ROW} and id = ?`)
    for (const id of touched) {
      const row = one.get(id) as Record<string, unknown> | undefined
      if (row) cardsRead.rows.set(id, keepCard(row))
      else cardsRead.rows.delete(id)
    }
    return cardsRead.rows
  }
  /** A kept card's tags, from its name, question and answer: worked out once for each card read. */
  const tagsOfCard = (kept: CardKept): string[] => (kept.tags ??= tagsBeside(tagsIn(`${kept.row.title ?? ''} ${kept.row.prompt ?? ''} ${plain(JSON.parse((kept.row.body as string) ?? 'null'))}`), kept.row.fields))
  /** A kept card with its exam and its tag's rule: worked out once a day for each card read (an exam's dates are read against today). */
  const placedToday = (): ((kept: CardKept) => CardKept) => {
    const exam = examOf()
    const rule = tagRules()
    const day = dayKey()
    return (kept) => (kept.seen === day ? kept : Object.assign(kept, { seen: day, exam: exam(kept.row), rule: rule(kept.row) }))
  }
  // Today's cards in Review's order, without the four grades' days each one shows (worked out only for Review's own
  // queue): Home, the menu bar's count and the Feed want which cards and how many, and working the days out for
  // every card due took most of 150 to 300 ms of main a time on a big book.
  const dueInOrder = (): { row: Record<string, unknown>; exam: Exam | null }[] => {
    const { reviewsPerDay } = settings()
    const newPerDay = newCap().cap
    // Today on your calendar, not London's: a day's limits start at your midnight.
    const today = new Date(startOfDay()).toISOString()
    const done = db.prepare('select sum(first) as fresh, count(*) - sum(first) as old from review_log where reviewed_at >= ?').get(today) as { fresh: number | null; old: number | null }
    // Most at risk: the lowest chance of recall now, by the card's own memory.
    const risk = scheduler()
    const placed = placedToday()
    // Everything tested, so a card with an exam ahead can be called in for the
    // last look even when its own schedule would wait past the date.
    const tested: CardKept[] = []
    for (const kept of cardRows().values()) {
      if (kept.off) continue
      placed(kept)
      // A paused tag's cards wait; a maintained tag's keep coming, but no new ones start.
      if (kept.rule !== 'paused' && (!!kept.state || kept.rule !== 'maintaining')) tested.push(kept)
    }
    const swept = ({ row, exam }: { row: Record<string, unknown>; exam: Exam | null }): boolean => {
      if (!exam || Date.now() < exam.sweep) return false
      const last = cardOf(row.state as string).last_review
      // A card buried today waits for tomorrow, which falls before the exam
      // ends; only one whose own day would come after it is called in early.
      const due = row.dueAt ? new Date(String(row.dueAt)).getTime() : 0
      return (!last || last.getTime() < exam.sweep) && (due <= Date.now() || due > startOfDay(1, exam.day))
    }
    const nearest = (a: { exam: Exam | null }, b: { exam: Exam | null }): number => (a.exam?.day ?? Infinity) - (b.exam?.day ?? Infinity)
    // Now, read once: asked again for each of 30,000 cards it was a tenth of the count's time.
    const at = now()
    const due = tested
      .filter((one) => one.state && ((one.dueAt !== null && one.dueAt <= at) || swept(one)))
      .map((one) => ({ ...one, recall: risk.get_retrievability(one.card ??= cardOf(one.state), new Date(), false) }))
      // Nearest exam first, then most at risk.
      .sort((a, b) => nearest(a, b) || a.recall - b.recall)
    // Cards with an exam ahead are not held back by the daily limit: the date is.
    const room = reviewsPerDay ? Math.max(0, reviewsPerDay - (done.old ?? 0)) : Infinity
    const examDue = due.filter((one) => one.exam)
    const otherDue = due.filter((one) => !one.exam).slice(0, Math.max(0, room - examDue.length))
    // New cards with an exam are paced: an even share a day of what is unseen,
    // so all of it has been met before the last few days' sweep.
    const unseen = tested.filter((one) => !one.state && (!one.dueAt || one.dueAt <= at)).sort((a, b) => nearest(a, b) || (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0))
    const metToday = new Set((db.prepare('select item_id from review_log where first = 1 and reviewed_at >= ?').all(today) as { item_id: string }[]).map((row) => row.item_id))
    const examFresh = examDates().flatMap(({ tag }) => {
      const mine = unseen.filter((one) => one.exam?.tag === tag)
      if (!mine.length) return []
      const one = mine[0].exam!
      const met = tested.filter((other) => other.exam?.tag === tag && metToday.has(other.row.id as string)).length
      const days = Math.max(1, Math.ceil(dayjs(one.sweep).diff(dayjs(), 'day', true)))
      return mine.slice(0, Math.max(0, Math.ceil((mine.length + met) / days) - met))
    })
    // Your own cards first: a big imported deck never holds back the ones
    // you wrote from today's reading.
    // The example deck keeps its order too: it teaches, one idea leading to the next.
    const shared = (one: CardKept): boolean => one.shared
    // Yours shuffled, siblings apart; an imported deck keeps its own order (a frequency list stays in frequency order).
    const shuffled = shuffleNew(unseen.filter((one) => !one.exam && !shared(one)).map((one) => ({ ...one, id: String(one.row.id), group: (one.row.lineOf as string | null) ?? null })), dayKey())
    // A card written today leads them: what you just wrote down is what you came to study, so older new cards wait first.
    const wroteToday = (one: { row: Record<string, unknown> }): boolean => String(one.row.createdAt ?? '') >= today
    const mine = [...shuffled.filter(wroteToday), ...shuffled.filter((one) => !wroteToday(one))]
    // A tag with its own new cards a day takes no more than that (a tag under it counts toward it too).
    const tagNew = new Map((db.prepare('select tag, new_per_day as n from tag_meta where new_per_day is not null').all() as { tag: string; n: number }[]).map((row) => [row.tag, row.n]))
    const tagsOf = (row: Record<string, unknown>): string[] => {
      const words = typeof row.body === 'string' ? (() => { try { return plain(JSON.parse(row.body as string)) } catch { return row.body as string } })() : ''
      return tagsBeside(tagsIn(`${row.title ?? ''} ${row.prompt ?? ''} ${words}`), row.fields)
    }
    const startedToday = tagNew.size ? tested.filter((one) => metToday.has(one.row.id as string)).map((one) => tagsOf(one.row)) : []
    const fresh = withinTagLimits([...mine, ...unseen.filter((one) => !one.exam && shared(one))], (one) => (tagNew.size ? tagsOf(one.row) : []), tagNew, startedToday)
      .slice(0, Math.max(0, newPerDay - (done.fresh ?? 0)))
    // What a goal you are working toward is about comes first: the same cards, only their order.
    // One card of a note a day (Anki's bury siblings): a reversed pair or one note's blanks never come back to back.
    const notesMet = new Set((db.prepare("select distinct n.source as origin from review_log l join nuggets n on n.id = l.item_id where l.reviewed_at >= ? and n.source != ''").all(today) as { origin: string }[])
      .map((row) => siblingsOf(row.origin)).filter((one): one is string => !!one))
    const queue = burySiblings([...examDue, ...examFresh, ...otherDue, ...fresh], (one) => siblingsOf(one.row.origin as string | null), notesMet)
    const lift = goalLift()
    const up = lift ? new Set(queue.filter((one) => lift(one.row))) : null
    return up ? [...queue.filter((one) => up.has(one)), ...queue.filter((one) => !up.has(one))] : queue
  }
  reviewOrder = () => dueInOrder().map(({ row }) => ({ id: String(row.id), first: !row.state }))
  reviewQueue = () => {
    const rate = retentionOf()
    const load = dueLoad()
    // `first`: never studied, one of the day's new cards: how many today brings is counted from these, never by a second rule.
    const queue = dueInOrder()
    const rows = shownRows(queue.map(({ row }) => row))
    return queue.map(({ exam }, at) => {
      const row = rows[at]
      return { ...body(row), state: undefined, first: !row.state, exam: exam?.tag ?? null, intervals: preview(row.state as string | null, (when) => capped(when, exam), rate(row), load) }
    })
  }
  // How many cards wait, worked out again only when it can have changed: a write to the book (a review, a card, a
  // setting), a new day, or the next card's moment come. Worked out whole each time (every card's words read for its
  // tags and exam, the four grades' days for each one due), the menu bar's clock held main for up to 365 ms every
  // half minute on the main book, and every write anywhere did the same once more (59).
  // The book's stamp, not every write: a window shown or a note opened is written too, and changes no card.
  let counted: { changes: number; day: string; until: string; n: number } | null = null
  reviewCount = () => {
    const changes = cardStamp()
    const at = now()
    if (counted && counted.changes === changes && counted.day === dayKey() && at < counted.until) return counted.n
    const next = (db.prepare("select min(due_at) as at from nuggets where coalesce(prompt, '') != '' and suspended = 0 and archived_at is null and due_at > ?").get(at) as { at: string | null }).at
    counted = { changes, day: dayKey(), until: next ?? '9', n: dueInOrder().length }
    return counted.n
  }
  handle('review:queue', () => reviewQueue())
  // How many of today's cards are new ones, from the queue itself, for Home's line.
  handle('review:new-today', () => reviewOrder().filter((one) => one.first).length)
  // One card as a session would show it, for a quiz post in the Feed: never one suspended, private or in the Bin.
  // The book's days ahead are read once until a card is written: read for each quiz card, at every look at the Feed,
  // they took 40 ms a card on 30,000 cards.
  let quizLoad: { at: number; day: string; load: DayLoad } | null = null
  const loadNow = (): DayLoad => {
    if (quizLoad?.at !== cardStamp() || quizLoad.day !== dayKey()) quizLoad = { at: cardStamp(), day: dayKey(), load: dueLoad() }
    return quizLoad.load
  }
  quizCard = (id) => {
    const row = db.prepare(`select ${ITEM}, body, state from nuggets where id = ? and coalesce(prompt, '') != '' and suspended = 0 and private = 0 and archived_at is null and binned_at is null`).get(id) as Record<string, unknown> | undefined
    if (!row) return null
    const exam = examOf()(row)
    return { ...body(row), state: undefined, intervals: preview(row.state as string | null, (when) => capped(when, exam), retentionOf()(row), loadNow()) }
  }
  // Bury: not today. The timing is wrong, the item is fine, and the schedule is
  // left as it was; it is simply back tomorrow.
  handle('review:bury', (id: string) => {
    keepForUndo(id, null)
    const tomorrow = new Date(startOfDay(1)).toISOString()
    const result = db.prepare('update nuggets set due_at = ? where id = ?').run(tomorrow, id)
    return write(result)
  })
  // The last grade or Not today, kept so ⌘Z in Review can take it back: one
  // step, the way Anki's undo works. The card's schedule as it was, and the
  // review that was logged for it.
  let lastGrade: { id: string; state: string | null; due: string | null; edited: number; log: number | bigint | null } | null = null
  const keepForUndo = (id: string, log: number | bigint | null, was?: { state: string | null; due_at: string | null; edited_since_review: number }): void => {
    const row = was ?? (db.prepare('select state, due_at, edited_since_review from nuggets where id = ?').get(id) as { state: string | null; due_at: string | null; edited_since_review: number } | undefined)
    lastGrade = row ? { id, state: row.state, due: row.due_at, edited: row.edited_since_review, log } : null
  }
  handle('review:ungrade', (id: string) => {
    const was = lastGrade
    if (!was || was.id !== id) return false
    lastGrade = null
    db.prepare('update nuggets set state = ?, due_at = ?, edited_since_review = ? where id = ?').run(was.state, was.due, was.edited, id)
    if (was.log !== null) db.prepare('delete from review_log where rowid = ?').run(was.log)
    return write(true)
  })
  // The same cards a session would start with, exam sweep and limits included.
  handle('review:counts', () => reviewCount())
  // A sitting left part way today: how many were done, how many wait, and when the last was answered (Home's "Continue reading").
  handle('review:sitting', () => {
    const since = new Date(startOfDay()).toISOString()
    const done = db.prepare('select count(*) n, max(reviewed_at) last from review_log where reviewed_at >= ?').get(since) as { n: number; last: string | null }
    return { done: done.n, left: done.n ? reviewCount() : 0, last: done.last }
  })
  // Only a graded review moves a schedule: not opening, not searching.
  // Hints taken before the answer (Review's "Give me a hint") bring it back sooner (study-ai.ts hintedTimes); the log keeps your own grade and the hints.
  handle('review:grade', (id: string, grade: Grade, ms: number, hints = 0, shown?: string | null) => {
    const row = db.prepare(`select ${ITEM}, body, state from nuggets where id = ?`).get(id) as Record<string, unknown> & { state: string | null }
    const before = db.prepare('select state, due_at, edited_since_review from nuggets where id = ?').get(id) as { state: string | null; due_at: string | null; edited_since_review: number }
    const { card } = scheduler(retentionOf()(row)).next(cardOf(row.state), new Date(), grade)
    // The day the grade's button promised (preview: the same draw, moved off a heavy day, inside an exam's date),
    // shortened by the hints taken. The card keeps its own schedule; only the day it is asked for is set here.
    const promised = preview(row.state as string | null, (when) => capped(when, examOf()(row)), retentionOf()(row))
    let due = new Date(hints ? hintedTimes(promised, Date.now(), hints)[grade] : promised[grade])
    // The day the pressed button showed, kept: its days were read when the card was put up, and the cards graded
    // since may have filled that day, which would move this one a day off what it promised. Only a day or two, only
    // ahead of today, so a card left on screen for a week is still set by today's schedule.
    const off = shown ? daysApart(due, shown) : 0
    if (off && Math.abs(off) <= 2 && daysFromToday(shown!) > 0) due = dayjs(due).add(off, 'day').toDate()
    card.due = due
    db.prepare('update nuggets set state = ?, due_at = ?, edited_since_review = 0 where id = ?').run(JSON.stringify(card), due.toISOString(), id)
    // The example deck's cards are scheduled but never logged: no streak, heatmap or stats of yours counts them.
    const example = String(row.body ?? '').endsWith(`#${EXAMPLE_TAG}"`)
    const logged = example ? null : db.prepare('insert into review_log (item_id, grade, reviewed_at, ms, first, hints) values (?, ?, ?, ?, ?, ?)').run(id, grade, now(), ms, row.state ? 0 : 1, hints)
    keepForUndo(id, logged?.lastInsertRowid ?? null, before)
    return write(due.toISOString())
  })
  // A card's own past: each review, its grade, and when it is next due.
  handle('review:history', (id: string) => ({
    reviews: db.prepare('select reviewed_at as at, grade, ms from review_log where item_id = ? order by reviewed_at').all(id) as { at: string; grade: number; ms: number | null }[],
    dueAt: (db.prepare('select due_at from nuggets where id = ?').get(id) as { due_at: string | null } | undefined)?.due_at ?? null
  }))
  // The card a "question :: answer" line of a note is, by the note (`capture:…`, `nugget:…`, `day:…`) and the
  // line's question: what the card mark at the line's end opens. None while the line is not saved yet.
  handle('cards:of-line', (source: string, question: string) =>
    (db.prepare("select id from nuggets where tier = 'card' and line_of = ? and archived_at is null and trim(prompt) = ? order by created_at, rowid limit 1").get(source, question.trim()) as { id: string } | undefined)?.id ?? null)
  // Where a card came from, to reread after missing it: the capture it was
  // kept from, or the first gem an article was made of.
  handle('review:source', (id: string) => {
    // A card written in a note comes from the note it is written in.
    const line = (db.prepare('select line_of from nuggets where id = ?').get(id) as { line_of: string | null } | undefined)?.line_of
    if (line) return lineSource(line)
    const capture = db.prepare(`select 'capture' as type, c.id, label(c.title, c.body) as title, c.body from captures c join nuggets n on n.capture_id = c.id where n.id = ?`).get(id) as Record<string, unknown> | undefined
    if (capture) return body(capture)
    const origin = (JSON.parse((db.prepare('select origins from nuggets where id = ?').get(id) as { origins: string | null } | undefined)?.origins ?? '[]') as string[])[0]
    const gem = origin && ((db.prepare(`select 'capture' as type, id, ${LABEL} as title, body from captures where id = ?`).get(origin) ?? db.prepare('select tier as type, id, title, body from nuggets where id = ?').get(origin)) as Record<string, unknown> | undefined)
    return gem ? body(gem) : null
  })

  // --- a tag's priority in Review: the strongest rule among a card's tags, paused over maintaining
  const tagRules = (): ((row: Record<string, unknown>) => 'paused' | 'maintaining' | null) => {
    const rules = new Map((db.prepare('select tag, priority from tag_meta where priority is not null').all() as { tag: string; priority: 'paused' | 'maintaining' }[]).map((one) => [one.tag, one.priority]))
    return (row) => (rules.size ? ruleOf(rules, row) : null)
  }
  // A card's own deck's retention, when its deck (or a deck it sits inside) has one: the highest of them.
  retentionOf = () => {
    const own = new Map((db.prepare('select tag, retention from tag_meta where retention is not null').all() as { tag: string; retention: number }[]).map((one) => [one.tag, one.retention]))
    if (!own.size) return () => null
    return (row) => {
      const words = typeof row.body === 'string' ? (() => { try { return plain(JSON.parse(row.body as string)) } catch { return row.body as string } })() : ''
      const found = tagsBeside(tagsIn(`${row.title ?? ''} ${row.prompt ?? ''} ${words}`), row.fields).flatMap((tag) => [...own].filter(([deck]) => tag === deck || tag.startsWith(`${deck}-`)).map(([, rate]) => rate))
      return found.length ? Math.max(...found) : null
    }
  }
  const ruleOf = (rules: Map<string, 'paused' | 'maintaining'>, row: Record<string, unknown>): 'paused' | 'maintaining' | null => {
    const words = typeof row.body === 'string' ? JSON.parse(row.body ?? 'null') : row.body
    const found = tagsBeside(tagsIn(`${row.title ?? ''} ${row.prompt ?? ''} ${plain(words)}`), row.fields).map((tag) => rules.get(tag)).filter(Boolean)
    return found.includes('paused') ? 'paused' : found.includes('maintaining') ? 'maintaining' : null
  }

  // --- a star on a card (S in Review), and how Review decides when it comes back
  handle('review:star', (id: string, on: boolean) => write(db.prepare('update nuggets set starred_at = ? where id = ?').run(on ? now() : null, id).changes > 0))
  handle('review:why', (id: string) => {
    const row = db.prepare('select state from nuggets where id = ?').get(id) as { state: string | null } | undefined
    if (!row) return null
    const card = cardOf(row.state)
    const reviews = (db.prepare('select count(*) n from review_log where item_id = ?').get(id) as { n: number }).n
    return {
      retention: settings().retention,
      reviews,
      seen: !!row.state,
      stability: row.state ? card.stability : null,
      difficulty: row.state ? card.difficulty : null,
      recall: row.state ? scheduler().get_retrievability(card, new Date(), false) : null,
      lastDays: card.last_review ? (Date.now() - card.last_review.getTime()) / 86400000 : null,
      fitted: !!settings().fsrsFirst
    }
  })
  // A card's own history as a line: how long it would hold after each review, replayed from its grades.
  handle('review:strength', (id: string) => {
    const log = db.prepare('select reviewed_at as at, grade from review_log where item_id = ? order by reviewed_at').all(id) as { at: string; grade: number }[]
    const run = scheduler()
    let card = createEmptyCard(log[0] ? new Date(log[0].at) : new Date())
    return log.map(({ at, grade }) => {
      card = run.next(card, new Date(at), grade as Grade).card
      return { at, grade, days: Math.round(card.stability * 10) / 10 }
    })
  })

  // --- days in a row with something reviewed, rest days banked (study.ts)
  // The days before today change only when a past review comes in or goes (an import, a reset), never with a grade:
  // kept by the day and how many reviews there are before it, so Review's every change reads only today's.
  const pastKept = <T>(make: (today: string) => T): ((today: string) => T) => {
    let kept: { key: string; value: T } | null = null
    return (today) => {
      const key = `${dayKey()} ${(db.prepare('select count(*) n from review_log where reviewed_at < ?').get(today) as { n: number }).n}`
      return (kept?.key === key ? kept : (kept = { key, value: make(today) })).value
    }
  }
  const pastDays = pastKept((today) => (db.prepare("select distinct date(reviewed_at, 'localtime') as day from review_log where reviewed_at < ?").all(today) as { day: string }[]).map((one) => one.day))
  handle('review:days', () => {
    const today = new Date(startOfDay(0)).toISOString()
    const days = db.prepare('select 1 from review_log where reviewed_at >= ? limit 1').get(today) ? [...pastDays(today), dayKey()] : pastDays(today)
    return daysInARow(days, dayKey(), awayDays())
  })

  // --- what the reviewing has added up to, for Review's end: said against your own past, never anyone else's.
  // Known: remembered across a gap of 15 days or more (as Stats counts it), now and a month ago. Remembered
  // today: cards seen before, graded anything but Again. Best: the most remembered on any earlier day, and
  // how many days there were to beat, so a record is only called one when there was a real past to set it against.
  // How many were remembered on each day before today, read on the reading thread (book-cards.ts) once a day and again
  // only when a review before today changes: on main, the first end of a session after launch held it 140 ms for this.
  let pastBest: { key: string; value: Promise<{ day: string; n: number }[]> } | null = null
  const pastRemembered = (today: string): Promise<{ day: string; n: number }[]> => {
    const key = `${dayKey()} ${(db.prepare('select count(*) n from review_log where reviewed_at < ?').get(today) as { n: number }).n}`
    if (pastBest?.key !== key) pastBest = { key, value: askReader('grown:days', [today]) }
    return pastBest.value
  }
  // Each card's proof: the first time it was remembered across 15 days or more, kept by card. Only the cards written since
  // (a grade, an undo, a reset, a card put away: card_touched) are read again: read whole, every review the book holds
  // was gone through each time the end of a session showed (100,000 reviews: 100 to 170 ms of main). The whole read is
  // the reading thread's (book-cards.ts); a card written while it is read is marked after `at`, and read again here.
  let proofsKept: { at: number; of: Map<string, number> } | null = null
  let proofsReading: Promise<void> | null = null
  const provenAt = async (): Promise<number[]> => {
    const { ids, now: at } = touchedSince(proofsKept?.at ?? Infinity)
    if (!proofsKept || ids.length > 2000) {
      proofsReading ??= askReader('grown:proofs', []).then((rows) => {
        proofsKept = { at, of: new Map(rows.map((row) => [row.id, Date.parse(row.at)])) }
      }).finally(() => (proofsReading = null))
      await proofsReading
    } else if (ids.length) {
      const one = db.prepare(`select min(reviewed_at) at from (select reviewed_at, grade, julianday(reviewed_at) - julianday(lag(reviewed_at) over (order by reviewed_at)) gap from review_log where item_id = ?)
        where grade > 1 and gap >= 15 and exists (select 1 from nuggets where id = ? and ${ASKED_CARD})`)
      for (const id of ids) {
        const found = (one.get(id, id) as { at: string | null } | undefined)?.at
        if (found) proofsKept.of.set(id, Date.parse(found))
        else proofsKept.of.delete(id)
      }
      proofsKept.at = at
    }
    return [...(proofsKept?.of.values() ?? [])]
  }
  handle('review:grown', async () => {
    const proofs = await provenAt()
    const monthAgo = startOfDay(-29)
    const today = new Date(startOfDay(0)).toISOString()
    const remembered = (db.prepare('select count(distinct item_id) n from review_log where first = 0 and grade > 1 and reviewed_at >= ?').get(today) as { n: number }).n
    const before = await pastRemembered(today)
    return {
      known: proofs.length,
      knownMonthAgo: proofs.filter((at) => at < monthAgo).length,
      remembered,
      best: Math.max(0, ...before.map((row) => row.n)),
      daysBefore: before.length
    }
  })

  // --- fit the scheduler to you: after a thousand reviews, how long a new
  // card lasts after each first grade, from when you next remembered it or not.
  const FIT_AFTER = 1000
  handle('review:fit:state', () => ({ reviews: (db.prepare('select count(*) n from review_log').get() as { n: number }).n, after: FIT_AFTER, fitted: settings().fsrsFirst }))
  handle('review:fit', () => {
    const total = (db.prepare('select count(*) n from review_log').get() as { n: number }).n
    if (total < FIT_AFTER) return null
    const rows = db.prepare(`select item_id as id, grade, reviewed_at as at from review_log order by item_id, reviewed_at`).all() as { id: string; grade: number; at: string }[]
    const pairs: { first: number; days: number; recalled: boolean }[] = []
    for (let i = 0; i + 1 < rows.length; i++) {
      if (rows[i].id !== rows[i + 1].id || (i > 0 && rows[i - 1].id === rows[i].id)) continue
      pairs.push({ first: rows[i].grade, days: (new Date(rows[i + 1].at).getTime() - new Date(rows[i].at).getTime()) / 86400000, recalled: rows[i + 1].grade > 1 })
    }
    const fitted = fitFirstDays(pairs, [...default_w.slice(0, 4)], (t, s) => forgetting_curve([...default_w], t, s))
    db.prepare('insert or replace into settings (key, value) values (?, ?)').run('fsrsFirst', JSON.stringify(fitted))
    return write({ fitted, pairs: pairs.length, defaults: [...default_w.slice(0, 4)] })
  })

  // --- a pasted list of "term - meaning" lines, made into cards at once
  // `both`: asked both ways, as Anki's "Basic (and reversed card)": a second card asks the back first,
  // the pair one note's siblings (one of them a day), the #tags on both answers.
  handle('cards:list', (pairs: { term: string; meaning: string; both?: boolean }[]) => {
    const insert = (term: string, meaning: string, source: string | null): string => {
      const id = randomUUID()
      db.prepare("insert into nuggets (id, tier, kind, title, body, prompt, source, created_at, updated_at) values (?, ?, 'note', ?, ?, ?, ?, ?, ?)")
        .run(id, 'card', cut(term.trim(), 160), JSON.stringify(meaning.trim()), term.trim(), source ?? '', now(), now())
      return id
    }
    const ids = (pairs ?? []).filter((one) => one.term?.trim() && one.meaning?.trim()).flatMap(({ term, meaning, both }) => {
      if (!both) return [insert(term, meaning, null)]
      // The answer's last line of #tags stays a tag line on each side.
      const [, words, tags] = /^([\s\S]*?)(?:\n\n((?:#\S+\s*)+))?$/.exec(meaning.trim()) ?? [null, meaning.trim(), '']
      const note = randomUUID()
      const back = words.trim()
      return [insert(term, meaning, `pair:${note}:0`), insert(back, tags ? `${term.trim()}\n\n${tags.trim()}` : term.trim(), `pair:${note}:1`)]
    })
    return write(ids)
  })
  // --- cards from a picture (image occlusion): one card for each group of covers, the picture and every cover kept on each,
  // so Review can hide that group alone ("one") or every cover with that group the one asked ("all").
  // `from`: the snip or note the picture came from, its book and page kept as a snip's card keeps them.
  // `question`: one line asked over the picture on every card (Anki's Header); left empty, "What is hidden?".
  handle('cards:picture', (made: { src: string; covers: { group: number; text?: string; w?: number; h?: number; id?: number }[]; hide: 'one' | 'all'; question?: string; deck?: string; tags?: string[]; from?: { id: string } | null }) => {
    // A cover with no room on the picture asks nothing: never a card for it. The editor's own names for covers are not kept.
    const covers = (made?.covers ?? []).filter((one) => Number(one.w) > 0 && Number(one.h) > 0).map(({ id: _id, ...one }) => ({ ...one, text: one.text?.trim() || undefined }))
    const question = cut((made?.question ?? '').replace(/\s+/g, ' ').trim(), 200)
    const asked = question || 'What is hidden?'
    const groups = [...new Set(covers.map((one) => one.group))].sort((a, b) => a - b)
    if (!made?.src || !groups.length) return write([] as string[])
    const note = randomUUID()
    const origin = made.from?.id ? db.prepare('select attribution, medium, passage, body from nuggets where id = ?').get(made.from.id) as { attribution: string | null; medium: string | null; passage: string | null; body: string | null } | undefined : undefined
    // The book's page link from a snip ("[Title, p. 3](haligtree://assets/….pdf#page=3)"), under every answer, as a snip's card has it.
    const link = /\[[^\]]*\]\((?:haligtree|mindflow):\/\/assets\/[^)\s]+\.pdf#[^)\s"]*\)/.exec(JSON.parse(origin?.body ?? 'null') ?? '')?.[0] ?? ''
    const tag = made.deck?.trim().replace(/^#/, '')
    const ids = groups.map((group, index) => {
      const id = randomUUID()
      const named = covers.filter((one) => one.group === group).map((one) => one.text).filter(Boolean).join(', ')
      const answer = [named || 'Shown on the picture', link, [tag, ...(made.tags ?? [])].filter(Boolean).map((one) => `#${one}`).join(' ')].filter(Boolean).join('\n\n')
      const fields = JSON.stringify({ occlusion: { src: made.src, covers, ask: group, hide: made.hide === 'all' ? 'all' : 'one', ...(question ? { question } : {}) } })
      db.prepare("insert into nuggets (id, tier, kind, title, body, prompt, source, created_at, updated_at, fields, attribution, medium, passage) values (?, ?, 'note', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run(id, 'card', cut(`${asked} ${num(index + 1)} of ${num(groups.length)}`, 160), JSON.stringify(answer), asked, `picture:${note}:${group}`, now(), now(), fields, origin?.attribution ?? null, origin?.medium ?? null, origin?.passage ?? null)
      return id
    })
    return write(ids)
  })
  // Pictures to make cards from, newest first: snips from a book (kept as a gem or a card), then pictures in notes.
  handle('cards:picture:sources', () => {
    const out: { src: string; title: string; id: string | null }[] = []
    const seen = new Set<string>()
    const add = (src: string | undefined, title: string, id: string | null): void => void (src && !seen.has(src) && (seen.add(src), out.push({ src, title, id })))
    for (const row of db.prepare(`select id, title, medium, passage, body from (select id, title, medium, passage, body, created_at from nuggets where tier = 'card' and binned_at is null union all select id, ${LABEL}, medium, passage, body, captured_at from captures where ${LIFTED_NOTE} and status != 'discarded') where passage like 'p. %' and body like '%![](%' order by created_at desc`).all() as { id: string; title: string; medium: string | null; passage: string; body: string }[])
      add(STORED_PICTURE.exec(row.body)?.[0], row.medium ? `${row.medium}, ${row.passage}` : row.title, row.id)
    for (const row of db.prepare(`select ${LABEL} as title, body from captures where status != 'discarded' and archived_at is null and body like '%\"type\":\"image\"%' order by coalesce(edited_at, captured_at) desc`).all() as { title: string; body: string }[])
      for (const match of withoutStickers(row.body).matchAll(new RegExp(STORED_PICTURE.source, 'gi'))) add(match[0], row.title || 'A note', null)
    return out
  })
  handle('cards:list:undo', (ids: string[]) => {
    const drop = db.prepare("delete from nuggets where id = ? and tier in ('nugget', 'card') and line_of is null and state is null")
    atomically(() => { for (const id of ids ?? []) drop.run(id) })
    return write(true)
  })

  // --- the study plan on the Calendar: cards that fall due on each day from `from` to `to` (ISO times), by local day,
  // "YYYY-MM-DD". Today's count takes in every card already due; a day gone by shows none, as it is no longer a plan.
  handle('study:days', (from: string, to: string) => {
    const local = (iso: string): string => { const at = new Date(iso); return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}` }
    const today = new Date(startOfDay(0)).toISOString()
    const start = String(from) > today ? String(from) : today
    if (String(to) <= start) return {}
    const days: Record<string, number> = {}
    for (const row of db.prepare(`select due_at as at from nuggets where coalesce(prompt, '') != '' and coalesce(body, '') not like '%#${EXAMPLE_TAG}"' and suspended = 0 and archived_at is null and binned_at is null and superseded_by is null and state is not null and due_at is not null and due_at < ?`).all(String(to)) as { at: string }[]) {
      const key = local(row.at < today ? today : row.at)
      if (row.at >= start || row.at < today) days[key] = (days[key] ?? 0) + 1
    }
    // Today is the one count of what is due, as the sidebar, Home and Review say it.
    if (start === today) { const n = reviewCount(); if (n) days[local(today)] = n; else delete days[local(today)] }
    return days
  })
  // --- study stats: reviews a day, how often you remembered, what falls due, and a year of review days
  // Review's and Stats' numbers over every review ever made: read again only once the book is written to, or a new day
  // comes (each was asked twice as Review opened: 30,000 reviews held main 244 to 323 ms a time).
  // Review's year and the Stats page's Remembering, read on the reading thread (book-cards.ts `studyReadInParts`): every review
  // the book holds is gone through, 700 ms of main on a 100,000-review book, again after every write. Main adds what only
  // it knows: today's due count (the day's limits in) and the run of days (the days the Mac was away).
  let statsKept: { at: number; day: string; value: Promise<StudyRead> } | null = null
  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
  const studyFrom = ({ everDays, today, ...read }: StudyRead) => {
    const due = [...read.due]
    // Today is the one count of what is due, the one the sidebar, Home and Review show: new cards and the day's limits in.
    due[0] = reviewCount()
    // A day the Mac was locked or asleep for neither counts nor breaks a run (away.ts), and a rest day banked
    // for each week in a row covers a day off: the same count Review's end gives, so the two never disagree.
    const { run: current, best: longest, banked } = daysInARow(everDays, today, awayDays())
    return { streak: { current, longest, banked }, ...read, due }
  }
  // Kept until a card, a review, a deck's rules, a thought on a card or a setting is written (the cards' own stamp), or a
  // new day comes; what is worked out of it on main (today's count, the run of days) is worked out again each ask. Kept
  // on the book's stamp, every note saved and every picture an import made smaller read the whole log again, and Review's
  // Decks, opened after an import, waited behind it.
  const studyStats = (): Promise<ReturnType<typeof studyFrom>> => {
    if (statsKept?.at !== cardStamp() || statsKept.day !== dayKey()) statsKept = { at: cardStamp(), day: dayKey(), value: askReader('study:stats', []) }
    return statsKept.value.then(studyFrom)
  }
  handle('study:stats', () => studyStats())

  // --- the card browser: every card, with what it is filtered and sorted by
  // --- the card browser: every card, with what it is filtered and sorted by
  // Kept until the book is written to or a new day comes, as keptTill keeps; a write that touched a few cards (a
  // grade, Not today, a pause) reads only those cards again (`cardsTouched`), so grading in Review never reads the
  // whole log again (30,000 cards and 100,000 reviews: about 300 ms a time, every grade).
  let cardsKept: { at: number; day: string; list: CardListed[]; place: Map<string, number> } | null = null
  // The whole list being read on the reading thread, for every ask that comes while it is read.
  let cardsReading: Promise<CardListed[]> | null = null
  const allCards = async (): Promise<CardListed[]> => {
    // Only the cards written since it was read are read again (a grade, Not today, a pause, a tag): every grade read the
    // whole list again, and so did any note saved while it was open (30,000 cards: 500 ms). A thousand at once, or a new
    // day, reads it whole.
    const { ids, now: at } = touchedSince(cardsKept?.at ?? Infinity)
    if (cardsKept && cardsKept.day === dayKey() && ids.length <= 2000) {
      cardsTouched(cardsKept, ids)
      cardsKept.at = at
      return cardsKept.list
    }
    // Read whole on the reading thread (book-cards.ts): on main, the first open of the card browser after an import held
    // the app 500 ms. A card written while it is read is marked after `at`, so the next ask reads it again here.
    cardsReading ??= askReader('cards:all', []).then((list) => {
      cardsKept = { at, day: dayKey(), list, place: new Map(list.map((one, n) => [one.id, n])) }
      return list
    }).finally(() => (cardsReading = null))
    return cardsReading
  }
  /** The cards written since the list was read, read again alone, by the log's per-card index. */
  const cardsTouched = (kept: NonNullable<typeof cardsKept>, ids: string[]): void => {
    if (!ids.length) return
    const one = db.prepare(`${CARD_READ} and id = ?`)
    const knownOf = db.prepare('select count(*) n from (select grade, julianday(reviewed_at) - julianday(lag(reviewed_at) over (order by reviewed_at)) gap from review_log where item_id = ?) where grade > 1 and gap >= 15')
    const paceOf = db.prepare('select avg(min(ms, 60000)) ms, count(ms) n from review_log where item_id = ? and ms is not null')
    const lapsesOf = db.prepare('select count(*) n from review_log where item_id = ? and grade = 1 and first = 0')
    let gone = false
    for (const id of ids) {
      const row = one.get(id) as CardRead | undefined
      const at = kept.place.get(id)
      if (!row) {
        if (at !== undefined) (kept.list.splice(at, 1), (gone = true))
        continue
      }
      const pace = paceOf.get(id) as { ms: number | null; n: number }
      const card = cardOfRow(row, (knownOf.get(id) as { n: number }).n > 0, pace.n >= 2 && pace.ms !== null ? Math.round(pace.ms / 1000) : null, (lapsesOf.get(id) as { n: number }).n)
      if (at === undefined) kept.place.set(id, kept.list.push(card) - 1)
      else kept.list[at] = card
    }
    if (gone) kept.place = new Map(kept.list.map((card, at) => [card.id, at]))
  }
  handle('cards:all', () => allCards())
  // A big book's list read ahead, on the reading thread, so All cards opens on a list already held: once the book is open,
  // and once the writes of an import (or anything that changes over 2,000 cards) have settled. Opened first after an
  // import, All cards waited 2 s for its 30,000 cards. A list still true, or a few cards behind, is left for the ask.
  // Review's year is read ahead first, so Decks, opened while the list is read, finds it held and never waits behind it.
  // A list still held is asked about first, by the marks of the cards written since (an index): during a study session
  // that is every time. Counting the book's cards reads past every card's words (a card's question is stored after its
  // answer), 18 to 350 ms of main, so it is asked only of a list not held, and of the cards Review holds where it can.
  const readAhead = (): void => {
    if (cardsReading) return
    if (cardsKept && cardsKept.day === dayKey() && (db.prepare('select count(*) n from card_touched where at >= ?').get(cardsKept.at) as { n: number }).n <= 2000) return
    // Counted from an index, every row of the book rather than every card: a card's question is stored after its answer,
    // so counting cards read past every card's words (130 ms of main after an import). A big book of notes with few
    // cards reads its short card list ahead for nothing, on the thread.
    if ((cardsRead?.rows.size ?? (db.prepare('select count(*) n from nuggets').get() as { n: number }).n) <= 2000) return
    void studyStats().catch(() => undefined)
    void allCards().catch(() => undefined)
  }
  let settling: NodeJS.Timeout | null = null
  const settled = (): void => {
    if (settling) clearTimeout(settling)
    settling = setTimeout(() => { settling = null; try { timed('cards: the list read ahead', readAhead) } catch { /* the book is closing */ } }, 1500)
    settling.unref?.()
  }
  whenAnyChanged(settled)
  settled()
  // Your own cards, a shared deck's left out: what your own decks and the books you made cards from are worked out of
  // (Review's Decks). They asked for every card: after a 30,000-card import, Decks waited 1.5 s for cards it then left out.
  // A few thousand are read here; more, on the reading thread.
  handle('cards:own', () => (ownCount(db) <= 2000 ? everyCard(db, true) : askReader('cards:own', [])))
  // The pictures cards are printed with (book-art.ts): the decks', the notes', and those chosen by hand.
  handle('cards:art', () => askReader('cards:art', [bookStamp()]))
  handle('decks:art', (name: string, shared: boolean) => askReader('decks:art', [bookStamp(), name, shared]))
  // A card's picture chosen by hand, kept with the card; null: the app's own choice again.
  handle('cards:art:set', (id: string, art: string | null) => {
    db.prepare("update nuggets set fields = json_set(json_remove(case when json_valid(fields) then fields else '{}' end, '$.art'), '$.art', ?) where id = ?").run(artOf(art), id)
    return write(true)
  })
  // A tag put on, or taken off, several cards at once: in the answer's words, where a card's tags live.
  // What each answer was is handed back, for one Undo.
  handle('cards:retag', (ids: string[], tag: string, on: boolean) => {
    const word = tag.replace(/^#/, '').toLowerCase()
    if (!isTagWord(word)) return []
    const before: { id: string; body: string | null }[] = []
    type Doc = { type?: string; text?: string; content?: Doc[] }
    const strip = (text: string): string => text.replace(tagWritten(word), '$1').replace(/[ \t]{2,}/g, ' ')
    const without = (node: Doc): Doc => ({ ...node, ...(node.text !== undefined ? { text: strip(node.text) } : {}), ...(node.content ? { content: node.content.map(without) } : {}) })
    // One statement each way and one transaction, for any number of cards: 30,000 took 13 s one by one.
    const read = db.prepare('select body, prompt, title from nuggets where id = ?')
    const save = db.prepare('update nuggets set body = ?, updated_at = ? where id = ?')
    const at = now()
    atomically(() => { for (const id of ids ?? []) {
      const row = read.get(id) as { body: string | null; prompt: string | null; title: string | null } | undefined
      if (!row) continue
      const body = JSON.parse(row.body ?? 'null') as string | Doc | null
      const has = tagsIn(`${row.title ?? ''} ${row.prompt ?? ''} ${plain(body)}`).includes(word)
      if (has === on) continue
      const next = on
        ? typeof body === 'object' && body?.content
          ? { ...body, content: [...body.content, { type: 'paragraph', content: [{ type: 'text', text: `#${word}` }] }] }
          : `${(typeof body === 'string' ? body : '').trimEnd()}\n\n#${word}`.trim()
        : typeof body === 'string' ? strip(body).trim() : body ? without(body) : body
      before.push({ id, body: row.body })
      save.run(JSON.stringify(next), at, id)
    } })
    return write(before)
  })
  handle('cards:retag:undo', (before: { id: string; body: string | null }[]) => {
    const save = db.prepare('update nuggets set body = ?, updated_at = ? where id = ?')
    const at = now()
    atomically(() => { for (const one of before ?? []) save.run(one.body, at, one.id) })
    return write(true)
  })
  // Progress forgotten: back to a new card, asked as new. What it was is handed back, for Undo.
  handle('cards:reset', (ids: string[]) => {
    const read = db.prepare('select id, state, due_at as dueAt from nuggets where id = ?')
    const reset = db.prepare('update nuggets set state = null, due_at = null where id = ?')
    const before = atomically(() => (ids ?? []).flatMap((id) => {
      const one = read.get(id) as { id: string; state: string | null; dueAt: string | null } | undefined
      if (one) reset.run(one.id)
      return one ? [one] : []
    }))
    return write(before)
  })
  handle('cards:reset:undo', (before: { id: string; state: string | null; dueAt: string | null }[]) => {
    const put = db.prepare('update nuggets set state = ?, due_at = ? where id = ?')
    atomically(() => { for (const one of before ?? []) put.run(one.state, one.dueAt, one.id) })
    return write(true)
  })
  // Several paused or brought back at once: one statement, one transaction ("Pause" on 30,000 cards took 13 s one by one).
  handle('cards:pause', (ids: string[], on: boolean) => {
    const pause = db.prepare('update nuggets set suspended = ? where id = ?')
    const listed = !!cardsKept && !touchedSince(cardsKept.at).ids.length
    atomically(() => { for (const id of ids ?? []) pause.run(on ? 1 : 0, id) })
    // Only "paused" moved: the list's rows say so in place, whatever the number.
    if (listed && cardsKept) {
      for (const id of ids ?? []) { const at = cardsKept.place.get(id); if (at !== undefined) cardsKept.list[at] = { ...cardsKept.list[at], paused: on } }
      cardsKept.at = touchedSince(Infinity).now
    }
    return write(true)
  })

  // --- the Decks shelf: shared decks on their own, each with its cover, counts and topics.
  handle('decks:list', () => decksList(db, now()))
  // A deck's pictures as a gallery: each card's picture, in the deck's own order, each opening its card.
  handle('decks:pictures', (deck: string) =>
    (db.prepare(`select id, prompt, attribution from nuggets where (deck = ? or deck like ? || '::%') and binned_at is null and prompt like '%://assets/%' order by created_at, rowid`).all(deck, deck) as { id: string; prompt: string; attribution: string | null }[])
      .map((row) => ({ id: row.id, src: /!\[[^\]]*\]\(((?:haligtree|mindflow):\/\/assets\/[^)\s]+)\)/.exec(row.prompt)?.[1] ?? '', who: row.attribution }))
      // One tile per picture: a painting asked twice (Artist?, Title?) shows once.
      .filter((one, at, all) => one.src && all.findIndex((other) => other.src === one.src) === at))
  // Which of a deck's own fields are links: its maker (each card's who, a Sources page each) and its kinds (#tags), and every field it has to choose from.
  handle('decks:links', (deck: string) => {
    const rows = db.prepare(`select fields from nuggets where (deck = ? or deck like ? || '::%') and fields like '%"_anki"%' limit 200`).all(deck, deck) as { fields: string }[]
    const names = new Set<string>()
    let who: string | null = null
    let kinds: string[] = []
    for (const [at, row] of rows.entries()) {
      const anki = (JSON.parse(row.fields) as { _anki?: { fields: Record<string, string>; who: string | null; kinds: string[] } })._anki
      if (!anki) continue
      for (const name of Object.keys(anki.fields)) names.add(name)
      if (!at) (who = anki.who, (kinds = anki.kinds))
    }
    return { fields: [...names], who, kinds }
  })
  // A wrong guess changed: every card of the deck takes its who from the chosen field (or none), and its kind #tags from the chosen fields, the old ones taken off.
  handle('decks:relink', (deck: string, who: string | null, kinds: string[]) => {
    const rows = db.prepare(`select id, body, fields from nuggets where (deck = ? or deck like ? || '::%') and fields like '%"_anki"%'`).all(deck, deck) as { id: string; body: string | null; fields: string }[]
    const word = (name: string): string => name.toLowerCase().split('::').map((part) => part.trim().replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '')).filter(Boolean).join('-')
    const save = db.prepare('update nuggets set attribution = ?, body = ?, fields = ?, updated_at = ? where id = ?')
    const at = now()
    db.exec('begin')
    try {
      for (const row of rows) {
        const kept = JSON.parse(row.fields) as { _anki: { fields: Record<string, string>; who: string | null; kinds: string[]; tags: string[] } } & Record<string, unknown>
        const anki = kept._anki
        const tags = kinds.map((name) => (anki.fields[name] ?? '').trim()).filter((value) => value && value.length <= 40 && !/\d|[,;/]/.test(value)).map(word)
        let body = JSON.parse(row.body ?? 'null') as unknown
        // Only words still as imported (Markdown) have their tag line changed here; a card since edited keeps its words.
        if (typeof body === 'string') {
          const lines = body.split('\n')
          const last = lines.length - 1
          if (/^#\S/.test(lines[last] ?? '')) {
            const had = lines[last].split(/\s+/).filter((one) => !anki.tags.includes(one.replace(/^#/, '')))
            lines[last] = [...new Set([...had, ...tags.map((tag) => `#${tag}`)])].join(' ')
          }
          body = lines.join('\n')
        }
        const name = who ? (anki.fields[who] ?? '').trim().slice(0, 120) || null : null
        save.run(name, JSON.stringify(body), JSON.stringify({ ...kept, _anki: { ...anki, who, kinds, tags } }), at, row.id)
      }
      db.exec('commit')
    } catch (error) {
      db.exec('rollback')
      throw error
    }
    return write(rows.length)
  })
  // Start a held deck, or one topic of it (a deck name, or a top name for all of it): its cards join Review as new.
  handle('decks:start', (deck: string, on: boolean) => {
    const where = "(deck = ? or deck like ? || '::%')"
    // Holding takes only cards not yet started: one already being learnt keeps its place in Review.
    const ids = (db.prepare(`select id from nuggets where ${where} and held = ? ${on ? '' : 'and state is null and suspended = 0'}`).all(deck, deck, on ? 1 : 0) as { id: string }[]).map((row) => row.id)
    const hold = db.prepare('update nuggets set held = ?, suspended = ? where id = ?')
    atomically(() => { for (const id of ids) hold.run(on ? 0 : 1, on ? 0 : 1, id) })
    return write(ids.length)
  })
  // An imported deck's cards, every one (held, paused or not): what "Delete deck" sends to the Bin.
  handle('decks:cards', (deck: string) =>
    (db.prepare("select id from nuggets where (deck = ? or deck like ? || '::%') and binned_at is null and archived_at is null").all(deck, deck) as { id: string }[]).map((row) => row.id))
  // --- the tags on cards in Review, for ⌘K's "Study #tag"
  // Read off the kept cards: Home asks again after every write, and every grade is one (30,000 cards' words: 110 ms).
  handle('cards:tags', () => {
    const count = new Map<string, number>()
    for (const kept of cardRows().values()) {
      if (kept.off || kept.superseded) continue
      for (const tag of tagsOfCard(kept)) count.set(tag, (count.get(tag) ?? 0) + 1)
    }
    return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([tag]) => tag)
  })

  // --- practise a tag without counting: its cards, in order, nothing scheduled
  handle('tag:cards', (tag: string) => {
    const alias = new Map((db.prepare('select tag, alias_of from tag_meta where alias_of is not null').all() as { tag: string; alias_of: string }[]).map((row) => [row.tag, row.alias_of]))
    return (db.prepare(`select ${ITEM}, body from nuggets where coalesce(prompt, '') != '' and archived_at is null and superseded_by is null order by created_at`).all() as Record<string, unknown>[])
      .filter((row) => tagsBeside(tagsIn(`${row.title ?? ''} ${row.prompt ?? ''} ${plain(JSON.parse((row.body as string) ?? 'null'))}`), row.fields).some((one) => (alias.get(one) ?? one) === tag))
      .map(body)
  })

  // --- cards written in notes: the note a card lives in, as a source to open or reread
  const lineSource = (line: string): Record<string, unknown> | null => {
    const [type, key] = [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1)]
    const row = type === 'day'
      ? (db.prepare("select 'day' as type, day as id, day as title, body from day_pages where day = ?").get(key) as Record<string, unknown> | undefined)
      : type === 'capture'
        ? (db.prepare(`select 'capture' as type, id, ${LABEL} as title, body from captures where id = ?`).get(key) as Record<string, unknown> | undefined)
        : (db.prepare("select tier as type, id, gem_name(title, body) as title, body from nuggets where id = ?").get(key) as Record<string, unknown> | undefined)
    return row ? body(row) : null
  }

  // --- practice by focus: a short extra round of one kind of card, drawn
  // from all your gems, on top of the day's queue. Only a grade moves a
  // schedule: opening a round, or skipping a card in it, leaves every due date alone.
  const practice = (only?: Set<string>): { row: Record<string, unknown>; bucket: Bucket; recall: number; since: number; lapses: number }[] => {
    const { retention } = settings()
    const risk = scheduler()
    const at = new Date()
    const out: { row: Record<string, unknown>; bucket: Bucket; recall: number; since: number; lapses: number }[] = []
    const cards = [...cardRows().values()].filter((kept) => !kept.off && !kept.superseded && (!only || only.has(kept.id)))
    missesOf(cards)
    for (const kept of cards) {
      const { row } = kept
      // Its schedule as the scheduler reads it, kept with the card: read out of its words for every card each time, it was a fifth of the count.
      const card = kept.card === undefined ? (kept.card = kept.state ? cardOf(kept.state) : null) : kept.card
      const recall = card ? risk.get_retrievability(card, at, false) : 0
      const since = card?.last_review ? (at.getTime() - card.last_review.getTime()) / 86400000 : Infinity
      const lapses = kept.lapses ?? 0
      out.push({ row, recall, since, lapses, bucket: bucketOf({ seen: !!card, last: kept.last, lapses, recall, daysSince: since }, retention) })
    }
    return out
  }
  handle('review:buckets', () => {
    // And the cards paused out of Review: made, so a book whose every card is paused is never shown Review's first-time
    // example as if it had none (the paused card stood on the Struggling shelf under it, 19 Dec).
    const counts: Record<Bucket | 'starred' | 'paused', number> = { weak: 0, learning: 0, old: 0, fresh: 0, new: 0, starred: 0, paused: 0 }
    for (const one of practice()) {
      counts[one.bucket]++
      if (one.row.starredAt) counts.starred++
    }
    for (const kept of cardRows().values()) if (kept.row.suspended && !kept.row.archivedAt && !kept.superseded) counts.paused++
    return counts
  })
  type Practised = ReturnType<typeof practice>[number]
  // Each round's order: the most missed, the least sure, the longest
  // untouched, the least sure of the known, the oldest new.
  const ROUND_ORDER: Record<Bucket, (a: Practised, b: Practised) => number> = {
    weak: (a, b) => b.lapses - a.lapses || a.recall - b.recall,
    learning: (a, b) => a.recall - b.recall,
    old: (a, b) => b.since - a.since,
    fresh: (a, b) => a.recall - b.recall,
    new: (a, b) => String(a.row.createdAt).localeCompare(String(b.row.createdAt))
  }
  const ROUND = 10
  // A tag's round can be a whole deck's day: more than a bucket's ten.
  const TAG_ROUND = 50
  handle('review:round', (bucket: Bucket | 'starred' | `#${string}`) => {
    const exam = examOf()
    const load = dueLoad()
    // One tag and the tags under it (#biology brings #biology-cells, as an Anki deck's levels come in):
    // its cards due now first, soonest due first, then the least sure. Graded, they move as any card does.
    if (bucket.startsWith('#')) {
      const tag = bucket.slice(1).toLowerCase()
      const alias = new Map((db.prepare('select tag, alias_of from tag_meta where alias_of is not null').all() as { tag: string; alias_of: string }[]).map((row) => [row.tag, row.alias_of]))
      const under = (one: string): boolean => (alias.get(one) ?? one) === tag || one.startsWith(`${tag}-`)
      const due = (one: Practised): number => (one.row.dueAt && Date.parse(String(one.row.dueAt)) <= Date.now() ? Date.parse(String(one.row.dueAt)) : Infinity)
      // The deck's cards by their kept tags: read off every card's words each time, a deep deck took over a second to open.
      const mine = new Set([...cardRows()].filter(([, kept]) => tagsOfCard(kept).some(under)).map(([id]) => id))
      // One card of a note in a round too: a both-ways pair never asks itself back.
      return shownRows(burySiblings(practice(mine)
        .sort((a, b) => due(a) - due(b) || a.recall - b.recall), (one) => siblingsOf(one.row.origin as string | null), new Set())
        .slice(0, TAG_ROUND).map(({ row }) => row))
        .map((row) => ({ ...body(row), state: undefined, exam: exam(row)?.tag ?? null, intervals: preview(row.state as string | null, (when) => capped(when, exam(row)), retentionOf()(row), load) }))
    }
    if (bucket !== 'starred' && !ROUND_ORDER[bucket as Bucket]) return []
    const mine = bucket === 'starred'
      ? practice().filter((one) => one.row.starredAt).sort((a, b) => String(b.row.starredAt).localeCompare(String(a.row.starredAt)))
      : practice().filter((one) => one.bucket === bucket).sort(ROUND_ORDER[bucket as Bucket])
    return shownRows(burySiblings(mine, (one) => siblingsOf(one.row.origin as string | null), new Set()).slice(0, ROUND).map(({ row }) => row)).map((row) => ({
      ...body(row), state: undefined, exam: exam(row)?.tag ?? null, intervals: preview(row.state as string | null, (when) => capped(when, exam(row)), retentionOf()(row), load)
    }))
  })

  // Learn mode's wrong answers, for each card asked about: other cards of its deck, up to a dozen at random. A round holds
  // eight, most often one or two of a deck, so a question on tides was offered a line of Leonardo's (24 Dec). A deck is
  // a tag here, a shared one too; of a card in several, the smallest that still has three others is the closest subject.
  handle('review:beside', (ids: string[]) => {
    const decks = new Map<string, CardKept[]>()
    for (const kept of cardRows().values()) if (!kept.off && !kept.superseded) for (const tag of tagsOfCard(kept)) decks.has(tag) ? decks.get(tag)!.push(kept) : decks.set(tag, [kept])
    return Object.fromEntries(ids.map((id) => {
      const asked = cardRows().get(id)
      const near = (asked ? tagsOfCard(asked) : []).map((tag) => (decks.get(tag) ?? []).filter((kept) => kept.id !== id)).filter((all) => all.length).sort((a, b) => a.length - b.length)
      const all = near.find((some) => some.length >= 3) ?? near.at(-1) ?? []
      const some = all.length > 12 ? Array.from({ length: 12 }, () => all.splice(Math.floor(Math.random() * all.length), 1)[0]) : all
      return [id, shownRows(some.map((kept) => kept.row)).filter((row) => !row.private).map((row) => body(row))]
    }))
  })

  // --- slipping: a gem missed again and again is usually asking the wrong
  // thing. Review offers to rewrite it, split it or set it aside; these are
  // the ones that have slipped, set aside or not.
  handle('review:slipping', () =>
    db.prepare(`select ${ITEM} from nuggets where coalesce(prompt, '') != '' and archived_at is null and superseded_by is null
      and id in (select item_id from review_log where grade = 1 and first = 0 group by item_id having count(*) >= ?) order by lapses desc, created_at`).all(LEECH_AT))
  // Split: this card asks something narrower (its own answer unchanged), and
  // the rest becomes a new card, carrying the same tags and pointing back here.
  handle('review:split', (id: string, narrower: string, question: string, answer: string) => {
    const old = db.prepare('select title, body, prompt, attribution, private from nuggets where id = ?').get(id) as
      { title: string; body: string; prompt: string | null; attribution: string | null; private: number } | undefined
    if (!old || !String(question ?? '').trim() || !String(answer ?? '').trim()) return write(null)
    const was = old.prompt
    if (narrower?.trim() && narrower.trim() !== old.prompt) db.prepare('update nuggets set prompt = ?, updated_at = ? where id = ?').run(narrower.trim(), now(), id)
    const tags = tagsIn(`${old.title} ${plain(JSON.parse(old.body ?? 'null'))}`)
    const words = [answer.trim(), tags.map((tag) => `#${tag}`).join(' ')].filter(Boolean).join('\n\n')
    const fresh = randomUUID()
    db.prepare("insert into nuggets (id, tier, kind, title, body, prompt, attribution, private, origins, created_at, updated_at) values (?, 'card', 'note', ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(fresh, cut(question.trim(), 160), JSON.stringify(words), question.trim(), old.attribution, old.private, JSON.stringify([id]), now(), now())
    return write({ fresh, was })
  })
  // "Ask another way": a new card on the same thing, from a new angle. It keeps
  // the last card's "Behind the answer" (its context and any older why, as one), source (who said it, where, the passage, the note
  // it was lifted from) and #tags, so only the new question and answer are written.
  // `body`, when given, is the answer as the card has it (a cloze asked apart:
  // the gem's own words, formatting, pictures and tags), kept as it is.
  handle('review:another', (id: string, question: string, answer: string, body?: unknown) => {
    const old = db.prepare('select title, body, capture_id, attribution, medium, passage, context, why, private from nuggets where id = ?').get(id) as
      { title: string; body: string; capture_id: string | null; attribution: string | null; medium: string | null; passage: string | null; context: string | null; why: string | null; private: number } | undefined
    if (!old || !String(question ?? '').trim() || !String(answer ?? '').trim()) return write(null)
    const said = tagsIn(answer)
    const tags = tagsIn(`${old.title} ${plain(JSON.parse(old.body ?? 'null'))}`).filter((tag) => !said.includes(tag))
    const words = body && typeof body === 'object' ? body : [answer.trim(), tags.map((tag) => `#${tag}`).join(' ')].filter(Boolean).join('\n\n')
    const fresh = randomUUID()
    db.prepare("insert into nuggets (id, tier, capture_id, kind, title, body, prompt, attribution, medium, passage, context, private, origins, created_at, updated_at) values (?, ?, ?, 'note', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(fresh, 'card', old.capture_id, cut(question.trim(), 160), JSON.stringify(words), question.trim(), old.attribution, old.medium, old.passage, [old.context?.trim(), old.why?.trim()].filter(Boolean).join('\n\n') || null, old.private, JSON.stringify([id]), now(), now())
    return write(fresh)
  })
  handle('review:unsplit', (id: string, fresh: string, was: string | null) => {
    db.prepare("delete from nuggets where id = ? and tier in ('nugget', 'card') and line_of is null and state is null").run(fresh)
    db.prepare('update nuggets set prompt = ? where id = ?').run(was, id)
    return write(true)
  })

  // --- blurting: everything you remember about a tag on a blank page, then
  // the tag's gems with the ones you left out lit. Those come up sooner in
  // Review (due now, if they were due later), and the blurt is kept on the day's page.
  handle('blurt:sooner', (ids: string[]) => {
    let moved = 0
    // A gem left out is a note (kept things, 19 Dec): what comes up sooner is each card asking it, made from it; a card
    // named itself, itself.
    const read = db.prepare(`select id, due_at from nuggets where (id = ? or (tier = 'card' and capture_id = ?))
      and coalesce(prompt, '') != '' and state is not null and suspended = 0`)
    const sooner = db.prepare('update nuggets set due_at = ? where id = ?')
    const at = now()
    atomically(() => { for (const id of ids ?? []) {
      for (const row of read.all(id, id) as { id: string; due_at: string | null }[]) {
        if (row.due_at && row.due_at <= at) continue
        sooner.run(at, row.id)
        moved++
      }
    } })
    return write(moved)
  })
  handle('blurt:keep', (tag: string, text: string, missed: string[]) => {
    const day = dayKey()
    const page = db.prepare('select body from day_pages where day = ?').get(day) as { body: string | null } | undefined
    let doc = JSON.parse(page?.body ?? 'null') as { type: string; content?: unknown[] } | string | null
    if (typeof doc === 'string') doc = { type: 'doc', content: doc.split('\n\n').map((one) => para(one)) }
    if (!doc?.content) doc = { type: 'doc', content: [] }
    const content = doc.content as { type: string; content?: unknown[] }[]
    // An empty first line is written over rather than left above the blurt.
    while (content.length && content[content.length - 1].type === 'paragraph' && !content[content.length - 1].content?.length) content.pop()
    const time = new Date().toTimeString().slice(0, 5)
    content.push({ type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: `Blurt on #${tag}, ${time}` }] } as never)
    for (const line of String(text).split('\n').filter((one) => one.trim())) content.push(para(line))
    if (missed?.length) content.push(para(`Left out: ${missed.join('; ')}`))
    db.prepare(`insert into day_pages (day, body, reviewed, updated_at) values (?, ?, 0, ?)
      on conflict (day) do update set body = excluded.body, updated_at = excluded.updated_at`).run(day, JSON.stringify(doc), now())
    return write(day)
  })
  const para = (text: string): { type: string; content?: unknown[] } => (text ? { type: 'paragraph', content: [{ type: 'text', text }] } : { type: 'paragraph' })

  // --- the deck that teaches Haligtree: a tag of gems, each a question about
  // something the app does without showing it. Only ever added when asked.
  const learnCount = (): number => (db.prepare("select count(*) n from nuggets where body like ? and archived_at is null").get(`%#${LEARN_TAG}%`) as { n: number }).n
  // A card added before an answer was reworded takes the new words, if it still holds the old ones exactly.
  {
    const reword = db.prepare("update nuggets set body = ? where title = ? and body = ?")
    for (const { question, answer } of LEARN_DECK)
      for (const was of LEARN_EARLIER[question] ?? []) reword.run(JSON.stringify(`${answer}\n\n#${LEARN_TAG}`), question, JSON.stringify(`${was}\n\n#${LEARN_TAG}`))
  }
  handle('learn:count', learnCount)
  handle('learn:add', () => {
    if (learnCount()) return write(0)
    // The first one asked first: each a moment after the last, as the queue takes new cards oldest first.
    const start = Date.now()
    learnAdded = LEARN_DECK.map(({ question, answer }, at) => {
      const when = new Date(start + at * 1000).toISOString()
      const id = randomUUID()
      db.prepare("insert into nuggets (id, tier, kind, title, body, prompt, created_at, updated_at) values (?, 'card', 'note', ?, ?, ?, ?, ?)")
        .run(id, question, JSON.stringify(`${answer}\n\n#${LEARN_TAG}`), question, when, when)
      return id
    })
    return write(LEARN_DECK.length)
  })
  // The deck just added taken back with Undo: the cards it made, never one reviewed since.
  let learnAdded: string[] = []
  handle('learn:undo', () => {
    const ids = learnAdded
    learnAdded = []
    const gone = atomically(() => ids.filter((id) => db.prepare('delete from nuggets where id = ? and state is null').run(id).changes > 0).length)
    return write(gone)
  })

  // --- the example deck a beginner can try (main/example-deck.ts): scheduled
  // for real, never logged as reviews (review:grade), gone in one click.
  const exampleIds = (): string[] => (db.prepare('select id from nuggets where body like ?').all(`%#${EXAMPLE_TAG}"`) as { id: string }[]).map((row) => row.id)
  handle('example:count', () => exampleIds().length)
  handle('example:add', async () => {
    if (exampleIds().length) return write(0)
    // The drawing kept as any pasted picture is, by the hash of its bytes.
    const bytes = Buffer.from(FORGETTING_CURVE)
    const name = `${createHash('sha256').update(bytes).digest('hex')}.svg`
    await mkdir(assetsDir(), { recursive: true })
    if (!existsSync(join(assetsDir(), name))) await writeFile(join(assetsDir(), name), bytes)
    // Asked in order, each a moment after the last, as the queue takes new cards oldest first.
    const start = Date.now()
    atomically(() => EXAMPLE_DECK.forEach(({ question, answer, picture }, at) => {
      const when = new Date(start + at * 1000).toISOString()
      const prompt = picture ? `${question}\n\n![A line falling fast, and a line lifted back up by each review](haligtree://assets/${name})` : question
      db.prepare("insert into nuggets (id, tier, kind, title, body, prompt, source, created_at, updated_at) values (?, ?, 'note', ?, ?, ?, '', ?, ?)")
        .run(randomUUID(), 'card', question, JSON.stringify(`${answer}\n\n#${EXAMPLE_TAG}`), prompt, when, when)
    }))
    return write(EXAMPLE_DECK.length)
  })
  // Gone for good, not to the Bin: it was only ever an example, and nothing of it was logged.
  handle('example:remove', () => {
    const ids = exampleIds()
    atomically(() => ids.forEach((id) => db.prepare('delete from nuggets where id = ?').run(id)))
    return write(ids.length)
  })

  // --- the review reminder, at the time set in Settings
  handle('review:reminder:now', () => remindNow())

  // --- exams: a date on a tag. Intervals are capped so nothing falls past
  // it, new cards are paced to all be met in time, and the last few days are
  // a sweep that brings every card round once more.
  const SWEEP_DAYS = 3
  type Exam = { tag: string; day: number; sweep: number }
  /** Tags with a date not yet over, nearest first. The day counts from its midnight. */
  const examDates = (): Exam[] =>
    (db.prepare('select tag, exam_at from tag_meta where exam_at is not null').all() as { tag: string; exam_at: string }[])
      .map((row) => {
        const day = startOfDay(0, row.exam_at)
        return { tag: row.tag, day, sweep: startOfDay(-SWEEP_DAYS, row.exam_at) }
      })
      .filter((one) => startOfDay(1, one.day) > Date.now())
      .sort((a, b) => a.day - b.day)
  /** A reader of which exam, if any, a gem is for: the nearest among its tags. */
  const examOf = (): ((row: Record<string, unknown>) => Exam | null) => {
    const exams = examDates()
    if (!exams.length) return () => null
    const alias = new Map((db.prepare('select tag, alias_of from tag_meta where alias_of is not null').all() as { tag: string; alias_of: string }[]).map((row) => [row.tag, row.alias_of]))
    return (row) => {
      const words = typeof row.body === 'string' ? JSON.parse(row.body ?? 'null') : row.body
      const tags = new Set(tagsBeside(tagsIn(`${row.title ?? ''} ${plain(words)}`), row.fields).map((tag) => alias.get(tag) ?? tag))
      return exams.find((one) => tags.has(one.tag)) ?? null
    }
  }
  /** A due date brought inside the exam: before the sweep, to its start; during it, to the day. */
  const capped = (due: Date, exam: Exam | null): Date => {
    if (!exam) return due
    const limit = Date.now() < exam.sweep ? exam.sweep : exam.day
    return limit > Date.now() && due.getTime() > limit ? new Date(limit) : due
  }
  // How ready each exam is: solid (likely still known on the day), learning,
  // struggling (missed last time, or often), and not yet seen.
  const readiness = (): { tag: string; at: string; days: number; total: number; solid: number; learning: number; struggling: number; unseen: number; behind: number; perDay: number }[] => {
    const exams = examDates()
    if (!exams.length) return []
    const { retention } = settings()
    // Of the cards kept read: every card's words read again for it held main for half a second as a deck was opened (30,000 cards).
    const cards = [...cardRows().values()].filter((kept) => !kept.off).map(placedToday()).filter((kept) => kept.exam)
    missesOf(cards)
    const startOfToday = startOfDay()
    const risk = scheduler()
    return exams.map(({ tag, day, sweep }) => {
      const mine = cards.filter((kept) => kept.exam!.tag === tag)
      const unseen = mine.filter((kept) => !kept.state).length
      const isWeak = (kept: CardKept): boolean => struggling(kept.last, kept.lapses ?? 0)
      const weak = mine.filter((kept) => kept.state && isWeak(kept)).length
      const solid = mine.filter((kept) => kept.state && !isWeak(kept) &&
        risk.get_retrievability(kept.card ??= cardOf(kept.state), new Date(Math.max(day, Date.now())), false) >= retention).length
      // Behind: reviews left from before today, and in the sweep, anything still unseen.
      const late = mine.filter((kept) => kept.state && kept.dueAt && new Date(kept.dueAt).getTime() < startOfToday).length
      const behind = late + (Date.now() >= sweep ? unseen : 0)
      const days = Math.max(0, daysFromToday(day))
      // Paced like the queue: everything met by the sweep, then within the days left.
      const pace = Date.now() < sweep ? Math.ceil(dayjs(sweep).diff(dayjs(), 'day', true)) : days
      return { tag, at: new Date(day).toISOString(), days, total: mine.length, solid, learning: mine.length - unseen - weak - solid, struggling: weak, unseen, behind, perDay: Math.ceil((late + unseen) / Math.max(1, pace)) }
    })
  }
  handle('exams', readiness)

  // --- gentle nudges, at most one of each a day, never in quiet hours or safe mode
  const nudgedToday = (key: string): boolean => {
    const day = dayKey()
    if ((db.prepare('select day from nudges where key = ?').get(key) as { day: string } | undefined)?.day === day) return true
    db.prepare('insert or replace into nudges (key, day) values (?, ?)').run(key, day)
    return false
  }
  /** The open goal most in need of a word, as a nudge, or null; marks it nudged. */
  const quietGoal = (): { kind: 'goal'; view: string; id: string; label: string; text: string } | null => {
    const today = dayKey()
    for (const goal of openGoals().filter((one) => !one.private)) {
      const left = daysLeft(goal.goalAt, today)
      if (left < 0) continue
      const quiet = daysBetween(dayKey(goal.lastLog ?? goal.createdAt), today)
      // More than a year away, a dream with a date: asked after a month of quiet, once a month, never weekly.
      const far = left > YEAR
      if (quiet < (far ? 30 : 7)) continue
      // Every week at first; every three days after a fortnight, or within a fortnight of the day; every day in the last week.
      const every = far ? 30 : left <= 7 ? 1 : quiet >= 14 || left <= 14 ? 3 : 7
      const last = (db.prepare('select day from nudges where key = ?').get(`goal:${goal.id}`) as { day: string } | undefined)?.day
      if (last && daysBetween(last, today) < every) continue
      db.prepare('insert or replace into nudges (key, day) values (?, ?)').run(`goal:${goal.id}`, today)
      const name = `${quoted(goal.title, 60)}`
      const said = left === 0 ? 'is today' : `is ${left === 1 ? 'tomorrow' : `${num(left)} days away`}`
      const weeks = quiet >= 14 ? `${Math.floor(quiet / 7)} weeks` : 'a week'
      const text = far
        ? `${Math.floor(quiet / 7)} weeks without a word on ${name}. More than a year to go: a line now and then keeps it alive.`
        : left <= 14
        ? `${name} ${said}, and the last log was ${quiet >= 14 ? `${weeks} ago` : 'a week ago'}. Worth a look today.`
        : quiet >= 14
          ? `${weeks[0].toUpperCase()}${weeks.slice(1)} without a word on ${name}. ${leftSaid(left)}. Where does it stand?`
          : `No log on ${name} for a week. ${leftSaid(left)}. A line on where it stands keeps it alive.`
      return { kind: 'goal', view: 'goals', id: goal.id, label: 'Goal', text }
    }
    return null
  }
  handle('nudge', () => {
    const { blackout, held } = gate()
    if (blackout || held) return null
    const { examNudges, dailyTidy } = settings()
    if (examNudges)
      for (const exam of readiness())
        if (exam.behind > 0 && !nudgedToday(`exam:${exam.tag}`))
          return { kind: 'exam', view: 'review', label: `Exam · #${exam.tag}`,
            text: `#${exam.tag} is ${exam.days === 0 ? 'today' : exam.days === 1 ? 'tomorrow' : `in ${num(exam.days)} days`}, and ${plural(exam.behind, 'card is', 'cards are')} behind. About ${exam.perDay} a day catches you up.` }
    // Shown as a line at the top of the Inbox page (inbox-lines.tsx), never in
    // quick capture, which only catches. Deciding day is a line of its own there.
    // A goal gone quiet: a week with no log, then sooner and more plainly as
    // the quiet stretches or the day comes near. One goal a day at most.
    if (settings().goalNudges) {
      const goal = quietGoal()
      if (goal) return goal
    }
    // The tidy pass, most mornings: only once there is something from before today.
    if (dailyTidy && tidyList().some((one) => (one.capturedAt as string) < dayjs().startOf('day').toISOString()) && !nudgedToday('tidy'))
      return { kind: 'tidy', view: 'tidy', label: 'Daily tidy',
        text: 'A few minutes to tidy the last few days: a tag here, a bold line there. Nothing to decide.' }
    return null
  })

  // --- memories, the way Photos brings them: a day in an earlier year, or
  // things that share a source. Each says which it is.
  handle('memory', () => {
    const { blackout, held } = gate()
    if (blackout || !settings().memories) return null
    const year = dayjs().year()
    const today = dayKey()
    const lastYear = `${year - 1}${today.slice(4)}`
    // Never a private one, nor an importer's placeholder still to be written (`unfinished`), and in quiet hours nothing you have not dealt with.
    const from = `select id, id as captureId, kind, ${LABEL} as title, body, captured_at as at, attribution, surfacing_weight as weight, remembered_at is not null as gem from captures
      where status != 'discarded' and archived_at is null and private = 0 and not unfinished(body) and not exists (select 1 from nuggets where capture_id = captures.id and private = 1) ${held ? "and status != 'open'" : ''} and id not in (select nugget_id from hint_events where shown_at >= ?)`
    // Weighted by your thumbs: down makes a memory come up less, up more.
    const pick = <T,>(rows: T[]): T | undefined => {
      const weight = (row: T): number => Number((row as { weight?: number }).weight ?? 1)
      let left = Math.random() * rows.reduce((sum, row) => sum + weight(row), 0)
      return rows.find((row) => (left -= weight(row)) < 0) ?? rows[rows.length - 1]
    }
    const age = (at: string): number => year - dayjs(at).year()
    const kinds: (() => (Record<string, unknown> & { body?: unknown; memory: string }) | undefined)[] = [
      () => {
        const row = pick(db.prepare(`${from} and strftime('%m-%d', captured_at, 'localtime') = ? and strftime('%Y', captured_at, 'localtime') < ?`).all(ago(30), today.slice(5), String(year)) as Record<string, string>[])
        return row && { ...row, memory: age(row.at) === 1 ? 'A year ago today' : `${age(row.at)} years ago today` }
      },
      () => {
        const row = pick(db.prepare(`${from} and date(captured_at, 'localtime') between date(?, '-3 days') and date(?, '+3 days') and date(captured_at, 'localtime') != ?`).all(ago(30), lastYear, lastYear, lastYear) as Record<string, string>[])
        return row && { ...row, memory: 'This time last year' }
      },
      () => {
        const row = pick(db.prepare(`${from} and strftime('%W', captured_at, 'localtime') = strftime('%W', 'now', 'localtime') and cast(strftime('%Y', captured_at, 'localtime') as integer) <= ?`).all(ago(30), year - 2) as Record<string, string>[])
        return row && { ...row, memory: `This week in ${dayjs(row.at).year()}` }
      },
      () => {
        const source = pick(db.prepare("select attribution from captures where status != 'discarded' and archived_at is null and private = 0 and not unfinished(body) and coalesce(attribution, '') != '' group by attribution having count(*) >= 2").all() as { attribution: string }[])
        const rows = source ? (db.prepare(`${from} and attribution = ?`).all(ago(30), source.attribution) as Record<string, string>[]) : []
        const row = pick(rows)
        return row && { ...row, memory: `From ${row.attribution}${rows.length > 1 ? `, one of ${num(rows.length)}` : ''}` }
      }
    ]
    // Each kind in a random order, the first that has one.
    for (const kind of kinds.sort(() => Math.random() - 0.5)) {
      const found = kind()
      if (!found) continue
      delete found.weight
      return { ...body(found), gem: !!found.gem }
    }
    return null
  })

  // Whether any capture is still old enough to rot: none, and the rot area says so.
  // A book with no old captures at all (a new one) has nothing to have cleared: -1.
  handle('rot:left', () => {
    const ever = (db.prepare(`select count(*) n from captures where ${OWED} < ?`).get(ago(1)) as { n: number }).n
    return ever ? (db.prepare(`select count(*) n from captures where status = 'open' and archived_at is null and ${OWED} < ? and ${SHOWN}`).get(ago(1)) as { n: number }).n : -1
  })
  // How many rot cards would come up now: none in safe mode or quiet hours,
  // when the cards themselves hold back. For the box's "3 old" chip.
  handle('rot:waiting', () => {
    const { blackout, held } = gate()
    return blackout || held ? 0 : Math.min(rotAtOnce(), (db.prepare(`select count(*) n from captures where status = 'open' and archived_at is null and ${OWED} < ? and ${SHOWN}`).get(ago(1)) as { n: number }).n)
  })

  // --- the two passes: a daily tidy that only makes things findable, and a
  // weekly one that decides. Tidied is when the tidy pass last moved on from
  // it; back is the soft "come back to this" mark, a date and never a count;
  // passed is when the deciding pass last showed it and you left it open.
  column('captures', 'tidied_at text')
  column('captures', 'back_at text')
  column('captures', 'passed_at text')
  // The last week's captures not yet tidied, oldest first, the way they were
  // written. Not an import: a vault arriving is not something you caught.
  const TIDY = "status = 'open' and archived_at is null and tidied_at is null and imported_at is null and captured_at >= ?"
  const tidyList = (): Record<string, unknown>[] =>
    db.prepare(`select ${LIST}, body, back_at as backAt from captures where ${TIDY} order by captured_at`).all(ago(7)).map(body)
  // What deciding walks: everything marked to come back to; anything never
  // tidied, a week on; and, so nothing rots unseen, the few tidied ones open
  // longest that it has not shown for two months. A dozen of each at most.
  const DECIDE = {
    back: "status = 'open' and archived_at is null and back_at is not null",
    untidied: `status = 'open' and archived_at is null and back_at is null and tidied_at is null and ${OWED} < ? and coalesce(passed_at, '') < ?`,
    longest: `status = 'open' and archived_at is null and back_at is null and tidied_at is not null and ${AGED} < ? and coalesce(passed_at, '') < ?`
  }
  const decideList = (): Record<string, unknown>[] => {
    const rows = [
      ...db.prepare(`select ${LIST}, body, back_at as backAt, 'back' as why from captures where ${DECIDE.back} order by back_at`).all(),
      ...db.prepare(`select ${LIST}, body, back_at as backAt, 'untidied' as why from captures where ${DECIDE.untidied} order by captured_at limit 12`).all(ago(7), ago(21)),
      ...db.prepare(`select ${LIST}, body, back_at as backAt, 'longest' as why from captures where ${DECIDE.longest} order by captured_at limit 5`).all(ago(30), ago(60))
    ] as Record<string, unknown>[]
    return rows.map(body)
  }
  handle('pass:tidy', tidyList)
  handle('pass:decide', decideList)
  // How many each would walk, for whether to offer it at all; never shown as a number to clear.
  // Counted where they are kept: the lists themselves read every one's words, a long note's too, for two numbers
  // (asked at every change, about 25 ms of main each time on a book with a 4 MB note in its Inbox).
  const countOf = (where: string, most: number | null, ...args: string[]): number =>
    (db.prepare(`select count(*) as n from (select 1 from captures where ${where}${most ? ` limit ${most}` : ''})`).get(...args) as { n: number }).n
  handle('pass:waiting', () => ({
    tidy: countOf(TIDY, null, ago(7)),
    decide: countOf(DECIDE.back, null) + countOf(DECIDE.untidied, 12, ago(7), ago(21)) + countOf(DECIDE.longest, 5, ago(30), ago(60))
  }))
  // Moved on from in the tidy pass: findable now. Not a change to undo.
  handle('pass:tidied', (id: string) => write(db.prepare('update captures set tidied_at = ? where id = ? and tidied_at is null').run(now(), id)))
  // Come back to this on deciding day, or not after all; `at` puts back what it was.
  handle('pass:back', (id: string, on: boolean, at?: string | null) =>
    write(db.prepare('update captures set back_at = ? where id = ?').run(on ? at ?? now() : null, id)))
  // Left open on purpose in the deciding pass: findable is enough. It stops
  // asking to be come back to, and is not shown again for two months.
  handle('pass:keep', (id: string) =>
    write(db.prepare('update captures set back_at = null, tidied_at = coalesce(tidied_at, ?), passed_at = ? where id = ? returning 1').get(now(), now(), id)))
  handle('pass:unkeep', (id: string, was: { backAt: string | null; tidiedAt: string | null; passedAt: string | null }) =>
    write(db.prepare('update captures set back_at = ?, tidied_at = ?, passed_at = ? where id = ?').run(was.backAt, was.tidiedAt, was.passedAt, id)))
  // Shown and stepped past: it waits its turn again rather than leading every week.
  handle('pass:seen', (id: string) => write(db.prepare('update captures set passed_at = ? where id = ? and back_at is null').run(now(), id)))
  handle('pass:state', (id: string) =>
    db.prepare('select back_at as backAt, tidied_at as tidiedAt, passed_at as passedAt from captures where id = ?').get(id) ?? null)
  // A tag put on or taken off one capture (or a note in Pages being sorted, an import's, which a tag sorts). Put on, it
  // is kept in Properties, as the Tags row's "+" keeps one, and the words are left as they are (the owner, 18 Dec);
  // taken off, it goes from Properties and from wherever the words have it written. Gives the words as they now are
  // and the tags kept in Properties.
  handle('pass:tag', (id: string, raw: string, on: boolean) => {
    const tag = String(raw).replace(/^#/, '').toLowerCase()
    if (!isTagWord(tag)) return null
    const table = db.prepare('select 1 from captures where id = ?').get(id) ? 'captures' : 'nuggets'
    const row = db.prepare(`select body, fields from ${table} where id = ?`).get(id) as { body: string; fields: string | null } | undefined
    if (!row) return null
    let doc = JSON.parse(row.body ?? 'null')
    let fields = row.fields
    type Node = { type?: string; text?: string; content?: Node[] }
    if (on) {
      if (!tagsIn(`${plain(doc)}`).includes(tag)) fields = keptWith(row.fields, tag).fields
    } else {
      let own: Record<string, unknown> = {}
      try { own = JSON.parse(row.fields ?? '{}') ?? {} } catch { /* left as it was */ }
      const left = tagsKept(own).filter((one) => one !== tag)
      const rest = Object.fromEntries(Object.entries(own).filter(([key]) => key !== TAGS_KEY && !isTagsName(key)))
      const next = left.length ? { ...rest, [TAGS_KEY]: left } : rest
      fields = Object.keys(next).length ? JSON.stringify(next) : null
      const written = tagWritten(tag)
      const strip = (node: Node): Node => ({
        ...node,
        ...(node.text !== undefined ? { text: node.text.replace(written, '') } : {}),
        ...(node.content ? { content: node.content.map(strip).filter((one) => one.text !== '') } : {})
      })
      doc = doc && typeof doc === 'object' ? strip(doc) : String(doc ?? '').replace(written, '')
    }
    if (table === 'nuggets') db.prepare(`update nuggets set body = ?, fields = ?, updated_at = ?${on ? ', unsorted = 0' : ''} where id = ?`).run(JSON.stringify(doc), fields, now(), id)
    else db.prepare('update captures set body = ?, fields = ? where id = ?').run(JSON.stringify(doc), fields, id)
    // #bit makes it private, as typed does (kept-tags-do.ts).
    keptTagsDo(db, table, id, row.fields, fields)
    return write({ doc, kept: tagsKept(fields) })
  })

  // --- the reader card (Settings): the counts behind its stamps, and the day the book began
  handle('reader:card', () => {
    const notes = { n: (db.prepare(NOTES_IN_BOOK).get() as { n: number }).n, first: (db.prepare("select min(captured_at) first from captures where status != 'discarded'").get() as { first: string | null }).first }
    // A note that links to another, by @ in the editor or [[@…]] from an import.
    const linked = !!db.prepare(`select 1 from captures where status != 'discarded' and (body like '%"noteLink"%' or body like '%[[@%') limit 1`).get()
    // A day counts once written in, in its day page or its questions: the questions alone said "0 of 30" over a Journal of pages (13 Dec).
    const journal = (db.prepare("select count(*) n from (select day from journal where answer != '' union select day from day_pages where body like '%\"text\":%')").get() as { n: number }).n
    const reviewed = !!db.prepare('select 1 from review_log limit 1').get()
    return { notes: notes.n, since: notes.first, linked, journal, reviewed }
  })

  // --- the recap, Wrapped's way: a month or a year in what you did here
  // `from`: one week, month or year asked for by a day in it (a wrap offered for a month gone by, the Sunday digest's week).
  // The month's study for "Your month": time and retention, new cards, each day's reviews, the card
  // still known after the longest gap, the book read most and one line in your own words.
  type StudyMonth = { seconds: number; checked: number; recalled: number; newCards: number; days: { day: string; n: number }[]; longest: { title: string; days: number } | null; book: { src: string; title: string } | null; line: string | null }
  const studyIn = (since: string, until: string, start: dayjs.Dayjs): StudyMonth => {
    const kept = db.prepare('select count(*) as n, coalesce(sum(grade > 1), 0) as recalled, coalesce(sum(min(coalesce(ms, 0), 60000)), 0) as ms from review_log where reviewed_at >= ? and reviewed_at < ?').get(since, until) as { n: number; recalled: number; ms: number }
    const seen = db.prepare('select count(*) as n, coalesce(sum(grade > 1), 0) as recalled from review_log where first = 0 and reviewed_at >= ? and reviewed_at < ?').get(since, until) as { n: number; recalled: number }
    const perDay = new Map((db.prepare("select date(reviewed_at, 'localtime') as day, count(*) n from review_log where reviewed_at >= ? and reviewed_at < ? group by day").all(since, until) as { day: string; n: number }[]).map((row) => [row.day, row.n]))
    const days = Array.from({ length: start.daysInMonth() }, (_, at) => { const day = start.add(at, 'day').format('YYYY-MM-DD'); return { day, n: perDay.get(day) ?? 0 } })
    const longest = db.prepare(`select gem_name(n.title, n.body) as title, g.gap from (select item_id, grade, reviewed_at, julianday(reviewed_at) - julianday(lag(reviewed_at) over (partition by item_id order by reviewed_at)) gap from review_log) g
      join nuggets n on n.id = g.item_id where g.grade > 1 and g.gap is not null and g.reviewed_at >= ? and g.reviewed_at < ? and n.private = 0 and n.archived_at is null order by g.gap desc limit 1`).get(since, until) as { title: string; gap: number } | undefined
    // Cards made in the month counted to its end, not to this moment: a card stamped a second ahead of
    // the clock (as the sandbox lays its cards down) would otherwise come and go between two reads.
    const newCards = (db.prepare("select count(*) n from nuggets where coalesce(prompt, '') != '' and binned_at is null and archived_at is null and superseded_by is null and created_at >= ? and created_at < ?").get(since, start.add(1, 'month').toISOString()) as { n: number }).n
    const read = db.prepare('select src from pdf_reading where read_at >= ? and read_at < ? order by page desc limit 1').get(since, until) as { src: string } | undefined
    // Called as the shelf calls it (bookNamer): the name it came under, never a junk title written inside the file.
    const book = read && { src: read.src, title: bookNamer(db)(read.src) }
    // One line you wrote that month, the longest plain sentence of a note of your own (no quote or passage, no web clip, nothing
    // private, and never from a note built round a picture, whose lines describe the picture: the 3 Dec run quoted a
    // painting's caption as the person's own words).
    const lines = (db.prepare(`select body from captures where ${OWN_NOTE} and kind != 'link' and coalesce(body, '') not like '%"type":"image"%' and private = 0 and status != 'discarded' and archived_at is null and captured_at >= ? and captured_at < ?`).all(since, until) as { body: string | null }[])
      .flatMap((row) => plain(JSON.parse(row.body ?? 'null')).split(/(?<=[.!?])\s+|\n+/)).map((one) => one.trim()).filter((one) => one.length >= 24 && one.length <= 160 && !/[#@[\]]/.test(one))
    return {
      seconds: Math.round(kept.ms / 1000), checked: seen.n, recalled: seen.recalled, newCards, days,
      longest: longest ? { title: longest.title, days: Math.round(longest.gap) } : null,
      book: book ?? null,
      line: lines.sort((a, b) => b.length - a.length)[0] ?? null
    }
  }
  handle('recap', (period: 'week' | 'month' | 'year', from?: string) => {
    let start = dayjs(from && dayjs(from).isValid() ? from : undefined).startOf(period)
    let end = from && start.add(1, period).isBefore(dayjs()) ? start.add(1, period) : dayjs()
    let finished = !!from && !end.isBefore(start.add(1, period))
    // Early in a month there is little to say yet: the month before, whole,
    // if anything was caught in it; otherwise this month so far.
    if (!from && period === 'month' && end.date() < 7) {
      const before = start.subtract(1, 'month')
      if ((db.prepare(`select count(*) n from captures where captured_at >= ? and captured_at < ? and ${ADDED_NOTE}`).get(sinceFresh(db, before.toISOString()), start.toISOString()) as { n: number }).n) {
        end = start
        start = before
        finished = true
      }
    }
    // From “Start fresh…” at the earliest (counts.ts `sinceFresh`): the old book's captures, reviews and kinds count for nothing.
    const [since, until] = [sinceFresh(db, start.toISOString()), end.toISOString()]
    const rows = db.prepare(`select ${LABEL} as title, body, status, attribution, private, captured_at as at, fields from captures where captured_at >= ? and captured_at < ? and ${ADDED_NOTE}`).all(since, until) as { title: string; body: string; fields: string | null; status: string; attribution: string | null; private: number; at: string }[]
    // Counted whole, but a private one never named: its tags and source stay out.
    const open = rows.filter((row) => !row.private)
    const top = (values: string[], limit = 5): { name: string; n: number }[] =>
      [...values.reduce((counts, value) => counts.set(value, (counts.get(value) ?? 0) + 1), new Map<string, number>())]
        .sort((a, b) => b[1] - a[1]).slice(0, limit).map(([name, n]) => ({ name, n }))
    const busiestDay = top(rows.map((row) => dayKey(row.at)), 1)[0] ?? null
    const busiestMonth = period === 'year' ? top(rows.map((row) => String(dayjs(row.at).month())), 1)[0] ?? null : null
    const reviewed = db.prepare(`select gem_name(n.title, n.body) as title, count(*) n from review_log r join nuggets n on n.id = r.item_id
      where r.reviewed_at >= ? and r.reviewed_at < ? and n.private = 0 and n.archived_at is null
      group by r.item_id order by n desc limit 1`).get(since, until) as { title: string; n: number } | undefined
    // The books begun in it, finished or still going, each with the lines kept
    // from it: a quote whose where begins with the book's name. A book is
    // anything tagged #book, named without its tags.
    const lines = db.prepare(`select count(*) n from captures where kind = 'quote' and private = 0 and status != 'discarded' and archived_at is null
      and captured_at >= ? and captured_at < ? and lower(coalesce(medium, '')) like lower(?) || '%'`)
    const books = (db.prepare(`select ${LABEL} as title, title as own, body, attribution as by, json_extract(fields, '$.status') as state, fields from captures
      where (body like '%#book%' or fields like '%book%') and private = 0 and status != 'discarded' and archived_at is null and coalesce(plain_tags, '') not like '%"book"%' and captured_at >= ? and captured_at < ? order by captured_at`).all(since, until) as { fields: string | null; title: string; own: string | null; body: string | null; by: string | null; state: string | null }[])
      .filter((book) => hasTag(`${book.own ?? ''} ${book.body ?? ''}`, 'book') || tagsKept(book.fields).includes('book'))
      .map((book) => ({ ...book, title: withoutTags(book.title).trim() }))
      .filter((book) => book.title && (book.state === 'Finished' || book.state === 'Reading'))
      .map((book) => ({ title: book.title, by: book.by, finished: book.state === 'Finished', lines: (lines.get(since, until, book.title) as { n: number }).n }))
    // What was caught, by kind, and the same for the span before it, for the
    // shape of it: counts only, so a private one counts here as everywhere.
    const byKind = db.prepare(`select kind, count(*) n from captures where captured_at >= ? and captured_at < ? and ${ADDED_NOTE} group by kind order by n desc`)
    const before = start.subtract(1, period)
    const kindsBefore = byKind.all(sinceFresh(db, before.toISOString()), start.toISOString()) as { kind: string; n: number }[]
    return {
      label: start.format(period === 'year' ? 'YYYY' : period === 'week' ? '[the week of] D MMMM' : 'MMMM YYYY'),
      // A month already over has no "yet" about it.
      finished,
      captures: rows.length,
      busiestDay,
      // Each hour of the day, its captures in the span (local time): when ideas tend to come, for Wrapped.
      hours: rows.reduce((counts, row) => (counts[new Date(row.at).getHours()] += 1, counts), Array<number>(24).fill(0)),
      busiestMonth: busiestMonth && { name: monthName(Number(busiestMonth.name)), n: busiestMonth.n },
      tags: top(open.flatMap((row) => tagsBeside(tagsIn(`${row.title} ${plain(JSON.parse(row.body ?? 'null'))}`), row.fields))),
      sources: top(open.map((row) => row.attribution ?? '').filter(Boolean)),
      reviews: (db.prepare('select count(*) n from review_log where reviewed_at >= ? and reviewed_at < ?').get(since, until) as { n: number }).n,
      mostReviewed: reviewed ?? null,
      books,
      kinds: byKind.all(since, until) as { kind: string; n: number }[],
      before: kindsBefore.length ? { label: before.format(period === 'year' ? 'YYYY' : period === 'week' ? '[the week of] D MMMM' : 'MMMM YYYY'), kinds: kindsBefore } : null,
      // The days anything was reviewed on: counted, never a streak to keep.
      reviewDays: (db.prepare("select count(distinct date(reviewed_at, 'localtime')) n from review_log where reviewed_at >= ? and reviewed_at < ?").get(since, until) as { n: number }).n,
      // For "Your month", card by card: the study side of the month.
      study: period === 'month' ? studyIn(since, until, start) : null
    }
  })

  // --- tasks
  // The first five links in its notes (videos, bookmark cards, linked words), in order, each with its title, the site's
  // icon and the page's picture: drawn on its row as one chip, or as a stack of circles when there are more (the owner,
  // 9 Dec: a video added to a task's notes showed nothing on its row; then "show the first four like this").
  // Found by the name each block and mark says of itself, then read where it stands: every object in the notes taken out
  // whole to ask it its name was two thirds of what a list of tasks costs main, after every tick (8.6 ms, 2.9 now).
  const LINK_SAYS = (what: string): string => `json_extract(tasks.notes, j.path || '.attrs.${what}')`
  const NOTE_LINKS = `case when json_valid(tasks.notes) then (select json_group_array(json_object('href', href, 'title', title, 'icon', icon, 'image', image)) from (
      select coalesce(${LINK_SAYS('href')}, ${LINK_SAYS('src')}) as href, ${LINK_SAYS('title')} as title, ${LINK_SAYS('icon')} as icon, ${LINK_SAYS('image')} as image
      from json_tree(tasks.notes) j where j.key = 'type' and j.atom in ('youtube', 'bookmark', 'link')
      and coalesce(${LINK_SAYS('href')}, ${LINK_SAYS('src')}) like 'http%' order by j.id limit 20)) end as noteLinks`
  const TASK = `id, number, title, status, due_at as dueAt, all_day as allDay, recurrence, origin_capture_id as captureId,
    created_at as createdAt, completed_at as completedAt, waiting_on as waitingOn, estimate, sort_order as sortOrder, repeat_until as repeatUntil,
    important, deadline_at as deadline, deadline_timed as deadlineTimed, blocker, reschedules, notify, priority, plan_for as planFor, snoozed_until as snoozedUntil, get_ready as getReady, rollovers, skips, held_at as heldAt, span_end as spanEnd, touched, goal_id as goal, checkpoint_id as checkpoint, step_in as stepIn, sites_through as sitesThrough,
    private, link, link_icon as linkIcon, link_title as linkTitle, project_id as projectId, task_group as taskGroup, task_section as taskSection, step_of as stepOf, blocked_by as blockedBy, (select b.title from tasks b where b.id = tasks.blocked_by) as blockedByTitle, (select b.status from tasks b where b.id = tasks.blocked_by) as blockedByStatus,
    (select case when p.private then null else p.title end from tasks p where p.id = tasks.step_of) as stepOfTitle,
    case when ${LIGHT} then 1 else 0 end as light,
    ${NOTE_LINKS}`
  // Light (item 286): a subtask with no day, priority or project of its own. It is listed only under its task; given
  // any of those it is a full one, filed where those put it.
  // Where an open task came from, for grouping by note: the capture it was
  // made from, or else the first thing linked to it.
  // Named in full: read inside a lookup of another task (`tasks f`), a bare column was that task's own.
  const FROM = `coalesce(tasks.origin_capture_id, (select item_id from task_links where task_id = tasks.id limit 1))`
  // Each day a task is left undone past its day is one carry over, counted once a day;
  // and one held by a fresh start comes back by itself when a day after the fresh
  // start comes that it is for, or must be ready by. Late ones wait until opened.
  // What was done before “Start fresh…” is the old book's: only its own project's page lists it (`withHidden`). The
  // Calendar still showed it on its day (22 Dec).
  // Only an open task is in Maybe: one ticked there is done like any other. Left out, "Done" never listed it (23 Dec).
  handle('tasks', (withHidden?: boolean) => (rollOver(db, dayKey()), db.prepare(`select ${TASK}, ${FROM} as fromId,
    coalesce((select case when private then 'Private note' else ${LABEL} end from captures where id = ${FROM}), (select title from nuggets where id = ${FROM}), (select f.title from tasks f where f.id = ${FROM})) as fromTitle,
    case when exists (select 1 from tasks f where f.id = ${FROM}) then 'task' end as fromType
    from tasks where (held_at is null or status = 'done') and not ${RESTING} and not ${LONE_STEP} and (? or snoozed_until is null or snoozed_until <= date('now', 'localtime') or status = 'dropped')
      and (? or status != 'done' or coalesce(completed_at, created_at) >= ?)
    order by status, case priority when 0 then 5 else priority end, coalesce(sort_order, 1e12), due_at is null, due_at, created_at`).all(settings().showSnoozed || withHidden === true ? 1 : 0, withHidden === true ? 1 : 0, freshSince(db))))
  // A fresh start: every open task on hold at once, nothing deleted; Undo takes back exactly that run.
  handle('tasks:fresh-start', () => {
    const at = now()
    // A light subtask goes with its task, never into Maybe on its own (as Start fresh moves them): held apart, Maybe
    // counted it with no row to draw under it (the owner, 18 Dec: "maybe says 3 but ... nothing shows").
    return write({ at, held: db.prepare(`update tasks set held_at = ? where status = 'open' and held_at is null and not ${LIGHT}`).run(at).changes })
  })
  handle('tasks:fresh-undo', (at: string) => write(db.prepare('update tasks set held_at = null where held_at = ?').run(String(at)).changes))
  // What a fresh start holds, for its own list in Later.
  handle('tasks:held', () => db.prepare(`select ${TASK} from tasks where held_at is not null and status = 'open' order by held_at desc, created_at`).all())
  // Which capture each task was made from, for a whole list in one read: one
  // task from one capture, one from several, or several from one. A capture in
  // the Bin has no family to show; a task there is said to be, so the notes it
  // was made from go out of sight with it.
  handle('tasks:sources', () => db.prepare(`select t.id as task, c.id as capture, t.status = 'dropped' as binned from tasks t join captures c on c.id = t.origin_capture_id
      where c.status != 'discarded'
    union select t.id, c.id, t.status = 'dropped' from task_links l join tasks t on t.id = l.task_id join captures c on c.id = l.item_id
      where c.status != 'discarded'`).all())
  // A task held by a fresh start comes back only when asked ("Bring it back"): opening it once brought it back, and the
  // list moved it, and itself, out from under the pointer (the user, 17 Nov: "it abruptly snaps me and the task back up").
  /** Off hold, back in the project Start fresh took it from, its project back in sight with it. Gives back when it was held, for Undo. */
  const offHold = (id: string): string | null => {
    const was = db.prepare('select held_at as at from tasks where id = ? and held_at is not null').get(id) as { at: string } | undefined
    if (!was) return null
    db.prepare('update tasks set held_at = null where id = ?').run(id)
    broughtBack('tasks', id)
    return was.at
  }
  handle('task:back', (id: string) => {
    const was = offHold(String(id))
    return was && write(was)
  })
  handle('task:hold', (id: string, at: string) => write(db.prepare("update tasks set held_at = ? where id = ? and status = 'open'").run(String(at), String(id)).changes))
  handle('task', (id: string) => {
    const row = db.prepare(`select ${TASK}, notes, pickup from tasks where id = ?`).get(id) as Record<string, unknown> | undefined
    if (!row) return null
    const done = db.prepare('select done_at as at, s.recap from task_done d left join sessions s on s.id = d.session_id where d.task_id = ? order by done_at desc').all(id)
    // What the task is about, linked from gems and articles: shown as a
    // checklist on it, and the material comes up first when you open it.
    const linked = db.prepare(`select n.id, n.tier, n.kind, n.title, n.private from task_links l join nuggets n on n.id = l.item_id where l.task_id = ?
      union all select c.id, 'capture', c.kind, label(c.title, c.body, c.named), c.private from task_links l join captures c on c.id = l.item_id where l.task_id = ?
      union all select t.id, 'task', 'task', t.title, t.private from tasks t where t.origin_capture_id = ? and t.status != 'dropped'`).all(id, id, id)
    return { ...row, notes: JSON.parse((row.notes as string) ?? 'null'), done, linked }
  })
  // A note hidden until a day, or back in sight (null).
  handle('capture:snooze', (id: string, day: string | null) => write(db.prepare('update captures set snoozed_until = ? where id = ?').run(day, id).changes > 0))
  // What is hidden until a later day, tasks and notes: counted for the box that shows them anyway, and kept off Home.
  // Nothing put away counts, as below: a task held in "From before" still counted as snoozed after Start fresh (18 Dec).
  handle('snoozed', () => (db.prepare(`select id from tasks where status = 'open' and held_at is null and snoozed_until > date('now', 'localtime')
    union all select id from captures where status != 'discarded' and archived_at is null and snoozed_until > date('now', 'localtime')`).all() as { id: string }[]).map((one) => one.id))
  // The same, with the day each comes back and its name: for the calendar and a day still to come. Nothing put away: a
  // task in Maybe (held) or an archived note, as Start fresh leaves the old book's, never says "Back:" on a day.
  handle('snoozed:back', () => db.prepare(`select 'task' as type, id, title, snoozed_until as day from tasks where status = 'open' and held_at is null and snoozed_until > date('now', 'localtime')
    union all select 'capture', id, case when private then 'Private note' else ${LABEL} end, snoozed_until from captures where status != 'discarded' and archived_at is null and snoozed_until > date('now', 'localtime')`).all())
  // `plain`: places in the words kept as plain text in the box ("today" kept as a word), never read as a date.
  handle('task:add', (text: string, origin?: string, today = false, plain?: { from: number; to: number }[]) => {
    const made = write(addTask(String(text), origin ?? null, today, (Array.isArray(plain) ? plain : []).filter((one) => Number.isInteger(one?.from) && Number.isInteger(one?.to)).map(({ from, to }) => ({ from, to }))))
    if (!made.existed) nameIfLong('task', made.id)
    return made
  })
  // Plan to study it: a task made from a gem or an article, linked to it, so the
  // reading has a when and the material is waiting when the task opens.
  // `plain`: where the note's own title sits in the words, read as words and never as a date.
  handle('study', (itemId: string, text: string, plain?: { from: number; to: number }) => {
    const task = addTask(text, null, false, plain && Number.isInteger(plain.from) && Number.isInteger(plain.to) ? [plain] : [])
    db.prepare('insert or ignore into task_links (task_id, item_id) values (?, ?)').run(task.id, itemId)
    return write(task)
  })
  const TASK_COLUMNS = { stepOf: 'step_of', title: 'title', allDay: 'all_day', recurrence: 'recurrence', waitingOn: 'waiting_on', estimate: 'estimate', sortOrder: 'sort_order', important: 'important', deadline: 'deadline_at', deadlineTimed: 'deadline_timed', blocker: 'blocker', blockedBy: 'blocked_by', reschedules: 'reschedules', notify: 'notify', priority: 'priority', plan: 'plan_for', until: 'repeat_until', snoozedUntil: 'snoozed_until', getReady: 'get_ready', rollovers: 'rollovers', skips: 'skips', spanEnd: 'span_end', touched: 'touched', goal: 'goal_id', checkpoint: 'checkpoint_id', stepIn: 'step_in', sitesThrough: 'sites_through' } as const
  /** What a move changed besides the task's own day, given back so its Undo can put it all back. */
  type Moved = { spanEnd?: string | null; kids?: { id: string; due: string | null }[] }
  /**
   * A task's first day moved (any way: the When menu, a drag, typed words, a picked day): a task over days keeps its
   * length, its last day moves as far as its first; and its subtasks dated on or before its old last day move the same
   * number of days, never to a day before its new first one (the owner, 8 Dec: "do we need clean way of understanding
   * what to do when a parent task is moved but subtasks have a different date?"). One set later on purpose stays.
   */
  const movedWith = (id: string, patch: { due?: string | null; spanEnd?: string | null; kids?: unknown }): Moved => {
    if (patch.due === undefined || patch.kids !== undefined) return {}
    const row = db.prepare('select due_at, span_end from tasks where id = ?').get(id) as { due_at: string | null; span_end: string | null } | undefined
    if (!row?.due_at) return {}
    const moved: Moved = {}
    // No day (or none before): nothing to keep the length of, nor subtasks to move along.
    if (!patch.due) return {}
    const first = dayjs(patch.due).startOf('day')
    const days = first.diff(dayjs(row.due_at).startOf('day'), 'day')
    if (!days) return moved
    if (row.span_end && patch.spanEnd === undefined) {
      db.prepare('update tasks set span_end = ? where id = ?').run(dayjs(row.span_end).add(days, 'day').format('YYYY-MM-DD'), id)
      moved.spanEnd = row.span_end
    }
    const lastDay = row.span_end ?? dayjs(row.due_at).format('YYYY-MM-DD')
    const kids: NonNullable<Moved['kids']> = []
    for (let parents = [id]; parents.length;) {
      const under = db.prepare(`select id, due_at from tasks where status = 'open' and step_of in (${parents.map(() => '?').join(',')})`).all(...parents) as { id: string; due_at: string | null }[]
      const moving: string[] = []
      for (const kid of under) {
        if (!kid.due_at || dayjs(kid.due_at).format('YYYY-MM-DD') > lastDay) continue
        moving.push(kid.id)
        const at = dayjs(kid.due_at).add(days, 'day')
        const to = at.isBefore(first) ? first.hour(dayjs(kid.due_at).hour()).minute(dayjs(kid.due_at).minute()) : at
        db.prepare('update tasks set due_at = ?, notified_at = null where id = ?').run(to.startOf('minute').toISOString(), kid.id)
        kids.push({ id: kid.id, due: kid.due_at })
      }
      parents = moving
    }
    if (kids.length) moved.kids = kids
    return moved
  }
  const saveTaskOne = (id: string, patch: { stepOf?: string | null; allDay?: number; title?: string; until?: string | null; notes?: unknown; notesBase?: unknown; due?: string | null; recurrence?: string | null; status?: string; waitingOn?: string | null; subtasks?: unknown; estimate?: number | null; sortOrder?: number | null; important?: number; deadline?: string | null; deadlineTimed?: number; blocker?: string | null; blockedBy?: string | null; reschedules?: number; notify?: string | null; priority?: number; plan?: string | null; notifiedAt?: string | null; completedAt?: string | null; snoozedUntil?: string | null; getReady?: number | null; rollovers?: number; skips?: number; spanEnd?: string | null; touched?: string | null; goal?: string | null; sitesThrough?: string | null; link?: string | null; linkTitle?: string | null; linkIcon?: string | null; kids?: { id: string; due: string | null }[] }) => {
    // What a move changes on its own (the reschedule count, whether it was told
    // about), given back so its undo can put both back exactly.
    const before = db.prepare('select reschedules, notified_at as notifiedAt from tasks where id = ?').get(id) as ({ reschedules: number; notifiedAt: string | null } & Moved) | undefined
    // Its first day moved: a task over days keeps its length, and its subtasks go with it (what changed is told back, for Undo).
    if (before) Object.assign(before, movedWith(id, patch))
    // An Undo gives the subtasks' days back exactly as they were.
    for (const kid of patch.kids ?? []) db.prepare('update tasks set due_at = ?, notified_at = null where id = ?').run(kid.due, kid.id)
    // A deadline moved by whole days keeps its time; one picked as a day has none.
    const clock = (iso: string | null | undefined): string => (iso ? new Date(iso).toTimeString().slice(0, 5) : '')
    if (patch.deadline !== undefined && patch.deadlineTimed === undefined) {
      const was = (db.prepare('select deadline_at from tasks where id = ?').get(id) as { deadline_at: string | null } | undefined)?.deadline_at
      if (clock(was) !== clock(patch.deadline)) db.prepare('update tasks set deadline_timed = 0 where id = ?').run(id)
    }
    // Renamed to a link, or words with one: the link is kept beside the name, as a task made so keeps it, and asked for its page's title.
    if (typeof patch.title === 'string') {
      const { text, href } = linkOut(patch.title)
      if (href) {
        patch = { ...patch, title: wordsLeft(text) || linkName(href) }
        db.prepare('update tasks set link = ?1, link_icon = case when link = ?1 then link_icon end, link_title = case when link = ?1 then link_title end, link_asked = case when link = ?1 then link_asked else 0 end where id = ?2').run(href, id)
      }
    }
    // The link itself changed (task-site.tsx: its chip's × takes it off, a link pasted on it replaces it, Undo puts it
    // back): a new page with no title or icon given is asked for them again (lib/haligtree.ts askTaskLinks).
    if (patch.link !== undefined) {
      const href = typeof patch.link === 'string' && URL.canParse(patch.link) ? patch.link : null
      const known = !!href && (patch.linkTitle !== undefined || patch.linkIcon !== undefined)
      db.prepare('update tasks set link = ?, link_title = ?, link_icon = ?, link_asked = ? where id = ?').run(href, known ? (patch.linkTitle ?? null) : null, known ? (patch.linkIcon ?? null) : null, known || !href ? 1 : 0, id)
    }
    // A title past the limit is cut to fit; the words in full go to its notes when it has none.
    if (typeof patch.title === 'string') {
      const fitted = fittedTitle(patch.title)
      if (fitted) {
        if (patch.notes === undefined && !(db.prepare('select notes from tasks where id = ?').get(id) as { notes: string | null } | undefined)?.notes)
          patch = { ...patch, notes: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: patch.title.trim() }] }] } }
        patch = { ...patch, title: fitted }
      }
    }
    // A day given to a task that had none, with no time said, is all day: it was
    // saved at a made-up 09:00 and drawn and alerted at that hour.
    if (patch.due && patch.allDay === undefined && !(db.prepare('select due_at from tasks where id = ?').get(id) as { due_at: string | null } | undefined)?.due_at) patch = { ...patch, allDay: 1 }
    const deadlineWas = patch.deadline !== undefined ? (db.prepare('select deadline_at from tasks where id = ?').get(id) as { deadline_at: string | null } | undefined)?.deadline_at : undefined
    // A subtask put in the Bin keeps its task, its place among the others and its kind (light: under a task with no day),
    // so every Undo and the Bin's "Restore" put it back under that task where it stood. It was
    // let go of its task here, unrecorded, and came back from Undo a loose task (the owner, 12 Dec: "the task came back but
    // as its own task...?").
    // Into the Bin, how it stood is noted (ticked, and when) for every way back; a status set outright on the way out
    // is the person's own, and the note goes (before-bin.ts). Every Undo of a move to the Bin goes by bin:restore.
    if (patch.status === 'dropped') noteBeforeBin(db, 'task', id)
    else if (patch.status) {
      if (patch.stepOf === undefined) freeOrphan(db, id)
      forgetBeforeBin(db, 'task', id)
    }
    // Renamed: the people and sources it names now are linked, the ones it no longer names let go (task-people.ts).
    const nameWas = typeof patch.title === 'string' ? (db.prepare('select title from tasks where id = ?').get(id) as { title: string } | undefined)?.title : undefined
    if (typeof patch.title === 'string' && nameWas !== undefined && nameWas !== patch.title) {
      void linkTaskPeople(id, patch.title, [], nameWas)
      sessionsRenamed(db, id, nameWas, patch.title)
    }
    // Made a step on another goal: from now (a digest's "steps added"); taken off, no time.
    if (patch.goal !== undefined && (db.prepare('select goal_id from tasks where id = ?').get(id) as { goal_id: string | null } | undefined)?.goal_id !== patch.goal)
      db.prepare('update tasks set goal_linked_at = ? where id = ?').run(patch.goal ? now() : null, id)
    // Its repeat changed: a practice of a goal keeps what it was for the weeks gone by (goal-plan.ts).
    const rule = patch.recurrence !== undefined && ruleKept(db, id)
    for (const [key, column] of Object.entries(TASK_COLUMNS))
      if (patch[key as keyof typeof patch] !== undefined) db.prepare(`update tasks set ${column} = ? where id = ?`).run(patch[key as keyof typeof patch] as string | number | null, id)
    // Important and priority are one thing said two ways: Urgent and High are
    // important, and marking important is High unless it is Urgent already.
    if (rule) rule()
    if (patch.priority !== undefined) db.prepare('update tasks set important = ? where id = ?').run([1, 2].includes(patch.priority) ? 1 : 0, id)
    else if (patch.important !== undefined)
      db.prepare('update tasks set priority = case when ? then (case when priority in (1, 2) then priority else 2 end) else (case when priority in (1, 2) then 0 else priority end) end where id = ?').run(patch.important ? 1 : 0, id)
    // A day and a vaguer when do not sit together: the newer one wins.
    if (patch.plan) db.prepare('update tasks set due_at = null where id = ?').run(id)
    // Given a day or a list while a fresh start holds it: you chose it again, so it is back.
    if (patch.due || (patch.plan && patch.plan !== 'someday')) offHold(id)
    if (patch.due) db.prepare('update tasks set plan_for = null where id = ?').run(id)
    // Back from hiding and then given a day or a list: the day it came back is done with.
    if ((patch.due || patch.plan) && patch.snoozedUntil === undefined) db.prepare("update tasks set snoozed_until = null where id = ? and snoozed_until <= date('now', 'localtime')").run(id)
    // Waiting on someone needs a day to chase them, or it becomes a second
    // rot pool: three days out, if it has no date of its own.
    if (patch.waitingOn) db.prepare('update tasks set due_at = ?, all_day = 1 where id = ? and due_at is null').run(dayjs().add(3, 'day').hour(9).startOf('hour').toISOString(), id)
    // Steps given (a pasted list's indented lines, a sorted-out list): added under it as light subtasks.
    if (patch.subtasks !== undefined) lightKids(id, patch.subtasks)
    // Its description only over the words it was made from (saved-words.ts): never over words written since.
    if (patch.notes !== undefined) saveWords(db, PLACES.tasks, id, { body: patch.notes, base: patch.notesBase }, (text) => void db.prepare('update tasks set notes = ? where id = ?').run(text, id))
    if (patch.due !== undefined) {
      // Pushed later is a reschedule, counted: after three the task asks to be
      // made smaller or dropped. A new time is also a new moment to be told about.
      const was = (db.prepare('select due_at from tasks where id = ?').get(id) as { due_at: string | null }).due_at
      // An undo says the count itself; it is not one more reschedule.
      const later = patch.reschedules === undefined && was && patch.due && patch.due > was ? 1 : 0
      // A series moved by hand begins again from its new day; an undo of that
      // move (it says the count itself) puts back the day it was anchored to.
      if (patch.reschedules === undefined) db.prepare('update tasks set due_at = ?, notified_at = null, reschedules = reschedules + ?, repeat_day_was = repeat_day, repeat_day = null where id = ?').run(patch.due, later, id)
      else db.prepare('update tasks set due_at = ?, notified_at = null, repeat_day = coalesce(repeat_day_was, repeat_day), repeat_day_was = null where id = ?').run(patch.due, id)
    }
    // A new due-by date is a new moment to be told about, as a new day is.
    if (patch.deadline !== undefined && patch.deadline !== deadlineWas) db.prepare('update tasks set notified_at = null where id = ?').run(id)
    // An undo back to done says when it was done, so it keeps its place among the day's done lines.
    if (patch.status !== undefined) setStatus(db, id, patch.status, patch.completedAt)
    if (patch.notifiedAt !== undefined) db.prepare('update tasks set notified_at = ? where id = ?').run(patch.notifiedAt, id)
    // A new name that links a person tells of that itself (sources.ts linkTaskPeople).
    return write(before ?? true, undefined, true)
  }
  handle('task:save', saveTaskOne)
  // A task's description, from its editor (lib/same-words.ts): written only over the words it was made from, else
  // answered with what is there now (saved-words.ts), as a note's editor is.
  handle('task:words', (id: string, patch: SavedWords) =>
    write(saveWords(db, PLACES.tasks, String(id), patch, (text) => void db.prepare('update tasks set notes = ? where id = ?').run(text, String(id))), undefined))
  // One subtask written under a task (its page's Subtasks, Today's "Add a step"): its id, for the Undo. `plain`: the words
  // you kept as words, never read as a day.
  handle('task:light', (parent: string, text: string, plain?: { from: number; to: number }[]) => write(lightKids(String(parent), [{ text: String(text), done: false, plain }])[0] ?? null))
  // Tasks named by a link whose page has not been asked yet (lib/task-links.ts asks, with the app's link preview).
  handle('task:links:waiting', () => db.prepare("select id, link as href from tasks where link is not null and link_asked = 0 and status != 'dropped'").all())
  // A link's page answered: its icon kept, and its title the task's name while the name is still the site and path, never over your own words.
  handle('task:link:fill', (id: string, href: string, title: string, icon: string) => {
    const row = db.prepare('select title, link from tasks where id = ?').get(String(id)) as { title: string; link: string | null } | undefined
    if (!row || row.link !== href) return false
    const named = typeof title === 'string' && title.trim() && title.trim() !== href && row.title === linkName(href) ? (fittedTitle(title.trim()) ?? title.trim()) : row.title
    if (named !== row.title) sessionsRenamed(db, String(id), row.title, named)
    db.prepare('update tasks set title = ?, link_icon = ?, link_title = ?, link_asked = 1 where id = ?').run(named, typeof icon === 'string' && icon ? icon : null, typeof title === 'string' && title.trim() && title.trim() !== href ? title.trim() : null, String(id))
    return write(true)
  })
  // Many tasks saved at once (a list put in order, a day's tasks moved on, and their Undos): one write for the
  // lot and one change told to the windows, not one per task.
  ipcMain.handle('haligtree:task:save-many', (event, saves: { id: string; patch: Parameters<typeof saveTaskOne>[1] }[]) => {
    quiet++
    let results: unknown[]
    try {
      results = atomically(() => saves.map((one) => saveTaskOne(one.id, one.patch)))
    } finally {
      quiet--
    }
    changed(undefined, true)
    if (watches('task:save') && saves.length) celebrateAfter('task:save', event.sender, [saves.at(-1)!.id, saves.at(-1)!.patch], results.at(-1))
    return results
  })
  // Many done at once (picked rows, a task with its subtasks), and their Undo: one write and one change told for the lot.
  const many = <T>(run: () => T): T => {
    quiet++
    try {
      return atomically(run)
    } finally {
      quiet--
      write(null, undefined, true)
    }
  }
  // Done. A routine moves to its next date instead: from the due date when the
  // calendar matters, from today when only the gap does ("every!"), and never
  // onto a day already gone, so a missed week does not stack up.
  // A session can close it, and the row says which: its recap is the
  // completion note. A routine closes many times, so it is a row, not a field.
  // It gives back what it was, so a routine ticked by mistake can be put back.
  // Skipped, a routine moves on to its next date the same way, with nothing
  // counted as done; its skips in a row go up by one, and a tick clears them.
  // Its subtasks still to do are done with it, here, so every list, window and notice that finishes a task does the same
  // and its one Undo opens them all again. A routine that comes back leaves its own open for next time.
  type Finished = { dueAt: string | null; doneAt: string; notifiedAt: string | null; deadlineAt?: string | null; skips?: number; kids?: { id: string; was: Finished }[]; again?: { id: string; at: string | null }[] }
  // `moment`: a subtask closed with its task closes at its task's own moment, which is how opening the task again knows it (task-done.ts).
  const finish = (id: string, session: string | null = null, skip = false, moment?: string): Finished => {
    const task = db.prepare('select status, completed_at, due_at, deadline_at, recurrence, repeat_until, repeat_day, notified_at, skips from tasks where id = ?').get(id) as { status: string; completed_at: string | null; due_at: string | null; deadline_at: string | null; recurrence: string | null; repeat_until: string | null; repeat_day: number | null; notified_at: string | null; skips: number }
    // A task and its subtask ticked together: the subtask was done with its task, and is counted that once.
    const already = task.status === 'done' && !session
    const doneAt = (already && task.completed_at) || moment || now()
    const was: Finished = { dueAt: task.due_at, doneAt, notifiedAt: task.notified_at, deadlineAt: task.deadline_at, skips: task.skips }
    if (already) return was
    if (skip && !task.recurrence) return was
    if (!skip) db.prepare('insert into task_done (task_id, done_at, session_id) values (?, ?, ?)').run(id, doneAt, session)
    db.prepare('update tasks set skips = ? where id = ?').run(skip ? task.skips + 1 : 0, id)
    const close = (): Finished => many(() => {
      db.prepare("update tasks set status = 'done', completed_at = ? where id = ?").run(doneAt, id)
      const kids = (db.prepare("select id from tasks where step_of = ? and status = 'open'").all(id) as { id: string }[]).map((kid) => ({ id: kid.id, was: finish(kid.id, null, false, doneAt) }))
      return kids.length ? { ...was, kids } : was
    })
    if (!task.recurrence) return close()
    const fromToday = task.recurrence.includes('!') || !task.due_at
    // Counted from today, but at the time of day it had: "every! 3 days" at
    // 9 stays at 9, rather than taking the minute it was ticked.
    const at = dayjs(task.due_at ?? undefined)
    const base = fromToday && task.due_at ? dayjs().hour(at.hour()).minute(at.minute()).startOf('minute').toDate() : new Date()
    // The day it began on, so the 31st is the 31st again after a short month.
    const day = task.repeat_day ?? (task.due_at ? dayjs(task.due_at).date() : undefined)
    if (day && task.repeat_day === null) db.prepare('update tasks set repeat_day = ? where id = ?').run(day, id)
    let next = advance(fromToday ? base : new Date(task.due_at!), task.recurrence, day)
    // A rule that cannot move the date on is no series: done, rather than a loop that never ends.
    if (next.getTime() <= (fromToday ? base : new Date(task.due_at!)).getTime()) return close()
    while (next.getTime() < Date.now()) next = advance(next, task.recurrence, day)
    // A coming week of its goal's plan that is different says its own days, at the same time of day.
    const other = sessionAfter(db, id, dayKey())
    if (other) next = noon(other).hour(next.getHours()).minute(next.getMinutes()).startOf('minute').toDate()
    // Past its end, the series is over: this one was the last.
    if (task.repeat_until && next.toISOString() > task.repeat_until) return close()
    // A deadline moves with the date it belongs to, the same distance on.
    const deadline = task.deadline_at && task.due_at ? new Date(new Date(task.deadline_at).getTime() + next.getTime() - new Date(task.due_at).getTime()).toISOString() : task.deadline_at
    // Its subtasks ticked this time are to do again the next: left ticked, a weekly list came back with everything done.
    return many(() => {
      const again = db.prepare("select id, completed_at as at from tasks where step_of = ? and status = 'done'").all(id) as { id: string; at: string | null }[]
      db.prepare("update tasks set status = 'open', completed_at = null where step_of = ? and status = 'done'").run(id)
      db.prepare('update tasks set due_at = ?, deadline_at = ?, notified_at = null where id = ?').run(next.toISOString(), deadline, id)
      return again.length ? { ...was, again } : was
    })
  }
  // A meeting's action items still open (not ticked, not yet a task: a task shows as one already), for Today and the
  // week: the newest meetings first, since the day asked.
  handle('meeting:open-items', (since: string) => {
    const rows = db.prepare(`select id, ${LABEL} as title, captured_at as at, body, private from captures where status != 'discarded' and captured_at >= ? and body like '%"type":"meeting"%' order by captured_at desc limit 40`).all(String(since)) as { id: string; title: string; at: string; body: string; private: number }[]
    return rows.flatMap((row) => {
      try {
        const meeting = (JSON.parse(row.body).content ?? []).find((one: { type?: string }) => one?.type === 'meeting')
        const names = (meeting?.attrs?.names ?? {}) as Record<string, string>
        return ((meeting?.attrs?.actions ?? []) as { id: string; text: string; owner: string; date: string | null; at: number; done: boolean; task: string | null }[])
          .filter((one) => !one.done && !one.task)
          .map((one) => ({ note: row.id, meeting: row.title, held: row.at, id: one.id, text: one.text, owner: voiceName(one.owner, names), date: one.date, at: one.at, private: !!row.private }))
      } catch {
        return []
      }
    })
  })
  handle('task:done', (id: string) => finish(id))
  handle('task:skip', (id: string) => finish(id, null, true))
  // Done by mistake: open again, on the date it had, and that time it was
  // done no longer counted. The same for a one-off and a routine.
  const undoneOne = (id: string, was: Finished): true => many(() => {
    for (const kid of was.kids ?? []) undoneOne(kid.id, kid.was)
    for (const kid of was.again ?? []) db.prepare("update tasks set status = 'done', completed_at = ? where id = ?").run(kid.at, kid.id)
    if (typeof was.skips === 'number') db.prepare('update tasks set skips = ? where id = ?').run(was.skips, id)
    db.prepare('delete from task_done where task_id = ? and done_at = ?').run(id, was.doneAt)
    db.prepare("update tasks set status = 'open', completed_at = null, due_at = ?, notified_at = ? where id = ?").run(was.dueAt, was.notifiedAt, id)
    if (was.deadlineAt !== undefined) db.prepare('update tasks set deadline_at = ? where id = ?').run(was.deadlineAt, id)
    return true
  })
  handle('task:undone', undoneOne)
  handle('task:done-many', (ids: string[]) => many(() => ids.map((id) => finish(id))))
  handle('task:undone-many', (list: { id: string; was: Finished }[]) => many(() => list.map((one) => undoneOne(one.id, one.was))))
  // A task made by mistake, from wherever it was made: a new one goes with
  // its links; one it joined loses only the links this added. What was
  // resolved to make it is open again.
  handle('task:unmake', (id: string, existed: boolean, links: string[], reopen: string[]) => {
    if (existed) for (const item of links) db.prepare('delete from task_links where task_id = ? and item_id = ?').run(id, item)
    else for (const table of ['tasks where id', 'task_links where task_id', 'task_done where task_id']) db.prepare(`delete from ${table} = ?`).run(id)
    // Only what is still resolved: one taken elsewhere since keeps that.
    for (const capture of reopen) db.prepare(BACK_AS_NOTE).run(capture)
    return write(true)
  })
  // The note a task is made from, set or changed from its line (a note picked
  // with @ in it), or taken off with null. Gives back the one it had, for Undo.
  handle('task:source', (id: string, itemId: string | null) => {
    const was = (db.prepare('select origin_capture_id as origin from tasks where id = ?').get(id) as { origin: string | null } | undefined)?.origin ?? null
    db.prepare('update tasks set origin_capture_id = ? where id = ?').run(typeof itemId === 'string' && itemId ? itemId : null, id)
    return write(was)
  })
  // Tasks turned back into notes: the note each came from is back in the
  // Inbox, or a new note holds its words when it was never one. The task goes
  // to the Bin, its done days and focus sessions still its own, and the Undo
  // puts every row back as it was.
  type Kept = { task: Record<string, unknown>; links: Record<string, unknown>[]; done: Record<string, unknown>[]; reopened: string[]; made: string | null }
  handle('task:to-note', (ids: string[]) => {
    const kept: Kept[] = []
    atomically(() => { for (const id of ids) {
      const task = db.prepare('select * from tasks where id = ?').get(id) as Record<string, unknown> | undefined
      if (!task) continue
      const links = db.prepare('select * from task_links where task_id = ?').all(id) as Record<string, unknown>[]
      const done = db.prepare('select * from task_done where task_id = ?').all(id) as Record<string, unknown>[]
      const from = [...new Set([task.origin_capture_id, ...links.map((one) => one.item_id)].filter((one): one is string => typeof one === 'string'))]
      const reopened = from.filter((capture) => db.prepare(BACK_AS_NOTE).run(capture).changes > 0)
      let made: string | null = null
      if (!reopened.length && !from.some((capture) => db.prepare("select 1 from captures where id = ? and status = 'open'").get(capture))) {
        made = randomUUID()
        const title = String(task.title)
        const body = { type: 'doc', content: [{ type: 'paragraph', content: title ? [{ type: 'text', text: title }] : [] }] }
        db.prepare("insert into captures (id, number, title, kind, body, captured_at, source, private) values (?, (select coalesce(max(number), 0) + 1 from captures), ?, 'note', ?, ?, '', 0)")
          .run(made, title, JSON.stringify(body), now())
      }
      noteBeforeBin(db, 'task', id)
      db.prepare("update tasks set status = 'dropped', completed_at = ? where id = ?").run(now(), id)
      kept.push({ task, links, done, reopened, made })
    } })
    return write(kept)
  })
  // A done task's notes kept as a note of their own (item 48), named after the task, in its project's folder when that
  // project has one, saying which task it is from; the task keeps a link to it. Null when its notes hold no real writing,
  // or it already has such a note. The task itself is left as it is: its notes, sessions and focus time stay.
  handle('task:keep-notes', (id: string) => {
    const task = db.prepare('select title, notes, project_id as project from tasks where id = ?').get(id) as { title: string; notes: string | null; project: string | null } | undefined
    if (!task || !realNotes(task.notes)) return write(null)
    // Kept once: a note of the task's own name already linked to it is the one made before.
    if (db.prepare('select 1 from task_links l join captures c on c.id = l.item_id where l.task_id = ? and c.named = 1 and c.title = ?').get(id, task.title.replace(/\s+/g, ' ').trim() || 'Task notes')) return write(null)
    const doc = JSON.parse(String(task.notes)) as { type: string; content?: unknown[] }
    const title = task.title.replace(/\s+/g, ' ').trim() || 'Task notes'
    const body = { ...doc, content: [...(doc.content ?? []), { type: 'paragraph', content: [{ type: 'text', text: `Written in the task “${title}”, once it was done.`, marks: [{ type: 'italic' }] }] }] }
    const note = keepTaskNotes(title, body)
    db.prepare('insert or ignore into task_links (task_id, item_id) values (?, ?)').run(id, note)
    const folder = task.project ? (db.prepare('select linked_folder as folder from note_groups where id = ?').get(task.project) as { folder: string | null } | undefined)?.folder ?? null : null
    if (folder) fileThings([{ type: 'capture', id: note }], folder)
    return write({ id: note, folder })
  })
  handle('task:keep-notes:undo', (id: string, note: string) => {
    atomically(() => {
      db.prepare("delete from task_links where task_id = ? and item_id = ?").run(id, note)
      db.prepare('delete from captures where id = ?').run(note)
    })
    return write(true)
  })
  handle('task:to-note:undo', (kept: Kept[]) => {
    const put = (table: string, row: Record<string, unknown>): void => {
      const keys = Object.keys(row)
      db.prepare(`insert or replace into ${table} (${keys.join(', ')}) values (${keys.map(() => '?').join(', ')})`).run(...(keys.map((key) => row[key]) as never[]))
    }
    atomically(() => { for (const one of kept) {
      put('tasks', one.task)
      for (const link of one.links) put('task_links', link)
      for (const done of one.done) put('task_done', done)
      for (const capture of one.reopened) db.prepare("update captures set status = 'resolved' where id = ? and status = 'open'").run(capture)
      if (one.made) db.prepare('delete from captures where id = ?').run(one.made)
    } })
    return write(true)
  })
  // What a review setting costs, while it is being moved: the next 30 days of
  // your own cards run through the scheduler (review-cost.ts) at this
  // retention and this many new cards a day, in reviews and minutes a day, and
  // the reviews at 90% beside it so a change can say "2.1x the reviews of 90%".
  handle('review:cost', (newPerDay: number, retention: number) => {
    const rows = db.prepare(`select state from nuggets where coalesce(prompt, '') != '' and suspended = 0 and archived_at is null and superseded_by is null and binned_at is null`).all() as { state: string | null }[]
    // A card never reviewed (no state, or one still New) waits for a new-card slot; the rest are scheduled already.
    const cards = rows.map((row) => cardOf(row.state)).filter((card) => card.state !== 0)
    const deck = { cards, unseen: rows.length - cards.length, weights: weights(), now: Date.now() }
    const rate = Math.min(0.99, Math.max(0.7, Number(retention) || 0.9))
    const reviews = reviewsADay(deck, rate, Number(newPerDay) || 0)
    const usual = rate === 0.9 ? reviews : reviewsADay(deck, 0.9, Number(newPerDay) || 0)
    const ms = (db.prepare('select avg(min(ms, 60000)) as ms from (select ms from review_log where ms is not null order by reviewed_at desc limit 200)').get() as { ms: number | null }).ms
    // The month's reviews whole, and the minutes a day unrounded up: a few cards due over a month read "About 1 minute a
    // day, 0 reviews" (a day's share rounded down, its minutes up to one) while cards were due that day.
    const each = ms && ms > 3000 && ms < 300000 ? ms : 30000
    return { reviews: Math.round(reviews), month: Math.round(reviews * 30), minutes: Math.round((reviews * each) / 60000), usual: Math.round(usual) }
  })
  // How many reviews fall on each of the days ahead, today with what is
  // late, so a week of tasks can be planned around the reviewing.
  handle('review:load', (days: number) => {
    const load = Array<number>(days).fill(0)
    const rows = db.prepare(`select due_at from nuggets where coalesce(prompt, '') != '' and suspended = 0 and archived_at is null and superseded_by is null and (due_at is null or due_at < ?)`)
      .all(new Date(startOfDay(days)).toISOString()) as { due_at: string | null }[]
    // Counted in calendar days, so a clock change never moves one.
    for (const { due_at } of rows) load[Math.max(0, daysFromToday(due_at ?? 0))] += 1
    // Today is what a session would really ask, with the daily limits, not
    // every card never seen.
    if (days > 0) load[0] = reviewCount()
    return load
  })

  // --- tags, worked out from the words every time so they cannot go stale: read on the reading thread
  // (book-tags.ts), which reads every note's words for them. The book's stamp goes with each ask.
  handle('tags', () => askReader('tags', [bookStamp()]))
  // Each tag whose answers are read aloud, and in what language.
  handle('tag:speak', () => Object.fromEntries((db.prepare('select tag, speak from tag_meta where speak is not null').all() as { tag: string; speak: string }[]).map((row) => [row.tag, row.speak])))
  // How each tag's typed answers are checked, and the tags with their own new cards a day.
  handle('tag:study', () => {
    const rows = db.prepare('select tag, typed, new_per_day as newPerDay, retention, sides, timer, place from tag_meta where typed is not null or new_per_day is not null or retention is not null or sides is not null or timer is not null or place is not null').all() as { tag: string; typed: string | null; newPerDay: number | null; retention: number | null; sides: string | null; timer: number | null; place: number | null }[]
    return {
      sides: Object.fromEntries(rows.filter((row) => row.sides).map((row) => [row.tag, row.sides!.split('|') as [string, string]])) as Record<string, [string, string]>,
      timer: Object.fromEntries(rows.filter((row) => row.timer !== null).map((row) => [row.tag, row.timer])) as Record<string, number>,
      place: Object.fromEntries(rows.filter((row) => row.place !== null).map((row) => [row.tag, row.place])) as Record<string, number>,
      retention: Object.fromEntries(rows.filter((row) => row.retention !== null).map((row) => [row.tag, row.retention])) as Record<string, number>,
      typed: Object.fromEntries(rows.filter((row) => row.typed).map((row) => [row.tag, row.typed])) as Record<string, 'exact' | 'meaning'>,
      newPerDay: Object.fromEntries(rows.filter((row) => row.newPerDay !== null).map((row) => [row.tag, row.newPerDay])) as Record<string, number>
    }
  })
  // The decks made by hand in Review, held or not by cards yet.
  // Decks in the order dragged to: each top deck's place, the first 0.
  handle('decks:order', (tags: string[]) => {
    db.exec('begin')
    tags.forEach((tag, at) => {
      db.prepare('insert or ignore into tag_meta (tag) values (?)').run(tag)
      db.prepare('update tag_meta set place = ? where tag = ?').run(at, tag)
    })
    db.exec('commit')
    return write(true)
  })
  // One deck (and the decks inside it) as an Anki package, saved where you pick: its cards as new
  // Basic notes, sides named as the deck names them, pictures packed in. Cards from a picture stay
  // behind (Anki keeps its picture covers another way) and the result says how many.
  handle('decks:apkg', async (tag: string, name: string) => {
    const sides = ((db.prepare('select sides from tag_meta where tag = ?').get(tag) as { sides: string | null } | undefined)?.sides?.split('|') ?? ['Front', 'Back']) as [string, string]
    const rows = (db.prepare(`select prompt, title, body, fields from nuggets where coalesce(prompt, '') != '' and archived_at is null and binned_at is null and superseded_by is null and deck is null`).all() as { prompt: string; title: string | null; body: string | null; fields: string | null }[])
      .map((row) => ({ ...row, answer: cardWords(row.body ?? 'null') }))
      .map((row) => ({ ...row, tags: tagsBeside(tagsIn(`${row.title ?? ''} ${row.prompt} ${row.answer}`), row.fields) }))
      .filter((row) => row.tags.some((one) => one === tag || one.startsWith(`${tag}-`)))
    const pictureOnly = rows.filter((row) => /"occlusion"/.test(row.fields ?? '')).length
    const PICTURE = /!\[[^\]]*\]\(((?:haligtree|mindflow):\/\/assets\/([^)\s]+))\)/g
    const html = (words: string, pictures: { name: string; file: string }[]): string =>
      asHtml(words.replace(/(^|\s)#[\p{L}\p{N}_-]+/gu, '').trim()).replace(PICTURE, (_all, _src: string, file: string) => {
        const named = basename(file)
        const path = join(assetsDir(), named)
        if (!existsSync(path)) return ''
        pictures.push({ name: named, file: path })
        return `<img src="${named}">`
      })
    const cards = rows.filter((row) => !/"occlusion"/.test(row.fields ?? '')).map((row) => {
      const pictures: { name: string; file: string }[] = []
      return { front: html(row.prompt, pictures), back: html(row.answer, pictures), tags: row.tags, pictures }
    })
    if (!cards.length) return { saved: false, cards: 0, pictureOnly }
    const { canceled, filePath } = await dialog.showSaveDialog({ defaultPath: `${name.replace(/[/\\:]+/g, ' ').trim() || tag}.apkg`, filters: [{ name: 'Anki deck', extensions: ['apkg'] }] })
    if (canceled || !filePath) return { saved: false, cards: cards.length, pictureOnly }
    await writeFile(filePath, await deckPackage(name, sides, cards))
    return { saved: true, cards: cards.length, pictureOnly, file: basename(filePath) }
  })
  handle('decks:made', () => (db.prepare('select tag from tag_meta where deck = 1 order by tag').all() as { tag: string }[]).map((row) => row.tag))
  handle('tag:meta', () => db.prepare('select tag, color, action, home_hidden as homeHidden from tag_meta').all())
  handle('tag:set', (tag: string, patch: { deck?: boolean; homeHidden?: boolean; color?: string | null; action?: boolean; aliasOf?: string | null; examAt?: string | null; priority?: 'maintaining' | 'paused' | null; lands?: string | null; speak?: string | null; typed?: string | null; newPerDay?: number | null; retention?: number | null; sides?: [string, string] | null; timer?: number | null; art?: string | null }) => {
    db.prepare('insert or ignore into tag_meta (tag) values (?)').run(tag)
    if (patch.art !== undefined) db.prepare('update tag_meta set art = ? where tag = ?').run(artOf(patch.art), tag)
    if (patch.sides !== undefined) db.prepare('update tag_meta set sides = ? where tag = ?').run(patch.sides && patch.sides[0].trim() && patch.sides[1].trim() ? `${patch.sides[0].trim().slice(0, 30)}|${patch.sides[1].trim().slice(0, 30)}` : null, tag)
    if (patch.timer !== undefined) db.prepare('update tag_meta set timer = ? where tag = ?').run(Number.isInteger(patch.timer) && patch.timer! >= 3 && patch.timer! <= 600 ? patch.timer : null, tag)
    if (patch.retention !== undefined) db.prepare('update tag_meta set retention = ? where tag = ?').run(typeof patch.retention === 'number' && patch.retention >= 0.7 && patch.retention <= 0.99 ? patch.retention : null, tag)
    if (patch.typed !== undefined) db.prepare('update tag_meta set typed = ? where tag = ?').run(['exact', 'meaning'].includes(patch.typed ?? '') ? patch.typed : null, tag)
    if (patch.deck !== undefined) db.prepare('update tag_meta set deck = ? where tag = ?').run(patch.deck ? 1 : 0, tag)
    if (patch.newPerDay !== undefined) db.prepare('update tag_meta set new_per_day = ? where tag = ?').run(Number.isInteger(patch.newPerDay) && patch.newPerDay! >= 0 ? patch.newPerDay : null, tag)
    if (patch.speak !== undefined) db.prepare('update tag_meta set speak = ? where tag = ?').run(/^[a-z]{2,3}(-[A-Z]{2})?$/.test(patch.speak ?? '') ? patch.speak : null, tag)
    if (patch.lands !== undefined) db.prepare('update tag_meta set lands = ? where tag = ?').run(/^\d{1,3}$/.test(patch.lands ?? '') ? patch.lands : null, tag)
    if (patch.priority !== undefined) db.prepare('update tag_meta set priority = ? where tag = ?').run(['maintaining', 'paused'].includes(patch.priority ?? '') ? patch.priority : null, tag)
    if (patch.examAt !== undefined) db.prepare('update tag_meta set exam_at = ? where tag = ?').run(patch.examAt, tag)
    if (patch.color !== undefined) db.prepare('update tag_meta set color = ? where tag = ?').run(patch.color, tag)
    if (patch.homeHidden !== undefined) db.prepare('update tag_meta set home_hidden = ? where tag = ?').run(patch.homeHidden ? 1 : 0, tag)
    if (patch.action !== undefined) db.prepare('update tag_meta set action = ? where tag = ?').run(patch.action ? 1 : 0, tag)
    if (patch.aliasOf !== undefined) {
      db.prepare('insert or ignore into tag_meta (tag) values (?)').run(tag)
      db.prepare('update tag_meta set alias_of = ? where tag = ?').run(patch.aliasOf?.replace(/^#/, '').toLowerCase() || null, tag)
    }
    return write(true)
  })
  handle('tag', (tag: string) => askReader('tag', [bookStamp(), tag]))
  // A tag as something to read: the whole of everything carrying it, newest first, each with its other tags.
  handle('tag:read', (tag: string) => askReader('tag:read', [bookStamp(), tag]))
  // What the week by hour, Gems' ring and the Year page's ring are drawn from (book-charts.ts), read on the reading thread too.
  handle('charts:week', (span: Days, prior: Days) => askReader('charts:week', [span, prior]))
  handle('charts:kept', () => askReader('charts:kept', [bookStamp()]))
  handle('charts:words', (id: string, span: KeptSpan, many: number) => askReader('charts:words', [bookStamp(), id, span, many]))
  // Rename everywhere at once; renaming onto a tag that exists is a merge. The
  // words themselves change, since the words are where tags live.
  // What the last rename changed, word for word, so its Undo puts back
  // exactly that, a merge included.
  let lastRename: { from: string; rows: { table: string; text: string; id: string; was: string }[]; meta: { from: string; to: string } | null; aliases: string[] } | null = null
  handle('tag:rename', (from: string, to: string) => {
    const clean = to.trim().replace(/^#/, '').toLowerCase()
    if (!isTagWord(clean) || clean === from) return null
    // After a line break kept in a card's JSON body ("…\n\n#kiln") too, as Paste cards and Make a card write the deck.
    const pattern = tagWritten(from, '(^|\\s|"|\\\\n)')
    const rows: { table: string; text: string; id: string; was: string }[] = []
    for (const [table, text] of [['captures', 'body'], ['nuggets', 'body'], ['tasks', 'notes'], ['captures', 'title'], ['nuggets', 'title'], ['tasks', 'title']]) {
      for (const row of db.prepare(`select id, ${text} as v from ${table} where ${text} like ?`).all(`%#${from}%`) as { id: string; v: string }[]) {
        const next = row.v.replace(pattern, `$1#${clean}`)
        if (next === row.v) continue
        rows.push({ table, text, id: row.id, was: row.v })
        db.prepare(`update ${table} set ${text} = ? where id = ?`).run(next, row.id)
      }
    }
    // Kept in a note's Properties too: renamed there, once each.
    for (const table of ['captures', 'nuggets']) {
      for (const row of db.prepare(`select id, fields as v from ${table} where fields like ?`).all(`%${from}%`) as { id: string; v: string }[]) {
        const had = tagsKept(row.v)
        if (!had.includes(from)) continue
        const own = JSON.parse(row.v) as Record<string, unknown>
        const rest = Object.fromEntries(Object.entries(own).filter(([key]) => key !== TAGS_KEY && !isTagsName(key)))
        rows.push({ table, text: 'fields', id: row.id, was: row.v })
        db.prepare(`update ${table} set fields = ? where id = ?`).run(JSON.stringify({ ...rest, [TAGS_KEY]: [...new Set(had.map((tag) => (tag === from ? clean : tag)))] }), row.id)
      }
    }
    // Its colour, and whether it makes tasks, go with it; a merge keeps the colour of the tag merged into.
    const target = db.prepare('select 1 from tag_meta where tag = ?').get(clean)
    const meta = !target && db.prepare('select 1 from tag_meta where tag = ?').get(from) ? { from, to: clean } : null
    if (meta) db.prepare('update tag_meta set tag = ? where tag = ?').run(clean, from)
    const aliases = (db.prepare('select tag from tag_meta where alias_of = ?').all(from) as { tag: string }[]).map((one) => one.tag)
    db.prepare('update tag_meta set alias_of = ? where alias_of = ?').run(clean, from)
    lastRename = { from, rows, meta, aliases }
    return write(clean)
  })
  handle('tag:rename:undo', () => {
    const last = lastRename
    if (!last) return false
    lastRename = null
    for (const row of last.rows) db.prepare(`update ${row.table} set ${row.text} = ? where id = ?`).run(row.was, row.id)
    if (last.meta) db.prepare('update tag_meta set tag = ? where tag = ?').run(last.meta.from, last.meta.to)
    for (const tag of last.aliases) db.prepare('update tag_meta set alias_of = ? where tag = ?').run(last.from, tag)
    return write(true)
  })

  // --- pins: parked in the sidebar, every one; quick capture shows the top three.
  // A pin is something you chose, so quiet hours hide only notes marked
  // private, never a pin just because it is not sorted yet.
  // A page or a gem with no name of its own is listed by its first line, as every list names it: a capture moved
  // to Writing with its pin showed in the sidebar as “Untitled”.
  handle('pins', () => {
    const { blackout, held } = gate()
    if (blackout) return []
    const privacy = held ? 'and private = 0' : ''
    return db
      .prepare(
        `select id, 'capture' as type, kind, ${LABEL} as title, pinned_at as pinnedAt, private from captures where pinned_at is not null and archived_at is null and status != 'discarded' ${privacy}
         union all select id, tier as type, kind, gem_name(title, body) as title, pinned_at, private from nuggets where pinned_at is not null and archived_at is null ${privacy}
         order by pinnedAt desc`
      )
      .all()
  })
  // A reminder is a pin with a date: when it comes round, a kept note or a gem pins itself. A note still in the Inbox is
  // never a favourite (the owner, 19 Dec: "cannot be an inbox and a favourite"): it comes back to the Inbox's top instead,
  // as a note hidden until a day comes back, marked as back today (capture-list.tsx `backSaid`, captures-view `cameAt`).
  handle('remind', (table: 'captures' | 'nuggets', id: string, at: string | null) =>
    write(db.prepare(`update ${table === 'nuggets' ? 'nuggets' : 'captures'} set remind_at = ? where id = ?`).run(at, id))
  )
  // Every reminder now due, brought about: on the minute, as a person comes back to a window, and as the Inbox opens, so
  // one that came due while the app sat in the background is there when they look, not up to a minute after.
  const remindersDue = (): number => {
    let fired = 0
    for (const table of ['captures', 'nuggets'])
      for (let due; (due = db.prepare(`select id from ${table} where remind_at <= ? and archived_at is null order by remind_at limit 1`).get(now()) as { id: string } | undefined); fired++)
        if (table === 'captures' && db.prepare("select 1 from captures where id = ? and status = 'open'").get(due.id))
          db.prepare("update captures set snoozed_until = date('now', 'localtime'), remind_at = null where id = ?").run(due.id)
        else db.prepare(`update ${table} set pinned_at = ?, remind_at = null where id = ?`).run(now(), due.id)
    if (fired) changed()
    return fired
  }
  setInterval(remindersDue, 60_000)
  app.on('browser-window-focus', () => void remindersDue())
  handle('reminders:due', remindersDue)
  // No cap: the sidebar lists every pin, and quick capture keeps to the top three.
  handle('pin', (table: 'captures' | 'nuggets', id: string, on: boolean) => {
    // An Inbox note is never put in Favorites (the owner, 19 Dec: "inbox items should not have attributes made for
    // permanent notes. cannot be an inbox and a favourite"): no way in offers it, and the book says no to any that would.
    if (on && table === 'captures' && db.prepare("select 1 from captures where id = ? and status = 'open'").get(id)) return false
    // Which note it was (as 'private' above): one row read again, not the whole book.
    write(db.prepare(`update ${table === 'nuggets' ? 'nuggets' : 'captures'} set pinned_at = ? where id = ?`).run(on ? now() : null, id), { kind: table === 'nuggets' ? 'item' : 'capture', id })
    return true
  })

  // --- the same idea again: a vote, not a duplicate
  // Trigrams (near.ts), not a model: enough to notice "you have written this before"
  // while the new one still lands, because different wording is data too.
  handle('similar', (text: string) => {
    // Too short to share letters by chance: only the same words again count ("test 3" kept twice).
    if (text.trim().length < 12)
      return db.prepare(`select id, number, ${LABEL} as title, 1 as score from captures where status != 'discarded' and archived_at is null and lower(trim(${LABEL})) = lower(trim(?)) limit 1`).get(text) ?? null
    const mine = grams(text)
    let best: { id: string; number: number; title: string; score: number } | null = null
    for (const row of db.prepare(`select id, number, ${LABEL} as title from captures where status != 'discarded' and archived_at is null`).all() as { id: string; number: number; title: string }[]) {
      const score = overlap(mine, grams(row.title))
      if (score > (best?.score ?? 0.55)) best = { ...row, score }
    }
    return best
  })

  // --- sessions: effort against a task, with a recap of what actually happened.
  // A bare session (Start focus, from ⌘K or anywhere) has no task: task_id ''
  // as a timer's, but kind 'focus', and kept, logged and counted as any
  // session is. Named while it runs or after, on the day's page (session:name).
  db.exec('create table if not exists sessions (id text primary key, task_id text not null, started_at text not null, ended_at text, recap text)')
  // The last session kept, and the one running, are read newest first: without this each read sorted every session
  // (70 ms of main with five years of them, on every page that shows a timer).
  // A task's own sessions, found by it (its time spent, Stats' estimates against time spent) rather than by walking every ended one.
  db.exec('create index if not exists sessions_by_end on sessions(ended_at); create index if not exists sessions_by_task on sessions(task_id, ended_at)')
  practiceTables(db)
  handle('sessions', (taskId: string) =>
    // Its practice's sessions too, once ended (a running one belongs to the practice's own pill), marked so the
    // task's log does not repeat the practice's own line: practice minutes count toward the routine they practise.
    db.prepare(`select id, started_at as startedAt, ended_at as endedAt, recap, goal, planned_ms as plannedMs, paused_ms as pausedMs, paused_at as pausedAt, abandoned_at as abandonedAt, 0 as practice, over_ms as overMs, over_to as overTo, over_state as overState from sessions where task_id = ?
      union all select s.id, s.started_at, s.ended_at, s.recap, s.goal, s.planned_ms, s.paused_ms, s.paused_at, s.abandoned_at, 1, s.over_ms, s.over_to, s.over_state from sessions s join practices p on p.id = s.practice_id where p.task_id = ? and s.ended_at is not null
      order by startedAt desc`).all(taskId, taskId)
  )
  // The time spent on every task that has any, in one read for a whole list (never one a row): what a task's own
  // page counts under “Focus so far” (focus-numbers.ts, taskFocus), so a row and its page say one number. Each
  // session kept, from its start to its end less its pauses, in whole milliseconds, and how many; one ended early
  // counts for the time it ran, an abandoned one for nothing. And the session running on a task now, if any: a
  // window adds its time itself, by the minute, so nothing is read again as it runs.
  // Every task's time spent, added up over every session: kept until the book is written to again (each page that
  // lists tasks asks, and five years of sessions took 60 to 70 ms of main a time).
  let spentKept: { at: number; spent: Record<string, [number, number]> } | null = null
  handle('sessions:spent', () => ({
    spent: spentKept?.at === bookStamp() ? spentKept.spent : (spentKept = { at: bookStamp(), spent: Object.fromEntries((db.prepare(`select task_id as id, count(*) as n,
        sum(${sessionMs()}) as ms
      from sessions where task_id != '' and ended_at is not null and abandoned_at is null group by task_id`).all() as { id: string; n: number; ms: number }[])
      .map((row) => [row.id, [row.ms, row.n]])) }).spent,
    running: db.prepare(`select id, task_id as taskId, started_at as startedAt, planned_ms as plannedMs, paused_ms as pausedMs, paused_at as pausedAt
      from sessions where task_id != '' and ended_at is null order by started_at desc limit 1`).get() ?? null
  }))
  // A focus session: a goal, an optional length, and pauses that do not count.
  column('sessions', 'goal text')
  // Hints taken before a card's answer (Review's "Give me a hint"), kept with its grade.
  column('review_log', 'hints integer not null default 0')
  column('sessions', 'planned_ms integer')
  column('sessions', 'paused_ms integer not null default 0')
  column('sessions', 'paused_at text')
  // Pomodoro rounds ("4x25" in the box): where the set stands, as JSON, on the timer that runs them.
  column('sessions', 'rounds text')
  // What a timer row is for: 'break' for a break taken after a session, 'focus' for a bare session; null for any other.
  column('sessions', 'kind text')
  // A session abandoned: kept in its task's log and the day's, marked so, and
  // counted in no total. Looked for first, so an older database just gains it.
  if (!(db.prepare('pragma table_info(sessions)').all() as { name: string }[]).some((one) => one.name === 'abandoned_at'))
    db.exec('alter table sessions add column abandoned_at text')
  // Time's up and kept going: the active minutes past the end, kept apart until counted or left out (overrun.ts).
  column('sessions', 'over_ms integer not null default 0')
  column('sessions', 'over_to text')
  column('sessions', 'over_state text')
  // The unfinished symphony: where to pick up, asked as a session ends, shown when its task next opens.
  column('tasks', 'pickup text')
  handle('session:pickup', (sessionId: string, text: string) => {
    const row = db.prepare('select task_id from sessions where id = ?').get(sessionId) as { task_id: string } | undefined
    if (!row?.task_id) return false
    db.prepare('update tasks set pickup = ? where id = ?').run(String(text).trim() || null, row.task_id)
    return write(true)
  })
  // The task a session was on, as the end screen offers to finish it ("Finished it"): its name and whether it is still open.
  handle('session:task', (sessionId: string) => {
    const row = db.prepare('select t.id as id, t.title as title, t.status as status, t.recurrence as recurrence from sessions s join tasks t on t.id = s.task_id where s.id = ?').get(sessionId) as { id: string; title: string; status: string; recurrence: string | null } | undefined
    return row && row.status === 'open' ? row : null
  })
  handle('task:pickup', (id: string, text: string | null) => write(db.prepare('update tasks set pickup = ? where id = ?').run(text?.trim() || null, id)))
  // A timer still running when Haligtree quit would ring "Time's up" days later.
  // One already past its length ends quietly at start: a timer goes, as it
  // always does, and a focus session is kept, ended when its plan ran out.
  // Said once, the first time a window asks.
  let missed: string | null = null
  for (const row of db.prepare(`select id, task_id, kind, started_at, paused_ms, planned_ms from sessions where ended_at is null and paused_at is null and planned_ms > 0
      and (julianday('now') - julianday(started_at)) * 86400000 - paused_ms > planned_ms`).all() as { id: string; task_id: string; kind: string | null; started_at: string; paused_ms: number; planned_ms: number }[]) {
    const timer = row.task_id === '' && row.kind !== 'focus'
    if (timer) db.prepare('delete from sessions where id = ?').run(row.id)
    else db.prepare('update sessions set ended_at = ? where id = ?').run(settleOver(db, row.id, Date.now()) ?? new Date(dueAt(row.started_at, row.paused_ms, row.planned_ms) ?? Date.now()).toISOString(), row.id)
    missed = `Your ${Math.max(1, Math.round(row.planned_ms / 60000))}-minute ${timer ? 'timer' : 'focus session'} ended while ${APP_NAME} was closed`
  }
  handle('focus:missed', () => {
    const said = missed
    missed = null
    return said
  })
  // One at a time: starting another ends the one running, recap and all kept.
  const startOne = (taskId: string, goal?: string | null, plannedMs?: number | null): string => {
    // Started again on the task it is already running on (a double click on “Try it for 5 minutes”, a menu read
    // before the first start reached it, a second window), the one running is the answer: ending it and starting
    // another made two sessions from one start, both in the day's line (13 Dec, read in a test's frames). A bare one
    // started again with the same name and length (“Go again” or ⌘K's row double-clicked) is the same start.
    const same = (taskId
      ? db.prepare('select id from sessions where task_id = ? and ended_at is null order by started_at desc limit 1').get(taskId)
      : db.prepare("select id from sessions where task_id = '' and kind = 'focus' and practice_id is null and ended_at is null and coalesce(goal, '') = ? and planned_ms is ? limit 1").get(goal?.trim() || '', plannedMs ?? null)) as { id: string } | undefined
    if (same) return same.id
    endFocus()
    const id = randomUUID()
    const at = now()
    // The five-second rule: it starts held, and the pill lets it go after counting 5 to 1.
    // Only with the pill on screen: a count nobody can see would only hold the session up.
    const countIn = settings().countIn && focusBubbleShown() && !gate().blackout
    // No task: a bare session, kind 'focus' (see above).
    db.prepare('insert into sessions (id, task_id, started_at, goal, planned_ms, paused_at, kind) values (?, ?, ?, ?, ?, ?, ?)').run(id, taskId, at, goal?.trim() || null, plannedMs ?? null, countIn ? at : null, taskId ? null : 'focus')
    return id
  }
  handle('session:start', (taskId: string, goal?: string, plannedMs?: number | null) => write(startOne(taskId, goal, plannedMs)))
  // A bare session: no task to make first, the way Raycast's “Start focus” is.
  handle('focus:start', (plannedMs: number | null, goal?: string | null) => write(startOne('', goal, plannedMs)))
  // Its name, given while it runs (the bubble) or after (its line on the day's page). Empty is “Focus” again.
  handle('session:name', (id: string, name: string) => write(db.prepare("update sessions set goal = ? where id = ? and kind = 'focus'").run(String(name ?? '').trim() || null, String(id)).changes > 0))
  // More time: the running session or break gets `ms` more, from its planned
  // end or from now if already past it. Kept apart in extended_ms, so the
  // length it was planned at stays readable (planned_ms - extended_ms).
  column('sessions', 'extended_ms integer not null default 0')
  handle('session:extend', (id: string, ms: number) => extendRunning(ms, id))
  // The last session kept (not abandoned), to go again: its task, goal and the length it was first planned at.
  // A bare one counts too: Go again after it is another bare one, as long.
  const lastKept = (): { taskId: string; goal: string; plannedMs: number | null; title: string } | null =>
    (db.prepare(`select s.task_id as taskId, coalesce(s.goal, t.title, 'Focus') as goal, coalesce(t.title, s.goal, 'Focus') as title, case when s.planned_ms is null then null else s.planned_ms - s.extended_ms end as plannedMs
      from sessions s left join tasks t on t.id = s.task_id where s.ended_at is not null and s.abandoned_at is null and (t.status = 'open' or s.kind = 'focus') order by s.ended_at desc limit 1`).get() as { taskId: string; goal: string; plannedMs: number | null; title: string } | undefined) ?? null
  handle('session:last', () => lastKept())
  // Go again: the same session started over, same task and length; the break running, if any, ends.
  handle('session:again', () => {
    const last = lastKept()
    if (!last) return write(null)
    // A bare one called “Focus” only for want of a name goes again unnamed.
    return write(startOne(last.taskId, last.taskId || last.goal !== 'Focus' ? last.goal : null, last.plannedMs))
  })
  // A break after a session: the session ends, kept, and a break timer starts, in one step, so the pill morphs from one to the other.
  handle('break:start', (sessionId: string | null, ms: number) => {
    const at = now()
    if (sessionId) db.prepare('update sessions set ended_at = ?, paused_ms = paused_ms + coalesce(round((julianday(?) - julianday(paused_at)) * 86400000), 0), paused_at = null where id = ? and ended_at is null').run(settleOver(db, sessionId, Date.parse(at)) ?? at, at, sessionId)
    db.prepare(`delete from sessions where ${PASSING} and ended_at is null`).run()
    const id = randomUUID()
    db.prepare("insert into sessions (id, task_id, started_at, goal, planned_ms, kind) values (?, '', ?, 'Break', ?, 'break')").run(id, at, ms)
    return write(id)
  })
  // Away: nobody touched the Mac for a long while (sleep is sleptThrough's,
  // in session-log.ts). A session past its time, or with none, ends when it
  // should have, not hours later: at the planned end, or when you left if
  // that was later. One still within its time is left alone: reading is work.
  // A timer or break simply goes. Gives back what ended, for the pill to say.
  handle('session:away', (id: string, from: number) => {
    const row = db.prepare('select task_id, goal, started_at, planned_ms, paused_ms, paused_at, kind from sessions where id = ? and ended_at is null').get(id) as { task_id: string; goal: string | null; started_at: string; planned_ms: number | null; paused_ms: number; paused_at: string | null; kind: string | null } | undefined
    if (!row || row.paused_at) return null
    const started = new Date(row.started_at).getTime()
    const due = dueAt(row.started_at, row.paused_ms, row.planned_ms)
    if (due !== null && Date.now() < due) return null
    // Past its time, it ends at its end: the active minutes after it are a draft to count or leave out.
    const settled = due === null ? null : settleOver(db, id, Date.now())
    const end = settled ? Date.parse(settled) : Math.max(started, due === null ? from : Math.max(due, from))
    const timer = row.task_id === '' && row.kind !== 'focus'
    if (timer) db.prepare('delete from sessions where id = ?').run(id)
    else db.prepare('update sessions set ended_at = ? where id = ?').run(new Date(end).toISOString(), id)
    return write({ id, endedAt: new Date(end).toISOString(), timer, kind: row.kind, how: 'idle' as const })
  })
  // It was not nothing after all (read on paper, thought it through): running again from where it was, if nothing else started.
  handle('session:unaway', (id: string) => {
    if (db.prepare(`select 1 from sessions where ended_at is null and ${FOCUSED}`).get()) return write(false)
    return write(db.prepare('update sessions set ended_at = null, over_state = null where id = ? and abandoned_at is null').run(id).changes > 0)
  })
  /** What is running, with its task's name, for the floating timer: of a session and a timer both on, the one to show (running.ts). */
  handle('focus:now', () => onTop(db.prepare(allRunning(', s.over_ms as overMs, s.practice_id as practiceId, (select target_min from practices p where p.id = s.practice_id) as practiceTarget')).all() as Running[], Date.now()))
  const resume = (id: string): boolean => {
    const at = db.prepare('select paused_at from sessions where id = ?').get(id) as { paused_at: string | null } | undefined
    if (!at?.paused_at) return false
    return db.prepare('update sessions set paused_ms = paused_ms + ?, paused_at = null where id = ?').run(Date.now() - new Date(at.paused_at).getTime(), id).changes > 0
  }
  // A timer from the box ("5m tea"): a session with no task behind it, so the
  // floating timer shows it as it shows any other. Ending it deletes it: a
  // kettle is not effort worth a record.
  // One timer at a time; what you focus on (a session, rounds, a break) carries on underneath it.
  handle('timer:start', (goal: string, ms: number) => {
    db.prepare(`delete from sessions where ${PLAIN} and ended_at is null`).run()
    // One still held for its count of five (startOne) begins now: the pill shows the timer, and nothing else lets it go.
    const held = db.prepare('select id from sessions where ended_at is null and paused_at = started_at and paused_ms = 0').get() as { id: string } | undefined
    if (held) resume(held.id)
    const id = randomUUID()
    db.prepare("insert into sessions (id, task_id, started_at, goal, planned_ms) values (?, '', ?, ?, ?)").run(id, now(), goal.trim() || null, ms)
    return write(id)
  })
  // Pomodoro rounds: one timer row that runs each stretch in turn, work and
  // break, so the pill stays the same pill from the first round to the last.
  handle('rounds:start', (goal: string, plan: { rounds: number; workMs: number; breakMs: number; longMs: number }) => {
    endFocus()
    const id = randomUUID()
    const rounds = { rounds: plan.rounds, round: 1, phase: 'work', workMs: plan.workMs, breakMs: plan.breakMs, longMs: plan.longMs }
    db.prepare("insert into sessions (id, task_id, started_at, goal, planned_ms, rounds) values (?, '', ?, ?, ?, ?)").run(id, now(), goal.trim() || null, plan.workMs, JSON.stringify(rounds))
    return write(id)
  })
  // The next stretch, started now: what the pill asks for as one runs out.
  handle('rounds:next', (id: string, next: { round: number; phase: string; ms: number }) => {
    const row = db.prepare('select rounds from sessions where id = ? and ended_at is null').get(id) as { rounds: string | null } | undefined
    if (!row?.rounds) return false
    const rounds = { ...JSON.parse(row.rounds), round: next.round, phase: next.phase }
    db.prepare('update sessions set started_at = ?, planned_ms = ?, paused_ms = 0, paused_at = null, rounds = ? where id = ?').run(now(), next.ms, JSON.stringify(rounds), id)
    return write(true)
  })
  handle('session:pause', (id: string) => write(db.prepare('update sessions set paused_at = ? where id = ? and paused_at is null').run(now(), id)))
  handle('session:resume', (id: string) => resume(id) && write(true))
  // Called off: no record that it happened.
  handle('session:cancel', (id: string) => write(db.prepare('delete from sessions where id = ?').run(id)))
  // Abandoned: a session on a task ends, kept in the log marked abandoned and
  // counted for nothing. A plain timer has no log, so it simply goes.
  handle('session:abandon', (id: string) => {
    const row = db.prepare('select task_id, kind from sessions where id = ? and ended_at is null').get(id) as { task_id: string; kind: string | null } | undefined
    if (!row) return write(false)
    if (row.task_id === '' && row.kind !== 'focus') return (db.prepare('delete from sessions where id = ?').run(id), write('gone'))
    const at = now()
    db.prepare('update sessions set ended_at = ?, abandoned_at = ?, paused_ms = paused_ms + coalesce(round((julianday(?) - julianday(paused_at)) * 86400000), 0), paused_at = null where id = ?').run(at, at, at, id)
    return write('abandoned')
  })
  // Undo: running again, as long as no other session started meanwhile.
  handle('session:unabandon', (id: string) => {
    if (db.prepare(`select 1 from sessions where ended_at is null and ${FOCUSED}`).get()) return write(false)
    return write(db.prepare('update sessions set ended_at = null, abandoned_at = null where id = ? and abandoned_at is not null').run(id).changes > 0)
  })
  // Keep going, after ending early: the same session running again for the
  // time it had left, the minutes since it ended counted as a pause.
  handle('session:unend', (id: string) => {
    if (db.prepare(`select 1 from sessions where ended_at is null and ${FOCUSED}`).get()) return write(false)
    const at = now()
    return write(db.prepare('update sessions set paused_ms = paused_ms + max(0, round((julianday(?) - julianday(ended_at)) * 86400000)), ended_at = null where id = ? and ended_at is not null and abandoned_at is null').run(at, id).changes > 0)
  })
  // Ending asks for the recap, and the recap can become a gem: the loop that
  // turns doing the work into something worth keeping.
  handle('session:end', (id: string, recap: string, keep: boolean, close = false) => {
    // Ended while paused: the pause up to now does not count either.
    const at = now()
    db.prepare('update sessions set ended_at = ?, recap = ?, paused_ms = paused_ms + coalesce(round((julianday(?) - julianday(paused_at)) * 86400000), 0), paused_at = null where id = ?').run(settleOver(db, id, Date.parse(at)) ?? at, recap, at, id)
    if (close) finish((db.prepare('select task_id from sessions where id = ?').get(id) as { task_id: string }).task_id, id)
    // Kept: a note of its own, remembered.
    if (keep && recap.trim()) rememberedNote({ kind: 'note', body: recap })
    return write(true)
  })
  // "How did it go?", answered after the session has already ended (from the
  // pill, or the task's log): the recap set on its own. Gives back the one it
  // had, so the toast can put it back.
  handle('session:recap', (id: string, recap: string) => {
    const was = (db.prepare('select recap from sessions where id = ?').get(id) as { recap: string | null } | undefined)?.recap ?? ''
    db.prepare('update sessions set recap = ? where id = ?').run(recap, id)
    return write(was)
  })

  // --- a time of day means something happens at that time
  // Pull: it is already first in Today. Quiet: the menu bar counts it. Alerts:
  // a notification, once per due time. All-day tasks never alert.
  // Held while the screen is shared or in quiet hours, and shown once that ends.
  let heldSince: number | null = null
  // Shown and not answered: asked once more after this long, or after “In 10 min”.
  column('tasks', 'alert_again_at text')
  const AGAIN = 10 * 60_000
  const checkAlerts = (): void => {
    const { blackout, hidePrivate } = gate()
    if (blackout || hidePrivate) {
      heldSince ??= Date.now()
      return
    }
    // A task's own level wins over the setting: most never set one.
    const { notify, sounds } = settings()
    const told = Notification.isSupported()
    // Named as every list names it: "Send the invoice", never "#work Send the invoice". A private one is never named
    // on a card or in the Mac's notifications, which no blur covers, as a done one's card leaves its name out.
    const named = (task: { title: string; private: number }): string => (task.private ? 'A private task' : nameWithoutTags(task.title) || task.title)
    for (const task of dueAlerts(db, Date.now(), notify, heldSince)) {
      db.prepare('update tasks set notified_at = ?, alert_again_at = ? where id = ?').run(now(), new Date(Date.now() + AGAIN).toISOString(), task.id)
      // One alert for one thing: Haligtree's card, or the Mac's notification when the card cannot be seen.
      if (!nudgeTold({ kind: 'task', id: task.id, title: named(task), again: false }) && told) new Notification({ title: named(task), body: 'Due now', silent: !sounds }).show()
    }
    // The second time is the last: after it, the task waits in Today, quietly.
    for (const task of againAlerts(db, Date.now(), notify)) {
      db.prepare('update tasks set alert_again_at = null where id = ?').run(task.id)
      if (!nudgeTold({ kind: 'task', id: task.id, title: named(task), again: true }) && told) new Notification({ title: named(task), body: 'Still due', silent: !sounds }).show()
    }
    heldSince = null
  }
  setInterval(checkAlerts, 30_000)
  // The card's answers: later (asked once more then), or seen (not asked again).
  handle('alert:later', (id: string, ms: number) => write(db.prepare('update tasks set alert_again_at = ? where id = ?').run(new Date(Date.now() + Math.max(60_000, ms)).toISOString(), id).changes > 0))
  handle('alert:seen', (id: string) => write(db.prepare('update tasks set alert_again_at = null where id = ?').run(id).changes > 0))
  // For the QA runs: the alerts and the review reminder looked at now rather than within half a minute.
  handle('alerts:check', () => (checkAlerts(), remindNow()))
  handle('review:later', (ms: number) => write(db.prepare("insert or replace into nudges (key, day) values ('review-again', ?)").run(new Date(Date.now() + Math.max(60_000, ms)).toISOString()).changes > 0))
  handle('review:seen', () => write(db.prepare("delete from nudges where key = 'review-again'").run().changes > 0))
  setInterval(remindNow, 30_000)

  // --- the numbers: observations with a comparison, never a score to keep up. Every count of things in a span comes
  // from counts.ts, so Stats, the digest and Home never disagree (work list 303). Each tab reads one span: At a glance
  // today and this week (from Monday), Your month this calendar month, Your year this calendar year.
  // A year of opens, a count a day, for the marks on the month's days: asked for alone. The Calendar asked for every
  // figure Stats shows to have them, which held main 40 to 217 ms each time it opened (23 Dec).
  handle('opens', () => db.prepare("select date(opened_at, 'localtime') day, count(*) n from app_opens where opened_at >= ? group by day").all(ago(400)))
  handle('stats', () => {
    const one = <T>(sql: string, ...args: (string | number)[]): T => db.prepare(sql).get(...args) as T
    const all = <T>(sql: string, ...args: (string | number)[]): T[] => db.prepare(sql).all(...args) as T[]
    const span = (name: SpanName): ReturnType<typeof countSpan> => { const { from, to } = spanBounds(name); return countSpan(db, from, to) }
    const monday = dayjs().startOf('week').toISOString()
    // Each span from its start or from “Start fresh…”, whichever is later (counts.ts `sinceFresh`): nothing of the old book counts.
    const month = sinceFresh(db, dayjs().startOf('month').toISOString())
    const year = sinceFresh(db, dayjs().startOf('year').toISOString())
    return {
      spans: { today: span('today'), week: span('week'), month: span('month'), year: span('year') },
      // This week so far, set beside the same days of the week before.
      lastWeek: countSpan(db, dayjs(monday).subtract(1, 'week').toISOString(), dayjs().subtract(1, 'week').toISOString()).captures,
      // Gems held (all time: what you keep, not what a span made), and those with a question to be tested on.
      gemsHeld: one<{ n: number }>(`select count(*) n from captures where ${GEM_NOTE} and kind != 'word' and archived_at is null`).n,
      recall: one<{ n: number }>(`select count(*) n from captures where ${GEM_NOTE} and kind != 'word' and archived_at is null and exists (select 1 from nuggets k where k.tier = 'card' and k.capture_id = captures.id and coalesce(k.prompt, '') != '')`).n,
      days: all<{ day: string }>("select distinct date(opened_at, 'localtime') day from app_opens where opened_at >= ?", ago(84)).map((row) => row.day),
      hints: one<{ shown: number }>('select count(*) shown from hint_events where shown_at >= ?', month).shown,
      // A hint "stopped you" if you voted it up, or it stayed on screen four seconds or more.
      stopped: one<{ n: number }>("select count(*) n from hint_events where shown_at >= ? and (reaction = 'up' or dwell_ms >= 4000)", month).n,
      firstUse: one<{ days: number | null }>('select avg(julianday(first_used_at) - julianday(captured_at)) days from captures where first_used_at >= ? and archived_at is null', month).days,
      // Private notes' tags are not counted: a tag can say as much as a title.
      tagsMonth: (db.prepare(`select title, body, fields from captures where captured_at >= ? and private = 0 and ${ADDED_NOTE}`).all(month) as { title: string; body: string; fields: string | null }[])
        .flatMap((row) => tagsBeside(tagsIn(`${row.title} ${plain(JSON.parse(row.body ?? 'null'))}`), row.fields))
        .reduce<Record<string, number>>((counts, tag) => ({ ...counts, [tag]: (Object.hasOwn(counts, tag) ? counts[tag] : 0) + 1 }), {}),
      retention: settings().retention,
      // Estimates set beside the time spent, only for tasks done this month that were both estimated and worked on in
      // a session: a task with no session took no measured time, and summing its estimate said "2 h 30 min took
      // under a minute" (work list 303). A repeating task's length is for one time of it, its sessions all of them: left out.
      estimates: one<{ estimated: number | null; spent: number | null; n: number }>(
        `select count(*) n, sum(estimate) estimated, sum(spent) spent from (select t.estimate, (select sum(${sessionMs('s.')}) / 60000.0
           from sessions s where s.task_id = t.id and s.ended_at is not null and s.abandoned_at is null) spent
         from tasks t where t.estimate is not null and t.recurrence is null and t.status = 'done' and t.completed_at >= ?) where spent >= 1`, month),
      // The doing, this week: what left the Inbox and the thoughts added to notes, since Monday.
      lead: {
        exits: one<{ n: number }>('select count(*) n from captures where exited_at >= ? and archived_at is null', sinceFresh(db, monday)).n,
        glosses: one<{ n: number }>("select count(*) n from glosses where author = 'user' and created_at >= ?", sinceFresh(db, monday)).n
      },
      // What waited in the Inbox a week ago, by the Inbox's one definition (open, not put away).
      inboxWeekAgo: one<{ n: number }>("select coalesce(sum(captured_at < ? and (status = 'open' or exited_at >= ?)), 0) n from captures where archived_at is null", ago(7), ago(7)).n,
      busiestMonth: one<{ month: string | null } | undefined>(
        `select strftime('%m', captured_at, 'localtime') month from captures where captured_at >= ? and ${ADDED_NOTE} group by month order by count(*) desc limit 1`, year)?.month ?? null,
      // Leeches, named: a card forgotten four times wants rewriting, not hiding.
      // Private cards never by name, and none at all in safe mode or quiet hours, as the recap.
      leeches: gate().held ? [] : all<{ title: string }>(
        "select title from nuggets where private = 0 and archived_at is null and (select count(*) from review_log where item_id = nuggets.id and grade = 1 and first = 0) >= 4").map((row) => row.title)
    }
  })


  // The readable copy: folders, gems, decks, highlights, a readme. The JSON beside it is the whole book.
  // A note's stored words as Markdown, its pictures pointing at `assets`: for the export and the book's folder alike.
  const asMarkdown: Parameters<typeof layoutBook>[1] = (body, nameOf, assets, has) => {
    let doc = body
    if (typeof body === 'string') {
      try { doc = JSON.parse(body) } catch { /* Markdown, as it is. */ }
    }
    return markdown(doc, nameOf, { has }).replace(/haligtree:\/\/assets\//g, assets).replace(/mindflow:\/\/assets\//g, assets)
  }
  const bookCopy = (): { files: Map<string, string>; preview: ExportPreview } => layoutBook(db, asMarkdown)
  // --- the book as a real folder (book-folder.ts): ~/Documents/Haligtree/<book>/, or the folder chosen with
  // "Change…", kept current as you write once turned on in Settings. The same layout as the export, shaped as a
  // folder; written a few seconds after the book stops changing, and a file deleted there written again at once.
  const placeOf = (): { dir: string } | { refused: string } =>
    bookFolder(process.env, homedir(), app.getPath('appData'), nameOfBook(hereBook()), settings().bookFolderAt)
  const bookDir = (): string | null => {
    const place = placeOf()
    return 'dir' in place ? place.dir : null
  }
  const folder = { state: keptFolder(), at: null as number | null, count: 0, failing: null as string | null, busy: false, again: false, seen: -1, quiet: null as NodeJS.Timeout | null, watcher: null as FSWatcher | null, watched: null as string | null }
  const folderOn = (): boolean => settings().bookFolder === true && !!bookDir()
  const watchFolder = (dir: string | null): void => {
    if (folder.watched === dir) return
    folder.watcher?.close()
    folder.watcher = null
    folder.watched = dir
    if (!dir) return
    try {
      // Anything gone from the folder is written back; a pass that finds nothing missing writes nothing. Hidden files
      // and folders (Obsidian's .obsidian, .DS_Store, our own half-written .part files) are not ours to answer; the
      // rest is gathered until the folder has been still a second, then only the paths named are looked at.
      const touched = new Set<string>()
      let whole = false
      let settle: NodeJS.Timeout | null = null
      folder.watcher = watch(dir, { recursive: true }, (_kind, name) => {
        if (folder.busy || !folderOn()) return
        if (name && String(name).split(/[\\/]/).some((part) => part.startsWith('.'))) return
        if (name) touched.add(String(name))
        else whole = true
        if (settle) clearTimeout(settle)
        settle = setTimeout(() => {
          const paths = whole ? undefined : [...touched]
          touched.clear()
          whole = false
          if (folder.watched !== dir || folder.busy || !folderOn()) return
          void writeBack(folder.state, paths).catch((error) => (folder.failing = why(error, 'the book folder', 'the book folder')))
        }, 1000)
      })
      folder.watcher.on('error', () => (folder.watcher?.close(), (folder.watcher = null), (folder.watched = null)))
    } catch {
      // A folder that cannot be watched is still kept on every change.
    }
  }
  const keepBookFolder = async (): Promise<void> => {
    const dir = bookDir()
    if (!dir || !folderOn()) return
    if (folder.busy) return void (folder.again = true)
    folder.busy = true
    try {
      const { files, owners } = layoutBook(db, asMarkdown, { folder: true })
      await keepFolder(dir, files, owners, join(app.getPath('userData'), 'assets'), folder.state)
      folder.at = Date.now()
      folder.count = files.size
      folder.failing = null
      watchFolder(dir)
    } catch (error) {
      folder.failing = why(error, 'the book folder', 'the book folder')
    } finally {
      folder.busy = false
      if (folder.again) (folder.again = false), void keepBookFolder()
    }
  }
  // The retired "Keep a Markdown copy" (one flat file a note, in a folder you chose), carried over once: that folder
  // is where your notes already live, so Book as a folder is turned on there, and the flat files it wrote give way.
  {
    const old = db.prepare("select value from settings where key = 'markdownCopy'").get() as { value: string } | undefined
    let was: unknown = null
    try { was = old ? JSON.parse(old.value) : null } catch { /* unreadable: nothing to carry */ }
    if (old) {
      db.prepare("delete from settings where key = 'markdownCopy'").run()
      if (typeof was === 'string' && was && !settings().bookFolder) {
        // As "Change…" decides: the folder itself only if nothing but the old copy's own files is in it; a vault, or
        // any folder holding other things, gets the book's own folder inside it, never the whole book mixed in.
        const own = oldCopyFiles(was)
        const at = bookIn(was, nameOfBook(hereBook()), own.length ? [...own, 'assets'] : [])
        db.prepare("insert or replace into settings (key, value) values ('bookFolderAt', ?), ('bookFolder', 'true')").run(JSON.stringify(at))
        if ('dir' in placeOf()) void clearOldCopy(was).catch((error) => console.error('The old Markdown copy could not be cleared:', error))
      }
    }
  }
  setInterval(() => {
    if (!folderOn()) return watchFolder(null)
    const n = bookStamp()
    // Just turned on, or its folder changed (a setting kept moves no stamp): its first pass now.
    const same = folder.state.dir === bookDir()
    if (n === folder.seen && same) return
    folder.seen = n
    if (folder.quiet) clearTimeout(folder.quiet)
    folder.quiet = setTimeout(() => void keepBookFolder(), same ? 3000 : 0)
  }, 2000).unref()
  const folderStatus = (): { folder: string | null; chosen: boolean; refused: string | null; at: number | null; count: number; failing: string | null } => {
    const place = placeOf()
    return { folder: 'dir' in place ? place.dir : null, chosen: !!settings().bookFolderAt, refused: 'refused' in place ? place.refused : null, at: folder.at, count: folder.count, failing: folder.failing }
  }
  handle('book-folder', () => folderStatus())
  // "Change…": the folder this book is kept in. A folder holding other things (a vault of its own) gets the book's
  // own folder inside it, never mixed in. The files already written stay where they were.
  handle('book-folder:choose', async () => {
    const { filePaths } = await dialog.showOpenDialog({ title: 'Keep this book as a folder in…', buttonLabel: 'Keep it here', properties: ['openDirectory', 'createDirectory'] })
    if (!filePaths[0]) return folderStatus()
    const chosen = bookIn(filePaths[0], nameOfBook(hereBook()))
    db.prepare("insert or replace into settings (key, value) values ('bookFolderAt', ?), ('bookFolder', 'true')").run(JSON.stringify(chosen))
    await keepBookFolder()
    return folderStatus()
  })
  handle('book-folder:show', () => {
    const dir = bookDir()
    return dir && existsSync(dir) ? openOutside(dir) : 'Nothing is written there yet'
  })

  // ⌘Z's steps held out of sight (ui.tsx `guarded`): how each thing a step would put back stands now, so a step whose
  // things changed since it was held is dropped rather than writing an old copy over newer words. A note by when it
  // was last edited and its state; a gem, page or card by its updated time; a task by the fields a person changes
  // (never the app's own reminder clocks); a thought by its words.
  const TASK_STAMP = ['title', 'notes', 'status', 'due_at', 'all_day', 'recurrence', 'priority', 'deadline_at', 'project_id', 'subtasks']
  handle('undo:stamps', (things: { type: string; id: string }[]) => (Array.isArray(things) ? things : []).map(({ type, id }) => {
    const row = type === 'capture' ? db.prepare('select edited_at, status, body from captures where id = ?').get(id)
      : type === 'task' ? ((task) => task && TASK_STAMP.map((key) => task[key] ?? null))(db.prepare('select * from tasks where id = ?').get(id) as Record<string, unknown> | undefined)
      : type === 'gloss' ? db.prepare('select body from glosses where id = ?').get(id)
      : db.prepare('select updated_at, body, prompt, binned_at, archived_at from nuggets where id = ?').get(id)
    return row ? createHash('sha1').update(JSON.stringify(row)).digest('base64') : null
  }))
  handle('wordnet:define', (word: string) => defineWord(String(word ?? '')))
  handle('export:preview', () => bookCopy().preview)
  // --- export: everything as plain text and JSON, in a folder you choose
  handle('export', async () => {
    const { filePaths } = await dialog.showOpenDialog({ title: 'Export everything to…', properties: ['openDirectory', 'createDirectory'] })
    if (!filePaths[0]) return null
    // The beam turns in every window while it is written out.
    // “Stop” (main/jobs.ts): the folder this export made is taken away again.
    const signal = begin('export')
    return busy(async () => {
      // A folder of its own each time: a second export on one day is "… 2", so a stopped one never touches the first.
      const stem = SANDBOX ? `${APP_NAME} sandbox export ` : `${APP_NAME.toLowerCase()}-`
      const named = join(filePaths[0], `${stem}${dayKey()}`)
      let folder = named
      for (let k = 2; await readdir(folder).then(() => true, () => false); k++) folder = `${named} ${k}`
      // Written under a name that says it is not done, and renamed to its own name only once every file is in and
      // counted: Haligtree quit or the Mac losing power mid-export leaves "… (unfinished)", never a folder that looks
      // whole. One an earlier export of this app left in this folder is taken away first: only a name this export
      // makes ("haligtree-2026-11-25 2 (unfinished 4321)"), never another app's folder that happens to end alike.
      const leftover = new RegExp(`^${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\d{4}-\\d{2}-\\d{2}( \\d+)? \\(unfinished \\d+\\)$`)
      for (const name of await readdir(filePaths[0]).catch(() => [] as string[]))
        if (leftover.test(name) && !name.endsWith(` (unfinished ${process.pid})`)) await rm(join(filePaths[0], name), { recursive: true, force: true }).catch(() => undefined)
      const part = `${folder} (unfinished ${process.pid})`
      const stopped = async (): Promise<{ stopped: true }> => {
        await rm(part, { recursive: true, force: true }).catch(() => undefined)
        return { stopped: true }
      }
      try {
        await rm(part, { recursive: true, force: true })
        await mkdir(part, { recursive: true })
        // Every table, so nothing stays behind in the app: sessions, settings and all.
        const tables = (db.prepare("select name from sqlite_master where type = 'table' and name not like 'sqlite_%'").all() as { name: string }[]).map((row) => row.name)
        const data = Object.fromEntries(tables.map((table) => [table, db.prepare(`select * from ${table}`).all()]))
        await writeFile(join(part, 'haligtree.json'), JSON.stringify(data, null, 2))
        const { files, preview } = bookCopy()
        for (const [name, text] of files) {
          if (signal.aborted) return stopped()
          const at = join(part, name)
          await mkdir(dirname(at), { recursive: true })
          await writeFile(at, text)
        }
        // The pictures and files the notes point at, one by one, so “Stop” ends it between two.
        // None kept yet is not a failure; a full disk or a folder that refuses is said, as for the notes.
        const assets = join(app.getPath('userData'), 'assets')
        const pictures = await cp(assets, join(part, 'assets'), { recursive: true, filter: () => !signal.aborted }).then(() => true, (error: NodeJS.ErrnoException) => {
          if (error?.code === 'ENOENT') return true
          if (/^(ENOSPC|EDQUOT|EACCES|EPERM|EROFS)$/.test(error?.code ?? '')) throw error
          return false
        })
        if (signal.aborted) return stopped()
        // Counted before it is called done: every note file there, and every picture the book keeps.
        const written = (await readdir(part, { recursive: true })).map(String)
        const notes = written.filter((name) => name.endsWith('.md')).length
        const want = [...files.keys()].filter((name) => name.endsWith('.md')).length
        const kept = existsSync(assets) ? (await readdir(assets)).filter((name) => !/\.(tmp|part)$/.test(name)).length : 0
        const copied = existsSync(join(part, 'assets')) ? (await readdir(join(part, 'assets'))).length : 0
        if (notes !== want) throw Object.assign(new Error(`only ${notes} of ${want} notes were written`), { code: 'EBADCOPY' })
        await rename(part, folder)
        const checked = { files: notes, pictures: copied, notes: preview.notes, pages: preview.pages, gems: preview.gems, decks: preview.decks }
        return pictures && copied >= kept ? { folder, checked } : { folder, pictures: false, checked }
      } catch (error) {
        await rm(part, { recursive: true, force: true }).catch(() => undefined)
        console.error('Export failed:', error)
        return { failed: why(error, 'the folder you chose', 'the export') }
      }
    }).finally(() => endJob('export', signal))
  })

  // --- related: the notes that share tags with this one
  // Each note's tags in a table of this connection's own, kept true by
  // triggers as notes are written, so asking is one indexed query rather than
  // reading every note. Temporary: nothing on disk, built on first use.
  // A new note's tags are read as it is made. A note saved again only loses its old ones there and is marked due
  // (`note_tag_due`): they are read again by the reading thread before the next ask is answered (`fresh`, below).
  // Read inside the write, as they were, every save of a long note rebuilt the whole note on main's one thread
  // to look for its tags, once any note's related ones had been asked for.
  db.function('note_tags', (title, body) => JSON.stringify(noteTags(title, body)))
  db.function('kept_tags', (fields) => JSON.stringify(tagsKept(fields)))
  // Made the first time it is asked for, its tags read by the reading thread too: that is every note's words, and read
  // here, eight notes a turn, the first note opened of the day held every window 110 ms in one go at one note of 4 MB, 270 in all (23 Dec).
  // Its triggers come first, so a note written while it is read is kept true by them: one made since has its tags
  // already, one saved again is due. The rows go in a few at a time, never over 8 ms at once. Whoever asks waits for all of it.
  let indexing: Promise<void> | null = null
  const index = (): Promise<void> => (indexing ??= (async () => {
    // The tables these rules change are named without `temp.`: a rule of this connection's own finds them there
    // first, and SQLite as Node ships it (3.51) takes no schema name on a table changed inside a rule.
    const fill = (type: string, row: string): string => `insert into note_tag select ${row}.id, ${type}, value from json_each(note_tags(${row}.title, ${row}.body)); insert into note_tag select ${row}.id, ${type}, value from json_each(kept_tags(${row}.fields)) where value not in (select value from json_each(note_tags(${row}.title, ${row}.body)))`
    // `at` tells one marking of a note from the next, so tags read for words since written over are not kept.
    const due = (type: string): string => `delete from note_tag where id = old.id; insert or replace into note_tag_due (id, type, at) values (new.id, ${type}, (select coalesce(max(at), 0) + 1 from temp.note_tag_due))`
    const out = 'delete from note_tag where id = old.id; delete from note_tag_due where id = old.id'
    db.exec(`create temp table note_tag (id text not null, type text not null, tag text not null);
      create index temp.note_tag_by_tag on note_tag(tag);
      create index temp.note_tag_by_id on note_tag(id);
      create temp table note_tag_due (id text primary key, type text not null, at integer not null);
      create temp trigger note_tag_capture_in after insert on main.captures begin ${fill("'capture'", 'new')}; end;
      create temp trigger note_tag_capture_edit after update of title, body, fields on main.captures begin ${due("'capture'")}; end;
      create temp trigger note_tag_capture_out after delete on main.captures begin ${out}; end;
      create temp trigger note_tag_gem_in after insert on main.nuggets begin ${fill('new.tier', 'new')}; end;
      create temp trigger note_tag_gem_edit after update of title, body, tier, fields on main.nuggets begin ${due('new.tier')}; end;
      create temp trigger note_tag_gem_out after delete on main.nuggets begin ${out}; end;`)
    const all = await askReader('related:all', [])
    const add = db.prepare(`insert into temp.note_tag (id, type, tag) select ?1, ?2, value from json_each(?3)
      where not exists (select 1 from temp.note_tag where id = ?1) and not exists (select 1 from temp.note_tag_due where id = ?1)`)
    let since = performance.now()
    for (const { id, type, tags } of all) {
      add.run(id, type, JSON.stringify(tags))
      if (performance.now() - since < 8) continue
      await new Promise((done) => setImmediate(done))
      since = performance.now()
    }
  })())
  // Ranked by the tags they share, a rare tag worth more than a common one
  // (one on 3 notes says more than one on 300), then the newest. An alias
  // counts as its tag. Notes linked either way are left out after: the panel
  // lists them above already.
  const RELATED = `
    with mine as (select distinct coalesce(m.alias_of, t.tag) as tag from note_tag t left join tag_meta m on m.tag = t.tag where t.id = :id),
    spelled as (select tag as raw, tag from mine union select m.tag, m.alias_of from tag_meta m join mine on mine.tag = m.alias_of),
    alive as (
      select distinct t.id, t.type, s.tag from note_tag t join spelled s on s.raw = t.tag
      where case when t.type = 'capture'
        then exists (select 1 from captures c where c.id = t.id and c.status != 'discarded' and c.archived_at is null)
        else exists (select 1 from nuggets n where n.id = t.id and n.archived_at is null and n.superseded_by is null and n.tier not in ('card', 'deck')) end
    ),
    spread as (select tag, count(*) as n from alive group by tag)
    select a.type, a.id, sum(1.0 / ln(1 + s.n)) as score, json_group_array(json_array(s.tag, s.n)) as shared
      from alive a join spread s using (tag) where a.id != :id group by a.id order by score desc limit 60`
  // The notes saved since their tags were last read (`note_tag_due`) have them read again, by the reading thread,
  // and kept here: a row or two written, nothing read on this thread.
  const fresh = async (): Promise<void> => {
    // Twice at most: a note saved again while its tags were being read stays due, and is read once more.
    for (let round = 0; round < 2; round++) {
      const due = db.prepare('select id, type, at from temp.note_tag_due').all() as { id: string; type: string; at: number }[]
      if (!due.length) return
      await Promise.all(due.map(async (one) => {
        const tags = await askReader('related:tags', [one.type === 'capture' ? 'captures' : 'nuggets', one.id])
        // Saved again meanwhile: these are not its tags any more, and it is still due.
        if (!db.prepare('delete from temp.note_tag_due where id = ? and at = ?').run(one.id, one.at).changes) return
        db.prepare('delete from temp.note_tag where id = ?').run(one.id)
        const add = db.prepare('insert into temp.note_tag (id, type, tag) values (?, ?, ?)')
        for (const tag of tags ?? []) add.run(one.id, one.type, tag)
      }))
    }
  }
  let related: ReturnType<typeof db.prepare> | undefined
  let detail: ReturnType<typeof db.prepare> | undefined
  handle('related', async (id: string) => {
    await index()
    await fresh()
    // Prepared on first use: some columns it reads are added after this runs.
    related ??= db.prepare(RELATED)
    detail ??= db.prepare(`select id, ${LABEL} as title, body, private, coalesce(edited_at, captured_at) as at from captures where id in (select value from json_each(?))
      union all select id, title, body, private, coalesce(updated_at, created_at) from nuggets where id in (select value from json_each(?))`)
    const ranked = related.all({ id }) as { type: string; id: string; score: number; shared: string }[]
    const ids = JSON.stringify([id, ...ranked.map((row) => row.id)])
    const rows = new Map((detail.all(ids, ids) as { id: string; title: string; body: string | null; private: number; at: string }[]).map((row) => [row.id, row]))
    const mine = rows.get(id)?.body ?? ''
    const { held } = gate()
    // A capture kept as a gem is said once, as the gem: the two carry the same words and tags.
    const kept = new Set((db.prepare('select capture_id from nuggets where capture_id is not null and id in (select value from json_each(?))').all(ids) as { capture_id: string }[]).map((row) => row.capture_id))
    return ranked
      .filter((one) => !kept.has(one.id))
      .map((one) => ({ ...one, ...rows.get(one.id)! }))
      // Linked either way, an id in the other's words; private, when hidden.
      .filter((row) => row.title !== undefined && !(row.body ?? '').includes(id) && !mine.includes(row.id) && !(held && row.private))
      // Equal scores, the newest first.
      .sort((a, b) => b.score - a.score || String(b.at).localeCompare(String(a.at)))
      .slice(0, 12)
      .map((row) => {
        const text = cardWords(row.body ?? '')
        // A few words after the name, tags out: the card names them below.
        // Nothing after the name (a card whose words are its name): its words all the same, never an empty box (26 Nov).
        const lines = withoutTags(text, ' ').split('\n').map((line) => line.trim()).filter(Boolean)
        const excerpt = cut((lines.some((line) => line !== row.title.trim()) ? lines.filter((line) => line !== row.title.trim()) : lines).join(' '), 220)
        // Rarest first, the ones that say the most.
        const shared = (JSON.parse(row.shared) as [string, number][]).sort((a, b) => a[1] - b[1]).map(([tag]) => tag)
        return { type: row.type, id: row.id, title: row.title, excerpt, private: !!row.private, at: row.at, shared }
      })
  })
}

/** Today's review queue, set once the handlers are registered; the badge counts it too. */
let reviewQueue: () => unknown[] = () => []
/** The same cards in the same order, by id, without what Review shows of each (cheap: for counts and Home). */
let reviewOrder: () => { id: string; first: boolean }[] = () => []
/** How many cards it holds, kept until it can have changed. */
let reviewCount: () => number = () => 0
/** For a card's row, its deck's own retention, or null for the one in Settings. */
let retentionOf: () => (row: Record<string, unknown>) => number | null = () => () => null
let quizCard: (id: string) => Record<string, unknown> | null = () => null
/** The cards due now, in Review's order, for the Feed's quiz posts. */
export const dueCards = (): { id: string }[] => reviewOrder()
/** One card with its grades' next dates, as Review shows it. */
export const cardForQuiz = (id: string): Record<string, unknown> | null => quizCard(id)

/** What the menu bar says: reviews due, and whether safe mode is on. */
export function badge(): { due: number; tasks: number; safe: boolean } {
  const n = reviewCount()
  // Quiet push: a task whose time has come is counted in the menu bar, unless
  // it is set to pull, where it only rises in Today.
  // A task's own level wins: a pull one is never counted, a quiet or alert one always is.
  // It counts what is due now (a time that has come), so the menu bar says "due now",
  // never a number to match against Today's; "Waiting on" ones are someone else's move.
  // One on hold or hidden until a later day is in no list, so it is not counted either.
  const tasks = (database()
    .prepare(`select count(*) n from tasks where status = 'open' and coalesce(waiting_on, '') = '' and held_at is null and not ${RESTING} and (? or snoozed_until is null or snoozed_until <= date('now', 'localtime')) and ${ALERT_AT} <= ? and coalesce(notify, ?) != 'pull'`).get(settings().showSnoozed ? 1 : 0, now(), settings().notify) as { n: number }).n
  return { due: n, tasks, safe: settings().safeMode }
}

/**
 * The review reminder, once a day at the time set in Settings: a Mac
 * notification saying how many cards are due and about how long they take,
 * which opens Review. Silent in safe mode and quiet hours, and when nothing
 * is due; up to two hours late if Haligtree was not running at the time. Gives
 * back what it said, or null.
 */
function remindNow(): string | null {
  const { reviewReminder: at, sounds } = settings()
  if (!at || !/^\d{2}:\d{2}$/.test(at)) return null
  const [hours, minutes] = at.split(':').map(Number)
  const set = new Date().setHours(hours, minutes, 0, 0)
  const { blackout, held } = gate()
  if (blackout || held) return null
  const db = database()
  // Asked again: an hour after the first (or when “In an hour” runs out), once, the same day, while cards still wait.
  const again = db.prepare("select day from nudges where key = 'review-again'").get() as { day: string } | undefined
  if (again && Date.parse(again.day) <= Date.now()) {
    db.prepare("delete from nudges where key = 'review-again'").run()
    const waiting = reviewCount()
    if (!waiting || dayKey(again.day) !== dayKey()) return null
    const said = `${plural(waiting, 'card')} still waiting`
    if (!nudgeTold({ kind: 'review', text: said, again: true }) && Notification.isSupported()) {
      const note = new Notification({ title: 'Still time to review', body: said, silent: !sounds })
      note.on('click', () => void ipcMain.emit('home:open', {}, 'view', 'review'))
      note.show()
    }
    return said
  }
  if (Date.now() < set || Date.now() - set > 2 * 3600000) return null
  const day = dayKey()
  if ((db.prepare("select day from nudges where key = 'review-reminder'").get() as { day: string } | undefined)?.day === day) return null
  const cards = reviewCount()
  if (!cards) return null
  db.prepare("insert or replace into nudges (key, day) values ('review-reminder', ?)").run(day)
  const ms = (db.prepare('select avg(min(ms, 60000)) as ms from (select ms from review_log where ms is not null order by reviewed_at desc limit 200)').get() as { ms: number | null }).ms
  const time = minutesFor(cards, ms)
  const text = `${plural(cards, 'card')}, about ${plural(time, 'minute')}`
  // Haligtree's card, with Review now and In an hour; left alone, it asks once more in an hour.
  db.prepare("insert or replace into nudges (key, day) values ('review-again', ?)").run(new Date(Date.now() + 3600_000).toISOString())
  // The Mac's own notification only when the card cannot be seen (the screen locked): one reminder, not two.
  if (!nudgeTold({ kind: 'review', text, again: false }) && Notification.isSupported()) {
    const note = new Notification({ title: 'Time to review', body: `${text}. They keep, if now is not a good time.`, silent: !sounds })
    // Opens Review in the main window, the way any other part of Haligtree sends you there.
    note.on('click', () => void ipcMain.emit('home:open', {}, 'view', 'review'))
    note.show()
  }
  return text
}

/** The colours a goal can wear, in the order new goals are given them: the names a tag's colours use. */
export const GOAL_COLORS = ['blue', 'orange', 'green', 'purple', 'pink', 'yellow', 'red', 'brown']
/** The first colour no open goal wears yet; once all are worn, the one fewest wear. */
function freeGoalColor(): string {
  const worn = database().prepare("select goal_color as color, count(*) as n from nuggets where tier = 'goal' and closed_at is null and goal_color is not null group by goal_color").all() as { color: string; n: number }[]
  const count = (color: string): number => worn.find((one) => one.color === color)?.n ?? 0
  return [...GOAL_COLORS].sort((a, b) => count(a) - count(b))[0]
}

/**
 * When a goal was last worked on, as SQL for the goal whose id is `id`: its own newest log, or the newest thing done on a
 * task that is a step toward it (made a step, a thought in its log, a focus session ended on it, ticked done). Its
 * tasks' updates are its logs (the owner, 6 Dec), so a goal worked on only through its tasks is never called untouched.
 */
export const goalTouched = (id: string): string => `nullif(max(
    coalesce((select max(created_at) from glosses where item_id = ${id}), ''),
    coalesce((select max(coalesce(goal_linked_at, created_at)) from tasks where goal_id = ${id} and status != 'dropped'), ''),
    coalesce((select max(at) from (${goalWork(id)})), '')), '')`

/** An open goal, as the menu bar, nudges and milestones read it. */
export type OpenGoal = { id: string; title: string; goalAt: string; goalFrom: string; private: number; createdAt: string; lastLog: string | null; beacon: 'always' | 'sometimes' | 'off' | null }
/** The goals still open (not settled, not archived), nearest first. */
export function openGoals(): OpenGoal[] {
  return database().prepare(`select id, title, goal_at as goalAt, goal_from as goalFrom, private, created_at as createdAt, goal_beacon as beacon,
      ${goalTouched('nuggets.id')} as lastLog
    from nuggets where tier = 'goal' and closed_at is null and archived_at is null and goal_at is not null order by goal_at, created_at`).all() as OpenGoal[]
}

/** Flip safe mode from outside a window: the menu bar. */
export function toggleSafeMode(): boolean {
  const on = !settings().safeMode
  database().prepare("insert or replace into settings (key, value) values ('safeMode', ?)").run(JSON.stringify(on))
  safeModeTold(on)
  changed()
  return on
}

/** The session running now, if any, for the menu bar. */
/**
 * Ten more minutes (or `ms`) on the session or break running with a length
 * (that one by `id`, or the newest): from its planned end, or from now once
 * past it. The pill's “+10 min”, its menu, ⌘K and ⌃⌥⌘= all come here, so each
 * is logged the same way. The new planned length, or false with nothing to extend.
 */
export function extendRunning(ms: number, id?: string): number | false {
  const db = database()
  // Not said which (⌃⌥⌘= from anywhere): the one on the pill.
  const which = id ?? (onTop(db.prepare(allRunning()).all() as (Running & { id: string })[], Date.now())?.id ?? '')
  const row = db.prepare('select id, started_at, planned_ms, paused_ms, paused_at from sessions where ended_at is null and planned_ms > 0 and id = ?').get(which) as { id: string; started_at: string; planned_ms: number; paused_ms: number; paused_at: string | null } | undefined
  if (!row || !(ms > 0)) return false
  const at = Date.now()
  // Pressed after time is up: the active minutes past the end count at once, the idle ones go in with the pauses.
  overIntoWorked(db, row.id, at)
  row.paused_ms = (db.prepare('select paused_ms from sessions where id = ?').get(row.id) as { paused_ms: number }).paused_ms
  const worked = at - new Date(row.started_at).getTime() - row.paused_ms - (row.paused_at ? at - new Date(row.paused_at).getTime() : 0)
  const planned = Math.max(row.planned_ms, worked) + ms
  db.prepare('update sessions set planned_ms = ?, extended_ms = extended_ms + ? where id = ?').run(planned, planned - row.planned_ms, row.id)
  changed()
  return planned
}

export function activeSession(): { title: string; startedAt: string } | null {
  return (database()
    .prepare("select coalesce(t.title, s.goal, 'Focus') as title, s.started_at as startedAt from sessions s left join tasks t on t.id = s.task_id where s.ended_at is null and (t.id is not null or s.kind = 'focus') order by s.started_at desc limit 1")
    .get() as { title: string; startedAt: string } | undefined) ?? null
}

// --- Home: what comes back to you, read in one go -------------------------


/**
 * Home's shelves in one read, and nothing written while reading: unlike a
 * hint or a memory card, looking at Home never counts as being shown
 * something. Opens are kept by `home:opened`, one row per note.
 */
export function registerHome(): void {
  const db = database()
  db.exec('create table if not exists note_opens (id text primary key, type text not null, at text not null)')
  // Written at every note opened, and in no list or search: it leaves the book's stamp where it was (captures.ts),
  // or search read every note again after each one opened.
  // Which days each note was opened on and stayed open in front of you (lib/notes.ts STAYS), one row a day (note_opens
  // keeps only the latest, at once): so a digest can say which note came back most (wrap-book.ts). Only from the day this table was made; nothing is read back from before.
  db.exec('create table if not exists note_open_days (id text not null, day text not null, primary key (id, day))')
  // And when that day it first was (23 Dec), for the week by the hour (book-charts.ts); a day kept before then has none and is in none.
  try { db.exec('alter table note_open_days add column at text') } catch { /* Already there. */ }
  ipcMain.handle('haligtree:home:opened', (_event, type: string, id: string) => {
    quietly(() => db.prepare('insert into note_opens (id, type, at) values (?, ?, ?) on conflict(id) do update set at = excluded.at, type = excluded.type').run(id, type, now()))
    // A page read in the reader is opened: a link of yours naming it leaves Writing's "To read" (link-opens.ts).
    if (type === 'web') linkOpened(id)
  })
  ipcMain.handle('haligtree:home:stayed', (_event, id: string) => void quietly(() => db.prepare('insert or ignore into note_open_days (id, day, at) values (?, ?, ?)').run(id, dayKey(), now())))
  // The notes opened most lately, newest first, for the sidebar's Recent group and
  // the Recent page (every one): looked up one by one, never the whole shelf, and only those still there.
  ipcMain.handle('haligtree:home:recent-opened', (_event, limit: number) => {
    const want = Math.max(1, Number(limit) || 6)
    const capture = db.prepare(`select id, 'capture' as type, ${LABEL} as title, kind, private from captures where id = ? and status != 'discarded' and archived_at is null`)
    const gem = db.prepare(`select id, tier as type, gem_name(title, body) as title, kind, private from nuggets where id = ? and archived_at is null and superseded_by is null and tier not in ('card')`)
    const found: { id: string; type: string; title: string; kind: string | null; private: number; at?: string }[] = []
    // A PDF opened in the reader, kept as its pane's `src|name`: called as its pane calls it (bookName), by that name.
    const pdf = (focus: string): (typeof found)[number] => {
      const at = focus.indexOf('|')
      const [src, name] = at < 0 ? [focus, ''] : [focus.slice(0, at), focus.slice(at + 1)]
      const title = (db.prepare("select title from pdf_titles where src = ?").get(src) as { title: string } | undefined)?.title
      return { id: focus, type: 'pdf', title: bookName(src, name, title), kind: null, private: 0 }
    }
    // A web page opened in the reader, by its link: named by the article kept of it, else its site.
    const web = (href: string): (typeof found)[number] => {
      const title = (db.prepare('select title from web_articles where href = ?').get(href) as { title: string } | undefined)?.title
      return { id: href, type: 'web', title: title || siteAt(href) || 'Article', kind: null, private: 0 }
    }
    for (const open of db.prepare('select id, type, at from note_opens order by at desc').iterate() as Iterable<{ id: string; type: string; at: string }>) {
      const row = open.type === 'pdf' ? pdf(open.id) : open.type === 'web' ? web(open.id) : ((open.type === 'capture' ? capture : gem).get(open.id) as (typeof found)[number] | undefined)
      if (row) found.push({ ...row, at: open.at })
      if (found.length >= want) break
    }
    return found
  })

  // Home is read on the reading thread (book-home.ts): it reads every note. What only main knows goes with the ask.
  const { returning } = bookHome(db)
  ipcMain.handle('haligtree:returning', () => returning().filter((one) => !(gate().held && one.private)))
  // In the box, as a hint would come: each at most once a day, never private, never in quiet hours.
  ipcMain.handle('haligtree:returning:hint', () => {
    const { blackout, held } = gate()
    if (blackout || held) return null
    const shown = new Set((db.prepare('select nugget_id as id from hint_events where shown_at >= ?').all(new Date(startOfDay()).toISOString()) as { id: string }[]).map((row) => row.id))
    return returning().find((row) => !row.private && !shown.has(row.id)) ?? null
  })

  ipcMain.handle('haligtree:home', () => {
    const { blackout, held } = gate()
    // Due is Review's own list, its daily limit and paused tags kept, so Home never offers a card Review would not.
    const due = timed('haligtree:home, what is due', () => reviewOrder().slice(0, 12).map((one) => one.id))
    return askReader('home', [{ blackout, hidePrivate: held, due }])
  })

}
