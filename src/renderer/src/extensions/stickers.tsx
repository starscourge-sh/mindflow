import { Extension, type Editor } from "@tiptap/core"
import type { Node as PMNode } from "@tiptap/pm/model"
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state"
import { AttrStep } from "@tiptap/pm/transform"
import { closeHistory, redoDepth, redoNoScroll, undoDepth, undoNoScroll } from "@tiptap/pm/history"
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view"
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"
import { flushSync } from "react-dom"
import { createRoot, type Root } from "react-dom/client"

import { BLOCK_TYPES } from "@/extensions/block-ids"
import { keepPicture, keptPicture } from "@/extensions/image-drop"
import { RowMenu, type RowItem } from "@/components/haligtree/row-menu"
import { Island, Tip, refuse, toast, whyFailed } from "@/components/haligtree/ui"
import { ImagePlus, X } from "lucide-react"
import { tipped } from "@/lib/lazy-root"
import { busyOver, pictureAt } from "@/components/image/picture-busy"
import { makeHands, turnOver, type Axis, type Held } from "@/components/image/picture-hands"
import { mirrored, mirrorSaid, near, nextFive, shortWay, turnSaid, type Mirror } from "@/lib/picture-hand"
import { FLOAT } from "@/lib/float"
import { chime } from "@/lib/sound"
import { host } from "@/lib/host"
import { isKey, keySaid } from "@/lib/keys"
import { pickFiles } from "@/lib/pick-files"
import { haligtree } from "@/lib/haligtree"
import { EASING, SETTLE, motionOff, still } from "@/lib/motion"
import { undoIn as undoOf } from "@/lib/undo-in"
import "@/lib/carry-cursor"
import "@/components/haligtree/stickers.css"

/**
 * Stickers: a picture stuck over a note, as a commonplace book's pages carry cut-out skulls, bats and eyes of Horus
 * over the writing (the owner, 5 Dec). Never in the text's flow: each is kept on the line it was dropped over, as that
 * line's `stickers` (where it sits from the line's top left, its width, its turn and its layer), so it scrolls with the
 * line and stays beside it when words above it change. A line taken away hands its stickers to the nearest line left.
 * Drawn with a die-cut white edge round the picture's own shape and a soft contact shadow (stickers.css). Brought in
 * by "/sticker", from the book's sticker shelf or a new picture; a picture with a plain background is lifted from it
 * on this Mac (Vision, main/labels.ts), never by a service. Only how the note is drawn: copying its words copies none,
 * and Markdown leaves them out.
 */

export type Sticker = { id: string; src: string; x: number; y: number; w: number; r: number; z: number; /** Which way round, when it was mirrored. */ mirror?: Mirror }

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    stickers: {
      /** “/sticker”: the shelf beside the caret, to stick one on. */
      openStickerShelf: () => ReturnType
    }
  }
}

const KEY = new PluginKey<DecorationSet>("stickers")
const newId = (): string => `s${Math.random().toString(36).slice(2, 9)}`
const listOf = (node: PMNode | null | undefined): Sticker[] => (Array.isArray(node?.attrs?.stickers) ? (node!.attrs.stickers as Sticker[]) : [])
const isHost = (node: PMNode): boolean => BLOCK_TYPES.includes(node.type.name)

/** Every sticker in the note with the line holding it. */
function allStickers(doc: PMNode): { sticker: Sticker; pos: number }[] {
  const found: { sticker: Sticker; pos: number }[] = []
  doc.descendants((node, pos) => {
    if (isHost(node)) for (const sticker of listOf(node)) found.push({ sticker, pos })
    return !node.isTextblock
  })
  return found
}

/** The line nearest `pos` that can hold a sticker: the one round it, else the closest before, else after. */
function hostNear(doc: PMNode, pos: number): number | null {
  const at = Math.max(0, Math.min(pos, doc.content.size))
  const $pos = doc.resolve(at)
  for (let depth = $pos.depth; depth > 0; depth--) if (isHost($pos.node(depth))) return $pos.before(depth)
  let before: number | null = null
  let after: number | null = null
  doc.descendants((node, p) => {
    if (after != null) return false
    if (isHost(node)) {
      if (p <= at) before = p
      else after = p
    }
    return !node.isTextblock
  })
  return before ?? after
}

/** A transaction that changes the stickers of lines: each line's new list, by where it is. */
function setOn(tr: Transaction, pos: number, list: Sticker[]): Transaction {
  return tr.step(new AttrStep(pos, "stickers", list.length ? list : null))
}

/** The stickers' drawing, a host span at each line's start, re-made only where a sticker was touched. */
function draw(doc: PMNode): DecorationSet {
  const decorations: Decoration[] = []
  doc.descendants((node, pos) => {
    if (!isHost(node)) return true
    const list = listOf(node)
    if (list.length) {
      decorations.push(Decoration.node(pos, pos + node.nodeSize, { class: "hg-has-stickers" }))
      for (const sticker of list)
        decorations.push(Decoration.widget(pos + 1, (view) => mount(view, sticker.id), { key: `sticker-${sticker.id}`, side: -1, ignoreSelection: true, stopEvent: () => true, destroy: unmount }))
    }
    return false
  })
  return DecorationSet.create(doc, decorations)
}

/** Whether a transaction could have added, moved or taken a sticker, read from its steps alone (a keystroke touches none). */
function touches(tr: Transaction): boolean {
  return tr.steps.some((step, index) => {
    if (step instanceof AttrStep) return (step as unknown as { attr: string }).attr === "stickers"
    const json = step.toJSON() as { from?: number; to?: number }
    const slice = (step as unknown as { slice?: { content: { descendants: (f: (n: PMNode) => boolean | void) => void } } }).slice
    let found = false
    slice?.content.descendants((node) => {
      if (found) return false
      if (listOf(node).length) found = true
      return !node.isTextblock
    })
    if (found || json.from == null || json.to == null || json.from === json.to) return found
    tr.docs[index].nodesBetween(json.from, json.to, (node) => {
      if (found) return false
      if (listOf(node).length) found = true
      return !node.isTextblock
    })
    return found
  })
}

// --- The live list each sticker's drawing reads, per editor --------------------------------------------------------

type Live = { stickers: Map<string, { sticker: Sticker; pos: number }>; doc: PMNode | null; listeners: Set<() => void>; view: EditorView; editor: Editor }
const lives = new WeakMap<EditorView, Live>()
/** Stickers just stuck or moved to another line: they arrive lifted, then settle (their drawing is new there). */
const arriving = new Map<string, "placed" | "dropped">()
let picked: { view: EditorView; id: string } | null = null
const pickListeners = new Set<() => void>()
const setPicked = (next: typeof picked): void => {
  picked = next
  for (const listen of pickListeners) listen()
}

/** The note's stickers as its document stands now: read again only when the document changed (a sticker drawn as
 *  ProseMirror draws the new state reads it before the plugins hear of it). */
function liveOf(view: EditorView): Live | undefined {
  const live = lives.get(view)
  if (live && live.doc !== view.state.doc) ((live.doc = view.state.doc), (live.stickers = new Map(allStickers(live.doc).map((one) => [one.sticker.id, one]))))
  return live
}

function refresh(live: Live): void {
  liveOf(live.view)
  for (const listen of live.listeners) listen()
}

/** Each picture's width over its height, once read: a sticker drawn again takes its size at once. */
const shapes = new Map<string, number>()
const roots = new WeakMap<HTMLElement, Root>()
function mount(view: EditorView, id: string): HTMLElement {
  const box = document.createElement("span")
  box.className = "hg-sticker-host"
  box.contentEditable = "false"
  box.dataset.stickerHost = id
  const root = createRoot(box)
  roots.set(box, root)
  const draw = (): void => root.render(tipped(() => <StickerView view={view} id={id} />))
  // One just stuck on or carried to another line is drawn at once, in the frame it is placed (from a press, never
  // while React draws): it is never missing for a frame. One that was there as the note opened is drawn as usual.
  if (arriving.has(id)) flushSync(draw)
  else draw()
  return box
}
function unmount(dom: Node): void {
  const root = roots.get(dom as HTMLElement)
  // Not inside ProseMirror's own update: React will not take a root down while it may be drawing.
  if (root) queueMicrotask(() => root.unmount())
}

// --- Changing them ------------------------------------------------------------------------------------------------

/** One sticker changed where it is kept (its line, or a new one), as one step to undo. */
function change(view: EditorView, id: string, patch: Partial<Sticker>, to?: number, stay?: Sticker): void {
  const live = liveOf(view)
  const at = live?.stickers.get(id)
  if (!at) return
  const { state } = view
  const tr = closeHistory(state.tr)
  const next = { ...at.sticker, ...patch }
  const here = listOf(state.doc.nodeAt(at.pos))
  // An ⌥-drag leaves a copy where it was, in the same step: one Undo takes both back.
  const left = stay ? [stay] : []
  if (to == null || to === at.pos) setOn(tr, at.pos, [...here.map((one) => (one.id === id ? next : one)), ...left])
  else {
    setOn(tr, at.pos, [...here.filter((one) => one.id !== id), ...left])
    setOn(tr, to, [...listOf(state.doc.nodeAt(to)), next])
  }
  view.dispatch(tr.setMeta(KEY, "edit"))
}

