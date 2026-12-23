import { markOpened } from '@/lib/media-opened'
import { keySaid } from "@/lib/keys"
import { Marquee } from '@/components/haligtree/marquee'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { blurFor, lookOf } from "@/lib/pictures"
import { small } from "@/lib/small-picture"
import { createRoot } from "react-dom/client"
import { NodeSelection } from "@tiptap/pm/state"
import type { Editor } from "@tiptap/react"
import { animate, motion, useMotionTemplate, useMotionValue, useFollowValue } from "motion/react"
import { useFollowLabel, useTilt } from "@/components/haligtree/tilt"
import { Check, ScanText } from "lucide-react"
import { AliveIcon } from "@/components/ui/alive-icon"
import ExpandIcon from "@/components/ui/expand-icon"
import { Toolbar, ToolbarGroup, ToolbarSeparator } from "@/components/tiptap-ui-primitive/toolbar"
import { Button } from "@/components/tiptap-ui-primitive/button"
import { host, said } from "@/lib/host"
import { pictureLines } from "@/lib/picture-actions"
import { lookUp } from "@/components/pdf/look-up"
import { RowMenu, type RowItem } from "@/components/haligtree/row-menu"
import { PictureText, pickAll, pickedText, unpick, usePictureLines } from "@/components/image/picture-text"
import { chime } from "@/lib/sound"
import { EASE, EASING, byKeys, still } from "@/lib/motion"
import { useLive, haligtree, type Settings } from "@/lib/haligtree"
import { ChevronLeft, ChevronRight, Copy, X } from "@/components/ui/icons"
import { useEditorDom } from '@/lib/editor-dom'
import { num } from '../../../../main/dates'
import { clip } from '../../../../main/clip'

/** Asked for by the image menu's own Look button. */
const LOOK = "mf-look"
export const lookAtSelected = (editor: Editor): void => void editor.view.dom.dispatchEvent(new Event(LOOK))

/** A step taken with an arrow key, marked on `went` so the picture skips its slide. */
const KEYED = 2
// The lift and the drop: a spring, so Escape mid-flight turns it round from
// where it is rather than starting over.
// Room kept round the picture: the window's own bar on top, the viewer's below.
const TOP = 48
const FOOT = 76
const SIDE = 32

/** Drawn, and really there: a missing file's dashed note has nothing to look at. */
// One not loaded yet counts when its size is known: far down a note it loads only as it comes near the screen.
const whole = (img: HTMLImageElement): boolean => !img.dataset.missing && (img.naturalWidth > 0 || !!lookOf(img.getAttribute("src")))

/**
 * A picture as the viewer needs it: where to read it, how big it really is,
 * and where it sits on the page, if anywhere: its element, or for a picture
 * shown from another window, only its place.
 */
export type Picture = { src: string; width: number; height: number; caption: string; el: Element | null; rect?: DOMRect | null }
const pictureOf = (img: HTMLImageElement): Picture => {
  const look = lookOf(img.getAttribute("src"))
  return { src: img.currentSrc || img.src, width: img.naturalWidth || look?.[0] || 1, height: img.naturalHeight || look?.[1] || 1, caption: captionOf(img), el: img }
}

/**
 * Quick Look for any picture outside a note (a page's cover, say): it lifts
 * out of `from` when given, else simply appears. Mounts a viewer of its own.
 */
export async function openLook(src: string, from?: Element | null, caption = ""): Promise<void> {
  await openLooks([{ src, from, caption }], 0)
}

/**
 * Several pictures shown small outside a note (a goal's log pictures, a row of tiles), opened at one: the arrows step
 * through the rest. Each lifts from its own tile where it has one. Pictures that will not read are left out.
 */
export async function openLooks(list: { src: string; from?: Element | null; caption?: string }[], start: number): Promise<void> {
  const read = await Promise.all(list.map(async (one) => {
    const probe = new Image()
    probe.src = one.src
    await probe.decode().catch(() => undefined)
    return probe.naturalWidth ? { src: one.src, width: probe.naturalWidth, height: probe.naturalHeight, caption: one.caption ?? "", el: one.from ?? null } : null
  }))
  const at = read[start]
  const pictures = read.filter((one): one is Picture => !!one)
  if (!at) return
  mountLook(pictures, pictures.indexOf(at))
}

/** The viewer on a window of its own, over everything, gone once closed. */
function mountLook(pictures: Picture[], start: number): void {
  // Looked at: Files' "Last opened" says so.
  if (pictures[start]) markOpened(pictures[start].src)
  const holder = document.createElement("div")
  document.body.append(holder)
  const root = createRoot(holder)
  const done = (): void => {
    root.unmount()
    holder.remove()
  }
  root.render(<Viewer pictures={pictures} start={start} onClose={done} />)
}

/**
 * A picture shown big outside a note (a Feed post's, a log's) opened as one in
 * a note is: it lifts into the viewer, Esc puts it back, and the arrows step
 * through the other pictures of the same post (those inside its closest
 * `[data-look-group]`).
 */
