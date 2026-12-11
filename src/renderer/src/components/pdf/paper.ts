import { useEffect, useState } from "react"

/** Told when "Paper pages" is turned on or off, so every reader and every PDF in a note follows at once. */
const CHANGED = "haligtree:pdf-paper"

// Neither "Paper pages" nor "Dark pages" is said on the page: they change the pages inside a reader (and a PDF open in
// a note), never a book's cover anywhere else (the owner, 6 Dec).

/**
 * "Paper pages", on unless turned off: PDF pages in the app's warm paper rather than white, one
 * setting for the reader, an article and a PDF in a note alike, so a page
 * never reads one way in the reader and another in the note beside it.
 */
export function usePaperPages(): [boolean, (on: boolean) => void] {
  const [paper, setPaper] = useState(() => localStorage.getItem("pdf-paper") !== "0")
  useEffect(() => {
    const read = (): void => setPaper(localStorage.getItem("pdf-paper") !== "0")
    window.addEventListener(CHANGED, read)
    window.addEventListener("storage", read)
    return () => (window.removeEventListener(CHANGED, read), window.removeEventListener("storage", read))
  }, [])
  const set = (on: boolean): void => {
    localStorage.setItem("pdf-paper", on ? "1" : "0")
    window.dispatchEvent(new CustomEvent(CHANGED))
  }
  return [paper, set]
}

/** Told when "Dark pages" is turned on or off. */
const DARKENED = "haligtree:pdf-dark"

/**
 * "Dark pages", as Preview's "Use Dark Appearance for PDF": the page itself
 * in the theme's dark, its text light, its pictures kept true (pdf.js draws
 * text and lines in the colours given and leaves pictures as they are). Off
 * unless turned on; on, it wins over Paper and White. One setting for every reader.
 */
export function useDarkPages(): [boolean, (on: boolean) => void] {
  const [dark, setDark] = useState(() => localStorage.getItem("pdf-dark") === "1")
  useEffect(() => {
    const read = (): void => setDark(localStorage.getItem("pdf-dark") === "1")
    window.addEventListener(DARKENED, read)
    window.addEventListener("storage", read)
    return () => (window.removeEventListener(DARKENED, read), window.removeEventListener("storage", read))
  }, [])
  const set = (on: boolean): void => {
    localStorage.setItem("pdf-dark", on ? "1" : "0")
    window.dispatchEvent(new CustomEvent(DARKENED))
  }
  return [dark, set]
}

/** Told when "Only this page in colour" is turned on or off. */
const ONE_IN_COLOUR = "haligtree:pdf-one-colour"

/**
 * "Only this page in colour": the rail's other thumbnails in grey, so the page you are on stands
 * out at a glance. Off unless turned on; one setting for every reader and every rail.
 */
export function useOneInColour(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(() => localStorage.getItem("pdf-one-colour") === "1")
  useEffect(() => {
    const read = (): void => setOn(localStorage.getItem("pdf-one-colour") === "1")
    window.addEventListener(ONE_IN_COLOUR, read)
    window.addEventListener("storage", read)
    return () => (window.removeEventListener(ONE_IN_COLOUR, read), window.removeEventListener("storage", read))
  }, [])
  const set = (to: boolean): void => {
    localStorage.setItem("pdf-one-colour", to ? "1" : "0")
    window.dispatchEvent(new CustomEvent(ONE_IN_COLOUR))
  }
  return [on, set]
}

/** Told when the page strip's seeking is turned on or off. */
const STRIP_SEEKS = "haligtree:pdf-strip-seeks"

/**
 * The page strip in a book's Details seeks, on unless turned off (the owner, 8 Dec: "add a toggle for those that want to
 * disable the pdf seeking func"): pointed at, a stroke shows its page; pressed, it opens there. Off, the strip only shows
 * where you are and where highlights gather. One setting for every book.
 */
export function usePageStripSeeks(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(() => localStorage.getItem("pdf-strip-seeks") !== "0")
  useEffect(() => {
    const read = (): void => setOn(localStorage.getItem("pdf-strip-seeks") !== "0")
    window.addEventListener(STRIP_SEEKS, read)
    window.addEventListener("storage", read)
    return () => (window.removeEventListener(STRIP_SEEKS, read), window.removeEventListener("storage", read))
  }, [])
  const set = (to: boolean): void => {
    localStorage.setItem("pdf-strip-seeks", to ? "1" : "0")
    window.dispatchEvent(new CustomEvent(STRIP_SEEKS))
  }
  return [on, set]
}

/** How pages look, one choice of three as Preview's: "Paper pages", "White pages" or "Dark pages". */
export type PageLook = "paper" | "white" | "dark"
export const LOOKS: { id: PageLook; label: string }[] = [
  { id: "paper", label: "Paper pages" },
  { id: "white", label: "White pages" },
  { id: "dark", label: "Dark pages" },
]
export function usePageLook(): [PageLook, (to: PageLook) => void] {
  const [paper, setPaper] = usePaperPages()
  const [dark, setDark] = useDarkPages()
  const look: PageLook = dark ? "dark" : paper ? "paper" : "white"
  const set = (to: PageLook): void => {
    setDark(to === "dark")
    if (to !== "dark") setPaper(to === "paper")
  }
  return [look, set]
}

/** The colours a dark page is drawn in: the dark theme's ground and ink. */
export const DARK_PAGE = { background: "#1c1a17", foreground: "#e9e3d7" }
/** Each page look for a book set in type (the EPUB reader): its paper and its ink. The paper is pdf.css's, the dark page DARK_PAGE. */
export const PAGE_COLOURS: Record<PageLook, { background: string; foreground: string }> = {
  paper: { background: "#f4ecdb", foreground: "#2b261f" },
  white: { background: "#ffffff", foreground: "#1d1d1f" },
  dark: DARK_PAGE,
}

/** How a book's pages are laid out, as Preview offers them: kept per book. */
export type PageLayout = "continuous" | "single" | "spread"
export const LAYOUTS: { id: PageLayout; label: string }[] = [
  { id: "continuous", label: "Continuous scroll" },
  { id: "single", label: "Single page" },
  { id: "spread", label: "Two pages" },
]
const layoutOf = (src: string): PageLayout => {
  const kept = localStorage.getItem(`pdf-layout:${src}`)
  return kept === "single" || kept === "spread" ? kept : "continuous"
}
export function usePageLayout(src: string): [PageLayout, (to: PageLayout) => void] {
  const [got, setGot] = useState(() => ({ src, layout: layoutOf(src) }))
  const layout = got.src === src ? got.layout : layoutOf(src)
  const set = (to: PageLayout): void => {
    localStorage.setItem(`pdf-layout:${src}`, to)
    setGot({ src, layout: to })
  }
  return [layout, set]
}
