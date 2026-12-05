import { useEffect, useState } from "react"
import { call } from "@/lib/haligtree"
import { cleanTitle } from "@/lib/clean-title"
import { loadPdf, pdfAuthor, pdfTitle } from "./pdf-pages"
import { isEpub, learnTitle } from "./pdf-reader"
import { DARK_PAGE } from "./paper"

/** A PDF's cover and its own title, as every card of it shows them. */
export type PdfCover = { image: string; title: string; /** Width over height, read once the picture is decoded: a box sized by it never changes shape as it draws. */ aspect: number }

/** Asked once per PDF per window: every card of the same book shares the answer. */
const covers = new Map<string, Promise<PdfCover | null>>()
/** The answers already in, so a card drawn after them has its cover in its first frame, never a frame later. */
const ready = new Map<string, PdfCover | null>()

/** A picture's shape, from the picture itself: a page's own 3:4 when it cannot be read. */
const shapeOf = (image: string): Promise<number> =>
  new Promise((done) => {
    const one = new Image()
    one.onload = () => done(one.naturalWidth && one.naturalHeight ? one.naturalWidth / one.naturalHeight : 3 / 4)
    one.onerror = () => done(3 / 4)
    one.src = image
  })

/** The width a cover is drawn at: twice a large card's, for Retina screens. */
const WIDE = 520

/**
 * A PDF's first page as a picture, with the title the file carries (else the
 * name it arrived under). Kept in the book's store the first time it is drawn,
 * so after that it is there at once, on every card and in every window.
 */
export function pdfCover(src: string, name = ""): Promise<PdfCover | null> {
  // With "Dark pages" on, a cover is the dark page its book opens on: its paper dark and its type light, as the reader
  // draws page 1, while anything in colour (a painting, a coloured title) keeps its own colours (two drawings, the true
  // one wherever it has colour). Drawn in the dark pages' two colours alone, a cover of lines and type came out black and white.
  const dark = darkPages()
  const key = dark ? `${src}|dark` : src
  let made = covers.get(key)
  if (!made) {
    made = (async () => {
      const kept = await call<{ image: string; title: string | null } | null>("pdf:cover", src, dark).catch(() => null)
      // A title kept before titles were cleaned ("The Project Gutenberg eBook #38769: …") is cleaned as it is read.
      if (kept) return { image: kept.image, title: (kept.title && cleanTitle(kept.title)) || fallback(name), aspect: await shapeOf(kept.image) }
      // An EPUB's cover is its own picture, read out by main; one with none is drawn as a bound book with its title.
      if (isEpub(src)) return null
      const doc = await loadPdf(src)
      const page = await doc.getPage(1)
      const flat = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: WIDE / flat.width })
      const draw = async (colours: boolean): Promise<HTMLCanvasElement | null> => {
        const canvas = document.createElement("canvas")
        canvas.width = Math.round(viewport.width)
        canvas.height = Math.round(viewport.height)
        const ink = canvas.getContext("2d", { willReadFrequently: dark })
        if (!ink) return null
        // White under the page, as paper: a page with no background of its own is never drawn on black.
        ink.fillStyle = colours ? DARK_PAGE.background : "#fff"
        ink.fillRect(0, 0, canvas.width, canvas.height)
        await page.render({ canvasContext: ink, viewport, canvas, ...(colours ? { pageColors: DARK_PAGE } : {}) }).promise
        return canvas
      }
      const canvas = await draw(false)
      if (!canvas) return null
      const title = await pdfTitle(doc, name)
      learnTitle(src, title)
      if (dark) {
        const night = await draw(true)
        if (!night) return null
        // The true cover kept too (the dark one is kept beside it), for when "Dark pages" is turned off.
        await call("pdf:cover:set", src, canvas.toDataURL("image/jpeg", 0.82), { author: await pdfAuthor(doc), pages: doc.numPages }).catch(() => null)
        keepColour(canvas, night)
        const image = night.toDataURL("image/jpeg", 0.82)
        void call("pdf:cover:set", src, image, {}, true)
        return { image, title, aspect: night.width / night.height }
      }
      const image = canvas.toDataURL("image/jpeg", 0.82)
      void call("pdf:cover:set", src, image, { author: await pdfAuthor(doc), pages: doc.numPages })
      return { image, title, aspect: canvas.width / canvas.height }
    })()
      .catch(() => null)
      .then((made) => (ready.set(key, made), made))
    covers.set(key, made)
  }
  return made
}