function remove(view: EditorView, id: string): void {
  const at = liveOf(view)?.stickers.get(id)
  if (!at) return
  const tr = closeHistory(view.state.tr)
  setOn(tr, at.pos, listOf(view.state.doc.nodeAt(at.pos)).filter((one) => one.id !== id))
  view.dispatch(tr.setMeta(KEY, "edit"))
}

const undoIn = (view: EditorView): void => {
  const editor = liveOf(view)?.editor
  if (editor) (editor.commands.undo(), chime("undo"))
}

// --- Carried to the note in another pane ---------------------------------------------------------------------------

/** Every note open now that can hold stickers: one in another pane can take one carried over to it. */
const notes = new Set<EditorView>()

/**
 * The note in another pane under the pointer, as a picture carried between splits lands in the note it is let go over
 * (the owner, 16 Dec: "drag an drop stickers like i can normal images, moving or even opt+move, from one split to
 * another"). Over its own pane, none: it is carried in its own note as ever.
 */
function noteInOtherPane(from: EditorView, x: number, y: number): EditorView | null {
  const home = from.dom.closest("[data-pane]")
  const under = document.elementsFromPoint(x, y).find((one) => !one.closest(".hg-sticker, [data-sticker-flight]"))
  const pane = under?.closest("[data-pane]")
  if (!under || !pane || pane === home) return null
  const open = [...notes].filter((view) => view !== from && !view.isDestroyed && view.editable && pane.contains(view.dom) && view.dom.getBoundingClientRect().width > 0)
  // The note right under it, else the pane's page (the margin beside its words is still its page).
  const words = under.closest(".ProseMirror")
  const area = (view: EditorView): number => ((box) => box.width * box.height)(view.dom.getBoundingClientRect())
  return open.find((view) => view.dom === words) ?? open.sort((a, b) => area(b) - area(a))[0] ?? null
}

/**
 * A sticker moved from one note to another is two steps, one in each note's own history. ⌘Z in either takes the whole
 * move back: the other note undoes its half too, while that half is still its newest step; if more was done there
 * since, the sticker is put right there as a step of its own. ⌘⇧Z the same way. Never a sticker in both notes, or in
 * neither. An ⌥-drag changes only the note it lands in, so it needs none of this.
 */
type Crossing = { ends: [{ view: EditorView; id: string; pos: number; sticker: Sticker }, { view: EditorView; id: string; pos: number; sticker: Sticker }]; depths: Map<EditorView, number> }
const crossings = new Set<Crossing>()

function echo(view: EditorView, redo: boolean): void {
  for (const one of [...crossings]) {
    const mine = one.ends.findIndex((end) => end.view === view)
    if (mine < 0) continue
    const other = one.ends[1 - mine]
    if (other.view.isDestroyed || view.isDestroyed) {
      crossings.delete(one)
      continue
    }
    const has = one.ends.map((end) => !!liveOf(end.view)?.stickers.has(end.id))
    // Still in exactly one of the two: whole.
    if (has[0] !== has[1]) continue
    const depth = one.depths.get(other.view) ?? -1
    const { state } = other.view
    const dispatch = other.view.dispatch.bind(other.view)
    if (!redo && undoDepth(state) === depth) undoNoScroll(state, dispatch)
    else if (redo && undoDepth(state) === depth - 1 && redoDepth(state) > 0) redoNoScroll(state, dispatch)
    else {
      // More was done in the other note since: put it right there, as a step of its own, and forget the pair.
      crossings.delete(one)
      if (has[0]) remove(other.view, other.id)
      else {
        const to = hostNear(state.doc, Math.min(other.pos, state.doc.content.size))
        if (to == null) continue
        const tr = closeHistory(state.tr)
        setOn(tr, to, [...listOf(state.doc.nodeAt(to)), other.sticker])
        arriving.set(other.sticker.id, "dropped")
        other.view.dispatch(tr.setMeta(KEY, "edit"))
      }
    }
  }
}

/** Peeled off: it lifts from a corner and is gone, with Undo. */
async function peel(view: EditorView, id: string, element: HTMLElement | null): Promise<void> {
  chime("unstick")
  const body = element?.querySelector<HTMLElement>(".hg-sticker-body")
  if (body && !motionOff()) {
    const turn = getComputedStyle(body).getPropertyValue("--r") || "0deg"
    await body.animate(
      [
        { transform: `rotate(${turn})`, opacity: 1 },
        { transform: `perspective(500px) rotate(${turn}) rotate3d(1, -1, 0, 38deg) translate3d(6px, -10px, 18px)`, opacity: 0.9, offset: 0.55 },
        { transform: `perspective(500px) rotate(${turn}) rotate3d(1, -1, 0, 70deg) translate3d(14px, -26px, 40px)`, opacity: 0 }
      ],
      { duration: 320, easing: "cubic-bezier(0.4, 0, 0.7, 0.2)", fill: "forwards" }
    ).finished.catch(() => undefined)
  }
  remove(view, id)
  if (picked?.id === id) setPicked(null)
  view.focus()
  toast("Sticker peeled off", () => undoIn(view))
}

function duplicate(view: EditorView, id: string): void {
  const live = liveOf(view)
  const at = live?.stickers.get(id)
  if (!live || !at) return
  const top = Math.max(0, ...[...live.stickers.values()].map((one) => one.sticker.z))
  const copy: Sticker = { ...at.sticker, id: newId(), x: at.sticker.x + 18, y: at.sticker.y + 18, r: tilt(), z: top + 1 }
  const tr = closeHistory(view.state.tr)
  setOn(tr, at.pos, [...listOf(view.state.doc.nodeAt(at.pos)), copy])
  arriving.set(copy.id, "placed")
  view.dispatch(tr.setMeta(KEY, "edit"))
  chime("stick")
  setPicked({ view, id: copy.id })
}

function layer(view: EditorView, id: string, up: boolean): void {
  const live = liveOf(view)
  if (!live) return
  const zs = [...live.stickers.values()].map((one) => one.sticker.z)
  change(view, id, { z: up ? Math.max(...zs) + 1 : Math.min(...zs) - 1 })
  chime(up ? "shift" : "tuck")
}

/** Kept on the shelf, newest first, and said so with the way to it; `whole` is why a picture could not be cut out. */
async function shelve(src: string, whole?: string): Promise<void> {
  const now = (await haligtree.settings()).stickerShelf ?? []
  if (now.includes(src)) return void toast("Already on your sticker shelf")
  await haligtree.setSettings({ stickerShelf: [src, ...now] })
  chime("shelve")
  toast(whole ? `Kept on your sticker shelf whole: ${whole}` : "Kept on your sticker shelf: type /sticker in a note to stick it on", () => void haligtree.setSettings({ stickerShelf: now }))
}

/**
 * A picture standing in a note, put on the sticker shelf from its own menu (“Add to sticker shelf”, the words a
 * sticker's own menu uses; the owner, 16 Dec: "maybe even add option to add image to 'stickers'"). As a new picture
 * brought to the shelf is (`bring`): its cut-out where the note already keeps one, a picture with a clear background
 * as it is, any other lifted from its background on this Mac, and kept whole with the reason said where that cannot
 * be done. A cut-out made here is kept beside the picture, as “Cut out the subject” keeps it, so asking twice finds
 * the same one and says it is already there.
 */
export async function shelvePicture(editor: Editor, at: number): Promise<void> {
  const node = editor.state.doc.nodeAt(at)
  if (node?.type.name !== "image") return
  if (node.attrs.cutout) return shelve(String(node.attrs.cutout))
  const src = await keepPicture(editor, String(node.attrs.src ?? "")).catch((error: Error) => void refuse(`Not added to your sticker shelf: ${error.message}`, "error"))
  if (!src) return
  // Read through fetch, as a sticker's paper is: a picture kept in the book is another origin, which a canvas may not read.
  const local = await fetch(src).then((one) => one.blob()).then((blob) => URL.createObjectURL(blob)).catch(() => null)
  const look = await seeThrough(local ?? src).catch(() => ({ clear: false, ratio: 1 })).finally(() => local && URL.revokeObjectURL(local))
  if (look.clear || /\.svg$/i.test(src)) return shelve(src)
  // Seconds on this Mac: the picture says it is being cut from the click on (picture-busy.tsx).
  const made = await busyOver(editor, pictureAt(editor, at), "Cutting out…", () => window.api.haligtree<{ bytes: Uint8Array } | { error: string }>("picture:cutout", src).catch((error: unknown) => ({ error: error instanceof Error ? error.message : String(error) })))
  if ("error" in made) return shelve(src, made.error.replace(/\.$/, ""))
  const kept = await host().saveImage?.("image/png", made.bytes).catch(() => null)
  if (!kept) return shelve(src, "the cut-out could not be kept in your book")
  // Only onto the same picture: it may have been moved or removed while it was cut. Not a step of its own to undo.
  if (!editor.isDestroyed && editor.state.doc.nodeAt(at)?.attrs.src === src) editor.view.dispatch(editor.state.tr.setNodeAttribute(at, "cutout", kept).setMeta("addToHistory", false))
  return shelve(kept)
}

