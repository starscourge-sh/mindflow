import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'

import { Button } from '@/components/ui/button'
import { tipped } from '@/lib/lazy-root'
import { Island, IslandRow, refuse, toast } from '@/components/haligtree/ui'
import { Switch } from '@/components/haligtree/mono-card'
import { Orb } from '@/components/haligtree/orb'
import { FLOAT } from '@/lib/float'
import { chime } from '@/lib/sound'
import { UNATTRIBUTED } from '@/lib/sources'
import { APP_NAME } from '../../../main/name'
import { pictureName } from './picture-name'
import { notePage, wholeNote } from './note-picture'
import { linesIn } from '../../../main/blocks'
import { dayjs, num } from '../../../main/dates'

/**
 * A note, quote or gem as a picture to send or post. First a spread: the book lying open on a desk, a picture from
 * the note (if it has one) on the left page and its words on the right, the desk, ribbon and marks in colours taken
 * from that picture. Or a card: its words large in the heading font, who said it and where under them, in the
 * theme's own colours, square or a phone's story. Drawn on a canvas at the size it is shared at, so the sheet shows
 * exactly the picture that is copied or saved, and nothing is photographed off the screen.
 */

export type CardQuote = { words: string; who?: string | null; from?: string | null; /** The note's name, for the spread's left page. */ title?: string | null; /** A stored picture in it (haligtree://assets/...), for the spread. */ picture?: string | null
  /** The note's page in this window ("capture-…" or "item-…"), when it is open: the sheet then offers the whole note as it reads, its drawings and graphs too. */
  document?: string
  /**
   * A digest's page, shared as it stands (the owner, 18 Dec, of a flat stamp drawn beside the digest's own pages: "why so
   * ugly and out of place"): what you see is what you share. Asked for each shape, it lays the page's own parts out again
   * in that box and hands back the picture; nothing else is drawn round it.
   */
  page?: (shape: Size) => Promise<Uint8Array | null>
  /**
   * "What I'm into" (work list 56): the themes of a digest, to pick from. The one rule of this card: only a theme's name and
   * a count may leave the page, and only for the ones you tick. Never a word of any note or gem, and the counts are of
   * notes and gems that are not private (main/wrap-book.ts), so nothing private is in it, not even as a number.
   */
  into?: { span: string; period: 'week' | 'month' | 'year'; themes: { name: string; n: number }[]; picked: string[] } }

export const SIZES = {
  spread: { label: 'Spread', width: 1600, height: 1100, type: 46 },
  square: { label: 'Square', width: 1080, height: 1080, type: 88 },
  story: { label: 'Story', width: 1080, height: 1920, type: 96 }
} as const
export type Size = keyof typeof SIZES
/** A shape of card, or the whole note as it reads on its page. */
type Shape = Size | 'note'

/** A stored picture anywhere in a note's body: the first one is the spread's. */
const PICTURE = /haligtree:\/\/assets\/[a-f0-9]{64}\.(?:png|jpe?g|gif|webp|avif|bmp)/
// Stickers left out: stuck over the writing, never the note's own picture (main/first-pictures.ts `withoutStickers`).
export const pictureIn = (body: unknown): string | null => (body ? PICTURE.exec((typeof body === 'string' ? body : JSON.stringify(body)).replace(/"stickers":\[[^\]]*\]/g, ''))?.[0] ?? null : null)

type RGB = [number, number, number]
/** The spread's colours: the desk, the paper and the mark (its rule, ribbon and opening quote). */
type Colours = { desk: RGB; paper: RGB; mark: RGB }
const css = ([r, g, b]: RGB, a = 1): string => `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a})`
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const lightOf = ([r, g, b]: RGB): number => (0.299 * r + 0.587 * g + 0.114 * b) / 255
const BLACK: RGB = [0, 0, 0]
const CREAM: RGB = [247, 241, 229]
/** With no picture: a walnut desk and a deep red ribbon. */
const PLAIN: Colours = { desk: [74, 52, 38], paper: CREAM, mark: [150, 52, 44] }

/**
 * The colours a picture is made of: shrunk to 40 by 40, its pixels sorted into twelve hues, each counted by how
 * coloured it is. The strongest hue is the mark; the whole picture's own average, darkened, is the desk it lies on;
 * the paper is cream with a breath of it. A picture with almost no colour (a grey photo) keeps the plain marks.
 */
function coloursOf(picture: ImageBitmap): Colours {
  const side = 40
  const read = new OffscreenCanvas(side, side).getContext('2d', { willReadFrequently: true })!
  read.drawImage(picture, 0, 0, side, side)
  const { data } = read.getImageData(0, 0, side, side)
  const hues = Array.from({ length: 12 }, () => ({ weight: 0, sum: [0, 0, 0] as RGB }))
  const all: RGB = [0, 0, 0]
  let n = 0
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]]
    all[0] += r; all[1] += g; all[2] += b; n++
    const max = Math.max(r, g, b) / 255, min = Math.min(r, g, b) / 255, light = (max + min) / 2
    const chroma = max - min
    if (chroma < 0.12 || light < 0.12 || light > 0.92) continue
    const hue = max === r / 255 ? ((g - b) / 255 / chroma + 6) % 6 : max === g / 255 ? (b - r) / 255 / chroma + 2 : (r - g) / 255 / chroma + 4
    const bin = hues[Math.floor(hue * 2) % 12]
    const weight = chroma * (1 - Math.abs(2 * light - 1))
    bin.weight += weight
    bin.sum[0] += r * weight; bin.sum[1] += g * weight; bin.sum[2] += b * weight
  }
  if (!n) return PLAIN
  const average: RGB = [all[0] / n, all[1] / n, all[2] / n]
  const top = hues.reduce((best, one) => (one.weight > best.weight ? one : best))
  let mark: RGB = top.weight > n * 0.005 ? [top.sum[0] / top.weight, top.sum[1] / top.weight, top.sum[2] / top.weight] : PLAIN.mark
  // Dark enough to read on the paper.
  while (lightOf(mark) > 0.5) mark = mix(mark, BLACK, 0.15)
  const desk = mix(mix(average, mark, 0.35), BLACK, 0.55)
  return { desk, paper: mix(CREAM, average, 0.06), mark }
}

