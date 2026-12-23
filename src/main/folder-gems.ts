import { ipcMain } from 'electron'

import { changed, database, keptNote, rememberedNote } from './captures'
import { deleteNoteForGood } from './before-bin'
import { caps, shaped } from './understand'
import { kindOf, saidBy } from './import'
import { cut } from './clip'
import { LIST } from './folders'
import { bestInTurns, gemPieces, ownLines, whyNot } from './gem-worth'
import { noteTags } from './book-tags'
import { LEARN_TAG } from './name'
import { mentionsIn } from './links-in'
import { plain } from './card-words'
import { withoutTags } from './tag-words'
import { OWN_NOTE, ownWords } from './kept-things'

/**
 * What a folder offers out of its own notes, as the plan's 19 Nov sections ask (plan-folders-kinds-groups.md):
 *
 * - Gem suggestions: lines in its pages and notes worth keeping as gems. Read by the Mac's own model (Apple
 *   Intelligence, `shaped` in main/understand.ts) where it is on, else by the capture box's own word rules (`kindOf`: someone's words)
 *   and what the person highlighted; said which. Each line, once kept or let go, is never offered again, and the
 *   folder's quiet line is shown once (note_groups.gems_offered). Nothing is sent off the Mac.
 * - "Write from this folder": a new page in Writing, made beside the folder (it stays a folder), whose margin holds
 *   the folder's gems and highlights to quote from (captures.written_from; marginalia.tsx `WrittenFrom`). "Write from
 *   this question", and from one clue, is the same page with the question's clues, or the one, in its margin.
 */

type Node = { type?: string; text?: string; marks?: { type: string }[]; attrs?: { label?: string }; content?: Node[] }
export type GemIdea = { line: string; type: 'capture'; id: string; title: string }
export type FolderQuote = { type: string; id: string; kind: string; label: string; medium: string | null; who: string | null }
/** What stands beside a page written from something: its name, and its lines to quote from, in named sets. `none`: said when it holds none yet. */
export type WrittenFrom = { id: string; name: string; sets: { name: string; quotes: FolderQuote[] }[]; none: string }

const now = (): string => new Date().toISOString()

