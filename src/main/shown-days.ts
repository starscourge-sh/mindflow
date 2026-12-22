import type { DatabaseSync } from 'node:sqlite'

/**
 * The older notes the app put in front of you, a row for each on each day it did: a Feed post, a card Home brings back,
 * a hint in quick capture or on a break. Written only once it was really on your screen (lib/shown.ts), never as it is
 * picked: a day's Feed is picked whole in the morning, and a hint while the box is still away. Whether you read it is
 * not known, and nothing here says so. A card, a goal or a line of a PDF is kept by its id too; a count of notes reads
 * only the ids that are notes.
 */
export const makeShownDays = (db: DatabaseSync): void => db.exec('create table if not exists shown_days (day text not null, id text not null, primary key (day, id)) without rowid')

export function keepShown(db: DatabaseSync, day: string, ids: string[]): void {
  const put = db.prepare('insert or ignore into shown_days (day, id) values (?, ?)')
  for (const id of ids) put.run(day, id)
}

/** On how many days each was shown, from one day to another. Nothing is said of the days before this was kept. */
export const timesShown = (db: DatabaseSync, from = '', to = '9999'): Map<string, number> =>
  new Map((db.prepare('select id, count(*) as n from shown_days where day >= ? and day <= ? group by id').all(from, to) as { id: string; n: number }[]).map((one) => [one.id, one.n]))

/**
 * The last day before `today` each was shown, to choose what comes back next and never to count. The days before this
 * was kept are read from the Feed picked for them, as they always were, so nothing from last week comes round again.
 */
export function lastShown(db: DatabaseSync, today: string, idsOf: (key: string) => string[]): Map<string, string> {
  const last = new Map<string, string>()
  const note = (id: string, day: string): void => void (day > (last.get(id) ?? '') && last.set(id, day))
  const begun = (db.prepare('select min(day) as day from shown_days').get() as { day: string | null }).day ?? today
  for (const row of db.prepare('select day, keys from feed_days where day < ?').all(begun) as { day: string; keys: string }[])
    for (const key of JSON.parse(row.keys) as string[]) for (const id of idsOf(key)) note(id, row.day)
  for (const row of db.prepare('select id, max(day) as day from shown_days where day < ? group by id').all(today) as { id: string; day: string }[]) note(row.id, row.day)
  return last
}
