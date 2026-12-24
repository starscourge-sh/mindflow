import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Minus, X } from 'lucide-react'
import type { DailyGem, GemAsk } from '../../../../main/daily-gem'
import { EXAMPLE_GEM, PITCH, bitten, printStamp, scaled, teeth, tinyOf, type Stamp } from '@/lib/gem-stamp'
import { EASING, still } from '@/lib/motion'
import { isKey } from '@/lib/keys'
import { chime } from '@/lib/sound'
import { tellShown } from '@/lib/shown'
import { useAppearance } from '@/lib/haligtree'
import './daily-gem.css'

type Place = 'none' | 'corner' | 'open' | 'kept'
type Spot = { x: number; y: number; k: number; o: number }

/** Left alone in the corner this long, it goes to wait in the strip. */
const LEFT_ALONE = 20_000
/** The line left where it stood, with its Undo. */
const NOTICE = 6000
/** From the screen's edges, in the corner. */
const EDGE = 24
const CORNER = 172
const CLOSED = 'Closed for today'

const css = (p: Spot): string => `translate(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px) scale(${p.k.toFixed(5)})`
const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2)

/** A tile of even noise: each grain of the stamp has its own share of the fade, the way ink comes up on paper. */
function grain(): string {
  const n = 224
  const soft = (src: Float32Array, r: number): Float32Array => {
    const out = new Float32Array(n * n)
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let sum = 0
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) sum += src[((y + j + n) % n) * n + (x + i + n) % n]
      out[y * n + x] = sum / (2 * r + 1) ** 2
    }
    return out
  }
  const noise = new Float32Array(n * n).map(() => Math.random())
  const fine = soft(noise, 1), wide = soft(soft(noise, 5), 3), mix = fine.map((v, i) => v + (wide[i] - 0.5) * 5)
  const rank = [...mix.keys()].sort((i, j) => mix[i] - mix[j])
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = n
  const pen = canvas.getContext('2d')!, img = pen.createImageData(n, n)
  rank.forEach((i, at) => void (img.data[i * 4 + 3] = 255 * Math.min(1, Math.max(0, (at / rank.length - 0.38) / 0.5))))
  pen.putImageData(img, 0, 0)
  return `url(${canvas.toDataURL()})`
}

type Parts = Record<'desk' | 'win' | 'face' | 'peek' | 'press' | 'away' | 'wait' | 'tip' | 'note' | 'said' | 'undo' | 'keys', HTMLElement>

/**
 * The stamp's own life on the screen: it comes up in the corner, grows when it is pressed, and either dissolves where it
 * stands or flies to the strip at the screen's edge. Moved by hand rather than drawn again by React: it is one object, and
 * every change is a flight from wherever it is now. Main (index.ts) says when it comes and is told each place it goes.
 */
