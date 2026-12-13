import { useEffect, useRef, useState } from 'react'
import { useReading } from '@/lib/reads-in'
import { X } from 'lucide-react'
import { chime } from '@/lib/sound'
import { glideWay, useByKeys } from '@/lib/motion'
import { NEWS, RELEASES, SEEN_NEWS, type News } from '@/lib/whats-new'
import { useOnboarding } from '@/lib/onboarding'
import { SANDBOX } from '@/lib/sandbox'
import { Button } from '@/components/ui/button'
import { Page, Pressed } from './ui'
import { showMe } from './powers-view'
import { dated, dayjs, num, plural } from '../../../../main/dates'
import { APP_NAME } from '../../../../main/name'

/**
 * What's new after an update, the way GitHub's changelog reads: a timeline of
 * dated entries, each a bold lead-in and one sentence, with Show me to go
 * there. Fed from lib/whats-new.ts. Home shows what came since you last
 * looked, once; ⌘K and the Haligtree menu open the whole timeline any time.
 */

const seenId = (): string | null => {
  try {
    return localStorage.getItem(SEEN_NEWS)
  } catch {
    return null
  }
}
const markSeen = (): void => {
  try {
    localStorage.setItem(SEEN_NEWS, NEWS[0].id)
  } catch {
    // Shown again next time, then.
  }
}

/** The entries since the newest one you saw; none when you are up to date. */
function unseenNews(seen = seenId()): News[] {
  const at = seen ? NEWS.findIndex((one) => one.id === seen) : -1
  // News, not history: only what shipped in the last 30 days asks on Home and the Journal; older stays on the page
  // (3 Dec pass: the Day page's card offered 12 and 10 October in December).
  const fresh = dayjs().subtract(30, 'day').format('YYYY-MM-DD')
  return (at < 0 ? NEWS.slice(0, 6) : NEWS.slice(0, at)).filter((one) => one.day >= fresh)
}

/** Open the What's new pages: from ⌘K, the Haligtree menu or the card. The main window listens. */
export const openWhatsNew = (): void => void window.dispatchEvent(new CustomEvent('haligtree:whats-new'))

/** The keys that reach it too, said as such after Show me: "or press G D". Bare keycaps beside the button read as
 *  two more buttons, "G" and "D" (3 Dec pass). */
const NewsKeys = ({ keys }: { keys?: string[] }): React.JSX.Element | null =>
  keys?.length ? <span className="flex items-center gap-1.5 text-xs text-muted-foreground">or press {keys.map((one) => <Pressed key={one} keys={one} />)}</span> : null

/** One entry on the timeline: the day at the left, a dot on the line, the words and Show me. */
function Entry({ news, first, onShow }: { news: News; first: boolean; onShow: (news: News) => void }): React.JSX.Element {
  return (
    <li data-news={news.id} className="group/news relative grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4 pb-5 last:pb-0">
      <time dateTime={news.day} className={`pt-0.5 text-right text-xs tabular-nums ${first ? 'font-medium text-foreground' : 'text-muted-foreground'}`}>{dated(news.day)}</time>
      <div className="relative pl-5">
        {/* The line down the timeline, and this entry's dot on it. */}
        <span aria-hidden className="absolute top-0 -bottom-5 left-[3px] w-px bg-border group-last/news:hidden" />
        <span aria-hidden className="absolute top-[0.4rem] left-0 size-[0.4118rem] rounded-full border border-background" style={{ background: first ? 'var(--tt-brand-color-400)' : 'var(--muted-foreground)' }} />
        <p className="text-body leading-snug text-foreground">
          <strong className="font-semibold">{news.lead}</strong> <span className="text-muted-foreground">{news.text}</span>
        </p>
        <div className="mt-1.5 flex items-center gap-2">
          <Button size="sm" variant="outline" className="h-7 px-2.5 text-control" onClick={() => onShow(news)}>Show me</Button>
          <NewsKeys keys={news.keys} />
        </div>
      </div>
    </li>
  )
}

function Timeline({ list, onShow }: { list: News[]; onShow: (news: News) => void }): React.JSX.Element {
  return (
    <ol className="flex flex-col">
      {list.map((news, at) => <Entry key={news.id} news={news} first={at === 0} onShow={onShow} />)}
    </ol>
  )
}

/**
 * On Home after an update, once: what came since you last looked. Put away
 * with its ×, or by opening the whole list, and not back until something new
 * is added. A new copy of Haligtree starts up to date, with nothing to say.
 */
