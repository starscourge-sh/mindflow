/**
 * The words in a drawing turned into pictures of themselves, for a drawing that is about to be moved: a browser lays
 * every word of an SVG out again each time anything round it is turned or scaled, so sixteen pieces of a folded card
 * with a stamp and a postmark on each cost a whole frame, sixty times a second (23 Dec, the owner: "make sure there is
 * no stuttering"). Each letter is painted where the browser had put it, on a curve or stretched, in the page's own fonts.
 */
const kept = new Map<string, string>()
/** Points of the picture to one unit of the drawing. */
const FINE = 6

const pictureOf = (text: SVGTextElement, box: DOMRect): string => {
  const style = getComputedStyle(text)
  // Without the names a drawing gives its own parts: they differ in each copy of the same words.
  const key = [text.outerHTML.replace(/ (?:id|(?:xlink:)?href)="[^"]*"/g, ''), style.fontFamily, style.fill, box.x, box.y, box.width].join('|')
  const had = kept.get(key)
  if (had) return had
  const sheet = Object.assign(document.createElement('canvas'), { width: Math.ceil(box.width * FINE), height: Math.ceil(box.height * FINE) })
  const pen = sheet.getContext('2d')!
  const size = parseFloat(style.fontSize)
  pen.font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`
  pen.fillStyle = style.fill
  const letters = text.textContent ?? ''
  for (let i = 0; i < text.getNumberOfChars(); i++) {
    const from = text.getStartPositionOfChar(i)
    const to = text.getEndPositionOfChar(i)
    const wide = pen.measureText(letters[i]).width
    const room = Math.hypot(to.x - from.x, to.y - from.y)
    pen.setTransform(FINE, 0, 0, FINE, -box.x * FINE, -box.y * FINE)
    pen.translate(from.x, from.y)
    pen.rotate((text.getRotationOfChar(i) * Math.PI) / 180)
    // Letters stretched to a length are stretched; letters only set apart are not.
    if (wide && text.getAttribute('lengthAdjust') === 'spacingAndGlyphs') pen.scale(room / wide, 1)
    pen.fillText(letters[i], 0, 0)
  }
  const made = sheet.toDataURL()
  kept.set(key, made)
  if (kept.size > 60) kept.delete(kept.keys().next().value!)
  return made
}

const wordsIn = (root: Element): { text: SVGTextElement; box: DOMRect }[] =>
  [...root.querySelectorAll<SVGTextElement>('svg text')].map((text) => ({ text, box: text.getBBox() })).filter(({ box }) => box.width && box.height)

/** The pictures made ahead, while the drawing still lies still, so that nothing is left to make as it is let go. */
export function readyWords(root: Element): void {
  for (const { text, box } of wordsIn(root)) pictureOf(text, box)
}

/** Every word drawn in SVG under `root`, from now on a picture. For things that are thrown away once they have moved. */
export function stillWords(root: Element): void {
  for (const { text, box } of wordsIn(root)) {
    const picture = document.createElementNS('http://www.w3.org/2000/svg', 'image')
    for (const [name, value] of Object.entries({ x: box.x, y: box.y, width: box.width, height: box.height, href: pictureOf(text, box), transform: text.getAttribute('transform') ?? '', opacity: getComputedStyle(text).opacity })) picture.setAttribute(name, String(value))
    text.after(picture)
    text.style.display = 'none'
  }
}
