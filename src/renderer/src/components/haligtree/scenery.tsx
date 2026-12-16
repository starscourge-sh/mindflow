import { MORNING_FROM } from '../../../../main/day-parts'
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { sunMoods } from '@/lib/sun'
import { useReading, useSeen } from '@/lib/reads-in'
import { useLeaving } from './page-swap'
import { decoded, warm, WAIT } from '@/lib/decoded'
import { contrast } from '@/lib/on-accent'
import { FilmGrain } from './film-grain'
import { SceneBlur } from './scene-blur'
import { AnimatePresence, motion } from 'motion/react'
import { useLive, haligtree, type Mood, type Scene, type Settings } from '@/lib/haligtree'
import { dayOf } from '@/lib/notes'
import { pickFiles } from '@/lib/pick-files'
import { facesFit, framedAt } from '@/lib/picture-for'
import { dayjs } from '../../../../main/dates'
import { chime } from '@/lib/sound'
import { ImageIcon, RotateCcw, Shuffle } from 'lucide-react'
import { Island, POP_ISLANDS, Tip, toast } from './ui'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { MenuGlyph } from '@/components/ui/menu-icon'

/**
 * Scenery: a picture from your own folders at the moments that are rest, not
 * work: an empty inbox, a finished review, the top of today's page, a recap,
 * reading. Sites of grace, not wallpaper: nowhere else. The main process makes
 * the smaller copies and says what mood each one is (src/main/scenery.ts);
 * this picks one for the place and the hour, and dims it so words stay
 * readable over it.
 */

export type Place = 'rest' | 'recap' | 'today' | 'focus'

/** About how wide each place's box is, over its height: the Day, Week and Month banners are a strip, Focus a window. */
const ASPECT: Record<Place, number> = { today: 4, rest: 2.5, recap: 2.5, focus: 1.6 }

const SWITCH: Record<Place, keyof Settings> = { rest: 'sceneryRest', recap: 'sceneryRecap', today: 'sceneryToday', focus: 'sceneryFocus' }

/** The hour's moods: golden by day, dusk in the evening, night (or candlelight) after. */
function moodsNow(hour = new Date().getHours()): Mood[] {
  // By your sun where it is known (lib/sun.ts), else by the clock.
  const sun = sunMoods()
  if (sun) return sun
  if (hour >= MORNING_FROM && hour < 17) return ['day']
  if (hour >= 17 && hour < 21) return ['dusk']
  return ['night', 'interior']
}

/** A number from words, the same every time, so a seed always picks the same scene. */
const hash = (text: string): number => {
  let n = 2166136261
  for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619)
  return n >>> 0
}

/**
 * The scene for a seed: one of the right mood and shape if there is one,
 * else the right shape, else any. Wide places never get a tall picture: a
 * portrait cut to a strip is a picture of someone's chin.
 */
/** Below this a painting reads as black under a page's words (the measure scenery.ts calls a night picture). */
const NEAR_BLACK = 0.13

/** `dry`: only says which it would be, keeping nothing (a guess made ahead, for a day not yet here or a shuffle not yet asked for). */
function choose(scenes: Scene[], seed: string, moods: Mood[] | null, wide: boolean, dry = false): Scene | null {
  // A Day, Week, Month or Year banner is never near black (Moonlit Night on the Dnieper): it read as a dark slab, not a painting.
  const bright = /^(day|week|month|year):/.test(seed) ? scenes.filter((one) => one.light >= NEAR_BLACK) : scenes
  // Nor one whose faces a strip would cut through (its framing, lib/picture-for.ts).
  const shaped = wide ? bright.filter((one) => one.width >= one.height * 1.2 && facesFit(one, 3)) : bright
  const tiers = [shaped.filter((one) => !moods || moods.includes(one.mood)), shaped, bright.length ? bright : scenes]
  const pool = tiers.find((one) => one.length) ?? []
  const key = `${seed}:${moods?.join() ?? ''}:${wide}`
  // Kept once shown: the list grows and reorders as the folders are read again,
  // and a page whose picture changed under you a moment after it opened looked
  // like a carousel. It stays until the seed changes (a new day, a reshuffle).
  const kept = scenes.find((one) => one.url === (picked.get(key) ?? restTaken()[key]))
  if (kept) return (dry || picked.set(key, kept.url), kept)
  // A rest moment's picture, and a day's, week's or month's banner, is one no other of them shows, while there are
  // enough to go round: by chance, two empty pages, or the Week's and Month's pages, showed the same one.
  const taken = /^(rest|day|week|month|year):/.test(seed) ? new Set([...Object.values(restTaken()), ...picked.values()]) : new Set<string>()
  // The hour's mood first; once its pictures are all in use, one of another mood before a repeat.
  const free = tiers.map((tier) => tier.filter((one) => !taken.has(one.url))).find((one) => one.length) ?? []
  // A day's, week's or month's banner takes the next picture in a fixed shuffled order, one step a day (or week, or
  // month), so none comes back until every other one has had its turn. Scored afresh each day, as before, the same
  // painting came back two days out of three (with 11 pictures, the Wanderer on the 28th and the 30th).
  const dated = /^(day|week|month):(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(seed)
  const from = free.length ? free : pool
  let best: Scene | null = null
  if (dated && from.length) {
    const [, unit, y, m, d] = dated
    const days = Math.floor(Date.UTC(Number(y), Number(m) - 1, Number(d ?? 1)) / 86_400_000)
    const turn = unit === 'day' ? days : unit === 'week' ? Math.floor(days / 7) + 3 : Number(y) * 12 + Number(m) + 7
    // The order is the whole pool's, so a picture taken by another banner is passed over, never reshuffled around.
    const order = [...pool].sort((a, b) => hash(`order:${a.id}`) - hash(`order:${b.id}`))
    for (let step = 0; step < order.length && !best; step++) {
      const one = order[(turn + step) % order.length]
      if (from.includes(one)) best = one
    }
  }
  // Anything else: each picture scored on its own against the seed, so where it sits in the list does not matter.
  best ??= from.reduce<Scene | null>((top, one) => (!top || hash(`${seed}:${one.id}`) > hash(`${seed}:${top.id}`) ? one : top), null)
  if (best && !dry) {
    picked.set(key, best.url)
    if (seed.startsWith('rest:')) keepRest(key, best.url)
  }
  return best
}

/** Today's rest pictures, place by place, kept for the day so each place keeps its own across windows and reloads. */
const REST_KEY = 'scenery-rest'
function restTaken(): Record<string, string> {
  try {
    const saved = JSON.parse(localStorage.getItem(REST_KEY) ?? 'null') as { day: string; by: Record<string, string> } | null
    return saved?.day === dayOf() ? saved.by : {}
  } catch {
    return {}
  }
}
function keepRest(key: string, url: string): void {
  try {
    localStorage.setItem(REST_KEY, JSON.stringify({ day: dayOf(), by: { ...restTaken(), [key]: url } }))
  } catch {
    // Not kept: the next window picks again, a repeat at worst.
  }
}
/** The picture each place has shown, for as long as this window is open. */
const picked = new Map<string, string>()

/** The settings and the scenes in your folders, while Scenery is on. */
const NOT_YET = { scenes: [] as Scene[], scanning: false, key: '' }
function useScenery(): { settings: Settings | null; scenes: Scene[]; loading: boolean; scanning: boolean } {
  const settings = useLive(haligtree.settings, null as Settings | null)
  // Off is asked too, with no folders, so the main process stops copying them; only not yet known is not.
  const folders = settings ? (settings.scenery ? settings.sceneryFolders : []) : null
  const key = JSON.stringify(folders)
  // Each answer carries the folders it is for: one kept from before the settings were read (no folders) is not
  // this one's, and counting it as read drew the words plain, then moved them down under the scene once it came.
  const found = useLive(
    () => (folders ? haligtree.scenery(folders) : Promise.resolve({ scenes: [] as Scene[], scanning: false })).then((one) => ({ ...one, key })),
    NOT_YET,
    [key],
    undefined,
    // Kept by name: a page opened again starts on the last answer for these folders, read afresh after it is drawn.
    // Asked anew by each banner, the Week's page from the day stood unseen for the trip to the main process, behind
    // the Day page's own reads (the week walk, 16 Dec).
    'scenery'
  )
  // `loading`: not answered for these folders yet, which a page waits for. `scanning`: still looking
  // through them with nothing found yet, which is not "no pictures": the scene's room is kept, unwaited.
  return { settings, scenes: folders?.length && found.key === key ? found.scenes : [], loading: !!folders?.length && found.key !== key, scanning: !!folders?.length && found.key === key && found.scanning && !found.scenes.length }
}

/** sRGB colour of any CSS colour, through a canvas, which understands them all. */
const rgb = (color: string): [number, number, number] => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.fillStyle = color
  context.fillRect(0, 0, 1, 1)
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data
  return [r, g, b]
}

