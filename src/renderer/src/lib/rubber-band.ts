import { still } from './motion'

/**
 * The Mac's rubber band on every list and row that scrolls inside the window. Chromium stretches only the page
 * itself past its end, and every list here scrolls inside the page, so none of them did (the owner, 2 Dec: "how is
 * Spotify ... easily able to have scroll bounce, even for side scrolling"). A trackpad push past a scroller's end
 * slides its contents a little, harder the further it goes, and lets go with a spring once the push stops.
 * Off with the app's Motion switch and with Reduce motion; a notched mouse wheel never stretches, as on the Mac.
 */
const MOST = 72 // px: the furthest a list stretches
const PULL = 0.35 // how much of the push shows, before the stretch stiffens
const LET_GO = 90 // ms with no push before it springs back

const stretch = (push: number): number => Math.sign(push) * MOST * (1 - Math.exp((-Math.abs(push) * PULL) / MOST))

function scrollerAt(from: Element | null, axis: 'x' | 'y', delta: number): HTMLElement | null {
  for (let el = from; el && el !== document.body; el = el.parentElement) {
    if (!(el instanceof HTMLElement)) continue
    const style = getComputedStyle(el)
    const overflow = axis === 'y' ? style.overflowY : style.overflowX
    const room = axis === 'y' ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth
    if (!/auto|scroll/.test(overflow) || room < 2) continue
    const at = axis === 'y' ? el.scrollTop : el.scrollLeft
    // A scroller that can still move this way takes the push itself; only one at its end stretches.
    if (delta < 0 ? at > 0.5 : at < room - 0.5) return null
    return el
  }
  return null
}

export function rubberBand(): () => void {
  let held: HTMLElement | null = null
  let axis: 'x' | 'y' = 'y'
  let push = 0
  let way = 0 // which way it stretches: the sign of the push that started it
  let timer = 0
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
    window.setTimeout(() => el.getAttribute('data-band')?.startsWith('back') && el.removeAttribute('data-band'), 420)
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
    if (held && (along !== axis || !held.isConnected)) release()
    if (!held) {
      const el = scrollerAt(event.target as Element, along, delta)
      if (!el) return
      held = el
      axis = along
      push = 0
      way = -Math.sign(delta)
      el.setAttribute('data-band', along)
    }
    push -= delta
    // Pushed back past where it started: the list scrolls again, as itself.
    if (push * way <= 0) return release()
    show(stretch(push))
    window.clearTimeout(timer)
    timer = window.setTimeout(release, LET_GO)
  }
  addEventListener('wheel', wheel, { passive: true, capture: true })
  return () => (removeEventListener('wheel', wheel, { capture: true }), window.clearTimeout(timer), release())
}
