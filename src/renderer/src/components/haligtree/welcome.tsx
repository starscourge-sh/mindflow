import { inSidebar } from './places'
import { haligtree } from '@/lib/haligtree'
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { ArrowLeft, ArrowUp, CornerDownLeft, Volume2, VolumeX } from 'lucide-react'
import { useShelf } from '@/lib/books'
import { spring, still } from '@/lib/motion'
import { sayName, ARRIVE_MS, soundOn, ambience, bedHome, bedLift, bedResolve, bedShift, chime, pageTurn, quietBed, titleChime } from '@/lib/sound'
import { onboarding, type Onboarding } from '@/lib/onboarding'
import { enterSandbox, SANDBOX, sandboxState, type Carry } from '@/lib/sandbox'
import { wayOf } from '@/lib/keys'
import { examples, fillBox, holdKeys, tellBox } from '@/lib/welcome-box'
import { pickStory } from '@/lib/welcome-stories'
import { dayjs, num } from '../../../../main/dates'
import { Kbd, Tip, toast } from './ui'
import { isMac } from '@/lib/tiptap-utils'
import { Button } from '@/components/ui/button'
import { Grainient, INTRO_DELAY, INTRO_SECONDS, SPARK_HOLD, type GrainientHandle } from '@/components/ui/grainient'
import { ENTER, MOVE } from './welcome-reel'
import { APP_NAME } from '../../../../main/name'
import type { PageProps, PageWords } from './welcome-page'
import { MainPage, WORDS as MAIN_WORDS } from './welcome-main'
import { WritePage, WORDS as WRITE_WORDS } from './welcome-write'
import { BackPage, WORDS as BACK_WORDS } from './welcome-back'
import { BookPage, WORDS as BOOK_WORDS } from './welcome-book'
import { LookPage, WORDS as LOOK_WORDS } from './welcome-look'
import { GrantsPage, WORDS as GRANTS_WORDS } from './welcome-grants'
import { NotesPage, WORDS as NOTES_WORDS } from './welcome-notes'
import { ReadyPage, WORDS as READY_WORDS, GO as READY_GO } from './welcome-ready'
import type { Source, What } from './welcome-import'

/**
 * The welcome, the first time Haligtree opens (and again from the Haligtree menu, ⌘K or Settings): eight pages in one
 * frame, the owner's approved mock-up (24 Dec).
 *
 *   1 Main: what Haligtree is, the welcome alone in the middle, seven examples round it
 *   2 Write: a thought written out as a page, its best line kept as a gem, a question asked of it
 *   3 Back: cards come back in Review, gems in the Feed
 *   4 Book: your book's name (required) and your first day
 *   5 Look: theme, accent, sidebar and covers
 *   6 Grants: what macOS must allow, each asked for in place
 *   7 Notes: bring them in from another app or from files
 *   8 Ready: open your book, or try someone else's first
 *
 * The frame is this file's: the gold grain behind, each page's header (its kicker, title and line, from its WORDS),
 * and the footer: a round Back, “Continue” in the middle, “Skip the welcome” at the right, eight page marks under it.
 * A page draws only its middle (welcome-page.ts).
 *
 * The book's name is required: until the Book page says it has one (onReady), “Continue” and “Skip the welcome” are
 * dimmed there and do nothing, and so does ↵. “Skip the welcome” on pages 1 to 3 goes to the Book page, never past
 * it; from there on, once named, it ends the welcome. ↵ or → goes on, ← goes back, Esc asks before leaving (with no
 * name yet it goes to the Book page, as the skip does). Motion off or Reduce motion: every page arrives on its finished
 * frame, with fades only.
 */

const PAGES: { id: string; words: PageWords }[] = [
  { id: 'main', words: MAIN_WORDS },
  { id: 'write', words: WRITE_WORDS },
  { id: 'back', words: BACK_WORDS },
  { id: 'book', words: BOOK_WORDS },
  { id: 'look', words: LOOK_WORDS },
  { id: 'grants', words: GRANTS_WORDS },
  { id: 'notes', words: NOTES_WORDS },
  { id: 'ready', words: READY_WORDS }
// Permissions are macOS's own (Mac only): on other systems there is nothing to grant, and the page is not in the welcome.
].filter((one) => one.id !== 'grants' || isMac())
/** The page that asks for the book's name, and the last. */
const BOOK = 3
const LAST = PAGES.length - 1
/** The name a book has until it is given one (main/books.ts, DEFAULT_NAME). */
const DEFAULT_BOOK = 'My book'

// Held back in the main window while the welcome runs, ahead of the app's own keys; said in the footer.
// ⌘[ and ⌘], the app's own Back and Forward, are the welcome's Back and Next while it runs.
holdKeys(() => document.documentElement.hasAttribute('data-welcoming'), false, (event) =>
  event.repeat || window.dispatchEvent(wayOf(event) ? new CustomEvent('haligtree:welcome-step', { detail: wayOf(event) }) : new CustomEvent('haligtree:held')))

// --- the welcome ----------------------------------------------------------------

/**
 * A chapter's page, as a page of one book: going on, it lifts from its spine
 * on the left and slides off as it turns (the right edge coming up toward
 * you), while the next settles in a moment later from a little to the right;
 * going back, the other way. Under 900ms in all, and under reduced motion only
 * the fade is left (MotionConfig).
 */
const PAGE = {
  enter: (way: number) => ({ opacity: 0, transform: `perspective(1800px) translateX(${way * 2.5}%) rotateY(0deg)` }),
  // The page in front fades out first (its words gone in 0.22s, while it keeps turning away) and the next comes in only
  // then: overlapping, the two pages' words showed through each other for a moment, going back most of all.
  rest: { opacity: 1, transform: 'perspective(1800px) translateX(0%) rotateY(0deg)', transition: { duration: 0.45, ease: ENTER, delay: 0.22 } },
  leave: (way: number) => ({ opacity: 0, transform: `perspective(1800px) translateX(${way * -4}%) rotateY(${way * -16}deg)`, transition: { duration: 0.5, ease: MOVE, opacity: { duration: 0.22, ease: 'easeInOut' } } }),
  gone: { opacity: 0, transition: { duration: 0 } }
}

/**
 * The welcome's easter egg, all through it: wherever the word "Haligtree" is written (a headline, a line, a card),
 * the pointer turns to a hand over it, and a click says the name aloud and lights the word for a moment. Found by
 * the word under the pointer, so no line has to be written differently for it; never inside a field or a button,
 * which keep their own clicks.
 */
