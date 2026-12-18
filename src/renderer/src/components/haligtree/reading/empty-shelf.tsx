import { addFromPicker } from '@/lib/media-files'
import { EXAMPLE } from '@/lib/examples'
import { chime } from '@/lib/sound'
import { Example } from '../example'
import { BookCard } from './book-card'
import type { Shelved } from './use-reading'

/** A few made-up books, public domain, as a shelf holds them: one finished, one being read, one on the list, one new. */
const exampleBooks = (): Shelved[] => ([
  ['Frankenstein', 'Mary Shelley', 1818, 'finished'],
  ['Hamlet', 'William Shakespeare', 1603, 'reading'],
  ['Meditations', 'Marcus Aurelius', 180, null],
  ['Pride and Prejudice', 'Jane Austen', 1813, 'want'],
  ['The Odyssey', 'Homer', null, 'reading'],
  ['Moby-Dick', 'Herman Melville', 1851, null]
] as const).map(([title, author, year, status], at): Shelved => {
  const src = `${EXAMPLE}book-${at}.epub`
  const entry = {
    src, name: `${title}.epub`, title: title as string, author: author as string, pages: null, page: null, ribbon: null, readAt: null,
    addedAt: new Date(Date.now() - at * 86_400_000).toISOString(), highlights: 0, gems: 0, bytes: null, finishBy: null, held: 0,
    format: 'epub' as const, status: status as Shelved['status'], progress: status === 'finished' ? 1 : null, finishedAt: null,
    genre: null, genreByApp: false, suggestedGenre: null, year: year as number | null, decade: null, originalTitle: null, collections: []
  }
  return { book: entry, entry, title: title as string, format: 'EPUB', status: entry.status, fresh: !status, collections: [] }
})

/** The page with no books, as every list's first visit: the shelf as it will look, with a few made-up covers, and the one thing to do. */
export function EmptyLibrary(): React.JSX.Element {
  // Books' column sets its covers on the words' edge, 20px in; the example, as on every other page, stands on the page's
  // own edge under the toolbar (DESIGN-LANGUAGE.md, Left edge), and its covers on its words' edge, as Queue's rows are.
  // Its button is live: covers made up, the way to add a real one is not.
  return (
    <div className="-mx-5">
      <Example tryIt={<><strong><button type="button" data-reading-add onClick={() => (chime('open'), void addFromPicker())} className="cursor-pointer text-foreground underline decoration-foreground/25 underline-offset-4 hover:decoration-foreground/60">add a book</button>: a PDF or an EPUB, or drop one on this page.</strong> It stands here with its cover, ready to read.</>}>
        <div className="reading-grid px-[var(--list-ink)] pt-6">
          {exampleBooks().map((one) => <BookCard key={one.book.src} one={one} picked={false} onPick={() => undefined} />)}
        </div>
      </Example>
    </div>
  )
}
