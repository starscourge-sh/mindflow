import { app, dialog, ipcMain, nativeImage } from 'electron'
import { createHash, randomUUID } from 'crypto'
import { execFile } from 'child_process'
import { tmpdir } from 'os'
import { promisify } from 'util'
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'fs/promises'
import { watch, type FSWatcher } from 'fs'
import { basename, dirname, extname, isAbsolute, join, relative } from 'path'
import { changed } from './captures'
import { isPack, packFolder } from './sandbox'
import { assetsDir } from './pictures'
import { begin, end } from './jobs'
import helper from '../../resources/labels?asset&asarUnpack'

/**
 * Scenery: pictures from folders you choose, shown at the quiet moments (an
 * empty inbox, a finished review, the top of today's page). The originals are
 * yours and stay where they are; what the windows load is a smaller copy made
 * once and kept in the app's own folder, so a 4K screenshot is never decoded
 * on every view.
 */

/** When a picture fits: by its colour and how light it is. */
export type Mood = 'day' | 'dusk' | 'night' | 'interior'
export type Scene = {
  id: string
  /** What the windows load: haligtree://scenery/<id>.<ext>. */
  url: string
  mood: Mood
  width: number
  height: number
  /** Drawn in big square pixels: scaled up blocky, never smoothed. */
  pixel: boolean
  /** Its average colour, to paint while it loads. */
  color: string
  /** 0 is black, 1 is white. */
  light: number
  /** The file's name without its ending, and its folder's, for a credit under the picture. */
  name?: string
  folder?: string
  /** The chosen folder it was found in (the folder itself, or one it holds). */
  root?: string
  /** A copy small enough for a list's tiles: haligtree://scenery/<id>-s.jpg. */
  small?: string
  /**
   * The picture in a few dozen colours, "<w>x<h>:<base64 of its RGB bytes>" (12 wide, a few hundred bytes): drawn
   * blurred in a banner's first frame, so the box always holds the painting's own colours while the painting decodes.
   */
  blur?: string
  /** How it is framed (Vision, on this Mac: native/labels.swift `--frame`), for crops that never cut a face (lib/picture-for.ts). */
  frame?: Framing
}
/** A box as a share of the picture, from the top left. */
export type Box = { x: number; y: number; w: number; h: number }
/** Every face's box, the box the eye goes to first, and the three main colours, most first. */
export type Framing = { faces: Box[]; subject?: Box; colours: string[] }
/** `from`: the chosen folder its copy was made from. */
type Entry = Scene & { path: string; key: string; from?: string }

const PICTURES = new Set(['.jpg', '.jpeg', '.png', '.webp'])
/** About as wide as a window ever is at 2x, and small enough to load at once. */
const WIDTH = 1600
/** Wide enough for the biggest tile or cover at 2x. */
const SMALL = 480

export const sceneryDir = (): string => join(app.getPath('userData'), 'scenery-cache')
const indexFile = (): string => join(sceneryDir(), 'index.json')

let known = new Map<string, Entry>()
/** What the last run worked out, read back once: copies made before are not made again. */
let index: Promise<void> | null = null
const loading = (): Promise<void> => (index ??= (async () => {
  await mkdir(sceneryDir(), { recursive: true })
  try {
    known = new Map((JSON.parse(await readFile(indexFile(), 'utf8')) as Entry[]).map((one) => [one.key, one]))
  } catch {
    // None yet, or unreadable: every copy is made again.
  }
})())
let scanned = ''
let scannedAt = 0
let scanning: Promise<void> | null = null
let toldLooking = false
/** The picture files the look going on now has found. */
let finding: Promise<Found> = Promise.resolve([])
/** Blurs worked out this look for copies made before they had one: the windows hear of them at its end. */
let filled = false

/**
 * New copies wait for the start to be over (`startCopies`, a moment after the main window shows, index.ts): decoding a
 * picture holds main's one thread, and a first look at a folder as the app started held it up to 645 ms, so the window
 * showed its empty shell a moment before its first screen. Pictures already copied are known at once all the same.
 */
let unblock: () => void = () => undefined
const started = new Promise<void>((done) => (unblock = done))
export const startCopies = (): void => unblock()

/** A pause between pictures, so making copies never holds up the windows. */
const breathe = (): Promise<void> => new Promise((done) => setTimeout(done, 25))

/**
 * Colour, lightness and mood from a tiny copy. Mood is read from how much of
 * the picture is warm, gold or blue rather than its average alone: a gold sky
 * over a dark field averages to brown, which says nothing.
 */