/** A small turn, never quite straight, as a hand sticks one down. */
const tilt = (): number => {
  const turn = 1.5 + Math.random() * 4.5
  return Math.round((Math.random() < 0.5 ? -turn : turn) * 10) / 10
}

/** Stuck on the line holding the caret, at its right, a little over the line's edge. */
export function stickOn(editor: Editor, src: string, ratio = 1): void {
  const view = editor.view
  const { state } = view
  const pos = hostNear(state.doc, state.selection.from)
  if (pos == null) return refuse("There is no line here to stick it on")
  const line = view.nodeDOM(pos) as HTMLElement | null
  const width = line?.getBoundingClientRect().width ?? 600
  const w = Math.round(ratio < 0.8 ? 112 : 140)
  const live = liveOf(view)
  const top = Math.max(0, ...[...(live?.stickers.values() ?? [])].map((one) => one.sticker.z))
  const sticker: Sticker = { id: newId(), src, x: Math.round(Math.max(0, width - w * 0.72)), y: -12, w, r: tilt(), z: top + 1 }
  const tr = closeHistory(state.tr)
  setOn(tr, pos, [...listOf(state.doc.nodeAt(pos)), sticker])
  arriving.set(sticker.id, "placed")
  view.dispatch(tr.setMeta(KEY, "edit"))
  chime("stick")
}

// --- The picture: kept, and lifted from a plain background ---------------------------------------------------------

/** Whether a picture shows through anywhere round its edge: a cut-out PNG, an SVG. Read from a few points of its rim. */
async function seeThrough(src: string): Promise<{ clear: boolean; ratio: number }> {
  const image = new Image()
  image.src = src
  await image.decode().catch(() => undefined)
  const ratio = image.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : 1
  if (!image.naturalWidth) return { clear: true, ratio }
  const size = 48
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = size
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if (!context) return { clear: true, ratio }
  context.drawImage(image, 0, 0, size, size)
  const { data } = context.getImageData(0, 0, size, size)
  let clear = 0
  for (let i = 0; i < size; i++)
    for (const [x, y] of [[i, 0], [i, size - 1], [0, i], [size - 1, i]]) if (data[(y * size + x) * 4 + 3] < 200) clear++
  return { clear: clear > size * 0.4, ratio }
}

// --- The paper: one die-cut edge round the picture's outer outline -------------------------------------------------

const papers = new Map<string, string | null>()
const reading = new Map<string, Promise<void>>()

/** Square max (grow) or min (shrink) of a mask by r pixels, across then down. */
function spread(mask: Uint8Array, w: number, h: number, r: number, grow: boolean): Uint8Array {
  const pass = (from: Uint8Array, across: boolean): Uint8Array => {
    const out = new Uint8Array(from.length)
    const [lines, along] = across ? [h, w] : [w, h]
    for (let line = 0; line < lines; line++) {
      const at = (i: number): number => (across ? line * w + i : i * w + line)
      // A running count of set pixels in the window: grow if any is set, shrink unless all are.
      let count = 0
      for (let i = 0; i < Math.min(r, along); i++) count += from[at(i)]
      for (let i = 0; i < along; i++) {
        if (i + r < along) count += from[at(i + r)]
        if (i - r - 1 >= 0) count -= from[at(i - r - 1)]
        const size = Math.min(along - 1, i + r) - Math.max(0, i - r) + 1
        out[at(i)] = grow ? (count > 0 ? 1 : 0) : count === size ? 1 : 0
      }
    }
    return out
  }
  return pass(pass(mask, true), false)
}

/**
 * The picture's shape with its holes and inner gaps filled: what the paper is cut to. A real die-cut sticker has one
 * edge, round the outside; drawn from the picture itself, every gap inside a figure got its own white rim and the
 * sticker read as torn pieces. Narrow inlets are closed (grown, filled from outside, shrunk back) before filling.
 */
async function readPaper(src: string): Promise<void> {
  const image = new Image()
  // Read through fetch: a picture kept in the book is another origin, which a canvas may not read straight.
  const local = await keptPicture(src).then(fetch).then((one) => one.blob()).then((blob) => URL.createObjectURL(blob)).catch(() => null)
  image.src = local ?? src
  await image.decode().catch(() => undefined)
  if (local) URL.revokeObjectURL(local)
  if (!image.naturalWidth) return void papers.set(src, null)
  const scale = Math.min(1, 360 / Math.max(image.naturalWidth, image.naturalHeight))
  const w0 = Math.max(1, Math.round(image.naturalWidth * scale))
  const h0 = Math.max(1, Math.round(image.naturalHeight * scale))
  const r = Math.max(2, Math.round(Math.max(w0, h0) * 0.03))
  const pad = r + 2
  const w = w0 + pad * 2
  const h = h0 + pad * 2
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if (!context) return void papers.set(src, null)
  context.drawImage(image, pad, pad, w0, h0)
  let data: ImageData
  try { data = context.getImageData(0, 0, w, h) } catch { return void papers.set(src, null) }
  const solid = new Uint8Array(w * h)
  for (let i = 0; i < solid.length; i++) solid[i] = data.data[i * 4 + 3] > 40 ? 1 : 0
  const grown = spread(solid, w, h, r, true)
  // Everything reached from the border without crossing the grown shape is outside; the rest is paper.
  const outside = new Uint8Array(w * h)
  const stack = [0]
  outside[0] = 1
  while (stack.length) {
    const i = stack.pop()!
    const x = i % w
    for (const next of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (next < 0 || next >= outside.length || outside[next] || grown[next]) continue
      outside[next] = 1
      stack.push(next)
    }
  }
  const inside = new Uint8Array(w * h)
  for (let i = 0; i < inside.length; i++) inside[i] = outside[i] ? 0 : 1
  const paper = spread(inside, w, h, r, false)
  const out = context.createImageData(w0, h0)
  for (let y = 0; y < h0; y++)
    for (let x = 0; x < w0; x++) {
      const i = (y + pad) * w + x + pad
      // The shrunk fill, and the picture's own soft edge kept where it reaches further.
      out.data[(y * w0 + x) * 4 + 3] = paper[i] ? 255 : data.data[i * 4 + 3]
    }
  canvas.width = w0
  canvas.height = h0
  context.putImageData(out, 0, 0)
  papers.set(src, canvas.toDataURL("image/png"))
}

/** The paper behind a picture: its filled outline, grown by the paper rim, with the shadow. Until it is read, the
 * picture's own shape stands in. */
function Cut({ src, imgProps }: { src: string; imgProps?: React.ImgHTMLAttributes<HTMLImageElement> }): React.JSX.Element {
  const [, bump] = useState(0)
  useEffect(() => {
    if (papers.has(src)) return
    let live = true
    if (!reading.has(src)) reading.set(src, readPaper(src).catch(() => void papers.set(src, null)))
    void reading.get(src)!.then(() => live && bump((n) => n + 1))
    return () => void (live = false)
  }, [src])
  const shape = papers.get(src)
  const mask = `url("${(shape ?? src).replace(/"/g, "%22")}")`
  return (
    <>
      <span className="hg-sticker-paper" aria-hidden><span style={{ WebkitMaskImage: mask, maskImage: mask }} /></span>
      <img src={src} alt="" draggable={false} {...imgProps} />
    </>
  )
}

/** A picture file kept in the book, lifted from its background when it has one, then stuck on. */
async function bring(editor: Editor, file: File): Promise<void> {
  if (!/^image\/(png|svg\+xml|webp|jpeg|gif|heic)$/.test(file.type)) return refuse("A sticker is a picture: a PNG, SVG, WEBP or JPG")
  const kept = await host().saveImage?.(file.type, new Uint8Array(await file.arrayBuffer())).catch((error: unknown) => void refuse(`Could not keep the picture in your book: ${whyFailed(error)}`, "error"))
  if (!kept) return
  let src = kept
  // Read from the file itself: a picture kept in the book comes from another origin, which a canvas may not read.
  const local = URL.createObjectURL(file)
  const look = await seeThrough(local).finally(() => URL.revokeObjectURL(local))
  if (!look.clear && file.type !== "image/svg+xml") {
    // Seconds on this Mac, with nothing on the page yet: the line it will be stuck on says so from the pick on (the
    // owner, 17 Dec: "no feedback for multiple seconds and then boom, cutout version appeared").
    const line = hostNear(editor.state.doc, editor.state.selection.from)
    const made = await busyOver(editor, line == null ? null : (editor.view.nodeDOM(line) as Element | null), "Cutting out…", () =>
      window.api.haligtree<{ bytes: Uint8Array } | { error: string }>("picture:cutout", kept).catch((error: unknown) => ({ error: error instanceof Error ? error.message : String(error) })))
    if ("bytes" in made) src = (await host().saveImage?.("image/png", made.bytes).catch(() => null)) ?? kept
    else toast(`Kept whole: ${made.error.replace(/\.$/, "")}`, undefined, "info")
  }
  if (editor.isDestroyed) return
  stickOn(editor, src, look.ratio)
  const now = (await haligtree.settings()).stickerShelf ?? []
  if (!now.includes(src)) void haligtree.setSettings({ stickerShelf: [src, ...now] })
}

