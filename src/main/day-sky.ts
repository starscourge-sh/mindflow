import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { app, ipcMain } from 'electron'
import helper from '../../resources/where?asset&asarUnpack'

import { changed, database } from './captures'
import { isSky, skyOf, type DaySky, type Sky } from './sky'
import { forecastSky } from './met-sky'
import { zoneSpot } from './zone-spot'
import { dayKey } from './dates'
import { fetchOutside } from './outside'

/**
 * What the Journal keeps about each day beside its words: the weather and, if turned on, the place.
 *
 * Weather (the owner, 8 Dec: "add to list"): the person's own pick for the day when they set one, else today's weather
 * asked of MET Norway, else the first weather a capture kept that day ("Weather then"); a day with none has none.
 * MET Norway (the owner, 13 Dec: "why cant the app find it out on its own?", then "yes go ahead"): its Locationforecast,
 * data under NLOD 2.0 and CC BY 4.0, so fine in a sold app, credited "Weather data from MET Norway" where the weather is
 * said. Asked only for today (it keeps no history), while Settings › In the Journal has "Fill in the weather" on, which it
 * is from the start (the owner, 13 Dec: "this is one of those things no one will turn on, but everyone will love finding
 * out"). Where is asked: the Mac's own rough spot when "Where you wrote it" is on (Mac only), else the main city of
 * the computer's time zone (main/zone-spot.ts, Linux too), which needs no permission box; both to two places (about a
 * kilometre). UTC or an unknown zone: no weather, silently. Its terms are kept below:
 * a User-Agent of our own, never again before its Expires, If-Modified-Since, at most every three hours, backing off on 429/403.
 *
 * Place (the owner, 8 Dec: "A place on each Journal entry, as Day One keeps one; off until turned on, the Mac's own
 * location asked for only then"): the town the day's page was first written in, asked of this Mac's own location
 * (native/where.swift, Mac only) only while Settings › In the Journal has it on. The town stays on the Mac; only the
 * rough spot goes out: to Apple, for the town's name (CLGeocoder), and to MET Norway while "Fill in the weather" is on.
 */

/**
 * The time zone this computer is set to ("Europe/London"), as the system says it. Read on every ask, so a Mac carried to
 * another zone asks for its new area.
 */
const timeZone = (): string | undefined => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || process.env.TZ } catch { return process.env.TZ }
}

/** A test run or the sandbox never asks the Mac where it is: that would put a permission box on a person's screen. */
const quiet = (): boolean => !!process.env.HALIGTREE_QA_AWAY || process.argv.includes('--sandbox')

/** Who is asking, on every request to MET Norway, as its terms require (never a library's default). */
// TODO(owner): company email or site
const CONTACT = 'https://haligtree.app'
const FORECAST = 'https://api.met.no/weatherapi/locationforecast/2.0/compact'

/** Each day's weather from `from` to `to`, the days in order: yours first, else MET Norway's, else the first a capture kept. */
export function skies(from: string, to: string): DaySky[] {
  const db = database()
  const days = new Map<string, DaySky>()
  const kept = db.prepare(`select date(captured_at, 'localtime') as day, weather from captures
    where weather is not null and status != 'discarded' and date(captured_at, 'localtime') between ? and ? order by captured_at`).all(from, to) as { day: string; weather: string }[]
  for (const one of kept) {
    const sky = skyOf(one.weather)
    if (sky && !days.has(one.day)) days.set(one.day, { day: one.day, sky, said: one.weather, own: false })
  }
  for (const one of db.prepare('select day, sky from day_forecast where day between ? and ?').all(from, to) as { day: string; sky: string }[])
    if (isSky(one.sky)) days.set(one.day, { day: one.day, sky: one.sky, said: null, own: false, met: true })
  for (const one of db.prepare('select day, sky from day_weather where day between ? and ?').all(from, to) as { day: string; sky: string }[])
    if (isSky(one.sky)) days.set(one.day, { day: one.day, sky: one.sky, said: null, own: true })
  return [...days.values()].sort((a, b) => a.day.localeCompare(b.day))
}

