import { useEffect, useRef } from 'react'
import { chime } from '@/lib/sound'
import { still } from '@/lib/motion'
// Both only addresses: the player's code and its WebAssembly are read when a goal is reached, never at start. The
// WebAssembly is the app's own copy, so nothing is asked of the internet.
import wasm from '@lottiefiles/dotlottie-web/dotlottie-player.wasm?url'
import confetti from '@/assets/lottie/confetti.lottie?url'

/**
 * A goal reached: confetti over the whole screen, once, with the cheer of a thing achieved (the owner, 6 Dec: "Confetti - Full
 * Screen.lottie for when a goal is achieved"). Drawn in the glow's see-through window, which takes no clicks
 * (focus-pill.tsx ScreenGlow). It says when it has fallen (`onOver`) and is gone. With Reduce motion, a still flourish
 * along the top of the screen fades in and out instead.
 */
export function Confetti({ onOver }: { onOver: () => void }): React.JSX.Element {
  const canvas = useRef<HTMLCanvasElement>(null)
  const calm = still()
  useEffect(() => {
    chime('cheer')
    if (calm) return
    let player: { destroy: () => void } | null = null
    let gone = false
    void import('@lottiefiles/dotlottie-web').then(({ DotLottie }) => {
      if (gone || !canvas.current) return
      DotLottie.setWasmUrl(wasm)
      const one = new DotLottie({ canvas: canvas.current, src: confetti, autoplay: true, loop: false, layout: { fit: 'cover', align: [0.5, 0.5] } })
      player = one
      one.addEventListener('complete', () => onOver())
      // Never left over the screen: a file that cannot be read ends it as if it had played.
      one.addEventListener('loadError', () => onOver())
    }, () => onOver())
    return () => {
      gone = true
      player?.destroy()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (calm) {
    // A dozen still pieces along the top edge, in the app's own inks: there, then gone, nothing falling.
    const pieces = Array.from({ length: 14 }, (_, n) => ({ x: 4 + n * 7 + (n % 3) * 1.5, y: 3 + ((n * 37) % 11), turn: (n * 47) % 90 - 45, ink: INKS[n % INKS.length] }))
    return (
      <svg aria-hidden data-confetti="still" className="pointer-events-none fixed inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none"
        style={{ animation: 'mf-fade 0.35s ease-out, mf-plain-out 0.6s ease-in 1.1s forwards' }} onAnimationEnd={(event) => event.animationName === 'mf-plain-out' && onOver()}>
        {pieces.map((one, n) => <rect key={n} x={one.x} y={one.y} width="1.1" height="0.5" rx="0.1" fill={one.ink} transform={`rotate(${one.turn} ${one.x} ${one.y})`} />)}
      </svg>
    )
  }
  return <canvas ref={canvas} aria-hidden data-confetti="play" className="pointer-events-none fixed inset-0 size-full" />
}

const INKS = ['var(--tt-color-text-orange)', 'var(--tt-color-text-green)', 'var(--tt-color-text-blue)', 'var(--tt-color-text-purple)', 'var(--tt-color-text-yellow)', 'var(--tt-color-text-red)']