const NAME_LIT = 'mf-name-said'
function nameAt(x: number, y: number): Range | null {
  const at = document.caretRangeFromPoint?.(x, y)
  const node = at?.startContainer
  if (!at || !node || node.nodeType !== Node.TEXT_NODE) return null
  const host = node.parentElement
  if (!host || host.closest('button, a, input, textarea, [contenteditable="true"], [data-title-name]')) return null
  const text = node.textContent ?? ''
  for (const found of text.matchAll(/Haligtree/g)) {
    if (at.startOffset < found.index || at.startOffset > found.index + found[0].length) continue
    const word = document.createRange()
    word.setStart(node, found.index)
    word.setEnd(node, found.index + found[0].length)
    // The pointer really over the word's letters, not only nearest to them.
    if (![...word.getClientRects()].some((box) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom)) return null
    return word
  }
  return null
}
function useNameEgg(root: React.RefObject<HTMLElement | null>, shown: boolean): void {
  useEffect(() => {
    const el = root.current
    if (!el) return
    let over = false
    let frame = 0
    const move = (event: PointerEvent): void => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const now = !!nameAt(event.clientX, event.clientY)
        if (now !== over) {
          over = now
          el.style.setProperty('cursor', now ? 'pointer' : '')
        }
      })
    }
    const down = (event: PointerEvent): void => {
      const word = event.button === 0 ? nameAt(event.clientX, event.clientY) : null
      if (!word) return
      // Its own: never also the page's "settle" or "skip" that a click elsewhere on the page means.
      event.stopPropagation()
      event.preventDefault()
      sayName()
      const lit = (CSS as unknown as { highlights?: Map<string, unknown> }).highlights
      const Highlight = (window as unknown as { Highlight?: new (...ranges: Range[]) => unknown }).Highlight
      if (lit && Highlight) {
        lit.set(NAME_LIT, new Highlight(word))
        window.setTimeout(() => lit.delete(NAME_LIT), 900)
      }
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerdown', down, true)
    return () => void (cancelAnimationFrame(frame), el.removeEventListener('pointermove', move), el.removeEventListener('pointerdown', down, true), el.style.removeProperty('cursor'))
  }, [root, shown])
}

