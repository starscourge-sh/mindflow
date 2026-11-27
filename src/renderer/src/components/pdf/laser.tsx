import { useEffect, useRef } from "react"

/** How long a point of the trail takes to fade, in ms. */
const FADE = 420
/** The pointer's dot and its trail: a warm red, as a presenter's laser. */
const RED = "255, 59, 48"

/**
 * The laser pointer, for showing a book on a shared screen: over the pages, the pointer becomes a bright dot whose
 * trail fades behind it as it moves, so the people watching follow it, as Keynote's does. Only drawn: the pages under
 * it still scroll, and a press still picks words. With Reduce motion the trail is left out, only the dot.
 */
export function Laser({ over }: { over: React.RefObject<HTMLElement | null> }): React.JSX.Element {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = over.current
    const paper = canvas.current
    const ink = paper?.getContext("2d")
    if (!el || !paper || !ink) return
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "off"
    let trail: { x: number; y: number; at: number }[] = []
    let frame = 0
    const fit = (): void => {
      const box = paper.getBoundingClientRect()
      const density = window.devicePixelRatio || 1
      paper.width = Math.round(box.width * density)
      paper.height = Math.round(box.height * density)
      ink.setTransform(density, 0, 0, density, 0, 0)
    }
    fit()
    const size = new ResizeObserver(fit)
    size.observe(paper)
    const draw = (): void => {
      frame = 0
      const now = performance.now()
      // The trail fades; the newest point stays, so the dot rests where the pointer does.
      trail = trail.filter((one, at) => at === trail.length - 1 || now - one.at < FADE)
      ink.clearRect(0, 0, paper.width, paper.height)
      ink.lineCap = "round"
      ink.lineJoin = "round"
      for (let i = 1; i < trail.length; i++) {
        const life = 1 - (now - trail[i].at) / FADE
        ink.strokeStyle = `rgba(${RED}, ${0.55 * life})`
        ink.lineWidth = 2 + 4 * life
        ink.beginPath()
        ink.moveTo(trail[i - 1].x, trail[i - 1].y)
        ink.lineTo(trail[i].x, trail[i].y)
        ink.stroke()
      }
      const head = trail.at(-1)
      if (head) {
        const glow = ink.createRadialGradient(head.x, head.y, 0, head.x, head.y, 14)
        glow.addColorStop(0, `rgba(${RED}, 0.5)`)
        glow.addColorStop(1, `rgba(${RED}, 0)`)
        ink.fillStyle = glow
        ink.beginPath()
        ink.arc(head.x, head.y, 14, 0, Math.PI * 2)
        ink.fill()
        ink.fillStyle = `rgb(${RED})`
        ink.beginPath()
        ink.arc(head.x, head.y, 4.5, 0, Math.PI * 2)
        ink.fill()
      }
      // Kept going while any of the trail is still fading; the dot itself stays where the pointer rests.
      if (trail.length > 1) frame = requestAnimationFrame(draw)
    }
    const move = (event: PointerEvent): void => {
      const box = paper.getBoundingClientRect()
      const point = { x: event.clientX - box.left, y: event.clientY - box.top, at: performance.now() }
      trail = calm ? [point] : [...trail, point]
      frame ||= requestAnimationFrame(draw)
    }
    // Off the pages, no dot left behind.
    const leave = (): void => {
      trail = []
      frame ||= requestAnimationFrame(draw)
    }
    el.addEventListener("pointermove", move, { passive: true })
    el.addEventListener("pointerleave", leave)
    return () => {
      size.disconnect()
      cancelAnimationFrame(frame)
      el.removeEventListener("pointermove", move)
      el.removeEventListener("pointerleave", leave)
    }
  }, [over])
  return <canvas ref={canvas} data-pdf-laser aria-hidden className="pdf-laser" />
}
