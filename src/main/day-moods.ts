import { createHash } from 'node:crypto'
import { ipcMain } from 'electron'

import { changed, database } from './captures'
import { linesIn } from './blocks'
import { caps, sentiments, shaped } from './understand'
import { meets } from './needs'

/**
 * A mood for each Journal day (the owner, 5 Dec: "wouldnt a journaler want to see a summary of that kind of info e.g in a
 * digest, e.g over time, and even start to notice patterns"): the Mac's own model reads that day's page and gives a
 * place on a five-step scale, low to bright, and one word for it. Kept per day and asked again only when the day's words
 * change (signed by them). The person can set their own with one click, and theirs always wins. Nothing leaves the Mac;
 * Settings › Journal turns it off.
 */

export type Mood = { day: string; /** 1 low to 5 bright: theirs when set, else the read's. */ mood: number; word: string | null; own: boolean; /** Who read it when it is not theirs: Hal AI, or the Mac's own language tools (every Mac, no word for the feeling). */ by: 'model' | 'words' }

/** Words of the page under this many letters say too little to read a mood from. */
const LEAST = 40
/** The page left alone this long before it is read, so a mood is not asked for at every pause in the writing. */
const STILL_MS = Number(process.env.HALIGTREE_QA_MOOD_STILL ?? 60_000)

const ASK = 'You read one day of someone\'s private journal and place how the day felt to them on a scale of 1 to 5: 1 low, heavy or upset; 2 a bit down or tired; 3 even, mixed or plain; 4 good; 5 bright, glad or excited. Judge only from what the words say about how they felt; a plain list of what happened is 3. Then one everyday word for the feeling, such as calm, restless, tired, hopeful, proud, flat.'
const SHAPE = {
  type: 'object' as const, properties: [
    { name: 'mood', type: 'int' as const, min: 1, max: 5, description: '1 low, 2 a bit down, 3 even, 4 good, 5 bright' },
    { name: 'word', type: 'string' as const, description: 'One everyday lower-case word for how the day felt, in the journal\'s language' }
  ]
}

/** What a day read by the Mac's own language tools is signed with, before the page's own sign. */
const WORDS = 'l:'
/**
 * Whether the Mac has the model, as last asked (null: not yet). Only to avoid asking a Mac with no model to read the same
 * day at every look.
 */
let modelThere: boolean | null = null
/**
 * The language model's score (-1 to 1, sentence by sentence) as a place on the five steps, gently. It leans low on plain
 * journal sentences (a month of the example days averaged -0.4, the cheerful ones included), so the middle is centred there
 * and a day is called "a bit down" only on a clear lean, "low" on a very clear one, and "bright" on a clear one the other way.
 */
const fromScore = (score: number): number => (score <= -0.9 ? 1 : score <= -0.7 ? 2 : score <= -0.3 ? 3 : score <= 0.2 ? 4 : 5)

let readTheDaysNow: () => Promise<void> = async () => undefined
/** Ask the Mac for a mood for every Journal day not yet read (the sandbox, once its days are laid down). */
export const readTheDays = (): Promise<void> => readTheDaysNow()

