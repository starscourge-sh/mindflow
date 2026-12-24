import { createElement } from "react"
import { createRoot } from "react-dom/client"
import { decodeHTML } from "entities"
import type { NodeViewRendererProps } from "@tiptap/core"
import type { Decoration, NodeView } from "@tiptap/pm/view"

import type { BookmarkAttributes } from "@/extensions/bookmark"
import { Orb } from "@/components/haligtree/orb"
import { idThumbs, isYouTube, videoId, wideThumb } from "../../../../main/video-thumbs"
import { siteIcon, siteSaid } from '../../../../main/site-hosts'
import { EASING, still } from "@/lib/motion"
import { lookOf, paintWhileLoading, withoutBands } from "@/lib/pictures"
import { forget, keptOf, remember } from "@/lib/card-pictures"
import { lazyRoot } from "@/lib/lazy-root"
import { stopLikeTiptap } from "@/lib/plain-node-view"
import { readThenWrite, writeTogether } from "@/lib/frame-writes"
import { BookmarkButtons } from "@/components/bookmark/bookmark-view"
import { followLink } from "@/components/pdf/pdf-reader"

/**
 * The link preview card.
 *
 * A node view rather than plain markup, because the card needs a control
 * inside it and the markup version was an `<a>`: one interactive element may
 * not sit inside another, and a click anywhere on an anchor is handed to the
 * browser to follow before any handler of ours is reached. Divs and a real
 * button own their own clicks, so there is nothing to out-race.
 *
 * Plain elements rather than React: a React view per card cost the most of
 * opening a note with many (the Engineering Codex has 52). Its two buttons,
 * which show only on hover, are drawn by React once the pointer first comes
 * over the card. The elements are the ones the React view made, classes and
 * all: `.react-renderer.node-bookmark` around `.tiptap-bookmark`.
 *
 * `renderHTML` on the node still writes the anchor. That is what lands on the
 * clipboard and in an export, where a card is just a link.
 */
export function bookmarkNodeView(props: NodeViewRendererProps): NodeView {
  let node = props.node
  let decorations = props.decorations as readonly Decoration[]
  let picked = false
  // A card holds no text for the browser to paint, so a select-all swept past
  // it and left it looking untouched: picked on its own, or inside a range
  // (the decoration from extensions/selected-nodes.ts), it says so.
  const shown = drawnCard(node.attrs as BookmarkAttributes, {
    keeps: () => props.editor.isEditable,
    selected: () => picked || decorations.some((decoration) => (decoration as unknown as { spec?: { inRange?: boolean } }).spec?.inRange === true),
  })
  const { dom } = shown

  return {
    dom,
    update(next, nextDecorations) {
      if (next.type !== node.type) return false
      const changed = next.attrs !== node.attrs
      node = next
      decorations = nextDecorations
      if (changed) shown.draw(next.attrs as BookmarkAttributes)
      else shown.select()
      return true
    },
    selectNode() {
      picked = true
      dom.classList.add("ProseMirror-selectednode")
      shown.select()
    },
    deselectNode() {
      picked = false
      dom.classList.remove("ProseMirror-selectednode")
      shown.select()
    },
    // The buttons own their clicks; a press anywhere else picks the card.
    stopEvent: (event) => stopLikeTiptap(event, dom, null, node),
    ignoreMutation: () => true,
    destroy: shown.destroy,
  }
}

/**
 * What a card is drawn from: a card's attributes in a note's words, or a link note's properties (link-head.tsx), one
 * shape for both. `failed`: the page was asked and gave no card, and why (link-card.ts `askLinkPage`).
 */
export type CardFacts = BookmarkAttributes & { failed?: CardFailure }
export type CardFailure = "offline" | "unreachable" | "missing" | "none"

/** Why a card has no preview, said where its site goes: the cause that was checked, never one word for all. */
const FAILED: Record<CardFailure, string> = {
  offline: "No preview: this Mac was offline",
  unreachable: "No preview: the site could not be reached",
  missing: "No preview: the site has no page at this address",
  none: "No preview: the page names nothing to show",
}

/**
 * The card itself, in a note's words or at the top of a link note's page. `keeps`: its pictures may be kept with the
 * book (not in a note only being read); `selected`: whether it is picked.
 */
