// Mac only: built on Apple's Vision (what is in a picture) (native/labels). On Linux this feature is simply absent; no equivalent is built (the owner, 8 Dec).
import { execFile, spawn } from 'node:child_process'
import { basename, join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { readFile, rm } from 'node:fs/promises'
import { ipcMain } from 'electron'
import helper from '../../resources/labels?asset&asarUnpack'
import { assetsDir } from './pictures'
import { database } from './captures'

/**
 * The labels on a picture (a diagram's names for its parts), found on this Mac
 * by a small helper (native/labels.swift) using Apple's Vision text
 * recognition: on device, no AI service, no internet. Each label comes with
 * its box as a share of the picture, from the top left, for "Make cards from
 * a picture" to cover.
 */
export type Label = { text: string; x: number; y: number; w: number; h: number }
export type Labels = { labels: Label[] } | { error: { code: string; message: string } }

const STORED = /^(?:haligtree|mindflow):\/\/assets\/([a-f0-9]{64}\.[a-z0-9]+)$/

export function findLabels(src: string): Promise<Labels> {
  if (process.platform !== 'darwin') return Promise.resolve({ error: { code: 'unavailable', message: 'Labels are found for you only on a Mac for now: cover them by hand' } })
  const stored = STORED.exec(src)
  if (!stored) return Promise.resolve({ error: { code: 'missing', message: 'The picture could not be found' } })
  return new Promise((resolve) => {
    const child = spawn(helper, [join(assetsDir(), basename(stored[1]))], { stdio: ['ignore', 'pipe', 'ignore'] })
    let out = ''
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk: string) => (out += chunk))
    // A picture takes a second or two; a minute means something is wrong.
    const late = setTimeout(() => child.kill(), 60_000)
    const end = (): void => {
      clearTimeout(late)
      const lines = out.split('\n').flatMap((line) => {
        try {
          return line.trim() ? [JSON.parse(line) as Record<string, unknown>] : []
        } catch {
          return []
        }
      })
      const error = lines.find((one) => one.error)?.error as { code: string; message: string } | undefined
      if (error) return resolve({ error })
      if (!lines.some((one) => one.done)) return resolve({ error: { code: 'failed', message: 'The labels could not be found. Cover them by hand' } })
      resolve({ labels: lines.filter((one) => one.label).map((one) => one.label as Label) })
    }
    child.on('close', end)
    child.on('error', end)
  })
}

/**
 * Where a picture cut to a shape should centre: its largest face, else what
 * the eye goes to first (native/labels.swift --focus), kept per picture.
 */
const focused = new Map<string, { x: number; y: number } | null>()
function pictureFocus(src: string): Promise<{ x: number; y: number } | null> {
  const stored = STORED.exec(src)
  if (!stored || process.platform !== 'darwin') return Promise.resolve(null)
  if (focused.has(stored[1])) return Promise.resolve(focused.get(stored[1])!)
  const db = database()
  db.exec('create table if not exists picture_focus (name text primary key, x real, y real)')
  const kept = db.prepare('select x, y from picture_focus where name = ?').get(stored[1]) as { x: number | null; y: number | null } | undefined
  if (kept) return Promise.resolve(kept.x === null || kept.y === null ? null : { x: kept.x, y: kept.y })
  return new Promise((resolve) => {
    execFile(helper, ['--focus', join(assetsDir(), basename(stored[1]))], { timeout: 30_000 }, (error, out) => {
      let at: { x: number; y: number } | null = null
      try {
        if (!error) at = (JSON.parse(String(out).trim()) as { focus: { x: number; y: number } }).focus
      } catch {
        // Not read: the cut stays in the middle.
      }
      focused.set(stored[1], at)
      db.prepare('insert or replace into picture_focus (name, x, y) values (?, ?, ?)').run(stored[1], at?.x ?? null, at?.y ?? null)
      resolve(at)
    })
  })
}

/**
 * A picture's subject lifted from its background, on this Mac (native/labels.swift --cutout, Vision's foreground mask):
 * the PNG's bytes, see-through round the subject, for the renderer to keep as a copy beside the original; or the
 * helper's own reason (no subject found, an older macOS), said as it is.
 */
function cutOut(src: string): Promise<{ bytes: Uint8Array } | { error: string }> {
  const stored = STORED.exec(src)
  if (process.platform !== 'darwin') return Promise.resolve({ error: 'Cutting out a subject needs a Mac' })
  if (!stored) return Promise.resolve({ error: 'Only a picture kept in your book can be cut out' })
  const out = join(tmpdir(), `haligtree-cutout-${randomUUID()}.png`)
  return new Promise((resolve) => {
    execFile(helper, ['--cutout', join(assetsDir(), basename(stored[1])), out], { timeout: 60_000 }, (error, said) => {
      let why: string | null = null
      try {
        why = (JSON.parse(String(said).trim().split('\n').pop() || '{}') as { error?: { message?: string } }).error?.message ?? null
      } catch {
        why = null
      }
      if (error || why) return resolve({ error: why ?? `The helper stopped: ${error?.message ?? 'no answer'}` })
      void readFile(out).then((bytes) => (void rm(out, { force: true }), resolve({ bytes: new Uint8Array(bytes) })), (failed: Error) => resolve({ error: `The cut-out could not be read: ${failed.message}` }))
    })
  })
}

export function registerLabels(): void {
  ipcMain.handle('haligtree:picture:cutout', (_event, src: unknown) => cutOut(String(src ?? '')))
  ipcMain.handle('haligtree:picture:focus', (_event, src: unknown) => pictureFocus(String(src ?? '')))
  ipcMain.handle('haligtree:labels', (_event, src: unknown) => findLabels(String(src ?? '')))
}