/** "Dark pages" is on (paper.ts marks the page). */
const darkPages = (): boolean => document.documentElement.classList.contains("dark-pages")

/** Onto the dark drawing, the true one's pixels wherever they have colour, eased in by how much, so no edge shows. */
function keepColour(day: HTMLCanvasElement, night: HTMLCanvasElement): void {
  const light = day.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, day.width, day.height)
  const ink = night.getContext("2d", { willReadFrequently: true })!
  const out = ink.getImageData(0, 0, night.width, night.height)
  const [a, b] = [light.data, out.data]
  for (let i = 0; i < a.length; i += 4) {
    const chroma = Math.max(a[i], a[i + 1], a[i + 2]) - Math.min(a[i], a[i + 1], a[i + 2])
    // Greys (paper, type, rules) take the dark drawing; from a little colour up, the true one.
    const take = Math.min(1, Math.max(0, (chroma - 24) / 40))
    if (!take) continue
    for (let c = 0; c < 3; c++) b[i + c] = Math.round(b[i + c] * (1 - take) + a[i + c] * take)
  }
  ink.putImageData(out, 0, 0)
}

/** The pages' paper, as pdf.css lays it under every page and cover. */
const PAPER = "#f4ecdb"
const papered = new Map<string, Promise<string>>()

/**
 * A cover on the pages' paper, baked into the picture, for a surface that draws it itself (the
 * Continue reading carousel draws in WebGL, where pdf.css cannot reach): the same multiply as
 * every other cover, so a book never shows white in one place and paper in the next. With "Paper
 * pages" off, the picture as it is.
 */
export function coverOnPaper(image: string): Promise<string> {
  if (!document.documentElement.classList.contains("paper-pages") || darkPages()) return Promise.resolve(image)
  let made = papered.get(image)
  if (!made) {
    made = new Promise<string>((done) => {
      const one = new Image()
      one.onload = () => {
        const canvas = document.createElement("canvas")
        canvas.width = one.naturalWidth
        canvas.height = one.naturalHeight
        const ink = canvas.getContext("2d")
        if (!ink) return done(image)
        ink.fillStyle = PAPER
        ink.fillRect(0, 0, canvas.width, canvas.height)
        ink.globalCompositeOperation = "multiply"
        ink.drawImage(one, 0, 0)
        done(canvas.toDataURL("image/jpeg", 0.86))
      }
      one.onerror = () => done(image)
      one.src = image
    })
    papered.set(image, made)
  }
  return made
}

const fallback = (name: string): string => cleanTitle(name.replace(/\.(pdf|epub)$/i, "")) || name.replace(/\.(pdf|epub)$/i, "") || "PDF"

/** A PDF's cover for a card: null until it is ready, then the picture and the title. One already drawn is there in the first frame, a new book's too. */
export function usePdfCover(src: string | null | undefined, name = ""): PdfCover | null | undefined {
  const [got, setGot] = useState<{ src: string; cover: PdfCover | null } | null>(null)
  // Drawn again when "Dark pages" is turned on or off, so every card follows the reader at once.
  const [dark, setDark] = useState(darkPages)
  useEffect(() => {
    const read = (): void => setDark(darkPages())
    window.addEventListener("haligtree:pdf-dark", read)
    window.addEventListener("storage", read)
    return () => (window.removeEventListener("haligtree:pdf-dark", read), window.removeEventListener("storage", read))
  }, [])
  const key = src && (dark ? `${src}|dark` : src)
  useEffect(() => {
    if (!src || !key) return
    let live = true
    void pdfCover(src, name).then((made) => live && setGot({ src: key, cover: made }))
    return () => void (live = false)
  }, [src, name, key, dark])
  if (!src || !key) return undefined
  return got?.src === key ? got.cover : ready.has(key) ? ready.get(key) : undefined
}
