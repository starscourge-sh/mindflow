import { ipcMain } from 'electron'

import { randomUUID } from 'crypto'

import { LABEL, atomically, changed, database } from './captures'
import { renamePerson } from './link-rename'
import { personKey } from './names'
import { voiceOf, type Voice } from './voice'
import { tagsIn, withoutTags } from './tag-words'
import { plural } from './dates'
import { everyday } from './name-match'
import { peopleIn } from './roots'
import { namesInTask, type Known, type NamedIn } from './task-people'
import { understand } from './understand'
import { LINK_ADDRESS } from './link-facts'

/**
 * Sources and people as pages. A who (attribution) or a where (medium) stays
 * plain text on each note; every note with the same words there, give or take
 * capitals and accents, is one page. A page can be made before anything is
 * from it, and keeps your own thoughts about the source apart from its words.
 */

export type SourceField = 'attribution' | 'medium'
export type SourceItem = {
  type: string; id: string; kind: string; label: string
  /** A note marked to remember (a gem, kept things). */
  gem?: boolean
  attribution: string | null; medium: string | null
  location: string | null; status: string | null; rating: number | null
  at: string; voice: Voice
  /** The web page it was met on, its address and its own name (a gem reads its capture's): the Sources page groups a site's notes by it. */
  pageUrl: string | null; pageName: string | null
}
/** `last` is the newest note from them, `first` the oldest (or when the page was made, with none). */
export type SourceSummary = { field: SourceField; name: string; count: number; quotes: number; first: string; last: string; /** A character's work: they show among Characters, never among People. */ work?: string }
/**
 * The one plain line under a person's name: what they did, and when they lived.
 * On a source (a book, a show) `what` is what kind it is and `born` its year.
 * `via` is where it was found: a podcast, a person, a site. Each may be empty.
 */
export type SourceFacts = { what: string; born: string; died: string; via: string }
/** A page named by its field and name: what a "via" links to, and what "Found through it" lists. */
export type SourceRef = { field: SourceField; name: string }
/**
 * A character: someone who lives in a work, not in the world ("Paul Atreides,
 * in Dune"). Kept on their People page (field 'attribution'), so every note
 * said by them and every old @mention still finds them. `work` is what they
 * are in, `played` who played or voiced them, if anyone; born and died do not
 * apply. `workNote` is the note titled with the work, if one is.
 */
export type Character = { work: string; played: string; workNote: { type: string; id: string } | null; /** Read from the name, never saved: "Gandalf, in J.R.R. Tolkien" kept as a person, the part after ", in " a work (or an author) the book knows. */ from?: 'work' | 'author'; /** The name before ", in ", when `from` is set. */ called?: string }

/** "Gandalf, in J.R.R. Tolkien": the name and what it says they are in; null for any other name. */
export const inWork = (name: string): { called: string; work: string } | null => {
  const hit = /^(.+?),\s+in\s+(.+)$/.exec(name.trim())
  return hit ? { called: hit[1].trim(), work: hit[2].trim() } : null
}
export type SourcePage = { field: SourceField; name: string; thoughts: string; items: SourceItem[]; viaPage: SourceRef | null; found: SourceRef[]
  /** A line or two about them: Wikipedia's (with `bioUrl`, its credit) or your own (no url). `bioAt` is set once filled or written, so it is not asked again. */
  bio: string; bioUrl: string; bioAt: string
  /** What connects to them: the tags their notes carry, and the other side's pages (a person's sources, a source's people), most first. */
  tags: { tag: string; n: number }[]; links: SourceRef[]
  /** Each source's year, by its key, for the line under a quote. */
  years: Record<string, string>
  /** Set when they are a character in a work, not a real person. */
  character: Character | null
  /** The tasks whose names point at them ("meeting with Shaun"), open first (task-people.ts). */
  tasks: { id: string; title: string; status: string; dueAt: string | null }[] } & SourceFacts
/** The small card in a note's margin: the source it cites, who wrote it, and the rest of its line. */
export type SourceCard = { field: SourceField; name: string; author: string; what: string; born: string; died: string; via: string; viaPage: SourceRef | null }
/** Beside a page being written: the people it names (their own words, newest first) and word gems sharing its tags. */
export type Margin = {
  people: (SourceFacts & { name: string; thoughts: string; quotes: { type: string; id: string; kind: string; label: string; medium: string | null }[] })[]
  words: { id: string; label: string }[]
}
/** Others in the book who share a tag or a source with this one, closest first. */
export type SourceNear = { name: string; shared: number }
export type SourceGraph = { nodes: { type: string; id: string; title: string; private?: boolean; kind: string; links: number }[]; edges: [string, string, number?][]; alone: number }

/** A rename done (how many notes it changed, and its Undo), or the question to ask first: merge into the one with that name? */
export type RenameResult = { count: number; token?: string; name?: string; merge?: { into: string; said: string } }
type Cell = string | number | null
type RenamePut = { table: string; id: string; col: string; before: Cell; after: Cell }
const renamed = new Map<string, { field: SourceField; keys: string[]; puts: RenamePut[]; pages: Record<string, Cell>[]; people: Record<string, Cell>[] }>()

const FIELDS: SourceField[] = ['attribution', 'medium']
const isField = (field: unknown): field is SourceField => field === 'attribution' || field === 'medium'

