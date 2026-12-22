import { useEffect, useState } from 'react'
import type { Framing } from '../../../main/scenery'
import SHIPPED from '../assets/scenery-frames.json'
import { still } from './motion'
import { cutOf, facesIn, framedAt, type Framed } from './picture-for'

/**
 * Every picture cut to a shape is cut by one rule (lib/picture-for.ts `cutOf`), whatever draws it: round the faces your
 * Mac's Vision finds in it (main/labels.ts, "picture:frame"), or what the eye goes to first, never on its middle by
 * chance. Any stored picture, its small copies and the paintings the app ships, drawn with object-fit: cover, are placed as they
 * load, by the box they are really in: the digest told each cut its shape by hand, and the week's ticket, a band five
 * times as wide as it is tall, was cut as if it were square (the owner, 20 Dec: a portrait through its middle, the
 * face out of frame). A picture whose own style says where stays there; one its page sets by its top (a book's cover)
 * moves for a face alone. What is drawn on a canvas asks `cutFor`. Read once a picture and kept.
 */

const ASSET = /^(?:haligtree|mindflow):\/\/assets\/([a-f0-9]{64}\.[a-z0-9]+)/i
/** The paintings the app ships, by the name in their address, framed once by the same helper (scripts/frame-scenery.mjs). */
const shipped = new Map(Object.entries(import.meta.glob('../assets/scenery*/*.webp', { eager: true, import: 'default' }) as Record<string, string>)
  .map(([path, src]) => [new URL(src, document.baseURI).href, (SHIPPED as unknown as Record<string, Framing>)[path.replace(/^.*\/|\.webp$/g, '')] ?? null]))
/** Framings already read, so a picture is placed in the same frame it loads: waited for again, a page came back with
 * every face drawn from its middle for a frame, then moved onto the face (Sources, 10 Nov). */
const read = new Map<string, Framing | null>()
const asked = new Map<string, Promise<Framing | null>>()
/** A picture's own name, the same for it and its small copies; null for one from anywhere else, which is left alone. */
const nameOf = (src: string): string | null => ASSET.exec(src)?.[1] ?? (shipped.has(src) ? src : null)
const known = (name: string): Framing | null | undefined => (read.has(name) ? read.get(name) : shipped.get(name))

function framing(src: string): Promise<Framing | null> {
  const name = nameOf(new URL(src, document.baseURI).href)
  if (!name) return Promise.resolve(null)
  const had = known(name)
  if (had !== undefined) return Promise.resolve(had)
  let one = asked.get(name)
  if (!one) asked.set(name, (one = window.api.haligtree<Framing | null>('picture:frame', name).catch(() => null).then((found) => (read.set(name, found), found))))
  return one
}
/** Every picture's framing asked at once; resolves when all are known (a picture that cannot be framed counts as known). */
export const framePictures = (srcs: string[]): Promise<void> => Promise.all(srcs.map(framing)).then(() => undefined)

/** The part of a picture to draw in a box `aspect` wide, in its own pixels, for a canvas. */
export const cutFor = (src: string, { width, height }: { width: number; height: number }, aspect: number): Promise<{ x: number; y: number; w: number; h: number }> =>
  framing(src).then((frame) => {
    const { x, y, w, h } = cutOf({ frame: frame ?? undefined, width, height }, aspect)
    return { x: x * width, y: y * height, w: w * width, h: h * height }
  })

