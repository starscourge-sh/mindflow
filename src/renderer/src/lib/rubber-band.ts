import { still } from './motion'

/**
 * The Mac's rubber band on every list and row that scrolls inside the window. Chromium stretches only the page
 * itself past its end, and every list here scrolls inside the page, so none of them did (the owner, 2 Dec: "how is
 * Spotify ... easily able to have scroll bounce, even for side scrolling"). A trackpad push past a scroller's end
 * slides its contents a little, harder the further it goes, and lets go with a spring once the push stops.
 * Off with the app's Motion switch and with Reduce motion; a notched mouse wheel never stretches, as on the Mac.
 */
const MOST = 44 // px: the furthest a list stretches
const PULL = 0.35 // how much of the push shows, before the stretch stiffens
const LET_GO = 60 // ms with no push before it springs back
const QUIET = 140 // ms of no wheel at all that ends one gesture, so its glide can't stretch the list again

/**
 * Where a box that eases its own scroll (ui.tsx `useSmooth`, Lenis) is heading. A fling there arrives easing to a stop,
 * so by the time the box itself stood at its end the throw had no speed left: the push that came after twitched it a
 * few px and back, the list jumping at its foot instead of bouncing (the owner, 6 Dec: "its glitching when i scroll to
 * the very bottom ... where i throw it down and its supposed to just bounce"). Read by where it is heading, a throw
 * that will end there stretches as it arrives, carrying on the way it was going, and springs back.
 */
export const heading = new WeakMap<HTMLElement, () => number>()

const stretch = (push: number): number => Math.sign(push) * MOST * (1 - Math.exp((-Math.abs(push) * PULL) / MOST))

function scrollerAt(from: Element | null, axis: 'x' | 'y', delta: number): HTMLElement | null {
  for (let el = from; el && el !== document.body; el = el.parentElement) {
    if (!(el instanceof HTMLElement)) continue
    const style = getComputedStyle(el)
    const overflow = axis === 'y' ? style.overflowY : style.overflowX
    const room = axis === 'y' ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth
    if (!/auto|scroll/.test(overflow) || room < 2) continue
    const at = axis === 'y' ? heading.get(el)?.() ?? el.scrollTop : el.scrollLeft
    // A scroller that can still move this way takes the push itself; only one at its end stretches.
    if (delta < 0 ? at > 0.5 : at < room - 0.5) return null
    return el
  }
  return null
}

/*
 * What slides is the scroller itself, as one body, with its edges clipped back to where they stood (main.css
 * `[data-band]`). Sliding each part laid out inside it, as before, let three kinds of part come apart from the rest
 * (the owner, 3 Dec: "why does not everything move with the rubber banding"): a part placed from another one
 * (a note's line numbers are set beside its words by anchor(), which counted the words' slide on top of their own, so
 * "1" went twice as far and stood there after the spring back), a part that stays put on the screen as the box
 * scrolls (the Feed's side column, sticky), and the box's own end moving with what it holds (slid up past its foot,
 * the content no longer reached the old end, so the box's scroll range shrank under it). Moved whole, nothing inside
 * moves against anything else and the box's scroll range never changes.
 */
export function rubberBand(): () => void {
  let held: HTMLElement | null = null
  let axis: 'x' | 'y' = 'y'
  let push = 0
  let way = 0 // which way it stretches: the sign of the push that started it
  let timer = 0
  let last = 0 // the size of the last push, to tell a finger still pushing from the glide after it lifts
  let fading = 0 // pushes in a row each smaller than the one before: the glide, the finger is off
  let spent = false // this gesture has had its stretch; the rest of its glide scrolls nothing
  let quiet = 0
  const show = (px: number): void => {
    held?.style.setProperty('--mf-band', `${px}px`)
  }
  const release = (): void => {
    const el = held
    if (!el) return
    el.setAttribute('data-band', `back-${axis}`)
    show(0)
    held = null
    push = 0
    // Unmarked once back, so the box keeps no layer of its own and nothing fixed inside it is placed against it.
    window.setTimeout(() => {
      if (el.getAttribute('data-band')?.startsWith('back')) el.removeAttribute('data-band')
    }, 300)
  }
  const wheel = (event: WheelEvent): void => {
    if (event.ctrlKey || event.defaultPrevented || still()) return
    // A notched wheel moves in whole lines (deltaMode 1) or in steps of 100 or 120; a trackpad sends small, uneven ones.
    const dy = event.deltaY
    const dx = event.deltaX
    if (event.deltaMode !== 0 || [dx, dy].some((d) => d !== 0 && (d % 100 === 0 || d % 120 === 0))) return
    const along: 'x' | 'y' = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    const delta = along === 'x' ? dx : dy
    if (!delta) return
    window.clearTimeout(quiet)
    quiet = window.setTimeout(() => (spent = false), QUIET)
    if (spent) return
    if (held && (along !== axis || !held.isConnected)) release()
    if (!held) {
      const el = scrollerAt(event.target as Element, along, delta)
      if (!el) return
      held = el
      axis = along
      push = 0
      last = Math.abs(delta)
      fading = 0
      way = -Math.sign(delta)
      el.setAttribute('data-band', along)
    }
    push -= delta
    // Pushed back past where it started: the list scrolls again, as itself.
    if (push * way <= 0) return release()
    // The macOS glide after the finger lifts sends ever smaller pushes: three in a row and it lets go at once, as the
    // Mac's own lists do, instead of hanging stretched until the glide runs out (the owner, 2 Dec: "hangs for too long").
    fading = Math.abs(delta) < last ? fading + 1 : 0
    last = Math.abs(delta)
    if (fading >= 3) return (spent = true), release()
    show(stretch(push))
    window.clearTimeout(timer)
    timer = window.setTimeout(release, LET_GO)
  }
  addEventListener('wheel', wheel, { passive: true, capture: true })
  return () => (removeEventListener('wheel', wheel, { capture: true }), window.clearTimeout(timer), release())
}
