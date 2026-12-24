import { ipcMain } from 'electron'

import { LABEL, atomically, changed, database } from './captures'
import { PLACES, saveWords } from './saved-words'
import type { SavedWords } from './kept-words'
import { dayjs } from './dates'
import { linkOf, resolveWaiting } from './renames'
import { fileLink } from './pdf-highlights'
import { clueCount } from './links-in'
import { ADDED_NOTE, whenDone } from './counts'
import { QUESTION_NOTE } from './kept-things'

/**
 * Looking back over stretches of time, and the small things that make a note
 * easier to find again: other names for a note, everything made lately, a
 * page a week and a page a month, the questions kept in view while you
 * capture, and decisions that say whether they are settled.
 *
 * Every channel here starts `haligtree:`, so the preload passes it through
 * without a line of its own.
 */

const now = (): string => new Date().toISOString()
const table = (name: unknown): 'captures' | 'nuggets' => (name === 'nuggets' ? 'nuggets' : 'captures')
/** Moves a week page's old "wins" into its summary and its "intentions" into next week's theme, the old keys gone. */
function foldWeekFields(db: ReturnType<typeof database>): void {
  const rows = db.prepare("select period, fields from period_pages where period like 'week:%' and json_valid(fields) and (json_extract(fields, '$.wins') is not null or json_extract(fields, '$.intentions') is not null)").all() as { period: string; fields: string }[]
  if (!rows.length) return
  const read = (period: string): Record<string, string> => parse<Record<string, string>>((db.prepare('select fields from period_pages where period = ?').get(period) as { fields: string | null } | undefined)?.fields, {})
  const write = (period: string, fields: Record<string, string>): void =>
    void db.prepare(`insert into period_pages (period, fields, body, updated_at) values (?, ?, null, ?)
      on conflict (period) do update set fields = excluded.fields, updated_at = excluded.updated_at`).run(period, JSON.stringify(fields), new Date().toISOString())
  const joined = (was: string | undefined, more: string): string => (was?.trim() ? `${was.trim()}\n${more.trim()}` : more.trim())
  atomically(() => {
    for (const { period } of rows) {
      const fields = read(period)
      const { wins, intentions, ...rest } = fields
      if (wins?.trim()) rest.summary = joined(rest.summary, wins)
      write(period, rest)
      if (intentions?.trim()) {
        const next = `week:${dayjs(period.slice(5)).add(7, 'day').format('YYYY-MM-DD')}`
        const ahead = read(next)
        write(next, { ...ahead, theme: joined(ahead.theme, intentions) })
      }
    }
  })
}

/** Moves a month page's old "focus" into the month before's "intentions", the old key gone. */
function foldMonthFocus(db: ReturnType<typeof database>): void {
  const rows = db.prepare("select period, fields from period_pages where period like 'month:%' and json_valid(fields) and json_extract(fields, '$.focus') is not null").all() as { period: string; fields: string }[]
  if (!rows.length) return
  const read = (period: string): Record<string, string> => parse<Record<string, string>>((db.prepare('select fields from period_pages where period = ?').get(period) as { fields: string | null } | undefined)?.fields, {})
  const write = (period: string, fields: Record<string, string>): void =>
    void db.prepare(`insert into period_pages (period, fields, body, updated_at) values (?, ?, null, ?)
      on conflict (period) do update set fields = excluded.fields, updated_at = excluded.updated_at`).run(period, JSON.stringify(fields), new Date().toISOString())
  atomically(() => {
    for (const { period } of rows) {
      const { focus, ...rest } = read(period)
      write(period, rest)
      if (!focus?.trim()) continue
      const before = `month:${dayjs(`${period.slice(6)}-01`).subtract(1, 'month').format('YYYY-MM')}`
      const was = read(before)
      write(before, { ...was, intentions: was.intentions?.trim() ? `${was.intentions.trim()}\n${focus.trim()}` : focus.trim() })
    }
  })
}

