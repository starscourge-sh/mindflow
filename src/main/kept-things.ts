import { existsSync, mkdirSync } from 'fs'
import { join } from 'path'
import { randomUUID } from 'crypto'
import type { DatabaseSync } from 'node:sqlite'
import { keepLinkFacts } from './link-facts.ts'

/**
 * Kept things (the owner, 19 Dec 2026, docs/product/kept-things-plan.md): everything kept is a note, one `captures` row
 * each, and a gem is a note marked to remember. No Electron in here, so a test runs the move on a book of its own
 * (test/kept-things.test.ts); kept-things-start.ts runs it at start.
 *
 * How a note says what it is:
 * - `remembered_at`: the mark. Set, the note is a gem: in Gems, the Feed, Home and hints. `mode` says how it comes back
 *   ('encounter', shown; 'pushed', asked).
 * - `kind`: 'note', 'quote', 'word' (a term: its first line the term, its meaning its "Meaning or answer" property, its body the person's own), 'link', 'passage' (a line
 *   pulled from a note, PDF or web page), 'question' (its first line the question, its body the thinking).
 * - A passage says where it came from: `origin_id`, the note it was lifted from; `pdf_highlights.gem_id`, the PDF or
 *   EPUB place; `page_url`, the web page. It lives in the book's Passages folder (`passagesFolder`).
 * - A question: `closed_at` and `closed_how` ('answered' or 'let go'), `answer`, `question_pinned_at`. Its clues are links
 *   in its body to the notes and passages themselves (noteLink), never copies; a clue typed in is a line of its body.
 * - Gems' own groups ("Your groups"): `gem_group_id` and `gem_group_order`, a `note_groups` row of the list 'nugget'
 *   with `folder` 0. Today's gem folders became such groups.
 * - A gem that was a card (it had a prompt) keeps its card: a `nuggets` row of the tier 'card' whose `capture_id` is the
 *   note, holding the prompt, the answer it was reviewed on and its whole review history.
 *
 * Goals, cards and decks stay in `nuggets`.
 */

export const KEPT_THINGS_VERSION = 9

/** The columns a note gains to hold all a gem or a question had. Added at every start too (captures.ts), so a new book has them.
 *  `question_was`: how a note made a question was before (its status, name), so taking it back puts it back. */
export const KEPT_COLUMNS = ['remembered_at text', 'mode text', 'passage text', 'closed_at text', 'closed_how text', 'answer text',
  'question_pinned_at text', 'superseded_by text', 'context text', 'why text', 'kept_at text', 'gem_group_id text', 'gem_group_order real',
  'group_id text', 'group_order real', 'source_at text', 'revisions integer not null default 0', 'starred_at text', 'last_visited_at text',
  'origins text', 'written_from text', 'question_was text']

/** Where a marked note is: the one test every reader of gems uses. `alias` names the captures row (`c.`), or none. */
export const remembered = (alias = ''): string => `${alias}remembered_at is not null`
/** A gem as Gems, the Feed and Home list it: marked, not in the Bin. */
export const GEM_NOTE = "remembered_at is not null and status != 'discarded'"
/** Words lifted out of a note, a PDF or a web page, kept in the Passages folder: a passage, or a quote or term picked
 *  as one (kind is the only difference: it stays a quote or a term, saying where it came from as a passage does).
 *  What goes with the folder, and with its note to another book. */
export const LIFTED_NOTE = "(kind = 'passage' or (kind in ('quote', 'word') and coalesce(passage, origin_id, page_url) is not null))"
export const isLifted = (row: { kind?: unknown; passage?: unknown; origin_id?: unknown; page_url?: unknown }): boolean =>
  row.kind === 'passage' || ((row.kind === 'quote' || row.kind === 'word') && (row.passage ?? row.origin_id ?? row.page_url) != null)
/**
 * Whether a note of this kind is the person's own words, a page of theirs: never a quote or a passage, which are lines
 * somebody else wrote. The one answer for every count of what was written and every “line you wrote” (the digest took a
 * passage for the person's own words, and Stats a quote for a page they wrote). `OWN_NOTE` asks it of a row.
 */
export const ownWords = (kind: string): boolean => kind !== 'quote' && kind !== 'passage'
export { OWN_NOTE } from './kinds.ts'
/** A question as the Questions view lists it. */
export const QUESTION_NOTE = "kind = 'question' and status != 'discarded'"

/** What the move did, kept as the setting `keptThings`. */
export interface KeptThings {
  at: string
  /** Each moved gem or question's id, and the note it is now (its own id, or the note it was made from). */
  moved: Record<string, string>
  /** Notes made by the move (a markdown copy is owed each). */
  made: string[]
  /** The cards made for gems that were asked (old gem id: card id). */
  cards: Record<string, string>
  passages: number
  questions: number
  merged: number
  /** Gems made notes of their own: no note behind them to fold into (made in Review, typed in Gems, or their note
   *  gone), or one that could not take it (binned, or already holding another gem). Not passages, not questions. */
  own: number
  groups: number
  /** Terms whose meaning moved from the property into the body. */
  meanings: number
  /** An imported deck's cards that were shown in Gems, back on their deck's shelf as its cards. */
  shelved: number
  backup: string | null
}

export type KeptThingsResult = { moved: true; done: KeptThings } | { moved: false; why: string }

const count = (db: DatabaseSync, sql: string, ...args: (string | number | null)[]): number => Number((db.prepare(sql).get(...args) as { n: number | bigint }).n)
const columnsOf = (db: DatabaseSync, table: string): Map<string, string | null> =>
  new Map((db.prepare(`select name, dflt_value as dflt from pragma_table_info('${table}')`).all() as { name: string; dflt: string | null }[]).map((one) => [one.name, one.dflt]))
const today = (): string => new Date().toLocaleDateString('sv')

