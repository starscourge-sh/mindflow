import { thumbHashToAverageRGBA, thumbHashToDataURL } from "thumbhash"
import { EASING, still } from "@/lib/motion"

/**
 * A stored picture keeps its place before it has loaded, and shows a soft blur
 * of its own colours there until it has.
 *
 * Every stored picture's size and a few bytes of its colours (a ThumbHash)
 * are kept by the main process (src/main/pictures.ts). They are all read once
 * when the window opens, so a note opened later knows each picture's shape
 * before it draws a word; one not known yet is asked for and worked out then.
 */

/**
 * Width, height, the ThumbHash in base64 (empty when its colours could not be
 * read), and the share of its height taken by black bands baked in at the top
 * and the bottom, which are left out wherever it is shown.
 */
type Look = [number, number, string, number, number]

const looks = new Map<string, Look | null>()
const waiting = new Map<string, Set<() => void>>()
const blurs = new Map<string, string>()

/** A stored picture's name in the store, from its address. */
const nameOf = (src: string | null | undefined): string | null => /^haligtree:\/\/assets\/([a-f0-9]{64}\.[a-z0-9]+)$/.exec(src ?? "")?.[1] ?? null

const told = (name: string): void => {
  waiting.get(name)?.forEach((then) => then())
  waiting.delete(name)
}

const call = (channel: string, ...args: unknown[]): Promise<unknown> | undefined =>
  (window as { api?: { haligtree?: (channel: string, ...args: unknown[]) => Promise<unknown> } }).api?.haligtree?.(channel, ...args)

// Everything known so far, as the window opens.
const all = call("pictures:looks")?.then((found) => {
  for (const [name, look] of Object.entries((found ?? {}) as Record<string, Look>)) if (!looks.has(name)) looks.set(name, look)
  for (const name of [...waiting.keys()]) if (looks.has(name)) told(name)
}, () => undefined)

// The rest asked for together, a moment after the note that shows them is drawn.
let asking: Set<string> | null = null
const ask = (name: string): void => {
  if (asking) return void asking.add(name)
  asking = new Set([name])
  setTimeout(async () => {
    await all
    const names = [...(asking ?? [])].filter((one) => !looks.has(one))
    asking = null
    // A few at a time, in the note's order: the first pictures get theirs
    // without waiting for the hundredth, each worked out in turn by the main process.
    for (let at = 0; at < names.length; at += 6) {
      const some = names.slice(at, at + 6)
      const found = ((await call("pictures:look", some)?.catch(() => null)) ?? []) as (Look | null)[]
      some.forEach((name, i) => {
        looks.set(name, found[i] ?? null)
        told(name)
      })
    }
  }, 30)
}

/** A picture's size and colours, when known: at once from what is kept here. */
export function lookOf(src: string | null | undefined): Look | null {
  const name = nameOf(src)
  return (name && looks.get(name)) || null
}

/** Its colours as a small picture, made once per picture. */
const blurOf = (hash: string): string => {
  let url = blurs.get(hash)
  if (!url) blurs.set(hash, (url = thumbHashToDataURL(Uint8Array.from(atob(hash), (c) => c.charCodeAt(0)))))
  return url
}

// A blur takes a millisecond or two to make: the ones not needed at once are
// made while the window is idle, a few at a time, so a note of a hundred
// pictures opens as fast as one without.
const jobs: (() => void)[] = []
const drain = (deadline: IdleDeadline): void => {
  do jobs.shift()?.()
  while (jobs.length && deadline.timeRemaining() > 3)
  if (jobs.length) requestIdleCallback(drain, { timeout: 400 })
}
const later = (job: () => void): void => void (jobs.push(job) === 1 && requestIdleCallback(drain, { timeout: 400 }))

/**
 * Files already drawn in this window. A picture carried to another place in its note is a new <img> there: decoded
 * apart from the page and given its colours to fade in over, it stood as a dark empty box for a frame, then half
 * drawn, then whole (the owner's frames, 18 Dec, the painting set down in Mnemosyne). One already drawn is decoded with
 * the page and shown whole in the frame it lands in, with no stand-in.
 */
const drawn = new Set<string>()
export const drawnBefore = (src: string | null | undefined): boolean => !!src && drawn.has(src)

/**
 * Keep a picture's place, and show its colours there until it is drawn, then
 * fade it in over them (180ms; at once with Motion off or Reduce motion).
 * A picture whose look is not known yet is given one when it is, if it is
 * still waiting by then. Its place is kept at once, and its colours drawn
 * with the words for one at the very top (`soon`); the rest are painted in
 * idle moments just after, long before they are scrolled to.
 */