export function registerDaySky(): void {
  const db = database()
  db.exec('create table if not exists day_weather (day text primary key, sky text not null, at text not null)')
  // MET Norway's sky for a day, apart from your own pick so the two never overwrite each other.
  db.exec('create table if not exists day_forecast (day text primary key, sky text not null, at text not null)')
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
        const said = JSON.parse(String(out).trim().split('\n').pop() ?? '{}') as { place?: unknown; lat?: unknown; lon?: unknown }
        const place = String(said.place ?? '').trim().slice(0, 120)
        // The rough spot, kept in memory only, for asking the day's weather; two places at most, whatever the helper said.
        if (typeof said.lat === 'number' && typeof said.lon === 'number' && Number.isFinite(said.lat) && Number.isFinite(said.lon))
          spot = { lat: said.lat.toFixed(2), lon: said.lon.toFixed(2) }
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

  /**
   * Today's weather from MET Norway, when the person lets the app find it. Asked at most every three hours and a few
   * minutes (never on the hour), never before the last answer's Expires, longer after a 429 or 403; nothing loops.
   * Under test nothing is sent (HALIGTREE_QA_WEATHER may name a JSON file read as the answer); the sandbox asks for its
   * time zone's city, never the Mac's own spot.
   */
  let spot: { lat: string; lon: string } | null = null
  let filling = false
  let notBefore = 0
  let lastModified: string | null = null
  let lastSky: Sky | null = null
  const later = (ms: number): number => Date.now() + ms + (1 + Math.floor(Math.random() * 28)) * 60_000
  const keep = (day: string, sky: Sky | null): void => {
    if (!sky || db.prepare('select 1 from day_weather where day = ?').get(day)) return
    db.prepare('insert into day_forecast (day, sky, at) values (?, ?, ?) on conflict (day) do update set sky = excluded.sky, at = excluded.at').run(day, sky, new Date().toISOString())
    changed()
  }
  fill = async (): Promise<void> => {
    const day = dayKey()
    // Under test nothing is sent (a JSON file may stand in for the answer). The sandbox does ask, for the time zone's
    // city only: it is the book the app is shown in, and its Today stood with no weather under its name (the owner, 15
    // Dec: "i remember telling you that i wanted the weather as subtext on the image").
    const away = !!process.env.HALIGTREE_QA_AWAY
    const fake = away ? process.env.HALIGTREE_QA_WEATHER : undefined
    if (filling || setting('journalWeather') === false || (away && !fake)) return
    // Your own pick wins, so there is nothing to ask.
    if (db.prepare('select 1 from day_weather where day = ?').get(day) || Date.now() < notBefore) return
    filling = true
    try {
      // With "Where you wrote it" on (Mac only), the Mac is asked where it is once a run and that spot is used after;
      // otherwise, or when it gives no answer, the time zone's main city. Under test the Mac is never asked.
      const place = setting('journalPlace') === true && process.platform === 'darwin' && !quiet()
      if (place && !spot) await find(day)
      const here = (place ? spot : null) ?? zoneSpot(timeZone())
      // UTC or a zone with no city: no weather, and nothing said about it.
      if (!here) { notBefore = later(60 * 60_000); return }
      if (fake) return keep(day, forecastSky(JSON.parse(readFileSync(fake, 'utf8'))))
      const answer = await fetchOutside(`${FORECAST}?lat=${here.lat}&lon=${here.lon}`, {
        headers: { 'User-Agent': `Haligtree/${app.getVersion()} ${CONTACT}`, ...(lastModified ? { 'If-Modified-Since': lastModified } : {}) },
        signal: AbortSignal.timeout(15_000),
      })
      const expires = Date.parse(answer.headers.get('expires') ?? '')
      notBefore = Math.max(later(3 * 60 * 60_000), Number.isFinite(expires) ? expires : 0)
      // Too many asks, or this app turned away: wait half a day before the next.
      if (answer.status === 429 || answer.status === 403) { notBefore = later(12 * 60 * 60_000); return }
      if (answer.status === 304) return keep(day, lastSky)
      if (!answer.ok) return
      lastModified = answer.headers.get('last-modified')
      lastSky = forecastSky(await answer.json())
      keep(day, lastSky)
    } catch {
      // No network or no answer: the day stays as it was, asked again in an hour or so.
      notBefore = later(60 * 60_000)
    } finally {
      filling = false
    }
  }
  stamp = (day: string): void => {
    if (quiet() || day !== dayKey()) return
    void fill()
    if (setting('journalPlace') !== true || db.prepare('select 1 from day_place where day = ?').get(day)) return
    void find(day)
  }
  /** The switch was just turned on: macOS asks now, where the person is looking, not at the next entry. */
  ipcMain.handle('haligtree:place:ask', async () => (quiet() ? null : find(dayKey()).then((place) => (void fill(), place))))
  /** Today's page is on screen: fill in its weather if it has none, or the last answer is old (main decides how often). */
  ipcMain.handle('haligtree:sky:fill', () => void fill())
}

let asking = false
let stamp: (day: string) => void = () => undefined
let fill: () => Promise<void> = async () => undefined
/** A Journal day's page was saved with words in it (notes.ts). */
export const wroteDay = (day: string): void => stamp(day)