const ensureTaskPeople = (): void => database().exec('create table if not exists task_people (task_id text not null, field text not null, name text not null, primary key (task_id, field, name))')

/**
 * Every person and source the book knows by name, as People and Sources list them: what a task's words are matched
 * against (task-people.ts). A character is kept apart from People and is not matched; a source named by a long
 * line or an address is no name.
 */
export function knownNames(): Known[] {
  const db = database()
  const rows = db.prepare(`select 'attribution' as field, attribution as name from captures where coalesce(trim(attribution), '') != '' and status != 'discarded'
    union select 'attribution', attribution from nuggets where coalesce(trim(attribution), '') != '' and binned_at is null
    union select 'medium', medium from captures where coalesce(trim(medium), '') != '' and status != 'discarded'
    union select 'medium', medium from nuggets where coalesce(trim(medium), '') != '' and binned_at is null
    union select field, name from source_pages where work = ''`).all() as Known[]
  const cast = new Set((db.prepare("select key from source_pages where field = 'attribution' and work != ''").all() as { key: string }[]).map((one) => one.key))
  const seen = new Set<string>()
  return rows.filter((one) => {
    const key = `${one.field}:${personKey(one.name)}`
    if (seen.has(key) || one.name.length > 60 || /[/:]/.test(one.name) || (one.field === 'attribution' && cast.has(personKey(one.name)))) return false
    seen.add(key)
    return true
  })
}

/**
 * Who a task's words name, by the Mac's own reader (Apple's Natural Language, every Mac, offline, a few thousandths of a
 * second for a line). null when it could not be asked (not a Mac, the helper missing or stopped): no rule of the app's
 * own stands in for it. Someone new is taken as a note's offers take them (roots.ts peopleIn): a full name, since one
 * word alone is wrong too often ("Reread Frankenstein").
 */
async function namedIn(text: string): Promise<NamedIn | null> {
  const said = await understand('read', { text: text.slice(0, 2000) })
  if (said.error || !Array.isArray(said.names)) return null
  const names = said.names as { text: string; kind: string }[]
  const tidy = peopleIn(names, everyday, () => true)
  return { people: [...new Set([...names.filter((one) => one.kind === 'person').map((one) => one.text), ...tidy])], fresh: tidy.filter((name) => name.includes(' ')) }
}

/**
 * Link the people and sources a task's name points at, once it is made (`skip`: the places read as a date or kept as
 * plain words, as readTask got them): the Mac's reader is asked who is in the words, so the task is never held up for
 * it, and the pages are told when the links are in. Renamed (`was`, the old name): a name newly in it is linked, one no
 * longer in it is let go, and one in both keeps whatever it had, so a link taken off by its chip's x stays off.
 */
export async function linkTaskPeople(taskId: string, text: string, skip: { from: number; to: number }[] = [], was?: string): Promise<void> {
  const db = database()
  const [people, before] = await Promise.all([namedIn(text), was === undefined ? undefined : namedIn(was)])
  // The Mac did not answer: nothing is linked, and nothing is let go. Another book opened meanwhile, or the task gone: neither is this one's.
  if (!people || before === null || database() !== db || !db.prepare('select 1 from tasks where id = ?').get(taskId)) return
  ensureTaskPeople()
  const known = knownNames()
  const keyOf = (one: { field: string; name: string }): string => `${one.field}:${personKey(one.name)}`
  const now = namesInTask(text, people, known, skip).filter((one) => one.known)
  const had = before === undefined ? null : new Set(namesInTask(was!, before, known).filter((one) => one.known).map(keyOf))
  const after = new Set(now.map(keyOf))
  const gone = had ? taskPeople(taskId).filter((row) => !after.has(keyOf(row))) : []
  const fresh = now.filter((one) => !had?.has(keyOf(one)))
  for (const row of gone) db.prepare('delete from task_people where task_id = ? and field = ? and name = ?').run(taskId, row.field, row.name)
  for (const one of fresh) db.prepare('insert or ignore into task_people (task_id, field, name) values (?, ?, ?)').run(taskId, one.field, one.name)
  if (gone.length || fresh.length) changed()
}

/** The people and sources a task is linked to, for its page. */
export function taskPeople(taskId: string): Known[] {
  ensureTaskPeople()
  return database().prepare('select field, name from task_people where task_id = ? order by rowid').all(taskId) as Known[]
}

