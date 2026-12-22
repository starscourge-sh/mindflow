/**
 * The one way the app makes a picture of something it draws (a block, a whole note, a card, the reader card's book,
 * a Wrapped page): a copy of it is written out as a page of its own, with this window's own styles, and a hidden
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
 * An element on the page, drawn off screen as it is now, at its own size: a copy of it in its place, square, nothing round
 * it; `leaveOut` names its own controls, left out of the picture. `at` lays the same copy out again at another size (a
 * digest page shared as a square or a story): its own parts find their places in that box, as they would on a screen
 * of that shape, never a picture of it stretched or cropped.
 */
export async function pictureOfElement(element: HTMLElement, leaveOut?: string, mat?: { pad: number; ground: string; radius: number }, at?: { width: number; height: number }): Promise<Uint8Array> {
  const copy = element.cloneNode(true) as HTMLElement
  if (leaveOut) for (const one of copy.querySelectorAll(leaveOut)) one.remove()
  const [w, h] = at ? [Math.round(at.width), Math.round(at.height)] : [element.offsetWidth, element.offsetHeight]
  // Where it stands now, not mid-way through an entrance: no move, no scale, at its own size (or the size asked).
  copy.style.transform = 'none'
  copy.style.opacity = '1'
  copy.style.margin = '0'
  // In the picture's own flow, inside its mat: a page placed on screen by its edges (a digest's page stands 28px in
  // from its frame) kept that place in the picture and sat off the mat's middle, its margin thin at the top and left
  // and wide at the right and foot (digests walk, 18 Dec).
  copy.style.position = 'relative'
  copy.style.inset = 'auto'
  copy.style.width = `${w}px`
  copy.style.height = `${h}px`
  canvasesAsPictures(element, copy)
  const html = inItsPlace(element, copy).outerHTML
  if (!mat) return drawOffscreen(html, w, h)
  // Set on a mat, as a page is shown on its own (the owner, 3 Dec: a saved digest page cut flush at its edges "does not
  // feel premium ... apple would not approve"): rounded, lifted by a soft shadow, a generous margin all round.
  const { pad, ground, radius } = mat
  const matted = `<div style="box-sizing:border-box;width:${w + pad * 2}px;height:${h + pad * 2}px;padding:${pad}px;background:${ground}">` +
    `<div style="width:${w}px;height:${h}px;border-radius:${radius}px;overflow:hidden;box-shadow:0 1px 2px rgb(0 0 0 / 0.18),0 ${Math.round(pad / 3)}px ${Math.round(pad * 0.9)}px -${Math.round(pad / 4)}px rgb(0 0 0 / 0.5)">${html}</div></div>`
  return drawOffscreen(matted, w + pad * 2, h + pad * 2)
}

/**
 * One thing off a page (a digest's stamp, ticket or cassette), whole and straight, in the middle of a ground of its own
 * `ratio` wide: the thing fills four fifths of the side it meets first.
 */
export async function pictureOfThing(element: HTMLElement, ground: string, ratio: number): Promise<Uint8Array> {
  const [w, h] = [element.offsetWidth, element.offsetHeight]
  const tall = Math.max(h, w / ratio) / 0.8
  const [outerW, outerH] = [Math.round(tall * ratio), Math.round(tall)]
  const copy = element.cloneNode(true) as HTMLElement
  // Its sizes are its own: its width as it stands, and the letters it was set in.
  copy.style.cssText += `;position:relative;inset:auto;margin:0;transform:none;rotate:none;opacity:1;width:${w}px;height:${h}px;font-size:${getComputedStyle(element).fontSize}`
  canvasesAsPictures(element, copy)
  // Set in from the top left, as every picture is laid: a box its place on the page measures by its own size has none here, so it cannot be centred by it.
  return drawOffscreen(`<div style="box-sizing:border-box;width:${outerW}px;height:${outerH}px;padding:${Math.round((outerH - h) / 2)}px 0 0 ${Math.round((outerW - w) / 2)}px;background:${ground}">${inItsPlace(element, copy).outerHTML}</div>`, outerW, outerH)
}
