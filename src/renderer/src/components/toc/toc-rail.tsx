import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'

/**
 * The contents as a rail (Settings › Contents style, the default; the owner, 9 Dec, after uiarc's table of contents:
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
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-toc'] })
  return () => watch.disconnect()
}
/** Which contents style is on: the rail unless "Lines" was picked (lib/haligtree.ts sets data-toc from Settings). */
export const useRailOn = (): boolean => useSyncExternalStore(watchToc, () => document.documentElement.dataset.toc !== 'lines')

export function TocRail({ entries, active, keyed, activeRef, onGo, rowId, head, foot }: {
  entries: RailEntry[]
  /** The one you are on (reading, or chosen); -1 before the first. */
  active: number
  keyed: number | null
  activeRef: React.RefObject<HTMLButtonElement | null>
  /** Left out for a picture of it (Settings' sample): its rows are then words, not buttons. */
  onGo?: (index: number) => void
  rowId: (index: number) => string
  head?: React.ReactNode
  foot?: React.ReactNode
}): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const measure = useRef<SVGPathElement>(null)
  const [drawn, setDrawn] = useState<{ path: string; lit: number; dot: [number, number] | null; height: number }>({ path: '', lit: 0, dot: null, height: 0 })
  const top = Math.min(...entries.map((one) => one.level))
  const depth = (one: RailEntry): number => Math.min(2, one.level - top)
  const lit = keyed ?? active
  const Row = (onGo ? 'button' : 'span') as 'button'

  // The line, drawn from where each row stands: down each row at its level's place, across to the next level between
  // rows. Read again whenever the rows change size (folded to rules, opened to words, a long one wrapping).
  useLayoutEffect(() => {
    const rows = box.current ? [...box.current.querySelectorAll<HTMLElement>('[data-rail-row]')] : []
    const read = (): void => {
      if (!rows.length) return
      // Folded to the line alone its rows are short, and full steps drew a zigzag: there each level steps in a little.
      const step = rows[0].offsetHeight < 20 ? 3 : STEP
      const points = rows.map((row, n) => {
        const x = START + depth(entries[n]) * step
        return { x, top: row.offsetTop + 4, bottom: row.offsetTop + row.offsetHeight - 4, middle: row.offsetTop + row.offsetHeight / 2 }
      })
      const path = points.map((one, n) => `${n ? 'L' : 'M'}${one.x} ${one.top} L${one.x} ${one.bottom}`).join(' ')
      // How far down the line the light reaches: to the middle of the row you are on.
      let length = 0
      let dot: [number, number] | null = null
      // Above the first heading the dot waits at the top of the line, nothing lit yet (the owner, 9 Dec: "why does it
      // start at [nothing] instead of [the dot]").
      if (lit < 0) dot = [points[0].x, points[0].top]
      if (lit >= 0 && lit < points.length && measure.current) {
        const upTo = points.slice(0, lit + 1).map((one, n) => `${n ? 'L' : 'M'}${one.x} ${one.top} L${one.x} ${n === lit ? one.middle : one.bottom}`).join(' ')
        measure.current.setAttribute('d', upTo)
        length = measure.current.getTotalLength()
        dot = [points[lit].x, points[lit].middle]
      }
      const height = rows[rows.length - 1].offsetTop + rows[rows.length - 1].offsetHeight
      setDrawn((was) => (was.path === path && was.lit === length && was.height === height && was.dot?.[0] === dot?.[0] && was.dot?.[1] === dot?.[1] ? was : { path, lit: length, dot, height }))
    }
    read()
    const watch = new ResizeObserver(read)
    for (const row of rows) watch.observe(row)
    return () => watch.disconnect()
  }, [entries, lit])

  return (
    <div className="mf-rail-body">
      {head && <div className="mf-rail-head">{head}</div>}
      <div ref={box} className="mf-rail-rows relative">
        <svg aria-hidden className="mf-rail-line pointer-events-none absolute top-0 left-0 overflow-visible" width={START + STEP * 2 + 4} height={drawn.height}>
          <path ref={measure} d="" fill="none" stroke="none" />
          <path d={drawn.path} fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinejoin="round" className="mf-rail-track" />
          <path d={drawn.path} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" className="mf-rail-lit"
            style={{ strokeDasharray: `${drawn.lit} 100000` }} />
          {drawn.dot && <circle r={2.75} cx={0} cy={0} className="mf-rail-dot" style={{ transform: `translate(${drawn.dot[0]}px, ${drawn.dot[1]}px)` }} />}
        </svg>
        {entries.map((entry, index) => (
          <Row key={`${entry.level}:${entry.text}:${index}`} id={rowId(index)} type={onGo ? 'button' : undefined} data-rail-row ref={index === lit ? activeRef : undefined}
            tabIndex={-1} className="tiptap-toc-item mf-rail-item" data-level={Math.min(entry.level, 3)}
            data-active={index === active ? 'true' : undefined} data-read={index < active ? '' : undefined} data-keyed={index === keyed ? 'true' : undefined}
            style={{ '--rail-x': `${depth(entry) * STEP}px` } as React.CSSProperties}
            title={entry.note ? `${entry.text}, ${entry.note}` : entry.text}
            onMouseDown={onGo ? (event: React.MouseEvent) => event.preventDefault() : undefined} onClick={onGo ? () => onGo(index) : undefined}>
            <span className="tiptap-toc-text">
              {entry.text}
              {entry.note && <span className="mf-page-toc-note"> {entry.note}</span>}
            </span>
          </Row>
        ))}
      </div>
      {foot && <div className="mf-rail-foot">{foot}</div>}
    </div>
  )
}