// --- The shelf: “/sticker” ---------------------------------------------------------------------------------------

let shelfOpen: (() => void) | null = null

/**
 * Opened with what is on it, read first: opened empty and filled a beat later, the shelf's first frame had no stickers
 * and its “Add a picture” jumped down as they came in (sandbox-works read it empty, 19 Dec).
 */
async function openShelf(editor: Editor): Promise<void> {
  const kept = (await haligtree.settings()).stickerShelf ?? []
  if (editor.isDestroyed) return
  shelfOpen?.()
  const view = editor.view
  const at = view.coordsAtPos(view.state.selection.from)
  const box = document.createElement("div")
  document.body.appendChild(box)
  const root = createRoot(box)
  const close = (back = true): void => {
    if (shelfOpen !== closeIt) return
    shelfOpen = null
    queueMicrotask(() => (root.unmount(), box.remove()))
    if (back && !editor.isDestroyed) editor.commands.focus()
  }
  const closeIt = (): void => close(false)
  shelfOpen = closeIt
  root.render(tipped(() => <Shelf editor={editor} kept={kept} at={{ left: at.left, top: at.bottom }} onClose={close} />))
}

export { Cut as StickerCut }

function Shelf({ editor, kept, at, onClose }: { editor: Editor; kept: string[]; at: { left: number; top: number }; onClose: (back?: boolean) => void }): React.JSX.Element {
  const [shelf, setShelf] = useState<string[]>(kept)
  const [over, setOver] = useState(false)
  const card = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const away = (event: PointerEvent): void => {
      if (!card.current?.contains(event.target as Node) && !(event.target as Element).closest?.("[data-radix-popper-content-wrapper]")) onClose(false)
    }
    document.addEventListener("pointerdown", away, true)
    return () => document.removeEventListener("pointerdown", away, true)
  }, [onClose])
  useEffect(() => card.current?.querySelector<HTMLElement>("button")?.focus(), [shelf])
  const take = (file: File | null | undefined): void => {
    if (!file) return
    onClose()
    void bring(editor, file)
  }
  const takeOff = (src: string): void => {
    const left = shelf.filter((one) => one !== src)
    setShelf(left)
    void haligtree.setSettings({ stickerShelf: left })
    toast("Taken off your sticker shelf", () => (setShelf(shelf), void haligtree.setSettings({ stickerShelf: shelf })))
  }
  const width = 296
  const left = Math.max(12, Math.min(at.left - 18, window.innerWidth - width - 12))
  const top = Math.min(at.top + 8, window.innerHeight - 340)
  const keys = (event: React.KeyboardEvent): void => {
    if (event.key === "Escape") return (event.preventDefault(), onClose())
    const all = [...(card.current?.querySelectorAll<HTMLElement>("button[data-row]") ?? [])]
    const now = all.indexOf(document.activeElement as HTMLElement)
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : event.key === "ArrowDown" ? 4 : event.key === "ArrowUp" ? -4 : 0
    if (!step || now < 0) return
    event.preventDefault()
    all[Math.max(0, Math.min(all.length - 1, now + step))]?.focus()
  }
  return (
    <div ref={card} data-sticker-shelf role="dialog" aria-label="Stickers" onKeyDown={keys}
      onDragOver={(event) => (event.preventDefault(), setOver(true))} onDragLeave={() => setOver(false)}
      onDrop={(event) => (event.preventDefault(), take([...event.dataTransfer.files].find((file) => file.type.startsWith("image/"))))}
      onPaste={(event) => take([...event.clipboardData.files].find((file) => file.type.startsWith("image/")))}
      className={`${FLOAT} hg-shelf fixed z-[60] flex flex-col gap-2 rounded-float p-2 ${over ? "hg-shelf-over" : ""}`} style={{ left, top, width, maxHeight: window.innerHeight - top - 12 }}>
      {shelf.length > 0 && (
        <Island title="Your stickers" className="min-h-0 overflow-y-auto">
          <div className="grid grid-cols-4 gap-1 p-1.5">
            {shelf.map((src, n) => (
              <div key={src} className="group/sticker relative">
                <button type="button" data-row data-shelf-sticker={n} aria-label={`Sticker ${n + 1}`} className="hg-shelf-item w-full" style={{ ["--r" as string]: `${((n * 37) % 9) - 4}deg` }}
                  onClick={() => (onClose(), stickOn(editor, src))} onKeyDown={(event) => event.key === "Backspace" && (event.preventDefault(), takeOff(src))}>
                  <span className="hg-shelf-cut"><Cut src={src} /></span>
                </button>
                {/* Its one other action, on the sticker itself (⌫ with the keys on it), never a menu of one row. */}
                <Tip label="Take off the shelf  ⌫">
                  <button type="button" tabIndex={-1} data-shelf-off={n} aria-label={`Take sticker ${n + 1} off the shelf`} onClick={() => takeOff(src)}
                    className="absolute -top-0.5 -right-0.5 grid size-5 shrink-0 cursor-pointer place-items-center rounded-full bg-neutral-900 text-white opacity-0 transition-opacity duration-100 group-hover/sticker:opacity-100 hover:bg-black"><X className="size-3" /></button>
                </Tip>
              </div>
            ))}
          </div>
        </Island>
      )}
      <Island title={shelf?.length ? undefined : "Stickers"} className="!mt-0 shrink-0">
        <button type="button" data-row data-sticker-add className="hg-shelf-add" onClick={() => void pickFiles({ title: "Choose a sticker", accept: "image/png,image/svg+xml,image/webp,image/jpeg,image/gif,image/heic" }).then(([one]) => take(one))}>
          <span className="hg-shelf-add-mark" aria-hidden><ImagePlus className="size-4" strokeWidth={1.75} /></span>
          <span className="flex min-w-0 flex-col items-start">
            <span>Add a picture…</span>
            <span className="text-[0.6875rem] leading-[0.9375rem] text-muted-foreground">PNG, SVG, WEBP or JPG, or drop or paste one here. A plain background is lifted off on this Mac.</span>
          </span>
        </button>
      </Island>
    </div>
  )
}

// --- One sticker on the page ---------------------------------------------------------------------------------------

const useLive = (view: EditorView, id: string): Sticker | null => {
  const live = liveOf(view)
  return useSyncExternalStore(
    (listen) => (live?.listeners.add(listen), () => void live?.listeners.delete(listen)),
    () => live?.stickers.get(id)?.sticker ?? null
  )
}
const usePicked = (view: EditorView, id: string): boolean =>
  useSyncExternalStore((listen) => (pickListeners.add(listen), () => void pickListeners.delete(listen)), () => picked?.view === view && picked.id === id)

/** While Alt is held over a sticker (or as it is carried) its pointer is the copy pointer, as Figma's. Returns how to stop. */
function copyLook(element: HTMLElement, held = false): () => void {
  const set = (on: boolean): void => void (on ? (element.dataset.copying = "") : delete element.dataset.copying)
  const key = (event: KeyboardEvent): void => void (event.key === "Alt" && set(event.type === "keydown"))
  set(held)
  window.addEventListener("keydown", key, true)
  window.addEventListener("keyup", key, true)
  return () => {
    window.removeEventListener("keydown", key, true)
    window.removeEventListener("keyup", key, true)
    delete element.dataset.copying
  }
}

/** One step, said in the app's notice with its Undo, as a picture's own is (image/picture-turned.ts). */
function kept(view: EditorView, id: string, patch: Partial<Sticker>, words: string, sound: Parameters<typeof chime>[0] = "settled"): void {
  change(view, id, patch)
  chime(sound)
  const editor = liveOf(view)?.editor
  toast(words, editor && undoOf(editor, () => (editor.commands.undo(), chime("undo"))))
}
const turnSticker = (view: EditorView, id: string, r: number): void => kept(view, id, { r }, turnSaid(r))
function mirrorSticker(view: EditorView, id: string, axis: Axis): void {
  const now = liveOf(view)?.stickers.get(id)?.sticker.mirror ?? null
  kept(view, id, { mirror: mirrored(now, axis) ?? undefined }, mirrorSaid(now, axis), "page")
}

/**
 * The handles a picture in a note is taken by (image/picture-hands.ts), on this sticker while it is picked or the pointer
 * is on it. It lies over the words, so nothing makes room for it: it is drawn where the hand has it and kept there.
 */
