import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

/**
 * The contents as a rail (the one look; the owner, 9 Dec, after uiarc's table of contents:
 * "i think this TOC is gorgeous"): one thin line down the left of the headings that steps in for a deeper one and
 * back out, lit from the top down to where you are reading, a dot on that heading; the headings above it read, the one
 * you are on in full, the rest quiet. A head says how long is left, a foot what you are reading. Drawn inside the
 * outline's own box (table-of-contents.tsx, page-contents.tsx), which keeps its keys, its place and its folding.
 */
export type RailEntry = { level: number; text: string; note?: string }

/** How far in each level steps, and where the line runs in the first. */
const STEP = 10
const START = 5

const watchToc = (changed: () => void): (() => void) => {
  const watch = new MutationObserver(changed)
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-toc', 'data-toc-open'] })
  return () => watch.disconnect()
}
/** The contents are always the rail, the one look since "Contents style" left Settings (cut list #54). */
export const useRailOn = (): boolean => true
/** Whether the rail beside a note stands open where there is room ("Keep contents open" in a note's "…" › Look). */
export const useRailStays = (): boolean => useSyncExternalStore(watchToc, () => document.documentElement.dataset.tocOpen !== 'hover')

/** Set on the box a drawn rail stands for: that box draws no scroll bar of its own (main.css). */
const SHOWN_BY_RAIL = 'data-place-shown'

