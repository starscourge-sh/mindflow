import { createContext, Fragment, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AnimatePresence, motion, type Transition } from 'motion/react'
import { createPortal } from 'react-dom'
import { chime } from '@/lib/sound'
import { isKey, keySaid } from '@/lib/keys'
import { EASE, still } from '@/lib/motion'
import { CAM, ENTER, MORPH, MOVE } from './welcome-reel'
import { useSurface } from '@/lib/use-alive'
import { call, useLive, haligtree, splitTags, type Counts, type GoalAttention, type Item, type Recap, type Settings, type SpanSession, type Task } from '@/lib/haligtree'
import { spanBefore } from '@/lib/span-before'
import { meets, readCaps, useHas } from '@/lib/needs'
import { useShelf } from '@/lib/books'
import { pictureIn } from './collection-header'
import { pulpFor, type Voice, type WrapPage } from '../../../../main/wrap-lines'
import type { WrapBook } from '../../../../main/wrap-book'
import { taskName } from '@/lib/tasks'
import markLeaves from '@/assets/mark-gold-leaves.png'
import { DateStamp, DropCap, Gull, Hand, Roll, RollText, WrapRest } from './wrap-art'
import { CHAPTER, WrapBackdrop, pageColour } from './wrap-backdrop'
import { framePictures } from '@/lib/picture-focus'
import { Orb } from './orb'
import { finale, WrapMusic } from './wrap-music'
import { curiousOf } from './wrap-curious'
import { PAGES, STAGE, TYPE, WASH, type PageInk } from './wrap-look'
import { Kbd, refuse, Tip, toast, whyFailed } from './ui'
import { GoalMenu, useGoalsUnderWay } from './task-goal'
import { GIVE_UP, settle } from './goals-view'
import { HoldButton } from './hold-button'
import { Copy, Download, X } from 'lucide-react'
import { focusOf, minutesOf, plannedVsDid } from './planned-did'
import { bySite, sentAwaySince, siteSaid, timesSaid } from './site-block-field'
import { dayjs, dayKey, hourWords, howLong, num, plural } from '../../../../main/dates'
import { keptSaid as keptLines } from '../../../../main/counts'
import { nonZero, quietLine } from '@/lib/nonzero'
import { issueOf, shareAsCard, SIZES as SHARE_SIZES } from '@/lib/share-card'
import { ChevronDown, ChevronLeft, ChevronRight } from '@/components/ui/icons'
import { APP_NAME } from '../../../../main/name'
import { clip, quoted } from '../../../../main/clip'
import { pictureOfElement, pictureOfThing } from '@/lib/offscreen-picture'
import { pictureName } from '@/lib/picture-name'
import { useCornerDock } from '@/lib/layer-watch'
import { WrapTicket } from './wrap-stamp'
import { CARD_SHADOW, FLOWN, H as CARD_H, PlaneRun, PostcardFace, RUN_SECONDS, W as CARD_W, type Run } from './postcard'
import { DayLeaf, Press, Slip } from './digest-form'
import { Postmark } from './memory-postcard'
import { MOOD_INK, MOOD_WORD, type Mood } from './mood'
import type { DaySky } from '../../../../main/sky'
import { PRESS, PressInk } from './ink'
import { MonthOnFilm, ThoughtOverDrawing, WeekReel, WhoYouMet, WrapHeld } from './digest-reel'
import { Cover, COVER_SHARE, IssueStamp, Piled, PileLine, PrintPile, usePrint, type Issue, type TallPrint } from './digest-prints'
import { GROUND, Keepsake, TicketChip, type Track } from './digest-tickets'
import { MonthOfWeeks, YearOfMonths } from './digest-gathered'
import { Planner, type PlannerDay } from './digest-planner'
import { Art, DAY_SMALL, DayMark, freshPaintings, Struck, Held, HourDots, MonoCard, Painting, paintingFor, Receipt, WordBars, CoilStamp, Shelf, ThemeCountdown } from './wrap-series'

/**
 * A week, a month or a year, wrapped: a short run of cream pages, one thing each, turning like a trailer. The lines
 * you kept copied out by hand with who said them, a passage beside your own note on it, what you read from, an index
 * of your themes, the words you used most, your pictures, the journal's first and last lines, the days you wrote, the
 * hour ideas came, what went well, focus, the sites kept off and planned against did, then the span in figures. One
 * page at a time, never a book object: the app is already the book. Every number says what it counts. ← → turn,
 * Esc closes; any page can be copied or saved as a picture. Made from your own notes, on this Mac.
 *
 * It comes to you: once a week, a month or a year ends, it arrives at the top of Home (WrapArrival) with a dot on the
 * sidebar's Home, until it is seen; ⌘K, the week's card and Stats open it again.
 */

/**
 * The timing table. One thing moves at a time: the card or the page is the gesture, then at most one accent, then the
 * page's idle life. Nothing on a page builds itself in; every page is whole the moment it shows. Seconds; the code
 * reads every number from OPEN and TURN below.
 *
 * The opening is the welcome's old way in (the desktop softens under a veil first, then the thing arrives), at a
 * sheet's pace, and on the welcome's springs (welcome-reel.tsx CAM, MORPH) and its ease (ENTER):
 *   step        what moves                       how                                         then
 *   0.00        the room                         the window behind frosts and dims: one fade, nothing to read yet, no card: the
 *                                                0.4 ENTER (OPEN.room)                       room changing is the anticipation
 *   0.20        the slider                       the rounded card with the span's moving     waits for its facts (at most
 *               (or once its facts are read)     light grows from where it was asked for     OPEN.wait), so the page is ready
 *                                                (the postcard, or the middle) to its place, when it lands; past that it comes
 *                                                one spring with no bounce, never past its   with the orb and the page fades in
 *                                                size; its light is drawn at its rest size   in place
 *                                                from the first frame (never resized)
 *   +0.30       the page                         the paper page and the foot come up inside  as the card is settling: one motion
 *                                                it: 8 px rise (0.35 ENTER), an even fade (0.4 MOVE)
 *   +0.60       one accent                       the date stamp thumps on (the title page)    the light breathes with it
 *   +1.20       rest                             the page's living drawing and the gull's     idle life, after the page has arrived
 *                                                own flight (it keeps flying, page to page)
 *   a turn      the page                         the old page's words go first (0.12, out),   the slider and the paper stay
 *                                                then the new page comes whole (0.2, in),     put; never two pages' words at
 *                                                each with a 5 px drift the way you go        once, never a blank sheet between
 *   0.25        at most one accent               the page's hero figure counts up (Days,      most pages have none
 *                                                Figures); the title page's stamp
 *   rest        the gull flies to its place,     then the living drawing comes in             the gull never moves during a turn
 *               a short run of beats
 *   closing     the slider with its page, then   one plain reverse, 0.24 in all (CLOSE): the  the room clears a beat behind:
 *               the room                         card sinks to 96% and fades, 0.16           nothing sharp under a fading page
 * The light in the slider changes to the new page's wash only once the page has come to rest. The music is its own
 * (wrap-music.ts). Reduce motion or Motion off: nothing grows or rises; the room, then the card with its page, fade in
 * place; pages are simply replaced, nothing is alive.
 */
const OPEN = { room: 1.1, lead: 0.5, wait: 0.6, page: 0.3, land: 0.2, accent: 0.6, rest: 1.2 } as const
/**
 * The full arrival, the first time a digest is opened: the onboarding's old staging (a veil first, then the thing), its
 * moments kept in the same order and the same proportions at 0.6 of its pace (seconds from the card setting off):
 *   welcome (ms)                  digest (s)   what
 *   coverFrom 900, coverTo 3300   0.45-1.9     the page you were on dissolves in place into the light, one crossfade, nothing travelling
 *                                              (the owner, 3 Dec: "the slide up is tacky, what feels more premium is the current page
 *                                              disolving into that brown"); its grain and gradient are already where they stay
 *   lightFrom 3300, lightTo 5000  1.4-2.4      the light comes: dim to full
 *   handFrom 5600, handTo 7600    2.8-4.0      a line in the book's hand is written on: "A digest kept by …"
 *   markFrom 9600, nameFrom 10400 5.0, 5.4     the issue rises, then the name a word at a time
 *   shrinkFrom 11300, To 12800    6.3-7.2      the whole scene, words and all, draws in to the card's place
 *   titleOutFrom 15200, To 16200  8.4-9.0      the words go back into the light
 *   sweepFrom 16000               8.9          the page comes up over them (`page`), the stamp thumps on with the music
 * The digest's music fades in under all of it (wrap-music.ts).
 */
// Slower, every step given room (the owner, 3 Dec: "intro still too quick, including the writing animation and the
// animation from full screen to small window, also please using a natural feeling easing there").
const ARRIVAL = { cover: [0.6, 2.6], light: [2.0, 3.4], hand: [3.6, 5.9], mark: [6.4, 7.4], name: [6.8, 8.0], shrink: [8.2, 10.2], titleOut: [11.0, 11.6], tease: 11.9, teaseOut: [15.5, 16.1], page: 15.9 } as const
/** The card drawing in from the whole window to its place, and its cover's words with it: one clock for both. */
const DRAW_IN = { delay: ARRIVAL.shrink[0], duration: ARRIVAL.shrink[1] - ARRIVAL.shrink[0], ease: [0.42, 0, 0.58, 1] as const }
/** A digest opened again: the short arrival, the name over the card's light, then the page. */
const SHORT = { hand: null, mark: [0.55, 1.2], name: [0.75, 1.5], titleOut: [2.7, 3.1], tease: 3.4, teaseOut: [6.9, 7.4], page: 7.3 } as const
/**
 * The tease (the owner, 3 Dec: "add suspense between the digest opening and the first stat screen ... right now you
 * just slap it on"), Wrapped's "5,010 songs kept you company. But one rose above them all. Cue the countdown.": once
 * the name has gone, the span's strongest figures come up over the light one at a time, each a beat after the last,
 * then the promise of what waits at the end, held, and only then the first page. Seconds from `tease`.
 */
// Each figure a beat after the last, and the promise held only as long as it takes to read: the light alone moving on
// after it read as a wait (the 18 Dec board, 1.1 s cut from both arrivals).
const TEASE = { step: 0.8, promise: 0.35, rise: 0.7 } as const
/** The counts' band: its inset from the card's sides (the cover's own, so its left edge is the name's), and half the room between two figures, where their hairline stands. */
const TEASE_EDGE = '5.5%'
const TEASE_GUTTER = 'clamp(14px, 2.2vw, 30px)'
/** The numerals' size by how many figures share the band: one alone, two, three. */
const TEASE_SIZE = ['clamp(84px, 14vw, 176px)', 'clamp(72px, 11.5vw, 144px)', 'clamp(56px, 9.5vw, 120px)'] as const
/**
 * Plays itself (work list 147), as Spotify Wrapped does: each page held long enough to read it at 200 words a minute
 * plus a beat, never under `least` or over `most`. The music plays on under the turns. The last page waits for “Finish”.
 */
// From reading, not halving (the owner, 3 Dec: first "too long", then "flashing", "can you not figure out how long most
// people would need to read"): adults read about 250 words a minute; a page holds its words at that pace plus a one
// second beat to take in its picture, never under 4 s (a page of a few words still needs finding) or over 9 s (the page
// then waits on you; ‹ › and the keys turn sooner or hold).
const AUTO = { wpm: 250, beat: 1, least: 4, most: 9 } as const
/**
 * “Finish”, the end as a moment (131): the score's last hit lands, the card holds a beat on the page as it is (no
 * postmark over it: the owner, 3 Dec, "tacky stamp"), then goes down as it came (the close, CLOSE) at `hold`.
 */
const FINISH = { hold: 1.7 } as const
/** Closing, the opening in reverse and quicker: the slider (its page in it) goes, and the room a beat behind it. */
const CLOSE = {
  // Longer both ways (the owner, 3 Dec: "make the fade in and out longer before and after digest").
  slider: { duration: 0.5, ease: MOVE },
  room: { duration: 0.9, delay: 0.2, ease: MOVE }
} as const
/** The page coming up inside the slider: from 8 px low, never scaled; its fade even (MOVE), so paper over the light never flashes on. */
const ARRIVE = { duration: 0.35, ease: ENTER, opacity: { duration: 0.4, ease: MOVE } } as const
/**
 * A turn is a hand-off, never a crossfade (the 13 Dec digest audit: the last page's title lay half faded over the next
 * page's words): the old page leaves in `out`, quicker than the new one arrives in `in`, and the new one starts only once
 * the old has gone (mode "wait"). The paper under both never fades, so the gap between them is one or two frames of the
 * same paper, never a blank page held for a beat. Each page arrives whole: its section's name (the running head and
 * the margin tab), its words and its drawing come as one, with no stagger; its one accent plays after it lands.
 */
// The old page's words drop below a tenth within about 60 ms (an ease-out fade), and the new page starts at 70 ms, mounted
// at once beside it, so neither two pages' words nor an empty page show (waiting for the exit first left 150 to 370 ms
// of bare paper while the next page was drawn: the 13 Dec digests run).
const TURN = { out: 0.12, in: 0.2, after: 0.07, drift: 5, accent: 0.25, rest: 0.25, resolve: 0.45 } as const
// No lead-in page between pages any more (the 13 Dec audit, "take the wheel"): eighteen sections each behind a page of
// their own name on crumpled paper doubled the turns, its name was written on letter by letter ("How the days f"), and
// it faded off over the page's words. The section's name now arrives on the page itself, as its running head.
/**
 * A line in the hand written on, left to right, under a soft-edged mask: a hard clip cut letters in half as it passed,
 * and a frame caught "the" as " ;" ("But one line rose above ;", the 13 Dec audit). The mask is three times the line's
 * width, solid for its first third and fading over the next 7%, slid from fully off to fully on.
 */
const WRITE = {
  style: { maskImage: 'linear-gradient(90deg, #000 33%, transparent 40%)', maskSize: '300% 100%', maskRepeat: 'no-repeat' },
  from: { maskPosition: '100% 0%' },
  to: { maskPosition: '0% 0%' }
} as const
/** How long an accent takes. */
const ACCENT = 0.6
/** Seconds after the figures page's accent until the first figure comes in (no envelope first: the owner, 3 Dec). */
const FIGURES_IN = 0.3
/**
 * The one accent each page may have, after it has landed (work list 244, the digest as printed things): the title's
 * object set down and postmarked, stubs slid in, spines risen, the timeline drawn, tags hung, the film slid a frame,
 * the torn days lifted, the closing stamps laid; a count rolling up. The rest have none.
 */
const ACCENT_OF: Partial<Record<Kind, 'stamp' | 'roll' | 'set'>> = { tag: 'set', goals: 'set', moods: 'set', about: 'set', well: 'set', intro: 'stamp', lines: 'set', reading: 'set', met: 'set', themes: 'set', pictures: 'set', journal: 'set', learned: 'set', days: 'roll', figures: 'roll', words: 'set', hours: 'roll', focus: 'roll', sites: 'roll', plan: 'roll' }

/**
 * The type system. Four roles, each one face (wrap-look.ts TYPE), each stepped by rank in size and never in a second
 * face. Every word on these pages is set in one of these and nothing else:
 * - display (Instrument Serif, roman, its one weight): the heroes only. `hero` the span's name, `big` a page's one big
 *   figure, `head` a page's headline (`headLead` when it is the page's whole point), `figure` a number in a list.
 * - read (Fraunces, roman, regular): everything read. `lead` the one line under a title, `body`, `small` what a figure
 *   counts, quieter. Italic only for the title of a work, as print does.
 * - label (the Mac's own sans): `label`, small capitals over a piece, tracked and quiet; `tab`, the margin's section name.
 * - hand (La Belle Aurore): the person's own words and the lines they copied out; never anything the app says.
 */
const ROLE = {
  // The key type is printed, not shown: letterpress ink through the paper's grain (ink.tsx PRESS), on every page's title and hero.
  hero: { fontFamily: TYPE.display, fontSize: '4.4em', lineHeight: 0.92, fontWeight: 400, ...PRESS },
  big: { fontFamily: TYPE.display, fontSize: '3.8em', lineHeight: 0.95, fontWeight: 400, ...PRESS },
  headLead: { fontFamily: TYPE.display, fontSize: '2.7em', lineHeight: 1.02, fontWeight: 400, letterSpacing: '-0.005em', ...PRESS },
  head: { fontFamily: TYPE.display, fontSize: '2.2em', lineHeight: 1.05, fontWeight: 400, letterSpacing: '-0.005em', ...PRESS },
  figure: { fontFamily: TYPE.display, fontSize: '1.5em', lineHeight: 1, fontWeight: 400 },
  lead: { fontFamily: TYPE.serif, fontSize: '1.2em', lineHeight: 1.4, fontWeight: 400 },
  body: { fontFamily: TYPE.serif, fontSize: '1em', lineHeight: 1.45, fontWeight: 400 },
  small: { fontFamily: TYPE.serif, fontSize: '0.86em', lineHeight: 1.45, fontWeight: 400, color: 'var(--wp-quiet)' },
  label: { fontFamily: TYPE.label, fontSize: '0.66em', lineHeight: 1.3, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--wp-quiet)' },
  tab: { fontFamily: TYPE.label, fontSize: '1.3em', lineHeight: 1, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase' },
  hand: { fontFamily: TYPE.hand }
} as const satisfies Record<string, CSSProperties>

/** "month:2026-10", "week:2026-10-12" or "year:2026"; `from`, the box it was asked from (the postcard), to grow out of. */
export const openWrap = (id: string, from?: WrapFrom): void => void window.dispatchEvent(new CustomEvent('haligtree:wrap', { detail: from ? { id, from } : id }))
/** ⌘K's rows for each span, by name: Not now on Home's cover says which one opens it again. */
export const WRAP_ROW = { week: 'Your week’s digest', month: 'Your month’s digest', year: 'Your year’s digest' } as const

type Period = 'week' | 'month' | 'year'
type Span = { period: Period; from: string; to: string }
const spanOf = (id: string): Span => {
  const [period, at] = id.split(':') as [Period, string]
  const from = dayjs(period === 'month' ? `${at}-01` : period === 'year' ? `${at}-01-01` : at).startOf(period)
  return { period, from: dayKey(from), to: dayKey(from.endOf(period)) }
}

/** Articles read in the reader in the span (main/read-time.ts): finished only with their end reached and half their reading time spent. */
type Reads = { total: number; finished: number; left: { title: string; minutes: number; needs: number }[] }
type Picture = { src: string; title: string; type: string; id: string; at?: string }

/** What the pages are made of: what main read from the book (main/wrap-book.ts), and the span's captures, focus and reading. */
type Facts = {
  period: Period; from: string; to: string
  /** "November", "November 2025", "2026" or "the week of 16 November". */
  name: string
  book: WrapBook
  /** Things caught in it (the Inbox's own count), and in the span before. */
  captures: number; before: number
  /** Captures by hour of the day, and the hour most came in (null with too few to say). */
  hours: number[]; hour: number | null
  minutes: number; sessions: number; focusTasks: { name: string; minutes: number }[]
  planned: number; did: number; planRows: { name: string; planned: number; did: number }[]
  gems: number
  /** What went well and what it taught you, from the week pages in the span (their summary; their "What I learned"). */
  well: string[]
  learned: string[]
  /**
   * Hal AI's read of each week in the span whose summary was never kept (draftsOf), oldest first: empty where Hal AI is
   * not on this Mac, with Settings' "Hal AI's read, in the digest" off, or for the reads Home makes before it is opened.
   */
  drafts: Draft[]
  sites: { site: string; count: number }[]
  reads: Reads
  /** Your own photos and paintings from the span, up to a pile of them; `saw`: how many there are in all, and how many the Mac has still to look at (picturesOf). */
  pictures: Picture[]
  saw: { n: number; left: number }
  /** Days in the span so far: a month still running counts to today. */
  days: number
  /** The span counted the one way Stats and Home count it (main/counts.ts): reviews, tasks, people and sources. */
  counts: Counts
  /** One whole sentence of your own from the span (main's recap: the longest plain one, nothing quoted or private). */
  line: string | null
  /** The tag kept most in the span, for its tile. */
  tag: { name: string; n: number; /** The notes it is on, for a picture of its own. */ ids?: string[] } | null
  /** Too little for a story: one honest page in its stead, saying what there is. */
  thin: boolean
  /** The span's day moods, and the patterns in every mood up to its end (null before there are enough to say). */
  moods?: { days: Mood[]; patterns: MoodPatterns | null }
  /** The span's weather, day by day (main/day-sky.ts): the person's own pick, else the first a capture kept that day. */
  skies?: DaySky[]
  /** Every goal under way in the span and what it got there, its own logs and its steps' work (main's goals:attention). */
  goals: GoalAttention[]
  /** The first picture in each goal's own notes, by its id. */
  goalPictures: Map<string, string>
}
/** What the book says of a span, before its pictures; and a digest read whole, before it is judged too thin to tell. */
type SpanFacts = Omit<Facts, 'pictures' | 'saw' | 'thin'>
type Whole = Omit<Facts, 'thin'>
/** The last day a digest counts: today while its span still runs (a year's is out in December, before the year ends). */
const lastOf = (span: { to: string }): string => (dayKey() < span.to ? dayKey() : span.to)
/** A year's digest is the year in full once the year is over, and the year so far until then. */
const yearSaid = (span: { to: string }): string => (lastOf(span) < span.to ? 'so far' : 'in full')
type MoodPatterns = { days: number; lines: string[]; words: { word: string; n: number }[] }
type Draft = { monday: string; text: string }

/**
 * Hal AI's read of the weeks with no summary kept, as the Week page shows it (main/write.ts ai:week: written once a
 * week and kept apart from the page, never one of its fields; written again only when the week's notes changed). A
 * week never opened is written now, one at a time, so a first digest has it even if "Keep it" was never pressed (the
 * owner, 13 Dec: "for someone who tries the app out for 7 days, would be a nice touch"). Weeks still ahead are left out.
 */
async function draftsOf(mondays: string[], summaries: (string | undefined)[]): Promise<Draft[]> {
  const [settings, caps] = await Promise.all([haligtree.settings(), readCaps()])
  if (settings.digestDrafts === false || !meets(caps, 'ai')) return []
  const drafts: Draft[] = []
  for (const [at, monday] of mondays.entries()) {
    if (summaries[at]?.trim() || monday > dayKey()) continue
    const said = await call<{ text: string } | { error: string }>('ai:week', monday).catch(() => null)
    if (said && 'text' in said && said.text.trim()) drafts.push({ monday, text: said.text.trim() })
  }
  return drafts
}

/** The first day of each week in a week's or a month's span, as the week pages are keyed; none for a year. */
const mondaysOf = ({ period, from, to }: Span): string[] => {
  const mondays: string[] = []
  if (period !== 'year') for (let monday = dayjs(from).startOf('week'); dayKey(monday) <= to; monday = monday.add(1, 'week')) mondays.push(dayKey(monday))
  return mondays
}
/**
 * Hal AI's reads for the weeks of a digest that lack a summary. Asked for beside its facts, never waited on: written one
 * week after another, up to half a minute each on a busy Mac, they held the digest on "Gathering your pages…" (22 Dec).
 * A digest out and not yet opened has them written in the background, so they are usually there as it opens.
 */
const draftsFor = async (id: string): Promise<Draft[]> => {
  const mondays = mondaysOf(spanOf(id))
  const pages = await Promise.all(mondays.map((monday) => haligtree.period(`week:${monday}`)))
  return draftsOf(mondays, pages.map((page) => page.fields.summary))
}

async function factsOf({ period, from, to }: Span): Promise<SpanFacts> {
  const [since, until] = [dayjs(from).startOf('day').toISOString(), dayjs(to).endOf('day').toISOString()]
  const prior = spanBefore(period, from, to, dayKey())
  const mondays = mondaysOf({ period, from, to })
  const [recap, counts, before, book, sessions, tasks, pages, sent, read, moodDays, moodPatterns, skies, goals] = await Promise.all([
    haligtree.recap(period, since) as Promise<Recap>,
    // Every figure that Stats shows too comes from the one count (work list 303), so the two never disagree.
    haligtree.counts({ from: since, to: until }),
    haligtree.counts({ from: dayjs(prior.from).startOf('day').toISOString(), to: dayjs(prior.till).endOf('day').toISOString() }),
    call<WrapBook>('wrap:book', from, to),
    haligtree.sessionsSpan(since, until) as Promise<SpanSession[]>,
    haligtree.tasks() as Promise<Task[]>,
    Promise.all(mondays.map((monday) => haligtree.period(`week:${monday}`))),
    sentAwaySince(since),
    window.api.haligtree('read:stats', since) as Promise<{ rows: { title: string; minutes: number; needs: number; finished: boolean; lastAt: string }[] }>,
    // The span's moods, and what all of them up to its end show (main/day-moods.ts): counted there, never the model's words.
    call<Mood[]>('mood:span', from, to),
    call<MoodPatterns | null>('mood:patterns', to),
    call<DaySky[]>('sky:span', from, to),
    haligtree.goalsAttention(since, until)
  ])
  const goalPictures = new Map((await Promise.all(goals.map(async (one) => [one.id, pictureIn((await haligtree.item(one.id).catch(() => null))?.body)] as const))).filter((one): one is [string, string] => !!one[1]))
  const minutes = new Map<string, number>()
  let total = 0
  for (const one of sessions) {
    const n = minutesOf(one)
    minutes.set(one.taskId, (minutes.get(one.taskId) ?? 0) + n)
    total += n
  }
  const named = new Map(tasks.map((task) => [task.id, taskName(task.title).text]))
  const most = [...minutes].filter(([id, n]) => named.has(id) && n >= 1).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id, n]) => ({ name: named.get(id)!, minutes: Math.round(n) }))
  const plan = plannedVsDid(tasks, focusOf(sessions), from, to)
  // What went well, in your words: each week's summary, from its page or Close the week.
  const linesOf = (texts: (string | undefined)[]): string[] => texts.flatMap((text) => (text ?? '').split('\n')).map((line) => line.replace(/^[-*•]\s*/, '').trim()).filter(Boolean)
  const well = linesOf(pages.map((page) => page.fields.summary))
  const learned = linesOf(pages.map((page) => page.fields.learned))
  const inSpan = read.rows.filter((one) => one.lastAt <= until)
  const end = lastOf({ to })
  return {
    period, from, to, book,
    name: period === 'year' ? dayjs(from).format('YYYY') : period === 'month' ? dayjs(from).format(dayjs(from).isSame(dayjs(), 'year') ? 'MMMM' : 'MMMM YYYY') : `the week of ${dayjs(from).format('D MMMM')}`,
    captures: counts.captures, before: before.captures, hours: recap.hours, hour: thinkingHour(recap.hours),
    minutes: Math.round(total), sessions: sessions.length, focusTasks: most,
    planned: plan.planned, did: plan.did, planRows: plan.rows.map((row) => ({ name: taskName(row.task.title).text, planned: row.planned, did: row.did })),
    gems: counts.gems,
    counts,
    line: wholeSentence(recap.study?.line ?? null, 200),
    // The themes page's own count (notes and gems), so the tag page never names a tag on 3 notes beside #physics on 8.
    tag: book.themes[0] ?? recap.tags[0] ?? null,
    well: [...new Set(well)],
    learned: [...new Set(learned)],
    drafts: [],
    sites: bySite(sent, since, until),
    reads: { total: inSpan.length, finished: inSpan.filter((one) => one.finished).length, left: inSpan.filter((one) => !one.finished).map((one) => ({ title: one.title, minutes: one.minutes, needs: one.needs })) },
    days: Math.max(1, dayjs(end).diff(dayjs(from), 'day') + 1),
    moods: { days: moodDays, patterns: moodPatterns },
    skies,
    goals,
    goalPictures
  }
}

/**
 * Enough for a ceremony (work list 311, owner: "whats the point if there is not enough information for the ceremony"):
 * five or more things done, of at least two kinds (caught, kept, journal days, reviews, focus sessions, articles
 * finished). Less is not announced on Home; opened anyway, it is one plain page ("A quiet week: 3 things caught,
 * nothing reviewed").
 */
const enough = (f: SpanFacts): boolean => {
  const done = nonZero([f.captures, f.gems, f.book.journal.days, f.counts.reviews, f.sessions, f.reads.finished].map((n) => ({ n })))
  return done.length >= 2 && done.reduce((sum, one) => sum + one.n, 0) >= 5
}
/** Whether a span ("week:2026-11-16", "month:2026-10") has enough to wrap: Home and the month's offer ask before offering it. */
export const worthWrapping = (id: string): Promise<boolean> => factsOf(spanOf(id)).then(enough, () => false)

/** The hour most captures came in, when there are 8 or more and it holds more than the next hour does; else null. */
const thinkingHour = (hours: number[]): number | null => {
  const total = hours.reduce((sum, n) => sum + n, 0)
  const order = hours.map((n, hour) => [n, hour] as const).sort((a, b) => b[0] - a[0])
  return total >= 8 && order[0][0] > order[1][0] ? order[0][1] : null
}

/** The prints in the pile (digest-prints.tsx PrintPile). */
const PILE = 7
/**
 * Your pictures from the span: up to a pile of them, spread evenly from its first day to its last, how many there are in
 * all, and how many the Mac has still to look at (main/own-pictures.ts, which says what counts as one of yours). None
 * with Settings' list pictures off. `whole`: every one is looked at first, however long it takes. A digest is told
 * without its pictures where they cannot be had.
 */
async function picturesOf({ from, to }: Span, whole: boolean): Promise<Pick<Facts, 'pictures' | 'saw'>> {
  const shown = (await haligtree.settings()).thumbnails !== false
  const { pictures, left } = (shown && (await call<{ pictures: Picture[]; left: number }>('pictures:own', from, to, whole).catch(() => null))) || { pictures: [], left: 0 }
  return { pictures: spreadOut(pictures.map((one) => ({ ...one, title: splitTags(one.title).text })), PILE), saw: { n: pictures.length, left } }
}

