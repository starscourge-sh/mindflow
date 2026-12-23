import { host } from "@/lib/host"
import type { Editor, JSONContent } from "@tiptap/core"
import { cut } from "../../../main/clip"
import { marginMark, withBlockMarks, withMarginNotes } from "../../../main/blocks"
import { currentTheme, isLight } from "@/lib/theme"
import { blocksOf } from "@/extensions/long-document"
import { haligtree } from "@/lib/haligtree"
import { citeLook } from "@/lib/cite"
import { noteToDocx } from "@/lib/docx"
import { paperSheet } from "../../../main/picture-paper"
import turnedSheet from "@/components/image/picture-turned.css?raw"

/** A document as Markdown, written by an editor's own serializer: its own document, or any other of the same kind
 * (a note whose editor is not open). Through the manager: `getMarkdown` is a command on the editor, but the
 * serializer is what turns a document into text. */
export const markdownOf = (editor: Editor, doc: JSONContent): string => {
  // A margin note goes out on the line it stands beside (main/blocks.ts). Its place is held in the words while the
  // serializer runs, which would write its brackets as plain letters, and the note is written in after.
  const notes: string[] = []
  const held = withMarginNotes(doc, (note) => `\uE000${notes.push(note) - 1}\uE001`)
  // A line a link lands on ends in its `^id`, as Obsidian writes one.
  return (editor.storage.markdown.manager.serialize(withBlockMarks(held)) as string).replace(/\uE000(\d+)\uE001/g, (_, n: string) => marginMark(notes[Number(n)] ?? ''))
}

/** The editor's document as Markdown. */
export const toMarkdown = (editor: Editor): string => markdownOf(editor, editor.getJSON())

type ExportFormat = "markdown" | "pdf" | "docx"

/** What each format is called and what it is saved as: Markdown, PDF and Word. */
export const EXPORTS: Array<{ format: ExportFormat; label: string; extension: string }> = [
  { format: "markdown", label: "Markdown", extension: "md" },
  { format: "pdf", label: "PDF", extension: "pdf" },
  { format: "docx", label: "Word", extension: "docx" },
]

/**
 * The document's HTML with each graph and drawing as the picture you see, not the empty box their plain HTML is
 * (10 Nov: a graph exported to PDF or HTML was a blank space). A graph is its canvas, with its formulas under it; a
 * drawing is its picture. In the dark theme they are drawn light on dark, so they are turned for white paper.
 */
