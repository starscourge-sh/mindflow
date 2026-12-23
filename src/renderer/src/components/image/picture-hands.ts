import { chime } from "@/lib/sound"
import { still } from "@/lib/motion"
import { eased, fifteenth, near, signed, shortWay } from "@/lib/picture-hand"
import "@/components/image/picture-hands.css"

/**
 * The handles a picture in a note and a sticker are both taken by (the owner, 23 Dec: "ability to grab a handle
 * 'figma-style' and tilt/reflect the image"). One part, laid over what it holds:
 *  - just outside a corner, the pointer becomes the turning arrows: pull to turn it, ⇧ by fifteen degrees, and near
 *    straight it holds a little. Pressed twice, it is set straight;
 *  - a side pulled through to the other side mirrors it;
 *  - a corner sizes it, the opposite corner staying where it is.
 * The angle, or what letting go will do, is said beside the hand. Esc puts it back as it was.
 *
 * What it holds says where it stands and draws itself (`Held`): a picture makes the words round it make way
 * (picture-turned.ts), a sticker lies over them (extensions/stickers.tsx).
 */
export type Axis = "x" | "y"
/** Its middle on the screen, its own width and height there as if it were straight, and its angle. */
export type Place = { x: number; y: number; w: number; h: number; r: number }
export type Look = { r?: number; w?: number; /** A side pulled: 1 is whole, 0 edge-on, -1 through to the other side. */ pulled?: [Axis, number] }
export type Kept = { r: number } | { w: number } | { mirror: Axis }
export interface Held {
  place(): Place
  /** Taken hold of: picked, if it was not. */
  take(): void
  /** Drawn so in the hand, its middle put where `at` says for the size it now has. Nothing is kept. */
  draw(look: Look, at: (now: Place) => [number, number]): void
  /** Let go: kept, as one step, or put back as it was (null). Either way it glides to its place. */
  settle(kept: Kept | null): void
  straighten(): void
  /** The narrowest and widest a corner makes it, on the screen. */
  sizes(): [number, number]
}

const RAD = Math.PI / 180
const CORNERS = { nw: [-1, -1], ne: [1, -1], se: [1, 1], sw: [-1, 1] } as const
const SIDES = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] } as const
type Corner = keyof typeof CORNERS
type Side = keyof typeof SIDES

/** The turning arrows, white under black so they read over any paper, turned to where the hand is round the picture. */
const ARROWS = (angle: number): string =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'><g transform='rotate(${Math.round(angle / 5) * 5} 12 12)'><g fill='none' stroke='white' stroke-width='4' stroke-linejoin='round' stroke-linecap='round'><path d='M5.5 13.5A8 8 0 0 1 18.5 13.5'/><path d='M2.5 13l6 0.2-3 4.8zM15.5 13.2l6-0.2-3 5z'/></g><g fill='black' stroke='black' stroke-width='1.4' stroke-linejoin='round' stroke-linecap='round'><path fill='none' d='M5.5 13.5A8 8 0 0 1 18.5 13.5'/><path d='M2.5 13l6 0.2-3 4.8zM15.5 13.2l6-0.2-3 5z'/></g></g></svg>`)}") 12 12, grab`
const PULLS = ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"]
const PULL = (angle: number): string => PULLS[Math.round((((angle % 180) + 180) % 180) / 45) % 4]

// --- Said beside the hand -------------------------------------------------------------------------------------------

type Words = { text: string; long?: boolean; more?: string }
let box: HTMLElement | null = null
let said = ""
let swap = 0
const TIPS = {
  turn: { text: "Drag to turn it", long: true, more: "⇧ goes 15° at a time. Press twice to set it straight. ⌥[ and ⌥] turn it from the keys." },
  side: { text: "Pull it through to the other side to mirror it", long: true },
  corner: { text: "Drag to size it", long: true }
} satisfies Record<string, Words>