type Kind = 'quiet' | 'intro' | 'weeks' | 'lines' | 'thought' | 'own' | 'reading' | 'met' | 'themes' | 'tag' | 'words' | 'pictures' | 'journal' | 'learned' | 'days' | 'moods' | 'about' | 'hours' | 'well' | 'drafts' | 'focus' | 'sites' | 'plan' | 'goals' | 'figures' | 'next' | 'letter' | 'idea' | 'back' | 'known' | 'curious'
/** Each page's name: for the counter, the running head and screen readers. */
/** The word down each page's margin, as a notebook's section tab. */
const TAB: Record<Kind, string> = {
  quiet: 'Quiet', intro: 'Title', weeks: 'Weeks', lines: 'Lines', thought: 'Margins', own: 'Yours', reading: 'Read', met: 'People', themes: 'Themes', tag: 'Tag', words: 'Words', pictures: 'Seen',
  journal: 'Journal', learned: 'Learned', days: 'Days', moods: 'Moods', about: 'You', hours: 'Hours', well: 'Well', drafts: 'Week', focus: 'Focus', sites: 'Sites', plan: 'Plan', goals: 'Goals', figures: 'Figures', next: 'Next', letter: 'Post', idea: 'Again', back: 'Back', known: 'Known', curious: 'Curious',
}
const LABEL: Record<Kind, string> = {
  quiet: 'Not much yet', intro: 'Title page', weeks: 'The weeks you kept', lines: 'Lines worth keeping', thought: 'A thought of yours', own: 'In your own words', reading: 'What you read from', met: 'People and sources', tag: 'Your tag',
  themes: 'Index of themes', words: 'The words you used most', pictures: 'What you saw', journal: 'The journal', learned: 'What you learned', days: 'The days you wrote', moods: 'How the days felt', about: 'What you keep returning to',
  hours: 'When ideas came', well: 'What went well', drafts: 'A draft summary', focus: 'Focus', sites: 'Sites kept off', plan: 'Planned and did', goals: 'Your goals', figures: 'In figures', next: 'What comes next', letter: 'A note to future you', idea: 'The idea you kept having', back: 'The note that came back most', known: 'Things you still know', curious: 'Your kind of curious'
}
/**
 * At most this many pages: the title and the figures always, the rest by what there is to say, most telling first. One
 * more since "Your goals" came (6 Dec), so it adds its page rather than taking "How the days felt" out of a full month; one more again
 * for "What you keep returning to" (work list 9), for the same reason; and once more for the last page, the postcard to
 * future you (work list 71), which takes no page's place.
 */
const MOST = 17
/** The order pages are read in. */
// One chapter's pages together, as wrap-backdrop.tsx CHAPTER groups them (Kept, Read, Days, Time), so each chapter is
// one stretch of the foot's line: mixed, the line read "Kept, Read, Kept, Days, Time, Kept, Time" (the owner, 14 Dec).
const ORDER: Kind[] = ['intro', 'weeks',
  'lines', 'thought', 'idea', 'own', 'themes', 'tag', 'back', 'curious', 'words', 'pictures',
  'reading', 'met',
  'journal', 'well', 'drafts', 'learned', 'known', 'days', 'moods', 'about',
  'hours', 'focus', 'sites', 'plan', 'goals',
  // The ticket of the whole span ("In figures"), the one to keep and download, is the last page, after the asks for next
  // time (the owner, 17 Dec: "the ticket takes its last page"; then "at no point did i notice the page what has a ticket
  // ui summarising the whole week and dowloadable"): before them it sat two pages from the end, behind "Finish".
  'next', 'letter', 'figures']
/** Which pages are kept when there are too many: what you kept and wrote first (your own nightly answers among it), focus and plans last. */
const WORTH: Kind[] = ['goals', 'lines', 'own', 'thought', 'journal', 'well', 'drafts', 'learned', 'reading', 'met', 'themes', 'tag', 'idea', 'back', 'known', 'curious', 'days', 'moods', 'about', 'words', 'pictures', 'hours', 'focus', 'sites', 'plan']

const kindsOf = (f: Facts): Kind[] => {
  // A thin span is one quiet page, then its ticket with only the figures it has (the 18 Dec board, day one: the first
  // week is kept like every other); with nothing at all in it, the quiet page alone.
  if (f.thin) return f.captures + f.gems + f.book.journal.days + f.book.pages + f.counts.reviews + f.book.words > 0 ? ['quiet', 'figures'] : ['quiet']
  const b = f.book
  const has: Partial<Record<Kind, boolean>> = {
    lines: b.lines.length > 0,
    thought: !!b.thought,
    own: !!f.line,
    // People and sources (work list 310): a page only with two or more to name, never a page of one or none.
    met: f.counts.people.all + f.counts.sources.all >= 2,
    // The tag you kept reaching for is the themes countdown's number one; a page of its own only without one.
    tag: !!f.tag && f.tag.n >= 2 && b.themes.length < 2,
    reading: b.sources.length > 0 || b.finished.length > 0 || f.reads.total > 0 || keptSaid(f, b).length > 0,
    themes: b.themes.length >= 2,
    words: b.used.length >= 3,
    pictures: f.pictures.length > 0,
    journal: b.journal.days > 0,
    // Close the day's answers and the week pages' own lines (the owner, 27 Nov: "a bunch of stuff available in the
    // journal pages ... that we could possibly pull insights from"): a page each only with something in it.
    learned: b.nights.learned.length + f.learned.length > 0,
    days: b.wroteOn.length >= 2,
    // Only once there are enough days with a mood to say anything over time (main/day-moods.ts PATTERNS_FROM).
    moods: !!f.moods?.patterns && (f.moods.patterns.lines.length > 0 || f.moods.days.length >= 3),
    // What your own journal and tasks show about you (work list 9): only with something counted to say, and when it is on.
    about: !!f.book.about && (f.book.about.returning.length > 0 || f.book.about.doing.length > 0),
    hours: f.hour !== null,
    well: f.well.length + b.nights.well.length > 0,
    // Hal AI's read of a week whose summary was never kept: a page of its own, set apart as Hal AI's (DraftWeeks).
    drafts: f.drafts.length > 0,
    focus: f.minutes >= 1,
    sites: f.sites.length > 0,
    plan: f.planRows.length > 0,
    // Your goals, which got your time and which did not (the owner, 6 Dec: "this is guilt i actually want"): whenever any is under way.
    goals: f.goals.length > 0,
    // The new pages (the owner, 8 Dec, "add to cart"): each only with something true to say, never a page of zeros.
    idea: !!b.again,
    back: !!b.back,
    known: !!b.known,
    curious: !!curiousOf(f)
  }
  const kept = new Set(WORTH.filter((one) => has[one]).slice(0, MOST - 2))
  // The last page asks for one goal for the span after this one, as a bank's year in review asks for next year's
  // (the owner, 4 Dec); only while that span is still ahead, never for one already gone.
  // A month opens on its weeks and a year on its months (the 18 Dec board): the month's own calendar page, and the year's
  // days as a planner of twelve months, read straight after the title page.
  const pages = ORDER.filter((one) => one === 'intro' || one === 'figures' || (one === 'weeks' && f.period === 'month') || (one === 'days' && f.period === 'year' && b.wroteOn.length > 0) || ((one === 'next' || one === 'letter') && nextOf(f).end >= dayKey()) || kept.has(one))
  return f.period === 'year' ? ['intro', 'days', ...pages.filter((one) => one !== 'intro' && one !== 'days')] : pages
}

/** The span after this digest's: its first and last day and its name ("next week", "January", "2027"). */
function nextOf(f: Pick<Facts, 'period' | 'to'>): { start: string; end: string; name: string } {
  const start = dayjs(f.to).add(1, 'day')
  // A week is the seven days after this one, by the app's week start, as the digest's own week is.
  const end = f.period === 'week' ? start.add(6, 'day') : start.endOf(f.period)
  return { start: start.format('YYYY-MM-DD'), end: end.format('YYYY-MM-DD'), name: f.period === 'week' ? 'next week' : f.period === 'month' ? start.format('MMMM') : start.format('YYYY') }
}

/** A goal got something in the span: a step done or added, a focus session, a log of its own or on a step. */
const touchedIn = (one: GoalAttention): boolean => one.done + one.added + one.sessions + one.logs > 0
/** What a goal got, in a line: "2 steps done · 1 added · 3 focus sessions, 1 h 20 min · 2 logs"; only what is not nought. */
const gotSaid = (one: GoalAttention): string => [
  one.closedHow === 'made it' && 'Reached',
  one.done && `${plural(one.done, 'step')} done`,
  one.added && `${num(one.added)} added`,
  one.sessions && `${plural(one.sessions, 'focus session')}, ${howLong(Math.max(1, Math.round(one.ms / 60000)))}`,
  one.logs && plural(one.logs, 'log')
].filter(Boolean).join(' · ')
/** How long a goal has gone untouched, to today: "Untouched for 3 weeks"; never touched, since it was set. */
const untouchedSaid = (one: GoalAttention): string => {
  const days = Math.max(1, dayjs().startOf('day').diff(dayjs(one.touched ?? one.createdAt).startOf('day'), 'day'))
  const long = days < 14 ? plural(days, 'day') : days < 60 ? plural(Math.floor(days / 7), 'week') : plural(Math.floor(days / 30), 'month')
  return one.touched ? `Untouched for ${long}` : `Untouched since you set it, ${long} ago`
}

/**
 * Your goals over the span, the left half: the ones that got your time and what each got, from its own logs and its
 * steps' tasks (main's goals:attention). The right half has the ones that got nothing.
 */
function GoalsTouched({ f, accent }: { f: Facts; accent?: number }): React.JSX.Element {
  // Most worked on first: steps done, then time, then everything else.
  const got = f.goals.filter(touchedIn).sort((a, b) => b.done - a.done || b.ms - a.ms || b.sessions + b.added + b.logs - (a.sessions + a.added + a.logs))
  const shown = got.slice(0, 5)
  // Beside the goals that got nothing there is no room for the pile, and the words keep the page.
  const piled = got.length > 0 && f.goals.every(touchedIn)
  const words = (
    <>
      <Heading lead title={got.length ? <>{num(got.length)} of your {plural(f.goals.length, 'goal')} got your time {spanWord(f)}</> : <>None of your {plural(f.goals.length, 'goal')} got your time {spanWord(f)}</>} />
      {got.length ? (
        <ol data-wrap-goals-touched className="m-0 my-auto list-none p-0">
          {shown.map((one) => (
            <PileLine as="li" key={one.id} id={one.id} data-wrap-goal={one.id}>
              <p className="m-0 text-balance" style={{ ...ROLE.lead, lineHeight: 1.25 }}>{clip(one.title, 70)}</p>
              <p className="m-0 mt-[0.15em] tabular-nums" style={ROLE.small}>{gotSaid(one)}</p>
            </PileLine>
          ))}
          {got.length > 5 && <li className="dp-line"><Note>And {plural(got.length - 5, 'more goal')}.</Note></li>}
        </ol>
      ) : <div className="my-auto"><Note>Not a step, a session or a log on any of them.</Note></div>}
    </>
  )
  if (!piled) return words
  return <Piled at={accent} prints={shown.map((one) => {
    const own = f.goalPictures.get(one.id)
    return own ? { id: one.id, src: own, title: one.title } : painted(one.id, `goal:${f.from}:${one.id}`)
  })}>{words}</Piled>
}

/** An old painting as a print, its painter said on it, so it never passes for a picture of yours. */
const painted = (id: string, seed: string): TallPrint => {
  const { src, title, credit } = paintingFor(seed)
  return { id, src, title, credit: credit ?? title }
}
/** The picture you kept on a day, by its day. */
const keptOn = (f: Facts): Map<string, { src: string; title: string }> =>
  new Map(f.pictures.filter((one) => one.at).map((one) => [dayKey(one.at), { src: one.src, title: one.title }] as [string, { src: string; title: string }]).reverse())
/** The print for a day: the picture you kept on it with its date in your hand, else a painting. */
const printOf = (kept: Map<string, { src: string; title: string }>, id: string, day: string, seed: string, said = dayFull(day)): TallPrint => {
  const own = kept.get(day)
  return own ? { id, ...own, said } : painted(id, seed)
}

/** A day of the span by its mood, which lights the print of that day when it has one. */
function MoodDot({ day, mood }: Mood): React.JSX.Element {
  const { lit, ...on } = usePrint(day)
  return <span {...on} title={`${dayjs(day).format('D MMM')}: ${MOOD_WORD[mood - 1]}`} className="block size-[0.78em] rounded-full transition-transform duration-200" style={{ background: MOOD_INK[mood - 1], transform: lit ? 'scale(1.5)' : undefined }} />
}

/**
 * The goals that got nothing in the span, set apart and plain, each with how long it has gone untouched and the choice
 * it asks for (the owner, 6 Dec: "it would force me to decide whether the goal is even worth it"): keep it, or give it up
 * (held, as it is in Goals, with its Undo).
 */
function GoalsUntouched({ f }: { f: Facts }): React.JSX.Element {
  const none = f.goals.filter((one) => !touchedIn(one))
  // How each stands now, read live: given up here (or undone from its notice) shows as it is.
  const live = useLive(() => haligtree.items('goal'), [] as Item[], [], ['item'], 'wrap-goals')
  const [kept, setKept] = useState<string[]>([])
  if (!none.length) return <div className="my-auto"><Note>Every goal under way got something {spanWord(f)}.</Note></div>
  return (
    <div data-wrap-goals-untouched className="my-auto border-t-[1.5px] pt-[0.9em]" style={{ borderColor: 'var(--wp-rule)' }}>
      <Label>Untouched {spanWord(f)}</Label>
      <ol className="m-0 mt-[0.7em] list-none space-y-[1em] p-0">
        {none.slice(0, 4).map((one) => {
          const now = live.find((goal) => goal.id === one.id)
          const gaveUp = now?.closedHow === 'let go'
          return (
            <li key={one.id} data-wrap-goal-untouched={one.id}>
              <p className="m-0 text-balance" style={{ ...ROLE.body, ...(gaveUp ? { color: 'var(--wp-quiet)', textDecoration: 'line-through' } : {}) }}>{clip(one.title, 70)}</p>
              <p className="m-0 mt-[0.1em]" style={ROLE.small}>{untouchedSaid(one)}</p>
              <div className="mt-[0.7em] flex items-center gap-[0.6em]">
                {gaveUp ? <Note>Given up: kept under “Ended” in Goals.</Note> : kept.includes(one.id) ? <Note>Kept: still under way.</Note> : <>
                  <Press data-wrap-goal-keep onClick={() => (chime('tap'), setKept((was) => [...was, one.id]))}>Keep it</Press>
                  <HoldButton variant={null} done={GIVE_UP.done} onHold={() => settle(one, 'let go')} className="wf-press wf-quiet" style={{ fontFamily: TYPE.label }}>{GIVE_UP.say}</HoldButton>
                </>}
              </div>
            </li>
          )
        })}
        {none.length > 4 && <li><Note>And {num(none.length - 4)} more, in Goals.</Note></li>}
      </ol>
    </div>
  )
}

/** A run of days in words, as a task's own span notice says it: "Mon 7 to Sun 13 Dec", or "Mon 28 Dec to Sun 3 Jan". */
const daysSaid = (from: string, to: string): string => {
  const [a, b] = [dayjs(from), dayjs(to)]
  return `${a.format(a.isSame(b, 'month') ? 'ddd D' : 'ddd D MMM')} to ${b.format('ddd D MMM')}`
}

/**
 * The last page: one thing for the next span, written in place. A week's answer is a task across next week, one bar on
 * the Calendar, and may be a step toward a goal you have (the owner, 6 Dec: "goal vs multi-day task?"); a month's or a
 * year's is longer than two weeks, so it stays a goal, due the span's last day.
 */
function NextGoal({ f }: { f: Facts }): React.JSX.Element {
  const next = nextOf(f)
  const week = f.period === 'week'
  const [title, setTitle] = useState('')
  const [kept, setKept] = useState<{ name: string; part: string | null } | null>(null)
  // The goals still under way, for "Part of": none chosen until one is picked.
  // The month's and the year's digest goals first (task-goal.tsx goalsUnderWay): year goal, month goal, week task.
  const goals = useGoalsUnderWay()
  const open = week ? goals : []
  const [part, setPart] = useState<string | null>(null)
  const partOf = open.find((one) => one.id === part) ?? null
  const example = f.period === 'week' ? 'Finish chapter three' : f.period === 'month' ? 'Read two books, start to end' : 'Learn to draw a face'
  const span = daysSaid(next.start, next.end)
  const field = useRef<HTMLInputElement>(null)
  // The one thing already said when the week was closed comes in written, to keep as a task: never asked twice in one
  // evening (the 18 Dec board, "Close the week" leading into the digest).
  const said = useLive(() => (week ? haligtree.period(`week:${next.start}`) : Promise.resolve(null)), null, [next.start])?.fields.theme?.trim()
  useEffect(() => void (said && setTitle((now) => now || said)), [said])
  // Being written on, or holding words of yours not yet kept: the page waits (what the week's close put there is not yours to lose).
  const [caret, setCaret] = useState(false)
  useWriting(!kept && (caret || (!!title.trim() && title.trim() !== said)))
  // A week's answer is a task, so the page never calls it a goal (the coordinator, 6 Dec).
  const ask = week ? 'thing' : 'goal'
  const keepTask = async (name: string): Promise<void> => {
    // Read as words only: "Finish chapter three" is never a date.
    const made = await haligtree.addTask(name, undefined, false, [{ from: 0, to: name.length }]).catch(() => null)
    if (!made?.id) return (chime('nope'), void toast('The task was not saved: try again'))
    // One with the same name already open is that task, given next week; its Undo puts back what it had.
    const was = made.existed ? await haligtree.task(made.id) : null
    await haligtree.saveTask(made.id, { due: dayjs(next.start).hour(9).startOf('hour').toISOString(), allDay: 1, spanEnd: next.end, goal: partOf?.id ?? null })
    chime('saved')
    setKept({ name, part: partOf?.title ?? null })
    toast(partOf ? `Across next week, a step on ${quoted(partOf.title, 40)}` : 'Across next week: it is in Tasks', () =>
      void (was ? haligtree.saveTask(made.id, { due: was.dueAt, allDay: was.allDay, spanEnd: was.spanEnd ?? null, goal: was.goal ?? null }) : haligtree.unmakeTask(made.id, false, [], [])).then(() => setKept(null)))
  }
  const keep = async (): Promise<void> => {
    const name = title.trim()
    if (!name) return chime('nope')
    if (week) return keepTask(name)
    const id = await haligtree.newGoal(name, next.end, null, `Set at the end of ${f.name}'s digest`)
    if (!id) return (chime('nope'), void toast('The goal was not saved: try again'))
    chime('saved')
    setKept({ name, part: null })
    toast(`A goal for ${next.name}: it is in Goals`, () => void haligtree.dropGoal(id).then(() => setKept(null)))
  }
  const due = dayjs(next.end).format('D MMMM')
  return (
    <>
      {/* No "Next" label over it: the margin's tab says it beside it (the 13 Dec walk: the word three times on one page). */}
      <div className="my-auto max-w-[33em]">
        <p className="m-0 text-balance" style={{ ...ROLE.hero, fontSize: '2.9em' }}>Your one {ask} for {next.name}?</p>
        {/* One card from the first letter to the stamp: kept, the words stay where they were written. */}
        <form className="mt-[1.5em]" onSubmit={(event) => (event.preventDefault(), void keep())}>
          <Slip data-wrap-next={kept ? undefined : ''} data-wrap-next-kept={kept ? '' : undefined} head={`One ${ask}`} side={week ? span : `${next.name} ${dayjs(next.start).isSame(dayjs(next.end), 'month') ? dayjs(next.end).format('YYYY') : ''}`.trim()}
            line={kept ? <p data-wrap-hand className="text-pretty">{kept.name}</p>
              : <input ref={field} value={title} onChange={(event) => setTitle(event.target.value)} onFocus={() => setCaret(true)} onBlur={() => setCaret(false)} placeholder={example} aria-label={`Your one ${ask} for ${next.name}`} style={{ fontFamily: 'inherit' }} />}
            foot={[
              ['Goes to', week ? 'Tasks' : 'Goals'], [week ? 'Across' : 'Due', week ? 'next week' : due],
              ...(kept?.part ? [['A step on', clip(kept.part, 40)] as [string, ReactNode]] : !kept && open.length > 0 ? [['Part of', <PartOf key="part" goals={open} part={partOf} onPick={setPart} />] as [string, ReactNode]] : [])
            ]}
            end={kept ? <motion.span className="wf-stamp" style={{ fontFamily: TYPE.label }} initial={still() ? false : { opacity: 0, scale: 1.5 }} animate={{ opacity: 0.86, scale: 1 }} transition={{ duration: 0.22, ease: EASE }}>Kept</motion.span>
              : <Press type="submit" idle={!title.trim()} keys="↵" onClick={(event) => !title.trim() && (event.preventDefault(), field.current?.focus())}>Keep it</Press>} />
        </form>
      </div>
    </>
  )
}

/**
 * The day the next digest of this kind comes out (dueWraps' own windows: a week's on its Sunday, a month's from its second
 * to last day, a year's from 20 December): the day a postcard written at the end of this digest lands on Home.
 */
export const arrivesOn = (f: Pick<Facts, 'period' | 'to'>): string => {
  const next = nextOf(f)
  if (f.period === 'month') return dayKey(dayjs(next.end).subtract(1, 'day'))
  if (f.period === 'year') return `${dayjs(next.start).year()}-12-20`
  const first = dayjs(next.start)
  return dayKey(first.add((7 - first.day()) % 7, 'day'))
}

type Sent = { id: string; body: string; at: string }
/** What was sent from each digest this session, so turning back to its page shows the card sent, never a blank one. */
const sentFrom = new Map<string, Sent>()
/** Every postcard sent from each digest this session, each with its pin on the line, after “Write another” too. */
const postedFrom = new Map<string, Sent[]>()
/**
 * Where the plane's run ends, from the day's point on the line: its nose at the pin's needle, from where it goes into the
 * pin and is gone (the owner, 18 Dec: "plan should disappear into pin"). `em` is the card's.
 */
const RESTS = (em: number): [number, number] => [-(CARD_W / 2) * FLOWN * em, -0.9 * em]
/** Pins sent from one digest all go in at its day: each after the first a little to one side, then the other. */
const nudgeOf = (n: number): number => (n === 0 ? 0 : (n % 2 ? -1 : 1) * Math.ceil(n / 2) * 0.75)

/**
 * One pin's drawing, in its own units: the needle's tip is 0,0, where it goes into the paper; 1 unit is this many em. A
 * real map pin's size beside the day it marks, its head as large as the words under it (the owner, 18 Dec: "dont like the
 * fact that the pin is so tine").
 */
const PIN_U = 0.1
/** It leans this far from upright, toward the top right, away from the plane resting short of it. */
const PIN_LEAN = 24
/** The head's middle, from the tip, as it stands pushed home; and how far the press takes it down the needle. */
const PIN_HEAD = [25 * Math.sin((PIN_LEAN * Math.PI) / 180), -25 * Math.cos((PIN_LEAN * Math.PI) / 180)] as const
const PIN_PRESS = 2.4
/** Along the needle, toward the tip, `by` units. */
const toTip = (by: number): [number, number] => [-Math.sin((PIN_LEAN * Math.PI) / 180) * by, Math.cos((PIN_LEAN * Math.PI) / 180) * by]

/**
 * A map pin in the paper, drawn while looking at one (the owner, 17 Dec: "make sure the pin looks more realistic than the
 * last one"; the last was a flat red map marker): a glass-bead head lit from the top left as the page is, with its bright
 * spot, a darker rim and a little warm light thrown back up from the paper; a short steel needle going in at a lean; and
 * its shadow on the paper, the needle's from the tip out to the head's soft round one, down and to the right as the
 * plane's falls. It comes down from above, larger and its shadow wide and soft, meets the paper, and is pushed in with a
 * small press: the head goes down the needle and its shadow draws in under it. `still`: simply in.
 */
