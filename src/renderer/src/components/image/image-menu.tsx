import { BubbleMenu, type BubbleMenuProps } from "@tiptap/react/menus"
import { NodeSelection } from "@tiptap/pm/state"
import { EditorContext, useEditorState, type Editor } from "@tiptap/react"
import { useEffect, useMemo, useRef, useState } from "react"
import { AlignCenter, AlignLeft, AlignRight, Brush, Captions, ChevronDown, Contrast, FlipHorizontal2, FlipVertical2, Scissors } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { EASE, still } from "@/lib/motion"
import { useGiveWay } from "@/lib/give-way"
import { AliveIcon } from "@/components/ui/alive-icon"
import TrashIcon from "@/components/ui/trash-icon"
import { TapedPrint } from "@/components/ui/taped-print"
import { crumpleAway } from "@/lib/fly-home"
import { chime } from "@/lib/sound"
import { toast, whyFailed } from "@/components/haligtree/ui"
import { startCaption } from "@/extensions/caption"
import { canKeep, keepPicture } from "@/extensions/image-drop"
import { host } from "@/lib/host"
import MagnifierIcon from "@/components/ui/magnifier-icon"
import { lookAtSelected } from "@/components/image/image-look"
import { paintPicture, type Tear } from "@/lib/painted"
import { cutoutAt, followPicture, setLook } from "@/components/image/picture-looks"
import { busyOver, pictureAt } from "@/components/image/picture-busy"
import { mirrorAt, printAt } from "@/components/image/picture-turned"
import { leaveLookUp, lookUpPicture } from "@/lib/picture-look-up"
import { PICTURE_SIZES } from "@/lib/picture-size"
import { undoIn } from "@/lib/undo-in"

import { Toolbar, ToolbarGroup, ToolbarSeparator } from "@/components/tiptap-ui-primitive/toolbar"
import { Button } from "@/components/tiptap-ui-primitive/button"

const ALIGNS = [
  { value: "left", icon: <AlignLeft className="tiptap-button-icon" /> },
  { value: "center", icon: <AlignCenter className="tiptap-button-icon" /> },
  { value: "right", icon: <AlignRight className="tiptap-button-icon" /> },
]

// Nothing to resize or delete in a page only being read. One function for
// good: a new one each render made the menu reconfigure on every keystroke.
// Only for a picture picked in a note being worked in (the note or this menu
// has the focus): a note opened with a picture first starts with that picture
// picked, and the menu came up unasked, working out its place in the frame the
// note opened in, which laid the whole note out there and then.
const showForImage: BubbleMenuProps["shouldShow"] = ({ state, editor, element }) =>
  editor.isEditable &&
  state.selection instanceof NodeSelection &&
  state.selection.node.type.name === "image" &&
  (editor.view.hasFocus() || element.contains(document.activeElement))

/**
 * Where the bar may sit: the pane the note scrolls in (the editor's nearest ancestor that scrolls, full or not), and in
 * quick capture its drawn frame too, which is all of the window there is to see (as selection-menu.tsx's `scrollers`).
 * The window's own edges when there is neither.
 */
const panes = new WeakMap<Editor, Element[]>()
/** Whether a box stands over any line of a note's words (its paragraphs, headings, captions and table cells). */
function overWords(root: HTMLElement, box: DOMRect): boolean {
  const meets = (r: DOMRect | DOMRectReadOnly): boolean => r.width > 2 && r.height > 2 && r.bottom > box.top + 1 && r.top < box.bottom - 1 && r.right > box.left + 1 && r.left < box.right - 1
  for (const el of root.querySelectorAll<HTMLElement>("p, h1, h2, h3, h4, h5, h6, figcaption, td, th")) {
    if (!meets(el.getBoundingClientRect()) || !el.textContent?.trim()) continue
    const range = document.createRange()
    range.selectNodeContents(el)
    if ([...range.getClientRects()].some(meets)) return true
  }
  return false
}