function read(image: Electron.NativeImage): Pick<Scene, 'mood' | 'color' | 'light'> {
  const small = image.resize({ width: 32, height: 32, quality: 'good' })
  const bytes = small.toBitmap() // BGRA
  let r = 0, g = 0, b = 0, light = 0, red = 0, gold = 0
  const n = bytes.length / 4
  for (let i = 0; i < bytes.length; i += 4) {
    const [B, G, R] = [bytes[i] / 255, bytes[i + 1] / 255, bytes[i + 2] / 255]
    r += R; g += G; b += B
    const l = 0.2126 * R + 0.7152 * G + 0.0722 * B
    light += l
    const max = Math.max(R, G, B), min = Math.min(R, G, B)
    const sat = max ? (max - min) / max : 0
    if (sat < 0.2 || max < 0.12) continue
    let hue = max === R ? ((G - B) / (max - min)) % 6 : max === G ? (B - R) / (max - min) + 2 : (R - G) / (max - min) + 4
    hue = (hue * 60 + 360) % 360
    if (hue < 28 || hue >= 335) red++
    else if (hue < 62 && max > 0.45) gold++
  }
  light /= n
  const share = (count: number): number => count / n
  // Above zero the picture leans warm (red over blue), below it cool.
  const warmth = (r - b) / n
  const mood: Mood =
    light < 0.13 ? (warmth > 0.015 ? 'interior' : 'night')
    : share(red) > 0.18 && share(red) > share(gold) ? 'dusk'
    : warmth < 0 ? 'night'
    : light < 0.2 ? 'interior'
    : share(red) > 0.08 && share(red) > share(gold) ? 'dusk'
    : 'day'
  const hex = (v: number): string => Math.round((v / n) * 255).toString(16).padStart(2, '0')
  return { mood, light: Math.round(light * 1000) / 1000, color: `#${hex(r)}${hex(g)}${hex(b)}` }
}

/**
 * Whether it is pixel art, from a few rows at full size: drawn in squares,
 * every run of one colour is several pixels long, where a photograph or a
 * smoothly painted picture keeps changing pixel to pixel and edges blend.
 */
function blocky(image: Electron.NativeImage, path: string): boolean {
  if (/pixel/i.test(path)) return true
  const { width, height } = image.getSize()
  let runs = 0, short = 0, soft = 0
  for (const at of [0.3, 0.5, 0.7]) {
    const row = image.crop({ x: 0, y: Math.floor(height * at), width, height: 1 }).toBitmap()
    let run = 1
    for (let i = 4; i < row.length; i += 4) {
      if (row[i] === row[i - 4] && row[i + 1] === row[i - 3] && row[i + 2] === row[i - 2]) run++
      else {
        runs++
        if (run < 3) short++
        // A step of a shade or two: a smooth gradient's long runs, not a drawn square's edge.
        if (Math.abs(row[i] - row[i - 4]) + Math.abs(row[i + 1] - row[i - 3]) + Math.abs(row[i + 2] - row[i - 2]) <= 6) soft++
        run = 1
      }
    }
  }
  return runs > 12 && short / runs < 0.1 && soft / runs < 0.5
}

/** How many colours across a picture's blur (`Scene.blur`): enough to keep a sky above a field, few enough to send with every list. */
const BLUR_W = 12

/** The picture as a tiny grid of colours, each the average of its patch (`Scene.blur`). */
function blurOf(image: Electron.NativeImage): string | undefined {
  const { width, height } = image.getSize()
  if (!width || !height) return undefined
  const h = Math.max(3, Math.min(12, Math.round((BLUR_W * height) / width)))
  // Shrunk four times over first, then each 4 by 4 patch averaged: a straight shrink to 12 picks pixels, not patches.
  const at = 4
  const bytes = image.resize({ width: BLUR_W * at, height: h * at, quality: 'good' }).toBitmap() // BGRA
  const out = Buffer.alloc(BLUR_W * h * 3)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < BLUR_W; x++) {
      let r = 0, g = 0, b = 0
      for (let dy = 0; dy < at; dy++)
        for (let dx = 0; dx < at; dx++) {
          const i = ((y * at + dy) * BLUR_W * at + x * at + dx) * 4
          b += bytes[i]; g += bytes[i + 1]; r += bytes[i + 2]
        }
      const o = (y * BLUR_W + x) * 3
      out[o] = Math.round(r / (at * at)); out[o + 1] = Math.round(g / (at * at)); out[o + 2] = Math.round(b / (at * at))
    }
  return `${BLUR_W}x${h}:${out.toString('base64')}`
}

