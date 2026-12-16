import { useMemo } from "react"
import { pageParts } from "./pdf-labels"
import { useLive } from "@/lib/haligtree"
import { chime } from "@/lib/sound"
import { openPdf } from "./pdf-reader"
import { pdfCover } from "./pdf-cover"
import { scrubbedPage } from "./pdf-peek"
import { PictureRow } from "@/components/haligtree/picture-row"
import { readLibrary, type Book } from "./book-head"
import { titleOf } from "./book-menu"
import { useBookMenu } from "../haligtree/reading/use-reading"
import { heroOpen } from "@/lib/hero"
import { clothOf, inked } from "@/components/haligtree/book-box"
import { PALE_HUES, plainHue } from "@/components/haligtree/reading/spine"

/**
 * A book whose first page cannot be drawn (the file gone, or one pdf.js cannot read) gets the cover the Books page draws
 * for it (reading/book-card.tsx): its cloth taken from its title, the title set on it. The row takes pictures, so it is drawn
 * as one. Blank white cards stood in its place on Home (13 Dec: six of them, "Ten Caesars", "Nietzsche's Values").
 */
function drawnCover(title: string): string | null {
  const hue = plainHue(title)
  const pale = PALE_HUES.has(hue)
  // The theme's colours, as the page has them now: read off an element, for the canvas takes no var().
  const probe = document.createElement("span")
  document.body.append(probe)
  probe.style.color = clothOf(hue)
  const cloth = getComputedStyle(probe).color
  probe.style.color = inked(hue, pale ? 0.25 : 0.94, pale ? 0.05 : 0.03)
  const ink = getComputedStyle(probe).color
  const font = getComputedStyle(document.documentElement).getPropertyValue("--mf-display").trim() || "Georgia, serif"
  probe.remove()
  const [w, h] = [360, 500]
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const pen = canvas.getContext("2d")
  if (!pen) return null
  pen.fillStyle = cloth
  pen.fillRect(0, 0, w, h)
  pen.fillStyle = ink
  pen.font = `600 34px ${font}`
  pen.textBaseline = "top"
  // The title, word by word onto lines no wider than the cover's middle, at most five.
  const lines: string[] = []
  for (const word of title.split(/\s+/)) {
    const last = lines.at(-1)
    if (last && pen.measureText(`${last} ${word}`).width <= w - 72) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  lines.slice(0, 5).forEach((line, at) => pen.fillText(line, 36, 48 + at * 42, w - 72))
  return canvas.toDataURL("image/png")
}

/**
 * Home's "Continue reading": the books you are part way through, last read
 * first, each its cover, title and how far you are, opening at your page.
 * Nothing at all when there is no book on the go.
 */
export function ContinueReading({ heading, extra = [] }: { heading: (count: number) => React.ReactNode; /** Other things left part way (an article, a Review sitting, a draft), after the books. */ extra?: React.ReactNode[] }): React.JSX.Element | null {
  const all = useLive(readLibrary, [] as Book[])
  const going = useGoing(all)
  if (!going.length && !extra.length) return null
  return (
    // On the page's one left edge, as every other part of Home (px-5, as "Lately"): a wider page gave it 12px more (the owner, 27 Nov: "look at 3 and 4").
    <section className="flex flex-col gap-3 px-5" data-continue-reading>
      {/* Over the row: a tilted cover drawn past the row's top lay on "Show all" in a narrow pane (13 Dec, test frames). */}
      <div className="relative z-20">{heading(going.length + extra.length)}</div>
      {going.length > 0 && <ReadingRow going={going} />}
      {extra.length > 0 && <div className="continue-reading">{extra}</div>}
    </section>
  )
}

/** The books part way through, last read first. */
const useGoing = (all: Book[]): Book[] =>
  useMemo(() => all.filter((one) => one.readAt && one.page && one.pages && one.page < one.pages).sort((a, b) => b.readAt!.localeCompare(a.readAt!)), [all])

/** A book's cover as a page is shaped, before it is drawn. */
const COVER_SHAPE = 0.72

/**
 * The books part way through as a row of covers flowing through glass (Flex
 * Carousel), each with its title and "p. 134 of 336"; a click opens the book
 * at that page: its ribbon when one is laid, else where you left off, the one number both say (the owner, 29 Nov:
 * "the preview advertises a page that when i click is not the one that is opened"). Covers are drawn only as they near the view.
 */
function ReadingRow({ going }: { going: Book[] }): React.JSX.Element {
  // The Books page's one menu, so a book offers the same lines here as on its shelf (pin, want to read, collections).
  const bookMenu = useBookMenu()
  // A book whose printed numbers differ from the file's says which is which: "p. 29 · 53 of 535 in the file", never a
  // bare second number beside "p. 247 of 423" (3 Dec pass).
  const items = useMemo(
    () => going.map((one) => ({ id: one.src, pdf: { src: one.src, name: one.name }, src: () => pdfCover(one.src, one.name).then((cover) => cover?.image ?? drawnCover(titleOf(one)), () => drawnCover(titleOf(one))), title: titleOf(one), noteLead: pageParts(one.src, (one.ribbon ?? one.page)!, one.pages!).lead, note: `${((p) => `${p.lead}${p.rest.startsWith('of') ? ' ' : ' · '}${p.rest}${p.rest.startsWith('of') ? '' : ' in the file'}`)(pageParts(one.src, (one.ribbon ?? one.page)!, one.pages!))}${one.finishBy ? `\nDone by ${new Date(`${one.finishBy}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : ""}`, aspect: COVER_SHAPE })),
    [going]
  )
  return (
    <div data-reading-row className="-mx-2">
      <PictureRow items={items} height={250} bleed={8} cardHeight={0.72} direct label="Continue reading" menuFor={(at) => bookMenu(going[at])}
        onOpen={(at, from) => {
          const one = going[at]
          if (!one) return
          chime("open")
          // At the page the cover shows under the pointer (it leafs through as you hover, pdf-peek.tsx): clicked while
          // showing p. 301, it opened at the ribbon's p. 29 (the owner, 29 Nov).
          const page = scrubbedPage(one.src) ?? one.ribbon ?? one.page ?? undefined
          heroOpen(from, () => openPdf(one.src, one.name, page))
        }}
      />
    </div>
  )
}
