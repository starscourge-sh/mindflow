import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { animate } from 'motion/react'

import { useBeforePaint } from '@/lib/before-paint'
import { faceOf } from '@/lib/face-of'
import { watchInView } from '@/lib/in-view'
import { EASE, still } from '@/lib/motion'
import { against, percent, shares } from '@/lib/report-words'
import { chime } from '@/lib/sound'
import { num } from '../../../../main/dates'
import { SIZE, wedge } from './kept-ring'
import { Fades } from './ui'

/**
 * The digest's charts (digest-page.tsx). Each draws numbers that already stand in the rows beside it, under the same names,
 * and counts nothing itself. Their colours are the worn theme's, one accent, or none, as the page's “Graph colours” says:
 * `.k` in digest-page.css, `--hue` a thing's own colour and `--shade` its strength in ink.
 */

const TAU = Math.PI * 2
const two = (n: number): string => (Math.round(n * 100) / 100).toString()
const sum = (list: number[]): number => list.reduce((all, n) => all + n, 0)
const own = (hue: number, shade: number): CSSProperties => ({ '--hue': `var(--h${hue})`, '--shade': `${shade}%` }) as CSSProperties

/** True once a third of it has been in view; from the start with Motion off. */
function useMet(ref: RefObject<HTMLElement | null>): boolean {
  const [met, setMet] = useState(still)
  useEffect(() => (met ? undefined : watchInView(ref.current!, (seen) => seen && setMet(true), { part: 0.3 })), [met, ref])
  return met
}
/** Numbers that glide from where they stand to `goal`, each step painted straight onto the picture; at once with Motion off. */
function useGlide(goal: number[], paint: (at: number[]) => void, duration = 0.6): void {
  const at = useRef<number[]>([])
  const draw = useRef(paint)
  draw.current = paint
  useLayoutEffect(() => {
    const from = goal.map((_, i) => at.current[i] ?? 0)
    const step = (k: number): void => draw.current((at.current = goal.map((to, i) => from[i] + (to - from[i]) * k)))
    step(still() ? 1 : 0)
    if (still()) return
    const run = animate(0, 1, { duration, ease: EASE, onUpdate: step })
    return () => run.stop()
  }, [goal.join(' '), duration]) // eslint-disable-line react-hooks/exhaustive-deps
}

export type Part = { id: string; name: string; count: number; icon?: ReactNode; hue?: number; shade: number }
/**
 * Parts of one whole. A press on a row leaves its part out and the others share the ring; a press on the ring pulls one
 * out. The way it is pressed is after Arc UI's donut chart (MIT, Copyright (c) 2026 Elia Kuratli).
 */