/** The stored picture as the canvas draws it, read by its address (never through an element, so the canvas stays copyable). */
async function bitmapOf(src: string | null | undefined): Promise<ImageBitmap | null> {
  if (!src) return null
  try {
    const answer = await fetch(src)
    return answer.ok ? await createImageBitmap(await answer.blob()) : null
  } catch {
    return null
  }
}

/** A CSS variable of the theme, as a colour the canvas can paint. */
const fontOf = (name: string, fallback: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback

/** Words in lines no wider than `width`, at the canvas's current font. */
function wrap(ink: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split(/\n+/)) {
    let line = ''
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word
      if (line && ink.measureText(next).width > width) (lines.push(line), (line = word))
      else line = next
    }
    if (line) lines.push(line)
  }
  return lines
}

/** Where it was kept, signed in the app's handwriting as every "kept by" is (main.css, .mf-signature); with the marks off, in the app's own font. */
async function sign(ink: CanvasRenderingContext2D, colour: string, right: number, baseline: number, size: number, heading: string, text: string): Promise<void> {
  const signed = document.documentElement.dataset.marks !== 'off'
  // The face is asked for first, so the canvas never draws a stand-in.
  if (signed) await document.fonts.load(`${size}px 'Haligtree Signature'`, APP_NAME).catch(() => [])
  ink.fillStyle = colour
  ink.font = signed ? `400 ${size}px 'Haligtree Signature', ${heading}` : `500 ${Math.round(size * 0.68)}px ${text}`
  ink.textBaseline = 'alphabetic'
  ink.fillText(APP_NAME, right - ink.measureText(APP_NAME).width, baseline)
}

/** `lines` cut to `most`, the last one ending in an ellipsis when words were left out. */
const cut = (ink: CanvasRenderingContext2D, lines: string[], most: number, width: number): string[] => {
  if (lines.length <= most) return lines
  const kept = lines.slice(0, most)
  let last = kept[most - 1]
  while (last && ink.measureText(`${last}…`).width > width) last = last.replace(/\s*\S+$/, '')
  kept[most - 1] = `${last}…`
  return kept
}

/**
 * The spread: the book open on a desk, seen from above, the light on it from the top. Its two pages bow a little
 * into the gutter, which shades them; a few page edges show under each; a ribbon in the picture's own colour lies
 * across the right page and out onto the desk. The left page holds the picture (or the note's name, large), the
 * right its words.
 */
