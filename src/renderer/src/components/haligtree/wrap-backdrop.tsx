import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Grainient } from '@/components/ui/grainient'
import LineWaves from '@/components/ui/line-waves'
import GradientBlinds from '@/components/ui/gradient-blinds'
import { awakeFrames, useStill } from '@/lib/motion'

/**
 * The light behind Wrapped's card: the welcome's own grainy gradient (components/ui/grainient.tsx, which is React Bits'
 * Grainient, reactbits.dev/backgrounds/grainient; the owner confirmed 26 Nov its licence allows it in the paid app),
 * laid faintly over the dimmed window so the room stays the one it was, with a warm light in it. Its colours are the
 * page's own wash, deep to bright, and shift to the next page's over about a second as a page turns; its grain is
 * plain to see and creeps; the pointer stirs it and a soft light follows the pointer; each time the music resolves
 * (wrap-music.ts, `haligtree:wrap-swell`) it breathes once, a touch brighter and back. Grainient draws nothing while
 * the window is hidden. With Reduce motion or the app's Motion off it holds still: colours change at once, no light
 * follows, no breath.
 *
 * Over it, on some pages, a second layer (React Bits too, components/ui): Line Waves, fine lines flowing like pen
 * strokes, very faint, on the pages of days and hours; Gradient Blinds, a soft light through blinds that follows the
 * pointer, on the passage and the journal. The other pages draw one, the other or neither, picked afresh each time
 * Wrapped opens, so no two readings are lit the same. A layer fades across on a turn and stays put while the next page
 * wants the same one. Every canvas draws at one pixel per point (never the screen's two), and only while seen.
 */
type Layer = 'lines' | 'blinds' | null
/** Pages that always have their layer; the rest are dealt one at each opening (`dealt`). */
const FIXED: Record<string, Layer> = { days: 'lines', hours: 'lines', thought: 'blinds', journal: 'blinds', intro: null, quiet: null }
const dealt = (kind: string, seed: number): Layer => {
  if (kind in FIXED) return FIXED[kind]
  let h = seed
  for (const one of kind) h = (h * 31 + one.charCodeAt(0)) >>> 0
  const r = (h % 1000) / 1000
  return r < 0.3 ? 'lines' : r < 0.55 ? 'blinds' : null
}

