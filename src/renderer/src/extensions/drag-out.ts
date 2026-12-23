import { Extension } from "@tiptap/core"
import { Plugin, PluginKey } from "@tiptap/pm/state"
import type { EditorView } from "@tiptap/pm/view"
import { host } from "@/lib/host"
import { carryAway, carryByBody, qaCarry } from "@/lib/block-carry"

const STORED = /^haligtree:\/\/assets\//

type Api = { dragOut?: (src: string, name: string, face?: string) => void }
const api = (): Api | undefined => (window as { api?: Api }).api

/** The block at a node's own DOM, when it is the kind looked for (any block taken whole by its body, for none named). */
export function blockAt(view: EditorView, dom: Element, type?: string): number | null {
  const at = view.posAtDOM(dom, 0)
  for (const pos of [at, at - 1]) {
    if (pos < 0) continue
    const node = view.state.doc.nodeAt(pos)
    if (type ? node?.type.name === type : node?.isBlock && node.isAtom && node.type.spec.draggable && view.nodeDOM(pos) === dom) return pos
  }
  return null
}

/**
 * Any other block a person takes by its body (a link's card, an embedded note, a picture's empty place, a film): the
 * one whose own box the drag starts in. It is carried as a picture is, never by the editor's own drop line.
 */
function wholeAt(view: EditorView, target: Element): number | null {
  for (let el = target.closest("[draggable=true]"); el && view.dom.contains(el); el = el.parentElement?.closest("[draggable=true]") ?? null) {
    const pos = blockAt(view, el)
    if (pos != null) return pos
  }
  return null
}

/**
 * What follows the pointer for a file card: a small card in the theme's own
 * paper and accent, with the kind's mark (a waveform for a voice note, a play
 * mark for a film, a page for a PDF or any other file) and the file's name,
 * as a PNG for the system drag. Pictures carry themselves (main/index.ts).
 */
function faceOf(card: Element, name: string): string | undefined {
  const scale = 2
  const width = 240
  const height = 44
  const canvas = document.createElement("canvas")
  canvas.width = width * scale
  canvas.height = height * scale
  const pen = canvas.getContext("2d")
  if (!pen) return undefined
  // The theme's colours, read off one element that wears them.
  const probe = document.createElement("span")
  probe.className = "bg-popover text-popover-foreground border-primary"
  probe.style.cssText = "position:fixed;left:-9999px;border-width:1px;border-style:solid"
  card.append(probe)
  const look = getComputedStyle(probe)
  const paper = look.backgroundColor
  const ink = look.color
  const accent = look.borderTopColor
  const font = getComputedStyle(card).fontFamily
  probe.remove()
  pen.scale(scale, scale)
  pen.beginPath()
  pen.roundRect(0.5, 0.5, width - 1, height - 1, 10)
  pen.fillStyle = paper
  pen.fill()
  pen.strokeStyle = accent
  pen.lineWidth = 1
  pen.stroke()
  pen.fillStyle = accent
  pen.lineWidth = 1.6
  pen.lineCap = "round"
  pen.lineJoin = "round"
  const x = 14
  const mid = height / 2
  if (card.classList.contains("is-audio")) {
    ;[5, 11, 16, 9, 13, 6].forEach((tall, i) => {
      pen.beginPath()
      pen.moveTo(x + 1 + i * 3.4, mid - tall / 2)
      pen.lineTo(x + 1 + i * 3.4, mid + tall / 2)
      pen.stroke()
    })
  } else if (card.querySelector("video")) {
    pen.beginPath()
    pen.moveTo(x + 4, mid - 8)
    pen.lineTo(x + 17, mid)
    pen.lineTo(x + 4, mid + 8)
    pen.closePath()
    pen.fill()
  } else {
    // A page with its corner folded.
    pen.beginPath()
    pen.moveTo(x + 3, mid - 9)
    pen.lineTo(x + 12, mid - 9)
    pen.lineTo(x + 17, mid - 4)
    pen.lineTo(x + 17, mid + 9)
    pen.lineTo(x + 3, mid + 9)
    pen.closePath()
    pen.moveTo(x + 12, mid - 9)
    pen.lineTo(x + 12, mid - 4)
    pen.lineTo(x + 17, mid - 4)
    pen.stroke()
  }
  pen.fillStyle = ink
  pen.font = `500 13px ${font}`
  pen.textBaseline = "middle"
  const room = width - 44 - 14
  let words = name || "File"
  if (pen.measureText(words).width > room) {
    while (words.length > 1 && pen.measureText(`${words}…`).width > room) words = words.slice(0, -1)
    words = `${words.trimEnd()}…`
  }
  pen.fillText(words, 44, mid + 0.5)
  return canvas.toDataURL("image/png")
}

/**
 * A picture or file card taken by its body. Inside the window it is the note's own carry, as its grip's is, begun from
 * the thing itself (lib/block-carry.tsx `carryByBody`): the picture in hand as the note shows it, the blocks making
 * way where it would land; let go there, it moves, and nothing is added. Once the pointer leaves the window it goes
 * out to the app it lands in (Finder, a chat, a browser, a bug tracker) as the real file, under its own name, by the
 * system's drag, which begins only then: a move inside a note never wakes another app's drop shelf, and never shows
 * the system's see-through copy of the file.
 *
 * Any other block taken by its body (a link's card, an embedded note), and a picture not kept in the app, goes by the
 * browser's own drag, heard over the note by `carryAway`.
 */
