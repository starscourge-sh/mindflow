import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CircleDashed, Ellipsis, Flag, Layers, Lock, type LucideIcon } from 'lucide-react'

import { kindOf } from '@/components/capture-kinds/capture-kind-picker'
import { Gem, ListTodo, Quill } from '@/components/ui/icons'
import { useBeforePaint } from '@/lib/before-paint'
import { watchInView } from '@/lib/in-view'
import { still } from '@/lib/motion'
import { openOver } from '@/lib/over-page'
import { andList, beforeOf, cameSays, cap, fromSays, KIND_SAYS, PRIVATE } from '@/lib/report-words'
import { num, plural } from '../../../../main/dates'
import type { BackRest, BackTo, CameFrom, CameKind, Counted, Named, Report, ReportKind } from '../../../../main/report-shape'
import { Avatar } from './avatar'
import { wordsThatFit } from './books'
import { ICONS } from './kept-ring'
import { Island, Rolling } from './ui'

/** What the digest's parts (digest-parts.tsx) are drawn from: a box and its quiet fact, a row, a count with its days, a table. */

const Icon = ({ of: One }: { of: React.ElementType }): React.JSX.Element => <One aria-hidden className="mf-dg-icon" />
/** A kind of note by its own icon: your own words by the quill (the owner, 22 Dec: “for raw notes, show the quil on the left”). */
export const KindIcon = ({ kind }: { kind: ReportKind }): React.JSX.Element => <Icon of={kind === 'note' ? Quill : kindOf(kind).icon} />
const FROM: Partial<Record<CameKind, React.ElementType>> = { you: Quill, older: kindOf('passage').icon, private: Lock }
const FromIcon = ({ kind, name }: { kind: CameKind; name: string }): React.JSX.Element =>
  kind === 'person' && name ? <Avatar name={name} size={18} className="mf-dg-icon" /> : <Icon of={FROM[kind] ?? (ICONS as Record<string, React.ElementType>)[kind] ?? CircleDashed} />
export const Marks = {
  more: <Icon of={Ellipsis} />, gem: <Icon of={Gem} />, task: <Icon of={ListTodo} />, goal: <Icon of={Flag} />, deck: <Icon of={Layers as LucideIcon} />,
  pdf: <Icon of={ICONS.pdf} />, book: <Icon of={ICONS.book} />, word: <Icon of={Quill} />, passage: <Icon of={kindOf('passage').icon} />
}

/** A box of the page: its name over it, a quiet fact at its right. */
export function Box({ title, fact, children, className }: { title: string; fact?: ReactNode; children: ReactNode; className?: string }): React.JSX.Element {
  return <Island title={title} actions={fact ? <span className="mf-dg-fact">{fact}</span> : undefined} className={`mf-dg-box ${className ?? ''}`}>{children}</Island>
}
/** Two boxes side by side, one over the other in a narrow window; one of them alone has the whole width. `even`: both as tall. */
export function Pair({ children, even }: { children: ReactNode[]; even?: boolean }): React.JSX.Element | null {
  const there = children.filter(Boolean)
  return there.length > 1 ? <div className={`mf-dg-pair ${even ? 'mf-dg-even' : ''}`}>{children}</div> : <>{there[0]}</>
}
export const Note = ({ children }: { children: ReactNode }): React.JSX.Element => <p className="mf-dg-note">{children}</p>

/** A note's own words: two lines at most, cut at a whole word. */
export function TwoLines({ text }: { text: string }): React.JSX.Element {
  const box = useRef<HTMLSpanElement>(null)
  const [shown, setShown] = useState(text)
  // Under forty letters it is never more than two lines, and nothing is measured.
  const long = text.length > 40
  useBeforePaint(() => [long ? box.current : null], () => {
    const el = box.current!
    const { fontWeight, fontSize, fontFamily } = getComputedStyle(el)
    setShown(wordsThatFit(text, el.clientWidth, `${fontWeight} ${fontSize} ${fontFamily}`, 2) ?? text)
  }, [text, long])
  return <span ref={box} data-whole={text} className="mf-dg-two private-text">{long ? shown : text}</span>
}

type Thing = { type: string; id: string }
/** One row: its icon, its name with what it is under it, and its number at the right with what stood there before. One that opens a thing opens it over the page. */
export function Row({ icon, name, what, value, under, opens }: { icon?: ReactNode; name: ReactNode; what?: ReactNode; value?: ReactNode; under?: ReactNode; opens?: Thing }): React.JSX.Element {
  const inside = (
    <>
      {icon}
      <span className="mf-dg-name">{name}{what ? <small>{what}</small> : null}</span>
      {value !== undefined && <span className="mf-dg-value">{value}{under ? <small>{under}</small> : null}</span>}
    </>
  )
  if (!opens) return <div className="mf-dg-row">{inside}</div>
  return <button type="button" className="mf-dg-row" data-digest-opens={`${opens.type}:${opens.id}`} onClick={(event) => openOver(opens.type, opens.id, event.currentTarget)}>{inside}</button>
}