type Doc = { type?: string; text?: string; attrs?: Record<string, unknown>; content?: Doc[] }
const parse = (body: string | null | undefined): unknown => {
  try {
    return JSON.parse(body ?? 'null')
  } catch {
    return body ?? null
  }
}
/** A body's words, as plain text, lines kept. */
export const plainOf = (body: string | null | undefined): string => {
  const value = parse(body)
  if (typeof value === 'string') return value
  const out: string[] = []
  const walk = (node: Doc | null | undefined, line: string[]): void => {
    if (!node || typeof node !== 'object') return
    if (typeof node.text === 'string') line.push(node.text)
    if (node.type === 'noteLink') line.push(String(node.attrs?.label ?? ''))
    for (const child of node.content ?? []) {
      if (child && ['paragraph', 'heading', 'blockquote', 'listItem', 'taskItem', 'codeBlock'].includes(String(child.type))) {
        const inner: string[] = []
        walk(child, inner)
        out.push(inner.join(''))
      } else walk(child, line)
    }
  }
  const top: string[] = []
  walk(value as Doc, top)
  if (top.length) out.unshift(top.join(''))
  return out.join('\n')
}
const firstLine = (body: string | null | undefined): string => plainOf(body).split('\n').map((one) => one.replace(/\s+/g, ' ').trim().toLowerCase()).find(Boolean)?.slice(0, 60) ?? ''

/**
 * A note's title when it has one of its own, or '' when it only says the note's first line again (all of it, or as much
 * as a title takes): a gem had to have a title, so each was given its first words, and the page of the note it became
 * said them twice, as its title and under it (22 Dec). With none, a note is named by its first line, as every note is.
 */
export function ownTitle(title: string | null | undefined, body: string | null | undefined): string {
  // Letters and digits only: a title drops the mark its line ends on, and the words' own bold and quote marks.
  const plain = (words: string): string => words.replace(/[^\p{L}\p{N}+]+/gu, ' ').trim().toLowerCase()
  const own = (title ?? '').trim()
  const said = plain(own)
  const line = plainOf(body).split('\n').map(plain).find(Boolean)
  return own === 'Untitled' || (line && (line === said || (said.length >= 60 && line.startsWith(said)))) ? '' : own
}
/** The notes given their first words as a title before that: each named by its first line now. Run at every start; with none left it changes nothing. */
function ownTitles(db: DatabaseSync): void {
  const named = db.prepare("select id, title, body from captures where named = 1 and remembered_at is not null and coalesce(source, '') = ''").all() as { id: string; title: string; body: string | null }[]
  const drop = db.prepare("update captures set title = '', named = 0 where id = ?")
  for (const one of named) if (!ownTitle(one.title, one.body)) drop.run(one.id)
}

const TAGS_ONLY = /^(#[^\s#]+\s*)+$/
/**
 * A term caught as its word with its meaning on the lines under it ("petrichor", then "The smell of rain on dry
 * earth."): the term stays its words, and the lines under it are its meaning, for its "Meaning or answer" property (the
 * owner, 19 Dec: a kind's facts are its properties). Anything under it that is not a line of words (a picture) stays in
 * its words, as does a line of #tags only. `value`: the body as read (a document, or plain words). No lines under it: no meaning, the body as it was.
 */
export function termOut(value: unknown): { body: unknown; meaning: string } {
  const none = { body: value, meaning: '' }
  if (typeof value === 'string') {
    const [first = '', ...rest] = value.split('\n').map((one) => one.trim()).filter(Boolean)
    const meaning = rest.filter((one) => !TAGS_ONLY.test(one)).join('\n')
    const tags = rest.filter((one) => TAGS_ONLY.test(one))
    return meaning ? { body: [first, ...tags].join('\n\n'), meaning } : none
  }
  const doc = value as Doc | null
  if (!doc || typeof doc !== 'object' || !Array.isArray(doc.content)) return none
  const words = (block: Doc): string => plainOf(JSON.stringify(block)).trim()
  const at = doc.content.findIndex((block) => words(block))
  if (at < 0) return none
  // A line under it in the same paragraph (⇧↵) is a line under it too.
  const first = doc.content[at]
  const inline = first.content ?? []
  const cut = first.type === 'paragraph' ? inline.findIndex((one) => one.type === 'hardBreak') : -1
  const rest = cut < 0 ? '' : inline.slice(cut + 1).map((one) => (one.type === 'hardBreak' ? '\n' : one.type === 'noteLink' ? String(one.attrs?.label ?? '') : String(one.text ?? ''))).join('').split('\n').map((one) => one.trim()).filter(Boolean).join('\n')
  const term = cut < 0 ? first : { ...first, content: inline.slice(0, cut) }
  const under = doc.content.slice(at + 1)
  // The app's own caption (`saidFrom`: Wikipedia's lines, "Met again in …") is not the person's meaning: it stays in the words.
  const isMeaning = (block: Doc): boolean => block.type === 'paragraph' && !block.attrs?.saidFrom && !TAGS_ONLY.test(words(block))
  const meaning = [rest, ...under.filter(isMeaning).map(words)].filter(Boolean).join('\n\n')
  return meaning ? { body: { ...doc, content: [...doc.content.slice(0, at), term, ...under.filter((block) => !isMeaning(block))] }, meaning } : none
}

/** A body as a document's blocks: a document's own, or a string's lines as paragraphs. */
const blocksOf = (body: string | null | undefined): Doc[] => {
  const value = parse(body)
  if (value && typeof value === 'object' && Array.isArray((value as Doc).content)) return (value as Doc).content!
  const text = typeof value === 'string' ? value : ''
  return text.split(/\n{2,}/).map((one) => one.trim()).filter(Boolean).map((one) => paragraph(one))
}
const paragraph = (text: string): Doc => ({ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] })

/** Today's words for the Passages folder's note (app-made, said as the app). */
export const PASSAGES_NOTE = {
  title: 'About this folder',
  words: [
    'Passages are the lines you kept from your notes, PDFs and web pages. Each one is a note of its own, linked to the place it came from.',
    'Haligtree keeps them here so Writing stays yours. Delete one here and its gem goes with it, and its mark in the place it came from.'
  ]
}

/**
 * The book's Passages folder: the one the app remembers (the setting `passagesFolder`), made with its note the first
 * time a passage needs it. A folder deleted or gone is made again. Hidden from Writing until Writing's menu shows it
 * (the setting `showPassages`, off).
 */
