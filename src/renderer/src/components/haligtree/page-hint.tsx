import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Lightbulb, X } from 'lucide-react'
import { chime, onCue, type Cue } from '@/lib/sound'
import { EASE, shift, useFirstVisit } from '@/lib/motion'
import { onboarding, playWelcome, useOnboarding } from '@/lib/onboarding'
import { SANDBOX, enterSandbox } from '@/lib/sandbox'
import { useLive, haligtree, type Settings } from '@/lib/haligtree'
import { useAnyNoteOpen } from '@/lib/notes'
import { splitLead } from './lead'
import { Tip, Typed, toast } from './ui'
import { Button } from '@/components/ui/button'
import { useCornerDock } from '@/lib/layer-watch'
import { useBeforePaint } from '@/lib/before-paint'
import { APP_NAME } from '../../../../main/name'

/**
 * One quiet line the first time you reach a page, set in under the window's
 * title rather than floating over it: what the page is for, in a sentence.
 * Shown once: leaving the page, or Got it, puts it away for good; “No more tips” puts every one away. Settings can bring them all back.
 * Not while the welcome is up, and not in safe mode.
 *
 * Someone who used Haligtree before the welcome existed sees, once, in the same
 * place, that there is a welcome and a sandbox to try.
 */
/** The one way a note goes, said alike on the Inbox, Gems and Writing, in their lines and their empty pages. */
export const LIFECYCLE = 'Catch it in the Inbox, keep the best as gems, write it out as a page.'

const HINTS: Record<string, string> = {
  inbox: `**Everything you catch waits here.** ${LIFECYCLE} In “Go through…”, “Tidy” tags them once a day; once a week, “Decide” what to keep.`,
  review: '**Cards come back as you start to forget them.** Space turns one over; 1 if it did not come, 3 or Space again if it did.',
  day: '**A page a day, a week, a month and a year.** Write a line, and what you caught, finished and reviewed gathers underneath; Day, Week, Month and Year switch between them.',
  today: `**Type a task the way you would say it.** ${APP_NAME} reads the when in ‘call Mum friday 6pm’. The same tasks are in your Journal and the Calendar.`,
  goals: '**A day you are aiming for, and the road of days to it.** Log what you did, and a small card on your screen keeps it in sight.',
  nuggets: `**Gems are the notes you chose to keep.** ${LIFECYCLE} They come back as hints, and as Review cards once you give one a question. Right-click “Gems” in the sidebar and “Start a list” for ready ones: Overheard, Scents, Interesting names.`,
  queue: '**What you mean to read next, in order.** Add a note from its menu or drag it onto “Queue” in the sidebar; “Start reading” goes through them one after another.',
  reading: '**The books and papers you read: in hand, next, and finished.** Right-click a spine or a cover to pin it, put it on your Want to Read list or mark it finished; on “Shelf”, press a spine and your books slide past you.',
  tags: '**Every #tag has a page.** Give it a colour, or a date to be ready by.',
  home: '**What is coming back to you today.** Under it, shelves of what you kept.',
  matrix: '**Your tasks by urgent and important.** Drag one to another square to change it.',
  routines: '**What you do again and again.** Write ‘every week’ as you type a task, and it comes round.',
  later: '**For what has no day yet.** Say ‘this month’, ‘this year’ or ‘someday’ as you type it, and it waits here.',
  upcoming: '**Every task after today, day by day, then the ones with no date.** T, M or W on a row moves it to today, tomorrow or next week.',
  stats: `**How you have been using ${APP_NAME}, in plain figures.** Each tab is one span: “At a glance” today and this week, “Your month” and “Your year” the calendar month and year.`,
  map: '**Every note you linked, as dots joined by lines.** Type @ in a note to link it.',
  feed: '**Your own notes, coming back as a feed.** Each day a new mix from what you kept: gems, quotes, pictures, pages and Journal days a week old, with a card to answer now and then. Nothing in it comes from outside your book.',
  calendar: '**Your days, with your tasks on them.** Double-click a day to add to it. Drag a task from “Unscheduled”, in the left panel (point at the left edge), onto a day or an hour; the same tasks are in Tasks and your Journal.',
  sources: '**The people and books your notes cite.** Each has a page with their words and what cites them; type @ and a name in a note to add one.',
  discarded: '**What you moved to the Bin.** “Restore” puts a note back where it was; “Hold to empty” deletes them for good.',
  archived: '**Notes kept out of sight, never deleted.** Right-click any note and choose “Archive” to send it here.',
  lookups: '**Looked up: questions answered at once.** Each word or term you looked up, with its meaning from the dictionary or Wikipedia. One that does not satisfy, “Keep asking” makes an open question, with what you found as its first clue.',
  articles: `**Pages are longer pieces in your own words, one idea each.** ${LIFECYCLE} Start one with “New page”, or in Gems select a few with X, then “Start a page”.`
}

