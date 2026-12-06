import { createHash } from 'node:crypto'
import { ipcMain } from 'electron'

import { changed, database } from './captures'
import { linesIn } from './blocks'
import { shaped } from './understand'
import { dayjs, num, plural } from './dates'

/**
 * A mood for each Journal day (the owner, 5 Dec: "wouldnt a journaler want to see a summary of that kind of info e.g in a
 * digest, e.g over time, and even start to notice patterns"): the Mac's own model reads that day's page and gives a
 * place on a five-step scale, low to bright, and one word for it. Kept per day and asked again only when the day's words
 * change (signed, as week_paragraphs are). The person can set their own with one click, and theirs always wins. Nothing
 * leaves the Mac; Settings › Journal turns it off. The patterns are counted here from the stored moods, never written by
 * the model.
 */

export type Mood = { day: string; /** 1 low to 5 bright: theirs when set, else the model's. */ mood: number; word: string | null; own: boolean }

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

const WEEKDAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays']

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
    !row || (row.own ?? row.mood) == null ? null : { day: row.day, mood: (row.own ?? row.mood)!, word: row.own != null ? null : row.word, own: row.own != null, read: row.mood }
  const reading = new Set<string>()

  /** The day's mood as kept, asking the model again in the background when the words changed and have been still a minute. */
  const moodOf = (day: string): (Mood & { read: number | null; reading: boolean }) | null => {
    const row = kept(day)
    const page = textOf(day)
    const sign = page && page.text.length >= LEAST ? createHash('sha1').update(ASK).update(page.text).digest('hex') : null
    if (sign && sign !== row?.sign && page!.still && !reading.has(day)) {
      reading.add(day)
      void shaped<{ mood: number; word: string }>(ASK, page!.text.slice(0, 4000), SHAPE,
        // The stand-in for probes: brighter for "glad", lower for "tired", else even; marked as a stand-in's word.
        () => ({ mood: /glad|happy|great|bright/i.test(page!.text) ? 5 : /tired|sad|awful|low/i.test(page!.text) ? 2 : 3, word: 'stand-in' }))
        .then((answer) => {
          if ('error' in answer) return
          const mood = Math.min(5, Math.max(1, Math.round(Number(answer.mood))))
          const word = String(answer.word ?? '').trim().toLowerCase().split(/\s+/)[0]?.slice(0, 24) || null
          db.prepare(`insert into day_moods (day, sign, mood, word, at) values (?, ?, ?, ?, ?)
            on conflict (day) do update set sign = excluded.sign, mood = excluded.mood, word = excluded.word, at = excluded.at`).run(day, sign, mood, word, new Date().toISOString())
          changed()
        })
        .finally(() => reading.delete(day))
    }
    const out = said(row)
    // A page emptied of words has no mood of the model's; one the person set stays theirs.
    if (out && !out.own && !sign) return null
    return out ? { ...out, reading: reading.has(day) } : null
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
      return one ? [{ day: one.day, mood: one.mood, word: one.word, own: one.own }] : []
    })
  ipcMain.handle('haligtree:mood:span', (_event, from: unknown, to: unknown) => (on() ? span(String(from), String(to)) : []))
  ipcMain.handle('haligtree:mood:patterns', (_event, to: unknown) => (on() ? patterns(span('0000-01-01', String(to))) : null))
}

/**
 * What the kept moods show over time, counted, each sentence with the figures behind it so the person can check it:
 * the days of the week that read highest and lowest, and the months, when there are enough of each to say. Only from
 * PATTERNS_FROM days with a mood; null before.
 */
export function patterns(moods: Mood[]): { days: number; lines: string[]; words: { word: string; n: number }[] } | null {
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
  for (const one of moods) months.set(one.day.slice(0, 7), [...(months.get(one.day.slice(0, 7)) ?? []), one.mood])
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
  const counts = new Map<string, number>()
  for (const one of moods) if (one.word && one.word !== 'stand-in') counts.set(one.word, (counts.get(one.word) ?? 0) + 1)
  const words = [...counts].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([word, n]) => ({ word, n }))
  return { days: moods.length, lines, words }
}