export function Donut({ total, parts, side = false }: { /** What they are, all together: "new notes". */ total: string; parts: Part[]; side?: boolean }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const met = useMet(box)
  const [out, setOut] = useState<string[]>([])
  const [pinned, setPinned] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const paths = useRef<(SVGPathElement | null)[]>([])
  const live = parts.map((one) => (out.includes(one.id) ? 0 : one.count))
  const all = sum(live)
  const said = shares(live)
  const lead = parts.reduce((most, one) => (one.count > most.count ? one : most)).id
  const lit = [over, pinned].map((id) => parts.findIndex((one) => one.id === id && !out.includes(one.id))).find((i) => i >= 0) ?? -1
  const goal = useMemo(() => {
    let at = 0
    return met ? live.flatMap((n) => [at / (all || 1), (at += n) / (all || 1)]) : parts.flatMap(() => [0, 0])
  }, [met, out, parts]) // eslint-disable-line react-hooks/exhaustive-deps
  useGlide([...goal, ...parts.map((one) => (one.id === pinned && !out.includes(one.id) ? 1 : 0))], (now) => parts.forEach((_, i) => {
    const [a, b, lift] = [now[i * 2], now[i * 2 + 1], now[parts.length * 2 + i]]
    const mid = ((a + b) / 2) * TAU - Math.PI / 2
    paths.current[i]?.setAttribute('d', b - a > 1e-4 ? wedge({ a, b })! : '')
    paths.current[i]?.setAttribute('transform', `translate(${two(SIZE / 2 + Math.cos(mid) * lift * 5)} ${two(SIZE / 2 + Math.sin(mid) * lift * 5)})`)
  }), 0.45)
  const leave = (id: string): void => {
    if (!out.includes(id) && out.length > parts.length - 2) return chime('nope')
    chime('tap')
    setOut((was) => (was.includes(id) ? was.filter((one) => one !== id) : [...was, id]))
  }
  return (
    <div ref={box} data-chart="donut" className={`mf-dg-chart ${side ? 'mf-dg-side' : 'mf-dg-stack'}`}>
      <div className="mf-dg-ring">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
          {parts.map((one, i) => <path key={one.id} ref={(el) => void (paths.current[i] = el)} className="k" data-lead={one.id === lead || undefined} data-dim={(lit >= 0 && lit !== i) || undefined} style={own(one.hue ?? i + 1, one.shade)}
            onPointerEnter={() => setOver(one.id)} onPointerLeave={() => setOver(null)} onClick={() => setPinned((was) => (was === one.id ? null : one.id))} />)}
        </svg>
        <div className="mf-dg-mid" aria-hidden="true">
          <b><Fades>{num(lit < 0 ? all : parts[lit].count)}</Fades></b>
          <small><Fades>{lit < 0 ? total : `${parts[lit].name}, ${said[lit]}`}</Fades></small>
        </div>
      </div>
      <div className="mf-dg-legend" onPointerLeave={() => setOver(null)}>
        {parts.map((one, i) => (
          <button key={one.id} type="button" aria-pressed={!out.includes(one.id)} data-lit={lit === i || undefined} onClick={() => leave(one.id)}
            onPointerEnter={() => setOver(one.id)} onFocus={(event) => event.currentTarget.matches(':focus-visible') && setOver(one.id)} onBlur={() => setOver(null)}>
            <i className="k" data-lead={one.id === lead || undefined} style={own(one.hue ?? i + 1, one.shade)} />{one.icon}
            <span>{one.name}</span><em>{num(one.count)}</em><u><Fades>{out.includes(one.id) ? '' : said[i]}</Fades></u>
          </button>
        ))}
      </div>
    </div>
  )
}