function LetterPin({ day, at, nudge = 0, still: calm }: { day: string; at: string; /** Ems to one side of the day's point. */ nudge?: number; still: boolean }): React.JSX.Element {
  const raw = useId().replace(/[^a-zA-Z0-9]/g, '')
  const id = (name: string): string => `pin-${raw}-${name}`
  const box = { position: 'absolute', left: `${-14 * PIN_U}em`, top: `${-36 * PIN_U}em`, width: `${48 * PIN_U}em`, height: `${40 * PIN_U}em`, overflow: 'visible' } as const
  const [hx, hy] = PIN_HEAD
  const [px, py] = toTip(PIN_PRESS)
  const [ox, oy] = toTip(PIN_PRESS * 1.3)
  // Its shadow: the head stands about 22 units over the paper; each unit of height throws it 0.34 right and 0.6 down.
  const [sx, sy] = [hx + 7.3, hy + 13]
  const time: Transition = { duration: 0.8, times: [0, 0.55, 0.74, 1], ease: ['easeIn', 'easeOut', 'easeInOut'] }
  const go = calm ? false : undefined
  return (
    <span aria-hidden data-wrap-letter-pin data-day={day} className="pointer-events-none absolute size-0" style={{ left: `calc(${at} + ${nudge}em)`, top: 0 }}>
      <motion.svg viewBox="-14 -36 48 40" style={box} initial={go ?? { opacity: 0, x: '0.6em', y: '0.9em', filter: 'blur(3px)' }} animate={{ opacity: [0, 0.7, 1, 1], x: ['0.6em', '0em', '0em', '0em'], y: ['0.9em', '0em', '0em', '0em'], filter: ['blur(3px)', 'blur(0px)', 'blur(0px)', 'blur(0px)'] }} transition={time}>
        <defs>
          <filter id={id('soft')} x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="1" /></filter>
          <filter id={id('fine')} x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="0.5" /></filter>
        </defs>
        <g fill="rgb(28 16 6)">
          <line x1="0" y1="0" x2={sx + px * 1.6} y2={sy + py * 1.6} stroke="rgb(28 16 6)" strokeOpacity="0.32" strokeWidth="1.1" strokeLinecap="round" filter={`url(#${id('fine')})`} />
          <motion.ellipse cx={sx} cy={sy} rx="5.8" ry="5" opacity="0.3" filter={`url(#${id('soft')})`} initial={go ?? { x: 0, y: 0 }} animate={{ x: [0, 0, ox * 1.6, px * 1.6], y: [0, 0, oy * 1.6, py * 1.6] }} transition={time} />
          {/* Where it went in: the paper a touch darker round the needle. */}
          <motion.ellipse cx="0.3" cy="0.3" rx="1.6" ry="1.1" filter={`url(#${id('fine')})`} initial={go ?? { opacity: 0 }} animate={{ opacity: [0, 0, 0.45, 0.4] }} transition={time} />
        </g>
      </motion.svg>
      <motion.div className="absolute size-0" style={{ left: 0, top: 0, transformOrigin: '0 0' }} initial={go ?? { scale: 1.22, opacity: 0 }} animate={{ scale: [1.22, 1, 1, 1], opacity: [0, 1, 1, 1] }} transition={time}>
        <svg viewBox="-14 -36 48 40" style={box}>
          <defs>
            <radialGradient id={id('lit')} cx="0.34" cy="0.3" r="0.75"><stop offset="0" stopColor="#fff" stopOpacity="0.55" /><stop offset="0.35" stopColor="#fff" stopOpacity="0.08" /><stop offset="0.6" stopColor="#fff" stopOpacity="0" /></radialGradient>
            <radialGradient id={id('rim')} cx="0.4" cy="0.36" r="0.7"><stop offset="0.55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.45" /></radialGradient>
            <radialGradient id={id('back')} cx="0.62" cy="0.82" r="0.4"><stop offset="0" style={{ stopColor: 'var(--wp-page)' }} stopOpacity="0.3" /><stop offset="1" style={{ stopColor: 'var(--wp-page)' }} stopOpacity="0" /></radialGradient>
            {/* Steel has no colour of the page's: bright on the side to the light, dark on the far one. */}
            <linearGradient id={id('steel')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#eef0f2" /><stop offset="0.45" stopColor="#a7adb4" /><stop offset="1" stopColor="#5c6168" /></linearGradient>
            <filter id={id('glint')} x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="0.5" /></filter>
          </defs>
          <path d="M-0.25 0 L0.25 0 L0.8 -19 L-0.8 -19 Z" fill={`url(#${id('steel')})`} transform={`rotate(${PIN_LEAN})`} />
          <motion.g initial={go ?? { x: 0, y: 0 }} animate={{ x: [0, 0, ox, px], y: [0, 0, oy, py] }} transition={time}>
            <g transform={`translate(${hx.toFixed(2)} ${hy.toFixed(2)})`}>
              <circle data-pin-head r="7" style={{ fill: 'var(--wp-red)' }} />
              <circle r="7" fill={`url(#${id('rim')})`} />
              <circle r="7" fill={`url(#${id('lit')})`} />
              <circle r="7" fill={`url(#${id('back')})`} />
              <ellipse cx="-2.6" cy="-3" rx="1.7" ry="1.2" fill="#fff" opacity="0.85" transform="rotate(-35 -2.6 -3)" filter={`url(#${id('glint')})`} />
            </g>
          </motion.g>
        </svg>
      </motion.div>
    </span>
  )
}
/** One side of a postcard holds this much; the card on the page is no bigger (main/future-notes.ts MOST_WORDS). */
const CARD_MOST = 280

/** Told by a page while it is being written on (`useWriting`): the digest never turns it away under the person's words. */
const WrapWriting = createContext<(by: 1 | -1) => void>(() => {})
/** `on`: the page's field has the caret, or holds words not yet sent. Its turn waits for as long as that is true. */
function useWriting(on: boolean): void {
  const say = useContext(WrapWriting)
  useEffect(() => {
    if (!on) return
    say(1)
    return () => say(-1)
  }, [on, say])
}

/**
 * The last page (work list 71, the owner, 8 Dec: "a message to future you, by paper plane"): a postcard to write to the
 * next digest's you. Sent, it folds where it lies, the leaf of the day it will arrive comes up where it was, and the plane
 * loops once and flies along the days at the page's foot to that day's point, where a pin goes in (the owner, 17 Dec: "the
 * plane would fly to the point of next weeks digest then a pin would appear"); on that day it is at the top of Home
 * (home-letter.tsx). Never written by Hal AI, never counted, and only you read it. Reduce motion or Motion off: it is
 * simply sent, the plane already at the point and the pin already in.
 */
function FutureLetter({ f }: { f: Facts }): React.JSX.Element {
  const key = `${f.period}:${f.from}`
  const arrives = arrivesOn(f)
  const whose = f.period === 'week' ? 'next week’s you' : f.period === 'month' ? 'next month’s you' : 'next year’s you'
  // With its year when it is not this one: the year's card said "Monday 20 December", which read as this coming week's
  // 20th, a year early (the 13 Dec walk).
  const lands = dayjs(arrives).format(dayjs(arrives).isSame(dayjs(), 'year') ? 'dddd D MMMM' : 'dddd D MMMM YYYY')
  const today = dayKey()
  const [text, setText] = useState('')
  const [caret, setCaret] = useState(false)
  const [sent, setSent] = useState(() => sentFrom.get(key) ?? null)
  useWriting(!sent && (caret || !!text.trim()))
  const [run, setRun] = useState<Run | null>(null)
  const [landed, setLanded] = useState(() => sentFrom.has(key))
  const [posted, setPosted] = useState<Sent[]>(() => postedFrom.get(key) ?? [])
  const post = (list: Sent[]): void => (postedFrom.set(key, list), setPosted(list))
  const box = useRef<HTMLDivElement>(null)
  const slot = useRef<HTMLDivElement>(null)
  const rest = useRef<HTMLSpanElement>(null)
  const days = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const fly = (): void => {
    const root = box.current
    const card = slot.current
    const end = rest.current
    const line = days.current
    if (still() || !root || !card || !end || !line) return setLanded(true)
    const [r, c, e, l] = [root, card, end, line].map((one) => one.getBoundingClientRect())
    const em = parseFloat(getComputedStyle(card).fontSize)
    // Thrown forward off the card, it loops up and back over it, comes down the left side to today on the line at the
    // page's foot, and flies along the days, sinking as it goes, to the day it lands: every point from that day's point.
    const on = (x: number, y: number): [number, number] => [r.left + r.width * x - e.left, r.top + r.height * y - e.top]
    const along = (x: number, up: number): [number, number] => [l.left + l.width * x - e.left, -up * em]
    const to = RESTS(em)
    // Level for the last stretch, so it comes in along the line; on a narrow page the line's first third is already that.
    const level: [number, number] = [to[0] - em * 6, to[1] - em * 0.5]
    const third = along(0.3, 2)
    setRun({ mode: 'out', from: [c.left + c.width / 2 - e.left, c.top + c.height / 2 - e.top], via: [on(0.5, 0.1), on(0.24, 0.02), on(-0.03, 0.34), along(0.03, 3.4), ...(third[0] < level[0] - em * 2 ? [third] : []), level], to, em })
  }
  // One send at a time: a second press (or ⌘ Return held down) while the first is being written is the same postcard.
  const sending = useRef(false)
  const send = async (): Promise<void> => {
    const body = text.trim()
    if (sending.current || sent) return
    if (!body) return chime('nope')
    sending.current = true
    const id = await haligtree.writeFutureNote(body, arrives, issue).catch(() => null)
    if (!id) return (sending.current = false, chime('nope'), void toast('The postcard was not saved: try again'))
    const one = { id, body, at: new Date().toISOString() }
    sentFrom.set(key, one)
    setSent(one)
    post([...(postedFrom.get(key) ?? []), one])
    chime('fold')
    fly()
    toast(`On its way: it lands on ${lands}`, () => {
      void haligtree.recallFutureNote(id)
      sentFrom.delete(key)
      post((postedFrom.get(key) ?? []).filter((was) => was.id !== id))
      sending.current = false
      setSent(null)
      setRun(null)
      setLanded(false)
    })
  }
  // A new card to write; the one sent keeps its pin on the line (the owner, 18 Dec: "dont like the fact that pin
  // disppaers when i choose 'write another'").
  const another = (): void => (chime('tap'), sentFrom.delete(key), (sending.current = false), setText(''), setSent(null), setRun(null), setLanded(false))
  // A pin for each one sent: the one in flight only once its plane is in.
  const pins = posted.filter((one) => one.id !== sent?.id || landed)
  // The line's days: today at its left, the day it lands about four fifths along, and a few days past it, fainter. A day
  // a mark, or a week a mark when the days are too many to tell apart (a year's).
  const ahead = Math.max(1, dayjs(arrives).diff(dayjs(today), 'day'))
  const whole = ahead + Math.max(2, Math.round(ahead / 4))
  const ticks = Array.from({ length: Math.floor(whole / (whole > 45 ? 7 : 1)) + 1 }, (_, n) => n * (whole > 45 ? 7 : 1)).filter((n) => n !== ahead)
  const atDay = (n: number): string => `${((n / whole) * 100).toFixed(3)}%`
  const picture = f.pictures[0]
  const issue: Issue = { period: f.period, from: f.from, picture: picture && { src: picture.src, title: picture.title } }
  const paper = (body: ReactNode): React.JSX.Element => <PostcardFace day={sent ? dayKey(sent.at) : today} lands={arrives} issue={issue}>{body}</PostcardFace>
  const typed = (body: string): React.JSX.Element => <p data-letter-text className="m-0 text-pretty break-words whitespace-pre-wrap">{body}</p>
  return (
    <div ref={box} data-letter={sent ? 'sent' : 'writing'} className="relative flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col items-start justify-center gap-[1.6em] @2xl:flex-row @2xl:items-center @2xl:gap-[2.4em]">
        <div ref={slot} data-letter-card className="relative z-10 shrink-0" style={{ fontSize: '0.92em', width: `${CARD_W}em`, height: `${CARD_H}em` }}>
          {!sent && (
            <div className="absolute inset-0" style={CARD_SHADOW}>
              {paper(
                <textarea ref={field} data-letter-field value={text} autoFocus maxLength={CARD_MOST} onChange={(event) => setText(event.target.value)} onFocus={() => setCaret(true)} onBlur={() => setCaret(false)}
                  onKeyDown={(event) => (event.metaKey || event.ctrlKey) && event.key === 'Enter' && (event.preventDefault(), void send())}
                  placeholder={`Dear ${whose},`} aria-label={`A postcard to ${whose}`}
                  className="block h-full w-full resize-none overflow-hidden border-0 bg-transparent p-0 outline-none" style={{ font: 'inherit', lineHeight: 'inherit', color: 'inherit' }} />
              )}
            </div>
          )}
          {/* On its way: the leaf of the day it comes lies where the card was, and once the plane is down its postmark
              is struck. */}
          {sent && (
            <motion.div className="absolute inset-0" initial={landed || still() ? false : { opacity: 0, y: 26, rotate: 1.5 }} animate={{ opacity: 1, y: 0, rotate: -2 }} transition={{ duration: 0.7, ease: EASE, delay: RUN_SECONDS.out * 0.5 }}>
              <DayLeaf day={arrives} />
              {landed && <motion.div aria-hidden data-letter-posted className="absolute" style={{ left: '45%', top: '50%', width: '8em', marginLeft: '-7.6em', marginTop: '6em' }} initial={run ? { opacity: 0, scale: 1.35 } : false} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.24, ease: EASE, delay: 0.15 }}><Postmark at={dayKey(sent.at)} color="#8d3023" /></motion.div>}
            </motion.div>
          )}
        </div>
        <div className="min-w-0 @2xl:flex-1">
          {sent ? (
            <>
              <Heading title="On its way" note={<>It lands at the top of Home on {lands}, with the day you wrote it, {dayjs(sent.at).format('D MMMM')}.</>} />
              <Press quiet data-letter-again className="mt-[0.4em]" onClick={another}>Write another</Press>
            </>
          ) : (
            <>
              <Heading title={`Write to ${whose}`} note={<>It comes to the top of Home on {lands}, with the day you wrote it. Only you will ever read it.</>} />
              <Press data-letter-send className="mt-[0.4em]" idle={!text.trim()} keys="⌘↵" onClick={() => (text.trim() ? void send() : field.current?.focus())}>Send it</Press>
            </>
          )}
        </div>
      </div>
      {/* The days ahead along the page's foot, today to a little past the day it lands: the plane flies along them to
          that day's point, and a pin goes in there. */}
      {/* Over the card, so the plane in its loop passes above the leaf, never under it. As tall as its lowest words: they
          stood 2px past its foot, which is the page's own, so each picture that came in set the whole page smaller (useFitted). */}
      <div className="relative z-20 mt-[1.2em] h-[4.6em] shrink-0">
        <div ref={days} data-wrap-letter-line className="absolute inset-x-0 top-[2.9em] h-0">
          <div aria-hidden className="absolute left-0 h-px" style={{ width: atDay(ahead), background: 'color-mix(in srgb, var(--wp-ink) 34%, transparent)' }} />
          <div aria-hidden className="absolute right-0 h-px" style={{ left: atDay(ahead), background: 'color-mix(in srgb, var(--wp-ink) 14%, transparent)' }} />
          {ticks.map((n) => (
            <span key={n} aria-hidden className="absolute bottom-0 w-px" style={{ left: atDay(n), height: n === 0 ? '0.75em' : '0.4em', background: `color-mix(in srgb, var(--wp-ink) ${n === 0 ? 50 : n < ahead ? 30 : 14}%, transparent)` }} />
          ))}
          <span aria-hidden data-wrap-letter-lands data-day={arrives} className="absolute top-0 w-px" style={{ left: atDay(ahead), height: '0.55em', background: 'var(--wp-red)' }} />
          {/* The plane, in flight only: its nose meets the pin's head, and it goes into the pin, drawn small to the point as
              the pin is pushed home, and is gone. Its holder stands on the day's point, so it shrinks toward it. */}
          <span ref={rest} className="absolute size-0" style={{ left: atDay(ahead), top: 0 }}>
            <AnimatePresence>
              {sent && run && !landed && (
                <motion.span key={sent.id} data-plane-flying className="absolute size-0" style={{ transformOrigin: '0 0' }}
                  exit={{ opacity: 0, scale: 0.08, transition: { duration: still() ? 0 : 0.42, ease: [0.55, 0, 0.85, 0.35] } }}>
                  <PlaneRun run={run} issue={issue} face={paper(typed(sent.body))} onDone={() => (chime('stay'), setLanded(true))} />
                </motion.span>
              )}
            </AnimatePresence>
          </span>
          {/* Every postcard sent keeps its pin; one taken back (Undo) leaves with a fade, never in one frame. */}
          <AnimatePresence>
            {pins.map((one, n) => (
              <motion.span key={one.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: still() ? 0 : 0.3, ease: EASE }}>
                <LetterPin day={arrives} at={atDay(ahead)} nudge={nudgeOf(n)} still={!(run && one.id === sent?.id)} />
              </motion.span>
            ))}
          </AnimatePresence>
        </div>
        {/* Held by a box in the page's own size, as the day it lands is: by its own small type it stood on the line, struck through. */}
        <div className="absolute top-[3.65em] left-0"><Label>Today</Label></div>
        <div className="absolute top-[3.65em]" style={{ left: atDay(ahead) }}>
          <Label className="-translate-x-1/2 whitespace-nowrap">{dayjs(arrives).format(dayjs(arrives).isSame(dayjs(), 'year') ? 'ddd D MMM' : 'ddd D MMM YYYY')}</Label>
        </div>
      </div>
    </div>
  )
}

/** "Part of" on the week's card: one of your goals under way, picked in the goals' island menu, or none (the default). */
function PartOf({ goals, part, onPick }: { goals: Item[]; part: Item | null; onPick: (id: string | null) => void }): React.JSX.Element {
  return (
    <div data-wrap-part className="flex max-w-[12em] min-w-0 items-center">
      <GoalMenu goals={goals} value={part?.id ?? null} onPick={(goal) => (chime('tap'), onPick(goal?.id ?? null))} tag="wrap-part-menu">
        <button type="button" data-wrap-part-pick className="-mx-[0.3em] inline-flex min-w-0 cursor-pointer items-center gap-[0.25em] rounded-[0.3em] px-[0.3em] underline decoration-current/30 underline-offset-[0.2em] transition-colors hover:bg-current/[0.07] hover:decoration-current/60 data-[state=open]:bg-current/[0.07]"
          style={{ font: 'inherit', color: 'inherit' }}>
          <span className="truncate">{part ? part.title : 'No goal'}</span>
          <ChevronDown className="size-[0.9em] shrink-0 opacity-60" />
        </button>
      </GoalMenu>
    </div>
  )
}

/** `worst`: worst-case facts laid over the real ones, taken only under test (break-ui). */
type Ask = { id: string; worst?: Partial<Facts>; from?: WrapFrom }

/** The pages, over the window, when asked for (openWrap). */
export function WrapSheet(): React.JSX.Element | null {
  const [ask, setAsk] = useState<(Ask & { n: number }) | null>(null)
  // Where the pages never covered the window (Reduce motion, an arrival skipped early), a digest is seen once they have
  // gone, after their fade out: never in an effect's cleanup, which React's development mode runs as the pages open.
  const opened = useRef(new Set<string>())
  const gone = (): void => {
    for (const id of opened.current) if (id !== ask?.id) (opened.current.delete(id), dueWraps().includes(id) && void markWrapSeen(id))
  }
  useEffect(() => {
    let n = 0
    const listen = (event: Event): void => {
      const detail = (event as CustomEvent<string | Ask>).detail
      const one = typeof detail === 'string' ? { id: detail } : detail
      chime('slide')
      // Seen only once the pages cover what announced it (Story's `tell`): its cover on Home and its corner stamp stay
      // drawn under the frost while the arrival comes in (the owner, 6 Dec: "keep it there and unmount it when its no
      // longer visible").
      opened.current.add(one.id)
      setAsk({ ...one, n: ++n })
    }
    window.addEventListener('haligtree:wrap', listen)
    return () => window.removeEventListener('haligtree:wrap', listen)
  }, [])
  return <AnimatePresence onExitComplete={gone}>{ask && <Story key={`${ask.id}:${ask.n}`} id={ask.id} origin={ask.from} worst={window.api.quiet ? ask.worst : undefined} onClose={() => (chime('fold'), setAsk(null))} />}</AnimatePresence>
}

