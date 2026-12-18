import { useEffect, useState } from "react"
import { call } from "@/lib/haligtree"
import { bookName, cleanTitle } from "@/lib/clean-title"
import { innerTitle, loadPdf, pdfAuthor } from "./pdf-pages"
import { isEpub, learnTitle } from "./pdf-reader"

/** A PDF's cover and its own title, as every card of it shows them. */
export type PdfCover = { image: string; title: string; /** Width over height, read once the picture is decoded: a box sized by it never changes shape as it draws. */ aspect: number }

/** A cover as drawn, with the title written inside the file (or nothing): the same for every name the file is kept under. */
type Drawn = { image: string; kept: string; aspect: number }
/** Asked once per PDF per window: every card of the same book shares the answer. */
const covers = new Map<string, Promise<Drawn | null>>()
/** The answers already in, so a card drawn after them has its cover in its first frame, never a frame later. */
const ready = new Map<string, Drawn | null>()
/** Each cover with the name of where it is kept, made once per name, so a card is handed the same answer each time. */
const named = new Map<string, PdfCover>()
/** A cover called as the book is where it was kept under `name` (bookName): one file under two names is called by each. */
const withName = (src: string, name: string, drawn: Drawn | null): PdfCover | null => {
  if (!drawn) return null
  const key = `${src}|${name}`
  const title = bookName(src, name, drawn.kept)
  let one = named.get(key)
  if (!one || one.image !== drawn.image || one.title !== title) named.set(key, (one = { image: drawn.image, title, aspect: drawn.aspect }))
  return one
}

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
 * A PDF's first page as a picture, with what the book is called where it was kept
 * under `name` (bookName). Kept in the book's store the first time it is drawn,
 * so after that it is there at once, on every card and in every window.
 */
export function pdfCover(src: string, name = ""): Promise<PdfCover | null> {
  return drawnCover(src).then((drawn) => withName(src, name, drawn))
}

function drawnCover(src: string): Promise<Drawn | null> {
  // Always the book's own first page: "Dark pages" changes the pages inside the reader, never a cover anywhere
  // (the owner, 6 Dec: dark pages "then affects all book covers outside of the app. remove that").
  let made = covers.get(src)
  if (!made) {
    made = (async () => {
      const kept = await call<{ image: string; title: string | null } | null>("pdf:cover", src).catch(() => null)
      // A title kept before titles were cleaned ("The Project Gutenberg eBook #38769: …") is cleaned as it is read.
      if (kept) return { image: kept.image, kept: (kept.title && cleanTitle(kept.title)) || "", aspect: await shapeOf(kept.image) }
      // An EPUB's cover is its own picture, read out by main; one with none is drawn as a bound book with its title.
      if (isEpub(src)) return null
      const doc = await loadPdf(src)
      const page = await doc.getPage(1)
      const flat = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: WIDE / flat.width })
      const canvas = document.createElement("canvas")
      canvas.width = Math.round(viewport.width)
      canvas.height = Math.round(viewport.height)
      const ink = canvas.getContext("2d")
      if (!ink) return null
      // White under the page, as paper: a page with no background of its own is never drawn on black.
      ink.fillStyle = "#fff"
      ink.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvasContext: ink, viewport, canvas }).promise
      const title = await innerTitle(doc)
      learnTitle(src, title)
      const image = canvas.toDataURL("image/jpeg", 0.82)
      void call("pdf:cover:set", src, image, { author: await pdfAuthor(doc), pages: doc.numPages })
      return { image, kept: title, aspect: canvas.width / canvas.height }
    })()
      .catch(() => null)
      .then((made) => (ready.set(src, made), made))
    covers.set(src, made)
  }
  return made
}

/** A PDF's cover for a card: null until it is ready, then the picture and the title. One already drawn is there in the first frame, a new book's too. */
export function usePdfCover(src: string | null | undefined, name = ""): PdfCover | null | undefined {
  const [got, setGot] = useState<{ src: string; cover: PdfCover | null } | null>(null)
  useEffect(() => {
    if (!src) return
    let live = true
    void pdfCover(src, name).then((made) => live && setGot({ src, cover: made }))
    return () => void (live = false)
  }, [src, name])
  if (!src) return undefined
  return got?.src === src ? got.cover : ready.has(src) ? withName(src, name, ready.get(src) ?? null) : undefined
}
