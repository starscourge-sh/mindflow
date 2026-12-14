import { AnimatePresence, motion } from 'motion/react'
import Grainient from '@/components/ui/grainient-rb'
import Silk from '@/components/ui/silk'
import Ferrofluid from '@/components/ui/ferrofluid-rb'
import Iridescence from '@/components/ui/iridescence-rb'
import LineWaves from '@/components/ui/line-waves-rb'
import { useStill } from '@/lib/motion'
import { useSurface } from '@/lib/use-alive'
import { PAGES } from './wrap-look'

/**
 * The light behind Wrapped's card, one React Bits background per span (components/ui, each copied as published, with
 * its licence notice), so a week, a month and a year each have their own and keep it from page to page and opening to
 * opening (the owner, 26 Nov):
 * - a week: Gradient Blinds, a soft light through blinds that follows the pointer, in warm paper colours from the
 *   book's cloth, laid faintly over the dimmed window.
 * - a month: Grainient, as React Bits shows it: its own settings, at full strength, its palette turned to the book's
 *   hue (the same lightness and saturation ramp), edge to edge.
 * - a year: Silk, slow folds of silk with a sheen, in the book's cloth, laid faintly over the dimmed window.
 * The title page and the last page wear the span's own; every other page its own kind's, from eight more React Bits
 * backgrounds (work list 151, each copied as published with its licence notice), so the run stays interesting and the
 * light says what the page is about: the lines you kept as glyphs drifting in the dark, where they came from as beams
 * of a reading lamp, your themes and words as iron filings answering the pointer, your pictures as a mosaic of prints,
 * the journal as dust in the light, what went well as lines of light that swell
 * and settle (Line Waves, the twelfth the owner linked), focus and plans as ferrofluid. Every one is tinted in the
 * book's own cloth (SPAN_INK: the series object's ink and the book on the last page; work list 131's eighth point) and
 * laid at three quarters, so the frosted window still shows through.
 * Only one is drawn at a time; the page's colour changes (a fade) only once a turned page has come to rest
 * (wrap-story.tsx), and each draws nothing while the window is hidden. With Reduce motion or the app's Motion off they
 * hold still.
 */

