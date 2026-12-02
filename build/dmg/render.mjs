// The install window's backdrop (electron-builder.yml dmg.background), drawn as a page of the digest (wrap-look.ts,
// wrap-art.tsx): Wrapped's cream notebook paper with its grain and a soft wash at the edges, dotted ruling and the red
// margin rule, the title in the display serif (Instrument Serif) as the digest sets its headlines, an arrow in the
// paper's iron-gall ink drawn as the digest's pen draws (a little uneven, no glow), and HALIGTREE at the foot.
// Run again after changing it: node build/dmg/render.mjs (writes background.png and background@2x.png).
//
// The window is 660 x 400 (electron-builder.yml); the picture runs on past it as plain paper (BLEED), so a Finder that
// opens the window larger (its sidebar or toolbar shown, a newer macOS's own sizes) shows more paper, never a white band.
// Finder sets the icons' names itself, black in a light Mac and white in a dark one: each name sits on a slip of the
// digest's sienna wash, which both read on (4.5:1 or better).
import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import { writeFileSync } from 'fs'
import { createRequire } from 'module'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const here = dirname(fileURLToPath(import.meta.url))
const assets = join(here, '../../src/renderer/src/assets/fonts')
const fraunces = join(dirname(createRequire(import.meta.url).resolve('@fontsource-variable/fraunces/package.json')), 'files')
GlobalFonts.registerFromPath(join(assets, 'instrument-serif-latin-400-normal.woff2'), 'Instrument Serif')
GlobalFonts.registerFromPath(join(fraunces, 'fraunces-latin-full-normal.woff2'), 'Fraunces')

// Wrapped's light paper and inks (wrap-look.ts PAPER, SHEET.light, WASH).
const INK = '#2b2622'
const QUIET = '#6a6158'
const RULE = '#b9ad97'
const RED = '#9c3a2a'
const PAGE = '#f7f2e7'
const EDGE = '#e6dcc6'
const OCHRE = '#e0a24e'
const SIENNA = '#b9744a'

const W = 660
const H = 400
const BLEED = 240
/** Where Finder puts the two icons' centres (electron-builder.yml contents) and the middle of their names under them. */
const ICONS = [170, 490]
const ICON_Y = 214
const NAME_Y = 289

/** Fixed noise, so every run draws the same page. */
const random = (() => {
  let seed = 20261202
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32)
})()
/** The pen's unevenness along a stroke, -1 to 1: two slow ripples, as the digest's pen filter roughens its lines. */
const ripple = (t, k) => Math.sin(t * 9.1 + k) * 0.6 + Math.sin(t * 23.7 + k * 2.3) * 0.4

