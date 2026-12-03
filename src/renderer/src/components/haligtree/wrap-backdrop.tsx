import { AnimatePresence, motion } from 'motion/react'
import Grainient from '@/components/ui/grainient-rb'
import Silk from '@/components/ui/silk'
import NeonGlyphs from '@/components/ui/neon-glyphs-rb'
import Ferrofluid from '@/components/ui/ferrofluid-rb'
import Particles from '@/components/ui/particles-rb'
import Beams from '@/components/ui/beams-rb'
import Galaxy from '@/components/ui/galaxy-rb'
import LineWaves from '@/components/ui/line-waves-rb'
import { useStill } from '@/lib/motion'
import { SPAN_INK } from '@/lib/share-card'
import { WASH } from './wrap-look'

/**
 * The light behind Wrapped's card, one React Bits background per span (components/ui, each copied as published, with
 * its licence notice), so a week, a month and a year each have their own and keep it from page to page and opening to
 * opening (the owner, 26 Nov):
 * - a week: Gradient Blinds, a soft light through blinds that follows the pointer, in warm paper colours from the
 *   page's own wash, laid faintly over the dimmed window.
 * - a month: Grainient, as React Bits shows it: its own palette and its own settings, at full strength. Each page moves
 *   only its hue (the same lightness and saturation ramp) so its key orange lands on the page's wash; the first page,
 *   and any page whose wash is already orange, wear the published palette as it is,
 *   edge to edge.
 * - a year: Silk, slow folds of silk with a sheen, in the wash, laid faintly over the dimmed window.
 * The title page and the last page wear the span's own; every other page its own kind's, from eight more React Bits
 * backgrounds (work list 151, each copied as published with its licence notice), so the run stays interesting and the
 * light says what the page is about: the lines you kept as glyphs drifting in the dark, where they came from as beams
 * of a reading lamp, your themes and words as iron filings answering the pointer, your pictures as a mosaic of prints,
 * the days and hours as a slow galaxy, the journal as dust in the light, what went well as lines of light that swell
 * and settle (Line Waves, the twelfth the owner linked), focus and plans as ferrofluid. Each is tinted
 * by the page's wash and laid at three quarters, so the frosted window still shows through. The title page's light is
 * the book's own cloth (SPAN_INK: the series object's ink and the book on the last page; work list 131's eighth point).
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

type Look = 'grain' | 'silk' | 'glyphs' | 'beams' | 'galaxy' | 'particles' | 'ferro' | 'waves'
/**
 * The one background each span is lit by. No blinds, hatching or tiles any more (the 3 Dec critique: the week's blinds
 * and the magnet lines' hatching "read as a building site or a window blind", the mosaic's tiles "as a bathroom
 * wall"): the week is dust turning in lamplight (Particles), the month the published Grainient, the year Silk.
 */
export const LOOK_OF = { week: 'particles', month: 'grain', year: 'silk' } as const satisfies Record<string, Look>
/**
 * Each chapter's own light, so it changes only where the story does and a reader can see why (the 3 Dec critique:
 * "the backdrops change per page ... with no reason a reader can see"): four chapters, not eleven lights.
 * - What you kept (lines, margins, your words, themes, tag, words, pictures): Neon Glyphs, letters drifting in the dark.
 * - Who and what you read: Beams, a reading lamp.
 * - The journal and the days (journal, learned, well, habits, days): Particles, dust turning in lamplight (Line Waves
 *   read as diagonal hatching at the card's edge on the 3 Dec run).
 * - Your time (hours, focus, sites kept off, plans): Galaxy, a slow night sky.
 * The title page and the last page wear the span's own.
 */
