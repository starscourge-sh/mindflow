import { useEffect, useRef, useState } from 'react'
import { useStepped } from '@/lib/nav'
import { step } from '@/lib/sound'
import { BookOpen, Brain, Inbox, Laptop, LayoutGrid, ListTodo, Quill, Sparkles, Sun } from '@/components/ui/icons'
import { SectionSearch, SectionTabs, type SectionTab } from './section-tabs'
import { useReading } from '@/lib/reads-in'
import { useStill } from '@/lib/motion'
import { CalendarRange, Check, X } from 'lucide-react'
import ArrowNarrowRightIcon from '@/components/ui/arrow-narrow-right-icon'
import { chime } from '@/lib/sound'
import { FOCUS_POWERS, GROUPS, POWERS, SEEN_KEY, useUsed, type Power } from '@/lib/powers'
import { TRICKS, type Trick } from '@/lib/tricks'
import { haligtree, useFocusTools, useLive } from '@/lib/haligtree'
import { lacks, meets, useCaps, WHICH, type Caps } from '@/lib/needs'
import { SANDBOX, enterSandbox } from '@/lib/sandbox'
import { useOnboarding } from '@/lib/onboarding'
import { AliveIcon } from '@/components/ui/alive-icon'
import { DEMOS, DemoLive } from './power-demos'
import { PlaceIcon, SECTIONS, type Place } from './places'
import { BackToTop, Grows, Island, MoreBelow, drawnBoxes, jumpTo, Pressed, SectionHead, Tip, toast, useScrollEnds, useSmooth } from './ui'
import { ProgressBar } from './progress-bar'
import { WhatsNewReleases } from './whats-new'
import { LearnOffer } from './study'
import './powers.css'
import rainSteamSpeed from '@/assets/scenery/rain-steam-speed.webp'
import ninthWave from '@/assets/scenery/ninth-wave.webp'
import salisbury from '@/assets/scenery/salisbury-cathedral.webp'
import hayWain from '@/assets/scenery/hay-wain.webp'
import temeraire from '@/assets/scenery/fighting-temeraire.webp'
import wivenhoe from '@/assets/scenery/wivenhoe-park.webp'
import rye from '@/assets/scenery/rye.webp'
import jungfrau from '@/assets/scenery/jungfrau.webp'
import { APP_NAME } from '../../../../main/name'
import { num, plural } from '../../../../main/dates'

/** The page's tabs, as Settings' sections: one group of cards each, writing first, then every page, then what is new. */
const EVERY_PAGE = 'Every page'
/** What changed lately, release by release: its own page once, a tab here now (cut list #122). */
export const WHATS_NEW = "What's new"
const TAB_LOOKS: Record<string, Omit<SectionTab, 'title'>> = {
  Writing: { icon: Quill, tint: 'orange' },
  Catching: { icon: Inbox, tint: 'blue' },
  'Reading and questions': { icon: BookOpen, tint: 'brown' },
  Remembering: { icon: Brain, tint: 'pink' },
  'Tasks and time': { icon: ListTodo, tint: 'green' },
  'Days and seasons': { icon: Sun, tint: 'yellow' },
  'Windows and your Mac': { icon: Laptop, tint: 'purple' },
  [EVERY_PAGE]: { icon: LayoutGrid, tint: 'gray' },
  [WHATS_NEW]: { icon: Sparkles, tint: 'blue' }
}
const TABS: SectionTab[] = [...GROUPS.map((group) => group.id), EVERY_PAGE, WHATS_NEW].map((title) => ({ title, ...TAB_LOOKS[title] }))
const TAB_KEY = 'powers:tab'

/**
 * What Haligtree can do: every power the app keeps out of sight until you need
 * it, a card each, in tabs down the left as Settings has, and every page in
 * the last. Only the open tab's cards are drawn: all hundred on one page took
 * a second to open and stalled its scrolling (qa/powers-speed.mjs). The tab on
 * show is remembered, and each change of tab is a step Back and Forward find.
 * Each card shows its power working, in miniature, says in a line what it
 * gives you, shows its keys, and has Try it: in the sandbox it opens the real
 * place and points at it (the tour's spotlight); in your own notes it opens
 * the place, and where there is nothing yet to point at, offers the sandbox.
 * A soft tick marks what your own notes say you have already used.
 */