function beside(event: { clientX: number; clientY: number; pointerType: string }): void {
  if (!box) return
  const over = event.pointerType === "touch"
  const x = Math.max(8, Math.min(innerWidth - box.offsetWidth - 8, event.clientX + (over ? -box.offsetWidth / 2 : 17)))
  const y = Math.max(8, Math.min(innerHeight - box.offsetHeight - 8, event.clientY + (over ? -box.offsetHeight - 34 : 19)))
  box.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
}
function fill(words: Words): void {
  const inside = box!.firstElementChild!
  const first = document.createElement("b")
  first.textContent = words.text
  first.toggleAttribute("data-words", !!words.long)
  inside.replaceChildren(first)
  if (!words.more) return
  const more = document.createElement("p")
  more.textContent = words.more
  inside.append(more)
}
/** The angle counts in place; other words fade over from one to the next. */
function say(words: Words, event: PointerEvent): void {
  if (!box) {
    box = document.createElement("div")
    box.className = "mf-hand-says"
    box.setAttribute("aria-hidden", "true")
    box.append(document.createElement("div"))
    document.body.append(box)
  }
  const key = words.long ? words.text : "angle"
  clearTimeout(swap)
  if (box.dataset.on === undefined || key === "angle" || key === said) (fill(words), delete box.dataset.swap)
  else {
    box.dataset.swap = ""
    swap = window.setTimeout(() => box && (fill(words), delete box.dataset.swap, beside(event)), 100)
  }
  said = key
  beside(event)
  box.dataset.on = ""
}
function hush(): void {
  clearTimeout(swap)
  if (box) (delete box.dataset.on, delete box.dataset.swap)
}

// --- The handles ----------------------------------------------------------------------------------------------------

/** Whether something is in the hand now. */
export const inHand = (): boolean => document.documentElement.dataset.inHand !== undefined

const KNOB = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>'

