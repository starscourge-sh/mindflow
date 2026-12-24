import { Extension, type Editor } from "@tiptap/core"
import { NodeSelection, Plugin, PluginKey } from "@tiptap/pm/state"
import type { EditorView } from "@tiptap/pm/view"

import { setLook } from "@/components/image/picture-looks"
import { inHand, makeHands, turnOver, type Axis, type Held, type Kept, type Look, type Place } from "@/components/image/picture-hands"
import { toast } from "@/components/haligtree/ui"
import { blockAt } from "@/extensions/drag-out"
import { isKey } from "@/lib/keys"
import { EASING, motionOff, still } from "@/lib/motion"
import "@/components/image/picture-turned.css"
import { mirrored, mirrorSaid, near, nextFive, shortWay, turnSaid, widthKept, type Mirror } from "@/lib/picture-hand"
import { chime } from "@/lib/sound"
import { undoIn } from "@/lib/undo-in"

/**
 * A note's picture turned, mirrored and sized by hand, or shown as a taped paper print (the owner, 23 Dec). All of it is
 * how the picture is drawn, kept beside its size on the picture itself, each change one step of ⌘Z; its file is never
 * touched. Where it stands and the room it takes are worked out by its styles (picture-turned.css), so every place that
 * shows the note shows it the same. Markdown has no way to write any of it, so there the picture goes out straight.
 */
type Attrs = { turn: number | null; mirror: Mirror; print: boolean; width: string | null; [name: string]: unknown }

/** Beside width and the rest on the picture's node (haligtree-editor.tsx). A picture with none of them says nothing new. */
export const handAttributes = {
  /** Its angle in degrees, clockwise. Null is never turned; 0 is a cut-out set straight, which leans on its own otherwise. */
  turn: {
    default: null,
    parseHTML: (element: HTMLElement) => {
      const turn = parseFloat(element.getAttribute("data-turn") ?? "")
      return Number.isFinite(turn) ? near(turn) : null
    },
    renderHTML: ({ turn }: Record<string, unknown>) => (turn == null ? {} : { "data-turn": String(turn), style: `--mf-turn: ${turn}deg` })
  },
  mirror: {
    default: null,
    parseHTML: (element: HTMLElement) => /^(x|y|xy)$/.exec(element.getAttribute("data-mirror") ?? "")?.[1] ?? null,
    renderHTML: ({ mirror }: Record<string, unknown>) => (mirror ? { "data-mirror": mirror } : {})
  },
  print: {
    default: false,
    parseHTML: (element: HTMLElement) => element.hasAttribute("data-print"),
    renderHTML: ({ print }: Record<string, unknown>) => (print ? { "data-print": "" } : {})
  }
}

// --- Changed, from the bar, a key or a menu --------------------------------------------------------------------------

const undo = (editor: Editor): (() => void) => undoIn(editor, () => void (editor.chain().focus().undo().run(), chime("undo")))
const attrsAt = (editor: Editor, at: number): Attrs | null => {
  const node = editor.state.doc.nodeAt(at)
  return node?.type.name === "image" ? (node.attrs as Attrs) : null
}
/** A cut-out leans on its own until it is turned (page-looks.css has the same two angles). */
const leanOf = (img: HTMLElement): number => (img.hasAttribute("data-sticker") ? (img.hasAttribute("data-lean") ? 1.5 : -2) : 0)
const imgAt = (editor: Editor, at: number): HTMLImageElement | null => {
  const dom = editor.view.nodeDOM(at)
  return dom instanceof HTMLImageElement ? dom : null
}

function turnTo(editor: Editor, at: number, angle: number): void {
  const img = imgAt(editor, at)
  setLook(editor, at, { turn: angle === 0 && (!img || !leanOf(img)) ? null : angle })
  chime("settled")
  toast(turnSaid(angle), undo(editor))
}

export function turnBy(editor: Editor, at: number, way: 1 | -1): void {
  const img = imgAt(editor, at)
  const attrs = attrsAt(editor, at)
  if (attrs) turnTo(editor, at, nextFive(attrs.turn ?? (img ? leanOf(img) : 0), way))
}

export function straightenAt(editor: Editor, at: number): void {
  const img = imgAt(editor, at)
  const attrs = attrsAt(editor, at)
  if (attrs && (attrs.turn ?? (img ? leanOf(img) : 0)) !== 0) turnTo(editor, at, 0)
}