/** Whether the bar stands clear: over none of the note's words, nor out over what is above them (its properties, its title). */
const isClear = (root: HTMLElement, bar: DOMRect): boolean => bar.top >= root.getBoundingClientRect().top && !overWords(root, bar)

function paneOf(editor: Editor | null): "clippingAncestors" | Element[] {
  if (!editor || editor.isDestroyed) return "clippingAncestors"
  const dom = editor.view.dom
  const kept = panes.get(editor)
  if (kept?.every((one) => one.isConnected && one.contains(dom))) return kept
  let pane = dom.parentElement
  while (pane && pane !== document.body && !/(auto|scroll)/.test(getComputedStyle(pane).overflowY)) pane = pane.parentElement
  const found = [pane && pane !== document.body ? pane : null, dom.closest(".app-container")].filter((one): one is HTMLElement => !!one)
  if (!found.length) return "clippingAncestors"
  panes.set(editor, found)
  return found
}

/**
 * The room the bar has: the pane's, and across no wider than the words' own box where that is cut at its sides (a goal's
 * and a task's notes, which let the page scroll). Kept in the pane alone, its bin was cut off at the words' edge.
 */
function roomOf(editor: Editor | null): "clippingAncestors" | { x: number; y: number; width: number; height: number } {
  const pane = paneOf(editor)
  if (!editor || pane === "clippingAncestors") return pane as "clippingAncestors"
  const rects = pane.map((one) => one.getBoundingClientRect())
  const box = editor.view.dom.closest<HTMLElement>(".haligtree-editor-wrapper")
  const across = box && getComputedStyle(box).overflowX === "clip" ? [...rects, box.getBoundingClientRect()] : rects
  const x = Math.max(...across.map((one) => one.left))
  const y = Math.max(...rects.map((one) => one.top))
  return { x, y, width: Math.min(...across.map((one) => one.right)) - x, height: Math.min(...rects.map((one) => one.bottom)) - y }
}

/**
 * How a picture given no alignment is drawn, as the page's own rule says (main.css, the reading rhythm: centred on an
 * open note, a task's or a goal's notes; at the left in a box). Said as "Left" everywhere, the bar had Left lit under a
 * picture standing in the middle (the owner, 20 Dec, of a goal's notes).
 */
const drawnAlign = (editor: Editor): string => getComputedStyle(editor.view.dom).getPropertyValue("--mf-picture-align").trim() || "left"

/**
 * Never over words, nor out over what stands above the notes the picture is in: with a line close over the picture, the
 * bar laid 14px above it covered that line's words ("A photo of the bust, cut out.", the lead's frames, 17 Dec); with
 * the picture first in a goal's notes, it lay over the goal's "Why it matters" (the owner, 20 Dec). Then it goes as
 * clear beneath the picture, else just inside its top edge on a tall picture, else above the lines it would cover, each
 * only inside the pane; with no such place it stays above.
 */