export function makeHands(held: Held): { el: HTMLElement; /** Its pointers follow its angle. */ wear: () => void; stop: () => void } {
  const el = document.createElement("div")
  el.className = "mf-hands"
  el.setAttribute("aria-hidden", "true")
  const part = (kind: string, at?: string): HTMLElement => {
    const one = document.createElement("span")
    one.className = `mf-hand-${kind}`
    if (at) one.dataset.at = at
    el.append(one)
    return one
  }
  part("edge")
  let letGo: (() => void) | null = null

  /** One hold, from the press to letting go: `move` draws it for where the hand is, and says whether it still moves on its own. */
  const grab = (by: HTMLElement, event: PointerEvent, pointer: string, move: (at: PointerEvent, since: number, steps: boolean) => boolean, end: (keep: boolean) => void): void => {
    event.preventDefault()
    event.stopPropagation()
    // One hold at a time: a second finger down changes nothing.
    if (letGo) return
    held.take()
    quiet()
    by.setPointerCapture(event.pointerId)
    const root = document.documentElement
    root.style.setProperty("--mf-hand-pointer", pointer)
    let at = event
    let shift = event.shiftKey
    let moved = false
    let frame = 0
    let was = 0
    const draw = (now: number): void => {
      frame = 0
      const since = Math.min(0.05, Math.max(0.001, (now - was) / 1000))
      was = now
      if (move(at, since, shift)) ask()
    }
    const ask = (): void => {
      if (frame || !moved) return
      frame = requestAnimationFrame(draw)
    }
    const go = (next: PointerEvent): void => {
      if (!moved && Math.hypot(next.clientX - event.clientX, next.clientY - event.clientY) < 2) return
      if (!moved) {
        moved = true
        was = performance.now()
        root.dataset.inHand = ""
        el.dataset.held = ""
        chime("lift")
      }
      at = next
      shift = next.shiftKey
      ask()
    }
    const key = (pressed: KeyboardEvent): void => {
      if (pressed.key === "Shift") ((shift = pressed.type === "keydown"), ask())
      if (pressed.key !== "Escape" || pressed.type !== "keydown") return
      pressed.preventDefault()
      pressed.stopPropagation()
      done(false)
    }
    const up = (last: PointerEvent): void => done(last.type === "pointerup")
    const done = (keep: boolean): void => {
      if (!letGo) return
      letGo = null
      by.removeEventListener("pointermove", go)
      by.removeEventListener("pointerup", up)
      by.removeEventListener("pointercancel", up)
      window.removeEventListener("keydown", key, true)
      window.removeEventListener("keyup", key, true)
      // Where the hand was let go, not where it was a frame before.
      if (frame) (cancelAnimationFrame(frame), keep && move(at, 0.001, shift))
      delete root.dataset.inHand
      root.style.removeProperty("--mf-hand-pointer")
      delete el.dataset.held
      hush()
      if (moved) end(keep)
    }
    letGo = () => done(false)
    by.addEventListener("pointermove", go)
    by.addEventListener("pointerup", up)
    by.addEventListener("pointercancel", up)
    window.addEventListener("keydown", key, true)
    window.addEventListener("keyup", key, true)
  }

  let tapped = -1000
  const turn = (event: PointerEvent): void => {
    if (event.button) return
    if (event.timeStamp - tapped < 380) {
      tapped = -1000
      event.preventDefault()
      event.stopPropagation()
      quiet()
      return held.straighten()
    }
    tapped = event.timeStamp
    const from = held.place()
    const round = (at: PointerEvent): number => Math.atan2(at.clientY - from.y, at.clientX - from.x) / RAD
    // The angle the hand asks for, and the one drawn: with ⇧ it is carried from one fifteenth to the next, never snapped.
    let asked = from.r
    let last = round(event)
    let now = from.r
    let speed = 0
    let soft = 0.014
    let to = from.r
    grab(event.currentTarget as HTMLElement, event, ARROWS(last + 90), (at, since, steps) => {
      tapped = -1000
      const angle = round(at)
      asked = shortWay(asked, asked + angle - last)
      last = angle
      to = steps ? fifteenth(asked) : eased(asked)
      soft = steps ? 0.085 : soft + (0.014 - soft) * Math.min(1, since * 9)
      if (still()) now = to
      else {
        const pull = 2 / soft
        const x = pull * since
        const ease = 1 / (1 + x + 0.48 * x * x + 0.235 * x ** 3)
        const gap = now - to
        const step = (speed + pull * gap) * since
        speed = (speed - pull * step) * ease
        now = to + (gap + step) * ease
        if (Math.abs(now - to) < 0.01 && Math.abs(speed) < 0.5) ((now = to), (speed = 0))
      }
      document.documentElement.style.setProperty("--mf-hand-pointer", ARROWS(angle + 90))
      held.draw({ r: now }, () => [from.x, from.y])
      say({ text: signed(now) }, at)
      return now !== to
    }, (keep) => held.settle(keep ? { r: Math.abs(near(to)) < 0.3 ? 0 : Math.round(near(to) * 10) / 10 } : null))
  }

  const pull = (side: Side) => (event: PointerEvent): void => {
    if (event.button) return
    const [sx, sy] = SIDES[side]
    const axis: Axis = sx ? "x" : "y"
    const { x, y, w, h, r } = held.place()
    const out = [sx * Math.cos(r * RAD) - sy * Math.sin(r * RAD), sx * Math.sin(r * RAD) + sy * Math.cos(r * RAD)]
    const half = (sx ? w : h) / 2
    // The side across from the hand stays where it is.
    const far = [x - out[0] * half, y - out[1] * half]
    const along = (at: PointerEvent): number => (at.clientX - far[0]) * out[0] + (at.clientY - far[1]) * out[1]
    const off = along(event) - 2 * half
    let whole = 1
    grab(event.currentTarget as HTMLElement, event, PULL(Math.atan2(out[1], out[0]) / RAD), (at) => {
      whole = Math.max(-1, Math.min(1, (along(at) - off) / (2 * half)))
      held.draw({ pulled: [axis, whole] }, () => [far[0] + out[0] * half * whole, far[1] + out[1] * half * whole])
      say({ text: whole < 0 ? "Let go to mirror it" : "Pull it through to mirror it", long: true }, at)
      return false
    }, (keep) => held.settle(keep && whole < 0 ? { mirror: axis } : null))
  }

  const size = (corner: Corner) => (event: PointerEvent): void => {
    if (event.button) return
    const [sx, sy] = CORNERS[corner]
    const { x, y, w, h, r } = held.place()
    const page = (dx: number, dy: number): [number, number] => [dx * Math.cos(r * RAD) - dy * Math.sin(r * RAD), dx * Math.sin(r * RAD) + dy * Math.cos(r * RAD)]
    const [dx, dy] = page(sx * w, sy * h)
    // The corner across from the hand stays where it is; the hand's way along the line between them is the size.
    const far = [x - dx / 2, y - dy / 2]
    const along = (at: PointerEvent): number => ((at.clientX - far[0]) * dx + (at.clientY - far[1]) * dy) / (w * w + h * h)
    const off = along(event) - 1
    const [least, most] = held.sizes()
    let now = w
    grab(event.currentTarget as HTMLElement, event, PULL(Math.atan2(dy, dx) / RAD), (at) => {
      now = Math.max(least, Math.min(most, w * (along(at) - off)))
      held.draw({ w: now }, (place) => {
        const [ax, ay] = page(sx * place.w, sy * place.h)
        return [far[0] + ax / 2, far[1] + ay / 2]
      })
      return false
    }, (keep) => held.settle(keep ? { w: now } : null))
  }

  // Said after a moment's rest on a handle; never while something is held.
  let resting = 0
  const quiet = (): void => (clearTimeout(resting), hush())
  const on = (one: HTMLElement, press: (event: PointerEvent) => void, tip: Words): void => {
    let at: PointerEvent
    one.addEventListener("pointerdown", press)
    // The press is the handle's: it takes no words' focus and starts no drag of its own.
    one.addEventListener("mousedown", (event) => event.preventDefault())
    one.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse" || event.buttons || inHand()) return
      at = event
      clearTimeout(resting)
      resting = window.setTimeout(() => !inHand() && one.isConnected && say(tip, at), 600)
    })
    one.addEventListener("pointermove", (event) => ((at = event), !inHand() && box?.dataset.on !== undefined && beside(event)))
    one.addEventListener("pointerleave", () => !inHand() && quiet())
  }
  for (const at of Object.keys(CORNERS)) on(part("turn", at), turn, TIPS.turn)
  for (const at of Object.keys(SIDES) as Side[]) on(part("side", at), pull(at), TIPS.side)
  for (const at of Object.keys(CORNERS) as Corner[]) on(part("corner", at), size(at), TIPS.corner)
  const knob = part("knob")
  knob.innerHTML = `<i>${KNOB}</i>`
  on(knob, turn, TIPS.turn)

  let worn: number | null = null
  const wear = (): void => {
    const { r, w, h } = held.place()
    el.toggleAttribute("data-small", Math.min(w, h) < 64)
    const angle = Math.round(r / 5) * 5
    if (worn === angle) return
    worn = angle
    for (const one of el.querySelectorAll<HTMLElement>("[data-at]")) {
      const [x, y] = { ...CORNERS, ...SIDES }[one.dataset.at as Corner | Side]
      const way = Math.atan2(y, x) / RAD + angle
      one.style.cursor = one.classList.contains("mf-hand-turn") ? ARROWS(way + 90) : PULL(way)
    }
  }
  return { el, wear, stop: () => (letGo?.(), quiet()) }
}