type Rgb = [number, number, number]
const rgbOf = (hex: string): Rgb => {
  const n = parseInt(hex.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const hexOf = (c: Rgb): string => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`
const mix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]

/** A wash as the gradient's ramp: near black, the wash deep, the wash, and a pale glow of it; a little lighter in a light room. */
const rampOf = (wash: string, dark: boolean): Rgb[] => {
  const w = rgbOf(wash)
  const night: Rgb = [11, 9, 8]
  const cream: Rgb = [247, 236, 214]
  return dark
    ? [night, mix(night, w, 0.25), mix(night, w, 0.55), w, mix(w, cream, 0.35)]
    : [mix(night, w, 0.08), mix(night, w, 0.35), mix(night, w, 0.7), w, mix(w, cream, 0.5)]
}

/** How long a turn's change of colour takes. */
const SHIFT = 1.2

export function WrapBackdrop({ kind, wash, dark }: { kind: string; wash: string; dark: boolean }): React.JSX.Element {
  const calm = useStill()
  const [seed] = useState(() => Math.floor(Math.random() * 1e6))
  const layer = dealt(kind, seed)
  const w = rgbOf(wash)
  const cream: Rgb = [247, 236, 214]
  const brown: Rgb = [58, 40, 28]
  const target = rampOf(wash, dark)
  const [ramp, setRamp] = useState<Rgb[]>(target)
  const from = useRef(ramp)
  const shown = useRef(ramp)
  shown.current = ramp
  const key = target.map(hexOf).join()
  // A new page's wash: the ramp eases from where it is to the new one.
  useEffect(() => {
    const to = rampOf(wash, dark)
    if (calm) return void setRamp(to)
    from.current = shown.current
    let t = 0
    let last = -1
    const loop = awakeFrames((now) => {
      t += last < 0 ? 0 : Math.min(0.05, (now - last) / 1000)
      last = now
      const k = Math.min(1, t / SHIFT)
      const e = k * k * (3 - 2 * k)
      setRamp(from.current.map((one, i) => mix(one, to[i], e)))
      return k < 1
    })
    return () => loop.stop()
  }, [key, calm]) // eslint-disable-line react-hooks/exhaustive-deps

  // A soft light that follows the pointer, eased, moved by its transform alone.
  const light = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (calm) return
    const want = { x: innerWidth / 2, y: innerHeight / 2 }
    const at = { ...want }
    const move = (event: PointerEvent): void => void ((want.x = event.clientX), (want.y = event.clientY), loop.again())
    let last = -1
    const loop = awakeFrames((now) => {
      const dt = last < 0 ? 1 / 60 : Math.min(0.05, (now - last) / 1000)
      last = now
      const k = 1 - Math.exp(-dt / 0.35)
      at.x += (want.x - at.x) * k
      at.y += (want.y - at.y) * k
      if (light.current) light.current.style.transform = `translate(${(at.x - 400).toFixed(1)}px, ${(at.y - 400).toFixed(1)}px)`
      const moving = Math.abs(want.x - at.x) + Math.abs(want.y - at.y) > 0.5
      if (!moving) last = -1
      return moving
    })
    addEventListener('pointermove', move, { passive: true })
    return () => (removeEventListener('pointermove', move), loop.stop())
  }, [calm])

  // The music's resolve: one faint breath of light.
  const room = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (calm) return
    const breathe = (): void => void room.current?.animate([{ opacity: 1 }, { opacity: 1.35 }, { opacity: 1 }], { duration: 1800, easing: 'cubic-bezier(0.37, 0, 0.63, 1)', composite: 'replace' })
    addEventListener('haligtree:wrap-swell', breathe)
    return () => removeEventListener('haligtree:wrap-swell', breathe)
  }, [calm])

  return (
    <motion.div aria-hidden data-wrap-backdrop className="pointer-events-none absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }}>
      {/* The breath scales this layer's own opacity, from a resting level set on the canvas's wrapper under it. */}
      <div ref={room} className="absolute inset-0" style={{ opacity: 1 }}>
        <div className="absolute inset-0" style={{ opacity: dark ? 0.42 : 0.5 }}>
          <Grainient colors={ramp.map(hexOf)} intro={false} angle={60} speed={0.9} flow={0.9} silk={0.25} grainAmount={0.14} grainSize={1.6} saturation={0.95} clickSwirl={false} stir={0.6} dpr={1} />
        </div>
        <AnimatePresence>
          {layer && (
            <motion.div key={layer} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: layer === 'lines' ? 0.3 : 0.32 }} exit={{ opacity: 0 }} transition={{ duration: 0.9, ease: 'easeInOut' }}>
              {layer === 'lines'
                ? <LineWaves color1={hexOf(mix(w, cream, 0.45))} color2={hexOf(w)} color3={hexOf(mix(brown, cream, 0.6))} colorCycleSpeed={0.4} speed={calm ? 0 : 0.12} lineCount={46} lineWidth={0.9} glow={0.25} highlight={0.7} warpIntensity={0.8} rotation={-14} edgeFade={0.4} mouseInfluence={0.8} clickRipple={false} maxDevicePixelRatio={1} />
                : <GradientBlinds gradientColors={[hexOf(mix(brown, w, 0.3)), hexOf(mix(w, cream, 0.3))]} lightColor={hexOf(cream)} angle={-8} noise={0.45} blindCount={11} spotlightRadius={0.6} spotlightOpacity={0.8} shine={0.3} relief={0.4} glow={0.25} sway={0.25} speed={0.5} mouseDampening={0.3} clickEffect="none" paused={calm} dpr={1} />}
            </motion.div>
          )}
        </AnimatePresence>
        {!calm && <div ref={light} className="absolute top-0 left-0 size-[800px] rounded-full" style={{ background: `radial-gradient(closest-side, ${hexOf(mix(rgbOf(wash), [255, 244, 225], 0.4))}38, transparent)`, transform: `translate(${innerWidth / 2 - 400}px, ${innerHeight / 2 - 400}px)`, willChange: 'transform' }} />}
      </div>
    </motion.div>
  )
}