export function passagesFolder(db: DatabaseSync, at = new Date().toISOString()): string {
  const kept = (db.prepare("select value from settings where key = 'passagesFolder'").get() as { value: string } | undefined)?.value
  let id: string | null = null
  try { id = kept ? (JSON.parse(kept) as string) : null } catch { id = null }
  if (id && db.prepare("select 1 from note_groups where id = ? and list = 'folders'").get(id)) return id
  id = randomUUID()
  const groups = columnsOf(db, 'note_groups')
  db.prepare(`insert into note_groups (id, list, name, folder, created_at${groups.has('side') ? ', side' : ''}) values (?, 'folders', 'Passages', 1, ?${groups.has('side') ? ", 'writing'" : ''})`).run(id, at)
  db.prepare("insert or replace into settings (key, value) values ('passagesFolder', ?)").run(JSON.stringify(id))
  const doc = { type: 'doc', content: PASSAGES_NOTE.words.map((one) => paragraph(one)) }
  db.prepare(`insert into captures (id, number, title, kind, status, body, captured_at, named, folder_id)
    values (?, (select coalesce(max(number), 0) + 1 from captures), ?, 'note', 'filed', ?, ?, 1, ?)`).run(randomUUID(), PASSAGES_NOTE.title, JSON.stringify(doc), at, id)
  return id
}

/** What a card put away with its note says it is (`archived_was`), so only those come back with it. */
export const WITH_NOTE = '{"with":"note"}'
/**
 * Kept things at the start of the app (kept-things-start.ts): the book moved once, then the triggers that keep a
 * note's cards with it laid down. Run once every table and column is there: the triggers name the cards' columns
 * (`nuggets.tier`, `line_of`, `archived_was`), which other steps of the start add, so made any earlier a brand-new
 * book could not open ("no such column: tier").
 */
export function keptThingsStart(db: DatabaseSync, options: Parameters<typeof keptThings>[1]): KeptThingsResult {
  const told = keptThings(db, options)
  liftedKinds(db)
  ownTitles(db)
  keptTriggers(db)
  return told
}

/**
 * A quote lifted out of a note, a PDF or a web page is a quote, kept in Passages (kind is the only difference, kept
 * things): the move of 19 Dec made each a 'passage' saying it was a quote (`kind_was`), so Quotes, the Feed's voices and
 * a quote's source line never saw it. Each such note is made a true quote, its words, who said it, links, marks and
 * Remember as they were (the owner, 20 Dec: "yes"); a lifted term likewise a term. Run at every start; a book with
 * none left changes nothing. Gives back how many it changed.
 */
export function liftedKinds(db: DatabaseSync): number {
  const quotes = Number(db.prepare("update captures set kind = 'quote', kind_was = null where kind = 'passage' and kind_was = 'quote'").run().changes)
  // Terms the same (the owner, 20 Dec: "yes"): each a term again, its meaning in its "Meaning or answer" and, marked, its
  // card, as the move makes every term.
  const terms = (db.prepare("select id from captures where kind = 'passage' and kind_was = 'word'").all() as { id: string }[]).map((one) => one.id)
  for (const id of terms) {
    db.prepare("update captures set kind = 'word', kind_was = null where id = ?").run(id)
    meaningOut(db, id)
    termCard(db, id)
  }
  return quotes + terms.length
}

/**
 * A term's meaning out of its words into its "Meaning or answer" (`definition`), as a term caught with its meaning under
 * it is kept (captures.ts `insert`, `termOut`), when it has none there yet. Says whether it moved one.
 */
function meaningOut(db: DatabaseSync, id: string): boolean {
  const row = db.prepare("select body, fields from captures where id = ? and kind = 'word'").get(id) as { body: string | null; fields: string | null } | undefined
  if (!row) return false
  const fields = (parse(row.fields) ?? {}) as Record<string, unknown>
  if (String(fields.definition ?? '').trim()) return false
  const { body, meaning } = termOut(parse(row.body))
  if (!meaning) return false
  db.prepare('update captures set body = ?, fields = ? where id = ?').run(JSON.stringify(body), JSON.stringify({ ...fields, definition: meaning }), id)
  return true
}

/**
 * A note's own cards (a remembered term's, "Make a card", a gem that was asked) go away and come back with it: binned
 * or archived, its cards leave Review; back, they are back. One place, every writer (the Bin, Start fresh, an Undo).
 */
export function keptTriggers(db: DatabaseSync): void {
  const away = "(new.status = 'discarded' or new.archived_at is not null)"
  const was = "(old.status = 'discarded' or old.archived_at is not null)"
  db.exec(`create trigger if not exists note_cards_away after update of status, archived_at on captures when ${away} and not ${was}
    begin update nuggets set archived_at = coalesce(new.archived_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), archived_was = '${WITH_NOTE}'
      where tier = 'card' and capture_id = new.id and archived_at is null; end;
    create trigger if not exists note_cards_back after update of status, archived_at on captures when ${was} and not ${away}
    begin update nuggets set archived_at = null, archived_was = null where tier = 'card' and capture_id = new.id and archived_was = '${WITH_NOTE}'; end;`)
  // A card made from a note answers with the note's words as they are now: one whose answer is still the note's last
  // words follows each change; one whose answer you worded yourself (it differs) is yours and is left alone.
  db.exec(`create trigger if not exists note_card_answer after update of body on captures when new.body is not old.body
    begin update nuggets set body = new.body where tier = 'card' and capture_id = new.id and line_of is null and body is old.body; end;`)
}

/**
 * A term's term and meaning: its first line, and its "Meaning or answer" property (`definition`). Every kind's facts
 * live in its properties and only there; its words are the person's own (the owner, 19 Dec: "for terms, the body then
 * becomes the place i choose to brain dump about the thing").
 */
export function termOf(body: string | null | undefined, fields: string | null | undefined): { term: string; meaning: string } {
  // Its name: its first line, before a dash or colon on it ("Sonder: the sense that…" names Sonder).
  const first = plainOf(body).trim().split('\n')[0] ?? ''
  const term = ((/^(.+?)\s+[-—–:]\s+(.+)$/.exec(first) ?? /^(.+?):\s*(.+)$/.exec(first))?.[1] ?? first).trim()
  let meaning = ''
  try { meaning = String((JSON.parse(fields ?? 'null') as { definition?: unknown } | null)?.definition ?? '').trim() } catch { /* no properties */ }
  return { term, meaning }
}

/**
 * A marked term's card (the plan: "a term's card asks the first line and answers with the body"): made from the note
 * and kept in step with it on every save, as a note's "question :: answer" line keeps its card (line-cards.ts). A
 * term no longer marked, or with no meaning, keeps a card it was reviewed on (its history) and loses one never asked.
 * Gives back the card's id, or null.
 */
