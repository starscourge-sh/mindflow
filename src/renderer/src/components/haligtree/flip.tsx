import { useEffect, useLayoutEffect, useRef } from 'react'
import { animate, motion, useMotionValue, type AnimationPlaybackControls } from 'motion/react'
import { byKeys, spring, still } from '@/lib/motion'

// Which face a turn shows: an odd half turn is the back.
const backOf = (deg: number): boolean => Math.abs(Math.round(deg / 180)) % 2 === 1
const snap = (deg: number): number => Math.round(deg / 180) * 180

/**
 * A card with the question on its face and the answer on its back. Space or
 * a click turns it over; so does a quick drag sideways, which carries its
 * speed into the settle, the way a card flicked over keeps going. Short, so
 * it never holds up a grade: the next card does not wait for it to land.
 * With Motion off or Reduce motion it does not turn, one face simply gives
 * way to the other. Given `onLater`, a flick down puts it off ("Not today"):
 * the card follows the hand down and goes under the pile; it never grades.
 */
export function Flip({ over, onTurn, onLater, front, back }: { over: boolean; onTurn: (over: boolean) => void; /** A flick down: put off until tomorrow. */ onLater?: () => void; front: React.ReactNode; back: React.ReactNode }): React.JSX.Element {
  const turn = useMotionValue(over ? 180 : 0)
  const drop = useMotionValue(0)
  // Where the turn is headed, which is not where it is while it is moving.
  const aim = useRef(over ? 180 : 0)
  const spin = useRef<AnimationPlaybackControls | null>(null)
  const grip = useRef<{ x: number; y: number; base: number; moved: boolean; down: boolean; width: number; trail: { t: number; deg: number }[] } | null>(null)
  const flat = still()
  // The card is the size of the side that is up: at rest the side turned down is not laid out (main.css, [data-flip]),
  // so an answer turned back to its question leaves no empty card under it (the user, 13 Nov: "spot the problem after
  // closing a card"). While it turns both sides are, each cut to the card's height at that point of the turn: the one
  // side's own height eased into the other's by the turn itself, so a drag held half way holds the height half way.
  const box = useRef<HTMLDivElement>(null)
  const sizes = useRef<{ front: number; back: number } | null>(null)
  const sizeAt = (deg: number): void => {
    const own = sizes.current
    if (own) box.current?.style.setProperty('--flip-h', `${own.front + (own.back - own.front) * ((1 - Math.cos((deg * Math.PI) / 180)) / 2)}px`)
  }
  useEffect(() => turn.on('change', sizeAt), [turn])
  // A turn begins: both sides laid out at their own heights, read once, then each held to the card's.
  const begin = (): void => {
    const el = box.current
    if (flat || !el || sizes.current) return
    el.dataset.turning = ''
    const [front, back] = [...el.querySelectorAll<HTMLElement>(':scope > * > [data-flip-side]')].map((side) => side.offsetHeight)
    sizes.current = { front, back }
    sizeAt(turn.get())
    el.dataset.sized = ''
  }
  // Landed: the side turned down leaves the layout, and the card is its side's own size again.
  const land = (): void => {
    const el = box.current
    sizes.current = null
    if (!el) return
    delete el.dataset.turning
    delete el.dataset.sized
    el.style.removeProperty('--flip-h')
  }
  const settle = (to: number, _velocity = 0, keyed = false): void => {
    aim.current = to
    spin.current?.stop()
    begin()
    // Turned by Space, every card of a sitting, it turns over quickly and flat; by the hand it carries its swing.
    const going = animate(turn, to, flat ? { duration: 0 } : keyed ? spring.moderate : { duration: 0.35, ease: [0.42, 0, 0.58, 1] as const })
    spin.current = going
    void going.then(() => { if (spin.current === going && !grip.current?.moved) land() })
  }
  // Turned from outside (Space, the button): on over the way it was going. Before the page is drawn, so the side
  // that was up is never hidden for a frame before the turn has laid both out.
  useLayoutEffect(() => {
    if (backOf(aim.current) !== over) settle(aim.current + 180, 0, byKeys())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over])
  // What a press on the card leaves alone: the question being edited, a link,
  // a button, words being picked out to copy.
  const own = (target: EventTarget): boolean => !!(target as HTMLElement).closest('a, button, input, textarea, [contenteditable="true"]')
  const face = (shown: boolean): React.HTMLAttributes<HTMLDivElement> & { 'data-flip-side': string } => ({
    'aria-hidden': !shown,
    inert: !shown,
    'data-flip-side': '',
    className: `[grid-area:1/1] self-start ${flat ? 'transition-opacity duration-150 starting:opacity-0' : '[backface-visibility:hidden]'} ${flat && !shown ? 'opacity-0' : ''}`
  })
  return (
    <div
      ref={box}
      data-flip
      className="grid cursor-pointer grid-cols-[minmax(0,1fr)] [perspective:1400px]"
      onPointerDown={(event) => {
        if (event.button !== 0 || own(event.target)) return
        grip.current = { x: event.clientX, y: event.clientY, base: aim.current, moved: false, down: false, width: event.currentTarget.offsetWidth, trail: [] }
        // A quick flick can be off the card before its first move is seen (a press near its edge):
        // once the pointer has gone 6px and left it, the card takes it back, so the rest of the move is the card's.
        const card = event.currentTarget
        const keep = (moving: PointerEvent): void => {
          const held = grip.current
          if (!held || held.moved) return stop()
          if (Math.hypot(moving.clientX - held.x, moving.clientY - held.y) < 6 || card.contains(moving.target as Node)) return
          card.setPointerCapture(moving.pointerId)
          stop()
        }
        const stop = (): void => (removeEventListener('pointermove', keep, true), removeEventListener('pointerup', stop, true), removeEventListener('pointercancel', stop, true))
        addEventListener('pointermove', keep, true)
        addEventListener('pointerup', stop, true)
        addEventListener('pointercancel', stop, true)
      }}
      onPointerMove={(event) => {
        const held = grip.current
        if (!held || flat) return
        const dx = event.clientX - held.x
        const dy = event.clientY - held.y
        if (!held.moved) {
          if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
          // Mostly down, with somewhere to put it off: the card goes with the hand down, it does not turn.
          if (onLater && dy > 0 && dy > Math.abs(dx)) {
            held.moved = true
            held.down = true
            event.currentTarget.setPointerCapture(event.pointerId)
            getSelection()?.removeAllRanges()
          } else if (Math.abs(dx) < 6) return
        }
        if (held.down) {
          // Followed one to one going down; pulled up, it barely gives.
          drop.set(dy > 0 ? dy : dy * 0.15)
          held.trail = [...held.trail.filter((one) => event.timeStamp - one.t < 90), { t: event.timeStamp, deg: dy }]
          return
        }
        if (!held.moved) {
          // A drag, not a selection: the card has the pointer from here.
          held.moved = true
          // Caught mid-turn, it carries on from where your finger found it.
          spin.current?.stop()
          begin()
          held.base = turn.get()
          held.x = event.clientX
          event.currentTarget.setPointerCapture(event.pointerId)
          getSelection()?.removeAllRanges()
        }
        const deg = held.base + ((event.clientX - held.x) / held.width) * 180
        turn.set(deg)
        held.trail = [...held.trail.filter((one) => event.timeStamp - one.t < 90), { t: event.timeStamp, deg }]
      }}
      onPointerUp={(event) => {
        const held = grip.current
        grip.current = null
        if (!held) return
        if (!held.moved) {
          // A click, unless it picked out words to copy.
          if (getSelection()?.isCollapsed !== false) onTurn(!over)
          return
        }
        const [first, last] = [held.trail[0], held.trail[held.trail.length - 1]]
        // Held still before letting go, it is not a flick.
        const velocity = first && last && last.t > first.t && event.timeStamp - last.t < 60 ? ((last.deg - first.deg) / (last.t - first.t)) * 1000 : 0
        if (held.down) {
          // Far enough, or let go moving down quickly: put off. Otherwise it springs back up.
          if (drop.get() > 90 || velocity > 500) return onLater?.()
          animate(drop, 0, { duration: 0.35, ease: [0.42, 0, 0.58, 1] as const })
          return
        }
        const here = turn.get()
        // A flick goes over even when let go short of half way.
        const to = Math.min(snap(here) + 180, Math.max(snap(here) - 180, snap(here + velocity * 0.16)))
        settle(to, velocity)
        if (backOf(to) !== over) onTurn(backOf(to))
      }}
      onPointerCancel={() => {
        if (grip.current?.down) animate(drop, 0, { duration: 0.15, ease: [0.42, 0, 0.58, 1] as const })
        else if (grip.current?.moved) settle(snap(grip.current.base))
        grip.current = null
      }}
    >
      <motion.div className="grid min-w-0 grid-cols-[minmax(0,1fr)] [transform-style:preserve-3d] [grid-area:1/1]" style={flat ? undefined : { rotateY: turn, y: drop }}>
        <div {...face(!over)}>{front}</div>
        <div {...face(over)} style={flat ? undefined : { transform: 'rotateY(180deg)' }}>{back}</div>
      </motion.div>
    </div>
  )
}