export function mirrorAt(editor: Editor, at: number, axis: Axis): void {
  const attrs = attrsAt(editor, at)
  if (!attrs) return
  setLook(editor, at, { mirror: mirrored(attrs.mirror, axis) })
  chime("page")
  toast(mirrorSaid(attrs.mirror, axis), undo(editor))
}

/** “Taped print”: the picture on card, held by a strip of tape, in place of the black frame. A cut-out's subject has no card to be on, so its whole picture is shown again. */
export function printAt(editor: Editor, at: number): void {
  const attrs = attrsAt(editor, at)
  if (!attrs) return
  const on = !(attrs.print && !attrs.cutoutOn)
  setLook(editor, at, on ? { print: true, ...(attrs.cutoutOn ? { cutoutOn: false, sticker: false } : {}) } : { print: false })
  chime(on ? "stick" : "unstick")
  toast(on ? "Taped to the page as a print" : "Back in its black frame", undo(editor))
}

// --- Drawn -----------------------------------------------------------------------------------------------------------

/** What each picture's node says now, for the hand and for the end of a glide. */
const said = new WeakMap<HTMLImageElement, Attrs>()
const over = new WeakMap<HTMLImageElement, () => void>()
let byHand: HTMLImageElement | null = null
/** Every note's handles, told as a picture under them moves, turns over or comes to rest. */
const watching = new Set<(img: HTMLImageElement, what: "moves" | "over" | "rests") => void>()
const tell = (img: HTMLImageElement, what: "moves" | "over" | "rests"): void => watching.forEach((one) => one(img, what))

/** Its angle, side and size as its node says them, with the hand's hold on it let go. */
function wear(img: HTMLImageElement): void {
  const attrs = said.get(img)
  if (!attrs) return
  const angle = attrs.turn ?? (img.dataset.turning !== undefined ? leanOf(img) : 0)
  if (angle || attrs.turn != null) img.style.setProperty("--mf-turn", `${angle}deg`)
  else img.style.removeProperty("--mf-turn")
  if (attrs.width) img.style.setProperty("--mf-turn-size", attrs.width)
  else img.style.removeProperty("--mf-turn-size")
  if (attrs.mirror) img.dataset.mirror = attrs.mirror
  else delete img.dataset.mirror
  for (const one of ["--mf-turn-x", "--mf-turn-y", "--mf-turn-under", "transform"]) img.style.removeProperty(one)
}

/** Followed until it is still, then only what its node says is left on it. */
const gliding = new WeakMap<HTMLImageElement, number>()
function glide(img: HTMLImageElement, then?: () => void): void {
  cancelAnimationFrame(gliding.get(img) ?? 0)
  const frame = (): void => {
    if (img.dataset.turning === "hand") return
    tell(img, "moves")
    if (img.isConnected && img.getAnimations().some((one) => one.playState === "running")) return void gliding.set(img, requestAnimationFrame(frame))
    delete img.dataset.turning
    wear(img)
    tell(img, "rests")
    then?.()
  }
  gliding.set(img, requestAnimationFrame(frame))
}

/** The styles as they are this moment, read, so what changes next glides from here. */
const settleStyles = (img: HTMLImageElement): void => void getComputedStyle(img).rotate

/**
 * The picture's node changed (the node view's `update`): `dress` puts the new look on it. A turn, a new size and being
 * mirrored glide or turn over from how it was, whoever changed it: the bar, a key, a menu, ⌘Z. With Reduce motion it
 * only fades; with Motion off it is simply so.
 */