/** The pages with no line of their own above, said as briefly. */
const ALSO: Record<string, string> = {
  questions: 'What you keep wondering about, each one collecting clues',
  weekpage: 'This week on one page: what you wrote, did and kept',
  monthpage: 'This month on one page: what you wrote, did and kept',
  yearpage: 'Your seasons of life, month by month',
  media: 'Every picture, PDF and recording your notes keep',
  alltasks: 'Every task, with a day or not, in one list',
  powers: `Every power ${APP_NAME} keeps out of sight, with a way to try it`
}
/** What a page is for, in one short sentence: its line's bold lead, for ⌘K's “Go to” rows. */
export const pageSaid = (page: string): string => HINTS[page]?.match(/\*\*(.+?)\.?\*\*/)?.[1] ?? ALSO[page] ?? ''

/**
 * What doing a page's thing sounds like: the first time you do it with its
 * line still up, the line says "You've got it" for a moment and folds away,
 * put away for good as Got it would.
 */
const LEARNED: Record<string, Cue[]> = {
  inbox: ['promote', 'resolve', 'away', 'shelve', 'hold', 'tidied', 'sifted'],
  review: ['again', 'hard', 'good', 'easy'],
  today: ['noted', 'done'],
  upcoming: ['noted', 'done', 'later'],
  later: ['noted', 'done', 'later'],
  routines: ['noted', 'done'],
  matrix: ['noted', 'done', 'move'],
  goals: ['logged', 'mark', 'goal'],
  tags: ['tag', 'retag'],
  articles: ['promote']
}
/** How long "You've got it" stays before the line folds away. */
const GOT_IT_MS = 1500

/**
 * Day, Week, Month and Year share one bar, so they share one line: up on all
 * four or none. A line on Day alone pushed the bar down there and nowhere
 * else, and switching made it jump.
 */
const SAME_LINE: Record<string, string> = { weekpage: 'day', monthpage: 'day', yearpage: 'day' }

/** Pages of notes: their line is not shown while one of their notes is open. */
const LISTS = ['inbox', 'nuggets', 'articles', 'questions', 'goals', 'tags']

/** Said once a launch in the sandbox, in this line's place: shown on the page you arrive on, gone from the next. */
let arrived = false