export type Lap = { name: string; /** In the middle: "3× as many words". */ unit: string; now: number; was: number; then: string }
const LAPS = [{ from: 91, to: 104, marks: 60, shade: 100 }, { from: 71.4, to: 84.4, marks: 48, shade: 62 }, { from: 51.8, to: 64.8, marks: 36, shade: 36 }]
const tick = (at: number, from: number, to: number): string => {
  const [s, c] = [Math.sin(at * TAU), Math.cos(at * TAU)]
  return `M${two(104 + from * s)} ${two(104 - from * c)}L${two(104 + to * s)} ${two(104 - to * c)}`
}
const round = (r: number, share: number): string => {
  const s = Math.min(0.9999, share)
  return s <= 0.0005 ? '' : `M104 ${104 - r}A${r} ${r} 0 ${s > 0.5 ? 1 : 0} 1 ${two(104 + r * Math.sin(s * TAU))} ${two(104 - r * Math.cos(s * TAU))}`
}
/** Three rings of marks, evenly spaced from ring to ring. Once round is as much as the span before; past that a thin line starts a second lap. A long mark rides at the front of each. */
export function Laps({ rows }: { rows: Lap[] }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const met = useMet(box)
  const [lit, setLit] = useState(-1)
  const groups = useRef<(SVGGElement | null)[]>([])
  useGlide(rows.map((one) => (met ? Math.min(2, one.now / one.was) : 0)), (now) => now.forEach((x, i) => {
    const group = groups.current[i]
    if (!group) return
    const at = x > 1 ? x - 1 : x
    const { from, to, marks } = LAPS[i]
    group.querySelectorAll('[data-mark]').forEach((mark, n) => mark.toggleAttribute('data-on', n / marks <= x))
    group.querySelector('[data-lap]')!.setAttribute('d', x > 1 ? round(from - 3, at) : '')
    for (const one of group.querySelectorAll('[data-head]')) one.setAttribute('d', tick(at, from - 1.2, to + 1.6))
  }), 0.8)
  // The biggest change, said in the middle at rest, and the one in the accent when only one thing is coloured.
  const far = (one: Lap): number => Math.abs(Math.log(one.now / one.was))
  const most = rows.reduce((top, one) => (far(one) > far(top) ? one : top))
  const [much, way] = against(most.now, most.was).split(' ')
  const [big, small] = lit >= 0 ? [num(rows[lit].now), rows[lit].name.toLowerCase()]
    : way === 'same' ? ['Same', 'as before'] : way === 'times' ? [<>{much}<u>×</u></>, `as many ${most.unit}`] : [<>{much.replace('%', '')}<u>%</u></>, `${way === 'more' ? 'more' : 'fewer'} ${most.unit}`]
  return (
    <div ref={box} data-chart="laps" className="mf-dg-chart mf-dg-side" onPointerLeave={() => setLit(-1)}>
      <div className="mf-dg-ring mf-dg-laps">
        <svg viewBox="0 0 208 208" aria-hidden="true">
          {rows.map((one, i) => (
            <g key={one.name} ref={(el) => void (groups.current[i] = el)} className="k" data-lead={one === most || undefined} data-dim={(lit >= 0 && lit !== i) || undefined} style={own(i + 1, LAPS[i].shade)} onPointerEnter={() => setLit(i)}>
              {Array.from({ length: LAPS[i].marks }, (_, n) => <path key={n} data-mark d={tick(n / LAPS[i].marks, LAPS[i].from, LAPS[i].to)} />)}
              <path data-lap /><path data-head="gap" /><path data-head="line" /><circle cx="104" cy="104" r={(LAPS[i].from + LAPS[i].to) / 2} />
            </g>
          ))}
        </svg>
        <div className="mf-dg-mid" aria-hidden="true"><b><Fades by={`${lit}`}>{big}</Fades></b><small><Fades by={`${lit}`}>{small}</Fades></small></div>
      </div>
      <div className="mf-dg-rows">
        {rows.map((one, i) => (
          <div key={one.name} className="mf-dg-row" data-dim={(lit >= 0 && lit !== i) || undefined} onPointerEnter={() => setLit(i)}>
            <i aria-hidden="true" className="k mf-dg-swatch" data-lead={one === most || undefined} style={own(i + 1, LAPS[i].shade)} />
            <div>{one.name}<p>{num(one.now)}, and {num(one.was)} {one.then}</p></div>
            <div className="mf-dg-value">{against(one.now, one.was)}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

export type Corner = { name: string; full: string; /** What it says of each shape: "3 of 12, or 25%". */ says: string[] }
/** A web: one corner for each thing, further out is more. At rest it reads out the corner that matters; point at another to read that one. */
export function Web({ corners, shapes, most, rest, why, side = false }: { corners: Corner[]; shapes: { name: string; values: number[] }[]; most: number; rest: number; why: string; side?: boolean }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const met = useMet(box)
  const svg = useRef<SVGSVGElement>(null)
  const [lit, setLit] = useState(-1)
  const many = corners.length
  const at = lit < 0 ? rest : lit
  const R = 104
  const cx = R + Math.max(...corners.map((one) => one.name.length)) * 6.9 + 12
  const cy = R + 24
  const spot = (i: number, far: number): [number, number] => [cx + R * far * Math.sin((i / many) * TAU), cy - R * far * Math.cos((i / many) * TAU)]
  const line = (values: number[]): string => `M${values.map((n, i) => spot(i, n).map(two).join(' ')).join('L')}Z`
  // The hand goes the short way round to its next corner.
  const turn = useRef(rest)
  const to = turn.current + ((((at - turn.current) % many) + many * 1.5) % many) - many / 2
  turn.current = Math.round(to)
  const far = useRef<number[]>([])
  const angle = useRef(rest)
  const hand = (): void => {
    const t = angle.current
    svg.current?.querySelector('[data-hand]')?.setAttribute('d', `M${cx} ${cy}L${spot(t, 1).map(two).join(' ')}`)
    shapes.forEach((_, s) => {
      const low = Math.floor(t)
      const [p, q] = [low, low + 1].map((i) => { const k = ((i % many) + many) % many; return spot(k, far.current[s * many + k] ?? 0) })
      const dot = svg.current?.querySelector(`[data-dot="${s}"]`)
      dot?.setAttribute('cx', two(p[0] + (q[0] - p[0]) * (t - low)))
      dot?.setAttribute('cy', two(p[1] + (q[1] - p[1]) * (t - low)))
    })
  }
  useGlide(shapes.flatMap((one) => one.values.map((n) => (met ? n / (most || 1) : 0))), (now) => {
    shapes.forEach((_, s) => svg.current?.querySelector(`[data-shape="${s}"]`)?.setAttribute('d', line(now.slice(s * many, (s + 1) * many))))
    far.current = now
    hand()
  }, 0.55)
  useGlide([turn.current - rest], ([by]) => ((angle.current = rest + by), hand()), 0.3)
  const point = (event: React.PointerEvent): void => {
    const area = svg.current!.getBoundingClientRect()
    const [x, y] = [((event.clientX - area.x) * cx * 2) / area.width - cx, ((event.clientY - area.y) * cy * 2) / area.height - cy]
    setLit(Math.hypot(x, y) > R * 1.3 ? -1 : Math.round((((Math.atan2(x, -y) / TAU + 1) % 1) * many)) % many)
  }
  return (
    <div ref={box} data-chart="web" className={`mf-dg-chart mf-dg-has-web ${side ? 'mf-dg-side' : 'mf-dg-stack'}`}>
      <svg ref={svg} className="mf-dg-web" viewBox={`0 0 ${two(cx * 2)} ${cy * 2}`} style={{ maxWidth: cx * 2 }} role="img" onPointerMove={point} onPointerDown={point} onPointerLeave={() => setLit(-1)}
        aria-label={corners.map((one) => `${one.full}: ${one.says.map((said, s) => (shapes.length > 1 ? `${shapes[s].name} ${said}` : said)).join(', ')}`).join('. ')}>
        {[0.25, 0.5, 0.75, 1].map((share) => <path key={share} data-grid d={line(corners.map(() => share))} />)}
        {corners.map((one, i) => <path key={one.name} data-grid d={`M${cx} ${cy}L${spot(i, 1).map(two).join(' ')}`} />)}
        {shapes.map((_, s) => <path key={s} className="k" data-shape={s} data-lead={s === 0 || undefined} style={own(s + 1, s ? 62 : 100)} />).reverse()}
        <path data-hand />
        {shapes.map((_, s) => <circle key={s} className="k" data-dot={s} data-lead={s === 0 || undefined} style={own(s + 1, s ? 62 : 100)} r={s ? 3.5 : 4} />).reverse()}
        {corners.map((one, i) => {
          const [x, y] = spot(i, 1.11)
          const s = Math.sin((i / many) * TAU)
          return <text key={one.name} x={two(x)} y={two(y)} textAnchor={Math.abs(s) < 0.05 ? 'middle' : s > 0 ? 'start' : 'end'} dominantBaseline="middle" data-on={i === at || undefined}>{one.name}</text>
        })}
      </svg>
      <div className="mf-dg-read">
        <strong><Fades>{corners[at].full}</Fades></strong>
        <p data-shown={at === rest || undefined}>{why}</p>
        {shapes.map((one, s) => (
          <div key={one.name}>
            {shapes.length > 1 && <svg viewBox="0 0 22 10" aria-hidden="true"><path className="k" data-shape={s} data-lead={s === 0 || undefined} style={own(s + 1, s ? 62 : 100)} d="M1 5H21" /></svg>}
            <span>{one.name}</span><b><Fades>{corners[at].says[s]}</Fades></b>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Names that would sit on each other move apart just enough, each group kept round where its lines end. */
function apart(want: number[], gap: number, low: number, high: number): number[] {
  let groups = want.map((y, i) => ({ all: [{ y, i }], top: y })).sort((a, b) => a.top - b.top)
  for (let again = true; again; ) {
    again = false
    const next: typeof groups = []
    for (const group of groups) {
      const was = next.at(-1)
      if (was && was.top + was.all.length * gap > group.top + 0.01) {
        const all = [...was.all, ...group.all]
        next[next.length - 1] = { all, top: sum(all.map((one, k) => one.y - k * gap)) / all.length }
        again = true
      } else next.push(group)
    }
    groups = next.map((group) => ({ ...group, top: Math.min(Math.max(low, high - (group.all.length - 1) * gap), Math.max(low, group.top)) }))
  }
  const out: number[] = []
  for (const group of groups) group.all.forEach((one, k) => (out[one.i] = group.top + k * gap))
  return out
}
export type Leaning = { name: string; was: number; now: number }
/**
 * Before and after: one line for each thing, and the one that changed most stands out (`lead`, or -1). Point at a line, or
 * go through them with the arrow keys. After Arc UI's slope chart (MIT, Copyright (c) 2026 Elia Kuratli).
 */
export function Slope({ items, heads, lead, change }: { items: Leaning[]; heads: [string, string]; lead: number; change: (one: Leaning) => string }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const met = useMet(box)
  // Its own width, and its longest name's, so that no name is cut while there is room for it.
  const [[wide, name], setSize] = useState([0, 0])
  const [on, setOn] = useState(-1)
  // What its card last said, so that it fades out saying it.
  const last = useRef(0)
  if (on >= 0) last.current = on
  useBeforePaint(() => [box.current], () => {
    const pen = document.createElement('canvas').getContext('2d')!
    pen.font = faceOf(box.current!)
    setSize([box.current!.clientWidth, Math.ceil(Math.max(...items.map((one) => pen.measureText(one.name).width)))])
  }, [items.map((one) => one.name).join('\n')])
  const H = Math.max(200, items.length * 44)
  const every = items.flatMap((one) => [one.was, one.now])
  const flat = Math.max(...every) - Math.min(...every) < 1 ? 1 : 0
  const [low, high] = [Math.min(...every) - flat, Math.max(...every) + flat]
  const y = (n: number): number => 14 + (1 - (n - low) / (high - low)) * (H - 28)
  const [A, B] = [items.map((one) => y(one.was)), items.map((one) => y(one.now))]
  const [a, b] = [apart(A, 20, 8, H - 8), apart(B, 20, 8, H - 8)]
  const tight = wide < 440
  const [x0, x1] = [Math.min(wide * 0.46, Math.max(tight ? 138 : 168, name + 64)), wide - (tight ? 46 : 64)]
  const order = [...items.keys()].sort((i, j) => items[j].now - items[i].now)
  const near = (event: React.PointerEvent): number => {
    const area = event.currentTarget.querySelector('svg')!.getBoundingClientRect()
    const [px, py] = [event.clientX - area.x, event.clientY - area.y]
    const t = Math.min(1, Math.max(0, (px - x0) / (x1 - x0)))
    const off = items.map((_, i) => Math.min(Math.abs(A[i] + (B[i] - A[i]) * t - py), px < x0 ? Math.abs(a[i] - py) : px > x1 ? Math.abs(b[i] - py) : 99))
    const best = off.indexOf(Math.min(...off))
    return off[best] <= 22 ? best : -1
  }
  const keys = (event: React.KeyboardEvent): void => {
    if (event.key === 'Escape' && on >= 0) return (event.preventDefault(), event.stopPropagation(), setOn(-1))
    const i = order.indexOf(on)
    const go = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: items.length - 1 }[event.key]
    if (go === undefined) return
    event.preventDefault()
    setOn(order[Math.min(items.length - 1, Math.max(0, go))])
  }
  const said = items[last.current]
  const mid = 28 + (A[last.current] + B[last.current]) / 2
  return (
    <div className="mf-dg-chart">
      <div ref={box} data-chart="slope" className="mf-dg-slope" data-in={met || undefined} data-some={on >= 0 || undefined} tabIndex={0} role="group" onPointerMove={(event) => setOn(near(event))} onPointerDown={(event) => setOn(near(event))} onPointerLeave={() => setOn(-1)}
        onBlur={() => setOn(-1)} onFocus={(event) => event.currentTarget.matches(':focus-visible') && setOn(order[0])} onKeyDown={keys}
        aria-label={items.map((one) => `${one.name}: ${one.was}% ${heads[0].toLowerCase()}, ${one.now}% ${heads[1].toLowerCase()}`).join('. ')}>
        <div className="mf-dg-ends">{heads.map((head, k) => <span key={head} style={{ left: k ? x1 : x0 }}>{head}</span>)}</div>
        <div className="mf-dg-plot" style={{ height: H }}>
          {wide > 0 && (
            <svg width={wide} height={H} aria-hidden="true">
              {[x0, x1].map((x) => <path key={x} data-axis d={`M${x} 0V${H}`} />)}
              {items.map((one, i) => (
                <g key={one.name} data-lead={i === lead || undefined} data-on={i === on || undefined}>
                  <path data-lean d={`M${x0 - 6} ${two(a[i])}L${x0 - 1} ${two(A[i])}`} /><path data-lean d={`M${x1 + 6} ${two(b[i])}L${x1 + 1} ${two(B[i])}`} />
                  <path data-line pathLength="1" d={`M${x0} ${two(A[i])}L${x1} ${two(B[i])}`} />
                  <circle r="4" cx={x0} cy={two(A[i])} /><circle r="4" cx={x1} cy={two(B[i])} />
                </g>
              ))}
            </svg>
          )}
          {wide > 0 && items.map((one, i) => (
            <div key={one.name} className="mf-dg-names" data-lead={i === lead || undefined} data-on={i === on || undefined}>
              <span style={{ top: a[i], right: wide - x0 + 10, maxWidth: x0 - 10 }}><i>{one.name}</i><b>{one.was}%</b></span><span style={{ top: b[i], left: x1 + 10 }}><b>{one.now}%</b></span>
            </div>
          ))}
        </div>
        <div className="mf-dg-tell" aria-live="polite" style={{ left: (x0 + x1) / 2, top: mid, transform: `translate(-50%, ${mid > 150 ? 'calc(-100% - 16px)' : '16px'})` }}>
          <strong><Fades>{said.name}</Fades></strong>
          {heads.map((head, k) => <p key={head}>{head}<b><Fades>{`${k ? said.now : said.was}%`}</Fades></b></p>)}
          <small><Fades>{change(said)}</Fades></small>
        </div>
      </div>
    </div>
  )
}

/** The day's hours as bars, one an hour, the one that leads (`top`) in full ink. */
export function HourBars({ hours, top, mark, label }: { hours: number[]; top: number | null; mark: (hour: number) => string; label: string }): React.JSX.Element {
  const most = Math.max(1, ...hours)
  // The hour that leads is named too, and an axis mark right beside it stands aside for it.
  const marks = [0, 6, 12, 18].filter((hour) => top === null || Math.abs(hour - top) > 1)
  return (
    <div className="mf-dg-hours" data-chart="hours" role="img" aria-label={label}>
      {hours.map((n, hour) => (
        <span key={hour} data-top={hour === top || undefined}>{n > 0 && <b>{num(n)}</b>}<i className="k" data-lead={hour === top || undefined} data-rest={hour === top ? undefined : ''} data-none={!n || undefined} style={{ height: `${(n / most) * 5.25}rem` }} /></span>
      ))}
      {[...marks, ...(top === null ? [] : [top])].map((hour) => <small key={hour} data-hour={hour} data-top={hour === top || undefined} style={{ gridColumn: hour + 1 }}>{mark(hour)}</small>)}
    </div>
  )
}

/** A few counts side by side, the biggest in full ink, each bar's name under it, a long site's going on after one of its dots. */
export function Bars({ rows }: { rows: { name: string; n: number }[] }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const met = useMet(box)
  const most = Math.max(...rows.map((one) => one.n))
  return (
    <div ref={box} data-chart="bars" className="mf-dg-bars" data-in={met || undefined} role="img" aria-label={rows.map((one) => `${one.name}, ${num(one.n)}`).join('. ')}>
      {rows.map((one) => (
        <div key={one.name}><div><b>{num(one.n)}</b><i className="k" data-lead={one.n === most || undefined} data-rest={one.n === most ? undefined : ''} style={{ height: `calc((100% - 1.55rem) * ${two(one.n / most)})` }} /></div><span>{one.name.split('.').map((bit, i) => <Fragment key={i}>{i > 0 && <>.<wbr /></>}{bit}</Fragment>)}</span></div>
      ))}
    </div>
  )
}

/** A book as a ring: how far you are in it, the stronger part what you read in the span. */
export function BookRing({ reached, read, pages }: { reached: number; read: number; pages: number }): React.JSX.Element {
  const before = Math.max(0, ((reached - read) / pages) * 100)
  const now = (reached / pages) * 100
  const whole = now > 99.5 && before <= 0.5
  return (
    <svg viewBox="0 0 76 76" aria-hidden="true">
      <circle data-track cx="38" cy="38" r="33" />
      {before > 0.5 && <circle className="k" data-rest cx="38" cy="38" r="33" pathLength="100" strokeDasharray={`${two(before - 0.9)} 200`} />}
      <circle className="k" data-lead cx="38" cy="38" r="33" pathLength="100" strokeDasharray={`${two(Math.max(1, now - before - (whole ? 0 : 0.9)))} 200`} strokeDashoffset={two(-before)} />
      <text x="38" y="38" textAnchor="middle" dominantBaseline="central">{percent(reached, pages)}</text>
    </svg>
  )
}