// --- Turned over ----------------------------------------------------------------------------------------------------

/**
 * Mirrored by its button or its key, a thing turns over about its own middle: seen edge-on halfway, where `change` puts
 * it the other way round, so a frame and its tape come back as they were and only the picture is reversed. A shade
 * passes over it on the way.
 */
export function turnOver(one: HTMLElement, axis: Axis, change: () => void): { finish: () => void; done: Promise<void> } {
  const at = (angle: number): Keyframe => ({ transform: `perspective(1500px) ${axis === "x" ? "rotateY" : "rotateX"}(${angle}deg)` })
  const shade = one.animate([{ filter: "brightness(1)" }, { filter: "brightness(0.66)" }, { filter: "brightness(1)" }], { duration: 540, easing: "ease-in-out", composite: "add" })
  const first = one.animate([at(0), at(90)], { duration: 270, easing: "cubic-bezier(0.11, 0, 0.5, 0)", fill: "forwards" })
  let second: Animation | null = null
  let changed = false
  const fold = (): void => {
    if (changed) return
    changed = true
    change()
  }
  let ended = (): void => undefined
  const done = new Promise<void>((resolve) => (ended = resolve))
  first.onfinish = () => {
    fold()
    second = one.animate([at(-90), at(0)], { duration: 270, easing: "cubic-bezier(0.5, 1, 0.89, 1)" })
    first.cancel()
    second.onfinish = second.oncancel = () => ended()
  }
  return { done, finish: () => (fold(), first.cancel(), second?.cancel(), shade.cancel(), ended()) }
}
