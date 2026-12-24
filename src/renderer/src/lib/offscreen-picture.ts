/**
 * The one way the app makes a picture of something it draws (a block, a whole note, a card, the reader card's book,
 * a digest's ticket): a copy of it is written out as a page of its own, with this window's own styles, and a hidden
 * window draws that page off screen (main 'picture-of-page') and hands back what it drew. Nothing shows on the
 * screen while it is taken, and nothing on screen (a menu, the pointer, a tip) can get into it.
 */

/** Pictures are drawn at twice their size, sharp on any screen. */
export const SHARP = 2
/** The tallest piece the hidden window draws at once, in the page's own pixels (main refuses past 8000 drawn). */
const PIECE = Math.floor(8000 / SHARP)

const escape = (text: string): string => text.replace(/[&<>"]/g, (one) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[one]!)
const attributes = (element: Element): string => [...element.attributes].map((one) => ` ${one.name}="${escape(one.value)}"`).join('')

/**
 * `inner` wrapped in empty copies of `at`'s ancestry, so every rule written for where it lives ("…wrapper .tiptap pre")
 * and every colour set on the way down still finds it. The copies lay nothing out of their own: no size, frame,
 * ground, layers or centring (a block centres what is in it too, where its grid did).
 */
export function inItsPlace(at: HTMLElement, inner: HTMLElement): HTMLElement {
  let outer = inner
  for (let up = at.parentElement; up && up !== document.body; up = up.parentElement) {
    const shell = up.cloneNode(false) as HTMLElement
    shell.removeAttribute('id')
    shell.dataset.pictureShell = ''
    shell.style.cssText = `${shell.style.cssText};display:block;place-items:normal;place-content:normal;position:static;width:auto;height:auto;min-height:0;max-height:none;margin:0;padding:0;border:0;overflow:visible;transform:none;background:none;box-shadow:none;opacity:1;filter:none`
    shell.append(outer)
    outer = shell
  }
  return outer
}

/**
 * `html` (a piece of this page, `width` by `height` of its own pixels) drawn off screen at twice its size, see-through
 * where it paints nothing, as a PNG. A piece taller than the hidden window can draw is taken in pieces and put together.
 */
export async function drawOffscreen(html: string, width: number, height: number): Promise<Uint8Array> {
  await document.fonts.ready
  // Every picture painted with its page: one marked to come in after it ("async", as a screen wants) was taken before it
  // came, a shared stamp with its window blank (22 Dec).
  const sheet = document.createElement('template')
  sheet.innerHTML = html
  for (const one of sheet.content.querySelectorAll('img')) one.decoding = 'sync'
  // The page's own styles, as they are: linked sheets by their address, the rest written out.
  const styles = [...document.querySelectorAll('link[rel="stylesheet"], style')].map((one) =>
    one instanceof HTMLLinkElement ? `<link rel="stylesheet" href="${escape(one.href)}">` : `<style>${one.textContent ?? ''}</style>`).join('')
  const head = `<!doctype html><html${attributes(document.documentElement)}><head><meta charset="utf-8"><base href="${escape(document.baseURI)}">${styles}
<style>html,body{background:transparent!important;margin:0;overflow:hidden}*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}[data-picture-shell]::before,[data-picture-shell]::after{content:none!important}</style></head><body${attributes(document.body)}>`
  const pieces: Uint8Array[] = []
  for (let top = 0; top < height; top += PIECE) {
    const tall = Math.min(PIECE, height - top)
    const page = `${head}<div style="position:relative;zoom:${SHARP};width:${width}px;height:${tall}px;overflow:hidden"><div style="position:absolute;left:0;top:${-top}px;width:${width}px">${sheet.innerHTML}</div></div></body></html>`
    const png = await window.api.pictureOfPage(page, Math.ceil(width * SHARP), Math.ceil(tall * SHARP))
    if (!png) throw new Error('the hidden window gave back no picture')
    pieces.push(png)
  }
  if (pieces.length === 1) return pieces[0]
  const drawn = await Promise.all(pieces.map((png) => createImageBitmap(new Blob([png as BlobPart], { type: 'image/png' }))))
  const canvas = new OffscreenCanvas(drawn[0].width, drawn.reduce((sum, one) => sum + one.height, 0))
  const ink = canvas.getContext('2d')!
  let at = 0
  for (const one of drawn) (ink.drawImage(one, 0, at), (at += one.height), one.close())
  return new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer())
}

/**
 * Canvases are copied empty: what each holds is drawn into the copy as a picture, at its size on the page; and a video
 * as the frame it stands at. Shared by every picture of a piece of the page (a note's too, note-picture.ts).
 */
export function canvasesAsPictures(element: HTMLElement, copy: HTMLElement): void {
  const still = (from: CanvasImageSource & { clientWidth: number; clientHeight: number }, one: HTMLElement, width: number, height: number): void => {
    let ink: HTMLCanvasElement | null = from instanceof HTMLCanvasElement ? from : null
    if (!ink) {
      ink = document.createElement('canvas')
      ;[ink.width, ink.height] = [width, height]
      ink.getContext('2d')?.drawImage(from, 0, 0)
    }
    const image = document.createElement('img')
    try {
      image.src = ink.toDataURL()
    } catch {
      return // A canvas holding another site's picture cannot be read: it is left out.
    }
    image.style.cssText = one.style.cssText
    image.className = one.className
    image.width = from.clientWidth
    image.height = from.clientHeight
    one.replaceWith(image)
  }
  const canvases = element.querySelectorAll('canvas')
  copy.querySelectorAll('canvas').forEach((one, n) => canvases[n]?.width && still(canvases[n], one, 0, 0))
  const videos = element.querySelectorAll('video')
  copy.querySelectorAll('video').forEach((one, n) => videos[n]?.videoWidth && still(videos[n], one, videos[n].videoWidth, videos[n].videoHeight))
}

/**
 * An element on the page (a digest's ticket), drawn off screen as it is now: a copy of it in its place, square, nothing
 * round it; `leaveOut` names its own controls, left out of the picture. Laid out again at the size `at`: its own parts
 * find their places in that box, as they would on a screen of that shape, never a picture of it stretched or cropped.
 */
export async function pictureOfElement(element: HTMLElement, leaveOut: string, at: { width: number; height: number }): Promise<Uint8Array> {
  const copy = element.cloneNode(true) as HTMLElement
  for (const one of copy.querySelectorAll(leaveOut)) one.remove()
  const [w, h] = [Math.round(at.width), Math.round(at.height)]
  // Where it stands now, not mid-way through an entrance: no move, no scale.
  copy.style.cssText += `;transform:none;opacity:1;margin:0;position:relative;inset:auto;width:${w}px;height:${h}px`
  canvasesAsPictures(element, copy)
  return drawOffscreen(inItsPlace(element, copy).outerHTML, w, h)
}