export function PowersView({ onView, focus }: { onView: (id: string, focus?: string) => void; /** On What's new, the release to open at. */ focus?: string }): React.JSX.Element {
  const used = useUsed()
  // The focus timer turned off: its powers are not here, only the line saying where it is turned on.
  const focusTools = useFocusTools()
  const pinned = useLive(haligtree.settings, null)?.powersPinned
  const caps = useCaps()
  // A Mac without Apple Intelligence is never shown what it would do (the user, 20 Nov): its features are not listed.
  const ai = meets(caps, 'ai')
  const powers = POWERS.filter((power) => (focusTools || !FOCUS_POWERS.has(power.id)) && (ai || power.needs !== 'ai'))
  useEffect(() => {
    try {
      localStorage.setItem(SEEN_KEY, '1')
    } catch {
      // Home simply keeps offering the page.
    }
  }, [])
  const [tab, setTabState] = useState(() => {
    try {
      const kept = localStorage.getItem(TAB_KEY)
      return TABS.some((one) => one.title === kept) ? kept! : TABS[0].title
    } catch {
      return TABS[0].title
    }
  })
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null)
  useSmooth(scroller)
  useScrollEnds(scroller)
  // Back and Forward bring a tab with their own sound; a click or key plays its note too.
  const showTab = (title: string): void => {
    setTabState(title)
    // Through its smooth scrolling (jumpTo): set by hand, a glide still under way carried the new section on to where the
    // old one was heading.
    if (scroller) jumpTo(scroller, 0)
    try {
      localStorage.setItem(TAB_KEY, title)
    } catch {
      // Not remembered, but still shown.
    }
  }
  useStepped(tab, showTab)
  const [query, setQuery] = useState('')
  const searching = !!query.trim()
  const pick = (title: string): void => {
    if (searching) (chime('fold'), setQuery(''))
    if (title === tab) return
    step(TABS.findIndex((one) => one.title === title))
    showTab(title)
  }
  // Searching, the cards of every tab whose words hold it; else the open tab's.
  const words = query.trim().toLowerCase()
  const shown = searching
    ? powers.filter((power) => [power.name, power.line, power.tryIt ?? '', power.group].some((said) => said.toLowerCase().includes(words)))
    : powers.filter((power) => power.group === tab)
  // The small ones under them (lib/tricks.ts): the same tab's, or every one that holds the words searched.
  const tricks = TRICKS.filter((one) => (ai || one.needs !== 'ai') && (searching ? `${one.what} ${one.how} ${one.group}`.toLowerCase().includes(words) : one.group === tab))
  // What this Mac lacks is still listed, marked, but not counted as there to try.
  const here = shown.filter((power) => meets(caps, power.needs))
  const tried = used ? here.filter((power) => used.has(power.id)).length : 0
  const group = GROUPS.find((one) => one.id === tab)
  const working = powers.filter((power) => meets(caps, power.needs))
  return (
    <section className="grid min-h-0 min-w-0 flex-1 grid-cols-[3.5rem_1fr] grid-rows-[auto_1fr] @[44rem]/page:grid-cols-[12.5rem_1fr] @[52rem]/page:grid-cols-[14rem_1fr]">
      <SectionTabs
        sections={TABS}
        section={tab}
        searching={searching}
        pick={pick}
        label={`What ${APP_NAME} can do`}
        className="col-start-1 row-span-2 row-start-1 pt-4 pb-4 @[44rem]/page:row-span-1 @[44rem]/page:row-start-2 @[44rem]/page:pt-0"
      />
      <SectionSearch query={query} setQuery={setQuery} className="col-start-2 row-start-1 mx-5 mt-4 mb-2 @[44rem]/page:col-start-1 @[44rem]/page:mx-2" />
      <div className="relative col-start-2 row-start-2 flex min-h-0 min-w-0 flex-col @[44rem]/page:row-span-2 @[44rem]/page:row-start-1">
        {/* A page's own scroller: it runs to the window's foot under the blur and keeps New's room after its last row (data-new-room, main.css). */}
        <div ref={setScroller} data-page-scroll="" data-new-room="" className="mf-more min-h-0 flex-1 overflow-y-auto">
          <div data-powers-tab={searching ? '' : tab} className="@container/powers w-full max-w-[52rem] px-6 pt-4 pb-16">
            <header className="px-1">
              {/* The one section head (ui.tsx SectionHead): its chip numbered by its tab's place down the tabs beside it, and
                  naming what the tab holds, things it can do or the pages it has (the owner, 16 Dec, liked the chip). */}
              {!searching && <SectionHead chip={tab === EVERY_PAGE ? 'Places' : 'Powers'} n={TABS.findIndex((one) => one.title === tab) + 1} title={tab} size="lg" />}
              {searching ? (
                <p className="text-body text-muted-foreground">{shown.length || tricks.length ? `${[shown.length && plural(shown.length, 'card'), tricks.length && plural(tricks.length, 'small trick')].filter(Boolean).join(' and ')} ${shown.length + tricks.length === 1 ? 'holds' : 'hold'} “${query.trim()}”.` : `Nothing here matches “${query.trim()}”. Try fewer letters, or what it does.`}</p>
              ) : (
                <p className="mt-2 text-body text-muted-foreground">{group ? group.line : tab === WHATS_NEW ? `What changed in ${APP_NAME} lately, newest first, with a way to try each.` : `Most of ${APP_NAME} stays out of sight until you need it. These are its pages: G and a letter goes to each one from anywhere in the window.`}</p>
              )}
              {/* How far through this tab, always: from 0, so there is something to fill. */}
              {here.length > 0 && (
                <div data-powers-tried className="mt-4 flex max-w-[22rem] flex-col gap-1.5">
                  {/* Never a score of what is not done yet: at none, how many there are to try; then how many tried. */}
                  <p className="flex items-center gap-2 text-control text-muted-foreground">
                    {tried ? <><span className="font-semibold text-foreground tabular-nums">{num(tried)} of {num(here.length)}</span> tried</>
                      : <><span className="font-semibold text-foreground tabular-nums">{num(here.length)}</span> {here.length === 1 ? 'thing' : 'things'} to try</>}
                  </p>
                  <ProgressBar value={tried / here.length} label={`${tried} of ${num(here.length)} tried`} thick={3} />
                </div>
              )}
              {tab === EVERY_PAGE && !searching && <ThisMac caps={caps} missing={powers.length - working.length} />}
              {/* The same, as cards: about twenty questions on what is here, asked in Review a few a day. On
                  Remembering too, where its card is: that card's “Try it” points at it, and found nothing there. */}
              {(tab === EVERY_PAGE || tab === 'Remembering') && !searching && <LearnOffer className="-ml-2 mt-3" />}
              {/* Taken out of the sidebar's Favorites: one way to put it back, where it is missed. */}
              {pinned === false && (
                <button type="button" data-powers-repin className="mt-3 flex items-center gap-1.5 text-control font-medium text-(--mf-muted-strong) underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground"
                  onClick={() => (chime('tap'), void haligtree.setSettings({ powersPinned: true }))}>
                  Add this page to Favorites
                </button>
              )}
              {!focusTools && tab === 'Tasks and time' && !searching && (
                <p data-powers-focus-off className="mt-4 text-body text-muted-foreground">
                  The focus timer and website blocking are turned off.{' '}
                  <button type="button" className="font-medium text-foreground underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground"
                    onClick={() => void showMe({ name: 'Focus timer and site blocking', show: { view: 'settings', settings: 'Tasks', find: 'Focus timer and site blocking', at: '[data-setting]', text: 'Turn it on here.' } }, onView)}>
                    Turn them on in Settings, under Tasks
                  </button>
                </p>
              )}
            </header>
            {tab === WHATS_NEW && !searching ? <WhatsNewReleases focus={focus} onView={onView} /> : tab === EVERY_PAGE && !searching ? <Pages onView={onView} /> : (<>
              {/* Two across where there is room, as Tips lays its tips out; one in a narrow window. */}
              <div className="mt-6 grid grid-cols-1 gap-3 @[40rem]/powers:grid-cols-2">
                {shown.map((power, at) => (
                  <Card key={power.id} power={power} used={!!used?.has(power.id)} caps={caps} onView={onView} first={at < FIRST} />
                ))}
              </div>
              {tricks.length > 0 && <Tricks key={searching ? 'found' : tab} tricks={tricks} whole={searching} />}
            </>)}
          </div>
        </div>
        <MoreBelow target={scroller} />
      <BackToTop target={scroller} />
      </div>
    </section>
  )
}