export function holdPlace(img: HTMLImageElement, soon = false): void {
  const src = img.getAttribute("src")
  const name = nameOf(src)
  if (!name) return
  const look = looks.get(name)
  if (look === undefined) {
    const then = (): void => void (img.getAttribute("src") === src && holdPlace(img, soon))
    waiting.set(name, (waiting.get(name) ?? new Set()).add(then))
    return void (all ? all.then(() => !looks.has(name) && ask(name)) : ask(name))
  }
  if (!look) return
  const [width, height, hash, top, bottom] = look
  // With black bands baked in, only the picture between them: its own shape, and the bands cut away.
  const tall = height * (1 - top - bottom)
  img.style.setProperty("aspect-ratio", `auto ${width} / ${tall}`)
  img.style.setProperty("--mf-pic-w", `${width}px`)
  img.style.setProperty("--mf-turn-shape", String(tall / width))
  // Seen through a box without the bands, the picture is as if it never had them.
  if (top || bottom) img.style.setProperty("object-view-box", `inset(${top * 100}% 0 ${bottom * 100}%)`)
  img.dataset.held = ""
  // Kept from the file's first bytes, its shape can be wrong (a camera's turn
  // read one way here and another by the browser): once drawn, the picture's
  // own shape wins, so its box is never another shape than it is.
  const own = (): void => {
    if (top || bottom || !img.naturalWidth || Math.abs((img.naturalWidth / img.naturalHeight) / (width / tall) - 1) < 0.02) return
    img.style.setProperty("aspect-ratio", `auto ${img.naturalWidth} / ${img.naturalHeight}`)
    img.style.setProperty("--mf-pic-w", `${img.naturalWidth}px`)
    img.style.setProperty("--mf-turn-shape", String(img.naturalHeight / img.naturalWidth))
  }
  if (img.complete) own()
  else img.addEventListener("load", own, { once: true })
  if (src) img.addEventListener("load", () => void drawn.add(src), { once: true })
  if ((img.complete && img.naturalWidth) || drawn.has(src ?? "") || !hash || img.dataset.waiting !== undefined) return
  img.dataset.waiting = ""
  let blur = ""
  const paint = (): void => {
    if (blur || img.dataset.waiting === undefined) return
    blur = `url(${blurOf(hash)})`
    standIn(img, blur)
  }
  if (soon) paint()
  else later(paint)
  const done = (): void => {
    noStandIn(img)
    delete img.dataset.waiting
    fade?.cancel()
  }
  let fade: Animation | undefined
  const shown = (): void => {
    // A banded one is simply put in place: its blur is of the picture without its bands, drawn another size.
    if (!img.isConnected || still() || !img.naturalWidth || top || bottom) return done()
    paint()
    // The picture itself is drawn as the background for the fade, over its
    // blur, and is let through once the fade is done: the same pixels, so the
    // hand-over cannot be seen.
    fade = img.animate([{ backgroundImage: blur }, { backgroundImage: `url(${JSON.stringify(img.currentSrc || img.src)})` }], { duration: 180, easing: EASING, fill: "forwards" })
    fade.finished.then(done, done)
  }
  img.addEventListener("load", () => void img.decode().then(shown, done), { once: true })
  img.addEventListener("error", () => {
    done()
    for (const one of ["aspect-ratio", "--mf-pic-w", "--mf-turn-shape", "object-view-box"]) img.style.removeProperty(one)
    delete img.dataset.held
  }, { once: true })
}

/**
 * A picture whose file is gone, drawn as a quiet box saying so (`label`), the size of its words, in place of the
 * browser's broken-picture icon. Only what is drawn changes: the note keeps its link.
 */