function useHands(view: EditorView, id: string, sticker: Sticker | null, isPicked: boolean, outer: React.RefObject<HTMLDivElement | null>, body: React.RefObject<HTMLDivElement | null>, settles: () => void): { face: React.RefObject<HTMLDivElement | null>; note: (over: boolean) => void } {
  const face = useRef<HTMLDivElement>(null)
  const now = useRef(sticker)
  const [over, setOver] = useState(false)
  // Made the first time it is pointed at or picked, then only shown and hidden, so they fade.
  const [made, setMade] = useState(false)
  const hands = useRef<ReturnType<typeof makeHands> | null>(null)
  const pulledThrough = useRef(false)
  const wanted = view.editable && (over || isPicked)
  if (wanted && !made) setMade(true)
  useLayoutEffect(() => void (now.current = sticker))

  // Mirrored by its key, its menu or ⌘Z it turns over; pulled through by hand it already is.
  const was = useRef<Mirror | undefined>(undefined)
  const mirror = sticker?.mirror ?? null
  const there = !!sticker
  useLayoutEffect(() => {
    const one = face.current
    if (!one) return
    const before = was.current
    was.current = mirror
    const put = (): void => void (mirror ? (one.dataset.mirror = mirror) : delete one.dataset.mirror)
    if (before === undefined || before === mirror || pulledThrough.current || motionOff()) return put()
    if (still()) return (put(), void one.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: EASING }))
    const axis: Axis = !!before?.includes("x") === !!mirror?.includes("x") ? "y" : "x"
    const el = hands.current?.el
    el?.toggleAttribute("data-over", true)
    const turning = turnOver(one, axis, put)
    let on = true
    void turning.done.then(() => on && el?.toggleAttribute("data-over", false))
    return () => ((on = false), turning.finish())
  }, [mirror, there])

  useLayoutEffect(() => {
    const element = outer.current
    const inner = body.current
    if (!made || !element || !inner) return
    let start: { x: number; y: number } | null = null
    let pulled: [Axis, number] | null = null
    const zoom = (): number => {
      const line = element.offsetParent as HTMLElement | null
      return line?.offsetWidth ? line.getBoundingClientRect().width / line.offsetWidth : 1
    }
    const squash = (): string => (pulled ? `scale${pulled[0].toUpperCase()}(${Math.max(0.004, Math.abs(pulled[1]))})` : "")
    const held: Held = {
      place: () => {
        const box = inner.getBoundingClientRect()
        const k = zoom()
        return { x: box.left + box.width / 2, y: box.top + box.height / 2, w: inner.offsetWidth * k, h: inner.offsetHeight * k, r: parseFloat(getComputedStyle(inner).rotate) || 0 }
      },
      take: () => setPicked({ view, id }),
      draw: (look, at) => {
        if (!start) ((start = { x: 0, y: 0 }), (element.dataset.turning = ""))
        const k = zoom()
        if (look.r !== undefined) inner.style.setProperty("--r", `${look.r}deg`)
        if (look.w !== undefined) element.style.width = `${look.w / k}px`
        if (look.pulled && face.current) {
          pulled = look.pulled
          const shown = pulled[1] < 0 ? mirrored(now.current?.mirror ?? null, pulled[0]) : now.current?.mirror
          if (shown) face.current.dataset.mirror = shown
          else delete face.current.dataset.mirror
          face.current.style.transform = squash()
        }
        const place = held.place()
        const [x, y] = at(place)
        start = { x: start.x + (x - place.x) / k, y: start.y + (y - place.y) / k }
        element.style.translate = `${start.x}px ${start.y}px`
        hands.current?.wear()
      },
      settle: (what) => {
        const one = now.current
        const off = start ?? { x: 0, y: 0 }
        const squashed = squash()
        const seen = element.getBoundingClientRect()
        const wide = element.offsetWidth
        start = pulled = null
        delete element.dataset.turning
        if (!one) return
        const keep = what && !("r" in what && what.r === near(one.r)) && !("w" in what && Math.round(what.w / zoom()) === one.w) ? what : null
        if (face.current) face.current.style.transform = ""
        if (!keep) {
          inner.style.setProperty("--r", `${one.r}deg`)
          element.style.width = `${one.w}px`
          if (face.current) (one.mirror ? (face.current.dataset.mirror = one.mirror) : delete face.current.dataset.mirror)
        } else if ("r" in keep) {
          // Its turn is taken up from the number the hand left it at, the short way round.
          inner.style.setProperty("--r", `${shortWay(keep.r, parseFloat(inner.style.getPropertyValue("--r")) || 0)}deg`)
          void getComputedStyle(inner).rotate
          kept(view, id, { r: keep.r }, turnSaid(keep.r))
          inner.style.setProperty("--r", `${keep.r}deg`)
        } else if ("w" in keep) {
          // Let go where it is seen: its place on its line, less how far off it a sticker of its new size stands there (glide).
          const slip = slipSeen(view, seen.top - off.y, one.w)
          const w = Math.round(wide)
          kept(view, id, { w, x: Math.round(element.offsetLeft + off.x), y: Math.round(one.y + off.y + slip - slipSeen(view, seen.top, w)) }, "Resized")
        } else {
          pulledThrough.current = true
          kept(view, id, { mirror: mirrored(one.mirror ?? null, keep.mirror) ?? undefined }, mirrorSaid(one.mirror ?? null, keep.mirror))
          // Its drawing takes the change on the next turn of the page: only then may a turn-over be drawn again.
          requestAnimationFrame(() => (pulledThrough.current = false))
        }
        element.style.translate = ""
        // Let go, it is pressed onto the page as a moved one is: a small lift that settles.
        if (keep) settles()
        if (!still()) {
          const timing = { duration: 300, easing: EASING }
          if (squashed) face.current?.animate([{ transform: squashed }, { transform: squashed.replace(/\(.*\)/, "(1)") }], timing)
          if ((!keep || "mirror" in keep) && (off.x || off.y || wide !== one.w))
            element.animate([{ translate: `${off.x}px ${off.y}px`, width: `${wide}px` }, { translate: "0px 0px", width: `${one.w}px` }], timing)
        }
        requestAnimationFrame(() => hands.current?.wear())
      },
      straighten: () => now.current?.r && turnSticker(view, id, 0),
      sizes: () => [48 * zoom(), 520 * zoom()]
    }
    const mine = makeHands(held)
    mine.el.dataset.shaped = ""
    inner.append(mine.el)
    hands.current = mine
    return () => (mine.stop(), mine.el.remove(), void (hands.current = null))
  }, [view, id, made, outer, body])

  useLayoutEffect(() => {
    const one = hands.current
    one?.el.toggleAttribute("data-near", wanted)
    one?.el.toggleAttribute("data-picked", wanted && isPicked)
    if (wanted) one?.wear()
  }, [wanted, isPicked, made, sticker?.r, sticker?.w])
  return { face, note: setOver }
}