export function redraw(img: HTMLImageElement, was: Record<string, unknown> | null, next: Record<string, unknown>, dress: () => void): void {
  over.get(img)?.()
  said.set(img, next as Attrs)
  const changed = (name: string): boolean => !!was && was[name] !== next[name]
  if (!was || byHand === img || !img.isConnected || motionOff() || !["turn", "width", "mirror", "print"].some(changed)) {
    dress()
    if (byHand !== img && img.dataset.turning !== "hand") tell(img, "rests")
    return
  }
  const fade = (from: number, ms: number): void => void (dress(), img.animate([{ opacity: from }, { opacity: 1 }], { duration: ms, easing: EASING }), glide(img))
  if (still()) return fade(0, 200)
  if (changed("mirror")) {
    const axis: Axis = String(was.mirror ?? "").includes("x") === String(next.mirror ?? "").includes("x") ? "y" : "x"
    const turning = turnOver(img, axis, dress)
    over.set(img, turning.finish)
    tell(img, "over")
    void turning.done.then(() => (over.delete(img), tell(img, "rests")))
    return
  }
  if (changed("turn") || changed("width")) {
    // From the angle and size it stands at, the short way round.
    const from = parseFloat(getComputedStyle(img).rotate) || 0
    const to = (next.turn as number | null) ?? leanOf(img)
    img.dataset.turning = "hand"
    img.style.setProperty("--mf-turn", `${shortWay(to, from)}deg`)
    if (!was.width) img.style.setProperty("--mf-turn-size", `${img.offsetWidth}px`)
    settleStyles(img)
    img.dataset.turning = ""
    dress()
    wear(img)
    return glide(img)
  }
  fade(0.25, 240)
}

// --- In the hand -----------------------------------------------------------------------------------------------------

/** The room a picture has across: its column's, inside its padding. */
function columnOf(img: HTMLElement): number {
  const column = img.parentElement
  if (!column) return 1
  const style = getComputedStyle(column)
  return column.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
}

/** One picture as the handles hold it (picture-hands.ts). */
function heldPicture(editor: Editor, view: EditorView, img: () => HTMLImageElement | null, zoom: () => number): Held {
  let by = { x: 0, y: 0 }
  let pulled: [Axis, number] | null = null
  const at = (one: HTMLImageElement): number | null => blockAt(view, one, "image")
  const place = (): Place => {
    const one = img()
    if (!one) return { x: 0, y: 0, w: 1, h: 1, r: 0 }
    // Turned about its own middle, so its middle is its box's, whatever its angle.
    const box = one.getBoundingClientRect()
    const k = zoom()
    return { x: box.left + box.width / 2, y: box.top + box.height / 2, w: one.offsetWidth * k, h: one.offsetHeight * k, r: parseFloat(getComputedStyle(one).rotate) || 0 }
  }
  return {
    place,
    take: () => {
      const one = img()
      const pos = one && at(one)
      if (!one || pos == null) return
      over.get(one)?.()
      const { selection } = editor.state
      if (!(selection instanceof NodeSelection && selection.from === pos)) editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, pos)))
      if (!view.hasFocus()) view.focus()
    },
    draw: (look: Look, where) => {
      const one = img()
      if (!one) return
      if (one.dataset.turning !== "hand") {
        // Taken as it stands, still on its way from the last change or not.
        cancelAnimationFrame(gliding.get(one) ?? 0)
        const now = getComputedStyle(one)
        by = { x: parseFloat(now.getPropertyValue("--mf-turn-x")) || 0, y: parseFloat(now.getPropertyValue("--mf-turn-y")) || 0 }
        pulled = null
        one.style.setProperty("--mf-turn", `${parseFloat(now.rotate) || 0}deg`)
        if (!said.get(one)?.width) one.style.setProperty("--mf-turn-size", `${one.offsetWidth}px`)
        one.dataset.turning = "hand"
        document.documentElement.dataset.pictureMoving = ""
      }
      const k = zoom()
      if (look.r !== undefined) one.style.setProperty("--mf-turn", `${look.r}deg`)
      if (look.w !== undefined) one.style.setProperty("--mf-turn-size", `${look.w / k}px`)
      if (look.pulled) {
        pulled = look.pulled
        const [axis, whole] = look.pulled
        const thin = Math.max(0.004, Math.abs(whole))
        one.style.transform = axis === "x" ? `scaleX(${thin})` : `scaleY(${thin})`
        const mirror = whole < 0 ? mirrored(said.get(one)?.mirror ?? null, axis) : said.get(one)?.mirror
        if (mirror) one.dataset.mirror = mirror
        else delete one.dataset.mirror
      }
      const now = place()
      const [x, y] = where(now)
      by = { x: by.x + (x - now.x) / k, y: by.y + (y - now.y) / k }
      one.style.setProperty("--mf-turn-x", `${by.x}px`)
      one.style.setProperty("--mf-turn-y", `${by.y}px`)
      // The words under it follow its foot, which is where the hand has it, not where it will rest.
      if (!look.pulled) one.style.setProperty("--mf-turn-under", `${by.y}px`)
      tell(one, "moves")
    },
    settle: (kept: Kept | null) => {
      const one = img()
      const pos = one && at(one)
      const root = document.documentElement
      if (!one || pos == null) return void delete root.dataset.pictureMoving
      const attrs = said.get(one)!
      const lean = leanOf(one)
      let words = ""
      let next: Partial<Attrs> = {}
      if (kept && "r" in kept && kept.r !== (attrs.turn ?? lean)) ((next = { turn: kept.r === 0 && !lean ? null : kept.r }), (words = turnSaid(kept.r)))
      // The width it is drawn at: a turned one is held narrower than the hand asks, so its corners stay in the page.
      else if (kept && "w" in kept && widthKept(one.offsetWidth, columnOf(one)) !== attrs.width) ((next = { width: widthKept(one.offsetWidth, columnOf(one)) }), (words = "Resized"))
      else if (kept && "mirror" in kept) ((next = { mirror: mirrored(attrs.mirror, kept.mirror) }), (words = mirrorSaid(attrs.mirror, kept.mirror)))
      const to = kept && "r" in kept ? kept.r : attrs.turn ?? lean
      const from = parseFloat(getComputedStyle(one).rotate) || 0
      one.style.setProperty("--mf-turn", `${shortWay(to, from)}deg`)
      settleStyles(one)
      one.dataset.turning = ""
      const squeezed = pulled && Math.max(0.004, Math.abs(pulled[1]))
      const across = pulled?.[0]
      byHand = one
      try {
        if (words) setLook(editor, pos, next)
      } finally {
        byHand = null
      }
      wear(one)
      if (squeezed && !still()) one.animate([{ transform: across === "x" ? `scaleX(${squeezed})` : `scaleY(${squeezed})` }, { transform: across === "x" ? "scaleX(1)" : "scaleY(1)" }], { duration: 300, easing: EASING })
      if (squeezed) tell(one, "over")
      by = { x: 0, y: 0 }
      pulled = null
      if (words) (chime("settled"), toast(words, undo(editor)))
      // Its bar comes back once it is still, over where it stands now.
      glide(one, () => {
        if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta("imageMenu", "updatePosition"))
        requestAnimationFrame(() => requestAnimationFrame(() => inHand() || delete root.dataset.pictureMoving))
      })
    },
    straighten: () => {
      const one = img()
      const pos = one && at(one)
      if (pos != null) straightenAt(editor, pos)
    },
    sizes: () => {
      const one = img()
      const column = one ? columnOf(one) : 1
      return [Math.min(120, column * 0.3) * zoom(), column * zoom()]
    }
  }
}

