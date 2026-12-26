import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { CalendarDays, Shuffle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { haligtree, useLive, type Settings } from '@/lib/haligtree'
import { renameBook, useShelf } from '@/lib/books'
import { onboarding, type Setup } from '@/lib/onboarding'
import { SANDBOX } from '@/lib/sandbox'
import { chime } from '@/lib/sound'
import { dated, dayjs } from '../../../../main/dates'
import { DatePicker } from './date-picker'
import { HashField } from './hash-field'
import { ReaderCard, drawBookName, seedOf } from './reader-card'
import { refuse, toast } from './ui'
import { applySetup } from './welcome-you'
import { riseIn, type RiseIn } from './welcome-yours'
import type { PageProps, PageWords } from './welcome-page'
import students from '@/assets/welcome-people/students.webp'
import researchers from '@/assets/welcome-people/researchers.webp'
import writers from '@/assets/welcome-people/writers.webp'
import readers from '@/assets/welcome-people/readers.webp'
import curious from '@/assets/welcome-people/curious.webp'
import apps from '@/assets/welcome-people/apps.webp'

/**
 * Page 4 of the welcome, Make it yours: the book's name (the one thing asked for before going on), what is on your
 * mind (the first note), who you are, what you used before, a first tag and a goal, all on one page, beside the book's
 * real cover changing as you type. Every answer is kept as it is given (onboarding.ts, setup), as the old welcome's
 * questions kept them; leaving the page names the book and acts on the answers (applySetup: the goal and its card).
 */
export const WORDS: PageWords = { kicker: 'Your book', title: 'Make it yours.', line: 'Its name goes on the cover. The rest sets up your first day. Change any of it later.' }

/** "My book" is no one's name: a book still called it starts unnamed. */
const DEFAULT_BOOK = 'My book'
const NO_SETUP: Setup = { use: null, from: [], space: null, exam: null, goal: null, goalBy: null }

/** Who you are, each with its one line: the problem Haligtree is for, in that person's words. `use` is what Haligtree is set up for. */
const WHO: { id: string; name: string; face: string; says: string; use: NonNullable<Setup['use']> }[] = [
  { id: 'students', name: 'Students', face: students, says: 'Three courses of reading, and the first is gone by exam week.', use: 'study' },
  { id: 'researchers', name: 'Researchers', face: researchers, says: 'Two hundred PDFs, and no way back to the page a claim came from.', use: 'study' },
  { id: 'writers', name: 'Writers', face: writers, says: 'The research in one app, the draft in another, and nothing between them.', use: 'writing' },
  { id: 'readers', name: 'Readers', face: readers, says: 'Every book underlined, and not one line you could quote a month later.', use: 'writing' },
  { id: 'curious', name: 'The curious', face: curious, says: 'Notes on everything, and all of it rots in a pile.', use: 'life' },
  { id: 'apps', name: 'Too many apps', face: apps, says: 'Notes here, tasks there, cards in a third app, and you are the glue.', use: 'work' }
]
const FROM = ['Obsidian', 'Notion', 'Apple Notes', 'Anki', 'Paper', 'Nothing yet']
/** The apps whose notes can be brought in later in the welcome (Your notes); paper and nothing bring none. */
const brings = (from: string[]): string[] => from.filter((one) => FROM.includes(one) && one !== 'Paper' && one !== 'Nothing yet')
const listed = (names: string[]): string => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0])

/** What the page did as it was left (the first note kept, the answers acted on), one leaving after another, so a goal is never made twice. */
let settling: Promise<unknown> = Promise.resolve()

/** The letters of an offered name that fit before its two buttons at the field's full size. */
const FITS = 18
// The labels and the line under each field, as the mock-up sets them: 13px labels beside, 12px lines under.
const LABEL = 'pt-[0.5625rem] text-[0.8125rem] font-medium text-(--mf-wl-body)'
// Every line under a field keeps one line's height whatever it says, so nothing below it moves (the owner: "dont like
// that content is pushed up and down there").
const HINT = 'mt-[0.3125rem] h-[1.05rem] overflow-hidden text-[0.75rem] leading-[1.4] whitespace-nowrap text-(--mf-wl-body)'
// A field as a line to write on: a rule under it that takes the accent while you are in it.
const UNDER = 'border-b border-foreground/25 transition-[border-color,box-shadow] duration-150 focus-within:border-primary focus-within:shadow-[0_1px_0_var(--primary)]'
const INPUT = 'block w-full min-w-0 bg-transparent py-[0.375rem] text-[0.9375rem] text-foreground outline-none placeholder:text-(--mf-wl-quiet)'