function gemDesk(at: Parts): { ask: (ask: GemAsk) => void; end: () => void } {
  const { desk, win, face, peek, press, away, wait, tip, note, said, undo, keys } = at
  let gem: DailyGem | null = null
  let stamp: Stamp = { html: '', tall: 600, cut: false, whole: '' }
  let place: Place = 'none'
  let now: Spot = { x: 0, y: 0, k: 1, o: 0 }
  let spots: { open: Spot; corner: Spot } = { open: now, corner: now }
  let size: [number, number] = [0, 0]
  let fly: Animation | null = null, melt: Animation | null = null
  let leave = 0, tipT = 0, sayT = 0, run = 0
  let whole = false, told = false
  /** What “Undo” brings back: where it stood, and what else is to be put right (its mark as a gem). */
  let back: { place: 'corner' | 'open'; put?: () => Promise<unknown> } | null = null
  const off = new AbortController()
  const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement | Document, kind: K, does: (event: HTMLElementEventMap[K]) => void, more: AddEventListenerOptions = {}): void =>
    el.addEventListener(kind, does as EventListener, { ...more, signal: off.signal })

  const set = (p: Spot): void => {
    now = p
    win.style.transform = css(p)
    win.style.opacity = String(p.o)
  }
  const lit = (up: boolean): void => {
    face.classList.toggle('on', up)
    if (!up) hideTip()
  }
  const hideTip = (): void => (window.clearTimeout(tipT), tip.classList.remove('on'))
  /** Told each place it goes to; `rest`: nothing of it moves or is drawn any more, so its window can be put away. */
  const tell = (): void => window.api.gemAt(place)
  const rest = (): void => void ((place === 'none' || place === 'kept') && !fly && !melt && !note.classList.contains('on') && window.api.gemAt('rest'))

  /** The stamp, and nothing else: as large as the screen leaves room for, small in the corner. */
  function lay(): void {
    whole = told = false
    cancelAnimationFrame(run)
    const W = desk.clientWidth, H = desk.clientHeight
    const z = Math.min(1.24, (H - 84) / stamp.tall, (W - 160) / 420), w = 420 * z, h = stamp.tall * z, kc = CORNER / w
    win.innerHTML = scaled(stamp, z)
    size = [w, h]
    win.style.width = `${w}px`
    win.style.height = `${h}px`
    spots = { open: { x: (W - w) / 2, y: (H - h) / 2, k: 1, o: 1 }, corner: { x: W - w * kc - EDGE, y: H - h * kc - EDGE, k: kc, o: 1 } }
    const over = (el: HTMLElement, p: Spot): void => void Object.assign(el.style, { width: `${w * p.k}px`, height: `${h * p.k}px`, transform: `translate(${p.x}px,${p.y}px)` })
    over(peek, spots.corner)
    over(face, spots.open)
    words()
  }
  /** In the strip: where the tiny one waits. */
  const keptAt = (to: { x: number; y: number }): Spot => {
    const k = tinyOf(stamp.tall) * 420 / size[0]
    return { x: to.x - size[0] * k / 2, y: to.y - size[1] * k / 2, k, o: 0.001 }
  }
  const small = (up: boolean): void => void win.firstElementChild?.classList.toggle('small', up)

  /** One flight in one arc, eased in and out, taken from wherever it is if it is caught on the way. */
  function go(to: Spot, ms: number, done: () => void): void {
    if (fly || melt) {
      const style = getComputedStyle(win), c = new DOMMatrix(style.transform)
      now = { x: c.e, y: c.f, k: c.a, o: +style.opacity }
      fly?.cancel()
      melt?.cancel()
      fly = melt = null
      win.classList.remove('melts')
    }
    if (still()) return (set(to), done())
    const a = now, [w, h] = size
    const mid = (p: Spot): [number, number] => [p.x + w * p.k / 2, p.y + h * p.k / 2]
    const [ax, ay] = mid(a), [bx, by] = mid(to), level = Math.abs(ay - by) < 2
    const bend = Math.min(150, Math.hypot(bx - ax, by - ay) * 0.24), top = Math.min(ay, by, (ay + by) / 2 - bend * 0.4)
    const qx = (ax + bx) / 2, qy = level ? (ay + by) / 2 : top - bend * 0.5
    const frames = Array.from({ length: 41 }, (_, i) => {
      const t = ease(i / 40), k = a.k * (to.k / a.k) ** t
      const x = (1 - t) ** 2 * ax + 2 * t * (1 - t) * qx + t * t * bx, y = (1 - t) ** 2 * ay + 2 * t * (1 - t) * qy + t * t * by
      const o = to.o < a.o ? 1 - Math.max(0, (t - 0.86) / 0.14) * (1 - to.o) : a.o + (to.o - a.o) * Math.min(1, t / 0.12)
      return { transform: css({ x: x - w * k / 2, y: y - h * k / 2, k, o }), opacity: o }
    })
    const mine = (fly = win.animate(frames, { duration: ms, fill: 'both' }))
    mine.onfinish = () => {
      if (fly !== mine) return
      set(to)
      mine.cancel()
      fly = null
      done()
    }
  }
  /** It comes and goes where it stands, grain by grain. `again`: brought back while it was still going, so it comes up from as much of it as is left. */
  function dissolve(up: boolean, done: () => void, again = false): void {
    const style = getComputedStyle(win), c = new DOMMatrix(style.transform)
    const fresh = up && !again, o = fresh ? 0 : +style.opacity, g = fresh ? 0 : +style.getPropertyValue('--g')
    const to: Spot = { x: c.e, y: c.f, k: c.a, o: up ? 1 : 0.001 }
    fly?.cancel()
    melt?.cancel()
    fly = melt = null
    if (still()) return (set(to), done())
    now = to
    win.style.transform = css(to)
    win.style.setProperty('--grains', `${180 / to.k}px`)
    win.classList.add('melts')
    const mine = (melt = win.animate((up
      ? [{ offset: 0, opacity: o, '--g': g }, { offset: 0.2, '--g': g }, { offset: 0.6, opacity: 1 }, { offset: 1, opacity: 1, '--g': 1 }]
      : [{ offset: 0, opacity: o, '--g': g }, { offset: 0.4, opacity: o }, { offset: 0.8, '--g': 0 }, { offset: 1, opacity: 0, '--g': 0 }]) as Keyframe[], { duration: up ? 900 : 640, easing: EASING, fill: 'both' }))
    mine.onfinish = () => {
      if (melt !== mine) return
      set(to)
      mine.cancel()
      melt = null
      win.classList.remove('melts')
      done()
    }
  }

  // --- the rest of a long one -----------------------------------------------------------------------------------------------
  const asks = (): boolean => gem?.kind === 'question' && !told
  const cutNow = (): boolean => stamp.cut && !whole
  const next = (): string => (asks() ? 'see the answer' : cutNow() ? 'read the rest' : 'open its note')
  const words = (): void => face.setAttribute('aria-label', `Today’s gem: ${[gem?.words, asks() ? '' : gem?.text].filter(Boolean).join('. ')}. Press to ${next()}`)
  /** A question's answer: the moon moves off, and it's day. */
  function tellIt(): void {
    told = true
    win.querySelector('.stamp')?.classList.add('told')
    chime('reveal')
    hideTip()
    words()
  }
  /**
   * Pressed once more, a gem that was cut runs on from where it stopped: the stamp grows longer where the screen has room,
   * then its drawing makes room too, and past that the words move up under the pointer.
   */
  function readOn(): void {
    whole = true
    hideTip()
    words()
    chime('page')
    const find = <T extends Element = HTMLElement>(what: string): T | null => win.querySelector<T>(what)
    const sheet = find('.sheet')!, box = find('.words')!, text = find('.said')!, more = find('.rest')!, low = find('.low'), cast = find<SVGElement>('.cast')!, hold = win.firstElementChild as HTMLElement
    const edges = [...cast.querySelectorAll('path')], z = size[0] / 420
    box.classList.add('runs')
    const had = box.offsetHeight, py = stamp.tall / Math.round(stamp.tall / PITCH)
    const space = (el: HTMLElement): number => { const c = getComputedStyle(el); return el.offsetHeight + parseFloat(c.marginTop) + parseFloat(c.marginBottom) }
    const m = space(more), l = low ? space(low) : 0
    text.textContent = stamp.whole
    box.style.height = 'auto'
    const need = box.offsetHeight - had
    box.style.height = `${had}px`
    const H = desk.clientHeight, room = Math.max(0, Math.floor(((H - 78) / z - stamp.tall) / py) * py)
    const sky = find('.sky'), art = find('.view,.bust,.shade'), spare = sky ? sky.clientHeight - 28 - find('.ans')!.offsetHeight : 0
    const under = parseFloat(getComputedStyle(box).marginBottom), free = m + spare + under
    const least = !art ? 0 : art.matches('.shade') ? 14 : 100, give = art ? Math.max(0, art.offsetHeight - least) : 0
    const keepLow = !low || need - free <= room, extra = keepLow ? 0 : l, grow = Math.min(room, Math.ceil(Math.max(0, need - free - extra) / py) * py)
    const to = Math.min(had + need, had + free + extra + grow + give), y0 = now.y, y1 = (H - (stamp.tall + grow) * z) / 2, bite = find('.nth')!.offsetWidth + 12
    if (art) art.style.minHeight = `${least}px`
    more.classList.add('leaves')
    if (!keepLow) low.classList.add('leaves')
    const put = (k: number): void => {
      const h = stamp.tall + grow * k, d = teeth(420, h, py)
      sheet.style.height = `${h}px`
      sheet.style.clipPath = `path('${d}')`
      cast.setAttribute('viewBox', `0 0 420 ${h}`)
      for (const edge of edges) edge.setAttribute('d', d)
      hold.style.height = `${h * z}px`
      box.style.height = `${had + (to - had) * k}px`
      box.style.marginBottom = `${under * (1 - k)}px`
      if (art?.matches('.view')) art.style.clipPath = `path('${bitten(art.offsetWidth, art.offsetHeight, bite, 66)}')`
      box.style.setProperty('--dn', `${34 * Math.min(1, k * 3, had + need <= to + 1 ? (1 - k) * 3 : 1)}px`)
      more.style.marginBottom = `${-m * k + 4}px`
      if (!keepLow) low.style.marginBottom = `${-l * k}px`
      size = [size[0], h * z]
      set({ ...now, y: y0 + (y1 - y0) * k })
    }
    const from = performance.now(), ms = still() ? 0 : 520
    const step = (t: number): void => {
      const k = ms ? Math.max(0, Math.min(1, (t - from) / ms)) : 1
      put(k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2)
      if (k < 1) return void (run = requestAnimationFrame(step))
      win.style.height = `${size[1]}px`
      spots.open = { ...spots.open, y: y1 }
      Object.assign(face.style, { height: `${size[1]}px`, transform: `translate(${spots.open.x}px,${y1}px)` })
      fades()
    }
    run = requestAnimationFrame(step)
  }
  /** Words still to come fade out at the foot, words gone by at the top. */
  const fades = (): void => {
    const box = win.querySelector<HTMLElement>('.words.runs')
    box?.style.setProperty('--up', `${Math.min(26, box.scrollTop)}px`)
    box?.style.setProperty('--dn', `${Math.min(34, Math.max(0, box.scrollHeight - box.clientHeight - box.scrollTop))}px`)
  }
  const roll = (by: number): boolean => {
    const box = win.querySelector<HTMLElement>('.words.runs')
    if (!box) return false
    box.scrollTop += by / (size[0] / 420)
    fades()
    return box.scrollHeight - box.clientHeight > 1
  }

  // --- where it goes --------------------------------------------------------------------------------------------------------
  /** Left alone it goes to the strip; never from under a pointer, or while its menu is open. */
  const stay = (): void => {
    window.clearTimeout(leave)
    if (place === 'corner') leave = window.setTimeout(() => (peek.matches(':hover') ? stay() : void put()), LEFT_ALONE)
  }
  const up = (): void => {
    if (place !== 'open') return
    lit(true)
    face.focus({ preventScroll: true })
  }
  function open(): void {
    window.clearTimeout(leave)
    hush()
    back = null
    place = 'open'
    peek.classList.remove('on')
    hideTip()
    small(false)
    chime('pin')
    tell()
    go(spots.open, 620, up)
  }
  /** Not now: into the strip, where it waits until midnight. Main makes room for it there and says where. */
  async function put(): Promise<void> {
    if (place === 'kept' || place === 'none') return
    window.clearTimeout(leave)
    place = 'kept'
    lit(false)
    peek.classList.remove('on')
    hideTip()
    const to = await window.api.gemToStrip()
    if (place !== 'kept') return
    const landed = (): void => {
      if (place !== 'kept') return
      window.api.gemAt('landed')
      rest()
    }
    // A strip on another screen: it goes where it stands, and is there.
    if (to) go(keptAt(to), 640, landed)
    else dissolve(false, landed)
  }
  /** Opened or looked at, then closed: it dissolves where it stands, and nothing of it waits. `words`: the line left in its place with “Undo”. */
  function shut(words?: string, putBack?: () => Promise<unknown>): void {
    if (place === 'kept' || place === 'none') return
    window.clearTimeout(leave)
    const was = place
    place = 'none'
    lit(false)
    peek.classList.remove('on')
    hideTip()
    tell()
    if (words) say(words, was, putBack)
    dissolve(false, rest)
  }
  /** Back where it was, corner or open, without its sound: it isn't coming, it's being put back. */
  async function bringBack(): Promise<void> {
    if (!back) return
    const { place: to, put: mend } = back, going = !!melt
    back = null
    hush()
    await mend?.()
    if (!going) set({ ...(to === 'open' ? { ...spots.open } : spots.corner), o: 0.001 })
    place = to
    small(to === 'corner')
    tell()
    if (to === 'open') dissolve(true, up, going)
    else {
      peek.classList.add('on')
      dissolve(true, stay, going)
    }
  }
  const hush = (): void => {
    window.clearTimeout(sayT)
    note.classList.remove('on')
  }
  const linger = (ms: number): void => {
    window.clearTimeout(sayT)
    sayT = window.setTimeout(() => {
      if (note.matches(':hover')) return linger(1500)
      hush()
      back = null
      // Its own fade out, then the window is put away.
      sayT = window.setTimeout(rest, 220)
    }, ms)
  }
  /** The line where the stamp stood, for six seconds, and longer while it is pointed at. */
  function say(words: string, was: 'corner' | 'open', putBack?: () => Promise<unknown>): void {
    back = { place: was, put: putBack }
    said.textContent = words
    const p = spots[was], x = p.x + size[0] * p.k / 2 - note.offsetWidth / 2, y = p.y + size[1] * p.k / 2 - note.offsetHeight / 2
    Object.assign(note.style, { left: `${Math.round(Math.max(16, Math.min(x, desk.clientWidth - note.offsetWidth - 16)))}px`, top: `${Math.round(y)}px` })
    note.classList.add('on')
    // ⌘Z is said only where it would be heard: closed by a press elsewhere, the keys are already another app's.
    keys.hidden = !document.hasFocus()
    linger(NOTICE)
  }
  /** What it no longer is, or the way back once its Undo is pressed. */
  async function stop(): Promise<void> {
    if (!gem) return
    const { id } = gem, was = await window.api.gemStop(id)
    if (!was) return void chime('nope')
    chime('off')
    shut('It’s no longer a gem', () => window.api.gemStop(id, was))
  }

  // --- the hand -------------------------------------------------------------------------------------------------------------
  on(press, 'click', open)
  on(away, 'click', () => (chime('off'), shut(CLOSED)))
  on(wait, 'click', () => (chime('tuck'), void put()))
  on(undo, 'click', () => (chime('undo'), void bringBack()))
  on(face, 'click', () => {
    if (place !== 'open' || !gem) return
    if (asks()) return tellIt()
    if (cutNow()) return readOn()
    window.api.gemNote(gem.id)
    shut()
  })
  for (const el of [face, peek]) on(el, 'contextmenu', (event) => (event.preventDefault(), hideTip(), window.api.gemMenu(event.clientX, event.clientY)))
  on(face, 'wheel', (event) => void (roll(event.deltaY) && event.preventDefault()), { passive: false })
  on(document, 'keydown', (event) => {
    if (back && isKey(event, '⌘Z')) return (event.preventDefault(), chime('undo'), void bringBack())
    // Typing again, with the line still up: it goes, and the keys with it, back to what you were in.
    if (back && !['Meta', 'Shift', 'Control', 'Alt'].includes(event.key)) return (hush(), (back = null), void window.setTimeout(rest, 220))
    if (place !== 'open') return
    const by = { ArrowDown: 60, ArrowUp: -60, PageDown: 260, PageUp: -260 }[event.key]
    if (by && roll(by)) return event.preventDefault()
    if (event.key === 'Escape') (chime('off'), shut(CLOSED))
    else if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) face.click()
    else return
    event.preventDefault()
  })
  // The app's own tip: after half a second's rest on it.
  const tips = (el: HTMLElement, words: () => string, spot: () => [number, number]): void => {
    on(el, 'pointerenter', () => {
      window.clearTimeout(tipT)
      tipT = window.setTimeout(() => {
        tip.textContent = words()
        const half = tip.offsetWidth / 2, [x, y] = spot()
        tip.style.left = `${Math.max(12 + half, Math.min(x, desk.clientWidth - 12 - half))}px`
        tip.style.top = `${Math.min(y, desk.clientHeight - tip.offsetHeight - 6)}px`
        tip.classList.add('on')
      }, 500)
    })
    on(el, 'pointerleave', hideTip)
  }
  const overCorner = (): [number, number] => [spots.corner.x + size[0] * spots.corner.k / 2, spots.corner.y - 46]
  tips(face, () => (asks() || cutNow() ? `Press it to ${next()}` : 'Press it to open its note. Right-click for more.'), () => [desk.clientWidth / 2, spots.open.y + size[1] + 10])
  tips(press, () => 'Press it to open it. Left alone, it waits at the edge until midnight.', overCorner)
  tips(away, () => 'Close it for today', overCorner)
  tips(wait, () => 'Later today: it waits at the edge until midnight', overCorner)
  win.style.setProperty('--grain', grain())

  /** Main's word: come up, be fetched, go away for a meeting, or do what its menu says. */
  let asked = 0
  async function ask(what: GemAsk): Promise<void> {
    if (what.do === 'come') {
      const mine = ++asked
      hush()
      back = null
      const printed = await printStamp(what.gem)
      if (mine !== asked) return
      window.clearTimeout(leave)
      fly?.cancel()
      melt?.cancel()
      fly = melt = null
      win.classList.remove('melts')
      lit(false)
      peek.classList.remove('on')
      gem = what.gem
      stamp = printed
      lay()
      press.setAttribute('aria-label', `Today’s gem: ${gem.words}. Press to open it`)
      if (what.at === 'corner') {
        place = 'corner'
        small(true)
        set({ ...spots.corner, o: 0.001 })
        // Its tiny stamp and its corner are drawn before main shows the window.
        tell()
        peek.classList.add('on')
        chime('memory')
        // On the screen, really: it counts as shown to you once it has stood there (lib/shown.ts).
        const { id } = gem
        dissolve(true, () => (stay(), window.setTimeout(() => tellShown([id]), 1000)))
      } else {
        place = 'open'
        chime('pin')
        set(what.from ? keptAt(what.from) : { ...spots.open, o: 0.001 })
        tell()
        if (what.from) go(spots.open, 620, up)
        else dissolve(true, up)
      }
      return
    }
    if (what.do === 'later') return void put()
    if (what.do === 'stop') return void stop()
    if (what.do === 'left') return void (place === 'open' && shut(CLOSED))
    if (what.do === 'close') return shut()
    // Off the screen at once: a meeting began, or safe mode. What was up is in the strip when the desk comes back.
    asked++
    window.clearTimeout(leave)
    hush()
    back = null
    fly?.cancel()
    melt?.cancel()
    fly = melt = null
    win.classList.remove('melts')
    lit(false)
    peek.classList.remove('on')
    place = 'none'
    set({ ...now, o: 0.001 })
  }
  return { ask: (what) => void ask(what), end: () => (off.abort(), fly?.cancel(), melt?.cancel(), [leave, tipT, sayT].forEach((one) => window.clearTimeout(one)), cancelAnimationFrame(run)) }
}

