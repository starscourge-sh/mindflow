import { execFile } from 'node:child_process'
import { ipcMain } from 'electron'
import helper from '../../resources/where?asset&asarUnpack'

import { changed, database } from './captures'
import { isSky, skyOf, type DaySky } from './sky'
import { dayKey } from './dates'

/**
 * What the Journal keeps about each day beside its words: the weather and, if turned on, the place.
 *
 * Weather (the owner, 8 Dec: "add to list"): the person's own pick for the day when they set one, else the first weather
 * a capture kept that day ("Weather then"); a day with neither has none. No weather service is asked anywhere (11 Dec: the one
 * the app used had no licence for a sold app), so a day's weather is set by hand and a capture keeps only what it already had.
 *
 * Place (the owner, 8 Dec: "A place on each Journal entry, as Day One keeps one; off until turned on, the Mac's own
 * location asked for only then"): the town the day's page was first written in, asked of this Mac's own location
 * (native/where.swift, Mac only) only while Settings › In the Journal has it on. It never leaves the Mac.
 */

/** A test run or the sandbox never asks the Mac where it is: that would put a permission box on a person's screen. */
const quiet = (): boolean => !!process.env.HALIGTREE_QA_AWAY || process.argv.includes('--sandbox')

/** Each day's weather from `from` to `to`, the days in order: yours first, else the first a capture kept that day. */
export function skies(from: string, to: string): DaySky[] {
  const db = database()
  const days = new Map<string, DaySky>()
  const kept = db.prepare(`select date(captured_at, 'localtime') as day, weather from captures
    where weather is not null and status != 'discarded' and date(captured_at, 'localtime') between ? and ? order by captured_at`).all(from, to) as { day: string; weather: string }[]
  for (const one of kept) {
    const sky = skyOf(one.weather)
    if (sky && !days.has(one.day)) days.set(one.day, { day: one.day, sky, said: one.weather, own: false })
  }
  for (const one of db.prepare('select day, sky from day_weather where day between ? and ?').all(from, to) as { day: string; sky: string }[])
    if (isSky(one.sky)) days.set(one.day, { day: one.day, sky: one.sky, said: null, own: true })
  return [...days.values()].sort((a, b) => a.day.localeCompare(b.day))
}

export function registerDaySky(): void {
  const db = database()
  db.exec('create table if not exists day_weather (day text primary key, sky text not null, at text not null)')
  db.exec('create table if not exists day_place (day text primary key, place text not null, at text not null)')
  const setting = (key: string): unknown => {
    const row = db.prepare('select value from settings where key = ?').get(key) as { value: string } | undefined
    try { return row ? JSON.parse(row.value) : undefined } catch { return undefined }
  }

  const dayOk = (day: unknown): day is string => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)

  ipcMain.handle('haligtree:sky:span', (_event, from: unknown, to: unknown) => (dayOk(from) && dayOk(to) ? skies(from, to) : []))
  /** Your own weather for the day, or null to give the day back to what a capture kept. */
  ipcMain.handle('haligtree:sky:set', (_event, day: unknown, sky: unknown) => {
    if (!dayOk(day) || (sky !== null && !isSky(sky))) return false
    if (sky === null) db.prepare('delete from day_weather where day = ?').run(day)
    else db.prepare('insert into day_weather (day, sky, at) values (?, ?, ?) on conflict (day) do update set sky = excluded.sky, at = excluded.at').run(day, sky, new Date().toISOString())
    changed()
    return true
  })

  /** A day's weather and the town it was written in, in one read so the page draws them together. */
  ipcMain.handle('haligtree:sky:day', (_event, day: unknown) => {
    if (!dayOk(day)) return { sky: null, place: null }
    return { sky: skies(day, day)[0] ?? null, place: (db.prepare('select place from day_place where day = ?').get(day) as { place: string } | undefined)?.place ?? null }
  })
  ipcMain.handle('haligtree:place:clear', (_event, day: unknown) => {
    if (!dayOk(day)) return false
    db.prepare('delete from day_place where day = ?').run(day)
    changed()
    return true
  })
  /** The example book's own places, set out with its days: only in the sandbox, which never asks the Mac where it is. */
  ipcMain.handle('haligtree:place:seed', (_event, day: unknown, place: unknown) => {
    if (!process.argv.includes('--sandbox') || !dayOk(day) || typeof place !== 'string') return false
    db.prepare('insert or replace into day_place (day, place, at) values (?, ?, ?)').run(day, place.slice(0, 120), new Date().toISOString())
    return true
  })
  /** Every kept place, for a book carried away or a test to read. */
  ipcMain.handle('haligtree:place:span', (_event, from: unknown, to: unknown) =>
    (dayOk(from) && dayOk(to) ? db.prepare('select day, place from day_place where day between ? and ? order by day').all(from, to) : []))

  /**
   * Today's page was written in: keep the town it was written in, once, when the setting is on. The Mac is asked for
   * its location the first time only through here, so nobody is asked who never turned it on.
   */
  /** Ask the Mac where it is, once, and keep the town on `day` when its page exists. */
  const find = (day: string): Promise<string | null> => new Promise((done) => {
    if (asking) return done(null)
    asking = true
    execFile(helper, [], { timeout: 40_000 }, (_error, out) => {
      asking = false
      try {
        const place = String(JSON.parse(String(out).trim().split('\n').pop() ?? '{}').place ?? '').trim().slice(0, 120)
        if (place && db.prepare('select 1 from day_pages where day = ?').get(day)) {
          db.prepare('insert or ignore into day_place (day, place, at) values (?, ?, ?)').run(day, place, new Date().toISOString())
          changed()
        }
        done(place || null)
      } catch {
        // No answer: the entry simply has no place.
        done(null)
      }
    })
  })
  stamp = (day: string): void => {
    if (setting('journalPlace') !== true || quiet() || day !== dayKey()) return
    if (db.prepare('select 1 from day_place where day = ?').get(day)) return
    void find(day)
  }
  /** The switch was just turned on: macOS asks now, where the person is looking, not at the next entry. */
  ipcMain.handle('haligtree:place:ask', async () => (quiet() ? null : find(dayKey())))
}

let asking = false
let stamp: (day: string) => void = () => undefined
/** A Journal day's page was saved with words in it (notes.ts). */
export const wroteDay = (day: string): void => stamp(day)