export function drawMissing(img: HTMLImageElement, label: string): void {
  const width = Math.min(520, Math.max(220, label.length * 7 + 56))
  const text = label.replace(/[<&>"]/g, (one) => `&#${one.charCodeAt(0)};`)
  img.dataset.missing = "1"
  img.alt = label
  img.style.visibility = ""
  // Grey at part strength reads calmly on a light page and a dark one.
  img.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="64"><rect x=".5" y=".5" width="${width - 1}" height="63" rx="10" fill="#888" fill-opacity=".06" stroke="#888" stroke-opacity=".35" stroke-dasharray="4 4"/><g fill="none" stroke="#888" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" transform="translate(18 23)"><rect width="18" height="18" rx="3"/><circle cx="6" cy="6" r="1.5"/><path d="m18 12-4-4-9 9"/></g><text x="48" y="33" dominant-baseline="middle" font-family="-apple-system, system-ui" font-size="13" fill="#888">${text}</text></svg>`)}`
}

/**
 * Pictures found gone, by address, with what their box said: kept between runs (the last 1,000), so a note opened
 * again draws each one as the small box it ends as, from its first frame. Drawn at the size its file once had, then
 * swapped for the small box when the file was not found, the words under it jumped up by most of a screen.
 */
const GONE = "missing-pictures"
let gone: Record<string, string> | null = null
const goneAll = (): Record<string, string> => {
  if (gone) return gone
  try {
    gone = (JSON.parse(localStorage.getItem(GONE) ?? "{}") as Record<string, string>) ?? {}
  } catch {
    gone = {}
  }
  return gone
}
const saveGone = (): void => {
  try {
    localStorage.setItem(GONE, JSON.stringify(goneAll()))
  } catch {
    // Kept for this run only.
  }
}
/** A picture found gone, and what its box said. */
export function keepMissing(src: string, label: string): void {
  const all = goneAll()
  if (all[src] === label) return
  delete all[src]
  all[src] = label
  const srcs = Object.keys(all)
  for (const old of srcs.slice(0, Math.max(0, srcs.length - 1000))) delete all[old]
  saveGone()
}
/**
 * A picture found gone before: its box drawn at once, and its file asked for once more behind it. Found again (put
 * back in the folder, synced), it is shown in its place as any picture is. False for one not known to be gone.
 */
export function heldMissing(img: HTMLImageElement, src: string): boolean {
  const label = goneAll()[src]
  if (!label) return false
  const alt = img.getAttribute("alt")
  drawMissing(img, label)
  const probe = new Image()
  probe.onload = () => {
    delete goneAll()[src]
    saveGone()
    if (!img.dataset.missing) return
    delete img.dataset.missing
    if (alt === null) img.removeAttribute("alt")
    else img.alt = alt
    img.setAttribute("src", src)
    holdPlace(img)
  }
  probe.src = src
  return true
}

/**
 * A stand-in painted behind a picture, stretched to the picture's own box and
 * drawn once: left to the page's defaults it tiled at its own size, which
 * showed outside a note's editor (the only place its sizing rules reached).
 */
function standIn(img: HTMLImageElement, image: string): void {
  Object.assign(img.style, { backgroundImage: image, backgroundSize: "100% 100%", backgroundRepeat: "no-repeat", backgroundOrigin: "content-box", backgroundClip: "content-box" })
}
const noStandIn = (img: HTMLImageElement): void => {
  for (const one of ["background-image", "background-size", "background-repeat", "background-origin", "background-clip"]) img.style.removeProperty(one)
}

/**
 * Why a picture from another site could not be had, in a few words, from what its site or the connection was found
 * to answer (`why`, src/main/web-pictures.ts: a status, a page sent in its place, or the connection's error).
 */
export function webWhy(src: string, why: string | null, what = "picture"): string {
  const host = new URL(src).host.replace(/^www\./, "")
  const status = Number(/^status (\d+)$/.exec(why ?? "")?.[1] ?? 0)
  if (status === 401 || status === 403) return `${host} shows it only to those signed in there`
  if (status === 404 || status === 410) return `${host} no longer has it`
  if (status) return `${host} answered error ${status}`
  if (/^type image\//.test(why ?? "")) return `${host} sent a kind of picture that cannot be kept`
  if (/^type /.test(why ?? "")) return `${host} sent a page, not a ${what}`
  if (/INTERNET_DISCONNECTED|NETWORK_CHANGED|NETWORK_IO_SUSPENDED/.test(why ?? "")) return `no connection to ${host}`
  if (/NAME_NOT_RESOLVED/.test(why ?? "")) return `${host} could not be found`
  if (/TIMED_OUT/.test(why ?? "")) return `${host} did not answer`
  if (why === "STALLED") return `nothing more came from ${host}`
  if (/not on the internet/.test(why ?? "")) return `${host} is not on the internet`
  return `${host} did not send it`
}

/** The view box that leaves out a picture's baked-in bands, for object-view-box, or nothing when it has none. */
export function withoutBands(src: string | null | undefined): string | undefined {
  const look = lookOf(src)
  return look && (look[3] || look[4]) ? `inset(${look[3] * 100}% 0 ${look[4] * 100}%)` : undefined
}

/** A picture's colours as a CSS image, to stand in its place until it loads, or nothing when they are not known. */
export function blurFor(src: string | null | undefined): string | undefined {
  const hash = lookOf(src)?.[2]
  return hash ? `url(${blurOf(hash)})` : undefined
}

/** A picture's average colour, for a small box to wear until its picture arrives: next to no work, however many there are. */
export function tintFor(src: string | null | undefined): string | undefined {
  const hash = lookOf(src)?.[2]
  if (!hash) return undefined
  const { r, g, b } = thumbHashToAverageRGBA(Uint8Array.from(atob(hash), (c) => c.charCodeAt(0)))
  return `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)})`
}

/**
 * Its colours behind a picture until it loads, painted while the window is
 * idle, for a picture whose box is already its size (a link card's).
 */
export function paintWhileLoading(img: HTMLImageElement | null): void {
  if (!img || img.dataset.painted !== undefined) return
  img.dataset.painted = ""
  later(() => {
    const blur = !(img.complete && img.naturalWidth) && blurFor(img.getAttribute("src"))
    if (!blur) return
    standIn(img, blur)
    img.addEventListener("load", () => noStandIn(img), { once: true })
  })
}
