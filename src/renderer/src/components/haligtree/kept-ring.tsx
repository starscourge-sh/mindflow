import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { animate } from 'motion/react'
import { arc } from 'd3-shape'
import { BookOpen, Check, ChevronRight, CircleDashed, Clapperboard, FileText, Globe, UserRound } from 'lucide-react'

import { kindOf as typeOf } from '@/components/capture-kinds/capture-kind-picker'
import { Button } from '@/components/ui/button'
import { Gem, Inbox, ListTodo, Orbit, Quill, Trash2 } from '@/components/ui/icons'
import { openPdf } from '@/components/pdf/pdf-reader'
import { cn } from '@/lib/cn'
import { haligtree } from '@/lib/haligtree'
import { byKeys, EASE, still } from '@/lib/motion'
import { chime } from '@/lib/sound'
import { percent } from '@/lib/report-words'
import { openSource } from '@/lib/sources'
import { css, useWorn } from '@/lib/worn'
import { num, plural } from '../../../../main/dates'
import type { FromKind, KeptPart, KeptSpan, KeptWords, WentKind } from '../../../../main/book-charts'
import { TabChips } from './tab-chips'
import { Fades, Grows } from './ui'
import './kept-ring.css'

const SPANS: { value: KeptSpan; label: string; said: string }[] = [{ value: 'month', label: 'This month', said: 'this month' }, { value: 'year', label: 'This year', said: 'this year' }, { value: 'all', label: 'All years', said: 'yet' }]
/** What each part is, said under its name, and what a few more of what is inside it are called. */
const MEANS: Partial<Record<FromKind | WentKind, string>> = {
  pdf: 'Passages from PDFs you read', book: 'Passages from books', own: 'Notes you marked to remember', web: 'Passages from pages you read online', person: 'Things somebody said', film: 'Quotes from them', none: 'Nothing says where they are from',
  gem: 'Notes and passages you made gems', writing: 'Filed there, not made a gem', question: 'Notes that ask something', word: 'Words with their meaning', task: 'The whole note, or each line of a list',
  inbox: 'Not sorted yet', done: 'Dealt with, and out of the Inbox', bin: 'Thrown away, and can come back'
}
/** Each kind's own icon, the one it has in the sidebar and on a link, in its part's colour (the owner, 22 Dec: "icons here too. e.g globe for website"). */
export const ICONS: Record<FromKind | WentKind, React.ElementType> = {
  pdf: FileText, book: BookOpen, own: Quill, web: Globe, person: UserRound, film: Clapperboard, none: CircleDashed,
  gem: Gem, writing: Quill, question: Orbit, word: typeOf('word').icon, task: ListTodo, inbox: Inbox, done: Check, bin: Trash2
}
/** An icon is thin lines where a part is a slab: one of the greys, fainter still as lines, is drawn nearer the ink. */
const inked = (kind: FromKind | WentKind, hue: string): string => (GREYS.includes(kind) ? `color-mix(in oklab, ${hue}, var(--foreground) 45%)` : hue)
const MORE: Partial<Record<FromKind, [string, string]>> = { pdf: ['PDF', 'PDFs'], book: ['book', 'books'], web: ['site', 'sites'], person: ['person', 'people'], own: ['note', 'notes'] }
/** The colours go by kind, in this order, so a kind is one colour in every span and in both rings; the last four are greys. */
const KINDS: (FromKind | WentKind)[] = ['pdf', 'book', 'own', 'web', 'person', 'film', 'gem', 'writing', 'question', 'word', 'task']
const GREYS: (FromKind | WentKind)[] = ['none', 'inbox', 'done', 'bin']
const LISTED = 5
const FEW = 3
const kindOf = (id: string): FromKind | WentKind => id.split('/').at(-1) as FromKind

/** A part as the ring draws it: what it counts in each span (0 where it is among "18 more"), and its colour. */
type Drawn = { part: KeptPart; n: number[]; hue: string }
/** A part of a ring, from `a` to `b` of the way round. */
export type Wedge = { a: number; b: number }

