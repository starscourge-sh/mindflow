import { HUES, type Hue } from '@/lib/books'

/** A book with no cover art wears a cloth of the theme's own, chosen by its title, so the same book is always the same colour. */

const hashOf = (text: string): number => {
  let h = 0
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h
}
/** The pale cloths (books-box CLOTH: pink, orange, yellow and gray are the light ones), which take a deep ink. */
export const PALE_HUES = new Set<Hue>(['pink', 'orange', 'yellow', 'gray'])
/** The one cloth a title wears, on its drawn cover. */
export const plainHue = (title: string): Hue => HUES[hashOf(title) % HUES.length]
