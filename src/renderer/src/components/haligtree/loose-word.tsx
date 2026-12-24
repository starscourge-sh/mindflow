import { createContext, useContext, useLayoutEffect, useRef } from 'react'
import { bell, glide, roll } from '../../../../main/loose-ink'
import { still } from '@/lib/motion'
import './card-face.css'

/**
 * A word hidden is a word come apart: loose grains of its own ink where it stands (main/loose-ink.ts does the same for a
 * part of a picture). They are the grains of a stand-in, never of the word, so neither its letters nor its length can be
 * read in them. Everywhere it is one still picture, coloured by the ink it is in; on the card being studied the grains
 * stir, you can type into the gap, and once the answer is shown they fly together into the word.
 */
const STAND_IN = 'wamnoelu'

/** How the gaps of the words inside are drawn: `word`, the answer, for grains to fly into; `gap`, what is typed there. */
export type Gap = { word?: string; gap?: React.ReactNode; typed?: boolean }
export const LiveGap = createContext<Gap | null>(null)

export function LooseWord({ hint }: { hint?: string }): React.JSX.Element {
  const live = useContext(LiveGap)
  return (
    <>
      {live ? <LiveWord {...live} /> : <span data-blank role="img" aria-label="hidden word" className="mf-loose" />}
      {hint && <span className="mf-loose-hint"> ({hint})</span>}
    </>
  )
}

type Grain = [number, number]
/** Words written at the size they stand, on a canvas of their own; `soft` blurs them. */
function written(text: string, look: CSSStyleDeclaration, w: number, h: number, pad: number, k: number, soft = 0): OffscreenCanvas {
  const canvas = new OffscreenCanvas((w + pad * 2) * k, (h + pad * 2) * k)
  const pen = canvas.getContext('2d', { willReadFrequently: true })!
  pen.font = `${look.fontWeight} ${parseFloat(look.fontSize) * k}px ${look.fontFamily}`
  pen.letterSpacing = `${(parseFloat(look.letterSpacing) || 0) * k}px`
  if (soft) pen.filter = `blur(${soft * k}px)`
  const size = pen.measureText(text)
  // Where the line's own letters stand: its box, with half the leading over them.
  const over = (h * k - (size.fontBoundingBoxAscent + size.fontBoundingBoxDescent)) / 2
  pen.fillText(text, pad * k, pad * k + over + size.fontBoundingBoxAscent)
  return canvas
}
/** `n` grains scattered where the ink is. */
function grainsOf(canvas: OffscreenCanvas, k: number, n: number, seed: number): Grain[] {
  const { width, height } = canvas
  const alpha = canvas.getContext('2d')!.getImageData(0, 0, width, height).data
  const on: number[] = []
  for (let q = 0; q < width * height; q++) if (alpha[q * 4 + 3] > 24) on.push(q)
  const out: Grain[] = []
  for (let s = seed; on.length && out.length < n && s < seed + n * 40; s++) {
    const q = on[Math.floor(roll(s) * on.length)]
    if (alpha[q * 4 + 3] / 255 >= roll(s + 0.5)) out.push([(q % width) / k, Math.floor(q / width) / k])
  }
  return out
}

