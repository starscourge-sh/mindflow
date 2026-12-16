/**
 * Where Apple's Look Up view goes over a picture (main/look-up.ts, Mac only). The page measures in its own pixels from the
 * top-left of what it shows; the native view is placed in points in the window's content view. A page zoomed in (⌘+) draws
 * each of its pixels as more points, so everything is scaled by the page's zoom. Only the part of the picture in sight is
 * shown: inside the pane the note scrolls in, inside the window. None of it in sight: null, and the view goes.
 */
export type Box = { x: number; y: number; width: number; height: number }
/** What the page measures: the picture, the pane it scrolls in, and the page's own size (all in its pixels). */
export type Measured = { picture: Box; pane: Box; page: { width: number; height: number } }

const cut = (one: Box, two: Box): Box => {
  const x = Math.max(one.x, two.x)
  const y = Math.max(one.y, two.y)
  return { x, y, width: Math.min(one.x + one.width, two.x + two.width) - x, height: Math.min(one.y + one.height, two.y + two.height) - y }
}
const scaled = (box: Box, zoom: number): Box => ({ x: box.x * zoom, y: box.y * zoom, width: box.width * zoom, height: box.height * zoom })

export function inWindow({ picture, pane, page }: Measured, zoom: number): { picture: Box; clip: Box } | null {
  const seen = cut(cut(picture, pane), { x: 0, y: 0, width: page.width, height: page.height })
  if (seen.width <= 0 || seen.height <= 0 || picture.width <= 0 || picture.height <= 0) return null
  return { picture: scaled(picture, zoom), clip: scaled(seen, zoom) }
}