export function Welcome(): React.JSX.Element | null {
  const [at, setAt] = useState(-1)
  // Whether the page reads light (dark words): its gold is chosen by what is on screen, not by the theme's dark class.
  // Read only while the welcome is open: it is mounted in Home always, and reading the words' colour forces a style pass.
  const lightPage = useLightTheme(at >= 0)
  // Opened again from a menu: nothing is first about it.
  const [replay, setReplay] = useState(false)
  const [state, setState] = useState<Onboarding | null>(null)
  // The book has its name (the Book page says so): only then can the welcome go past that page, or end.
  const [named, setNamed] = useState(false)
  // Notes chosen to come in on page 7: brought in as the book opens, so the importer has the whole window.
  const [bring, setBring] = useState<{ source: Source; what: What } | null>(null)
  const veteran = useRef(false)
  // A key held back (lib main: heldInWelcome), said for a moment.
  const [held, setHeld] = useState(false)
  const quiet = still()
  // The arrival: a sound swelling in and the window's gold blooming, and the first page only once it has.
  const [mist, setMist] = useState(false)
  const [veiled, setVeiled] = useState(false)
  // Each arrival played, counted: the gradient blooms afresh from the page's colour for each one.
  const [arrival, setArrival] = useState(0)
  // Which way the last page turned: on (1) or back (-1).
  const [turning, setTurning] = useState(1)
  const veilTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  // Esc, ↵ or a click during the arrival: the first page shows whole at once; the sound carries on.
  const [rushed, setRushed] = useState(false)
  // Into your own book: the welcome's page turns over onto the app's Home, under it already, which comes up as the paper goes.
  const [closing, setClosing] = useState(false)
  // The first welcome's ending, once in a lifetime: your book's name, written on the page, carried down into the
  // sidebar where it lives from now on, as the paper goes and the music comes home (Finale).
  const [finale, setFinale] = useState<string | null>(null)
  const book = useShelf()
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  // The Sounds setting, for the arrival's own sound button.
  const [loud, setLoud] = useState(true)
  // The welcome over: this window grows to the app's own size (main: growAfterWelcome) before the app comes up in it.
  const [grown, setGrown] = useState(false)
  // Grown, and the app under it laid out and drawn once: the paper may go now.
  const [bare, setBare] = useState(false)
  // The first welcome's name has risen on the paper (Finale): the app may be laid out under it now.
  const [risen, setRisen] = useState(false)
  // Leaving for the sandbox: shown, but nothing in it answers any more.
  const [opening, setOpening] = useState(false)
  // Esc pressed: whether to leave the welcome, asked over the footer.
  const [asking, setAsking] = useState(false)
  /** The arrival's light is whole (the gradient's bloom): its chord. */
  const bloom = (): void => void (!rushed && titleChime(0.45))
  const rush = (): void => {
    clearTimeout(veilTimer.current)
    setVeiled(false)
    setMist(false)
    setRushed(true)
    setArrival((n) => n + 1)
  }
  const dialog = useRef<HTMLDivElement>(null)
  // Watched once the welcome is on screen (before, there is no page to watch).
  useNameEgg(dialog, at >= 0)
  // The pages seen on the way here, in order: Back returns to the one before, even after a skip.
  const trail = useRef<number[]>([])
  // Past the Book page without a name, nothing goes on or ends the welcome.
  const unnamed = at >= BOOK && !named

  const go = (to: number, backward = false): void => {
    if (to < 0 || to > LAST || to === at) return
    setAsking(false)
    // A page of the book turned, heard as one.
    pageTurn(true)
    setTurning(backward ? -1 : 1)
    if (backward) trail.current = trail.current.filter((one) => one < to)
    else trail.current.push(at)
    setAt(to)
  }

  const open = (again: boolean): void => {
    // This window put in the middle of the screen at once (main: welcome:arrive), whatever the motion.
    window.api.welcomeArrive()
    // A story of its own for each run of the welcome (welcome-stories.ts): quick capture's examples follow it.
    pickStory()
    void Promise.all([window.api.captures.list(), onboarding.state()]).then(([list, now]) => {
      veteran.current = !now.welcomed && list.length > 0
      setState(now)
    })
    trail.current = []
    setNamed(false)
    setAsking(false)
    setReplay(again)
    setAt(0)
    setGrown(false)
    if (still()) chime('read')
    else {
      // The arrival: the gold blooms in an empty window and the chord swells; the first page comes on its beat.
      setMist(true)
      setVeiled(true)
      setRushed(false)
      setArrival((n) => n + 1)
      clearTimeout(veilTimer.current)
      ambience()
      veilTimer.current = setTimeout(() => setVeiled(false), ARRIVE_MS)
      void haligtree.settings().then((now) => setLoud(now.sounds !== false))
    }
  }

  // The welcome gone: every part of its ending put back for the next time it opens.
  const closed = (): void => (clearTimeout(closeTimer.current), setClosing(false), setGrown(false), setBare(false), setRisen(false), setFinale(null), setAt(-1))
  // The welcome over, this window grown to the app's own size (main: growAfterWelcome).
  useEffect(() => window.api.onWelcomeGrown(() => setGrown(true)), [])
  // Grown to the app's own size: the ground goes (the dialog's fade), the first welcome's name is carried to the sidebar,
  // and the welcome is gone once the name has landed.
  useEffect(() => {
    // The first welcome's name rises on the paper before the app is laid out under it (that first layout stalls a
    // quarter of a second: the name would come up already over Home's own lines).
    if (!closing || !grown || (finale && !risen)) return
    document.documentElement.removeAttribute('data-welcoming')
    // The paper fades, and the name is carried, only once the app has been laid out and drawn under it: a fade begun
    // in the frame that lays it out is cut to a jump (19 Nov film, 82.2s). Two frames: the one that lays it out, then
    // one drawn after it.
    let second = 0
    const first = requestAnimationFrame(() => (second = requestAnimationFrame(() => setBare(true))))
    clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(closed, quiet ? 450 : 1500)
    return () => (cancelAnimationFrame(first), cancelAnimationFrame(second))
  }, [closing, grown, risen]) // eslint-disable-line react-hooks/exhaustive-deps
  useCarriedWelcome()
  useEffect(() => {
    // Once a page: a first mount undone at once (React's StrictMode, in a dev build) leaves it to the second, so the chord plays once.
    let gone = false
    void onboarding.state().then((now) => void (!gone && now.firstRun && open(false)))
    const again = (): void => open(true)
    window.addEventListener('haligtree:welcome', again)
    window.addEventListener('haligtree:tour', again)
    return () => {
      gone = true
      window.removeEventListener('haligtree:welcome', again)
      window.removeEventListener('haligtree:tour', again)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The whole time it runs, the box is in lesson mode and the app keeps quiet under it.
  const up = at >= 0 && !closing
  // The app under it is not drawn while it is up, nor while its window grows at the end (each step of the grow would
  // lay the app out again): only once the window is at its own size.
  const covering = at >= 0 && (up || (closing && !grown))
  useEffect(() => {
    void onboarding.set({ welcoming: up })
    if (up) tellBox(examples(), true)
  }, [up]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => void document.documentElement.toggleAttribute('data-welcoming', covering), [covering])

  // The sound bed follows the pages: each turn a soft shift in the key, the Book page a lift (naming it is the
  // welcome's reveal), the last page the chord come home, gone when it ends.
  useEffect(() => {
    if (at < 0) return quietBed()
    if (at === LAST) bedResolve()
    else if (at === BOOK) bedLift()
    else if (at > 0) bedShift(at)
  }, [at])
  useEffect(() => () => quietBed(0.4), [])

  // A key the app keeps for itself while the welcome runs, said for a moment.
  useEffect(() => {
    if (at < 0) return
    const say = (): void => {
      setHeld(true)
      setTimeout(() => setHeld(false), 2600)
    }
    const offHeld = window.api.onHeld(say)
    window.addEventListener('haligtree:held', say)
    return () => (offHeld(), window.removeEventListener('haligtree:held', say))
  }, [at < 0]) // eslint-disable-line react-hooks/exhaustive-deps

  const leave = (how: 'fresh' | 'sandbox' | 'closed'): void => {
    if (closing) return
    fillBox(null)
    // The first welcome, going on into the book: its ending, the name carried into the sidebar and the chord come home
    // on it. Played again, skipped out of, or into the sandbox or an import: the bed simply goes, slowly.
    const ending = how === 'fresh' && !replay && !state?.welcomed && !quiet && !SANDBOX
    if (ending) bedHome()
    else quietBed()
    void onboarding.set({ welcomed: new Date().toISOString(), newsSeen: true, welcoming: false, ...(veteran.current && how !== 'fresh' ? { hidden: true } : {}) })
    // Into the sandbox, the welcome stays drawn (and still) under the opening screen, which fades up over it: Home,
    // about to be replaced by the restart, never shows in between. It goes only if the sandbox cannot open.
    if (how === 'sandbox') setOpening(true)
    else {
      // The page's words go and its ground stays while the window grows to the app's own size (main:
      // growAfterWelcome); then the ground goes too and the app is there, as large as it will be. Reduce Motion: a calm
      // cross-fade to Home, never a cut. Not told the window has grown (main gone quiet): it comes up all the same.
      setClosing(true)
      const name = ending ? (book && book.name !== DEFAULT_BOOK ? book.name : APP_NAME) : null
      if (name) setFinale(name)
      closeTimer.current = setTimeout(closed, quiet ? 450 : 3200)
    }
    if (how !== 'sandbox') {
      // Said once on Home: the day the book was opened.
      try {
        sessionStorage.setItem('haligtree:book-opened', JSON.stringify({ on: dayjs().format('dddd D MMMM'), first: '' }))
      } catch {
        // Not kept: Home simply says nothing.
      }
      window.dispatchEvent(new CustomEvent('haligtree:book-opened'))
    }
    // Notes chosen on page 7 come in now, into your own book, with the window to themselves.
    if (bring && how !== 'sandbox') void window.api.importFrom(bring.what)
    if (how === 'fresh') {
      chime('decided')
      // Home, unless it is hidden from the sidebar: then the Inbox, never a page you put away.
      void inSidebar('home').then((shown) => window.api.openInHome('view', shown ? 'home' : 'inbox'))
    } else if (how === 'sandbox') {
      void enterSandbox().catch(() => (setOpening(false), setAt(-1), toast('The sandbox could not open just now. It waits in ⌘K, under “Open the sandbox”.', undefined, 'warning')))
    } else {
      chime('away')
      toast(`The welcome is in the ${APP_NAME} menu and ⌘K whenever you want it again.`, undefined, 'info')
    }
  }

  const next = (): void => {
    if (unnamed) return
    if (at === LAST) return leave('fresh')
    go(at + 1)
  }
  // Before the Book page it goes there, never past it; from there on, once named, it ends the welcome.
  const skip = (): void => {
    if (at < BOOK) return go(BOOK)
    if (!unnamed) leave('closed')
  }
  // Back returns to the page seen just before (the one skipped from, after a skip).
  const back = (): void => {
    const to = trail.current[trail.current.length - 1] ?? at - 1
    if (at <= 0 || to < 0) return void chime('nope')
    go(to, true)
  }
  // Esc: whether to leave, asked first. With no name yet it does what the skip does.
  const escape = (): void => {
    if (at < BOOK && !named) return go(BOOK)
    if (unnamed) return void chime('nope')
    chime('open')
    setAsking(true)
  }
  // Notes chosen on page 7: the welcome goes on to its last page, which says they are coming.
  const bringIn = (pick: { source: Source; what: What } | null): void => {
    setBring(pick)
    if (pick) go(at + 1)
  }

  // The keys, ahead of the app under it while the welcome is up.
  useEffect(() => {
    if (at < 0) return
    const onKey = (event: KeyboardEvent): void => {
      // A key held down turns one page, not one per repeat; two real presses, however quick, turn two.
      if (!event.isTrusted || event.repeat) return
      // On the way into the sandbox: no key does anything, here or in the app under it.
      if (opening) return void (event.preventDefault(), event.stopPropagation())
      // Turning over into the book: any key there at once.
      if (closing) return void (event.preventDefault(), event.stopPropagation(), closed())
      const target = event.target as HTMLElement | null
      // Tab stays inside the welcome: the app's own buttons wait under it.
      if (event.key === 'Tab') {
        const all = [...(dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input, [tabindex]:not([tabindex="-1"])') ?? [])].filter((one) => one.offsetParent && !one.closest('[inert]'))
        if (!all.length) return
        const i = all.indexOf(document.activeElement as HTMLElement)
        if (i < 0 || (event.shiftKey ? i === 0 : i === all.length - 1)) {
          event.preventDefault()
          all[event.shiftKey ? all.length - 1 : 0].focus()
        }
        return
      }
      // Asked whether to leave: ↵ leaves, Esc stays, and nothing else answers until it is answered.
      if (asking) {
        if (event.key === 'Enter') leave('closed')
        if (event.key === 'Enter' || event.key === 'Escape') setAsking(false)
        if (event.key === 'Enter' || event.key === 'Escape' || !event.metaKey) {
          event.preventDefault()
          event.stopPropagation()
        }
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return
      // A field keeps its own keys; its ↵ goes on from the dialog (onKeyDown below) unless the field took it.
      if (target?.closest?.('input, textarea, [contenteditable="true"]')) return
      // A focused button answers its own Enter and Space; a choice just picked (a radio) answers only Space, so ↵ goes on.
      if (target?.closest?.('button') && (event.key === ' ' || (event.key === 'Enter' && !target.closest('[role="radio"]')))) return
      if (event.key === 'Escape') veiled ? rush() : escape()
      else if (event.key === 'Enter' && veiled) rush()
      else if (event.key === 'Enter' && event.shiftKey) back()
      else if (event.key === 'Enter' || (event.key === 'ArrowRight' && at !== LAST)) next()
      else if (event.key === 'ArrowLeft') back()
      else return
      event.preventDefault()
      event.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    // ⌘[ and ⌘], held back from the app (holdKeys above): Back and Next, as anywhere else in Haligtree.
    const onStep = (event: Event): void => {
      if (opening) return
      if ((event as CustomEvent<number>).detail < 0) back()
      else if (at !== LAST) next()
    }
    window.addEventListener('haligtree:welcome-step', onStep)
    return () => (window.removeEventListener('keydown', onKey, true), window.removeEventListener('haligtree:welcome-step', onStep))
  })

  useEffect(() => void (at >= 0 && dialog.current?.focus({ preventScroll: true })), [at >= 0]) // eslint-disable-line react-hooks/exhaustive-deps
  if (at < 0) return null
  const page: PageProps = { still: quiet, onReady: setNamed }
  const { id, words } = PAGES[at]
  return (
    <MotionConfig reducedMotion={quiet ? 'always' : 'never'}>
    <motion.div ref={dialog} tabIndex={-1} role="dialog" aria-modal aria-label={`Welcome to ${APP_NAME}`} inert={opening}
      // ↵ in a one-line field (the book's name) goes on, unless the field used it itself.
      onKeyDown={(event) => {
        event.stopPropagation()
        if (event.key === 'Enter' && !event.shiftKey && !event.defaultPrevented && !event.nativeEvent.isComposing && (event.target as HTMLElement).matches('input')) next()
      }}
      data-closing={closing ? '' : undefined} data-page-id={PAGES[at].id} data-page={lightPage ? 'light' : 'dark'}
      onPointerDown={(event) => void (closing ? closed() : event.isTrusted && veiled && rush())}
      // Leaving: the words go first (the page below); the ground stays while the window grows (main:
      // growAfterWelcome), then goes too, the app there under it at its own size.
      initial={false} animate={{ opacity: closing && (bare || quiet) ? 0 : 1 }} transition={closing ? (quiet ? { duration: 0.4, ease: 'easeInOut' } : { duration: 0.55, ease: MOVE }) : { duration: 0 }}
      className="mf-welcome fixed inset-0 z-[70] flex flex-col overflow-clip bg-background text-foreground outline-none">
      {/* The window's own page, the gold grain behind every page, covering the whole window. */}
      <div data-plate="" className="absolute inset-0 bg-background">
        <Backdrop page={at} arrival={arrival} arriving={mist && veiled && at === 0 && !rushed} held={false} rushed={rushed} onBloomed={bloom} />
      </div>
      {/* The window's traffic lights sit in this strip, left clear; the window is dragged by it. */}
      <div data-drag-strip="" className="absolute inset-x-0 top-0 z-[31] h-11" style={{ WebkitAppRegion: 'drag' } as CSSProperties} />
      {at === LAST && <TrayArrow tray={state?.tray ?? null} />}
      <main className="relative z-[30] min-h-0 flex-1">
        <AnimatePresence initial={false} custom={turning}>
          <motion.section key={at} custom={turning} variants={PAGE} data-welcome-at={at}
            className="absolute inset-0 flex origin-left flex-col overflow-hidden"
            // One book: the page lifts away from its spine as the next settles in (back, the other way). Motion off: swapped.
            initial={quiet ? false : 'enter'} animate={closing ? 'leave' : 'rest'} exit={quiet ? 'gone' : 'leave'}>
            {/* The page's header: none on the first page, whose middle is the welcome itself. */}
            {words.title && <Header words={words} last={at === LAST} />}
            {/* The page's middle, on the header's own left and right edge and a set gap under it, so every page's
                content starts where its title does. Page 1 has no header: its middle is the whole window's. */}
            <div className={`relative min-h-0 flex-1 ${words.title ? `${edge(at === LAST)} pt-7` : ''}`}>
              {!(at === 0 && veiled) && <>
                {id === 'main' && <MainPage {...page} />}
                {id === 'write' && <WritePage {...page} />}
                {id === 'back' && <BackPage {...page} />}
                {id === 'book' && <BookPage {...page} />}
                {id === 'look' && <LookPage {...page} />}
                {id === 'grants' && <GrantsPage {...page} />}
                {id === 'notes' && <NotesPage {...page} onImport={bringIn} bringing={bring?.source ?? null} />}
                {id === 'ready' && <ReadyPage {...page} bringing={bring?.source ?? null} onSandbox={() => leave(SANDBOX ? 'fresh' : 'sandbox')} />}
              </>}
            </div>
          </motion.section>
        </AnimatePresence>
      </main>
      <div className="relative z-[32] h-16 shrink-0">
        {/* The arrival's own two controls, in the footer's place, from its first frame: the sound, and the way past
            the intro. The footer comes up in their place once the first page has. */}
        {mist && at === 0 && (
          <div key={`intro-${arrival}`} data-intro="" onTransitionEnd={(event) => void (event.target === event.currentTarget && !veiled && setMist(false))}
            className={`absolute inset-0 flex items-center px-7 pb-3 transition-opacity duration-700 ${veiled ? 'opacity-100' : 'pointer-events-none opacity-0'}`}>
            <button type="button" data-intro-sound="" aria-pressed={loud} aria-label={loud ? 'Sounds on' : 'Sounds off'} onClick={() => {
              const next = !loud
              setLoud(next)
              soundOn(next)
              if (next) ambience()
              void haligtree.setSettings({ sounds: next })
            }} className={QUIET_BUTTON}>
              {loud ? <Volume2 className="size-4" strokeWidth={1.8} /> : <VolumeX className="size-4" strokeWidth={1.8} />}
              <span>{loud ? 'Sound on' : 'Sound off'}</span>
            </button>
            <button type="button" data-skip-intro="" onClick={rush} className={`${QUIET_BUTTON} ml-auto whitespace-nowrap`}>
              Skip intro <Kbd className="h-6 min-w-6"><CornerDownLeft className="size-3" strokeWidth={2.4} /></Kbd>
            </button>
          </div>
        )}
        <footer className={`absolute inset-0 grid grid-cols-[1fr_auto_1fr] grid-rows-[38px_14px] items-center px-7 pb-3 transition-opacity ${closing ? 'duration-300' : 'duration-1000'} ${veiled || closing ? 'pointer-events-none opacity-0' : 'opacity-100'}`}>
          {/* Round, and stays round: a circle by its shape, never a rounded square. */}
          {at > 0 && (
            <button type="button" data-back aria-label="Back" onClick={back}
              className="col-start-1 mr-3.5 grid aspect-square size-[34px] cursor-pointer place-items-center justify-self-end rounded-full border-[0.5px] border-foreground/25 bg-[color-mix(in_oklab,var(--popover)_60%,var(--background))] text-(--mf-wl-body) transition-[background-color,scale] duration-150 hover:bg-popover active:scale-[0.97]">
              <ArrowLeft className="size-[15px]" strokeWidth={2} />
            </button>
          )}
          <Button data-next data-ready={unnamed ? undefined : ''} aria-disabled={unnamed || undefined} onClick={next} className={`${GO} ${asking ? 'pointer-events-none opacity-0' : ''}`}>
            {at === 0 ? 'Get started' : at === LAST ? READY_GO : 'Continue'}
          </Button>
          {at < LAST && (
            <Tip label={at < BOOK ? 'It asks for your book’s name first' : unnamed ? 'Give your book a name first' : ''}>
              <button type="button" data-skip aria-disabled={unnamed || undefined} onClick={skip}
                className="col-start-3 cursor-pointer justify-self-end rounded-md px-1 text-[13px] text-[color-mix(in_oklab,var(--foreground)_64%,var(--background))] transition-[color,opacity,scale] duration-150 hover:text-foreground active:scale-[0.97] aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:text-[color-mix(in_oklab,var(--foreground)_64%,var(--background))]">
                Skip the welcome
              </button>
            </Tip>
          )}
          <Marks at={at} />
          <AnimatePresence>
            {asking && <LeaveAsk key="ask" onStay={() => (chime('tap'), setAsking(false))} onLeave={() => (setAsking(false), leave('closed'))} />}
          </AnimatePresence>
          <AnimatePresence>
            {held && !asking && (
              <motion.p role="status" className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-full pb-2 text-[0.875rem] whitespace-nowrap text-(--mf-wl-body)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: spring.fast.exit }}>
                That waits until the welcome is done.
              </motion.p>
            )}
          </AnimatePresence>
        </footer>
      </div>
    </motion.div>
    {finale && <Finale name={finale} carry={bare} onRisen={() => setRisen(true)} />}
    </MotionConfig>
  )
}

/** The footer's one main button, as the app's own: its fill, a light along its top, a soft shadow, a press. Dimmed and still while the book has no name. */
const GO = 'col-start-2 h-[38px] cursor-pointer rounded-[10px] px-[18px] text-[14.5px] font-semibold shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_1px_2px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent),0_8px_18px_-8px_color-mix(in_oklab,var(--mf-shadow-ink)_45%,transparent)] hover:bg-[color-mix(in_oklab,var(--primary)_86%,white)] aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:shadow-none aria-disabled:pointer-events-none'

/**
 * The one left and right edge a page's header and its middle share: 64px from the window's sides, as the mock-up sets
 * every header; the last page's title stands a little further in (72px), and its middle with it.
 */
const edge = (last: boolean): string => (last ? 'pr-16 pl-[72px]' : 'px-16')

/** A page's header: what part of the welcome it is, its title on one line, and its one line under it. */
function Header({ words, last }: { words: PageWords; last: boolean }): React.JSX.Element {
  return (
    // The last page's title is the welcome's last word: larger, lower and on two lines (the mock-up's Ready page).
    <header data-welcome-header className={`relative shrink-0 ${edge(last)} ${last ? 'pt-[74px]' : 'pt-[52px]'}`}>
      <p className="text-[15px] leading-[1.2] font-semibold tracking-[0.011em] text-(--mf-wl-body)">{words.kicker}</p>
      <h1 className={`${last ? 'mt-2.5 max-w-[560px] text-[46px] [text-wrap:balance]' : 'mt-2 text-[40px] whitespace-nowrap'} leading-[1.04] font-[560] tracking-[-0.02em] text-foreground [font-family:var(--mf-display)] [font-variation-settings:'SOFT'_30,'WONK'_1,'opsz'_96]`}>{words.title}</h1>
      {words.line && <p className="mt-2 text-[14.5px] leading-[1.45] font-semibold text-[color-mix(in_oklab,var(--foreground)_64%,var(--background))]">{words.line}</p>}
    </header>
  )
}

/** Where you are: eight short marks, the pages behind darker, the one you are on longer and in the accent. */
function Marks({ at }: { at: number }): React.JSX.Element {
  return (
    <div data-marks aria-label={`Page ${num(at + 1)} of ${num(PAGES.length)}`} role="img" className="col-span-full row-start-2 flex gap-1.5 self-end justify-self-center">
      {PAGES.map((one, i) => (
        <span key={one.id} className={`h-[2px] rounded-[1px] transition-[width,background-color] duration-300 ease-(--mf-ease) ${i === at ? 'w-6 bg-primary' : i < at ? 'w-3.5 bg-[color-mix(in_oklab,var(--foreground)_64%,var(--background))]' : 'w-3.5 bg-[color-mix(in_oklab,var(--foreground)_30%,var(--background))]'}`} />
      ))}
    </div>
  )
}

/** A way past the arrival, beside its sound button: quiet until pointed at. */
const QUIET_BUTTON = 'flex h-9 cursor-pointer items-center gap-2 rounded-[0.6rem] px-3 text-[0.875rem] text-(--mf-wl-quiet) transition-colors hover:bg-foreground/[0.06] hover:text-foreground active:scale-[0.97]'

/**
 * The first welcome's last moment, about 1.4 seconds: the book's name, as it
 * was signed on its card, comes up in the middle of the page as the paper
 * starts to turn away, then is carried down to the sidebar's foot, shrinking
 * into the name the sidebar keeps from now on, which takes the light as it
 * lands (main.css, mf-name-landed). Over the app, never in its way: nothing
 * here takes a click or a key, and any key or click ends it at once (Welcome,
 * closing). With the sidebar folded it settles where it is and fades.
 */
function Finale({ name, carry, onRisen }: { name: string; /** The window has grown and the paper is going: carried down now. */ carry: boolean; onRisen: () => void }): React.JSX.Element {
  const risen = useRef(onRisen)
  risen.current = onRisen
  const self = useRef<HTMLParagraphElement>(null)
  // When it was let go to the sidebar, on the page's clock (read by its frames); until then it holds where it rose.
  const carried = useRef<number | null>(null)
  useEffect(() => void (carry && carried.current === null && (carried.current = performance.now())), [carry])
  useEffect(() => {
    const el = self.current
    if (!el) return
    const RISE = 350
    const TOTAL = 1400
    const rise = (p: number): number => 1 - (1 - p) ** 3
    const along = (p: number): number => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2)
    // Its own place, untransformed: the middle of the window, as laid out (read each frame, as the window settles).
    const place = (): { left: number; top: number; width: number; height: number } => ({ left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight })
    const big = parseFloat(getComputedStyle(el).fontSize)
    let lit = false
    let frame = 0
    // Followed every frame, not measured once: the first welcome's window is still settling to its size as it ends,
    // and the sidebar's foot moves with it.
    const t0 = performance.now()
    let told = false
    const tick = (now: number): void => {
      // Risen, it holds until carried: its clock stands at the end of its rise, then runs on from there.
      const held = carried.current === null ? Math.min(now - t0, RISE) : RISE + Math.max(0, now - Math.max(carried.current, t0 + RISE))
      const t = Math.min(1, held / TOTAL)
      if (held >= RISE && !told) {
        told = true
        risen.current()
      }
      const home = place()
      const target = document.querySelector<HTMLElement>('[data-sidebar-book-name]')
      const box = target?.getBoundingClientRect()
      const there = target && box && box.width ? box : null
      // Fading as it arrives, gone the moment it is over the sidebar's own name: never two names on top of each other.
      const shown = t < 0.25 ? rise(t / 0.25) : t < 0.66 ? 1 : Math.max(0, 1 - (t - 0.66) / 0.24)
      const up = t < 0.25 ? 10 * (1 - rise(t / 0.25)) : 0
      const go = t < 0.25 ? 0 : along(Math.min(1, (t - 0.25) / 0.65))
      let x = 0
      let y = up
      let scale = 0.96 + 0.04 * Math.min(1, rise(t / 0.25))
      if (there) {
        const size = parseFloat(getComputedStyle(target!).fontSize) / big
        // The two names' left edges and middles meet: the carried one lands over the sidebar's own.
        const toX = there.left - (home.left + home.width / 2 - (home.width * size) / 2)
        const toY = there.top + there.height / 2 - (home.top + home.height / 2)
        x = toX * go
        y = up + toY * go
        scale = scale + (size - scale) * go
        if (!lit && t >= 0.72) {
          lit = true
          target!.classList.add('mf-name-landed')
        }
      } else y = up - 4 * go
      el.style.opacity = String(shown)
      el.style.transform = `translate(${x}px, ${y}px) scale(${scale})`
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    const unlit = setTimeout(() => document.querySelector('[data-sidebar-book-name]')?.classList.remove('mf-name-landed'), 2700)
    return () => (cancelAnimationFrame(frame), clearTimeout(unlit))
  }, [])
  return (
    <div aria-hidden data-finale="" className="pointer-events-none fixed inset-0 z-[71] grid place-items-center">
      <p ref={self} data-finale-name="" style={{ opacity: 0 }} className="origin-center text-[2.75rem] leading-none whitespace-nowrap text-foreground [font-family:'Haligtree_Signature',cursive]">
        {name}
      </p>
    </div>
  )
}

/**
 * Esc with nothing playing: whether to leave, asked in the footer's middle, where the skip it answers stands. ↵ leaves,
 * Esc stays. Over the footer instead, it lay on the page's last row ("Documents folder", 13 Dec gate).
 */
function LeaveAsk({ onStay, onLeave }: { onStay: () => void; onLeave: () => void }): React.JSX.Element {
  return (
    <motion.div role="alertdialog" aria-label="Leave the welcome?" data-leave-ask
      className="absolute top-1/2 left-1/2 z-40 flex -translate-x-1/2 -translate-y-1/2 items-center gap-3 rounded-xl border border-foreground/12 bg-popover py-2 pr-2 pl-4 text-popover-foreground shadow-(--mf-panel-shadow)"
      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4, transition: spring.fast.exit }} transition={spring.fast}>
      <span className="flex flex-col">
        <span className="text-[0.9375rem] font-medium whitespace-nowrap text-foreground">Leave the welcome?</span>
        <span className="text-[0.875rem] whitespace-nowrap text-(--mf-wl-body)">It waits in the {APP_NAME} menu and ⌘K.</span>
      </span>
      <button type="button" data-leave-stay onClick={onStay} className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[0.875rem] text-foreground hover:bg-foreground/[0.06]">
        Stay <Kbd className="h-5 min-w-5 text-[0.6875rem]">esc</Kbd>
      </button>
      <button type="button" data-leave-go onClick={onLeave} className="flex h-8 items-center gap-1.5 rounded-lg bg-foreground/[0.07] px-2.5 text-[0.875rem] font-medium text-foreground hover:bg-foreground/[0.11]">
        Leave <Kbd className="h-5 min-w-5"><CornerDownLeft className="size-3" strokeWidth={2.4} /></Kbd>
      </button>
    </motion.div>
  )
}

/**
 * Behind it all: the gold gradient (GrainBackdrop).
 * `arrival` counts the arrivals played; `arriving` is true while one is on; `onBloomed` once its gradient is whole.
 * `held` while the page is not seen yet (the mist still over the desktop): its gradient draws nothing.
 * `rushed`: Skip intro (or Esc / Enter in the arrival): grainient is whole at once, no veil fade that reads as smoke clearing.
 */
export function Backdrop({ page, arrival = 0, arriving = false, held = false, rushed = false, onBloomed }: { page: number; arrival?: number; arriving?: boolean; held?: boolean; rushed?: boolean; onBloomed?: () => void }): React.JSX.Element {
  return <GrainBackdrop page={page} arrival={arrival} arriving={arriving} held={held} rushed={rushed} onBloomed={onBloomed} />
}

/**
 * The gradient behind the welcome, in the worn theme's own colours: its page
 * first, so the edges are the page, then its accent deep, mid and full, and a
 * light touch of it last. On a light theme the accent comes in paler and less
 * saturated, so the page stays calm and the words stay dark on light. A veil
 * of the page's own colour toward the words' side keeps them first to read.
 * Each turn of the page stirs it once, toward the words.
 */
/** Whether the theme worn is a light one, followed as it changes (the welcome's own dial changes it). */
// Read off the words' own colour, the one thing the gradient must suit: dark words want the light version. A theme's
// class name, or even its light flag, can say otherwise (a dark custom theme over a paper class).
const lightRead = (): boolean => {
  const [r, g, b] = (getComputedStyle(document.body).color.match(/[\d.]+/g) ?? ['255', '255', '255']).map(Number)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128
}
/**
 * The theme's colours are read off the page, which makes the browser work out its styles: done on every render (twice
 * a render in development), it froze the window. So they are read once and kept until the theme itself changes: the
 * root's class, style or theme flags, or a theme's own rules in the head (an imported theme's style tag). One watcher
 * for the whole window, made on first use and kept, so a kept value is never stale.
 */
const kept: { light?: boolean; palette?: string[] } = {}
const told = new Set<() => void>()
let watching = false
const forget = (): void => {
  kept.light = undefined
  kept.palette = undefined
  for (const one of [...told]) one()
}
const watchOnce = (): void => {
  if (watching) return
  watching = true
  // In the head only the imported themes' own tag (lib/theme.ts): other style tags come and go there (a page turn
  // adds and takes one away), which would read the colours again for nothing.
  const themed = (node: Node | null): boolean => !!node && (node instanceof Element ? node : node.parentElement)?.closest('#mf-custom-themes') != null
  const watch = new MutationObserver((changes) => {
    if (changes.some((one) => one.type === 'attributes' || themed(one.target) || [...one.addedNodes, ...one.removedNodes].some(themed))) forget()
  })
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-light', 'data-theme'] })
  watch.observe(document.head, { childList: true, subtree: true, characterData: true })
}
const watchTheme = (changed: () => void): (() => void) => {
  watchOnce()
  told.add(changed)
  return () => void told.delete(changed)
}
const lightNow = (): boolean => (watchOnce(), (kept.light ??= lightRead()))
const unwatched = (): (() => void) => () => undefined
const notRead = (): boolean => false
/** `on` false (the welcome closed): nothing is read or watched, so a render of Home costs no style pass. */
const useLightTheme = (on = true): boolean => useSyncExternalStore(on ? watchTheme : unwatched, on ? lightNow : notRead)

/** A colour as the page works it out, mixes and all, in oklab's words ("oklab(0.6 0.1 0.05)"), which the gradient reads. */
const resolve = (color: string): string => {
  const probe = document.createElement('i')
  probe.style.display = 'none'
  probe.style.color = `color-mix(in oklab, ${color} 100%, transparent 0%)`
  document.body.append(probe)
  const said = getComputedStyle(probe).color
  probe.remove()
  return said
}
/**
 * The gradient's colours, joined in one line so a theme change is one new
 * value: the theme's page at the edges, then the logo's own gold and bronze
 * (build/logo), whatever the theme or the book's colour, so every welcome is
 * an old book: gilt on leather on a dark theme, foxed parchment on a light one.
 */
const GOLD = '#C9961C'
const GILT = '#F2C24A'
const paletteRead = (): string[] => {
  const mix = (share: number, other = 'var(--background)', ink = GOLD): string => resolve(`color-mix(in oklab, ${ink} ${share}%, ${other})`)
  // One narrow band of warm gold, so the gradient moves in tone, never from the bare page at one side to deep gold at
  // the other: that spread read as "mud on the right" (the user, 15 Nov), and on a dark theme as black beside bronze.
  // Light: parchment washed with gold. Dark: bronze leather, its brightest a soft gilt.
  const colours = lightNow()
    ? [mix(10), mix(15), mix(20), mix(26), mix(18, 'white', GILT)]
    : [mix(20), mix(26), mix(32), mix(38), mix(30, 'var(--background)', GILT)]
  return colours
}
/** The same list until the theme changes, so a render reads nothing and the gradient is handed the same colours. */
const paletteNow = (): string[] => (watchOnce(), (kept.palette ??= paletteRead()))
const usePalette = (): string[] => useSyncExternalStore(watchTheme, paletteNow)

/**
 * The spark the arrival's light comes from, as Arc's opening has it: a tiny, very bright point that pops in at the
 * centre of the dark with a soft halo, and glimmers there (never pulsing in and out), its halo slowly gathering as
 * if something were building. A breath before the burst it draws in, a quick squeeze, and then lets go: a flash,
 * the halo rolling out ahead of the gradient, the point staying bright at the heart of it until the light has
 * reached the edges, then gone into it. On the glow's own clock (grainient.tsx), all transform and opacity.
 *
 * Played by the browser itself (Web Animations, on the compositor): each part is drawn once and only moved and faded
 * after. Stepped by the page's frames instead (motion's `scale`), the halo was painted afresh every frame as it grew to
 * twelve times its size, and frames dropped from the moment the spark came. `onDone` once it has gone into the light.
 */
// Points in the intro (0 to 1, the glow's own `opened`): in, the long glimmer, gathering, the squeeze, the release.
const SPARK_AT = [0, 0.05, 0.2, 0.34, 0.48, SPARK_HOLD - 0.06, SPARK_HOLD - 0.015, SPARK_HOLD, SPARK_HOLD + 0.12, 0.94, 1]
const sparkFrames = (opacity: number[], scale: number[]): Keyframe[] => SPARK_AT.map((offset, i) => ({ offset, opacity: opacity[i], transform: `scale(${scale[i]})`, easing: 'ease-in-out' }))
const HALO = sparkFrames([0, 0.45, 0.5, 0.55, 0.62, 0.85, 0.7, 1, 0.75, 0.3, 0], [0.3, 0.8, 0.85, 0.9, 0.98, 1.25, 1, 2.2, 7, 11, 12])
const CORE = sparkFrames([0, 1, 0.9, 1, 0.92, 1, 1, 1, 1, 0.9, 0], [0.2, 1, 0.94, 1.05, 0.97, 1.12, 0.7, 2.1, 1.6, 1.3, 1])
/** Over the desktop: whole in the middle, given out before the screen's edges (an oval to the window's own sides). */
const SPARK_IN_MIST = 'radial-gradient(closest-side, black 45%, transparent)'
function IntroSpark({ onDone, inMist = false }: { onDone?: () => void; inMist?: boolean }): React.JSX.Element {
  const halo = useRef<HTMLSpanElement>(null)
  const core = useRef<HTMLSpanElement>(null)
  const done = useRef(onDone)
  done.current = onDone
  useLayoutEffect(() => {
    const timing: KeyframeAnimationOptions = { delay: INTRO_DELAY * 1000, duration: INTRO_SECONDS * 1000, fill: 'both', easing: 'cubic-bezier(0.42, 0, 0.58, 1)' }
    const glow = halo.current?.animate(HALO, timing)
    const point = core.current?.animate(CORE, timing)
    void glow?.finished.then(() => done.current?.(), () => undefined)
    return () => (glow?.cancel(), point?.cancel())
  }, [])
  return (
    // In the mist over the desktop (`inMist`) its light gives out before the screen's edges, as the mist does: rolled out
    // to the edge at its burst, it read as a sheet's edge over the desktop (6% at the screen's top on a 1080-high screen).
    // Soft light, not screen: screen on grainient flashed as a white glitch sheet (user, 24 Nov). Grainient itself stays.
    <span aria-hidden data-intro-spark className="pointer-events-none absolute inset-0 z-[1] grid place-items-center mix-blend-soft-light"
      style={inMist ? { maskImage: SPARK_IN_MIST, WebkitMaskImage: SPARK_IN_MIST } : undefined}>
      {/* The halo: wide and soft, gathering through the hold, then rolling out ahead of the light. */}
      <span ref={halo} className="col-start-1 row-start-1 size-36 shrink-0 rounded-full opacity-0"
        style={{ background: 'radial-gradient(circle, rgb(255 233 168 / 0.42) 0%, rgb(250 189 47 / 0.16) 38%, rgb(250 189 47 / 0.05) 62%, transparent 74%)' }} />
      {/* The point itself: a hot white-gold core, glimmering slightly, squeezed and then flashing as it lets go. */}
      <span ref={core} className="col-start-1 row-start-1 size-[0.3529rem] rounded-full bg-[#fffaf0] opacity-0"
        style={{ boxShadow: '0 0 5px 2px rgb(255 240 200 / 0.85), 0 0 14px 5px rgb(250 189 47 / 0.4), 0 0 28px 10px rgb(250 189 47 / 0.16)' }} />
    </span>
  )
}

function GrainBackdrop({ page, arrival, arriving, held, rushed, onBloomed }: { page: number; arrival: number; arriving: boolean; held: boolean; rushed: boolean; onBloomed?: () => void }): React.JSX.Element {
  const light = useLightTheme()
  const colours = usePalette()
  const grain = useRef<GrainientHandle>(null)
  // A page turned: one slow swirl toward the words' side, the way it went. Not on the first page shown, nor with motion off.
  const was = useRef(page)
  useEffect(() => {
    if (was.current === page) return
    const forward = page > was.current
    was.current = page
    if (page < 0 || still()) return
    grain.current?.nudge(0.38, 0.45, forward ? -1 : 1)
  }, [page])
  return (
    <div aria-hidden data-welcome-bg="grainient" className="absolute inset-0">
      {/* A new canvas for each arrival, so each one blooms from the page's colour; skipped, it is whole at once. */}
      {/* Out of the desktop the spark is in the mist (welcome.tsx), and the gradient is whole when the page comes up under it. */}
      {arriving && !still() && <IntroSpark key={`spark-${arrival}`} />}
      {/* Its grain creeps a pixel at a time, as sand slides (grainient.tsx), instead of reshuffling every frame, which read as running. */}
      <Grainient key={arrival} ref={grain} intro={arriving} paused={held} onIntroDone={onBloomed} colors={colours} angle={55} speed={1.32} flow={0.8} silk={light ? 0.2 : 0.35} saturation={light ? 0.8 : 1} grainAmount={light ? 0.06 : 0.08} />
      {/* One even veil of the page's own colour over the whole width: not over the arrival, which fills the whole window as
          Arc's does, then in as the first words come. It used to thin out to nothing on the right, where the gradient's
          deep end showed raw and dark: "mud on the right" (the user, 15 Nov). Now warm and even from edge to edge.
          Skip intro: no 1.6s fade-in (that read as smoke clearing over Why). */}
      <div className={`pointer-events-none absolute inset-0 ${rushed ? '' : 'transition-opacity duration-[1600ms]'} ${arriving ? 'opacity-0' : 'opacity-100'} ${light ? 'bg-[color-mix(in_oklab,var(--background)_36%,transparent)]' : 'bg-[color-mix(in_oklab,var(--background)_28%,transparent)]'}`} />
      {/* On a dark theme the gradient's bright end sits under light words and cards: a film of the page's colour over all of it. */}
      {!light && <div className="pointer-events-none absolute inset-0 bg-[color-mix(in_oklab,var(--background)_20%,transparent)]" />}
    </div>
  )
}

/** On the last screen, a small arrow up at the menu bar icon itself, wherever it is. */
function TrayArrow({ tray }: { tray: { x: number; y: number } | null }): React.JSX.Element | null {
  if (!tray) return null
  const x = tray.x - window.screenX
  // Off past the window's edge, an arrow would point at nothing: the line on the screen says where instead.
  if (x < 24 || x > window.innerWidth - 24) return null
  // A window lower down has something else above it: pointing up would point at that.
  if (window.screenY - (screen as Screen & { availTop: number }).availTop > 40) return null
  return (
    <div aria-hidden className="pointer-events-none absolute top-1.5 z-10 flex -translate-x-1/2 flex-col items-center gap-0.5 text-primary" style={{ left: x }}>
      <ArrowUp className={`size-4 ${still() ? '' : 'mf-nudge-up'}`} strokeWidth={2.2} />
      <span className="text-[0.75rem] font-medium whitespace-nowrap">{APP_NAME} is up here</span>
    </div>
  )
}

/**
 * In the sandbox, a welcome asked for from your own book (lib/onboarding.ts,
 * tryWelcome) plays once on arrival, after the examples are set out. Each
 * ask plays once: a later start of the sandbox does not play it again.
 */
const PLAYED = 'welcome-carried-at'
const played = (): string | null => {
  try {
    return localStorage.getItem(PLAYED)
  } catch {
    return null
  }
}
function useCarriedWelcome(): void {
  useEffect(() => {
    if (!SANDBOX) return
    let gone = false
    void (async () => {
      const carry = await window.api.haligtree<Carry | null>('sandbox:carry').catch(() => null)
      const asked = carry?.welcome
      if (!asked || played() === String(asked.at)) return
      // The examples are set out first, a minute at most, so the welcome never covers a half-made book.
      for (let waited = 0; !gone && waited < 60000; waited += 300) {
        if ((await sandboxState().catch(() => null))?.seeded) break
        await new Promise((wait) => setTimeout(wait, 300))
      }
      // Marked played only as it plays: a first mount undone at once (React's StrictMode, in a dev build) leaves it to the second.
      if (gone || played() === String(asked.at)) return
      try {
        localStorage.setItem(PLAYED, String(asked.at))
      } catch {
        // Played anyway: once more is the worst of it.
      }
      window.dispatchEvent(new CustomEvent('haligtree:welcome'))
    })()
    return () => void (gone = true)
  }, [])
}
