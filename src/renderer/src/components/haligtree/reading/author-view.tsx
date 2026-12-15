import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { ArrowUpRight, ChevronLeft } from 'lucide-react'
import { chime } from '@/lib/sound'
import { call } from '@/lib/haligtree'
import { EASE, still } from '@/lib/motion'
import { openSource } from '@/lib/sources'
import { openPdf } from '@/components/pdf/pdf-reader'
import { labelFor } from '@/components/pdf/pdf-labels'
import { Avatar } from '../avatar'
import { Island, Tip } from '../ui'
import { num, plural } from '../../../../../main/dates'
import type { Shelved } from './use-reading'

/**
 * A book's line of who wrote it, as people: "Karl Marx and Friedrich Engels" is two, each with a page of their own.
 * Split on "and", "&" and ";" only: a comma is as often "Shelley, Mary" as it is a list.
 */
export const authorsOf = (line: string | null | undefined): string[] =>
  (line ?? '').split(/\s+(?:and|&)\s+|;/i).map((one) => one.trim()).filter(Boolean)

/** One person among a book's authors, whatever capitals either was written in. */
export const wroteIt = (one: Shelved, name: string): boolean => authorsOf(one.book.author).some((each) => each.toLowerCase() === name.toLowerCase())

/** The filter an author's page is kept as, among All, Finished and the collections. */
export const AUTHOR = 'a:'

/** A book's authors, each a link to their page on the shelf: the panel's "By" line. */
export function AuthorLinks({ line, onAuthor, className = '' }: { line: string; onAuthor: (name: string) => void; className?: string }): React.JSX.Element {
  const names = authorsOf(line)
  return (
    <p className={className}>
      {names.map((name, at) => (
        <span key={name}>
          {at ? <span className="text-muted-foreground"> and </span> : null}
          <Tip label={`Every book by ${name} you keep`}>
            <button type="button" data-reading-author={name} onClick={() => (chime('page'), onAuthor(name))}
              className="cursor-pointer rounded-sm underline decoration-transparent underline-offset-4 transition-colors duration-150 hover:text-foreground hover:decoration-current">{name}</button>
          </Tip>
        </span>
      ))}
    </p>
  )
}

/** A figure as the hero and its word quiet after it, the way a person reads "3 books": a figure of nothing is left out. */
function Figure({ n, word }: { n: number; word: [string, string] }): React.JSX.Element | null {
  if (!n) return null
  return (
    <span className="flex items-baseline gap-1.5" data-author-figure={word[1]}>
      <span className="reading-figure">{num(n)}</span>
      <span className="text-meta text-muted-foreground">{n === 1 ? word[0] : word[1]}</span>
    </span>
  )
}

/**
 * An author's page head (the reader references' artist and author pages, in the app's own look): their face as Sources
 * keeps it, their name large in the books' serif, and what you hold of them in figures. "Back" returns to where you came
 * from, as Esc does; their page in Sources holds what you wrote about them.
 */
export function AuthorHead({ name, books, back, onBack }: { name: string; books: Shelved[]; back: string; onBack: () => void }): React.JSX.Element {
  const finished = books.filter((one) => one.status === 'finished').length
  const highlights = books.reduce((sum, one) => sum + (one.book.highlights ?? 0), 0)
  const gems = books.reduce((sum, one) => sum + (one.book.gems ?? 0), 0)
  return (
    <header data-reading-author-head={name} className="reading-author">
      <button type="button" data-reading-author-back onClick={() => (chime('fold'), onBack())}
        className="-ml-2 flex h-7 cursor-pointer items-center gap-0.5 rounded-md pr-2 pl-1 text-control text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground">
        <ChevronLeft className="size-4" />{back}
      </button>
      <div className="mt-3 flex items-end gap-5">
        <Avatar name={name} size={88} className="shrink-0" />
        <div className="min-w-0 flex-1 pb-1">
          {/* Whole words only: a name broken inside a word ("Herm / an / Melvil / le") beside the panel (15 Dec frames). */}
          <h2 data-reading-heading className="reading-hero-title !mt-0 [overflow-wrap:normal] [hyphens:none]">{name}</h2>
          {/* "Their page" ends the figures' row, so it takes no width from the name beside the open details panel. */}
          <div className="mt-3 flex flex-wrap items-baseline gap-x-5 gap-y-2">
            <Figure n={books.length} word={['book on your shelf', 'books on your shelf']} />
            <Figure n={finished} word={['finished', 'finished']} />
            <Figure n={highlights} word={['highlight', 'highlights']} />
            <Figure n={gems} word={['gem', 'gems']} />
            <Tip label="What you wrote about them, in Sources">
              <button type="button" data-reading-author-source onClick={() => (chime('page'), openSource('attribution', name))}
                className="-ml-2 flex h-7 shrink-0 cursor-pointer items-center gap-1 self-center rounded-md px-2 text-control text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground">
                Their page<ArrowUpRight className="size-3.5" />
              </button>
            </Tip>
          </div>
        </div>
      </div>
    </header>
  )
}

type Mark = { id: string; page: number; quote: string; note?: string | null }
type Kept = Mark & { one: Shelved }
const FIRST = 8

/**
 * What you kept from an author: every passage you highlighted in their books, with the note you wrote on it, each opening
 * its book at its page. Read once the page is drawn; shown only once read, faded in, never a row of grey bars.
 */
export function KeptFrom({ name, books }: { name: string; books: Shelved[] }): React.JSX.Element | null {
  const [kept, setKept] = useState<Kept[] | null>(null)
  const [all, setAll] = useState(false)
  const key = books.map((one) => `${one.book.src}:${one.book.highlights ?? 0}`).join('|')
  useEffect(() => {
    let live = true
    const marked = books.filter((one) => (one.book.highlights ?? 0) > 0)
    void Promise.all(marked.map((one) => call<Mark[]>('pdf:highlights', one.book.src).then((rows) => (rows ?? []).map((mark) => ({ ...mark, one })))))
      .then((lists) => live && setKept(lists.flat()))
    return () => void (live = false)
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  const shown = useMemo(() => (all ? kept : kept?.slice(0, FIRST)) ?? [], [kept, all])
  if (!kept?.length) return null
  return (
    <motion.div data-reading-kept initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: still() ? 0 : 0.24, ease: EASE }} className="pt-2 pb-4">
      <Island title={`What you kept from ${name}`} actions={<span className="text-meta text-muted-foreground tabular-nums">{plural(kept.length, 'highlight')}</span>}>
        {shown.map((mark) => (
          <button key={mark.id} type="button" data-reading-kept-mark={mark.id} onClick={() => (chime('open'), openPdf(mark.one.book.src, mark.one.book.name, mark.page))}
            className="block w-full cursor-pointer px-4 py-3 text-left transition-colors hover:bg-accent/50">
            <span dir="auto" className="reading-kept-quote">{mark.quote}</span>
            {mark.note ? <span dir="auto" className="mt-1.5 block text-body text-foreground">{mark.note}</span> : null}
            <span className="mt-1.5 block text-meta text-muted-foreground">{mark.one.title} · p. {labelFor(mark.one.book.src, mark.page)}</span>
          </button>
        ))}
        {kept.length > FIRST ? (
          <button type="button" data-reading-kept-more onClick={() => (chime(all ? 'fold' : 'open'), setAll(!all))}
            className="block w-full cursor-pointer px-4 py-2.5 text-left text-control text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground">
            {all ? 'Show fewer' : `Show all ${num(kept.length)}`}
          </button>
        ) : null}
      </Island>
    </motion.div>
  )
}