function Story({ id, worst, origin, onClose }: { id: string; worst?: Partial<Facts>; /** Where it was asked for: the postcard's box. */ origin?: WrapFrom; onClose: () => void }): React.JSX.Element {
  // Each opening gives out its paintings afresh, none printed twice in it (wrap-series.tsx paintingFor).
  useMemo(() => freshPaintings(), [id])
  const span = spanOf(id)
  const [read, setRead] = useState<Whole | null>(null)
  // The digest as it was made before it was said to be ready (tellOut): its pages, should reading it again take longer than it has.
  const [standIn] = useState(() => made.get(id))
  const facts = useMemo<Facts | null>(() => (read ? { ...read, thin: !enough(read), ...worst } : null), [read, worst])
  const shelf = useShelf()
  const ink = PAGES[useSurface()]
  // While the pages are open, the corner's cards wait (main's showNudge), so nothing sits over them.
  useEffect(() => (window.api.wrapReading(true), () => window.api.wrapReading(false)), [])

  // On a Mac with Apple Intelligence, the title page's one line (how the span went against the last) said again in
  // the story's voice (main/wrap-lines.ts); without it, or when its line fails the check (main hands back the plain
  // statement), a hand-written pulp line picked by the page's lean (PULP). Never a number: the pages say those.
  const ai = useHas('ai') && !worst
  const epigraph = useMemo(() => (facts && facts.period !== 'year' && !facts.thin ? opening(facts) : null), [facts])
  const pulp = useMemo(() => (epigraph && facts ? pulpFor(epigraph, id, !facts.before) : null), [epigraph]) // eslint-disable-line react-hooks/exhaustive-deps
  // The model's line; `false` once it has failed or said only the plain statement back. Without the model there is no wait.
  const [voiced, setVoiced] = useState<string | false | null>(null)
  useEffect(() => {
    if (!ai || !epigraph) return
    let live = true
    void window.api.haligtree<{ leads: Record<string, string> | null } | { error: string }>('ai:wrap', id, [epigraph], false, 'pulp' satisfies Voice)
      .then((said) => live && setVoiced('leads' in said && said.leads?.intro && said.leads.intro !== epigraph.says ? said.leads.intro : false), () => live && setVoiced(false))
    return () => void (live = false)
  }, [ai, epigraph]) // eslint-disable-line react-hooks/exhaustive-deps
  // The line is fixed once the title page has shown it: nothing swaps under the reader.
  const [lead, setLead] = useState<string | null>(null)
  const leftIntro = useRef(false)

  // Hal AI's reads come in when they are written (`drafts`), and join the pages (`joined`) only where nobody sees one
  // slip in: before the title page is up, or between two pages while their own place is still ahead. A quiet digest has
  // them at the foot of its one page, where they open by themselves.
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [joined, setJoined] = useState<Draft[]>([])
  useEffect(() => void draftsFor(id).then(setDrafts, () => undefined), [id])
  const paged = useMemo(() => (facts && joined.length ? { ...facts, drafts: joined } : facts), [facts, joined])
  const kinds = useMemo(() => (paged ? kindsOf(paged) : []), [paged])
  const [at, setAt] = useState(0)
  // Until the title page is turned past, its line may still be said again in the story's voice; after, it stays.
  useEffect(() => {
    // Turned past before the model answered: the pulp line waits there for the way back.
    if (at > 0) (leftIntro.current = true), setLead((was) => was ?? pulp)
    // Once a line is on the page it stays: a voiced one that comes later never swaps under the reader. With the model,
    // the line waits for its answer (and fades in where it stands); without it, the pulp line is there at once.
    else if (!leftIntro.current) setLead((was) => was ?? (voiced || (ai && voiced === null ? null : pulp)))
  }, [at, voiced, pulp, ai])
  // A key turns the page at once, however fast the keys come: each turn is one crossfade, and a new one simply starts
  // from where the last one is.
  // `run` counts turns pressed before the last had faded: the page still fading goes in that frame, so never more
  // than the two pages of one turn are drawn. Whether a page is still fading is told by the fade itself (its exit
  // completing), never by a clock: on a page whose drawing keeps the frames busy (the sprig, the horizon) a fade can
  // outlast its 0.22 s, and a clock let three or four pages pile up under fast keys (the 3 Dec run, the year's last pages).
  const [turn, setTurn] = useState({ dir: 1, run: 0 })
  const fading = useRef(false)
  const last = kinds.length - 1
  // The foot is there wherever there is a page to turn: a thin week's two pages turned by themselves with no way back in
  // sight (22 Dec).
  const footed = !!facts && (!facts.thin || kinds.length > 1)
  // The opening: when the card began to rise, and whether the title page is still on its first showing.
  const [rise, setRise] = useState(false)
  const firstShow = useRef(true)
  // Read afresh each time it opens, so what was kept since it was made is in it. Come after the one made ahead has shown
  // its title page, it takes its place there; once a page is turned, nothing changes under the reader.
  useEffect(() => {
    let live = true
    keptFromDigest.clear()
    void Promise.all([factsOf(span), picturesOf(span, false)]).then(([said, seen]) => {
      const whole = { ...said, ...seen }
      performance.mark('wrap:pictures')
      // Each picture's faces are asked for as the pages are gathered, never waited on: a slow Mac's Vision held the pages
      // back past the arrival (the 2 Dec runs). A crop stays unseen until its framing is known and fades in right
      // (useFramed), so it never jumps to its faces after showing.
      void framePictures(whole.pictures.map((one) => one.src))
      if (live) setRead((was) => (was && !firstShow.current ? was : whole))
    })
    return () => void (live = false)
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  // A key pressed before the pages are read is kept, and taken the moment they are.
  const early = useRef<number | null>(null)
  const [held, setHeld] = useState({ over: false, foot: false, key: false, pile: false, back: false })
  // Pages being written on: one, or for the moment of a turn between two of them, both.
  const [writing, setWriting] = useState(0)
  const say = useRef((by: 1 | -1) => setWriting((was) => was + by)).current
  const go = (to: number): void => {
    // A turn asked for while the arrival still plays skips to its end: the card comes to its place and the page up at once.
    if (arriving.current) return void ((arriving.current = false), setSkipped(true))
    if (!kinds.length) return void (early.current = to)
    const next = Math.max(0, Math.min(last, to))
    if (next === at) return
    chime(next === last ? 'wrapped' : 'page')
    firstShow.current = false
    const quick = fading.current
    // A quick turn cuts the fading page at once (a new run): nothing is left fading. A plain turn starts a fade.
    fading.current = !quick
    setTurn((was) => ({ dir: next > at ? 1 : -1, run: was.run + (quick ? 1 : 0) }))
    // Gone back to a page, you are reading it: it stays till you go on yourself, and then it plays itself again.
    setHeld((was) => ({ ...was, back: next < at }))
    setAt(next)
  }
  useEffect(() => {
    if (!kinds.length || early.current === null) return
    const to = early.current
    early.current = null
    go(to)
  }, [kinds.length]) // eslint-disable-line react-hooks/exhaustive-deps
  // The opening (the timing table above): the room alone first, then the slider grows from where it was asked for, its
  // page in it once its facts are read. `stage`: 'room' while only the room changes, 'card' once the slider is on its
  // way (it never changes size or place again), 'set' once it has come to rest.
  const [stage, setStage] = useState<'room' | 'card' | 'set'>('room')
  // A digest out now, opened by any way in (Home's cover, the corner, ⌘K, the Sunday notification), is seen once
  // nothing of the window shows: the full arrival's light done over the whole window, or, where the card never covered
  // it (Reduce motion, a skip before it had), once the pages are gone (WrapSheet's `gone`).
  const told = useRef(false)
  const tell = (): void => {
    if (told.current || !dueWraps().includes(id)) return
    told.current = true
    void markWrapSeen(id)
  }
  // The room's lead, then the card's longest wait for its facts: past that it comes with the orb.
  const [led, setLed] = useState(false)
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const lead = setTimeout(() => setLed(true), (still() ? 0.1 : OPEN.lead) * 1000)
    // With no arrival to read behind, the card comes with the pages made ahead, where there are any.
    const wait = setTimeout(() => (setSlow(true), !full && standIn && setRead((was) => was ?? standIn)), OPEN.wait * 1000)
    return () => (clearTimeout(lead), clearTimeout(wait))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // The page is laid down, unseen, the moment its facts are read, while only the room moves: the card never carries the
  // work of drawing it, and sets off only once it is down. It comes up as the card settles (OPEN.page after the card
  // sets off), or, read only after the card came (`late`), it fades in in place over the orb. `gap`: how long the laid
  // page waits for the card, so its accent and rest still count from the card.
  const [late, setLate] = useState(false)
  // The full arrival on a digest's first opening, opened from anywhere but its own postcard (that one grows from the
  // card it was asked from); the short one after.
  // Every opening is the full arrival, the page dissolving into the light before the card draws in (the owner, 3 Dec:
  // "i want all digests to start the way week used to, full page first then small window, all taking its time").
  const [full] = useState(() => !still())
  // When the card set off.
  const cardAt = useRef(0)
  // The full arrival over and the pages still not read: the ones made ahead, and only with none of those the loader (a
  // time the person sees: the arrival's length).
  const [overdue, setOverdue] = useState(false)
  useEffect(() => {
    if (!full) return
    const due = setTimeout(() => (standIn ? setRead((was) => was ?? standIn) : setOverdue(true)), ARRIVAL.page * 1000 + OPEN.lead * 1000)
    return () => clearTimeout(due)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [openedAt] = useState(() => performance.now())
  const [gap, setGap] = useState(0)
  useEffect(() => {
    if (!facts || rise) return
    // Read before the card set off: how long the page waits for it. Read after (the full arrival never waits for its
    // facts): how far into the arrival it already is, so every moment keeps the arrival's own clock (a negative gap).
    performance.mark('wrap:facts')
    setGap(stage === 'room' ? Math.max(0, OPEN.lead - (performance.now() - openedAt) / 1000) : -(performance.now() - cardAt.current) / 1000)
    setRise(true)
  }, [facts]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // The full arrival sets off on the room's lead whatever the facts: its light, its line and its name need none of
    // them (the 2 Dec run showed the loader standing in for the arrival while the pictures were framed and read).
    if (stage !== 'room' || !led || !(rise || slow || full)) return
    cardAt.current = performance.now()
    // Marks for the probes: what lands while the card draws in (qa/digests.mjs reads them beside its frames).
    performance.mark('wrap:card')
    setStage('card')
    setLate(!rise)
  }, [stage, led, rise, slow])
  const up = rise && stage !== 'room'
  // Where the slider sets off from: the postcard it was opened from, else the middle of where it rests, a little
  // smaller and lower. Measured once, as it opens; a uniform scale, so its light and its corners keep their shape.
  const [from] = useState(() => launchFrom(origin))
  const tl = full ? ARRIVAL : SHORT
  // The whole window, as a uniform scale of the card's rest box, for the full arrival to start from.
  // `crop`: how much of the card, in its own pixels, the window cuts off each side at that scale: on a window of
  // another shape than the card's, its top and foot (or its sides) run past the window's edges.
  const [{ cover, crop }] = useState(() => {
    const rest = restBox()
    const scale = Math.max(innerWidth / rest.w, innerHeight / rest.h) * 1.02
    return { cover: scale, crop: { x: Math.max(0, (rest.w - innerWidth / scale) / 2), y: Math.max(0, (rest.h - innerHeight / scale) / 2) } }
  })
  // Skipped by any turn (a key, an arrow, ‹ ›) or a click on the card while it plays; `arriving` until the page is up.
  const [skipped, setSkipped] = useState(false)
  // The page is up: the arrival (full, short or skipped) has ended. With Reduce motion, at once.
  const [arrived, setArrived] = useState(() => still())
  useEffect(() => {
    if (!facts || !drafts.length) return
    if (facts.thin || !arrived || (at > 0 && at < kindsOf({ ...facts, drafts }).indexOf('drafts'))) setJoined(drafts)
  }, [facts, drafts, at, arrived])
  const arriving = useRef(!still())
  // A late page cuts the short arrival out; the full one plays on its own clock whatever (the page then comes up at its
  // end, or the moment its facts are read if they come after).
  const cut = late && !full
  const prelude = cut || still() || skipped ? 0 : tl.page - OPEN.page
  /** A target a hair off its own, so a skip starts the move to it again, now, on the quick transition. The fade needs it
   *  too (1.001 shows as 1): left at 1 it kept the whole arrival's wait, so the page, its foot and the arrow on stayed
   *  unseen for seconds on an empty card (the owner, 16 Dec: "app seems to get stuck temporarily"). */
  const hair = skipped ? 0.001 : 0
  /**
   * The cover's corner words, moved in from where the window cuts the card (`crop`) as it draws in to rest: `x`, `y`
   * the direction of the card's edge from that corner (1 from the left or top, -1 from the right or foot).
   */
  const corner = (x: number, y: number): string => (full ? `translate(${x * crop.x}px, ${y * crop.y}px)` : 'translate(0px, 0px)')
  const shift = cut || still() ? 0 : -(OPEN.page + prelude + gap)
  // The page and its foot: after the arrival, or at once when they come after the card; with Reduce motion, a fade.
  const upAt = cut ? 0 : Math.max(0, gap + OPEN.page + prelude)
  const pageIn = still() ? { duration: 0.25, ease: ENTER } : { ...ARRIVE, delay: upAt, opacity: { ...ARRIVE.opacity, delay: upAt } }
  const openingNow = firstShow.current && at === 0
  const shownKind = kinds[at] as Kind | undefined
  const accentKind = shownKind ? ACCENT_OF[shownKind] : undefined
  // When this page's one accent plays, and when the page comes to rest (its living drawing and the gull may move).
  // After a turn the new page starts only once the old has gone (TURN.out): its accent and its rest count from there.
  const turnIn = openingNow || still() ? 0 : TURN.out
  // A skipped arrival brings the page up at once, and the first page is drawn again then (its `key` below), so its accent
  // and rest count from the skip. Its moves had their waits fixed as it was first drawn, set to the whole arrival's end:
  // clicked through, the week's stamp, the year's film and the contents stayed unseen for as long as the arrival would
  // have played (18 Dec, the week walk: a bare blue sheet where the stamp should be).
  const accentAt = openingNow ? (skipped ? OPEN.accent : OPEN.accent - shift) : TURN.accent + turnIn
  const restAt = openingNow ? (skipped ? OPEN.rest : OPEN.rest - shift) : (accentKind ? TURN.accent + ACCENT : TURN.rest) + turnIn
  // The light behind the card takes the new page's wash once the page has come to rest.
  const [litKind, setLitKind] = useState<Kind>('intro')
  // …in the page's own colour, read off the page on show as it comes to rest (wrap-backdrop.tsx `pageColour`).
  const [litColour, setLitColour] = useState<string | null>(null)
  useEffect(() => {
    if (!shownKind) return
    const lit = setTimeout(() => {
      const turned = card.current?.querySelectorAll('[data-wrap-page-area] [data-wrap-turning]')
      setLitColour(pageColour(turned?.[turned.length - 1] ?? card.current?.querySelector('[data-wrap-page-area]')))
      setLitKind(shownKind)
    }, restAt * 1000)
    return () => clearTimeout(lit)
  }, [shownKind, skipped]) // eslint-disable-line react-hooks/exhaustive-deps
  const close = onClose
  // It plays itself (AUTO, work list 147): how long this page holds, read from the words on it once it is laid down.
  // Held while the pointer is on the page or on the foot's controls, while the page is being written on (the owner, 20 Dec:
  // "the page navigates while im still typing"), by P, or once you have gone back a page (`back`); → and the side arrow still step and start the clock again. Reduce motion: no turning by itself.
  const auto = !still()
  const holding = writing > 0 || held.over || held.foot || held.key || held.pile || held.back
  const [clock, setClock] = useState<{ at: number; total: number } | null>(null)
  const left = useRef({ at: -1, ms: 0 })
  useEffect(() => {
    setClock(null)
    // Each showing of a page has its whole time: what was left the last time it was up sent a page gone back to straight
    // on again (the owner, 16 Dec: "why is clicking back buggy, it runs 2 seconds then returns").
    left.current = { at: -1, ms: 0 }
    setHeld((was) => (was.pile ? { ...was, pile: false } : was))
    // Never before the arrival has ended and the page is up (`arrived`): the first page's clock starts at its rest.
    if (!auto || !arrived || !kinds.length || at === last || kinds[at] === 'next' || stage === 'room') return
    // Measured once the page has come to rest, so its own words are on it.
    const measure = setTimeout(() => {
      const words = (card.current?.querySelector('[data-wrap-page-area]')?.textContent ?? '').split(/\s+/).filter(Boolean).length
      const read = Math.min(AUTO.most, Math.max(AUTO.least, (words / AUTO.wpm) * 60 + AUTO.beat))
      setClock({ at, total: read })
    // The opening page's rest is counted from the start of the arrival; this effect runs once it has ended, so a beat is enough.
    }, (openingNow ? 1 : restAt) * 1000)
    return () => clearTimeout(measure)
  }, [at, kinds.length, stage === 'room', arrived]) // eslint-disable-line react-hooks/exhaustive-deps
  // The clock runs only while nothing holds it; what is left is kept across a hold.
  useEffect(() => {
    if (!clock || clock.at !== at || holding || finishing) return
    if (left.current.at !== at) left.current = { at, ms: clock.total * 1000 }
    const began = performance.now()
    const next = setTimeout(() => go(at + 1), left.current.ms)
    return () => (clearTimeout(next), void (left.current.ms = Math.max(0, left.current.ms - (performance.now() - began))))
  }) // eslint-disable-line react-hooks/exhaustive-deps
  // “Finish” on the last page (work list 131): the score's last hit lands, and the whole card goes down as it came;
  // the close is the moment's end, not a cut.
  const [finishing, setFinishing] = useState(false)
  const finish = (): void => {
    if (finishing) return
    setFinishing(true)
    finale()
    chime('saved')
  }
  /** The last page of a run of pages: “Finish” is its one way out. */
  const ending = at === last && kinds.length > 1
  useEffect(() => {
    if (!finishing) return
    const done = setTimeout(close, (still() ? 0.4 : FINISH.hold) * 1000)
    return () => clearTimeout(done)
  }, [finishing]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      // A sheet open over the pages (Share as picture) has the keys: its Esc closes it, never the digest under it (the
      // 2 Dec run: Esc on the share sheet closed both).
      if (document.querySelector('[data-share-card]')) return
      // So does an open menu (the last page's "Part of"): its arrows and Esc are its own.
      if (document.querySelector('[data-wrap-part-menu]')) return
      // Keys typed into a field (a description box, a search) are the field's, never a page turn (the owner, 22 Nov: "i am
      // pressing shift enter but instead creating description box, it iss paginating through the wrapped").
      const field = event.target as HTMLElement | null
      // Only → past a field's last letter, or ← before its first, goes on to the page that way: the note to future you is
      // no longer the last page (the ticket is), and its field, open as the page comes, held → so the keys never got past it.
      const box = field as HTMLInputElement | HTMLTextAreaElement | null
      const edge = !!box && typeof box.selectionStart === 'number' && box.selectionStart === box.selectionEnd
        && ((event.key === 'ArrowRight' && box.selectionEnd === box.value.length) || (event.key === 'ArrowLeft' && box.selectionStart === 0))
      if (field?.closest?.('input, textarea, [contenteditable="true"], [contenteditable=""]') && event.key !== 'Escape' && !edge) return
      // The pile of photographs, once it has been clicked, goes through its prints before the arrows turn the page.
      if (field?.closest?.(`[data-wrap-own-keys~="${event.key}"]`)) return
      if ((event.key === 'Enter' || event.key === ' ') && (event.target as HTMLElement | null)?.closest?.('button')) return
      if (event.key === 'Escape') ending ? finish() : close()
      else if (['ArrowRight', ' ', 'Enter', 'l', 'j', 'PageDown'].includes(keySaid(event))) go(at + 1)
      else if (['ArrowLeft', 'h', 'k', 'PageUp'].includes(keySaid(event))) go(at - 1)
      else if (event.key === 'Home') go(0)
      else if (event.key === 'End') go(last)
      else if (isKey(event, 'P', '⇧P')) setHeld((was) => ({ ...was, key: !was.key }))
      else return
      event.preventDefault()
      event.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  // The page that shows, as a picture to paste, save or send, drawn off screen without the controls round it. A page made
  // round one thing (its stamp, ticket, film, cassette or receipt) gives that thing, cut out on its own ground, never a photograph of
  // the page round it (the owner, 20 Dec, of the year's ticket small in the middle of its page: "shouldnt we just be
  // sharing the ticket here?"); every other page is itself, on a mat. The spread is at its own size; a square or a story
  // lays the same page out again in that shape, its parts finding their places as they would on a screen of that shape.
  const card = useRef<HTMLDivElement>(null)
  const [keeping, setKeeping] = useState(false)
  const kind = kinds[at]
  const pictured = (page: HTMLElement, shape: keyof typeof SHARE_SIZES): Promise<Uint8Array> => {
    const leave = '[data-wrap-controls], [data-wrap-song]'
    const ratio = SHARE_SIZES[shape].width / SHARE_SIZES[shape].height
    const thing = page.querySelector<HTMLElement>('[data-wrap-object]')
    if (thing) return pictureOfThing(thing, thing.dataset.wrapObject!, ratio)
    const [w, h] = [page.offsetWidth, page.offsetHeight]
    const mat = (pad: number): { pad: number; ground: string; radius: number } => ({ pad, ground: '#17130f', radius: 18 })
    if (shape === 'spread') return pictureOfElement(page, leave, mat(Math.round(w * 0.07)))
    // The same room as the page takes on screen, mat included, in the shape asked.
    const room = (w + w * 0.14) * (h + w * 0.14)
    const [outerW, outerH] = [Math.sqrt(room * ratio), Math.sqrt(room / ratio)]
    const pad = Math.round(Math.min(outerW, outerH) * 0.07)
    return pictureOfElement(page, leave, mat(pad), { width: Math.round(outerW) - pad * 2, height: Math.round(outerH) - pad * 2 })
  }
  const keep = async (save: boolean): Promise<void> => {
    if (!card.current || !facts || keeping) return
    setKeeping(true)
    const png = await pictured(card.current, 'spread').catch((error: unknown) => void refuse(`Could not make the picture: ${whyFailed(error)}`, 'error'))
    setKeeping(false)
    if (!png) return
    const name = pictureName(`${APP_NAME} Digest`, spanSaid(facts), LABEL[kind])
    if (save) return void ((await window.api.savePicture(name, png)) && (chime('saved'), toast('Saved as a picture')))
    if (!(await window.api.copyPicture(png))) return refuse('Could not put the picture on the clipboard', 'error')
    chime('copy')
    toast('Copied as a picture: paste it anywhere')
  }
  const share = (): void => {
    const page = card.current
    if (!facts || !page || !kind) return
    const named = `${titleOf(facts)}, ${LABEL[kind]}`
    shareAsCard({ words: named, title: named, page: (shape) => pictured(page, shape) })
  }

  const downOnDim = useRef(false)
  const settings = useLive(haligtree.settings, null as Settings | null)
  const grain = settings?.frameGrain !== false
  // A page that has just come into view sets its pieces down one at a time; with Reduce motion it is simply there.
  const play = !still()
  const button = 'grid size-7 shrink-0 cursor-pointer place-items-center rounded-full transition-opacity hover:opacity-70 active:scale-[0.97] disabled:cursor-default disabled:opacity-25'
  const keepButton = 'h-7 cursor-pointer rounded-md px-3 text-[0.7353rem] font-medium whitespace-nowrap transition-opacity hover:opacity-80 active:scale-[0.97] disabled:cursor-default disabled:opacity-50'
  // On the body, both: the frost under the dialog, each in the page's own stacking order (inside the app's tree, a
  // parent's own layer put the frost over the pages).
  return createPortal(
    <>
    {/* The window behind, frosted: the app's own frost (main.css .mf-frost, its fill taken to nothing), so the room
        still reads as Haligtree, soft. A layer of its own beside the dialog, never inside it: the dialog fades in and
        out, and a blur inside a fading parent sees nothing and shows the window sharp until the fade ends. */}
    <motion.div aria-hidden data-wrap-frost className="mf-frost pointer-events-none fixed inset-0 z-[49]" style={{ '--mf-frost-fill': '0%', '--mf-frost-blur': '1.5px', '--mf-frost-saturate': '1.1' } as CSSProperties}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: CLOSE.room }} transition={{ duration: OPEN.room, ease: ENTER }} />
    <div role="dialog" aria-modal aria-label={facts ? titleOf(facts) : 'Digest'} data-wrap-story={id} data-wrap-card={rise ? (kind ?? 'loading') : 'loading'} data-wrap-at={at} data-wrap-stage={stage}
      className="fixed inset-0 z-50 cursor-pointer overflow-hidden [-webkit-app-region:no-drag]"
      // Closed by a click that began and ended on the dim, never by a drag let go over it. While the arrival plays, a
      // click there skips it instead, a click on the light as well (the slider's own onClick).
      onPointerDown={(event) => void (downOnDim.current = event.target === event.currentTarget)} onClick={(event) => event.target === event.currentTarget && downOnDim.current && (arriving.current ? go(at) : close())}>
      <PressInk />
      {/* The dim, the room's other half: a layer of its own, so the slider's fade is never multiplied by it. */}
      <motion.div aria-hidden data-wrap-dim className="pointer-events-none absolute inset-0" style={{ background: STAGE.dim }}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: CLOSE.room }} transition={{ duration: OPEN.room, ease: ENTER }} />
      {/* The slider: a rounded card (main.css .wrap-slider) holding the span's moving light, the page and the foot,
          laid out at its rest size from the first frame; it arrives by a transform only (its place and a uniform
          scale), so its light is never resized or drawn again. A click outside it falls to the dim. */}
      <motion.div data-wrap-slider data-stage={stage} data-wrap-arrival={full ? 'full' : 'short'} className="wrap-slider cursor-default" onClick={() => void (arriving.current && go(at))}
        // A whole transform string, so the browser runs it off the page's thread: drawing the page never stalls it.
        // The full arrival (the onboarding's, ARRIVAL): the card starts as the whole window, the page under it dissolving
        // into its light (opacity only, the light already whole and in place), and draws in to its place once the name has
        // risen: the same transform throughout, so the hand-off into the shrink has no jump.
        initial={still() ? { opacity: 0 } : full ? { opacity: 0, transform: `translate(0px, 0px) scale(${cover})` } : { opacity: 0, transform: `translate(${from.x}px, ${from.y}px) scale(${from.scale})` }}
        animate={stage === 'room' ? undefined : full ? { opacity: 1 + hair, transform: `translate(0px, ${hair}px) scale(1)` } : { opacity: 1, transform: 'translate(0px, 0px) scale(1)' }}
        exit={still() ? { opacity: 0, transition: CLOSE.slider } : { opacity: 0, transform: 'translate(0px, 0px) scale(0.96)', transition: CLOSE.slider }}
        transition={still() ? { duration: 0.25, ease: ENTER } : full && skipped ? { duration: 0.45, ease: ENTER } : full
          ? { opacity: { delay: ARRIVAL.cover[0], duration: ARRIVAL.cover[1] - ARRIVAL.cover[0], ease: [0.42, 0, 0.58, 1] as const }, transform: DRAW_IN }
          : { default: from.far ? MORPH : CAM, opacity: { duration: from.far ? 0.2 : 0.3, ease: MOVE } }}
        onAnimationComplete={() => setStage((was) => (was === 'card' ? 'set' : was))}>
        {/* The light comes as the page dissolves into it: dim to full. */}
        {/* Its filter taken off once it is full: even at brightness(1) a filter has the moving light drawn into a layer of
            its own and then onto the card on every frame, through the draw-in and every page after. */}
        <motion.div className="absolute inset-0" initial={full && !still() ? { filter: 'brightness(0.32)' } : false} animate={stage === 'room' ? undefined : { filter: `brightness(${1 - hair})`, transitionEnd: { filter: 'none' } }}
          // Its light done unskipped is past the cover's end (ARRIVAL.light ends after ARRIVAL.cover): the window is all card.
          onAnimationComplete={() => void (full && !skipped && stage !== 'room' && tell())}
          transition={skipped ? { duration: 0.3, ease: [0.42, 0, 0.58, 1] as const } : { delay: ARRIVAL.light[0], duration: ARRIVAL.light[1] - ARRIVAL.light[0], ease: 'easeInOut' }}>
          <WrapBackdrop colour={litColour} span={id} period={spanOf(id).period} first={litKind === 'intro'} kind={litKind} last={kinds.length > 1 && kinds[last] === litKind} />
        </motion.div>
        {/* A soft dusk along the light's foot, edge to edge under the card, so the foot's cream row reads on the brightest part of any light; never a box. */}
        {facts && footed && rise && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[120px]" style={{ background: 'linear-gradient(to top, rgb(0 0 0 / 0.3), transparent)' }} />}
        {/* The arrival's words over the light (work list 131: "a real arrive, a buildup, like onboarding"): on a digest's
            first opening the onboarding's own staging (ARRIVAL), the book's line written on in its hand, then the name
            rising out of the light a word at a time as the card draws in; on later openings a short one (SHORT). The
            page then comes up over the words. Never with Reduce motion. */}
        {facts && rise && prelude > 0 && openingNow && !skipped && (
          // A cover, not a centred stack (the owner, 4 Dec: "something amateur/first draft feeling about how you've done
          // typography and layout for this screen"): set as a magazine's, to its corners, each thing said once. The
          // issue small at the top left; the span's own word very large at the foot, the book's hand writing whose it is
          // under it; the dates small at the bottom right, on the word's baseline. No rule, no "Your … digest" twice.
          <motion.div aria-hidden data-wrap-prelude className="pointer-events-none absolute inset-0 text-white [text-shadow:0_2px_18px_rgb(0_0_0/0.35)]"
            initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: tl.titleOut[1] - tl.titleOut[0], ease: MOVE, delay: gap + tl.titleOut[0] }}>
            {/* Each corner's words stand in the part of the card the window shows while it fills the window, then go out to
                the card's own corners as it shrinks to rest: set to the card's corners alone, the issue line ran off the top
                of a wide window (the owner's 1890 by 1050, 14 Dec: "SANDBOX · DIGEST NO. 50" cut in half). Moved by a
                transform each, laid out once at rest: a box whose sides moved laid its words out and painted them again on
                every frame of the draw-in, and the move dropped frames (the owner, 18 Dec: "seems to drops frames"). */}
            <div className="absolute inset-0 flex flex-col justify-between p-[5.5%]">
              {/* As wide as its words: stretched across the card, its box ran past a narrow window's sides while the card
                  filled it, its words inside (digests at 1000 wide, 18 Dec). */}
              <motion.p className="m-0 self-start" style={{ ...ROLE.label, color: 'rgb(255 255 255 / 0.8)', fontSize: '12px', letterSpacing: '0.18em' }}
                initial={{ opacity: 0, transform: corner(1, 1) }} animate={{ opacity: 1, transform: corner(0, 0) }}
                transition={{ opacity: { duration: 0.6, ease: MOVE, delay: gap + tl.mark[0] }, transform: DRAW_IN }}>
                {shelf?.name ?? APP_NAME} · {facts.period === 'year' ? `The year ${yearSaid(facts)}` : `Digest No. ${issueOf(facts.period, facts.from)}`}
              </motion.p>
              <div className="flex items-end justify-between gap-8">
                <motion.div className="min-w-0" initial={{ transform: corner(1, -1) }} animate={{ transform: corner(0, 0) }} transition={DRAW_IN}>
                  <h2 className="m-0" style={{ fontFamily: TYPE.display, fontWeight: 400, fontSize: 'clamp(76px, 11.5vw, 156px)', lineHeight: 0.86, letterSpacing: '-0.025em' }}>
                    <motion.span className="inline-block" initial={{ opacity: 0, y: 18, filter: 'blur(10px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                      transition={{ duration: 1.1, ease: ENTER, delay: gap + tl.name[0] }}>
                      {facts.period === 'month' ? dayjs(facts.from).format('MMMM') : facts.period === 'year' ? facts.name : `Week ${issueOf('week', facts.from)}`}
                    </motion.span>
                  </h2>
                  {/* Written on left to right, as the welcome's "A commonplace book kept by …" is. */}
                  <motion.p className="m-0 mt-[0.35em] pl-[0.12em]" style={{ fontFamily: TYPE.hand, fontSize: 'clamp(24px, 2.8vw, 38px)', color: 'rgb(255 255 255 / 0.92)', ...WRITE.style }}
                    initial={WRITE.from} animate={WRITE.to}
                    transition={{ delay: gap + (tl.hand ? tl.hand[0] : tl.name[1]), duration: tl.hand ? tl.hand[1] - tl.hand[0] : 1.4, ease: [0.42, 0, 0.58, 1] as const }}>
                    kept by {shelf?.name ?? APP_NAME}
                  </motion.p>
                </motion.div>
                <motion.p className="m-0 shrink-0 pb-[0.6em] text-right" style={{ ...ROLE.label, color: 'rgb(255 255 255 / 0.8)', fontSize: '12px', letterSpacing: '0.18em' }}
                  initial={{ opacity: 0, transform: corner(-1, -1) }} animate={{ opacity: 1, transform: corner(0, 0) }}
                  transition={{ opacity: { duration: 0.6, ease: MOVE, delay: gap + tl.name[1] }, transform: DRAW_IN }}>
                  {dayjs(facts.from).format('D MMM')} to {dayjs(lastOf(facts)).format('D MMM YYYY')}
                </motion.p>
              </div>
            </div>
          </motion.div>
        )}
        {facts && rise && prelude > 0 && openingNow && !skipped && (() => {
          const figures = nonZero([
            { n: facts.captures, one: 'note caught', many: 'notes caught' },
            { n: facts.gems, one: 'gem kept', many: 'gems kept' },
            { n: facts.book.journal.days, one: 'day in your journal', many: 'days in your journal' },
            { n: facts.counts.reviews, one: 'card reviewed', many: 'cards reviewed' },
            { n: facts.counts.tasksDone, one: 'task done', many: 'tasks done' }
          ]).slice(0, 3)
          const promiseAt = gap + tl.tease + figures.length * TEASE.step + TEASE.promise
          // The numerals are one size, the largest the longest of them fits its cell at (a digit of the display face is
          // under half an em wide), and never larger than the cover's name was: one figure alone stands as one large figure.
          const longest = Math.max(2, ...figures.map((one) => num(one.n).length))
          const size = `min(${TEASE_SIZE[figures.length - 1] ?? TEASE_SIZE[2]}, ${Math.floor(100 / (0.5 * longest))}cqw)`
          const rule = 'rgb(255 255 255 / 0.3)'
          const drawn = { initial: { scaleX: 0 }, animate: { scaleX: 1 }, transition: { duration: 0.9, ease: MOVE, delay: gap + tl.tease } } as const
          return (
            // Set as figures, not as sentences (the owner, 16 Dec, of three lines each centred by itself, the numeral and
            // its words on one baseline in two faces: "justifification looks cheap", with a film whose figures each stand
            // over their name on one left edge, in cells that meet on hairlines): one band as wide as the cover's own
            // column, where its name stood a moment ago, between two hairlines; in it a cell a figure, the numeral in the
            // display face with its name under it in the label face, both on the cell's left edge; the promise written
            // under the band on the first cell's edge. Nothing is centred by itself: every line starts on a cell's edge.
            <motion.div aria-hidden data-wrap-tease className="pointer-events-none absolute inset-0 flex items-center text-left text-white [text-shadow:0_2px_18px_rgb(0_0_0/0.45)]" style={{ padding: `0 ${TEASE_EDGE}` }}
              initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: tl.teaseOut[1] - tl.teaseOut[0], ease: MOVE, delay: gap + tl.teaseOut[0] }}>
              <div className="w-full">
                {figures.length > 0 && <motion.div className="h-px origin-left" style={{ background: rule }} {...drawn} />}
                <div data-wrap-tease-figures className={figures.length ? 'grid py-[clamp(18px,2.6vw,34px)]' : 'hidden'} style={{ gridTemplateColumns: `repeat(${Math.max(1, figures.length)}, minmax(0, 1fr))`, columnGap: `calc(2 * ${TEASE_GUTTER})` }}>
                  {figures.map((one, i) => (
                    // One figure a beat: its cell's line first, then the number out of a soft blur with its name under it.
                    <motion.div key={one.one} data-wrap-tease-figure className="@container relative min-w-0"
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: TEASE.rise, ease: ENTER, delay: gap + tl.tease + i * TEASE.step }}>
                      {i > 0 && <span className="absolute inset-y-0 w-px" style={{ left: `calc(-1 * ${TEASE_GUTTER})`, background: rule }} />}
                      <motion.div initial={{ y: 14, filter: 'blur(8px)' }} animate={{ y: 0, filter: 'blur(0px)' }} transition={{ duration: TEASE.rise, ease: ENTER, delay: gap + tl.tease + i * TEASE.step }}>
                        <p className="m-0 tabular-nums" style={{ fontFamily: TYPE.display, fontWeight: 400, fontSize: size, lineHeight: 0.9, letterSpacing: '-0.02em' }}>{num(one.n)}</p>
                        <p className="m-0 mt-[1em]" style={{ ...ROLE.label, color: 'rgb(255 255 255 / 0.85)', fontSize: 'clamp(12px, 1.1vw, 14px)', letterSpacing: '0.18em' }}>{one.n === 1 ? one.one : one.many}</p>
                      </motion.div>
                    </motion.div>
                  ))}
                </div>
                {figures.length > 0 && <motion.div className="h-px origin-left" style={{ background: rule }} {...drawn} />}
                {/* The promise, as Wrapped's "But one rose above them all": what waits at the end, so the pages are a way there. */}
                <motion.p data-wrap-tease-promise className="m-0 mt-[0.7em] w-fit max-w-full" style={{ fontFamily: TYPE.hand, fontSize: 'clamp(22px, 2.6vw, 34px)', color: 'rgb(255 255 255 / 0.92)', ...WRITE.style }}
                  initial={WRITE.from} animate={WRITE.to}
                  transition={{ delay: promiseAt, duration: 1.1, ease: [0.42, 0, 0.58, 1] as const }}>
                  {facts.book.lines.length ? 'But one line rose above the rest. It waits at the end.' : `Here is what ${facts.name} kept.`}
                </motion.p>
              </div>
            </motion.div>
          )
        })()}
      <AnimatePresence>
        {late && !rise && (!full || overdue) && <motion.div key="orb" className="pointer-events-none absolute inset-0 z-10 grid place-items-center text-white [text-shadow:0_1px_8px_rgb(0_0_0/0.45)]"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2, ease: ENTER } }} transition={{ duration: 0.2, ease: ENTER }}><Orb label="Gathering your pages…" /></motion.div>}
      </AnimatePresence>
      <motion.div ref={card} data-wrap-room onAnimationComplete={() => ((arriving.current = false), setArrived(true))} data-wrap-page-card={kind ?? 'loading'} data-wrap-grain={grain ? '' : undefined}
        initial={still() ? { opacity: 0 } : { opacity: 0, transform: 'translateY(8px)' }} animate={up ? { opacity: 1 + hair, transform: `translateY(${hair}px)` } : undefined}
        transition={pageIn}
        className="wrap-card @container flex cursor-default flex-col overflow-hidden"
        style={{ background: ink.page, color: ink.ink, boxShadow: STAGE.shadow, perspective: '1400px', fontFamily: TYPE.serif, ...vars(ink), ...(grain ? {} : { '--wp-grain': 'none' }) } as CSSProperties}>
        {/* A click on the page does nothing: its drawings take their own clicks. Pages turn by ‹ › and the arrow keys. */}
        <div data-wrap-page-area className="relative z-[2] min-h-0 flex-1 overflow-hidden" style={{ background: ink.page }}
          // Gone through by hand, the pile of photographs holds its page open.
          onFocus={(event) => event.target.closest('[data-wrap-own-keys]') && setHeld((was) => ({ ...was, pile: true }))} onBlur={() => setHeld((was) => (was.pile ? { ...was, pile: false } : was))}
          // Pointed at, the page holds still, until the pointer leaves it. Counted from a move of yours: a pointer left where
          // the page came up under it is nobody pointing, and the digest plays itself.
          onPointerMove={() => setHeld((was) => (was.over ? was : { ...was, over: true }))} onPointerLeave={() => setHeld((was) => (was.over ? { ...was, over: false } : was))}>
          {/* A turn is a hand-off (TURN): the old page's words go, then the new page comes whole, each drifting 5 px the
              way you are going; the paper under them stays. With Reduce motion a page simply replaces the last. */}
          <WrapRest.Provider value={restAt}><WrapHeld.Provider value={holding}><WrapWriting.Provider value={say}>
          {facts && kind && rise && !play && (
            <div key={`at${at}`} className="absolute inset-0" style={{ background: ink.page }}>
              <PageOf kind={kind} contents={kinds} f={paged!} lead={lead} bookName={shelf?.name ?? APP_NAME} />
            </div>
          )}
          {play && <AnimatePresence key={turn.run} initial={false} custom={turn.dir} onExitComplete={() => void (fading.current = false)}>
            {facts && kind && rise && (
              <motion.div key={at} data-wrap-turning className="absolute inset-0"
                initial={{ opacity: 0, x: turn.dir * TURN.drift }} animate={{ opacity: 1, x: 0 }} custom={turn.dir}
                variants={{ gone: (dir: number) => ({ opacity: 0, x: -dir * TURN.drift, transition: { duration: TURN.out, ease: [0.2, 0, 0, 1] as const } }) }} exit="gone"
                transition={{ duration: TURN.in, ease: EASE, delay: TURN.after }}>
                <PageOf key={skipped ? 'skipped' : 'arriving'} kind={kind} contents={kinds} f={paged!} lead={lead} bookName={shelf?.name ?? APP_NAME} accent={accentKind ? accentAt : undefined} />
              </motion.div>
            )}
          </AnimatePresence>}
          </WrapWriting.Provider></WrapHeld.Provider></WrapRest.Provider>
        </div>
        {/* The music, and its one switch: a round button at the page's top right, the piece's name running beside it when
            pointed at (wrap-song.tsx). Mounted with the pages, so the music lives exactly as long as they are open; on the
            page that asks for your one goal it glides down a little, to leave room to think (wrap-music.ts). */}
        {facts && !facts.thin && rise && <WrapMusic span={id} at={at} dim={kind === 'next' || kind === 'letter'} cue={{ resolve: openingNow ? Math.max(0.1, accentAt) : TURN.resolve }} />}
        {/* Drawn only into a picture of the page (main.css shows it under [data-picture-shell]): the page carries the
            mark in its corner, so a page pasted anywhere says where it came from. */}
        <div data-wrap-mark aria-hidden className="absolute right-[3%] bottom-[2.5%] z-[3] items-center gap-[0.4118rem]" style={{ color: ink.quiet }}>
          <img src={markLeaves} alt="" className="size-[0.8824rem] opacity-90" />
          <span className="text-[0.6176rem] font-semibold tracking-[0.2em] uppercase" style={{ fontFamily: TYPE.label }}>{APP_NAME}</span>
        </div>
      </motion.div>
        {/* The foot under the page, the slider's own: one light row laid straight on the moving light, no tray or slab
            under it (the owner, 3 Dec: "amateur looking nav, and i liked the seagul better"). Back, the gull's horizon as
            the run's progress, on; then the sound, the page kept as a picture, Share, and on the last page Finish, all
            small and evenly spaced, in the light's own cream. */}
        {facts && footed && rise && (
          <motion.div data-wrap-foot className="wrap-foot flex items-center px-[1.5%]" style={{ color: FOOT.ink, textShadow: FOOT.shadow }}
            initial={still() ? { opacity: 0 } : { opacity: 0, transform: 'translateY(8px)' }} animate={up ? { opacity: 1 + hair, transform: `translateY(${hair}px)` } : undefined} transition={pageIn}>
            <div data-wrap-controls className="flex min-w-0 flex-1 items-center gap-3" onPointerEnter={() => setHeld((was) => ({ ...was, foot: true }))} onPointerLeave={() => setHeld((was) => ({ ...was, foot: false }))}>
            <button type="button" aria-label="Previous page" disabled={at === 0} onClick={() => go(at - 1)} className={`${button} text-[1rem] min-[1151px]:sr-only`}>‹</button>
            {/* Where you are, said to a screen reader; to the eye the gull says it. */}
            <span data-wrap-count aria-live="polite" aria-label={`${LABEL[kind]}, page ${num(at + 1)} of ${num(kinds.length)}`} className="sr-only">{num(at + 1)} / {num(kinds.length)}</span>
            {/* The gull reads its wait once, as it mounts: laid down again the moment the arrival ends (full, short or
                skipped), so it flies a beat after the page is up, never after the arrival's whole planned length. */}
            <Thread key={arrived ? 'up' : 'arriving'} at={at} of={kinds.length} chapters={chaptersOf(kinds)} play={play} ink={FOOT.ink} rest={arrived ? 0.3 : restAt}
              clock={auto && kinds.length > 1 && at !== last && kinds[at] !== 'next' ? (holding || finishing ? 'held' : clock ? 'running' : 'reading') : undefined} seconds={clock?.total} />
            <button type="button" aria-label="Next page" disabled={at === last} onClick={() => go(at + 1)} className={`${button} text-[1rem] min-[1151px]:sr-only`}>›</button>
            {/* Said as the app's other keys are, a keycap in plain words (the 13 Dec audit: "Held" meant nothing to a newcomer). */}
            {held.key && at !== last && <span data-wrap-held className="inline-flex items-center gap-[0.35em] text-[0.7059rem] whitespace-nowrap" style={{ color: FOOT.quiet, fontFamily: TYPE.label }}>Paused · <Kbd className="border-current/40 bg-transparent text-current">P</Kbd> to play</span>}
            <span data-wrap-keep className="flex shrink-0 items-center gap-3">
              {/* The page kept as a picture: two small marks with their tips. A thin span has nothing worth sending. */}
              {!facts.thin && <>
              <Tip label="Copy this page as a picture"><button type="button" data-wrap-copy aria-label="Copy page" disabled={keeping} onClick={() => void keep(false)} className={button}><Copy className="size-[0.8235rem]" strokeWidth={1.8} /></button></Tip>
              <Tip label="Save this page as a picture"><button type="button" data-wrap-save aria-label="Save page…" disabled={keeping} onClick={() => void keep(true)} className={button}><Download className="size-[0.8235rem]" strokeWidth={1.8} /></button></Tip>
              {/* Soft fills, never a ring round a pill (no outlines), and never a solid cream slab. */}
              <button type="button" data-wrap-share onClick={share} className={keepButton} style={{ background: FOOT.fill }}>Share…</button>
              </>}
              {/* One way out at a time (the owner, 18 Dec: "why 2 'finishes'"): the ✕ on every page, and on the last “Finish”
                  in its place, the ✕ fading out under it. Both stand in one place as wide as “Finish”, so nothing on the foot
                  moves as the last page comes. Esc there ends it as “Finish” does. */}
              <span data-wrap-out className="grid justify-items-end">
                {/* The way out says itself as a mark, never as a line of instructions (Esc and the dim round the page close it too). */}
                <Tip label="Close"><button type="button" data-wrap-close aria-label="Close" onClick={close} aria-hidden={ending || undefined} tabIndex={ending ? -1 : undefined}
                  className={`${button} [grid-area:1/1] transition-opacity duration-200 ${ending ? 'pointer-events-none opacity-0' : ''}`}><X className="size-[0.8235rem]" strokeWidth={1.8} /></button></Tip>
                {kinds.length > 1 && <button type="button" data-wrap-finish disabled={finishing} onClick={finish} aria-hidden={!ending || undefined} tabIndex={ending ? undefined : -1}
                  className={`${keepButton} [grid-area:1/1] font-semibold transition-opacity duration-200 ${ending ? '' : 'pointer-events-none opacity-0'}`} style={{ background: FOOT.lit }}>Finish</button>}
              </span>
            </span>
            </div>
          </motion.div>
        )}
      </motion.div>
      {/* Large arrows either side of the card (131, ninth point), round frosted buttons on the dim as Dia's are: back
          on the left, on to the right; none to the right on the last page, where there is nothing next (the owner, 16 Dec:
          "why is there a next button on the last page") and “Finish” stands at the foot. They come with the page, and
          only where the window leaves room beside the card. */}
      {facts && rise && kinds.length > 1 && ([-1, 1] as const).map((dir) => {
        const off = dir < 0 ? at === 0 : at === last || finishing
        // The big arrows are for the pointer; the foot's ‹ › ("Previous page", "Next page") and "Finish" stay the named
        // controls for keys and screen readers, so each control is said once, never twice.
        return (
          <motion.button key={dir} type="button" data-wrap-side={dir < 0 ? 'back' : 'next'} aria-hidden tabIndex={-1}
            disabled={off} onClick={() => go(at + dir)}
            className="absolute top-1/2 z-[2] grid size-12 shrink-0 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-[rgb(52_50_48)] text-white transition-[background-color,opacity] duration-200 hover:bg-[rgb(74_72_70)] active:scale-[0.96] disabled:cursor-default disabled:opacity-0! max-[1150px]:hidden"
            style={{ [dir < 0 ? 'left' : 'right']: 'calc(50vw - min(520px, 46vw) - 66px)', boxShadow: '0 6px 24px -8px rgb(0 0 0 / 0.5), inset 0 1px 0 rgb(255 255 255 / 0.18)' }}
            // Whether there is a page that way is the class's alone, at once: told to the arrival, each change waited out the
            // opening's whole delay again, and the next arrow still stood lit on the last page (16 Dec).
            // They go first when the digest closes, never left hanging over the window as it clears (the owner, 3 Dec).
            initial={{ opacity: 0 }} animate={up ? { opacity: 1 + hair } : undefined} exit={{ opacity: 0, transition: { duration: 0.15, ease: [0.42, 0, 0.58, 1] as const } }} transition={pageIn}>
            {dir < 0 ? <ChevronLeft className="size-5" strokeWidth={2} /> : <ChevronRight className="size-5" strokeWidth={2} />}
          </motion.button>
        )
      })}
    </div>
    </>,
    document.body
  )
}