async function drawSpread(ink: CanvasRenderingContext2D, quote: CardQuote, picture: ImageBitmap | null, colours: Colours, heading: string, text: string): Promise<void> {
  const { width, height, type } = SIZES.spread
  const { desk, paper, mark } = colours
  const words: RGB = [43, 37, 34]
  const quiet: RGB = [122, 111, 102]
  // The desk, lit from above: lighter where the book lies, darker to its edges.
  const light = ink.createRadialGradient(width / 2, height * 0.42, 80, width / 2, height / 2, width * 0.7)
  light.addColorStop(0, css(mix(desk, [255, 255, 255], 0.12)))
  light.addColorStop(1, css(mix(desk, BLACK, 0.4)))
  ink.fillStyle = light
  ink.fillRect(0, 0, width, height)

  const page = { width: 640, height: 860 }
  const mid = width / 2
  const top = (height - page.height) / 2 - 6
  const bottom = top + page.height
  const dip = 14
  /** One page's outline, `side` -1 for the left, 1 for the right: its top and foot bow toward the gutter. */
  const outline = (side: -1 | 1, grow = 0): Path2D => {
    const outer = mid + side * (page.width + grow)
    const path = new Path2D()
    path.moveTo(mid, top + dip - grow)
    path.quadraticCurveTo(mid + side * page.width * 0.5, top - 6 - grow, outer, top - grow)
    path.lineTo(outer, bottom + grow)
    path.quadraticCurveTo(mid + side * page.width * 0.5, bottom - 2 + grow, mid, bottom + dip + grow)
    path.closePath()
    return path
  }
  // Its shadow on the desk, then the edges of the pages under each one.
  ink.save()
  ink.shadowColor = 'rgba(0, 0, 0, 0.45)'
  ink.shadowBlur = 70
  ink.shadowOffsetY = 34
  ink.fillStyle = css(mix(paper, BLACK, 0.2))
  for (const side of [-1, 1] as const) ink.fill(outline(side, 12))
  ink.restore()
  for (const [grow, shade] of [[10, 0.2], [7, 0.14], [4, 0.08]] as const) {
    ink.fillStyle = css(mix(paper, BLACK, shade))
    for (const side of [-1, 1] as const) ink.fill(outline(side, grow))
  }
  // The pages, each shaded into the gutter and a touch at its outer edge.
  for (const side of [-1, 1] as const) {
    const path = outline(side)
    ink.fillStyle = css(paper)
    ink.fill(path)
    const shade = ink.createLinearGradient(mid, 0, mid + side * page.width, 0)
    shade.addColorStop(0, 'rgba(60, 40, 20, 0.28)')
    shade.addColorStop(0.07, 'rgba(60, 40, 20, 0.1)')
    shade.addColorStop(0.2, 'rgba(60, 40, 20, 0)')
    shade.addColorStop(0.94, 'rgba(60, 40, 20, 0)')
    shade.addColorStop(1, 'rgba(60, 40, 20, 0.07)')
    ink.fillStyle = shade
    ink.fill(path)
  }

  const pad = 76
  const column = page.width - pad * 2
  const left = mid - page.width + pad
  const right = mid + pad
  const who = quote.who && quote.who !== UNATTRIBUTED ? quote.who : ''
  const from = quote.from?.trim() ?? ''
  // The left page's name: the note's own, when it is more than its first words; else who said them; else, with no
  // picture either, the note's first short line, so the left page is never bare (its words then start after it).
  const titled = quote.title?.trim() ?? ''
  const paragraphs = quote.words.trim().split(/\n+/).map((one) => one.trim()).filter(Boolean)
  const opening = !picture && !(titled && !quote.words.trim().startsWith(titled)) && !who && paragraphs.length > 1 && paragraphs[0].length <= 90 ? paragraphs.shift()! : ''
  const name = opening || (titled && !quote.words.trim().startsWith(titled) ? titled : who)
  ink.textBaseline = 'top'

  // The left page: the picture as large as the page lets it be, its name under it; with none, the name large.
  if (picture) {
    const room = { width: column, height: page.height - pad * 2 - (name ? 120 : 30) }
    const scale = Math.min(room.width / picture.width, room.height / picture.height)
    const shown = { width: picture.width * scale, height: picture.height * scale }
    const x = left + (column - shown.width) / 2
    const y = top + pad + (room.height - shown.height) / 2
    ink.save()
    ink.shadowColor = 'rgba(40, 25, 10, 0.25)'
    ink.shadowBlur = 18
    ink.shadowOffsetY = 6
    ink.drawImage(picture, x, y, shown.width, shown.height)
    ink.restore()
    if (name) {
      ink.fillStyle = css(quiet)
      ink.font = `italic 400 28px ${heading}`
      cut(ink, wrap(ink, name, column), 2, column).forEach((one, i) => ink.fillText(one, left + (column - ink.measureText(one).width) / 2, y + shown.height + 32 + i * 36))
    }
  } else if (name || from) {
    let at = 76
    let lines: string[] = []
    for (; at >= 36; at -= 2) {
      ink.font = `600 ${at}px ${heading}`
      lines = wrap(ink, name || from, column)
      if (lines.length <= 5) break
    }
    lines = cut(ink, lines, 5, column)
    const lead = at * 1.18
    let y = bottom - pad - 40 - lines.length * lead - (name && from ? 52 : 0)
    ink.fillStyle = css(mark)
    ink.fillRect(left, y - 36, 72, 5)
    ink.fillStyle = css(words)
    for (const line of lines) (ink.fillText(line, left, y), (y += lead))
    if (name && from) {
      ink.fillStyle = css(quiet)
      ink.font = `400 30px ${text}`
      ink.fillText(cut(ink, wrap(ink, from, column), 1, column)[0] ?? '', left, y + 18)
    }
  }

  // The right page: the opening mark, the words as large as fit, then who said them and where, if not said already.
  const saysWho = !!who && name !== who
  const saysFrom = !!from && !(!picture && name)
  const room = page.height - pad * 2 - 100 - (saysWho ? 96 : 0) - (saysFrom ? 48 : 0) - 70
  let at: number = type
  let lines: string[] = []
  // Each paragraph its own block, half a line apart ('' marks the gap), as the note sets them.
  const laid = (): string[] => paragraphs.flatMap((one, i) => [...(i ? [''] : []), ...wrap(ink, one, column)])
  const tall = (some: string[]): number => some.reduce((sum, one) => sum + (one ? 1 : 0.5), 0) * at * 1.36
  for (; at >= 26; at -= 2) {
    ink.font = `500 ${at}px ${heading}`
    lines = laid()
    if (tall(lines) <= room) break
  }
  const lead = at * 1.36
  let most = lines.length
  while (most > 1 && (tall(lines.slice(0, most)) > room || !lines[most - 1])) most--
  lines = cut(ink, lines, most, column).filter((one, i, all) => one || i < all.length - 1)
  let y = top + pad
  // The opening mark only over words someone said, never over a note of your own (work list 303).
  if (who) {
    ink.fillStyle = css(mark)
    ink.font = `600 150px ${heading}`
    ink.fillText('“', right - 6, y - 26)
  }
  y += 100
  ink.fillStyle = css(words)
  ink.font = `500 ${at}px ${heading}`
  for (const line of lines) line ? (ink.fillText(line, right, y), (y += lead)) : (y += lead / 2)
  if (saysWho) {
    y += 30
    ink.fillStyle = css(mark)
    ink.fillRect(right, y, 56, 4)
    ink.fillStyle = css(words)
    ink.font = `600 32px ${text}`
    ink.fillText(cut(ink, wrap(ink, who, column), 1, column)[0] ?? '', right, y + 22)
    y += 66
  }
  if (saysFrom) {
    ink.fillStyle = css(quiet)
    ink.font = `400 28px ${text}`
    ink.fillText(cut(ink, wrap(ink, from, column), 1, column)[0] ?? '', right, y + 18)
  }
  await sign(ink, css(quiet), mid + page.width - pad, bottom - pad + 30, 40, heading, text)

  // The ribbon, laid across the right page from the top and out past its foot onto the desk.
  const ribbon = new Path2D()
  // In the gutter's shade, clear of the words.
  const rx = mid + 4
  ribbon.moveTo(rx, top + dip - 3)
  ribbon.lineTo(rx + 24, top + dip - 5)
  ribbon.bezierCurveTo(rx + 34, top + 380, rx + 4, bottom - 140, rx + 26, bottom + 74)
  ribbon.lineTo(rx + 13, bottom + 58)
  ribbon.lineTo(rx + 2, bottom + 78)
  ribbon.bezierCurveTo(rx - 20, bottom - 140, rx + 10, top + 380, rx, top + dip - 3)
  ribbon.closePath()
  ink.save()
  ink.shadowColor = 'rgba(0, 0, 0, 0.3)'
  ink.shadowBlur = 8
  ink.shadowOffsetY = 3
  ink.fillStyle = css(mark)
  ink.fill(ribbon)
  ink.restore()
}

