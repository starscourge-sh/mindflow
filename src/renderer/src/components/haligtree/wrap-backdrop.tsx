import { useEffect, useRef, useState } from 'react'
import { animate } from 'motion/react'
import Ferrofluid from '@/components/ui/ferrofluid-rb'
import Grainient from '@/components/ui/grainient-rb'
import Iridescence from '@/components/ui/iridescence-rb'
import LineWaves from '@/components/ui/line-waves-rb'
import Silk from '@/components/ui/silk'
import { lookOf } from '@/lib/digest-track'
import { useStill } from '@/lib/motion'
import { useSurface } from '@/lib/use-alive'
import { PAGES, WASH } from './wrap-look'

/**
 * The light behind a digest's card: Silk from React Bits (components/ui/silk.tsx, copied as published with its licence
 * notice), slow folds with a sheen, the one background every digest wears. Its colour follows the chapter (below), and
 * changes, a fade, only once a turned page has come to rest (wrap-story.tsx); it draws nothing while the window is
 * hidden, and with Reduce motion or the app's Motion off it holds still in the page's red.
 */

type Rgb = [number, number, number]
const rgbOf = (hex: string): Rgb => {
  const n = parseInt(hex.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const hexOf = (c: Rgb): string => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`
const mix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]

/** A colour as the page computes it ("rgb(…)", "rgba(…)", "color(srgb …)"), or null for one too faint to see. */
const parse = (said: string): Rgb | null => {
  const rgb = /^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(said)
  if (rgb) return Number(rgb[4] ?? 1) < 0.5 ? null : [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
  const srgb = /^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?/.exec(said)
  if (srgb) return Number(srgb[4] ?? 1) < 0.5 ? null : [Number(srgb[1]) * 255, Number(srgb[2]) * 255, Number(srgb[3]) * 255]
  return null
}
const saturation = ([r, g, b]: Rgb): number => { const hi = Math.max(r, g, b), lo = Math.min(r, g, b); return hi === 0 ? 0 : (hi - lo) / hi }
/**
 * The page's own colour, read off the page on show (the owner, 17 Dec: "is there a reason the background animation still
 * does not use colors that that match the current page. include the animations backdrop"): of every fill on it, the one
 * with colour in it that covers the most, so a cover's blue stamp panel gives blue and a chapter's ochre wash ochre.
 * A table of one wash per chapter, mostly the paper's brown, gave grey lines round a blue page. Null when the page has
 * no coloured fill, and the chapter's wash stands in.
 */
export function pageColour(page: Element | null | undefined): string | null {
  if (!page) return null
  const covered = new Map<string, { rgb: Rgb; area: number }>()
  for (const one of [page, ...page.querySelectorAll('*')]) {
    const rgb = parse(getComputedStyle(one).backgroundColor)
    if (!rgb || saturation(rgb) < 0.2) continue
    const box = one.getBoundingClientRect()
    const key = rgb.map(Math.round).join(',')
    const was = covered.get(key)
    covered.set(key, { rgb, area: (was?.area ?? 0) + box.width * box.height })
  }
  const most = [...covered.values()].sort((a, b) => b.area - a.area)[0]
  return most ? hexOf(most.rgb) : null
}

/**
 * One animated background for every digest, Silk, its colour changing with the chapter so the light still turns where
 * the story does (the owner, 15 Dec: "lets move to a single animated background for digests, they can still alternative
 * accordingly"). Grainient and Line Waves were the others; three kinds of light read as three apps.
 */
export type Chapter = 'Kept' | 'Read' | 'Days' | 'Time'
/** Each page's chapter, named on the foot's line (wrap-story.tsx): its own, never read back from its background, so a
 *  background cut or shared never renames a chapter (15 Dec: two chapters sharing Silk read "Days, Time, Days, Time"). */
export const CHAPTER: Record<string, Chapter> = {
  lines: 'Kept', thought: 'Kept', idea: 'Kept', back: 'Kept', curious: 'Kept', own: 'Kept', themes: 'Kept', tag: 'Kept', words: 'Kept', pictures: 'Kept',
  reading: 'Read', met: 'Read',
  weeks: 'Days', journal: 'Days', known: 'Days', learned: 'Days', well: 'Days', days: 'Days', moods: 'Days', about: 'Days',
  hours: 'Time', focus: 'Time', sites: 'Time', plan: 'Time', goals: 'Time'
}
/** Each chapter's colour of silk, from the page's own washes; the title page and the last page wear the page's red. */
const CHAPTER_TINT: Record<Chapter, string> = { Kept: WASH.madder, Read: WASH.indigo, Days: WASH.sap, Time: WASH.ochre }

/**
 * A colour on its way to the next one, in the one light that is always there. Each page's colour was a light of its own,
 * laid over the last to fade in: a new drawing surface and its programs made afresh at every turned page, which held the
 * whole window for up to a second just as the page came to rest (23 Dec, a week's third and seventh pages).
 */
function useFaded(to: string): string {
  const [shown, setShown] = useState(to)
  const now = useRef(to)
  useEffect(() => {
    if (now.current === to) return
    const from = rgbOf(now.current), next = rgbOf(to)
    const going = animate(0, 1, { duration: 0.6, ease: 'easeInOut', onUpdate: (k) => setShown((now.current = hexOf(mix(from, next, k)))) })
    return () => going.stop()
  }, [to])
  return shown
}

/**
 * Each digest wears one moving background on every page, and the next issue the next one, as each issue opens on the
 * next piece of music (lib/digest-track.ts): two digests in a row never look alike (the owner, 16 Dec: "does the
 * digest music and digest animated background alternate like i originally asked?", then "yes" to each issue its own).
 * Every one is drawn in the page's own colours.
 */

export function WrapBackdrop({ first, kind, last, span, colour }: { /** The page on show's own colour (`pageColour`), read once it is at rest. */ colour?: string | null; period?: string; /** The digest's span ("month:2026-12"): which background it wears. */ span?: string; /** The title page: the page's own red. */ first: boolean; /** The page at rest, for its chapter's colour. */ kind?: string; /** The last page: the page's red comes back. */ last?: boolean }): React.JSX.Element {
  const calm = useStill()
  const surface = useSurface()
  // With Reduce motion or Motion off, one colour held still under still pages.
  const chapter = calm || first || last || !kind ? null : CHAPTER[kind] ?? null
  // The page's own colour (the owner, 16 Dec: "what if we try a background system where they take the color of the
  // page"): the silk is the page's paper in shadow, its folds its brown and its sheen the page itself, with only a
  // breath of the chapter's wash (or the page's red), so the light still turns with the story. Wash over brown, it
  // read as grey and black steel round a cream page.
  const tint: string = colour ?? (chapter ? CHAPTER_TINT[chapter] : PAGES[surface].red)
  const look = lookOf(span)
  const shown = useFaded(tint)
  return (
    <div aria-hidden data-wrap-backdrop={look} data-wrap-backdrop-tint={chapter ?? 'span'} data-wrap-backdrop-cloth={hexOf(clothOf(tint, surface))} data-wrap-backdrop-colour={colour ?? undefined} className="pointer-events-none absolute inset-0">
      <div data-wrap-light className="absolute inset-0"><Light tint={shown} look={look} calm={calm} /></div>
      {/* Its name, so the owner can tell which it is (13 Dec: "show a label from now on, so i can tell you"). It sits in the
          band above the page, never on the page's corner. */}
      <span data-wrap-backdrop-name className="absolute top-[7px] left-4 rounded-full bg-neutral-900 px-2 font-mono text-[11px] leading-[14px] text-neutral-200">Background: {look}</span>
    </div>
  )
}

/** The page's colour in the shade beside it: its own hue, only darker (mixed toward brown, a green page's light turned
 *  olive), never mostly grey. */
const clothOf = (tint: string, surface: 'light' | 'dark'): ReturnType<typeof mix> => mix(rgbOf(tint), [0, 0, 0], surface === 'light' ? 0.25 : 0.45)

/** One issue's background in one page's colour. */
function Light({ tint, look, calm }: { tint: string; look: ReturnType<typeof lookOf>; calm: boolean }): React.JSX.Element {
  const surface = useSurface()
  const paper = PAGES[surface]
  const cloth = clothOf(tint, surface)
  const sheen = rgbOf(surface === 'light' ? paper.page : paper.quiet)
  const deep = mix(cloth, [0, 0, 0], 0.55)
  const mid = mix(cloth, sheen, 0.45)
  const drawn = look === 'Grainient'
    ? <Grainient colors={[hexOf(mix(deep, [0, 0, 0], 0.5)), hexOf(deep), hexOf(cloth), hexOf(mid), hexOf(sheen)]} speed={calm ? 0 : 1} clickSwirl={false} intro={false} />
    : look === 'Line Waves'
      ? <LineWaves color1={hexOf(sheen)} color2={hexOf(cloth)} color3={hexOf(mid)} speed={calm ? 0 : 0.18} lineCount={56} glow={0.45} brightness={0.8} enableMouseInteraction={false} clickRipple={false} intro={false} maxDevicePixelRatio={1} />
      : look === 'Iridescence'
        ? <Iridescence color={hexOf(cloth)} saturation={0.4} speed={calm ? 0 : 1} mouseReact={false} clickSwirl={false} paused={calm} resolution={0.5} />
        : look === 'Ferrofluid'
          ? <Ferrofluid colors={[hexOf(cloth), hexOf(sheen), hexOf(mid)]} speed={calm ? 0 : 0.3} clickPulse={false} intro={false} dpr={1} />
          : <Silk color={hexOf(cloth)} sheenColor={hexOf(sheen)} speed={calm ? 0 : 3} noiseIntensity={1.4} sheen={0.4} glow={0.25} clickRipple={false} intro={false} paused={calm} dpr={1} />
  // Edge to edge and whole, as React Bits draws it; laid on the page's colour in deep shade, so what the drawing leaves
  // open is the page's too, never the dark room.
  return <div className="absolute inset-0" style={{ background: hexOf(deep) }}>{drawn}</div>
}