/**
 * How far a scene must be dimmed toward the page colour for the theme's
 * words, plain and muted, to read at 4.5 to 1 over it whatever the picture
 * is: worked out against a pure white and a pure black picture, the worst
 * either could be, aiming a little higher for the buttons that tint it too.
 * Worked out again when the theme changes, never as it draws: reading the page's colours forces the browser to work
 * out every style on the page first, and a Journal day of 5,000 notes spent 7 seconds there on each draw (qa/day-scale.mjs).
 * `light`: whether the page colour is a light one.
 */
// Worked out once per look and aim for the whole window: each picture that mounted asked the page's colours afresh as
// it was first drawn, and the Week's page from the day did so in the frame it was being built, the browser working
// out every style in the window, both pages' (the 15 Dec profile: 39 ms in getPropertyValue on one switch).
const floors = new Map<string, { floor: number; light: boolean }>()
// The look: the root's classes, inline style and solidity, and a theme of your own's colours (lib/theme.ts paintCustom).
const lookNow = (): string => { const root = document.documentElement; return `${root.className}|${root.getAttribute('style') ?? ''}|${root.getAttribute('data-solid') ?? ''}|${document.getElementById('mf-custom-themes')?.textContent ?? ''}` }
function useReadable(target = 4.8): { floor: number; light: boolean } {
  const work = (): { floor: number; light: boolean } => {
    const look = `${lookNow()}|${target}`
    const known = floors.get(look)
    if (known) return known
    const found = measure()
    if (floors.size > 40) floors.clear()
    floors.set(look, found)
    return found
  }
  const measure = (): { floor: number; light: boolean } => {
    const style = getComputedStyle(document.documentElement)
    const page = rgb(style.getPropertyValue('--background'))
    const light = (page[0] * 299 + page[1] * 587 + page[2] * 114) / 1000 > 140
    const inks = [rgb(style.getPropertyValue('--foreground')), rgb(style.getPropertyValue('--muted-foreground'))]
    for (let dim = 0.5; dim < 1; dim += 0.01) {
      const worst = [0, 255].map((v) => page.map((c) => dim * c + (1 - dim) * v))
      if (worst.every((under) => inks.every((ink) => contrast(ink, under) >= target))) return { floor: Math.round(dim * 100) / 100, light }
    }
    return { floor: 1, light }
  }
  const [floor, setFloor] = useState(work)
  // The same answer keeps the same object, so nothing draws again for it.
  const again = (): void => setFloor((was) => { const now = work(); return now.floor === was.floor && now.light === was.light ? was : now })
  useEffect(again, [target]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const watch = new MutationObserver(again)
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-solid'] })
    return () => watch.disconnect()
  }, [])
  return floor
}

/** The page colour at a strength, for a gradient stop. */
const veil = (strength: number): string => `color-mix(in srgb, var(--background) ${Math.round(Math.min(1, strength) * 100)}%, transparent)`

/**
 * One scene, filling the box it is put in (which must be positioned). When
 * the scene changes, the new one is decoded first and then fades in over the
 * old, with Motion on; with it off, it simply changes. Only the scene on show
 * is kept: the old one goes once the new one is in.
 *
 * `text` says where words sit over it ('below', 'left', 'middle', 'all'): there the
 * dimming rises to what the theme needs for 4.5 to 1; elsewhere it is your
 * Dimness. `fade` lets the picture melt away at the bottom into whatever is
 * behind, the frosted desktop included.
 */