export function TocRail({ entries, active, keyed, activeRef, onGo, rowId, head, foot, spread, scroller }: {
  entries: RailEntry[]
  /** The one you are on (reading, or chosen); -1 before the first. */
  active: number
  keyed: number | null
  activeRef: React.RefObject<HTMLButtonElement | null>
  /** Left out for a picture of it (Settings' sample): its rows are then words, not buttons. */
  onGo?: (index: number) => void
  rowId: (index: number) => string
  head?: React.ReactNode
  /** Null: a foot with nothing to say yet, its room kept and its words faded out. */
  foot?: React.ReactNode
  /** Whether the rail stands open or folded to its line: the line is drawn again at once when it changes, never a frame after. */
  spread?: boolean
  /**
   * The box whose place this rail shows (the note's or the page's scroller; null for a picture of it). While the rail
   * is drawn it is that box's one sign of where you are, so the box draws no scroll bar beside it: a bar there made the
   * rail, its line and the bar's thumb read as three scrollers (the owner, 12 Dec). The wheel, the keys and a click on
   * a heading still move it.
   */
  scroller: HTMLElement | null
}): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const measure = useRef<SVGPathElement>(null)
  const [drawn, setDrawn] = useState<{ path: string; lit: number; dot: [number, number] | null; height: number; jump: boolean }>({ path: '', lit: 0, dot: null, height: 0, jump: true })
  const top = Math.min(...entries.map((one) => one.level))
  const depth = (one: RailEntry): number => Math.min(2, one.level - top)
  const lit = keyed ?? active
  const Row = (onGo ? 'button' : 'span') as 'button'

  // Marked from the frame the rail has its box, and unmarked as the rail goes (fewer than two headings, contents off,
  // the "Lines" style, no room), when the bar is back.
  useLayoutEffect(() => {
    if (!scroller) return
    // The note's pane too, when it is what scrolls the words (a narrow window): named here, never found by a :has() on
    // the pane, which had it look through the whole note on every change in it (19 Dec trace of a note opening).
    const pane = scroller.parentElement?.closest('.note-pane')
    scroller.setAttribute(SHOWN_BY_RAIL, '')
    pane?.setAttribute('data-place-pane', '')
    return () => (scroller.removeAttribute(SHOWN_BY_RAIL), pane?.removeAttribute('data-place-pane'))
  }, [scroller])

  // The line, drawn from where each row stands: down each row at its level's place, across to the next level between
  // rows. Read again whenever the rows change size (folded to rules, opened to words, a long one wrapping).
  useLayoutEffect(() => {
    const rows = box.current ? [...box.current.querySelectorAll<HTMLElement>('[data-rail-row]')] : []
    const read = (): void => {
      if (!rows.length) return
      // The line's steps grow with the app's size, as the rows do (sized in rem; 17 px at 100%).
      const scale = (parseFloat(getComputedStyle(document.documentElement).fontSize) || 17) / 17
      const step = STEP * scale
      const points = rows.map((row, n) => {
        const x = START * scale + depth(entries[n]) * step
        return { x, top: row.offsetTop + 7, bottom: row.offsetTop + row.offsetHeight - 7, middle: row.offsetTop + row.offsetHeight / 2 }
      })
      // Each turn between levels is a soft S (two quarter curves), as the reference draws it, never a sharp corner (the
      // owner, 9 Dec: "your line is a little too sharp, the reference has softer corners").
      const trace = (upTo: number, end?: number): string => points.slice(0, upTo + 1).map((one, n) => {
        const to = n === upTo && end !== undefined ? end : one.bottom
        if (!n) return `M${one.x} ${one.top} L${one.x} ${to}`
        const was = points[n - 1]
        if (was.x === one.x) return `L${one.x} ${to}`
        const half = (one.top - was.bottom) / 2
        return `C${was.x} ${was.bottom + half} ${one.x} ${was.bottom + half} ${one.x} ${one.top} L${one.x} ${to}`
      }).join(' ')
      const path = trace(points.length - 1)
      // How far down the line the light reaches: to the middle of the row you are on.
      let length = 0
      let dot: [number, number] | null = null
      // Above the first heading the dot waits at the top of the line, nothing lit yet (the owner, 9 Dec: "why does it
      // start at [nothing] instead of [the dot]").
      if (lit < 0) dot = [points[0].x, points[0].top]
      if (lit >= 0 && lit < points.length && measure.current) {
        const upTo = trace(lit, points[lit].middle)
        measure.current.setAttribute('d', upTo)
        length = measure.current.getTotalLength()
        dot = [points[lit].x, points[lit].middle]
      }
      const height = rows[rows.length - 1].offsetTop + rows[rows.length - 1].offsetHeight
      // The line's own shape changed (folded to the line alone, opened to its words, a row wrapping): the light and the
      // dot go with it at once. Only a move along the same line glides; gliding across a new shape slid the dot through
      // rows it was never on (the owner, 9 Dec: "feeling janky").
      setDrawn((was) => (was.path === path && was.lit === length && was.height === height && was.dot?.[0] === dot?.[0] && was.dot?.[1] === dot?.[1] ? was : { path, lit: length, dot, height, jump: was.path !== path }))
    }
    // Read in the size watcher's own time, after layout, drawn before the paint (flushSync): a watcher reports once as it
    // is set, so a new note's rows are read in the frame they first stand. Read here as the rail was laid down, it forced a
    // layout of the window in the middle of the note's opening (19 Dec profile, a note opened as another left the Inbox).
    const watch = new ResizeObserver(() => flushSync(read))
    for (const row of rows) watch.observe(row)
    return () => watch.disconnect()
  }, [entries, lit, spread])

  // The foot's last words, kept as it fades out above the first heading; never shown, a line of its height before any.
  const said = useRef<React.ReactNode>(<>Reading <b>{'\u00a0'}</b></>)
  if (foot) said.current = foot
  return (
    <div className="mf-rail-body">
      {head && <div className="mf-rail-head">{head}</div>}
      <div ref={box} className="mf-rail-rows relative">
        <svg aria-hidden className="mf-rail-line pointer-events-none absolute top-0 left-0 overflow-visible" width={START + STEP * 2 + 4} height={drawn.height}>
          <path ref={measure} d="" fill="none" stroke="none" />
          <path d={drawn.path} fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinejoin="round" className="mf-rail-track" />
          <path d={drawn.path} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" className="mf-rail-lit"
            style={{ strokeDasharray: `${drawn.lit} 100000`, ...(drawn.jump ? { transition: 'none' } : {}) }} />
          {drawn.dot && <circle r={2.75} cx={0} cy={0} className="mf-rail-dot" style={{ transform: `translate(${drawn.dot[0]}px, ${drawn.dot[1]}px)`, ...(drawn.jump ? { transition: 'none' } : {}) }} />}
        </svg>
        {entries.map((entry, index) => (
          <Row key={`${entry.level}:${entry.text}:${index}`} id={rowId(index)} type={onGo ? 'button' : undefined} data-rail-row ref={index === lit ? activeRef : undefined}
            tabIndex={-1} className="tiptap-toc-item mf-rail-item" data-level={Math.min(entry.level, 3)}
            data-active={index === active ? 'true' : undefined} data-read={index < active ? '' : undefined} data-keyed={index === keyed ? 'true' : undefined}
            style={{ '--rail-x': `${(depth(entry) * STEP) / 17}rem` } as React.CSSProperties}
            onMouseDown={onGo ? (event: React.MouseEvent) => event.preventDefault() : undefined} onClick={onGo ? () => onGo(index) : undefined}>
            <span className="tiptap-toc-text">
              {entry.text}
              {entry.note && <span className="mf-page-toc-note"> {entry.note}</span>}
            </span>
          </Row>
        ))}
      </div>
      {foot !== undefined && <div className="mf-rail-foot" data-empty={foot === null || undefined}>{foot ?? said.current}</div>}
    </div>
  )
}