export function drawnCard(first: CardFacts, { keeps, selected = () => false }: { keeps: () => boolean; selected?: () => boolean }): {
  dom: HTMLElement
  draw: (next: CardFacts) => void
  select: () => void
  destroy: () => void
} {
  let attrs = first
  const dom = document.createElement("div")
  dom.className = "react-renderer node-bookmark"
  const card = document.createElement("div")
  card.setAttribute("data-node-view-wrapper", "")
  card.style.whiteSpace = "normal"
  dom.append(card)
  // A click opens it as a link in the words opens (pdf-reader.tsx followLink): the browser, and on ⌥-click the
  // reader, as the shortcuts list says of "a link, row or card" (⌥-click went to the browser too).
  card.addEventListener("click", (event) => {
    if (!attrs.loading) followLink(attrs.href, event)
  })

  // The buttons keep one place, after the card's words, across redraws.
  const buttons = document.createElement("span")
  buttons.style.display = "contents"
  const drawnButtons = lazyRoot(buttons, card, () => createElement(BookmarkButtons, { href: attrs.href, loading: !!attrs.loading }))

  const select = (): void => {
    card.className = `tiptap-bookmark${selected() ? " is-selected" : ""}`
  }

  let undo: (() => void) | null = null
  const draw = (): void => {
    undo?.()
    undo = null
    const { href, image: saved, loading } = attrs
    // The icon as the note has it, and the copy kept with the book when there is one.
    const iconFrom = siteIcon(href ?? "", attrs.icon ?? "")
    const icon = keptOf(iconFrom)
    // Cards kept before entities were decoded on fetching ("What&#x27;s new") read right too.
    const [title, description, named] = [attrs.title, attrs.description, attrs.site].map((text) => decodeHTML(text ?? ""))
    // A page that calls itself “X (formerly Twitter)” is Twitter here, as everywhere (site-hosts.ts).
    const site = siteSaid(named)
    // A card made before thumbnails were taken in 16:9 still points at YouTube's
    // banded 4:3 one: shown as the 16:9 one instead, which has no black bands.
    const image = (saved && wideThumb(saved)) || saved

    select()
    if (loading) card.setAttribute("data-loading", "")
    else card.removeAttribute("data-loading")
    if (attrs.failed) card.setAttribute("data-card-failed", attrs.failed)
    else card.removeAttribute("data-card-failed")
    const parts: Node[] = []

    // The picture's place is always there, so the card is one shape from the
    // moment it goes in: the site's own face (its colour, its icon) first, the
    // picture faded in over it once it has come, and the face kept if it never
    // does. A YouTube card has its picture at once, from the video's id. The
    // picture whole, over itself blurred: a picture of another shape leaves
    // no empty bands, only its own colours carried to the edges.
    const frame = el("span", "tiptap-bookmark-frame")
    frame.append(face(href, icon && !loading ? icon : "", site, iconFrom))
    parts.push(frame)
    const from = (!loading && image) || youTubeThumbs(href)[0] || ""
    const wanted = keptOf(from)
    if (wanted) {
      // Only the picture between any black bands baked into it.
      const img = el("img", "tiptap-bookmark-image") as HTMLImageElement
      img.alt = ""
      img.style.backgroundSize = "cover"
      img.style.backgroundPosition = "center"
      img.src = wanted
      const box = withoutBands(wanted)
      if (box) img.style.setProperty("object-view-box", box)
      frame.append(img)
      undo = arrive(frame, img, wanted, href, wanted === from ? "" : from)
      // Kept once it has shown, so the copy never races the picture you are waiting for, and one that never
      // comes (offline, gone) is not asked for twice.
      if (!loading && remote(wanted)) {
        if (img.complete && img.naturalWidth) keepOnce(keeps(), wanted, iconFrom)
        else img.addEventListener("load", () => keepOnce(keeps(), wanted, iconFrom), { once: true })
      } else if (!loading) keepOnce(keeps(), "", iconFrom)
    } else if (!loading) keepOnce(keeps(), "", iconFrom)

    const body = el("span", "tiptap-bookmark-body")
    body.append(el("span", "tiptap-bookmark-title", title || href))
    if (description) body.append(el("span", "tiptap-bookmark-description", description))
    const where = el("span", "tiptap-bookmark-site")
    if (icon && !loading) {
      const small = el("img", "tiptap-bookmark-icon") as HTMLImageElement
      small.src = icon
      small.alt = ""
      where.append(small)
    }
    if (loading) {
      // The one wait sign, drawn by React only while the preview is being fetched.
      const orb = document.createElement("span")
      orb.style.display = "contents"
      const root = createRoot(orb)
      root.render(createElement(Orb, { state: "connecting", label: "Fetching preview…" }))
      const before = undo
      undo = () => {
        before?.()
        setTimeout(() => root.unmount())
      }
      where.append(orb)
    } else where.append(el("span", "", attrs.failed ? FAILED[attrs.failed] : site))
    body.append(where)
    parts.push(body, buttons)
    card.replaceChildren(...parts)
    drawnButtons.redraw()
  }
  draw()

  return {
    dom,
    draw: (next) => void ((attrs = next), draw()),
    select,
    destroy() {
      undo?.()
      drawnButtons.destroy()
    },
  }
}

