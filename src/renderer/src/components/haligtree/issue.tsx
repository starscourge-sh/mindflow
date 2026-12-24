import { useState, type ReactNode } from 'react'

import { chime } from '@/lib/sound'
import { Button } from '@/components/ui/button'
import { useLive } from '@/lib/haligtree'
import { openWrap } from './digest-out'
import { ALL } from './digest-page'
import { Earlier, earlierOf, useDigests } from './past-digests'
import { SectionHead } from './ui'
import { issues, type PastIssue } from '@/lib/issues'
import { dayjs, noon, plural } from '../../../../main/dates'


/**
 * A week's or a month's page: a line of plain facts in the typewriter face
 * along the top, a headline in the heading face, and the weeks or months
 * before it lined up at the bottom. The headline is yours: what you said the stretch was about, or
 * its dates until you say.
 */

/**
 * The page's display face: the heading font chosen in Settings, the same one
 * notes' headings wear, so the page is set like the rest of what you read.
 * Headlines and the month's prose use it.
 */
// Marked important: it wins over the text font on a <p> as well as on headings.
export const SERIF = 'font-heading!'

/** "6–12 Oct '26", or "29 Sept – 5 Oct '26" across a month. */
export const weekSpan = (monday: string): string => {
  const start = noon(monday)
  const end = start.add(6, 'day')
  return start.month() === end.month() ? `${start.format('D')}–${end.format("D MMM 'YY")}` : `${start.format('D MMM')} – ${end.format("D MMM 'YY")}`
}
/** Facts in a row, set in the typewriter face, a quiet dot between each. */
export function IssueLine({ parts, className = '' }: { parts: ReactNode[]; className?: string }): React.JSX.Element {
  return (
    <p className={`mf-facts min-w-0 font-mono text-[0.6875rem] tracking-[0.02em] text-muted-foreground tabular-nums ${className}`}>
      {parts.filter((part) => part !== null && part !== false && part !== '').map((part, index) => (
        <span key={index} className="whitespace-nowrap">{part}</span>
      ))}
    </p>
  )
}

/**
 * Earlier weeks or months: the digests of the last few before this one, each its own small ticket with what you said it
 * was about, which opens it as it was kept (the owner, 24 Dec, who had here three grey cards saying "9 caught · no page
 * yet"). Under them the way to every earlier page itself.
 */
export function EarlierPages({ scale, current, onPick }: { scale: 'week' | 'month'; current: string; onPick: (start: string) => void }): React.JSX.Element | null {
  const past = useLive(() => issues.past(scale, current, 3), [] as PastIssue[], [scale, current])
  const id = `${scale}:${current}`
  const digests = useDigests(({ kept, left }) => left > 0 && !earlierOf(id, kept)?.whole, id)
  const earlier = digests && earlierOf(id, digests.kept)
  // Every week or month before this one, by year: out of the way until asked for, never gone.
  const [browsing, setBrowsing] = useState(false)
  const older = useLive(() => (browsing ? issues.past(scale, current, scale === 'week' ? 520 : 120) : Promise.resolve([] as PastIssue[])), [] as PastIssue[], [scale, current, browsing])
  const years = [...new Set(older.map((issue) => issue.start.slice(0, 4)))]
  if (!past.length) return null
  const about = (start: string): string => { const one = past.find((issue) => issue.start === start); return one ? headlineOf(scale, one) : '' }
  return (
    <section data-earlier={scale} className="list-out mt-16 border-t pt-8" aria-label={scale === 'week' ? 'Earlier weeks' : 'Earlier months'}>
      {/* Headed as every other part of the Week's and Month's pages is ("The week's review", "Keep or drop"): the one
          section head (ui.tsx SectionHead), its number from the page's count, at the page's left edge, never a centred
          display title of its own (the owner, 27 Nov). */}
      <SectionHead chip="Pages" title={scale === 'week' ? 'Earlier weeks' : 'Earlier months'} className="mb-3 list-ink" />
      {earlier && <Earlier list={earlier.list} said={about} onOpen={openWrap} />}
      <div data-archive={browsing ? 'open' : 'shut'} className="mt-6 flex flex-col items-center">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {earlier && <Button variant="outline" size="sm" data-all-digests onClick={() => openWrap(ALL)}>All your digests</Button>}
          <Button variant="ghost" size="sm" onClick={() => (chime(browsing ? 'fold' : 'open'), setBrowsing(!browsing))}>
            {browsing ? 'Close the archive' : scale === 'week' ? 'Browse every earlier week' : 'Browse every earlier month'}
          </Button>
        </div>
        {browsing && (
          <div className="mt-4 flex w-full flex-col gap-5">
            {years.map((year) => (
              <section key={year} aria-label={year}>
                <h3 className="mb-1 text-body font-semibold text-foreground tabular-nums">{year}</h3>
                <ol className="flex flex-col">
                  {older.filter((issue) => issue.start.startsWith(year)).map((issue) => {
                    const headline = headlineOf(scale, issue)
                    return (
                      <li key={issue.key} data-archive-row={issue.key}>
                        <button type="button" onClick={() => (chime('season'), onPick(issue.start))}
                          className="flex w-full items-baseline gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent/50">
                          <span className="w-32 shrink-0 text-control text-(--mf-muted-strong) tabular-nums">{scale === 'week' ? weekSpan(issue.start) : dayjs(issue.start).format('MMMM')}</span>
                          <span className={`min-w-0 flex-1 truncate text-body ${headline ? 'text-foreground' : 'text-muted-foreground'}`}>{headline || 'No page'}</span>
                          <span className="shrink-0 text-control text-muted-foreground tabular-nums">{issue.captures ? `${plural(issue.captures, 'note')} added` : 'No notes added'}</span>
                        </button>
                      </li>
                    )
                  })}
                </ol>
              </section>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

/** The first sentence or line of something written, for a headline. */
const firstLine = (text?: string): string => (text ?? '').split(/(?<=[.!?])\s|\n/)[0]?.trim() ?? ''
/** What you said it was about: a week's theme, a month's season. */
const headlineOf = (scale: 'week' | 'month', { fields }: PastIssue): string => (scale === 'week' ? fields.theme || firstLine(fields.summary) : firstLine(fields.season))
