import type { DatabaseSync } from 'node:sqlite'
import { LABEL } from './book-words'
import { cardWords, plain, unfinished } from './card-words'
import { noteTags } from './book-tags'
import { mentionsIn } from './links-in'
import { LEARN_TAG } from './name'
import { dayKey, dayjs } from './dates'
import { BUDGET, cutTo, linkedTo, pickPassages, seeded, type Level, type Passage, type Picked, type Signal } from './insight-pick'
import { forInsights, isDecision, phrasesOf, sharedPhrase } from './insight-checks'
import { lineNotWorth, notWorth } from './worth'
import { standsAlone } from './gem-worth'
import { bookNamer } from './find-files'

/** Pairs drawn for one Connect before the turn is given up. */
const CONNECT_DRAWS = 8

/**
 * The Feed's one pool, read from the book (no Electron in it): every note, gem, page, question, capture, Journal day
 * and PDF or web highlight a person may be shown, as passages. The day's posts (book-feed.ts) and the insights
 * (insights.ts) both pick from it (insight-pick.ts), so there is one way things come back. It reads every note, so it
 * is asked of the reading thread (reader.ts), never on main.
 */
export type InsightAsk = { day: string; turn: number; level: Level; rested: string[] }
/** A passage with what a post shows of it: its kind, its words as stored, who said it, when last opened, its weight, and whether an importer brought it. */
export type Kept = Passage & { kind: string; body: string | null; who: string | null; visited: string | null; weight: number; archive: boolean; decision?: boolean; private?: boolean; /** A note kept in Writing (the Feed's "Pages"), not one in the Inbox. */ page?: boolean }

const textOf = (body: string | null): string => {
  try { return plain(JSON.parse(body ?? '')) } catch { return cardWords(body ?? '') }
}
/**
 * How much of a note's words sit in its checklist's tasks (0 to 1). A note that is mostly a to-do list ("today",
 * then six tasks) is work to do, not something kept: in the Feed it read as a task shown as a note.
 */
export const checklistShare = (body: string | null): number => {
  if (!body?.includes('"taskItem"')) return 0
  let all = 0
  let tasks = 0
  const walk = (node: { type?: string; text?: string; content?: unknown[] }, inTask: boolean): void => {
    const task = inTask || node.type === 'taskItem'
    if (typeof node.text === 'string') {
      const n = node.text.trim().length
      all += n
      if (task) tasks += n
    }
    for (const one of node.content ?? []) if (one && typeof one === 'object') walk(one as typeof node, task)
  }
  try { walk(JSON.parse(body), false) } catch { return 0 }
  return all ? tasks / all : 0
}

/** A Journal day comes back once it is this many days old. */
const DAY_AFTER = 7

/** A highlight's PDF or page, by name. */
/**
 * The link that opens a highlight's PDF at its page, an EPUB's at its place (its CFI), or its web page, with the mark
 * shown. An EPUB's went to the web reader as if it were a page (found with item 114's sweep).
 */
export const highlightHref = (one: { id: string; src: string; page: number; cfi?: string | null }): string =>
  /\.pdf$/i.test(one.src) ? `${one.src}#page=${one.page}&mark=${one.id}`
    : /\.epub$/i.test(one.src) ? `${one.src}#page=${one.page}${one.cfi ? `&cfi=${encodeURIComponent(one.cfi)}` : ''}&mark=${one.id}`
    : `haligtree://article?href=${encodeURIComponent(one.src)}&mark=${one.id}`

/** An edit counts once the note was changed an hour or more after it was made (not the save that made it). */
const EDITED_AFTER = 3_600_000