export function WhatsNewCard({ onView }: { onView: (id: string, focus?: string) => void }): React.JSX.Element | null {
  const state = useOnboarding()
  useReading(!state)
  const [seen, setSeen] = useState(seenId)
  // First run: nothing was updated, so the newest counts as seen. The first day too: Home is first drawn once the
  // welcome is done, so "not welcomed yet" alone let a first-timer meet "What's new" on day one (13 Dec, read in a
  // test's frames).
  useEffect(() => {
    const firstDay = !!state?.welcomed && Date.now() - Date.parse(String(state.welcomed)) < 86_400_000
    if (state && (!state.welcomed || firstDay) && !seen && !SANDBOX) {
      markSeen()
      setSeen(NEWS[0].id)
    }
  }, [state, seen])
  // Put away from the sheet too.
  useEffect(() => {
    const again = (): void => setSeen(seenId())
    window.addEventListener('haligtree:news-seen', again)
    return () => window.removeEventListener('haligtree:news-seen', again)
  }, [])
  // Reached by a key it is simply there, read once: a click on it never plays the entrance after.
  const keyed = useByKeys(true)
  if (!state || SANDBOX || !state.welcomed) return null
  // The newest one alone, the rest a click away: three notes in a full panel were heavy for every morning (3 Dec pass).
  const unseen = unseenNews(seen)
  const list = unseen.slice(0, 1)
  if (!list.length) return null
  const away = (): void => {
    chime('fold')
    markSeen()
    setSeen(NEWS[0].id)
  }
  return (
    <section data-whats-new-card aria-label="What's new" className={`rounded-xl border bg-background p-4 ${keyed ? '' : 'animate-in fade-in-0 slide-in-from-bottom-1 duration-300'}`}>
      <div className="mb-3 flex items-center gap-2">
        <h2 className="font-heading text-heading font-semibold text-foreground">What's new in {APP_NAME}</h2>
        <span className="flex-1" />
        <Button size="sm" variant="ghost" className="h-7 px-2 text-control" onClick={() => (chime('page'), markSeen(), setSeen(NEWS[0].id), onView('whatsnew'))}>{unseen.length > 1 ? `See ${num(unseen.length - 1)} more` : 'See everything'}</Button>
        <button type="button" aria-label="Put this away" onClick={away} className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground">
          <X className="size-3.5" />
        </button>
      </div>
      <Timeline list={list} onShow={(news) => (markSeen(), setSeen(NEWS[0].id), void showMe({ name: news.lead.replace(/\.$/, ''), keys: news.keys, show: news.show }, onView))} />
    </section>
  )
}

/**
 * What's new as a changelog, the way Dia's reads (Studio/research/dia-refs-26nov): the year and its months down the
 * left, a short bar marking the month in view and a dot for each other, and every release one after another on the
 * right: its date small, its title large in the book's serif, its version and count as chips, one italic line, then
 * its changes two across, a bold lead-in over one quiet sentence, with Show me. Built in and read only, never in your
 * lists or search. Reached from the card on Home, ⌘K and the Haligtree menu; `focus` opens it at one release.
 */
