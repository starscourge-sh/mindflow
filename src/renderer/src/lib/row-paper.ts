/**
 * A list row drawn as paper (split-drop.tsx: the row in hand, balled up near the Bin), by the page itself: its ground,
 * its words where they stand in their own type and ink, its pictures and icons, onto a canvas of its size. Taken by the
 * window instead (`pictureOfRect`, the window's own capture), every carry to the Bin held the page twice while the
 * capture ran, 54 to 58 ms each with no script of ours in them (keep-walk, 19 Dec: long frames at 33 and 93 ms after the
 * press, between the picture asked at 21 ms and the paper laid at 119 ms, nothing else running).
 *
 * What is read here is read in one go, in the frame it is asked (the row's boxes and styles); the pictures are fetched and
 * decoded off the page's thread, then drawn. Pictures from the web that do not allow it are left as a quiet box, so the
 * paper can always be drawn on the stage.
 */
const transparent = (color: string): boolean => color === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(color)

/** The ground the row is drawn on: its own, or the first one under it. */
function groundOf(row: HTMLElement): string {
  for (let at: HTMLElement | null = row; at; at = at.parentElement) {
    const color = getComputedStyle(at).backgroundColor
    if (!transparent(color)) return color
  }
  return getComputedStyle(document.body).backgroundColor || '#f4f0e8'
}

/** One picture of the row, as a thing to draw: fetched (so it never taints the canvas) and decoded off the page's thread. */
async function pictureOf(src: string): Promise<ImageBitmap | null> {
  try {
    const response = await fetch(src)
    return response.ok ? await createImageBitmap(await response.blob()) : null
  } catch {
    return null
  }
}

/** An inline icon, in the ink it is drawn in, as a picture (decoded off the page's thread; a bitmap is never made of an SVG). */
async function iconOf(svg: SVGElement, ink: string): Promise<HTMLImageElement | null> {
  try {
    const copy = svg.cloneNode(true) as SVGElement
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    copy.setAttribute('color', ink)
    const box = svg.getBoundingClientRect()
    copy.setAttribute('width', `${box.width}`)
    copy.setAttribute('height', `${box.height}`)
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }))
    const image = new Image()
    image.src = url
    try {
      await image.decode()
      return image
    } finally {
      URL.revokeObjectURL(url)
    }
  } catch {
    return null
  }
}

type Piece =
  | { kind: 'words'; text: string; lines: DOMRect[]; font: string; ink: string; spacing: string; clip: DOMRect }
  | { kind: 'picture'; box: DOMRect; radius: number; image: Promise<ImageBitmap | HTMLImageElement | null> }

/** Whether it shows at all: out of sight, or faded out, it is not drawn. */
const seen = (el: Element, row: HTMLElement): boolean => {
  for (let at: Element | null = el; at && at !== row.parentElement; at = at.parentElement) {
    const style = getComputedStyle(at)
    if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) < 0.05) return false
  }
  return true
}

/** The row as paper, upside down as WebGL reads it, or null when there is nothing of it to draw. */
export async function rowPaper(row: HTMLElement): Promise<ImageBitmap | null> {
  const box = row.getBoundingClientRect()
  if (box.width < 1 || box.height < 1) return null
  const ground = groundOf(row)
  const radius = parseFloat(getComputedStyle(row).borderTopLeftRadius) || 0
  const pieces: Piece[] = []
  const range = document.createRange()
  const walk = document.createTreeWalker(row, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    if (node instanceof Text) {
      const text = node.data.replace(/\s+/g, ' ')
      const owner = node.parentElement
      if (!text.trim() || !owner || !seen(owner, row)) continue
      range.selectNodeContents(node)
      const lines = [...range.getClientRects()].filter((one) => one.width > 0)
      if (!lines.length) continue
      const style = getComputedStyle(owner)
      // Cut where its own box cuts it (a title ending in "…" is cut there, never run on past it).
      let clip = box
      for (let at: HTMLElement | null = owner; at && at !== row; at = at.parentElement) {
        if (getComputedStyle(at).overflow !== 'visible') {
          clip = at.getBoundingClientRect()
          break
        }
      }
      pieces.push({ kind: 'words', text, lines, font: style.font, ink: style.color, spacing: style.letterSpacing, clip })
    } else if (node instanceof HTMLImageElement) {
      const at = node.getBoundingClientRect()
      if (at.width && at.height && seen(node, row) && node.currentSrc) pieces.push({ kind: 'picture', box: at, radius: parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0, image: pictureOf(node.currentSrc) })
    } else if (node instanceof SVGSVGElement) {
      const at = node.getBoundingClientRect()
      if (at.width && at.height && seen(node, row)) pieces.push({ kind: 'picture', box: at, radius: 0, image: iconOf(node, getComputedStyle(node).color) })
    }
  }
  const scale = Math.min(2, window.devicePixelRatio || 1)
  const canvas = new OffscreenCanvas(Math.ceil(box.width * scale), Math.ceil(box.height * scale))
  const pen = canvas.getContext('2d')
  if (!pen) return null
  // The pictures come in together, then everything is drawn at once.
  const images = await Promise.all(pieces.map((one) => (one.kind === 'picture' ? one.image : null)))
  pen.scale(scale, scale)
  pen.fillStyle = ground
  pen.beginPath()
  pen.roundRect(0, 0, box.width, box.height, radius)
  pen.fill()
  pieces.forEach((piece, index) => {
    pen.save()
    if (piece.kind === 'picture') {
      const { left, top, width, height } = piece.box
      pen.beginPath()
      pen.roundRect(left - box.left, top - box.top, width, height, piece.radius)
      pen.clip()
      const image = images[index]
      if (image) {
        // 'cover', as a picture in a row is laid.
        const [wide, tall] = image instanceof HTMLImageElement ? [image.naturalWidth || width, image.naturalHeight || height] : [image.width, image.height]
        const fit = Math.max(width / wide, height / tall)
        pen.drawImage(image, left - box.left + (width - wide * fit) / 2, top - box.top + (height - tall * fit) / 2, wide * fit, tall * fit)
        if (!(image instanceof HTMLImageElement)) image.close()
      } else {
        pen.fillStyle = 'rgba(128, 128, 128, 0.18)'
        pen.fill()
      }
    } else {
      pen.beginPath()
      pen.rect(piece.clip.left - box.left, piece.clip.top - box.top, piece.clip.width, piece.clip.height)
      pen.clip()
      pen.font = piece.font
      pen.fillStyle = piece.ink
      pen.letterSpacing = piece.spacing === 'normal' ? '0px' : piece.spacing
      pen.textBaseline = 'middle'
      // One line: as it stands. Wrapped over several, its words laid along each line in turn.
      const words = piece.lines.length === 1 ? [piece.text.trim()] : piece.text.trim().split(' ')
      let next = 0
      for (const line of piece.lines) {
        let said = ''
        while (next < words.length && (piece.lines.length === 1 || pen.measureText(said ? `${said} ${words[next]}` : words[next]).width <= line.width + 1 || !said)) said = said ? `${said} ${words[next++]}` : words[next++]
        pen.fillText(said, line.left - box.left, line.top - box.top + line.height / 2)
      }
    }
    pen.restore()
  })
  return createImageBitmap(canvas, { imageOrientation: 'flipY' })
}