function draw(scale) {
  const canvas = createCanvas((W + BLEED) * scale, (H + BLEED) * scale)
  const page = canvas.getContext('2d')
  page.scale(scale, scale)
  const w = W + BLEED
  const h = H + BLEED

  // The paper, lighter in the middle of the window and settling to its edge colour outward.
  const wash = page.createRadialGradient(W / 2, H * 0.46, 40, W / 2, H * 0.46, W * 0.78)
  wash.addColorStop(0, PAGE)
  wash.addColorStop(0.7, '#f3ecdf')
  wash.addColorStop(1, EDGE)
  page.fillStyle = wash
  page.fillRect(0, 0, w, h)

  // Dotted ruling, as the digest's dotted pages: a quiet dot every 20 points.
  page.fillStyle = RULE
  page.globalAlpha = 0.45
  for (let x = 60; x < w; x += 20) for (let y = 20; y < h; y += 20) page.fillRect(x - 0.5, y - 0.5, 1, 1)
  page.globalAlpha = 1

  // The red margin rule down the left, and the page's name set sideways in it, as every digest page has.
  page.strokeStyle = RED
  page.globalAlpha = 0.42
  page.lineWidth = 1
  page.beginPath()
  page.moveTo(44.5, 0)
  page.lineTo(44.5, h)
  page.stroke()
  page.globalAlpha = 1
  page.save()
  page.translate(28, H / 2)
  page.rotate(-Math.PI / 2)
  page.font = '600 9px Fraunces'
  page.letterSpacing = '2.6px'
  page.fillStyle = QUIET
  page.textAlign = 'center'
  page.fillText('INSTALL', 0, 3)
  page.restore()

  // The arrow: one pen line from Haligtree to Applications and its head, a little uneven along its length.
  page.strokeStyle = INK
  page.lineCap = 'round'
  page.lineJoin = 'round'
  const curve = (t) => {
    const [x0, y0, x1, y1, x2, y2, x3, y3] = [250, 220, 290, 184, 370, 180, 414, 210]
    const u = 1 - t
    return [u ** 3 * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x3, u ** 3 * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * y3]
  }
  // The wash first, under the ink, as the digest lays its watercolour: a broad ochre body along the line, a little low.
  page.save()
  page.filter = 'blur(2.5px)'
  page.globalAlpha = 0.3
  page.strokeStyle = OCHRE
  page.lineWidth = 11
  page.beginPath()
  for (let i = 6; i <= 74; i++) {
    const [x, y] = curve(i / 80)
    page.lineTo(x, y + 5 + ripple(i / 80, 3) * 1.5)
  }
  page.stroke()
  page.restore()
  page.strokeStyle = INK
  for (let i = 0; i < 80; i++) {
    const [ax, ay] = curve(i / 80)
    const [bx, by] = curve((i + 1) / 80)
    page.lineWidth = 2.1 + ripple(i / 80, 1) * 0.45
    page.beginPath()
    page.moveTo(ax, ay + ripple(i / 80, 7) * 0.5)
    page.lineTo(bx, by + ripple((i + 1) / 80, 7) * 0.5)
    page.stroke()
  }
  page.lineWidth = 2.2
  page.beginPath()
  page.moveTo(399, 196)
  page.quadraticCurveTo(407, 204, 414.5, 210.5)
  page.quadraticCurveTo(404, 213, 394, 216)
  page.stroke()

  // The slips under the two names, so Finder's black (light) or white (dark) words both read.
  // Each a strip of tape: torn at both ends, its colour a little uneven.
  page.fillStyle = SIENNA
  for (const x of ICONS) {
    const [left, right, top, bottom] = [x - 52, x + 52, NAME_Y - 10, NAME_Y + 10]
    page.beginPath()
    page.moveTo(left, top)
    page.lineTo(right, top)
    for (let i = 1; i < 6; i++) page.lineTo(right + (i % 2 ? 2.5 : -1) + random(), top + (i * (bottom - top)) / 6)
    page.lineTo(right, bottom)
    page.lineTo(left, bottom)
    for (let i = 5; i > 0; i--) page.lineTo(left - (i % 2 ? 2.5 : -1) - random(), top + (i * (bottom - top)) / 6)
    page.closePath()
    page.globalAlpha = 0.92
    page.fill()
    page.globalAlpha = 1
  }

  // The words: the headline in the display serif, the next step in the reading serif, HALIGTREE at the foot.
  page.textAlign = 'center'
  page.fillStyle = INK
  page.font = '38px "Instrument Serif"'
  page.fillText('Drag Haligtree to Applications', W / 2, 84)
  page.fillStyle = QUIET
  page.font = '14px Fraunces'
  page.fillText('Then open it from your Applications folder.', W / 2, 344)
  page.font = '600 9px Fraunces'
  page.letterSpacing = '3px'
  page.fillText('HALIGTREE', W / 2, 376)
  page.letterSpacing = '0px'

  // The paper's grain over everything, as the digest's page lays its grain on in multiply.
  const grain = page.getImageData(0, 0, w * scale, h * scale)
  const px = grain.data
  for (let i = 0; i < px.length; i += 4) {
    const n = (random() - 0.5) * 14
    px[i] += n
    px[i + 1] += n
    px[i + 2] += n * 0.9
  }
  page.putImageData(grain, 0, 0)
  return canvas
}

for (const [scale, name] of [[1, 'background.png'], [2, 'background@2x.png']]) {
  writeFileSync(join(here, name), draw(scale).toBuffer('image/png'))
  console.log(`${name}: ${(W + BLEED) * scale}x${(H + BLEED) * scale}, the window ${W}x${H}`)
}