export function Scenery({ place, seed, mood, text = 'none', fade = false, wide = true, soft = false, className = '', rounded = '' }: {
  place: Place
  seed: string
  /** The moods that fit, over the hour's. */
  mood?: Mood[]
  text?: 'none' | 'below' | 'left' | 'middle' | 'all'
  fade?: boolean
  wide?: boolean
  /** Nothing written over it: only a touch of the Dimness, so the painting shows. */
  soft?: boolean
  className?: string
  rounded?: string
}): React.JSX.Element | null {
  const { settings, scenes, scanning } = useScenery()
  // Where words sit over the picture itself (focus, reading), a busy painting
  // still fights them at an average contrast that passes: aim higher there,
  // and soften the picture so no sharp bright edge sits behind a letter.
  const covered = text === 'all' || text === 'middle' || text === 'left'
  // Under words everywhere (Focus) the higher aim is never met by the theme's muted ink, so the veil went solid and
  // Focus showed a plain page whatever the painting: there the softened picture is held to the usual aim instead.
  const { floor, light: lightPage } = useReadable(covered && text !== 'all' ? 7 : 4.8)
  const on = !!settings?.scenery && settings[SWITCH[place]] !== false
  const moods = mood ?? (settings?.sceneryTime ? moodsNow() : null)
  // A page's own cover (Change cover…), where its page has one; else the one picked for it.
  const own = place === 'today' ? ownScene(settings, scenes, seed) : null
  const scene = on ? (own ?? choose(scenes, `${seed}:${settings?.sceneryShuffle ?? 0}`, moods, wide)) : null
  // Behind Focus the page steps aside for the painting: while one is there the root says so, and the page's own card
  // turns clear (main.css). Without it the card covered the painting whole, and Focus looked like a plain page.
  const behindFocus = place === 'focus' && !!scene
  useEffect(() => {
    if (!behindFocus) return
    document.documentElement.setAttribute('data-focus-scene', '')
    return () => document.documentElement.removeAttribute('data-focus-scene')
  }, [behindFocus])
  // How far down the picture shows, as Notion's Reposition: being dragged now, or kept for the page.
  const y = useMovingY(place === 'today' ? seed : null) ?? (place === 'today' ? settings?.pageCovers?.[seed]?.y : undefined)
  // A picture decoded once this session shows at once after that: coming back
  // to a page put up its plain colour first while the same file decoded again.
  const [shown, setShown] = useState<Scene | null>(() => (scene && decoded.has(scene.url) ? scene : null))
  // Whether the picture on show came in with a fade: only a change of scene
  // on a page already up, or one that missed the wait below. A window just
  // opened (a book switch starts a new one, its cache empty) drew the plain
  // colour, then the blurred copy, then the picture over it: a flash.
  const [fades, setFades] = useState(false)
  // Waited for past the budget: only then the stand-in (the blurred copy) and the fade.
  const [late, setLate] = useState(false)
  // The painting whose fade in is over: its stand-in under it can go.
  const [whole, setWhole] = useState<string | null>(null)
  if (scene) void warm(scene.url)
  // The page it is on holds its first paint for the picture, a moment at most,
  // so the first frame is already the painting. One that comes into a page already up fades in.
  useReading(!!scene && !shown && !late)
  const seen = useSeen()
  useEffect(() => {
    if (!scene || scene.url === shown?.url) return
    if (decoded.has(scene.url)) return void (setFades(!!settings?.motion && !!shown), setShown(scene))
    // Decoded off the page's thread before it is shown, so the fade never stutters.
    let gone = false
    let waited = false
    const budget = setTimeout(() => ((waited = true), setLate(true)), WAIT)
    void warm(scene.url).then((ok) => {
      clearTimeout(budget)
      if (gone) return
      setFades(!!settings?.motion && (waited || !!shown || seen))
      setShown(ok ? scene : null)
      setLate(!ok)
    })
    return () => void ((gone = true), clearTimeout(budget))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene?.url])
  // The day's painting remembered for the next start, so even a first look through a folder never shows a bare box.
  useEffect(() => void (place === 'today' && scene?.blur && remember(scene.blur)), [place, scene?.blur])
  // A picture of your own: its colours worked out once it is drawn, for every later opening.
  useEffect(() => void (shown && !shown.blur && shown.id.startsWith('own:') && learnBlur(shown.url)), [shown])
  // The folders still being looked through with nothing found yet: the last painting's colours, or a quiet paper wash.
  if (on && !scene && scanning) return <SceneWash className={className} rounded={rounded} />
  if (!on || !scene) return null
  const dim = Math.min(0.95, Math.max(0, settings?.sceneryDim ?? 0.5)) * (soft ? 0.35 : 1)
  const strong = Math.max(dim, floor)
  const over = {
    none: veil(dim),
    below: `linear-gradient(to bottom, ${veil(dim)} 0%, ${veil(dim)} 22%, ${veil(strong)} 52%, ${veil(strong)} 100%)`,
    // The words on the left, and the controls along the top.
    left: `linear-gradient(to bottom, ${veil(strong)} 0, ${veil(strong)} 3.5rem, transparent 6rem), linear-gradient(to right, ${veil(strong)} 0%, ${veil(strong)} 55%, ${veil(dim)} 100%)`,
    all: veil(strong),
    middle: `linear-gradient(to right, ${veil(dim)} 0, ${veil(dim)} calc(50% - 34rem), ${veil(strong)} calc(50% - 22rem), ${veil(strong)} calc(50% + 22rem), ${veil(dim)} calc(50% + 34rem), ${veil(dim)} 100%)`
  }[text]
  const melt = fade ? 'linear-gradient(to bottom, black 0%, black 40%, transparent 96%)' : undefined
  // Where the picture sits in its box: the painting and its stand-in cropped alike.
  // Unmoved, centred on what Vision found (lib/picture-for.ts): its faces whole, else what the eye goes to first.
  const at = (one: Scene): string => (y !== undefined ? `center ${y}%` : (framedAt(one, ASPECT[place]) ?? (one.height > one.width ? 'center 30%' : 'center 42%')))
  // The painting's own colours stand in for it until it is decoded (the owner, 25 Nov: a bare cream box under the
  // Report's title). Decoded this session already, it is drawn straight away and the stand-in is never seen. A blur of
  // the painting itself reads as the painting coming into focus, never as a different picture or a broken one.
  const ready = !!shown || !!scene.blur
  return (
    <div aria-hidden data-scene={place} data-shown={ready ? '' : undefined} data-painted={shown ? '' : undefined} data-fades={fades ? '' : undefined} className={`pointer-events-none overflow-hidden ${rounded} ${className}`} style={{ maskImage: melt }}>
      {/* The painting breathes: a slow pan and zoom, and now and then a wash of
          light (or a cloud's shadow) across it. Transform only, on the
          compositor; still while away, while you type, and under reduced motion (main.css). */}
      <div data-drift className="mf-drift absolute inset-0">
      {/* Under the painting, only while it is on its way or fading in over it: gone once it stands whole. */}
      {scene.blur && whole !== scene.url && !(shown?.url === scene.url && !fades) && <SceneBlur key={scene.url} blur={scene.blur} className={rounded} style={{ objectPosition: at(scene), ...(covered ? { filter: `blur(24px) brightness(${lightPage ? 1.15 : 0.7}) saturate(0.85)` } : {}) }} />}
      <AnimatePresence initial={false}>
        {shown && (
          <motion.img
            key={shown.url}
            src={shown.url}
            alt=""
            decoding="async"
            draggable={false}
            initial={fades ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: settings?.motion ? 0.9 : 0, ease: 'easeInOut' }}
            onAnimationComplete={() => setWhole(shown.url)}
            className={`absolute inset-0 size-full object-cover ${rounded}`}
            // Most of these are landscapes with the sky above and the subject
            // a little over the middle; a tall portrait's face sits higher.
            style={{
              objectPosition: at(shown),
              imageRendering: shown.pixel ? 'pixelated' : undefined,
              // Blurred, and pulled toward the page: darker under a dark theme,
              // lighter under a light one. Scaled a touch so the blur's soft
              // edge stays outside the frame instead of greying its border.
              ...(covered ? { filter: `blur(14px) brightness(${lightPage ? 1.15 : 0.7}) saturate(0.85)`, transform: 'scale(1.06)' } : {})
            }}
          />
        )}
      </AnimatePresence>
      </div>
      {/* Film grain over the painting, under the veil and every word. */}
      {ready && settings?.sceneryGrain !== false && <FilmGrain />}
      {/* The veil for the words, with the painting or its colours only: alone on the empty box it was a dark gradient, the flash. */}
      {ready && <div className="absolute inset-0" style={{ background: over }} />}
    </div>
  )
}

/** The colours of the last day's painting shown, kept between starts (`SceneWash`). */
const LAST_BLUR = 'scenery-last-blur'
const remember = (blur: string): void => {
  try {
    if (localStorage.getItem(LAST_BLUR) !== blur) localStorage.setItem(LAST_BLUR, blur)
  } catch {
    // Not kept: the next first look shows the paper wash instead.
  }
}

/**
 * Where a painting is coming but none is known yet (a folder looked through for the first time, the book's paintings
 * being copied): the colours of the last painting a banner showed, softened, so the box is never bare once any painting
 * has ever been seen; on a very first start, a quiet wash of the page's own paper. Never grey bars, never the orb: the
 * painting itself fades in over it when it is found.
 */
