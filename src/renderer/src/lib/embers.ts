import { still } from './motion'

/** The sparks' four colours, coal to near white: a fire's, the same on every theme. */
const FIRE = ['#ff3b2f', '#e5231b', '#ff6a4a', '#ffb39e']
/** The room round the button they fly in, and the most there are at once. */
const ROOM = 44
const MOST = 220
type Ember = { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; ink: string }
const between = (a: number, b: number): number => a + Math.random() * (b - a)

/**
 * Sparks off the front edge of a held button's red as it burns across (hold-button.tsx; the owner, 23 Dec: "deeper red,
 * with particles"). `share` says how far across it is. `burst` when it goes through, `out` when it is let go: those in
 * the air live out their half second, and the canvas goes with the last. None with Motion off or Reduce motion.
 */
export function embers(button: HTMLElement, share: () => number): { out: () => void; burst: () => void } | null {
  const canvas = document.createElement('canvas')
  const g = still() ? null : canvas.getContext('2d')
  if (!g) return null
  let box = button.getBoundingClientRect()
  const wide = box.width + ROOM * 2
  const tall = box.height + ROOM * 2
  const dots = Math.min(2, window.devicePixelRatio || 1)
  canvas.width = wide * dots
  canvas.height = tall * dots
  canvas.setAttribute('aria-hidden', 'true')
  canvas.dataset.embers = ''
  canvas.style.cssText = `position:fixed;z-index:100;pointer-events:none;width:${wide}px;height:${tall}px`
  document.body.append(canvas)

  const all: Ember[] = []
  const born = (x: number, y: number, vx: number, vy: number): void => {
    if (all.length < MOST) all.push({ x, y, vx, vy, age: 0, life: between(0.3, 1), size: Math.random() ** 2 * 1.25 + 0.35, ink: FIRE[Math.floor(Math.random() * FIRE.length)] })
  }
  let burning = true
  let owed = 0
  let last = 0
  const draw = (now: number): void => {
    const dt = Math.min(0.04, last ? (now - last) / 1000 : 0.016)
    last = now
    // Kept over its button while the page or the panel moves; gone (its row deleted), they stay where it was.
    if (button.isConnected) box = button.getBoundingClientRect()
    canvas.style.left = `${box.left - ROOM}px`
    canvas.style.top = `${box.top - ROOM}px`
    g.setTransform(dots, 0, 0, dots, 0, 0)
    g.clearRect(0, 0, wide, tall)
    if (burning) {
      const x = ROOM + box.width * share()
      const hot = g.createLinearGradient(x - 9, 0, x + 1, 0)
      hot.addColorStop(0, '#ff3b2f00')
      hot.addColorStop(0.8, '#ff4a36aa')
      hot.addColorStop(1, '#ffd2c4')
      g.globalAlpha = 0.9
      g.fillStyle = hot
      g.fillRect(x - 9, ROOM + 1, 9.5, box.height - 2)
      // Most leave by the top and the foot, so the words stay clear of them.
      for (owed += dt * 210; owed >= 1; owed--) {
        const up = Math.random() < 0.68
        born(x + between(-1, 1), ROOM + (up ? between(-1, box.height * 0.35) : between(box.height * 0.6, box.height + 1)), between(4, 58), up ? between(-78, -16) : between(6, 44))
      }
    }
    for (const one of [...all]) {
      one.age += dt
      const left = 1 - one.age / one.life
      if (left <= 0) {
        all.splice(all.indexOf(one), 1)
        continue
      }
      const slow = Math.exp(-dt * 2.2)
      one.vx = one.vx * slow + between(-60, 60) * dt
      one.vy = one.vy * slow - 34 * dt
      one.x += one.vx * dt
      one.y += one.vy * dt
      const size = one.size * (0.45 + left * 0.55)
      g.fillStyle = one.ink
      // Its glow, then itself.
      for (const [round, seen] of [[size * 2.6, 0.22], [size, 1]]) {
        g.globalAlpha = Math.min(1, left * 1.6) * seen
        g.beginPath()
        g.arc(one.x, one.y, round, 0, Math.PI * 2)
        g.fill()
      }
    }
    if (burning || all.length) requestAnimationFrame(draw)
    else canvas.remove()
  }
  requestAnimationFrame(draw)
  const out = (): void => void (burning = false)
  return {
    out,
    burst: () => {
      out()
      for (let i = 0; i < 150; i++) {
        const way = between(0, Math.PI * 2)
        const speed = between(20, 130)
        born(ROOM + between(0, box.width), ROOM + between(0, box.height), Math.cos(way) * speed, Math.sin(way) * speed - 20)
      }
    }
  }
}