export function registerMoods(): void {
  const db = database()
  db.exec('create table if not exists day_moods (day text primary key, sign text, mood integer, word text, own integer, at text not null)')
  const on = (): boolean => {
    const row = db.prepare("select value from settings where key = 'dayMood'").get() as { value: string } | undefined
    try { return !row || JSON.parse(row.value) !== false } catch { return true }
  }
  const textOf = (day: string): { text: string; still: boolean } | null => {
    const page = db.prepare('select body, updated_at from day_pages where day = ?').get(day) as { body: string | null; updated_at: string } | undefined
    if (!page?.body) return null
    let body: unknown = page.body
    try { body = JSON.parse(page.body) } catch { /* plain words */ }
    const text = linesIn(body).map((one) => one.text).join('\n').trim()
    return { text, still: Date.now() - Date.parse(page.updated_at) >= STILL_MS }
  }
  type Row = { day: string; sign: string | null; mood: number | null; word: string | null; own: number | null }
  const kept = (day: string): Row | undefined => db.prepare('select day, sign, mood, word, own from day_moods where day = ?').get(day) as Row | undefined
  const said = (row: Row | undefined): (Mood & { read: number | null }) | null =>
    !row || (row.own ?? row.mood) == null ? null : { day: row.day, mood: (row.own ?? row.mood)!, word: row.own != null ? null : row.word, own: row.own != null, by: row.sign?.startsWith(WORDS) ? 'words' : 'model', read: row.mood }
  /** The days the model is reading now, each with the read to wait on. */
  const reading = new Map<string, Promise<void>>()

  /**
   * The day's mood as kept, asking the model again in the background when the words changed and have been still a minute
   * (`now`: without the minute, for a book laid down whole, the sandbox's).
   */
  const moodOf = (day: string, now = false): (Mood & { read: number | null; reading: boolean }) | null => {
    const row = kept(day)
    const page = textOf(day)
    const sign = page && page.text.length >= LEAST ? createHash('sha1').update(ASK).update(page.text).digest('hex') : null
    // A day read by the Mac's own language tools (a Mac with no Apple Intelligence) is signed apart, so the model reads it
    // again once it turns up; until then it is not asked again at every look.
    const byWords = !!sign && row?.sign === `${WORDS}${sign}`
    if (sign && sign !== row?.sign && !(byWords && modelThere === false) && (page!.still || now) && !reading.has(day)) {
      const keep = (mood: number, word: string | null, signed: string): void => {
        db.prepare(`insert into day_moods (day, sign, mood, word, at) values (?, ?, ?, ?, ?)
          on conflict (day) do update set sign = excluded.sign, mood = excluded.mood, word = excluded.word, at = excluded.at`).run(day, signed, mood, word, new Date().toISOString())
        changed()
      }
      reading.set(day, (async () => {
        modelThere = meets(await caps(), 'ai')
        if (!modelThere) {
          // Every Mac, offline (item 67): the words weighed by the Natural Language model, no word for the feeling.
          if (byWords) return
          const [score] = await sentiments([page!.text])
          if (score != null) keep(fromScore(score), null, `${WORDS}${sign}`)
          return
        }
        const answer = await shaped<{ mood: number; word: string }>(ASK, page!.text.slice(0, 4000), SHAPE,
          // The stand-in for probes: brighter for "glad", lower for "tired", else even; marked as a stand-in's word.
          () => ({ mood: /glad|happy|great|bright/i.test(page!.text) ? 5 : /tired|sad|awful|low/i.test(page!.text) ? 2 : 3, word: 'stand-in' }))
        if ('error' in answer) return
        keep(Math.min(5, Math.max(1, Math.round(Number(answer.mood)))), String(answer.word ?? '').trim().toLowerCase().split(/\s+/)[0]?.slice(0, 24) || null, sign)
      })().finally(() => reading.delete(day)))
    }
    const out = said(row)
    // A page emptied of words has no mood of the model's; one the person set stays theirs.
    if (out && !out.own && !sign) return null
    return out ? { ...out, reading: reading.has(day) } : null
  }

  /**
   * Every Journal day's page read by the Mac's own model, one after another and at once, not a minute after each was
   * written: for the sandbox, whose example days are laid down whole and have never been read (the owner, 8 Dec: "i want
   * to see what macos will actually generate"). The moods are the model's, never filled in by hand.
   */
  readTheDaysNow = async (): Promise<void> => {
    if (!on()) return
    for (const one of db.prepare('select day from day_pages order by day desc').all() as { day: string }[]) {
      moodOf(one.day, true)
      await reading.get(one.day)
    }
  }

  ipcMain.handle('haligtree:mood:day', (_event, day: unknown) =>
    typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && on() ? moodOf(day) ?? (reading.has(day) ? { reading: true } : null) : null)
  /** The person's own mood for the day (1 to 5), or null to give it back to the model's read. */
  ipcMain.handle('haligtree:mood:set', (_event, day: unknown, own: unknown) => {
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
    const value = own === null ? null : Math.min(5, Math.max(1, Math.round(Number(own))))
    db.prepare(`insert into day_moods (day, own, at) values (?, ?, ?) on conflict (day) do update set own = excluded.own, at = excluded.at`).run(day, value, new Date().toISOString())
    changed()
    return true
  })
  /** Every kept mood from `from` to `to`, the days in order: read only, nothing asked of the model. */
  const span = (from: string, to: string): Mood[] =>
    (db.prepare('select day, sign, mood, word, own from day_moods where day >= ? and day <= ? order by day').all(from, to) as Row[]).flatMap((row) => {
      const one = said(row)
      return one ? [{ day: one.day, mood: one.mood, word: one.word, own: one.own, by: one.by }] : []
    })
  ipcMain.handle('haligtree:mood:span', (_event, from: unknown, to: unknown) => (on() ? span(String(from), String(to)) : []))
  // The sandbox, opened again after its days were laid down but before all were read (a quit half way): the rest are read
  // now, with no wait for an event, since laying them down is what 'seeded' (sandbox.ts) says. A test run does this only
  // when it stands the model in or says it wants the real one.
  if (process.argv.includes('--sandbox') && db.prepare("select 1 from settings where key = 'sandboxSeededAt'").get()
    && (!process.env.HALIGTREE_QA_AWAY || process.env.HALIGTREE_QA_CAPS || process.env.HALIGTREE_QA_REAL_MOODS)) void readTheDaysNow()
}