/** How many of a tab's small tricks show before “Show all”. */
const SOME = 8
/**
 * The small tricks of a tab, under its cards: what each gives you, then the keys, the words or the move (lib/tricks.ts).
 * The first few, and the rest a press away; found by the page's search, all of them.
 */
function Tricks({ tricks, whole }: { tricks: Trick[]; whole: boolean }): React.JSX.Element {
  const [all, setAll] = useState(false)
  const rows = whole || all ? tricks : tricks.slice(0, SOME)
  return (
    <Island className="mt-8" group="Small tricks" title={<span data-tricks-title>Small tricks <span className="font-normal text-muted-foreground tabular-nums">{num(tricks.length)}</span></span>}>
      <Grows inner="divide-y" data-tricks={tricks.length}>
        {rows.map((one) => (
          <div key={one.what} data-trick className="grid gap-x-6 gap-y-0.5 px-4 py-2.5 @[40rem]/powers:grid-cols-[14rem_1fr]">
            <p className="text-control leading-snug font-medium text-foreground">{one.what}</p>
            <p className="text-control leading-snug text-(--mf-muted-strong)">{one.how}</p>
          </div>
        ))}
        {!whole && tricks.length > SOME && (
          <button type="button" data-tricks-all aria-expanded={all} onClick={() => (chime(all ? 'off' : 'tap'), setAll(!all))}
            className="block w-full cursor-pointer px-4 py-2.5 text-left text-control font-medium text-foreground transition-colors hover:bg-accent/60">
            {all ? 'Show fewer' : `Show all ${num(tricks.length)}`}
          </button>
        )}
      </Grows>
    </Island>
  )
}

