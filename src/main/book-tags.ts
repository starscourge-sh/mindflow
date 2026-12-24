import type { DatabaseSync } from 'node:sqlite'
import { KEPT_IN, LABEL } from './book-words'
import { plain } from './card-words'
import { ownWords } from './kinds'
import { tagsBeside } from './property-tags'
import { tagsIn } from './tag-words'

/**
 * One note's tags, from its name and its words, then any added in Properties
 * (property-tags.ts) that the words do not already say. Read the same way on
 * main and on the reading thread. `fields` is the note's properties as kept,
 * or the JSON they are stored as.
 */
export function noteTags(title: unknown, body: unknown, fields?: unknown): string[] {
  let words = ''
  const own = ownWords(String(body ?? 'null'))
  try {
    words = plain(JSON.parse(own))
  } catch {
    words = own
  }
  return tagsBeside(tagsIn(`${title ?? ''} ${words}`), fields)
}

/**
 * The tags, as a read of the book and nothing else (no Electron in it): they
 * are worked out from every note's words, so they are asked of the reading
 * thread (reader.ts) and never hold main. Each ask carries the book's stamp
 * (captures.ts `bookStamp`): while it has not moved, the list is not read again.
 */
export function bookTags(db: DatabaseSync) {
  // --- tags, worked out from the words every time so they cannot go stale
  // What a tag holds is one list, whoever asks: the sidebar, the Tags page and
  // the tag's own page count the same things. Out of it: the Bin, the
  // archive, cards, and a note made into tasks that are all in the Bin (it
  // went there with them). Kept but not shown until asked (`later`): a task
  // done, a to-do note dealt with, and a note made into a task, which lives
  // on as that task, as Everything shows them.
  const madeInto = (status: string): string => `exists (select 1 from tasks t where t.status ${status} and (t.origin_capture_id = captures.id or t.id in (select task_id from task_links where item_id = captures.id)))`
  const TAG_CAPTURES = `status != 'discarded' and archived_at is null and not (status = 'resolved' and ${madeInto("= 'dropped'")} and not ${madeInto("!= 'dropped'")})`
  const TAG_TASKS = "status != 'dropped'"
  const CAPTURE_LATER = `select status = 'resolved' and (kind = 'todo' or ${madeInto("!= 'dropped'")})`
  let tagsOf = new Map<string, { title: string; body: string; fields: string | null; tags: string[] }>()
  type Tagged = { tag: string; id: string; type: string; title: string; private: boolean; later: boolean; /** Open, in Maybe. */ maybe: boolean; at: string; /** A note's or gem's kind, for its row's sign. */ kind?: string }
  // The whole list, kept until the book's stamp moves (captures.ts `bookStamp`): the sidebar, the Tags page and a
  // note's own tags each ask after every change, and all but the first are answered from here.
  let listed: { stamp: number; rows: Tagged[] } | null = null
  const tagged = (stamp: number): Tagged[] => {
    if (listed?.stamp === stamp) return listed.rows
    const rows = [
      // Every note, a gem and a question among them (kept things, 19 Dec: each once, as itself), then the goals.
      ...(db.prepare(`select id, 'capture' as type, ${LABEL} as title, body, fields, kind, private, (${CAPTURE_LATER}) as later, captured_at as at from captures where ${TAG_CAPTURES}`).all() as Record<string, string>[]),
      ...(db.prepare("select id, tier as type, title, body, fields, private, 0 as later, created_at as at from nuggets where archived_at is null and superseded_by is null and tier not in ('card', 'deck')").all() as Record<string, string>[]),
      // A task in the Bin is out of every tag, as a capture there is. A task has no properties list.
      ...(db.prepare(`select id, 'task' as type, title, notes as body, private, status = 'done' as later, step_of as step, held_at is not null as held, created_at as at from tasks where ${TAG_TASKS}`).all() as Record<string, string>[])
    ]
    // An alias counts as the tag it stands for, without the words changing.
    const alias = new Map((db.prepare('select tag, alias_of from tag_meta where alias_of is not null').all() as { tag: string; alias_of: string }[]).map((row) => [row.tag, row.alias_of]))
    // Each note's tags kept with the words they came from, per note: an
    // autosave reads one body again, not every body there is.
    const was = tagsOf
    tagsOf = new Map()
    const worn = rows.map((row) => {
      const key = `${row.type}:${row.id}`
      let kept = was.get(key)
      if (kept?.title !== row.title || kept.body !== row.body || kept.fields !== (row.fields ?? null))
        kept = { title: row.title, body: row.body, fields: row.fields ?? null, tags: noteTags(row.title, row.body, row.fields) }
      tagsOf.set(key, kept)
      return alias.size ? [...new Set(kept.tags.map((tag) => alias.get(tag) ?? tag))] : kept.tags
    })
    const taskAt = new Map<string, number>()
    rows.forEach((row, at) => row.type === 'task' && taskAt.set(row.id, at))
    const all: Tagged[] = []
    rows.forEach((row, at) => {
      // The task it is a subtask of, unless that one is done and this is not: it is still to do, on its own.
      const up = row.step && row.step !== row.id ? taskAt.get(row.step) : undefined
      const over = up !== undefined && Number(rows[up].later) && !Number(row.later) ? undefined : up
      // A task in Maybe is held apart, never added to the live ones: after Start fresh a tag still said "2 tasks" over
      // two held in "From before" (the owner, 18 Dec). Left out altogether, its page said "Everything is done" over
      // tasks still waiting there ("how do i view tasks with this tag as well?", 23 Dec). A subtask not in Maybe itself
      // (a light one never is) stands in it under its task, as Tasks draws it.
      const maybe = row.type === 'task' && !Number(row.later) && (!!Number(row.held) || (over !== undefined && !!Number(rows[over].held)))
      for (const tag of worn[at]) {
        // A subtask of a task that carries the tag too is a part of it, drawn and counted under it as Tasks draws
        // it (lib/tasks.ts nestSubtasks): counted beside it, "2 tasks" stood over one row and its fold.
        if (over !== undefined && worn[over].includes(tag)) continue
        all.push({ tag, id: row.id, type: row.type, title: row.title, private: !!Number(row.private), later: !!Number(row.later), maybe, at: row.at, kind: row.kind || undefined })
      }
    })
    listed = { stamp, rows: all }
    return all
  }
  // `count` is what the tag's page shows at first; `maybe`, the tasks waiting in Maybe, folded under it; `later`, the
  // done ones it keeps under a click.
  const tags = (stamp: number) => {
    // `last`: when it was last written into anything; `recent`: how many carrying it are from the last 30 days, so Tags can say which are growing.
    const counts = new Map<string, { count: number; maybe: number; later: number; last: string; recent: number }>()
    const month = new Date(Date.now() - 30 * 86_400_000).toISOString()
    for (const { tag, later, maybe, at } of tagged(stamp)) {
      let one = counts.get(tag)
      if (!one) counts.set(tag, (one = { count: 0, maybe: 0, later: 0, last: '', recent: 0 }))
      one[later ? 'later' : maybe ? 'maybe' : 'count'] += 1
      if (at && at > one.last) one.last = at
      if (!later && !maybe && at >= month) one.recent += 1
    }
    const meta = new Map((db.prepare('select tag, color, action, exam_at, priority, lands from tag_meta').all() as { tag: string; color: string | null; action: number; exam_at: string | null; priority: string | null; lands: string | null }[]).map((row) => [row.tag, row]))
    return [...counts].map(([tag, { count, maybe, later, last, recent }]) => ({ tag, count, maybe, later, last: last || null, recent, color: meta.get(tag)?.color ?? null, action: !!meta.get(tag)?.action, examAt: meta.get(tag)?.exam_at ?? null, priority: meta.get(tag)?.priority ?? null, lands: meta.get(tag)?.lands ?? null })).sort((a, b) => b.count - a.count || b.maybe - a.maybe || b.later - a.later)
  }
  /** One tag's notes and tasks, as its count counts them. */
  const tag = (stamp: number, name: string): Tagged[] => tagged(stamp).filter((row) => row.tag === name)
  // A tag as something to read: the whole of everything carrying it, newest
  // first, each with its other tags. The same things the tag's count counts,
  // tasks too; `later` marks the done ones the page keeps under a click, `maybe` those waiting in Maybe.
  // Which notes carry it comes from the same list the count does, so the two
  // can never differ; a body is read only for a note that carries it, once.
  const readOf = new Map<string, { body: string; parsed: unknown }>()
  const read = (stamp: number, tag: string) => {
    const carried = tagged(stamp)
    const tagsBy = new Map<string, string[]>()
    // Only what carries it is read from the book: the whole book's words read again on every open took 100 to 300 ms
    // to give back 90 notes on the user's book (15 Nov 2026, "why is this hanging?").
    const ids = { capture: [] as string[], gem: [] as string[], task: [] as string[] }
    const waits = new Set<string>()
    for (const one of carried) if (one.tag === tag) {
      tagsBy.set(`${one.type}:${one.id}`, [])
      ids[one.type === 'capture' || one.type === 'task' ? one.type : 'gem'].push(one.id)
      if (one.maybe) waits.add(one.id)
    }
    // Every tag of each, a thing's own standing one after another in the list.
    let last: Tagged | undefined, its: string[] | undefined
    for (const one of carried) {
      if (one.id !== last?.id || one.type !== last.type) its = tagsBy.get(`${one.type}:${one.id}`)
      last = one
      its?.push(one.tag)
    }
    const among = 'and id in (select value from json_each(?)) order by rowid'
    const rows = [
      ...db.prepare(`select id, 'capture' as type, kind, status, '' as title, ${LABEL} as label, body, private, captured_at as at, coalesce(edited_at, captured_at) as changed, ${KEPT_IN} as keptIn, remembered_at is not null as gem, (${CAPTURE_LATER}) as later from captures where ${TAG_CAPTURES} ${among}`).all(JSON.stringify(ids.capture)),
      ...db.prepare(`select id, tier as type, kind, 'open' as status, title, label('', body) as label, body, private, created_at as at, coalesce(updated_at, created_at) as changed, 0 as later from nuggets where archived_at is null and superseded_by is null and tier not in ('card', 'deck') ${among}`).all(JSON.stringify(ids.gem)),
      ...db.prepare(`select id, 'task' as type, 'task' as kind, status, title, title as label, notes as body, private, created_at as at, coalesce(completed_at, created_at) as changed, status = 'done' as later from tasks where ${TAG_TASKS} ${among}`).all(JSON.stringify(ids.task))
    ] as Record<string, string>[]
    return rows.flatMap((row) => {
      const key = `${row.type}:${row.id}`
      const tags = tagsBy.get(key)
      if (!tags?.includes(tag)) return []
      let kept = readOf.get(key)
      if (kept?.body !== row.body) kept = { body: row.body, parsed: JSON.parse(row.body ?? 'null') }
      readOf.set(key, kept)
      return [{ ...row, at: row.at, body: kept.parsed, private: !!Number(row.private), later: !!Number(row.later), maybe: waits.has(row.id), gem: !!Number(row.gem ?? 0), tags: tags.filter((one) => one !== tag) }]
    }).sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
  }

  /** One note's own #tags, as its words have them. A tag kept as plain text when it was sent does nothing: not counted here. */
  const ofNote = (table: 'captures' | 'nuggets', id: string): string[] => {
    const row = db.prepare(`select title, body, fields${table === 'captures' ? ', plain_tags as kept' : ''} from ${table} where id = ?`).get(id) as { title: string | null; body: string | null; fields: string | null; kept?: string | null } | undefined
    if (!row) return []
    const parse = (text: string | null | undefined): unknown => { try { return JSON.parse(text ?? 'null') } catch { return text } }
    const kept = (parse(row.kept ?? null) as string[] | null) ?? []
    // A tag kept as plain text when it was sent does nothing. One added in Properties still counts.
    const fromWords = tagsIn(`${row.title ?? ''} ${plain(parse(row.body))}`).filter((tag) => !kept.includes(tag))
    return tagsBeside(fromWords, row.fields)
  }

  /** The six tags most notes carry, counted as the Tags page counts them, with how many of those have left the Inbox and how many wait in it. Private notes are left out: a tag can say as much as a title. */
  const sorted = (stamp: number): { tag: string; sorted: number; waiting: number }[] => {
    const open = new Set((db.prepare("select id from captures where status = 'open'").all() as { id: string }[]).map((row) => row.id))
    const by = new Map<string, { sorted: number; waiting: number }>()
    for (const one of tagged(stamp)) if (one.type === 'capture' && !one.private && !one.later) {
      const n = by.get(one.tag) ?? { sorted: 0, waiting: 0 }
      n[open.has(one.id) ? 'waiting' : 'sorted'] += 1
      by.set(one.tag, n)
    }
    return [...by].map(([tag, n]) => ({ tag, ...n })).sort((a, b) => b.sorted + b.waiting - (a.sorted + a.waiting)).slice(0, 6)
  }

  return { tags, tag, read, ofNote, sorted }
}