function StickerView({ view, id }: { view: EditorView; id: string }): React.JSX.Element | null {
  const sticker = useLive(view, id)
  const isPicked = usePicked(view, id)
  const outer = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  // Drawn part way down a note, it stands at its own pace's place from its first frame (glide).
  useLayoutEffect(() => void (!view.isDestroyed && glide(view)), [view, sticker?.w, sticker?.y])
  // Pointer over it with Alt held: the copy pointer (copyLook), kept only while it is over.
  const hovering = useRef<(() => void) | null>(null)
  useEffect(() => () => hovering.current?.(), [])
  const [lifted, setLifted] = useState<"placed" | "dropped" | null>(() => arriving.get(id) ?? null)
  // Arrived lifted (just stuck, or carried here from another line): it settles on the next frame, with the spring.
  useEffect(() => {
    if (!lifted) return
    arriving.delete(id)
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setLifted(null)))
    return () => cancelAnimationFrame(frame)
  }, [lifted, id])
  useEffect(() => {
    if (isPicked) outer.current?.focus({ preventScroll: true })
  }, [isPicked])
  // Every change to it draws its line again, which lifts it out of the page and back and drops the keys on the way:
  // it takes them up again, so the next key is still its own. Only when nothing else has them.
  useEffect(() => {
    if (isPicked && (document.activeElement ?? document.body) === document.body) outer.current?.focus({ preventScroll: true })
  }, [isPicked, sticker])
  // Picked, a press anywhere else lets it go.
  useEffect(() => {
    if (!isPicked) return
    const away = (event: PointerEvent): void => {
      if (!outer.current?.contains(event.target as Node) && !(event.target as Element).closest?.("[data-radix-popper-content-wrapper]")) setPicked(null)
    }
    document.addEventListener("pointerdown", away, true)
    return () => document.removeEventListener("pointerdown", away, true)
  }, [isPicked])
  const { face, note } = useHands(view, id, sticker, isPicked, outer, body, () => setLifted("dropped"))
  if (!sticker) return null

  const editable = view.editable

  /**
   * Carried by the pointer: lifts on the first few pixels, leans with the drag's speed, settles where it is let go.
   * Carried out of its own pane it flies over the window, the same lifted cut-out (`flight`), never clipped by its
   * pane's edge; over the note in another pane it is where it will land there, and let go it is stuck on that note
   * (⌥ held: a copy, the first staying). Esc, or let go over no note, it glides back home and settles.
   */
  const grab = (event: React.PointerEvent): void => {
    // Read as it is pressed, not as it was drawn: drawn while its note was still opening (not yet editable), it could
    // never be picked up after, and the press only moved the caret, the sticker staying put (sandbox-works, 34px off).
    if (event.button !== 0 || !view.editable) return
    event.preventDefault()
    event.stopPropagation()
    setPicked({ view, id })
    const element = outer.current
    const inner = body.current
    if (!element || !inner) return
    const start = { x: event.clientX, y: event.clientY }
    let moved = false
    let lean = 0
    let last = { x: event.clientX, t: performance.now() }
    // Alt held as it starts to move: the sticker stays where it was (a stand-in drawn there) and a copy is carried, as Figma's.
    let copying = false
    let stand: HTMLElement | null = null
    const stopCopyLook = copyLook(element, event.altKey)
    // Out of its own pane: the cut-out flying over the window, from where it was lifted; `over`, the other note under it.
    let base: DOMRect | null = null
    let flight: HTMLElement | null = null
    let over: EditorView | null = null
    const home = view.dom.closest("[data-pane]")
    const fly = (on: boolean): void => {
      if (on === !!flight) return
      if (on && base) {
        flight = element.cloneNode(true) as HTMLElement
        flight.querySelectorAll(".mf-hands").forEach((one) => one.remove())
        flight.removeAttribute("data-sticker")
        flight.dataset.stickerFlight = ""
        flight.setAttribute("aria-hidden", "true")
        Object.assign(flight.style, { position: "fixed", left: `${base.left}px`, top: `${base.top}px`, zIndex: "70", pointerEvents: "none", margin: "0", transform: "" })
        document.body.append(flight)
        // Swapped in the same frame: the one in its pane hides as the one over the window shows, never two, never none.
        element.style.visibility = "hidden"
        document.documentElement.dataset.dragging = ""
      } else if (!on && flight) {
        flight.remove()
        flight = null
        element.style.visibility = ""
        delete document.documentElement.dataset.dragging
      }
    }
    const move = (now: PointerEvent): void => {
      const dx = now.clientX - start.x
      const dy = now.clientY - start.y
      if (!moved && Math.hypot(dx, dy) < 3) return
      if (!moved) {
        moved = true
        base = element.getBoundingClientRect()
        copying = now.altKey
        if (copying) {
          stand = element.cloneNode(true) as HTMLElement
          stand.querySelectorAll(".mf-hands").forEach((one) => one.remove())
          for (const mark of ["data-picked", "data-held", "data-copying", "data-sticker"]) stand.removeAttribute(mark)
          stand.style.pointerEvents = "none"
          stand.setAttribute("aria-hidden", "true")
          element.parentElement?.insertBefore(stand, element)
        }
        element.dataset.held = ""
        chime("lift")
      }
      const t = performance.now()
      const speed = (now.clientX - last.x) / Math.max(8, t - last.t)
      last = { x: now.clientX, t }
      lean += (Math.max(-9, Math.min(9, speed * 7)) - lean) * 0.25
      over = noteInOtherPane(view, now.clientX, now.clientY)
      const pane = home?.getBoundingClientRect()
      const outside = !!pane && (now.clientX < pane.left || now.clientX > pane.right || now.clientY < pane.top || now.clientY > pane.bottom)
      fly(!!over || outside)
      element.style.translate = `${dx}px ${dy}px`
      inner.style.setProperty("--lean", `${lean.toFixed(2)}deg`)
      if (flight) {
        flight.style.translate = `${dx}px ${dy}px`
        flight.querySelector<HTMLElement>(".hg-sticker-body")?.style.setProperty("--lean", `${lean.toFixed(2)}deg`)
      }
    }
    const stop = (): void => {
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
      window.removeEventListener("pointercancel", up)
      window.removeEventListener("keydown", keydown, true)
      stopCopyLook()
    }
    /** Put back, keeping nothing (no copy, no move, no step to undo): it glides home from where it is, then settles. */
    const goHome = (): void => {
      inner.style.setProperty("--lean", "0deg")
      const seen = flight ?? element
      const from = seen.style.translate
      const settle = (): void => {
        fly(false)
        element.style.translate = ""
        delete element.dataset.held
        stand?.remove()
      }
      if (still() || !from) return settle()
      flight?.querySelector<HTMLElement>(".hg-sticker-body")?.style.setProperty("--lean", "0deg")
      seen.style.translate = ""
      if (flight) element.style.translate = ""
      void seen.animate([{ translate: from }, { translate: "0px 0px" }], { duration: SETTLE.duration, easing: SETTLE.easing }).finished.catch(() => undefined).then(settle)
    }
    const keydown = (key: KeyboardEvent): void => {
      if (key.key !== "Escape" || !moved) return
      key.preventDefault()
      key.stopPropagation()
      stop()
      goHome()
    }
    /** Let go over the note in another pane: stuck on it where it was let go, one step there (and one here, for a move). */
    const landIn = (target: EditorView): void => {
      const here = liveOf(view)?.stickers.get(id)
      const seen = flight
      if (!here || !seen) return goHome()
      const box = seen.getBoundingClientRect()
      const centre = { left: box.left + box.width / 2, top: box.top + box.height / 2 }
      const page = target.dom.getBoundingClientRect()
      const found = target.posAtCoords(centre) ?? target.posAtCoords({ left: Math.min(Math.max(centre.left, page.left + 8), page.right - 8), top: Math.min(Math.max(centre.top, page.top + 4), page.bottom - 4) })
      const to = hostNear(target.state.doc, found?.pos ?? (centre.top < page.top ? 0 : target.state.doc.content.size))
      const line = to == null ? null : (target.nodeDOM(to) as HTMLElement | null)
      if (to == null || !line) return goHome()
      const lineBox = line.getBoundingClientRect()
      const x = Math.round(Math.max(page.left - lineBox.left - box.width * 0.4, Math.min(box.left - lineBox.left, page.right - lineBox.left - box.width * 0.6)))
      const y = Math.round(box.top - slipSeen(target, box.top, box.width) - lineBox.top)
      const top = Math.max(0, ...[...(liveOf(target)?.stickers.values() ?? [])].map((one) => one.sticker.z))
      const landed: Sticker = { ...here.sticker, id: newId(), x, y, z: top + 1 }
      const tr = closeHistory(target.state.tr)
      setOn(tr, to, [...listOf(target.state.doc.nodeAt(to)), landed])
      // Drawn there at once, lifted, as it was in the hand; it settles there with the spring.
      arriving.set(landed.id, "dropped")
      target.dispatch(tr.setMeta(KEY, "edit"))
      // Its first place, in the same frame: a move takes it off; a copy leaves it standing, as the stand-in showed.
      fly(false)
      element.style.translate = ""
      inner.style.setProperty("--lean", "0deg")
      delete element.dataset.held
      stand?.remove()
      if (!copying) remove(view, id)
      // Kept inside the note's page, it glides from where it was let go to there.
      const drawn = target.dom.querySelector<HTMLElement>(`[data-sticker="${landed.id}"]`)
      const now = drawn?.getBoundingClientRect()
      if (drawn && now && !still() && Math.hypot(box.left - now.left, box.top - now.top) > 0.5)
        drawn.animate([{ translate: `${box.left - now.left}px ${box.top - now.top}px` }, { translate: "0px 0px" }], { duration: SETTLE.duration, easing: SETTLE.easing })
      if (!copying) crossings.add({ ends: [{ view, id, pos: here.pos, sticker: here.sticker }, { view: target, id: landed.id, pos: to, sticker: landed }], depths: new Map([[view, undoDepth(view.state)], [target, undoDepth(target.state)]]) })
      setPicked({ view: target, id: landed.id })
      chime(copying ? "stick" : "settled")
    }
    const up = (now: PointerEvent): void => {
      stop()
      if (!moved) return
      if (over) return landIn(over)
      // Out of its pane over no note: nowhere to stick it, so home.
      if (flight) return goHome()
      inner.style.setProperty("--lean", "0deg")
      const box = element.getBoundingClientRect()
      const centre = { left: box.left + box.width / 2, top: box.top + box.height / 2 }
      // The line under its middle, or the nearest one; never lost off the page. Read past the sticker itself.
      element.style.pointerEvents = "none"
      const page = view.dom.getBoundingClientRect()
      const found = view.posAtCoords(centre) ?? view.posAtCoords({ left: Math.min(Math.max(centre.left, page.left + 8), page.right - 8), top: centre.top })
      element.style.pointerEvents = ""
      const live = liveOf(view)
      const to = hostNear(view.state.doc, found?.pos ?? live?.stickers.get(id)?.pos ?? 0)
      const line = to == null ? null : (view.nodeDOM(to) as HTMLElement | null)
      if (to == null || !line) return goHome()
      const lineBox = line.getBoundingClientRect()
      const x = Math.round(Math.max(page.left - lineBox.left - box.width * 0.4, Math.min(box.left - lineBox.left, page.right - lineBox.left - box.width * 0.6)))
      // Kept where it is seen, less how far off its place it stands there (glide): let go, it does not move.
      const slip = slipSeen(view, box.top, box.width)
      const y = Math.round(box.top - slip - lineBox.top)
      const here = live?.stickers.get(id)
      const same = to === here?.pos
      if (!same) arriving.set(id, "dropped")
      // On its own line, where it now is is set first and its carry let go in the same frame: no jump between the
      // two. Carried to another line, it is drawn there afresh, lifted, and settles.
      if (same) {
        element.style.left = `${x}px`
        element.style.top = `${y}px`
        element.style.translate = ""
        // Its slip is the one it has at rest here, in the same frame: picked up while still gliding with the scroll, it
        // kept the slip it had then, and glided on from it after the drop, landing 34px from where it was let go.
        rides.delete(element)
        slips.set(element, slip)
        element.style.transform = slip ? `translateY(${slip.toFixed(1)}px)` : ""
        delete element.dataset.held
        glide(view)
      }
      if (copying && here) {
        // The copy is the one carried (on top); the first stays where it was. One step, so one Undo takes both back.
        const top = Math.max(0, ...[...(live?.stickers.values() ?? [])].map((one) => one.sticker.z))
        change(view, id, { x, y, z: top + 1 }, to, { ...here.sticker, id: newId() })
        // The stand-in is the first one's drawing until it has its own: taken away two frames on, never a frame bare.
        requestAnimationFrame(() => requestAnimationFrame(() => stand?.remove()))
        chime("stick")
      } else {
        change(view, id, { x, y }, to)
        chime("settled")
      }
      void now
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", up)
    window.addEventListener("pointercancel", up)
    window.addEventListener("keydown", keydown, true)
  }

  const keys = (event: React.KeyboardEvent): void => {
    const mod = event.metaKey || event.ctrlKey
    const key = keySaid(event).toLowerCase()
    const turn = isKey(event, "]", "⌥]") ? 1 : isKey(event, "[", "⌥[") ? -1 : 0
    const flip: Axis | null = isKey(event, "⌥H") ? "x" : isKey(event, "⌥V") ? "y" : null
    const size = isKey(event, "+") ? 12 : isKey(event, "−") ? -12 : 0
    const by = event.shiftKey ? 10 : 1
    const nudge: Record<string, [number, number]> = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] }
    // Every key it answers is its own: the note and the app hear none of them.
    if (nudge[event.key] || event.key === "Backspace" || event.key === "Delete" || turn || flip || size || event.key === "Escape" || event.key === "Enter" || (mod && (key === "d" || key === "z"))) event.stopPropagation()
    if (nudge[event.key] && !mod) return (event.preventDefault(), change(view, id, { x: sticker.x + nudge[event.key][0], y: sticker.y + nudge[event.key][1] }))
    if (event.key === "Backspace" || event.key === "Delete") return (event.preventDefault(), void peel(view, id, outer.current))
    if (mod && key === "d") return (event.preventDefault(), duplicate(view, id))
    if (mod && key === "z") {
      event.preventDefault()
      const editor = liveOf(view)?.editor
      if (editor) (event.shiftKey ? editor.commands.redo() : editor.commands.undo(), chime(event.shiftKey ? "redo" : "undo"))
      return
    }
    if (turn) return (event.preventDefault(), turnSticker(view, id, nextFive(sticker.r, turn)))
    if (flip) return (event.preventDefault(), mirrorSticker(view, id, flip))
    if (size) return (event.preventDefault(), change(view, id, { w: Math.max(48, Math.min(520, sticker.w + size)) }))
    if (event.key === "Escape" || event.key === "Enter") {
      event.preventDefault()
      setPicked(null)
      view.focus()
    }
  }

  // On top of every other sticker or under them all, the Mac's own words for it (Keynote, Pages): "Bring forward" there
  // means one layer up, and a lone sticker has nothing to go over or under, so it is not offered one.
  const others = (liveOf(view)?.stickers.size ?? 0) > 1
  const items: RowItem[] = [
    ...(others ? [{ label: "Bring to front", run: () => layer(view, id, true) }, { label: "Send to back", run: () => layer(view, id, false) }] : []),
    { label: "Mirror left to right", keys: "⌥H", run: () => mirrorSticker(view, id, "x") },
    { label: "Mirror top to bottom", keys: "⌥V", run: () => mirrorSticker(view, id, "y") },
    ...(sticker.r ? [{ label: "Set straight", run: () => turnSticker(view, id, 0) }] : []),
    { label: "Duplicate", keys: "⌘D", run: () => duplicate(view, id) },
    { label: "Add to sticker shelf", run: () => void shelve(sticker.src) },
    "separator",
    { label: "Peel off", keys: "⌫", danger: true, run: () => void peel(view, id, outer.current) }
  ]

  return (
    <RowMenu items={editable ? items : []}>
      <div ref={outer} className="hg-sticker" data-sticker={id} data-picked={isPicked ? "" : undefined} data-lifted={lifted ?? undefined}
        tabIndex={isPicked ? 0 : -1} onKeyDown={keys} onPointerDown={grab}
        onPointerEnter={(event) => editable && (note(true), hovering.current?.(), (hovering.current = copyLook(event.currentTarget, event.altKey)))}
        onPointerLeave={() => (note(false), hovering.current?.(), (hovering.current = null))}
        onContextMenu={() => editable && setPicked({ view, id })}
        style={{ left: `min(${sticker.x}px, calc(100% + var(--hg-side, 4.75rem) - ${sticker.w}px * var(--hg-in, 0.6)))`, top: sticker.y, width: sticker.w, zIndex: 3 + sticker.z, ["--hg-spring" as string]: SETTLE.easing, ["--hg-settle" as string]: `${SETTLE.duration}ms` }}>
        <div ref={body} className="hg-sticker-body" style={{ ["--r" as string]: `${sticker.r}deg`, ["--src" as string]: `url("${sticker.src.replace(/"/g, "%22")}")` }}>
          {/* The picture and its paper, mirrored as one; its handles beside them, never the other way round. */}
          <div ref={face} className="hg-sticker-face">
            {/* Its shape known before it is read again (a sticker carried to another line is drawn afresh): never a blank frame. */}
            <Cut src={sticker.src} imgProps={{ decoding: "sync", style: shapes.has(sticker.src) ? { aspectRatio: shapes.get(sticker.src) } : undefined,
              onLoad: (event) => void shapes.set(sticker.src, event.currentTarget.naturalWidth / Math.max(1, event.currentTarget.naturalHeight)) }} />
            <span className="hg-sticker-shine" aria-hidden />
          </div>
        </div>
      </div>
    </RowMenu>
  )
}