export function SceneWash({ className = '', rounded = '' }: { className?: string; rounded?: string }): React.JSX.Element {
  const [last] = useState(() => {
    try {
      return localStorage.getItem(LAST_BLUR)
    } catch {
      return null
    }
  })
  return (
    <div aria-hidden data-scene="wash" data-shown={last ? '' : undefined} className={`pointer-events-none overflow-hidden ${rounded} ${className}`}
      style={last ? undefined : { background: 'linear-gradient(170deg, color-mix(in oklab, var(--foreground) 4%, var(--background)) 0%, color-mix(in oklab, var(--foreground) 9%, var(--background)) 100%)' }}>
      {last && <SceneBlur blur={last} className={rounded} />}
    </div>
  )
}

/**
 * The rest moments on show in this window, so only one of them gets a scene:
 * two pictures stacked in one panel is wallpaper, not a pause. A full one
 * goes ahead of a one-line strip.
 *
 * A rest on the page being left (page-swap.tsx) keeps what it had until that page is gone, and counts for nothing
 * against the rests on the page to come: the next page's rest took the scene the moment Gems began to read in, so for
 * that moment Questions, still up under the new tab, lost its picture and its rows jumped up, then Gems came in with
 * its own and they jumped down (26 Nov).
 */
const resting: symbol[] = []
const leaving = new Set<symbol>()
/** What each rest last showed: kept as it is while its page is being left. */
const had = new Map<symbol, boolean>()
const told = new Set<() => void>()
function useFirst(wanted: boolean, ahead: boolean): boolean {
  const [me] = useState(() => Symbol('rest'))
  const going = useLeaving()
  const [, redraw] = useState(0)
  // Said before the first paint, so a rest drawn plain for a frame never then grows its scene above the words.
  useLayoutEffect(() => {
    if (!wanted) return
    if (ahead) resting.unshift(me)
    else resting.push(me)
    const tell = (): void => redraw((n) => n + 1)
    told.add(tell)
    told.forEach((one) => one())
    return () => {
      resting.splice(resting.indexOf(me), 1)
      leaving.delete(me)
      had.delete(me)
      told.delete(tell)
      told.forEach((one) => one())
    }
  }, [wanted, ahead, me])
  // Marked before the page to come counts its own (its layout effects run after this one's, in the same commit).
  useLayoutEffect(() => {
    if (!going) return
    leaving.add(me)
    told.forEach((one) => one())
    return () => void leaving.delete(me)
  }, [going, me])
  if (going) return had.get(me) ?? false
  const staying = resting.filter((one) => one === me || !leaving.has(one))
  // Before it has been counted: first if no other rest is on show.
  const first = staying.includes(me) ? staying[0] === me : wanted && (!staying.length || ahead)
  had.set(me, first)
  return first
}

/**
 * A rest moment: the empty state it wraps, with a wide scene above it melting
 * down into the page, the sentence over the quiet end of it. With Scenery
 * off, or no pictures yet, just the empty state.
 */
export function Rest({ seed, children, compact = false, strip = false, off = false, className }: {
  seed: string
  children: ReactNode
  /** Laid out as a column with these classes (an example that fills its page), the scene over its top. */
  className?: string
  /** In the prompt's narrow panel. */
  compact?: boolean
  /** A one-line rest, like "Nothing rotting": a low band rather than a scene. */
  strip?: boolean
  /** Not a rest moment this time (the same empty state, another list). */
  off?: boolean
}): React.JSX.Element {
  const { settings, scenes, loading, scanning } = useScenery()
  // Its page waits for the settings and the pictures (lib/reads-in.tsx): drawn before, the words sat plain, then moved down under the scene.
  useReading(!off && (!settings || loading))
  const first = useFirst(!off && !!settings?.scenery && !!settings.sceneryRest, !strip)
  if (off || !first || !settings?.scenery || !settings.sceneryRest || (!scenes.length && !loading && !scanning)) return <>{children}</>
  const [height, room] = strip ? ['h-24', 'pt-14'] : compact ? ['h-60', 'pt-20'] : ['h-[min(34rem,72vh)]', 'pt-[min(9rem,16vh)]']
  // The pictures still on their way: their room kept, so the words never jump down when the scene fades in.
  const outer = `relative isolate ${compact || strip ? 'mx-1 mt-1' : 'mx-5 mt-8'}${className ? ` flex min-w-0 flex-col ${className}` : ''}`
  const inner = `relative ${room}${className ? ' flex min-h-0 min-w-0 flex-1 flex-col' : ''}`
  if (!scenes.length) return <div className={outer}><div className={inner}>{children}</div></div>
  return (
    <div className={outer}>
      <Scenery place="rest" seed={`rest:${seed}:${dayOf()}`} text="below" fade rounded="rounded-xl" className={`absolute inset-x-0 top-0 ${height}`} />
      <div className={inner}>{children}</div>
    </div>
  )
}