type Rgb = [number, number, number]
const rgbOf = (hex: string): Rgb => {
  const n = parseInt(hex.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const hexOf = (c: Rgb): string => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`
const mix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const BROWN: Rgb = [58, 40, 28]
const CREAM: Rgb = [247, 236, 214]

type Look = 'grain' | 'silk' | 'iris' | 'ferro' | 'waves'
/**
 * The one background each span is lit by. No blinds, hatching or tiles any more (the 3 Dec critique: the week's blinds
 * and the magnet lines' hatching "read as a building site or a window blind", the mosaic's tiles "as a bathroom
 * wall"): the week is dust turning in lamplight (Particles), the month the published Grainient, the year Silk.
 */
export const LOOK_OF = { week: 'grain', month: 'grain', year: 'silk' } as const satisfies Record<string, Look>
/**
 * Each chapter's own light, so it changes only where the story does and a reader can see why (the 3 Dec critique:
 * "the backdrops change per page ... with no reason a reader can see"): four chapters, not eleven lights.
 * - Who and what you read: Iridescence (Beams was cut, the owner, 14 Dec: "get rid of teh beams background on digest").
 * - The journal and the days (journal, learned, well, habits, days): Silk.
 * - Your time (hours, focus, sites kept off, plans, your goals): Line Waves (a starry Galaxy sky was cut, the
 *   owner, 13 Dec: "remove the starry animated react bits background, does not fit in").
 * - What you kept (lines, margins, your words, themes, tag, words, pictures): Ferrofluid (Neon Glyphs was cut, the
 *   owner, 14 Dec: "get rid of this background").
 * Every chapter wears a different one of the backgrounds the owner gave, never the span's own again (14 Dec: "i gave
 * you quite a lot but im unusually seeing the same ones"): a cut one is replaced by another of theirs, not by Grainient.
 * The title page and the last page wear the span's own.
 */
export const KIND_LOOK: Record<string, Look> = {
  lines: 'ferro', thought: 'ferro', idea: 'ferro', back: 'ferro', curious: 'ferro', own: 'ferro', themes: 'ferro', tag: 'ferro', words: 'ferro', pictures: 'ferro',
  reading: 'iris', met: 'iris',
  journal: 'silk', known: 'silk', learned: 'silk', well: 'silk', habits: 'silk', days: 'silk', moods: 'silk', about: 'silk',
  hours: 'waves', focus: 'waves', sites: 'waves', plan: 'waves', goals: 'waves'
}

/** React Bits' own Grainient palette (grainient-rb.tsx DEFAULT_COLORS), its key colour the fourth. */
const GRAIN = ['#120f17', '#2a0f0a', '#9a3412', '#f97316', '#fed7aa']
const hslOf = ([r, g, b]: Rgb): [number, number, number] => {
  const [R, G, B] = [r / 255, g / 255, b / 255]
  const max = Math.max(R, G, B)
  const min = Math.min(R, G, B)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4
  return [h * 60, s, l]
}
const rgbOfHsl = ([h, s, l]: [number, number, number]): Rgb => {
  const k = (n: number): number => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  return [0, 8, 4].map((n) => 255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))) as Rgb
}
/**
 * The published palette turned round the colour wheel so its key colour takes the book's hue, its lightness ramp kept.
 * Always turned, even a little: the month's red book was "near enough" to the orange and kept it (the owner, 3 Dec).
 */
const grainFor = (cloth: string): string[] => {
  const turn = hslOf(rgbOf(cloth))[0] - hslOf(rgbOf(GRAIN[3]))[0]
  return GRAIN.map((one) => {
    const [h, s, l] = hslOf(rgbOf(one))
    return hexOf(rgbOfHsl([(h + turn + 360) % 360, s, l]))
  })
}

export function WrapBackdrop({ period, first, kind, last }: { period: keyof typeof LOOK_OF; /** The title page: the span's own light. */ first: boolean; /** The page at rest, for its own light. */ kind?: string; /** The last page: the span's own light comes back. */ last?: boolean }): React.JSX.Element {
  const calm = useStill()
  const surface = useSurface()
  // With Reduce motion or Motion off, only the span's own, held still: one light that never changes under still pages.
  const look: Look = calm || first || last || !kind ? LOOK_OF[period] : KIND_LOOK[kind] ?? LOOK_OF[period]
  // Every light is in the page's own colours: its red (the date, the drop cap, the margin's rule) over its brown ink,
  // lit with its cream, so the room and the paper read as one set (the owner, 14 Dec: "make the backgrounds better
  // match the page colors"; on 3 Dec they were the book's cloth, the week's blue under cream paper and red ink).
  const tint: string = PAGES[surface].red
  const w = rgbOf(tint)
  const bright = hexOf(mix(w, CREAM, 0.45))
  const own = look === 'grain' || look === 'silk'
  return (
    <div aria-hidden data-wrap-backdrop={look} className="pointer-events-none absolute inset-0">
      <AnimatePresence initial={false}>
        {/* Edge to edge and whole, as React Bits draws them, on a dark ground in the book's cloth: at three quarters the
            window showed through and the backgrounds read as see-through (the owner, 14 Dec). */}
        <motion.div key={`${look}:${tint}`} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease: 'easeInOut' }}
          style={own ? undefined : { background: hexOf(mix([14, 11, 9], w, 0.14)) }}>
          {look === 'grain'
            // React Bits' own settings; only the click's swirl is off (a click on the dim closes Wrapped) and its
            // opening flourish, which would play again at every page.
            ? <Grainient colors={grainFor(tint)} speed={calm ? 0 : 1} clickSwirl={false} intro={false} />
            : look === 'silk'
              ? <Silk color={hexOf(mix(BROWN, w, 0.55))} sheenColor={hexOf(CREAM)} speed={calm ? 0 : 3} noiseIntensity={1.4} sheen={0.4} glow={0.25} clickRipple={false} intro={false} paused={calm} dpr={1} />
                : look === 'iris'
                    // React Bits' own settings; its colour (a multiplier on its own rainbow) the page's red deepened toward its
                    // brown, where the red alone lit it pink around a dark page (the owner, 14 Dec: "premium?"). Swirls off.
                    ? <Iridescence color={hexOf(mix(BROWN, w, 0.6))} saturation={0.4} speed={calm ? 0 : 1} mouseReact={false} clickSwirl={false} paused={calm} resolution={0.5} />
                    : look === 'waves'
                              ? <LineWaves color1={bright} color2={hexOf(w)} color3={hexOf(CREAM)} speed={0.18} lineCount={56} glow={0.45} brightness={0.8} enableMouseInteraction={false} clickRipple={false} intro={false} maxDevicePixelRatio={1} />
                              : // Its highlights in the page's light tones (React Bits' own are three whites at full brightness): given the
                                // page's dark browns, it shaded almost nothing and the Kept chapter's room read black.
                                <Ferrofluid colors={[bright, hexOf(CREAM), hexOf(mix(w, CREAM, 0.2))]} speed={0.3} clickPulse={false} intro={false} dpr={1} />}
        </motion.div>
      </AnimatePresence>
      {/* Which background this is, by React Bits' own name, so the owner can name the ones to cut (13 Dec: "show a label
          from now on, so i can tell you"). For the audit: take out with it. It sits in the band above the page (the page is
          28px down at every size, main.css .wrap-card), never on the page's corner: at top-3 with its padding it ran 4px
          onto the paper, and on a small window, where the page filled the slider, over the page's spine (13 Dec frames). */}
      <span data-wrap-backdrop-name className="absolute top-[7px] left-4 rounded-full bg-neutral-900 px-2 font-mono text-[11px] leading-[14px] text-neutral-200">Background: {BACKDROP_NAME[look]}</span>
    </div>
  )
}

/** React Bits' own names for the digest's backgrounds, for the label above. */
const BACKDROP_NAME: Record<Look, string> = { grain: 'Grainient', silk: 'Silk', iris: 'Iridescence', ferro: 'Ferrofluid', waves: 'Line Waves' }
