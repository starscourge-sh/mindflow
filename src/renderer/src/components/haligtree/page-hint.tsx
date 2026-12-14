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
import { useCornerDock } from '@/lib/layer-watch'
import { useBeforePaint } from '@/lib/before-paint'
import { APP_NAME } from '../../../../main/name'
import { HINTS, ONCE } from '@/lib/page-tips'

/**
 * One quiet line the first time you reach a page, set in under the window's
 * title rather than floating over it: what the page is for, in a sentence.
 * Shown once: leaving the page, or Got it, puts it away for good; “No more tips” puts every one away. Settings can bring them all back.
 * Not while the welcome is up, and not in safe mode.
 *
 * Someone who used Haligtree before the welcome existed sees, once, in the same
 * place, that there is a welcome and a sandbox to try.
 */
export { LIFECYCLE, pageSaid } from '@/lib/page-tips'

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

/** Pages of notes and tasks: their line is not shown while one of their notes or tasks is open (13 Dec frames: Upcoming's
 *  line under a task's page opened from ⌘K, the Inbox's under a task made from a note). */
const LISTS = ['inbox', 'nuggets', 'articles', 'questions', 'goals', 'tags', 'today', 'upcoming', 'later', 'routines', 'matrix']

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
        {/* The tips' own "Got it", in the ink around it: the stock button took the page's colours and drew an empty
            box on the sidebar's cloth (the owner, 14 Dec). */}
        <button type="button" data-arrival-done onClick={() => (chime('tap'), setArrival(null))} className="-ml-2 flex h-7 cursor-pointer items-center self-start rounded-lg px-2 font-medium text-foreground/85 transition-colors hover:bg-foreground/[0.07] hover:text-foreground">Got it</button>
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
          {/* Home's line: the tour, again. */}
          {page === 'home' && <>{' '}<button type="button" onClick={() => (chime('tap'), window.dispatchEvent(new CustomEvent('haligtree:tour-stops')))} className="font-medium text-foreground underline decoration-foreground/25 underline-offset-4 hover:decoration-foreground/60">Show me around</button></>}
          </>}
        </Line>
      )}
    </AnimatePresence>
  )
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
