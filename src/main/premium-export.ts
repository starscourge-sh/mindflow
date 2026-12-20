import type { DatabaseSync } from 'node:sqlite'
import { tagsIn } from './tag-words.ts'
import { isTagsName, tagsKept } from './property-tags.ts'
import { QUESTIONS } from './journal-words.ts'

/**
 * The export you can open in another app: folders as folders, a gem and the
 * note it came from linked both ways, one file for each deck, highlights with
 * their source, and a readme that says what each part is. The pictures stay
 * in assets/, and each note points at them from where it sits.
 */

export type ExportPreview = {
  pages: number
  gems: number
  questions: number
  notes: number
  decks: number
  highlights: number
  files: number
  sample: { path: string; text: string }[]
}

type Folder = { id: string; name: string; parent: string | null }
type Row = {
  id: string
  kind: 'page' | 'gem' | 'question' | 'note' | 'card'
  /** A gem's kind's own folder under Gems: Quotes, Terms, Passages. */
  shelf?: string
  title: string
  body: unknown
  folder: string | null
  source: string | null
  deck: string | null
  front: Record<string, unknown>
  /** Its properties, written after `front` in its frontmatter (`frontmatter`). */
  fields?: unknown
}

const safe = (name: string): string => name.replace(/[\\/:*?"<>|#^[\]\n\r]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).trim() || 'Note'

/** A folder's path from the top, "Films/History". A loop in the tree stops. */
function folderPath(id: string | null, folders: Map<string, Folder>): string {
  const names: string[] = []
  const seen = new Set<string>()
  let at = id
  while (at && !seen.has(at)) {
    seen.add(at)
    const folder = folders.get(at)
    if (!folder) break
    names.unshift(safe(folder.name))
    at = folder.parent
  }
  return names.filter(Boolean).join('/')
}

const stemOf = (title: string, id: string, taken: Set<string>): string => {
  const base = safe(title) || id.slice(0, 8)
  let one = base
  for (let n = 2; taken.has(one.toLowerCase()); n++) one = `${base} ${n}`
  taken.add(one.toLowerCase())
  return one
}

/** The folder each kind of gem goes in under Gems/ (kept things, 19 Dec). */
const SHELVES: Record<string, string> = { note: 'Notes', quote: 'Quotes', word: 'Terms', link: 'Links', passage: 'Passages', question: 'Questions' }
const shelfOf = (kind: string): string => SHELVES[kind] ?? (safe(kind.charAt(0).toUpperCase() + kind.slice(1)) || 'Notes')

const depthOf = (path: string): string => '../'.repeat(path.split('/').length - 1)

/** The tags kept in a note's Properties, as the frontmatter's `tags` list; those written as #tags stay in its words. */
export const keptTags = (fields: unknown): string[] | null => {
  const tags = tagsKept(fields)
  return tags.length ? tags : null
}

/**
 * A note's own properties, each as a line of its frontmatter: every kind's facts live in its properties (a term's
 * meaning, a link's address, a quote's page), so a file carries them all (the owner, 19 Dec). The app's own keeping
 * (a leading _) and the tags (their own list) are left out; the lines the frontmatter already says are never repeated.
 */
const propertiesOf = (fields: unknown, said: Record<string, unknown>): Record<string, unknown> => {
  let all: unknown = fields
  if (typeof fields === 'string') try { all = JSON.parse(fields) } catch { return {} }
  if (!all || typeof all !== 'object' || Array.isArray(all)) return {}
  return Object.fromEntries(Object.entries(all as Record<string, unknown>).filter(([key, value]) => !key.startsWith('_') && !isTagsName(key) && !(key in said)
    && value !== null && value !== '' && (typeof value !== 'object' || Array.isArray(value))))
}

/**
 * A note's frontmatter: what the app says of it (`said`: its kind, when, who and where), then its own properties. The
 * one writer for every Markdown file of a note, the export's and its own copy beside the backups (backup.ts), so its
 * facts travel with it whichever file is read (the owner, 19 Dec: "each type indicates all its info in the properties").
 */
export function frontmatter(said: Record<string, unknown>, fields: unknown): string {
  const head = Object.entries({ ...said, ...propertiesOf(fields, said) }).filter(([, value]) => value !== null && value !== undefined && value !== '')
  return head.length ? `---\n${head.map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join('\n')}\n---\n\n` : ''
}

/** [[Name]], [[Name#here]] and [[Name|shown]], the name only. */
const linked = (text: string): string[] => [...text.matchAll(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g)].map((hit) => hit[1].trim()).filter(Boolean)

const callout = (question: string, answer: string): string => {
  const title = question.replace(/\s+/g, ' ').trim() || 'Card'
  const lines = (answer.trim() || ' ').split('\n')
  return [`> [!card]- ${title}`, ...lines.map((line) => `> ${line}`)].join('\n')
}

const readme = (counts: Omit<ExportPreview, 'sample' | 'files'>): string =>
  `# Your book

This folder is a copy of your book, written so you can open it somewhere else.

${counts.pages} pages, ${counts.gems} gems, ${counts.questions} questions, ${counts.notes} notes, ${counts.decks} decks, ${counts.highlights} sources with highlights.

- Writing holds pages, in the same folders they have in the book.
- Gems holds every note you marked to remember, a folder for each kind (Quotes, Terms, Passages...), and inside it the folders the note lives in. Its first lines say \`gem\`, \`kind\` and \`folder\`, so bringing it back puts it in its place. A passage points at the note it came from.
- Questions holds the questions you are holding or have answered, each with its clues.
- Notes holds a capture that is not in a folder.
- Decks holds one file for each deck. A card's question is the title of a folded callout, and the answer is inside it.
- Library holds the highlights from a source, with the page they were on.
- assets holds the pictures and files. A note points at them from its own place.

A link written \`[[like this]]\` is another note in this folder. Notes that point at this one are listed at the end, under Backlinks.

haligtree.json is the whole book as data. The files here are the copy you can read.
`

const folderReadme = `# Your book, as a folder

This folder is kept up to date by the app as you write. The book itself stays the one to trust: a change made here is not read back, and a file deleted here is written again.

- Your pages sit at the top, in the same folders they have in the book.
- Notes holds a capture that is not in a folder.
- Questions holds the questions you are holding or have answered, each with its clues.
- Gems holds every note you marked to remember, a folder for each kind, and inside it the folders the note lives in. Its first lines say \`gem\`, \`kind\` and \`folder\`.
- Journal holds what you wrote on Close the day, one file a day, by year.
- People holds one file for each person a note is by, listing those notes.
- Library holds the highlights from a source, with the page they were on.
- Decks holds one file for each deck. A card's question is the title of a folded callout, and the answer is inside it.
- Attachments holds the pictures and files. A note points at them from its own place.

A link written \`[[like this]]\` is another note in this folder. Private notes are never written here.
`

/**
 * The files of one book. `render` turns a stored body into Markdown. `nameOf`
 * is the file name the links use, and `assets` is the path from that file to
 * the pictures (`assets/` at the top of the export).
 *
 * `folder`: the book kept as a real folder (book-folder.ts) rather than an export: pages at the top, folders as
 * folders for every kind, Journal by date, People, Attachments for the pictures, and never a private note.
 */
export function layoutBook(
  db: DatabaseSync,
  render: (body: unknown, nameOf: (id: string) => string | undefined, assets: string, has: (name: string) => boolean) => string,
  { folder: asFolder = false }: { folder?: boolean } = {}
): { files: Map<string, string>; preview: ExportPreview; owners: Map<string, string> } {
  const assetsDir = asFolder ? 'Attachments' : 'assets'
  const has = (table: string): boolean => !!db.prepare("select 1 from sqlite_master where type = 'table' and name = ?").get(table)
  const folders = new Map<string, Folder>()
  if (has('note_groups')) {
    for (const row of db.prepare("select id, name, parent_id as parent from note_groups where list = 'folders' and coalesce(folder, 1) = 1").all() as Folder[])
      folders.set(row.id, row)
  }
  // The book's own Passages folder (kept-things.ts `passagesFolder`) is Gems/Passages itself: a passage kept in it is
  // written there, not a second Passages folder down (Gems/Passages/Passages/).
  let passagesAt = ''
  if (has('settings')) {
    try { passagesAt = folderPath(JSON.parse((db.prepare("select value from settings where key = 'passagesFolder'").get() as { value: string } | undefined)?.value ?? 'null'), folders) } catch { passagesAt = '' }
  }
  const rows: Row[] = []
  if (has('captures')) {
    const marked = !!db.prepare("select 1 from pragma_table_info('captures') where name = 'remembered_at'").get()
    // What an answered question concluded (kept-things.ts KEPT_COLUMNS): said in its first lines, as the app shows it.
    const answers = !!db.prepare("select 1 from pragma_table_info('captures') where name = 'answer'").get()
    for (const row of db.prepare(`select id, title, body, kind, status, private, captured_at as at, attribution, medium, fields, folder_id as folder,
      ${marked ? 'remembered_at as gem, origin_id as source' : 'null as gem, null as source'},
      ${answers ? "case when closed_how = 'answered' then nullif(trim(answer), '') end" : 'null'} as answer from captures where status != 'discarded'`).all() as Record<string, string | number | null>[]) {
      let title = String(row.title ?? '').trim()
      if (!title || title === 'Untitled') {
        try { title = String((db.prepare('select label(?, ?, 0) as n').get(row.title ?? '', row.body ?? '', ) as { n: string }).n ?? '') } catch { title = '' }
      }
      const folder = row.folder ? String(row.folder) : null
      // A note marked to remember is a gem, under Gems/<its kind>/<its own folders>/, saying so in its first lines so
      // bringing it back puts it in its folder, marked; one kept in Writing is one of its pages; the rest are notes.
      const gem = !!row.gem
      const said = gem
        ? { gem: true, kind: row.kind, answer: row.answer, folder: folderPath(folder, folders) || null, private: row.private ? true : null, captured: row.at, who: row.attribution, where: row.medium, tags: keptTags(row.fields) }
        : { kind: row.kind, answer: row.answer, private: row.private ? true : null, captured: row.at, who: row.attribution, where: row.medium, tags: keptTags(row.fields) }
      rows.push({
        id: String(row.id), kind: gem ? 'gem' : row.status === 'filed' ? 'page' : row.status === 'asked' ? 'question' : 'note', shelf: gem ? shelfOf(String(row.kind)) : undefined, title: title || 'Note',
        body: row.body, folder, source: row.source ? String(row.source) : null, deck: null,
        front: said, fields: row.fields
      })
    }
  }
  if (has('nuggets')) {
    // Cards, each in its deck's file. (Gems and questions are notes, above; goals and decks are not written.)
    for (const row of db.prepare("select id, title, body, prompt, kind, private, created_at as at, attribution, capture_id as source, deck, fields from nuggets where binned_at is null and superseded_by is null and tier = 'card'").all() as Record<string, string | number | null>[]) {
      rows.push({
        id: String(row.id), kind: 'card', title: String(row.prompt ?? '').trim() || String(row.title ?? '').trim() || 'Card', body: row.body, folder: null,
        source: row.source ? String(row.source) : null, deck: row.deck ? String(row.deck) : null,
        front: { kind: row.kind ?? 'card', private: row.private ? true : null, created: row.at, who: row.attribution, tags: keptTags(row.fields) }
      })
    }
  }
  if (asFolder) rows.splice(0, rows.length, ...rows.filter((row) => !row.front.private))
  // The readme and the made folders' names are never a page's own file name at the top.
  const taken = new Set<string>(asFolder ? ['readme', 'notes', 'gems', 'questions', 'journal', 'people', 'library', 'decks', 'attachments'] : [])
  const stem = new Map<string, string>()
  for (const row of rows) if (row.kind !== 'card') stem.set(row.id, stemOf(row.title, row.id, taken))
  const nameOf = (id: string): string | undefined => stem.get(id.replace(/^[a-z]+:/, ''))
  // A [[Name]] written in a note's own words opens only a note with that name in the export (Obsidian matches it whatever the case).
  const named = new Set([...stem.values()].map((one) => one.toLowerCase()))
  const isNote = (name: string): boolean => named.has(name.trim().toLowerCase())
  const pathOf = (row: Row): string => {
    const place = folderPath(row.folder, folders)
    if (row.kind === 'gem') {
      const within = row.shelf === 'Passages' && passagesAt && (place === passagesAt || place.startsWith(`${passagesAt}/`)) ? place.slice(passagesAt.length + 1) : place
      return `Gems/${row.shelf}/${within ? `${within}/` : ''}${stem.get(row.id)}.md`
    }
    if (asFolder) {
      const dir = row.kind === 'question' ? 'Questions' : place || (row.kind === 'note' ? 'Notes' : '')
      return `${dir ? `${dir}/` : ''}${stem.get(row.id)}.md`
    }
    // A question is held in Questions, its own section (questions-apart.ts), in no folder.
    if (row.kind === 'question') return `Questions/${stem.get(row.id)}.md`
    const home = row.kind === 'page' ? 'Writing' : 'Notes'
    const dir = place ? `${home}/${place}` : home
    return `${dir}/${stem.get(row.id)}.md`
  }
  const text = new Map<string, string>()
  for (const row of rows) {
    if (row.kind === 'card') continue
    const path = pathOf(row)
    text.set(row.id, render(row.body, nameOf, `${depthOf(path)}${assetsDir}/`, isNote))
  }
  // A passage (or a gem made from a note) and the note it was kept from point at each other. Backlinks are the links the notes themselves wrote.
  const pointed = new Map<string, string[]>()
  const addPoint = (id: string, from: string): void => {
    const list = pointed.get(id) ?? []
    if (!list.includes(from)) list.push(from)
    pointed.set(id, list)
  }
  for (const row of rows) {
    if (row.kind === 'card') continue
    for (const name of linked(text.get(row.id) ?? '')) {
      const hit = [...stem.entries()].find(([, one]) => one === name)?.[0]
      if (hit && hit !== row.id) addPoint(hit, stem.get(row.id)!)
    }
  }
  for (const row of rows) {
    if (row.kind !== 'gem' || !row.source || !stem.has(row.source)) continue
    const from = stem.get(row.source)!
    const mine = stem.get(row.id)!
    text.set(row.id, `${text.get(row.id) ?? ''}\n\nKept from [[${from}]].\n`)
    addPoint(row.source, mine)
  }
  const files = new Map<string, string>()
  // Which note each file is: the book's folder renames a note's file when its title or folder changes.
  const owners = new Map<string, string>()
  const counts = { pages: 0, gems: 0, questions: 0, notes: 0, decks: 0, highlights: 0 }
  // A question's clues kept as rows of their own (glosses; GLOSSARY "Clue"), in the order they came, each a dated line
  // under its words, beside the note it came from where that note is a file too. Never a file each.
  const cluesOf = has('glosses') && !!db.prepare("select 1 from pragma_table_info('glosses') where name = 'source_id'").get()
    ? db.prepare('select body, created_at as at, source_id as source from glosses where item_id = ? order by created_at') : null
  const clues = (row: Row): string => {
    if (row.front.kind !== 'question' || !cluesOf) return ''
    const lines = (cluesOf.all(row.id) as { body: string; at: string | null; source: string | null }[]).map((clue) => {
      const words = String(clue.body ?? '').replace(/\s+/g, ' ').trim()
      const from = clue.source && clue.source !== row.id ? stem.get(clue.source) : undefined
      return `- ${clue.at ? `${String(clue.at).slice(0, 10)}: ` : ''}${words}${from ? `${words ? ' ' : ''}([[${from}]])` : ''}`
    })
    return lines.length ? `\n## Clues\n\n${lines.join('\n')}\n` : ''
  }
  for (const row of rows) {
    if (row.kind === 'card') continue
    counts[row.kind === 'page' ? 'pages' : row.kind === 'gem' ? 'gems' : row.kind === 'question' ? 'questions' : 'notes'] += 1
    const mine = stem.get(row.id)!
    const back = (pointed.get(row.id) ?? []).filter((one) => one !== mine)
    const tail = back.length ? `\n\n## Backlinks\n\n${back.map((one) => `- [[${one}]]`).join('\n')}\n` : ''
    const front = frontmatter({ ...row.front, title: row.title }, row.fields)
    owners.set(pathOf(row), row.id)
    files.set(pathOf(row), `${front}# ${row.title}\n\n${(text.get(row.id) ?? '').trim()}\n${clues(row)}${tail}`)
  }
  const decks = new Map<string, Row[]>()
  for (const row of rows) {
    if (row.kind !== 'card') continue
    const answer = render(row.body, nameOf, `../${assetsDir}/`, isNote)
    const tag = row.deck || tagsIn(`${row.title}\n${answer}`)[0] || 'Cards'
    const list = decks.get(tag) ?? []
    list.push({ ...row, body: answer })
    decks.set(tag, list)
  }
  for (const [tag, cards] of decks) {
    counts.decks += 1
    const name = stemOf(tag, tag, taken)
    const body = cards.map((card) => callout(card.title, String(card.body ?? ''))).join('\n\n')
    files.set(`Decks/${name}.md`, `---\ndeck: ${JSON.stringify(tag)}\ncards: ${cards.length}\n---\n\n# ${tag}\n\n${body}\n`)
  }
  if (has('pdf_highlights')) {
    const marks = db.prepare('select src, page, quote, note, gem_id as gem from pdf_highlights order by src, page').all() as { src: string; page: number; quote: string; note: string | null; gem: string | null }[]
    const bySrc = new Map<string, typeof marks>()
    for (const mark of marks) {
      const list = bySrc.get(mark.src) ?? []
      list.push(mark)
      bySrc.set(mark.src, list)
    }
    for (const [src, list] of bySrc) {
      counts.highlights += 1
      const base = safe(src.split('/').pop()?.replace(/\.pdf$/i, '') || 'Highlights')
      const name = stemOf(base, src, taken)
      const lines = list.map((mark) => {
        const gem = mark.gem && stem.get(mark.gem) ? `\n\nKept as [[${stem.get(mark.gem)}]].` : ''
        const note = mark.note ? `\n\n${mark.note}` : ''
        return `> ${mark.quote.replace(/\n/g, '\n> ')}\n\np. ${mark.page}${note}${gem}`
      }).join('\n\n')
      files.set(`Library/${name}.md`, `# ${base}\n\nFrom ${src}\n\n${lines}\n`)
    }
  }
  if (asFolder) {
    // Journal by date: a day's answers from Close the day, one file a day in its year.
    if (has('journal')) {
      const days = new Map<string, { question: string; answer: string }[]>()
      for (const row of db.prepare("select day, question, answer from journal where answer != '' order by day, question").all() as { day: string; question: string; answer: string }[]) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(row.day)) continue
        ;(days.get(row.day) ?? days.set(row.day, []).get(row.day)!).push(row)
      }
      for (const [day, answers] of days) {
        const body = answers.map((one) => `## ${(QUESTIONS as Record<string, string>)[one.question] ?? one.question}\n\n${one.answer.trim()}`).join('\n\n')
        files.set(`Journal/${day.slice(0, 4)}/${day}.md`, `---\ndate: ${day}\n---\n\n# ${day}\n\n${body}\n`)
      }
    }
    // People: one file for each person a note is by, linking every note of theirs.
    const byWho = new Map<string, string[]>()
    for (const row of rows) {
      const who = typeof row.front.who === 'string' ? row.front.who.trim() : ''
      if (!who || row.kind === 'card') continue
      ;(byWho.get(who) ?? byWho.set(who, []).get(who)!).push(stem.get(row.id)!)
    }
    for (const [who, names] of byWho) {
      const name = stemOf(who, who, taken)
      files.set(`People/${name}.md`, `---\nperson: ${JSON.stringify(who)}\n---\n\n# ${who}\n\n${names.sort().map((one) => `- [[${one}]]`).join('\n')}\n`)
    }
  }
  const about = asFolder ? folderReadme : readme(counts)
  files.set('README.md', about)
  const sample = [{ path: 'README.md', text: about.slice(0, 700) }]
  for (const [path, body] of files) {
    if (sample.length >= 4 || path === 'README.md') continue
    if (/^(Writing|Decks|Gems|Questions|Notes|Library)\//.test(path)) sample.push({ path, text: body.slice(0, 700) })
  }
  return { files, owners, preview: { ...counts, files: files.size, sample } }
}