const parse = <T>(text: string | null | undefined, fallback: T): T => {
  try {
    return (JSON.parse(text ?? 'null') as T) ?? fallback
  } catch {
    return fallback
  }
}

/** How many questions can be kept in view at once: Feynman's twelve. */
const QUESTION_PINS = 12

export function registerPeriods(): void {
  const db = database()
  const column = (name: string, definition: string): void => {
    try {
      db.exec(`alter table ${name} add column ${definition}`)
    } catch {
      // Already there.
    }
  }
  const handle = (channel: string, run: (...args: never[]) => unknown): void =>
    void ipcMain.handle(`haligtree:${channel}`, (_event, ...args) => run(...(args as never[])))

  // Other names a note goes by, as a JSON list: the word you think in, not
  // the one you titled it with. Search, ⌘K and links read them.
  column('captures', 'aliases text')
  column('nuggets', 'aliases text')
  // A question kept in view: shown, small, while you capture and tidy, so
  // something new can be matched against what you are trying to work out.
  column('nuggets', 'question_pinned_at text')
  // Why a gem was kept, one line in your own words: no longer shown (cut list #9). Any line written moves into the
  // gem's thoughts, dated as the gem, so it is its first; safe every start: once moved, nothing matches.
  column('nuggets', 'kept_why text')
  try {
    db.exec(`insert into glosses (id, item_id, body, created_at) select lower(hex(randomblob(16))), id, trim(kept_why), created_at from nuggets where trim(coalesce(kept_why, '')) != ''`)
    db.exec(`update nuggets set kept_why = null where kept_why is not null`)
  } catch {
    // No thoughts table yet: a new book has no lines to move.
  }
  // When a gem was kept in Let go: it rests three months from then before it is asked about again. Apart from
  // last_visited_at, so keeping one never moves when it comes back to you (resurfacing reads that).
  column('nuggets', 'kept_at text')
  // A page a week and a page a month, the less detail the wider the window:
  // `week:2026-10-05` (its Monday) or `month:2026-10`.
  db.exec('create table if not exists period_pages (period text primary key, fields text, body text, updated_at text not null)')
  // A week's "Wins" is its Summary now, and its "Intentions for next week" is next week's Theme: what was written in
  // either moves over once, added under what is there. Safe every start: once moved, nothing matches.
  foldWeekFields(db)
  // A month's "Focus" is last month's "Intentions for next month" now: what was written moves there once.
  foldMonthFocus(db)

  // Decisions say Open, Deciding or Decided now. Proposed was open; a
  // reversed one was decided again, and keeps a note that it was reversed.
  // Safe every start: once changed, nothing matches.
  for (const name of ['captures', 'nuggets']) {
    db.exec(`update ${name} set fields = json_set(fields, '$.state', 'Open') where kind = 'decision' and json_valid(fields) and json_extract(fields, '$.state') = 'Proposed'`)
    db.exec(`update ${name} set fields = json_set(fields, '$.state', 'Decided', '$.note', 'reversed') where kind = 'decision' and json_valid(fields) and json_extract(fields, '$.state') = 'Reversed'`)
  }

  // --- other names
  handle('aliases', (name: string, id: string) =>
    parse<string[]>((db.prepare(`select aliases from ${table(name)} where id = ?`).get(id) as { aliases: string | null } | undefined)?.aliases, []))
  // Gives back the list it had, for an undo.
  handle('aliases:set', (name: string, id: string, list: string[]) => {
    const row = db.prepare(`select aliases from ${table(name)} where id = ?`).get(id) as { aliases: string | null } | undefined
    if (!row) return null
    const clean = [...new Set(list.map((one) => String(one).trim()).filter(Boolean))]
    db.prepare(`update ${table(name)} set aliases = ? where id = ?`).run(clean.length ? JSON.stringify(clean) : null, id)
    // A new other name answers links already waiting for it.
    void resolveWaiting(table(name) === 'captures' ? id : linkOf('nuggets', id))
    changed()
    return parse<string[]>(row.aliases, [])
  })

  // --- everything made lately, newest first, every kind of thing; what is in the Bin stays there
  // `until` is the end of the window (a week's Sunday night), now if not given.
  handle('recent', (days: number, until?: string | null) => {
    const end = dayjs(until ?? undefined)
    const start = end.subtract(Math.max(1, Math.min(365, Math.round(days) || 7)), 'day')
    const range = [start.toISOString(), end.toISOString()]
    return db.prepare(`select * from (
        select 'capture' as type, id, ${LABEL} as title, kind, case when kind = 'question' then case when closed_at is null then 'open' else 'closed' end else status end, private, captured_at as at from captures
          where archived_at is null and status != 'discarded' and superseded_by is null and captured_at > ? and captured_at <= ?
        union all
        select tier, id, gem_name(title, body), kind, case when closed_at is null then 'open' else 'closed' end, private, created_at from nuggets
          where archived_at is null and tier = 'goal' and created_at > ? and created_at <= ?
        union all
        select 'task', id, title, 'todo', status, private, created_at from tasks where status != 'dropped' and created_at > ? and created_at <= ?
      ) order by at desc limit 400`).all(...range, ...range, ...range)
  })

  // --- a month as a calendar: which days have a page, and how many reviews each day had
  handle('days:marks', (from: string, to: string) => {
    const [a, b] = [String(from).slice(0, 10), String(to).slice(0, 10)]
    const pages = (db.prepare(`select day from day_pages where day >= ? and day <= ? and (reviewed = 1 or coalesce(body, '') not in ('', 'null'))`).all(a, b) as { day: string }[]).map((row) => row.day)
    const reviews = Object.fromEntries((db.prepare(`select date(reviewed_at, 'localtime') as day, count(*) as n from review_log where date(reviewed_at, 'localtime') between ? and ? group by day`).all(a, b) as { day: string; n: number }[]).map((row) => [row.day, row.n]))
    return { pages, reviews }
  })

  // --- how many notes were added each day, for the month calendar's second mark: the one count of them (counts.ts)
  handle('days:captures', (from: string, to: string) => {
    const [a, b] = [String(from).slice(0, 10), String(to).slice(0, 10)]
    const first = (db.prepare("select date(min(captured_at), 'localtime') as day from captures").get() as { day: string | null }).day
    const counts = Object.fromEntries((db.prepare(`select date(captured_at, 'localtime') as day, count(*) as n from captures where date(captured_at, 'localtime') between ? and ? and ${ADDED_NOTE} group by day`).all(a, b) as { day: string; n: number }[]).map((row) => [row.day, row.n]))
    return { first, counts }
  })
  // --- when each note was added and each task done, for the patterns “About you” tells of a week or a month (counts.ts)
  handle('days:when', (from: string, to: string) => whenDone(db, String(from).slice(0, 10), String(to).slice(0, 10)))

  // A score out of five after each review sitting, from before it was cut: the rows stay, nothing asks for one now.
  db.exec('create table if not exists recall_scores (at text not null, score integer not null, cards integer not null, tags text)')

  // --- a page a week, a page a month
  handle('period', (period: string) => {
    const row = db.prepare('select fields, body from period_pages where period = ?').get(period) as { fields: string | null; body: string | null } | undefined
    return { period, exists: !!row, fields: parse<Record<string, string>>(row?.fields, {}), body: parse<unknown>(row?.body, null) }
  })
  // Only what is passed changes. A page with nothing in it goes again. Its words only over the words they were made
  // from (saved-words.ts): the same week open in the other window or pane is never written over; that editor is told
  // what is there now.
  handle('period:save', (period: string, patch: SavedWords & { fields?: Record<string, string | null> }) => {
    const row = db.prepare('select fields, body from period_pages where period = ?').get(period) as { fields: string | null; body: string | null } | undefined
    const fields = parse<Record<string, string>>(row?.fields, {})
    for (const [key, value] of Object.entries(patch.fields ?? {})) {
      if (value === null || !String(value).trim()) delete fields[key]
      else fields[key] = String(value)
    }
    const put = (body: string | null): void => {
      // Empty is nothing but blank paragraphs, as a day's page: a link, a sum or
      // a picture alone is something, and keeps the page.
      type Doc = { type?: string; text?: string; content?: Doc[] }
      const doc = parse<Doc | string | null>(body, null)
      const words = !!doc && (typeof doc === 'string' ? !!doc.trim() : (doc.content ?? []).some((node) =>
        node.type !== 'paragraph' || (node.content ?? []).some((part) => part.type !== 'text' || !!part.text?.trim())))
      if (!Object.keys(fields).length && !words) db.prepare('delete from period_pages where period = ?').run(period)
      else db.prepare(`insert into period_pages (period, fields, body, updated_at) values (?, ?, ?, ?)
        on conflict (period) do update set fields = excluded.fields, body = excluded.body, updated_at = excluded.updated_at`)
        .run(period, JSON.stringify(fields), body, now())
    }
    let wrote = false
    const answer = saveWords(db, PLACES.period, period, patch, (text) => ((wrote = true), put(text)))
    if ('conflict' in answer) {
      // Its fields still land; only its words wait for the editor to fold its own in.
      if (patch.fields) {
        put(row?.body ?? null)
        changed()
      }
      return answer
    }
    if (!wrote) put(row?.body ?? null)
    changed()
    return true
  })
  // A year as its months: each month's story, in order.
  handle('periods:year', (year: string) =>
    (db.prepare("select period, fields from period_pages where period like ? order by period").all(`month:${String(year).slice(0, 4)}-%`) as { period: string; fields: string | null }[])
      .map((row) => ({ month: row.period.slice(6), ...parse<Record<string, string>>(row.fields, {}) })))

  // --- questions kept in view
  // A question is a note (kept-things.ts); its clues are the lines and links under it.
  handle('questions:pinned', () =>
    (db.prepare(`select id, ${LABEL} as title, question_pinned_at as pinnedAt, private, body, named from captures
      where ${QUESTION_NOTE} and question_pinned_at is not null and closed_at is null and archived_at is null order by question_pinned_at`).all() as { id: string; title: string; pinnedAt: string; private: number; body: string | null; named: number }[])
      .map(({ body, named, ...one }) => ({ ...one, clues: clueCount(body, !!named) })))
  // False when twelve are in view already.
  handle('question:pin', (id: string, on: boolean) => {
    if (on) {
      const { n } = db.prepare(`select count(*) n from captures where ${QUESTION_NOTE} and question_pinned_at is not null and closed_at is null and archived_at is null`).get() as { n: number }
      if (n >= QUESTION_PINS) return false
    }
    db.prepare(`update captures set question_pinned_at = ${on ? 'coalesce(question_pinned_at, ?)' : 'null'} where id = ? and kind = 'question'`).run(...(on ? [now(), id] : [id]))
    changed()
    return true
  })

  // --- where a link leads, for a field that holds one: its name and kind
  handle('link:title', (link: string) => {
    const [type, id] = String(link ?? '').includes(':') ? String(link).split(':') : ['capture', String(link ?? '')]
    if (type === 'pdf' || type === 'web') {
      const file = fileLink(db, String(link))
      return file ? { ...file, kind: file.type, private: 0 } : null
    }
    if (type === 'day') return { type, id, title: id, kind: 'day' }
    if (type === 'capture') return db.prepare(`select 'capture' as type, id, ${LABEL} as title, kind, private from captures where id = ?`).get(id) ?? null
    if (type === 'task') return db.prepare("select 'task' as type, id, title, 'todo' as kind, private from tasks where id = ?").get(id) ?? null
    return db.prepare("select tier as type, id, gem_name(title, body) as title, kind, private from nuggets where id = ?").get(id) ?? null
  })

  // A capture made by mistake from another one ("Decide from this"), taken
  // back: only one that still points at where it came from.
  handle('capture:unmake', (id: string, origin: string) => {
    db.prepare('delete from captures where id = ? and origin_id = ?').run(id, origin)
    changed()
    return true
  })
}