const el = (tag: string, className: string, text?: string): HTMLElement => {
  const one = document.createElement(tag)
  if (className) one.className = className
  if (text != null) one.textContent = text
  return one
}

/**
 * A picture that nearly fills the frame fills it: shown whole, it left a few
 * pixels of its blurred copy down one side, which read as a seam. And a 4:3
 * YouTube thumbnail already kept with the note has its bands baked in: only
 * the 16:9 middle of it is shown. Returns a way to stop watching.
 */
function fit(box: HTMLElement, img: HTMLImageElement, image: string, href: string): () => void {
  // Bands found in a stored picture are known before it loads (lib/pictures.ts).
  const look = lookOf(image)
  const cut = look ? 1 - look[3] - look[4] : 1
  const flag = (name: string, on: boolean): void => {
    if (on) box.setAttribute(name, "")
    else box.removeAttribute(name)
  }
  // Measured, then what to mark given back: every card's measuring is done before any card is marked (lib/frame-writes.ts).
  const check = (width = box.clientWidth, height = box.clientHeight): (() => void) | void => {
    if (!img.naturalWidth || !height) return
    const band = cut === 1 && isYouTube(href) && Math.abs(img.naturalWidth / img.naturalHeight - 4 / 3) < 0.02
    const off = ((img.naturalWidth / (img.naturalHeight * cut)) * (band ? 4 / 3 : 1)) / (width / height)
    return () => (flag("data-banded", band), flag("data-fill", Math.abs(off - 1) <= 0.06))
  }
  // Not read at once, while the note is still being drawn: the watcher's first report comes once it is laid out.
  const onLoad = (): void => readThenWrite(() => check())
  img.addEventListener("load", onLoad)
  fits.set(box, check)
  watchFit.observe(box)
  return () => {
    img.removeEventListener("load", onLoad)
    watchFit.unobserve(box)
    fits.delete(box)
  }
}

/**
 * One watcher of every card's frame, not one each: told together, every frame
 * is measured from the sizes the watcher hands over (no asking the page) and
 * only then marked. A watcher a card, each reading its size after the card
 * before it had marked itself, laid the whole note out once per card.
 */
const fits = new WeakMap<Element, (width: number, height: number) => (() => void) | void>()
const watchFit = new ResizeObserver((entries) => {
  const writes = entries.map((entry) => fits.get(entry.target)?.(entry.borderBoxSize[0]?.inlineSize ?? entry.contentRect.width, entry.borderBoxSize[0]?.blockSize ?? entry.contentRect.height))
  for (const write of writes) write?.()
})

/** The two pictures YouTube has for every video, from the id in its address: none for any other link. */
const youTubeThumbs = (href: string): string[] => {
  const id = videoId(href)
  return id ? idThumbs(id) : []
}

const remote = (src: string): boolean => /^https?:/i.test(src)

/** The theme's own hues (the ones a book wears), so a face suits every theme; never grey. */
const HUES = ["blue", "purple", "pink", "red", "orange", "yellow", "green"]

/**
 * The site's face, under the picture: a quiet tint of one of the theme's own
 * hues, picked from the domain so a site always wears the same one, and its
 * icon when known, else the first letter of its name.
 */