/** Words fit to print: not a camera's counter, a hash or a random upload name. */
const readable = (raw?: string): string | null => {
  const words = raw?.replace(/_+/g, ' ').replace(/\S+\.(com|net|org|io|co)\b|\(\d+\)|\bwallpapers?\b/gi, ' ').trim().replace(/^[\d\s._-]+(?=\D)/, '').replace(/(?<=\w)-(?=\w)/g, ' ').replace(/\s+/g, ' ').trim()
  if (!words || /^(img|dsc|dscn|pxl|photo|image|screenshot|screen shot)\b/i.test(words)) return null
  return words.split(' ').some((word) => /^[A-Z]?[a-z]{2,}[,.]?$/.test(word)) ? words : null
}
/** The landscapes Haligtree ships, named as a museum label does: the painting, the painter, the year (left off where it is not sure). */
const PAINTINGS: Record<string, string> = {
  'lake-tahoe': 'Lake Tahoe in Winter, Albert Bierstadt',
  'landers-peak': "Lander's Peak, Albert Bierstadt, 1863",
  'mont-blanc': 'Mont Blanc, Albert Bierstadt',
  wanderer: 'Wanderer above the Sea of Fog, Caspar David Friedrich, c. 1818',
  bernina: 'Bernina, Switzerland, Albert Bierstadt',
  'evening-prairie': 'Evening on the Prairie, Albert Bierstadt',
  jungfrau: 'The Jungfrau, Albert Bierstadt',
  'harbor-entrance': 'Entrance to the Harbor, Eugène Boudin',
  'grand-manan': 'Morning at Grand Manan, Alfred Thompson Bricher, 1878',
  'lake-lucerne': 'Lake Lucerne, Albert Bierstadt, 1858',
  'penobscot-bay': 'Lumber Schooners at Evening on Penobscot Bay, Fitz Henry Lane, 1860',
  'sierra-nevada': 'Among the Sierra Nevada, California, Albert Bierstadt, 1868',
  'the-oxbow': 'The Oxbow, Thomas Cole, 1836',
  'twilight-wilderness': 'Twilight in the Wilderness, Frederic Edwin Church, 1860',
  'fighting-temeraire': 'The Fighting Temeraire, J. M. W. Turner, 1839',
  'pine-forest': 'Morning in a Pine Forest, Ivan Shishkin, 1889',
  'ninth-wave': 'The Ninth Wave, Ivan Aivazovsky, 1850',
  'hay-wain': 'The Hay Wain, John Constable, 1821',
  'yellowstone': 'The Grand Canyon of the Yellowstone, Thomas Moran, 1872',
  'heart-of-the-andes': 'The Heart of the Andes, Frederic Edwin Church, 1859',
  'storm-rocky-mountains': "A Storm in the Rocky Mountains, Mt. Rosalie, Albert Bierstadt, 1866",
  'yosemite-valley': "Looking Down Yosemite Valley, California, Albert Bierstadt, 1865",
  'cotopaxi': "Cotopaxi, Frederic Edwin Church, 1862",
  'the-icebergs': "The Icebergs, Frederic Edwin Church, 1861",
  'savage-state': "The Course of Empire: The Savage State, Thomas Cole, 1834",
  'schroon-mountain': "View of Schroon Mountain, Essex County, New York, After a Storm, Thomas Cole, 1838",
  'green-river-cliffs': "Green River Cliffs, Wyoming, Thomas Moran, 1881",
  'moonrise-over-the-sea': "Moonrise over the Sea, Caspar David Friedrich, 1822",
  'riesengebirge': "Morning in the Riesengebirge, Caspar David Friedrich, 1810",
  'rain-steam-speed': "Rain, Steam and Speed, J. M. W. Turner, 1844",
  'dido-building-carthage': "Dido building Carthage, J. M. W. Turner, 1815",
  'salisbury-cathedral': "Salisbury Cathedral from the Meadows (sketch), John Constable, c. 1829",
  'wivenhoe-park': "Wivenhoe Park, Essex, John Constable, 1816",
  'rye': "Rye, Ivan Shishkin, 1878",
  'dnieper-moonlight': "Moonlit Night on the Dnieper, Arkhip Kuindzhi, 1880",
  'lake-george': "Lake George, John Frederick Kensett, 1869",
  'approaching-thunder-storm': "Approaching Thunder Storm, Martin Johnson Heade, 1859",
  'the-magpie': "The Magpie, Claude Monet, 1869",
  'wheatfield-with-crows': "Wheatfield with Crows, Vincent van Gogh, 1890",
  'avenue-at-middelharnis': "The Avenue at Middelharnis, Meindert Hobbema, 1689",
  'pastoral-state': "The Course of Empire: The Arcadian or Pastoral State, Thomas Cole, 1834",
  'niagara': "Niagara, Frederic Edwin Church, 1857",
  'above-eternal-peace': "Above Eternal Peace, Isaac Levitan, 1894",
  'golden-autumn': "Golden Autumn, Slobodka, Isaac Levitan, 1889",
  'ship-grove': "Ship Grove, Ivan Shishkin, 1898",
  'sea-of-ice': "The Sea of Ice, Caspar David Friedrich, c. 1824",
  'norham-castle': "Norham Castle, Sunrise, J. M. W. Turner, c. 1845",
  'flood-at-port-marly': "Flood at Port-Marly, Alfred Sisley, 1876",
  'lackawanna-valley': "The Lackawanna Valley, George Inness, c. 1856",
  'autumn-on-the-hudson': "Autumn, On the Hudson River, Jasper Francis Cropsey, 1860",
  'dresden-by-moonlight': "View of Dresden by Moonlight, Johan Christian Dahl, 1839",
  'wheat-fields': "Wheat Fields, Jacob van Ruisdael, c. 1670",
  'progress': "Progress (The Advance of Civilization), Asher Brown Durand, 1853",
  'valley-of-the-yosemite': "Valley of the Yosemite, Albert Bierstadt, 1864",
  'impression-sunrise': "Impression, Sunrise, Claude Monet, 1872",
  'river-of-light': "The River of Light, Frederic Edwin Church, 1877",
  'morning-in-the-tropics': "Morning in the Tropics, Frederic Edwin Church, c. 1858",
}
/** A credit for the day's picture, the way a caption names a painting: its name, then where it hangs. */
const credit = (name?: string, folder?: string): string | null =>
  ((folder === 'Sandbox scenery' || folder === 'Scenery') && name && PAINTINGS[name]) || [readable(name), readable(folder)].filter(Boolean).join(', ') || null

/** A shipped painting's credit by its file name (“Moonlit Night on the Dnieper, Arkhip Kuindzhi, 1880”), for pages that hang one of their own. */
export const paintingCredit = (name: string): string | null => PAINTINGS[name] ?? null

/** The credit for a scene, or nothing when its name says nothing fit to print. */
export const sceneCredit = (scene?: Scene | null): string | null => (scene ? credit(scene.name, scene.folder) : null)

/** A picture's credit as a caption reads under a print: on the page in full, never in a system tooltip. */
/**
 * Beside a banner's credit: another picture, at once, with Undo. Every banner moves on together, as Settings' "Show
 * another" does. Not there while the page has a cover of its own: a shuffle moves the day's paintings on, never a cover
 * you chose, so it would do nothing you could see ("Back to the day's painting" under "Change cover" brings it back).
 * Drawn before "Change cover", so that button keeps its place at the edge as this one comes and goes.
 */
export function AnotherPicture({ page }: { page: string }): React.JSX.Element | null {
  const { settings } = useScenery()
  if (!settings?.scenery || settings.pageCovers?.[page]) return null
  const another = (): void => {
    const was = settings.sceneryShuffle ?? 0
    void haligtree.setSettings({ sceneryShuffle: was + 1 })
    chime('scene')
    toast('Another picture', () => void haligtree.setSettings({ sceneryShuffle: was }))
  }
  return (
    <Tip label="Another picture">
      <button type="button" data-another-picture onClick={another}
        className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
        <Shuffle className="size-3.5" />
      </button>
    </Tip>
  )
}

export function PictureCredit({ children, className = '' }: { children: ReactNode; className?: string }): React.JSX.Element {
  return <span data-picture-credit className={`min-w-0 text-meta leading-snug text-pretty text-muted-foreground italic ${className}`}>{children}</span>
}


/** The title over a picture: white, with a soft shadow to lift it off any painting. */
export const WHITE = 'text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.25),0_4px_28px_rgb(0_0_0/0.35)]'
/** The pool under a title over a painting, by how light the painting is (0 black, 1 white): full on a light painting,
 * a sixth of that on a night one, whose own dark already carries white words. */
export const pool = (light = 0.5): string => {
  const k = Math.min(1, Math.max(1 / 6, (light - 0.2) / 0.3))
  const a = (n: number): string => (n * k).toFixed(3)
  return `radial-gradient(ellipse 75% 70% at 50% 55%, rgb(0 0 0 / ${a(0.44)}), rgb(0 0 0 / ${a(0.16)}) 70%, rgb(0 0 0 / ${a(0.06)}))`
}

/**
 * A Journal page's banner, one a day (or a week's, a month's, a year's) and the same all that time. One hero for every
 * Journal page, the Day's (UI pass, 3 Dec): the whole painting in a card with its corners, the page's name set over it
 * in the heading face, white on a soft pool, its dates under the name, the credit under the card. The Week's and
 * Month's were a strip fading into the page with the name below it, a second design of the same thing beside the
 * Day's; the Day's won by the owner's board (the Dia "Tuesday Brief" masthead: a painting with the name on it, set as
 * an object, not a wash). With no picture to show (Scenery off) `fallback` stands in its place.
 */