/** A box in the window, in pixels. */
export type WrapFrom = { x: number; y: number; w: number; h: number }
/** The slider at rest: main.css .wrap-slider's size, in the middle; the whole window when small. */
const restBox = (): WrapFrom => {
  const small = innerWidth < 640 || innerHeight < 560
  const w = small ? innerWidth : Math.min(1040, innerWidth * 0.92)
  const h = small ? innerHeight : Math.min(700, innerHeight * 0.9)
  return { x: (innerWidth - w) / 2, y: (innerHeight - h) / 2, w, h }
}
/**
 * Where the slider sets off from, as a move and a uniform scale of its rest box: over the postcard it was opened from
 * (as wide as it, centred on it: `far`, on the welcome's slower spring), else from the middle, a little smaller and
 * lower. Never larger than at rest.
 */
const launchFrom = (from?: WrapFrom): { x: number; y: number; scale: number; far: boolean } => {
  if (!from || !from.w) return { x: 0, y: 12, scale: 0.94, far: false }
  const rest = restBox()
  return { x: from.x + from.w / 2 - (rest.x + rest.w / 2), y: from.y + from.h / 2 - (rest.y + rest.h / 2), scale: Math.max(0.2, Math.min(0.94, from.w / rest.w)), far: true }
}

/** The page's inks as CSS names, so the drawn pieces (wrap-art.tsx) take the page's own. */
const vars = (ink: PageInk): CSSProperties => ({ '--wp-page': ink.page, '--wp-ink': ink.ink, '--wp-quiet': ink.quiet, '--wp-rule': ink.rule, '--wp-red': ink.red, '--wp-blend': ink.blend, '--wp-grain': ink.grain, '--wp-grain-blend': ink.grainBlend, '--wp-grain-opacity': ink.grainOpacity } as CSSProperties)

/** "Your November, wrapped", "Your 2026, wrapped", "Your week, wrapped". */
/** The span as a file name says it: "23 to 29 Nov 2026", "30 Nov to 6 Dec 2026", "November 2026", "2026". */
const spanSaid = (f: Facts): string => {
  if (f.period !== 'week') return f.period === 'month' ? dayjs(f.from).format('MMMM YYYY') : f.name
  const [a, b] = [dayjs(f.from), dayjs(f.to)]
  return `${a.format(a.year() !== b.year() ? 'D MMM YYYY' : a.month() !== b.month() ? 'D MMM' : 'D')} to ${b.format('D MMM YYYY')}`
}
const titleOf = (f: Facts): string => (f.period === 'week' ? 'Your week’s digest' : `Your ${f.name} digest`)

/** The title page's line against the span before, as the plain statement the model may say again. */
const opening = (f: Facts): WrapPage | null => {
  if (!f.captures && !f.before) return null
  const lean = !f.before ? 'up' : f.captures > f.before * 1.3 ? 'up' : f.captures < f.before * 0.77 ? 'down' : 'same'
  const said = { up: 'more than', down: 'less than', same: 'about as much as' }[lean]
  return { page: 'intro', says: `You caught ${said} last ${f.period}.`, lean, names: [], span: f.period === 'week' ? 'week' : 'month' }
}

const spanWord = (f: Facts): string => (f.period === 'week' ? 'this week' : `in ${f.name}`)
const dayFull = (day: string): string => dayjs(day).format('D MMMM')
/**
 * What the span's kept quotes say about where they came from, from what was really kept (main/counts.ts `keptFrom`), in
 * the same words Stats uses (`keptSaid`): the person most quoted (two or more), and a site over the works you read.
 */
const keptSaid = (f: Facts, b: WrapBook): string[] => keptLines(b.keptFrom, spanWord(f))
const hourSaid = hourWords
/**
 * Whole sentences only, never words cut mid-sentence (work list 303: "…but it is bu…"): the sentences from the start
 * that fit in `most` letters; when even the first does not fit, none (the page leaves the line out).
 */
const wholeSentence = (text: string | null, most: number): string | null => {
  if (!text) return null
  const clean = text.trim()
  if (clean.length <= most) return clean
  let out = ''
  for (const one of clean.split(/(?<=[.!?])\s+/)) {
    if ((out ? out.length + 1 : 0) + one.length > most) break
    out = out ? `${out} ${one}` : one
  }
  return out || null
}
const times = (n: number): string => (n === 1 ? 'once' : n === 2 ? 'twice' : `${num(n)} times`)

/** Lines fitted to a page: in order, while their letters fit the room (`room` letters), at most `most`. */
const fitted = <T extends { text: string }>(list: T[], room: number, most: number): T[] => {
  const out: T[] = []
  let used = 0
  for (const one of list) {
    if (out.length >= most || (out.length && used + one.text.length > room)) break
    out.push(one)
    used += one.text.length
  }
  return out
}

/** A small capital label over a piece of the page: what it is, never a number with nothing to say what it counts. */
function Label({ children, className = '' }: { children: ReactNode; className?: string }): React.JSX.Element {
  return <p className={`m-0 ${className}`} style={ROLE.label}>{children}</p>
}

/** A quiet line under a figure or a heading, saying what it counts. */
function Note({ children, className = '' }: { children: ReactNode; className?: string }): React.JSX.Element {
  return <p className={`m-0 text-pretty ${className}`} style={ROLE.small}>{children}</p>
}

/** A page's headline: the point of the page, said in the display serif, and one quiet line under it. */
function Heading({ title, note, lead = false }: { title: ReactNode; note?: ReactNode; wash?: string; lead?: boolean }): React.JSX.Element {
  return (
    <div className="mb-[0.9em]">
      <h2 className="m-0 text-balance" style={lead ? ROLE.headLead : ROLE.head}>{title}</h2>
      {note && <Note className="mt-[0.45em]">{note}</Note>}
    </div>
  )
}

/**
 * The answer a heading promises ("One word keeps coming back", "The tag you kept reaching for"): the word itself, the
 * largest thing on the page, with what it was counted by under it. It was a label over a line, and read as a caption
 * (the owner, 20 Dec, of “DORIAN”, IN 3 DIFFERENT WEEKS: "what word?"). `alone`: the page has one, so it is set larger
 * still, down to a headline's size for a long one.
 */
function Subject({ word, said, alone = false }: { word: string; said: string; alone?: boolean }): React.JSX.Element {
  return (
    <div data-wrap-subject={word}>
      <p className="m-0 text-balance [overflow-wrap:anywhere]" style={{ ...ROLE.hero, fontSize: alone ? `${Math.max(2.8, Math.min(5.2, 52 / word.length)).toFixed(2)}em` : ROLE.head.fontSize }}>{word}</p>
      <p className="m-0 mt-[0.2em]" style={ROLE.lead}>{said}</p>
    </div>
  )
}

/**
 * Whether a line's speaker is only its work's name again: a character the work is named for ("Jane Eyre", Jane Eyre).
 * Said once, never "JANE EYRE, Jane Eyre" (the 13 Dec digest walk).
 */
const sameName = (who: string | null | undefined, from: string | null | undefined): boolean =>
  !!who && !!from && who.trim().toLowerCase() === from.trim().toLowerCase()
/** Who said a line and where: the name as a label, the work in italic; each cut at a word, so it never runs off the page. */
function Said({ who: speaker, from, className = '' }: { who: string | null; from: string | null; className?: string }): React.JSX.Element | null {
  const who = sameName(speaker, from) ? null : speaker
  if (!who && !from) return null
  return (
    <p className={`m-0 mt-[0.5em] ${className}`} style={{ ...ROLE.small, fontSize: '0.8em' }}>
      {who && <span style={{ ...ROLE.label, fontSize: '0.82em' }}>{clip(who, 30)}</span>}{who && from ? ', ' : ''}{from && <i>{clip(from, 38)}</i>}
    </p>
  )
}

/**
 * One page: the paper's grain and the lamp's light across it, a running head (the span on the left, the page's name
 * on the right), and its words in two columns on a wide page, one under the other on a narrow one. One small ink
 * drawing with its one wash sits in the foot of the first column where the page has room.
 */
type SheetProps = {
  head: ReactNode; date: string; tab: string
  a: ReactNode; b?: ReactNode; drawing?: ReactNode; ratio?: string
  /** Squared paper or dotted. */
  grid?: 'quad' | 'dot'
  /** The date stamp is pressed on this many seconds in (the opening only); otherwise it is simply there. */
  thump?: number
}
/**
 * The page's words made to fit its paper: every size on a page is in ems of the paper's own size, so when what a page
 * holds runs past the foot of its paper or its right edge (a shelf of spines) (a long week on a short window: the journal's "This time last year" was cut
 * off under the card's edge, 13 Dec), the paper's size steps down until it all stands inside, never below 68%. Laid
 * out before the page is painted, so nothing is seen at the larger size first; measured again when the card changes
 * size or a picture on it loads. Drawings (aria-hidden) and the cover may bleed as they are drawn to.
 */
function useFitted(paper: React.RefObject<HTMLDivElement | null>, stage: React.RefObject<HTMLDivElement | null>): void {
  useLayoutEffect(() => {
    const p = paper.current
    const room = stage.current
    if (!p || !room) return
    // How far what the page holds runs past its stage: below its foot, or past its right edge (a shelf of spines).
    const over = (): number => {
      const box = room.getBoundingClientRect()
      let bottom = box.top
      let right = box.left
      // What a box clips (a frame of film wound past its window) is never seen, so only the box itself counts:
      // counted, the Seen page shrank to its smallest for frames no one sees (the 13 Dec walk).
      // A piece still sliding in is counted where it comes to rest: the month's film waits 18px to the right, so the page
      // was "too wide" however small its words were set, and each picture that loaded set them smaller (16 Dec). Motion
      // writes its slides in px; a piece placed by hand is placed in % or em, and stays counted where it is.
      const slide = (one: Element, axis: 'X' | 'Y'): number => Number(new RegExp(`translate${axis}\\((-?[\\d.]+)px\\)`).exec((one as HTMLElement).style?.transform ?? '')?.[1] ?? 0)
      const walk = (from: Element, dx = 0, dy = 0): void => {
        for (const one of from.children) {
          if (one.matches('[aria-hidden="true"], [aria-hidden=""], [data-wrap-tab], [data-print-cover]')) continue
          const r = one.getBoundingClientRect()
          const [x, y] = [dx + slide(one, 'X'), dy + slide(one, 'Y')]
          const worn = getComputedStyle(one)
          // A piece laid at a tilt (a ticket, a cassette, the postcard) is counted level, as the box it is: it comes in more
          // tilted than it lies, and a tilted box is drawn taller. The year's cassette, as tall as its page whatever the
          // words are set in, ran 9px past the foot for its first moments, and the page's words went to their smallest.
          // The paper's own shudder (main.css paper-boil) is a tilt and a push too: a tag's tile in the last column stood
          // 2px past the edge at some of its steps, and a picture that loaded on one set the whole page smaller.
          if (one instanceof HTMLElement && (/rotate\(/.test(one.style.transform) || worn.rotate !== 'none')) {
            const [pushX = 0, pushY = 0] = worn.translate === 'none' ? [] : worn.translate.split(' ').map(parseFloat)
            bottom = Math.max(bottom, (r.top + r.bottom + one.offsetHeight) / 2 - y - pushY)
            right = Math.max(right, (r.left + r.right + one.offsetWidth) / 2 - x - pushX)
            continue
          }
          if (r.height && r.width) (bottom = Math.max(bottom, r.bottom - y), right = Math.max(right, r.right - x))
          if (worn.overflow === 'visible') walk(one, x, y)
        }
      }
      walk(room)
      const tall = bottom > box.bottom + 0.5 ? box.height / (bottom - box.top) : 1
      const wide = right > box.right + 0.5 ? box.width / (right - box.left) : 1
      return Math.min(tall, wide)
    }
    const fit = (fresh: boolean): void => {
      let k = fresh ? 1 : Number(p.style.getPropertyValue('--wrap-fit') || 1)
      p.style.setProperty('--wrap-fit', String(k))
      for (let n = 0; n < 5; n++) {
        const by = over()
        if (by >= 1 || k <= 0.68) break
        k = Math.max(0.68, k * by * 0.985)
        p.style.setProperty('--wrap-fit', String(k))
      }
      // The smallest print allowed on the page, in pixels, for fine print set in a piece's own units (a stamp's cqw):
      // just under the labels' 0.66em, so no word drops below what the labels allow (reading-sheets kind 19).
      p.style.setProperty('--wp-floor', `${(parseFloat(getComputedStyle(p).fontSize) * 0.62).toFixed(2)}px`)
    }
    fit(true)
    let size = `${room.clientWidth}x${room.clientHeight}`
    const resized = new ResizeObserver(() => {
      const now = `${room.clientWidth}x${room.clientHeight}`
      if (now !== size) (size = now, fit(true))
    })
    resized.observe(room)
    const loaded = (): void => fit(false)
    room.addEventListener('load', loaded, true)
    // Words that come after the page is up (the title page's line from Hal AI, and its "Counted in things caught" under
    // it) are fitted as they come, before they paint: fitted only on a resize or a picture, they ran past the card's
    // foot, cut off, whenever they came after the page (the 18 Dec gate, at 1300 by 860). Only a new element counts: a
    // figure counting up (Roll) swaps its text on every frame, and would have the page measured on every frame.
    const added = new MutationObserver((changes) => changes.some((one) => [...one.addedNodes].some((node) => node.nodeType === 1)) && fit(false))
    added.observe(room, { childList: true, subtree: true })
    return () => (resized.disconnect(), added.disconnect(), room.removeEventListener('load', loaded, true))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
}
function Sheet({ head, date, tab, a, b, drawing, ratio = '1.05fr 1fr', grid = 'dot', thump }: SheetProps): React.JSX.Element {
  const paper = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  useFitted(paper, stage)
  const field = grid === 'quad'
    ? { backgroundImage: 'linear-gradient(color-mix(in srgb, var(--wp-ink) 8%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--wp-ink) 8%, transparent) 1px, transparent 1px)', backgroundSize: '16px 16px' }
    : { backgroundImage: 'radial-gradient(circle, color-mix(in srgb, var(--wp-ink) 16%, transparent) 0.85px, transparent 1px)', backgroundSize: '13px 13px' }
  // The ruling stays as it is in the margin and fades back where the words sit, so its lines never fight the text.
  const ruled = 'linear-gradient(90deg, black 0, black 9.5%, rgb(0 0 0 / 0.38) 14%, rgb(0 0 0 / 0.38) 100%)'
  return (
    <div data-wrap-sheet className="absolute inset-0 overflow-hidden">
      {/* The notebook page is the card itself, edge to edge: its own paper, squared or dotted, a red margin rule, the lamp across it. */}
      <div ref={paper} data-wrap-paper className="absolute inset-0 overflow-hidden" style={{ background: 'var(--wp-page)', fontSize: 'calc(clamp(12px, 1.55cqi, 16.5px) * var(--wrap-fit, 1))' }}>
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ ...field, backgroundPosition: '10px 8px', opacity: 0.8, maskImage: ruled }} />
        <div aria-hidden data-wrap-grain-layer className="pointer-events-none absolute inset-0" style={{ backgroundImage: 'var(--wp-grain)', backgroundSize: '160px', mixBlendMode: 'var(--wp-grain-blend)' as 'multiply', opacity: 'calc(var(--wp-grain-opacity) * 0.6)' as unknown as number }} />
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse 70% 55% at 22% 12%, rgb(255 248 230 / 0.14), transparent 62%), radial-gradient(ellipse 90% 70% at 50% 115%, rgb(60 40 20 / 0.10), transparent 60%)' }} />
        <div aria-hidden className="absolute inset-y-0 left-[9.5%] w-px" style={{ background: 'color-mix(in srgb, var(--wp-red) 55%, transparent)' }} />
        {/* The section's name down the margin, as a notebook's tab is written. */}
        <p aria-hidden data-wrap-tab className="pointer-events-none absolute top-[10%] left-[3.2%] m-0 whitespace-nowrap" style={{ ...ROLE.tab, color: 'color-mix(in srgb, var(--wp-red) 70%, var(--wp-ink))', writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>{tab}</p>
        <div ref={stage} data-wrap-stage className="absolute top-[5.5%] right-[4%] bottom-[5%] left-[13%] flex flex-col">
          <div className="mb-[1.1em] flex items-start justify-between gap-4">
            {head ? <Label className="pt-[0.3em]">{head}</Label> : <span />}
            <DateStamp label={dayjs(date).format('MMM D').toUpperCase()} color="var(--wp-red)" className="shrink-0" thump={thump} />
          </div>
          <div className="-mt-[1em] grid min-h-0 flex-1 gap-[2.2em] @xl:grid-cols-[var(--wrap-cols)]" // Each column may shrink below its longest line (minmax(0, …)): a plain fr kept the stamp's column at its widest
            // and pushed the contents off the page's right edge ("Your kind of curiou", the owner, 13 Dec).
            style={{ '--wrap-cols': ratio.split(' ').map((one) => `minmax(0,${one})`).join(' ') } as CSSProperties}>
            <div className="flex min-h-0 min-w-0 flex-col">
              {a}
              {drawing && b && <div className="mt-auto hidden pt-[1em] @xl:block">{drawing}</div>}
            </div>
            {/* With nothing for the second column, the page's drawing has it, larger, so no half of the page stands empty. */}
            {b ? <div className="flex min-h-0 min-w-0 flex-col pt-[1em]">{b}</div> : drawing && <div data-wrap-drawing-alone className="hidden min-h-0 min-w-0 place-items-center @xl:grid [&>[data-wrap-drawing]]:!w-[86%]">{drawing}</div>}
          </div>
        </div>
      </div>
    </div>
  )
}


/**
 * The one thing that goes through every page: a small ink bird on a fine horizon in the foot, flying to where this
 * page sits in the run as the page turns, wings beating once as it goes (back from before 3 Dec: the owner, "i liked
 * the seagul better" than a row of segments). By key or with Reduce motion it is simply there. `clock` says whether
 * the page is running down to its turn by itself, held, or being read, for checks only; nothing is drawn for it.
 */
function Thread({ at, of, chapters, play, ink: color, rest, clock, seconds }: { at: number; of: number; chapters: { at: number; name: string }[]; play: boolean; ink: string; /** When the page has come to rest: the gull waits till then. */ rest: number; clock?: 'running' | 'held' | 'reading'; seconds?: number }): React.JSX.Element {
  const to = of > 1 ? at / (of - 1) : 0
  // Each name nudged just clear of the one before it, and the last kept inside the line: on a narrow window two short
  // chapters' names still met over the middle of their stretches ("READ DAYS", 620 wide, 15 Dec).
  const names = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const box = names.current
    if (!box) return
    const spread = (): void => {
      const all = [...box.querySelectorAll<HTMLElement>('[data-wrap-chapter] > span:last-child')]
      for (const one of all) one.style.marginLeft = ''
      const at = all.map((one) => one.getBoundingClientRect())
      const shift = at.map(() => 0)
      for (let i = 1; i < at.length; i++) shift[i] = Math.max(0, at[i - 1].right + shift[i - 1] + 8 - at[i].left)
      const end = box.getBoundingClientRect().right + 11
      for (let i = at.length - 1; i >= 0; i--) {
        const over = Math.max(0, at[i].right + shift[i] - (i === at.length - 1 ? end : at[i + 1].left + shift[i + 1] - 8))
        shift[i] -= over
      }
      all.forEach((one, i) => { if (shift[i]) one.style.marginLeft = `${shift[i]}px` })
    }
    spread()
    const watch = new ResizeObserver(spread)
    watch.observe(box)
    return () => watch.disconnect()
  }, [chapters, of])
  return (
    <span aria-hidden data-wrap-thread={`${at + 1}/${of}`} data-wrap-clock={clock} data-wrap-clock-s={clock === 'running' ? seconds : undefined} className="relative mx-2 h-6 min-w-0 flex-1">
      {/* A drawn horizon, not a rule: its swell shows (under a point before, so it read as "a solid straight line", the
          owner, 14 Dec), the way still to go dotted, the way come drawn whole over it. */}
      <svg viewBox="0 0 200 8" preserveAspectRatio="none" className="absolute inset-x-0 top-1/2 h-[8px] w-full -translate-y-1/2 overflow-visible">
        <path d={HORIZON} fill="none" style={{ stroke: color }} strokeWidth="1" strokeLinecap="round" strokeDasharray="0.5 4" vectorEffect="non-scaling-stroke" opacity={0.5} />
      </svg>
      <svg data-wrap-thread-done viewBox="0 0 200 8" preserveAspectRatio="none" className="absolute inset-x-0 top-1/2 h-[8px] w-full -translate-y-1/2 overflow-visible"
        style={{ clipPath: `inset(-4px calc(100% - 11px - ${to} * (100% - 22px)) -4px 0)`, transition: play ? 'clip-path 0.35s cubic-bezier(0.42, 0, 0.58, 1)' : 'none' }}>
        <path d={HORIZON} fill="none" style={{ stroke: color }} strokeWidth="1.4" strokeLinecap="round" vectorEffect="non-scaling-stroke" opacity={0.95} />
      </svg>
      {/* The way come so far is drawn in full ink up to the gull, so the gull reads as the head of the run's progress and
          never as a stray mark at the line's start (item 19, the owner, 7 Dec: "a small squiggle at the progress line's
          start reads as a stray mark"). The gull rides inside the line, never past its ends, so on the last page it keeps
          clear of the copy button beside it. */}
      {/* Where each chapter begins: a notch in the line and its name under it, the one you are in in full ink (the owner,
          14 Dec: "why arent chapters obvious?"). Under, never over: the gull flies over the line, and its wing lay across
          the first letters of every name it passed. A chapter is the pages wrap-backdrop.tsx CHAPTER puts together. */}
      <span ref={names} className="pointer-events-none absolute inset-y-0 right-[11px] left-[11px]">
        {chapters.map((one, i) => {
          const here = at >= one.at && (chapters[i + 1]?.at ?? Infinity) > at
          return (
            <span key={one.at} data-wrap-chapter={one.name} data-here={here ? '' : undefined} className="absolute top-0 h-full" style={{ left: `${(of > 1 ? one.at / (of - 1) : 0) * 100}%`, width: `${of > 1 ? (((chapters[i + 1]?.at ?? of - 1) - one.at) / (of - 1)) * 100 : 0}%` }}>
              <span className="absolute top-1/2 left-0 block h-[7px] w-px -translate-y-1/2" style={{ background: color, opacity: here ? 0.9 : 0.45 }} />
              {/* Its name under the middle of its stretch of the line, not under its notch: a chapter one page long put its name
                  and the next one's side by side, touching ("READ DAYS", 15 Dec frames). */}
              <span className="absolute top-[calc(50%+7px)] -translate-x-1/2 text-[0.5882rem] leading-none font-semibold tracking-[0.14em] whitespace-nowrap uppercase"
                style={{ left: '50%', fontFamily: TYPE.label, color, opacity: here ? 0.95 : 0.5, transition: play ? 'opacity 0.35s ease' : 'none' }}>{one.name}</span>
            </span>
          )
        })}
      </span>
      {/* Inset by half the gull (wrap-art.tsx Gull, 32 wide), so at either end it stays on its line. */}
      <span className="absolute inset-y-0 right-[16px] left-[16px]">
        {/* As wide as the line, and moved along it by its own width: moved by its left, the whole digest was laid out in every
            frame of every page turned (23 Dec). */}
        <motion.span className="absolute inset-0 block" initial={false} animate={{ transform: `translateX(${to * 100}%)` }} transition={play ? { duration: 0.35, ease: [0.42, 0, 0.58, 1] as const } : { duration: 0 }}>
          <span className="block h-full w-0"><Gull beat={at} play={play} color={color} rest={rest} /></span>
        </motion.span>
      </span>
    </span>
  )
}

/** One line of yours in your hand, as large as it is short, so a page is full either way, as the ruled pages write
 *  fewer lines larger: one word ("skeuomorphism") at the size of a long sentence sat small in an empty page (the
 *  owner, 14 Dec: "premium?"). */
const handSize = (text: string): string => (text.length <= 24 ? 'text-[3.6em]' : text.length <= 60 ? 'text-[2.7em]' : 'text-[2em]')
/** The foot's horizon: a long low swell across the run, as a pen draws a line freehand (in an 8-high box). */
const HORIZON = 'M0 4 C 25 1.5, 45 1.5, 70 4 S 115 6.5, 140 4 S 180 1.8, 200 3.6'
/** Where each chapter starts in the run: a page that begins a new chapter; pages of none stay in the one before. */
const chaptersOf = (kinds: Kind[]): { at: number; name: string }[] => {
  const out: { at: number; name: string }[] = []
  kinds.forEach((kind, at) => {
    // The page that opens a month or a year (its weeks, its days ringed) is the cover's, not a chapter's: named there
    // it put "Days" on the foot's line twice, once by the cover and again where the days begin.
    const name = at === 1 && (kind === 'weeks' || kind === 'days') ? undefined : CHAPTER[kind]
    if (name && out[out.length - 1]?.name !== name) out.push({ at, name })
  })
  return out
}

/** The foot's inks: it lies on the moving light (always dark, in the book's cloth), so the light's own cream, never the page's. */
const FOOT = {
  ink: 'rgb(250 244 232 / 0.92)',
  quiet: 'rgb(250 244 232 / 0.62)',
  fill: 'rgb(250 244 232 / 0.1)',
  lit: 'rgb(250 244 232 / 0.2)',
  shadow: '0 1px 2px rgb(0 0 0 / 0.35)'
} as const

/** A drawing for a page's foot, in the page's own ink. */
/** A tag's stamp held in the hand: printed with a picture from the tag's own notes when one fits (picturesOf), else a painting the app ships. */
const tagStamp = (f: Facts, tag: { name: string; n: number; ids?: string[] }, at: number | undefined): React.JSX.Element => {
  const own = f.pictures.find((one) => tag.ids?.includes(one.id))
  return <Held by={7} className="mx-auto w-[min(100%,16em)]"><CoilStamp at={at} className="" postDay={dayjs(f.from).format('D MMM').toUpperCase()} name={tag.name} count={tag.n} unit={tag.n === 1 ? 'note' : 'notes'} picture={own ? { src: own.src, title: own.title } : null} /></Held>
}
/** A public-domain painting the app ships, in place of a drawing (the owner, 3 Dec: "tacky artwork ... just using the art pieces you already have access to"). */
const ink = (seed: string, className: string): React.JSX.Element => <Painting seed={seed} className={className} />

/**
 * The focus receipt's rows, which add up to its total: the tasks most of it went on, then the rest in one row (focus on
 * smaller tasks, or with none named). The 13 Dec walk's receipt listed 3 h of rows under a total of 3 h 50 min.
 */
const focusRows = (f: Facts): { name: string; said: string }[] => {
  const rows = f.focusTasks.map((one) => ({ name: cut(one.name, 60), said: howLong(one.minutes, true) }))
  const rest = f.minutes - f.focusTasks.reduce((sum, one) => sum + one.minutes, 0)
  if (rest >= 1) rows.push({ name: rows.length ? 'Everything else' : 'Focus, no task named', said: howLong(rest, true) })
  return rows
}
/** How many lines of its inlay each side of the year's cassette has, and how many letters stand on one. */
const INLAY = { lines: 12, along: 20 }
const inlayLines = (tracks: Track[]): number => tracks.reduce((sum, one) => sum + Math.ceil(one.name.length / INLAY.along), 0)
/**
 * The year's cassette, its two sides: each month you wrote in, by a line of yours from it while there is room for them all
 * (a fuller year says its months alone), and the works you kept lines from or finished, as many as stand there whole.
 */