/** The one ring, drawn the same on every page (the digest's too, digest-charts.tsx). */
export const SIZE = 208
const [OUT, IN] = [97, 73]
/** Its gap and its round corners go as it becomes the whole ring. */
const parted = (one: Wedge): number => Math.min(1, (1 - one.b + one.a) * 100)
export const wedge = arc<Wedge>().innerRadius(IN).outerRadius(OUT).startAngle((one) => one.a * 2 * Math.PI).endAngle((one) => one.b * 2 * Math.PI)
  .padAngle((one) => (3 * parted(one)) / OUT).padRadius(OUT).cornerRadius((one) => 4 * parted(one))

/**
 * A ring that opens: from everything, to one kind of place, to one PDF or book, to the gems made from it in their own
 * words. A part pressed spreads round the whole ring, and going back it closes in again. It draws the parts it is
 * handed, for this month, this year or all years, and knows nothing of the page round it.
 */
export function KeptRing({ top, parts, start }: { top: { name: string; many: string }; parts: KeptPart[]; start: KeptSpan }): React.JSX.Element {
  const [span, setSpan] = useState(start)
  const [way, setWay] = useState<string[]>([])
  const [over, setOver] = useState<string | null>(null)
  const [words, setWords] = useState<{ id: string; span: KeptSpan; is: KeptWords } | null>(null)
  const worn = useWorn()
  const card = css(worn.card)
  const s = SPANS.findIndex((one) => one.value === span)
  const first = SPANS.findIndex((one) => one.value === start)

  // Where you are, found again by name in what the book holds now: a part that is gone takes you to the one it was in.
  const { path, drawn } = useMemo(() => {
    const present = KINDS.filter((kind) => parts.some((one) => kindOf(one.id) === kind || one.kids?.some((kid) => kindOf(kid.id) === kind)))
    const ofKind = (kind: FromKind | WentKind): string => {
      const grey = GREYS.indexOf(kind)
      if (grey >= 0) return `color-mix(in oklab, var(--foreground) ${[34, 46, 28, 18][grey]}%, ${card})`
      const row = present.filter((one) => KINDS.indexOf(one) < 6 === KINDS.indexOf(kind) < 6)
      const i = row.indexOf(kind)
      return `color-mix(in oklab, ${css(worn.hues[i % worn.hues.length])} ${i < worn.hues.length ? 100 : 55}%, ${card})`
    }
    // The few biggest by name and the rest as one part that opens onto them, in one order whichever span is shown.
    const list = (from: KeptPart, hue: string | null): Drawn[] => {
      const kids = [...(from.kids ?? [])].sort((a, b) => b.n[first] - a.n[first] || b.n[2] - a.n[2])
      const has = SPANS.map((_, i) => kids.filter((one) => one.n[i]))
      const named = has.map((row) => (row.length > LISTED + 1 && hue ? row.slice(0, LISTED) : row))
      const rest = has.map((row, i) => row.slice(named[i].length))
      const shown: Omit<Drawn, 'hue'>[] = kids.filter((one) => named.some((row) => row.includes(one))).map((part) => ({ part, n: named.map((row, i) => (row.includes(part) ? part.n[i] : 0)) }))
      if (rest.some((row) => row.length)) {
        const [one, many] = MORE[from.id.split('/').find((one) => one in MORE) as FromKind] ?? ['', '']
        const n = rest.map((row, i) => row.reduce((sum, kid) => sum + kid.n[i], 0))
        const id = `${from.id}/more`
        shown.push({ n, part: { id, n, name: `${num(rest[s].length)} more${one && ` ${rest[s].length === 1 ? one : many}`}`, kids: rest[s] } })
      }
      const step = Math.min(16, 70 / Math.max(1, shown.length))
      return shown.map((one, i) => ({ ...one, hue: hue ? `color-mix(in oklab, ${hue} ${100 - i * step}%, ${card})` : ofKind(kindOf(one.part.id)) }))
    }
    const all: KeptPart = { id: '', name: top.name, n: SPANS.map((_, i) => parts.reduce((sum, one) => sum + one.n[i], 0)), kids: parts }
    const path = [all]
    let drawn = list(all, null)
    for (const id of way) {
      const next = drawn.find((one) => one.part.id === id)
      if (!next) break
      path.push(next.part)
      // Gems among where notes went open onto the same kinds, in the same colours, as the Gems page's ring.
      drawn = next.part.kids ? list(next.part, next.part.id === 'went/gem' ? null : next.hue) : [{ ...next }]
    }
    return { path, drawn }
  }, [parts, way, s, first, worn, card, top.name])
  const here = path.at(-1)!
  const leaf = !here.kids
  const whole = drawn.reduce((sum, one) => sum + one.n[s], 0)
  const level = path.map((one) => one.id).join('>')
  const lit = over === null || leaf ? null : drawn.find((one) => one.part.id === over && one.n[s]) ?? null

  // --- the wedges: each glides from where it stands to its share, at once with Motion off
  const paths = useRef(new Map<string, SVGPathElement>())
  const at = useRef<{ level: string; of: Map<string, Wedge> }>({ level: '', of: new Map() })
  /** Where the parts of the next level come from: the part pressed, or, going back, the one you were in (it closes in again). */
  const from = useRef<{ into?: Wedge; left?: string } | null>(null)
  const nav = useRef<HTMLElement>(null)
  const goal = useMemo(() => {
    const goal = new Map<string, Wedge>()
    let sum = 0
    for (const one of drawn) goal.set(one.part.id, { a: sum / (whole || 1), b: (sum += one.n[s]) / (whole || 1) })
    return goal
  }, [drawn, s, whole])
  useLayoutEffect(() => {
    const now = at.current
    if (now.level !== level) {
      const { into, left } = from.current ?? {}
      const edge = left ? goal.get(left)?.a ?? 0 : 0
      now.of = new Map([...goal].map(([id, to]) => [id, into ? { a: into.a + (into.b - into.a) * to.a, b: into.a + (into.b - into.a) * to.b }
        : id === left ? { a: 0, b: 1 } : left && to.a > edge ? { a: 1, b: 1 } : { a: 0, b: 0 }]))
      now.level = level
      // Gone to by keys, the row that had them is gone: the place you are in now takes them.
      if (from.current && byKeys()) nav.current?.querySelector<HTMLElement>('[aria-current]')?.focus()
      from.current = null
    }
    const start = new Map([...goal].map(([id, to]) => [id, now.of.get(id) ?? { a: to.a, b: to.a }]))
    const paint = (k: number): void => {
      now.of = new Map([...goal].map(([id, to]) => { const was = start.get(id)!; return [id, { a: was.a + (to.a - was.a) * k, b: was.b + (to.b - was.b) * k }] }))
      for (const [id, one] of now.of) paths.current.get(id)?.setAttribute('d', one.b - one.a > 1e-5 ? wedge(one) ?? '' : '')
    }
    paint(0)
    if (still()) return paint(1)
    const run = animate(0, 1, { duration: 0.5, ease: EASE, onUpdate: paint })
    return () => run.stop()
  }, [goal, level])

  const asked = useRef(0)
  const go = (one: Drawn): void => {
    const { part } = one
    if (leaf || !one.n[s] || !(part.kids || part.words)) return
    const mine = ++asked.current
    const open = (): void => {
      if (mine !== asked.current) return
      from.current = { into: goal.get(part.id) }
      chime('open')
      setOver(null)
      setWay([...path.slice(1).map((each) => each.id), part.id])
    }
    if (part.kids) return open()
    // Its words first, then the way in: it never opens onto nothing.
    void haligtree.keptWords(part.id, span, FEW).then((is) => (setWords({ id: part.id, span, is }), open()))
  }
  const back = (to: number): void => {
    if (to === path.length - 1) return
    asked.current++
    from.current = { left: path[to + 1].id }
    chime('tuck')
    setOver(null)
    setWay(path.slice(1, to + 1).map((each) => each.id))
  }
  // The words shown follow the span, and the book as it changes.
  const many = useRef(FEW)
  const reach = (n: number): void => {
    const [id, asks] = [here.id, ++asked.current]
    many.current = n
    void haligtree.keptWords(id, span, n).then((is) => asks === asked.current && setWords({ id, span, is }))
  }
  useEffect(() => {
    if (leaf) reach(words?.id === here.id ? many.current : FEW)
  }, [leaf, here.id, span, parts]) // eslint-disable-line react-hooks/exhaustive-deps

  const hit = (event: React.PointerEvent | React.MouseEvent): Drawn | null => {
    const box = event.currentTarget.getBoundingClientRect()
    const [x, y] = [((event.clientX - box.x) / box.width - 0.5) * SIZE, ((event.clientY - box.y) / box.height - 0.5) * SIZE]
    const far = Math.hypot(x, y)
    if (leaf || far < IN - 6 || far > SIZE / 2) return null
    const turn = (Math.atan2(y, x) / (2 * Math.PI) + 1.25) % 1
    return drawn.find((one) => { const to = goal.get(one.part.id)!; return turn >= to.a && turn < to.b }) ?? null
  }
  const opens = (one: Drawn): boolean => !leaf && !!(one.part.kids || one.part.words)
  const said = lit ?? { part: here, n: here.n }
  const { file, page, note } = here
  const open = file ? () => openPdf(file.src, file.name || here.name) : page ? () => openSource(page.field, page.name) : note ? () => void window.api.openInHome('capture', note) : null

  return (
    <div data-kept-ring={level} className="mf-kept">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <nav ref={nav} aria-label="Where you are" className="-ml-1.5 flex min-w-0 flex-wrap items-center gap-0.5 text-control">
          {path.map((one, i) => (
            <span key={one.id} className="flex min-w-0 items-center gap-0.5">
              {i > 0 && <ChevronRight aria-hidden className="size-3.5 shrink-0 text-muted-foreground/60" />}
              <button type="button" data-kept-way={i} aria-current={i === path.length - 1 ? 'page' : undefined} onClick={() => back(i)}
                className={cn('line-clamp-2 rounded-md px-1.5 py-0.5 text-left [overflow-wrap:anywhere]', i === path.length - 1 ? 'cursor-default font-medium text-foreground' : 'cursor-pointer text-muted-foreground transition-colors hover:bg-accent hover:text-foreground')}>{one.name}</button>
            </span>
          ))}
        </nav>
        <TabChips name={`kept-${top.many}`} data="kept-span" value={span} onChange={(next) => (setOver(null), setSpan(next))} tabs={SPANS} />
      </div>
      <div className="mf-kept-body">
        <div className="mf-kept-ring">
          <svg viewBox={`${-SIZE / 2} ${-SIZE / 2} ${SIZE} ${SIZE}`} aria-hidden className={lit && opens(lit) ? 'cursor-pointer' : 'cursor-default'}
            onPointerMove={(event) => setOver(hit(event)?.part.id ?? null)} onPointerLeave={() => setOver(null)} onClick={(event) => { const one = hit(event); if (one) go(one) }}>
            <circle r={(OUT + IN) / 2} strokeWidth={OUT - IN} data-shown={!whole || undefined} />
            {drawn.map((one) => {
              const id = one.part.id
              return <path key={`${level}|${id}`} ref={(el) => void (el ? paths.current.set(id, el) : paths.current.delete(id))} style={{ fill: one.hue }} data-kept-wedge={one.part.id} data-dim={(lit && lit !== one) || undefined} />
            })}
          </svg>
          <div className="mf-kept-mid" aria-hidden>
            <Fades className="text-control leading-tight text-muted-foreground">{said.part.name}</Fades>
            <b className="text-title leading-tight"><Fades>{said.n[s] ? num(said.n[s]) : 'None'}</Fades></b>
            <Fades className="text-control leading-tight text-muted-foreground">{lit ? percent(lit.n[s], whole) : '\u00a0'}</Fades>
          </div>
        </div>
        <Grows className="w-full min-w-0">
          <Fades by={leaf && words?.id === here.id ? `${here.id}:${words.span}:${num(words.is.gems.length)}:${whole > 0}` : `${level}:${whole > 0}`} className="w-full">
            {!whole ? (
              <span className="block text-body">{here.id ? `Nothing from ${here.name} ${SPANS[s].said}.` : `No ${top.many} ${SPANS[s].said}.`}</span>
            ) : leaf ? (
              <span className="block">
                <ul className="divide-y divide-border/60">
                  {words?.id === here.id && words.is.gems.map((one) => (
                    <li key={one.id}>
                      <button type="button" data-kept-gem={one.id} onClick={() => (chime('open'), window.api.openInHome('capture', one.id))} className="mf-kept-row block w-full">
                        <span className="line-clamp-3 text-body text-foreground">{one.words || 'A picture'}</span>
                        <small>{one.place}</small>
                      </button>
                    </li>
                  ))}
                </ul>
                <span className="mt-2 flex flex-wrap items-center gap-2 text-control">
                  {open && <Button variant="secondary" size="sm" data-kept-open onClick={() => (chime('open'), open())}>Open {here.name}</Button>}
                  {words?.id === here.id && words.is.all > words.is.gems.length && <Button variant="ghost" size="sm" data-kept-more onClick={() => reach(many.current + 20)}>Show {num(Math.min(20, words.is.all - words.is.gems.length))} more</Button>}
                  {words?.id === here.id && here.n[s] > words.is.all && <span>{plural(here.n[s] - words.is.all, 'private one')} not shown</span>}
                </span>
              </span>
            ) : (
              <ul onPointerLeave={() => setOver(null)}>
                {drawn.filter((one) => one.n[s]).map((one) => {
                  const Row = opens(one) ? 'button' : 'div'
                  const kind = path.length === 1 || here.id === 'went/gem' ? kindOf(one.part.id) : null
                  const Icon = kind && ICONS[kind]
                  const small = kind ? MEANS[kind] : one.part.by
                  return (
                    <li key={one.part.id}>
                      <Row type={opens(one) ? 'button' : undefined} data-kept-row={one.part.id} data-lit={lit === one || undefined} data-dim={(lit && lit !== one) || undefined}
                        onPointerMove={() => over !== one.part.id && setOver(one.part.id)} onFocus={() => setOver(one.part.id)} onBlur={() => setOver(null)} onClick={() => go(one)} className="mf-kept-row mf-kept-part">
                        {kind && Icon ? <span aria-hidden className="mf-kept-icon"><Icon className="size-4" style={{ color: inked(kind, one.hue) }} /></span> : <i aria-hidden style={{ background: one.hue }} />}
                        <span className="line-clamp-2 min-w-0 text-foreground [overflow-wrap:anywhere]">{one.part.name}</span>
                        <em><Fades>{num(one.n[s])}</Fades></em>
                        <b><Fades>{percent(one.n[s], whole)}</Fades></b>
                        {opens(one) ? <ChevronRight aria-hidden className="size-3.5" /> : <span />}
                        {/* Under its name and the figures both: beside them in a narrow list it was cut, “Nothing says wher…” (24 Dec). */}
                        {small && <small className="line-clamp-2">{small}</small>}
                      </Row>
                    </li>
                  )
                })}
              </ul>
            )}
          </Fades>
        </Grows>
      </div>
    </div>
  )
}
