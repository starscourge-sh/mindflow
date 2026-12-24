import { ipcMain } from 'electron'

import { database, quietly } from './captures'
import { dayKey } from './dates'
import { addWords, makeWordDays, wordsBetween } from './word-count'

/**
 * Words you wrote: typed or spoken by you, in any note, in quick capture or on
 * a page of the Journal, added to that day for that note as it is saved. The
 * editor says which they are (extensions/typed-words.ts), so a paste, a quote,
 * a passage, an import, the sandbox and anything the app writes or moves count
 * nothing, and main reads no note to find out. Words taken out later never
 * count against you. The one count of them, read by Stats, the digest, Today's
 * line and a note's own details.
 *
 * Time spent writing comes with the words: the gap since the same note's last
 * save that gained words, when that gap is short enough to be one sitting
 * (a minute and a half), so a note left open over lunch counts nothing for
 * lunch. Read back on a note's own details as "about 40 min writing it".
 */

/** A gap between two saves longer than this is a pause, not writing. */
const SITTING_MS = 90_000
// The last save that gained words, by note, while the app runs.
const lastWrote = new Map<string, number>()
/** The seconds of writing this save adds to a note: the gap since its last save, if that was one sitting. */
export function writingSeconds(key: string, now = Date.now()): number {
  const last = lastWrote.get(key)
  lastWrote.set(key, now)
  return last !== undefined && now - last <= SITTING_MS ? Math.round((now - last) / 1000) : 0
}

/** Where writing counts, by the name an editor gives it (saved-words.ts): a note, and a day's, week's or month's page. A task or a goal is not a note. */
const KINDS = new Map([['captures', 'capture'], ['day', 'day'], ['period', 'period']])
/** Words written in a note or a page of the Journal (`typed`, a space between each), added to today's for it. In no list and no search, so the book's stamp stays where it was (captures.ts `quietly`). */
export function keepTyped(table: string, id: string, typed: string): void {
  const kind = KINDS.get(table)
  // A thought can be on a card or a task too, which is not a note: only what is one counts.
  if (!kind || !typed || (kind === 'capture' && !database().prepare('select 1 from captures where id = ?').get(id))) return
  const at = new Date()
  quietly(() => addWords(database(), { at, id, kind, typed, seconds: writingSeconds(id, at.getTime()) }))
}

export function registerWordLog(): void {
  const db = database()
  makeWordDays(db)
  ipcMain.handle('haligtree:words:wrote', (_event, table: unknown, id: unknown, typed: unknown) => keepTyped(String(table), String(id ?? ''), String(typed ?? '')))

  // One note's writing: the words it gained here, the time spent writing them, and on how many days.
  ipcMain.handle('haligtree:words:note', (_event, id: unknown) => (
    db.prepare('select coalesce(sum(words), 0) as words, coalesce(sum(seconds), 0) as seconds, count(*) as days from word_days where id = ? and words > 0').get(String(id)) as { words: number; seconds: number; days: number }))

  // Today's words alone, for Today's line toward the day's target (tasks-view.tsx): read on every save, so kept to one sum.
  ipcMain.handle('haligtree:words:today', () => wordsBetween(db, dayKey(new Date()), dayKey(new Date())))

  // Today, this week from Monday, the last seven days before it, a year of days, and today's notes with their words.
  ipcMain.handle('haligtree:words:stats', () => {
    const today = (db.prepare("select date('now', 'localtime') as d").get() as { d: string }).d
    const monday = (db.prepare("select date('now', 'localtime', '-' || ((cast(strftime('%w', 'now', 'localtime') as integer) + 6) % 7) || ' days') as d").get() as { d: string }).d
    const sum = (from: string, to: string): number => wordsBetween(db, from, to)
    const days = db.prepare("select day, sum(words) as words from word_days where day > date('now', 'localtime', '-371 days') group by day order by day").all() as { day: string; words: number }[]
    const notes = (db.prepare('select id, kind, words from word_days where day = ? order by words desc limit 12').all(today) as { id: string; kind: string; words: number }[]).map((row) => {
      const note = (): { t: string; p: number; tier?: string } | undefined => db.prepare("select coalesce(nullif(title, ''), label(title, body, null)) as t, private as p, 'capture' as tier from captures where id = ?").get(row.id) as { t: string; p: number; tier: string } | undefined
      // A page counted before every note was one kind (18 Dec) is a note now, by the same id.
      const title = row.kind === 'capture' ? note()
        : row.kind === 'nugget' ? ((db.prepare("select gem_name(title, body) as t, private as p, tier from nuggets where id = ?").get(row.id) as { t: string; p: number; tier: string } | undefined) ?? note())
        : { t: row.id, p: 0 }
      const tier = title?.tier
      return { ...row, type: row.kind === 'nugget' ? tier ?? 'nugget' : row.kind, title: title?.t ?? '', private: !!title?.p }
    })
    const week = sum(monday, today)
    const lastMonday = (db.prepare("select date(?, '-7 days') as d").get(monday) as { d: string }).d
    const lastSame = (db.prepare("select date(?, '-7 days') as d").get(today) as { d: string }).d
    return {
      today: sum(today, today),
      week,
      // The same days of last week, to set this week against.
      lastWeek: sum(lastMonday, lastSame),
      total: (db.prepare('select coalesce(sum(words), 0) as n from word_days').get() as { n: number }).n,
      daysWritten: (db.prepare('select count(distinct day) as n from word_days where words > 0').get() as { n: number }).n,
      since: (db.prepare('select min(day) as day from word_days where words > 0').get() as { day: string | null }).day,
      days,
      notes
    }
  })
}
