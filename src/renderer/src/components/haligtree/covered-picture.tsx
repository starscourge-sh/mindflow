import { useLayoutEffect, useRef, useState } from 'react'
import { coversOn, loosen, looseSpot, strew } from '../../../../main/loose-ink'
import { extent, type Cover, type Occlusion } from '../../../../main/occlusion'
import { still } from '@/lib/motion'
import { lookOf } from '@/lib/pictures'
import { small } from '@/lib/small-picture'
import { Decoded } from './ui'
import './card-face.css'

/**
 * A picture with parts of it covered, wherever one is shown: in Review, in the maker's preview, on a small card. Each part
 * covered is the picture itself come apart into loose ink (main/loose-ink.ts), and the one asked a step paler, with a “?”.
 *
 * A card's own is a still picture with the covers printed in (haligtree://covered/…, made once): that is what is loaded,
 * so what it hides is never on the page, not for a frame. Over it, on the card being studied, the asked part alone is
 * drawn moving, and comes together when shown. The maker's preview has no card yet: there every cover is drawn here.
 */
const SHARE = (value: number): string => `${(value * 100).toFixed(3)}%`

/** The address of a card's covered picture; it changes with its covers, so it is never an old one. */
export function coveredSrc(card: string, occlusion: Occlusion, shown: boolean, large = false): string {
  const words = JSON.stringify([occlusion.src, occlusion.covers, occlusion.ask, occlusion.hide])
  let key = 5381
  for (let n = 0; n < words.length; n++) key = ((key * 33) ^ words.charCodeAt(n)) >>> 0
  return `haligtree://covered/${card}?k=${key.toString(36)}${shown ? '&shown=1' : ''}${large ? '&large=1' : ''}`
}
/** How wide a picture is for its height, known before it is loaded where the app has measured it. */
export const shapeOf = (src: string): number => {
  const look = lookOf(src.replace(/^mindflow:/, 'haligtree:'))
  return look ? look[0] / look[1] : 1.5
}
/** Where the asked part's middle is, for a picture cut to a card: that part is always in view. */
function middle({ covers, ask }: Occlusion, ratio: number): { x: number; y: number } {
  const asked = covers.filter((one) => one.group === ask).map((one) => extent(one, ratio))
  if (!asked.length) return { x: 0.5, y: 0.5 }
  const [x0, y0] = [Math.min(...asked.map((one) => one.x)), Math.min(...asked.map((one) => one.y))]
  return { x: (x0 + Math.max(...asked.map((one) => one.x + one.w))) / 2, y: (y0 + Math.max(...asked.map((one) => one.y + one.h))) / 2 }
}

export function CoveredPicture({ occlusion, card, shown, all = false, cut = false, moving = true }: {
  occlusion: Occlusion
  /** The card it is on, once it is one: its still picture is asked for by it. */
  card?: string
  shown: boolean
  /** Every cover off, to look the whole picture over. */
  all?: boolean
  /** Cut to fill its place, the asked part in view (a small card); else the whole picture is shown. */
  cut?: boolean
  moving?: boolean
}): React.JSX.Element {
  // Its own shape, read from it where the app has not measured it yet.
  const [ratio, setRatio] = useState(() => shapeOf(occlusion.src))
  const at = middle(occlusion, ratio)
  const asked = occlusion.covers.filter((one) => one.group === occlusion.ask)
  const measure = (event: React.SyntheticEvent<HTMLImageElement>): void => {
    const { naturalWidth: w, naturalHeight: h } = event.currentTarget
    if (w && h && Math.abs(w / h - ratio) > 0.01) setRatio(w / h)
  }
  // Shown, the picture with that part clear is laid over the one with it covered, so nothing between them is ever blank.
  const first = useRef(shown).current
  const live = card ? (moving ? asked : []) : coversOn(occlusion, false)
  return (
    <span data-covered-picture data-cut={cut || undefined} className="mf-hold" style={{ '--r': ratio, '--x': at.x, '--y': at.y } as React.CSSProperties}>
      <span className="mf-held">
        {card && <Decoded src={coveredSrc(card, occlusion, first, moving)} onLoad={measure} className="mf-held-picture" />}
        {card && shown !== first && <Decoded src={coveredSrc(card, occlusion, shown, moving)} className="mf-held-picture" />}
        {(!card || live.length > 0) && <LooseCovers src={occlusion.src} covers={live} ask={occlusion.ask} shown={shown} bare={!card} moving={moving} onRatio={setRatio} />}
        {/* The whole picture, over its covers: loaded only once it is asked for. */}
        {all && <Decoded src={small(occlusion.src, 1280)} className="mf-held-picture mf-held-all" />}
        {occlusion.covers.map((cover, n) => {
          const isAsked = cover.group === occlusion.ask
          if (!isAsked && occlusion.hide !== 'all') return null
          const box = extent(cover, ratio)
          const off = all || (isAsked && shown)
          return (
            <span key={n} data-cover={isAsked ? 'asked' : 'other'} data-cover-off={off || undefined} className="mf-cover" style={{ left: SHARE(box.x), top: SHARE(box.y), width: SHARE(box.w), height: SHARE(box.h), '--tall': box.h, '--broad': box.w } as React.CSSProperties}>
              {isAsked && <b aria-hidden>?</b>}
            </span>
          )
        })}
      </span>
    </span>
  )
}