/** The card, drawn: the spread in the picture's colours (`art`), or the square and story in the theme's. */
export async function drawCard(canvas: HTMLCanvasElement, quote: CardQuote, size: Size, art: { picture: ImageBitmap | null; colours: Colours } = { picture: null, colours: PLAIN }): Promise<void> {
  const { width, height, type } = SIZES[size]
  canvas.width = width
  canvas.height = height
  const ink = canvas.getContext('2d')!
  if (quote.into) {
    await document.fonts.ready
    return drawInto(ink, quote, size, fontOf('--mf-heading-font', '') || 'Fraunces, Georgia, serif', fontOf('--mf-font', '') || '-apple-system, system-ui, sans-serif')
  }
  if (size === 'spread') {
    await document.fonts.ready
    return drawSpread(ink, quote, art.picture, art.colours, fontOf('--mf-heading-font', '') || 'Fraunces, Georgia, serif', fontOf('--mf-font', '') || '-apple-system, system-ui, sans-serif')
  }
  // The square and the story as the digest's printed things (work list 162, 244's look): a sheet of the digest's
  // squared paper lying on the desk at a slight tilt, its red margin rule, a small-capitals line naming where the words
  // are from, the passage (its first paragraph or its first whole sentences, never the whole note), who said it, and a
  // postmark in the cloth's ink pressed over the corner. The same in light and dark, as a printed thing is.
  const heading = fontOf('--mf-heading-font', '') || 'Fraunces, Georgia, serif'
  const text = fontOf('--mf-font', '') || '-apple-system, system-ui, sans-serif'
  await document.fonts.ready
  const desk = '#e9e2d3'
  const paper = '#fbf7ee'
  const words = '#221d1a'
  const quiet = '#6f655a'
  const red = '#b5473a'
  const cloth = SPAN_INK.month
  ink.fillStyle = desk
  ink.fillRect(0, 0, width, height)
  ink.fillStyle = 'rgba(60, 45, 30, 0.05)'
  for (let i = 0; i < 2400; i++) ink.fillRect((i * 7919) % width, (i * 104729) % height, 2, 2)

  const who = quote.who && quote.who !== UNATTRIBUTED ? quote.who : ''
  const from = quote.from?.trim() ?? ''
  const passage = passageFor(quote.words)
  // The sheet: nearly the whole card, a margin of desk round it, tilted a hair.
  const margin = width * 0.07
  const sheet = { w: width - margin * 2, h: height - margin * 2 - 60 }
  ink.save()
  ink.translate(width / 2, margin + sheet.h / 2)
  ink.rotate(-0.012)
  ink.translate(-sheet.w / 2, -sheet.h / 2)
  ink.save()
  ink.shadowColor = 'rgba(40, 25, 10, 0.22)'
  ink.shadowBlur = 30
  ink.shadowOffsetY = 12
  ink.fillStyle = paper
  ink.fillRect(0, 0, sheet.w, sheet.h)
  ink.restore()
  // The squared ruling, faint, and the red margin rule.
  ink.strokeStyle = 'rgba(70, 90, 120, 0.09)'
  ink.lineWidth = 1.5
  const square = 36
  for (let x = square; x < sheet.w; x += square) (ink.beginPath(), ink.moveTo(x, 0), ink.lineTo(x, sheet.h), ink.stroke())
  for (let y = square; y < sheet.h; y += square) (ink.beginPath(), ink.moveTo(0, y), ink.lineTo(sheet.w, y), ink.stroke())
  const rule = sheet.w * 0.13
  ink.strokeStyle = 'rgba(181, 71, 58, 0.55)'
  ink.lineWidth = 2
  ink.beginPath(); ink.moveTo(rule, 0); ink.lineTo(rule, sheet.h); ink.stroke()

  const left = rule + sheet.w * 0.06
  const column = sheet.w - left - sheet.w * 0.08
  const caps = (line: string, x: number, y: number, size: number, colour: string): void => {
    ink.font = `600 ${size}px ${text}`
    ink.fillStyle = colour
    let along = x
    for (const letter of line.toUpperCase()) (ink.fillText(letter, along, y), (along += ink.measureText(letter).width + size * 0.14))
  }
  ink.textBaseline = 'top'
  let y = sheet.h * 0.09
  const named = (quote.title?.trim() && !quote.words.trim().startsWith(quote.title.trim()) ? quote.title.trim() : '') || from
  caps(named ? `From ${named.length > 38 ? `${named.slice(0, 37).trimEnd()}…` : named}` : who ? 'A line kept' : 'From my book', left, y, 24, quiet)
  y += 70

  // The passage as large as fits the room above who said it, each paragraph its own block half a line apart.
  const room = sheet.h - y - sheet.h * 0.1 - (who ? 70 : 0) - (from && named !== from ? 50 : 0) - 40
  let at: number = type
  let lines: string[] = []
  const laid = (): string[] => passage.flatMap((one, i) => [...(i ? [''] : []), ...wrap(ink, one, column)])
  const tall = (some: string[]): number => some.reduce((sum, one) => sum + (one ? 1 : 0.5), 0) * at * 1.28
  for (; at >= 34; at -= 2) {
    ink.font = `500 ${at}px ${heading}`
    lines = laid()
    if (tall(lines) <= room) break
  }
  let most = lines.length
  while (most > 1 && (tall(lines.slice(0, most)) > room || !lines[most - 1])) most--
  lines = cut(ink, lines, most, column).filter((one, i, all) => one || i < all.length - 1)
  if (who) {
    ink.fillStyle = red
    ink.font = `600 ${Math.round(at * 2)}px ${heading}`
    ink.fillText('“', left - at * 0.9, y - at * 0.35)
  }
  ink.fillStyle = words
  ink.font = `500 ${at}px ${heading}`
  for (const line of lines) line ? (ink.fillText(line, left, y), (y += at * 1.28)) : (y += at * 0.64)
  if (who) {
    y += 34
    ink.fillStyle = red
    ink.fillRect(left, y, 56, 4)
    y += 26
    caps(who.length > 40 ? `${who.slice(0, 39)}…` : who, left, y, 26, words)
    y += 50
  }
  if (from && named !== from) {
    ink.fillStyle = quiet
    ink.font = `italic 400 30px ${heading}`
    ink.fillText(cut(ink, wrap(ink, from, column), 1, column)[0] ?? '', left, y)
  }

  // The postmark, in the cloth's ink, pressed over the sheet's top right corner and running off it.
  const px = sheet.w - sheet.w * 0.13
  const py = sheet.h * 0.1
  const r = sheet.w * 0.085
  ink.globalAlpha = 0.55
  ink.strokeStyle = cloth
  ink.lineWidth = 3
  for (const ring of [r, r * 0.74]) (ink.beginPath(), ink.arc(px, py, ring, 0, Math.PI * 2), ink.stroke())
  ink.fillStyle = cloth
  ink.font = `700 ${Math.round(r * 0.3)}px ${text}`
  ink.textAlign = 'center'
  ink.fillText(dayjs().format('MMM').toUpperCase(), px, py - r * 0.32)
  ink.font = `600 ${Math.round(r * 0.42)}px ${heading}`
  ink.fillText(dayjs().format('YYYY'), px, py - r * 0.02)
  ink.textAlign = 'left'
  for (let line = 0; line < 3; line++) {
    ink.beginPath()
    for (let x = px - r * 3.2; x < px - r * 1.1; x += 4) ink.lineTo(x, py - r * 0.4 + line * r * 0.4 + Math.sin(x / (r * 0.18)) * r * 0.06)
    ink.stroke()
  }
  ink.globalAlpha = 1
  ink.restore()

  // Where it was kept, signed on the desk under the sheet.
  await sign(ink, 'rgba(34, 29, 26, 0.6)', width - margin, height - 44, 44, heading, text)
}