export function termCard(db: DatabaseSync, id: string, at = new Date().toISOString()): string | null {
  const note = db.prepare('select kind, body, fields, private, remembered_at as marked, status from captures where id = ?').get(id) as
    { kind: string; body: string | null; fields: string | null; private: number; marked: string | null; status: string } | undefined
  const card = db.prepare("select id, prompt, body, private, state from nuggets where tier = 'card' and capture_id = ? and line_of is null order by created_at, rowid limit 1").get(id) as
    { id: string; prompt: string | null; body: string | null; private: number; state: string | null } | undefined
  const { term, meaning } = termOf(note?.body, note?.fields)
  // A card asked in your own words ("Make a card", or one a gem had) is yours: never written over or taken away here.
  if (card && !/^What does “.*” mean\?$/s.test(card.prompt ?? '')) return card.id
  if (!note || note.kind !== 'word' || !note.marked || note.status === 'discarded' || !term || !meaning) {
    if (card && !card.state) db.prepare('delete from nuggets where id = ?').run(card.id)
    return card?.state ? card.id : null
  }
  const prompt = `What does “${term}” mean?`
  const answer = JSON.stringify(meaning)
  if (card) {
    if (card.prompt !== prompt || card.body !== answer || card.private !== note.private)
      db.prepare('update nuggets set prompt = ?, body = ?, title = ?, private = ?, updated_at = ? where id = ?').run(prompt, answer, term, note.private, at, card.id)
    return card.id
  }
  const made = randomUUID()
  db.prepare(`insert into nuggets (id, tier, kind, title, body, prompt, capture_id, origins, private, created_at, updated_at)
    values (?, 'card', 'note', ?, ?, ?, ?, ?, ?, ?, ?)`).run(made, term, answer, prompt, id, JSON.stringify([id]), note.private, at, at)
  return made
}

/** Every place a note's words are kept, where a link to a gem or a question may be written. */
const WORDS: [table: string, column: string][] = [
  ['captures', 'body'], ['captures', 'original_body'], ['nuggets', 'body'], ['nuggets', 'prompt'], ['versions', 'body'],
  ['day_pages', 'body'], ['period_pages', 'body'], ['tasks', 'notes'], ['future_notes', 'body'], ['glosses', 'body'], ['glosses', 'doc']
]
/** Columns that hold an item's bare id: moved with a gem folded into the note it was made from. [table, column, unique?] */
const IDS: [table: string, column: string][] = [
  ['review_log', 'item_id'], ['hint_events', 'nugget_id'], ['glosses', 'item_id'], ['glosses', 'source_id'], ['task_links', 'item_id'],
  ['versions', 'item_id'], ['pdf_highlights', 'gem_id'], ['note_opens', 'id'], ['note_open_days', 'id'], ['reading_queue', 'item_id'],
  ['project_board_notes', 'item'], ['note_order', 'id'], ['fresh_away', 'id'], ['word_days', 'id'], ['event_notes', 'capture_id'],
  ['put_away', 'id'], ['feed_insights', 'gem_id'], ['folder_gem_seen', 'gem'], ['tasks', 'origin_capture_id'], ['captures', 'origin_id'],
  ['nuggets', 'capture_id'], ['nuggets', 'superseded_by'], ['captures', 'superseded_by'], ['feed_quiz', 'id'], ['feed_someday', 'id'],
  ['feed_changed', 'id'], ['feed_changed', 'new_id'], ['celebrations', 'id']
]
/** Columns naming an item by a typed key ('nugget:<id>'): a moved one is 'capture:<id>' now. */
const KEYS: [table: string, column: string][] = [
  ['feed_reacts', 'key'], ['feed_restacks', 'of_key'], ['feed_polls', 'key'], ['feed_checkback_off', 'key'], ['picks', 'key'], ['nuggets', 'line_of']
]
/** Columns naming an item's type beside its id: [table, type column, id column]. */
const TYPES: [table: string, type: string, id: string][] = [
  ['note_opens', 'type', 'id'], ['reading_queue', 'item_type', 'item_id'], ['project_board_notes', 'type', 'item'], ['fresh_away', 'kind', 'id'], ['word_days', 'kind', 'id']
]

/** Columns of a gem or question placed by the move, by how (the check below refuses a row with words anywhere else). */
const PLACED = new Set(['id', 'capture_id', 'kind', 'body', 'created_at', 'last_visited_at', 'surfacing_weight', 'source', 'tier', 'title', 'prompt',
  'private', 'pinned_at', 'medium', 'state', 'due_at', 'suspended', 'origins', 'updated_at', 'remind_at', 'page_url', 'page_name', 'attribution',
  'context', 'mode', 'superseded_by', 'revisions', 'edited_since_review', 'line_of', 'starred_at', 'archived_at', 'why', 'closed_at', 'closed_how',
  'answer', 'kind_was', 'fields', 'deck', 'held', 'binned_at', 'binned_was', 'passage', 'unsorted', 'archived_was', 'group_id', 'group_order',
  'folder_id', 'source_at', 'written_from', 'aliases', 'question_pinned_at', 'kept_at'])

type Gem = Record<string, string | number | null> & { id: string; tier: string; kind: string; body: string | null; capture_id: string | null }

/**
 * The move. `backupDir` is where the copy goes (null: none, for a test); `versionTriggers` makes the version triggers
 * again once it is done (version-rule.ts). Safe to run every start: a book already moved does nothing.
 */
