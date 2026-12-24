import { ipcMain } from 'electron'
import { dayKey } from './dates'
import { settings } from './haligtree'
import { ownPictures } from './own-pictures'
import { ask } from './reader'
import type { Report } from './report-shape'

/**
 * The digest's report (report.ts), counted on the reading thread. Your pictures are added here, since telling a photo
 * from a screenshot needs the Mac's own eye; none with Settings' list pictures off.
 */
export function registerReport(): void {
  ipcMain.handle('haligtree:report', async (_event, id: unknown): Promise<Report> => {
    const report = await ask('report', [String(id), dayKey()])
    const own = settings().thumbnails === false ? null : await ownPictures(report.from, report.till)
    return { ...report, pictures: own && { n: own.pictures.length, left: own.left, newest: own.pictures.slice(-4).reverse().map(({ src, title, id, at }) => ({ src, title, id, at })) } }
  })
}