const sidesOf = (f: Facts): { name: string; tracks: Track[] }[] => {
  const b = f.book
  const wrote = [...new Set(b.wroteOn.map((day) => day.slice(0, 7)))].sort().map((month) => {
    const days = b.wroteOn.filter((day) => day.startsWith(month))
    // The fullest day's own line, so a month is named by something you said in it.
    const day = [...days].filter((one) => b.dayLines[one]).sort((x, y) => (b.perDay[y] ?? 0) - (b.perDay[x] ?? 0) || x.localeCompare(y))[0]
    return { month: dayjs(`${month}-01`), line: day && b.dayLines[day], said: plural(days.length, 'day') }
  })
  const lined = wrote.map(({ month, line, said }) => ({ name: line ? `${month.format('MMM')}: ${clip(line, 44)}` : month.format('MMMM'), said }))
  const months = inlayLines(lined) <= INLAY.lines ? lined : wrote.map(({ month, said }) => ({ name: month.format('MMMM'), said }))
  const works = [...new Map([...b.sources.map((one) => ({ name: clip(one.title, 44), said: plural(one.n, 'line') })), ...b.finished.map((one) => ({ name: clip(one.title, 44), said: 'finished' }))].map((one) => [one.name, one])).values()]
  return [{ name: 'What you wrote', tracks: months }, { name: 'What you read', tracks: works.filter((_, i) => inlayLines(works.slice(0, i + 1)) <= INLAY.lines) }].filter((one) => one.tracks.length)
}
/** One page of the story. */
function PageOf({ kind, contents = [], f, lead, bookName, accent }: { kind: Kind; /** Every page of this digest, in order: the title page lists what is coming. */ contents?: Kind[]; f: Facts; lead: string | null; bookName: string; /** When this page's one accent plays (ACCENT_OF), in seconds after it shows; none, and it is simply there. */ accent?: number }): React.JSX.Element {
  const b = f.book
  // The title page says the span in its own words below; a running head over it would only say it again.
  const span = f.period === 'week' ? `Week of ${dayjs(f.from).format('D MMMM')}` : f.period === 'year' ? f.name : dayjs(f.from).format('MMMM YYYY')
  // The running head names the section first, in the page's ink, then the span, quieter: the section's name arrives
  // with its page instead of on a page of its own (the 13 Dec audit).
  const head = kind === 'intro' ? '' : <><span data-wrap-section style={{ color: 'var(--wp-ink)' }}>{LABEL[kind]}</span> · {span}</>
  // The postmark's day: the span's last, or today while it still runs.
  const date = lastOf(f)
  const tab = kind === 'intro' ? 'Digest' : kind === 'drafts' && f.period !== 'week' ? 'Weeks' : TAB[kind]
  const sheet = (props: Omit<SheetProps, 'head' | 'date' | 'tab'>): React.JSX.Element => <Sheet head={head} date={date} tab={tab} {...props} />
  switch (kind) {
    case 'quiet': {
      const now = dayKey() <= f.to
      // Said plainly, in one line: what there was, and the first thing not done at all ("A quiet week: 3 notes, nothing
      // reviewed", work list 311). No figure is drawn as a 0.
      const said = quietLine(f.period === 'year' ? 'year' : f.period, [
        { n: f.captures, one: 'note caught', many: 'notes caught' },
        { n: f.gems, one: 'gem kept', many: 'gems kept' },
        { n: b.journal.days, one: 'day in the journal', many: 'days in the journal' },
        { n: b.pages, one: 'page begun', many: 'pages begun' },
        { n: f.counts.reviews, one: 'card reviewed', many: 'cards reviewed' }
      ], [!f.counts.reviews && 'reviewed', !f.captures && 'caught', !f.gems && 'kept'].filter((one): one is string => !!one))
      return sheet({
        a: <>
          <div><h2 data-wrap-quiet-head className="m-0 text-balance" style={ROLE.headLead}>{said}</h2></div>
          <div className="mt-[0.6em]"><Note>{now ? `${f.period === 'week' ? 'This week' : f.name} is still running.` : 'Kept as it was.'}</Note></div>
          <div className="mt-[1.2em]"><Note>Once a few more notes are caught, kept or written in the journal, these pages fill with your own lines.</Note></div>
          {/* A first week with little in it still has Hal AI's read of what there was, set apart as Hal AI's. */}
          {f.drafts.length > 0 && <motion.div data-wrap-quiet-drafts className="overflow-hidden" initial={still() ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} transition={{ duration: 0.4, ease: MOVE }}>
            <div className="pt-[1.6em]"><DraftWeeks f={f} /></div>
          </motion.div>}
        </>,
        // The issue's own stamp, small (digest-prints.tsx, as the cover's is), never a plain field with type on it (the
        // owner, 16 Dec: "this is ugly, i gave you better examples"): the issue still came, there was little in it.
        b: <div className="my-auto grid place-items-center"><div className="w-[min(62%,15em)] rotate-[-0.8deg]"><IssueStamp period={f.period} from={f.from} picture={f.pictures[0] && { src: f.pictures[0].src, title: f.pictures[0].title }} /></div></div>
      })
    }
    case 'intro': {
      const held: [number, string][] = ([
        [f.captures, f.captures === 1 ? 'note caught' : 'notes caught'],
        [b.quotes, b.quotes === 1 ? 'line kept' : 'lines kept'],
        [f.gems, f.gems === 1 ? 'gem kept' : 'gems kept'],
        [b.journal.days, b.journal.days === 1 ? 'day in the journal' : 'days in the journal']
      ] as [number, string][]).filter(([n]) => n > 0)
      // A week across two months names both ("30 November to 6 December", never "30 to 6 December").
      const small = f.period === 'year' ? `1 January to ${dayjs(date).format('D MMMM')}` : f.period === 'month' ? `1 to ${dayjs(date).format('D MMMM YYYY')}` : `${dayjs(f.from).format(dayjs(f.from).month() === dayjs(f.to).month() ? 'D' : 'D MMMM')} to ${dayjs(f.to).format('D MMMM YYYY')}`
      const picture = f.pictures[0]
      return sheet({
        ratio: `${COVER_SHARE[f.period]}fr 1fr`,
        // The issue as the thing it is printed as: a stamp, three tickets, a length of film (digest-prints.tsx).
        a: <Cover period={f.period} from={f.from} to={date} running={date < f.to} kept={bookName} at={accent}
          pictures={f.pictures.map((one) => ({ src: one.src, title: one.title }))}
          caption={picture && { name: clip(picture.title.replace(/\.[a-z0-9]+$/i, ''), 90), said: `your picture of ${dayjs(picture.at ?? f.from).format('D MMMM')}` }} />,
        // From the page's own top line (the label's), as the left column is: the sheet's one-em lift is taken back.
        b: <div className="-mt-[1em]">
          <Label>{bookName}, a digest · {f.period === 'year' ? `${f.name} ${yearSaid(f)}` : `No. ${issueOf(f.period, f.from)}`}</Label>
          <h1 data-wrap-dateline className="m-0 mt-[0.35em] mb-[1.1em] text-balance" style={{ ...ROLE.lead, color: 'var(--wp-ink)' }}>{f.period === 'week' ? `The week of ${small}` : f.period === 'month' ? small : `${f.name}, ${small}`}</h1>
          {/* What is in this issue, as a book's contents page: each page's name and its number, and no figure yet (item
              132's roast: the title page spent every figure the last page then said again, so nothing was left to turn
              the page for; "do you not know what suspense is?"). The figures come one page at a time and all together
              at the end. With nothing but this page and the last, the one figure that leads stands in its place. */}
          {contents.length > 2 ? (
            <div data-wrap-contents>
              <Label className="mb-[0.6em]">In this issue</Label>
              <ol className={`m-0 list-none border-t p-0 ${contents.length > 9 ? 'columns-2 gap-[1.6em]' : ''}`} style={{ borderColor: 'color-mix(in srgb, var(--wp-ink) 25%, transparent)' }}>
                {contents.filter((one) => one !== 'intro').map((one, i) => (
                  <motion.li key={one} className="flex break-inside-avoid items-baseline gap-[0.7em] border-b py-[0.32em]" style={{ borderColor: 'color-mix(in srgb, var(--wp-ink) 12%, transparent)' }}
                    initial={accent === undefined || still() ? false : { opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35, ease: EASE, delay: (accent ?? 0) + 0.06 * i }}>
                    <span className="w-[1.4em] shrink-0 tabular-nums" style={{ ...ROLE.label, color: 'var(--wp-red)' }}>{i + 1}</span>
                    <span className="min-w-0 flex-1 text-pretty leading-[1.2]" style={{ ...ROLE.body, fontFamily: TYPE.display }}>{LABEL[one]}</span>
                  </motion.li>
                ))}
              </ol>
            </div>
          ) : held[0] && (
            // A figure, set as the days page sets its own: the numeral, then its name under it on the same left edge (it
            // shared one baseline with its words, in two faces at two sizes: the 16 Dec sweep of the film's counts).
            <p data-wrap-held-lead className="m-0">
              <span className="block tabular-nums" style={ROLE.big}><Roll n={held[0][0]} play={accent !== undefined} at={accent ?? 0} takes={ACCENT * 1.4} /></span>
              <span className="mt-[0.4em] block" style={ROLE.label}>{held[0][1]}</span>
            </p>
          )}
          {/* Fades in where it stands when it comes after the page (the model's answer); nothing above it moves. */}
          {lead && <motion.p data-wrap-lead initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4, ease: EASE }} className="m-0 mt-[1.6em] text-pretty" style={ROLE.lead}>{lead}</motion.p>}
          {/* The line above is about things caught (its "haul"), while the cover on Home may lead with what was kept:
              said plainly under it, so the two never seem to disagree (work list 210). */}
          {lead && f.before > 0 && (
            // Said what it counts, never the figure itself: the title page holds the answer back and the figures page
            // shows it, against the span before (the owner: "do you not know what suspense is?"; Spotify's Wrapped
            // announces, then shows). Still true to work list 210: the line says the lead is about things caught.
            <p data-wrap-lead-said className="m-0 mt-[0.4em]" style={ROLE.small}>Counted in things caught. The figure waits on the last page.</p>
          )}
        </div>
      })
    }
    case 'lines': {
      // The lines as film stills (the owner, 3 Dec, pointing the page at R128; the ticket stubs beside a hand-set quote
      // read as tacky): up to five, each over a real picture, the picture of the note it was kept in when one fits
      // (picturesOf), else a painting the app ships, one by the painter quoted where there is one. Your own note on the
      // line most worth carrying is its aside; with none, no aside.
      const shown = [b.lines[0], ...fitted(b.lines.slice(1), 240, 4)]
      const stills = shown.map((one, i) => {
        const own = one.note ? f.pictures.find((picture) => picture.id === one.note) : undefined
        const painted = own ? null : paintingFor(`line:${one.id}`, one.who)
        return { id: one.id, src: own ? own.src : painted!.src, title: own ? own.title : painted!.title, text: one.text, who: one.who, credit: painted ? painted.credit ?? painted.title : null, aside: i === 0 ? one.thought : null }
      })
      // The lines themselves fill the page at reading size, beside one painting set large (the owner, 3 Dec, of the
      // stills, the list of names and the slips stuck over the words: "waste of space"). After R102 and R049: a picture
      // beside the words, never over them. The picture is the first line's own (its note's picture, else a painting by
      // the painter quoted, else one the app ships), credited quietly under it.
      const art = stills[0]
      const heading = <Heading title="Lines you will want again" note={`You kept ${plural(b.quotes, 'line')} ${spanWord(f)}${b.hands > 1 ? `, in ${num(b.hands)} voices besides your own` : ''}.`} wash={WASH.indigo} />
      return sheet({
        ratio: '0.85fr 1.15fr',
        a: <>
          {heading}
          <figure data-wrap-lines-art className="m-0 mt-[1.2em] flex min-h-0 flex-1 flex-col">
            <span className="relative block min-h-[8em] flex-1 overflow-hidden rounded-[4px]" style={{ boxShadow: '0 12px 26px -16px rgb(20 12 4 / 0.6)' }}>
              <Art src={art.src} alt={art.title} className="absolute inset-0 block size-full object-cover" />
            </span>
            {/* Two lines at most, the painter and year whole ("Thomas Moran, 1..." was cut on the week's Lines page, 13 Dec). */}
            <figcaption data-wrap-credit className="mt-[0.5em] line-clamp-2 text-pretty italic" style={ROLE.small}>{art.credit ?? art.title}</figcaption>
          </figure>
        </>,
        // The first line starts level with the painting's top (the owner, 3 Dec: "the misalignment at the top start of
        // the image and the right content looks amateur"): the heading's own room held, unseen, above the lines.
        b: <><div aria-hidden className="invisible">{heading}</div><ol data-wrap-lines className="m-0 mt-[1.2em] list-none space-y-[1.1em] p-0">
          {shown.map((one, i) => (
            <li key={one.id} data-wrap-line={i + 1} className={i ? 'border-t pt-[1.1em]' : ''} style={{ borderColor: 'color-mix(in srgb, var(--wp-ink) 14%, transparent)' }}>
              <p className="m-0 text-pretty" style={{ ...ROLE.lead, fontSize: i === 0 ? '1.45em' : shown.length > 3 ? '1.08em' : '1.2em', lineHeight: 1.35 }}>“{clip(one.text, i === 0 ? 200 : 160)}”</p>
              <p className="m-0 mt-[0.35em]" style={ROLE.label}>{one.who && !sameName(one.who, one.from) ? clip(one.who, 40) : one.from ? '' : 'Kept without a name'}{one.from ? <span className="normal-case tracking-normal italic" style={{ fontFamily: TYPE.serif, fontSize: '1.25em', fontWeight: 400 }}>{`${one.who && !sameName(one.who, one.from) ? ', ' : ''}${clip(one.from, 56)}`}</span> : null}</p>
              {i === 0 && one.back >= 3 && <p data-wrap-line-back className="m-0 mt-[0.4em]" style={ROLE.small}>The line you went back to most: {times(one.back)}.</p>}
              {i === 0 && one.thought && <p data-wrap-line-aside className="m-0 mt-[0.4em] text-pretty" style={{ fontFamily: TYPE.hand, fontSize: '1.2em', lineHeight: 1.15, color: 'var(--wp-red)' }}>{clip(one.thought, 90)}</p>}
            </li>
          ))}
        </ol></>
      })
    }
    case 'thought': {
      const t = b.thought!
      // Your line in your hand, large over a pen drawing, and the passage it answers whole beside it (digest-reel.tsx;
      // the owner's picture of 16 Dec, “Expect nothing appreciate everything.”).
      return sheet({ ratio: '1fr', a: <ThoughtOverDrawing thought={t} when={dayFull(t.at)} note={b.margins > 1 ? `One of ${plural(b.margins, 'note')} you wrote beside a passage ${spanWord(f)}.` : null} /> })
    }
    case 'reading': {
      const { total, finished, left } = f.reads
      // The works you kept lines from as spines on a shelf, the most lines tallest ("Favorite books", the re-reads page).
      const shelf = b.sources.length > 0
      const surprise = keptSaid(f, b)
      const more = (b.finished.length > 0 || total > 0 || surprise.length > 0) && <div className={`space-y-[1.4em] ${shelf ? '' : 'my-auto'}`}>
        {/* Where the lines came from, from what was really kept: the person most quoted, and a site that gave more than books did. */}
        {surprise.length > 0 && <div data-wrap-kept-from>
          <Label>Where they came from</Label>
          {surprise.map((line) => <p key={line} className="m-0 mt-[0.4em] text-[1.05em] leading-[1.4]">{line}</p>)}
        </div>}
        {b.finished.length > 0 && <div>
          <Label>Books finished {spanWord(f)}</Label>
          {b.finished.slice(0, 3).map((one) => <p key={one.title} className="m-0 mt-[0.4em] text-[1.05em]"><i>{clip(one.title, 48)}</i>{one.by ? <span style={{ color: 'var(--wp-quiet)' }}>, {clip(one.by, 26)}</span> : null}</p>)}
        </div>}
        {total > 0 && <div>
          {/* With no shelf beside it, the figure leads, large, as the other one-figure pages set theirs: said only in a
              sentence, the page was a line of type and a picture on bare paper (the owner, 14 Dec: "premium?"). */}
          {!shelf && <p data-wrap-read-figure className="m-0 mb-[0.25em] tabular-nums" style={{ ...ROLE.hero, fontSize: '5.5em', color: 'var(--wp-red)' }}>{num(finished)}<span style={{ fontSize: '0.4em', color: 'var(--wp-quiet)' }}> of {num(total)}</span></p>}
          <Label>Articles in the reader</Label>
          <p className="m-0 mt-[0.4em] text-[1.05em] leading-[1.4]">You finished {num(finished)} of the {plural(total, 'article')} you opened.</p>
          {left.slice(0, shelf ? 2 : 3).map((one, i) => (
            <p key={one.title + i} className="m-0 mt-[0.35em] flex items-baseline gap-[0.6em] text-[0.92em]"><span className="min-w-0 flex-1 italic">{clip(one.title, 36)}</span><span className="shrink-0 tabular-nums" style={{ color: 'var(--wp-quiet)' }}>{one.minutes < 1 ? 'under a minute' : `${num(one.minutes)} min`} of {num(Math.max(1, one.needs))} read</span></p>
          ))}
          <Note className="mt-[0.6em]">Finished: read to its end, with at least half its reading time spent.</Note>
        </div>}
      </div>
      return sheet({
        grid: 'quad',
        a: <>
          <Heading lead title={shelf ? 'Where your lines came from' : 'What you read'} wash={WASH.madder} />
          {/* Beside the shelf, what it says in words and the best line from the book turned face out, so the left half is
              the shelf's reading, never bare paper (the 2 Dec run). */}
          {shelf && (() => {
            const top = b.sources[0]
            const line = b.lines.find((one) => one.from && one.from.toLowerCase().startsWith(top.title.toLowerCase()))
            return (
              <div data-wrap-shelf-said className="mt-[1.6em]">
                <p className="m-0 text-pretty" style={ROLE.lead}>You kept lines from {plural(b.sources.length, 'work')} {spanWord(f)}{b.sources.length > 1 ? (top.n > b.sources[1].n ? '; most from ' : ', among them ') : ': '}<i>{clip(top.title, 48)}</i>{top.by && !sameName(top.by, top.title) ? `, ${clip(top.by, 30)}` : ''}.</p>
                {line && <Hand text={clip(line.text, 160)} className="mt-[0.8em] text-[1.45em] leading-[1.25] text-pretty" />}
                {/* Where they came from right under it, one block in the middle of the column: set at the column's foot it
                    left a band of bare paper between (the 13 Dec walk). */}
                {more && <div className="mt-[1.8em]">{more}</div>}
              </div>
            )
          })()}
        </>,
        // Beside the shelf, a painting at the column's foot, so the words under the heading do not leave the half bare.
        drawing: ink(`sources:${f.from}`, shelf ? 'w-[68%]' : 'w-[60%]'),
        b: shelf ? <div data-wrap-sources className="my-auto"><Shelf books={b.sources.slice(0, 7)} period={f.period} at={accent} /></div> : more || undefined
      })
    }
    case 'themes': {
      // A countdown (the owner's Wrapped: "But one rose above them all. Cue the countdown."): the fifth to the second laid
      // down one at a time on the left, then the first is set down on the right as its stamp, the page's last move. The old
      // tree of coloured squares went (the owner, 3 Dec: "that tree, looks tacky").
      const ranked = [...b.themes].sort((x, y) => y.n - x.n)
      const [one, ...rest] = ranked
      const shown = rest.slice(0, 4)
      return sheet({
        ratio: '1fr 0.8fr',
        a: <>
          <Heading lead title="What you kept coming back to" note={`Your tags by how many notes and gems carried them ${spanWord(f)}. One rose above the rest.`} wash={WASH.sap} />
          <div data-wrap-countdown className="my-auto"><ThemeCountdown themes={shown} at={accent} /></div>
          {/* Where two themes met, said as one line, never drawn as a map (the owner, 8 Dec). */}
          {b.links.meeting && <p data-wrap-themes-met className="m-0 mt-[0.8em] text-pretty" style={ROLE.body}>Your #{b.links.meeting.a} notes linked to your #{b.links.meeting.b} notes {times(b.links.meeting.n)}.</p>}
          {/* "What I'm into" as a picture to share (work list 56): the sheet lets you tick which themes go on it; only their names and counts do. */}
          <button type="button" data-wrap-into-share onClick={() => (chime('tap'), shareAsCard({ words: 'What I’m into', title: 'What I’m into', into: { span: spanSaid(f), period: f.period, themes: ranked.map((one) => ({ name: one.name, n: one.n })), picked: [] } }))}
            className="mt-[1em] h-[2.2em] cursor-pointer self-start rounded-md border px-[1.1em] text-[0.85em] font-medium whitespace-nowrap transition-colors hover:bg-black/5 active:scale-[0.97]"
            style={{ borderColor: 'color-mix(in srgb, var(--wp-ink) 30%, transparent)', color: 'var(--wp-ink)' }}>Share what I’m into</button>
        </>,
        b: <div data-wrap-tag-tile className="my-auto">
          {tagStamp(f, one, accent === undefined ? undefined : accent + 0.35 * shown.length + 0.5)}
        </div>
      })
    }
    case 'words':
      return sheet({
        ratio: '0.85fr 1.15fr',
        a: <>
          <Heading title="The words you reach for" note="Each bar is how often you wrote the word, with common words like “the” and “with” left out." wash={WASH.sap} />
          {/* The word where you used it: one sentence of yours with it in, so the count reads as your own writing, not a
              tally (the roast, item 132: "three", "left" and "line" counted as your words). */}
          {b.usedLine && <figure data-wrap-word-line className="m-0 mt-[1em]">
            <Hand text={b.usedLine.text} className="text-[1.45em] leading-[1.25] text-pretty" />
            {b.usedLine.title && <figcaption className="mt-[0.3em]" style={ROLE.small}>From {quoted(b.usedLine.title, 60)}</figcaption>}
          </figure>}
          {b.longest && <div className="mt-[1.2em]">
            <Label>The longest thing you wrote</Label>
            <p className="m-0 mt-[0.35em] text-pretty" style={ROLE.lead}>{quoted(b.longest.title, 80)}</p>
            <p className="m-0 mt-[0.15em]" style={ROLE.small}>{plural(b.longest.words, 'word')}</p>
          </div>}
        </>,
        // As a graph (131, first point): the word you reach for most as the hero, the rest as bars under it.
        b: <div data-wrap-words className="my-auto"><WordBars words={b.used} at={accent} /></div>
      })
    case 'pictures':
      return <Pictures f={f} sheet={sheet} at={accent} />
    case 'journal': {
      const j = b.journal
      const read = j.insight
      // What the journal says about its writer, not only how often (the owner, 20, 22 and 27 Nov, and 2 Dec: "ive
      // already asked for changes here"): the feeling words that came most, each with the line it came from in your
      // hand; which way the month leaned; the day you write on; how long you write; and the same span a year ago.
      // Plain words found in your entries, never a guess or a diagnosis. The year's page, which the owner kept, is as it was.
      // This time last year is said once: on "What you keep returning to" when that page has it, else here.
      const yearAgo = read?.yearAgo && !(contents.includes('about') && b.about?.lastYear) ? read.yearAgo : null
      const wrote = `${plural(j.days, 'day')} ${spanWord(f)}.${j.run.n >= 2 ? ` The longest run was ${num(j.run.n)} days in a row, ${dayFull(j.run.from)} to ${dayFull(j.run.to)}.` : ''}${read?.weekday ? ` ${read.weekday.name}s were your day: ${num(read.weekday.n)} of them.` : ''}${read?.perDay ? ` About ${plural(read.perDay, 'word')} an entry${read.fullest && read.fullest.words > read.perDay * 1.6 ? `, most on ${dayFull(read.fullest.day)} (${num(read.fullest.words)})` : ''}.` : ''}`
      // A week and a month are a page of a planner, as wide as the page (digest-planner.tsx).
      if (f.period !== 'year') {
        const lifts = read?.feelings.filter((one) => one.lifts) ?? []
        const weighs = read?.feelings.filter((one) => !one.lifts) ?? []
        const top = read?.feelings[0]
        return sheet({
          ratio: '1fr',
          a: <>
            <div className="grid items-end gap-x-[2em] gap-y-[0.5em] @xl:grid-cols-[auto_minmax(0,1fr)]">
              <Heading title="What your journal says" wash={WASH.ochre} />
              <p className="m-0 text-pretty @xl:text-right" style={{ ...ROLE.small, lineHeight: 1.45 }}>You wrote in your journal on {wrote}</p>
            </div>
            <Planner period={f.period} from={f.from} days={plannerDays(f)} at={accent}
              note={top ? { text: clip(top.line, 90), day: top.day, said: `“${top.word}”, ${times(top.n)}` } : j.first ? { text: clip(j.first.line, 90), day: j.first.day, said: j.last ? 'The first line' : 'Its one day' } : null}
              beside={<>
                {(lifts.length > 0 || weighs.length > 0) && read && <p className="m-0 text-pretty" style={ROLE.body}>
                  {read.lean.lifts > read.lean.weighs * 1.5 ? 'It leaned light: ' : read.lean.weighs > read.lean.lifts * 1.5 ? 'It leaned heavy: ' : 'It held about even: '}
                  {/* Never a figure of nothing (work list 311: "against 0 like “tired”"): a side with none is said in words. */}
                  {read.lean.lifts ? <>{num(read.lean.lifts)} {read.lean.lifts === 1 ? 'word' : 'words'} like {lifts.slice(0, 2).map((one) => `“${one.word}”`).join(' and ')}</> : 'nothing like “glad”'}
                  {read.lean.weighs ? <>, against {num(read.lean.weighs)} like {weighs.slice(0, 2).map((one) => `“${one.word}”`).join(' and ')}</> : <>, and nothing like “tired” or “anxious”</>}.
                </p>}
                {yearAgo && <p className="m-0 mt-[0.4em] text-pretty" style={ROLE.small}>This time last year: {plural(yearAgo.days, 'day')} written{yearAgo.word ? `, and the feeling that came most was “${yearAgo.word}”` : ''}.</p>}
              </>} />
          </>
        })
      }
      return sheet({
        a: <>
          <Heading title="The journal, first line to last" wash={WASH.ochre} />
          <div className="text-pretty" style={{ ...ROLE.body, lineHeight: 1.55, color: 'var(--wp-quiet)' }}>
            <DropCap letter="Y" />
            ou wrote in your journal on {wrote}
          </div>
          <JournalDays f={f} wash={WASH.ochre} />
        </>,
        drawing: ink(`journal:${f.from}`, 'w-[80%]'),
        b: <div className="my-auto space-y-[1.8em]">
          {j.first && <div>
            <div><Label>{j.last ? 'The first line' : 'Its one day'}, {dayFull(j.first.day)}</Label></div>
            <Hand text={clip(j.first.line, 110)} className="mt-[0.4em] text-[1.9em] leading-[1.22] text-pretty" />
          </div>}
          {j.last && <div>
            <div><Label>The last, {dayFull(j.last.day)}</Label></div>
            <Hand text={clip(j.last.line, 110)} className="mt-[0.4em] text-[1.2em] leading-[1.25] text-pretty" style={{ color: 'var(--wp-quiet)' }} />
          </div>}
        </div>
      })
    }
    case 'learned': {
      // What the span taught you, in your own words (the owner, 27 Nov: "a bunch of stuff available in the journal pages
      // ... that we could possibly pull insights from"): Close the day's "What did you learn today?" and the week pages'
      // "What I learned", each with its night. The fullest one copied out large; the rest on a ruled leaf, oldest first.
      const all = [...b.nights.learned.map((one) => ({ text: one.text, said: dayFull(one.day) })), ...f.learned.map((text) => ({ text, said: 'Week page' }))]
      const top = [...all].filter((one) => one.text.length <= 220).sort((x, y) => y.text.length - x.text.length)[0] ?? all[0]
      const rest = spreadOut(all.filter((one) => one !== top), 5)
      const nights = b.nights.learned.length
      return sheet({
        grid: 'quad',
        ratio: rest.length ? '1fr 1fr' : undefined,
        a: <>
          <Heading title="What it taught you" note={nights
            ? `You answered “What did you learn today?” on ${plural(nights, 'night')} ${spanWord(f)}${f.learned.length ? `, and kept ${plural(f.learned.length, 'line')} under “What I learned” on your week pages` : ''}. In your words:`
            : `From “What I learned” on your week pages ${spanWord(f)}, in your words:`} />
          <figure data-wrap-learned-top className="relative m-0 my-auto">
            <Label>{top.said}</Label>
            <Hand text={clip(top.text, 220)} className={`mt-[0.4em] ${top.text.length > 120 ? 'text-[1.5em]' : 'text-[1.95em]'} leading-[1.25] text-pretty`} />
          </figure>
        </>,
        drawing: rest.length ? undefined : ink(`learned:${f.from}`, 'w-[60%]'),
        b: rest.length ? <Ruled at={accent} lines={rest} /> : undefined
      })
    }
    case 'weeks':
      return sheet({ ratio: '1fr', a: <><Heading title={`${f.name}, as you kept it`} /><MonthOfWeeks from={f.from} wrote={b.wroteOn} /></> })
    case 'days': {
      // Every day of the span written on says so once: "30 days of 30" and "a run of 30 days, 1 to 30 November" were the
      // same fact twice on one page (the roast, item 132).
      const every = b.wroteOn.length >= f.days
      const ofSpan = f.period === 'year' ? (date < f.to ? 'of the year so far' : 'of the year') : date < f.to ? 'so far' : `${f.period === 'week' ? 'in the week' : `in ${f.name}`}`
      const heading = every ? 'You wrote every day' : b.wroteOn.length * 2 > f.days ? 'You wrote on most days' : 'You wrote now and then'
      // The year is twelve small months of squares, read at a glance; 365 frames of film could not be.
      if (f.period === 'year') return sheet({ ratio: '1fr', a: <>
        <div className="flex flex-wrap items-baseline justify-between gap-x-[1.6em]">
          <Heading title={heading} />
          <p className="m-0 flex items-baseline gap-[0.5em]"><span className="tabular-nums" style={ROLE.head}><Roll n={b.wroteOn.length} play={accent !== undefined} at={accent ?? 0} takes={ACCENT} /></span>
            <span style={ROLE.small}>{every ? `days of ${num(f.days)} ${ofSpan}, without a gap, each one ringed.` : `days of the ${plural(f.days, 'day')} ${ofSpan}, each one ringed.`}</span></p>
        </div>
        <YearOfMonths from={f.from} wrote={b.wroteOn} />
      </> })
      const pictures = keptOn(f)
      // The week as a picture reel, the month as strips of film (digest-reel.tsx; the owner's videos 1 and 2 and picture 3
      // of 16 Dec).
      if (f.period === 'week') return sheet({ ratio: '1fr', a: <WeekReel from={f.from} to={f.to} book={b} pictures={pictures} issue={issueOf('week', f.from)} heading={heading} accent={accent}
        note={every ? `${plural(f.days, 'day')} of ${num(f.days)} ${ofSpan}, without a gap.` : `${plural(b.wroteOn.length, 'day')} of ${num(f.days)} ${ofSpan}, with a note, a gem, a page or the journal.`} /> })
      // The month's pictures as film; which days they were is the journal's own page (digest-planner.tsx).
      return sheet({ ratio: '1fr', a: <MonthOnFilm written={b.wroteOn} pictures={pictures} heading={heading} accent={accent} words={<>
        <p className="m-0 flex items-baseline gap-[0.5em]"><span className="tabular-nums" style={ROLE.head}><Roll n={b.wroteOn.length} play={accent !== undefined} at={accent ?? 0} takes={ACCENT} /></span>
          <span className="text-pretty" style={ROLE.small}>{every ? `days of ${num(f.days)} ${ofSpan}, without a gap.` : `days of the ${plural(f.days, 'day')} ${ofSpan}.`}</span></p>
        {b.streak.n >= 2 && !every && <p className="m-0" style={ROLE.small}>Longest run: {num(b.streak.n)} days, {dayFull(b.streak.from)} to {dayFull(b.streak.to)}.</p>}
      </>} /> })
    }
    case 'moods': {
      // How the days felt (the owner, 5 Dec: "start to notice patterns over time"): each sentence counted from the kept
      // moods, with its figures, so it can be checked; the model only ever read single days.
      const m = f.moods!
      const p = m.patterns!
      const average = m.days.length ? m.days.reduce((sum, one) => sum + one.mood, 0) / m.days.length : 0
      // One column: the sentences, then the span as a dot a day on the same left edge, then where it was counted from
      // (the 5 Dec review: the dots floated bottom right while the left column stood empty under the sentence). A
      // painting has the other column, so two thirds of the page no longer stand empty (the 13 Dec walk).
      const spanName = f.period === 'year' ? 'The year' : f.period === 'month' ? f.name : 'The week'
      const felt = m.days.length ? MOOD_WORD[Math.round(average) - 1] : null
      // Its brightest day, an even one and its lowest, each as that day's picture where one was kept.
      const kept = keptOn(f)
      const by = (want: number): Mood | undefined => [...m.days].sort((x, y) => Math.abs(x.mood - want) - Math.abs(y.mood - want) || Number(kept.has(y.day)) - Number(kept.has(x.day)) || y.day.localeCompare(x.day))[0]
      const days = [...new Map([by(5), by(3), by(1)].filter((one) => one !== undefined).map((one) => [one.day, one])).values()]
      const prints = days.length ? days.map((one) => printOf(kept, one.day, one.day, `mood:${one.day}`, `${dayFull(one.day)}, ${MOOD_WORD[one.mood - 1]}`)) : [painted('moods', `moods:${f.from}`)]
      return sheet({
        ratio: '1fr',
        a: <Piled prints={prints} at={accent}>
          {/* The running head names the section ("How the days felt"); the heading says how they felt (the 14 Dec run). */}
          <Heading title={felt ? `${spanName} felt ${felt}` : 'Your moods, as they came'} wash={WASH.sienna} />
          {m.days.length > 0 && <div data-wrap-moods>
            <div className="flex flex-wrap gap-[0.22em]">{m.days.map((one) => <MoodDot key={one.day} {...one} />)}</div>
            <p className="m-0 mt-[0.5em]" style={ROLE.small}>{plural(m.days.length, 'day')}, a dot a day from low (blue) to bright (gold): {average.toFixed(1)} out of 5 on average.</p>
          </div>}
          <div data-wrap-mood-lines className="my-auto">
            {p.lines.map((line) => {
              // What it found, then the figures it rests on.
              const [claim, figures] = line.split(/: (.+)/)
              return <div key={line} className="dp-line"><p className="m-0 text-pretty" style={{ ...ROLE.lead, lineHeight: 1.25 }}>{claim}</p>{figures && <p className="m-0 mt-[0.2em] text-pretty" style={ROLE.small}>{figures[0].toUpperCase() + figures.slice(1)}</p>}</div>
            })}
            {!p.lines.length && <p className="m-0 text-pretty" style={ROLE.body}>No day of the week or month stands apart yet: the days read about the same.</p>}
            {p.words.length > 0 && <p className="dp-line m-0 text-pretty" style={ROLE.small}>The words that came back most: {p.words.map((one) => `${one.word} (${one.n} days)`).join(', ')}.</p>}
          </div>
          {/* The comparisons read every day with a mood in the book so far, the dots only this span's: said so, or 29 dots stood over "30 days" (22 Dec). */}
          <Note>{p.days === m.days.length ? 'Each mood was' : `Compared over all ${num(p.days)} days with a mood in your book so far, each`} read on this Mac or set by you.</Note>
        </Piled>
      })
    }
    case 'about': {
      // What you keep returning to, what you wrote about against what you did, and this time last year (work list 9):
      // each sentence counted from your own journal and tasks, each with the line it rests on, never a label or a guess.
      const a = f.book.about!
      const kept = keptOn(f)
      const prints = [...new Map([...a.returning, ...a.doing].slice(0, 4).map((one) => [one.word, printOf(kept, one.word, one.day, `about:${f.from}:${one.word}`)])).values()]
      return sheet({
        ratio: '1fr',
        a: <Piled prints={prints.length ? prints : [painted('about', `about:${f.from}`)]} at={accent}>
          {/* The running head names the section ("What you keep returning to"); the heading says what came back (the 14 Dec
              run). With no word come back, the page is what you wrote and did, said once in the heading. */}
          <Heading title={a.returning.length === 1 ? 'One word keeps coming back' : a.returning.length ? `${num(a.returning.length)} words keep coming back` : 'What you wrote about, and what you did'} wash={WASH.sienna} />
          <div data-wrap-about className="my-auto space-y-[0.9em]">
            {a.returning.map((one) => (
              <PileLine key={one.word} id={one.word} data-wrap-returning={one.word}>
                <Subject word={one.word} alone={a.returning.length === 1} said={`in ${num(one.weeks)} different weeks`} />
                <Hand text={clip(one.line, 120)} className="mt-[0.6em] text-[1.45em] leading-[1.22] text-pretty" />
                <p className="m-0 mt-[0.15em]" style={ROLE.small}>{dayFull(one.day)}, and {plural(one.days, 'day')} in all</p>
              </PileLine>
            ))}
            {a.doing.length > 0 && <div data-wrap-doing>
              {a.returning.length > 0 && <Label className="mb-[0.6em]">What you wrote about, and what you did</Label>}
              {a.doing.map((one) => (
                <PileLine key={one.word} id={one.word}>
                  <p className="m-0 text-pretty" style={ROLE.body}>You wrote about “{one.word}” on {plural(one.wrote, 'day')}{one.closed ? ` and closed ${plural(one.closed, 'task')} with it` : one.open ? `; “${clip(one.open, 60)}” is still open` : ''}.</p>
                  <p className="m-0 mt-[0.15em] text-pretty" style={ROLE.small}>“{clip(one.line, 110)}”, {dayFull(one.day)}</p>
                </PileLine>
              ))}
            </div>}
            {a.lastYear && <div data-wrap-last-year>
              <Label>This time last year</Label>
              <p className="m-0 mt-[0.4em] text-pretty" style={ROLE.body}>
                {/* In whole days, the same span both years: "Hardly a day a week then; 0.6 now" said nothing anyone could picture (22 Dec). */}
                You wrote on {plural(a.lastYear.then.days, 'day')} then and {num(a.lastYear.now.days)} now; {plural(a.lastYear.then.words, 'word')} an entry then, {num(a.lastYear.now.words)} now.
              </p>
              <p className="m-0 mt-[0.15em] text-pretty" style={ROLE.small}>“{clip(a.lastYear.line, 110)}”, {dayFull(a.lastYear.day)} last year</p>
            </div>}
          </div>
          <Note className="mt-[0.8em]">Counted on this Mac from your own journal and tasks. No model wrote it, and nothing leaves the Mac. Settings › In the Journal turns it off.</Note>
        </Piled>
      })
    }
    case 'hours': {
      const hour = f.hour ?? 0
      // One column: the words, then the day's hours printed across the page under them (the 3 Dec critique: a black
      // card on one half, the other half empty but for a lamp). Each figure said once, in the chart's facts.
      return sheet({
        ratio: '1fr',
        a: <>
          <Heading title={`Your ideas came in the ${hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 17 ? 'afternoon' : hour >= 17 && hour < 22 ? 'evening' : 'night'}`} wash={WASH.indigo}
            note="More of what you caught came in this hour than in any other. A good time to keep free for thinking." />
          <div data-wrap-hours className="my-auto w-full max-w-[40em]">
            <MonoCard at={accent} hero={hourSaid(hour)} unit="the hour most came in" chips={[`${plural(f.hours[hour], 'thing')} caught then`, `${num(f.captures)} in all, a bar an hour`]}><HourDots hours={f.hours} hour={hour} at={accent} /></MonoCard>
          </div>
        </>
      })
    }
    case 'well': {
      // Your lines are the page (the owner, 2 Dec: one small line and a sprig read as "a first draft"): set large in your
      // hand across the whole sheet, each on its own rule, numbered in the margin as a list in a notebook is; the fewer
      // there are, the larger they are written, so the page is full either way. From the week pages (summary and wins)
      // and from Close the day's "What went well today?", each night's answer with its day (it was never read before).
      const nights = b.nights.well.length
      const lines = spreadOut([...f.well.map((text) => ({ text })), ...b.nights.well.map((one) => ({ text: one.text, said: dayjs(one.day).format('D MMM') }))], 6)
      const from = nights && f.well.length ? `From your week pages and ${plural(nights, 'night')} of “What went well today?” ${spanWord(f)}, in your words.`
        : nights ? `Your answers to “What went well today?” on ${plural(nights, 'night')} ${spanWord(f)}, in your words.` : `From your week pages ${spanWord(f)}, in your words.`
      return sheet({
        // The sprig beside your lines, swaying in its wind and answering a click (the owner, 26 Nov: "swaying gently with the
        // wind with 'click' interaction"): the page's living drawing, kept.
        ratio: '1.35fr 0.65fr',
        drawing: ink(`well:${f.from}`, 'w-full'),
        a: <>
          {/* The running head names the section ("What went well"); the heading counts what did (the 14 Dec run). */}
          <Heading title={f.well.length + nights === 1 ? 'One good thing' : `${num(f.well.length + nights)} good things`} note={from} wash={WASH.sap} />
          <Ruled at={accent} lines={lines} />
        </>
      })
    }
    case 'drafts': {
      // Hal AI's read of a week with no summary kept: never your hand, never the page's ink; its own label first.
      const week = f.period === 'week'
      return sheet({
        ratio: week ? '1.35fr 0.65fr' : '1fr',
        drawing: week ? ink(`drafts:${f.from}`, 'w-full') : undefined,
        a: <>
          <Heading title={week ? 'The week, as Hal AI read it' : 'Your weeks, as Hal AI read them'}
            note={`Written on this Mac by Hal AI, from your notes. ${week ? 'It is not your summary until you keep it.' : 'None is a week’s summary until you keep it.'}`} />
          <DraftWeeks f={f} />
        </>
      })
    }
    case 'focus': {
      // The total is said once, at the receipt's foot (the 3 Dec critique: "1 h 35 min" printed twice); the left half
      // says what most of it went on, in your task's own words, and how much of the whole that was.
      const [top] = f.focusTasks
      const share = top && f.minutes ? Math.round((top.minutes / f.minutes) * 100) : 0
      return sheet({
        a: <>
          <Heading lead title="Where your focus went" note={`${plural(f.sessions, 'focus session')} ${spanWord(f)}. The receipt has each task and the total.`} wash={WASH.sienna} />
          {top ? <div data-wrap-focus-top className="my-auto">
            <Label>Most of it went on</Label>
            <p className="m-0 mt-[0.3em] text-balance" style={ROLE.head}>{clip(top.name, 70)}</p>
            <p className="m-0 mt-[0.4em]" style={ROLE.lead}>{howLong(top.minutes)}{share >= 5 && share < 100 ? `, ${num(share)}% of your focus` : share >= 100 ? ', all of your focus' : ''}.</p>
          </div> : <div className="my-auto" />}
        </>,
        b: <div className="my-auto"><Held by={6}><Receipt at={accent} title={`${APP_NAME} · focus`} when={spanSaid(f)} total="Total"
          totalSaid={howLong(f.minutes, true)} foot={plural(f.sessions, 'session')}
          rows={focusRows(f)} /></Held></div>
      })
    }
    case 'sites': {
      const [first] = f.sites
      const total = f.sites.reduce((n, one) => n + one.count, 0)
      return sheet({
        // The site on a line of its own, never broken in its middle ("yo / utube.com").
        a: <>
          <Heading lead title={<>Kept you off<br /><span className="[overflow-wrap:anywhere]">{siteSaid(first.site)}</span> {timesSaid(first.count)}</>} wash={WASH.madder} />
          <div className="my-auto">
            <p data-wrap-hero className="m-0 tabular-nums" style={ROLE.hero}><RollText text={num(total)} at={accent} /></p>
            <p className="m-0 text-pretty" style={ROLE.lead}>{total === 1 ? 'time' : 'times'} a site was sent away while you focused {spanWord(f)}{f.sites.length > 1 ? `, across ${plural(f.sites.length, 'site')}` : ''}.</p>
          </div>
        </>,
        b: <div className="my-auto"><Held by={6}><Receipt at={accent} title="Sent away" when={spanSaid(f)} total="Times"
          totalSaid={num(total)} rows={f.sites.map((one) => ({ name: siteSaid(one.site), said: `× ${num(one.count)}` }))} /></Held></div>
      })
    }
    case 'plan': {
      const rows = [...f.planRows].sort((a, c) => Math.abs(c.did - c.planned) - Math.abs(a.did - a.planned))
      const share = f.did ? `${num(Math.round((f.did / Math.max(1, f.planned)) * 100))}%` : null
      return sheet({
        a: <>
          {/* The plan struck and rewritten with what happened (R155): "You planned 6 h 30" swept red, then "you did 55 min". */}
          <Heading lead title={<Struck lead="You planned " struck={howLong(f.planned)} then={f.did ? <>you did {howLong(f.did)}.</> : <>none of it done yet.</>} at={accent} />} wash={WASH.sienna} />
          <div className="my-auto">
            {share && <p data-wrap-plan-share className="m-0 mb-[0.15em] tabular-nums" style={{ ...ROLE.hero, fontSize: `${Math.min(7, 20 / share.length)}em`, color: 'var(--wp-red)' }}><RollText text={share} at={accent === undefined ? undefined : accent + 1.6} /></p>}
            <p className="m-0 text-pretty" style={ROLE.lead}>{share ? 'of the time you planned, done' : 'planned, none of it done yet'}, on {plural(f.planRows.length, 'task')} with a time and a date {spanWord(f)}.</p>
          </div>
        </>,
        // Each task's done against its planned; nothing done is said in words, never a 0%.
        b: <div className="my-auto"><Held by={6}><Receipt at={accent} title="Planned · done" when={spanSaid(f)} total={f.did ? 'Done' : 'Planned'}
<<<<<<< HEAD
          totalSaid={f.did ? howLong(f.did) : howLong(f.planned)} foot={f.did ? `of ${howLong(f.planned)} planned` : undefined}
          rows={rows.map((row) => ({ name: clip(row.name, 60), said: row.did ? `${howLong(row.did)} / ${howLong(row.planned)}` : `0 / ${howLong(row.planned)}` }))} /></Held></div>
=======
          totalSaid={howLong(f.did || f.planned, true)} foot={f.did ? `of ${howLong(f.planned, true)} planned` : undefined}
          rows={rows.map((row) => ({ name: cut(row.name, 60), said: `${row.did ? howLong(row.did, true) : '0'} / ${howLong(row.planned, true)}` }))} /></Held></div>
>>>>>>> timer-23dec
      })
    }
    case 'goals':
      // Every goal got something, as the heading's two figures say: a print for each beside them. Else the ones that got
      // nothing have the other column.
      if (f.goals.every(touchedIn)) return sheet({ ratio: '1fr', a: <GoalsTouched f={f} accent={accent} /> })
      return sheet({ a: <GoalsTouched f={f} />, b: <GoalsUntouched f={f} /> })
    case 'next':
      return sheet({ a: <NextGoal f={f} />, drawing: ink(`next:${f.from}`, 'w-full') })
    case 'letter':
      return sheet({ a: <FutureLetter f={f} />, ratio: '1fr' })
    case 'own':
      // From the old month slideshow, kept (work list 303): one whole sentence of your own, set large, nothing else.
      return sheet({
        a: <>
          {/* No label of its own: the running head names the page (it said "In your own words" twice, 14 Dec). */}
          <div className="my-auto max-w-[30em]">
            <Hand text={f.line ?? ''} className="text-[2.4em] leading-[1.2] text-pretty" />
            <div className="mt-[1em]"><Note>Written {spanWord(f)}, as you wrote it.</Note></div>
          </div>
        </>,
        // Your line alone: a picture beside it was never the line's own (the 3 Dec run set a site's logo, "Claud", there).
        drawing: ink(`own:${f.from}`, 'w-full')
      })
    case 'met': {
      // People and sources you met in the span (work list 310), from the one count: new, back again, quoted most.
      // Every count is the length of the list under it; a long list ends "and 3 more", so the two always agree.
      // A character named with "The" ("The creature") is not a person you met; it stays with its book.
      const person = (one: { name: string }): boolean => !/^the\s/i.test(one.name)
      const people = { ...f.counts.people, fresh: f.counts.people.fresh.filter(person), returning: f.counts.people.returning.filter(person), most: f.counts.people.most.filter(person) }
      const { sources } = f.counts
      const names = (list: { name: string; n: number }[]): string => {
        const shown = list.slice(0, 3).map((one) => clip(one.name, 40))
        return list.length > 3 ? `${shown.join(', ')} and ${num(list.length - 3)} more` : shown.length > 1 ? `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}` : shown[0] ?? ''
      }
      const rows = ([
        [sources.fresh.length, sources.fresh.length === 1 ? 'New source' : 'New sources', names(sources.fresh)],
        [sources.returning.length, sources.returning.length === 1 ? 'Source you went back to' : 'Sources you went back to', names(sources.returning)]
      ] as [number, string, string][]).filter(([n]) => n > 0)
      // Who came, in the order they first came; with fewer than two people, the sources join them. Seven to a disc.
      const how = (said: string, one: { first?: string }): string => `${said}${one.first ? ` on ${dayFull(one.first)}` : ''}`
      const came = [
        ...people.fresh.map((one) => ({ name: one.name, first: one.first, n: one.n, how: how('New to your book', one), face: true })),
        ...people.returning.map((one) => ({ name: one.name, first: one.first, n: one.n, how: how('Came back', one), face: true })),
        ...(people.all < 2 ? [...sources.fresh, ...sources.returning].map((one) => ({ name: one.name, first: one.first, n: one.n, how: how('A source', one), face: false })) : [])
      ].sort((x, y) => (x.first ?? '').localeCompare(y.first ?? ''))
      const shown = came.slice(0, 7)
      // A picture kept in the span that names them ("Mona Lisa, Leonardo da Vinci"), for one with no portrait.
      const ofTheirs = (name: string): { src: string; title: string } | null => {
        const one = f.pictures.find((each) => each.title.toLowerCase().includes(name.toLowerCase()))
        return one ? { src: one.src, title: one.title } : null
      }
      const lineOf = (name: string): { text: string; from: string | null } | null => {
        const said = b.lines.find((one) => one.who?.toLowerCase() === name.toLowerCase())
        const text = said ? wholeSentence(said.text, 150) : null
        return text ? { text, from: said!.from } : null
      }
      // On the week's own picture reel (digest-reel.tsx; the owner, 17 Dec).
      return sheet({ ratio: '1fr', a: <WhoYouMet accent={accent} people={shown.map((one) => ({ ...one, picture: one.face ? ofTheirs(one.name) : null, line: one.face ? lineOf(one.name) : null }))} more={came.length - shown.length} seed={`met:${f.from}`}
        span={f.period === 'year' ? ['Year', f.name] : f.period === 'month' ? [dayjs(f.from).format('MMM'), dayjs(f.from).format('YYYY')] : ['Week', dayjs(f.from).format('YYYY')]} issue={`Disc ${issueOf(f.period, f.from)}`}
        words={<Heading title="Who you met" note={`Named on what you caught ${spanWord(f)}.`} />}
        counts={people.all >= 2 && rows.length > 0 && <ul data-wrap-met className="m-0 mt-[1.2em] list-none space-y-[0.5em] p-0">
          {rows.map(([n, label, who]) => <li key={label}><span className="block tabular-nums" style={ROLE.label}>{num(n)} {label.toLowerCase()}</span><span style={ROLE.small}>{who}</span></li>)}
        </ul>} /> })
    }
    case 'tag': {
      // The tag as a stamp (the owner, 3 Dec, pointing it at R038 and R118: the luggage tag "looks slapped on"), its
      // count as the stamp's value and its name in the title band (tagStamp).
      return sheet({
        ratio: '1fr 0.8fr',
        a: <>
          <Heading title="The tag you kept reaching for" wash={WASH.sap} />
          <div className="my-auto"><Subject word={`#${f.tag!.name}`} alone said={`on ${plural(f.tag!.n, 'note')} ${spanWord(f)}, more than any other`} /></div>
        </>,
        b: <div data-wrap-tag-tile data-wrap-object={GROUND.week} className="my-auto">{tagStamp(f, f.tag!, accent)}</div>
      })
    }
    case 'idea': {
      // The same idea written several times (main/book-repeats.ts, the repeats the app already spots), the notes side by
      // side in your hand, oldest first, so they read as one idea said again (the owner, 8 Dec: "add to cart").
      const again = b.again!
      const shown = again.notes
      return sheet({
        ratio: '0.8fr 1.2fr',
        // The running head names the section ("The idea you kept having"); the heading says how often (the 14 Dec run).
        a: <Heading lead title={`One idea, written ${times(again.n)}`} note={`Each time in other words, ${spanWord(f)}. Side by side, they read as one.`} wash={WASH.ochre} />,
        b: <ol data-wrap-idea className={`m-0 my-auto grid list-none gap-x-[1.6em] gap-y-[1.6em] p-0 ${shown.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {shown.map((one) => (
            <li key={one.id} data-wrap-idea-note className="border-l pl-[1em]" style={{ borderColor: 'color-mix(in srgb, var(--wp-ink) 18%, transparent)' }}>
              <Label>{dayFull(one.at)}</Label>
              <Hand text={clip(one.title, 90)} className={`mt-[0.4em] ${shown.length === 3 ? 'text-[1.25em]' : 'text-[1.5em]'} leading-[1.25] text-pretty`} />
            </li>
          ))}
        </ol>,
        drawing: ink(`idea:${f.from}`, 'w-full')
      })
    }
    case 'back': {
      // The note put in front of you most, by the app or by you opening it: a count of returns, never a verdict.
      const c = b.back!
      const total = c.shown + c.opened
      const parts = [c.shown ? `it was shown to you on ${plural(c.shown, 'day')}` : '', c.opened ? `you opened it on ${plural(c.opened, 'day')}` : ''].filter(Boolean).join(', and ')
      return sheet({
        ratio: '1fr 0.9fr',
        a: <>
          {/* The running head names the section ("The note that came back most"); never said again under it (the 14 Dec run). */}
          <Heading lead title="It keeps coming back" note={`${parts.charAt(0).toUpperCase()}${parts.slice(1)}, ${spanWord(f)}.`} wash={WASH.sap} />
          <div data-wrap-back-note className="my-auto">
            <Label>Kept {dayjs(c.kept).format('D MMMM YYYY')}</Label>
            <Hand text={clip(c.title, 120)} className={`mt-[0.4em] ${handSize(c.title)} leading-[1.25] text-pretty`} />
          </div>
        </>,
        b: <div data-wrap-back-figure className="my-auto">
          <p className="m-0 tabular-nums" style={{ ...ROLE.hero, fontSize: `${Math.min(8, 22 / num(total).length)}em`, color: 'var(--wp-red)' }}>{num(total)}</p>
          <p className="m-0 mt-[0.6em]" style={ROLE.label}>{total === 1 ? 'time it came back' : 'times it came back'}</p>
        </div>
      })
    }
    case 'known': {
      // What you still knew: the card got right after the longest wait of the span. Only ever good news; a card that
      // slipped is not named here.
      const k = b.known!
      return sheet({
        ratio: '1.1fr 0.9fr',
        a: <>
          <Heading lead title={`You still knew it after ${plural(k.card.days, 'day')}`} note={`The card you got right after the longest wait ${spanWord(f)}.`} wash={WASH.sap} />
          <div data-wrap-known-card className="my-auto">
            <Hand text={clip(k.card.prompt, 160)} className={`${handSize(k.card.prompt)} leading-[1.25] text-pretty`} />
          </div>
        </>,
        b: <div data-wrap-known className="my-auto">
          <p className="m-0 tabular-nums" style={{ ...ROLE.hero, fontSize: `${Math.min(8, 22 / num(k.kept).length)}em`, color: 'var(--wp-red)' }}>{num(k.kept)}</p>
          <p className="m-0 mt-[0.6em]" style={ROLE.label}>{k.kept === 1 ? 'card kept for a week or more' : 'cards kept for a week or more'}</p>
          {/* Each card once: "242 cards reviewed" elsewhere counts every time a card came round. */}
          <Note className="mt-[0.5em]">Of the {k.of === 1 ? 'one card' : plural(k.of, 'different card')} you reviewed {spanWord(f)}.</Note>
        </div>
      })
    }
    case 'curious': {
      // A friendly type, worked out from counts and never by a model (wrap-curious.ts), with the figures that earned it.
      const { yours, also } = curiousOf(f)!
      const chain = yours.chain ?? []
      const shownChain = chain.slice(0, 6)
      return sheet({
        ratio: '1fr 0.9fr',
        a: <>
          {/* The running head already says "Your kind of curious"; a label under it said it a second time (13 Dec frames). */}
          <h2 data-wrap-curious-name className="m-0 text-balance" style={{ ...ROLE.headLead, fontSize: '3.1em' }}>{yours.name}</h2>
          <p className="m-0 mt-[0.6em] max-w-[28em] text-pretty" style={ROLE.lead}>{yours.means}</p>
          {/* One grid for the list: the numerals on one edge, their words on another ("3" and "12" set each row's words
              off at a different place: the 16 Dec sweep of the film's counts). */}
          <ul data-wrap-curious-figures className="m-0 mt-[1.3em] grid list-none grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-[0.6em] gap-y-[0.55em] p-0">
            {yours.figures.map((one) => (
              <li key={one.of} className="contents"><span className="tabular-nums" style={ROLE.figure}>{num(one.n)}</span><span style={{ ...ROLE.body, color: 'var(--wp-quiet)' }}>{one.of}</span></li>
            ))}
          </ul>
          {also.length > 0 && <Note className="mt-[1.1em]">Also in you: {also.map((one) => one.name.replace(/^The /, 'the ')).join(' and ')}.</Note>}
        </>,
        b: shownChain.length > 1
          // The descent: each note led to the next, drawn as a tree's one trunk with a dot at each note.
          ? <div data-wrap-curious-chain className="my-auto">
            <Label>Your longest chain, note to note</Label>
            <ol className="relative m-0 mt-[0.9em] list-none space-y-[0.9em] p-0 pl-[1.5em]">
              <span aria-hidden className="absolute top-[0.5em] bottom-[0.5em] left-[0.28em] w-px" style={{ background: 'color-mix(in srgb, var(--wp-ink) 28%, transparent)' }} />
              {shownChain.map((name, i) => (
                <li key={`${i}-${name}`} className="relative">
                  <span aria-hidden className="absolute top-[0.55em] -left-[1.5em] size-[0.6em] rounded-full" style={{ background: i === shownChain.length - 1 ? 'var(--wp-red)' : 'var(--wp-ink)' }} />
                  <Hand text={clip(name, 60)} className="text-[1.35em] leading-[1.2] text-pretty" />
                </li>
              ))}
            </ol>
            {chain.length > shownChain.length && <Note className="mt-[0.8em] pl-[1.5em]">and {num(chain.length - shownChain.length)} more</Note>}
          </div>
          : <div className="my-auto grid place-items-center">{ink(`curious:${f.from}`, 'w-[88%]')}</div>
      })
    }
    case 'figures': {
      // Each figure appears once in the whole digest (the 3 Dec critique: "most figures repeat earlier pages"): a figure
      // a page already showed is left off this sheet. What is left is said plainly, never "QUOTES LEFT OUT".
      const shown = new Set(contents)
      const rows: { label: string; value: ReactNode }[] = []
      const add = (label: string, value: ReactNode): void => void rows.push({ label, value })
      if (b.words) add('Words you wrote', <Roll key="w" n={b.words} play={accent !== undefined} at={(accent ?? 0) + FIGURES_IN + 0.4} takes={ACCENT * 1.4} />)
      if (f.captures) add('Notes caught', num(f.captures))
      if (f.counts.reviews) add('Cards reviewed', num(f.counts.reviews))
      if (f.gems) add('Gems kept', num(f.gems))
      if (f.counts.tasksDone) add('Tasks done', num(f.counts.tasksDone))
      if (b.hour && !shown.has('hours')) add('Busiest hour', hourSaid(b.hour.hour))
      if (b.wroteOn.length && !shown.has('days')) add('Days you wrote on', num(b.wroteOn.length))
      if (b.streak.n >= 2 && b.streak.n < b.wroteOn.length && !shown.has('days')) add('Longest run', `${num(b.streak.n)} days`)
      if (b.quotes && !shown.has('lines')) add('Lines kept', num(b.quotes))
      if (b.pages) add('Pages begun', num(b.pages))
      if (f.minutes >= 1 && !shown.has('focus')) add('Focus', howLong(f.minutes))
      // A whole sentence or nothing, never one cut mid-word (work list 303).
      // Never a line from a website (the 3 Dec run closed the month on a joke from youtube.com), nor the Lines page's own first.
      const site = /\b[a-z0-9-]+\.(?:com|org|net|io|co|dev|app|tv|me|ai)\b|^[\w.-]+\.[a-z]{2,}$/i
      const first = b.lines.find((one, i) => !one.site && !(one.from && site.test(one.from)) && !(one.who && site.test(one.who)) && !(i === 0 && shown.has('lines'))) ?? (b.journal.last ? { text: b.journal.last.line, who: null, from: `your journal, ${dayFull(b.journal.last.day)}` } : null)
      const whole = first ? wholeSentence(first.text, 150) : null
      const line = first && whole ? { ...first, text: whole } : null
      const own = f.pictures[0]
      const art = own ? { src: own.src, title: own.title } : paintingFor(`ticket:${f.from}`)
      // The object of the span, filling its half, and its figures beside it as the cover sets its contents (digest-tickets.tsx).
      return sheet({
        grid: 'quad',
        ratio: `${COVER_SHARE[f.period]}fr 1fr`,
        a: <Keepsake period={f.period} from={f.from} days={f.days} book={bookName} art={art} sides={f.period === 'year' ? sidesOf(f) : undefined} at={accent} />,
        b: <>
          <h2 className="m-0 text-balance" style={ROLE.headLead}>The {f.period} in figures</h2>
          <p data-wrap-signoff className="m-0 mt-[0.3em] text-balance" style={ROLE.small}>That was {f.period === 'week' ? `the week of ${dayjs(f.from).format('D MMMM')}` : f.name}, kept as you wrote it.</p>
          <dl data-wrap-figures className="tk-figures mt-[1.4em]">
            {rows.map((one, i) => (
              <motion.div key={one.label} data-wrap-figure={one.label} initial={accent === undefined || still() ? false : { opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35, ease: EASE, delay: (accent ?? 0) + FIGURES_IN + 0.06 * i }}>
                <dt style={{ ...ROLE.body, fontFamily: TYPE.display, fontSize: '1.3em' }}>{one.label}</dt><dd style={{ ...ROLE.figure, fontSize: '2em' }}>{one.value}</dd>
              </motion.div>
            ))}
          </dl>
          {line && <div data-wrap-close className="mt-auto pt-[1.4em]">
            <Hand text={line.text} className="text-[1.25em] leading-[1.15] text-balance" style={{ color: 'var(--wp-quiet)' }} />
            <Said who={line.who} from={line.from} />
          </div>}
        </>
      })
    }
  }
}

/**
 * What you saw: the pile of prints and the list of what is in it, which is also its index: the print on top is the one
 * lit, and a name pressed brings its print up (digest-prints.tsx).
 */
function Pictures({ f, sheet, at }: { f: Facts; sheet: (props: Omit<SheetProps, 'head' | 'date' | 'tab'>) => React.JSX.Element; at?: number }): React.JSX.Element {
  const { n, left } = f.saw
  // By the day each was kept, the pile and the list alike: going through the pile walks down the list, which never moves.
  const pictures = useMemo(() => [...f.pictures].sort((a, b) => (a.at ?? '9').localeCompare(b.at ?? '9')), [f.pictures])
  const [order, setOrder] = useState(() => f.pictures.map((_, i) => i))
  // What each is, by its own name, never a line of a note (the 3 Dec run: "Includes i dont think you should add…").
  const named = pictures.map((one, place) => ({ ...one, place, name: one.title.replace(/\.[a-z0-9]+$/i, '').trim() })).slice(0, 7).filter((one) => one.name.length > 1 && one.name.length <= 60)
  return sheet({
    ratio: '0.9fr 1.35fr',
    a: <>
      {/* The running head names the section ("What you saw"); the heading says what this span holds, so the page never
          says its name twice (the 14 Dec run). */}
      <Heading lead title={`${n === 1 ? 'One picture' : `${num(n)} pictures`} of your own`} note={`Photographs and paintings you kept ${spanWord(f)}, never a screenshot or a website's picture.${left ? ` Your Mac has ${num(left)} more to look at.` : ''}${n > 1 ? ' Click the pile to lift the top one off.' : ''}`} wash={WASH.rose} />
      {named.length > 0 && <ol data-wrap-print-names className="m-0 mt-[1.6em] list-none border-t p-0" style={{ borderColor: 'color-mix(in srgb, var(--wp-ink) 25%, transparent)' }}>
        {named.map((one) => (
          <li key={one.src} data-day={one.at} className="border-b" style={{ borderColor: 'color-mix(in srgb, var(--wp-ink) 12%, transparent)' }}>
            <button type="button" data-wrap-print-name={one.src} aria-current={order[0] === one.place} disabled={n === 1} onClick={() => order[0] !== one.place && setOrder([...order.slice(order.indexOf(one.place)), ...order.slice(0, order.indexOf(one.place))])}
              className="flex w-full cursor-pointer items-baseline gap-[0.8em] py-[0.45em] text-left transition-opacity duration-200 outline-none hover:opacity-100 focus-visible:underline disabled:cursor-default" style={{ opacity: order[0] === one.place ? 1 : 0.72 }}>
              <span className="w-[4.8em] shrink-0 tabular-nums whitespace-nowrap" style={{ ...ROLE.label, color: 'var(--wp-red)' }}>{one.at ? dayjs(one.at).format('D MMM') : ''}</span>
              <span className="line-clamp-2 min-w-0 flex-1 italic" style={{ ...ROLE.body, fontWeight: order[0] === one.place ? 600 : 400 }}>{one.name}</span>
            </button>
          </li>
        ))}
        {/* The rest said, so the list adds up to the count above it ("6 of the pictures" over 5 names, the 13 Dec walk). */}
        {n > named.length && <li data-wrap-print-more className="py-[0.45em]" style={{ ...ROLE.small, color: 'var(--wp-quiet)' }}>and {num(n - named.length)} more {n > f.pictures.length ? 'in Files' : 'in the pile'}</li>}
      </ol>}
    </>,
    b: <div data-wrap-prints className="my-auto mx-auto w-full max-w-[34em]"><PrintPile pictures={pictures} order={order} onOrder={setOrder} at={at} /></div>
  })
}


/** At most `most` of a list, spread evenly from its first to its last, in order: a month of answers read across, never only its first week. */
const spreadOut = <T,>(list: T[], most: number): T[] => (list.length <= most ? list : Array.from({ length: most }, (_, i) => list[Math.round((i * (list.length - 1)) / (most - 1))]))

/**
 * Lines of yours on a ruled leaf, numbered in the margin as a list in a notebook is, each written on as the page lands;
 * the fewer there are, the larger they are written, so the page is full either way. A line with a day says it after
 * the words, small, in type, so each can be found again.
 */
function Ruled({ lines, at }: { lines: { text: string; said?: string }[]; at?: number }): React.JSX.Element {
  const size = lines.length <= 2 ? 2.3 : lines.length <= 4 ? 1.8 : 1.45
  return (
    <ol data-wrap-ruled className="m-0 my-auto list-none p-0" style={{ fontFamily: TYPE.hand, fontSize: `${size}em`, lineHeight: '1.75em', backgroundImage: 'linear-gradient(to bottom, transparent calc(1.75em - 1px), color-mix(in srgb, var(--wp-ink) 22%, transparent) calc(1.75em - 1px))', backgroundSize: '100% 1.75em' }}>
      {lines.map((line, i) => {
        // Written in word by word, as a pen goes: a line that wraps is finished before the next begins (the owner, 13
        // Dec: "why does the handwriting animate in on every line at the same time"; the whole item was wiped in at once).
        // Whole sentences, as many as the page has room for at this size: one line alone was cut mid-word at 140
        // letters, "new ways to organi…", on a page with room for three times as much (the owner, 14 Dec).
        const room = lines.length <= 2 ? 320 : lines.length <= 4 ? 200 : 140
        const words = (wholeSentence(line.text, room) ?? quoted(line.text, room).replace(/^“|”$/g, '')).split(/\s+/)
        const start = (at ?? 0) + lines.slice(0, i).reduce((sum, one) => sum + 0.3 + 0.07 * one.text.split(/\s+/).length, 0)
        // Each word is wiped in by its own clip, which at rest stood at the word's box: a hand's letters reach past it, and the
        // last letter's stem or tail was cut, "found" read "founa", "of" "ot" (the owner, 15 Dec: "why the words of this font
        // here look cuttoff"). The clip opens past the box on every side.
        return (
        <li key={`${line.text}${i}`} className="relative text-pretty">
          <motion.span aria-hidden className="absolute right-full mr-[0.5em] text-[0.6em]" style={{ fontFamily: TYPE.display, color: 'var(--wp-red)' }}
            initial={at === undefined || still() ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, delay: start }}>{i + 1}</motion.span>
          {words.map((word, w) => (
            <Fragment key={w}>
              <motion.span className="inline-block" initial={at === undefined || still() ? false : { opacity: 0, clipPath: 'inset(-60% 100% -60% -30%)' }} animate={{ opacity: 1, clipPath: 'inset(-60% -50% -60% -30%)' }}
                transition={{ duration: 0.16, ease: 'linear', delay: start + 0.07 * w }}>{word}</motion.span>{w < words.length - 1 ? ' ' : ''}
            </Fragment>
          ))}
          {line.said && <span className="ml-[0.6em] whitespace-nowrap align-[0.15em]" style={{ ...ROLE.label, fontSize: `${0.62 / size * 1.45}em`, color: 'var(--wp-quiet)' }}>{line.said}</span>}
        </li>
        )
      })}
    </ol>
  )
}

/**
 * Hal AI's read of each week in the span whose summary was never kept (the owner, 13 Dec: "i do want the ai drafts in
 * digest ... for someone who tries the app out for 7 days, would be a nice touch"), set apart as app-made words are: a
 * quiet panel, its label, and the muted ink in italic, never the hand your own lines are copied out in (as the Week
 * page's own panel, ai-offers.tsx WeekParagraph). "Keep it as the summary" keeps it on that week's page, with Undo on
 * its notice; kept, it is yours, and is set here in your hand. A month's are cut at a word to fit the page, kept whole.
 */
/** The weeks kept from a digest while it is open, so a page turned away from and back still shows them kept. */
const keptFromDigest = new Set<string>()
function DraftWeeks({ f }: { f: Facts }): React.JSX.Element {
  const [kept, setKept] = useState<string[]>(() => [...keptFromDigest])
  const week = f.period === 'week'
  const mark = (monday: string, on: boolean): void => {
    if (on) keptFromDigest.add(monday)
    else keptFromDigest.delete(monday)
    setKept([...keptFromDigest])
  }
  const keep = (one: Draft): void => {
    chime('noted')
    const page = `week:${one.monday}`
    void haligtree.savePeriod(page, { fields: { summary: one.text } }).then(() => {
      mark(one.monday, true)
      toast(`Kept as the summary of the week of ${dayjs(one.monday).format('D MMMM')}`, () =>
        void haligtree.savePeriod(page, { fields: { summary: null } }).then(() => mark(one.monday, false)))
    }, (error: unknown) => refuse(`The summary could not be kept: ${whyFailed(error)}`))
  }
  return (
    <ol data-wrap-drafts className={`m-0 list-none p-0 ${week ? '' : 'grid gap-[0.9em] @2xl:grid-cols-2'}`}>
      {f.drafts.slice(0, 6).map((one) => {
        const mine = kept.includes(one.monday)
        return (
          <li key={one.monday} data-wrap-draft={one.monday} data-kept={mine || undefined} className="rounded-[0.5em] px-[1em] py-[0.8em]"
            style={{ background: mine ? 'transparent' : 'color-mix(in srgb, var(--wp-ink) 5%, transparent)', transition: 'background-color 0.3s' }}>
            <Label>{mine ? `Your summary, week of ${dayjs(one.monday).format('D MMMM')}` : week ? 'Hal AI' : `Hal AI, week of ${dayjs(one.monday).format('D MMMM')}`}</Label>
            {mine
              ? <Hand text={clip(one.text, week ? 520 : 200)} className={`mt-[0.4em] ${week ? 'text-[1.35em]' : 'text-[1.1em]'} leading-[1.3] text-pretty`} />
              : <p className="m-0 mt-[0.4em] text-pretty italic" style={{ ...(week ? ROLE.lead : ROLE.body), color: 'var(--wp-quiet)' }}>{clip(one.text, week ? 520 : 200)}</p>}
            {!mine && (
              <Press quiet data-wrap-draft-keep className="mt-[0.8em]" onClick={() => keep(one)}>Keep it as the summary</Press>
            )}
          </li>
        )
      })}
    </ol>
  )
}

/**
 * Each day of a week or a month as the planner prints it: whether the journal was written, which way its words leaned, the
 * weather it kept (never a day still to come), your line from it and a picture of yours from it. Of two pictures from one
 * day it takes the later, the film and the reel a page away the first, so the two pages do not show the same one.
 */
function plannerDays(f: Facts): PlannerDay[] {
  const moods = new Map(f.book.journal.insight.moods.map((one) => [one.day, one]))
  const skies = new Map((f.skies ?? []).map((one) => [one.day, one.sky]))
  const wrote = new Set(f.book.journal.written)
  const pictures = new Map(f.pictures.filter((one) => one.at).map((one) => [dayKey(one.at), { src: one.src, title: one.title }]))
  const today = dayKey()
  const first = f.period === 'week' ? dayjs(f.from) : dayjs(f.from).startOf('month')
  return Array.from({ length: f.period === 'week' ? 7 : first.daysInMonth() }, (_, i) => {
    const day = dayKey(first.add(i, 'day'))
    const one = moods.get(day)
    return {
      day, written: wrote.has(day), sky: day > today ? undefined : skies.get(day), line: f.book.dayLines[day], picture: pictures.get(day) ?? null,
      lean: !one ? null : one.lifts && one.weighs ? 'both' : one.lifts ? 'lifts' : one.weighs ? 'weighs' : 'neither'
    }
  })
}

/** The journal's days as a strip of small squares, a month to a row: a day written in is filled in the wash. */
function JournalDays({ f, wash }: { f: Facts; wash: string }): React.JSX.Element {
  const wrote = new Set(f.book.journal.written)
  const year = f.period === 'year'
  const months = year ? Array.from({ length: 12 }, (_, i) => dayjs(f.from).add(i, 'month')) : [dayjs(f.from)]
  const today = dayKey()
  const daysOf = (month: ReturnType<typeof dayjs>): string[] => Array.from({ length: f.period === 'week' ? 7 : month.daysInMonth() }, (_, d) => dayKey(f.period === 'week' ? dayjs(f.from).add(d, 'day') : month.date(d + 1)))
  const all = months.flatMap(daysOf)
  const outline: CSSProperties = { boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--wp-rule) 80%, transparent)' }
  const square = 'block size-[0.8em] rounded-[1.5px]'
  return (
    <div className="mt-[1.4em]">
      <Label className="mb-[0.6em]">The days you wrote in it</Label>
      <div data-wrap-journal-days className="grid gap-[0.28em]" style={{ gridTemplateColumns: year ? 'auto 1fr' : '1fr' }}>
        {months.map((month) => {
          const days = daysOf(month)
          return (
            <div key={month.format('YYYY-MM')} className="contents">
              {year && <span className="pr-[0.4em] leading-[0.8em]" style={{ color: 'var(--wp-quiet)', fontSize: 'max(0.66em, var(--wp-floor, 0px))' }}>{month.format('MMM')}</span>}
              <span className="flex flex-wrap gap-[0.16em]">
                {/* A day still to come is struck, never the outline of a day not written; today is ringed (the 16 Dec sweep of the day squares). */}
                {days.map((day) => <span key={day} title={dayFull(day)} data-year-day={day} className="size-[0.62em] shrink-0 rounded-[1.5px]" style={{ ...(day > today ? DAY_SMALL.ahead : wrote.has(day) ? { background: wash } : outline), ...(day === today ? DAY_SMALL.today : null) }} />)}
              </span>
            </div>
          )
        })}
      </div>
      {!year && <p className="m-0 mt-[0.4em] flex justify-between" style={{ color: 'var(--wp-quiet)', fontSize: 'max(0.66em, var(--wp-floor, 0px))' }}><span>{dayjs(f.from).format('D MMM')}</span><span>{dayjs(f.to).format('D MMM')}</span></p>}
      {/* Every square on show, said in words: only the ones this span has. */}
      <p data-series-days-key className="m-0 mt-[0.7em] flex flex-wrap items-center gap-x-[1.2em] gap-y-[0.3em] text-[0.74em] leading-[1.3]" style={{ color: 'var(--wp-quiet)' }}>
        {all.some((day) => wrote.has(day) && day <= today) && <DayMark kind="on" words="written"><span className={square} style={{ background: wash }} /></DayMark>}
        {all.some((day) => day < today && !wrote.has(day)) && <DayMark kind="bare" words="not written"><span className={square} style={outline} /></DayMark>}
        {all.includes(today) && <DayMark kind="today" words="today"><span className="grid size-[0.8em] place-items-center"><span className="block size-[0.5em] rounded-[1px]" style={DAY_SMALL.today} /></span></DayMark>}
        {all.some((day) => day > today) && <DayMark kind="ahead" words="still to come"><span className={square} style={DAY_SMALL.ahead} /></DayMark>}
      </p>
    </div>
  )
}

