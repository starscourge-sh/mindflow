import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import Grainient from '@/components/ui/grainient-rb'
import Silk from '@/components/ui/silk'
import GradientBlinds from '@/components/ui/gradient-blinds'
import { useStill } from '@/lib/motion'

/**
 * The light behind Wrapped's card, laid faintly over the dimmed window so the room stays the one it was: one of three
 * React Bits backgrounds (components/ui, each copied as published, with its licence notice), as they are, in warm
 * paper colours from the page's own wash (creams, ink browns, the wash; never neon):
 * - Gradient Blinds: a soft light through blinds that follows the pointer; always on the passage and the journal.
 * - Grainient: a flowing grainy gradient the pointer stirs.
 * - Silk: slow folds of silk with a sheen.
 * The other pages are dealt one of the three afresh each time Wrapped opens, so no two readings are lit the same. Only
 * one is drawn at a time, at one pixel per point; it changes (a fade) only once a turned page has come to rest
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
const NIGHT: Rgb = [18, 15, 12]
const BROWN: Rgb = [58, 40, 28]
const CREAM: Rgb = [247, 236, 214]

type Look = 'blinds' | 'grain' | 'silk'
const LOOKS: Look[] = ['blinds', 'grain', 'silk']
/** Pages that always have their look; the rest are dealt one at each opening. */
const FIXED: Partial<Record<string, Look>> = { thought: 'blinds', journal: 'blinds' }
const dealt = (kind: string, seed: number): Look => {
  const fixed = FIXED[kind]
  if (fixed) return fixed
  let h = seed
  for (const one of kind) h = (h * 31 + one.charCodeAt(0)) >>> 0
  return LOOKS[h % LOOKS.length]
}

export function WrapBackdrop({ kind, wash, dark }: { kind: string; wash: string; dark: boolean }): React.JSX.Element {
  const calm = useStill()
  const [seed] = useState(() => Math.floor(Math.random() * 1e6))
  const look = dealt(kind, seed)
  const w = rgbOf(wash)
  return (
    <div aria-hidden data-wrap-backdrop={look} className="pointer-events-none absolute inset-0">
      <AnimatePresence initial={false}>
        <motion.div key={`${look}:${wash}`} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: dark ? 0.42 : 0.5 }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease: 'easeInOut' }}>
          {look === 'blinds'
            ? <GradientBlinds gradientColors={[hexOf(mix(BROWN, w, 0.3)), hexOf(mix(w, CREAM, 0.3))]} lightColor={hexOf(CREAM)} angle={-8} noise={0.45} blindCount={11} spotlightRadius={0.6} spotlightOpacity={0.8} shine={0.3} relief={0.4} glow={0.25} sway={0.25} speed={0.5} mouseDampening={0.3} clickEffect="none" intro={false} paused={calm} dpr={1} />
            : look === 'grain'
              ? <Grainient colors={[hexOf(NIGHT), hexOf(mix(NIGHT, w, 0.35)), hexOf(mix(BROWN, w, 0.7)), hexOf(w), hexOf(mix(w, CREAM, 0.55))]} grainAmount={0.1} clickSwirl={false} intro={false} dpr={1} />
              : <Silk color={hexOf(mix(BROWN, w, 0.55))} sheenColor={hexOf(CREAM)} speed={calm ? 0 : 3} noiseIntensity={1.4} sheen={0.4} glow={0.25} clickRipple={false} intro={false} paused={calm} dpr={1} />}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
