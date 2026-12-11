import { randomUUID } from 'crypto'
import { ipcMain } from 'electron'
import { database } from './captures'

/**
 * A message to future you (work list 71): written on a postcard at the end of a digest, kept here until the day the
 * next digest comes, then laid at the top of Home with the day it was written. Your own words, so a fresh start keeps
 * them (start-fresh.ts clears stats, never what you wrote), and nothing reads them but you.
 *
 * One row a postcard: its words, the day it was written, the day it arrives and the day you put it away. Never written
 * by Hal AI, never counted into a stat.
 */
export interface FutureNote { id: string; body: string; writtenAt: string; arrivesOn: string; openedAt: string | null }

/** One side of a postcard holds this much; the card on the page is no bigger. */
export const MOST_WORDS = 280

export function registerFutureNotes(): void {
  const db = database()
  db.exec('create table if not exists future_notes (id text primary key, body text not null, written_at text not null, arrives_on text not null, opened_at text)')
  const row = (one: { id: string; body: string; written_at: string; arrives_on: string; opened_at: string | null }): FutureNote =>
    ({ id: one.id, body: one.body, writtenAt: one.written_at, arrivesOn: one.arrives_on, openedAt: one.opened_at })
  // Every postcard, newest first: Home shows the ones that have arrived and are not put away.
  ipcMain.handle('haligtree:future:list', () =>
    (db.prepare('select id, body, written_at, arrives_on, opened_at from future_notes order by written_at desc').all() as Parameters<typeof row>[0][]).map(row))
  ipcMain.handle('haligtree:future:write', (_event, body: string, arrivesOn: string): string | null => {
    const words = String(body ?? '').trim().slice(0, MOST_WORDS)
    if (!words || !/^\d{4}-\d{2}-\d{2}$/.test(String(arrivesOn))) return null
    const id = randomUUID()
    db.prepare('insert into future_notes (id, body, written_at, arrives_on) values (?, ?, ?, ?)').run(id, words, new Date().toISOString(), arrivesOn)
    return id
  })
  // Put away (and brought back, for Undo): the postcard stays in the book, only Home stops showing it.
  ipcMain.handle('haligtree:future:put-away', (_event, id: string, away: boolean) =>
    void db.prepare('update future_notes set opened_at = ? where id = ?').run(away ? new Date().toISOString() : null, String(id)))
  // Called back before it was sent on its way (Undo on "On its way").
  ipcMain.handle('haligtree:future:recall', (_event, id: string) => void db.prepare('delete from future_notes where id = ? and opened_at is null').run(String(id)))
}
