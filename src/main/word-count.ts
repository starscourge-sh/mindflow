import type { DatabaseSync } from 'node:sqlite'

import { dayKey } from './dates.ts'

/**
 * Words, and nothing else (no Electron in it): what a word is, and the one record of the words you wrote (`word_days`).
 * Which words those are is said where they are typed (the editor, extensions/typed-words.ts): only the editor knows a
 * letter typed from a paste, a quote carried in, an undo or something the app put there. Here they are only kept and
 * added up, so Stats, the digest, Today's line and a note's Details all read one count.
 */

/** Words a minute, an adult reading prose silently (Brysbaert 2019): every “min read” and “to read” in the app. */
export const READING_PACE = 238

const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu
/** The words of a piece of text, each with where it starts. */
export const wordsOf = (text: string): { at: number; word: string }[] => [...text.matchAll(WORD)].map((one) => ({ at: one.index, word: one[0] }))

/**
 * A row is one note (or one day's, week's or month's page) on one day: how many words you wrote there (`words`), the
 * words themselves in the order they were typed (`typed`, a space between each), and the time spent at it (`seconds`).
 * About six letters a word: 1,000 words written every day of a year is about 2 MB. Rows from before 22 Dec 2026 have no
 * `typed`, and count pasted words as the app then did.
 *
 * `journal_hours` is the hours you wrote in your journal (a day's, week's or month's page), each once: by the day and
 * hour it was written, never the page's own day, so last Sunday's page filled in on Tuesday evening is Tuesday evening's.
 * Kept from 23 Dec 2026; nothing before it says when a page was written.
 */
export function makeWordDays(db: DatabaseSync): void {
  db.exec("create table if not exists word_days (day text not null, id text not null, kind text not null, words integer not null default 0, primary key (day, id))")
  db.exec('create table if not exists journal_hours (day text not null, hour integer not null, primary key (day, hour))')
  for (const [name, shape] of [['seconds', 'integer not null default 0'], ['typed', "text not null default ''"]])
    if (!db.prepare('select 1 from pragma_table_info(?) where name = ?').get('word_days', name)) db.exec(`alter table word_days add column ${name} ${shape}`)
}

/** An hour you wrote in your journal. A second time in the same hour finds its row and writes nothing. */
export const journaled = (db: DatabaseSync, at: Date): void => void db.prepare('insert or ignore into journal_hours (day, hour) values (?, ?)').run(dayKey(at), at.getHours())

/** Words written in one note or page at a moment, added to what was written there before that day. */
export function addWords(db: DatabaseSync, one: { at: Date; id: string; kind: string; typed: string; seconds?: number }): void {
  const words = wordsOf(one.typed).length
  if (!words) return
  db.prepare(`insert into word_days (day, id, kind, words, typed, seconds) values (?, ?, ?, ?, ?, ?)
    on conflict (day, id) do update set words = words + excluded.words, typed = trim(typed || ' ' || excluded.typed), seconds = seconds + excluded.seconds`)
    .run(dayKey(one.at), one.id, one.kind, words, one.typed.trim(), one.seconds ?? 0)
  if (one.kind !== 'capture') journaled(db, one.at)
}

/** How many words you wrote from one day to another ('YYYY-MM-DD', both counted): the one sum of them. */
export const wordsBetween = (db: DatabaseSync, from: string, to: string): number =>
  Number((db.prepare('select coalesce(sum(words), 0) as n from word_days where day >= ? and day <= ?').get(from, to) as { n: number }).n)

/** What you wrote from one day to another, by note and page of the Journal, the most words first: the words themselves too, and the note as it is now. None in the Bin or put away. */
export const writtenBetween = (db: DatabaseSync, from: string, to: string): { id: string; kind: 'capture' | 'day' | 'period'; words: number; typed: string; title: string | null; body: string | null; private: number }[] =>
  db.prepare(`select w.id, w.kind, sum(w.words) as words, group_concat(w.typed, ' ') as typed, c.title, coalesce(c.body, d.body) as body, coalesce(c.private, 0) as private
    from word_days w left join captures c on w.kind = 'capture' and c.id = w.id and c.status != 'discarded' and c.archived_at is null
      left join day_pages d on w.kind = 'day' and d.day = w.id
    where w.day >= ? and w.day <= ? and (c.id is not null or w.kind in ('day', 'period')) group by w.kind, w.id order by words desc`).all(from, to) as never