function LiveWord({ word, gap, typed }: Gap): React.JSX.Element {
  const box = useRef<HTMLSpanElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const [el, cv] = [box.current, canvas.current]
    const hold = el?.querySelector<HTMLElement>('b')
    if (!el || !cv || !hold) return
    const calm = still()
    const home = (): void => {
      hold.style.visibility = 'visible'
      cv.style.opacity = '0'
    }
    let frame = 0
    const begin = (): void => {
      cancelAnimationFrame(frame)
      const [w, h, look] = [hold.offsetWidth, hold.offsetHeight, getComputedStyle(hold)]
      if (!w) return
      if (word && calm) return home()
      const px = parseFloat(look.fontSize)
      const R = Math.min(3, Math.max(2, devicePixelRatio))
      const pad = Math.ceil(px * 0.42)
      const [W, H] = [w + pad * 2, h + pad * 2]
      cv.width = W * R
      cv.height = H * R
      Object.assign(cv.style, { width: `${W}px`, height: `${H}px`, left: `${hold.offsetLeft - pad}px`, top: `${hold.offsetTop - pad}px` })
      const pen = cv.getContext('2d')!
      const n = Math.round(Math.min(2600, Math.max(260, w * px * 0.2)))
      const cloud = grainsOf(written(STAND_IN, look, w, h, pad, 2, px * 0.095), 2, n, 3).sort((a, b) => a[0] - b[0])
      const to = word ? grainsOf(written(word, look, w, h, pad, 3), 3, n, 9).sort((a, b) => a[0] - b[0]) : null
      const size = Math.max(0.62, Math.min(1.25, px / 40))
      // What each grain is, worked out once: asked again for all 2,600 of them at every frame, it took a sixth of a study
      // session, and the next card waited behind it.
      const grains = cloud.map(([x, y], i) => {
        const [a, b, wild] = [roll(i + 0.1), roll(i + 0.6), i % 9 === 0 ? 2.6 : 1]
        const at = to?.length ? to[i % to.length] : null
        return { x: x + bell(i) * 0.045 * wild * px, y: y + bell(i + 77) * 0.055 * wild * px, a, b, z: (0.75 + a * 0.95) * size, at, wait: at ? (at[0] / W) * 260 + a * 130 : 0 }
      })
      // After the card has mostly turned, so the word is seen to come together.
      const from = performance.now() + 200
      let turn = 0
      /** One picture of the grains; true once they have all flown home. */
      const draw = (now: number): boolean => {
        const T = now / 1000
        const gone = to ? now - from : -1
        // They stir by a hair in a second: every other frame is as smooth. Flying, they are drawn at each.
        if (gone >= 0 || calm || turn++ % 2 === 0) {
          pen.setTransform(R, 0, 0, R, 0, 0)
          pen.clearRect(0, 0, W, H)
          pen.fillStyle = look.color
          for (const { x, y, a, b, z, at, wait } of grains) {
            let X = x + Math.sin(T * (0.5 + a) + b * 6.3) * 0.032 * px
            let Y = y + Math.cos(T * (0.4 + b) + a * 6.3) * 0.032 * px
            let wide = z
            let ink = 0.5 + 0.5 * b * (0.72 + 0.28 * Math.sin(T * (1.1 + a * 1.6) + b * 9))
            if (at && gone >= 0) {
              const near = glide((gone - wait) / 560)
              X += (at[0] - X) * near
              Y += (at[1] - Y) * near - Math.sin(Math.PI * near) * (b - 0.5) * px * 0.55
              ink += (1 - ink) * near
              wide += (1.35 * Math.max(1, size) - z) * near
            }
            pen.globalAlpha = ink
            pen.fillRect(X - wide / 2, Y - wide / 2, wide, wide)
          }
        }
        return gone > 980
      }
      // The one place that asks for the next frame: asked for by the first picture as well, a second run of them went on
      // for good behind every card with a hidden word, and each card was slower than the last.
      const stir = (now: number): void => (draw(now) ? home() : void (frame = requestAnimationFrame(stir)))
      draw(1000)
      if (!calm) frame = requestAnimationFrame(stir)
    }
    begin()
    // Drawn again at the size it stands once its font is in, or its card has another width.
    const watch = new ResizeObserver(begin)
    watch.observe(hold)
    return () => (cancelAnimationFrame(frame), watch.disconnect())
  }, [word])
  return (
    <span ref={box} data-blank data-typed={typed || undefined} className="mf-loose-live">
      <b aria-hidden={word ? undefined : true}>{word ?? STAND_IN}</b>
      <canvas ref={canvas} aria-hidden />
      {!word && gap}
      {!word && !gap && <span className="sr-only">hidden word</span>}
    </span>
  )
}
