import { useContext, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { chime } from '@/lib/sound'
import { heroOpen } from '@/lib/hero'
import { EASE, still } from '@/lib/motion'
import { RowMenu } from '../row-menu'
import { Tip } from '../ui'
import { num } from '../../../../../main/dates'
import { PlainCover } from './book-card'
import { BookMenuContext, openBook, type Shelved } from './use-reading'

const MONTHS = Array.from({ length: 12 }, (_, at) => new Date(2000, at, 1).toLocaleDateString(undefined, { month: 'short' }))
/** At most this many covers stand in one month; the rest are counted under them. */
const STACK = 3

const finishedIn = (one: Shelved): Date | null => (one.status === 'finished' && one.entry.finishedAt ? new Date(one.entry.finishedAt) : null)

/** One book standing in its month: its cover as everywhere on the page, its right-click the book's one menu. */
function Standing({ one, at, of, picked, onPick }: { one: Shelved; at: number; of: number; picked: boolean; onPick: (one: Shelved) => void }): React.JSX.Element {
  const menu = useContext(BookMenuContext)
  const day = new Date(one.entry.finishedAt ?? '').toLocaleDateString(undefined, { day: 'numeric', month: 'long' })
  return (
    <RowMenu items={() => menu(one.book, { details: () => onPick(one) })}>
      <div className={`reading-month-book${picked ? ' is-picked' : ''}`} style={{ '--at': at, '--of': of } as React.CSSProperties}>
        <Tip label={`${one.title}, finished ${day}`}>
          <button type="button" aria-pressed={picked} data-reading-year-book={one.book.src} onClick={() => (chime('tap'), onPick(one))}
            onDoubleClick={(event) => heroOpen(event, () => openBook(one))} className="block w-full cursor-pointer outline-none">
            <PlainCover one={one} />
          </button>
        </Tip>
      </div>
    </RowMenu>
  )
}

/**
 * Finished this year (the paper planner's "Monthly favorites", in the page's own covers): the year's count large, then
 * its months as a spread, from the first that holds a book, each holding the covers of what you finished in it, newest in front. A month gone by with
 * nothing in it is a blank page; one still to come is only its name. Other years are a step away when there are any.
 */
export function YearSpread({ books, picked, onPick }: { books: Shelved[]; picked: string | null; onPick: (one: Shelved) => void }): React.JSX.Element | null {
  const now = new Date()
  const dated = useMemo(() => books.map((one) => ({ one, at: finishedIn(one) })).filter((each): each is { one: Shelved; at: Date } => !!each.at && !Number.isNaN(each.at.getTime())), [books])
  const years = useMemo(() => [...new Set([now.getFullYear(), ...dated.map((each) => each.at.getFullYear())])].sort((a, b) => a - b), [dated]) // eslint-disable-line react-hooks/exhaustive-deps
  const [year, setYear] = useState(now.getFullYear())
  const months = useMemo(() => {
    const out: Shelved[][] = Array.from({ length: 12 }, () => [])
    for (const each of [...dated].sort((a, b) => b.at.getTime() - a.at.getTime())) if (each.at.getFullYear() === year) out[each.at.getMonth()].push(each.one)
    return out
  }, [dated, year])
  if (!dated.length) return null
  const total = months.reduce((sum, list) => sum + list.length, 0)
  const at = years.indexOf(year)
  const step = (by: number): void => {
    const next = years[at + by]
    if (next === undefined) return
    chime('tap')
    setYear(next)
  }
  const arrow = (by: -1 | 1): React.JSX.Element => {
    const next = years[at + by]
    return (
      <Tip label={next === undefined ? (by < 0 ? 'Nothing finished before this year' : 'Nothing finished after this year') : `Finished in ${next}`}>
        <button type="button" aria-label={by < 0 ? 'Year before' : 'Year after'} data-reading-year-step={by} aria-disabled={next === undefined} onClick={() => step(by)}
          className={`flex size-7 items-center justify-center rounded-full transition-colors text-muted-foreground ${next === undefined ? 'cursor-default aria-disabled:opacity-40' : 'cursor-pointer hover:bg-accent hover:text-foreground'}`}>
          {by < 0 ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}
        </button>
      </Tip>
    )
  }
  const past = (month: number): boolean => year < now.getFullYear() || (year === now.getFullYear() && month <= now.getMonth())
  // From the first month that holds a book to the last (or to this month, in this year): eight blank pages led the
  // view, the year's books below them out of sight (15 Dec frames). A blank page stays only between two months read.
  const held = months.map((list, month) => (list.length ? month : -1)).filter((month) => month >= 0)
  const from = held.length ? held[0] : year === now.getFullYear() ? now.getMonth() : 0
  const to = Math.max(held.at(-1) ?? from, year === now.getFullYear() ? now.getMonth() : held.at(-1) ?? 11)
  return (
    <section data-reading-year={year} data-reading-year-count={total} aria-label={`Finished in ${year}`} className="reading-year">
      <div className="flex items-end justify-between gap-4">
        <p className="flex min-w-0 items-baseline gap-2">
          <span className="reading-figure reading-figure-large" data-reading-year-total>{num(total)}</span>
          <span className="text-body text-muted-foreground">{total === 1 ? 'book' : 'books'} finished in {year}{!total && year === now.getFullYear() ? ', so far' : ''}</span>
        </p>
        {years.length > 1 ? <div className="flex shrink-0 items-center gap-0.5">{arrow(-1)}<span className="w-11 text-center text-control font-semibold tabular-nums">{year}</span>{arrow(1)}</div> : null}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={year} className="reading-months" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: still() ? 0 : 0.16, ease: EASE }}>
          {months.map((list, month) => {
            if (month < from || month > to) return null
            const current = year === now.getFullYear() && month === now.getMonth()
            return (
              <div key={month} data-reading-month={month + 1} data-books={list.length} data-now={current ? '' : undefined} className={`reading-month${past(month) ? '' : ' is-ahead'}`}>
                <span className="reading-month-name">{MONTHS[month]}</span>
                <div className="reading-month-shelf">
                  {list.length ? list.slice(0, STACK).map((one, index) => <Standing key={one.book.src} one={one} at={index} of={Math.min(list.length, STACK)} picked={picked === one.book.src} onPick={onPick} />)
                    : past(month) ? <span aria-hidden className="reading-month-blank" /> : null}
                </div>
                <span dir="auto" className="reading-month-title">{list.length === 1 ? list[0].title : list.length > 1 ? `${num(list.length)} books` : ''}</span>
              </div>
            )
          })}
        </motion.div>
      </AnimatePresence>
    </section>
  )
}
