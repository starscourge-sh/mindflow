import { nativeImage } from 'electron'
import { Worker } from 'node:worker_threads'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import threadFile from './engrave-worker?modulePath'
import { database } from './captures'
import { isShape, SHAPES, type EngravedShape, type Pixels } from './engrave'
import type { Asked } from './engrave-worker'
import { pictureFrame } from './labels'
import { occlusionOf } from './occlusion'
import { cutOf } from './picture-cut'
import { assetsDir, smallCopy } from './pictures'
import { readerBusy } from './vision'

/**
 * The pictures study cards are printed with, each made once, on a thread of its own, from the picture's small copy, and
 * kept as a small file beside those copies, so scrolling never makes one and no card in a grid draws anything itself:
 * engraved ones (haligtree://engraved/…, index.ts), a stored picture's or the crest of a name (`~Greek myth`), one file
 * for all of a deck's cards; and a picture card's own with its covers in loose ink (haligtree://covered/…).
 */

/** Raised when the way pictures are cut changes: the files kept before are left, and new ones made. */
const CUT = 1
let thread: Worker | null = null
let asks = 0
const waiting = new Map<number, (png: Uint8Array | null) => void>()

/** One picture made on the thread; null when the thread is lost, and the next ask starts another. */
function cut(asked: Asked): Promise<Uint8Array | null> {
  if (!thread) {
    const started = new Worker(threadFile, { name: 'haligtree-engraver' })
    const lost = (): void => {
      if (thread !== started) return
      thread = null
      for (const done of waiting.values()) done(null)
      waiting.clear()
    }
    started.on('message', ({ id, bytes }: { id: number; bytes?: Uint8Array }) => (waiting.get(id)?.(bytes ?? null), waiting.delete(id)))
    started.on('error', lost)
    started.on('exit', lost)
    // It never keeps the app from quitting.
    started.unref()
    thread = started
  }
  const id = ++asks
  return new Promise((done) => (waiting.set(id, done), thread!.postMessage({ id, asked })))
}

/** A stored picture's pixels, small, and the part of it a panel of this shape shows: round its faces, or what the eye goes to first; `plain`: its middle, not knowing either. */
async function pixelsOf(name: string, shape: EngravedShape, plain: boolean): Promise<Pixels | null> {
  const small = await smallCopy(name, 640)
  if (!small) return null
  const image = nativeImage.createFromPath(small)
  if (image.isEmpty()) return null
  const { width, height } = image.getSize()
  const fit = Math.min(1, 480 / Math.max(width, height))
  const copy = fit < 1 ? image.resize({ width: Math.max(1, Math.round(width * fit)), height: Math.max(1, Math.round(height * fit)) }) : image
  const size = copy.getSize()
  const frame = plain ? null : await pictureFrame(name)
  return { data: copy.toBitmap(), ...size, box: cutOf({ frame: frame ?? undefined, ...size }, SHAPES[shape].w / SHAPES[shape].h) }
}

/** Those being made now, so a picture asked for by twenty cards at once is made once. */
const making = new Map<string, Promise<string | null>>()
const thumb = (key: string): string => join(assetsDir(), '..', 'thumbs', key)
/** The file kept under `key`, made by `make` if it never was. Null when it cannot be. */
function kept(key: string, make: () => Promise<Uint8Array | null>): Promise<string | null> {
  const file = thumb(key)
  if (existsSync(file)) return Promise.resolve(file)
  let one = making.get(file)
  if (!one) {
    one = (async () => {
      const bytes = await make()
      if (!bytes) return null
      await mkdir(join(file, '..'), { recursive: true })
      // Whole or not at all: a quit half way through leaves no broken picture behind.
      await writeFile(`${file}.part`, bytes)
      await rename(`${file}.part`, file)
      return file
    })().catch(() => null).finally(() => making.delete(file))
    making.set(file, one)
  }
  return one
}
const named = (words: string): string => createHash('sha256').update(words).digest('hex').slice(0, 32)
const STORED = /^[a-f0-9]{64}\.(png|jpe?g|webp|heic|tiff?|gif|bmp|avif)$/i

/**
 * One engraving's file: `name` a stored picture's, or `~` and a name for its crest. `or`: the name whose crest stands in
 * for a picture that lines would show nothing of, or that cannot be read; none for one chosen by hand.
 */
export async function engraving(name: string, shape: string, ink: string, or?: string | null): Promise<string | null> {
  if (!isShape(shape)) return null
  if (name.startsWith('~')) return kept(`crest-${named(name.slice(0, 200))}-e${CUT}${shape}.png`, () => cut({ of: name.slice(1, 200), shape, light: false }))
  if (!STORED.test(name)) return null
  const light = ink === 'light'
  const stem = `${name.replace(/\.[a-z0-9]+$/i, '')}-e${CUT}${shape}${light ? '-light' : ''}`
  const made = (plain: boolean) => async (): Promise<Uint8Array | null> => {
    const of = await pixelsOf(name, shape, plain)
    return of && cut({ of, shape, light, unlessFaint: !!or })
  }
  // Its framing would be minutes coming, and the card stood with an empty frame (23 Dec): cut plainly for this time the
  // app is open, one file as the other, and by its framing the next.
  const drawn = readerBusy() && !existsSync(thumb(`${stem}.png`)) ? await kept(`${stem}-plain.png`, made(true)) : await kept(`${stem}.png`, async () => {
    const bytes = await made(false)()
    void rm(thumb(`${stem}-plain.png`), { force: true })
    return bytes
  })
  return drawn ?? (or ? engraving(`~${or}`, shape, ink) : null)
}

/** A picture card's own picture, 640 across for a small card and 1,280 (`large`) for the one being studied: its covers in loose ink, less, once `shown`, the one it asks. */
export async function coveredPicture(id: string, shown: boolean, large: boolean): Promise<string | null> {
  const occlusion = occlusionOf((database().prepare('select fields from nuggets where id = ?').get(id) as { fields: string | null } | undefined)?.fields)
  const name = /^(?:haligtree|mindflow):\/\/assets\/([^/?#]+)$/.exec(occlusion?.src ?? '')?.[1]
  if (!occlusion || !name || !STORED.test(name)) return null
  return kept(`covered-${named(JSON.stringify([occlusion, shown, large]))}-c${CUT}.jpg`, async () => {
    const small = await smallCopy(name, large ? 1280 : 640)
    const image = small ? nativeImage.createFromPath(small) : null
    if (!image || image.isEmpty()) return null
    const size = image.getSize()
    const drawn = await cut({ of: { data: image.toBitmap(), ...size }, occlusion, shown })
    return drawn && nativeImage.createFromBitmap(Buffer.from(drawn.buffer, drawn.byteOffset, drawn.byteLength), size).toJPEG(88)
  })
}
