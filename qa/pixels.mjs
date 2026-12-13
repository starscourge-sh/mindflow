// What a picture taken by a probe (page.screenshot, PNG) shows, pixel by pixel, so a probe can measure how words read
// over a painting, which no computed colour says. Node's own zlib; 8-bit RGB or RGBA, as Chromium writes them.
import { inflateSync } from 'node:zlib'

/** The PNG's pixels: { width, height, at(x, y) → [r, g, b] }. */
export function readPng(buffer) {
  let width = 0, height = 0, type = 0
  const parts = []
  for (let at = 8; at < buffer.length;) {
    const length = buffer.readUInt32BE(at)
    const name = buffer.toString('ascii', at + 4, at + 8)
    const body = buffer.subarray(at + 8, at + 8 + length)
    if (name === 'IHDR') {
      width = body.readUInt32BE(0); height = body.readUInt32BE(4)
      if (body[8] !== 8 || ![2, 6].includes(body[9])) throw new Error(`readPng: only 8-bit RGB or RGBA, not depth ${body[8]} type ${body[9]}`)
      type = body[9]
    }
    if (name === 'IDAT') parts.push(body)
    at += 12 + length
  }
  const step = type === 6 ? 4 : 3
  const raw = inflateSync(Buffer.concat(parts))
  const row = width * step
  const out = Buffer.alloc(row * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)]
    const line = raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1))
    for (let x = 0; x < row; x++) {
      const left = x >= step ? out[y * row + x - step] : 0
      const up = y ? out[(y - 1) * row + x] : 0
      const corner = x >= step && y ? out[(y - 1) * row + x - step] : 0
      const p = left + up - corner
      const near = Math.abs(p - left) <= Math.abs(p - up) && Math.abs(p - left) <= Math.abs(p - corner) ? left : Math.abs(p - up) <= Math.abs(p - corner) ? up : corner
      const by = [0, left, up, (left + up) >> 1, near][filter]
      out[y * row + x] = (line[x] + by) & 255
    }
  }
  return { width, height, at: (x, y) => { const i = y * row + x * step; return [out[i], out[i + 1], out[i + 2]] } }
}

/** A colour's relative luminance (WCAG), from 0 for black to 1 for white. */
export const luminance = ([r, g, b]) => {
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}
/** How two luminances read against each other, 1 to 21 (4.5 is the app's bar for small words). */
export const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
