import { useState, useSyncExternalStore, type CSSProperties } from 'react'
import { haligtree, type Scene } from '@/lib/haligtree'
import { useDecoded, warm } from '@/lib/decoded'
import { SceneBlur } from './scene-blur'

/**
 * Covers: soft, grainy pictures from one folder (Settings › Appearance ›
 * Covers, under Gradients), behind whatever has no picture of its own: a tag's page, a note
 * of only words, a tile on Home, the brief without Scenery. Each thing always
 * gets the same one, picked from its id, and tinted toward its own colour so
 * it still says what it is. The main process keeps small copies, the same
 * way it does for Scenery (src/main/scenery.ts); lists only ever load those.
 * With no folder, nothing here shows and the plain colour tiles stay.
 *
 * A note's own cover (a row's square, a tile, a card) is one of the paper
 * drawings bundled with the app (assets/drawings), the first choice in
 * Settings › Appearance › Covers, or with Gradients one of the bundled soft
 * gradients (assets/gradients), or your own folder's when you choose one.
 */

/** A cover, whether it is one of the bundled paper drawings, and whether that drawing is a busy one. */
export type Cover = Scene & { paper?: boolean; busy?: boolean }

/**
 * The drawings that are busy or dark (battles, crowds, a sheet of studies):
 * worn faded further toward the paper, so they read as quiet as the rest.
 * See assets/drawings/SOURCES.txt.
 */
const BUSY = new Set(['38925', '41199', '41200', '43094', '44273', '44549', '49870', '50855', '52910', '65488', '83402'])
/** The bundled drawings, in name order so a note keeps the same one. */
export const DRAWINGS: Cover[] = Object.entries(import.meta.glob('../../assets/drawings/*.webp', { eager: true, import: 'default' }) as Record<string, string>)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, url]) => {
    const name = path.split('/').pop()!
    return { id: `drawing:${name}`, url, small: url, mood: 'day', width: 0, height: 0, pixel: false, color: '#ece4d4', light: 0.85, paper: true, busy: BUSY.has(name.replace('.webp', '')) }
  })

/** Each bundled gradient's average colour and lightness, to paint while it loads and to shade words on it. */
const TONES: Record<string, [string, number]> = {
  'w-1': ['#592f12', 0.21], 'w-2': ['#4c3000', 0.2], 'w-3': ['#5f5736', 0.34], 'w-4': ['#3a3696', 0.24], 'w-5': ['#522667', 0.2],
  'w-6': ['#1e4769', 0.25], 'w-7': ['#014740', 0.22], 'w-8': ['#0f4a66', 0.25], 'w-9': ['#3d0742', 0.09]
}
/** The bundled soft gradients (assets/gradients): Gradients works with no folder of your own. */
export const GRADIENTS: Cover[] = Object.entries(import.meta.glob('../../assets/gradients/*.webp', { eager: true, import: 'default' }) as Record<string, string>)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, url]) => {
    const name = path.split('/').pop()!.replace('.webp', '')
    const [color, light] = TONES[name] ?? ['#3a3030', 0.2]
    return { id: `gradient:${name}`, url, small: url, mood: 'day', width: 0, height: 0, pixel: false, color, light }
  })

/**
 * The painted covers (assets/painted): public-domain landscapes from Scenery, painted once by lib/painted.ts as old
 * oils, each tile torn along one side (tornEdge). The owner, 29 Nov: "painted with the torn edge".
 */
export const PAINTED: Cover[] = Object.entries(import.meta.glob('../../assets/painted/*.webp', { eager: true, import: 'default' }) as Record<string, string>)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, url]) => ({ id: `painted:${path.split('/').pop()}`, url, small: url, mood: 'day', width: 0, height: 0, pixel: false, color: '#5e5848', light: 0.42 }))

type Side = 'top' | 'right' | 'bottom' | 'left'
/**
 * One side's tear as a mask: a jagged line along a strip 600 long, the paint running from it across the whole tile (100
 * units, stretched to the tile), so the four sides' masks, kept only where all four have paint, tear the tile all round.
 * Its depth is a share of the tile: a fine tear on a small row picture, a deep one on a card.
 */