/** Each chapter's one colour. */
const CHAPTER_WASH = { glyphs: WASH.indigo, beams: WASH.madder, particles: WASH.ochre, galaxy: WASH.indigo } as const
export const KIND_LOOK: Record<string, Look> = {
  lines: 'glyphs', thought: 'glyphs', own: 'glyphs', themes: 'glyphs', tag: 'glyphs', words: 'glyphs', pictures: 'glyphs',
  reading: 'beams', met: 'beams',
  journal: 'particles', learned: 'particles', well: 'particles', habits: 'particles', days: 'particles',
  hours: 'galaxy', focus: 'galaxy', sites: 'galaxy', plan: 'galaxy'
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
/** The published palette turned round the colour wheel so its key colour takes the wash's hue; an orange wash keeps it as is. */
const grainFor = (wash: string | null): string[] => {
  if (!wash) return GRAIN
  const turn = hslOf(rgbOf(wash))[0] - hslOf(rgbOf(GRAIN[3]))[0]
  if (Math.abs(((turn + 540) % 360) - 180) < 20) return GRAIN
  return GRAIN.map((one) => {
    const [h, s, l] = hslOf(rgbOf(one))
    return hexOf(rgbOfHsl([(h + turn + 360) % 360, s, l]))
  })
}

export function WrapBackdrop({ period, wash, first, kind, last }: { period: keyof typeof LOOK_OF; wash: string; /** The title page: it wears the book's cloth (Grainient its published palette). */ first: boolean; /** The page at rest, for its own light. */ kind?: string; /** The last page: the span's own light comes back. */ last?: boolean }): React.JSX.Element {
  const calm = useStill()
  // With Reduce motion or Motion off, only the span's own, held still: one light that never changes under still pages.
  const look: Look = calm || first || last || !kind ? LOOK_OF[period] : KIND_LOOK[kind] ?? LOOK_OF[period]
  // One colour per chapter, so turning within a chapter changes nothing behind the card; the span's own pages keep
  // the page's wash (the month's Grainient turns to it) or the book's cloth on the title page.
  const chapter = (CHAPTER_WASH as Record<string, string | undefined>)[look]
  const tint = first && look !== 'grain' ? SPAN_INK[period] : chapter && !last ? chapter : wash
  const w = rgbOf(tint)
  const deep = hexOf(mix(BROWN, w, 0.35))
  const bright = hexOf(mix(w, CREAM, 0.45))
  const own = look === 'grain' || look === 'silk'
  return (
    <div aria-hidden data-wrap-backdrop={look} className="pointer-events-none absolute inset-0">
      <AnimatePresence initial={false}>
        {/* Edge to edge, as React Bits draws them; the seven page lights on a dark ground in the wash, at three quarters,
            so the frosted window still shows through. */}
        <motion.div key={`${look}:${tint}:${first}`} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: own ? 1 : 0.78 }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease: 'easeInOut' }}
          style={own ? undefined : { background: hexOf(mix([14, 11, 9], w, 0.14)) }}>
          {look === 'grain'
            // React Bits' own settings; only the click's swirl is off (a click on the dim closes Wrapped) and its
            // opening flourish, which would play again at every page.
            ? <Grainient colors={grainFor(first ? null : wash)} speed={calm ? 0 : 1} clickSwirl={false} intro={false} />
            : look === 'silk'
              ? <Silk color={hexOf(mix(BROWN, w, 0.55))} sheenColor={hexOf(CREAM)} speed={calm ? 0 : 3} noiseIntensity={1.4} sheen={0.4} glow={0.25} clickRipple={false} intro={false} paused={calm} dpr={1} />
                : look === 'glyphs'
                  ? <NeonGlyphs colors={[deep, hexOf(w), bright]} speed={0.08} density={0.07} glow={0.5} flicker={0.2} scramble={0.3} brightness={0.75} aberration={0.25} burstOnClick={false} intro={false} dpr={1} />
                  : look === 'beams'
                    ? <Beams color={bright} speed={0.6} brightness={1.1} glow={0.4} grain={0.3} mouseInteraction={false} intro={false} dpr={1} />
                    : look === 'galaxy'
                          ? <Galaxy starColors={[bright, hexOf(w), hexOf(CREAM)]} starSpeed={0.25} speed={0.6} density={0.9} glowIntensity={0.25} twinkleIntensity={0.25} rotationSpeed={0.04} mouseRepulsion={false} clickWarp={false} intro={false} dpr={1} />
                          : look === 'particles'
                            ? <Particles particleColors={[bright, hexOf(w), hexOf(CREAM)]} particleCount={160} speed={0.06} glow={0.4} twinkle={0.25} moveParticlesOnHover={false} clickBurst={false} intro={false} pixelRatio={1} />
                            : look === 'waves'
                              ? <LineWaves color1={bright} color2={hexOf(w)} color3={hexOf(CREAM)} speed={0.18} lineCount={56} glow={0.45} brightness={0.8} enableMouseInteraction={false} clickRipple={false} intro={false} maxDevicePixelRatio={1} />
                              : <Ferrofluid colors={[deep, hexOf(w), bright]} speed={0.3} brightness={0.85} clickPulse={false} intro={false} dpr={1} />}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