/** The daily gem's window: the stamp, its two buttons in the corner, its tip, and the line it leaves with “Undo”. */
export function DailyGemDesk(): React.JSX.Element {
  useAppearance()
  const refs = useRef<Partial<Parts>>({})
  const at = (part: keyof Parts) => (el: HTMLElement | null): void => void (el && (refs.current[part] = el))
  useEffect(() => {
    const { ask, end } = gemDesk(refs.current as Parts)
    const quiet = window.api.onGem(ask)
    return () => (quiet(), end())
  }, [])
  return (
    <div ref={at('desk')} data-clear className="mf-gem-desk font-sans">
      <div ref={at('win')} data-clear data-gem-stamp className="win mf-gem" />
      <button ref={at('face')} type="button" data-gem-face className="face" />
      <div ref={at('peek')} data-gem-corner className="peek">
        <button ref={at('press')} type="button" data-gem-press className="press" />
        <button ref={at('away')} type="button" aria-label="Close it for today" className="away"><X aria-hidden /></button>
        <button ref={at('wait')} type="button" aria-label="Later today: it waits at the edge until midnight" className="away wait"><Minus aria-hidden /></button>
      </div>
      <div ref={at('tip')} data-clear aria-hidden className="tip" />
      <div ref={at('note')} role="status" data-gem-notice className="note"><Check aria-hidden className="size-4" /><span ref={at('said')} /><button ref={at('undo')} type="button" className="undo">Undo</button><kbd ref={at('keys')}>⌘Z</kbd></div>
    </div>
  )
}