/**
 * The painted canvases under the demos: public-domain paintings the app already ships (assets/scenery), each card
 * cropped deep into one, so it reads as brushwork rather than a picture. The same crop for a card every time.
 */
const CANVASES = [rainSteamSpeed, ninthWave, salisbury, hayWain, temeraire, wivenhoe, rye, jungfrau]
const seedOf = (id: string): number => [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7)
const canvasOf = (id: string): React.CSSProperties => {
  const seed = seedOf(id)
  return {
    // By its place in the list, so cards side by side never share a painting.
    backgroundImage: `url(${CANVASES[Math.max(0, POWERS.findIndex((one) => one.id === id)) % CANVASES.length]})`,
    // Into the lower half, where the land and water carry the brushwork; the skies are too smooth to read as canvas.
    backgroundSize: `${220 + (seed % 3) * 30}%`,
    backgroundPosition: `${15 + ((seed >>> 3) % 70)}% ${55 + ((seed >>> 9) % 35)}%`
  }
}
/** The sheet lies a degree off true, one way or the other, as paper put down by hand does. */
const tiltOf = (id: string): string => ['-rotate-1', 'rotate-[0.6deg]', '-rotate-[0.4deg]', 'rotate-1'][seedOf(id) % 4]

/** A sentence of its own after "Try it.": its first letter a capital. */
const upper = (text: string): string => text[0].toUpperCase() + text.slice(1)

/** The soft tick: done, said quietly. */
const Tick = (): React.JSX.Element => (
  <span className="flex size-4 shrink-0 items-center justify-center rounded-full" style={{ background: 'var(--mf-chip-bg-green)', color: 'var(--mf-chip-ink-green)' }}>
    <Check className="size-2.5" strokeWidth={3.5} />
  </span>
)