function dragStarted(view: EditorView, event: DragEvent): void {
  // Begun already from the pointer (`byPointer`, below): the browser's own drag, come late, is only kept out.
  if (document.documentElement.dataset.blockCarry !== undefined) return void event.preventDefault()
  const target = event.target instanceof Element ? event.target : null
  // The note's own blocks only: never the grip (lib/block-carry.tsx), nor words dragged inside a note embedded in it.
  qaCarry({ at: "drag began", on: target ? `${target.tagName.toLowerCase()}${typeof target.className === "string" && target.className ? `.${target.className.trim().split(/\s+/).join(".")}` : ""}` : "nothing" })
  if (!target || target.closest(".tiptap-drag-handle") || target.closest(".ProseMirror") !== view.dom) return qaCarry({ at: "drag refused", why: !target ? "no element" : target.closest(".tiptap-drag-handle") ? "on the grip" : "not this note's own block" })
  // A picture: its own <img>, named by its caption or alt words.
  const img = target instanceof HTMLImageElement ? target : null
  // A card: the drag starts on the node view's own wrapper, just outside it.
  const card = target.closest(".tiptap-attachment") ?? target.querySelector(":scope > .tiptap-attachment")
  const pos = (img && blockAt(view, img, "image")) ?? (card && blockAt(view, card, "attachment")) ?? wholeAt(view, target)
  if (pos == null) return qaCarry({ at: "drag refused", why: "no block found for the element" })
  const node = view.state.doc.nodeAt(pos)!
  // Only a picture or a file kept in the app goes out as a file of its own: the page's own host hands it over, or
  // Haligtree's bridge where an editor (the box, a sticky) was given none. Anything else (a link's card, a picture on
  // the web) goes by the browser's own drag.
  const out = host().dragOut ?? api()?.dragOut
  const src: string = node.attrs.src ?? ""
  if (!["image", "attachment"].includes(node.type.name) || !out || !STORED.test(src)) {
    qaCarry({ at: "browser's own drag", why: !["image", "attachment"].includes(node.type.name) ? `a ${node.type.name}` : !out ? "no way out to other apps" : `not kept in the app: ${src.slice(0, 40)}` })
    return carryAway(view, pos)
  }
  const name = img ? img.getAttribute("alt") || img.getAttribute("title") || "" : node.attrs.name ?? ""
  // A file card's picture of itself for the system's drag, drawn now, while the card stands in the note.
  const face = card && !img ? faceOf(card, name) : undefined
  // The browser's drag never starts: the pointer carries it from here, and the system's drag waits for the window's edge.
  event.preventDefault()
  if (carryByBody(view, pos, event.clientX, event.clientY, event.altKey, () => out(src, name, face))) return
  // A note that cannot be changed carries nothing, but its picture still goes out: the system's drag at once, as it was.
  carryAway(view, pos)
  out(src, name, face)
}

/**
 * A picture kept in the app, pressed and moved: its carry begins from the pointer, as the grip's does. Waiting for the
 * browser's own drag to start it, a press on a picture at times never began to be carried at all: the browser heard the
 * press and the moves and never started its drag (crowd, 18 Dec: the creature's picture by its bottom half, Mnemosyne's
 * painting by its top half, no drag start in the window's own log). A press alone still picks the picture.
 */
function byPointer(view: EditorView): () => void {
  let down: { img: HTMLImageElement; x: number; y: number; alt: boolean } | null = null
  const press = (event: PointerEvent): void => {
    down = null
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || !view.editable) return
    const img = event.target instanceof HTMLImageElement ? event.target : null
    // The note's own pictures only: never a sticker or anything else drawn over the words, which carry themselves.
    if (!img || img.closest(".ProseMirror") !== view.dom || img.closest("[data-sticker], .ProseMirror-widget, .tiptap-drag-handle") || !STORED.test(img.getAttribute("src") ?? "")) return
    down = { img, x: event.clientX, y: event.clientY, alt: event.altKey }
  }
  const move = (event: PointerEvent): void => {
    if (!down) return
    if (!(event.buttons & 1)) return void (down = null)
    if (Math.hypot(event.clientX - down.x, event.clientY - down.y) < 5) return
    const { img, x, y, alt } = down
    down = null
    if (document.documentElement.dataset.blockCarry !== undefined) return
    const pos = blockAt(view, img, "image")
    if (pos == null) return
    const out = host().dragOut ?? api()?.dragOut
    const node = view.state.doc.nodeAt(pos)
    if (!out || !node) return
    const src: string = node.attrs.src ?? ""
    const name = img.getAttribute("alt") || img.getAttribute("title") || ""
    qaCarry({ at: "taken by the pointer", pos })
    carryByBody(view, pos, x, y, alt, () => out(src, name))
  }
  const up = (): void => void (down = null)
  view.dom.addEventListener("pointerdown", press, true)
  window.addEventListener("pointermove", move, true)
  window.addEventListener("pointerup", up, true)
  return () => {
    view.dom.removeEventListener("pointerdown", press, true)
    window.removeEventListener("pointermove", move, true)
    window.removeEventListener("pointerup", up, true)
  }
}

export const DragOut = Extension.create({
  name: "dragOut",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("dragOut"),
        // Heard on the way down, before a block's own view keeps a drag begun inside it from the editor (a link's card
        // dragged by its words or picture): the editor's own drop line and drop would take it as something new.
        view: (view) => {
          const heard = (event: DragEvent): void => dragStarted(view, event)
          view.dom.addEventListener("dragstart", heard, true)
          const unpoint = byPointer(view)
          return { destroy: () => (view.dom.removeEventListener("dragstart", heard, true), unpoint()) }
        },
        // The system's drag begun above: the editor's own drag stays out of it.
        props: { handleDOMEvents: { dragstart: (_view, event) => event.defaultPrevented } },
      }),
    ]
  },
})