export function keptThings(db: DatabaseSync, { backupDir, versionTriggers, now = () => new Date().toISOString(), newId = randomUUID }:
  { backupDir: string | null; versionTriggers: (db: DatabaseSync) => void; now?: () => string; newId?: () => string }): KeptThingsResult {
  const version = Number((db.prepare('pragma user_version').get() as { user_version: number }).user_version)
  if (version >= KEPT_THINGS_VERSION) return { moved: false, why: 'already moved' }
  const tables = new Set((db.prepare("select name from sqlite_master where type = 'table'").all() as { name: string }[]).map((one) => one.name))
  if (!tables.has('nuggets') || !tables.has('captures')) return { moved: false, why: 'no book' }
  const toMove = count(db, "select count(*) as n from nuggets where tier in ('nugget', 'question')")

  // 1. The copy first: if it cannot be made, nothing is touched, and the next start tries again.
  let backup: string | null = null
  if (toMove && backupDir) {
    try {
      mkdirSync(backupDir, { recursive: true })
      const base = `haligtree-before-kept-things-${today()}`
      backup = join(backupDir, `${base}.db`)
      for (let n = 2; existsSync(backup) && n < 100; n++) backup = join(backupDir, `${base}-${n}.db`)
      db.prepare('vacuum into ?').run(backup)
    } catch (error) {
      const code = (error as NodeJS.ErrnoException | undefined)?.code ?? ''
      return { moved: false, why: code === 'ENOSPC' ? 'The backup failed: the disk is full' : `The backup failed: ${(error as Error)?.message ?? 'unknown'}` }
    }
  }

  const at = now()
  const has = (table: string, column: string): boolean => tables.has(table) && columnsOf(db, table).has(column)
  db.exec('begin')
  try {
    // A note holds all a gem or a question could: added whether or not there are any, so every book has the same columns.
    const had = columnsOf(db, 'captures')
    for (const definition of KEPT_COLUMNS) if (!had.has(definition.split(' ')[0])) db.exec(`alter table captures add column ${definition}`)
    if (tables.has('glosses') && !columnsOf(db, 'glosses').has('doc')) db.exec('alter table glosses add column doc text')
    // Without these, deleting gems from `nuggets` deletes their versions, and every rewrite below keeps a version of the
    // note it touches. Made again after (versionTriggers); a rollback brings them back too.
    for (const trigger of ['nuggets_versions_gone', 'captures_versions', 'nuggets_versions', 'day_pages_versions', 'captures_versions_gone']) db.exec(`drop trigger if exists ${trigger}`)

    const gemColumns = columnsOf(db, 'nuggets')
    const before = {
      captures: count(db, 'select count(*) as n from captures'),
      nuggets: count(db, 'select count(*) as n from nuggets'),
      versions: tables.has('versions') ? count(db, 'select count(*) as n from versions') : 0,
      reviews: tables.has('review_log') ? count(db, 'select count(*) as n from review_log') : 0,
      glosses: tables.has('glosses') ? count(db, 'select count(*) as n from glosses') : 0,
      hints: tables.has('hint_events') ? count(db, 'select count(*) as n from hint_events') : 0
    }

    // A gem or question with words in a column a note has no place for is never moved: the whole move rolls back and says which.
    const unplaced: string[] = []
    for (const [name, dflt] of gemColumns) {
      if (PLACED.has(name)) continue
      const empty = `"${name}" is null or "${name}" = ''${dflt !== null ? ` or "${name}" = ${dflt}` : ''}`
      const n = count(db, `select count(*) as n from nuggets where tier in ('nugget', 'question') and not (${empty})`)
      if (n) unplaced.push(`${name} (${n})`)
    }
    if (unplaced.length) throw new Error(`Gems hold words in columns a note has no place for: ${unplaced.join(', ')}`)

    // An imported deck's cards shown in Gems ("Show in Gems", gone with kept things) go back to their deck's shelf:
    // a deck's cards are cards, told apart in Review by where they came from (the owner's call, 19 Dec).
    const shelved = Number(db.prepare("update nuggets set tier = 'deck' where tier = 'nugget' and deck is not null").run().changes)
    const gems = db.prepare("select * from nuggets where tier in ('nugget', 'question') order by created_at, id").all() as Gem[]
    const capture = db.prepare('select * from captures where id = ?')
    const highlighted = new Set(tables.has('pdf_highlights') ? (db.prepare('select gem_id as id from pdf_highlights where gem_id is not null').all() as { id: string }[]).map((one) => one.id) : [])
    // Gem folders (Gems' side) become Gems' own groups; a gem's place in Writing is a Writing folder only.
    const gemFolders = new Set(has('note_groups', 'side')
      ? (db.prepare("select id from note_groups where list = 'folders' and side = 'gems'").all() as { id: string }[]).map((one) => one.id) : [])

    const moved = new Map<string, string>()
    const made: string[] = []
    const cards: Record<string, string> = {}
    const mergedInto = new Set<string>()
    let passages = 0, questions = 0, merged = 0, own = 0, olderWords = 0
    const markedBefore = count(db, `select count(*) as n from captures where ${remembered()}`)
    let passageFolder: string | null = null
    const passagePlace = (): string => (passageFolder ??= passagesFolder(db, at))

    const insertNote = db.prepare(`insert into captures (id, number, title, kind, status, body, captured_at, source, named, imported_at, edited_at, private,
      pinned_at, remind_at, attribution, medium, exited_at, surfacing_weight, origin_id, kind_was, archived_at, archived_was, fields, aliases, binned_was,
      window_title, page_url, folder_id, last_visited_at, origins, written_from, source_at, revisions, starred_at, remembered_at, mode, passage, closed_at,
      closed_how, answer, question_pinned_at, superseded_by, context, why, kept_at, gem_group_id, gem_group_order)
      values (?, (select coalesce(max(number), 0) + 1 from captures), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    const str = (value: unknown): string | null => (value === null || value === undefined || value === '' ? null : String(value))
    // A binned gem's record, as the Bin keeps it (before-bin.ts): its marks as they were, and the status it goes back to.
    const binnedWas = (gem: Gem, status: string): string => {
      let marks: unknown = null
      try { marks = gem.binned_was ? JSON.parse(String(gem.binned_was)) : null } catch { marks = null }
      return JSON.stringify({ ...(marks && typeof marks === 'object' ? marks : {}), status })
    }
    const groupOf = (gem: Gem): string | null => str(gem.group_id) ?? (gem.folder_id && gemFolders.has(String(gem.folder_id)) ? String(gem.folder_id) : null)
    const writingFolder = (gem: Gem): string | null => (gem.folder_id && !gemFolders.has(String(gem.folder_id)) ? String(gem.folder_id) : null)

    // A question's body: its question first, then its thinking, then its clues, each a link to the note it is, or the
    // words typed in. A clue whose note is gone keeps its words.
    const questionBody = (gem: Gem): string => {
      const blocks: Doc[] = [paragraph(String(gem.title ?? '').trim())]
      const thinking = blocksOf(gem.body).filter((block) => plainOf(JSON.stringify(block)).trim() || block.type === 'image')
      blocks.push(...thinking)
      const clues = tables.has('glosses') ? db.prepare('select * from glosses where item_id = ? order by created_at, rowid').all(gem.id) as Record<string, string | null>[] : []
      for (const clue of clues) {
        const source = clue.source_id ? capture.get(clue.source_id) as Record<string, string | null> | undefined : undefined
        if (source) {
          blocks.push({ type: 'paragraph', content: [{ type: 'noteLink', attrs: { id: source.id, label: plainOf(source.body).split('\n').find((one) => one.trim())?.trim().slice(0, 120) || String(source.title ?? '') || 'Note' } }] })
          // Kept in the question before; a note of its own in Writing now, linked from it.
          if (source.status === 'promoted') db.prepare("update captures set status = 'filed', exited_at = ? where id = ?").run(source.exited_at, source.id)
        } else if (clue.doc) blocks.push(...blocksOf(clue.doc))
        else if (String(clue.body ?? '').trim()) blocks.push(...String(clue.body).split(/\n{2,}/).map((one) => paragraph(one.trim())))
      }
      if (tables.has('glosses')) db.prepare('delete from glosses where item_id = ?').run(gem.id)
      return JSON.stringify({ type: 'doc', content: blocks })
    }

    for (const gem of gems) {
      const isQuestion = gem.tier === 'question'
      const source = gem.capture_id ? capture.get(gem.capture_id) as Record<string, string | number | null> | undefined : undefined
      const binned = !!gem.binned_at
      // A gem of a whole note (made with "Remember" from the Inbox or Writing) folds into that note: one note, marked.
      // Lifted words (a passage, or an excerpt whose first line is not the note's) are a passage of their own.
      const whole = !isQuestion && !!source && !gem.passage && !gem.page_url && !highlighted.has(gem.id) && gem.kind === source.kind &&
        (gem.body === source.body || firstLine(gem.body) === firstLine(source.body as string | null))
      const passage = !isQuestion && !whole && (!!gem.passage || !!gem.page_url || highlighted.has(gem.id) || !!source)

      if (whole && !binned && source!.status !== 'discarded' && !mergedInto.has(source!.id as string)) {
        const id = String(source!.id)
        mergedInto.add(id)
        // The gem's words win; the note's older wording is kept in its history.
        if (gem.body !== source!.body && tables.has('versions') && source!.body && !['null', '""'].includes(String(source!.body)))
          (db.prepare('insert into versions (item_id, body, saved_at) values (?, ?, ?)').run(id, source!.body, at), olderWords++)
        db.prepare(`update captures set body = ?, status = case when status in ('open', 'promoted') then 'filed' else status end,
          remembered_at = ?, mode = ?, private = max(private, ?), attribution = coalesce(?, attribution), medium = coalesce(?, medium),
          fields = coalesce(?, fields), pinned_at = coalesce(pinned_at, ?), remind_at = coalesce(remind_at, ?), starred_at = coalesce(starred_at, ?),
          archived_at = coalesce(archived_at, ?), archived_was = coalesce(archived_was, ?), context = ?, superseded_by = ?, why = ?, kept_at = ?,
          gem_group_id = ?, gem_group_order = ?, folder_id = coalesce(folder_id, ?), surfacing_weight = ?, last_visited_at = coalesce(?, last_visited_at),
          revisions = revisions + ?, edited_at = coalesce(?, edited_at), aliases = coalesce(aliases, ?), origins = coalesce(origins, ?) where id = ?`)
          .run(gem.body, str(gem.created_at), str(gem.mode) ?? 'encounter', Number(gem.private ?? 0), str(gem.attribution), str(gem.medium), str(gem.fields),
            str(gem.pinned_at), str(gem.remind_at), str(gem.starred_at), str(gem.archived_at), str(gem.archived_was), str(gem.context), str(gem.superseded_by),
            str(gem.why), str(gem.kept_at), groupOf(gem), groupOf(gem) ? (gem.group_order as number | null) : null, writingFolder(gem),
            Number(gem.surfacing_weight ?? 1), str(gem.last_visited_at), Number(gem.revisions ?? 0), str(gem.updated_at), str(gem.aliases), str(gem.origins), id)
        // What the status change set itself is put back as it was: the note did not leave anywhere today.
        db.prepare('update captures set exited_at = ? where id = ?').run(source!.exited_at, id)
        moved.set(gem.id, id)
        merged++
      } else {
        // Lifted words are a passage, saying what they were; a lifted quote or term stays one (rememberedNote, captures.ts).
        const lifted = passage && gem.kind !== 'quote' && gem.kind !== 'word'
        const kind = isQuestion ? 'question' : lifted ? 'passage' : gem.kind
        // A question is held in Questions, its own section, never in the Inbox or a folder (questions-apart.ts).
        const status = binned ? 'discarded' : isQuestion ? 'asked' : gem.unsorted ? 'open' : 'filed'
        const folder = isQuestion ? null : passage ? passagePlace() : writingFolder(gem)
        // A source note's "promoted" (it left the Inbox for this gem) is "kept in Writing" now.
        if (source && source.status === 'promoted') db.prepare("update captures set status = 'filed', exited_at = ? where id = ?").run(source.exited_at, source.id)
        const title = isQuestion ? String(gem.title ?? '').trim() : ownTitle(String(gem.title ?? ''), gem.body)
        insertNote.run(gem.id, title, kind, status, isQuestion ? questionBody(gem) : gem.body ?? 'null', String(gem.created_at), String(gem.source ?? ''),
          !isQuestion && title ? 1 : 0, gem.source ? String(gem.created_at) : null, str(gem.updated_at), Number(gem.private ?? 0),
          str(gem.pinned_at), str(gem.remind_at), str(gem.attribution), str(gem.medium), binned ? str(gem.binned_at) : null, Number(gem.surfacing_weight ?? 1),
          gem.capture_id ?? null, lifted ? (str(gem.kind_was) ?? gem.kind) : str(gem.kind_was), str(gem.archived_at), str(gem.archived_was), str(gem.fields),
          str(gem.aliases), binned ? binnedWas(gem, isQuestion ? 'asked' : gem.unsorted ? 'open' : 'filed') : str(gem.binned_was), str(gem.page_name), str(gem.page_url), folder, str(gem.last_visited_at), str(gem.origins),
          str(gem.written_from), str(gem.source_at), Number(gem.revisions ?? 0), str(gem.starred_at), isQuestion ? null : String(gem.created_at),
          isQuestion ? null : str(gem.mode) ?? 'encounter', str(gem.passage), str(gem.closed_at), str(gem.closed_how), str(gem.answer),
          str(gem.question_pinned_at), str(gem.superseded_by), str(gem.context), str(gem.why), str(gem.kept_at), groupOf(gem),
          groupOf(gem) ? (gem.group_order as number | null) : null)
        moved.set(gem.id, gem.id)
        made.push(gem.id)
        if (isQuestion) questions++
        else if (passage) passages++
        else own++
      }

      // Asked: its card stays a card, on the note, with every review it had.
      if (String(gem.prompt ?? '').trim()) {
        const card = newId()
        const note = moved.get(gem.id)!
        db.prepare(`insert into nuggets (id, tier, kind, title, body, prompt, state, due_at, suspended, edited_since_review, line_of, deck, held,
          private, attribution, medium, capture_id, origins, created_at, updated_at, archived_at) values (?, 'card', 'note', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
          .run(card, String(gem.title ?? ''), gem.body ?? 'null', String(gem.prompt), str(gem.state), str(gem.due_at), Number(gem.suspended ?? 0),
            Number(gem.edited_since_review ?? 0), str(gem.line_of), str(gem.deck), Number(gem.held ?? 0), Number(gem.private ?? 0), str(gem.attribution),
            str(gem.medium), note, JSON.stringify([note]), String(gem.created_at), str(gem.updated_at), binned ? String(gem.binned_at) : str(gem.archived_at))
        if (binned || gem.archived_at) db.prepare('update nuggets set archived_was = ? where id = ?').run(WITH_NOTE, card)
        if (tables.has('review_log')) db.prepare('update review_log set item_id = ? where item_id = ?').run(card, gem.id)
        cards[gem.id] = card
      }
    }

    // Everything keyed by a gem folded into its note follows it to the note's id.
    const folded = [...moved].filter(([from, to]) => from !== to)
    for (const [table, column] of IDS) {
      if (!has(table, column)) continue
      const put = db.prepare(`update or ignore "${table}" set "${column}" = ? where "${column}" = ?`)
      const gone = db.prepare(`delete from "${table}" where "${column}" = ?`)
      for (const [from, to] of folded) (put.run(to, from), table !== 'captures' && table !== 'nuggets' && table !== 'tasks' && gone.run(from))
    }
    // A list of ids (what a page or card was made of).
    for (const table of ['captures', 'nuggets']) {
      if (!has(table, 'origins') || !folded.length) continue
      for (const row of db.prepare(`select id, origins from "${table}" where origins is not null and origins != ''`).all() as { id: string; origins: string }[]) {
        let list: unknown
        try { list = JSON.parse(row.origins) } catch { continue }
        if (!Array.isArray(list)) continue
        const now2 = list.map((one) => (typeof one === 'string' && moved.has(one) ? moved.get(one) : one))
        if (JSON.stringify(now2) !== row.origins) db.prepare(`update "${table}" set origins = ? where id = ?`).run(JSON.stringify(now2), row.id)
      }
    }
    // Links and embeds to a gem or a question are links to a note now: its bare id.
    const relink = (text: string): string =>
      text.replace(/(\[\[@|"id"\s*:\s*")(nugget|question):([^"|#\]\s]+)/g, (all, lead: string, _tier: string, id: string) => (moved.has(id) ? `${lead}${moved.get(id)}` : all))
    for (const [table, column] of WORDS) {
      if (!has(table, column)) continue
      const key = table === 'day_pages' ? 'day' : table === 'period_pages' ? 'period' : 'rowid'
      for (const row of db.prepare(`select ${key} as k, "${column}" as v from "${table}" where instr("${column}", 'nugget:') > 0 or instr("${column}", 'question:') > 0`).all() as { k: string | number; v: string }[]) {
        const next = relink(row.v)
        if (next !== row.v) db.prepare(`update "${table}" set "${column}" = ? where ${key} = ?`).run(next, row.k)
      }
    }
    // Keys that name a gem by its tier ('nugget:<id>'): a note's key ('capture:<id>').
    const rekey = (key: string): string => {
      const match = /^(nugget|question):(.+)$/.exec(key)
      return match && moved.has(match[2]) ? `capture:${moved.get(match[2])}` : key
    }
    for (const [table, column] of KEYS) {
      if (!has(table, column)) continue
      for (const row of db.prepare(`select rowid as k, "${column}" as v from "${table}" where "${column}" like 'nugget:%' or "${column}" like 'question:%'`).all() as { k: number; v: string }[]) {
        const next = rekey(row.v)
        if (next !== row.v) db.prepare(`update or ignore "${table}" set "${column}" = ? where rowid = ?`).run(next, row.k)
      }
      if (table !== 'nuggets') db.exec(`delete from "${table}" where ("${column}" like 'nugget:%' or "${column}" like 'question:%') and substr("${column}", instr("${column}", ':') + 1) in (select id from captures)`)
    }
    if (has('feed_days', 'keys'))
      for (const row of db.prepare("select day, keys from feed_days where instr(keys, 'nugget:') > 0 or instr(keys, 'question:') > 0").all() as { day: string; keys: string }[]) {
        const next = row.keys.replace(/"((?:nugget|question):[^"]+)"/g, (_all, key: string) => `"${rekey(key)}"`)
        if (next !== row.keys) db.prepare('update feed_days set keys = ? where day = ?').run(next, row.day)
      }
    // An insight's sources, each named by type and id: a gem or a question among them is the note it is now.
    if (has('feed_insights', 'sources'))
      for (const row of db.prepare("select id, sources from feed_insights where sources like '%\"nugget\"%' or sources like '%\"question\"%'").all() as { id: string; sources: string }[]) {
        let list: { type?: string; id?: string }[]
        try { list = JSON.parse(row.sources) as typeof list } catch { continue }
        const next = JSON.stringify(list.map((one) => (one.type === 'nugget' || one.type === 'question') && one.id && moved.has(one.id) ? { ...one, type: 'capture', id: moved.get(one.id) } : one))
        if (next !== row.sources) db.prepare('update feed_insights set sources = ? where id = ?').run(next, row.id)
      }
    // Where a gem or a question was named by its type: a note's type now.
    for (const [table, type, id] of TYPES) {
      if (!has(table, type) || !has(table, id)) continue
      db.exec(`update or ignore "${table}" set "${type}" = 'capture' where "${type}" in ('nugget', 'question') and "${id}" in (select id from captures)`)
      db.exec(`delete from "${table}" where "${type}" in ('nugget', 'question') and "${id}" in (select id from captures)`)
    }

    // A term's meaning is its "Meaning or answer" property, and its words are the person's own (the owner, 19 Dec). A
    // term's gem kept its meaning in its words, under the term: on the note it became, those lines are its property, and
    // its words the term. A term that was always a note is left as it was: its property was already where its meaning is.
    let meanings = 0
    const termNotes = [...new Set(gems.filter((gem) => gem.tier !== 'question' && gem.kind === 'word').map((gem) => moved.get(gem.id)).filter((id): id is string => !!id))]
    for (const id of termNotes) if (meaningOut(db, id)) meanings++

    // A note's one "last seen" is `surfaced_at` (the Feed's and the hints'): a gem's last visit carried over is folded in.
    db.prepare("update captures set surfaced_at = last_visited_at where last_visited_at > coalesce(surfaced_at, '')").run()

    // A link's address is its property too, and its words the person's own: its card or address taken out of them (link-facts.ts).
    for (const row of db.prepare("select id from captures where kind = 'link'").all() as { id: string }[]) keepLinkFacts(db, row.id)

    // A remembered term asks its term and answers with its "Meaning or answer" (its card made or put in step).
    const beforeTerms = count(db, 'select count(*) as n from nuggets')
    for (const row of db.prepare("select id from captures where kind = 'word' and remembered_at is not null").all() as { id: string }[]) termCard(db, row.id, at)
    const termCards = count(db, 'select count(*) as n from nuggets') - beforeTerms

    // Gem folders are Gems' own groups now; a group of the Gems list stays one.
    if (gemFolders.size) db.exec(`update note_groups set folder = 0, list = 'nugget' where list = 'folders' and side = 'gems'`)
    const groups = has('note_groups', 'list') ? count(db, "select count(*) as n from note_groups where list = 'nugget'") : 0

    // The gems and questions leave `nuggets`.
    db.exec("delete from nuggets where tier in ('nugget', 'question')")

    // Everything counted: every gem and question a note, nothing lost.
    const after = {
      captures: count(db, 'select count(*) as n from captures'),
      nuggets: count(db, 'select count(*) as n from nuggets'),
      versions: tables.has('versions') ? count(db, 'select count(*) as n from versions') : 0,
      reviews: tables.has('review_log') ? count(db, 'select count(*) as n from review_log') : 0,
      hints: tables.has('hint_events') ? count(db, 'select count(*) as n from hint_events') : 0
    }
    const passageNote = passageFolder ? 1 : 0
    const cardCount = Object.keys(cards).length
    const marked = count(db, `select count(*) as n from captures where ${remembered()}`)
    const gemCount = gems.filter((one) => one.tier === 'nugget').length
    if (after.captures !== before.captures + made.length + passageNote || after.nuggets !== before.nuggets - gems.length + cardCount + termCards
      || after.reviews !== before.reviews || after.hints !== before.hints || after.versions !== before.versions + olderWords || marked !== markedBefore + gemCount)
      throw new Error(`The counts did not add up: notes ${before.captures} + ${made.length} + ${passageNote} = ${after.captures}, rows of nuggets ${before.nuggets} - ${gems.length} + ${cardCount} + ${termCards} = ${after.nuggets}, `
        + `reviews ${before.reviews} = ${after.reviews}, hints ${before.hints} = ${after.hints}, versions ${before.versions} + ${olderWords} = ${after.versions}, marked ${markedBefore} + ${gemCount} = ${marked}`)

    const done: KeptThings = { at, moved: Object.fromEntries(moved), made, cards, passages, questions, merged, own, groups, meanings, shelved, backup }
    db.prepare("insert or replace into settings (key, value) values ('keptThings', ?)").run(JSON.stringify({ ...done, moved: undefined, movedCount: moved.size }))
    db.exec(`pragma user_version = ${KEPT_THINGS_VERSION}`)
    db.exec('commit')
    return { moved: true, done }
  } catch (error) {
    db.exec('rollback')
    return { moved: false, why: (error as Error)?.message ?? String(error) }
  } finally {
    versionTriggers(db)
  }
}

/** A gem's mark as it was, to put back: its moment, its mode, and a term's card where it was never reviewed. */
export type Stopped = { at: string; mode: string | null; card: Record<string, string | number | null> | null }
/**
 * “Stop remembering”, wherever it is pressed: the mark comes off, and a term's card never reviewed, which the app made,
 * goes with it. Nothing you wrote is touched: the thoughts under it and the questions you asked of it stay (24 Dec: every
 * thought added since it was marked was deleted, and its Undo brought none back). What it was is given back, and put back exactly: made again by “Remember”, it would be a new gem of today.
 */
export function stopGem(db: DatabaseSync, id: string): Stopped | null {
  const was = db.prepare('select remembered_at as at, mode, kind from captures where id = ? and remembered_at is not null').get(id) as { at: string; mode: string | null; kind: string } | undefined
  if (!was) return null
  const card = was.kind !== 'word' ? undefined : db.prepare("select * from nuggets where tier = 'card' and capture_id = ? and line_of is null and state is null limit 1").get(id) as Stopped['card'] | undefined
  if (card) db.prepare('delete from nuggets where id = ?').run(card.id)
  db.prepare('update captures set remembered_at = null, mode = null where id = ?').run(id)
  return { at: was.at, mode: was.mode, card: card ?? null }
}
export function unstopGem(db: DatabaseSync, id: string, was: Stopped): void {
  db.prepare('update captures set remembered_at = ?, mode = ? where id = ? and remembered_at is null').run(was.at, was.mode, id)
  if (!was.card) return
  const names = Object.keys(was.card)
  db.prepare(`insert or ignore into nuggets (${names.join(', ')}) values (${names.map(() => '?').join(', ')})`).run(...Object.values(was.card))
}