export function PageHint({ page: shown }: { page: string }): React.JSX.Element | null {
  const page = SAME_LINE[shown] ?? shown
  const state = useOnboarding()
  const latest = useRef(state)
  latest.current = state
  // Into the sandbox: where you are and that your notes are safe, docked
  // under the top bar rather than a toast over the page, then out of the way.
  // Never folded away on a timer: that pulled the page you were reading up
  // under you, so it stays till Got it or the next page, which opens without it.
  const [arrivedOn, setArrival] = useState(() => (SANDBOX && !arrived ? shown : null))
  const arrival = arrivedOn === shown
  useEffect(() => void (arrivedOn && ((arrived = true), shown !== arrivedOn && setArrival(null))), [arrivedOn, shown])
  const settings = useLive(haligtree.settings, null as Settings | null)
  const noteOpen = useAnyNoteOpen()
  // The sidebar's corner, over the Sandbox menu that holds the way back: where the arrival is said when the sidebar shows.
  const dock = useCornerDock()
  // Put away here at once, before the main process has said so.
  const [gone, setGone] = useState<string[]>([])
  // The page's thing just done, with its line up: "You've got it", then away.
  const [got, setGot] = useState<string | null>(null)
  const showing = useRef<(() => void) | null>(null)
  useEffect(() => {
    const learned = (): void => {
      if (!showing.current) return
      const put = showing.current
      showing.current = null
      setGot(page)
      setTimeout(put, GOT_IT_MS)
    }
    // Home's line offers the tour: gone through to its end, the line has done its job. It is hidden while the
    // tour runs, so it is put away as it is, not learned.
    const toured = (): void => {
      const now = latest.current
      if (page !== 'home' || !now || now.hintsSeen.includes('home')) return
      setGone((was) => [...was, 'home'])
      void onboarding.set({ hintsSeen: [...now.hintsSeen, 'home'] })
    }
    window.addEventListener('haligtree:toured', toured)
    const off = onCue((cue) => void (LEARNED[page]?.includes(cue) && learned()))
    return () => (off(), window.removeEventListener('haligtree:toured', toured))
  }, [page])
  // Only the page's own line, while it is up, can be learned: set again below when it is.
  showing.current = null
  const busy = (): boolean => document.documentElement.hasAttribute('data-welcoming') || document.documentElement.hasAttribute('data-touring')
  const [welcomeUp, setWelcomeUp] = useState(busy)
  // An example on the page already says what it is for and what to try: never both at once.
  const example = (): boolean => document.documentElement.hasAttribute('data-example-on')
  const [exampleUp, setExampleUp] = useState(example)
  useEffect(() => {
    const watch = new MutationObserver(() => (setWelcomeUp(busy()), setExampleUp(example())))
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-welcoming', 'data-touring', 'data-example-on'] })
    return () => watch.disconnect()
  }, [])
  // Taught by the example instead: the page's line is put away for good, so it never comes after to say it again.
  const text = HINTS[page]
  const waiting = !!text && !!state && (state.welcomed || state.sandbox) && state.pageHints && !state.hintsSeen.includes(page) && !gone.includes(page)
  useEffect(() => {
    if (!exampleUp || !waiting || !state) return
    setGone((was) => [...was, page])
    void onboarding.set({ hintsSeen: [...state.hintsSeen, page] })
  }, [exampleUp, waiting, page]) // eslint-disable-line react-hooks/exhaustive-deps
  // Said once: a page's line shown on a visit is put away for good when you leave that page, Got it or not. It came
  // back on every visit until dismissed, page by page, the same banner taking the foot of each list (3 Dec pass).
  // Marked on the change of page, never in an effect's cleanup (StrictMode runs those at once, in the dev app).
  // Seen means on screen long enough to read (2 s): a page passed through on the way somewhere (⌘[, a reload landing on
  // it before a click away) keeps its line for the next real visit.
  const shownOn = useRef<{ page: string; at: number } | null>(null)
  useEffect(() => {
    const was = shownOn.current
    if (was?.page !== page || !waiting) shownOn.current = waiting ? { page, at: Date.now() } : null
    const now = latest.current
    if (!was || was.page === page || Date.now() - was.at < 2000 || !now || now.hintsSeen.includes(was.page)) return
    setGone((all) => [...all, was.page])
    void onboarding.set({ hintsSeen: [...now.hintsSeen, was.page] })
  }, [page, waiting])
  const allOff = (): void => (chime('fold'), void onboarding.set({ pageHints: false }).then(() => toast('No more tips. “What pages are for” in Settings brings them back', () => void onboarding.set({ pageHints: true }))))
  if (arrival && !welcomeUp && dock) {
    // In the sidebar's corner, over "Sandbox" at its foot, where "Back to my notes" is: said under the page, it stood
    // where a note's thought bar stands, a second bar at the foot of a Journal that has none (13 Dec frames).
    return createPortal(
      <div role="note" data-sandbox-arrival className="mb-3 flex flex-col gap-2 rounded-lg bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] px-3 py-2.5 text-control leading-snug animate-in fade-in-0 duration-300">
        <p className="text-(--mf-muted-strong)"><b className="font-medium text-foreground">You’re in the sandbox:</b> a peek into someone else’s book. Try anything; your own notes are safe. “Back to my notes” is in the Sandbox menu below.</p>
        <Button variant="secondary" size="sm" className="self-start" onClick={() => (chime('tap'), setArrival(null))}>Got it</Button>
      </div>,
      dock
    )
  }
  if (arrival && !welcomeUp) {
    return (
      <Line name="sandbox-arrival" onDone={() => (chime('tap'), setArrival(null))} done="Got it">
        <strong>You’re in the sandbox: a peek into someone else’s book.</strong> Their reading, films, questions and goals. Look around and try anything; your own notes are safe.
      </Line>
    )
  }
  if (!state || !settings || welcomeUp || settings.safeMode) return null

  // Here before the welcome: told about it once.
  if (state.news && !gone.includes('news')) {
    const done = (): void => {
      setGone((was) => [...was, 'news'])
      void onboarding.set({ newsSeen: true })
    }
    return (
      <Line name="news" onDone={done} done="Not now">
        <strong>New: a welcome tour, and a sandbox.</strong> The sandbox is a peek into someone else’s book, to try anything in, apart from your notes.{' '}
        <button type="button" onClick={() => (done(), playWelcome())} className="font-medium text-foreground underline decoration-foreground/25 underline-offset-4 hover:decoration-foreground/60">Show the welcome</button>
        {' or '}
        <button type="button" onClick={() => {
          done()
          chime('scene')
          toast(`Opening the sandbox. ${APP_NAME} restarts in a moment.`, undefined, 'info')
          void enterSandbox().catch(() => toast('The sandbox could not open just now.', undefined, 'warning'))
        }} className="font-medium text-foreground underline decoration-foreground/25 underline-offset-4 hover:decoration-foreground/60">open the sandbox</button>.
      </Line>
    )
  }

  if (exampleUp) return null
  // A list's line is about the list: not over a note open on it.
  if (noteOpen && LISTS.includes(page)) return null
  // Home has Getting started under it while that is there: one guide at a time.
  if (page === 'home' && !state.sandbox && !state.hidden && !state.doneAt) return null
  // The sandbox is never welcomed (it has its own way in), but its pages say what they are for too.
  const seen = !text || !(state.welcomed || state.sandbox) || !state.pageHints || state.hintsSeen.includes(page) || gone.includes(page)
  const put = (): void => {
    setGone((was) => [...was, page])
    void onboarding.set({ hintsSeen: [...state.hintsSeen, page] })
  }
  const done = (): void => (chime('tap'), put())
  showing.current = seen || got === page ? null : put
  // The lead-in is there with the line, so it reads at a glance; the rest types in after it.
  const { lead, rest } = splitLead(text ?? '')
  // Folded away as it goes (Got it, or learned), rather than vanishing. Not on
  // a change of page: the last page's line folding under the next pulled the
  // new page up as it opened, so that one is simply gone with its page.
  return (
    <AnimatePresence key={page} initial={false}>
      {!seen && (
        <Line key={page} name={page} onDone={done} done="Got it" learned={got === page} onOff={allOff}>
          {/* What was got, said with it: "You've got it." alone named nothing (the reader of 13 Dec's sheets). */}
          {got === page ? <><strong>You’ve got it:</strong> <span className="text-muted-foreground">{lead.charAt(0).toLowerCase() + lead.slice(1)}</span></> : <>
          <strong>{lead}</strong> <Typed text={rest} delay={0} within={220} />
          {/* Home's line: the five-stop tour, again. */}
          {page === 'home' && <>{' '}<button type="button" onClick={() => (chime('tap'), window.dispatchEvent(new CustomEvent('haligtree:tour-stops')))} className="font-medium text-foreground underline decoration-foreground/25 underline-offset-4 hover:decoration-foreground/60">Show me around</button></>}
          </>}
        </Line>
      )}
    </AnimatePresence>
  )
}

