import { useSyncExternalStore } from 'react'
import { stopReading, textOf, voiceFor } from './read-aloud'

/**
 * “Read it to me” for a whole book or article: from where you are, on and on, page after page, in the Mac's best
 * installed voice (free, on this Mac). A part at a time (a few sentences, about a paragraph), each word lit as it is
 * said and kept in view; pause, a part back or on, and the speed. Where it stopped is kept per book, so the next
 * “Read to me” goes on from there. The player is components/pdf/read-player.tsx.
 * Under test (window.api.quiet) nothing is heard: each part's words are lit in turn as if said.
 */

/** What is read: a book's pages or an article's paragraphs, each found (and drawn, for a PDF page) when it is reached. */
export type ReadSource = {
  /** Where it stopped is kept under this: the book's or the page's own address. */
  id: string
  /** How many units: a PDF's pages, an article's paragraphs. */
  count: number
  /** The unit's element, brought into view and drawn first if it needs to be; null when it has no words. */
  unit: (n: number) => Promise<HTMLElement | null>
  /** "p. 12", "paragraph 4 of 30". */
  label: (n: number) => string
}

export type ReadState = { playing: boolean; paused: boolean; rate: number; where: string; resumed: boolean; basic: boolean }
const IDLE: ReadState = { playing: false, paused: false, rate: 1, where: '', resumed: false, basic: false }
export const RATES = [0.8, 1, 1.25, 1.5, 2] as const

let state: ReadState = IDLE
const listeners = new Set<() => void>()
const tell = (next: Partial<ReadState>): void => {
  state = { ...state, ...next }
  listeners.forEach((one) => one())
}
export const useReadOn = (): ReadState => useSyncExternalStore((listen) => (listeners.add(listen), () => void listeners.delete(listen)), () => state)

const RATE_KEY = 'read-on:rate'
const placeKey = (id: string): string => `read-on:${id}`
const store = {
  get: (key: string): string | null => { try { return localStorage.getItem(key) } catch { return null } },
  set: (key: string, value: string | null): void => { try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value) } catch { /* kept for this window only */ } }
}

/** Where a book was left: its unit and part. */
export function leftAt(id: string): { unit: number; part: number } | null {
  try {
    const at = JSON.parse(store.get(placeKey(id)) ?? 'null')
    return at && Number.isInteger(at.unit) ? { unit: at.unit, part: Number(at.part) || 0 } : null
  } catch {
    return null
  }
}