// Pictures are measured and moved together once a frame, every reading before any writing: one at a time, each
// size read after another picture moved made the browser lay the whole page out again, 52 times over in a note of
// link cards as it opened (10 Nov).
let loaded: HTMLImageElement[] = []
let focusFrame = 0
/** The pictures this has placed, and the address each was placed for: another picture in the same element is placed again. */
const placed = new WeakMap<HTMLImageElement, string>()
/** Those on show before their framing was known, the first time a picture is ever seen: they glide to it, never jump. */
const late = new WeakSet<HTMLImageElement>()
const focusSoon = (): void => void (focusFrame ||= requestAnimationFrame(settleFocus))
function settleFocus(): void {
  focusFrame = 0
  const moves: [HTMLImageElement, string, string][] = []
  for (const img of new Set(loaded)) {
    const name = nameOf(img.src)
    if (!name || !img.naturalWidth || placed.get(img) === img.src || (img.style.objectPosition && !placed.has(img))) continue
    const look = getComputedStyle(img)
    if (look.objectFit !== 'cover' || !img.clientWidth || !img.clientHeight) continue
    const frame = known(name)
    if (frame === undefined) {
      late.add(img)
      void framing(img.src).then(() => place(img))
      continue
    }
    // Set by its top or a corner by its page: moved for a face alone.
    if (!placed.has(img) && look.objectPosition !== '50% 50%' && !frame?.faces.length) continue
    const one: Framed = { frame: frame ?? undefined, width: img.naturalWidth, height: img.naturalHeight }
    const at = [parseFloat(look.paddingLeft) + parseFloat(look.paddingRight), parseFloat(look.paddingTop) + parseFloat(look.paddingBottom)]
    const to = framedAt(one, (img.clientWidth - at[0]) / (img.clientHeight - at[1]))
    // One picture across several frames of a film: each frame its own part across, the same height.
    moves.push([img, look.objectPosition, img.dataset.focusX ? `${img.dataset.focusX} ${to.split(' ')[1]}` : to])
  }
  loaded = []
  for (const [img, from, to] of moves) {
    img.style.objectPosition = to
    if (late.delete(img) && !still()) img.animate([{ objectPosition: from }, { objectPosition: to }], { duration: 300, easing: 'cubic-bezier(0.42, 0, 0.58, 1)' })
    placed.set(img, img.src)
  }
}
const place = (img: HTMLImageElement): void => void (loaded.push(img), focusSoon())

// An image's load does not bubble; heard on the way down instead.
document.addEventListener('load', (event) => event.target instanceof HTMLImageElement && place(event.target), true)
// A picture already in memory is drawn before its load is told, so it is placed as it joins the page, before that
// frame is drawn, when its framing is known: a page come back to (Sources) no longer shows each face from its middle
// for a frame first. Placed in that frame's own start, where its look is worked out anyway: placed at once, a page
// still being made (the largest note, its every block not yet put away) had its whole look worked out there and
// then for one picture's fit, 294 ms as it opened.
new MutationObserver((changes) => {
  for (const change of changes) for (const node of change.addedNodes) {
    if (!(node instanceof Element)) continue
    for (const img of node instanceof HTMLImageElement ? [node] : node.querySelectorAll('img')) if (img.complete && img.naturalWidth && nameOf(img.src)) place(img)
  }
}).observe(document.documentElement, { childList: true, subtree: true })
// Those already drawn before this was listening.
const now = (): void => document.querySelectorAll('img').forEach((img) => img.complete && place(img))
if (document.readyState === 'complete') now()
else window.addEventListener('load', now, { once: true })

/* ------------------------------------------------------------------ For a page that waits for a picture's framing, or leans in on its faces */

/** Reads `of` a picture's framing: at once when it is known, else as it comes in. */
function useFraming<T>(src: string | undefined, of: (frame: Framing | null | undefined) => T): T {
  const [, again] = useState(0)
  const name = src ? nameOf(new URL(src, document.baseURI).href) : null
  const frame = src ? (name ? known(name) : null) : undefined
  useEffect(() => {
    if (!src || frame !== undefined) return
    let live = true
    void framing(src).then(() => live && again((n) => n + 1))
    return () => void (live = false)
  }, [src, frame])
  return of(frame)
}

/** Whether `src`'s framing is known yet: a cut waits unseen until then and fades in already right. */
export const useFramed = (src: string | undefined): boolean => useFraming(src, (frame) => !src || frame !== undefined)

/**
 * For a detail (a picture shown much closer than whole): the point to lean in on and how far, so the faces are the
 * detail, never sliced by its edge. `null`: known to have no faces; undefined: not known yet.
 */
export const useFaceDetail = (src: string | undefined): { focus: string; zoom: number } | null | undefined => useFraming(src, (frame) => {
  if (!frame) return frame
  const all = facesIn(frame)
  // Leaned in only so far that the faces, with room round them, fill under two thirds of the box.
  return all && { focus: `${((all.x + all.w / 2) * 100).toFixed(1)}% ${((all.y + all.h / 2) * 100).toFixed(1)}%`, zoom: Math.max(1, Math.min(2.1, 0.62 / Math.max(all.w, all.h * 1.4))) }
})