const tornSide = (side: Side, seed: number, deep = 1, lip = false): string => {
  const long = 600, far = 100, upright = side === 'left' || side === 'right'
  const rand = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  // Torn stretches (long) and cut ones (short) taking turns along the side, easing into each other, so the tile is
  // torn all round but never evenly: the strip starts and ends on a cut stretch, so it repeats without a seam.
  const runs: [number, number][] = []
  for (let at = 0, torn = false; at < long; torn = !torn) {
    const run = torn ? 140 + rand() * 160 : 30 + rand() * 50
    runs.push([at, torn ? 1 : 0]); at += Math.min(run, long - at)
  }
  const ease = (at: number): number => {
    let level = 0
    for (const [from, on] of runs) if (on) level = Math.max(level, Math.min(1, (at - from) / 18, (runEnd(from) - at) / 18))
    return Math.max(0, level)
  }
  const runEnd = (from: number): number => runs.find(([at]) => at > from)?.[0] ?? long
  let wander = 2
  const line: number[][] = []
  for (let at = 0; at <= long; at += 2.5) {
    wander = Math.max(0.6, Math.min(3.5, wander + (rand() - 0.5) * 0.8))
    const d = (wander + (rand() - 0.5) * 1) * ease(at) * deep
    // The paper's own torn edge, under the paint: the same line, not so deep, with its fibres fraying it finely.
    line.push([at, lip ? d * 0.68 + Math.abs(Math.sin(at * 12.9898 + seed) * 43758.5453 % 1) * 0.5 * ease(at) * deep : d])
  }
  // Measured in from the tile's own edge: at the bottom and right the strip is turned round so its paint faces in.
  const flip = side === 'bottom' || side === 'right'
  const pts = line.map(([at, d]) => (upright ? [flip ? far - d : d, at] : [at, flip ? far - d : d]))
  const end = flip ? 0 : far
  const shape = `M${upright ? `${end},0` : `0,${end}`} L${pts.map(([x, y]) => `${x},${y.toFixed(1)}`).join(' L')} L${upright ? `${end},${long}` : `${long},${end}`} Z`
  const [w, h] = upright ? [far, long] : [long, far]
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="${shape}"/></svg>`)}")`
}
const SIDES: Side[] = ['top', 'right', 'bottom', 'left']
const tears = new Map<string, Record<Side, string>>()
/** The four sides' strips at a depth (1, or deeper for a sample that has to show the idea), the paint's or the paper's. */
const tearsAt = (deep: number, lip: boolean): Record<Side, string> => {
  const key = `${deep}:${lip}`
  if (!tears.has(key)) tears.set(key, Object.fromEntries(SIDES.map((side, n) => [side, tornSide(side, 7 + n * 101, deep, lip)])) as Record<Side, string>)
  return tears.get(key)!
}
/**
 * The mask that tears a painted tile right round, in turns: long torn stretches with short cut ones between, each
 * side its own, slid along by the cover so no two tiles match (the owner, 29 Nov: "alternating right round with tears
 * taking longer stretches"; one torn side, then three, did not look real). Cut per tile, so it fits a square, a tall card or a wide one alike.
 */
const tornEdge = (cover: Cover, deep = 1, lip = false): CSSProperties => {
  const n = hash(cover.id), TEARS = tearsAt(deep, lip)
  const layer = (side: Side, i: number): string => {
    const slide = `${((n >> (i * 4)) * 37) % 600}px`
    const upright = side === 'left' || side === 'right'
    return `${TEARS[side]} ${upright ? `${side} ${slide}` : `${slide} ${side}`} / ${upright ? '100% 600px repeat-y' : '600px 100% repeat-x'}`
  }
  const mask = SIDES.map(layer).join(', ')
  return { mask, WebkitMask: mask, maskComposite: 'intersect', WebkitMaskComposite: 'source-in' }
}

