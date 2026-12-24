import { useSyncExternalStore } from 'react'

import { surfaceNow } from './use-alive'

/**
 * The colours of the theme worn now, as numbers, for what is drawn on a canvas (the week by the hour, the rings): a canvas knows
 * no CSS variables, and theirs change with the theme, a finish and an imported theme. Read again when any of those does.
 */
export type Rgb = [number, number, number]
export type Worn = { light: boolean; ink: Rgb; soft: Rgb; page: Rgb; card: Rgb; /** The theme's own colours, its accent first, none looking like another. */ hues: Rgb[] }

export const mix = (a: Rgb, b: Rgb, k: number): Rgb => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k) as Rgb
export const css = (c: Rgb, alpha = 1): string => `rgb(${c.map(Math.round).join(' ')} / ${alpha})`
const apart = (a: Rgb, b: Rgb): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/** From nothing to the most in one colour: the floor a shade off the card, a deep of the colour, the colour itself (the week's columns and its key). */
export function ramp(high: Rgb, { light, ink, card }: Worn): { floor: Rgb; hue: (share: number) => Rgb } {
  const floor = mix(mix(card, ink, light ? 0.1 : 0.055), high, light ? 0.05 : 0.07)
  const deep = light ? mix(floor, high, 0.5) : mix(mix(high, card, 0.3), [0, 0, 0], 0.38)
  return { floor, hue: (s) => (s <= 0 ? floor : s < 0.55 ? mix(mix(floor, deep, 0.3), deep, s / 0.55) : mix(deep, high, (s - 0.55) / 0.45)) }
}

/** The accent, then the colours text is set in: one too near another already taken is passed over (Paper's yellow is its accent). */
const HUES = ['var(--mf-theme-accent, var(--primary))', ...['orange', 'yellow', 'purple', 'pink', 'green', 'blue', 'red'].map((name) => `var(--tt-color-text-${name})`)]
const NEAR = 42

/** Reads CSS colours, variables and all, as numbers: `of` each, then `done`. */
export function swatch(): { of: (value: string) => Rgb; done: () => void } {
  const bit = document.createElement('span')
  bit.hidden = true
  document.body.append(bit)
  const pen = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!
  return {
    of: (value) => {
      bit.style.color = value
      pen.clearRect(0, 0, 1, 1)
      pen.fillStyle = getComputedStyle(bit).color
      pen.fillRect(0, 0, 1, 1)
      return [...pen.getImageData(0, 0, 1, 1).data.slice(0, 3)] as Rgb
    },
    done: () => bit.remove()
  }
}

function read(): Worn {
  const light = surfaceNow() === 'light'
  const { of, done } = swatch()
  const hues: Rgb[] = []
  for (const one of HUES.map(of)) if (!hues.some((had) => apart(had, one) < NEAR)) hues.push(one)
  const page = of('var(--background)')
  // An island is a quarter of the accent grey over the page (ISLAND's bg-accent/25).
  const worn = { light, ink: of('var(--foreground)'), soft: of('var(--muted-foreground)'), page, card: mix(page, of('var(--accent)'), 0.25), hues }
  done()
  return worn
}

/** Read once for the whole window, and again when the theme changes, for as long as anything drawn wears it: a folding postcard is sixteen pieces of paper, each with its stamp. */
let now: Worn | null = null
const told = new Set<() => void>()
const again = (): void => {
  const next = read()
  if (JSON.stringify(next) === JSON.stringify(now)) return
  now = next
  for (const one of told) one()
}
let watch: MutationObserver | null = null
const wear = (tell: () => void): (() => void) => {
  if (!watch) {
    watch = new MutationObserver(again)
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-light', 'data-style', 'data-paper', 'style'] })
    again()
  }
  told.add(tell)
  return () => {
    told.delete(tell)
    if (told.size) return
    watch?.disconnect()
    watch = now = null
  }
}
const wornNow = (): Worn => (now ??= read())
export const useWorn = (): Worn => useSyncExternalStore(wear, wornNow)

/** So many colours for so many things in one chart: the accent, the next one, then each the one least like those taken. */
export const inks = ({ hues }: Worn, many: number): Rgb[] => {
  const out = hues.slice(0, 2)
  const far = (c: Rgb): number => Math.min(...out.map((had) => apart(c, had)))
  while (out.length < many) out.push(out.length < hues.length ? hues.reduce((best, one) => (far(one) > far(best) ? one : best)) : out[out.length % hues.length])
  return out.slice(0, many)
}

/**
 * What the app's own printed things wear (the postcard to yourself, its stamp): the theme's paper, its ink and its two
 * colours, the warmest and the coolest it has, so a card belongs to the theme it is written in. A ticket does not: it is cream
 * in every theme. In a dark theme the paper stands a shade off the page and is printed light on dark.
 */
export type Printed = {
  dark: boolean; ink: string
  /** The card: its printed side, the margin round it, and the ink you write in. */
  face: string; rim: string; hand: string
  /** The stamp: its paper, its cut edge, its ink, its two colours, and the five its picture is printed in, dark to light. */
  stamp: { paper: string; under: string; ink: string; one: string; two: string; plate: Rgb[] }
}
const [BLACK, WHITE]: Rgb[] = [[0, 0, 0], [255, 255, 255]]
/** How near to a sunset's orange a colour is, from -1 to 1, by how much colour is in it at all. */
const warmth = ([r, g, b]: Rgb): number => {
  const [x, y] = [r - (g + b) / 2, (Math.sqrt(3) / 2) * (g - b)]
  const far = Math.hypot(x, y)
  return far < 12 ? 0 : Math.cos(Math.atan2(y, x) - 0.6) * Math.min(1, far / 90)
}
const printed = new WeakMap<Worn, Printed>()
const print = (worn: Worn): Printed => {
  const { light, page, ink } = worn
  const accent = worn.hues[0]
  const by = worn.hues.toSorted((a, b) => warmth(b) - warmth(a))
  const [warm, cool] = [by[0], by.at(-1)!]
  const [rim, face, paper, under] = light
    ? [mix(page, WHITE, 0.4), mix(mix(page, ink, 0.09), accent, 0.03), mix(page, WHITE, 0.62), mix(page, ink, 0.28)]
    : [mix(mix(page, ink, 0.25), accent, 0.07), mix(mix(page, ink, 0.13), accent, 0.05), mix(page, BLACK, 0.3), mix(page, BLACK, 0.65)]
  const plate = light
    ? [mix(cool, BLACK, 0.68), mix(cool, BLACK, 0.28), mix(cool, WHITE, 0.38), mix(warm, WHITE, 0.28), mix(warm, WHITE, 0.72)]
    : [mix(cool, BLACK, 0.78), mix(cool, BLACK, 0.45), mix(cool, WHITE, 0.08), mix(warm, WHITE, 0.08), mix(warm, WHITE, 0.6)]
  return {
    dark: !light, ink: css(light ? mix(ink, BLACK, 0.2) : mix(ink, page, 0.06)), face: css(face), rim: css(rim), hand: css(mix(accent, ink, 0.3)),
    stamp: { paper: css(paper), under: css(under), ink: css(light ? mix(ink, BLACK, 0.35) : ink), one: css(warm), two: css(cool), plate }
  }
}
export function usePrinted(): Printed {
  const worn = useWorn()
  if (!printed.has(worn)) printed.set(worn, print(worn))
  return printed.get(worn)!
}