/** A gem's stamp standing still, at a share of its own size: in the strip, and in Settings. */
export function StampPicture({ gem, wide }: { gem: DailyGem; /** How wide; the strip's own size when it is not said. */ wide?: number }): React.JSX.Element {
  const [stamp, setStamp] = useState<Stamp | null>(null)
  const key = JSON.stringify(gem)
  useEffect(() => {
    let here = true
    void printStamp(JSON.parse(key) as DailyGem).then((one) => here && setStamp(one))
    return () => void (here = false)
  }, [key])
  const html = useMemo(() => (stamp ? { __html: scaled(stamp, wide ? wide / 420 : tinyOf(stamp.tall)) } : undefined), [stamp, wide])
  return <span aria-hidden className="mf-gem pointer-events-none block" dangerouslySetInnerHTML={html} />
}

/** Settings' small screen with the stamp in its corner: it comes up as the switch goes on, and goes as it goes off. */
export function DailyGemSample({ on }: { on: boolean }): React.JSX.Element {
  return (
    <span aria-hidden data-preview="daily-gem" data-on={on || undefined} className="relative block h-[88px] w-40 shrink-0 overflow-hidden rounded-md border bg-background">
      <span className="absolute top-3 left-3 block h-[2px] w-16 rounded-full bg-foreground/30" />
      <span className="absolute top-[18px] left-3 block h-[2px] w-12 rounded-full bg-foreground/30" />
      <span className={`absolute right-2 bottom-2 transition-[opacity,translate] duration-300 ease-(--mf-ease) ${on ? '' : 'translate-y-1 opacity-0'}`}><StampPicture gem={EXAMPLE_GEM} wide={46} /></span>
    </span>
  )
}