/**
 * Lines said once in place, near what they explain rather than under a page's
 * title: shown the first time their thing is on screen, put away for good by
 * Got it, back with the rest from Settings › Help. `after`: another line that
 * must have been put away first, so the page never speaks twice at once.
 */
const ONCE: Record<string, { text: string; after?: string }> = {
  // The first deck with a card due: what "due" means, in the Review line's voice.
  'deck-due': { text: '**A card comes back as you start to forget it.** When it’s back, it’s due.', after: 'review' },
  // The first project: how it differs from a folder, said where projects are made (the owner, 25 Nov).
  'projects-folders': { text: '**Folders keep your notes.** Projects get things done, with tasks and a date when they’re finished.' },
  // The first board: what its lists and cards are, and its keys, which nothing else on it shows.
  board: { text: '**Each heading is a list, each bullet under it a card.** Arrows or H J K L pick a card, X ticks it, ↵ edits it, N adds one, ⌥ and an arrow carries it, ⌫ deletes it; R renames a list, F folds it, ⌥⇧ and an arrow moves it. Right-click a card or a list for the rest.' }
}

export function OnceHint({ name, when, plain = false, said, after, seenOnShow = false }: { name: string; /** Its thing is on screen. */ when: boolean; /** Over a list, among its rows: the list's own words (body size), its box on the list's box edge, never the page's serif. */ plain?: boolean; /** Its words, where the line is not one of ONCE's (a list's drag line, by list). */ said?: string
  /** A line that waits until this one is put away: the page's own line, so the two never speak at once (one voice). */
  after?: string
  /** Seen once is enough: put away for good the first time it shows (it stays up there until left), so it never comes
   *  back on the next list of its kind (the owner, 26 Nov: the drag line again on every folder opened). */
  seenOnShow?: boolean }): React.JSX.Element | null {
  const state = useOnboarding()
  const settings = useLive(haligtree.settings, null as Settings | null)
  const [gone, setGone] = useState(false)
  const once = said ? { text: said, after } : ONCE[name]
  const due = !!once && when && !gone && !!state && !!settings && !settings.safeMode && (state.welcomed || state.sandbox) && state.pageHints
    && !state.hintsSeen.includes(name) && (!once.after || state.hintsSeen.includes(once.after))
    && !document.documentElement.hasAttribute('data-welcoming') && !document.documentElement.hasAttribute('data-touring')
  // Shown once: noted as seen at once, and kept up here while this list stays.
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (!due || !seenOnShow || held) return
    setHeld(true)
    void onboarding.state().then((now) => onboarding.set({ hintsSeen: [...now.hintsSeen.filter((one) => one !== name), name] }))
  }, [due, seenOnShow, held, name])
  const shown = due || (held && when && !gone)
  const done = (): void => {
    chime('tap')
    setGone(true)
    void onboarding.state().then((now) => onboarding.set({ hintsSeen: [...now.hintsSeen.filter((one) => one !== name), name] }))
  }
  const { lead, rest } = splitLead(once?.text ?? '')
  return (
    <AnimatePresence initial={false}>
      {shown && (
        <Line key={name} name={name} onDone={done} done="Got it" plain={plain}>
          <strong>{lead}</strong> <Typed text={rest} delay={0} within={220} />
        </Line>
      )}
    </AnimatePresence>
  )
}

