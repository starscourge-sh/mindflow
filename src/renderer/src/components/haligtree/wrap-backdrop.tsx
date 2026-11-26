import { AnimatePresence, motion } from 'motion/react'
import Grainient from '@/components/ui/grainient-rb'
import Silk from '@/components/ui/silk'
import GradientBlinds from '@/components/ui/gradient-blinds'
import { useStill } from '@/lib/motion'

/**
 * The light behind Wrapped's card, one React Bits background per span (components/ui, each copied as published, with
 * its licence notice), so a week, a month and a year each have their own and keep it from page to page and opening to
 * opening (the owner, 26 Nov):
 * - a week: Gradient Blinds, a soft light through blinds that follows the pointer, in warm paper colours from the
 *   page's own wash, laid faintly over the dimmed window.
 * - a month: Grainient, as React Bits shows it: its own palette and its own settings, at full strength. Each page moves
 *   only its hue (the same lightness and saturation ramp) so its key orange lands on the page's wash; the first page,
 *   and any page whose wash is already orange, wear the published palette as it is. Drawn full in the middle and fading
 *   out toward the window's edges, where the frosted window (wrap-story.tsx WrapFrost) still shows it is Haligtree.
 * - a year: Silk, slow folds of silk with a sheen, in the wash, laid faintly over the dimmed window.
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

type Look = 'blinds' | 'grain' | 'silk'
/** The one background each span is lit by. */
export const LOOK_OF = { week: 'blinds', month: 'grain', year: 'silk' } as const satisfies Record<string, Look>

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

export function WrapBackdrop({ period, wash, first, dark }: { period: keyof typeof LOOK_OF; wash: string; /** The title page: Grainient wears its published palette. */ first: boolean; dark: boolean }): React.JSX.Element {
  const calm = useStill()
  const look = LOOK_OF[period]
  const w = rgbOf(wash)
  return (
    <div aria-hidden data-wrap-backdrop={look} className="pointer-events-none absolute inset-0">
      <AnimatePresence initial={false}>
        <motion.div key={`${look}:${wash}:${first}`} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: look === 'grain' ? 1 : dark ? 0.42 : 0.5 }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease: 'easeInOut' }}
          // Grainient at full strength in the middle, thinning out toward the edges, where the frosted window shows.
          style={look === 'grain' ? { maskImage: 'radial-gradient(ellipse 75% 80% at 50% 50%, black 45%, transparent 100%)' } : undefined}>
          {look === 'blinds'
            ? <GradientBlinds gradientColors={[hexOf(mix(BROWN, w, 0.3)), hexOf(mix(w, CREAM, 0.3))]} lightColor={hexOf(CREAM)} angle={-8} noise={0.45} blindCount={11} spotlightRadius={0.6} spotlightOpacity={0.8} shine={0.3} relief={0.4} glow={0.25} sway={0.25} speed={0.5} mouseDampening={0.3} clickEffect="none" intro={false} paused={calm} dpr={1} />
            : look === 'grain'
              // React Bits' own settings; only the click's swirl is off (a click on the dim closes Wrapped) and its
              // opening flourish, which would play again at every page.
              ? <Grainient colors={grainFor(first ? null : wash)} speed={calm ? 0 : 1} clickSwirl={false} intro={false} />
              : <Silk color={hexOf(mix(BROWN, w, 0.55))} sheenColor={hexOf(CREAM)} speed={calm ? 0 : 3} noiseIntensity={1.4} sheen={0.4} glow={0.25} clickRipple={false} intro={false} paused={calm} dpr={1} />}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
