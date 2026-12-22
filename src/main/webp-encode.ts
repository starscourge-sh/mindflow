/**
 * Pictures kept as WebP (item 313): a pasted screenshot is about a fifth of its PNG. Neither Node nor the Mac's own
 * picture tool (sips) can write WebP, but every page can: Chromium's canvas holds Google's own encoder. So the
 * encoding is one function that runs in a page. The preload runs it in place, before a page's picture is sent to be
 * kept; main runs it in a hidden page made for the purpose (`inPage`), for pictures it takes itself (the clipboard
 * collector, a snip of the screen, an import, the “Make pictures smaller” command).
 *
 * Kept plain on purpose: main sends this function's own text to the hidden page, so it may use only what a page has.
 * Null when the picture cannot be read, is past WebP's 16,383-pixel side, or the encoder is missing; transparency is
 * kept. At 0.9 text in a screenshot stays sharp.
 */
export const encodeWebP = async (bytes: Uint8Array): Promise<Uint8Array | null> => {
  const bitmap = await createImageBitmap(new Blob([bytes as Uint8Array<ArrayBuffer>])).catch(() => null)
  if (!bitmap) return null
  if (bitmap.width > 16383 || bitmap.height > 16383) return (bitmap.close(), null)
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0)
  bitmap.close()
  const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.9 })
  return blob.type === 'image/webp' ? new Uint8Array(await blob.arrayBuffer()) : null
}

/** The kinds worth turning: a PNG (a screenshot, a copied picture) and a BMP. A JPEG is already small, a GIF may move. */
export const TURNS = new Set(['image/png', 'image/bmp'])

/**
 * macOS (and an iPhone) writes “Screenshot” inside each one it takes, near the file's start. The WebP kept in its place
 * carries no such mark, so it is read before the picture is turned (own-pictures.ts `keepShot`).
 */
export const SHOT_WITHIN = 64 * 1024
export const isShot = (bytes: Uint8Array): boolean => new TextDecoder('latin1').decode(bytes.subarray(0, SHOT_WITHIN)).includes('Screenshot')

/** The WebP to keep instead, or null to keep the picture as it came (unreadable, or no smaller). */
export async function smaller(bytes: Uint8Array, encode: (bytes: Uint8Array) => Promise<Uint8Array | null>): Promise<Uint8Array | null> {
  const small = await encode(bytes).catch(() => null)
  return small && small.byteLength < bytes.byteLength ? small : null
}