/**
 * On this Mac: whether everything on the page works here, said once at the top,
 * so nothing is promised to a Mac that cannot do it. Room kept from the first
 * frame: the answer comes from main a moment after the page.
 */
function ThisMac({ caps, missing }: { caps: Caps | null; missing: number }): React.JSX.Element {
  return (
    <p data-this-mac={caps ? missing : ''} className="mt-4 min-h-[1.5rem] text-control text-muted-foreground">
      {caps && (
        <>
          <strong className="font-semibold text-foreground">On this Mac{caps.major ? ` (macOS ${caps.macos.replace(/\.0$/, '')})` : ''}.</strong>{' '}
          {missing ? `${plural(missing, 'feature needs', 'features need')} a newer Mac, and ${missing === 1 ? 'says' : 'say'} so on ${missing === 1 ? 'its card' : 'their cards'}; the rest work here.` : 'Everything here works.'}</>
      )}
    </p>
  )
}

/** How much of each card's stage is in view; the one most in view is the one on stage. */
const shown = new Map<Element, number>()
const heard = new Set<() => void>()
let onStage: Element | null = null
const watcher = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((all) => {
  for (const one of all) shown.set(one.target, one.isIntersecting ? one.intersectionRatio : 0)
  let best: Element | null = null
  for (const [el, ratio] of shown) if (ratio >= 0.6 && (!best || ratio > shown.get(best)!)) best = el
  if (best !== onStage) (onStage = best), heard.forEach((tell) => tell())
}, { threshold: [0, 0.6, 0.7, 0.8, 0.9, 1] })
function useOnStage(ref: React.RefObject<HTMLElement | null>): boolean {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || !watcher) return
    const tell = (): void => setOn(onStage === el)
    heard.add(tell)
    watcher.observe(el)
    return () => {
      heard.delete(tell)
      watcher.unobserve(el)
      shown.delete(el)
      if (onStage === el) onStage = null
    }
  }, [ref])
  return on
}

/**
 * The cards a tab opens on, their pictures drawn with the page; the rest draw
 * theirs as they come within a screen of the view. All of a tab's pictures in
 * the first frame was most of the time it took to open (qa/powers-speed.mjs).
 */
const FIRST = 4
const near = new Map<Element, () => void>()
const nearing = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((all) => {
  for (const one of all) if (one.isIntersecting) near.get(one.target)?.()
}, { rootMargin: '100% 0px', scrollMargin: '100% 0px' })
/** True once the stage is within a screen of the view, and from then on; at once for the cards the tab opens on. */
function useNear(ref: React.RefObject<HTMLElement | null>, first: boolean): boolean {
  const [on, setOn] = useState(first || !nearing)
  useEffect(() => {
    const el = ref.current
    if (on || !el || !nearing) return
    near.set(el, () => setOn(true))
    nearing.observe(el)
    return () => (near.delete(el), nearing.unobserve(el))
  }, [ref, on])
  return on
}