export function registerSources(): void {
  const db = database()
  db.exec('create table if not exists source_pages (field text not null, key text not null, name text not null, thoughts text not null default \'\', updated_at text not null, primary key (field, key))')
  const had = new Set((db.prepare('pragma table_info(source_pages)').all() as { name: string }[]).map((one) => one.name))
  for (const column of ['what', 'born', 'died', 'via', 'bio', 'bio_url', 'bio_at', 'bio_redirects', 'work', 'played']) if (!had.has(column)) db.exec(`alter table source_pages add column ${column} text not null default ''`)
  // Lines turned away before a page Wikipedia redirected to counted as theirs ("Napoleon Bonaparte" to "Napoleon") are asked for once more.
  if (!had.has('bio_redirects')) db.exec("update source_pages set bio_at = '' where bio = ''")

  /** Every note that has a who or a where, with what lists need to show it. */
  const everything = (): (SourceItem & { private: number })[] => {
    const rows = [
      ...db.prepare(`select 'capture' as type, id, kind, remembered_at is not null as gem, ${LABEL} as label, attribution, medium, fields, private, captured_at as at, coalesce(nullif(page_url, ''), ${LINK_ADDRESS}) as pageUrl, coalesce(window_title, case when kind = 'link' and json_valid(fields) then json_extract(fields, '$.title') end) as pageName from captures
        where status != 'discarded' and archived_at is null and kind not in ('task', 'todo') and status != 'promoted' and (coalesce(trim(attribution), '') != '' or coalesce(trim(medium), '') != '')`).all(),
      ...db.prepare(`select tier as type, id, kind, gem_name(title, body) as label, attribution, medium, fields, private, created_at as at, tier = 'deck' as deck,
        coalesce(nullif(page_url, ''), (select page_url from captures c where c.id = nuggets.capture_id)) as pageUrl,
        case when nullif(page_url, '') is not null then page_name else (select window_title from captures c where c.id = nuggets.capture_id and c.page_url is not null) end as pageName from nuggets
        where tier != 'card' and binned_at is null and archived_at is null and (coalesce(trim(attribution), '') != '' or coalesce(trim(medium), '') != '')`).all()
    ] as { type: string; id: string; kind: string; gem?: number; label: string; attribution: string | null; medium: string | null; fields: string | null; private: number; at: string; deck?: number; pageUrl: string | null; pageName: string | null }[]
    // Each made as one object, its fields read only when they hold what is looked for: copied three times over and every
    // card's fields read, a shared deck's 30,000 cards (each named by its deck) held main 400 ms on every read of Sources.
    return rows.map((row) => {
      let kept: Record<string, unknown> = {}
      if (row.fields && /"(location|rating|status)"/.test(row.fields))
        try {
          kept = JSON.parse(row.fields)
        } catch {
          // Unreadable fields are no fields.
        }
      const location = typeof kept.location === 'string' ? kept.location : null
      const rating = Number(kept.rating) || null
      const status = typeof kept.status === 'string' ? kept.status : null
      const item = { type: row.type, id: row.id, kind: row.kind, gem: !!row.gem, label: row.label, attribution: row.attribution, medium: row.medium, private: row.private, at: row.at, deck: row.deck,
        pageUrl: row.pageUrl, pageName: row.pageName, location, rating, status, voice: 'mine' as Voice }
      item.voice = voiceOf(item)
      return item
    })
  }

  /** The spelling used most for each name: "marcus aurelius" once and "Marcus Aurelius" three times is the latter. */
  const spelt = (names: string[]): string => {
    const counts = new Map<string, number>()
    for (const one of names) counts.set(one.trim(), (counts.get(one.trim()) ?? 0) + 1)
    // On a tie, the spelling with more capitals: a name is usually written with them.
    const caps = (word: string): number => (word.match(/\p{Lu}/gu) ?? []).length
    return [...counts].sort((a, b) => b[1] - a[1] || caps(b[0]) - caps(a[0]))[0][0]
  }

  const pages = (): ({ field: SourceField; key: string; name: string; thoughts: string; bio: string; bioUrl: string; bioAt: string; updated_at: string; work: string; played: string } & SourceFacts)[] =>
    db.prepare('select field, key, name, thoughts, what, born, died, via, bio, bio_url as bioUrl, bio_at as bioAt, updated_at, work, played from source_pages').all() as never

  /** The note titled with a work's name ("Dune #book"), if there is one: a character's page heads with it. */
  const noteTitled = (work: string): { type: string; id: string } | null => {
    const key = personKey(work)
    if (!key) return null
    const rows = [
      ...db.prepare(`select 'capture' as type, id, ${LABEL} as title from captures where status not in ('discarded', 'promoted') and archived_at is null`).all()
    ] as { type: string; id: string; title: string | null }[]
    const hit = rows.find((one) => personKey(withoutTags(one.title ?? '')) === key)
    return hit ? { type: hit.type, id: hit.id } : null
  }
  /**
   * A character's work: the one set on their page, or else, for a name like "Gandalf, in J.R.R. Tolkien" kept as a
   * person, the part after ", in " when the book knows it as a work (a source or a note of that title) or an author.
   */
  const characterOf = (page: { work: string; played: string } | undefined, name = '', items?: SourceItem[], all?: ReturnType<typeof pages>): Character | null => {
    if (page?.work) return { work: page.work, played: page.played, workNote: noteTitled(page.work) }
    const said = inWork(name)
    if (!said) return null
    const key = personKey(said.work)
    const list = items ?? everything()
    const known = all ?? pages()
    const workNote = noteTitled(said.work)
    if (workNote || list.some((one) => personKey(one.medium ?? '') === key) || known.some((one) => one.field === 'medium' && one.key === key))
      return { work: said.work, played: '', workNote, from: 'work', called: said.called }
    if (list.some((one) => personKey(one.attribution ?? '') === key) || known.some((one) => one.field === 'attribution' && one.key === key && !one.work))
      return { work: said.work, played: '', workNote: null, from: 'author', called: said.called }
    return null
  }

  /**
   * The page a "via" names, when one goes by that name: a source first, then a
   * person, whether it has a page of its own or only notes from it.
   */
  const viaPageOf = (via: string, items: (SourceItem & { private: number })[], all: ReturnType<typeof pages>): SourceRef | null => {
    const key = personKey(via)
    if (!key) return null
    for (const field of ['medium', 'attribution'] as const) {
      const page = all.find((one) => one.field === field && one.key === key)
      if (page) return { field, name: page.name }
      const mine = items.filter((one) => personKey(one[field] ?? '') === key)
      if (mine.length) return { field, name: spelt(mine.map((one) => one[field]!)) }
    }
    return null
  }

  ipcMain.handle('haligtree:sources', (): SourceSummary[] => {
    const items = everything()
    const all = pages()
    const out: SourceSummary[] = []
    for (const field of FIELDS) {
      const groups = new Map<string, SourceItem[]>()
      for (const item of items) {
        const value = item[field]?.trim()
        if (!value) continue
        const key = personKey(value)
        // Added to in place: copied whole for each note, a shared deck's 30,000 cards under one name took a second.
        const list = groups.get(key)
        if (list) list.push(item)
        else groups.set(key, [item])
      }
      for (const [key, list] of groups) {
        const times = list.map((one) => one.at).sort()
        const name = spelt(list.map((one) => one[field]!))
        const work = all.find((one) => one.field === field && one.key === key)?.work || (field === 'attribution' && inWork(name) ? characterOf(undefined, name, items, all)?.work : undefined) || undefined
        out.push({ field, name, count: list.length, quotes: list.filter((one) => one.voice === 'theirs').length, first: times[0], last: times.at(-1)!, work })
      }
      // A person whose notes are all archived went with them, into the Archive: never "Named, nothing kept yet" (the
      // owner, 6 Dec: 30 of 35 there had every quote archived at once). Back on Sources when one of them is restored.
      const archived = new Set((db.prepare(`select ${field} as name from nuggets where binned_at is null and archived_at is not null and coalesce(trim(${field}), '') != ''
        union select ${field} from captures where status != 'discarded' and archived_at is not null and coalesce(trim(${field}), '') != ''`).all() as { name: string }[]).map((one) => personKey(one.name)))
      for (const page of all) if (page.field === field && !groups.has(page.key) && !archived.has(page.key)) out.push({ field, name: page.name, count: 0, quotes: 0, first: page.updated_at, last: page.updated_at, work: page.work || undefined })
    }
    return out.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  })

  ipcMain.handle('haligtree:source', (_event, field: unknown, name: unknown): SourcePage | null => {
    if (!isField(field) || typeof name !== 'string' || !personKey(name)) return null
    const key = personKey(name)
    const items = everything().filter((one) => personKey(one[field] ?? '') === key).sort((a, b) => b.at.localeCompare(a.at))
    const all = pages()
    const page = all.find((one) => one.field === field && one.key === key)
    const via = page?.via ?? ''
    // Every other page found through this one: its "via" names it.
    const found = all.filter((one) => one.via && personKey(one.via) === key && !(one.field === field && one.key === key)).map((one) => ({ field: one.field, name: one.name }))
    // The tags their notes carry, read from each note's words.
    const counts = new Map<string, number>()
    const read = (table: string, ids: string[]): void => {
      if (!ids.length) return
      for (const row of db.prepare(`select title, body from ${table} where id in (${ids.map(() => '?').join(',')})`).all(...ids) as { title: string | null; body: string | null }[])
        for (const tag of tagsIn(`${row.title ?? ''} ${(row.body ?? '').replace(/["{}[\]:,]/g, ' ')}`)) counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
    read('captures', items.filter((one) => one.type === 'capture').map((one) => one.id))
    read('nuggets', items.filter((one) => one.type !== 'capture').map((one) => one.id))
    const tags = [...counts].filter(([tag]) => tag !== 'bit').map(([tag, n]) => ({ tag, n })).sort((a, b) => b.n - a.n || a.tag.localeCompare(b.tag)).slice(0, 8)
    // The other side: a person's sources, a source's people.
    const other: SourceField = field === 'attribution' ? 'medium' : 'attribution'
    const sides = new Map<string, string[]>()
    for (const one of items) {
      const value = one[other]?.trim()
      if (!value) continue
      const names = sides.get(personKey(value))
      if (names) names.push(value)
      else sides.set(personKey(value), [value])
    }
    const links = [...sides.values()].sort((a, b) => b.length - a.length).slice(0, 8).map((names) => ({ field: other, name: spelt(names) }))
    const years: Record<string, string> = {}
    for (const one of all) if (one.field === 'medium' && one.born) years[one.key] = one.born
    ensureTaskPeople()
    const tasks = (db.prepare(`select t.id, t.title, t.status, t.due_at as dueAt, p.name from task_people p join tasks t on t.id = p.task_id
      where p.field = ? and t.status != 'dropped' and t.held_at is null order by t.status = 'open' desc, coalesce(t.due_at, t.created_at) desc`).all(field) as { id: string; title: string; status: string; dueAt: string | null; name: string }[])
      .filter((one) => personKey(one.name) === key).map((one) => ({ id: one.id, title: one.title, status: one.status, dueAt: one.dueAt }))
    return { tasks, field, name: items.length ? spelt(items.map((one) => one[field]!)) : page?.name ?? name.trim(), thoughts: page?.thoughts ?? '', what: page?.what ?? '', born: page?.born ?? '', died: page?.died ?? '', via,
      viaPage: via ? viaPageOf(via, everything(), all) : null, found, items, bio: page?.bio ?? '', bioUrl: page?.bioUrl ?? '', bioAt: page?.bioAt ?? '', tags, links, years,
      character: field === 'attribution' ? characterOf(page, items.length ? spelt(items.map((one) => one[field]!)) : page?.name ?? name.trim(), undefined, all) : null }
  })

  // The card in a note's margin: its source (or, with none, who said it) and that page's line.
  ipcMain.handle('haligtree:source:card', (_event, who: unknown, where: unknown): SourceCard | null => {
    const author = typeof who === 'string' ? who.trim() : ''
    const title = typeof where === 'string' ? where.trim() : ''
    const field: SourceField | null = title ? 'medium' : author ? 'attribution' : null
    if (!field) return null
    const name = field === 'medium' ? title : author
    const all = pages()
    const page = all.find((one) => one.field === field && one.key === personKey(name))
    const via = page?.via ?? ''
    return { field, name, author: field === 'medium' ? author : '', what: page?.what ?? '', born: page?.born ?? '', died: page?.died ?? '', via, viaPage: via ? viaPageOf(via, everything(), all) : null }
  })

  // A page made by hand, or your thoughts on it saved: kept by its name, whether or not anything is from it yet.
  ipcMain.handle('haligtree:task:people', (_event, id: unknown) => (typeof id === 'string' ? taskPeople(id) : []))
  // A task's link to a person or a source taken off (its chip's x) or put back (Undo).
  ipcMain.handle('haligtree:task:people:set', (_event, id: unknown, field: unknown, name: unknown, on: unknown) => {
    if (typeof id !== 'string' || !isField(field) || typeof name !== 'string' || !name.trim()) return false
    ensureTaskPeople()
    if (on) db.prepare('insert or ignore into task_people (task_id, field, name) values (?, ?, ?)').run(id, field, name.trim())
    else db.prepare('delete from task_people where task_id = ? and field = ? and name = ?').run(id, field, name.trim())
    changed()
    return true
  })
  ipcMain.handle('haligtree:names:known', () => knownNames())
  // Who the Mac's own reader says is a person in a line being typed (understand.ts), null where it cannot be asked.
  ipcMain.handle('haligtree:names:read', (_event, text: unknown) => namedIn(String(text ?? '')))

  ipcMain.handle('haligtree:source:set', (_event, field: unknown, name: unknown, thoughts: unknown) => {
    if (!isField(field) || typeof name !== 'string' || !personKey(name)) return false
    const was = pages().find((one) => one.field === field && one.key === personKey(name))
    db.prepare('insert into source_pages (field, key, name, thoughts, updated_at) values (?, ?, ?, ?, ?) on conflict(field, key) do update set thoughts = excluded.thoughts, updated_at = excluded.updated_at')
      .run(field, personKey(name), name.trim(), typeof thoughts === 'string' ? thoughts : was?.thoughts ?? '', new Date().toISOString())
    changed()
    return true
  })

  // A line or two about them: Wikipedia's, kept here so it reads offline, or your own words in its place (no url).
  ipcMain.handle('haligtree:source:bio', (_event, field: unknown, name: unknown, bio: unknown, url: unknown) => {
    if (!isField(field) || typeof name !== 'string' || !personKey(name) || typeof bio !== 'string') return false
    const was = pages().find((one) => one.field === field && one.key === personKey(name))
    db.prepare('insert into source_pages (field, key, name, thoughts, bio, bio_url, bio_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?) on conflict(field, key) do update set bio = excluded.bio, bio_url = excluded.bio_url, bio_at = excluded.bio_at')
      .run(field, personKey(name), name.trim(), was?.thoughts ?? '', bio.trim().slice(0, 1200), typeof url === 'string' ? url : '', new Date().toISOString(), new Date().toISOString())
    changed()
    return true
  })

  // A person made a character of a work (and who played them, if anyone), or a real person again (`work` empty).
  // What they did and when they lived stay kept, unshown, so turning back loses nothing.
  ipcMain.handle('haligtree:source:character', (_event, name: unknown, work: unknown, played: unknown) => {
    if (typeof name !== 'string' || !personKey(name) || typeof work !== 'string') return false
    const was = pages().find((one) => one.field === 'attribution' && one.key === personKey(name))
    const next = work.trim().slice(0, 160)
    db.prepare(`insert into source_pages (field, key, name, thoughts, work, played, updated_at) values ('attribution', ?, ?, ?, ?, ?, ?)
      on conflict(field, key) do update set work = excluded.work, played = excluded.played, updated_at = excluded.updated_at`)
      .run(personKey(name), was?.name ?? name.trim(), was?.thoughts ?? '', next, next ? (typeof played === 'string' ? played.trim().slice(0, 80) : was?.played ?? '') : '', new Date().toISOString())
    changed()
    return true
  })

  // Every character in the book with the work they are in: what "@" offers beside People.
  ipcMain.handle('haligtree:characters', (): { name: string; work: string }[] =>
    pages().filter((one) => one.field === 'attribution' && one.work).map((one) => ({ name: one.name, work: one.work })).sort((a, b) => a.name.localeCompare(b.name)))

  // What they did and when they lived, each set on its own; a page is made for it if there is none.
  ipcMain.handle('haligtree:source:facts', (_event, field: unknown, name: unknown, facts: unknown) => {
    if (!isField(field) || typeof name !== 'string' || !personKey(name) || !facts || typeof facts !== 'object') return false
    const was = pages().find((one) => one.field === field && one.key === personKey(name))
    const next = { what: was?.what ?? '', born: was?.born ?? '', died: was?.died ?? '', via: was?.via ?? '' }
    for (const key of ['what', 'born', 'died', 'via'] as const) {
      const value = (facts as Record<string, Cell>)[key]
      if (typeof value === 'string') next[key] = value.trim().slice(0, 80)
    }
    db.prepare('insert into source_pages (field, key, name, thoughts, what, born, died, via, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?) on conflict(field, key) do update set what = excluded.what, born = excluded.born, died = excluded.died, via = excluded.via, updated_at = excluded.updated_at')
      .run(field, personKey(name), name.trim(), was?.thoughts ?? '', next.what, next.born, next.died, next.via, new Date().toISOString())
    changed()
    return true
  })

  // The margin of a page being written: each person it names with their page's
  // line and bio and their own words, and terms marked to remember sharing a tag with it.
  // Never a private note or a #bit, and never the page itself.
  ipcMain.handle('haligtree:margin', (_event, id: unknown, names: unknown): Margin => {
    if (typeof id !== 'string' || !Array.isArray(names)) return { people: [], words: [] }
    const shown = (one: { private: number; label: string; id: string }): boolean => !one.private && one.id !== id && !/(^|\s)#bit\b/i.test(one.label)
    const items = everything()
    const all = pages()
    const seen = new Set<string>()
    const people: Margin['people'] = []
    for (const name of names.filter((one): one is string => typeof one === 'string').slice(0, 12)) {
      const key = personKey(name)
      if (!key || seen.has(key)) continue
      seen.add(key)
      const mine = items.filter((one) => personKey(one.attribution ?? '') === key)
      const theirs = mine.filter((one) => one.voice === 'theirs' && shown(one)).sort((a, b) => b.at.localeCompare(a.at))
      const page = all.find((one) => one.field === 'attribution' && one.key === key)
      people.push({ name: mine.length ? spelt(mine.map((one) => one.attribution!)) : page?.name ?? name.trim(), what: page?.what ?? '', born: page?.born ?? '', died: page?.died ?? '', via: page?.via ?? '', thoughts: page?.thoughts ?? '',
        quotes: theirs.map(({ type, id, kind, label, medium }) => ({ type, id, kind, label, medium })) })
    }
    // The page's own tags are read once, up front: a table in a FROM can't see a name joined beside it, so reading them
    // inside the join failed with "no such column: page.fields" and took the page's save down with it (the owner, 9 Dec).
    const words = db.prepare(`with page as (select title, body, fields from captures where id = :id),
        ours as (select value from page, json_each(note_tags(page.title, page.body)) union select value from page, json_each(kept_tags(page.fields)))
      select n.id, label(n.title, n.body, n.named) as label from captures n
      where n.remembered_at is not null and n.kind = 'word' and n.status != 'discarded' and n.archived_at is null and not n.private and n.id != :id
        and exists (select 1 from (select value from json_each(note_tags(n.title, n.body)) union select value from json_each(kept_tags(n.fields))) theirs where theirs.value in (select value from ours))
      order by n.remembered_at desc limit 12`).all({ id }) as { id: string; label: string }[]
    return { people, words: words.filter((one) => shown({ ...one, private: 0 })).slice(0, 4) }
  })

  // Who else shares a tag or a source with this person: a source (medium) shared, or a #tag in both's words.
  ipcMain.handle('haligtree:source:near', (_event, name: unknown): SourceNear[] => {
    if (typeof name !== 'string' || !personKey(name)) return []
    const key = personKey(name)
    // A note's own tags, wherever they are in it: a #tag typed in its first line leaves its name (19dc0daf9), so the
    // name no longer shows them, and two people sharing one were never found "alongside" each other.
    const tagged = new Map((db.prepare(`select id, (select json_group_array(value) from (select value from json_each(note_tags('', body)) union select value from json_each(kept_tags(fields)))) as tags from captures where coalesce(trim(attribution), '') != ''
      union all select id, (select json_group_array(value) from (select value from json_each(note_tags(title, body)) union select value from json_each(kept_tags(fields)))) from nuggets where coalesce(trim(attribution), '') != ''`).all() as { id: string; tags: string }[])
      .map((row) => [row.id, row.tags]))
    const tagsOf = (id: string): string[] => {
      try {
        return (JSON.parse(tagged.get(id) ?? '[]') as string[]).map((tag) => String(tag).replace(/^#/, '').toLowerCase())
      } catch {
        return []
      }
    }
    const people = new Map<string, { names: string[]; marks: Set<string> }>()
    for (const item of everything()) {
      const who = item.attribution?.trim()
      if (!who) continue
      const one = people.get(personKey(who)) ?? { names: [], marks: new Set<string>() }
      one.names.push(who)
      if (item.medium?.trim()) one.marks.add(`where:${personKey(item.medium.split(',')[0])}`)
      for (const tag of tagsOf(item.id)) one.marks.add(`tag:${tag}`)
      people.set(personKey(who), one)
    }
    const mine = people.get(key)?.marks
    if (!mine?.size) return []
    return [...people].filter(([other]) => other !== key)
      .map(([, one]) => ({ name: spelt(one.names), shared: [...one.marks].filter((mark) => mine.has(mark)).length }))
      .filter((one) => one.shared > 0).sort((a, b) => b.shared - a.shared || a.name.localeCompare(b.name)).slice(0, 6)
  })

  // A person or a source renamed (a typo put right), or merged into one that
  // already has the new name. Every place the name lives changes in one go:
  // each note's who or where, its page (what they did, when they lived, the
  // bio), their photo, @mentions in note bodies and practices that load them.
  // Asked first when the new name is someone else's: `merge` says go ahead.
  ipcMain.handle('haligtree:source:rename', (_event, field: unknown, from: unknown, to: unknown, merge: unknown): RenameResult => {
    if (!isField(field) || typeof from !== 'string' || typeof to !== 'string') return { count: 0 }
    const fromKey = personKey(from)
    const toKey = personKey(to)
    if (!fromKey || !toKey || from.trim() === to.trim()) return { count: 0 }
    const items = everything()
    const mine = items.filter((one) => personKey(one[field] ?? '') === fromKey)
    const theirs = items.filter((one) => personKey(one[field] ?? '') === toKey)
    const pageOf = (key: string): Record<string, Cell> | undefined => db.prepare('select * from source_pages where field = ? and key = ?').get(field, key) as never
    const personOf = (key: string): Record<string, Cell> | undefined => db.prepare('select * from people where key = ?').get(key) as never
    const other = toKey !== fromKey && (theirs.length > 0 || !!pageOf(toKey) || (field === 'attribution' && !!personOf(toKey)?.avatar))
    // Merged, the page keeps the spelling it goes by.
    const name = other ? (theirs.length ? spelt(theirs.map((one) => one[field]!)) : String(pageOf(toKey)?.name ?? personOf(toKey)?.name ?? to.trim())) : to.trim()
    if (other && merge !== true) {
      const quotes = mine.filter((one) => one.voice === 'theirs').length
      const rest = mine.length - quotes
      const photo = field === 'attribution' && !!personOf(fromKey)?.avatar && !personOf(toKey)?.avatar
      const parts = [quotes && `${plural(quotes, 'quote')}`, rest && `${rest} ${quotes ? 'other ' : ''}${rest === 1 ? 'note' : 'notes'}`, photo && 'photo'].filter(Boolean) as string[]
      const one = parts.length === 1 && (quotes === 1 || rest === 1 || photo)
      const said = parts.length ? `Their ${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]} ${one ? 'comes' : 'come'} along.` : 'Their page comes along.'
      return { count: 0, merge: { into: name, said } }
    }
    const puts: RenamePut[] = []
    const set = (table: string, id: string, col: string, before: Cell, after: Cell): void => {
      db.prepare(`update ${table} set ${col} = ? where id = ?`).run(after, id)
      puts.push({ table, id, col, before, after })
    }
    const keys = [fromKey, toKey]
    const pagesBefore = keys.map(pageOf).filter(Boolean) as Record<string, Cell>[]
    const peopleBefore = field === 'attribution' ? (keys.map(personOf).filter(Boolean) as Record<string, Cell>[]) : []
    const touched = new Set<string>()
    atomically(() => {
      // Every note with the old name, in the Bin and tasks too, so none is left behind to come back under it.
      for (const table of ['captures', 'nuggets'])
        for (const row of db.prepare(`select id, ${field} as was from ${table} where coalesce(trim(${field}), '') != ''`).all() as { id: string; was: string }[])
          if (personKey(row.was) === fromKey && row.was !== name) {
            set(table, row.id, field, row.was, name)
            touched.add(`${table}:${row.id}`)
          }
      // The page: merged, the one kept keeps what it has and takes only what it lacks.
      const was = pageOf(fromKey)
      if (was) {
        const kept = other ? pageOf(toKey) : undefined
        db.prepare('delete from source_pages where field = ? and key in (?, ?)').run(field, fromKey, toKey)
        const pick = (col: string): string => String((kept?.[col] as string) || was[col] || '')
        db.prepare('insert into source_pages (field, key, name, thoughts, what, born, died, via, work, played, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .run(field, toKey, name, pick('thoughts'), pick('what'), pick('born'), pick('died'), pick('via'), pick('work'), pick('played'), new Date().toISOString())
      }
      if (field === 'attribution') {
        const face = personOf(fromKey)
        if (face) {
          const kept = other ? personOf(toKey) : undefined
          db.prepare('delete from people where key in (?, ?)').run(fromKey, toKey)
          db.prepare('insert into people (key, name, avatar, updated_at) values (?, ?, ?, ?)').run(toKey, name, (kept?.avatar as string | null) ?? face.avatar ?? null, new Date().toISOString())
        }
        // @mentions in note bodies.
        for (const table of ['captures', 'nuggets']) {
          for (const row of db.prepare(`select id, body from ${table} where body like '%person:%' or body like '%character:%'`).all() as { id: string; body: string }[]) {
            let body: unknown
            try {
              body = JSON.parse(row.body)
            } catch {
              body = row.body
            }
            const out = renamePerson(body, from, name, personKey)
            if (!out.count) continue
            set(table, row.id, 'body', row.body, typeof out.body === 'string' ? out.body : JSON.stringify(out.body))
            touched.add(`${table}:${row.id}`)
          }
        }
      }
    })
    const token = randomUUID()
    renamed.set(token, { field, keys, puts, pages: pagesBefore, people: peopleBefore })
    for (const old of [...renamed.keys()].slice(0, -20)) renamed.delete(old)
    changed()
    // Counted as the lists show them: a gem is its note, counted once, and a note's cards are part of it.
    const counted = [...touched].filter((one) => {
      const [table, id] = [one.slice(0, one.indexOf(':')), one.slice(one.indexOf(':') + 1)]
      return table !== 'nuggets' || !db.prepare("select 1 from nuggets where id = ? and tier = 'card'").get(id)
    })
    return { count: counted.length, token, name }
  })

  // Undo a rename: every place put back as it was, in one go.
  ipcMain.handle('haligtree:source:rename:undo', (_event, token: unknown) => {
    const done = renamed.get(String(token))
    renamed.delete(String(token))
    if (!done) return false
    atomically(() => {
      for (const one of [...done.puts].reverse()) db.prepare(`update ${one.table} set ${one.col} = ? where id = ?`).run(one.before, one.id)
      const back = (table: string, rows: Record<string, Cell>[], where: string, args: string[]): void => {
        db.prepare(`delete from ${table} where ${where}`).run(...args)
        for (const row of rows) db.prepare(`insert into ${table} (${Object.keys(row).join(', ')}) values (${Object.keys(row).map(() => '?').join(', ')})`).run(...Object.values(row))
      }
      back('source_pages', done.pages, 'field = ? and key in (?, ?)', [done.field, ...done.keys])
      if (done.field === 'attribution') back('people', done.people, 'key in (?, ?)', done.keys)
    })
    changed()
    return true
  })

  // A page made by hand and left empty can go again; one with notes from it is there because of them.
  // Gives back the whole page it removed (its photo's line, facts, citation and all), for its Undo to put back as it was.
  ipcMain.handle('haligtree:source:drop', (_event, field: unknown, name: unknown) => {
    if (!isField(field) || typeof name !== 'string') return null
    const row = db.prepare('select * from source_pages where field = ? and key = ?').get(field, personKey(name)) as Record<string, string> | undefined
    db.prepare('delete from source_pages where field = ? and key = ?').run(field, personKey(name))
    changed()
    return row ?? null
  })
  ipcMain.handle('haligtree:source:put-back', (_event, row: unknown) => {
    if (!row || typeof row !== 'object' || !isField((row as { field?: unknown }).field) || typeof (row as { key?: unknown }).key !== 'string') return false
    const columns = new Set((db.prepare('pragma table_info(source_pages)').all() as { name: string }[]).map((one) => one.name))
    const kept = Object.entries(row as Record<string, unknown>).filter(([column, value]) => columns.has(column) && typeof value === 'string')
    db.prepare(`insert or replace into source_pages (${kept.map(([column]) => column).join(', ')}) values (${kept.map(() => '?').join(', ')})`).run(...kept.map(([, value]) => value as string))
    changed()
    return true
  })

  // Quotes and sourced-looking gems that have lost their source, or never had one: each is nudged to get one.
  // Every one, so the count said over them is true (it said "200" with 505 waiting); the page shows five at a time.
  ipcMain.handle('haligtree:sources:missing', () => [
    ...db.prepare(`select 'capture' as type, id, kind, remembered_at is not null as gem, ${LABEL} as label, private, captured_at as at from captures
      where status != 'discarded' and archived_at is null and kind = 'quote' and coalesce(trim(attribution), '') = '' and coalesce(trim(medium), '') = '' order by captured_at desc`).all()
  ] as { type: string; id: string; kind: string; gem?: number; label: string; private: number; at: string }[])

  // The source-centred map: each who and where as a dot, joined to every note from it,
  // and a person joined to the book or show they said things in.
  ipcMain.handle('haligtree:sources:graph', (): SourceGraph => {
    const items = everything()
    const nodes = new Map<string, SourceGraph['nodes'][number]>()
    const edges = new Map<string, number>()
    const link = (a: string, b: string): void => {
      const pair = [a, b].sort().join('\n')
      edges.set(pair, (edges.get(pair) ?? 0) + 1)
    }
    for (const item of items) {
      // A shared deck's card is not a node of its own (1,448 paintings would bury your notes): its who joins its deck, its where, directly.
      const card = !!(item as { deck?: number }).deck
      if (!card) nodes.set(item.id, { type: item.type, id: item.id, title: item.label, private: !!item.private, kind: item.kind, links: 0 })
      const ends: string[] = []
      for (const field of FIELDS) {
        const value = item[field]?.trim()
        if (!value) continue
        const id = `${field === 'attribution' ? 'who' : 'where'}:${personKey(value)}`
        if (!nodes.has(id)) nodes.set(id, { type: 'source', id, title: value, kind: field === 'attribution' ? 'person' : 'source', links: 0 })
        if (!card) link(item.id, id)
        ends.push(id)
      }
      if (ends.length === 2) link(ends[0], ends[1])
    }
    for (const pair of edges.keys()) for (const end of pair.split('\n')) nodes.get(end)!.links += 1
    return { nodes: [...nodes.values()], edges: [...edges].map(([pair, n]) => [...(pair.split('\n') as [string, string]), n]), alone: 0 }
  })
}