function clearOfWords(el: HTMLElement, dom: HTMLElement, editor: Editor): void {
  const root = editor.view.dom
  const bar = el.getBoundingClientRect()
  const head = root.getBoundingClientRect().top
  if (isClear(root, bar)) return
  const shape = (dom instanceof HTMLImageElement ? dom : dom.querySelector("img")) ?? dom
  const pic = shape.getBoundingClientRect()
  const pane = paneOf(editor)
  const inside = pane === "clippingAncestors" ? new DOMRect(0, 0, window.innerWidth, window.innerHeight) : pane[0].getBoundingClientRect()
  const fits = (top: number): boolean => top >= Math.max(head, inside.top + 12) && top + bar.height <= inside.bottom - 12 && !overWords(root, new DOMRect(bar.left, top, bar.width, bar.height))
  // Inside the picture's top only on a tall one: a narrow picture (a cut-out at the side) lets the bar hang past its
  // edges, which fits() still keeps off the words beside it.
  const tall = pic.height >= bar.height * 3
  // Last, above the lines it would cover: a narrow tall picture near the pane's foot had no room under it and was too
  // narrow to hold the bar, and the bar stayed over the line above, taking its clicks (editor-walk, 18 Dec).
  const lines = [...root.querySelectorAll<HTMLElement>("p, h1, h2, h3, h4, h5, h6, figcaption")].map((el) => el.getBoundingClientRect()).filter((r) => r.bottom > bar.top && r.top < bar.bottom && r.right > bar.left && r.left < bar.right)
  const clear = lines.length ? Math.min(...lines.map((r) => r.top)) - 8 - bar.height : undefined
  // Inside, it stands clear of a print's tape (15px down its face) and of the handle in the middle of its top side.
  const top = [pic.bottom + 14, ...(tall ? [pic.top + 24] : []), ...(clear !== undefined ? [clear] : [])].find(fits)
  if (top !== undefined) el.style.top = `${parseFloat(el.style.top || "0") + top - bar.top}px`
}

/**
 * A choice's three, in a small bar of their own just under the button that opened them: inside the picture's bar, never
 * a menu in a layer of its own, which would take the focus from the note and close the bar (showForImage).
 * Esc closes it; the button pressed again does too.
 */
