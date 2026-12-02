import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Minimize2 } from 'lucide-react'

import { chime } from '@/lib/sound'
import { growFrom } from '@/lib/motion'
import { AliveIcon } from '@/components/ui/alive-icon'
import ExpandIcon from '@/components/ui/expand-icon'
import { Tip } from '@/components/haligtree/ui'

/**
 * The one shell a canvas in a note sits in: a drawing (Excalidraw) and a graph (Desmos-style) wear the same frame,
 * the same floating island of tools, the same full screen and the same grip under them (haligtree-editor.scss,
 * "Canvas blocks"). Each block keeps only what is its own inside it.
 */

/**
 * Full screen for a canvas block. The frame is drawn once, into a holder of its own that moves between its place in
 * the note and the body, so growing and shrinking keep the same canvas: it was portalled to the body only while full,
 * a different place to React, which threw the canvas away and made a new one each way (Excalidraw's new one painted
 * its own white paper until its drawing loaded: the white flash, owner 27 Nov). The frame is measured against where
 * it stood and played from there, and plays back the same way. Esc leaves it, unless words are being typed.
 *
 * `settle` runs once it has landed, for a canvas that has to measure itself again.
 */
export function useFullScreen(settle?: (full: boolean, frame: HTMLElement) => void): {
  full: boolean
  toggle: () => void
  box: React.RefObject<HTMLDivElement | null>
  /** The frame where it belongs now: in the note, or over the window. */
  place: (frame: ReactNode) => ReactNode
} {
  const [full, setFull] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  // The holder the frame is drawn into, and its place in the note; no box of its own in either.
  const [holder] = useState(() => Object.assign(document.createElement('div'), { className: 'contents' }))
  const slot = useRef<HTMLSpanElement>(null)
  // Moved before the frame is measured (the effect below) and before the page is painted.
  useLayoutEffect(() => void (full ? document.body : slot.current)?.appendChild(holder), [full, holder])
  useEffect(() => () => holder.remove(), [holder])
  const from = useRef<DOMRect | null>(null)
  const after = useRef(settle)
  useEffect(() => void (after.current = settle))

  const toggle = (): void => {
    from.current = box.current?.getBoundingClientRect() ?? null
    setFull((now) => !now)
  }

  useLayoutEffect(() => {
    const element = box.current
    const start = from.current
    from.current = null
    if (!element || !start) return
    const done = (): void => {
      // A canvas sizes itself from the box it is in; a scaled box measures as the size it is drawn at, so it asks again once the transform is gone.
      window.dispatchEvent(new Event('resize'))
      after.current?.(full, element)
    }
    const played = growFrom(element, start)
    if (!played) return void requestAnimationFrame(done)
    void played.finished.then(done)
  }, [full])

  useEffect(() => {
    if (!full) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      // Typing words (a label, a formula), Esc ends the words first.
      if ((event.target as Element | null)?.closest?.('textarea, input')) return
      // Heard before the canvas, which has the keys while full; said so, or the window takes it too and goes away underneath.
      event.preventDefault()
      event.stopPropagation()
      chime('fold')
      toggle()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [full])

  // On the body while full: inside the editor it would be clipped by the overflow that scrolls the document.
  const place = (frame: ReactNode): ReactNode => (
    <>
      <span ref={slot} className="contents" />
      {createPortal(frame, holder)}
    </>
  )
  return { full, toggle, box, place }
}

/** One button of a canvas block's island: the same size, corner, ink and hover on both blocks. */
export function CanvasButton({ label, tip, onClick, done, pressed, children }: {
  label: string
  /** The tip, when it says more than the label (its key). */
  tip?: ReactNode
  onClick: () => void
  /** The one that commits ("Done drawing"), in the brand's ink. */
  done?: boolean
  pressed?: boolean
  children: ReactNode
}): React.JSX.Element {
  return (
    <Tip label={tip ?? label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        data-active-state={pressed === undefined ? undefined : pressed ? 'on' : 'off'}
        className={`mf-canvas-button${done ? ' is-done' : ''}`}
        // A click here leaves the focus where it was (the canvas, the formula).
        onMouseDown={(event) => event.preventDefault()}
        onClick={onClick}
      >
        {children}
      </button>
    </Tip>
  )
}

/** Full screen and back, the same button in the same place on every canvas block. */
export function FullScreenButton({ full, toggle }: { full: boolean; toggle: () => void }): React.JSX.Element {
  return (
    <CanvasButton
      label={full ? 'Leave full screen' : 'Open in full screen'}
      tip={full ? 'Leave full screen  Esc' : 'Full screen'}
      onClick={() => {
        chime(full ? 'fold' : 'slide')
        toggle()
      }}
    >
      {full ? <Minimize2 /> : <AliveIcon icon={ExpandIcon} size={15} />}
    </CanvasButton>
  )
}

/**
 * Full screen's top strip, the same on a drawing and a graph: 52px, the window's own traffic lights set into its left
 * end (nothing of the canvas sits under them), what it is and which note it is in, then the block's tools and the way
 * back on the right. The strip moves the window, as the app's own toolbar does.
 */
export function CanvasHead({ kind, note, toggle, children }: { kind: string; note?: string; toggle: () => void; children?: ReactNode }): React.JSX.Element {
  return (
    <div className="mf-canvas-head" data-canvas-head="">
      <div className="mf-canvas-head-name">
        <span>{kind}</span>
        {note && <span className="mf-canvas-head-note">{note}</span>}
      </div>
      <div className="mf-canvas-head-tools">
        {children}
        {children && <CanvasRule />}
        <FullScreenButton full toggle={toggle} />
      </div>
    </div>
  )
}

/** The hairline between groups in an island. */
export const CanvasRule = (): React.JSX.Element => <span className="mf-canvas-rule" aria-hidden />

/**
 * The grip under a canvas block: Notion's pill, the height only (the width is the column's). It follows the pointer
 * through `onMove` without a transaction per pixel, and `onDone` writes it once on letting go.
 */
export function CanvasGrip({ height, min, onMove, onDone }: { height: number; min: number; onMove: (height: number) => void; onDone: (height: number) => void }): React.JSX.Element {
  const resize = (event: React.PointerEvent): void => {
    event.preventDefault()
    const from = height
    const start = event.clientY
    const at = (e: PointerEvent): number => Math.max(min, Math.round(from + e.clientY - start))
    // One signal drops both listeners, including the move handler, which otherwise outlives a block deleted mid-drag.
    const done = new AbortController()
    window.addEventListener('pointermove', (e) => onMove(at(e)), { signal: done.signal })
    window.addEventListener('pointerup', (e) => (done.abort(), onDone(at(e))), { signal: done.signal })
  }
  return <div className="mf-canvas-grip" onPointerDown={resize} />
}
