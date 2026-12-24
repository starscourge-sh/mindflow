import { useEffect, useMemo, useRef, useState } from 'react'

import { haligtree } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { figureSaid } from '@/lib/report-words'
import { dayjs, num } from '../../../../main/dates'
import type { Digests, KeptDigest } from '../../../../main/kept-reports'
import { spanOf, type Period } from '../../../../main/span-before'
import { issueOf } from '@/lib/share-card'
import { paintingFor } from './digest-prints'
import { Orb } from './orb'
import { TabChips } from './tab-chips'
import './print.css'
import './past-digests.css'

/**
 * Digests of before, each kept as it was on the day it was made (main/kept-reports.ts; the owner, 24 Dec, with Dia's
 * “Past Issues”): each is its own ticket again, small (digest-ticket.tsx), with the same painting. The week's hangs over
 * its days, the month's at the right of its name, the year's at the left of the largest type of the three. The latest few
 * stand at a digest's end and at the foot of the Journal's Week and Month; all of them on one page.
 */

/** Each painting again at 480 by 270, so a page of tickets never decodes a page of whole paintings. */
const THUMB = import.meta.glob('../../assets/scenery-thumb/*.webp', { eager: true, import: 'default' }) as Record<string, string>
const smallOf = (period: Period, from: string): string => {
  const one = paintingFor(period, from)
  return THUMB[`../../assets/scenery-thumb/${one.name}.webp`] ?? one.src
}

/** "Week 51, 2026", "December 2026", "2026": a digest by its own name. */
export const nameOf = (id: string): string => {
  const { period, from, to } = spanOf(id)
  return period === 'week' ? `Week ${issueOf('week', from)}, ${dayjs(to).format('YYYY')}` : dayjs(from).format(period === 'month' ? 'MMMM YYYY' : 'YYYY')
}

export function PastTicket({ id, figures, said, onOpen }: { id: string; figures: KeptDigest['figures']; /** What you said that week was about. */ said?: string; onOpen: (id: string) => void }): React.JSX.Element {
  const { period, from, to } = spanOf(id)
  const [a, b] = [dayjs(from), dayjs(to)]
  // Its notes lead, as on the page of its days; a span without any says what it does hold.
  const told = [...figures].sort((x, y) => Number(y.what === 'notes') - Number(x.what === 'notes')).slice(0, period === 'year' ? 3 : 1).map(figureSaid).join(' · ')
  const days = `${a.format(a.isSame(b, 'month') ? 'D' : 'D MMMM')} to ${b.format('D MMMM YYYY')}`
  return (
    <button type="button" data-past-digest={id} className="pd-ticket mf-stockpaper" data-period={period} aria-label={`${nameOf(id)}${period === 'week' ? `, ${days}` : ''}. ${told}`} onClick={() => (chime('open'), onOpen(id))}>
      <span aria-hidden className="pd-art mf-clear"><img src={smallOf(period, from)} alt="" loading="lazy" decoding="async" draggable={false} /></span>
      {period === 'week' ? (
        <span aria-hidden className="pd-days"><b className="mf-printed">{a.format('D')}–{b.format('D')}</b><small className="mf-clear">{a.isSame(b, 'month') ? a.format('MMMM') : `${a.format('MMM')} to ${b.format('MMM')}`}<br />{b.format('YYYY')}</small></span>
      ) : <b aria-hidden className="mf-printed">{period === 'month' ? <>{a.format('MMMM')}<br />{a.format('YYYY')}</> : a.format('YYYY')}</b>}
      <span aria-hidden className="pd-told mf-clear">{said && <em>{said}</em>}{period === 'week' ? `Week ${issueOf('week', from)} · ${told}` : told}</span>
    </button>
  )
}