/** Whether any of it is see-through, from a small copy. */
function seeThrough(image: Electron.NativeImage): boolean {
  const bytes = image.resize({ width: 64, quality: 'good' }).toBitmap() // BGRA
  for (let i = 3; i < bytes.length; i += 4) if (bytes[i] < 250) return true
  return false
}

/**
 * A picture as nativeImage reads it. WebP it cannot read (every .webp came
 * back empty and was skipped, the sandbox's own landscapes included), so on a
 * Mac those are turned into a PNG by the Mac's own `sips` first. (The system
 * thumbnailer reads them too, but pads them out square.)
 */
async function decode(path: string): Promise<Electron.NativeImage> {
  const image = nativeImage.createFromPath(path)
  if (!image.isEmpty() || !/\.webp$/i.test(path) || process.platform !== 'darwin') return image
  const out = join(tmpdir(), `haligtree-scene-${randomUUID()}.png`)
  try {
    await promisify(execFile)('sips', ['-s', 'format', 'png', path, '--out', out], { timeout: 20000 })
    return nativeImage.createFromPath(out)
  } catch {
    return image
  } finally {
    await rm(out, { force: true })
  }
}

/**
 * Whether a copy was made from this chosen folder: the same folder, or Haligtree's own paintings where the book was
 * before it was copied or moved (they go with it, inside it).
 */
const madeFrom = (one: Entry, folder: string): boolean => !!one.from && (one.from === folder || (folder === packFolder() && isPack(one.from)))

/** How a copy is framed, asked of Vision once (native/labels.swift `--frame`); none off a Mac or when it cannot say. */
const frameOf = (file: string): Promise<Framing | undefined> =>
  new Promise((done) => {
    if (process.platform !== 'darwin') return done(undefined)
    execFile(helper, ['--frame', file], { timeout: 30_000 }, (error, out) => {
      try {
        const said = (JSON.parse(String(out).trim().split('\n')[0]) as { frame?: Framing & { width: number } }).frame
        done(error || !said ? undefined : { faces: said.faces, subject: said.subject, colours: said.colours })
      } catch {
        done(undefined)
      }
    })
  })

/** The copy for one picture, made if it is new or has changed since. */
async function prepare(path: string, folder: string): Promise<Entry | null> {
  const facts = await stat(path)
  // Known by where it sits in its folder, never by where that folder is: a book copied or moved keeps its paintings'
  // copies, where the whole folder was copied again before.
  const key = createHash('sha1').update(`5\0${relative(folder, path)}\0${facts.mtimeMs}\0${facts.size}`).digest('hex').slice(0, 32)
  const kept = known.get(key)
  // Kept only while both its copies are still on disk; a lost one is made again.
  const onDisk = (url = ''): Promise<boolean> => stat(join(sceneryDir(), url.split('/').pop() ?? '')).then(() => true, () => false)
  // Where it is now, for a book copied or moved: the same copies, nothing made again.
  if (kept && (await onDisk(kept.url)) && (await onDisk(kept.small))) {
    // A copy made before pictures carried their blur gets one now, from its small copy, once the start is over.
    if (!kept.blur) {
      await started
      kept.blur = blurOf(nativeImage.createFromPath(join(sceneryDir(), kept.small!.split('/').pop()!)))
      if (kept.blur) {
        filled = true
        await breathe()
      }
    }
    // And one made before pictures carried their framing gets that too, from its copy (Vision reads a 1600-wide copy
    // as surely as the original, and faster).
    if (!kept.frame) {
      await started
      kept.frame = await frameOf(join(sceneryDir(), kept.url.split('/').pop()!))
      if (kept.frame) (filled = true, await breathe())
    }
    return Object.assign(kept, { path, from: folder })
  }
  await started
  const image = await decode(path)
  if (image.isEmpty()) return null
  const { width } = image.getSize()
  // A picture with see-through parts stays a PNG: a JPEG would fill them black.
  const clear = /\.(png|webp)$/i.test(path) && seeThrough(image)
  // A small copy too, for covers in lists.
  const tiny = clear ? 'png' : 'jpg'
  const small = `haligtree://scenery/${key}-s.${tiny}`
  const shrunk = width > SMALL ? image.resize({ width: SMALL, quality: 'good' }) : image
  await writeFile(join(sceneryDir(), `${key}-s.${tiny}`), clear ? shrunk.toPNG() : shrunk.toJPEG(82))
  const pixel = blocky(image, path)
  // Pixel art is kept whole, as a PNG: shrinking it smears the squares, and
  // squares compress to almost nothing anyway.
  const copy = pixel ? image : width > WIDTH ? image.resize({ width: WIDTH, quality: 'good' }) : image
  const ext = pixel || clear ? 'png' : 'jpg'
  await writeFile(join(sceneryDir(), `${key}.${ext}`), ext === 'png' ? copy.toPNG() : copy.toJPEG(80))
  const size = copy.getSize()
  const frame = await frameOf(join(sceneryDir(), `${key}.${ext}`))
  return { id: key, key, path, from: folder, url: `haligtree://scenery/${key}.${ext}`, small, width: size.width, height: size.height, pixel, blur: blurOf(shrunk), frame, ...read(copy) }
}