/** The handles over a note's pictures: on the one picked, or the one the pointer is on. */
export const PictureHands = Extension.create({
  name: "pictureHands",
  // Its keys before Vim's (2000): with a picture picked, ⌥H and the rest are the picture's.
  priority: 2100,

  addProseMirrorPlugins() {
    const { editor } = this
    return [
      new Plugin({
        key: new PluginKey("pictureHands"),
        props: {
          handleKeyDown: (view, event) => {
            const { selection } = view.state
            if (!event.altKey || !view.editable || !(selection instanceof NodeSelection) || selection.node.type.name !== "image") return false
            const at = selection.from
            if (isKey(event, "⌥H")) mirrorAt(editor, at, "x")
            else if (isKey(event, "⌥V")) mirrorAt(editor, at, "y")
            else if (isKey(event, "⌥[")) turnBy(editor, at, -1)
            else if (isKey(event, "⌥]")) turnBy(editor, at, 1)
            else return false
            event.preventDefault()
            return true
          }
        },
        view: (view) => {
          // Laid beside the words, never in them (the editor would read a strange element there as a change), in the
          // nearest placed box round the note, so they scroll with the picture and are cut where the page is.
          let room: HTMLElement | null = null
          const roomOf = (): HTMLElement | null => {
            if (room?.contains(view.dom)) return room
            room = view.dom.parentElement
            while (room && room !== document.body && getComputedStyle(room).position === "static") room = room.parentElement
            return room
          }
          const zoom = (): number => {
            const box = roomOf()
            return box?.offsetWidth ? box.getBoundingClientRect().width / box.offsetWidth : 1
          }
          let on: HTMLImageElement | null = null
          let under: HTMLImageElement | null = null
          const held = heldPicture(editor, view, () => on, zoom)
          const hands = makeHands(held)
          const { el } = hands
          const takes = (one: EventTarget | null): one is HTMLImageElement =>
            one instanceof HTMLImageElement && view.editable && one.isConnected && !one.dataset.missing && one.offsetWidth > 0 && said.has(one) && view.dom.contains(one) && !one.closest("[data-clue-note], [inert]")
          const picked = (): HTMLImageElement | null => {
            const { selection } = view.state
            const dom = selection instanceof NodeSelection && selection.node.type.name === "image" ? view.nodeDOM(selection.from) : null
            return takes(dom as HTMLElement | null) ? (dom as unknown as HTMLImageElement) : null
          }
          const place = (): void => {
            const box = roomOf()
            if (!on || !box || !on.isConnected) return
            const { x, y, r } = held.place()
            const from = box.getBoundingClientRect()
            const k = zoom()
            const [w, h] = [on.offsetWidth, on.offsetHeight]
            Object.assign(el.style, {
              width: `${w}px`, height: `${h}px`, rotate: `${r}deg`,
              left: `${(x - from.left) / k + box.scrollLeft - box.clientLeft - w / 2}px`, top: `${(y - from.top) / k + box.scrollTop - box.clientTop - h / 2}px`
            })
            const flags = on.dataset
            const print = flags.print !== undefined && flags.cutoutOn === undefined
            const shaped = !print && (flags.paintedOn !== undefined || flags.sticker !== undefined)
            el.dataset.frame = print || shaped ? "square" : "round"
            el.style.setProperty("--round", getComputedStyle(on).borderRadius)
            el.toggleAttribute("data-shaped", shaped)
            el.toggleAttribute("data-fixed", (flags.bleed !== undefined && flags.sticker === undefined) || (flags.sticker !== undefined && flags.cutoutOn === undefined))
            hands.wear()
          }
          const sized = new ResizeObserver(() => place())
          sized.observe(view.dom)
          const show = (): void => {
            if (inHand()) return
            const chosen = picked()
            const next = under && takes(under) ? under : chosen
            if (next !== on) {
              if (on) sized.unobserve(on)
              if (next) sized.observe(next)
              // On another picture at once; leaving the last, they fade where they were.
              on = next ?? on
              if (next && el.parentElement !== roomOf()) roomOf()?.append(el)
            }
            el.toggleAttribute("data-near", !!next)
            el.toggleAttribute("data-picked", !!next && next === chosen)
            if (next) place()
            else on = null
          }
          const pointed = (event: PointerEvent): void => {
            if (event.buttons || event.pointerType === "touch") return
            const next = takes(event.target) ? event.target : null
            if (next !== under) ((under = next), show())
          }
          const left = (event: PointerEvent): void => {
            const to = event.relatedTarget
            if (event.buttons || !under || (to instanceof Node && (el.contains(to) || to === under))) return
            if (to instanceof Node && view.dom.contains(to) && takes(to)) return
            ;((under = null), show())
          }
          const watch = (img: HTMLImageElement, what: "moves" | "over" | "rests"): void => {
            if (img !== on) return
            // Turning over, or springing back from a pull, its corners are not where its handles stand: they wait until it rests.
            if (what === "over") return void el.toggleAttribute("data-over", true)
            if (what === "rests") el.removeAttribute("data-over")
            place()
          }
          // A right click on a handle is one on its picture.
          const menu = (event: MouseEvent): void => {
            event.preventDefault()
            event.stopPropagation()
            on?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: event.clientX, clientY: event.clientY, screenX: event.screenX, screenY: event.screenY }))
          }
          watching.add(watch)
          view.dom.addEventListener("pointerover", pointed)
          view.dom.addEventListener("pointerleave", left)
          el.addEventListener("pointerleave", left)
          el.addEventListener("pointerout", left)
          el.addEventListener("contextmenu", menu)
          show()
          return {
            update: show,
            destroy: () => {
              hands.stop()
              watching.delete(watch)
              sized.disconnect()
              view.dom.removeEventListener("pointerover", pointed)
              view.dom.removeEventListener("pointerleave", left)
              el.remove()
            }
          }
        }
      })
    ]
  }
})
