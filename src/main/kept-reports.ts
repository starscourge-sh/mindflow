import type { DatabaseSync } from 'node:sqlite'
import { ADDED_NOTE, freshSince } from './counts.ts'
import { dayjs, dayKey } from './dates.ts'
import { enough, figuresOf, type Report } from './report-shape.ts'
import { spanOf, type Period } from './span-before.ts'

/**
 * Every digest is kept as it was on the day it was made (the owner, 24 Dec: "have a place to view the last one or all
 * previous versions"): counted once, when its span is over, and never again, so what is written, renamed or deleted
 * later changes none of its numbers. A span with nothing to tell is noted with no digest, so it is not counted again
 * and again. What “Start fresh…” closed off stays in the book and is read no more (counts.ts freshSince).
 *
 * A digest is kept just as its page reads it (report-shape.ts): anything added to a report later has to be something an
 * older one may lack.
 */
export type KeptDigest = { id: string; /** The day it was made. */ made: string; figures: ReturnType<typeof figuresOf> }
/** `left`: how many spans that are over have still to be counted. */
export type Digests = { kept: KeptDigest[]; left: number }

export const makeKeptReports = (db: DatabaseSync): void =>
  db.exec('create table if not exists reports_kept (id text primary key, made_at text not null, figures text, report text)')

/** One id for a span, whichever of its days it was asked for by. */
const idOf = (id: string): string => {
  const { period, from } = spanOf(id)
  return `${period}:${period === 'week' ? from : from.slice(0, period === 'month' ? 7 : 4)}`
}

export function keptReport(db: DatabaseSync, id: string): Report | null {
  const row = db.prepare('select report from reports_kept where id = ? and made_at >= ?').get(idOf(id), freshSince(db)) as { report: string | null } | undefined
  return row?.report ? (JSON.parse(row.report) as Report) : null
}

/** Keeps a report whose span is over; one kept before keeps the day it was made on. */
export function keepReport(db: DatabaseSync, report: Report, now = new Date()): Report {
  const made = report.made ?? now.toISOString()
  const kept = enough(report) ? { ...report, made } : null
  db.prepare('insert or replace into reports_kept (id, made_at, figures, report) values (?, ?, ?, ?)').run(idOf(report.id), made, kept && JSON.stringify(figuresOf(kept)), kept && JSON.stringify(kept))
  return kept ?? report
}

/** All of them, the newest first; of two that end on one day, the longer span first. */
export const keptDigests = (db: DatabaseSync): KeptDigest[] =>
  (db.prepare('select id, made_at, figures from reports_kept where report is not null and made_at >= ?').all(freshSince(db)) as { id: string; made_at: string; figures: string }[])
    .map((row) => ({ id: row.id, made: row.made_at, figures: JSON.parse(row.figures) as KeptDigest['figures'] }))
    .sort((a, b) => newest(a.id, b.id))
const LONG: Period[] = ['year', 'month', 'week']
const newest = (a: string, b: string): number => {
  const [x, y] = [spanOf(a), spanOf(b)]
  return y.to.localeCompare(x.to) || LONG.indexOf(x.period) - LONG.indexOf(y.period)
}

/** Every span that is over since your first note and has not been counted yet, the newest first. */
export function unmade(db: DatabaseSync, today: string): string[] {
  const fresh = freshSince(db)
  const { first } = db.prepare(`select min(captured_at) as first from captures where captured_at >= ? and ${ADDED_NOTE}`).get(fresh) as { first: string | null }
  if (!first) return []
  const had = new Set((db.prepare('select id from reports_kept where made_at >= ?').all(fresh) as { id: string }[]).map((row) => row.id))
  return LONG.flatMap((period) => {
    const spans: string[] = []
    for (let from = dayjs(first).startOf(period); dayKey(from.endOf(period)) < today; from = from.add(1, period)) spans.push(idOf(`${period}:${dayKey(from).slice(0, { week: 10, month: 7, year: 4 }[period])}`))
    return spans.filter((id) => !had.has(id))
  }).sort(newest)
}

/** A kept digest names things as they were; one made private since is still counted in it, and no longer named or shown. */
export function veiled(db: DatabaseSync, report: Report): Report {
  const hidden = new Set((db.prepare('select id from captures where private = 1 union select id from nuggets where private = 1').all() as { id: string }[]).map((row) => row.id))
  const veil = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.filter((one) => !(one && typeof one === 'object' && 'src' in one && hidden.has(String(one.id)))).map(veil)
    if (!value || typeof value !== 'object') return value
    const one = Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, veil(inner)]))
    return hidden.has(String(one.id)) ? { ...one, ...('name' in one && { name: null }), ...('from' in one && { from: { kind: 'private', name: '' } }) } : one
  }
  return hidden.size ? (veil(report) as Report) : report
}