/**
 * Every picture in the folders, one level down too, copied where needed.
 * `whole` says these are all the folders every use wants; until then, what
 * other folders hold is kept as it is.
 */
async function scan(folders: string[], found: Promise<Found>, whole: boolean): Promise<void> {
  // “Stop” beside “more on the way” (main/jobs.ts): the copies made so far are whole and kept, the rest made next time.
  const signal = begin('scenery')
  try {
    await copyAll(folders, await found, whole, signal)
  } finally {
    end('scenery', signal)
    // A window told "still looking" with nothing found yet hears the look is over, pictures found or not: a look that
    // ended on an empty or missing folder said nothing, and the day's page kept the painting's room for good.
    if (toldLooking) (toldLooking = false, changed())
  }
}

/** Every picture file in the folders, each with the folder it is from: only their names read, so known in a moment. */
type Found = [path: string, folder: string][]
async function picturesIn(folders: string[]): Promise<Found> {
  const paths: Found = []
  for (const folder of folders) {
    try {
      for (const one of await readdir(folder, { withFileTypes: true })) {
        const full = join(folder, one.name)
        if (one.isFile() && PICTURES.has(extname(one.name).toLowerCase())) paths.push([full, folder])
        else if (one.isDirectory() && !one.name.startsWith('.'))
          for (const inner of await readdir(full).catch(() => [] as string[]))
            if (PICTURES.has(extname(inner).toLowerCase())) paths.push([join(full, inner), folder])
      }
    } catch {
      // A folder that has gone, or was never there: the others still count.
    }
  }
  return paths
}

async function copyAll(folders: string[], paths: Found, whole: boolean, signal: AbortSignal): Promise<void> {
  await loading()
  const next = new Map<string, Entry>()
  let fresh = 0
  for (const [path, folder] of paths) {
    // Stopped: what is known so far is kept as it is; nothing is cleared, since the rest were never looked at.
    if (signal.aborted) {
      await save(known)
      if (fresh || filled) changed()
      filled = false
      return
    }
    try {
      const entry = await prepare(path, folder)
      if (entry) next.set(entry.key, entry)
      if (entry && known.get(entry.key) !== entry) {
        known.set(entry.key, entry)
        fresh++
        await breathe()
        // The first few made: enough to show something while the rest follow.
        if (fresh === 6) {
          await save(known)
          changed()
        }
      }
    } catch {
      // An unreadable picture is skipped, never the whole folder.
    }
  }
  // Pictures in folders not looked at this time stay, unless this was every
  // folder in use: Covers' copies are never cleared by a look at Scenery's.
  if (!whole) for (const one of known.values()) if (!folders.some((folder) => madeFrom(one, folder)) && !next.has(one.key)) next.set(one.key, one)
  const gone = [...known.keys()].some((key) => !next.has(key))
  known = next
  await save(next)
  // Copies of pictures no longer in any folder go, so the cache never grows
  // past what you have chosen.
  const keep = new Set([...next.values()].flatMap((one) => [one.url, one.small ?? ''].map((url) => url.split('/').pop())))
  for (const name of await readdir(sceneryDir()).catch(() => [] as string[]))
    if (name !== 'index.json' && !keep.has(name)) await rm(join(sceneryDir(), name), { force: true })
  if (fresh || gone || filled) changed()
  filled = false
}

const save = (entries: Map<string, Entry>): Promise<void> => writeFile(indexFile(), JSON.stringify([...entries.values()]))

/**
 * The folders each use asks for (Scenery's, and Covers'): one scan and one
 * cache serve them all, so neither clears away the other's copies.
 */
const uses = new Map<string, string[]>()
const everyFolder = (): string => JSON.stringify([...new Set([...uses.values()].flat())].sort())

/**
 * Each chosen folder watched: a picture added, renamed or taken away there is
 * seen within a few seconds, not at the next ten-minute look. Changes come in
 * bursts (a copy writes many times), so the look waits for them to settle.
 */