export function withPictures(editor: Editor): string {
  const page = document.createElement("template")
  page.innerHTML = editor.getHTML()
  // The class every paragraph and heading is drawn with (haligtree-editor.tsx) is the page's, not the note's.
  page.content.querySelectorAll(".mf-p, .mf-h").forEach((one) => (one.classList.remove("mf-p", "mf-h"), one.classList.length || one.removeAttribute("class")))
  const dark = !isLight(currentTheme())
  const turn = dark ? ' style="filter:invert(1) hue-rotate(180deg)"' : ""
  // Asked of every block, on the page or not: a long note keeps its far blocks off the page (extensions/long-document.ts).
  const shown = (selector: string): Element[] => blocksOf(editor.view).flatMap((block) => [...(block.matches(selector) ? [block] : []), ...block.querySelectorAll(selector)])
  const graphs = shown(".mf-graph-frame canvas") as HTMLCanvasElement[]
  page.content.querySelectorAll<HTMLElement>("div[data-graph]").forEach((box, at) => {
    const canvas = graphs[at]
    if (!canvas?.width) return
    const formulas = (() => { try { return (JSON.parse(box.getAttribute("data-expressions") ?? "[]") as Array<{ text?: string }>).map((one) => one.text ?? "").filter(Boolean) } catch { return [] } })()
    const figure = document.createElement("figure")
    figure.innerHTML = `<img alt="A graph of ${formulas.join(", ").replace(/"/g, "&quot;") || "formulas"}"${turn}>` + (formulas.length ? `<figcaption></figcaption>` : "")
    figure.querySelector("img")!.src = canvas.toDataURL("image/png")
    const caption = figure.querySelector("figcaption")
    if (caption) caption.textContent = formulas.join("   ")
    if (box.dataset.caption) figure.dataset.caption = box.dataset.caption
    box.replaceWith(figure)
  })
  const drawings = shown(".tiptap-excalidraw-preview svg")
  page.content.querySelectorAll<HTMLElement>("div[data-excalidraw]").forEach((box, at) => {
    const svg = drawings[at]
    if (!svg) return
    const figure = document.createElement("figure")
    figure.innerHTML = `<img alt="A drawing"${turn}>`
    figure.querySelector("img")!.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.outerHTML)}`
    if (box.dataset.caption) figure.dataset.caption = box.dataset.caption
    box.replaceWith(figure)
  })
  // A caption is a line the page draws under its picture, film, graph or drawing (extensions/caption.ts), so it is written under it here.
  page.content.querySelectorAll<HTMLElement>("[data-caption]").forEach((picture) => {
    const line = document.createElement("figcaption")
    line.textContent = picture.dataset.caption ?? ""
    delete picture.dataset.caption
    if (picture.matches("figure")) return picture.append(line)
    const figure = document.createElement("figure")
    picture.replaceWith(figure)
    figure.append(picture, line)
  })
  // First, as it writes on the pictures themselves.
  const sheet = turnedOnPaper(page.content, shown("img"))
  return page.innerHTML + sheet
}

/**
 * Pictures turned, mirrored or shown as a taped print are drawn on paper by the note's own sheet
 * (image/picture-turned.css), so the two never differ: each carries its shape, for the room it takes, and the sheet
 * comes with them only when a picture needs it.
 */
function turnedOnPaper(page: DocumentFragment, shown: Element[]): string {
  const pictures = [...page.querySelectorAll<HTMLImageElement>("img:is([data-turn], [data-mirror], [data-print])")]
  if (!pictures.length) return ""
  for (const one of pictures) {
    const src = one.getAttribute("src") ?? ""
    const drawn = shown.find((img): img is HTMLImageElement => img instanceof HTMLImageElement && [src, one.dataset.painted, one.dataset.cutout].includes(img.getAttribute("src") ?? undefined))
    for (const name of ["--mf-turn-shape", "--mf-pic-w"]) {
      const value = drawn?.style.getPropertyValue(name)
      if (value) one.style.setProperty(name, value)
    }
    if (one.dataset.print !== undefined) one.style.setProperty("--mf-print-face", `url(${JSON.stringify(src)})`)
    // Its file goes out whole, its own subject never cut from it: on its card, if it is a print.
    delete one.dataset.cutoutOn
    delete one.dataset.sticker
    delete one.dataset.paintedOn
    // The room it takes turned is kept at the top of a sheet too, where a margin is dropped and it hung off the one before.
    const room = document.createElement("div")
    room.dataset.pictureRoom = ""
    one.replaceWith(room)
    room.append(one)
  }
  return `<style>${paperSheet(turnedSheet)}</style>`
}

/** A filename that will not upset a file manager. */
const safe = (name: string): string =>
  cut((name.trim() || "New note").replace(/[\\/:*?"<>|]/g, "-"), 80)

/**
 * Save the document, in whatever shape the caller wants it.
 *
 * Three of the four are produced here and written by the main process, which
 * only ever puts bytes on disk. PDF is the exception: the renderer hands over
 * HTML and Chromium lays it out, because nothing in here can paginate.
 *
 * Resolves false when the save dialog was dismissed, which is not an error.
 */
export async function exportDocument(
  editor: Editor,
  format: ExportFormat,
  title = "Untitled"
): Promise<boolean> {
  const { extension } = EXPORTS.find((one) => one.format === format) ?? {
    extension: "txt",
  }
  const name = `${safe(title)}.${extension}`

  // A host with no PDF renderer simply has no PDF: the slash menu leaves the
  // entry out, and this is the other end of that.
  if (format === "pdf") return (await host().exportPdf?.(name, withPictures(editor))) ?? false
  // Word: its citations in the style chosen in Settings › Writing › Citations, as Word's own footnotes if chosen.
  if (format === "docx") {
    const settings = await haligtree.settings().catch(() => null)
    const bytes = noteToDocx(editor.getJSON(), title, settings?.citeStyle ?? citeLook.style, settings?.citeMode ?? citeLook.mode)
    return (await host().exportBytes?.(name, bytes)) ?? false
  }

  // Markdown. JSON and HTML are not offered (cut list #117): "Publish as a website…" makes HTML.
  return (await host().exportText?.(name, toMarkdown(editor))) ?? false
}