/** The ink words and icons are drawn in on a paper cover. */
export const PAPER_INK = '#2a2219'
/** An icon's colour on paper: the kind's colour, deepened to ink. */
export const inkOf = (tint?: string): string => (tint ? `color-mix(in oklab, ${tint} 45%, ${PAPER_INK})` : PAPER_INK)
/** An icon on a paper cover: in ink, with a breath of paper round it so the drawing's lines never cross it. */
export const onPaper = (tint?: string): CSSProperties => ({ color: inkOf(tint), filter: 'drop-shadow(0 0 1.5px rgb(240 233 219 / 0.95)) drop-shadow(0 0 3px rgb(240 233 219 / 0.7))' })

let covers: Scene[] = []
/** Whether the Covers folder has been looked at once: until then, none is not known to be none. */
let coversRead = false
let style: 'paper' | 'gradients' | 'painted' = 'painted'
/** Settings › Appearance › “Torn edges”: every cover's tile torn round its edge, whichever covers are chosen. */
let tornOn = true
const told = new Set<() => void>()
let started = false

/** One look at the folder for every tile in the window, again after any change. */
function start(): void {
  if (started) return
  started = true
  const load = async (): Promise<void> => {
    const settings = await haligtree.settings()
    const folder = settings.coversFolder || ''
    const was = style
    style = settings.coverStyle === 'gradients' ? 'gradients' : settings.coverStyle === 'paper' ? 'paper' : 'painted'
    const wasTorn = tornOn
    tornOn = settings.coverTorn !== false
    if (style !== was || tornOn !== wasTorn) told.forEach((tell) => tell())
    // The drawings decoded now, ahead of any list's first draw (22 of them, held by lib/decoded.ts): decoded only as
    // each row first drew, they came in after the rows on a busy machine.
    if (style !== 'gradients') for (const one of style === 'paper' ? DRAWINGS : PAINTED) void warm(one.url)
    // Asked even with no folder, so the main process stops copying a cleared one.
    const found = (await haligtree.scenery(folder ? [folder] : [], 'covers')).scenes.filter((one) => one.small)
    // In name order, so the same thing keeps the same cover from one start to the next.
    found.sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '') || a.id.localeCompare(b.id))
    const first = !coversRead
    coversRead = true
    if (found.map((one) => one.small).join() === covers.map((one) => one.small).join()) return void (first && told.forEach((tell) => tell()))
    covers = found
    told.forEach((tell) => tell())
  }
  void load()
  window.api.captures.onChange(() => void load())
}

/** The covers read and the paper drawings decoded ahead of the first list to wear them (quick capture's tabs). */
export const readCovers = (): void => start()

const subscribe = (tell: () => void): (() => void) => {
  start()
  told.add(tell)
  return () => void told.delete(tell)
}

/** A number from words, the same every time. */
const hash = (text: string): number => {
  let n = 2166136261
  for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619)
  return n >>> 0
}

/** One of the bundled paper drawings, the same one for the same words every time. */
export const drawingFor = (seed: string): Cover => DRAWINGS[hash(seed) % DRAWINGS.length]

/** Whether the Covers folder has been looked at yet: a page drawn from a cover waits for it (lib/reads-in.tsx). */
export function useCoversRead(): boolean {
  return useSyncExternalStore(subscribe, () => coversRead)
}

/** The cover for a thing, by its id; null with no Covers folder (or none ready yet). */
export function useCover(seed: string | null | undefined): Cover | null {
  const all = useSyncExternalStore(subscribe, () => covers)
  return seed && all.length ? all[hash(seed) % all.length] : null
}

/**
 * Which of a set of covers a note wears: first asked, it takes the one its id
 * hashes to unless one of the last few notes handed a cover (its neighbours
 * on the page, since a list asks in order) already wears that one, then the
 * next free one. Kept for the session, so a note never changes cover while
 * you look; two cards side by side never match.
 */
