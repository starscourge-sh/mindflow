import { execFile, type ExecFileException } from 'node:child_process'
import { dirname } from 'node:path'
import { app } from 'electron'

/**
 * What every ask of a Mac framework through JavaScript for Automation (`osascript`) shares: Contacts, Reminders, the
 * calendar and the Permissions rows. A helper that failed or never answered is said as that, with its own words, never
 * as a refusal (each of them once said "macOS has not let Haligtree…" for every failure). And a real refusal knows
 * whether this copy is signed ad hoc, since macOS may then hold the switch for an earlier build (owner, 28 Nov).
 */

/** Why the helper failed, in its own words: it did not answer in time, or the last line it wrote. */
export const askFailed = (error: ExecFileException, err: unknown): string =>
  error.killed ? 'it did not answer in time' : String(err ?? '').trim().split('\n').pop()?.replace(/^.*?execution error:\s*/, '').slice(0, 160) || `it stopped (${error.code ?? 'no code'})`

/** Whether this copy of Haligtree is signed ad hoc, as its signature says (`codesign`); asked once a run. */
let adHoc: Promise<boolean> | null = null
export const unsignedApp = (): Promise<boolean> =>
  (adHoc ??= new Promise((done) =>
    execFile('codesign', ['-dv', dirname(dirname(dirname(app.getPath('exe'))))], (_error, _out, err) => done(/Signature=adhoc/i.test(String(err))))))