export function bookInsights(db: DatabaseSync) {
  /**
   * What the person did with each note, by id (insight-pick.ts `matteredOf` weighs them): a heart in the Feed
   * (feed_reacts), a reply or thought on it (glosses), its last open (note_opens keeps only the latest), its words
   * edited later (nuggets.updated_at; captures keep no edit time), and a line of it highlighted in a PDF it was kept
   * from (pdf_highlights.gem_id). Never Review's grading (review_log) and never the app showing it (hints, the Feed).
   */
  const signalsOf = (rows: { id: string; made: string; edited?: string | null }[]): ((id: string) => Signal[]) => {
    const all = new Map<string, Signal[]>()
    const add = (id: string, kind: Signal['kind'], at: string | null | undefined): void => void (at && all.set(id, [...(all.get(id) ?? []), { kind, at }]))
    const read = (sql: string): { id: string; at: string }[] => { try { return db.prepare(sql).all() as { id: string; at: string }[] } catch { return [] } }
    for (const one of read("select substr(key, instr(key, ':') + 1) as id, day as at from feed_reacts where reaction = 'like'")) add(one.id, 'like', one.at)
    for (const one of read("select item_id as id, created_at as at from glosses where author = 'user'")) add(one.id, 'reply', one.at)
    for (const one of read('select id, at from note_opens')) add(one.id, 'open', one.at)
    for (const one of read('select gem_id as id, created_at as at from pdf_highlights where gem_id is not null')) add(one.id, 'edit', one.at)
    for (const row of rows) if (row.edited && new Date(row.edited).getTime() - new Date(row.made).getTime() >= EDITED_AFTER) add(row.id, 'edit', row.edited)
    return (id) => all.get(id) ?? []
  }

  /** `withPrivate`: private notes and gems too, for the Feed's "Private too" alone; the insights (Apple Intelligence's feed cards) never ask for them. */
  /**
   * The day of the last Start fresh: a Journal day written before it was put away with the rest of the book in spirit (a
   * day page has no Archive of its own), so the Feed brings back only days after it. No Start fresh: every day.
   */
  const freshFrom = (): string => {
    try { return ((db.prepare("select max(at) at from fresh_away").get() as { at: string | null } | undefined)?.at ?? '').slice(0, 10) } catch { return '' }
  }
  const pool = (withPrivate = false): Kept[] => {
    type Row = { type: Passage['type']; id: string; kind: string; title: string; body: string | null; made: string; who: string | null; visited: string | null; weight: number | null; archive: number; edited?: string | null; fields: string | null; private?: number; origin?: string | null; page?: number }
    const kept = withPrivate ? '' : 'and private = 0'
    const days = (db.prepare(`select 'day' as type, day as id, 'day' as kind, day as title, body, day as made, null as who, null as visited, 0 as archive, null as fields,
        (select count(*) from feed_reacts r where r.key = 'day:' || day_pages.day and r.reaction = 'like') as weight
      from day_pages where day < ? and day > ? and length(coalesce(body, '')) > 40`).all(dayKey(dayjs().subtract(DAY_AFTER, 'day')), freshFrom()) as Row[])
      // A day keeps no weight of its own: each like in the Feed is a step up, as a note's heart is.
      .map((day) => ({ ...day, weight: Math.min(4, 1.5 ** (day.weight ?? 0)) }))
    const rows = [
      ...db.prepare(`select case when tier = 'question' then 'question' else 'nugget' end as type, id, kind, gem_name(title, body) as title, body, created_at as made,
          attribution as who, last_visited_at as visited, surfacing_weight as weight, (coalesce(source, '') != '') as archive, updated_at as edited, fields, private,
          coalesce((select coalesce(c.origin_id, c.page_url) from captures c where c.id = nuggets.capture_id), capture_id, nullif(lower(trim(medium)), '')) as origin
        from nuggets where tier in ('nugget', 'question') ${kept} and suspended = 0 and binned_at is null and superseded_by is null and archived_at is null and (tier != 'question' or closed_at is null)`).all(),
      // Put away is away, however it got there (Older captures too): the Feed brings back only what is in your book, never
      // what Start fresh or the Archive holds (the owner, 1 Dec: "we put everything away for me to intentionally bring it back").
      // A capture already kept as a gem comes as the gem. A to-do, or a note made into a task, is work to do, not a
      // note: it lives on as its task in Tasks (captures say 'todo', never 'task', so the old test let every one in).
      ...db.prepare(`select 'capture' as type, id, kind, ${LABEL} as title, body, captured_at as made, attribution as who, surfaced_at as visited, surfacing_weight as weight, (imported_at is not null) as archive, fields, private, (status = 'filed') as page,
          coalesce(origin_id, page_url, nullif(lower(trim(medium)), '')) as origin from captures
        where kind not in ('task', 'todo') and not exists (select 1 from tasks t where t.origin_capture_id = captures.id) ${kept} and status != 'discarded' and archived_at is null and status != 'promoted' and id not in (select capture_id from nuggets where capture_id is not null)`).all(),
      ...days
    ] as Row[]
    const signals = signalsOf(rows)
    const out: Kept[] = []
    for (const row of rows) {
      const text = textOf(row.body).replace(/(?<=^|\s)#\p{L}[\p{L}\p{N}_/-]*/gmu, '').replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim()
      // Read from the words as written (a stored body is JSON: its "\n#tag" is no tag until read).
      const tags = noteTags(row.title, row.body, row.fields)
      // #bits never come up, nor the app's own lessons (#learn-haligtree): they are not yours.
      if (tags.includes('bit') || tags.includes(LEARN_TAG)) continue
      // Nor work to do (#todo, #bug): a reminder brought back weeks late is noise, not something kept (the user, 22 Nov).
      if (tags.includes('todo') || tags.includes('bug')) continue
      // Nor an importer's placeholder still to be written ("⚠️ … not yet captured … complete this note"): a to-do too.
      if (unfinished(text)) continue
      // Nor a to-do list kept as a note: half its words or more in its tasks (a Journal day too).
      if (checklistShare(row.body) >= 0.5) continue
      // Its name as the card shows it, its #tags taken out ("Primavera #renaissance" reads "Primavera").
      const title = row.type === 'day' ? row.title : row.title.replace(/(?<=^|\s)#\p{L}[\p{L}\p{N}_/-]*/gu, '').replace(/\s+/g, ' ').trim() || row.title
      // Nor a note with too little to say: "test 2", a one-word quote, a Journal day of "[[". A picture says enough.
      const said = ((row.type === 'day' ? text : text.toLowerCase().includes(title.toLowerCase()) ? text : `${title} ${text}`).match(/[\p{L}\p{N}]+/gu) ?? [])
      const pictured = /(haligtree|mindflow):\/\/assets\/[^"\s)]+\.(png|jpe?g|gif|webp|heic|avif)/i.test(row.body ?? '')
      if (!pictured && (said.length < 3 || (said.length <= 5 && /^(test|testing|this is a test)\b/i.test(said.join(' '))))) continue
      // Nor one not worth a reader's attention (worth.ts): a transcript, a to-do, a bug, a link or a list with little
      // else (the owner, 27 Nov: a meeting's song lyrics came back "From the archives").
      if (notWorth(text, { title: row.type === 'day' ? '' : title, tags, kind: row.kind, pictured })) continue
      let fields: Record<string, unknown> | null = null
      try { fields = row.fields ? JSON.parse(row.fields) as Record<string, unknown> : null } catch { /* None to read. */ }
      out.push({
        type: row.type, id: row.id, kind: row.kind, title, text, body: row.body, made: row.made, who: row.who, visited: row.visited, weight: row.weight ?? 1, archive: !!row.archive, tags, signals: signals(row.id), origin: row.origin ?? null,
        ...(isDecision(row.kind, fields) ? { decision: true } : {}),
        ...(row.private ? { private: true } : {}),
        ...(row.page ? { page: true } : {}),
        links: [...mentionsIn(row.body).keys()].map((link) => (link.includes(':') ? link.slice(link.indexOf(':') + 1) : link))
      })
    }
    // Highlights in PDFs and web pages not kept as a gem (a kept one comes as its gem, above), each named by its book's title.
    const bookName = bookNamer(db)
    let reading = new Map<string, { page: number; at: string }>()
    try { reading = new Map((db.prepare('select src, page, read_at as at from pdf_reading').all() as { src: string; page: number; at: string }[]).map((one) => [one.src, one])) } catch { /* Before PDF reading was kept: none. */ }
    try {
      for (const one of db.prepare('select * from pdf_highlights where gem_id is null').all() as { id: string; src: string; page: number; quote: string; note: string | null; created_at: string; surfacing_weight?: number | null }[]) {
        const text = [one.quote, one.note].filter(Boolean).join('\n')
        if (notWorth(text, { kind: 'highlight' })) continue
        // Its page come back to a day or more after it was marked: a re-read (pdf_reading keeps only the page each PDF was
        // last left at, so the reading that marked it, still on that page, does not count).
        const read = reading.get(one.src)
        const reread: Signal[] = read && read.page === one.page && new Date(read.at).getTime() - new Date(one.created_at).getTime() >= 86_400_000 ? [{ kind: 'open', at: read.at }] : []
        out.push({ type: 'highlight', id: one.id, kind: 'highlight', title: bookName(one.src), text, body: text, made: one.created_at, who: null, visited: null, weight: one.surfacing_weight ?? 1, archive: false, tags: [], links: [], href: highlightHref(one), origin: one.src, signals: [...signals(one.id), ...reread] })
      }
    } catch {
      // A book from before highlights: none.
    }
    // Links count both ways: a note linked to from another has that one as a neighbour too.
    const back = new Map<string, string[]>()
    for (const one of out) for (const to of one.links) back.set(to, [...(back.get(to) ?? []), one.id])
    // Linked from another note: it mattered enough to point to, dated by when the linking note was last written.
    const writtenAt = new Map(rows.map((row) => [row.id, row.edited && row.edited > row.made ? row.edited : row.made]))
    for (const one of out) for (const from of back.get(one.id) ?? []) if (from !== one.id) one.signals = [...(one.signals ?? []), { kind: 'link', at: writtenAt.get(from) ?? one.made }]
    for (const one of out) one.links = [...new Set([...one.links, ...(back.get(one.id) ?? [])])]
    return out
  }
  // A decision is never in a Connect or a Stretch: its call is the person's own, and comes back as itself, as a "Check back"
  // post on its date (feed.ts) with the words it was decided in.
  // A Connect is only asked of two notes that share a phrase that says something (two or three words, never one) (a fact the app finds, insight-checks.ts
  // `sharedPhrase`): up to eight pairs are drawn for the turn, each the same every time, then each drawn note's own echo
  // is looked for across the book, before the turn is given up.
  // An insight is only made from a note with a line that stands alone read cold, as a gem must (gem-worth.ts): Hal AI is
  // never asked to turn over a to-do, a question about a feature or a list of titles, nor a note with a link, code, the
  // app or a bug anywhere in it (worth.ts `lineNotWorth`, read over the whole note).
  const pick = ({ day, turn, level, rested }: InsightAsk): Picked | null => {
    const from = forInsights(pool(), level).filter((one) => standsAlone(one.text) && !lineNotWorth(one.text))
    if (level !== 'connect') return pickPassages(from, level, day, turn, new Set(rested))
    const drawn: Picked[] = []
    for (let draw = 0; draw < CONNECT_DRAWS; draw++) {
      const picked = pickPassages(from, level, day, turn + draw * 1000, new Set(rested))
      if (!picked) return null
      const [a, b] = picked.passages
      if (a && b && sharedPhrase(`${a.title} ${a.text}`, `${b.title} ${b.text}`)) return picked
      drawn.push(picked)
    }
    // No drawn pair shares a phrase: each drawn note looks for its own echo across the book instead. Pairs drawn blind
    // miss the few that do in a book whose notes seldom repeat each other (5 Dec: in the example book, 157 of its 41,041
    // pairs share a phrase, and the Feed's sixteen tries a day made one insight). Each note's phrases are read once, as cut
    // for the model, so the phrase found is one the model is shown.
    const resting = new Set(rested)
    const rng = seeded(`${day}:${turn}:echo`)
    const others = from.filter((one) => !resting.has(one.id) && one.text.trim().length >= 20).map((one) => {
      const cut = { ...one, text: cutTo(one.text, Math.floor(BUDGET / 2)) }
      return { one: cut, phrases: phrasesOf(`${cut.title} ${cut.text}`) }
    })
    for (const { lane, passages: [a] } of drawn) {
      const mine = phrasesOf(`${a.title} ${a.text}`)
      const echoes = others.filter(({ one, phrases }) => one.id !== a.id && !linkedTo(a, one) && [...phrases].some((phrase) => mine.has(phrase)))
      if (echoes.length) return { lane, passages: [a, echoes[Math.floor(rng() * echoes.length)].one] }
    }
    return null
  }
  return { pool, pick }
}
