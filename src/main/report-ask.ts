import { ipcMain, powerMonitor } from 'electron'
import { database } from './captures'
import { dayKey } from './dates'
import { settings } from './haligtree'
import { keepReport, keptDigests, keptReport, makeKeptReports, unmade, veiled, type Digests } from './kept-reports'
import { awayDays } from './away'
import { REACHES } from './over-time'
import { ownPictures } from './own-pictures'
import { ask } from './reader'
import type { Report } from './report-shape'

/** The Mac left alone this many seconds: the digests not made yet are made. */
const IDLE = 60

/**
 * The digest's report (report.ts), counted on the reading thread, and kept from the first time it is counted after its
 * span is over (kept-reports.ts). Your pictures are added here, since telling a photo from a screenshot needs the Mac's
 * own eye; none with Settings' list pictures off.
 */
export function registerReport(): void {
  const db = database()
  makeKeptReports(db)
  const pictured = async (report: Omit<Report, 'pictures'>): Promise<Report> => {
    const own = await ownPictures(report.from, report.till)
    return { ...report, pictures: { n: own.pictures.length, left: own.left, newest: own.pictures.slice(-4).reverse().map(({ src, title, id, at }) => ({ src, title, id, at })) } }
  }
  const read = async (id: string): Promise<Report> => {
    const shows = settings().thumbnails !== false
    const kept = keptReport(db, id)
    // Its numbers are settled; the pictures the Mac had still to look at that day are counted once it has.
    if (kept && !(shows && (!kept.pictures || kept.pictures.left))) return veiled(db, shows ? kept : { ...kept, pictures: null })
    const counted = kept ?? (await ask('report', [id, dayKey()]))
    const report = shows ? await pictured(counted) : { ...counted, pictures: null }
    return report.to < dayKey() && db.isOpen ? veiled(db, keepReport(db, report)) : report
  }
  ipcMain.handle('haligtree:report', (_event, id: unknown) => read(String(id)))

  // Stats: how things change over a reach, and the lists behind it (over-time.ts).
  ipcMain.handle('haligtree:stats:over', (_event, reach: unknown) => ask('over', [REACHES.find((one) => one === reach) ?? '3', dayKey()]))
  ipcMain.handle('haligtree:stats:lists', (_event, from: unknown, till: unknown) => ask('over:lists', [String(from), String(till), [...awayDays()]]))

  // The rest are made by themselves: while the Mac is left alone, or while the page that lists them is open and asks.
  let wanted = 0
  let making = false
  const failed = new Set<string>()
  const left = (): string[] => unmade(db, dayKey()).filter((id) => !failed.has(id))
  const make = async (): Promise<void> => {
    if (making) return
    making = true
    for (const id of db.isOpen ? left() : []) {
      if (!db.isOpen || (Date.now() - wanted > 5000 && powerMonitor.getSystemIdleTime() < IDLE)) break
      await read(id).catch((error) => (failed.add(id), console.error(`The digest ${id} could not be made:`, error)))
    }
    making = false
  }
  setInterval(() => void make(), IDLE * 1000)
  ipcMain.handle('haligtree:digests', (_event, now?: boolean): Digests => {
    if (now) {
      wanted = Date.now()
      void make()
    }
    return { kept: keptDigests(db), left: left().length }
  })
}
