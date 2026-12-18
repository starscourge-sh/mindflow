import { createHash } from 'node:crypto'
import { ipcMain } from 'electron'

import { changed, database } from './captures'
import { linesIn } from './blocks'
import { caps, sentiments, shaped } from './understand'
import { meets } from './needs'
import { dayjs, num, plural } from './dates'
import { skies } from './day-sky'
import type { Sky } from './sky'

/**
 * A mood for each Journal day (the owner, 5 Dec: "wouldnt a journaler want to see a summary of that kind of info e.g in a
 * digest, e.g over time, and even start to notice patterns"): the Mac's own model reads that day's page and gives a
 * place on a five-step scale, low to bright, and one word for it. Kept per day and asked again only when the day's words
 * change (signed, as week_paragraphs are). The person can set their own with one click, and theirs always wins. Nothing
 * leaves the Mac; Settings › Journal turns it off. The patterns are counted here from the stored moods, never written by
 * the model.
 */

export type Mood = { day: string; /** 1 low to 5 bright: theirs when set, else the read's. */ mood: number; word: string | null; own: boolean; /** Who read it when it is not theirs: Hal AI, or the Mac's own language tools (every Mac, no word for the feeling). */ by: 'model' | 'words' }

/** Words of the page under this many letters say too little to read a mood from. */
const LEAST = 40
/** The page left alone this long before it is read, so a mood is not asked for at every pause in the writing. */
const STILL_MS = Number(process.env.HALIGTREE_QA_MOOD_STILL ?? 60_000)
/** Days with a mood before the digest says anything about patterns. */
export const PATTERNS_FROM = 20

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

const WEEKDAYS =['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays']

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
  ipcMain.handle('haligtree:mood:patterns', (_event, to: unknown) =>
    on() ? patterns(span('0000-01-01', String(to)), new Map(skies('0000-01-01', String(to)).map((one) => [one.day, one.sky]))) : null)
  // The sandbox, opened again after its days were laid down but before all were read (a quit half way): the rest are read
  // now, with no wait for an event, since laying them down is what 'seeded' (sandbox.ts) says. A test run does this only
  // when it stands the model in or says it wants the real one.
  if (process.argv.includes('--sandbox') && db.prepare("select 1 from settings where key = 'sandboxSeededAt'").get()
    && (!process.env.HALIGTREE_QA_AWAY || process.env.HALIGTREE_QA_CAPS || process.env.HALIGTREE_QA_REAL_MOODS)) void readTheDaysNow()
}

/**
 * What the kept moods show over time, counted, each sentence with the figures behind it so the person can check it:
 * the days of the week that read highest and lowest, and the months, when there are enough of each to say. Only from
 * PATTERNS_FROM days with a mood; null before.
 */
export function patterns(moods: Mood[], weather: Map<string, Sky> = new Map()): { days: number; lines: string[]; words: { word: string; n: number }[] } | null {
  if (moods.length < PATTERNS_FROM) return null
  const average = (list: number[]): number => list.reduce((sum, n) => sum + n, 0) / list.length
  const said = (n: number): string => n.toFixed(1)
  const lines: string[] = []
  // By day of the week: at least three of each to compare, and a gap of half a step or more.
  const byDay = WEEKDAYS.map((name, at) => ({ name, list: moods.filter((one) => dayjs(one.day).day() === at).map((one) => one.mood) })).filter((one) => one.list.length >= 3)
  if (byDay.length >= 2) {
    const sorted = [...byDay].sort((a, b) => average(a.list) - average(b.list))
    const [low, high] = [sorted[0], sorted[sorted.length - 1]]
    if (average(high.list) - average(low.list) >= 0.5)
      lines.push(`${low.name} read lower than ${high.name}: ${said(average(low.list))} against ${said(average(high.list))} out of 5, over ${plural(low.list.length, low.name.slice(0, -1), low.name)} and ${plural(high.list.length, high.name.slice(0, -1), high.name)}.`)
  }
  // By month: at least five days in each.
  const months = new Map<string, number[]>()
  for (const one of moods) (months.get(one.day.slice(0, 7)) ?? months.set(one.day.slice(0, 7), []).get(one.day.slice(0, 7))!).push(one.mood)
  const full = [...months].filter(([, list]) => list.length >= 5)
  if (full.length >= 2) {
    const sorted = [...full].sort((a, b) => average(a[1]) - average(b[1]))
    const [low, high] = [sorted[0], sorted[sorted.length - 1]]
    const name = (month: string): string => dayjs(`${month}-01`).format('MMMM YYYY')
    if (average(high[1]) - average(low[1]) >= 0.5)
      lines.push(`${name(high[0])} read brightest and ${name(low[0])} lowest: ${said(average(high[1]))} against ${said(average(low[1]))} out of 5, over ${num(high[1].length)} and ${plural(low[1].length, 'day')}.`)
  }
  // The last fortnight against the rest, with a week or more in each.
  const cut = dayjs(moods[moods.length - 1].day).subtract(14, 'day').format('YYYY-MM-DD')
  const [late, early] = [moods.filter((one) => one.day > cut).map((one) => one.mood), moods.filter((one) => one.day <= cut).map((one) => one.mood)]
  if (late.length >= 7 && early.length >= 7 && Math.abs(average(late) - average(early)) >= 0.5)
    lines.push(`The last two weeks read ${average(late) > average(early) ? 'brighter' : 'lower'} than before: ${said(average(late))} against ${said(average(early))} out of 5, over ${num(late.length)} and ${plural(early.length, 'day')}.`)
  // The weather the day kept (main/day-sky.ts) against how it read: counted, never guessed. Sunny days against all the others,
  // five or more of each, and a gap of half a step or more; the days that read 4 or 5 are said as a count of each.
  const weatherLine = (kind: Sky, word: string, brighter: boolean): void => {
    const [here, other] = [moods.filter((one) => weather.get(one.day) === kind), moods.filter((one) => weather.has(one.day) && weather.get(one.day) !== kind)]
    if (here.length < 5 || other.length < 5) return
    const gap = average(here.map((one) => one.mood)) - average(other.map((one) => one.mood))
    if (brighter ? gap < 0.5 : gap > -0.5) return
    const high = (list: Mood[]): number => list.filter((one) => (brighter ? one.mood >= 4 : one.mood <= 2)).length
    lines.push(`You write ${brighter ? 'brighter' : 'lower'} on ${word} days: ${high(here)} of ${num(here.length)} ${word} days read ${brighter ? 'good or bright' : 'low or a bit down'}, against ${high(other)} of ${num(other.length)} other days.`)
  }
  weatherLine('sun', 'sunny', true)
  weatherLine('rain', 'rainy', false)
  const counts = new Map<string, number>()
  for (const one of moods) if (one.word && one.word !== 'stand-in') counts.set(one.word, (counts.get(one.word) ?? 0) + 1)
  const words = [...counts].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([word, n]) => ({ word, n }))
  return { days: moods.length, lines, words }
}