/**
 * The wraps out now, the biggest span first, in the windows the owner set (29 Nov, after Spotify's: out before the
 * span is over): a week all its Sunday, a month its last two days, the year from 20 December. Out of its window a
 * digest is ⌘K's alone (wrapNow).
 */
export const dueWraps = (now = dayjs()): string[] => [
  ...(now.month() === 11 && now.date() >= 20 ? [`year:${now.year()}`] : []),
  ...(now.date() >= now.daysInMonth() - 1 ? [`month:${now.format('YYYY-MM')}`] : []),
  ...(now.day() === 0 ? [`week:${dayKey(now.startOf('week'))}`] : [])
]
/** The digests out now and not yet opened, each made before it is said to be ready (tellOut). */
const made = new Map<string, Whole>()
type Ready = { id: string; title: string; headline: string; period: Period; /** Opened: it is one of what you opened lately until its window closes. */ seen: boolean }
/** Digests whose stamp was sent off the sidebar's corner with its ×, on this Mac: Home still has it. */
const AWAY = 'wraps-away'
const awayNow = (): string[] => { try { return JSON.parse(localStorage.getItem(AWAY) ?? '[]') as string[] } catch { return [] } }
const setAway = (ids: string[]): void => (localStorage.setItem(AWAY, JSON.stringify(ids.slice(-24))), void window.dispatchEvent(new Event('haligtree:wraps-away')))
const useAway = (): string[] => {
  const [away, set] = useState(awayNow)
  useEffect(() => {
    const again = (): void => set(awayNow())
    window.addEventListener('haligtree:wraps-away', again)
    return () => window.removeEventListener('haligtree:wraps-away', again)
  }, [])
  return away
}