function face(href: string, icon: string, site: string, from = ""): HTMLElement {
  let host = ""
  try {
    host = new URL(href).hostname.replace(/^www\./, "")
  } catch {
    /* not an address: no domain to colour by */
  }
  let sum = 0
  for (const char of host) sum = (sum * 31 + char.charCodeAt(0)) >>> 0
  const one = el("span", "tiptap-bookmark-face")
  one.style.setProperty("--bookmark-hue", `var(--tt-color-text-${HUES[sum % HUES.length]})`)
  const letter = el("span", "tiptap-bookmark-face-letter", (decodeHTML(site).trim() || host || "?").slice(0, 1).toUpperCase())
  one.append(letter)
  if (icon) {
    // The letter until the icon has come, so the face is never blank; an icon that will not load leaves the letter.
    const small = el("img", "tiptap-bookmark-face-icon") as HTMLImageElement
    small.alt = ""
    small.src = icon
    const shown = (): void => void (one.dataset.icon = "")
    if (small.complete && small.naturalWidth) shown()
    // With the other icons that came this frame, as one change to the note (lib/frame-writes.ts).
    else small.addEventListener("load", () => writeTogether(shown), { once: true })
    // A kept copy that is gone is forgotten: the site's own is asked for the next time the card is drawn.
    small.addEventListener("error", () => (small.remove(), from && icon !== from ? forget(from) : undefined), { once: true })
    one.append(small)
  }
  return one
}

/**
 * The picture over the face: drawn at once when it is already here (a stored
 * one, or one the browser has), faded in when it arrives (180ms; at once with
 * Motion off), and taken away if it never comes, so the face stays rather
 * than a broken box. A YouTube picture that is missing tries the 16:9 one
 * every video has first. Returns a way to stop watching.
 */
function arrive(frame: HTMLElement, img: HTMLImageElement, image: string, href: string, from = ""): () => void {
  const stop = fit(frame, img, image, href)
  // The blurred copy behind a picture shown whole is set once the picture is
  // here, from the same file, so it never asks for it a second time.
  const show = (): void => frame.style.setProperty("--bookmark-art", `url(${JSON.stringify(img.currentSrc || img.src)})`)
  if (img.complete && img.naturalWidth) {
    show()
    return stop
  }
  // A stored picture has its own colours to stand in until it is drawn (lib/pictures.ts).
  paintWhileLoading(img)
  const fades = !still()
  if (fades) img.style.opacity = "0"
  const tried = new Set([img.src])
  // With the other pictures that came this frame, as one change to the note (lib/frame-writes.ts).
  const loaded = (): void => writeTogether(() => {
    show()
    if (!fades) return
    img.style.opacity = ""
    if (img.isConnected) img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: EASING })
  })
  const failed = (): void => {
    // A kept copy that is gone: forgotten, and the picture asked of the site it came from.
    if (from && !tried.has(from)) {
      tried.add(from)
      forget(from)
      img.src = from
      return
    }
    const next = youTubeThumbs(href).find((one) => !tried.has(one))
    if (next) {
      tried.add(next)
      img.src = next
      return
    }
    img.remove()
  }
  img.addEventListener("load", loaded)
  img.addEventListener("error", failed)
  return () => {
    stop()
    img.removeEventListener("load", loaded)
    img.removeEventListener("error", failed)
  }
}

/**
 * A picture still on the site, kept with the book the first time its card is
 * shown, the way a pasted picture is: from then on it comes from the book,
 * at once and offline. Each address is asked for once per window, however
 * many cards show it; one that cannot be kept (offline, too big) is left as
 * it is and tried again the next time the app opens. The note is not
 * changed: where the copy is, is written beside it (lib/card-pictures.ts).
 */
const keeping = new Map<string, Promise<string>>()
function keepOnce(keeps: boolean, image: string, icon: string): void {
  const keep = (window as { api?: { keepCardPictures?: (image: string, icon: string) => Promise<{ image: string; icon: string }> } }).api?.keepCardPictures
  const ask = { image: remote(image) && keptOf(image) === image ? image : "", icon: remote(icon) && keptOf(icon) === icon ? icon : "" }
  if (!keep || !keeps || !(ask.image || ask.icon)) return
  // Each address once, a picture apart from an icon: one site's icon on thirty cards is fetched once.
  const once = (src: string, picture: boolean): void => {
    if (!src) return
    const key = `${picture ? "image" : "icon"} ${src}`
    if (keeping.has(key)) return
    const asked = keep(picture ? src : "", picture ? "" : src).then((kept) => (picture ? kept.image : kept.icon), () => "")
    keeping.set(key, asked)
    void asked.then((kept) => remember(src, kept))
  }
  once(ask.image, true)
  once(ask.icon, false)
}
