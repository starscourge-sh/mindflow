import { useEffect, useState } from 'react'
import { useHas } from '@/lib/needs'
import { chime } from '@/lib/sound'
import { call, haligtree, useLive, type PeriodPage, type Settings } from '@/lib/haligtree'
import { dayKey } from '../../../../main/dates'
import { Tip } from './ui'

/**
 * One line of each week's summary on the Calendar (the owner, 13 Dec: "but if i forget to keep it , it will not show in
 * the other places though"): the summary you kept, in your own ink; a week with none, Hal AI's read of it (main/write.ts
 * ai:week, the Week page's own paragraph) in the muted italic of app-made words, labelled "Hal AI". Hal AI's is shown
 * wherever the Week page shows it: Hal AI on this Mac, and "Hal AI's read of the week" on (Settings, or the Week page's
 * ⋯); the digest's own switch is about the digest alone. Pressed, that week's page opens.
 */
export type WeekSaid = { text: string; kept: boolean }

/** Reads written this session, by week: a month gone back to shows them at once, never a line arriving again. */
const drafted = new Map<string, string>()

/** Each week's line, by its first day; a week with neither a summary nor Hal AI's read has none. */
export function useWeekLines(mondays: string[]): Map<string, WeekSaid> {
  const key = mondays.join(' ')
  const pages = useLive(() => Promise.all(mondays.map((monday) => haligtree.period(`week:${monday}`))), [] as PeriodPage[], [key], undefined, 'calendar-week-lines')
  const settings = useLive(haligtree.settings, null as Settings | null)
  const ai = useHas('ai') && !!settings && settings.weekRead !== false
  const byWeek = new Map(pages.map((page) => [page.period, page]))
  const read = mondays.every((monday) => byWeek.has(`week:${monday}`))
  const summary = (monday: string): string => byWeek.get(`week:${monday}`)?.fields.summary?.trim() ?? ''
  // Weeks begun with no summary kept: Hal AI's read asked for, one week at a time (written now if the week's notes
  // changed since; kept, it is read back at once). Weeks still ahead have nothing to read.
  const wanted = read ? mondays.filter((monday) => !summary(monday) && monday <= dayKey()) : []
  const [, setDrafted] = useState(0)
  useEffect(() => {
    if (!ai || !wanted.length) return
    let live = true
    void (async () => {
      for (const monday of wanted) {
        if (!live) return
        const said = await call<{ text: string } | { error: string }>('ai:week', monday).catch(() => null)
        if (said && 'text' in said && said.text.trim()) (drafted.set(monday, said.text.trim()), live && setDrafted((n) => n + 1))
      }
    })()
    return () => void (live = false)
  }, [ai, wanted.join(' ')]) // eslint-disable-line react-hooks/exhaustive-deps
  const lines = new Map<string, WeekSaid>()
  for (const monday of mondays) {
    const own = summary(monday)
    if (own) lines.set(monday, { text: own, kept: true })
    else if (ai && drafted.has(monday)) lines.set(monday, { text: drafted.get(monday)!, kept: false })
  }
  return lines
}

/**
 * The line itself: cut with "…" where it runs out of room, whole in its tip. Across a week (`across`, the Month's row) a
 * hairline runs on to the Sunday after the words, kept or Hal AI's alike, so the line reads as the week's and never as
 * an event on its Monday.
 */
export function WeekLine({ monday, said, onOpen, across = false, className = '' }: { monday: string; said: WeekSaid; onOpen: (monday: string) => void; across?: boolean; className?: string }): React.JSX.Element {
  const text = said.text.replace(/\s+/g, ' ')
  return (
    <Tip label={said.kept ? text : `As Hal AI read it, not kept as your summary: ${text}`}>
      <button type="button" data-week-said={monday} data-kept={said.kept || undefined} onClick={() => (chime('open'), onOpen(monday))}
        aria-label={said.kept ? `The week's summary: ${text}` : `Hal AI's read of the week: ${text}`}
        className={`flex min-w-0 cursor-pointer items-center gap-1.5 overflow-hidden rounded-[5px] px-1.5 text-left whitespace-nowrap transition-colors duration-150 animate-in fade-in-0 hover:bg-accent ${className}`}>
        {!said.kept && <span className="shrink-0 font-medium text-muted-foreground">Hal AI</span>}
        <span data-week-said-text className={`min-w-0 truncate ${said.kept ? 'text-foreground' : 'text-(--mf-muted-strong) italic'}`}>{text}</span>
        {across && <span aria-hidden data-week-said-rule className="h-px min-w-6 flex-1 bg-foreground/25" />}
      </button>
    </Tip>
  )
}