/**
 * The one thing a span stood out for, as a headline: what there was most of, set against how much each usually is (a
 * day written weighs more than a thing caught). Gems lifted out of saved links in one go are not a week of keeping
 * (the digest's `lifted`): left out of the count.
 */
const headlineOf = (f: SpanFacts, week: { kept: number; pages?: number; lifted?: { passages: number } } | null): string => {
  // A week's kept is the week card's own figure, under it on Home: one number for one thing on one page.
  const lifted = week?.lifted?.passages ?? 0
  const pages = week ? (week.pages ?? 0) : f.book.pages
  const gems = Math.max(0, (week ? week.kept - pages : f.book.kept) - lifted)
  const kept = gems + pages
  const from = f.book.sources[0]
  const hours = Math.round(f.minutes / 60)
  const keptSaid = pages && gems ? `${plural(gems, 'gem')} and ${plural(pages, 'page')} kept` : pages ? `${plural(pages, 'page')} kept` : `${plural(gems, 'gem')} kept`
  const picks: [number, string][] = [
    [kept, `${keptSaid}${from && from.n >= 2 && !lifted && !pages ? `, most from ${quoted(from.title, 40)}` : ''}`],
    [f.captures * 0.6, `${plural(f.captures, 'note')} caught`],
    [f.book.wroteOn.length * 2, `You wrote on ${plural(f.book.wroteOn.length, 'day')}`],
    [f.reads.finished * 3, `${plural(f.reads.finished, 'article')} read to the end`],
    [hours * 2, `${plural(hours, 'hour')} of focus`]
  ]
  return picks.filter(([n]) => n > 0).sort((a, b) => b[0] - a[0])[0]?.[1] ?? `${plural(f.captures, 'note')} caught`
}

/** What is out, read once a session for each set of spans: Home's cover, the corner, the dot and the tiles share it. */
const toldFor = new Map<string, Promise<Ready[]>>()
/** And what came of it, kept as it arrives: Home drawn again (Back, a tab) has its cover in its first frame, never pushed down after its scroll is put back. */
const toldNow = new Map<string, Ready[]>()
let lastWrapSettings: { on: boolean; seen: string[] } | null = null
// Started fresh: what was read of the old book's digests is let go. Kept for the session, the sidebar went on saying
// "You wrote on 107 days" of a book whose every number had begun again (start-fresh's frames, 22 Dec).
window.addEventListener('haligtree:fresh', () => (made.clear(), toldFor.clear(), toldNow.clear()))
const unseen = (id: string): boolean => !(lastWrapSettings?.seen ?? []).includes(id)
const tellOut = (due: string[]): Promise<Ready[]> => {
  const key = due.join(' ')
  if (!toldFor.has(key)) toldFor.set(key, (async () => {
    const told: Ready[] = []
    for (const id of due) {
      const f = await factsOf(spanOf(id)).catch(() => null)
      if (!f || !enough(f)) continue
      // Made before it is said to be ready (the owner, 22 Dec: "i htought the current digest is created by the time i
      // open it...?"): it opens on its pages and never on “Gathering your pages…”.
      if (unseen(id)) made.set(id, { ...f, pictures: [], saw: { n: 0, left: 0 } })
      const week = f.period === 'week' ? await window.api.haligtree<{ kept: number; pages?: number; lifted?: { passages: number } }>('digest:week', id.slice(5)).catch(() => null) : null
      told.push({ id, title: titleOf(f as Facts), headline: headlineOf(f, week), period: f.period, seen: false })
    }
    for (const one of told) if (unseen(one.id)) void draftsFor(one.id).catch(() => undefined)
    toldNow.set(key, told)
    // Its pictures join it as the Mac has looked at them: that can take minutes (macOS making its reader ready again),
    // and waited for, no digest was said to be out at all (week-walk, 23 Dec).
    void (async () => {
      for (const { id } of told) {
        const seen = unseen(id) ? await picturesOf(spanOf(id), true) : null
        const one = made.get(id)
        if (seen && one) made.set(id, { ...one, ...seen })
      }
    })()
    return told
  })())
  return toldFor.get(key)!
}
/**
 * Every digest out now (dueWraps) with enough in it to tell (enough), the biggest span first, each saying whether it
 * was opened. Two can be out at once: on a month's last Sunday, the month's and the week's.
 */
export function useWrapsOut(): Ready[] {
  const settings = useLive(haligtree.settings, null as Settings | null)
  // Before settings have come back (a Home drawn again), the last ones read: never a frame without the cover, nor one with an opened digest's.
  if (settings) lastWrapSettings = { on: settings.wrapOffer !== false, seen: settings.wrapsSeen ?? [] }
  const seen = lastWrapSettings?.seen ?? []
  const due = lastWrapSettings?.on ? dueWraps() : []
  const [out, setOut] = useState<Ready[]>(() => toldNow.get(due.join(' ')) ?? [])
  useEffect(() => {
    let live = true
    const tell = (): void => void tellOut(due).then((told) => live && setOut(told))
    tell()
    window.addEventListener('haligtree:fresh', tell)
    return () => ((live = false), window.removeEventListener('haligtree:fresh', tell))
  }, [due.join(' ')]) // eslint-disable-line react-hooks/exhaustive-deps
  return out.filter((one) => due.includes(one.id)).map((one) => ({ ...one, seen: seen.includes(one.id) }))
}
/** The digest waiting to be opened, or null: Home's cover, the sidebar's corner and its dot on Home. */
export function useWrapReady(): Ready | null {
  return useWrapsOut().find((one) => !one.seen) ?? null
}

/** A digest opened: its cover, its corner stamp and the dot go, in every window, and it joins what you opened lately. */
export const markWrapSeen = async (id: string): Promise<void> => {
  const seen = (await haligtree.settings()).wrapsSeen ?? []
  if (!seen.includes(id)) await haligtree.setSettings({ wrapsSeen: [...seen, id].slice(-24) })
}
const openReady = (ready: Ready, from: Element | null): void => (chime('open'), openWrap(ready.id, boxOf(from)))

/** The span as a sentence opens: "Monday 23 to Sunday 29 November", "November", "2026". */
const spanWords = (id: string): string => {
  const span = spanOf(id)
  if (span.period === 'year') return String(dayjs(span.from).year())
  if (span.period === 'month') return dayjs(span.from).format('MMMM')
  return `Monday ${dayjs(span.from).format('D')} to Sunday ${dayjs(span.to).format('D MMMM')}`
}
/** What "Start here" shows while a digest is out (home-brief.tsx): the digest is the day's one thing. */
export type DigestCall = { id: string; ticket: ReactNode; title: string; text: ReactNode; run: () => void }
/**
 * A digest out and not yet opened takes "Start here"'s place for the day, its ticket where the sticker sits, so Home
 * has one hero, not a banner over a banner (the owner, 29 Nov: "we may have too many banners on home"). The day's own
 * thing drops to one line under it. Opened, it moves into what you opened lately (WrapTiles).
 */
export function useDigestCall(): DigestCall | null {
  const ready = useWrapReady()
  if (!ready) return null
  const from = (): Element | null => document.querySelector(`[data-wrap-ticket="${ready.id}"]`)
  return {
    id: ready.id,
    ticket: (
      <button type="button" aria-label={`Open ${ready.title}`} data-wrap-open onClick={() => openReady(ready, from())} className="block cursor-pointer outline-none transition-transform duration-200 ease-(--mf-ease) focus-visible:scale-[1.04]">
        <WrapTicket id={ready.id} title={ready.title} figure={ready.headline} width={264} />
      </button>
    ),
    title: `${ready.title} is out`,
    // One line: what is in it. Its figure is the ticket's; the rest of the week's figures are inside it and on the
    // week's page (the owner, 29 Nov: "look at the information being said here": "31 caught" three times over).
    text: `${spanWords(ready.id)}: the lines you kept, what you read and the days you wrote, in a few pages.`,
    run: () => openReady(ready, from())
  }
}

/**
 * The same digest landing in the sidebar's corner, where achievements land (layer-watch.ts useCornerDock), as the
 * ticket itself: no card round it, the whole thing is the object, floating over its shadow (the owner, 29 Nov). It
 * drops in a moment after the window opens, with the post's sound. Only off Home (`hidden` while Home is on show,
 * where it is the hero); its × sends it off the corner, and Home keeps it until it is opened.
 */
export function WrapCorner({ hidden = false }: { hidden?: boolean }): React.JSX.Element | null {
  const ready = useWrapReady()
  // Said once in a notification too (main's wrap:ready; the owner, 13 Dec: "so i know its ready even if i was not on
  // the app"). Asked again each quarter hour: quiet hours may have ended, and a day turning brings the next one out.
  const [quarter, setQuarter] = useState(0)
  useEffect(() => {
    const each = setInterval(() => setQuarter((n) => n + 1), 15 * 60_000)
    return () => clearInterval(each)
  }, [])
  useEffect(() => {
    if (ready) void call('wrap:ready', ready.id, `${ready.title} is out`, `${spanWords(ready.id)}: ${ready.headline}.`).catch(() => undefined)
  }, [ready?.id, quarter]) // eslint-disable-line react-hooks/exhaustive-deps
  const away = useAway()
  const dock = useCornerDock()
  const quick = still() ? 0 : 1
  // A moment after the window opens, never with the first frame: it arrives, it is not simply there.
  const [landed, setLanded] = useState(false)
  useEffect(() => {
    if (!ready || landed || hidden) return
    const at = window.setTimeout(() => (setLanded(true), chime('post')), 1400 * quick)
    return () => clearTimeout(at)
  }, [ready?.id, hidden]) // eslint-disable-line react-hooks/exhaustive-deps
  const shows = !!ready && !away.includes(ready.id) && landed && !hidden
  // It drops in once, the first time it arrives; coming back as you leave Home it simply fades up where it was.
  const dropped = useRef<string | null>(null)
  const first = !!ready && dropped.current !== ready.id
  useEffect(() => void (shows && ready && (dropped.current = ready.id)), [shows, ready?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!dock) return null
  // Its own width, not the dock's: read while the dock is still empty, that was nought and the ticket drew nothing.
  const width = 212
  // The room it takes opens and closes with it, so the sidebar above glides instead of jumping; the margin starts at
  // minus the dock's own top line and padding (9px), so the dock grows from nothing too.
  const room = { duration: 0.32 * quick, ease: EASE }
  return createPortal(
    <AnimatePresence initial={false}>
      {shows && (
        <motion.div key={ready.id} data-corner-card="digest" className="overflow-visible"
          initial={{ height: 0, marginTop: -9, opacity: 0 }} animate={{ height: 'auto', marginTop: 4, opacity: 1, transition: { ...room, opacity: { duration: 0.18 * quick, ease: [0.42, 0, 0.58, 1] as const } } }}
          exit={{ height: 0, marginTop: -9, opacity: 0, transition: { ...room, opacity: { duration: 0.14 * quick, ease: [0.42, 0, 0.58, 1] as const } } }}>
        <motion.div data-wrap-corner={ready.id} className="group/corner relative mx-auto mb-3"
          style={{ width }}
          initial={quick ? (first ? { y: 44, rotate: -7, scale: 0.94 } : { y: 6, scale: 0.98 }) : false} animate={{ y: 0, rotate: 0, scale: 1 }}
          exit={{ y: 8, scale: 0.97, transition: { duration: 0.2 * quick, ease: EASE } }}
          transition={first ? { duration: 0.35, ease: [0.42, 0, 0.58, 1] as const, delay: 0.08 * quick } : { duration: 0.26 * quick, ease: EASE }}>
          <button type="button" aria-label={`Open ${ready.title}`} onClick={(event) => openReady(ready, event.currentTarget)} className="group/open block cursor-pointer text-left outline-none transition-transform duration-200 ease-(--mf-ease) focus-visible:scale-[1.04]">
            <span data-wrap-ticket-art className="block"><WrapTicket id={ready.id} title={ready.title} figure={ready.headline} width={width} /></span>
            {/* What it is, said under it at the sidebar's own size: on the ticket it is in 6-point print ("YOUR WEEK'S
                DIGEST, 21 GEMS AND 12 PAGES KEPT"), there for the look of a printed ticket, not to be read (13 Dec frames). */}
            <span data-wrap-corner-said className="mt-2 block px-0.5 text-control leading-snug">
              <span className="block font-medium text-foreground group-hover/open:underline group-hover/open:decoration-foreground/30 group-hover/open:underline-offset-4">{ready.title} is out</span>
              <span className="block text-(--mf-muted-strong)">{ready.headline}</span>
            </span>
          </button>
          <Tip label="Off this corner; Home keeps it">
            <button type="button" aria-label="Not now" data-wrap-away onClick={() => (chime('fold'), setAway([...awayNow(), ready.id]))}
              className="absolute -top-2 -right-2 grid size-6 shrink-0 cursor-pointer place-items-center rounded-full border bg-popover text-muted-foreground opacity-0 shadow-sm transition-[opacity,color] group-hover/corner:opacity-100 hover:text-foreground focus-visible:opacity-100">
              <X aria-hidden className="size-3" />
            </button>
          </Tip>
        </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    dock
  )
}

/** The opened digests among what you opened lately, drawn as their tiles are (home-view.tsx Tile), until their window closes. */
export function WrapTiles(): React.JSX.Element {
  return <>{useWrapsOut().filter((one) => one.seen).map((ready) => (
    <button key={ready.id} type="button" data-nav data-wrap-tile={ready.id} onClick={(event) => openReady(ready, event.currentTarget)}
      className="flex h-12 w-full min-w-0 cursor-pointer items-center gap-3 overflow-hidden rounded-md bg-foreground/[0.05] pr-10 pl-[calc(var(--list-ink)-var(--list-edge))] text-left outline-none transition-colors duration-150 hover:bg-foreground/[0.09] focus-visible:bg-foreground/[0.09] focus-visible:ring-2 focus-visible:ring-ring/50">
      {/* Its own ticket, as a week's, a month's or a year's (the 18 Dec board), never the stamp all three share. */}
      <span className="relative grid h-9 w-11 shrink-0 place-items-center"><TicketChip period={ready.period} from={spanOf(ready.id).from} /></span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-control font-medium text-foreground">{keptAs(ready)}</span>
        {closes(ready) && <span className="block truncate text-meta text-muted-foreground">{closes(ready)}</span>}
      </span>
    </button>
  ))}</>
}
/** An opened digest said as kept, by its own name (the 18 Dec board, "Week 51 is kept"): "Week 51", "December", "2026". */
const keptAs = (ready: Ready): string => {
  const { from } = spanOf(ready.id)
  return `${ready.period === 'week' ? `Week ${issueOf('week', from)}` : ready.period === 'month' ? dayjs(from).format('MMMM') : dayjs(from).format('YYYY')} is kept`
}
/** What comes next, from a week's or a month's kept digest: how many days the span round it has left, today counted. */
const closes = (ready: Ready): string | null => {
  if (ready.period === 'year') return null
  const end = ready.period === 'week' ? dayjs().endOf('month') : dayjs().endOf('year')
  const left = end.startOf('day').diff(dayjs().startOf('day'), 'day')
  const name = ready.period === 'week' ? end.format('MMMM') : end.format('YYYY')
  return left > 0 ? `${name} closes in ${plural(left, 'day')}` : `${name} closes today`
}

/** An element's box in the window, for openWrap to grow out of. */
const boxOf = (one: Element | null): WrapFrom | undefined => {
  const r = one?.getBoundingClientRect()
  return r ? { x: r.left, y: r.top, w: r.width, h: r.height } : undefined
}

/** The Settings row's own words, so they read the same as the offer. */
export const WRAP_SETTING: { title: string; note: string; more: string } = {
  title: 'Your digest, on Home',
  note: 'A week’s digest arrives on Home on its Sunday, a month’s on its last two days, the year’s from 20 December, and stays until you open it. A week’s carries its figures.',
  more: `The lines you kept, copied out with who said them; a thought of yours beside the passage that sparked it; what you read from; an index of your themes and the words you used most; your pictures; the journal’s first and last lines; the days you wrote and the hour ideas came; what went well, focus, and planned against did; then the month in figures. ${num(MOST)} pages at most. Stats opens the year’s the same way. When one is out, a notification says so, even with ${APP_NAME} in the background; never in quiet hours. Nothing leaves this Mac.`
}