/** Covers drawn here, one canvas each, over the part of the picture they hide. `bare`: with the picture under them too. */
function LooseCovers({ src, covers, ask, shown, bare, moving, onRatio }: { src: string; covers: Cover[]; ask: number; shown: boolean; bare: boolean; moving: boolean; onRatio: (ratio: number) => void }): React.JSX.Element {
  const box = useRef<HTMLSpanElement>(null)
  const opened = useRef(shown)
  // Told to every cover drawn here when the answer is shown.
  const open = useRef<(() => void)[]>([])
  const key = JSON.stringify([src, covers, ask])
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    let gone = false
    const frames = new Set<number>()
    open.current = []
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.src = small(src, 1280)
    // Once the card is on the page and the window has a moment: never on the way to it.
    void image.decode().then(() => new Promise((then) => requestIdleCallback(then, { timeout: 500 }))).then(() => {
      if (gone) return
      const [w, h] = [image.naturalWidth, image.naturalHeight]
      onRatio(w / h)
      const page = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!
      page.drawImage(image, 0, 0)
      const made = covers.map((cover) => {
        const spot = looseSpot(cover, w, h)
        const loose = loosen(new Uint32Array(page.getImageData(spot.x, spot.y, spot.w, spot.h).data.buffer), cover, w, h, cover.group === ask)
        const canvas = document.createElement('canvas')
        canvas.width = spot.w
        canvas.height = spot.h
        Object.assign(canvas.style, { left: SHARE(spot.x / w), top: SHARE(spot.y / h), width: SHARE(spot.w / w), height: SHARE(spot.h / h) })
        const pen = canvas.getContext('2d')!
        const data = pen.createImageData(spot.w, spot.h)
        const out = new Uint32Array(data.data.buffer)
        let started = 0
        const draw = (now: number): void => {
          const part = started ? Math.min(1, (now - started) / 900) : 0
          strew(loose, out, part, now / 1000)
          pen.putImageData(data, 0, 0)
          if (part < 1) frame = next(draw)
        }
        const next = (run: (now: number) => void): number => {
          frames.delete(frame)
          const one = requestAnimationFrame(run)
          frames.add(one)
          return one
        }
        let frame = 0
        strew(loose, out, 0)
        pen.putImageData(data, 0, 0)
        if (cover.group === ask) {
          // Only the part asked stirs; the others lie still.
          if (moving && !still()) frame = next(draw)
          open.current.push(() => {
            if (still()) return void (canvas.style.opacity = '0')
            started = performance.now()
          })
        }
        return canvas
      })
      if (bare) {
        const whole = document.createElement('canvas')
        whole.width = w
        whole.height = h
        whole.getContext('2d')!.drawImage(image, 0, 0)
        Object.assign(whole.style, { left: '0', top: '0', width: '100%', height: '100%' })
        made.unshift(whole)
      }
      el.replaceChildren(...made)
      if (opened.current) open.current.forEach((one) => one())
    }).catch(() => undefined)
    return () => {
      gone = true
      frames.forEach(cancelAnimationFrame)
      el.replaceChildren()
    }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (shown && !opened.current) open.current.forEach((one) => one())
    opened.current = shown
  }, [shown])
  return <span ref={box} aria-hidden className="mf-loose-covers" />
}