export function BookPage({ still, onReady }: PageProps): React.JSX.Element {
  const shelf = useShelf()
  const settings = useLive(haligtree.settings, null as Settings | null)
  // The name offered, drawn as a reader card's title is ("Chapel of Anticipation"); "Draw another" draws the next.
  const [drawn, setDrawn] = useState(() => drawBookName())
  const offered = useRef(new Set([drawn]))
  // A book already named (the welcome played again) starts with its name; otherwise with the drawn one, filled in, so
  // “Continue” is never held back by a name you would have kept anyway (the owner, 26 Dec). Emptied, it needs one again.
  const own = shelf && shelf.current !== 'sandbox' && shelf.name !== DEFAULT_BOOK ? shelf.name : ''
  const [typed, setTyped] = useState<string | null>(null)
  const name = typed ?? (own || drawn)
  const named = !!name.trim()
  useEffect(() => onReady?.(named), [named]) // eslint-disable-line react-hooks/exhaustive-deps
  const shown = name.trim() || drawn
  // A book with a card of its own keeps it; a new one takes the card of the name drawn for it, kept once the page is
  // left. It follows the drawn name, never what you type: a cover that changed with every letter (the owner, 26 Dec:
  // "why does me typing every character change the drawing"); “Draw another” draws a new card with the new name.
  const seed = settings?.readerSeed ?? seedOf(drawn)

  // The answers, as kept: read once, written at each change, as the old welcome's questions wrote them.
  const [setup, setSetup] = useState<Setup>(NO_SETUP)
  const latest = useRef(setup)
  // Until the kept answers are read, there is nothing of this page's to keep: acted on before then, the empty answers
  // would be written over the kept ones (a page left at once, or StrictMode's first unmount in development).
  const loaded = useRef(false)
  const change = (patch: Partial<Setup>): void => {
    const next = { ...latest.current, ...patch }
    latest.current = next
    setSetup(next)
    void onboarding.set({ setup: next })
  }
  const [mind, setMind] = useState('')
  const kept = useRef('')
  const [hovered, setHovered] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    void onboarding.state().then(async (now) => {
      if (!live) return
      const answers = { ...NO_SETUP, ...now.setup }
      latest.current = answers
      loaded.current = true
      setSetup(answers)
      // A welcome played again: the thought kept the first time is back in its field, never a blank one.
      const firstId = answers.made?.firstId
      if (!firstId) return
      const line = (await window.api.captures.list()).find((one) => one.id === firstId)?.label.split('\n')[0].trim()
      if (!live || !line) return
      kept.current = line
      setMind((was) => was || line)
    })
    return () => void (live = false)
  }, [])

  // The first note: made once from what is on your mind, changed in place if the words change.
  const mindNow = useRef(mind)
  mindNow.current = mind
  const keepMind = async (): Promise<void> => {
    const line = mindNow.current.trim()
    if (!line || line === kept.current) return
    kept.current = line
    const body = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: line }] }] }
    const firstId = latest.current.made?.firstId
    if (firstId) await window.api.captures.save(firstId, { body })
    else change({ made: { ...latest.current.made, firstId: await window.api.captures.create({ kind: 'note', body }) } })
  }

  // Leaving the page: the book takes its name (and a new book its card), the first note is kept, and the answers are
  // acted on (the goal made, its card put out), once, from the answers as they are now.
  const leaving = useRef({ name, named, seed, shelf, settings })
  leaving.current = { name: name.trim(), named, seed, shelf, settings }
  useEffect(() => () => {
    const { name: title, named: isNamed, seed: card, shelf: books, settings: now } = leaving.current
    if (books && isNamed && !SANDBOX && books.current !== 'sandbox') {
      if (now && now.readerSeed === undefined) void haligtree.setSettings({ readerSeed: card })
      if (title !== books.name) void renameBook(books.current, title)
    }
    if (!loaded.current) return
    settling = settling.then(async () => {
      await keepMind()
      await onboarding.set({ setup: await applySetup(latest.current) })
    }).catch(() => toast('Your answers are kept, but the goal could not be made just now. Add it any time on your Goals page.', undefined, 'warning'))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const keep = (): void => (chime('tap'), setTyped(drawn))
  const draw = (): void => {
    chime('anew')
    const next = drawBookName(Math.random, drawn)
    offered.current.add(next)
    setDrawn(next)
    // A drawn name kept is swapped for the new one; your own name stays, and only the offer changes.
    if (named && offered.current.has(name)) setTyped(next)
  }

  const who = WHO.find((one) => one.id === (hovered ?? setup.who)) ?? null
  const brought = brings(setup.from)
  // Each row rises in after the one above, as the mock-up's do; motion off, all are simply there.
  const rise = (n: number): RiseIn => riseIn(still, n)

  return (
    // The frame sets the page on the header's edge (welcome.tsx); the rows are set close (1rem apart) so all six and the
    // cover fit under the header at the welcome's smallest window, 1100 by 748, with nothing under the footer.
    <div data-welcome-page="book" className="flex w-full items-start justify-between gap-10">
      {/* Wide enough that the six apps under “Before, you used” stand on one line. */}
      <div className="grid w-[min(42rem,100%)] grid-cols-[7rem_minmax(0,1fr)] gap-x-4 gap-y-4">
        <motion.label {...rise(0)} htmlFor="mf-book-name" className={LABEL}>Its name</motion.label>
        <motion.div {...rise(0)} className="relative">
          {/* Written in the pen's hand, as the owner signs a new book inside its cover. */}
          <input id="mf-book-name" data-welcome-book-name autoFocus spellCheck={false} aria-required value={name} placeholder={drawn} maxLength={60}
            onChange={(event) => setTyped(event.target.value)}
            // Room kept on the right for the buttons there: “Keep this name” goes once it has one, and the name takes its room.
            className={`${INPUT} ${UNDER} h-11 ${named ? 'pr-32' : 'pr-60'} text-[1.5625rem] leading-none [font-family:'Haligtree_Signature',cursive] placeholder:text-[color-mix(in_oklab,var(--foreground)_45%,var(--background))]`}
            // A name only offered is lighter than one written, and is whole: a long one is written smaller, so the buttons never cut it.
            style={named || drawn.length <= FITS ? undefined : { fontSize: `${(1.5625 * FITS) / drawn.length}rem` }} />
          <div className="absolute top-[0.4375rem] right-0 flex items-center gap-1">
            {!named && <Button data-name-keep variant="outline" size="sm" className="cursor-pointer" onClick={keep}>Keep this name</Button>}
            <Button data-name-draw variant="ghost" size="sm" className="cursor-pointer text-(--mf-wl-body)" onClick={draw}><Shuffle strokeWidth={1.9} />Draw another</Button>
          </div>
          <p data-name-hint className={HINT}>{!named ? 'Keep it, draw another or write your own. It needs a name.' : offered.current.has(name) ? 'Drawn for you. Keep it, draw another or write your own.' : 'It goes on the cover. Change it any time.'}</p>
        </motion.div>

        <motion.label {...rise(1)} htmlFor="mf-book-mind" className={LABEL}>On your mind</motion.label>
        <motion.div {...rise(1)}>
          <input id="mf-book-mind" data-welcome-first value={mind} maxLength={400} placeholder="What have you been thinking about lately?"
            onChange={(event) => setMind(event.target.value)} onBlur={() => void keepMind()}
            className={`${INPUT} ${UNDER}`} />
          <p className={HINT}>It becomes the first note in your book.</p>
        </motion.div>

        <motion.div {...rise(2)} className={LABEL}>You are</motion.div>
        <motion.div {...rise(2)}>
          {/* Spread across the field, each face as wide as its name: squeezed, “The curious” ran into “Too many apps”. */}
          <div role="radiogroup" aria-label="You are" className="flex justify-between gap-2" onPointerLeave={() => setHovered(null)}>
            {WHO.map((one) => {
              const on = one.id === setup.who
              return (
                <button key={one.id} type="button" role="radio" aria-checked={on} data-who={one.id}
                  onPointerEnter={() => setHovered(one.id)} onFocus={() => setHovered(one.id)} onBlur={() => setHovered(null)}
                  onClick={() => (chime('tap'), change(on ? { who: null, use: null } : { who: one.id, use: one.use }))}
                  className="group flex min-w-[3.875rem] shrink-0 cursor-pointer flex-col items-center gap-[0.3125rem] outline-none active:scale-[0.97]">
                  <img src={one.face} alt="" draggable={false}
                    className={`h-[3.625rem] w-[2.875rem] rounded-[3px] object-cover transition-[filter,opacity,translate] duration-200 group-hover:-translate-y-0.5 group-focus-visible:-translate-y-0.5 ${on ? '' : 'opacity-55 [filter:grayscale(1)_sepia(.15)]'}`} />
                  <span className={`text-[0.71875rem] whitespace-nowrap ${on ? 'font-semibold text-foreground' : 'font-medium text-(--mf-wl-body)'}`}>{one.name}</span>
                </button>
              )
            })}
          </div>
          {/* The line for the face pointed at, else the one picked: one line, its room kept when there is none. */}
          <p data-who-says className="mt-2 h-[1.15rem] overflow-hidden text-[0.8125rem] leading-[1.4] whitespace-nowrap text-foreground">{who?.says}</p>
        </motion.div>

        <motion.div {...rise(3)} className={LABEL}>Before, you used</motion.div>
        <motion.div {...rise(3)}>
          <div className="flex gap-1.5 pt-[0.1875rem]">
            {FROM.map((app) => {
              const on = setup.from.includes(app)
              // Nothing yet stands alone; anything else takes it away.
              const next = on ? setup.from.filter((one) => one !== app) : app === 'Nothing yet' ? [app] : [...setup.from.filter((one) => one !== 'Nothing yet'), app]
              return (
                <button key={app} type="button" aria-pressed={on} data-from={app} onClick={() => (chime('tap'), change({ from: next }))}
                  className={`cursor-pointer rounded-md border px-2 py-1.5 text-[0.78125rem] whitespace-nowrap font-medium transition-[background-color,border-color,color,scale] duration-150 active:scale-[0.97] ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-foreground/20 text-foreground hover:bg-foreground/[0.05]'}`}>
                  {app}
                </button>
              )
            })}
          </div>
          <p data-from-hint className={HINT}>{brought.length ? `Your ${listed(brought)} notes come in a few pages on, links and all.` : 'You start with an empty book and one note.'}</p>
        </motion.div>

        <motion.label {...rise(4)} htmlFor="mf-book-tag" className={LABEL}>Your first tag</motion.label>
        <motion.div {...rise(4)} className={UNDER}>
          <HashField id="mf-book-tag" hint={false} value={setup.space ?? ''} maxLength={41} placeholder="a subject you keep coming back to"
            onChange={(tag) => change({ space: tag.replace(/-+$/, '') || null })}
            className="w-full py-[0.375rem] text-[0.9375rem] text-foreground [&_[data-hash]]:text-primary" inputClassName="placeholder:text-(--mf-wl-quiet)" />
        </motion.div>

        <motion.label {...rise(5)} htmlFor="mf-book-goal" className={LABEL}>A goal</motion.label>
        <motion.div {...rise(5)}>
          <div className={`flex items-center gap-2.5 ${UNDER}`}>
            <input id="mf-book-goal" value={setup.goal ?? ''} maxLength={120} placeholder="Read twelve books"
              onChange={(event) => change({ goal: event.target.value || null })} className={INPUT} />
            {/* The day it is for: with none, it is counted three months from today (applySetup). */}
            <DatePicker value={setup.goalBy} placeholder="Add a date" suggest={['in 1 month', 'in 3 months', 'in 6 months']}
              onChange={(goalBy) => (goalBy && dayjs(goalBy).isBefore(dayjs(), 'day') ? refuse('Pick a day from today on') : change({ goalBy }))}
              className="h-7 shrink-0 cursor-pointer gap-1.5 rounded-md px-2 text-[0.78125rem] font-medium text-(--mf-wl-body) hover:bg-foreground/[0.06] active:scale-[0.97]">
              <CalendarDays className="size-3.5" strokeWidth={1.9} />{setup.goalBy ? `by ${dated(setup.goalBy, 'D MMM YYYY')}` : 'Add a date'}
            </DatePicker>
          </div>
          <p className={HINT}>It counts down on your desktop, so it stays in sight.</p>
        </motion.div>
      </div>

      {/* The book's real cover, standing as it will on the shelf: the name as typed, faded while it is only offered. */}
      <motion.figure className="flex w-[17.5rem] shrink-0 flex-col items-center"
        initial={still ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.2, 0.7, 0.2, 1], delay: 0.2 }}>
        <div aria-live="polite" data-book-cover className="transition-opacity duration-200" style={{ opacity: named ? 1 : 0.45 }}>
          <ReaderCard seed={seed} named={shown} bare watching={!still} />
        </div>
        <figcaption className="mt-1 text-center text-[0.78125rem] leading-[1.45] text-(--mf-wl-body)">Its cover, as it will stand on your shelf. It changes as you type.</figcaption>
      </motion.figure>
    </div>
  )
}