/** While the caret is under a sticker, the sticker fades to a ghost so the words being typed show. */
function ghosts(view: EditorView): void {
  if (!liveOf(view)?.stickers.size) return
  const all = view.dom.querySelectorAll<HTMLElement>(".hg-sticker")
  if (!all.length) return
  const { selection } = view.state
  const caret = view.hasFocus() && selection.empty ? view.coordsAtPos(selection.head) : null
  for (const one of all) {
    const box = one.getBoundingClientRect()
    const under = !!caret && caret.left >= box.left - 4 && caret.left <= box.right + 4 && caret.bottom >= box.top && caret.top <= box.bottom
    if (under !== one.hasAttribute("data-ghost")) one.toggleAttribute("data-ghost", under)
  }
}

/**
 * A sticker is a cut-out lying above the page, so it goes by at its own pace as the page is scrolled, faster than the
 * words for as long as you scroll: a small one by 10%, a large one, which reads as nearer, by up to 25% (15% to 40% was "a little too high"; the owner, 16 Dec: "they kind of glide at a different pace as you scroll",
 * and of a first try that only trailed 7px and caught up: "i barely see any glide"). In the middle of the view it is
 * exactly where it was stuck; one in sight with the note at its top is so there, wherever in the window it is, so the first
 * scroll moves it from its place and never to it first (the owner, 16 Dec: it "seems to snap into a slightly different
 * position first"); and one too near the note's end to reach the middle is so at the end. Nothing is laid out again: it is the sticker's own `transform`
 * (its carry is `translate`, its turn is on its body). Still with motion off or Reduce motion.
 */
const paceOf = (wide: number): number => 0.1 + Math.max(0, Math.min(1, (wide - 60) / 240)) * 0.15
const scrollerOf = (view: EditorView): HTMLElement | null => {
  for (let at = view.dom.parentElement; at; at = at.parentElement) if (at.scrollHeight > at.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(at).overflowY)) return at
  return null
}
/** How far off its place a sticker stands now, its place's top being `top` on screen (its top: known before its picture is read). */
const slipAt = (box: HTMLElement | null, top: number, wide: number): number => {
  if (!box || still()) return 0
  const inPage = top - box.getBoundingClientRect().top + box.scrollTop
  const view = box.clientHeight
  // In the first view, 0; from there to half a view further down, smoothly into the scroll that puts it in the middle.
  const placed = Math.min(box.scrollHeight - view, Math.max(0, Math.min((inPage - view) * 2, inPage - view / 2)))
  return (placed - box.scrollTop) * paceOf(wide)
}
/** The same asked from where it is seen: how far off its place a sticker seen with its top at `seen` is. */
const slipSeen = (view: EditorView, seen: number, wide: number): number => {
  const box = scrollerOf(view)
  let slip = 0
  for (let n = 0; n < 12; n++) slip = slipAt(box, seen - slip, wide)
  return slip
}
/**
 * How a sticker gets there: carried on by the scroll's speed, and eased to a stop after it, never stopped dead the moment
 * the scroll does (the owner, 16 Dec: "a little too stiff, i want stickers to feel like they have momentum"). It never
 * goes past its place and never rocks: a spring loose enough to overshoot, and a swing on its middle, read as a jiggle
 * (the owner, 17 Dec: "i dont like that the stickers jiggle, i just asked for some scroll velocity"). A large one is
 * heavier, so a little slower about it. `x` and `v` are how far off its place it is drawn and how fast that changes.
 */