function Card({ power, used, caps, onView, first }: { power: Power; used: boolean; caps: Caps | null; onView: (id: string, focus?: string) => void; /** One of the cards the tab opens on: its picture comes with the page. */ first: boolean }): React.JSX.Element {
  const has = meets(caps, power.needs)
  const stage = useRef<HTMLDivElement>(null)
  const drawn = useNear(stage, first)
  // Plays only while it is the card most in view, and never with Motion off or
  // Reduce motion. One at a time: with three or four playing together, each
  // step of each one laid the whole page out again, and it opened and
  // scrolled in jerks (qa/powers-speed.mjs).
  const seen = useOnStage(stage)
  // Read live: Motion turned off with the page open stops the demos' steps at once.
  const calm = useStill()
  const Demo = DEMOS[power.id]
  return (
    // As Apple's Tips: the power working on top, then its name, one sentence, its keys and “Try it”.
    // Every card is one shape: the grid's rows stretch them to the tallest beside them.
    // A card out of sight is not styled, laid out or painted at all (content-visibility), its last size kept so the
    // scroll never jumps: a tab of cards, each a painting under a tilted sheet with its shadow, was most of the work of
    // opening the page and of every tab switch, very little of it in the page's own code.
    <article data-power={power.id} data-mac-needs={power.needs ?? 'every'} data-mac-lacking={has ? undefined : ''} className="flex flex-col rounded-xl border bg-[color-mix(in_oklab,var(--foreground)_2.5%,transparent)] p-1.5 [content-visibility:auto] [contain-intrinsic-size:auto_25rem]">
      {/* A painted canvas, as Dia's tours set theirs: a crop of a public-domain painting, the power working on a sheet of
          paper laid on it a degree off true, and what to do, as a card floating at its foot. 7px: the card's 14px corner (every card's and island's)
          less its 6px edge and 1px line, so the corners nest. */}
      <div data-power-canvas className="relative h-[18rem] overflow-hidden rounded-[7px] bg-foreground/[0.06] bg-no-repeat" style={canvasOf(power.id)}>
        {/* Held to itself (contain): a demo's fold grows its card by height,
            which a fold has to (a clip would leave the card's edge where it
            was), and contained, each frame of it lays out only this stage. */}
        <div ref={stage} aria-hidden className={`pw-stage absolute inset-x-6 top-6 flex h-44 items-center justify-center overflow-hidden rounded-[6px] bg-background px-5 shadow-[0_10px_28px_-10px_rgb(0_0_0/0.45),0_0_0_1px_rgb(0_0_0/0.06)] [contain:strict] ${tiltOf(power.id)}`}>
          {Demo && drawn && <DemoLive.Provider value={seen && !calm}><Demo live={seen && !calm} /></DemoLive.Provider>}
        </div>
        {/* What to do, said once on the canvas: the words “Try it” takes you to, whole. Up to three lines fit under the
            sheet (the canvas is 18rem, the sheet ends at 13rem): two cut the longer ones mid-sentence ("then…"). */}
        {has && (
          <div data-power-prompt className="absolute inset-x-8 bottom-3 rounded-lg bg-background px-3 py-2 shadow-[0_8px_22px_-8px_rgb(0_0_0/0.5),0_0_0_1px_rgb(0_0_0/0.06)]">
            <p className="line-clamp-3 text-control leading-snug text-foreground">{upper(power.tryIt ?? power.show.text)}</p>
          </div>
        )}
        {used && <span className="absolute top-2.5 right-2.5" title="You have used this"><Tick /><span className="sr-only">You have used this</span></span>}
      </div>
      <div className="flex min-w-0 flex-1 flex-col px-3 pt-3 pb-1.5">
        {/* A short bold name, then one plain sentence, smaller and quieter: the macOS pair. */}
        {/* The keys are the thing to learn: beside the name, in full-size caps in the ink, never tiny grey chips at the foot. */}
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 text-[0.9375rem] leading-snug font-semibold text-foreground">{power.name}</h3>
          {!!power.keys?.length && (
            <span data-power-keys className="flex shrink-0 items-center gap-1.5">
              {power.keys.map((keys) => <span key={keys} className="flex gap-0.5"><Pressed keys={keys} each={!keys.includes(' ')} className="h-6 min-w-6 rounded-[5px] px-1.5 text-control text-foreground" /></span>)}
            </span>
          )}
        </div>
        <p className="mt-1 text-control leading-snug text-muted-foreground">{power.line}</p>
        <div className="mt-auto flex min-h-7 items-center gap-1.5 pt-3">
          {/* Only a Mac it is limited to is named: “Every Mac” on most cards said nothing. */}
          {has && power.needs && power.needs !== 'every' && <span data-which className="ml-1 truncate text-meta text-muted-foreground">{WHICH[power.needs]}</span>}
          {!has ? (
            <span data-needs={power.needs} className="ml-auto flex h-7 items-center text-control font-medium text-foreground">{lacks(caps, power.needs!)}</span>
          ) : (
            // Takes you there and points at it; how to do it yourself is its tip.
            <Tip label={upper(power.tryIt ?? power.show.text)}>
              <button type="button" aria-label="Try it" onClick={() => void showMe(power, onView)}
                className="group/show -mr-1 ml-auto flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md pr-1.5 pl-2.5 text-control font-medium text-foreground/85 transition-colors duration-150 hover:bg-foreground/[0.06] hover:text-foreground active:scale-[0.97]">
                Try it <AliveIcon icon={ArrowNarrowRightIcon} size={14} className="text-muted-foreground transition-transform duration-150 group-hover/show:translate-x-0.5" />
              </button>
            </Tip>
          )}
        </div>
      </div>
    </article>
  )
}

