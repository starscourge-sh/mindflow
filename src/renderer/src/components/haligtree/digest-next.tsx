import { useEffect, useState } from 'react'

import { haligtree, useLive, type Item } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { quoted } from '../../../../main/clip'
import { dayjs } from '../../../../main/dates'
import type { Span } from '../../../../main/span-before'
import { settle } from './goals-view'
import { toast } from './ui'

/**
 * What a digest lets you do, one copy for its page (digest-page.tsx) and the told one (wrap-story.tsx): the target for the
 * next span, and what becomes of the goals that got nothing.
 */

/** The span after this digest's: its first and last day and its name ("next week", "January", "2027"). */
export function nextOf(f: Pick<Span, 'period' | 'to'>): { start: string; end: string; name: string } {
  const start = dayjs(f.to).add(1, 'day')
  // A week is the seven days after this one, by the app's week start, as the digest's own week is.
  const end = f.period === 'week' ? start.add(6, 'day') : start.endOf(f.period)
  return { start: start.format('YYYY-MM-DD'), end: end.format('YYYY-MM-DD'), name: f.period === 'week' ? 'next week' : f.period === 'month' ? start.format('MMMM') : start.format('YYYY') }
}

type Target = {
  title: string; setTitle: (title: string) => void
  /** What the week's close put there, not yet touched. */
  said: string | undefined
  /** Set, with the goal it is a step on. */
  kept: { name: string; part: string | null; undo: () => void } | null
  keep: (partOf?: Item | null) => Promise<void>
}
/**
 * One thing for the next span. A week's answer is a task across next week, one bar on the Calendar, and may be a step
 * toward a goal you have (the owner, 6 Dec: "goal vs multi-day task?"); a month's or a year's is longer than two weeks,
 * so it stays a goal, due the span's last day. `name`: the span the digest is of, for the goal's why.
 */
export function useNextTarget(f: Pick<Span, 'period' | 'to'>, name: string): Target {
  const next = nextOf(f)
  const week = f.period === 'week'
  const [title, setTitle] = useState('')
  const [kept, setKept] = useState<Target['kept']>(null)
  // The one thing already said when the week was closed comes in written, to keep as a task: never asked twice in one
  // evening (the 18 Dec board, "Close the week" leading into the digest).
  const said = useLive(() => (week ? haligtree.period(`week:${next.start}`) : Promise.resolve(null)), null, [next.start])?.fields.theme?.trim()
  useEffect(() => void (said && setTitle((now) => now || said)), [said])
  /** Kept, and the notice of it, its Undo the same one the page has. */
  const done = (what: string, part: string | null, notice: string, back: () => Promise<unknown>): void => {
    const undo = (): void => void back().then(() => setKept(null))
    chime('saved')
    setKept({ name: what, part, undo })
    toast(notice, undo)
  }
  const keepTask = async (what: string, partOf: Item | null): Promise<void> => {
    // Read as words only: "Finish chapter three" is never a date.
    const made = await haligtree.addTask(what, undefined, false, [{ from: 0, to: what.length }]).catch(() => null)
    if (!made?.id) return (chime('nope'), void toast('The task was not saved: try again'))
    // One with the same name already open is that task, given next week; its Undo puts back what it had.
    const was = made.existed ? await haligtree.task(made.id) : null
    await haligtree.saveTask(made.id, { due: dayjs(next.start).hour(9).startOf('hour').toISOString(), allDay: 1, spanEnd: next.end, goal: partOf?.id ?? null })
    done(what, partOf?.title ?? null, partOf ? `Across next week, a step on ${quoted(partOf.title, 40)}` : 'Across next week: it is in Tasks', () =>
      was ? haligtree.saveTask(made.id, { due: was.dueAt, allDay: was.allDay, spanEnd: was.spanEnd ?? null, goal: was.goal ?? null }) : haligtree.unmakeTask(made.id, false, [], []))
  }
  const keep = async (partOf: Item | null = null): Promise<void> => {
    const what = title.trim()
    if (!what) return chime('nope')
    if (week) return keepTask(what, partOf)
    const id = await haligtree.newGoal(what, next.end, null, `Set at the end of ${name}'s digest`)
    if (!id) return (chime('nope'), void toast('The goal was not saved: try again'))
    done(what, null, `A goal for ${next.name}: it is in Goals`, () => haligtree.dropGoal(id))
  }
  return { title, setTitle, said, kept, keep }
}

/**
 * The goals that got nothing, and the choice each asks for (the owner, 6 Dec: "it would force me to decide whether the
 * goal is even worth it"): keep it, or give it up (held, as it is in Goals, with its Undo). Read live, so one given up
 * here, or undone from its notice, shows as it is.
 */
export function useQuietGoals(): { stands: (id: string) => 'open' | 'kept' | 'given up'; keep: (id: string) => void; giveUp: (one: { id: string }) => void } {
  const live = useLive(() => haligtree.items('goal'), [] as Item[], [], ['item'], 'wrap-goals')
  const [kept, setKept] = useState<string[]>([])
  return {
    stands: (id) => (live.find((goal) => goal.id === id)?.closedHow === 'let go' ? 'given up' : kept.includes(id) ? 'kept' : 'open'),
    keep: (id) => (chime('tap'), setKept((was) => [...was, id])),
    giveUp: (one) => settle(one, 'let go')
  }
}
