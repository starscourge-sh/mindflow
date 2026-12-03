import { useEffect, useState } from 'react'
import { framedAt } from './picture-for'
import type { Scene } from '../../../main/scenery'

/**
 * Your own pictures cropped round their faces, as the scenery already is (lib/picture-for.ts, item 306): the picture's
 * framing asked of the Mac's Vision once (main scenery.ts `picture:frame`), with its size read as it loads, so any
 * crop in the digest (a film frame, a detail, a ticket's window) keeps every face whole. The owner, 2 Dec: "amateur,
 * i thought you could focus on image faces".
 *
 * The digest asks for its pictures' framings while it gathers its pages (`framePictures`), so every crop is right in
 * its first frame and never moves after.
 */
type Framed = { scene: Scene; faces: { x: number; y: number; w: number; h: number } | null }
const asked = new Map<string, Promise<Framed | null>>()
const known = new Map<string, Framed | null>()

const sizeOf = (src: string): Promise<{ width: number; height: number } | null> =>
  new Promise((done) => {
    const image = new Image()
    image.onload = () => done({ width: image.naturalWidth, height: image.naturalHeight })
    image.onerror = () => done(null)
    image.src = src
  })

function framedOf(src: string): Promise<Framed | null> {
  const was = asked.get(src)
  if (was) return was
  const one = Promise.all([window.api.haligtree<Scene['frame'] | null>('picture:frame', src).catch(() => null), sizeOf(src)]).then(([frame, size]) => {
    if (!frame || !size) return null
    // Small faces count too: a painting's figures are often a fortieth of its width (the 3 Dec run cropped a
    // Renaissance detail through its faces, which the old floor of 0.004 of the picture had passed over).
    const people = frame.faces.filter((face) => face.w * face.h >= 0.0006)
    const x = Math.min(...people.map((face) => face.x))
    const y = Math.min(...people.map((face) => face.y))
    const faces = people.length ? { x, y, w: Math.max(...people.map((face) => face.x + face.w)) - x, h: Math.max(...people.map((face) => face.y + face.h)) - y } : null
    return { scene: { frame, width: size.width, height: size.height } as Scene, faces }
  }).then((done) => (known.set(src, done), done))
  asked.set(src, one)
  return one
}

/**
 * Whether `src`'s framing is known yet: a crop waits unseen until then and fades in already right, so it never jumps to
 * its faces after showing (the digest asks for its framings as it opens and no longer waits on them to lay its pages).
 */
export function useFramed(src: string | undefined): boolean {
  const [done, setDone] = useState(() => !src || known.has(src))
  useEffect(() => {
    if (!src || known.has(src)) return void setDone(true)
    let live = true
    void framedOf(src).then(() => live && setDone(true))
    return () => void (live = false)
  }, [src])
  return done
}

/** Every picture's framing asked at once; resolves when all are known (a picture that cannot be framed counts as known). */
export const framePictures = (srcs: string[]): Promise<void> => Promise.all(srcs.map(framedOf)).then(() => undefined)

const positionOf = (src: string | undefined, aspect: number): string | undefined => {
  const one = src ? known.get(src) : undefined
  return one ? framedAt(one.scene, aspect) ?? undefined : undefined
}

/** Where `src` sits when it covers a box `aspect` wide (CSS object-position), keeping its faces whole; undefined with no framing. */
export function useFaceFocus(src: string | undefined, aspect: number): string | undefined {
  const [at, setAt] = useState(() => positionOf(src, aspect))
  useEffect(() => {
    if (!src || known.has(src)) return void setAt(positionOf(src, aspect))
    let live = true
    void framedOf(src).then(() => live && setAt(positionOf(src, aspect)))
    return () => void (live = false)
  }, [src, aspect])
  return at
}

const detailOf = (src: string | undefined): { focus: string; zoom: number } | null | undefined => {
  if (!src || !known.has(src)) return undefined
  const faces = known.get(src)?.faces
  if (!faces) return null
  const { x, y, w, h } = faces
  // Leaned in only so far that the faces, with room round them, fill under two thirds of the box.
  return { focus: `${((x + w / 2) * 100).toFixed(1)}% ${((y + h / 2) * 100).toFixed(1)}%`, zoom: Math.max(1, Math.min(2.1, 0.62 / Math.max(w, h * 1.4))) }
}

/**
 * For a detail (a picture shown much closer than whole): the point to lean in on and how far, so the faces are the
 * detail, never sliced by its edge. `null`: known to have no faces; undefined: not known yet.
 */
export function useFaceDetail(src: string | undefined): { focus: string; zoom: number } | null | undefined {
  const [at, setAt] = useState(() => detailOf(src))
  useEffect(() => {
    if (!src || known.has(src)) return void setAt(detailOf(src))
    let live = true
    void framedOf(src).then(() => live && setAt(detailOf(src)))
    return () => void (live = false)
  }, [src])
  return at
}