/** The page card, where what Try it points at lives. */
const page = (): Element | null => document.querySelector('.\\@container\\/page')

/** What to point at, once the page has come in: the first match, or the first holding the words asked for. */
function find(at: string, words?: string): Element | null {
  // The page, then the floating switch over it (Journal's scales, Tasks' Today and Later, Review's tabs): the switch is
  // drawn outside the page and fixed, so it has no offsetParent; being drawn at all is what counts.
  const places = [page(), document.querySelector('[data-float-switch]')]
  // A wrapper drawn as `display: contents` (Review's card) has no box of its own: pointed at by its first drawn child,
  // where it was never found and the tour fell back to the sandbox's example.
  const all = places.flatMap((place) => [...(place?.querySelectorAll(at) ?? [])].map((one) => drawnBoxes(one)[0])).filter((one) => !!one && one.getClientRects().length > 0)
  if (!words) return all[0] ?? null
  const word = words.replace(/^#/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const test = new RegExp(`(^|[^\\w])${words.startsWith('#') && at === 'p' ? '#' : ''}${word}([^\\w]|$)`, 'i')
  // A row whose own name is the word (a tag row reads "book", then its note), else any holding it.
  // Its accessible name counts too: a rolling label's letters are drawn twice over.
  const named = (one: Element): boolean => [one, ...one.querySelectorAll('*')].some((part) => [part === one ? null : part.textContent, part.getAttribute('aria-label')].some((said) => said?.trim().replace(/^#/, '').toLowerCase() === words.replace(/^#/, '').toLowerCase()))
  return all.find(named) ?? all.find((one) => test.test(one.textContent ?? '')) ?? null
}
const waitFor = (at: string, words?: string): Promise<Element | null> => new Promise((done) => {
  const start = performance.now()
  const look = (): void => {
    const hit = find(at, words)
    if (hit || performance.now() - start > 2500) return done(hit)
    setTimeout(look, 120)
  }
  setTimeout(look, 250)
})

/** Take you there and point at it: What Haligtree can do's Try it, and What's new's. */
export async function showMe(power: Pick<Power, 'name' | 'keys' | 'show'>, onView: (id: string, focus?: string) => void): Promise<void> {
  const show = power.show
  chime('tap')
  if (show.box) {
    window.api.showPrompt()
    return toast(show.text, undefined, 'info')
  }
  if (show.settings) {
    try {
      localStorage.setItem('settings:section', show.settings)
    } catch {
      // Settings opens where it last was.
    }
  }
  onView(show.view!, await show.focus?.())
  if (!show.at) return toast(show.text, undefined, 'info')
  const hit = await waitFor(show.at, show.find)
  if (!hit) {
    // Nothing of yours to show it on yet: the sandbox has an example.
    if (!SANDBOX) return toast(show.text, undefined, 'info', { label: 'Try in the sandbox', key: 's', run: () => void enterSandbox() })
    return toast(show.text, undefined, 'info')
  }
  document.querySelectorAll('[data-pointed]').forEach((one) => one.removeAttribute('data-pointed'))
  hit.setAttribute('data-pointed', '')
  window.dispatchEvent(new CustomEvent('haligtree:point', { detail: { title: power.name, text: show.text, keys: power.keys, at: '[data-pointed]', sandbox: !SANDBOX } }))
}

/** Each page, a line on what it is for. */
const PAGE_LINES: Record<string, string> = {
  home: 'What comes back to you, and shelves of what you kept.',
  day: 'The Journal: the day\'s writing on top, its tasks under it.',
  articles: 'What you write, in folders of your own.',
  questions: 'The questions you hold open, each gathering clues.',
  inbox: 'Everything you catch, waiting to be looked at.',
  nuggets: 'What you kept, in your own words.',
  review: 'Gems asking to be remembered, a few a day.',
  today: 'Today, Upcoming, Later, Routines and your projects, as tabs.',
  calendar: 'Your days by the hour.',
  weekpage: 'The week in a few lines, then its tasks.',
  monthpage: 'The month, and the story it was.',
  yearpage: 'The year, month by month.',
  goals: 'Days you are working toward, and the road there.',
  feed: 'The day’s twenty or so of your own things, as a timeline that ends.',
  queue: 'What you mean to read next.',
  tags: 'Every tag, and what some of them do.',
  sources: 'The people and works your notes come from.',
  stats: 'What is going up and what is going down, over months.',
  map: 'Your linked notes as dots and lines.',
  media: 'Every picture, video, PDF and recording in your book, on shelves; pinch the pictures to see more.',
  discarded: 'What you moved to the Bin, still there to bring back.',
  archived: 'Kept, out of sight. Find it again here.'
}

function Pages({ onView }: { onView: (id: string) => void }): React.JSX.Element {
  // The Year has no letter of its own: it sits after the month, reached from the pages' Day, Week, Month, Year.
  const list: (Place & { key?: string })[] = SECTIONS.filter((section) => PAGE_LINES[section.id])
  list.splice(list.findIndex((section) => section.id === 'monthpage') + 1, 0, { id: 'yearpage', label: 'Year', icon: CalendarRange, tint: 'yellow' })
  return (
    <section id="powers-every-page" aria-label="Every page" data-group="Every page" className="mt-4">
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-x-6 @[34rem]/powers:grid-cols-2">
        {list.map((section) => (
          <button key={section.id} type="button" onClick={() => (chime('tap'), onView(section.id))}
            className="group -mx-2 flex items-start gap-3 rounded-lg px-2 py-2.5 text-left transition-colors duration-150 hover:bg-foreground/[0.05]">
            <span className="mt-0.5"><PlaceIcon place={section} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-control font-medium text-foreground">{section.label}</span>
              <span className="block text-meta leading-relaxed text-muted-foreground">{PAGE_LINES[section.id]}</span>
            </span>
            {section.key && <span className="mt-0.5 flex gap-0.5"><Pressed keys={`G ${section.key.toUpperCase()}`} /></span>}
          </button>
        ))}
      </div>
    </section>
  )
}

/**
 * One line on Today for someone new: Haligtree does more than it shows. Gone once
 * the page has been opened, or put away by hand.
 */
export function PowersLine({ onView }: { onView: (id: string) => void }): React.JSX.Element | null {
  const state = useOnboarding()
  useReading(!state)
  const [gone, setGone] = useState(() => {
    try {
      return !!localStorage.getItem(SEEN_KEY)
    } catch {
      return false
    }
  })
  if (gone || !state) return null
  const fresh = state.sandbox || (!!state.welcomed && Date.now() - new Date(state.welcomed).getTime() < 30 * 86400000)
  // Getting started is up and says the same in its last line.
  const shelf = !state.sandbox && !!state.welcomed && !state.hidden && !(state.doneAt && Date.now() - new Date(state.doneAt).getTime() > 3 * 86400000)
  if (!fresh || shelf) return null
  const away = (): void => {
    chime('fold')
    setGone(true)
    try {
      localStorage.setItem(SEEN_KEY, 'hidden')
    } catch {
      // Back next time, then.
    }
  }
  return (
    <div className="flex items-center gap-1 text-control text-muted-foreground">
      <button type="button" onClick={() => (chime('tap'), onView('powers'))} className="group -ml-2 flex min-w-0 items-center gap-1.5 rounded-md px-2 py-1 text-left transition-colors hover:bg-foreground/[0.05]">
        <span className="truncate">{APP_NAME} does more than it shows.</span>
        <span className="shrink-0 text-foreground underline decoration-foreground/25 underline-offset-4 group-hover:decoration-foreground/60">See what it can do</span>
      </button>
      <button type="button" aria-label="Hide this" onClick={away} className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground">
        <X className="size-3.5" />
      </button>
    </div>
  )
}