type Ride = { x: number; v: number; to: number; heavy: number }
const rides = new Map<HTMLElement, Ride>()
const slips = new WeakMap<HTMLElement, number>()
let riding = 0
const stand = (one: HTMLElement, x: number): void => {
  slips.set(one, x)
  one.style.transform = x ? `translateY(${x.toFixed(1)}px)` : ""
}
const ride = (was: number) => (now: number): void => {
  const steps = Math.max(1, Math.round(Math.min(50, now - was) / 4))
  for (const [one, r] of rides) {
    // Picked up, or gone from the page: the hand has it now.
    if (!one.isConnected || one.dataset.held !== undefined) {
      rides.delete(one)
      continue
    }
    // Damped just enough never to pass its place: about a fifth of a second to come most of the way, a large one a little more.
    const pull = 11 - r.heavy * 3
    for (let n = 0; n < steps; n++) {
      r.v += (pull * pull * (r.to - r.x) - 2 * pull * r.v) * 0.004
      r.x += r.v * 0.004
    }
    const done = Math.abs(r.to - r.x) < 0.1 && Math.abs(r.v) < 2
    stand(one, done ? r.to : r.x)
    if (done) rides.delete(one)
  }
  riding = rides.size ? requestAnimationFrame(ride(now)) : 0
}
/** Every sticker to its place for where the page is: at once, or (`carried`, by a scroll) with its weight. */
function glide(view: EditorView, box = scrollerOf(view), carried = false): void {
  const all = [...view.dom.querySelectorAll<HTMLElement>(".hg-sticker:not([data-held])")]
  // Every one read before any is moved, so the page is worked out once.
  const read = all.map((one) => ({ one, wide: one.offsetWidth, to: Math.round(slipAt(box, one.getBoundingClientRect().top - (slips.get(one) ?? 0), one.offsetWidth) * 10) / 10 }))
  for (const { one, wide, to } of read) {
    const at = slips.get(one) ?? 0
    const r = rides.get(one)
    // One on its way keeps its way, to the new place.
    if (r) r.to = to
    else if (to === at) continue
    else if (!carried || still()) stand(one, to)
    else rides.set(one, { x: at, v: 0, to, heavy: Math.max(0, Math.min(1, (wide - 60) / 240)) })
  }
  if (rides.size && !riding) riding = requestAnimationFrame(ride(performance.now()))
}
function glides(view: EditorView): () => void {
  const scrolled = (event: Event): void => {
    const box = event.target
    if (box instanceof HTMLElement && box.contains(view.dom) && liveOf(view)?.stickers.size) glide(view, box, true)
  }
  document.addEventListener("scroll", scrolled, { capture: true, passive: true })
  // The note opened, a picture over one read, or the window another size: put right before it is seen, not at the next scroll.
  const sized = new ResizeObserver(() => {
    if (!liveOf(view)?.stickers.size) return
    // The room beside the words, for a sticker stuck further along than the page is now wide (stickers.css).
    view.dom.style.setProperty("--hg-side", getComputedStyle(view.dom).paddingRight)
    const box = scrollerOf(view)
    if (box) sized.observe(box)
    glide(view, box)
  })
  sized.observe(view.dom)
  return () => (sized.disconnect(), document.removeEventListener("scroll", scrolled, true))
}

export const Stickers = Extension.create({
  name: "stickers",

  addGlobalAttributes() {
    return [
      {
        types: BLOCK_TYPES,
        attributes: {
          stickers: {
            default: null,
            // A line split in two leaves its stickers on the first half, where they were.
            keepOnSplit: false,
            // Never written into the page's HTML: copying the words copies no sticker, and Markdown has none.
            parseHTML: () => null,
            renderHTML: () => ({})
          }
        }
      }
    ]
  },

  addCommands() {
    return {
      openStickerShelf: () => ({ editor }) => (void openShelf(editor), true)
    }
  },

  addProseMirrorPlugins() {
    const editor = this.editor
    return [
      new Plugin<DecorationSet>({
        key: KEY,
        state: {
          init: (_, state) => draw(state.doc),
          apply: (tr, set) => (tr.docChanged ? (touches(tr) ? draw(tr.doc) : set.map(tr.mapping, tr.doc)) : set)
        },
        props: { decorations: (state) => KEY.getState(state) },
        // A line taken away (deleted, cut, joined into the one above) hands its stickers to the nearest line left: never lost.
        appendTransaction: (trs: readonly Transaction[], before: EditorState, after: EditorState) => {
          // ⌘Z or ⌘⇧Z here, with a sticker moved to or from another note: that note follows once this one has (echo).
          const told = crossings.size ? (trs.find((tr) => tr.getMeta("history$"))?.getMeta("history$") as { redo?: boolean } | undefined) : undefined
          const here = told && viewOf(editor)
          if (told && here) queueMicrotask(() => echo(here, !!told.redo))
          if (!trs.some((tr) => tr.docChanged) || trs.some((tr) => tr.getMeta(KEY) || tr.steps.some((step) => step instanceof AttrStep && (step as unknown as { attr: string }).attr === "stickers"))) return null
          const had = viewOf(editor) && liveOf(viewOf(editor)!)?.stickers
          if (!had?.size) return null
          const now = new Set(allStickers(after.doc).map((one) => one.sticker.id))
          const lost = [...had.values()].filter((one) => !now.has(one.sticker.id))
          if (!lost.length) return null
          const mapping = trs.map((tr) => tr.mapping).reduce((all, one) => (all.appendMapping(one), all))
          const tr = after.tr
          for (const { sticker, pos } of lost) {
            const to = hostNear(tr.doc, mapping.map(Math.min(pos, before.doc.content.size), -1))
            if (to == null) continue
            setOn(tr, to, [...listOf(tr.doc.nodeAt(to)), { ...sticker, y: Math.max(-40, Math.min(sticker.y, 24)) }])
          }
          return tr.steps.length ? tr.setMeta(KEY, "kept").setMeta("addToHistory", true) : null
        },
        view: (view) => {
          const live: Live = { stickers: new Map(), doc: null, listeners: new Set(), view, editor }
          lives.set(view, live)
          notes.add(view)
          const stopGlide = glides(view)
          const stopAside = gripsAside(view)
          return {
            update: (now, was) => {
              if (now.state.doc !== was.doc) refresh(live)
              // The words above it changed: its place moved on the screen, and how far off it stands with it.
              if (now.state.doc !== was.doc && live.stickers.size) glide(now)
              if (now.state.selection !== was.selection || now.state.doc !== was.doc) ghosts(now)
            },
            destroy: () => {
              stopGlide()
              stopAside()
              lives.delete(view)
              notes.delete(view)
              for (const one of crossings) if (one.ends.some((end) => end.view === view)) crossings.delete(one)
              if (picked?.view === view) setPicked(null)
            }
          }
        }
      })
    ]
  }
})

/**
 * Over a sticker, the line's grip steps aside: a sticker in the margin sat under the grip of the line beside it, so a
 * press meant for the sticker carried the whole line instead (sandbox-works, a sticker part way down a note). The grip
 * is beside the page's words (`.tiptap-drag-handle`, in the editor's parent), so the pointer is read there.
 * Not for a sticker lying across the grip's own place: there the grip stands over it (haligtree-editor.scss) and stays
 * on show. Stepping aside there too, it went as the pointer reached it, and a line with a sticker across its grip
 * could not be carried at all (editor-stress crowd, 18 Dec: “Memory first”).
 */
function gripsAside(view: EditorView): () => void {
  const room = view.dom.parentElement
  if (!room) return () => undefined
  const inside = (r: DOMRect, event: PointerEvent): boolean => event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom
  const over = (event: PointerEvent): void => {
    if (event.buttons) return
    // A sticker the shown grip stands over keeps the grip on show while the pointer crosses it: it never blinks out on
    // the way to it, and what is pressed is what is seen, the grip in its box and the sticker round it.
    const grip = room.querySelector<HTMLElement>(".tiptap-drag-handle.is-shown")?.getBoundingClientRect()
    const meets = (r: DOMRect): boolean => !!grip && r.left < grip.right && r.right > grip.left && r.top < grip.bottom && r.bottom > grip.top
    const on = [...view.dom.querySelectorAll<HTMLElement>(".hg-sticker")].some((one) => ((r) => inside(r, event) && !meets(r))(one.getBoundingClientRect()))
    room.toggleAttribute("data-over-sticker", on)
  }
  const gone = (): void => room.removeAttribute("data-over-sticker")
  room.addEventListener("pointermove", over, { capture: true, passive: true })
  room.addEventListener("pointerleave", gone)
  return () => {
    room.removeEventListener("pointermove", over, true)
    room.removeEventListener("pointerleave", gone)
    gone()
  }
}

/** The editor's view, once it has one. */
const viewOf = (editor: Editor): EditorView | null => {
  try {
    return editor.isDestroyed ? null : editor.view
  } catch {
    return null
  }
}