const handed = new Map<string, Map<string, number>>()
const lately = new Map<string, string[]>()
export function spreadPick(set: string, seed: string, count: number): number {
  const kept = handed.get(set) ?? handed.set(set, new Map()).get(set)!
  const recent = lately.get(set) ?? lately.set(set, []).get(set)!
  // How many neighbours to keep clear of: most of the set, never all of it.
  const clear = Math.min(count - 1, 10)
  let at = kept.get(seed)
  if (at === undefined) {
    const taken = new Set(recent.slice(-clear).map((one) => kept.get(one)))
    at = hash(seed) % count
    for (let step = 0; step < count && taken.has(at); step++) at = (at + 1) % count
    kept.set(seed, at)
  }
  if (recent.at(-1) !== seed) {
    const was = recent.indexOf(seed)
    if (was >= 0) recent.splice(was, 1)
    recent.push(seed)
    if (recent.length > 40) recent.shift()
  }
  return at
}

/**
 * A note's cover: a paper drawing, or with Covers set to Gradients a soft
 * gradient (your Covers folder's when one is chosen, else the bundled ones).
 * Neighbours on a page never wear the same one (see spreadPick).
 */
export function useNoteCover(seed: string | null | undefined): Cover | null {
  const folder = useSyncExternalStore(subscribe, () => covers)
  const chosen = useSyncExternalStore(subscribe, () => style)
  if (!seed) return null
  const set = chosen === 'painted' ? PAINTED : chosen === 'paper' ? DRAWINGS : folder.length ? folder : GRADIENTS
  return set.length ? set[spreadPick(chosen === 'gradients' && folder.length ? 'folder' : chosen, seed, set.length)] : null
}

/** Film grain over any size, drawn once by the browser: the pictures' own grain is lost in a small copy. */
export const NOISE = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .9 0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>')}")`

/**
 * A cover filling the box it is put in (which must be positioned): the
 * picture, its tint laid over in soft light, a little grain, and a shade at
 * the foot so white words on it read. `large` takes the bigger copy, for a
 * hero; anything in a list stays on the small one.
 */
export function GrainFill({ cover, tint, large = false, shade = 'foot', className = '', style, deep = 1 }: {
  /** How deep its tear, against the usual (Settings' sample tears deeper, so the idea shows at its small size). */
  deep?: number
  cover: Cover
  /** Its kind's or tag's colour, any CSS colour. */
  tint?: string
  large?: boolean
  /** Where words sit on it: a shade at the foot, all over, or none. */
  shade?: 'foot' | 'all' | 'none'
  className?: string
  style?: CSSProperties
}): React.JSX.Element {
  const torn = useSyncExternalStore(subscribe, () => tornOn)
  // Torn: the paint cut along its line, over the paper it was laid on, which tears less deep and shows as a pale,
  // frayed strip between the paint and the page, as a real tear bares the paper under the picture (the owner, 29 Nov).
  // Thumbnails only (the owner: "tears all round for thumbnails"): a hero's cover (`large`, the day's brief) is a page's
  // own ground, never a torn scrap.
  if (torn && !large) return (
    // A hairline shadow round the paper, so its pale edge still reads on a light page.
    <span aria-hidden data-torn-cover="" className={`pointer-events-none absolute inset-0 [filter:drop-shadow(0_0.5px_0.75px_rgb(0_0_0/0.28))] ${className}`}>
      <span className="absolute inset-0" style={{ background: 'color-mix(in oklab, #e9dfca 85%, var(--foreground) 15%)', ...tornEdge(cover, deep, true) }}>
        <GrainFillNow cover={cover} tint={tint} large={large} shade={shade} style={{ ...tornEdge(cover, deep), ...style }} />
      </span>
    </span>
  )
  return <GrainFillNow cover={cover} tint={tint} large={large} shade={shade} className={className} style={style} />
}