export function lookAtPicture(img: HTMLImageElement | null | undefined): void {
  if (!img || !whole(img)) return
  chime("look")
  const group = [...(img.closest("[data-look-group]")?.querySelectorAll<HTMLImageElement>("img[data-look]") ?? [])].filter(whole)
  const all = group.includes(img) ? group : [img]
  mountLook(all.map(pictureOf), all.indexOf(img))
}

/** What a picture that opens the viewer wears: the hand, as every pressable thing shows (zoom-in is kept for the viewer itself, where a click zooms), and a small press as it is clicked. */
export const LOOKABLE = "cursor-pointer! transition-transform duration-150 ease-in-out active:scale-[0.98] motion-reduce:transition-none"

/** A note's pictures in reading order: image blocks only, never an emoji or a card's thumbnail. */
function picturesOf(editor: Editor): HTMLImageElement[] {
  const found: HTMLImageElement[] = []
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name !== "image") return
    const dom = editor.view.nodeDOM(pos)
    // Not one inside a folded heading: there is nowhere for it to lift from or go back to.
    if (dom instanceof HTMLImageElement && whole(dom) && dom.getClientRects().length) found.push(dom)
  })
  return found
}

/** Its own caption, else the italic line under it, else its name, else nothing worth saying. */
export function captionOf(img: HTMLImageElement): string {
  const own = img.dataset.caption?.trim() || img.closest("figure")?.querySelector("figcaption")?.textContent?.trim()
  if (own) return own
  const next = img.nextElementSibling
  // The caption written under it in the note, drawn beside the picture.
  if (next?.classList.contains("mf-caption") && next.textContent?.trim()) return next.textContent.trim()
  if (next?.tagName === "P" && next.children.length === 1 && next.firstElementChild?.tagName === "EM") return next.textContent?.trim() ?? ""
  if (img.alt) return img.alt
  // A picture pasted in whole has no name, only its bytes.
  if (img.src.startsWith("data:")) return ""
  const end = decodeURIComponent(img.src.split(/[?#]/)[0].split("/").pop() ?? "")
  // A stored file's name is only its hash.
  return /^[a-f0-9]{64}\./.test(end) ? "" : end
}

// Keys go to the viewer before anything else in the window. Added when this
// file loads, so ahead of every window listener the views add later: the box
// and the main window both take Escape for themselves otherwise.
let keys: ((event: KeyboardEvent) => boolean) | null = null
window.addEventListener(
  "keydown",
  (event) => {
    if (!keys?.(event)) return
    event.preventDefault()
    event.stopImmediatePropagation()
  },
  true
)

/**
 * Quick Look for a note's pictures: a double-click, Space on a selected
 * picture, or Look in its toolbar or right-click menu lifts it out of the
 * page to fill the window. No button hangs over a picture under the pointer:
 * it repeated those, and floated loose over the note's sticky title when
 * the picture's top was scrolled under it. Space or Escape puts it back where it came from.
 */
export function ImageLook({ editor }: { editor: Editor | null }): React.JSX.Element | null {
  const [open, setOpen] = useState<{ pictures: HTMLImageElement[]; at: number } | null>(null)

  const lookAt = useCallback(
    (img: HTMLImageElement | null) => {
      if (!editor || !img || !whole(img)) return
      const pictures = picturesOf(editor)
      const at = pictures.indexOf(img)
      if (at < 0) return
      setOpen({ pictures, at })
    },
    [editor]
  )

  // The editor's words once on the page: tiptap's view.dom throws before (lib/editor-dom.ts).
  const page = useEditorDom(editor ?? null)
  useEffect(() => {
    const dom = page
    if (!dom) return
    if (!editor || !dom) return
    const picture = (target: EventTarget | null): HTMLImageElement | null =>
      target instanceof HTMLImageElement && whole(target) && !target.closest("[data-type='emoji'], .tiptap-bookmark-image") ? target : null
    const chosen = (): HTMLImageElement | null => {
      const { selection } = editor.state
      if (!(selection instanceof NodeSelection) || selection.node.type.name !== "image") return null
      const dom = editor.view.nodeDOM(selection.from)
      return dom instanceof HTMLImageElement ? dom : null
    }
    const onDouble = (event: MouseEvent): void => {
      const img = picture(event.target)
      if (!img) return
      event.preventDefault()
      lookAt(img)
    }
    // Space only on a picture selected whole, never with the caret in words:
    // there it is a space, and in vim's normal mode a motion.
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== " " || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.isComposing) return
      // Writing its caption, the picture is still selected: a space is a space.
      if ((event.target as Element).closest?.(".mf-caption")) return
      const img = chosen()
      if (!img || !whole(img)) return
      event.preventDefault()
      event.stopPropagation()
      lookAt(img)
    }
    const onLook = (): void => lookAt(chosen())
    // Words to read, not write (a kept log, a card's back): a picture opens on one click, as any picture outside a note
    // does, and is never picked, which drew the yellow ring of a picture being edited (the owner, 20 Dec: "ui bug").
    // Heard on the way down, before ProseMirror's own press (on this same element) picks the picture.
    const onPress = (event: MouseEvent): void => {
      if (editor.isEditable || !picture(event.target)) return
      event.preventDefault()
      event.stopPropagation()
    }
    const onClick = (event: MouseEvent): void => {
      const img = editor.isEditable ? null : picture(event.target)
      if (!img) return
      event.preventDefault()
      chime("look")
      lookAt(img)
    }
    dom.addEventListener("mousedown", onPress, true)
    dom.addEventListener("click", onClick)
    dom.addEventListener("dblclick", onDouble)
    dom.addEventListener("keydown", onKey, true)
    dom.addEventListener(LOOK, onLook)
    return () => {
      dom.removeEventListener("mousedown", onPress, true)
      dom.removeEventListener("click", onClick)
      dom.removeEventListener("dblclick", onDouble)
      dom.removeEventListener("keydown", onKey, true)
      dom.removeEventListener(LOOK, onLook)
    }
  }, [page, editor, lookAt])

  return createPortal(
    <>
      {editor && <PictureTilt editor={editor} />}
      {open && <Viewer key={open.pictures[open.at].src} pictures={open.pictures.map(pictureOf)} start={open.at} onClose={() => setOpen(null)} />}
    </>,
    document.body
  )
}

// Keys pressed this recently: you are writing, and a picture swinging by the
// words would only distract.
const TYPED = 900

/**
 * A note's picture lies flat (its tilt toward the pointer left with “Tilt
 * pictures in notes”, cut list #54), and its caption leaves the line under it
 * to ride beside the pointer, with Tilt's springs and label. The line under it
 * only fades while the label carries its words, so nothing below moves and the
 * words are never shown twice (unless they run past the label's two lines,
 * when it stays so all of them can be read); it is back the moment the pointer leaves the
 * picture, which is the only way to reach it, so a click on it still writes.
 * Never on a picture that is selected (its toolbar is over it), held, dragged,
 * while you type or write its caption, for a touch, or with Motion off: the
 * plain caption only. Settings no longer has a row for either; the caption
 * follows unless an old stored `captionFollows` is false.
 */
function PictureTilt({ editor }: { editor: Editor }): React.ReactNode {
  const tilt = useTilt(6, 1.015)
  const settings = useLive(haligtree.settings, null as Settings | null)
  const following = useRef(true)
  following.current = settings?.captionFollows !== false
  const name = useFollowLabel({ wrap: true, most: 3 })
  const [caption, setCaption] = useState<string | null>(null)
  const on = useRef<HTMLImageElement | null>(null)
  // Where that picture lies flat: the pointer is read against this, never the
  // tipped picture, whose corners swing out from under it and would flicker.
  const area = useRef<DOMRect | null>(null)
  const faded = useRef<HTMLElement | null>(null)
  const transform = useMotionTemplate`perspective(700px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) scale(${tilt.grow})`
  const fade = (line: HTMLElement | null): void => {
    if (faded.current === line) return
    if (faded.current) delete faded.current.dataset.following
    if (line) line.dataset.following = ""
    faded.current = line
  }
  tilt.onFlat(() => {
    name.hide()
    fade(null)
  })

  // The editor's words once on the page: tiptap's view.dom throws before (lib/editor-dom.ts).
  const page = useEditorDom(editor ?? null)
  useEffect(() => {
    const dom = page
    if (!dom) return
    let typed = 0
    // A picture never tilts toward the pointer: the one look kept when “Tilt pictures in notes” went (cut list #54).
    const tips = (): boolean => false
    const resting = (): boolean => Math.abs(tilt.x.get()) < 0.01 && Math.abs(tilt.y.get()) < 0.01 && Math.abs(tilt.grow.get() - 1) < 0.0005
    // Written on the picture in the frame the springs moved in: one transform, nothing measured.
    const unsubscribe = transform.on("change", (value) => {
      if (on.current) on.current.style.transform = resting() || !tips() ? "" : value
    })
    // Flat at once, not on its spring: a press means the picture is about to
    // be selected, lifted into Look or dragged, each from its real place.
    const snap = (): void => {
      tilt.flat()
      for (const value of [tilt.x, tilt.y, tilt.glow]) value.jump(0)
      tilt.grow.jump(1)
      if (on.current) on.current.style.transform = ""
    }
    const lineUnder = (img: HTMLImageElement): HTMLElement | null => {
      const next = img.nextElementSibling
      return next instanceof HTMLElement && next.classList.contains("mf-caption") && next.textContent?.trim() ? next : null
    }
    const chosen = (img: HTMLImageElement): boolean => {
      const { selection } = editor.state
      return selection instanceof NodeSelection && editor.view.nodeDOM(selection.from) === img
    }
    // Its box with the tip taken off for a moment.
    const flatRect = (img: HTMLImageElement): DOMRect => {
      const tipped = img.style.transform
      img.style.transform = ""
      const box = img.getBoundingClientRect()
      img.style.transform = tipped
      return box
    }
    const inside = (event: PointerEvent): boolean => {
      const box = area.current
      return !!box && event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom
    }
    const onMove = (event: PointerEvent): void => {
      if (!tips() && !following.current) {
        if (on.current) (snap(), name.hide(), fade(null))
        on.current = null
        area.current = null
        return
      }
      // Still its place while the pointer is over the picture or what lies
      // under it (a corner tipped away shows its line or the page), never over
      // something on top of it, such as its toolbar.
      const under = event.target instanceof Node && !!on.current && event.target.contains(on.current)
      const img = on.current && inside(event) && under ? on.current
        : event.target instanceof HTMLImageElement && dom.contains(event.target) && whole(event.target) && !event.target.closest("[data-type='emoji'], .tiptap-bookmark-image") ? event.target : null
      if (img !== on.current) {
        if (on.current) snap()
        on.current = img
        area.current = null
      }
      if (!img) return
      area.current ??= flatRect(img)
      if (chosen(img) || performance.now() - typed < TYPED || document.activeElement?.closest(".mf-caption") || dom.classList.contains("dragging")) return tilt.flat()
      // Leant even when the picture stays flat: the same rules (a mouse, no
      // button held, Motion on) then decide whether its caption follows.
      if (!tilt.lean(event, area.current!)) return
      const line = following.current ? lineUnder(img) : null
      if (!line) return void (name.hide(), fade(null))
      const text = line.textContent!.trim()
      setCaption(text)
      // Kept within the picture. A caption longer than the label's two
      // lines stays under the picture too, so all of it can still be read.
      const fits = name.measure(text).whole
      name.follow(event.clientX, event.clientY, area.current!)
      fade(fits ? line : null)
    }
    // Out of the window altogether: every other way off the picture is a move
    // (read on the whole window, so a handle or a toolbar lying over the
    // picture's edge is still its place, not a way out).
    const onOut = (event: PointerEvent): void => {
      if (on.current && !event.relatedTarget) tilt.flat()
    }
    // The page moved under it: its flat place is somewhere else now. Only a
    // scroll that carries the picture: a list scrolling elsewhere leaves it be.
    const onScroll = (event: Event): void => {
      if (!on.current || !(event.target instanceof Node) || !event.target.contains(on.current)) return
      snap()
      on.current = null
      area.current = null
    }
    const onKey = (): void => {
      typed = performance.now()
      if (on.current) tilt.flat()
      // What is typed can move the picture: measured again on the next move.
      area.current = null
    }
    // A press may resize or move it: measured again on the next move. It settles flat on its
    // spring, as when the pointer leaves: snapped flat at once, a click looked like a jolt.
    // A drag still starts from its real place (dragstart snaps).
    const onPress = (): void => {
      if (on.current) tilt.flat()
      area.current = null
    }
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerout", onOut)
    dom.addEventListener("dragstart", snap)
    window.addEventListener("scroll", onScroll, true)
    dom.addEventListener("keydown", onKey, true)
    window.addEventListener("pointerdown", onPress, true)
    return () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerout", onOut)
      dom.removeEventListener("dragstart", snap)
      window.removeEventListener("scroll", onScroll, true)
      dom.removeEventListener("keydown", onKey, true)
      window.removeEventListener("pointerdown", onPress, true)
      unsubscribe()
      snap()
      on.current = null
      area.current = null
    }
  }, [page, editor]) // eslint-disable-line react-hooks/exhaustive-deps

  return name.label(caption)
}