/** A unit's words cut into parts of a few sentences, about a paragraph, at sentence ends. */
function partsOf(text: string): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = []
  const ends = [...text.matchAll(/[.!?…]["”’)]?\s+/g)].map((one) => one.index! + one[0].length)
  let from = 0
  for (const end of [...ends, text.length]) {
    if (end - from < 240 && end !== text.length) continue
    // A page with no full stops (a table, a list of lines): cut at a space every 500 letters or so, never mid-word.
    while (end - from > 600) {
      const cut = text.lastIndexOf(' ', from + 500)
      const at = cut > from ? cut + 1 : from + 500
      out.push({ from, to: at })
      from = at
    }
    if (text.slice(from, end).trim()) out.push({ from, to: end })
    from = end
  }
  return out
}

let reading: { source: ReadSource; unit: number; part: number; run: number; el: HTMLElement | null; page: ReturnType<typeof textOf> | null; parts: { from: number; to: number }[]; timer?: ReturnType<typeof setInterval>; /** The book's language, found from its first words (main's Natural Language), and the voice for it. */ language?: string; voice?: SpeechSynthesisVoice } | null = null

/** The word being said, lit, and kept in view: the page follows the voice. */
function light(index: number, length: number): void {
  const page = reading?.page
  if (!page || typeof CSS === 'undefined' || !CSS.highlights) return
  const part = [...page.at].reverse().find((one) => one.from <= index)
  if (!part) return
  const start = index - part.from
  if (start < 0 || start >= part.node.data.length) return
  const range = document.createRange()
  range.setStart(part.node, start)
  range.setEnd(part.node, Math.min(part.node.data.length, start + Math.max(1, length)))
  CSS.highlights.set('read-aloud', new Highlight(range))
  const box = range.getBoundingClientRect()
  if (box.top < 80 || box.bottom > window.innerHeight - 120) part.node.parentElement?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

/** Start reading `source`: from `from` (a unit, as "Read from here" asks), else where it was left, else `start`. */
export async function readOn(source: ReadSource, start = 0, from?: number): Promise<void> {
  stopReading()
  stopReadOn()
  const left = from === undefined ? leftAt(source.id) : null
  const rate = Number(store.get(RATE_KEY)) || 1
  reading = { source, unit: from ?? left?.unit ?? start, part: from === undefined ? left?.part ?? 0 : 0, run: 0, el: null, page: null, parts: [] }
  tell({ playing: true, paused: false, rate, resumed: !!left && from === undefined, basic: false, where: source.label(reading.unit) })
  document.addEventListener('keydown', onKey, true)
  window.addEventListener('pagehide', stopReadOn)
  await play()
}

// "Read it to me" on something else stops this.
if (typeof window !== 'undefined') window.addEventListener('haligtree:read-start', () => stopReadOn())

const onKey = (event: KeyboardEvent): void => {
  if (event.key !== 'Escape' || !reading) return
  event.preventDefault()
  event.stopPropagation()
  stopReadOn()
}

/** Say the part the reader is on, then on to the next; a unit with no words is passed over. */
async function play(): Promise<void> {
  const now = reading
  if (!now) return
  const run = ++now.run
  while (now.unit < now.source.count) {
    if (!now.el || !now.el.isConnected) {
      now.el = await now.source.unit(now.unit)
      if (reading !== now || now.run !== run) return
      now.page = now.el ? textOf(now.el) : null
      now.parts = now.page ? partsOf(now.page.text) : []
    }
    if (now.part < now.parts.length) break
    now.unit++
    now.part = 0
    now.el = null
  }
  if (now.unit >= now.source.count) {
    store.set(placeKey(now.source.id), null)
    return stopReadOn()
  }
  store.set(placeKey(now.source.id), JSON.stringify({ unit: now.unit, part: now.part }))
  tell({ where: now.source.label(now.unit) })
  const { from, to } = now.parts[now.part]
  const words = now.page!.text.slice(from, to)
  // Its language once, from the first words read, as "Read it to me" finds a note's: the best voice for it, and
  // whether that is only a basic one (the player then says where the free Premium voices are).
  if (!now.language) {
    now.language = await window.api.haligtree<string>('language', now.page!.text.slice(0, 2000)).catch(() => 'en') || 'en'
    if (reading !== now || now.run !== run) return
    now.voice = voiceFor(now.language.split('-')[0])
    tell({ basic: !!now.voice && !/premium|enhanced/i.test(now.voice.name) })
  }
  const next = (): void => {
    if (reading !== now || now.run !== run || state.paused) return
    now.part++
    void play()
  }
  if (window.api.quiet) {
    const marks = [...words.matchAll(/\S+/g)]
    let i = 0
    clearInterval(now.timer)
    now.timer = setInterval(() => (i < marks.length ? light(from + marks[i].index!, marks[i++][0].length) : (clearInterval(now.timer), next())), 40)
    return
  }
  const said = new SpeechSynthesisUtterance(words)
  said.rate = state.rate
  said.lang = now.language
  if (now.voice) said.voice = now.voice
  said.onboundary = (event) => event.name === 'word' && reading === now && now.run === run && light(from + event.charIndex, event.charLength || (words.slice(event.charIndex).match(/^\S+/)?.[0].length ?? 1))
  said.onend = next
  speechSynthesis.cancel()
  speechSynthesis.speak(said)
}

/** Pause or go on, from the start of the part it was in. */
export function pauseReadOn(): void {
  if (!reading) return
  const paused = !state.paused
  tell({ paused })
  reading.run++
  clearInterval(reading.timer)
  speechSynthesis.cancel()
  if (!paused) void play()
}

/** A part back or on (about a paragraph); at a unit's edge, into the one before or after. */
export function skipReadOn(by: 1 | -1): void {
  const now = reading
  if (!now) return
  now.part += by
  if (now.part < 0) {
    now.unit = Math.max(0, now.unit - 1)
    now.el = null
    // The last part of the unit before: read from its words once it is found.
    now.part = Number.MAX_SAFE_INTEGER
    void now.source.unit(now.unit).then((el) => {
      if (reading !== now) return
      now.el = el
      now.page = el ? textOf(el) : null
      now.parts = now.page ? partsOf(now.page.text) : []
      now.part = Math.max(0, now.parts.length - 1)
      if (!state.paused) void play()
    })
    return
  }
  if (!state.paused) void play()
  else store.set(placeKey(now.source.id), JSON.stringify({ unit: now.unit, part: now.part }))
}

export function rateReadOn(rate: number): void {
  store.set(RATE_KEY, String(rate))
  tell({ rate })
  if (reading && !state.paused) void play()
}

/** Stopped: the voice and the light go; where it was is kept for next time. */
export function stopReadOn(): void {
  const now = reading
  reading = null
  document.removeEventListener('keydown', onKey, true)
  window.removeEventListener('pagehide', stopReadOn)
  if (now) {
    now.run++
    clearInterval(now.timer)
    speechSynthesis.cancel()
  }
  if (typeof CSS !== 'undefined' && CSS.highlights) CSS.highlights.delete('read-aloud')
  if (state.playing) tell({ ...IDLE, rate: state.rate })
}