export function DayBanner({ day, seed = `day:${day}`, title, line, named: titled = true, fallback = null, className = '' }: { day: string; /** A week's or a month's own, so it is not the same picture as its first day's. */ seed?: string
  /** The page's name, set over the painting. */ title?: string
  /** Its dates under the name, one calm line. */ line?: string
  /** The name is one you gave it; unnamed it stands in italic, as a placeholder does. */ named?: boolean
  /** In the picture's place when there is none to show. */ fallback?: React.ReactNode
  className?: string }): React.JSX.Element | null {
  const { settings, scenes, loading, scanning } = useScenery()
  // Its page waits for it: a banner arriving a beat late pushed the whole page down. Its folders still being looked
  // through, its room is kept, unwaited, and the painting comes in place.
  useReading(!settings || (!!settings.scenery && !!settings.sceneryToday && loading))
  // A day's page warms its week's and month's paintings too, once the page is quiet: the next step from a day is
  // often its week, and a week other than this one was decoded only as its page waited (the week walk, 15 Dec: the
  // Week's page held 270 ms for its painting after a day of last week).
  const near = seed.startsWith('day:') && settings?.scenery && settings.sceneryToday && scenes.length ? scenes : null
  useEffect(() => {
    if (!near || !settings) return
    const at = dayjs(day)
    const ahead = [`week:${dayOf(at.startOf('week').toDate())}`, `month:${at.format('YYYY-MM')}`]
      .map((page) => ownScene(settings, near, page) ?? choose(near, `${page}:${settings.sceneryShuffle ?? 0}`, ['day', 'dusk', 'night', 'interior'], true, true))
    const id = window.requestIdleCallback(() => void ahead.reduce<Promise<unknown>>((before, one) => before.then(() => (one ? warm(one.url) : undefined)), Promise.resolve()), { timeout: 3000 })
    return () => window.cancelIdleCallback(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near, day])
  if (!settings?.scenery || !settings.sceneryToday || (!scenes.length && !scanning)) return <>{fallback}</>
  // Named as the day's own picture is: the same scene the banner below picks.
  const scene = ownScene(settings, scenes, seed) ?? choose(scenes, `${seed}:${settings.sceneryShuffle ?? 0}`, ['day', 'dusk', 'night', 'interior'], true)
  const named = sceneCredit(scene)
  return (
    <figure className={`mb-5 ${className}`}>
    {/* The Day's height: a fifth of the window, so the page's own words are in the first screen. */}
    <div className="mf-over-host relative isolate h-[clamp(6rem,20vh,12rem)] overflow-hidden rounded-2xl">
      {/* Not the hour's mood: a day keeps one picture from morning to night. */}
      <Scenery place="today" seed={seed} mood={['day', 'dusk', 'night', 'interior']} className="absolute inset-0 -z-10" rounded="rounded-2xl" soft />
      {title && (
        <>
          {/* A soft dark pool behind the words, never a band, only once the painting is up (as the Day's). */}
          <div aria-hidden data-report-pool className="absolute inset-0 -z-10 transition-opacity duration-500 [[data-scene]:not([data-shown])~&]:opacity-0" style={{ backgroundImage: pool(scene?.light) }} />
          <h1 data-banner-title className={`flex size-full flex-col items-center justify-center px-6 text-center leading-[0.92] ${WHITE}`} style={{ fontFamily: 'var(--font-heading)' }}>
            <span className={`font-semibold tracking-[-0.02em] text-[clamp(1.5rem,6cqi,3rem)] text-balance ${titled ? '' : 'italic'}`}>{title}</span>
            {line && <span className="mt-2.5 font-sans text-[clamp(0.8125rem,1.8cqi,0.9375rem)] leading-normal font-normal tracking-[0.01em] tabular-nums">{line}</span>}
          </h1>
        </>
      )}
      <CoverDrag page={seed} rounded="rounded-2xl" />
      {/* Over the picture's corner, shown on hover, as a folder's cover has them (folder-view.tsx), the owner asking for one way (27 Nov). */}
      {named && <span className="mf-over absolute right-2 bottom-2 z-10 flex rounded-lg bg-popover p-0.5 shadow-sm"><AnotherPicture page={seed} /><CoverMenu page={seed} /></span>}
    </div>
    {/* The painting's name, under the card, always there (the owner, 6 Dec: "i liked the attributation under the banner"),
        coming in with the painting as the pool behind the words does: named over an empty dark banner while the picture
        was still on its way, it named nothing (R1, 13 Dec: "Bernina, Switzerland" under a blank Week banner). Its room is
        kept, so nothing moves as it comes. */}
    {named && <figcaption className="mt-1.5 flex items-center justify-end gap-1 transition-opacity duration-500 [figure:has([data-scene]:not([data-shown]))_&]:opacity-0"><PictureCredit className="text-right">{named}</PictureCredit></figcaption>}
    </figure>
  )
}

/** The day's scene itself, the same one its banner shows: for words that name it. */
/** The painting each day showed first, this session (see useDayScene). */
const dayPicks = new Map<string, string>()

export function useDayScene(day: string): Scene | null | undefined | 'coming' {
  const { settings, scenes, loading, scanning } = useScenery()
  const seen = useSeen()
  const on = !!settings?.scenery && !!settings.sceneryToday
  const seed = `day:${day}:${settings?.sceneryShuffle ?? 0}`
  // The day keeps the painting it first showed: the folders are read in while they are still being looked through,
  // and a pick made again from the longer list swapped the picture under the words a moment after the app opened.
  const kept = dayPicks.get(seed)
  const own = ownScene(settings, scenes, `day:${day}`)
  const picked = own ?? (settings && on && !loading && !scanning ? (scenes.find((one) => one.url === kept) ?? choose(scenes, seed, ['day', 'dusk', 'night', 'interior'], true)) : null)
  if (picked && !own) dayPicks.set(seed, picked.url)
  const scene = picked
  // Nor is a picture not yet decoded, for a moment: its page holds its first paint for it, so a window
  // just opened (a book switch) draws the painting in its first frame, not its stand-in.
  const [, redraw] = useState(0)
  const [late, setLate] = useState<string | null>(null)
  const url = scene?.url
  useEffect(() => {
    if (!url || decoded.has(url)) return
    let gone = false
    const budget = setTimeout(() => !gone && setLate(url), WAIT)
    void warm(url).then(() => !gone && redraw((n) => n + 1))
    return () => void ((gone = true), clearTimeout(budget))
  }, [url])
  // Not known yet (undefined) is not none (null): the page waits, so the words are not drawn plain and then moved under the picture.
  if (!settings || (on && loading)) return undefined
  if (!on) return null
  // Still looking through the folders with nothing found yet: a painting is coming, never waited for (a whole folder
  // the first time), its room kept. Found after the page is up, it comes in as soon as it is decoded.
  if (scanning) return 'coming'
  if (url && !decoded.has(url) && late !== url && !seen) return undefined
  return scene
}

/** Every mood: a day's, week's or month's banner keeps one painting from morning to night. */
const ALL_MOODS: Mood[] = ['day', 'dusk', 'night', 'interior']

/**
 * The paintings the Journal is about to show, decoded ahead while the window is idle: today's, this week's, this
 * month's and tomorrow's banners, and the one "Another picture" would bring. Picked as their banners pick them (today,
 * then the week, then the month, so each keeps clear of the others the same way whichever page opens first), and
 * decoded one at a time off the page's thread, so opening any of them draws the painting whole in its first frame.
 * Nothing is fetched from outside: they are the copies main already keeps on this Mac.
 */
function usePaintingsAhead(): void {
  const { settings, scenes } = useScenery()
  const on = !!settings?.scenery && !!settings.sceneryToday
  const shuffle = settings?.sceneryShuffle ?? 0
  const today = dayOf()
  // Asked again when the list, the shuffle or the day changes; never while there are no paintings to choose from.
  const list = scenes.map((one) => one.url).join()
  useEffect(() => {
    if (!on || !settings || !scenes.length) return
    let gone = false
    const idle = (run: () => void): (() => void) => {
      if ('requestIdleCallback' in window) {
        const id = window.requestIdleCallback(run, { timeout: 4000 })
        return () => window.cancelIdleCallback(id)
      }
      const id = setTimeout(run, 1500)
      return () => clearTimeout(id)
    }
    const stop = idle(() => {
      const now = dayjs()
      const pick = (seed: string, dry = false): Scene | null => ownScene(settings, scenes, seed) ?? choose(scenes, `${seed}:${shuffle}`, ALL_MOODS, true, dry)
      const week = dayOf(now.startOf('week').toDate())
      const ahead = [
        pick(`day:${today}`),
        pick(`week:${week}`),
        pick(`month:${now.format('YYYY-MM')}`),
        pick(`day:${dayOf(now.add(1, 'day').toDate())}`, true),
        // What "Another picture" brings today: the next shuffle's pick, guessed with today's banners still taken.
        settings.pageCovers?.[`day:${today}`] ? null : choose(scenes, `day:${today}:${shuffle + 1}`, ALL_MOODS, true, true)
      ]
      // One at a time, so a busy start never decodes five large paintings at once.
      void ahead.reduce<Promise<unknown>>((before, one) => before.then(() => (gone || !one ? undefined : warm(one.url))), Promise.resolve())
    })
    return () => void ((gone = true), stop())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, list, shuffle, today])
}

/**
 * Behind Focus (⇧⌘F): a scene filling the window, dimmed far enough that the
 * words over it read as well as on the plain page. Only while focus is on.
 */
export function FocusScenery(): React.JSX.Element | null {
  // Mounted for the window's whole life: the place the paintings are got ready from.
  usePaintingsAhead()
  const [on, setOn] = useState(() => document.documentElement.dataset.focus === 'on')
  useEffect(() => {
    const watch = new MutationObserver(() => setOn(document.documentElement.dataset.focus === 'on'))
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-focus'] })
    return () => watch.disconnect()
  }, [])
  if (!on) return null
  // Words can be anywhere in focus, so the whole window is dimmed for them.
  return <Scenery place="focus" seed={`focus:${dayOf()}`} text="all" className="fixed inset-0 -z-10" />
}

/**
 * A page's own cover, as Notion has it (the user, 25 Nov: "picking the specific image to show here and repositioning
 * ... being able to use specific own image"). The day's painting stays the default; "Change cover" picks another of the
 * paintings or a picture of your own, kept for that page alone (Settings `pageCovers`, by the page's seed), and
 * "Reposition" drags it up or down until "Save position". Your own picture is stored as a note's pictures are
 * (window.api.saveImage), so it travels with the book.
 */
function ownScene(settings: Settings | null | undefined, scenes: Scene[], page: string): Scene | null {
  const own = settings?.pageCovers?.[page]
  if (!own) return null
  if (own.painting) return scenes.find((one) => one.id === own.painting) ?? null
  if (own.url) return { id: `own:${own.url}`, url: own.url, small: own.url, mood: 'day', width: 0, height: 0, pixel: false, color: '#777777', light: 0.45, name: own.name ?? 'Your picture', blur: ownBlurs()[own.url] } as Scene
  return null
}

/**
 * Under a cover that is one of the paintings (a folder's): the painting's own colours, until the picture is drawn over
 * them. Nothing for a picture of your own, which has no stand-in yet.
 */
export function CoverBlur({ url, y, rounded = '' }: { url: string; y?: number; rounded?: string }): React.JSX.Element | null {
  const { scenes } = useScenery()
  const blur = scenes.find((one) => one.url === url)?.blur
  if (!blur) return null
  return <span aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${rounded}`}><SceneBlur blur={blur} style={{ objectPosition: `center ${y ?? 50}%` }} /></span>
}

/**
 * A picture of your own has no blur from main (it is not one of the copied paintings): worked out here the first time
 * it is drawn, from the decoded picture, and kept by its address (the last 40), so from then on its banner opens on its
 * own colours too.
 */
const OWN_BLURS = 'scenery-own-blurs'
function ownBlurs(): Record<string, string> {
  try {
    return (JSON.parse(localStorage.getItem(OWN_BLURS) ?? 'null') as Record<string, string> | null) ?? {}
  } catch {
    return {}
  }
}
async function learnBlur(url: string): Promise<void> {
  if (ownBlurs()[url]) return
  // Read as bytes, not through an <img>: a picture from the book's store is another origin to the page, and a canvas
  // it was drawn into could not be read back.
  const image = await fetch(url).then((one) => one.blob()).then((blob) => createImageBitmap(blob)).catch(() => null)
  if (!image?.width || !image.height) return
  const w = 12
  const h = Math.max(3, Math.min(12, Math.round((w * image.height) / image.width)))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, w, h)
  image.close()
  const { data } = context.getImageData(0, 0, w, h)
  let raw = ''
  for (let i = 0; i < data.length; i += 4) raw += String.fromCharCode(data[i], data[i + 1], data[i + 2])
  try {
    const kept = Object.entries({ ...ownBlurs(), [url]: `${w}x${h}:${btoa(raw)}` }).slice(-40)
    localStorage.setItem(OWN_BLURS, JSON.stringify(Object.fromEntries(kept)))
  } catch {
    // Not kept: it opens on the page's paper next time, as before.
  }
}

/**
 * The page whose cover is being moved, and where it is now (0 to 100): shared by the drag and the painting under it.
 * `saving`: “Save position” pressed, the picture held where it was put until the saved settings come back with it;
 * let go at once, it showed at its old place for a moment and then jumped to the new one.
 */
let moving: { page: string; y: number; saving?: boolean } | null = null
const movers = new Set<() => void>()
const setMoving = (next: typeof moving): void => ((moving = next), movers.forEach((tell) => tell()))
const onMoving = (tell: () => void): (() => void) => (movers.add(tell), () => void movers.delete(tell))
function useMoving(): typeof moving {
  return useSyncExternalStore(onMoving, () => moving)
}
function useMovingY(page: string | null): number | undefined {
  const now = useMoving()
  return page && now?.page === page ? now.y : undefined
}
/** How far down a cover shows (0 to 100), as "Reposition" left it or as it is being dragged now: for a cover drawn outside a banner (a folder's). */
export function useCoverY(page: string): number | undefined {
  const { settings } = useScenery()
  return useMovingY(page) ?? settings?.pageCovers?.[page]?.y
}

type PageCover = { painting?: string; url?: string; y?: number }
const keepCover = (settings: Settings, page: string, cover: PageCover | null, said: string): void => {
  const was = settings.pageCovers ?? {}
  const next = { ...was }
  if (cover) next[page] = cover
  else delete next[page]
  void haligtree.setSettings({ pageCovers: next })
  chime('scene')
  toast(said, () => void haligtree.setSettings({ pageCovers: was }))
}

/** A picture of your own, made no wider than 2400px and kept in the book's store: its URL, or null if it is not a picture. */
async function storePicture(file: File): Promise<string | null> {
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) return null
  const scale = Math.min(1, 2400 / bitmap.width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const small = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.9))
  if (!small) return null
  return (await window.api.saveImage('image/webp', new Uint8Array(await small.arrayBuffer()))) || null
}

const COVER_ROW = 'flex h-8 w-full cursor-pointer items-center gap-2 rounded-sm px-2 text-left text-body text-foreground outline-none transition-colors hover:bg-accent focus-visible:bg-accent'

/**
 * Beside a banner's credit, or over any cover: "Change cover", its paintings and your own picture, and "Reposition".
 * One menu for every cover in the app. `kept`: a cover kept with its thing rather than its page (a folder's), given
 * the picture's address or null to take it away; its position is still kept by `page`.
 */
export function CoverMenu({ page, kept }: { page: string; kept?: { cover: string | null; set: (url: string | null) => void } }): React.JSX.Element | null {
  const { settings, scenes } = useScenery()
  const [open, setOpen] = useState(false)
  if (!settings || (!kept && !settings.scenery)) return null
  const own = settings.pageCovers?.[page]
  const wide = scenes.filter((one) => one.width >= one.height * 1.2 && one.light >= NEAR_BLACK).slice(0, 120)
  const pick = (one: Scene): void => (setOpen(false), kept ? kept.set(one.url) : keepCover(settings, page, { painting: one.id }, `Cover: ${sceneCredit(one) ?? 'a painting'}`))
  const chosen = async (picked: File | undefined): Promise<void> => {
    if (!picked) return
    setOpen(false)
    const url = await storePicture(picked)
    if (!url) return void toast('That file is not a picture this Mac can open')
    if (kept) kept.set(url)
    else keepCover(settings, page, { url }, 'Cover: your picture')
  }
  const reposition = (): void => {
    setOpen(false)
    chime('tap')
    setMoving({ page, y: own?.y ?? 42 })
  }
  return (
    <Popover open={open} onOpenChange={(next) => (next && chime('open'), setOpen(next))}>
      <Tip label="Change cover">
        <PopoverTrigger asChild>
          <button type="button" data-cover-menu aria-label="Change cover"
            className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            <ImageIcon className="size-3.5" />
          </button>
        </PopoverTrigger>
      </Tip>
      <PopoverContent align="end" className={`w-[22rem] gap-2 p-3 ${POP_ISLANDS}`} data-cover-pick>
        <Island compact title="Cover">
          <div className="flex flex-col p-1">
            <button type="button" data-cover-own className={COVER_ROW} onClick={() => void pickFiles({ title: 'Choose a cover picture', accept: 'image/*' }).then(([one]) => chosen(one))}><MenuGlyph label="Your own picture" />Your own picture…</button>
            <button type="button" data-cover-reposition className={COVER_ROW} onClick={reposition}><MenuGlyph label="Reposition" />Reposition</button>
            {kept ? kept.cover && <button type="button" data-cover-reset className={COVER_ROW} onClick={() => (setOpen(false), kept.set(null))}><MenuGlyph label="Remove cover" />Remove cover</button>
              : own && <button type="button" data-cover-reset className={COVER_ROW} onClick={() => (setOpen(false), keepCover(settings, page, null, 'Cover: the day’s painting again'))}><RotateCcw className="size-4 shrink-0 text-muted-foreground" />Back to the day’s painting</button>}
          </div>
        </Island>
        {wide.length > 0 && (
          <Island compact title="Paintings">
            <div className="grid max-h-64 grid-cols-3 gap-1.5 overflow-y-auto p-1.5">
              {wide.map((one) => (
                <button key={one.id} type="button" data-cover-painting={one.id} title={sceneCredit(one) ?? undefined} aria-label={sceneCredit(one) ?? 'A painting'} aria-pressed={kept ? kept.cover === one.url : own?.painting === one.id} onClick={() => pick(one)}
                  className="aspect-[3/2] cursor-pointer overflow-hidden rounded-[4px] bg-accent transition-opacity hover:opacity-85 focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-ring">
                  <img src={one.small ?? one.url} alt="" loading="lazy" decoding="async" draggable={false} className="size-full object-cover" />
                </button>
              ))}
            </div>
          </Island>
        )}
      </PopoverContent>
    </Popover>
  )
}

/**
 * Over a banner while its cover is being moved: drag the picture up or down (as Notion's Reposition), then "Save
 * position", or "Cancel" (or Esc) to leave it where it was. The painting follows the pointer at once; nothing else moves.
 */
export function CoverDrag({ page, rounded = '' }: { page: string; rounded?: string }): React.JSX.Element | null {
  const now = useMoving()
  const { settings } = useScenery()
  const box = useRef<HTMLDivElement>(null)
  const on = now?.page === page
  const saving = on && !!now?.saving
  const kept = settings?.pageCovers?.[page]?.y
  useEffect(() => void (saving && kept === now?.y && setMoving(null)), [saving, kept, now?.y])
  useEffect(() => {
    if (!on || saving) return
    const esc = (event: KeyboardEvent): void => void (event.key === 'Escape' && (event.preventDefault(), setMoving(null)))
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [on, saving])
  useEffect(() => () => void (moving?.page === page && setMoving(null)), [page])
  if (!on || saving || !settings) return null
  const start = (event: React.PointerEvent<HTMLDivElement>): void => {
    if ((event.target as HTMLElement).closest('button')) return
    const el = box.current!
    el.setPointerCapture(event.pointerId)
    const from = event.clientY
    const was = moving!.y
    // A drag the banner's height moves the picture a third of the way: about as far as the eye expects.
    const per = 100 / Math.max(1, el.clientHeight * 3)
    const move = (ev: PointerEvent): void => setMoving({ page, y: Math.max(0, Math.min(100, was - (ev.clientY - from) * per)) })
    // Let go, or the press taken away (the window losing focus, a gesture of the system's): the drag ends either way.
    const up = (): void => (el.removeEventListener('pointermove', move), el.removeEventListener('pointerup', up), el.removeEventListener('pointercancel', up))
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }
  const save = (): void => {
    const y = Math.round(moving!.y)
    setMoving(y === settings.pageCovers?.[page]?.y ? null : { page, y, saving: true })
    keepCover(settings, page, { ...settings.pageCovers?.[page], y }, 'Cover position saved')
  }
  return (
    <div ref={box} data-cover-drag onPointerDown={start}
      className={`absolute inset-0 z-10 flex cursor-ns-resize touch-none items-end justify-center pb-2.5 ring-2 ring-white/60 ring-inset ${rounded}`}>
      <div className="flex cursor-default flex-wrap items-center justify-center gap-1 rounded-lg bg-popover p-1 text-control text-popover-foreground shadow-(--mf-panel-shadow) ring-1 ring-foreground/10">
        <span className="px-2 text-muted-foreground">Drag the picture up or down</span>
        <Button size="sm" variant="ghost" data-cover-cancel onClick={() => (chime('off'), setMoving(null))}>Cancel</Button>
        <Button size="sm" data-cover-save onClick={save}>Save position</Button>
      </div>
    </div>
  )
}
