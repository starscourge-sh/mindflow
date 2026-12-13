import { useEffect, useMemo, useState } from 'react'
import { HUES, type Hue } from '@/lib/books'
import { spineOf } from '@/lib/spine-of'
import { clothOf } from '../book-box'

/**
 * A book's colour on the Books page: the one kept for its cover (read in the background), else its cover's as soon as it
 * is read, else a cloth of the theme's own chosen by its title, so the same book is always the same colour on its spine
 * and its made cover. Also the words a spine carries: the short title and the surname.
 */

/** A spine's colours, all steps of one: `--spine` is the body, the rest are read from it in CSS (relative colours). */
export type Tone = { body: string; pale: boolean }

const hashOf = (text: string): number => {
  let h = 0
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h
}
/** The cloths a pale spine can be (books-box CLOTH: pink, orange, yellow and gray are the light ones). */
export const PALE_HUES = new Set<Hue>(['pink', 'orange', 'yellow', 'gray'])
/** No cover: a cloth of the theme's own, one per title, always the same. */
/** The one cloth a title wears, on its spine and on its drawn cover alike. */
export const plainHue = (title: string): Hue => HUES[hashOf(title) % HUES.length]
export const plainTone = (title: string): Tone => {
  const hue = plainHue(title)
  return { body: clothOf(hue), pale: PALE_HUES.has(hue) }
}

// --- the cover's main colour -------------------------------------------------------------------------------------

/** sRGB (0 to 255) to OKLCH, so a colour can be set to the lightness the spine needs and keep its hue. */
function oklchOf(r: number, g: number, b: number): [number, number, number] {
  const lin = (v: number): number => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  const [lr, lg, lb] = [lin(r), lin(g), lin(b)]
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [L, Math.hypot(A, B), (Math.atan2(B, A) * 180) / Math.PI + (Math.atan2(B, A) < 0 ? 360 : 0)]
}

/** A cover's main colour ("#rrggbb", main/reading-words.ts `spineColour`) set to the deep or pale cloth the type on it needs. */
const toneOfColour = (hex: string): Tone => {
  const n = parseInt(hex.slice(1), 16)
  const [l, c, h] = oklchOf(n >> 16, (n >> 8) & 255, n & 255)
  const pale = l >= 0.6
  return { body: `oklch(${pale ? Math.min(0.88, Math.max(0.78, l)) : Math.min(0.46, Math.max(0.3, l))} ${Math.min(0.13, c)} ${h})`, pale }
}

const tones = new Map<string, Promise<Tone | null>>()
/**
 * The colour of a cover whose colour is not in the book's store yet, read once per cover by the rule the store's colours come
 * from (spine-of.ts). A cover the page may not read back (a canvas refuses one from another origin) gives null and the book
 * wears a plain cloth instead.
 */
export function toneOfCover(url: string): Promise<Tone | null> {
  let one = tones.get(url)
  if (!one) tones.set(url, (one = spineOf(url).then((colour) => (colour ? toneOfColour(colour) : null))))
  return one
}

/**
 * A book's tone: the colour kept for its cover (read once, in the background, by the main process, so a spine is drawn in
 * colour in its first frame), else its cover's as soon as it is read, else its plain cloth (a colour change, not a jump).
 */
export function useSpineTone(title: string, cover: string | null | undefined, spine?: string | null): Tone {
  const kept = useMemo(() => (spine ? toneOfColour(spine) : null), [spine])
  const [read, setRead] = useState<{ url: string; tone: Tone | null } | null>(null)
  useEffect(() => {
    if (!cover || kept) return undefined
    let live = true
    void toneOfCover(cover).then((tone) => live && setRead({ url: cover, tone }))
    return () => void (live = false)
  }, [cover, kept])
  return kept ?? ((cover && read?.url === cover && read.tone) || plainTone(title))
}

/** The marks on a spine, as steps of its body: the pale cloths take a deep ink, the deep ones a pale ink. */
export const inkOf = (pale: boolean): { ink: string; faint: string; edge: string } => ({
  ink: pale ? 'oklch(from var(--spine) 0.27 calc(c * 0.9) h)' : 'oklch(from var(--spine) 0.93 calc(c * 0.45) h)',
  faint: pale ? 'oklch(from var(--spine) 0.27 calc(c * 0.9) h / 0.55)' : 'oklch(from var(--spine) 0.93 calc(c * 0.45) h / 0.5)',
  edge: pale ? 'oklch(from var(--spine) calc(l - 0.12) c h)' : 'oklch(from var(--spine) calc(l - 0.1) c h)'
})

/** A title as a spine carries it: the part before a colon or semicolon ("Frankenstein; or, The Modern Prometheus"). */
export const shortTitle = (title: string): string => title.split(/\s*[:;]\s+/)[0] || title
/** An author as a spine carries it: the surname. */
export const surname = (author: string): string => author.replace(/,.*$/, '').trim().split(/\s+/).slice(-1)[0] ?? ''
