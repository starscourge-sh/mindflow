import { useEffect, useState } from 'react'

import { useSurface } from './use-alive'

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

function read(light: boolean): Worn {
  const { of, done } = swatch()
  const hues: Rgb[] = []
  for (const one of HUES.map(of)) if (!hues.some((had) => apart(had, one) < NEAR)) hues.push(one)
  const page = of('var(--background)')
  // An island is a quarter of the accent grey over the page (ISLAND's bg-accent/25).
  const worn = { light, ink: of('var(--foreground)'), soft: of('var(--muted-foreground)'), page, card: mix(page, of('var(--accent)'), 0.25), hues }
  done()
  return worn
}

export function useWorn(): Worn {
  const surface = useSurface()
  const [worn, setWorn] = useState(() => read(surface === 'light'))
  useEffect(() => {
    const again = (): void => setWorn((was) => {
      const now = read(surface === 'light')
      return JSON.stringify(now) === JSON.stringify(was) ? was : now
    })
    again()
    const watch = new MutationObserver(again)
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-light', 'data-style', 'data-paper', 'style'] })
    return () => watch.disconnect()
  }, [surface])
  return worn
}

/** So many colours for so many things in one chart: the accent, the next one, then each the one least like those taken. */
export const inks = ({ hues }: Worn, many: number): Rgb[] => {
  const out = hues.slice(0, 2)
  const far = (c: Rgb): number => Math.min(...out.map((had) => apart(c, had)))
  while (out.length < many) out.push(out.length < hues.length ? hues.reduce((best, one) => (far(one) > far(best) ? one : best)) : out[out.length % hues.length])
  return out.slice(0, many)
}