/** A stored body (a page's JSON, or Markdown words as a string) as its lines of words, and the words highlighted in it. */
export function linesOf(body: string | null): { lines: string[]; marked: string[]; linked: string[] } {
  const lines: string[] = []
  const marked: string[] = []
  // Lines that lean on a link to another note ("That is the point of [the card I keep coming back to]"): read cold,
  // without the note they point to, they say little.
  const linked: string[] = []
  let doc: unknown
  try {
    doc = JSON.parse(body ?? 'null')
  } catch {
    doc = body
  }
  if (typeof doc === 'string') {
    for (const line of doc.split('\n')) {
      const text = line.replace(/^\s*(?:[-*>]|#{1,6}|\d+\.)\s+/, '').trim()
      if (text) lines.push(text)
      if (text && /\[\[|\]\(/.test(text)) linked.push(text)
      for (const one of line.matchAll(/==([^=]+)==/g)) marked.push(one[1].trim())
    }
    return { lines, marked, linked }
  }
  const walk = (node: Node): void => {
    if (node.type === 'codeBlock') return
    if (node.content?.some((child) => child.text !== undefined)) {
      const text = node.content.map((child) => child.text ?? (child.type === 'noteLink' ? (child.attrs?.label ?? '') : child.type === 'hardBreak' ? '\n' : '')).join('')
      const links = node.content.some((child) => child.type === 'noteLink' || child.marks?.some((mark) => mark.type === 'link'))
      for (const line of text.split('\n')) if (line.trim()) (lines.push(line.trim()), links && linked.push(line.trim()))
      let run = ''
      for (const child of [...node.content, {}]) {
        if (child.text !== undefined && child.marks?.some((mark) => mark.type === 'highlight')) run += child.text
        else if (run.trim()) (marked.push(run.trim()), (run = ''))
        else run = ''
      }
      return
    }
    for (const child of node.content ?? []) walk(child)
  }
  if (doc && typeof doc === 'object') walk(doc as Node)
  return { lines, marked, linked }
}

/** At most this many lines offered at once: the best few, never a list to wade through. */
const MOST = 3
/** What each line was rated, kept while the app runs: a folder looked at again is never read again from its top. */
const rated = new Map<string, number>()
const JUDGE = 'You judge lines from someone\'s notes for a commonplace book. For each line, rate from 1 to 5: would a thoughtful reader copy it into a commonplace book and still understand it read cold months later, with no other notes? 5: a striking idea, insight, definition, image or someone\'s words, complete on its own. 1: a note about the note itself (where it came from, what a folder or file holds), how software or an app works, a line explaining how a notes app works (pages, links, folders, cards, review), a thing to do, a bug or a complaint about software, a meeting transcript, a link, code, a heading, a fragment, or a line that leans on words that are not there ("it", "this", "one"). Be strict: most lines in notes are 1 or 2.'
/** The same line however it was marked or spaced, for "already kept or let go". */
const keyOf = (line: string): string => line.toLowerCase().replace(/[“”"'’]/g, '').replace(/\s+/g, ' ').trim()

export function registerFolderGems(): void {
  const db = database()
  for (const definition of ['note_groups add column gems_offered integer not null default 0', 'nuggets add column written_from text']) {
    try {
      db.exec(`alter table ${definition}`)
    } catch {
      // Already there.
    }
  }
  // Each line of a folder offered as a gem and kept or let go: never offered again.
  db.exec('create table if not exists folder_gem_seen (folder_id text not null, line text not null, gem text, at text not null, primary key (folder_id, line))')
  const handle = (channel: string, run: (...args: never[]) => unknown): void =>
    void ipcMain.handle(`haligtree:${channel}`, (_event, ...args) => run(...(args as never[])))

  /** The lines a folder's pages and notes hold, each with its note, and those highlighted, never one offered before or a gem already. */
  const candidates = (folder: string): { all: GemIdea[]; ruled: GemIdea[] } => {
    const seen = new Set((db.prepare('select line from folder_gem_seen where folder_id = ?').all(folder) as { line: string }[]).map((row) => row.line))
    // A line kept already: a gem's name, a passage's words, or a card's question.
    const gems = db.prepare(`select label(title, body, named) as title, passage from captures where remembered_at is not null and status != 'discarded'
      union all select prompt, null from nuggets where tier = 'card' and binned_at is null`).all() as { title: string | null; passage: string | null }[]
    for (const gem of gems) for (const said of [gem.title, gem.passage]) if (said) seen.add(keyOf(said))
    const notes = [
      ...(db.prepare(`select 'capture' as type, id, label(title, body, named) as title, body from captures where folder_id = ? and status != 'discarded' and archived_at is null and ${OWN_NOTE}`).all(folder) as (Omit<GemIdea, 'line'> & { body: string | null })[])
    ]
    const all: GemIdea[] = []
    const ruled: GemIdea[] = []
    for (const note of notes) {
      // The app's own lessons (#learn-haligtree) explain the app, not an idea of the person's.
      if (noteTags(note.title, note.body).includes(LEARN_TAG)) continue
      const { lines: written, marked, linked } = linesOf(note.body)
      const lines = ownLines(written)
      const highlighted = new Set(marked.map(keyOf))
      // Each paragraph as the pieces of it that stand alone read cold (main/gem-worth.ts); a highlight as itself.
      const leaning = new Set(linked)
      const pieces = [...lines.filter((line) => !leaning.has(line)).flatMap(gemPieces), ...marked.filter((line) => !whyNot(line))]
      for (const line of new Set(pieces)) {
        const key = keyOf(line)
        if (seen.has(key)) continue
        seen.add(key)
        const idea = { line: cut(line, 400), type: note.type, id: note.id, title: note.title }
        all.push(idea)
        // The capture box's own reading: someone's words (a quote), or what the person marked themselves.
        if (highlighted.has(key) || kindOf(line) === 'quote') ruled.push(idea)
      }
    }
    return { all, ruled }
  }

  // The folder's suggestions: read by the Mac's model where it is on, else by the word rules; `offered` once the
  // folder's line has been answered (seen or put away), so it is never shown again.
  handle('folders:gem-ideas', async (folder: string) => {
    const offered = !!(db.prepare(`select gems_offered from note_groups where id = ? and list = '${LIST}'`).get(folder) as { gems_offered: number } | undefined)?.gems_offered
    const { all, ruled } = candidates(folder)
    const have = process.env.HALIGTREE_QA_CAPS === 'ai' ? 'available' : (await caps()).ai
    if (have !== 'available' || !all.length) return { by: 'rules', lines: ruled.slice(0, MOST), offered }
    // Every line rated, not picked: only those rated 4 or 5 are shown, the best first, so a folder with nothing worth
    // keeping shows nothing. What the person marked and someone's words are read first, then the rest in their order.
    const first = new Set(ruled)
    const byLine = new Map([...ruled, ...all.filter((idea) => !first.has(idea))].map((idea) => [idea.line, idea]))
    const best = await bestInTurns([...byLine.keys()], rated, async (turn) => {
      const said = await shaped<{ ratings: number[] }>(
        JUDGE,
        turn.map((line, at) => `${at + 1}. ${line}`).join('\n'),
        { type: 'object', properties: [{ name: 'ratings', type: 'array', min: turn.length, max: turn.length, description: 'One rating from 1 to 5 for each line, in the order given', items: { type: 'int', min: 1, max: 5 } }] },
        // The stand-in rates what the rules pick a 5 and the rest a 1, so a test sees the same lines either way.
        () => ({ ratings: turn.map((line) => (first.has(byLine.get(line)!) ? 5 : 1)) })
      )
      return 'error' in said || !Array.isArray(said.ratings) ? null : said.ratings
    }, MOST)
    if (!best) return { by: 'rules', lines: ruled.slice(0, MOST), offered }
    return { by: 'ai', lines: best.map((line) => byLine.get(line)!), offered }
  })
  // The folder's line answered: never shown again for it.
  handle('folders:gems-offered', (folder: string) => {
    db.prepare(`update note_groups set gems_offered = 1 where id = ? and list = '${LIST}'`).run(folder)
    return true
  })
  // ↵: the line kept as a passage (a note marked to remember, in Passages), the note it came from as its source. ⌫:
  // let go. Either way it is not offered again. Gives back the passage's id, for Undo.
  handle('folders:gem-idea', (folder: string, idea: GemIdea, keep: boolean) => {
    let gem: string | null = null
    if (keep) {
      const from = db.prepare('select attribution, medium from captures where id = ?').get(idea.id) as { attribution: string | null; medium: string | null } | undefined
      // Someone's words keep who said them ("- Will Durant"), as the capture box reads a quote's tail.
      gem = rememberedNote({
        kind: kindOf(idea.line) === 'quote' ? 'quote' : 'note', body: idea.line,
        attribution: saidBy(idea.line).who || from?.attribution?.trim() || null, medium: from?.medium?.trim() || (saidBy(idea.line).who ? null : idea.title),
        passage: { from: idea.id, key: idea.line }
      }).id
    }
    db.prepare('insert or replace into folder_gem_seen (folder_id, line, gem, at) values (?, ?, ?, ?)').run(folder, keyOf(idea.line), gem, now())
    changed()
    return gem
  })
  // Undo of either: offered again, and the passage it made gone.
  handle('folders:gem-idea-undo', (folder: string, line: string) => {
    const row = db.prepare('select gem from folder_gem_seen where folder_id = ? and line = ?').get(folder, keyOf(line)) as { gem: string | null } | undefined
    if (row?.gem) deleteNoteForGood(db, row.gem)
    db.prepare('delete from folder_gem_seen where folder_id = ? and line = ?').run(folder, keyOf(line))
    changed()
    return true
  })

  // "Write from this folder": a new page in Writing, not in the folder (a folder is never itself a writing project),
  // its margin holding what the folder keeps to quote from.
  handle('folders:write-from', (folder: string) => {
    const named = (db.prepare(`select name from note_groups where id = ? and list = '${LIST}'`).get(folder) as { name: string } | undefined)?.name
    if (!named) return null
    // A note kept at Writing's top (every page is a note: captures.ts `keptNote`), its id a note's.
    const { id } = keptNote({ title: `On ${named}`, body: '', writtenFrom: folder })
    changed()
    return id
  })
  // "Write from this question", or from one of its clues: a new page in Writing named after the question, made from it
  // (`origins`: each shows the other under Family), its margin holding its clues, or the one. Kept as "question" or
  // "question/clue".
  handle('questions:write-from', (question: string, clue?: string) => {
    const asked = questionOf(question)
    if (!asked || (clue && !cluesOf(asked, clue).length)) return null
    const { id } = keptNote({ title: `On “${cut(asked.name, 120)}”`, body: '', writtenFrom: clue ? `${question}/${clue}` : question, origins: clue && db.prepare('select 1 from captures where id = ?').get(clue) ? [question, clue] : [question] })
    changed()
    return id
  })
  type Asked = { id: string; name: string; body: string | null; named: number }
  const questionOf = (id: string): Asked | undefined => {
    const row = db.prepare("select id, label(title, body, named) as name, body, named from captures where id = ? and kind = 'question' and status != 'discarded'").get(id) as Asked | undefined
    return row && { ...row, name: withoutTags(row.name).replace(/\s+/g, ' ').trim() || 'Untitled' }
  }
  /** A question's clues as lines to quote: the notes its words link to, each in its own words, and any clue kept before its clues were its words. `only`: the one. */
  const cluesOf = (question: Asked, only?: string): FolderQuote[] => {
    const links = [...new Set([...mentionsIn(question.body).keys()].map((link) => link.split(':').at(-1)!))].filter((id) => !only || id === only)
    const read = db.prepare("select id, kind, label(title, body, named) as label, body, named, medium, attribution as who from captures where id = ? and status != 'discarded'")
    const notes = links.flatMap((id) => {
      const note = read.get(id) as (Omit<FolderQuote, 'type'> & { body: string | null; named: number }) | undefined
      if (!note) return []
      const { body, named, ...row } = note
      // Its own words, signed with the name you gave it (a term's meaning, signed with the term); a quote or a passage is its words already.
      const words = ownWords(row.kind) ? cut(plain(readBody(body)).replace(/\n{2,}/g, '\n').trim(), 400) : ''
      return [{ type: 'capture', ...row, label: words || row.label, medium: words && named ? row.label : row.medium }]
    })
    const kept = (db.prepare('select id, body from glosses where item_id = ? order by created_at').all(question.id) as { id: string; body: string }[]).filter((one) => !only || one.id === only)
      .map((one) => ({ type: 'question', id: question.id, kind: `clue-${one.id}`, label: one.body, medium: question.name, who: null }))
    return [...notes, ...kept]
  }
  const readBody = (body: string | null): unknown => { try { return JSON.parse(body ?? 'null') } catch { return body } }
  // What stands beside a page: from a question, its clues and the lines written under it; from a folder, its gems (its
  // notes marked to remember, and the passages kept from its notes), then the words highlighted in its notes, each with
  // its note.
  handle('written-from', (page: string): WrittenFrom | null => {
    const from = (db.prepare('select written_from as at from captures where id = ?').get(page) as { at: string | null } | undefined)?.at
    if (!from) return null
    const [at, clue] = from.split('/')
    const question = questionOf(at)
    if (question) {
      const clues = cluesOf(question, clue)
      const { lines, linked } = linesOf(question.body)
      // Its first line asks it, unless it has a name of its own; a line that links a note is that note's clue above.
      const own = clue ? [] : lines.slice(question.named ? 0 : 1).filter((line) => !linked.includes(line))
      return {
        id: question.id, name: `“${question.name}”`, none: 'No clues on this question yet. Write one under it, or link a note there, and it is here to quote.',
        sets: [{ name: clue ? 'The clue' : 'Clues', quotes: clues }, { name: 'Written under it', quotes: own.map((label, n) => ({ type: 'question', id: question.id, kind: `line-${n}`, label, medium: question.name, who: null })) }]
      }
    }
    const folder = db.prepare(`select g.id, g.name from captures n join note_groups g on g.id = n.written_from and g.list = '${LIST}' where n.id = ?`).get(page) as { id: string; name: string } | undefined
    if (!folder) return null
    const gems = (db.prepare(`select 'capture' as type, id, kind, label(title, body, named) as label, medium, attribution as who from captures
      where remembered_at is not null and status != 'discarded' and archived_at is null and id != ?
        and (folder_id = ? or origin_id in (select id from captures where folder_id = ?)) order by remembered_at desc`).all(page, folder.id, folder.id) as FolderQuote[])
    const notes = [
      ...(db.prepare("select 'capture' as type, id, label(title, body, named) as title, body from captures where folder_id = ? and status != 'discarded' and archived_at is null and id != ?").all(folder.id, page) as { type: string; id: string; title: string; body: string | null }[])
    ]
    const highlights: FolderQuote[] = notes.flatMap((note) => linesOf(note.body).marked.map((label, at) => ({ type: note.type, id: note.id, kind: `mark-${at}`, label, medium: note.title, who: null })))
    return { id: folder.id, name: folder.name, sets: [{ name: 'Gems', quotes: gems }, { name: 'Highlights', quotes: highlights }], none: `No gems or highlights in ${folder.name} yet. Keep a line as a gem there, or highlight one, and it is here to quote.` }
  })
}