const EARLIER = { week: { title: 'Earlier weeks', n: 3 }, month: { title: 'Earlier months', n: 2 }, year: { title: 'Earlier years', n: 1 } } as const
/** The few before a digest, for its end; null with none before it, as in a first week. `whole`: as many as there is room for. */
export const earlierOf = (id: string, kept: KeptDigest[]): { title: string; list: KeptDigest[]; whole: boolean } | null => {
  const { period, from } = spanOf(id)
  const { title, n } = EARLIER[period]
  const list = kept.filter((one) => one.id.startsWith(period) && spanOf(one.id).to < from).slice(0, n)
  return list.length ? { title, list, whole: list.length === n } : null
}
export function Earlier({ list, said, onOpen }: { list: KeptDigest[]; said?: (from: string) => string; onOpen: (id: string) => void }): React.JSX.Element {
  return <div className="pd-shelf" data-of={spanOf(list[0].id).period}>{list.map((one) => <PastTicket key={one.id} {...one} said={said?.(spanOf(one.id).from)} onOpen={onOpen} />)}</div>
}

/** As last read, so a page of them stands whole when you come back to it, where you left it. */
let last: Digests | null = null
/** Every digest kept. Those of before that were never made are made while `more` is wanted, the newest first, and each comes in as it is done. `of`: what it is wanted for. */
export function useDigests(more: (now: Digests) => boolean, of = ''): Digests | null {
  const [all, setAll] = useState(last)
  const wants = useRef(more)
  wants.current = more
  useEffect(() => {
    let live = true
    let again: ReturnType<typeof setTimeout>
    const read = (): void => void haligtree.digests(true).then((now) => {
      if (!live) return
      setAll((last = now))
      if (wants.current(now)) again = setTimeout(read, 900)
    })
    read()
    return () => ((live = false), clearTimeout(again))
  }, [of])
  return all
}

type Kind = 'all' | Period
const KINDS = [{ value: 'all', label: 'All' }, { value: 'week', label: 'Weeks' }, { value: 'month', label: 'Months' }, { value: 'year', label: 'Years' }] as const
/** All of them, the newest first, under the month they came out in; a month's or a year's own ticket is its heading. */
export function AllDigests({ onOpen }: { onOpen: (id: string) => void }): React.JSX.Element {
  const all = useDigests(({ left }) => left > 0)
  const [kind, setKind] = useState<Kind>('all')
  const groups = useMemo(() => {
    const out: { key: string; head: string | null; list: KeptDigest[] }[] = []
    for (const one of all?.kept ?? []) {
      const { period, to } = spanOf(one.id)
      if (kind !== 'all' && period !== kind) continue
      const key = kind === 'year' ? '' : period === 'year' || kind === 'month' ? to.slice(0, 4) : to.slice(0, 7)
      if (out.at(-1)?.key !== key) out.push({ key, list: [], head: kind === 'month' ? key : key.length === 7 && (period === 'week' || kind === 'week') ? dayjs(`${key}-01`).format('MMMM YYYY') : null })
      out.at(-1)!.list.push(one)
    }
    return out
  }, [all, kind])
  const tabs = KINDS.filter((one) => one.value === 'all' || all?.kept.some(({ id }) => id.startsWith(one.value)))
  const count = groups.reduce((n, one) => n + one.list.length, 0)
  return (
    <div data-digests={all && !all.left ? 'whole' : ''}>
      {tabs.length > 2 && <div className="mf-dg-first"><TabChips name="digests-kind" data="digests-kind" tabs={tabs} value={kind} onChange={setKind} /></div>}
      <h1 className="mf-dg-title">Your digests</h1>
      {all && !all.kept.length && !all.left ? <p className="mf-dg-sum">None yet. A week’s digest is kept from the Monday after it, a month’s and a year’s from the first day after them.</p> : all && (
        <p className="mf-dg-sum">{num(count)} kept, each as it was on the day it was made.{all.left > 0 && <Orb label={`${num(all.left)} more being made…`} className="ml-2 align-middle" />}</p>
      )}
      {groups.map((group) => (
        <section key={`${group.key}${group.list[0].id}`} className="pd-group" data-digests-group={group.key}>
          {group.head && <h2>{group.head}</h2>}
          <div className="pd-shelf">{group.list.map((one) => <PastTicket key={one.id} {...one} onOpen={onOpen} />)}</div>
        </section>
      ))}
    </div>
  )
}