/**
 * The passage a card carries (work list 162): the first paragraph, or its first whole sentences up to about 280
 * letters, never the whole note; a short first paragraph takes the next one with it. Paragraphs stay apart.
 */
const passageFor = (words: string): string[] => {
  const paragraphs = words.split(/\n+/).map((one) => one.trim()).filter(Boolean)
  const out: string[] = []
  let size = 0
  for (const one of paragraphs) {
    if (size && size + one.length > 280) break
    if (one.length > 280) {
      const sentences = one.match(/[^.!?]+[.!?]+["”’)]?\s*|[^.!?]+$/g) ?? [one]
      let kept = ''
      for (const sentence of sentences) if (!kept || kept.length + sentence.length <= 280) kept += sentence
      out.push(kept.trim())
      break
    }
    out.push(one)
    size += one.length
  }
  return out.length ? out : [words.trim()]
}

/** The span's cloth, as the digest's books are bound and its printed things inked: the week blue, the month red, the year purple. */
export const SPAN_INK = { week: '#2f4f86', month: '#a23b2c', year: '#5b3b7a' } as const

/** The issue's number within its year: the week's (No. 48), the month's (No. 11); a year is its own number. */
export const issueOf = (period: 'week' | 'month' | 'year', from: string): number => {
  const d = dayjs(from)
  if (period === 'month') return d.month() + 1
  if (period === 'year') return d.year()
  return Math.floor(d.diff(d.startOf('year').startOf('week'), 'day') / 7) + 1
}
/** A flat colour for a desk, its fine grain (the same every time) and the lamp's light across it. */
function layDesk(ink: CanvasRenderingContext2D, width: number, height: number, colour: string): void {
  ink.fillStyle = colour
  ink.fillRect(0, 0, width, height)
  // The desk's grain: a fine scatter of darker specks, the same every time (seeded by place).
  ink.fillStyle = 'rgba(60, 45, 30, 0.05)'
  for (let i = 0; i < 2400; i++) ink.fillRect((i * 7919) % width, (i * 104729) % height, 2, 2)
  const lit = ink.createRadialGradient(width / 2, height * 0.4, Math.min(width, height) * 0.1, width / 2, height / 2, Math.max(width, height) * 0.75)
  lit.addColorStop(0, 'rgba(255, 252, 244, 0.16)')
  lit.addColorStop(1, 'rgba(20, 12, 6, 0.28)')
  ink.fillStyle = lit
  ink.fillRect(0, 0, width, height)
}

/**
 * "What I'm into" (work list 56): a sheet of the digest's squared paper lying on the span's desk, its red margin rule,
 * and the themes you ticked set as lines of a notebook, each with how many notes and gems carried it. Nothing else is
 * on it: no words of any note, no names of people, no dates but the span's (CardQuote.into).
 */
function drawInto(ink: CanvasRenderingContext2D, quote: CardQuote, size: Size, heading: string, text: string): Promise<void> {
  const { width, height } = SIZES[size]
  const into = quote.into!
  layDesk(ink, width, height, ({ week: '#c9472f', month: '#2e4a3f', year: '#d9a93c' } as const)[into.period])
  const tall = size === 'story'
  const sh = height * (tall ? 0.6 : 0.84)
  const sw = Math.min(width * 0.86, sh * 0.82)
  ink.save()
  ink.translate(width / 2, height * (tall ? 0.46 : 0.5))
  ink.rotate(-0.018)
  ink.shadowColor = 'rgba(40, 25, 10, 0.3)'
  ink.shadowBlur = 36
  ink.shadowOffsetY = 14
  ink.fillStyle = '#fbf7ee'
  ink.fillRect(-sw / 2, -sh / 2, sw, sh)
  ink.shadowColor = 'transparent'
  // The squared paper, and the red rule down its margin.
  ink.strokeStyle = 'rgba(60, 45, 30, 0.08)'
  ink.lineWidth = 1.5
  const grid = sw / 22
  for (let x = -sw / 2 + grid; x < sw / 2; x += grid) (ink.beginPath(), ink.moveTo(x, -sh / 2), ink.lineTo(x, sh / 2), ink.stroke())
  for (let y = -sh / 2 + grid; y < sh / 2; y += grid) (ink.beginPath(), ink.moveTo(-sw / 2, y), ink.lineTo(sw / 2, y), ink.stroke())
  const margin = -sw / 2 + sw * 0.13
  ink.strokeStyle = 'rgba(156, 58, 42, 0.6)'
  ink.lineWidth = 2.5
  ink.beginPath()
  ink.moveTo(margin, -sh / 2)
  ink.lineTo(margin, sh / 2)
  ink.stroke()
  const left = margin + sw * 0.05
  const right = sw / 2 - sw * 0.07
  ink.textBaseline = 'alphabetic'
  ink.textAlign = 'left'
  const caps = (line: string, x: number, y: number, px: number, colour: string, align: 'left' | 'right' = 'left'): void => {
    ink.font = `600 ${Math.round(px)}px ${text}`
    ink.fillStyle = colour
    const word = line.toUpperCase()
    const spaced = [...word].reduce((sum, letter) => sum + ink.measureText(letter).width + px * 0.14, 0)
    let along = align === 'right' ? x - spaced : x
    for (const letter of word) (ink.fillText(letter, along, y), (along += ink.measureText(letter).width + px * 0.14))
  }
  caps('What I’m into', left, -sh / 2 + sh * 0.1, sh * 0.026, '#9c3a2a')
  caps(into.span, right, -sh / 2 + sh * 0.1, sh * 0.02, 'rgba(34, 29, 26, 0.55)', 'right')
  // The ticked themes, most first, one to a line.
  const picked = into.themes.filter((one) => into.picked.includes(one.name)).slice(0, 6)
  const top = -sh / 2 + sh * 0.2
  const step = Math.min(sh * 0.12, (sh * 0.62) / Math.max(1, picked.length))
  picked.forEach((one, at) => {
    const y = top + step * (at + 1)
    const noun = one.n === 1 ? 'note or gem' : 'notes and gems'
    const count = `${num(one.n)} ${noun}`.toUpperCase()
    // The name gives way to its count: the count is measured as it will be drawn (letter by letter, spaced), and the name
    // is shrunk until it ends well before it.
    ink.font = `600 ${Math.round(sh * 0.02)}px ${text}`
    const countWide = [...count].reduce((sum, letter) => sum + ink.measureText(letter).width + sh * 0.02 * 0.14, 0)
    let px = step * 0.52
    for (; px > 12; px -= 2) {
      ink.font = `500 ${px}px ${heading}`
      if (ink.measureText(`#${one.name}`).width <= right - left - countWide - sw * 0.04) break
    }
    ink.fillStyle = '#221d1a'
    ink.fillText(`#${one.name}`, left, y)
    caps(count, right, y, sh * 0.02, 'rgba(34, 29, 26, 0.55)', 'right')
    ink.strokeStyle = 'rgba(34, 29, 26, 0.22)'
    ink.lineWidth = 1.5
    ink.beginPath()
    ink.moveTo(left, y + step * 0.2)
    ink.lineTo(right, y + step * 0.2)
    ink.stroke()
  })
  if (!picked.length) {
    ink.font = `italic 500 ${sh * 0.04}px ${heading}`
    ink.fillStyle = 'rgba(34, 29, 26, 0.5)'
    ink.fillText('Tick what goes on it', left, top + step)
  }
  ink.restore()
  return sign(ink, 'rgba(247, 241, 227, 0.8)', width - 72, height - 64, 40, heading, text)
}

/** Bars of a barcode, the same for a seed every time: the digest's ticket (wrap-series.tsx, digest-tickets.tsx). */
export const barsOf = (seed: string, n = 34): number[] => {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return Array.from({ length: n }, (_, i) => 1 + ((h >>> (i % 29)) & 3) + (i % 7 === 0 ? 1 : 0))
}

/**
 * A note's words for its card (work list 162): its paragraphs (not its headings, drawings, tables or pictures), each
 * kept apart; #tags taken out (they file the note, they are not its words); a sentence with maths in it left out
 * whole, never printed with a gap where the formula was ("Earth's orbit is : almost a circle"); a link keeps its words.
 * Its title when nothing is left.
 */
const MATHS = '\u0000'
export const wordsIn = (body: unknown, title: string): string => {
  const doc = typeof body === 'string' ? (() => { try { return JSON.parse(body) as unknown } catch { return null } })() : body
  const paragraphs: string[] = []
  const said = (node: { type?: string; text?: string; attrs?: Record<string, unknown>; content?: unknown[] }): string =>
    node.type === 'text' ? node.text ?? ''
      : node.type === 'inlineMath' || node.type === 'math' ? MATHS
        : node.type === 'hardBreak' ? ' '
          : node.type === 'noteLink' ? String(node.attrs?.text || node.attrs?.label || '')
            : (node.content as typeof node[] | undefined ?? []).map(said).join('')
  const walk = (node: unknown): void => {
    if (!node || typeof node !== 'object') return
    const one = node as { type?: string; content?: unknown[] }
    if (one.type === 'heading' || one.type === 'codeBlock' || one.type === 'table') return
    if (one.type === 'paragraph') {
      const sentences = (said(one).match(/[^.!?]+[.!?]+["”’)]?\s*|[^.!?]+$/g) ?? []).filter((s) => !s.includes(MATHS))
      const clean = sentences.join('').replace(/(^|\s)#[\p{L}\p{N}_/-]+/gu, '$1').replace(/\s{2,}/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim()
      if (clean && /\p{L}/u.test(clean)) paragraphs.push(clean)
      return
    }
    one.content?.forEach(walk)
  }
  walk(doc)
  if (!paragraphs.length && !doc) paragraphs.push(...linesIn(body).filter((one) => !one.heading).map((one) => one.text.replace(/(^|\s)#[\p{L}\p{N}_/-]+/gu, '$1').trim()).filter(Boolean))
  return (paragraphs.join('\n') || title).slice(0, 900)
}

/** A note's, quote's or gem's one picture line, in its Export group: the sheet copies or saves a card, or the whole note as it reads. */
export const cardItem = (note: { body: () => Promise<unknown>; title: string; attribution?: string | null; medium?: string | null; document?: string }): { label: string; hint: string; run: () => void } => ({
  label: 'Share as picture…',
  hint: 'A card to post, or the whole note as it reads, to copy or save',
  // Its words and first picture as kept now, read as the line is picked: a list row carries only its title.
  run: () => void note.body().catch(() => null).then((body) => shareAsCard({ words: wordsIn(body, note.title), who: note.attribution, from: note.medium, title: note.title, picture: pictureIn(body), document: note.document }))
})

const pngOf = async(canvas: HTMLCanvasElement): Promise<Uint8Array> => {
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
  if (!blob) throw new Error('the card could not be drawn')
  return new Uint8Array(await blob.arrayBuffer())
}

/** Open the sheet: the spread first, then Square or Story, Copy or Save. */
export function shareAsCard(quote: CardQuote): void {
  if (!quote.words.trim()) return refuse('Nothing to put on a picture. Pick some words first')
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  chime('open')
  // A tree of its own, so it brings the tip's provider (lazy-root.ts `tipped`, as every such tree does): its shape switch has tips, and without one the sheet threw on
  // opening and “Share…” on a digest did nothing (digests walk, 18 Dec).
  root.render(tipped(() => <CardSheet quote={quote} onClose={() => (root.unmount(), host.remove())} />))
}

function CardSheet({ quote: asked, onClose }: { quote: CardQuote; onClose: () => void }): React.JSX.Element {
  // "What I'm into": the three strongest themes are ticked to begin with; what is ticked is all that goes on the card.
  const [picked, setPicked] = useState<string[]>(() => asked.into?.themes.slice(0, 3).map((one) => one.name) ?? [])
  const quote = useMemo(() => (asked.into ? { ...asked, into: { ...asked.into, picked } } : asked), [asked, picked])
  const canvas = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState<Shape>('spread')
  // The whole note, drawn once it is asked for, as its page reads (note-picture.ts); offered only while its page is open.
  const [page] = useState(() => (quote.document ? notePage(quote.document) : null))
  // A picture made elsewhere and shown as it is, once per shape: the whole note (as its page reads), or a digest's page
  // laid out in the shape asked (quote.page). Never drawn again from the preview.
  type Made = { png: Uint8Array; width: number; height: number } | 'drawing' | 'failed'
  const [made, setMade] = useState<Partial<Record<Shape, Made>>>({})
  const taken = size === 'note' || !!asked.page
  const whole = taken ? made[size] ?? null : null
  // The made picture now on the canvas (drawing it in is a step of its own, after it is made).
  const [painted, setPainted] = useState<Made | null>(null)
  useEffect(() => {
    if (!taken || made[size]) return
    const make = size === 'note' ? (page ? () => wholeNote(page) : null) : asked.page ? () => asked.page!(size) : null
    if (!make) return
    setMade((was) => ({ ...was, [size]: 'drawing' }))
    void make().then(async (png) => {
      if (!png) return setMade((was) => ({ ...was, [size]: 'failed' }))
      const drawn = await createImageBitmap(new Blob([png as BlobPart], { type: 'image/png' }))
      setMade((was) => ({ ...was, [size]: { png, width: drawn.width, height: drawn.height } }))
      drawn.close()
    }, () => setMade((was) => ({ ...was, [size]: 'failed' })))
  }, [size, made, page, taken, asked])
  // The note's picture and the colours read from it, once; until it is in (or with none), the plain desk.
  const [art, setArt] = useState<{ picture: ImageBitmap | null; colours: Colours } | null>(quote.picture ? null : { picture: null, colours: PLAIN })
  useEffect(() => {
    if (!quote.picture) return
    let live = true
    void bitmapOf(quote.picture).then((picture) => live && setArt({ picture, colours: picture ? coloursOf(picture) : PLAIN }))
    return () => void (live = false)
  }, [quote.picture])
  useEffect(() => {
    if (taken) {
      if (typeof whole !== 'object' || !whole || !canvas.current) return
      const into = canvas.current
      void createImageBitmap(new Blob([whole.png as BlobPart], { type: 'image/png' })).then((drawn) => {
        ;[into.width, into.height] = [drawn.width, drawn.height]
        into.getContext('2d')?.drawImage(drawn, 0, 0)
        drawn.close()
        setPainted(whole)
      })
      return
    }
    // The spread waits for its picture, so it is never drawn plain and then again in its colours.
    if (!art && size === 'spread') return
    const draw = (): void => void (canvas.current && drawCard(canvas.current, quote, size, art ?? undefined))
    draw()
    // In the theme on screen: drawn again when it changes (light to dark, another theme) while the sheet is open.
    const watch = new MutationObserver(draw)
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-style', 'data-light'] })
    return () => watch.disconnect()
  }, [quote, size, art, whole, taken])
  useEffect(() => {
    const keys = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      // Every other key listener on the window too (the digest under it listens there as well): this Esc is the sheet's alone.
      event.stopImmediatePropagation()
      onClose()
    }
    window.addEventListener('keydown', keys, true)
    return () => window.removeEventListener('keydown', keys, true)
  }, [onClose])
  const named = quote.title?.trim() || (quote.who && quote.who !== UNATTRIBUTED ? quote.who : quote.words)
  const name = pictureName(named.slice(0, 50), size === 'note' ? 'Note' : SIZES[size].label)
  const drawn = taken && typeof whole === 'object' && whole ? whole : null
  // Ready once it is on the canvas, not once it is made: made but not yet drawn, the preview faded in as a blank 300px
  // canvas and “Copy” was live (18 Dec, the digests walk under load).
  const ready = taken ? !!drawn && painted === drawn : !!art || size !== 'spread'
  // The whole note goes out as it was drawn, never drawn again from the preview.
  const png = (): Promise<Uint8Array> => (drawn ? Promise.resolve(drawn.png) : pngOf(canvas.current!))
  const copy = async (): Promise<void> => {
    if (!canvas.current || !ready) return
    if (!(await window.api.copyPicture(await png()))) return refuse('Could not put the picture on the clipboard', 'error')
    chime('shutter')
    toast(size === 'note' ? 'Copied the note as a picture' : asked.page ? 'Copied the page as a picture' : 'Copied as a picture')
    onClose()
  }
  const save = async (): Promise<void> => {
    if (!canvas.current || !ready) return
    if (await window.api.savePicture(name, await png())) (chime('shutter'), toast('Saved as a picture'), onClose())
  }
  const shapes: Shape[] = [...(Object.keys(SIZES) as Size[]), ...(page ? ['note' as const] : [])]
  return (
    <div data-share-card className="fixed inset-0 z-[1000] grid place-items-center bg-black/40 animate-in fade-in-0 duration-150" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div role="dialog" aria-label="Share as picture" className={`flex max-h-[calc(100vh-48px)] w-[520px] max-w-[calc(100vw-24px)] flex-col gap-4 rounded-xl p-5 ${FLOAT} animate-in zoom-in-95 duration-200`}>
        <h2 className="font-serif text-xl leading-tight font-semibold text-foreground">Share as picture</h2>
        <div className="grid min-h-0 place-items-center">
          {/* No border round the picture: its own edge is the shape (no outlines). */}
          {/* A spread fades in once its picture is read and drawn: never drawn plain first, then again in its colours. */}
          <canvas ref={canvas} data-card-canvas data-card-ready={ready ? '' : undefined} className={`[grid-area:1/1] max-h-[56vh] max-w-full rounded-lg object-contain transition-opacity duration-200 ${ready ? 'opacity-100' : 'opacity-0'}`}
            style={{ aspectRatio: drawn ? `${drawn.width} / ${drawn.height}` : size === 'note' ? '4 / 3' : `${SIZES[size].width} / ${SIZES[size].height}` }} />
          {taken && !drawn && (
            <span data-card-whole={whole === 'failed' ? 'failed' : 'drawing'} className="[grid-area:1/1] flex flex-col items-center gap-2 text-control text-muted-foreground">
              {whole === 'failed'
                ? `The ${size === 'note' ? 'note' : 'page'} could not be drawn. Pick another shape, or try again.`
                : <Orb label={size === 'note' ? 'Drawing the whole note…' : `Laying the page out as a ${SIZES[size].label.toLowerCase()}…`} />}
            </span>
          )}
        </div>
        {asked.into && (
          <Island title="What goes on it">
            <div data-card-picks className="flex flex-wrap gap-1.5 px-4 py-3">
              {asked.into.themes.map((one) => {
                const on = picked.includes(one.name)
                return (
                  <button key={one.name} type="button" aria-pressed={on} data-card-pick={one.name}
                    onClick={() => (chime('tap'), setPicked(on ? picked.filter((name) => name !== one.name) : picked.length < 6 ? [...picked, one.name] : picked))}
                    className={`cursor-pointer rounded-md px-2.5 py-1 text-control transition-colors active:scale-[0.97] ${on ? 'bg-foreground text-background' : 'bg-accent/60 text-muted-foreground hover:text-foreground'}`}>
                    #{one.name} <span className="tabular-nums text-muted-foreground">{num(one.n)}</span>
                  </button>
                )
              })}
            </div>
          </Island>
        )}
        {/* The shape, in the app's own switch inside an island, as every other sheet sets its choices (the owner, 18 Dec). */}
        <Island>
          <IslandRow label="Shape">
            <span data-card-shapes>
              <Switch options={shapes.map((one) => ({ id: one, label: one === 'note' ? 'Whole note' : SIZES[one].label }))} value={size} pick={(one) => one !== size && setSize(one)} />
            </span>
          </IslandRow>
        </Island>
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={onClose} className="text-control">Cancel <kbd className="ml-1 font-sans text-key text-muted-foreground">Esc</kbd></Button>
          <span className="flex-1" />
          <Button variant="secondary" data-card-save disabled={!ready} onClick={() => void save()} className="text-control">Save as PNG…</Button>
          <Button data-card-copy disabled={!ready} onClick={() => void copy()} className="text-control">Copy</Button>
        </div>
      </div>
    </div>
  )
}