const watching = new Map<string, FSWatcher>()
let settle: ReturnType<typeof setTimeout> | undefined
function watchFolders(folders: string[]): void {
  for (const [folder, one] of watching) if (!folders.includes(folder)) (one.close(), watching.delete(folder))
  for (const folder of folders) {
    if (watching.has(folder)) continue
    try {
      const one = watch(folder, { recursive: true }, (_kind, name) => {
        if (name && !/\.(jpe?g|png|webp|gif|heic|avif|tiff?)$/i.test(String(name))) return
        clearTimeout(settle)
        settle = setTimeout(() => {
          scannedAt = 0
          for (const [use, wanted] of uses) void list(wanted, use).then(() => changed())
        }, 2500)
      })
      one.on('error', () => (one.close(), watching.delete(folder)))
      watching.set(folder, one)
    } catch {
      // A folder that cannot be watched is still looked at every ten minutes.
    }
  }
}

/** The scenes in the folders, as far as they are known now; a scan starts if the folders changed. */
async function list(folders: string[], use = 'scenery'): Promise<{ scenes: Scene[]; scanning: boolean }> {
  // An empty list is an answer too: that use wants nothing now, so its folders stop being copied.
  uses.set(use, folders)
  const wanted = everyFolder()
  watchFolders(JSON.parse(wanted) as string[])
  // Looked at again now and then too, so a picture dropped into a folder turns up.
  if ((wanted !== scanned || Date.now() - scannedAt > 10 * 60000) && !scanning) {
    scanned = wanted
    scannedAt = Date.now()
    finding = picturesIn(JSON.parse(wanted) as string[])
    scanning = scan(JSON.parse(wanted) as string[], finding, uses.has('scenery') && uses.has('covers')).catch(() => undefined).finally(() => {
      scanning = null
      // The folders changed while that ran: go round once more.
      if (everyFolder() !== wanted) void list(uses.get(use) ?? folders, use)
    })
  }
  await loading()
  // Only what the windows need: where a picture lives on disk stays here.
  // `root`: which of the chosen folders it came from, so Settings can show each folder's own pictures.
  const rootOf = (one: Entry): string | undefined => folders.find((folder) => madeFrom(one, folder))
  const scenes: Scene[] = [...known.values()].filter((one) => rootOf(one)).map((one) => ({ id: one.id, url: one.url, mood: one.mood, width: one.width, height: one.height, pixel: one.pixel, color: one.color, light: one.light, name: basename(one.path, extname(one.path)), folder: basename(dirname(one.path)), root: rootOf(one), small: one.small, blur: one.blur, frame: one.frame }))
  if (!scanning) return { scenes, scanning: false }
  if (scenes.length) return { scenes, scanning: true }
  // Nothing to show yet: "still looking" only where there is a picture to come. Said of an empty folder too, the first
  // empty page opened kept a painting's room and then jumped up over it.
  toldLooking = true
  const coming = (await finding).some(([, folder]) => folders.includes(folder))
  return { scenes, scanning: coming && !!scanning }
}

/** Your own pictures' framings, asked once a session. */
const framed = new Map<string, Promise<Framing | null>>()

export function registerScenery(): void {
  ipcMain.handle('haligtree:scenery', (_event, folders: unknown, use: unknown) =>
    // Whole folders only, named from the top of the disk: nothing relative to wherever the app runs.
    // Haligtree's paintings are always the pack where it is written now, so every one shipped is there.
    list([...new Set(Array.isArray(folders) ? folders.filter((one): one is string => typeof one === 'string' && isAbsolute(one)).map((one) => (isPack(one) ? packFolder() : one)) : [])], use === 'covers' ? 'covers' : 'scenery'))
  // One of your own pictures framed as the scenery is (Vision's faces and subject), so the digest's crops never cut
  // through a face (the owner, 2 Dec: "i thought you could focus on image faces"). Asked once per picture a session.
  ipcMain.handle('haligtree:picture:frame', (_event, src: unknown) => {
    const name = typeof src === 'string' ? /^haligtree:\/\/assets\/([a-f0-9]{64}\.[a-z0-9]+)(?:\?.*)?$/i.exec(src)?.[1] : undefined
    if (!name) return null
    const asked = framed.get(name) ?? frameOf(join(assetsDir(), name)).then((one) => one ?? null)
    framed.set(name, asked)
    return asked
  })
  ipcMain.handle('haligtree:scenery:folder', async () => {
    const { filePaths } = await dialog.showOpenDialog({ title: 'Choose a folder of pictures', buttonLabel: 'Use this folder', properties: ['openDirectory'] })
    return filePaths[0] ?? null
  })
}
