import { open } from 'node:fs/promises'
import { join } from 'node:path'
import { ipcMain } from 'electron'
import { database } from './captures'
import { dayjs } from './dates'
import { allMedia } from './media'
import { assetsDir } from './pictures'
import { labelsOf } from './picture-sight'
import { pictures as words, readPicture, readSoon } from './picture-words'
import { SHOT_WITHIN, isShot } from './webp-encode'

/**
 * What you saw: the photographs and paintings of your own in a span's notes, for the digest (wrap-story.tsx). Never a
 * screenshot, which can be private and is no picture of the month, nor a page of words, nor a website's own picture.
 *
 * A screenshot is told by the mark macOS (and an iPhone) writes inside each one it takes, never guessed at where it is
 * there (the owner, 22 Dec: "how do you decide that its a screenshot"). The rest is what the Mac's Vision calls a
 * picture (picture-sight.ts) and whether it read any words in it (picture-words.ts): a logo or a title card is a word
 * or two on a plain ground, and a photograph or a painting carries none.
 */
export type OwnPicture = { src: string; type: string; id: string; title: string; /** When its note was made. */ at: string }

/** What Vision calls a picture of words, a page or a screen. */
const WORDY = new Set(['document', 'screenshot', 'text', 'receipt', 'chart', 'diagram', 'table', 'spreadsheet', 'printed_page', 'handwriting', 'paper', 'letter', 'invoice', 'menu', 'whiteboard', 'blackboard', 'computer', 'monitor', 'screen', 'display', 'website', 'map', 'calendar', 'book', 'magazine', 'poster', 'sign', 'card', 'qr_code', 'barcode', 'logo', 'icon', 'symbol', 'emblem', 'trademark', 'brand', 'graphics', 'font', 'typography', 'web_page'])
/** Read together, each a program of its own on the Mac: fewer while a digest is made ahead, with nobody waiting on it. */
const AT_ONCE = 4
const UNHURRIED = 2
/** A digest opened before it was made ahead: enough for its pile, or this many read, and it waits for no more. */
const PILE = 7
const MOST_READ = 12

const SHOTS = 'create table if not exists picture_shots (name text primary key)'
/** Kept as a screenshot whose own mark is not in the stored copy (a WebP carries none), or that Haligtree took itself. */
export function keepShot(name: string): void {
  database().exec(SHOTS)
  database().prepare('insert or ignore into picture_shots (name) values (?)').run(name)
}
/** What each stored file said of itself: its name is its bytes, so it never goes stale. */
const marked = new Map<string, boolean>()
async function markOf(name: string): Promise<boolean> {
  const file = await open(join(assetsDir(), name), 'r').catch(() => null)
  if (!file) return false
  try {
    const head = new Uint8Array(SHOT_WITHIN)
    const { bytesRead } = await file.read(head, 0, SHOT_WITHIN, 0)
    return isShot(head.subarray(0, bytesRead))
  } finally {
    await file.close()
  }
}

const nameOf = (one: { src: string }): string => one.src.slice(one.src.lastIndexOf('/') + 1)
const anyWord = (text: string): boolean => /[\p{L}\d]/u.test(text)

/**
 * The span's own pictures, oldest first, and how many (`left`) the Mac has still to look at. `whole`: every one is read
 * first, for a digest being made before it is said to be ready; else it answers with what is known, reading only until
 * the pile is full, and the rest are read in the background.
 */
async function ownPictures(from: string, to: string, whole: boolean): Promise<{ pictures: OwnPicture[]; left: number }> {
  const db = database()
  db.exec(SHOTS)
  const kept = new Set((db.prepare('select name from picture_shots').all() as { name: string }[]).map((row) => row.name))
  const day = (at: string): string => (at.length === 10 ? at : dayjs(at).format('YYYY-MM-DD'))
  const inSpan = allMedia().filter((one) => one.kind === 'picture' && one.uses.length && !one.deck && !one.gone && !one.private && day(one.at) >= from && day(one.at) <= to).reverse()
  // A link's picture is its website's preview or logo, never one of yours (the 3 Dec run: a reel of site logos).
  const web = db.prepare("select 1 from captures where id = ? and kind in ('link', 'web')")
  const asked = inSpan.filter((one) => !(one.type === 'capture' && web.get(one.id)))
  await Promise.all(asked.map(nameOf).filter((name) => !kept.has(name) && !marked.has(name)).map(async (name) => marked.set(name, await markOf(name))))
  const maybe = asked.filter((one) => !kept.has(nameOf(one)) && !marked.get(nameOf(one)) && !labelsOf(nameOf(one)).some((label) => WORDY.has(label.toLowerCase())))
  const known = words.known()
  const own = new Set(maybe.filter((one) => known.has(nameOf(one)) && !anyWord(known.get(nameOf(one))!)))
  const unread = maybe.filter((one) => !known.has(nameOf(one)))
  let left = unread.length
  const each = whole ? UNHURRIED : AT_ONCE
  let unanswered = 0
  for (let at = 0; at < unread.length && (whole || (own.size < PILE && at < MOST_READ)); at += each) {
    const some = unread.slice(at, at + each)
    const read = await Promise.all(some.map((one) => readPicture(nameOf(one))))
    read.forEach((text, n) => text !== null && (left--, !anyWord(text) && own.add(some[n])))
    // None of the last few could be read: the Mac's Vision is busy or stuck, and each more would be a minute's wait for nothing.
    unanswered = read.every((text) => text === null) ? unanswered + read.length : 0
    if (unanswered >= AT_ONCE) break
  }
  if (left) readSoon(unread.map(nameOf))
  return {
    pictures: maybe.filter((one) => own.has(one)).map(({ src, type, id, title, at }) => ({ src, type, id, title, at })),
    // Vision is the Mac's: elsewhere nothing is looking at them.
    left: process.platform === 'darwin' ? left : 0
  }
}

export function registerOwnPictures(): void {
  ipcMain.handle('haligtree:pictures:own', (_event, from: unknown, to: unknown, whole: unknown) => ownPictures(String(from), String(to), whole === true))
}