/** Where a picture sits when it fills the window: never past its own size. */
function fitOf(picture: Picture): { left: number; top: number; width: number; height: number; scale: number } {
  const roomW = innerWidth - SIDE * 2
  const roomH = innerHeight - TOP - FOOT
  const scale = Math.min(1, roomW / picture.width, roomH / picture.height)
  const width = picture.width * scale
  const height = picture.height * scale
  return { left: (innerWidth - width) / 2, top: TOP + (roomH - height) / 2, width, height, scale }
}

/**
 * Where the frame starts from (or goes back to) to sit over `rect`: moved and
 * scaled about its centre, and tipped a few degrees toward where it is going,
 * the way a card turns as it is lifted, settling flat once there.
 */
function from(rect: DOMRect, fit: ReturnType<typeof fitOf>): { transform: string } {
  const dx = rect.left + rect.width / 2 - (fit.left + fit.width / 2)
  const dy = rect.top + rect.height / 2 - (fit.top + fit.height / 2)
  // Flat, straight out of its place and straight back: the first way it
  // grew, which reads calmer than a tilt in flight. One transform string, so
  // the lift stays on the compositor while the full-size picture decodes.
  return { transform: `translate(${dx}px, ${dy}px) scale(${rect.width / fit.width})` }
}

export function Viewer({ pictures, start, onClose, awayRef }: {
  pictures: Picture[]
  start: number
  onClose: () => void
  /** Filled with a quick, quiet close, for a host that must put it away (its window left for another app). */
  awayRef?: React.RefObject<(() => void) | null>
}): React.JSX.Element {
  const [at, setAt] = useState(start)
  const [, setSize] = useState(0)
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0, smooth: true })
  const frame = useRef<HTMLDivElement>(null)
  const backdrop = useRef<HTMLDivElement>(null)
  const foot = useRef<HTMLDivElement>(null)
  const leaving = useRef(false)
  // Which way the last step went; none yet means the picture is still lifting.
  const went = useRef(0)
  const drag = useRef<{ x: number; y: number; from: { x: number; y: number }; moved: boolean } | null>(null)

  const picture = pictures[at]
  const img = picture.el
  const fit = fitOf(picture)
  const src = picture.src
  const stored = src.startsWith("haligtree://assets/")
  // A big stored picture is drawn at the screen's size, its copy made once by the Mac (`?w=`, index.ts): drawing and
  // moving its original (up to 141 megapixels here) held the window for seconds as it opened and as it closed (the user,
  // 15 Nov 2026: "preview the images is glitchy and takes a while, it actually freeses"). Zoomed in, the original comes in
  // once it has been read, and stays.
  const screenLong = Math.max(screen.width, screen.height) * devicePixelRatio
  const shrunk = stored && Math.max(picture.width, picture.height) > screenLong
  const [sharp, setSharp] = useState(false)
  useEffect(() => {
    if (!shrunk || sharp || view.zoom <= 1) return
    let gone = false
    const full = new Image()
    full.src = src
    void full.decode().then(() => !gone && setSharp(true), () => undefined)
    return () => void (gone = true)
  }, [shrunk, sharp, view.zoom > 1, src]) // eslint-disable-line react-hooks/exhaustive-deps
  const drawn = shrunk && !sharp ? small(src, screenLong) : src
  const caption = picture.caption
  const most = Math.max(4, 2 / fit.scale)
  // Its words where they lie (Live Text), read once by the Mac; none shown until there are some.
  const text = usePictureLines(stored ? src : null)
  const words = text.lines?.length ? text.lines : null
  const layer = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onResize = (): void => setSize((n) => n + 1)
    window.addEventListener("resize", onResize)
    return () => window.removeEventListener("resize", onResize)
  }, [])

  // The picture in the note stands empty while it is out, so it reads as lifted rather than copied.
  useEffect(() => {
    if (!(img instanceof HTMLElement)) return
    img.style.visibility = "hidden"
    return () => void (img.style.visibility = "")
  }, [img])

  /** Zoom to `zoom` keeping the point at (px, py) in the window where it is. */
  const zoomTo = useCallback(
    (zoom: number, px = innerWidth / 2, py = fit.top + fit.height / 2, smooth = true) =>
      setView((was) => {
        const next = Math.min(most, Math.max(1, zoom))
        const cx = innerWidth / 2
        const cy = fit.top + fit.height / 2
        const x = px - cx - ((px - cx - was.x) / was.zoom) * next
        const y = py - cy - ((py - cy - was.y) / was.zoom) * next
        // Never pushed so far that the window shows past the picture's edge.
        const spanX = Math.max(0, (fit.width * next - (innerWidth - SIDE * 2)) / 2)
        const spanY = Math.max(0, (fit.height * next - (innerHeight - TOP - FOOT)) / 2)
        return { zoom: next, x: Math.max(-spanX, Math.min(spanX, x)), y: Math.max(-spanY, Math.min(spanY, y)), smooth }
      }),
    [fit.height, fit.top, fit.width, most]
  )

  const close = useCallback(async (quick = false) => {
    if (leaving.current) return
    leaving.current = true
    if (!quick) chime("unlook")
    // Quick (or by a key): the same way back, quicker.
    // Put away by a key (Esc, Space) it goes back the same way it came, only quicker.
    if (still() || !frame.current) return onClose()
    const pace = quick || byKeys() ? 0.6 : 1
    // Back to where it sits now: the note may have scrolled while it was out.
    // With nowhere to go back to, it settles away where it is.
    img?.scrollIntoView({ block: "nearest" })
    // Only back into its place when all of it is in view: a picture partly
    // under the note's edge would land over the footer for a moment.
    const shown = (rect: DOMRect): boolean => {
      for (let up = img?.parentElement; up; up = up.parentElement) {
        if (!/(auto|scroll|hidden)/.test(getComputedStyle(up).overflowY)) continue
        const view = up.getBoundingClientRect()
        if (rect.top < view.top - 1 || rect.bottom > view.bottom + 1) return false
      }
      return rect.top >= 0 && rect.bottom <= innerHeight
    }
    const place = img?.isConnected ? img.getBoundingClientRect() : null
    const home = place ? (shown(place) ? place : null) : picture.rect ?? null
    setView({ zoom: 1, x: 0, y: 0, smooth: true })
    await Promise.all([
      home ? animate(frame.current, from(home, fit), { duration: 0.24 * pace, ease: EASE }) : animate(frame.current, { transform: "translate(0px, 0px) scale(0.96)", opacity: 0 }, { duration: 0.18 * pace, ease: EASE }),
      backdrop.current && animate(backdrop.current, { opacity: 0 }, { duration: 0.18 * pace, ease: EASE }),
      foot.current && animate(foot.current, { opacity: 0 }, { duration: 0.12 * pace, ease: [0.42, 0, 0.58, 1] as const }),
    ])
    onClose()
  }, [fit, img, onClose, picture.rect])
  // The box floats over every app: left for another, a picture open in it goes, not left standing over what you went to.
  useEffect(() => {
    if (/[?&](view|note|drawing)=/.test(location.search)) return
    const away = (): void => {
      if (leaving.current) return
      leaving.current = true
      onClose()
    }
    window.addEventListener("blur", away)
    return () => window.removeEventListener("blur", away)
  }, [onClose])

  useEffect(() => {
    if (!awayRef) return
    awayRef.current = () => void close(true)
    return () => void (awayRef.current = null)
  }, [awayRef, close])

  const stepBy = useCallback(
    (by: number, keyed = false) => {
      const next = at + by
      if (next < 0 || next >= pictures.length) return chime("nope")
      went.current = keyed ? by * KEYED : by
      chime("page")
      setView({ zoom: 1, x: 0, y: 0, smooth: false })
      setAt(next)
    },
    [at, pictures.length]
  )

  // Its own pixels, here rather than handed to another app: shrunk to fit,
  // one click shows it at full size, centred, and another fits it again.
  const fullSize = (): void => (chime(view.zoom > 1 ? "zoomout" : "zoomin"), zoomTo(view.zoom > 1 ? 1 : 1 / fit.scale))
  // Copied, said where you clicked: the button becomes a tick for a moment, as
  // well as the sound, so it is seen to have worked, and a failure is seen too.
  const [copied, setCopied] = useState<"yes" | "no" | null>(null)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const copyIt = async (): Promise<void> => {
    const done = !!(await host().copyImage?.(src))
    chime(done ? "copy" : "nope")
    setCopied(done ? "yes" : "no")
    clearTimeout(copyTimer.current)
    copyTimer.current = setTimeout(() => setCopied(null), 1400)
  }

  // Picked words on the clipboard as plain text, a line to a line.
  const copyWords = (picked: string): void =>
    void navigator.clipboard.writeText(picked).then(
      () => {
        const count = picked.split(/\s+/).length
        said(count === 1 ? "Copied the word" : `Copied ${num(count)} words`)
      },
      () => said("Could not copy it", false)
    )
  const selectAll = (): void => void (pickAll(layer.current) && chime("select"))

  useEffect(() => {
    keys = (event) => {
      if (leaving.current) return true
      // Its right-click menu open: the keys are the menu's (Esc shuts it, the arrows move in it).
      if (document.querySelector("[role='menu']")) return false
      const key = keySaid(event)
      // Picked words first: Esc lets go of them, ⌘C copies them; ⌘A picks every word.
      const picked = pickedText(layer.current)
      if (key === "Escape" && picked) unpick(layer.current)
      else if (event.metaKey && key === "c" && picked) copyWords(picked)
      else if (event.metaKey && key === "a" && words) selectAll()
      else if (key === "Escape" || (key === " " && !event.metaKey)) void close()
      else if (key === "ArrowLeft" || key === "ArrowRight") stepBy(key === "ArrowLeft" ? -1 : 1, true)
      else if (key === "+" || key === "=") zoomTo(view.zoom * 1.4)
      else if (key === "-") zoomTo(view.zoom / 1.4)
      else if (key === "0") zoomTo(1)
      else if (event.metaKey && key === "c" && stored) void copyIt()
      // Any other plain key is kept from the note underneath; ⌘ chords go on.
      else return !event.metaKey
      return true
    }
    return () => void (keys = null)
  })

  const onWheel = (event: React.WheelEvent): void => {
    // A pinch arrives as a wheel with Control held, in much smaller steps.
    zoomTo(view.zoom * Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0025)), event.clientX, event.clientY, false)
  }
  const onDown = (event: React.PointerEvent): void => {
    if (view.zoom <= 1 || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, from: { x: view.x, y: view.y }, moved: false }
  }
  const onMove = (event: React.PointerEvent): void => {
    const was = drag.current
    if (!was) return
    was.moved = true
    const spanX = Math.max(0, (fit.width * view.zoom - (innerWidth - SIDE * 2)) / 2)
    const spanY = Math.max(0, (fit.height * view.zoom - (innerHeight - TOP - FOOT)) / 2)
    const x = Math.max(-spanX, Math.min(spanX, was.from.x + event.clientX - was.x))
    const y = Math.max(-spanY, Math.min(spanY, was.from.y + event.clientY - was.y))
    setView((now) => ({ ...now, x, y, smooth: false }))
  }
  // A click is what the zoom cursor promises: in on the spot you clicked, to
  // the picture's own pixels (or twice its size), and a click again back to
  // fitting. A drag to look around is not a click.
  const onClickImage = (event: React.MouseEvent): void => {
    if (drag.current?.moved) return void (drag.current = null)
    drag.current = null
    // A click off the picked words lets go of them, as in Preview, without zooming too.
    if (pickedText(layer.current)) return unpick(layer.current)
    chime(view.zoom > 1 ? "zoomout" : "zoomin")
    zoomTo(view.zoom > 1 ? 1 : fit.scale < 1 ? 1 / fit.scale : 2, event.clientX, event.clientY)
  }

  // The first frame grows out of the picture's place in the note; a step
  // after that slides in from the side it came from.
  const lifting = went.current === 0
  const place = img?.isConnected ? img.getBoundingClientRect() : picture.rect ?? null
  // It lifts out of the note however it was opened, as Quick Look grows a file out of Finder on
  // Space: simply there, the Space preview read as a cut. By a key it is quicker (keyed, below).
  const keyed = byKeys()
  const initial = still()
    ? false
    : lifting
      ? place ? { ...from(place, fit), opacity: 1 } : { transform: "translate(0px, 0px) scale(0.96)", opacity: 0 }
      // Stepped with the arrow keys, the next one is simply there, the way
      // the system's Quick Look pages; by the buttons it comes in from its side.
      : Math.abs(went.current) === KEYED ? false : { transform: `translate(${went.current * 16}px, 0px) scale(1)`, opacity: 0 }

  // The first frame grows out of the picture's place in the note, played by the browser on the frame:
  // left to Motion's `initial` it showed the picture whole at once, with no lift, opened by Space or a click.
  const lifted = useRef(false)
  useLayoutEffect(() => {
    if (lifted.current || !lifting || !frame.current || still()) return
    lifted.current = true
    const start = initial && typeof initial === "object" && "transform" in initial ? String(initial.transform) : null
    if (!start) return
    frame.current.animate([{ transform: start, opacity: place ? 1 : 0 }, { transform: "translate(0px, 0px) scale(1)", opacity: 1 }], { duration: keyed ? 240 : 300, easing: EASING })
  }, [])

  useEffect(() => void chime("look"), [])

  // At rest the picture leans away from the pointer, the way a print tilts
  // when you press near one edge: a few degrees, on a soft spring. Not while
  // zoomed (panning has the pointer) and not with Motion off.
  const leanX = useFollowValue(useMotionValue(0), { type: 'tween', duration: 0.3, ease: [0.42, 0, 0.58, 1] as const })
  const leanY = useFollowValue(useMotionValue(0), { type: 'tween', duration: 0.3, ease: [0.42, 0, 0.58, 1] as const })
  const lean = (event: React.PointerEvent): void => {
    // A picture with words stays flat, so they are picked where they are seen.
    if (still() || view.zoom > 1 || words) return
    const box = event.currentTarget.getBoundingClientRect()
    const nx = (event.clientX - box.left) / box.width - 0.5
    const ny = (event.clientY - box.top) / box.height - 0.5
    leanY.set(-nx * 8)
    leanX.set(ny * 8)
  }
  const unlean = (): void => (leanX.set(0), leanY.set(0))
  useEffect(() => void (view.zoom > 1 && unlean()), [view.zoom]) // eslint-disable-line react-hooks/exhaustive-deps

  const moves = view.smooth && !still() ? "transform 0.24s cubic-bezier(0.42, 0, 0.58, 1)" : "none"
  // Right-click on the picture: the picked words' own lines first, then the picture's.
  const menuOf = (): RowItem[] => {
    const picked = pickedText(layer.current)
    const range = picked ? getSelection()?.getRangeAt(0).cloneRange() : undefined
    const box = range?.getBoundingClientRect()
    const own: RowItem[] = picked && box
      ? [
          { label: "Copy", keys: "⌘C", run: () => copyWords(picked) },
          { label: `Look Up “${clip(picked, 24)}”`, run: () => lookUp({ words: picked.replace(/\s+/g, " "), x: box.left + box.width / 2, y: box.bottom, from: { where: caption, link: "" }, range }) },
          "separator",
        ]
      : []
    return [
      ...own,
      words && !picked && { label: "Select all text", keys: "⌘A", run: selectAll },
      // About the words when some are picked: the picture's own copy stays on its bar (and would fold "Copy" away).
      stored && !picked && { label: "Copy picture", run: () => void copyIt() },
      words && { label: "Text in it", items: pictureLines(src) },
    ]
  }

  return (
    <div className="mf-look" role="dialog" aria-label="Look" aria-modal="true" onWheel={onWheel}>
      <motion.div
        ref={backdrop}
        className="mf-look-backdrop"
        initial={still() ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: keyed ? 0.16 : 0.24, ease: EASE }}
        onClick={() => void close()}
      />
      {/* Somewhere to hold the window by, where its title bar was: above the picture (TOP), never over it, and gone while zoomed in, when the picture may reach the top. */}
      {view.zoom <= 1 && <div data-drag-strip="" aria-hidden className="absolute inset-x-0 top-0 h-10 [-webkit-app-region:drag]" />}
      <motion.div
        key={at}
        ref={frame}
        className="mf-look-frame"
        style={{ left: fit.left, top: fit.top, width: fit.width, height: fit.height }}
        // The lift out of the note is played below, on the frame itself; Motion carries only the steps.
        initial={lifting ? false : initial}
        animate={{ transform: "translate(0px, 0px) scale(1)", opacity: 1 }}
        // The lift on the app's strong ease-in-out (a spring cannot carry a transform written as words: it
        // jumped to the end), quicker by a key; a step is the plain quick slide.
        transition={{ duration: lifting ? (keyed ? 0.24 : 0.3) : 0.18, ease: EASE }}
      >
        <RowMenu items={() => menuOf()}>
        <motion.div className="mf-look-lean" style={{ rotateX: leanX, rotateY: leanY }} onPointerMove={lean} onPointerLeave={unlean}>
        <img
          src={drawn}
          alt={caption}
          draggable={false}
          className="mf-look-image"
          data-zoomed={view.zoom > 1 ? "" : undefined}
          // Its colours until it has loaded: a picture far down the note may not have yet.
          onLoad={(event) => void (event.currentTarget.style.backgroundImage = "")}
          style={{
            backgroundImage: lookOf(src)?.[3] || lookOf(src)?.[4] ? undefined : blurFor(src),
            backgroundSize: "100% 100%",
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
            transition: moves,
          }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onClick={onClickImage}
        />
        {words && <PictureText lines={words} width={fit.width} height={fit.height} transform={`translate(${view.x}px, ${view.y}px) scale(${view.zoom})`} transition={moves} layerRef={layer} kept={text.kept} />}
        </motion.div>
        </RowMenu>
      </motion.div>
      {/* Words found: a small pill at the picture's corner says they can be picked, as Photos marks Live Text. */}
      {words && (
        <motion.div
          className="mf-look-text-pill"
          style={{ right: Math.max(12, innerWidth - fit.left - fit.width + 12), bottom: Math.max(12, innerHeight - fit.top - fit.height + 12) }}
          initial={still() ? false : { opacity: 0, transform: "scale(0.96)" }}
          animate={{ opacity: 1, transform: "scale(1)" }}
          transition={{ duration: 0.2, delay: still() || !text.kept ? 0 : 0.14, ease: EASE }}
        >
          <Toolbar variant="floating">
            <Button data-style="ghost" tooltip="Select all text" shortcutKeys="mod+a" aria-label="Select text" onClick={selectAll}>
              <ScanText className="tiptap-button-icon" />
              <span className="tiptap-button-text">Select text</span>
            </Button>
          </Toolbar>
        </motion.div>
      )}
      <motion.div
        ref={foot}
        className="mf-look-foot"
        initial={still() ? false : { opacity: 0, transform: "translateY(6px)" }}
        animate={{ opacity: 1, transform: "translateY(0px)" }}
        transition={{ duration: 0.24, delay: still() ? 0 : 0.14, ease: EASE }}
      >
        <Toolbar variant="floating">
          {caption && <span className="mf-look-caption"><Marquee>{caption}</Marquee></span>}
          {pictures.length > 1 && (
            <ToolbarGroup>
              <Button data-style="ghost" tooltip="Previous" shortcutKeys="←" aria-label="Previous picture" disabled={at === 0} onClick={() => stepBy(-1)}>
                <ChevronLeft className="tiptap-button-icon" />
              </Button>
              <span className="mf-look-count">
                {num(at + 1)} / {num(pictures.length)}
              </span>
              <Button data-style="ghost" tooltip="Next" shortcutKeys="→" aria-label="Next picture" disabled={at === pictures.length - 1} onClick={() => stepBy(1)}>
                <ChevronRight className="tiptap-button-icon" />
              </Button>
            </ToolbarGroup>
          )}
          {(caption || pictures.length > 1) && <ToolbarSeparator />}
          <ToolbarGroup>
            {fit.scale < 1 && (
              <Button data-style="ghost" tooltip={view.zoom > 1 ? "Fit to window" : "Full size"} aria-label={view.zoom > 1 ? "Fit to window" : "Full size"} onClick={fullSize}>
                <AliveIcon icon={ExpandIcon} size={16} className="tiptap-button-icon" />
              </Button>
            )}
            {stored && (
              <Button data-style="ghost" tooltip={copied === "yes" ? "Copied" : copied === "no" ? "Could not copy it" : "Copy picture"} shortcutKeys="mod+c" aria-label={copied === "yes" ? "Copied" : "Copy picture"} onClick={() => void copyIt()}>
                {/* The two glyphs share one cell and crossfade, so the button never changes size. The
                    living copy icon sits inside a display: contents span, so it is placed through it. */}
                <span className="grid size-4 place-items-center leading-none [&>*]:col-start-1 [&>*]:row-start-1 [&>.contents>*]:col-start-1 [&>.contents>*]:row-start-1">
                  <Copy size={16} className={`tiptap-button-icon transition-[opacity,scale,filter] duration-160 ${copied === "yes" ? "scale-75 opacity-0 blur-[2px]" : ""}`} />
                  <Check className={`tiptap-button-icon text-(--tt-color-text-green) transition-[opacity,scale,filter] duration-160 ${copied === "yes" ? "" : "scale-75 opacity-0 blur-[2px]"}`} />
                </span>
              </Button>
            )}
            <Button data-style="ghost" tooltip="Close" shortcutKeys="Esc" aria-label="Close" onClick={() => void close()}>
              <X className="tiptap-button-icon" />
            </Button>
          </ToolbarGroup>
        </Toolbar>
      </motion.div>
    </div>
  )
}
