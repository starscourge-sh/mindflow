/**
 * Crumpled paper, our own (the owner, 6 Dec: "yes build the crumpled paper for the digest"; Vox's stop-motion paper):
 * a few sheets, each crumpled differently, shown one after another about ten times a second behind the digest's pages
 * so the paper seems to breathe. Drawn here, never a stock clip: each frame is a ridged noise (SVG feTurbulence, a seed of
 * its own) lit from the top left (feDiffuseLighting), so its folds catch the light and throw shade like creased paper.
 * Each is drawn ONCE, into a picture, the first time a digest opens, and kept for the session: no filter ever runs
 * while the pages show. The pictures are grey around a middle grey, so laid over a page in "soft light" they crease
 * whatever colour the page is, light or dark, and never grey it.
 */

/** How many sheets: 5, at 0.1 s each, a half-second loop. */
export const CRUMPLE_FRAMES = 5
/** Each sheet's size: stretched over the card, the folds are big and soft enough that no pixel shows. */
const W = 1200
const H = 760

/** One sheet as SVG: the ridges, lit, turned to grey and flattened toward the middle so it stays quiet. */
const sheet = (seed: number): string => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <filter id="c" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="turbulence" baseFrequency="0.0065 0.0085" numOctaves="4" seed="${seed}" result="folds"/>
    <feDiffuseLighting in="folds" surfaceScale="9" diffuseConstant="1.05" lighting-color="#ffffff" result="lit">
      <feDistantLight azimuth="225" elevation="38"/>
    </feDiffuseLighting>
    <feColorMatrix in="lit" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" result="grey"/>
    <feComponentTransfer in="grey"><feFuncR type="linear" slope="0.7" intercept="0.12"/><feFuncG type="linear" slope="0.7" intercept="0.12"/><feFuncB type="linear" slope="0.7" intercept="0.12"/></feComponentTransfer>
  </filter>
  <rect width="100%" height="100%" filter="url(#c)"/>
</svg>`

/** One sheet drawn once into a picture's address (a blob, kept for the session). */
async function draw(seed: number): Promise<string> {
  const image = new Image()
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sheet(seed))}`
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  canvas.getContext('2d')!.drawImage(image, 0, 0)
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.86))
  if (!blob) throw new Error('The crumpled paper could not be drawn')
  return URL.createObjectURL(blob)
}

let made: Promise<string[]> | null = null
let kept: string[] | null = null
/** The sheets if already drawn, so a page drawn after the first has them from its first frame. */
export const crumpleKept = (): string[] | null => kept
/** The sheets, drawn the first time they are asked for (a digest opening), one after another so the opening stays smooth. */
export function crumpleFrames(): Promise<string[]> {
  made ??= (async () => {
    const out: string[] = []
    // Seeds picked by eye for sheets that differ in every fold but read as the same paper.
    for (const seed of [3, 11, 19, 27, 41].slice(0, CRUMPLE_FRAMES)) out.push(await draw(seed))
    kept = out
    return out
  })().catch((error) => ((made = null), Promise.reject(error)))
  return made
}