export function WhatsNewPage({ focus, onView }: { focus?: string; onView: (id: string, focus?: string) => void }): React.JSX.Element {
  useEffect(() => (markSeen(), void window.dispatchEvent(new CustomEvent('haligtree:news-seen'))), [])
  const box = useRef<HTMLDivElement>(null)
  const [month, setMonth] = useState(() => monthOf((RELEASES.find((one) => one.id === focus) ?? RELEASES[0]).day))
  const years = [...new Set(RELEASES.map((one) => one.day.slice(0, 4)))]
  const has = new Set(RELEASES.map((one) => monthOf(one.day)))
  const at = (id: string): Element | null | undefined => box.current?.querySelector(`[data-release-page="${id}"]`)
  // Opened at one release: there, at once.
  useEffect(() => void (focus && at(focus)?.scrollIntoView({ block: 'start' })), [focus])
  // The month in view: the one the topmost release in the top half of the page belongs to.
  useEffect(() => {
    const all = [...(box.current?.querySelectorAll<HTMLElement>('[data-release-page]') ?? [])]
    if (!all.length || typeof IntersectionObserver === 'undefined') return
    const seen = new Map<Element, boolean>()
    const watch = new IntersectionObserver((list) => {
      for (const one of list) seen.set(one.target, one.isIntersecting)
      const top = all.find((one) => seen.get(one))
      if (top?.dataset.day) setMonth(monthOf(top.dataset.day))
    }, { rootMargin: '0px 0px -50% 0px' })
    all.forEach((one) => watch.observe(one))
    return () => watch.disconnect()
  }, [])
  return (
    <Page title="What's new">
      <div data-whats-new ref={box} className="mx-auto flex w-full max-w-5xl gap-12 px-6 pt-8 pb-24">
        <nav aria-label="Months" className="sticky top-6 hidden w-36 shrink-0 self-start @[44rem]/page:block">
          {years.map((year) => (
            <div key={year} className="flex flex-col">
              <p className="mb-2 text-[1.125rem] text-foreground tabular-nums">{year}</p>
              <ol className="flex flex-col">
                {monthsOf(year).map((one) => {
                  const on = one === month
                  const first = RELEASES.find((release) => monthOf(release.day) === one)
                  return (
                    <li key={one}>
                      <button type="button" data-month={one} aria-current={on ? 'true' : undefined} disabled={!first}
                        onClick={() => first && (chime('page'), setMonth(one), at(first.id)?.scrollIntoView({ block: 'start', behavior: glideWay() }))}
                        className={`group/month flex h-8 w-full items-center gap-3 text-left text-control transition-colors duration-200 ${first ? 'cursor-pointer' : 'cursor-default'} ${on ? 'text-foreground' : has.has(one) ? 'text-muted-foreground hover:text-foreground' : 'text-muted-foreground'}`}>
                        {/* A month with nothing new is told by its fainter dot and no hover, never by fading its name. */}
                        {/* The marker: a dot for each month, a short upright bar for the one in view, growing as it moves. */}
                        <span aria-hidden className={`w-[5px] shrink-0 rounded-full transition-[height,background-color] duration-300 ease-(--mf-ease) ${on ? 'h-4 bg-foreground' : has.has(one) ? 'h-[5px] bg-foreground/20 group-hover/month:bg-foreground/40' : 'h-[5px] bg-foreground/10'}`} />
                        {dayjs(`${one}-01`).format('MMMM')}
                      </button>
                    </li>
                  )
                })}
              </ol>
            </div>
          ))}
        </nav>
        <div className="flex min-w-0 flex-1 flex-col gap-20">
          {RELEASES.map((release) => {
            const list = NEWS.filter((one) => one.release === release.id)
            return (
              <article key={release.id} data-release-page={release.id} data-day={release.day} className="min-w-0 scroll-mt-6">
                <p className="text-control text-muted-foreground tabular-nums">{dayjs(release.day).format('D MMMM YYYY')}</p>
                <h2 className="mt-1 text-[clamp(2rem,5cqi,2.75rem)] leading-[1.05] font-medium tracking-[-0.025em] text-balance text-foreground" style={{ fontFamily: 'var(--mf-display)' }}>{release.title}</h2>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {release.version && <span data-release-version className="inline-flex h-7 items-center rounded-full border border-foreground/70 px-3 text-control font-medium text-foreground tabular-nums">{APP_NAME} {release.version}</span>}
                  <span className="inline-flex h-7 items-center rounded-full border px-3 text-control text-muted-foreground tabular-nums">{plural(list.length, 'change')}</span>
                </div>
                {/* No line joining the first three headings under the title: it said again the headings just below it,
                    each still capitalised mid-sentence ("Search remembers, Only your own book in the Feed"), 13 Dec. */}
                <ol className="mt-8 grid grid-cols-1 gap-x-10 gap-y-8 @[52rem]/page:grid-cols-2">
                  {list.map((news) => (
                    <li key={news.id} data-news={news.id} className="flex min-w-0 flex-col">
                      <p className="text-[0.9375rem] leading-snug font-semibold text-foreground">{news.lead.replace(/\.$/, '')}</p>
                      <p className="mt-1.5 text-control leading-relaxed text-pretty text-muted-foreground">{news.text}</p>
                      <div className="mt-3 flex items-center gap-2">
                        <Button size="sm" variant="outline" className="h-7 px-2.5 text-control" onClick={() => void showMe({ name: news.lead.replace(/\.$/, ''), keys: news.keys, show: news.show }, onView)}>Show me</Button>
                        <NewsKeys keys={news.keys} />
                      </div>
                    </li>
                  ))}
                </ol>
              </article>
            )
          })}
          <p className="text-control text-muted-foreground">Built in and read only: it comes with {APP_NAME} and stays out of your lists and search.</p>
        </div>
      </div>
    </Page>
  )
}

const monthOf = (day: string): string => day.slice(0, 7)
/** A year's months up to its newest release (all twelve for a year gone by), newest first: a month with nothing in it stays quiet. */
const monthsOf = (year: string): string[] => {
  const newest = dayjs(RELEASES[0].day)
  const last = year === newest.format('YYYY') ? newest.month() : 11
  return Array.from({ length: last + 1 }, (_, at) => `${year}-${String(last - at + 1).padStart(2, '0')}`)
}