function Choices({ on, children }: { on: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <AnimatePresence>
      {on ? (
        <motion.div
          data-image-choices
          initial={{ opacity: 0, y: -4, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.97 }}
          transition={{ duration: still() ? 0 : 0.16, ease: EASE }}
          // As wide as its choices: hung from the button's middle, it had only the room to the button's own edge, and
          // “Full width” broke onto two lines, cut at both (22 Dec).
          className="absolute top-full left-1/2 z-10 mt-2 w-max"
          style={{ x: "-50%" }}
          onKeyDown={(event) => event.key === "Escape" && (event.currentTarget.parentElement?.querySelector("button")?.click())}
        >
          <Toolbar variant="floating">
            <ToolbarGroup>{children}</ToolbarGroup>
          </Toolbar>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

/**
 * What you can do to the picture you just clicked.
 *
 * It only shows for a whole-node selection of an image, which is what clicking
 * one gives you. The text toolbar deliberately hides for the same selection, so
 * the two never appear together.
 */
export function ImageMenu({ editor }: { editor: Editor | null }): React.JSX.Element | null {
  // Subscribed, not read once: the menu stays mounted while you press its
  // buttons, so a plain read would leave every control showing the state it
  // had when the image was first selected.
  const attrs = useEditorState({
    editor,
    selector: ({ editor: instance }) => ({
      // Which picture is picked, watched with the rest. Read outside, a picture clicked after its column was picked said
      // nothing had changed (a picked column answers with the picture in it), and the first press on “Size” was taken as
      // the moment another picture was picked: its choices closed as they opened (16 Dec).
      // Only while something is picked whole (the bar shows for nothing else): the caret's place changed with every key
      // typed, so every note and field drew this bar again at once on each key and then asked its choices closed. On a
      // folder's words written fast, those redraws came quicker than the page's own waiting work could be drawn, and
      // React counted them as an update loop and stopped the window (#185, folders+dev, 18 Dec).
      at: instance?.state.selection instanceof NodeSelection ? instance.state.selection.from : null,
      width: instance?.getAttributes("image").width ?? null,
      align: instance?.isActive("image") ? (instance.getAttributes("image").align ?? drawnAlign(instance)) : null,
      caption: Boolean(instance?.getAttributes("image").caption),
      src: String(instance?.getAttributes("image").src ?? ""),
      alt: String(instance?.getAttributes("image").alt ?? ""),
      paintedOn: Boolean(instance?.getAttributes("image").paintedOn),
      mono: Boolean(instance?.getAttributes("image").mono),
      cutoutOn: Boolean(instance?.getAttributes("image").cutoutOn),
      mirror: String(instance?.getAttributes("image").mirror ?? ""),
      print: Boolean(instance?.getAttributes("image").print),
      tear: (instance?.getAttributes("image").tear ?? "auto") as Tear,
      // Read with the rest, so a change in Settings shows the next time a picture is picked.
      pictureSize: document.documentElement.dataset.pictureSize ?? "full",
    }),
  })

  const [painting, setPainting] = useState(false)
  const [cutting, setCutting] = useState(false)
  // Which of the bar's two choices is open under it: size or alignment, each one button showing what is set now
  // (the owner, 16 Dec: "surely size and justification can be grouped into submenus ... tool bar is being made long for
  // weak reasons"). Closed when another picture is picked.
  const [open, setOpen] = useState<"size" | "align" | null>(null)
  // While a choice's little bar is open it hangs over the picture's top, where Apple's Look Up view lies over the page
  // and took the presses meant for “S”, “M”, “L” or the alignments: Look Up steps aside until the choice is made, and
  // the bar's every move asked it back at once (the owner, 16 Dec: "none of these are working").
  const choosing = useRef(false)
  choosing.current = open !== null
  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    if (open) leaveLookUp()
    else void lookUpPicture(editor, editor.state.selection.from)
  }, [open, editor])
  useEffect(() => setOpen(null), [attrs?.at])
  const bar = useRef<HTMLDivElement>(null)
  // Placed once when a picture is picked, then held where it is beside the picture while its options are chosen: placed
  // afresh after each change, the bar jumped (69px up at S) as the picture under it changed shape, though the picture and
  // the page stayed still (the owner, 3 Dec: "snaps you down with a jolt"). It moves only when the picture itself moves
  // in its box (words above it changed), and then goes with it, never ahead or behind. One object for good: a new one
  // each render had the menu reconfigure on every keystroke.
  //
  // The bar is laid in the box the note scrolls in, so its place is held in that box's own measure, never the window's:
  // a long note's blocks above the picture settle their heights a moment after a change and the page scrolls by as much
  // to keep the picture where the eye has it. A place held in the window's measure never saw that, and the bar sat that
  // much off its picture (69px up, over the words, 10 Dec).
  const options = useMemo(() => {
    let held: { pos: number; pic: number; top: string; left: string; above: boolean } | null = null
    return {
      placement: "top" as const,
      // Kept inside the pane the note scrolls in, never over what stands above it: quick capture's day at its head,
      // or cut off by the box's edge (the owner, 5 Dec). With no room above the picture there, it goes beneath it.
      flip: () => ({ fallbackPlacements: ["bottom" as const], padding: 12, boundary: roomOf(editor) }),
      shift: () => ({ padding: 12, boundary: roomOf(editor) }),
      // In a column narrower than the bar it goes on two lines, never past the column's edge.
      size: () => ({
        padding: 12,
        boundary: roomOf(editor),
        apply: ({ availableWidth, elements }: { availableWidth: number; elements: { floating: HTMLElement } }) => void (elements.floating.style.maxWidth = `${Math.floor(availableWidth)}px`),
      }),
      // Clear of a print's tape too, which stands 15px over its top edge.
      offset: 20,
      onHide: () => void (held = null),
      // Apple's Look Up badge on the picture while it is picked (Mac only, lib/picture-look-up.ts): asked as the bar shows
      // and as it moves to another picture; it goes with the picture's pick, not with the bar (which hides on a blur).
      onShow: () => void (editor && !editor.isDestroyed && !choosing.current && lookUpPicture(editor, editor.state.selection.from)),
      onUpdate: () => {
        const el = bar.current
        if (!el || !editor || editor.isDestroyed) return
        const pos = editor.state.selection.from
        if (!choosing.current) void lookUpPicture(editor, pos)
        const dom = editor.view.nodeDOM(pos)
        if (!(dom instanceof HTMLElement)) return
        // Where the picture stands in the box the bar is laid in (which scrolls with it).
        const view = dom.getBoundingClientRect().top
        const room = el.offsetParent
        const pic = room ? view - room.getBoundingClientRect().top + room.scrollTop : view
        // Where tiptap worked out it goes, for when it is placed afresh: across as well as up (a picture pulled through to
        // its other side left the bar where the picture had been in the hand, half off it, 23 Dec).
        const asked = { top: el.style.top, left: el.style.left }
        // In the hand, or on its way out of it, no place is held: the last one is asked for as it rests (picture-turned.ts).
        if (document.documentElement.dataset.pictureMoving !== undefined) held = null
        // Held only above the picture: one set beneath it (no room above) follows its foot, or a picture made larger
        // would grow under the bar.
        if (held?.above && held.pos === pos) {
          // The same picture: the bar keeps its side and its distance from the picture's top, whatever the picture's new
          // shape asked for, and goes as far as the picture went in the box (nothing, for a scroll or a change of size)
          // when the words above it change. Put before the frame is drawn, so the place tiptap worked out is never seen.
          const top = `${parseFloat(held.top) + pic - held.pic}px`
          el.style.top = top
          el.style.left = held.left
          held = { ...held, pic, top }
          // Unless that now covers words, or what stands above the note (the picture grew as it loaded, or words came
          // above it): then placed afresh. Held over a picture not yet loaded, it cut the note's properties in half.
          if (isClear(editor.view.dom, el.getBoundingClientRect())) return
          Object.assign(el.style, asked)
        }
        clearOfWords(el, dom, editor)
        held = { pos, pic, top: el.style.top, left: el.style.left, above: el.getBoundingClientRect().bottom <= view + 1 }
      },
    }
  }, [editor])
  // Asked again when the note's height changes (blocks above the picture settling, words added or taken away): nothing
  // else tells the bar, and it stayed where the page had been. Only a picture picked asks.
  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    const watch = new ResizeObserver(() => {
      if (editor.isDestroyed || !editor.isActive("image")) return
      editor.view.dispatch(editor.state.tr.setMeta("imageMenu", "updatePosition"))
    })
    watch.observe(editor.view.dom)
    return () => watch.disconnect()
  }, [editor])
  // Put away the moment the keys go to ⌘K or a dialog, as the words' bar is (lib/give-way.ts).
  const barUp = useMemo(() => () => bar.current, [])
  useGiveWay(editor, "imageMenu", barUp)
  if (!editor || !attrs) return null

  // Its own step of ⌘Z, never the picture taken out and put back (picture-looks.ts setLook).
  const set = (next: Record<string, string>): boolean => (setLook(editor, editor.state.selection.from, next), true)
  // A picture given no size of its own follows Settings' “Pictures in notes”: the size it shows at is lit, and says so.
  const following = attrs.width ? null : PICTURE_SIZES.find(({ id }) => id === attrs.pictureSize)?.width ?? "100%"

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="imageMenu"
      style={{ zIndex: 40 }}
      shouldShow={showForImage}
      // Moved the moment the chosen picture changes. With the menu's own wait
      // (a quarter second) it stayed drawn over the last picture, often one
      // just scrolled away, while the buttons already worked on the new one:
      // a press in that moment changed a picture you were not looking at, or
      // landed on nothing, and the button seemed to do nothing.
      updateDelay={0}
      // Clear above the picture, 12px from its ring (2px), so the picture and its ring stay whole: laid inside its top,
      // the bar (wider than a small picture) cut the picture and its ring (the user, 25 Nov: "does this make sense").
      // With no room above (the picture at the top of the pane), it goes as clear beneath it.
      options={options}
      ref={bar}
    >
      <EditorContext.Provider value={{ editor }}>
        <Toolbar variant="floating" className="flex-wrap">
          <ToolbarGroup>
            {/* Size: the size it is now, its three under it. */}
            <span className="relative" data-image-choice="size">
              <Button
                data-style="ghost"
                tooltip={open === "size" ? undefined : "Size"}
                aria-label="Size"
                aria-expanded={open === "size"}
                data-active-state={open === "size" ? "on" : "off"}
                onClick={() => setOpen(open === "size" ? null : "size")}
              >
                <span className="tiptap-button-text">{PICTURE_SIZES.find(({ width }) => attrs.width === width || following === width)?.label ?? "Size"}</span>
                <ChevronDown className="size-3 opacity-60" />
              </Button>
              <Choices on={open === "size"}>
                {PICTURE_SIZES.map(({ label, width }) => (
                  <Button
                    key={label}
                    data-style="ghost"
                    data-active-state={attrs.width === width || following === width ? "on" : "off"}
                    data-following={following === width ? "" : undefined}
                    aria-label={label}
                    tooltip={following === width ? `${label}, from Settings: “Pictures in notes”` : undefined}
                    onClick={() => (set({ width }), setOpen(null))}
                  >
                    <span className="tiptap-button-text">{label}</span>
                  </Button>
                ))}
              </Choices>
            </span>
            {/* Alignment: the one set now, its three under it. */}
            <span className="relative" data-image-choice="align">
              <Button
                data-style="ghost"
                tooltip={open === "align" ? undefined : "Align"}
                aria-label="Align"
                aria-expanded={open === "align"}
                data-active-state={open === "align" ? "on" : "off"}
                onClick={() => setOpen(open === "align" ? null : "align")}
              >
                {(ALIGNS.find(({ value }) => attrs.align === value) ?? ALIGNS[0]).icon}
                <ChevronDown className="size-3 opacity-60" />
              </Button>
              <Choices on={open === "align"}>
                {ALIGNS.map(({ value, icon }) => (
                  <Button
                    key={value}
                    data-style="ghost"
                    data-active-state={attrs.align === value ? "on" : "off"}
                    aria-label={`Align ${value}`}
                    onClick={() => (set({ align: value }), setOpen(null))}
                  >
                    {icon}
                  </Button>
                ))}
              </Choices>
            </span>
          </ToolbarGroup>

          <ToolbarSeparator />

          {/* Mirrored: the same as pulling a side through to the other side (picture-turned.ts). */}
          <ToolbarGroup>
            <Button data-style="ghost" tooltip="Mirror left to right" shortcutKeys="alt+h" aria-label="Mirror left to right" aria-pressed={attrs.mirror.includes("x")}
              data-active-state={attrs.mirror.includes("x") ? "on" : "off"} onClick={() => mirrorAt(editor, editor.state.selection.from, "x")}>
              <FlipHorizontal2 className="tiptap-button-icon" />
            </Button>
            <Button data-style="ghost" tooltip="Mirror top to bottom" shortcutKeys="alt+v" aria-label="Mirror top to bottom" aria-pressed={attrs.mirror.includes("y")}
              data-active-state={attrs.mirror.includes("y") ? "on" : "off"} onClick={() => mirrorAt(editor, editor.state.selection.from, "y")}>
              <FlipVertical2 className="tiptap-button-icon" />
            </Button>
          </ToolbarGroup>

          <ToolbarSeparator />

          <ToolbarGroup>
            <Button
              data-style="ghost"
              tooltip="Caption"
              shortcutKeys="alt+mod+m"
              data-active-state={attrs.caption ? "on" : "off"}
              aria-label="Caption"
              onClick={() => startCaption(editor, editor.state.selection.from)}
            >
              <Captions className="tiptap-button-icon" />
            </Button>
            {/* Painted: the picture as an old oil painting, made once and kept as a copy; the original is never changed. */}
            {canKeep(attrs.src) && host().saveImage && (
              <Button
                data-style="ghost"
                tooltip={painting ? "Painting…" : attrs.paintedOn ? "Show the original" : "Painted"}
                aria-label="Painted"
                data-active-state={attrs.paintedOn ? "on" : "off"}
                disabled={painting}
                onClick={() => (setPainting(true), void paintAt(editor, editor.state.selection.from, attrs.paintedOn ? null : "none").finally(() => setPainting(false)))}
              >
                <Brush className="tiptap-button-icon" />
              </Button>
            )}
            {/* Black and white: only how it is drawn, so any picture can be, and turning it off gives its colours back. */}
            <Button
              data-style="ghost"
              tooltip={attrs.mono ? "Show in colour" : "Black and white"}
              aria-label="Black and white"
              data-active-state={attrs.mono ? "on" : "off"}
              onClick={() => monoAt(editor, editor.state.selection.from)}
            >
              <Contrast className="tiptap-button-icon" />
            </Button>
            {/* Taped print: on paper, held by a strip of tape, in place of the black frame. */}
            <Button
              data-style="ghost"
              tooltip={attrs.print && !attrs.cutoutOn ? "Back in its black frame" : "Taped print"}
              aria-label="Taped print"
              data-active-state={attrs.print && !attrs.cutoutOn ? "on" : "off"}
              onClick={() => printAt(editor, editor.state.selection.from)}
            >
              <TapedPrint className="tiptap-button-icon" />
            </Button>
            {/* Cut out the subject: lifted from its background by the Mac's Vision, kept as a copy (picture-looks.ts). */}
            {canKeep(attrs.src) && navigator.platform.startsWith("Mac") && (
              <Button
                data-style="ghost"
                tooltip={cutting ? "Cutting out…" : attrs.cutoutOn ? "Show the whole picture" : "Cut out the subject"}
                aria-label="Cut out the subject"
                data-active-state={attrs.cutoutOn ? "on" : "off"}
                disabled={cutting}
                onClick={() => (setCutting(true), void cutoutAt(editor, editor.state.selection.from).finally(() => setCutting(false)))}
              >
                <Scissors className="tiptap-button-icon" />
              </Button>
            )}
            <Button data-style="ghost" tooltip="Look" shortcutKeys="Space" aria-label="Look" onClick={() => lookAtSelected(editor)}>
              <AliveIcon icon={MagnifierIcon} size={16} className="tiptap-button-icon" />
            </Button>
            <Button
              data-style="ghost"
              aria-label="Delete image"
              // Thrown away, shown: React Bits' paper crumples where the picture was, then fades (1.5s for now, to
              // be judged), with its crackle and a notice to put it back; by a key it simply goes.
              onClick={(event) => {
                // This toolbar lies over the picture: hidden, and a frame drawn without it, before the picture's
                // likeness is taken, or the paper crumples with the toolbar printed on it.
                const bar = (event.currentTarget as HTMLElement).closest<HTMLElement>("[data-image-menu], .tiptap-toolbar")?.parentElement
                if (bar) bar.style.visibility = "hidden"
                requestAnimationFrame(() => requestAnimationFrame(() => {
                  const at = editor.state.selection.from
                  const node = editor.state.doc.nodeAt(at)
                  const dom = editor.view.nodeDOM(at) as HTMLElement | null
                  // Gone as far as the hand is concerned while its paper crumples: no right-click, click or drag on it
                  // (a fast right-click opened its menu on a picture already on its way out).
                  dom?.setAttribute("inert", "")
                  const away = crumpleAway(dom)
                  // Out of the note only once the paper has landed: crumpled, tossed, and then the words close up
                  // over the room it left, never the two at once.
                  const remove = (): void => {
                    dom?.removeAttribute("inert")
                    if (editor.isDestroyed || editor.state.doc.nodeAt(at) !== node) return
                    try {
                      editor.chain().focus().command(({ tr }) => (tr.delete(at, at + node!.nodeSize), true)).run()
                    } catch (error) {
                      // Never in silence: the picture stays where it was, shown again as the paper's hiding ends
                      // (crumpleAway lifts it once this returns), picked with its toolbar as before, and said.
                      console.error("The picture could not be removed", error)
                      editor.chain().focus().setNodeSelection(at).run()
                      toast(`Could not remove the picture: ${whyFailed(error)}`, undefined, "error")
                      return
                    }
                    // A stored picture is said by the editor itself, its file to the Bin when no other note holds it
                    // (haligtree-editor.tsx, the image's plugin; cut list #89); a picture from the web only leaves.
                    if (!/^(haligtree|mindflow):\/\/assets\//.test(String(node!.attrs.src ?? ""))) toast("Picture removed", undoIn(editor, () => (editor.chain().focus().undo().run(), chime("undo"))), "success")
                  }
                  if (bar) bar.style.visibility = ""
                  editor.commands.blur()
                  if (away) away(remove)
                  else remove()
                }))
              }}
            >
              <AliveIcon icon={TrashIcon} size={16} className="tiptap-button-icon" />
            </Button>
          </ToolbarGroup>
        </Toolbar>
      </EditorContext.Provider>
    </BubbleMenu>
  )
}