/** A thing's name in a line that holds more than its name (a goal in its table): pressed, it opens over the page. */
export function Opens({ type, id, children }: Thing & { children: ReactNode }): React.JSX.Element {
  return <button type="button" className="mf-dg-open" data-digest-opens={`${type}:${id}`} onClick={(event) => openOver(type, id, event.currentTarget)}>{children}</button>
}

/** A number that rolls in, once, as it comes into view: its own digits, turned up from noughts, so nothing beside it moves. */
export function Figure({ text }: { text: string }): React.JSX.Element {
  const box = useRef<HTMLSpanElement>(null)
  const [met, setMet] = useState(still)
  useEffect(() => (met ? undefined : watchInView(box.current!, (seen) => seen && setMet(true), { part: 1 })), [met])
  return <b ref={box} data-figure={text} aria-label={text}><Rolling eager up text={met ? text : text.replace(/\d/g, '0')} /></b>
}

/** One thing counted: its name and what makes it count, all of it beside the span before, and every day of it under that. */
export function Count({ r, heads, name, why, value, under, cells }: { r: Report; heads: string[]; name: string; why: ReactNode; value: string; under: string; cells: string[] }): React.JSX.Element {
  return (
    <div className="mf-dg-count" data-count={name}>
      <div className="mf-dg-row"><span className="mf-dg-name">{name}<small>{why}</small></span><span className="mf-dg-value"><Figure text={value} />{under && <small>{under}</small>}</span></div>
      <div className="mf-dg-days" data-period={r.period} style={{ '--n': heads.length } as React.CSSProperties}>{cells.map((cell, i) => <span key={heads[i]}><small>{heads[i]}</small>{cell || '·'}</span>)}</div>
    </div>
  )
}
/** The same from a count of the report; nothing at all when there is none. */
export function Total({ r, heads, name, why, of, say = num, small = say }: { r: Report; heads: string[]; name: string; why: ReactNode; of: Counted; say?: (n: number) => string; small?: (n: number) => string }): React.JSX.Element | null {
  return of.n ? <Count r={r} heads={heads} name={name} why={why} value={say(of.n)} under={beforeOf(r, of, say)} cells={of.by.map((n) => (n ? small(n) : ''))} /> : null
}

export type Head = string | { text: string; left?: boolean; day?: boolean }
export function Table({ heads, children, className }: { heads: Head[]; children: ReactNode; className?: string }): React.JSX.Element {
  return (
    <table className={`mf-dg-table ${className ?? ''}`}>
      <thead><tr>{heads.map((one, i) => { const { text, left, day } = typeof one === 'string' ? { text: one, left: false, day: false } : one; return <th key={i} scope="col" data-left={left || undefined} data-day={day || undefined}>{text}</th> })}</tr></thead>
      <tbody>{children}</tbody>
    </table>
  )
}

/** Notes by their own words, the first ones named and the rest told together. */
export function Notes({ rows }: { rows: (Named & { value: string })[] }): React.JSX.Element {
  return <>{rows.map((one) => <Row key={one.id} icon={<FromIcon kind={one.from.kind} name={one.from.name} />} name={one.name === null ? PRIVATE : <TwoLines text={one.name || 'A note with no words'} />} what={one.name === null ? undefined : fromSays(one)} value={one.value} opens={{ type: 'capture', id: one.id }} />)}</>
}
/** Notes gone back to, each on how many days. */
export function WentTo({ rows, rest }: { rows: BackTo[]; rest: BackRest }): React.JSX.Element {
  return <><Notes rows={rows.map((one) => ({ ...one, value: num(one.days) }))} />{rest && <Row icon={Marks.more} name={`${num(rest.notes)} more`} value={num(rest.days)} />}</>
}
/** Where notes came from, the most first, those with no name of their own last. */
export function Sources({ of: { rows, rest }, mine }: { of: CameFrom; /** What your own were: "12 raw notes and 3 questions". */ mine: string }): React.JSX.Element {
  return (
    <>
      {[...rows].sort((a, b) => b.n - a.n).map((one) => { const { name, what } = cameSays(one, mine); return <Row key={`${one.kind}:${one.name}`} icon={<FromIcon kind={one.kind} name={one.name} />} name={name} what={cap(what)} value={num(one.n)} opens={one.kind === 'person' ? { type: 'person', id: one.name } : undefined} /> })}
      {rest && <Row icon={Marks.more} name={plural(rest.sources, 'other')} what={rest.fresh ? `${num(rest.fresh)} of them first time` : undefined} value={num(rest.n)} />}
    </>
  )
}
/** "12 raw notes and 3 questions": the notes added that came from nowhere but you, by kind. */
export const mineSays = (r: Report): string => {
  const kinds = r.kinds.filter((one) => one.n && (one.kind === 'note' || one.kind === 'question'))
  const n = r.came.rows.find((one) => one.kind === 'you')?.n
  // Said only where it adds up: a quote with no source kept is yours too, and a note can come from a book.
  return kinds.reduce((all, one) => all + one.n, 0) === n ? andList(kinds.map((one) => plural(one.n, KIND_SAYS[one.kind].one))) : ''
}
