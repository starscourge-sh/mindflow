import haywain from '@/assets/scenery/hay-wain.webp'
import wanderer from '@/assets/scenery/wanderer.webp'
import temeraire from '@/assets/scenery/fighting-temeraire.webp'
import moonrise from '@/assets/scenery/moonrise-over-the-sea.webp'
import salisbury from '@/assets/scenery/salisbury-cathedral.webp'
import wivenhoe from '@/assets/scenery/wivenhoe-park.webp'
import dido from '@/assets/scenery/dido-building-carthage.webp'
import twilight from '@/assets/scenery/twilight-wilderness.webp'

/**
 * Every colour and picture Wrapped's book is made of, in one place, so no part of it carries a colour of its own: the
 * paper and its ink, the one wash each spread is painted with, the ribbon, the desk the book lies on (light and dark),
 * and the public-domain paintings its cover and plate are cut from.
 */

/** Cream laid paper and iron-gall ink: the same in a light and a dark room, as a real page is. */
export const PAPER = { page: '#f4eee1', edge: '#e6dcc6', ink: '#2b2622', quiet: '#6a6158', rule: '#b9ad97', red: '#9c3a2a' } as const

/** The desk the book lies on: pale stone in a light room, deep velvet in a dark one. */
export const DESK = {
  light: { ground: 'radial-gradient(ellipse 80% 70% at 50% 42%, #efebe4, #dcd6cc 70%, #cfc8bc)', ink: '#3a342e', quiet: '#6f675d' },
  dark: { ground: 'radial-gradient(ellipse 75% 65% at 50% 40%, #2a1a1d, #150d0f 68%, #0a0607)', ink: '#efe7da', quiet: '#b3a899' }
} as const

/** One wash per spread, watercolour over ink, each fitted to what its drawing shows: a flame is ochre, a sprig sap green. */
export const WASH = { ochre: '#e0a24e', madder: '#c2573f', sap: '#86a06a', indigo: '#5f84ab', rose: '#c98390', sienna: '#b9744a' } as const

/** The silk ribbon sewn into the spine: the one thing that is there on every spread. */
export const RIBBON = { silk: '#8e1f24', sheen: '#c0444a', shade: '#5a1015' } as const

/** Public-domain paintings, long out of copyright, cut like a cloth cover's inset and the plate inside. */
export const PAINTINGS = [
  { src: haywain, name: 'The Hay Wain', by: 'John Constable', year: '1821', at: '40% 60%' },
  { src: wanderer, name: 'Wanderer above the Sea of Fog', by: 'Caspar David Friedrich', year: 'c. 1818', at: '50% 30%' },
  { src: temeraire, name: 'The Fighting Temeraire', by: 'J. M. W. Turner', year: '1839', at: '55% 50%' },
  { src: moonrise, name: 'Moonrise over the Sea', by: 'Caspar David Friedrich', year: '1822', at: '50% 50%' },
  { src: salisbury, name: 'Salisbury Cathedral from the Meadows', by: 'John Constable', year: '1831', at: '50% 45%' },
  { src: wivenhoe, name: 'Wivenhoe Park, Essex', by: 'John Constable', year: '1816', at: '50% 50%' },
  { src: dido, name: 'Dido building Carthage', by: 'J. M. W. Turner', year: '1815', at: '55% 45%' },
  { src: twilight, name: 'Twilight in the Wilderness', by: 'Frederic Edwin Church', year: '1860', at: '50% 55%' }
] as const
export type Painting = (typeof PAINTINGS)[number]

/** A small seeded random, so one seed always lays out the same book. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const pick = <T,>(rand: () => number, list: readonly T[]): T => list[Math.floor(rand() * list.length) % list.length]

const KEY = 'haligtree.wrapSeed'
/** A seed for this open, never the last one's, so the next open wears another painting. */
export function nextSeed(): number {
  const last = Number(localStorage.getItem(KEY) || 0)
  let seed = Math.floor(Math.random() * 2 ** 31)
  if (seed % PAINTINGS.length === last % PAINTINGS.length) seed += 1
  localStorage.setItem(KEY, String(seed))
  return seed
}

/** The book's three faces: a text serif, a display serif for titles, and the pen's hand for anything copied out. */
export const TYPE = {
  serif: "'Fraunces Variable', Georgia, serif",
  display: "'Instrument Serif', 'Fraunces Variable', Georgia, serif",
  hand: "'Haligtree Signature', 'Fraunces Variable', Georgia, serif"
} as const
