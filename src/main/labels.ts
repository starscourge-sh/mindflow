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
import { frameOf, type Framing } from './scenery'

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
 * How a picture is framed: every face in it and what the eye goes to first (native/labels.swift --frame), so that
 * wherever it is cut to a shape the cut keeps them (the renderer's lib/picture-focus.ts). Read once and kept, and one
 * at a time: a page of forty pictures never starts forty helpers.
 */
const framed = new Map<string, Promise<Framing | null>>()
let reading: Promise<unknown> = Promise.resolve()
export function pictureFrame(name: string): Promise<Framing | null> {
  if (!/^[a-f0-9]{64}\.[a-z0-9]+$/i.test(name) || process.platform !== 'darwin') return Promise.resolve(null)
  const had = framed.get(name)
  if (had) return had
  const db = database()
  db.exec('create table if not exists picture_frame (name text primary key, frame text)')
  const kept = db.prepare('select frame from picture_frame where name = ?').get(name) as { frame: string } | undefined
  const one = kept ? Promise.resolve(JSON.parse(kept.frame) as Framing) : reading.then(() => frameOf(join(assetsDir(), basename(name)))).then((frame) => {
    if (frame) db.prepare('insert or replace into picture_frame (name, frame) values (?, ?)').run(name, JSON.stringify(frame))
    return frame ?? null
  })
  if (!kept) reading = one
  framed.set(name, one)
  return one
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
  ipcMain.handle('haligtree:picture:frame', (_event, name: unknown) => pictureFrame(String(name ?? '')))
  ipcMain.handle('haligtree:labels', (_event, src: unknown) => findLabels(String(src ?? '')))
}
