import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { chime } from '@/lib/sound'
import { call } from '@/lib/haligtree'
import { EASE, still } from '@/lib/motion'
import { openPdf } from '@/components/pdf/pdf-reader'
import { labelFor } from '@/components/pdf/pdf-labels'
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

/** A book's authors, each a link to their page in Sources (Books' own author page folded into it, cut list #83): the panel's "By" line. */
export function AuthorLinks({ line, onAuthor, className = '' }: { line: string; onAuthor: (name: string) => void; className?: string }): React.JSX.Element {
  const names = authorsOf(line)
  return (
    <p className={className}>
      {names.map((name, at) => (
        <span key={name}>
          {at ? <span className="text-muted-foreground"> and </span> : null}
          <Tip label={`${name} in Sources: their books, your notes on them`}>
            <button type="button" data-reading-author={name} onClick={() => (chime('page'), onAuthor(name))}
              className="cursor-pointer rounded-sm underline decoration-transparent underline-offset-4 transition-colors duration-150 hover:text-foreground hover:decoration-current">{name}</button>
          </Tip>
        </span>
      ))}
    </p>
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