/** The picture at `at` in black and white, or back in colour: one step, undone by ⌘Z or the notice. */
export function monoAt(editor: Editor, at: number): void {
  const node = editor.state.doc.nodeAt(at)
  if (node?.type.name !== "image") return
  const mono = !node.attrs.mono
  setLook(editor, at, { mono })
  chime(mono ? "on" : "off")
  toast(mono ? "In black and white" : "Back in colour", undoIn(editor, () => (editor.chain().focus().undo().run(), chime("undo"))))
}

/**
 * The picture at `at` painted, tearing as `tear` says, or back to its original (null). Painted afresh each time, so a
 * picture painted before the look changed gets the new one; the same picture and tear paint the same, so the copy is
 * stored once. The note's cover, a gem's picture and Home's card all show the copy while it is on. The picture
 * toolbar's brush and the picture's right-click menu ("Painted") both come here, with a plain edge.
 */
export async function paintAt(editor: Editor, at: number, tear: Tear | null): Promise<void> {
  const node = editor.state.doc.nodeAt(at)
  if (node?.type.name !== "image") return
  if (tear === null) return void (setLook(editor, at, { paintedOn: false }), chime("off"))
  let src = String(node.attrs.src ?? "")
  // Lines typed above it while it is painted move it: it is found where it is now.
  const place = followPicture(editor, at)
  try {
    // Read as bytes, not through an <img>: a picture from another address would leave the canvas unreadable. A large
    // picture takes a moment: it says it is being painted from the click on (picture-busy.tsx).
    const painted = await busyOver(editor, pictureAt(editor, at), "Painting…", async () => {
      src = await keepPicture(editor, src)
      const picture = await createImageBitmap(await (await fetch(src)).blob())
      const copy = await paintPicture(picture, tear)
      picture.close()
      return host().saveImage?.("image/webp", new Uint8Array(await copy.arrayBuffer()))
    })
    if (!painted) throw new Error("The painted copy could not be stored")
    // Only onto the same picture: it may have been removed while it was being painted.
    if (editor.isDestroyed || editor.state.doc.nodeAt(place.now())?.attrs.src !== src) return
    // Painted and cut out are two looks of the one picture, and the cut-out is drawn over the paint: "Painted" turned on
    // over a cut-out said On and changed nothing. The paint shows whole, so a cut-out on goes off with it.
    const cut = editor.state.doc.nodeAt(place.now())?.attrs.cutoutOn ? { cutoutOn: false, sticker: false } : {}
    setLook(editor, place.now(), { painted, paintedOn: true, ...cut, tear: tear === "auto" ? null : tear })
    chime("reveal")
  } catch (error) {
    console.error("The picture could not be painted", error)
    toast(`Could not paint the picture: ${error instanceof Error ? error.message : String(error)}`, undefined, "error")
  } finally {
    place.stop()
  }
}