function Line({ name, children, onDone, done, learned = false, plain = false, onOff }: { name: string; children: React.ReactNode; onDone: () => void; done: string; /** Just done for the first time: the line says so, with no button. */ learned?: boolean; plain?: boolean
  /** Every page's line put away at once (Settings › Help brings them back): one word, not one Got it per page. */
  onOff?: () => void }): React.JSX.Element {
  // A beat after the page, every time: there with the first paint it read as
  // part of the furniture, and was skipped. Its room is kept from the start, so
  // nothing moves when it comes; with Motion off it is simply there.
  const first = useFirstVisit(`hint:${name}`)
  const [enter] = useState(() => document.documentElement.dataset.motion !== 'off' && !matchMedia('(prefers-reduced-motion: reduce)').matches)
  // Cut to two lines in a short window, the whole sentence is a point away, in its tip: cut with "…" it never finished
  // (13 Dec, read in a test's frames at 700px tall).
  const words = useRef<HTMLParagraphElement>(null)
  const [cut, setCut] = useState(false)
  // Read before the frame is painted, so the line never shows uncut for a frame and then gains its tip.
  useBeforePaint(() => [words.current], () => {
    const el = words.current
    if (el) setCut(el.scrollHeight > el.clientHeight + 1)
  }, [])
  return (
    // Going, it fades first (opacity, on the compositor), then folds by one
    // height, its padding and edge clipped inside it rather than each sprung
    // too. The fold stays a height: the page under it has to rise with it,
    // and a clip or a scale would leave the room and close it with a jump.
    // A short window keeps its height for the page: the line is two lines at most, and below 480px tall
    // it waits for a taller window (shown again there, not put away), so the page is never squeezed for it.
    <motion.div className={`shrink-0 overflow-hidden ${plain ? '' : 'px-1'} pt-2 pb-2 [@media(max-height:480px)]:hidden`} exit={{ opacity: 0, height: 0, transition: { opacity: { duration: 0.12, ease: EASE }, height: { duration: 0.2, delay: 0.06, ease: EASE } } }}>
    <motion.div role="note" data-hint-line={name}
      initial={enter ? { opacity: 0, transform: shift(first ? 'translateY(-4px)' : 'translateY(0px)') } : false}
      animate={{ opacity: 1, transform: shift('translateY(0px)') }}
      transition={{ duration: 0.2, ease: EASE }}
      className={`flex shrink-0 items-start gap-3 overflow-hidden border border-foreground/[0.07] bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)] py-1.5 pr-1.5 text-control text-muted-foreground ${plain ? 'rounded-md pl-[calc(var(--list-ink)-var(--list-edge)-1px)]' : 'rounded-xl pl-3'}`}>
      <Lightbulb aria-hidden className={`${plain ? 'mt-[0.3rem]' : 'mt-[0.4rem]'} size-3.5 shrink-0 text-primary`} strokeWidth={2} />
      <Tip label={cut ? <span className="block max-w-[28rem] text-pretty">{children}</span> : ''}>
        <p ref={words} data-hint-cut={cut || undefined} className={`min-w-0 flex-1 py-px [@media(max-height:720px)]:line-clamp-2 ${plain ? 'text-control leading-6 [&_strong]:font-medium [&_strong]:text-foreground' : 'mf-prose text-[0.875rem]'}`}>{children}</p>
      </Tip>
      {!learned && onOff && (
        <button type="button" data-hints-off onClick={onOff} className="flex h-7 shrink-0 cursor-pointer items-center rounded-lg px-2 text-muted-foreground transition-colors hover:bg-foreground/[0.07] hover:text-foreground">No more tips</button>
      )}
      {learned ? <span aria-hidden className="h-7" /> : (
      <button type="button" onClick={onDone} className="flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 font-medium text-foreground/85 transition-colors hover:bg-foreground/[0.07] hover:text-foreground">
        {done}
        <X aria-hidden className="size-3.5 text-muted-foreground" />
      </button>
      )}
    </motion.div>
    </motion.div>
  )
}