function GrainFillNow({ cover, tint, large = false, shade = 'foot', className = '', style }: {
  cover: Cover
  tint?: string
  large?: boolean
  shade?: 'foot' | 'all' | 'none'
  className?: string
  style?: CSSProperties
}): React.JSX.Element {
  // A copy that failed to load is tried again a little later, a few times: it may be being made again.
  const [tries, setTries] = useState(0)
  // Decoded and held before it is drawn (its page waits for it, 150 ms at most): whole in its box's first frame.
  useDecoded(cover.paper ? null : large ? cover.url : cover.small)
  if (cover.paper) return <PaperFill cover={cover} tint={tint} shade={shade} className={className} style={style} />
  return (
    <span aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} style={{ background: cover.color, ...style }}>
      {/* A hero's cover holds the picture's own colours until it is drawn; a list's small tiles keep their plain colour. */}
      {large && cover.blur && <SceneBlur blur={cover.blur} />}
      <img key={tries} src={large ? cover.url : cover.small} alt="" decoding="async" draggable={false} className="absolute inset-0 size-full object-cover"
        onError={() => tries < 4 && setTimeout(() => setTries(tries + 1), 3000 * (tries + 1))} />
      {tint && (
        <>
          {/* Soft light alone says whose it is and keeps the picture's own colours. A layer in "color" blend took the
              tint's hue and saturation for every cover, so a Page's brown or a Question's gray drained small tiles to
              mud beside the full-colour hero (the owner, 1 Dec: "why are the bottom elements lacking saturation"). */}
          <span className="absolute inset-0 mix-blend-soft-light" style={{ background: tint }} />
        </>
      )}
      <span className="absolute inset-0 opacity-[0.22] mix-blend-overlay" style={{ backgroundImage: NOISE, backgroundSize: '160px' }} />
      {shade !== 'none' && (
        // A bright one (a cream glow) a shade darker again, so white words keep 4.5 to 1 on any of them. All over (a
        // grid's card, its words on the painting), 0.4: at 0.32 the lightest tenth of the paint behind a card's words
        // read 4.1 to 1 with white in the light look and 4.0 in the dark (keep-walk measures it, 13 Dec).
        <span className="absolute inset-0" style={{
          background: `linear-gradient(rgb(0 0 0 / ${Math.min(0.2, Math.max(0, (cover.light - 0.22) * 1.5)).toFixed(2)}) 0 0), ${shade === 'all' ? 'rgb(0 0 0 / 0.4)' : 'linear-gradient(to top, rgb(0 0 0 / 0.5), rgb(0 0 0 / 0.12) 60%, transparent)'}`
        }} />
      )}
    </span>
  )
}

/**
 * A paper drawing filling its box: cropped in a little so no mount edge
 * shows, muted toward the page, a breath of its kind's colour, and where
 * words sit on it a wash of paper so ink reads (see PAPER_INK). On a dark
 * page it dims like paper in a low room.
 */
function PaperFill({ cover, tint, shade, className, style }: {
  cover: Cover
  tint?: string
  shade: 'foot' | 'all' | 'none'
  className: string
  style?: CSSProperties
}): React.JSX.Element {
  // Decoded and held before it is drawn (its page waits for it, 150 ms at most), so it is whole in its box's first
  // frame; one later than that comes in over the paper's own tone, never fading up.
  useDecoded(cover.url)
  return (
    <span aria-hidden data-paper-cover className={`mf-paper-cover pointer-events-none absolute inset-0 overflow-hidden ${className}`} style={{ background: cover.color, ...style }}>
      {/* A busy or dark drawing is faded further toward the paper, so it sits as quietly as the rest. */}
      <img src={cover.url} alt="" decoding="async" draggable={false} className={`absolute inset-0 size-full scale-[1.12] object-cover ${cover.busy ? 'opacity-55 [filter:saturate(0.4)_contrast(0.7)_brightness(1.18)]' : 'opacity-90 [filter:saturate(0.6)_contrast(0.9)_brightness(1.04)]'}`} />
      {tint && <span className="absolute inset-0 mix-blend-multiply" style={{ background: `color-mix(in oklab, ${tint} 16%, white)` }} />}
      {shade !== 'none' && (
        <span className="absolute inset-0" style={{
          background: shade === 'all' ? 'rgb(240 233 219 / 0.5)' : 'linear-gradient(to top, rgb(240 233 219 / 0.85), rgb(240 233 219 / 0.35) 55%, transparent)'
        }} />
      )}
    </span>
  )
}
