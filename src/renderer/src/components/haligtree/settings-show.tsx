import { AudioLines, MousePointer2 } from 'lucide-react'
import iconBronze from '@/assets/app-icon/bronze.png'
import { FolderMark } from './kept-groups'
import { Orb } from './orb'
import { useRowEnter } from './capture-previews'
import { PlaceIcon, SECTIONS } from './places'
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { motion } from 'motion/react'
import { BorderBeam } from 'border-beam'
import { allThemes, applyTheme, currentTheme, themeName, type Theme } from '@/lib/theme'
import { useThemesWorn, wornFor } from '@/lib/theme-worn'
import { chime, step } from '@/lib/sound'
import { EASING, still } from '@/lib/motion'
import { useAlive, useSurface } from '@/lib/use-alive'
import { Weighted } from './glide'
import { ProgressBar, type BarStyle } from './progress-bar'
import { DotMatrix } from './dot-matrix'
import { Gleam, Ring, SHADOW, SMOKE_EASE, SOLID, Wisps } from './focus-pill'
import { useFollowLabel, useTilt } from './tilt'
import { drawingFor } from './grain'
import { Struck, Ring as Circled } from './marks'
import { Chips } from './display'
import { TocRail } from '@/components/toc/toc-rail'
import { Button } from '@/components/ui/button'
import { Kbd, Tip, refuse, toast } from './ui'
import { HUES, hueName, markInk, pickBookColor, type Book, type Hue } from '@/lib/books'
import { Swatch as ColourSwatch } from './row-menu'
import { LOOKS, pickLook, type Look } from './place-homes'
import type { Settings } from '@/lib/haligtree'
import { entry, inText, MODES, STYLES } from '../../../../main/cite-style'

/**
 * What a setting will look like, shown where it is chosen: a thumbnail for
 * each choice, or a small live sample beside a switch that changes as the
 * switch does. Built from the same parts as the real thing (the pill's ring,
 * gleam and smoke, the bars, the hand-drawn marks, the private blur), so the
 * sample is never a picture of something else. With Motion off or Reduce
 * motion, each shows its end state, still; sounds play only when asked.
 */

/** A picture to show pictures with: one of Haligtree's own paper drawings. */
const PICTURE = drawingFor('settings-sample').url
const OTHER_PICTURE = drawingFor('a link card').url

/**
 * How many tiles across a row of `count` takes in `width` px, each at least `least` px with `gap` between: as many as
 * fit, then evened out over the rows they need, so no last row holds one tile alone (four where three fit go two and
 * two; five go three and two). Where that still leaves one alone (three where two fit), the tiles may narrow to three
 * fifths of `least`; failing that, one tile a row. The one rule for every picker of picture tiles in Settings (the owner, 16 Dec,
 * of “Dim all but…”: three in a row and “Paragraph” alone under them).
 */
const evenColumns = (count: number, width: number, least: number, gap = 8): number => {
  const lone = (across: number): boolean => across > 1 && count > across && count % across === 1
  const at = (size: number): number => {
    const most = Math.max(1, Math.min(count, Math.floor((width + gap) / (size + gap))))
    const even = Math.ceil(count / Math.ceil(count / most))
    // Evened out it can still leave one alone (seven where three fit: three, three, one): one fewer across, if that clears it.
    return lone(even) && even > 2 && !lone(even - 1) ? even - 1 : even
  }
  const across = at(least)
  if (!lone(across)) return across
  // Still one alone: the tiles narrow to four fifths, then three fifths, if that clears it (three at 300 px stand in
  // one row of about 95 px each); else one tile a row, all alike, rather than two and one left under them.
  for (const share of [0.8, 0.6]) {
    const narrower = at(least * share)
    if (!lone(narrower)) return narrower
  }
  return 1
}

/** The columns a grid of `count` tiles at least `least` wide (a CSS length) takes at its width now, read before it is drawn. */
function useEvenColumns(grid: RefObject<HTMLElement | null>, count: number, least: string, gap = 8): number {
  const [columns, setColumns] = useState(count)
  useLayoutEffect(() => {
    const el = grid.current
    if (!el) return undefined
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    const px = least.endsWith('rem') ? parseFloat(least) * rem : parseFloat(least)
    const read = (): void => setColumns(evenColumns(count, el.clientWidth, px, gap))
    read()
    const watch = new ResizeObserver(read)
    watch.observe(el)
    return () => watch.disconnect()
  }, [grid, count, least, gap])
  return columns
}

/**
 * A tile's picture: whatever it shows stands in its middle, with even room round it, never pinned to its top left
 * corner (a sample of fixed size, as “Dim all but…” drew, sat top left and ran off the right edge).
 */
const TILE_PICTURE = 'relative flex items-center justify-center overflow-hidden rounded-lg border transition-[box-shadow,border-color] duration-150'

/**
 * Choices as tiles: each a small picture of what it gives, its name under
 * it, the chosen one ringed in the accent. One click picks; arrow keys move
 * between them as between radio buttons. As many in a row as fit, evened out
 * (evenColumns); each picture centred in its tile, each name centred under it.
 */
export function Choices({ options, on, pick, label, min = '7.5rem', tall = false }: {
  /** `said`: one line under the name, saying what the choice does. */
  options: { id: string; label: string; show: ReactNode; said?: string }[]
  on: (id: string) => boolean
  pick: (id: string) => void
  label: string
  /** The narrowest a tile gets before the row wraps. */
  min?: string
  tall?: boolean
}): React.JSX.Element {
  const grid = useRef<HTMLDivElement>(null)
  const columns = useEvenColumns(grid, options.length, min)
  return (
    <div ref={grid} role="radiogroup" aria-label={label} data-choices={label} className="mt-3 grid gap-2" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, maxWidth: options.length * 13 + 'rem' }}
      onKeyDown={(event) => {
        const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
        if (!by) return
        event.preventDefault()
        // From the tile that has the focus, which the keys moved to at once: the setting may not have come back from
        // the last press yet, and read from it two quick presses moved one tile (Present, ←, ← stopped at Balanced).
        const from = (event.target as HTMLElement).closest<HTMLElement>('[data-choice]')?.dataset.choice
        const focused = options.findIndex((one) => one.id === from)
        const at = focused >= 0 ? focused : options.findIndex((one) => on(one.id))
        const next = options[(at + by + options.length) % options.length]
        chime('tap')
        pick(next.id)
        event.currentTarget.querySelector<HTMLElement>(`[data-choice="${next.id}"]`)?.focus()
      }}>
      {options.map((option) => {
        const chosen = on(option.id)
        return (
          <button key={option.id} type="button" role="radio" aria-checked={chosen} tabIndex={chosen ? 0 : -1} data-choice={option.id}
            onClick={() => !chosen && (chime('tap'), pick(option.id))}
            className="group flex min-w-0 flex-col gap-1.5 rounded-xl p-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
            <span aria-hidden data-preview className={`${TILE_PICTURE} ${tall ? 'h-20' : 'h-16'} bg-background ${chosen ? 'border-transparent ring-2 ring-[var(--tt-brand-color-400)]' : 'group-hover:border-foreground/30'}`}>
              {option.show}
            </span>
            <span className={`px-0.5 text-center text-control ${chosen ? 'text-foreground' : 'text-muted-foreground group-hover:text-foreground'}`}><Weighted on={chosen}>{option.label}</Weighted></span>
            {option.said && <span data-choice-said className="px-0.5 text-center text-meta text-muted-foreground text-pretty">{option.said}</span>}
          </button>
        )
      })}
    </div>
  )
}

// --- Theme -------------------------------------------------------------------

/**
 * Every theme as a small page in its own colours, named under it: click to
 * keep it. With preview on, point at one and the whole window wears it, leave
 * and yours comes back. The dial (below it in Settings) is the same list, to turn.
 */
/** How long the pointer rests on a theme's tile before the window tries it on. */
const REST_MS = 220
export function ThemeTiles({ preview }: { preview: boolean }): React.JSX.Element {
  const [kept, setKept] = useState<Theme>(currentTheme)
  // A theme loaded from a file or taken away: the tiles are read again.
  const [, setLoaded] = useState(0)
  const worn = useRef<Theme>(kept)
  const keptNow = useRef(kept)
  keptNow.current = kept
  const grid = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const follow = (event: StorageEvent): void => {
      if (event.key !== 'theme' && event.key !== 'custom-themes') return
      setLoaded((n) => n + 1)
      setKept(currentTheme())
      worn.current = currentTheme()
    }
    window.addEventListener('storage', follow)
    // Left while trying one on: yours again.
    return () => {
      window.removeEventListener('storage', follow)
      if (worn.current !== currentTheme()) applyTheme(currentTheme(), false)
    }
  }, [])
  /**
   * Which theme is tried on is read from where the pointer is, against the tiles' own boxes, never from enter and
   * leave events on them. A preview turns the window over through a view transition, and while it runs the page is a
   * picture laid over everything: the pointer is over that picture, not over a tile, so the tile and the grid got a
   * leave the moment the pointer moved. The leave put yours back, which started another turn-over, and once it ended
   * the next move entered a tile again: the window flickered between the two, and yours stuck when the pointer had
   * gone on (the owner, 15 Dec: "the theme hover to preview is very buggy"). Boxes still measure true under the
   * picture, so the place decides it.
   */
  useEffect(() => {
    if (!preview) return
    const themes = allThemes()
    let at: { x: number; y: number } | null = null
    const inside = (box: Element, x: number, y: number): boolean => {
      const { left, right, top, bottom } = box.getBoundingClientRect()
      return x >= left && x < right && y >= top && y < bottom
    }
    // A tile is tried on only once the pointer rests on it a moment (REST_MS): passed over on the way to another, or
    // across the grid to somewhere else, the window stays as it is (the owner, 16 Dec: "have a short grace period
    // before switching on hover").
    let resting: { theme: Theme; timer: number } | null = null
    const settle = (): void => {
      if (resting) window.clearTimeout(resting.timer)
      resting = null
    }
    const restore = (): void => {
      settle()
      if (worn.current === keptNow.current) return
      worn.current = keptNow.current
      applyTheme(keptNow.current, false)
    }
    const decide = (): void => {
      const box = grid.current
      if (!box || !at) return
      // Off the tiles altogether: yours again. Between two tiles: the one tried on stays.
      if (!inside(box, at.x, at.y)) return restore()
      const tile = [...box.querySelectorAll<HTMLElement>('[data-theme-tile]')].find((one) => inside(one, at!.x, at!.y))
      const theme = tile?.dataset.themeTile as Theme | undefined
      if (!theme) return settle()
      if (resting?.theme === theme) return
      settle()
      if (worn.current === theme) return
      resting = { theme, timer: window.setTimeout(() => {
        resting = null
        worn.current = theme
        step(themes.indexOf(theme))
        applyTheme(theme, false)
      }, REST_MS) }
    }
    const move = (event: PointerEvent): void => {
      if (event.pointerType === 'touch') return
      at = { x: event.clientX, y: event.clientY }
      decide()
    }
    // Out of the window, or the window put aside: yours again.
    const away = (): void => ((at = null), restore())
    const root = document.documentElement
    window.addEventListener('pointermove', move, { passive: true })
    // Scrolled under a still pointer: the tiles moved, so it is decided again.
    window.addEventListener('scroll', decide, { capture: true, passive: true })
    root.addEventListener('pointerleave', away)
    window.addEventListener('blur', away)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('scroll', decide, { capture: true })
      root.removeEventListener('pointerleave', away)
      window.removeEventListener('blur', away)
      restore()
    }
  }, [preview])
  const themes = allThemes()
  const columns = useEvenColumns(grid, themes.length, '6.25rem')
  const wornTimes = useThemesWorn()
  return (
    <div ref={grid} data-theme-tiles className="mt-3 grid gap-2" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {themes.map((theme) => {
        const chosen = theme === kept
        return (
          <button key={theme} type="button" aria-pressed={chosen} data-theme-tile={theme}
            onClick={() => {
              chime('settled')
              worn.current = theme
              setKept(theme)
              applyTheme(theme)
              window.dispatchEvent(new StorageEvent('storage', { key: 'theme' }))
            }}
            className="group flex min-w-0 flex-col gap-1.5 rounded-xl p-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
            <span aria-hidden data-preview className={`mf-swatch-${theme} relative flex h-14 flex-col justify-between overflow-hidden rounded-lg border p-2 transition-[box-shadow,border-color] duration-150 ${chosen ? 'border-transparent ring-2 ring-[var(--tt-brand-color-400)]' : 'group-hover:border-foreground/30'}`}
              style={{ background: 'var(--sw-bg)', color: 'var(--sw-ink)' }}>
              <span className="flex items-start justify-between">
                <span className="text-[0.8824rem] leading-none font-semibold" style={{ fontFamily: 'var(--mf-heading-font, var(--mf-font))', color: 'var(--sw-heading)' }}>Aa</span>
                <span data-tile-accent className="h-2 w-5 rounded-full transition-[background-color] duration-200" style={{ background: 'var(--sw-accent)' }} />
              </span>
              <span className="flex flex-col gap-1">
                <span className="block h-[3px] w-[85%] rounded-full bg-current opacity-60" />
                <span className="block h-[3px] w-[55%] rounded-full" style={{ background: 'var(--sw-quote)' }} />
              </span>
            </span>
            <span className={`truncate px-0.5 text-center text-control ${chosen ? 'text-foreground' : 'text-muted-foreground group-hover:text-foreground'}`}><Weighted on={chosen}>{themeName(theme)}</Weighted></span>
            {/* How long it has been worn in this book: the rarely worn are what is looked for, so “never worn” is
                in the page's ink and the rest quieter (the owner, 16 Dec). */}
            <span data-theme-worn className={`truncate px-0.5 text-center text-meta ${wornTimes[theme] ? 'text-muted-foreground' : 'text-foreground'}`}>{wornFor(wornTimes[theme])}</span>
          </button>
        )
      })}
    </div>
  )
}

const JSON_SAMPLE = `{
  "name": "Harbour",
  "bg": "#10202b",
  "ink": "#e3ebf0",
  "accent": "#4fb3bf",
  "yellow": "#e8c46a",
  "green": "#7cc492"
}
`
const CSS_SAMPLE = `/* harbour.css: the theme is named after the file */
:root {
  --bg: #10202b;
  --ink: #e3ebf0;
  --accent: #4fb3bf;
  --yellow: #e8c46a;
  --green: #7cc492;
}
`
/** A line of the sample, each colour with a dot of itself before it. */
const Line = ({ text }: { text: string }): React.JSX.Element => {
  const colour = text.match(/#[0-9a-f]{6}/i)?.[0]
  const [, key, rest] = text.match(/^(\s*"?-{0,2}[a-z]+"?:)(.*)$/) ?? [null, '', text]
  return (
    <span className="flex items-center">
      <span className="whitespace-pre"><span className="text-muted-foreground">{key}</span>{rest}</span>
      {colour && <i className="ml-2 inline-block size-2.5 shrink-0 rounded-full ring-1 ring-foreground/25" style={{ background: colour }} />}
    </span>
  )
}

/**
 * What a theme file looks like, for whoever writes one: a short example of
 * each kind to copy, what it must have, and a starter to save and edit.
 */
export function ThemeFileGuide(): React.JSX.Element {
  const [kind, setKind] = useState<'json' | 'css'>('json')
  const text = kind === 'json' ? JSON_SAMPLE : CSS_SAMPLE
  return (
    <div data-theme-guide className="mt-3">
      <div className="overflow-hidden rounded-lg border bg-background">
        <div className="flex items-center justify-between gap-2 border-b py-1 pr-1 pl-1.5">
          <Chips options={[{ id: 'json', label: 'JSON file' }, { id: 'css', label: 'CSS file' }]} on={(id) => id === kind} pick={(id) => setKind(id as 'json' | 'css')} />
          <Button variant="ghost" size="sm" className="h-7" onClick={() => void navigator.clipboard.writeText(text).then(() => (chime('copy'), toast(kind === 'json' ? 'Copied the JSON example' : 'Copied the CSS example')), () => refuse('Could not copy it', 'error'))}>Copy</Button>
        </div>
        <pre data-theme-sample={kind} className="overflow-x-auto px-3 py-2.5 font-mono text-[0.7059rem] leading-[1.6] text-foreground">{text.trimEnd().split('\n').map((line, index) => <Line key={index} text={line} />)}</pre>
      </div>
      <p className="mt-2 text-[0.8125rem] text-foreground"><b className="font-semibold">Needed:</b> bg (the page), ink (the words) and accent (links, buttons, the cursor).</p>
      <p className="mt-0.5 text-[0.8125rem] text-(--mf-muted-strong)"><b className="font-semibold text-foreground">Optional:</b> name, and any of red, orange, yellow, green, blue, purple, pink, brown and gray for coloured text. Yellow colours headings, green colours quotes.</p>
    </div>
  )
}

/** Saves the JSON example where you choose, to change and load back. */
export const saveStarterTheme = (): void =>
  void window.api.exportText('my-theme.json', JSON_SAMPLE).then((saved) => saved && (chime('send'), toast('Saved a starter theme. Change its colours, then load it here')))

// --- Progress bars ------------------------------------------------------------

/**
 * A bar in one style filling on a loop, calmly: from empty to full in about
 * five seconds, its 100% moment (the saber's flare, the dinosaur's hop by its
 * flag, the plain line's and bar's glow), a rest, and again. Silent. Still, it is full.
 */
export function LoopBar({ style }: { style: BarStyle }): React.JSX.Element {
  const moving = useAlive()
  const [at, setAt] = useState(moving ? 0.04 : 1)
  const [round, setRound] = useState(0)
  useEffect(() => {
    if (!moving) return void setAt(1)
    let now = 0.04
    setAt(now)
    let timer: ReturnType<typeof setTimeout>
    const grow = (): void => {
      now = Math.min(1, now + 0.08)
      setAt(now)
      timer = now >= 1 ? setTimeout(() => setRound((n) => n + 1), 2800) : setTimeout(grow, 420)
    }
    timer = setTimeout(grow, 600)
    return () => clearTimeout(timer)
  }, [moving, round])
  return (
    <motion.span key={round} data-loop-bar={style} className="block w-full" initial={moving && round ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: 0.3, ease: [0.42, 0, 0.58, 1] as const }}>
      <ProgressBar as={style} silent value={at} label={`${style} sample`} thick={3} fill="var(--primary)" />
    </motion.span>
  )
}

export const barChoices = [
  { id: 'line', label: 'Plain line' },
  { id: 'plain', label: 'Plain bar' },
  { id: 'saber', label: 'Lightsaber' },
  { id: 'dino', label: 'Dino run' }
].map((one) => ({ ...one, show: <span className="absolute inset-0 flex items-center px-3"><LoopBar style={one.id as BarStyle} /></span> }))

// --- The session bubble ---------------------------------------------------------

/**
 * The session bubble in small, from its own parts: the ring, the dinosaur in
 * either of its ways, the clock or the count in, and, when asked, its gleam
 * (shown every few seconds here, every 45 or so for real) and its smoke
 * (stronger under the pointer, as it is).
 */
export function MiniBubble({ kind = 'circle', gleam = false, smoke = false, count = null, time = '18:24', goal = 'Write the essay', className = '' }: {
  kind?: 'circle' | 'runner' | 'progress' | 'saber'
  gleam?: boolean
  smoke?: boolean
  count?: number | null
  time?: string
  goal?: string
  className?: string
}): React.JSX.Element {
  const light = useSurface() === 'light'
  const moving = useAlive()
  const [shine, setShine] = useState(0)
  const [over, setOver] = useState(false)
  useEffect(() => {
    if (!gleam) return
    setShine(1)
    const every = setInterval(() => setShine((n) => n + 1), 3600)
    return () => clearInterval(every)
  }, [gleam])
  return (
    <span data-mini-bubble={kind} onPointerEnter={() => setOver(true)} onPointerLeave={() => setOver(false)}
      className={`relative isolate flex h-[34px] min-w-0 items-center gap-2 overflow-hidden rounded-[22px] border pr-3 pl-1.5 font-[system-ui,-apple-system,sans-serif] text-[0.7059rem] text-foreground ${SHADOW} ${className}`}
      style={{ backgroundImage: SOLID, backgroundColor: 'Canvas' }}>
      {smoke && moving && <Wisps light={light} />}
      {gleam && shine > 0 && <Gleam key={shine} light={light} />}
      <Ring share={count !== null ? 0 : kind === 'circle' ? 0.62 : 0.62} over={false} paused={false} />
      <span className="min-w-0 flex-1 truncate font-medium">{goal}</span>
      {kind === 'saber' && count === null && (
        // Its blade filling on a loop, as the real one does with the session's time.
        <span className="pointer-events-none w-[52px] shrink-0"><LoopBar style="saber" /></span>
      )}
      {kind !== 'circle' && kind !== 'saber' && count === null && (
        <span className={`shrink-0 ${moving ? 'mf-bubble-run' : 'mf-bubble-still'}`}>
          <ProgressBar as="dino" silent value={kind === 'progress' ? 0.62 : 0} label="Sample" duration={0} className={kind === 'progress' ? 'w-[52px]' : 'w-[34px]'} />
        </span>
      )}
      <span className="flex shrink-0 items-center gap-1.5 font-semibold whitespace-nowrap">
        {count !== null ? <><span className="font-medium text-muted-foreground">Starting in</span><DotMatrix text={String(count)} className="h-[12px]" /></> : <DotMatrix text={time} className="h-[12px]" />}
      </span>
      {smoke && (
        <BorderBeam size="pulse-inner" colorVariant="mono" strength={0.4} css={SMOKE_EASE} brightness={light ? 0.5 : undefined} style={light ? ({ '--beam-stroke-opacity': 9, '--beam-inner-opacity': 0.75 } as CSSProperties) : undefined}
          duration={3.4} theme={light ? 'light' : 'dark'} borderRadius={22} active={moving && over} className="pointer-events-none absolute inset-0">
          <div className="h-full w-full rounded-[22px]" />
        </BorderBeam>
      )}
    </span>
  )
}

export const bubbleChoices = [
  { id: 'circle', label: 'Circle' },
  { id: 'runner', label: 'Runner' },
  { id: 'progress', label: 'Runner as progress' },
  { id: 'saber', label: 'Lightsaber' }
].map((one) => ({ ...one, show: <span className="absolute inset-0 flex items-center px-2"><MiniBubble kind={one.id as 'circle'} goal={one.id === 'circle' || one.id === 'saber' ? 'Essay' : ''} className="w-full" /></span> }))

/**
 * The count in, played on asking: 5, 4, 3, 2, 1 with a tick each (heard with
 * Sounds on), then the clock starts. Off, it starts at once. Played once by
 * itself when the switch is turned on.
 */
export function CountSample({ on }: { on: boolean }): React.JSX.Element {
  const [count, setCount] = useState<number | null>(null)
  const [time, setTime] = useState(0)
  const [running, setRunning] = useState(false)
  // The value last seen: it plays only on a real change, never on a first run
  // (twice in the development build, which a first-run flag let through).
  const last = useRef(on)
  const play = (): void => {
    setRunning(true)
    setTime(0)
    if (on) setCount(5)
    else (chime('on'), setCount(null))
  }
  useEffect(() => {
    if (last.current === on) return
    last.current = on
    if (on) play()
  }, [on]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (count === null) return
    if (count === 0) return void (chime('on'), setCount(null))
    chime('tick')
    const next = setTimeout(() => setCount(count - 1), 1000)
    return () => clearTimeout(next)
  }, [count])
  // The clock, once started, for a few seconds.
  useEffect(() => {
    if (!running || count !== null) return
    if (time >= 4) return void setRunning(false)
    const next = setTimeout(() => setTime((t) => t + 1), 1000)
    return () => clearTimeout(next)
  }, [running, count, time])
  return (
    <div data-preview="count-in" className="mt-3 flex flex-wrap items-center gap-3">
      <MiniBubble count={count} time={time ? `24:${String(60 - time).padStart(2, '0')}` : '25:00'} className="w-60 max-w-full" />
      <Button variant="outline" size="sm" onClick={play} disabled={count !== null}>{count !== null ? 'Counting…' : on ? 'Play the count' : 'Play a start'}</Button>
    </div>
  )
}

// --- Pictures ---------------------------------------------------------------------

/** A picture as it sits in a note: framed or not, tilting or not, its caption riding with the pointer or not. */
export function PictureSample({ tilt = false, follow = false, frame, caption = 'Harbour at dawn', className = '' }: { tilt?: boolean; follow?: boolean; frame?: string; caption?: string | null; className?: string }): React.JSX.Element {
  const lean = useTilt(6, 1.015)
  const label = useFollowLabel({ wrap: true, most: 3 })
  const [riding, setRiding] = useState(false)
  lean.onFlat(() => undefined)
  return (
    <span data-picture-sample className={`flex shrink-0 flex-col items-end gap-1 ${className}`}>
      <span className="relative block"
        onPointerMove={(event) => {
          if (tilt) lean.lean(event, event.currentTarget)
          if (follow && caption && event.pointerType === 'mouse') {
            label.measure(caption)
            label.follow(event.clientX, event.clientY)
            setRiding(true)
          }
        }}
        onPointerLeave={() => (lean.flat(), label.hide(), setRiding(false))}>
        <motion.span className="block" style={{ rotateX: lean.x, rotateY: lean.y, scale: lean.grow, transformPerspective: 700 }}>
          <img src={PICTURE} alt="" draggable={false} className="block h-[60px] w-[84px] object-cover"
            style={frame ? { padding: 4, background: frame, borderRadius: 9, boxShadow: '0 1px 2px rgb(0 0 0 / 0.14), 0 8px 20px -8px rgb(0 0 0 / 0.35)' } : { borderRadius: 4 }} />
        </motion.span>
      </span>
      {caption && <span className={`text-meta text-muted-foreground italic transition-opacity duration-150 ${riding ? 'opacity-0' : ''}`}>{caption}</span>}
      {caption && label.label(caption)}
    </span>
  )
}

/** The postcard's border as the theme's Auto would draw it, worked out the way main.css does. */
const autoPostcard = (): string => {
  const root = document.documentElement
  // Brutal's is the ink; Paper keeps the theme's own print, as Soft does.
  if (root.dataset.style === 'brutal') return 'var(--foreground)'
  return root.classList.contains('light') || root.classList.contains('paper') || root.hasAttribute('data-light')
    ? 'color-mix(in oklab, white 88%, var(--popover))' : 'color-mix(in oklab, white 84%, var(--background))'
}
export const POSTCARD_BORDERS: Record<string, () => string> = {
  auto: autoPostcard, white: () => '#fff', cream: () => '#f3ead6', black: () => '#18181a', accent: () => 'var(--primary)'
}
export const postcardChoices = (): { id: string; label: string; show: ReactNode }[] =>
  [['auto', 'Auto'], ['white', 'White'], ['cream', 'Cream'], ['black', 'Black'], ['accent', 'Accent']].map(([id, label]) => ({
    id, label, show: <span className="absolute inset-0 grid place-items-center bg-accent/40"><img src={PICTURE} alt="" draggable={false} className="h-[46px] w-[62px] object-cover" style={{ padding: 3, background: POSTCARD_BORDERS[id](), borderRadius: 7, boxShadow: '0 1px 2px rgb(0 0 0 / 0.14), 0 6px 14px -6px rgb(0 0 0 / 0.35)' }} /></span>
  }))

/** The hands “Handwriting” offers (main.css, data-hand), each tile writing a line in its own face. */
const HANDS: [id: string, label: string, family: string][] = [
  ['caveat', 'Caveat', "'Caveat'"], ['dancing', 'Dancing Script', "'Dancing Script'"], ['kalam', 'Kalam', "'Kalam'"],
  ['patrick', 'Patrick Hand', "'Patrick Hand'"], ['nanum', 'Nanum Pen Script', "'Nanum Pen Script'"], ['aurore', 'La Belle Aurore', "'Haligtree Signature'"]
]
export const handChoices = (): { id: string; label: string; show: ReactNode }[] =>
  HANDS.map(([id, label, family]) => ({
    id, label, show: <span className="absolute inset-0 grid place-items-center px-2 text-center text-[1.2rem] leading-tight text-foreground/85" style={{ fontFamily: `${family}, serif` }}>Lines worth keeping</span>
  }))

/** "Lines" and "Emoji" icons, each as a few of the sidebar's rows would show. */
/** Settings › Folders: each look as it is, closed and open, beside a name, as the sidebar draws them. */
export const folderChoices = [
  { id: 'mac', label: 'Mac' },
  { id: 'outline', label: 'Line' },
  { id: 'drawn', label: 'Drawn' }
].map((one) => ({
  ...one,
  show: (
    <span data-folders-sample={one.id} className="absolute inset-0 m-auto flex size-fit flex-col items-start gap-2 text-[0.7059rem] leading-none text-foreground">
      <span className="flex items-center gap-2"><span className="flex w-4 justify-center"><FolderMark icon={null} color={null} className="h-[0.6875rem] w-3.5" /></span>Reading</span>
      <span className="flex items-center gap-2"><span className="flex w-4 justify-center"><FolderMark icon={null} color={null} open className="h-[0.6875rem] w-3.5" /></span>Writing</span>
    </span>
  )
}))

/** Settings › Contents style: the rail, its light moving down a short page as you would read it, and the lines. */
const TOC_SAMPLE = [{ level: 2, text: 'Why it matters' }, { level: 3, text: 'Measuring' }, { level: 3, text: 'Tracing' }, { level: 2, text: 'Results' }]
function RailSample(): React.JSX.Element {
  const [at, setAt] = useState(1)
  const lit = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (still()) return
    const turn = setInterval(() => setAt((n) => (n + 1) % TOC_SAMPLE.length), 1400)
    return () => clearInterval(turn)
  }, [])
  return (
    <span className="absolute inset-0 grid place-items-center">
      <span className="tiptap-toc mf-page-toc mf-rail mf-toc-sample"><span className="tiptap-toc-list">
        <TocRail entries={TOC_SAMPLE} active={at} keyed={null} activeRef={lit} rowId={(n) => `toc-sample-${n}`} scroller={null} />
      </span></span>
    </span>
  )
}
export const tocChoices = [
  { id: 'rail', label: 'Rail', said: 'One line, lit to where you read', show: <RailSample /> },
  { id: 'lines', label: 'Lines', said: 'A short rule a heading', show: (
    <span className="absolute inset-0 m-auto flex size-fit flex-col items-end gap-2">
      {[20, 12, 12, 20].map((width, n) => <span key={n} className={`h-0.5 rounded-full bg-current ${n === 1 ? 'text-foreground' : 'text-foreground/40'}`} style={{ width }} />)}
    </span>
  ) }
]

export const menuIconChoices = (): { id: string; label: string; show: ReactNode }[] =>
  [{ id: 'lines', label: 'Lines' }, { id: 'emoji', label: 'Emoji' }].map((one) => ({
    ...one,
    show: (
      <span data-menu-icons-sample={one.id} className="absolute inset-0 m-auto flex size-fit flex-col items-start gap-1.5 text-[0.7059rem] leading-none text-foreground">
        {SECTIONS.filter((place) => ['inbox', 'day', 'nuggets'].includes(place.id)).map((place) => (
          <span key={place.id} className="flex items-center gap-2">
            {one.id === 'emoji' ? <span className="mf-emoji-icon flex size-3.5 items-center justify-center text-[0.8125rem]">{place.emoji}</span> : <place.icon className="size-3.5 text-muted-foreground" />}
            {place.label}
          </span>
        ))}
      </span>
    )
  }))

/** A few of the sidebar's pages, as the sidebar draws them: in their own colours, or all in one with "Coloured icons" off. */
export function IconColourSample(): React.JSX.Element {
  return (
    <span aria-hidden data-icon-colour-sample className="flex items-center gap-2.5 rounded-lg border px-2.5 py-1.5 shadow-xs">
      {SECTIONS.filter((one) => ['inbox', 'day', 'nuggets', 'today', 'calendar'].includes(one.id)).map((place) => <PlaceIcon key={place.id} place={place} full />)}
    </span>
  )
}

/** "Soft" and "Rich" highlights, each a line of words marked at its own weight in this theme's colours. */
const HIGHLIGHT_WEIGHT: Record<string, [light: number, dark: number]> = { soft: [28, 42], rich: [58, 70] }
const Marked = ({ hue, weight, children }: { hue: string; weight: number; children: ReactNode }): React.JSX.Element => (
  <mark className="rounded-[3px] px-0.5 text-inherit" style={{ background: `color-mix(in srgb, var(--tt-color-text-${hue}) ${weight}%, transparent)` }}>{children}</mark>
)
export const highlightChoices = (dark: boolean): { id: string; label: string; show: ReactNode }[] =>
  [{ id: 'soft', label: 'Soft' }, { id: 'rich', label: 'Rich' }].map((one) => {
    const weight = HIGHLIGHT_WEIGHT[one.id][dark ? 1 : 0]
    return {
      ...one,
      show: (
        <span data-hl-sample={one.id} className="absolute inset-0 m-auto flex size-fit flex-col items-start gap-1.5 text-[0.7647rem] leading-none text-foreground">
          <span><Marked hue="yellow" weight={weight}>kept</Marked> and <Marked hue="green" weight={weight}>found</Marked></span>
          <span><Marked hue="blue" weight={weight}>read</Marked> <Marked hue="pink" weight={weight}>again</Marked></span>
        </span>
      )
    }
  })

/** A #tag chip in one look, drawn as itself whatever the app's look is now, so both choices show side by side. */
const SampleTag = ({ look, tag, hue }: { look: string; tag: string; hue: string }): React.JSX.Element =>
  look === 'dot' ? (
    <span className="flex items-center gap-1.5 rounded-full py-0.5 pr-2 pl-1.5 text-foreground shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--foreground)_20%,transparent)]">
      <span className="size-1.5 rounded-full shrink-0" style={{ background: `var(--tt-color-text-${hue})` }} />#{tag}
    </span>
  ) : (
    <span className="rounded-full px-2 py-0.5" style={{ background: `var(--mf-chip-bg-${hue})`, color: `var(--mf-chip-ink-${hue})` }}>#{tag}</span>
  )

/** How a #tag chip looks, each choice drawn with two chips of its own. */
export const tagLookChoices = [
  { id: 'solid', label: 'Solid' },
  { id: 'dot', label: 'Dot' }
].map((one) => ({
  ...one,
  show: (
    <span data-tag-look-sample={one.id} className="absolute inset-0 flex flex-wrap items-center justify-center gap-1.5 px-2 text-[0.7059rem] leading-none">
      <SampleTag look={one.id} tag="reading" hue="blue" />
      <SampleTag look={one.id} tag="ideas" hue="green" />
    </span>
  )
}))

/** The paper a note's page is written on, each choice drawn as a swatch of itself. */
export const paperChoices = [
  { id: 'plain', label: 'Plain' },
  { id: 'dots', label: 'Dots' },
  { id: 'grid', label: 'Grid' }
].map((one) => ({ ...one, show: <span data-paper-sample={one.id} className="mf-paper absolute inset-0" /> }))

export const linkChoices = [
  { id: 'fill', label: 'Fill' },
  { id: 'whole', label: 'Whole' }
].map((one) => ({
  ...one,
  show: (
    <span className="absolute inset-1.5 flex overflow-hidden rounded-md border bg-popover">
      {/* A tall picture in a wide box: cropped to fill it, or whole with its own colours blurred either side. */}
      <span className="relative flex w-[52%] shrink-0 justify-center overflow-hidden bg-muted">
        {one.id === 'whole' && <img src={OTHER_PICTURE} alt="" draggable={false} className="absolute inset-0 size-full scale-125 object-cover opacity-70 blur-[6px]" />}
        <img src={OTHER_PICTURE} alt="" draggable={false} className={`relative h-full object-cover ${one.id === 'fill' ? 'w-full object-[50%_30%]' : 'aspect-[3/4] w-auto shadow-[0_0_6px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent)]'}`} />
      </span>
      <span className="flex flex-1 flex-col justify-center gap-1 px-2">
        <span className="block h-[3px] w-[80%] rounded-full bg-foreground/60" />
        <span className="block h-[3px] w-[55%] rounded-full bg-foreground/25" />
      </span>
    </span>
  )
}))

/** Citation styles, each tile the same work written its way: the cite in the words, and its entry in the list. */
const SAMPLE_WORK = { work: 'Frankenstein', authors: 'Mary Shelley', year: '1831', publisher: 'Henry Colburn', page: '82' }
export const citeStyleChoices = STYLES.map((one) => ({
  id: one.id,
  label: one.label,
  show: (
    <span data-cite-sample={one.id} className="absolute inset-1.5 flex flex-col justify-center gap-0.5 overflow-hidden rounded-md border bg-popover px-2 text-left text-[0.6471rem] leading-tight">
      <span className="text-foreground">…a new life {inText(SAMPLE_WORK, one.id)}.</span>
      <span className="truncate text-muted-foreground">{entry({ ...SAMPLE_WORK, page: '' }, one.id).map((run, at) => (run.italic ? <em key={at}>{run.text}</em> : run.text))}</span>
    </span>
  )
}))
export const citeModeChoices = MODES.map((one) => ({
  id: one.id,
  label: one.label,
  show: (
    <span data-cite-mode-sample={one.id} className="absolute inset-1.5 flex flex-col justify-between overflow-hidden rounded-md border bg-popover px-2 py-1.5 text-left text-[0.6471rem] leading-tight">
      <span className="text-foreground">…a new life{one.id === 'in-text' ? ' (Shelley, 1831).' : <><sup>1</sup>.</>}</span>
      {/* A footnote at the page's foot, an endnote after a line that says the piece has ended. */}
      {one.id === 'in-text' ? <span className="h-[3px] w-[60%] rounded-full bg-foreground/20" />
        : <span className={`flex flex-col gap-0.5 ${one.id === 'endnote' ? 'border-t border-dashed border-foreground/25 pt-0.5' : 'border-t border-foreground/15 pt-0.5'}`}><span className="text-muted-foreground"><sup>1</sup> Shelley, <em>Frankenstein</em></span></span>}
    </span>
  )
}))

// --- Small samples beside a switch -----------------------------------------------

/** Three cards arriving one after another, eased in: replayed as the switch changes and each time the pointer comes onto its row. Off, they are simply there. */
const MOTION_CARDS = [{ word: 'Note', tint: 'gray' }, { word: 'Gem', tint: 'pink' }, { word: 'Task', tint: 'green' }]
export function MotionSample({ on }: { on: boolean }): React.JSX.Element {
  const cards = useRef<HTMLSpanElement>(null)
  const play = (): void => {
    const still = !on || matchMedia('(prefers-reduced-motion: reduce)').matches
    if (still) return
    ;[...(cards.current?.children ?? [])].forEach((card, index) =>
      (card as HTMLElement).animate([{ opacity: 0, transform: 'translateY(8px) scale(0.97)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: index * 70, easing: EASING, fill: 'backwards' }))
  }
  useEffect(play, [on]) // eslint-disable-line react-hooks/exhaustive-deps
  useRowEnter(cards, play)
  return (
    // Three small cards with real words on them, the kinds a list shows, rising in one after another: three blank grey
    // squares were a preview of nothing (3 Dec). Off, they are simply there when pointed at.
    <span ref={cards} data-preview="motion" className="flex h-9 items-center gap-1 rounded-md border bg-background px-1.5">
      {MOTION_CARDS.map((one) => (
        <span key={one.word} className="flex h-6 items-center gap-1 rounded-[4px] border bg-card px-1.5 text-[0.6875rem] leading-none text-foreground shadow-[0_1px_1px_rgb(0_0_0/0.06)]">
          <span className="size-1.5 shrink-0 rounded-full" style={{ background: `var(--tt-color-text-${one.tint})` }} />{one.word}
        </span>
      ))}
    </span>
  )
}

/** A private note's title in a list: blurred until pointed at, with Blurring on (it follows the real switch). */
export const BlurSample = (): React.JSX.Element => (
  <span data-preview="blur" data-private className="flex h-9 cursor-default items-center gap-2 rounded-md border bg-background px-2.5 text-control">
    <span className="size-1.5 shrink-0 rounded-full bg-[var(--tt-color-text-purple)]" />
    <span className="private-text whitespace-nowrap">Gift ideas for Sam</span>
  </span>
)

/** A private note's row, opening on the Mac's check (Touch ID, Mac only) or, with the lock off, straight away. */
export const LockSample = ({ on }: { on: boolean }): React.JSX.Element => (
  <span data-preview="lock" className="flex h-9 items-center gap-2 rounded-md border bg-background px-2.5 text-control">
    <span className="size-1.5 shrink-0 rounded-full bg-[var(--tt-color-text-purple)]" />
    <span className="private-text whitespace-nowrap text-muted-foreground" data-private>Gift ideas for Sam</span>
    <span className="ml-1 whitespace-nowrap text-meta text-muted-foreground transition-opacity duration-200">{on ? 'Touch ID first' : 'Opens at once'}</span>
  </span>
)

/** A checklist line struck through by hand and a day ringed, written with the pen again each time the switch turns. */
export const MarksSample = ({ on }: { on: boolean }): React.JSX.Element => (
  <span key={String(on)} data-preview="marks" className="flex h-9 items-center gap-3 rounded-md border bg-background px-2.5 text-control text-foreground">
    <Struck seed="settings-sample" draw={on}>Water the plants</Struck>
    <Circled seed="settings-day" draw={on} ink="var(--tt-brand-color-400)">12</Circled>
  </span>
)

/** A row in a list, its first picture at its end, or not. */
export const ListPictureSample = ({ on }: { on: boolean }): React.JSX.Element => (
  <span data-preview="list-picture" className="flex h-9 w-48 items-center gap-2 rounded-md border bg-background pr-1.5 pl-2.5 text-control">
    <span className="size-1.5 shrink-0 rounded-full bg-[var(--tt-color-text-blue)]" />
    <span className="min-w-0 flex-1 truncate">Weekend in Lisbon</span>
    {on && <img src={PICTURE} alt="" draggable={false} className="size-6 shrink-0 rounded-[4px] object-cover" />}
  </span>
)

/** How far through the day, as beads or a bar, as the menu bar's menu draws it. */
export const TempusSample = ({ dots }: { dots: boolean }): React.JSX.Element => (
  <span data-preview="tempus" className="flex h-9 items-center gap-2 rounded-md border bg-background px-2.5 text-control text-foreground">
    Day
    {dots ? (
      <span className="flex gap-[0.1765rem]">{Array.from({ length: 10 }, (_, i) => <span key={i} className={`size-[0.2941rem] rounded-full ${i < 6 ? 'bg-foreground' : 'bg-foreground/20'}`} />)}</span>
    ) : (
      <span className="relative block h-[5px] w-[67px] overflow-hidden rounded-full bg-foreground/15"><span className="absolute inset-y-0 left-0 w-[60%] rounded-full bg-foreground" /></span>
    )}
    <span className="text-muted-foreground tabular-nums">60%</span>
  </span>
)

/** Today's lines over its list, small: "2 of 5 done" with its bar, and the day's hours. Faded while they are off. */
export const DayHintsSample = ({ on }: { on: boolean }): React.JSX.Element => (
  <span data-preview="day-hints" className={`flex h-9 flex-col justify-center gap-[0.1765rem] rounded-md border bg-background px-2.5 text-[0.6471rem] leading-none font-medium tabular-nums text-foreground transition-opacity duration-200 ${on ? '' : 'opacity-40'}`}>
    <span className="flex items-center gap-1.5">2 of 5 done<span className="w-[28px]"><ProgressBar edge silent value={0.4} label="2 of 5 done" thick={3} duration={0} /></span></span>
    <span style={{ color: 'var(--tt-color-text-orange)' }}>2 h planned, 4 h left</span>
  </span>
)

/** Home's four bars of time gone, small: the day, the week, the month and the year. Faded while it is off. */
export const TimeGoneSample = ({ on }: { on: boolean }): React.JSX.Element => (
  <span data-preview="home-time-gone" className={`flex h-9 items-center gap-2 rounded-md border bg-background px-2.5 text-[0.6471rem] text-muted-foreground transition-opacity duration-200 ${on ? '' : 'opacity-40'}`}>
    {([['D', 60], ['W', 40], ['M', 70], ['Y', 80]] as const).map(([name, share]) => (
      <span key={name} className="flex flex-col items-center gap-[0.1765rem] leading-none">
        <span className="flex h-[4px] w-[22px] items-center"><ProgressBar edge silent value={share / 100} label={`${share}% gone`} thick={4} duration={0} className="w-full" /></span>
        {name}
      </span>
    ))}
  </span>
)

/** A heading with its arrow, folded or not: on, the arrow is there and its lines can fold away; off, no arrow. */
export const FoldSample = ({ on }: { on: boolean }): React.JSX.Element => (
  <span data-preview="fold" className="flex h-9 w-40 items-center gap-1 rounded-md border bg-background px-2 text-control font-semibold text-foreground">
    <span aria-hidden className={`inline-block w-3 text-[0.5882rem] text-muted-foreground transition-opacity duration-200 ${on ? '' : 'opacity-0'}`}>▸</span>
    Chapter one
    <span className={`ml-1 flex flex-col gap-[0.1765rem] transition-opacity duration-200 ${on ? 'opacity-25' : ''}`}>
      <span className="block h-[2px] w-8 rounded-full bg-foreground/50" />
      <span className="block h-[2px] w-6 rounded-full bg-foreground/50" />
    </span>
  </span>
)

/**
 * Three lines of a note and their numbers in the margin: on, the numbers (relative: counted out from the middle line,
 * which keeps its own); off, the lines alone. `both`: the two looks side by side, the one chosen in ink and the other
 * in faded ink (“Relative”).
 */
export const LineNumbersSample = ({ on, relative, both = false }: { on: boolean; relative: boolean; both?: boolean }): React.JSX.Element => (
  <span data-preview={both ? 'relative-lines' : 'line-numbers'} data-on={on || undefined} data-relative={relative || undefined} className="flex h-9 w-40 flex-col justify-center gap-px rounded-md border bg-background px-2">
    {([[12, 1, 64], [13, 13, 88], [14, 1, 48]] as const).map(([number, away, width], i) => (
      <span key={number} className="flex items-center gap-1.5">
        {/* The type ramp's smallest size, 11px, the three rows a pixel apart so the sample keeps its 36px. */}
        {(both ? [false, true] : [relative]).map((counted) => (
          <span key={String(counted)} data-chosen={(both && counted === relative) || undefined} className={`w-4 text-right text-[0.6471rem] leading-none tabular-nums transition-opacity duration-200 ${both ? (counted === relative ? 'text-foreground' : 'text-muted-foreground') : i === 1 ? 'text-(--mf-muted-strong)' : 'text-muted-foreground'} ${on ? '' : 'opacity-0'}`}>{counted ? away : number}</span>
        ))}
        <span className="block h-[2px] rounded-full bg-foreground/40" style={{ width }} />
      </span>
    ))}
  </span>
)

/** Where `2j` lands from the line above these three: on, the line the margin marks 2, past a paragraph's wrapped second row; off, that row. */
export const LineJumpSample = ({ on }: { on: boolean }): React.JSX.Element => (
  <span data-preview="line-jumps" data-on={on || undefined} className="flex h-9 w-40 items-center gap-2 rounded-md border bg-background px-2">
    <span className="flex gap-0.5"><Kbd>2</Kbd><Kbd>j</Kbd></span>
    <span className="flex flex-col justify-center gap-px">
      {([['1', 64], ['', 32], ['2', 48]] as const).map(([number, width], i) => (
        <span key={i} className="flex items-center gap-1.5">
          <span className="w-4 text-right text-[0.6471rem] leading-none tabular-nums text-muted-foreground">{number}</span>
          <span className="relative block h-[2px] rounded-full bg-foreground/40" style={{ width }}>
            {i === (on ? 2 : 1) && <span className="absolute -top-1 left-0 h-2.5 w-1.5 rounded-[1px] bg-(--tt-cursor-color)" />}
          </span>
        </span>
      ))}
    </span>
  </span>
)

/** A video and a line being written under it: on, the video shows paused and the line starts with its time; off, it plays on and the line is plain. */
export const TypePauseSample = ({ on }: { on: boolean }): React.JSX.Element => (
  <span data-preview="type-pause" data-on={on || undefined} className="flex h-9 w-40 items-center gap-2 rounded-md border bg-background px-2 text-control text-foreground">
    <span aria-hidden className="flex h-5 w-7 shrink-0 items-center justify-center rounded-[4px] bg-foreground/80 text-[0.5294rem] text-background">{on ? '❙❙' : '▶'}</span>
    <span className="truncate">{on && <span className="text-primary underline decoration-primary/40 underline-offset-2">[4:05]</span>} tides turn</span>
  </span>
)

/** A misspelt word as that place shows it: on, its soft squiggle; off, the word left plain. */
export const SpellSample = ({ on, words }: { on: boolean; words: string }): React.JSX.Element => (
  <span data-preview="spell" data-on={on || undefined} className="flex h-9 w-40 items-center justify-center rounded-md border bg-background px-2.5 text-control text-foreground">
    <span className="underline decoration-wavy decoration-1 underline-offset-[3px] transition-[text-decoration-color] duration-200"
      style={{ textDecorationColor: on ? 'color-mix(in oklab, var(--tt-cursor-color) 55%, transparent)' : 'transparent' }}>{words}</span>
  </span>
)

/** A line with a date in it: on, the date is lit and its day said under it; off, plain words. */
export const DatesSample = ({ on }: { on: boolean }): React.JSX.Element => (
  <span data-preview="dates-lit" data-on={on || undefined} className="flex h-9 w-40 items-center justify-center rounded-md border bg-background px-2 text-control text-foreground">
    {/* One run of words: as two flex items, the space between them was dropped ("dueFriday"). */}
    <span>Essay due <span className={`transition-colors duration-200 ${on ? 'mf-date-word' : ''}`}>Friday 3pm</span></span>
  </span>
)

/** A note's last line and, on, the quiet offer under it; off, nothing under it. */
export const OffersSample = ({ on }: { on: boolean }): React.JSX.Element => (
  <span data-preview="offers" data-on={on || undefined} className="flex h-9 w-40 flex-col justify-center gap-1 rounded-md border bg-background px-2">
    <span className="block h-[2px] w-[80%] rounded-full bg-foreground/30" />
    <span className={`flex items-center gap-1 rounded-[4px] border px-1 text-[0.5294rem] leading-[0.7647rem] text-muted-foreground transition-opacity duration-200 ${on ? '' : 'opacity-0'}`}>
      <b className="font-medium text-foreground">Names “Stoicism”.</b> Link it
    </span>
  </span>
)

/** A note's last lines and, on, the bar at its foot for a thought for later; off, the page alone. */
export const ThoughtBarSample = ({ on }: { on: boolean }): React.JSX.Element => (
  <span data-preview="thought-bar" data-on={on || undefined} className="flex h-9 w-40 flex-col justify-end gap-1 overflow-hidden rounded-md border bg-background px-2 pb-1">
    <span className="block h-[2px] w-[90%] rounded-full bg-foreground/30" />
    <span className="block h-[2px] w-[60%] rounded-full bg-foreground/30" />
    <span className={`flex items-center rounded-full border px-1.5 text-[0.5294rem] leading-[0.7647rem] text-muted-foreground transition-[opacity,translate] duration-200 ${on ? '' : 'translate-y-1 opacity-0'}`}>A thought for later…</span>
  </span>
)

/** The top bar once a note has scrolled: its first line there, faintly, or the bar left plain. */
export const TitleTopSample = ({ on }: { on: boolean }): React.JSX.Element => (
  <span data-preview="title-top" className="flex h-9 w-40 flex-col overflow-hidden rounded-md border bg-background">
    <span className="flex h-3.5 shrink-0 items-center border-b px-1.5 text-[0.5294rem] leading-none text-muted-foreground">
      <span className={`transition-opacity duration-200 ${on ? '' : 'opacity-0'}`}>Weekend in Lisbon</span>
    </span>
    <span className="flex flex-1 flex-col justify-center gap-[0.1765rem] px-1.5">
      <span className="block h-[2px] w-[85%] rounded-full bg-foreground/30" />
      <span className="block h-[2px] w-[65%] rounded-full bg-foreground/30" />
    </span>
  </span>
)

/**
 * A page being written, line after line. On, the line being typed stays in
 * the middle and the lines above slide up; off, the line walks down the page
 * and the page stays. With motion off or reduced, a still picture: the line in
 * the middle (on) or near the foot (off).
 */
export function TypewriterSample({ on }: { on: boolean }): React.JSX.Element {
  const LINE = 7
  const [line, setLine] = useState(2)
  const [quiet] = useState(() => still())
  useEffect(() => {
    if (quiet) return void setLine(on ? 2 : 3)
    setLine(on ? 2 : 0)
    const timer = setInterval(() => setLine((was) => (on ? (was >= 7 ? 2 : was + 1) : (was + 1) % 4)), 900)
    return () => clearInterval(timer)
  }, [on, quiet])
  // On: the page moves so the line sits in the middle row; off: the page rests and the line moves.
  const shift = on ? (line - 2) * LINE : 0
  const at = line
  const widths = [82, 64, 76, 58, 70, 66, 80, 60]
  return (
    <span data-preview="typewriter" className="relative flex h-9 w-28 overflow-hidden rounded-md border bg-background">
      <span className="absolute inset-x-2 top-[0.5px] flex flex-col" style={{ transform: `translateY(${-shift}px)`, transition: quiet ? undefined : 'transform 360ms var(--mf-ease)' }}>
        {/* Always as many lines (the most it shows): lines added and dropped as it played moved the page round it. */}
        {Array.from({ length: 14 }, (_, i) => (
          <span key={i} className="flex h-[7px] items-center">
            <span className={`block h-[2px] rounded-full ${i === at ? 'bg-[var(--tt-brand-color-400)]' : i < at ? 'bg-foreground/45' : 'bg-transparent'}`} style={{ width: `${widths[i % widths.length]}%` }} />
          </span>
        ))}
      </span>
      {/* Where the middle of the page is: the line stays on it while this is on. */}
      <span aria-hidden className={`absolute inset-x-0 top-1/2 h-[7px] -translate-y-1/2 bg-foreground/[0.06] transition-opacity duration-200 ${on ? 'opacity-100' : 'opacity-0'}`} />
    </span>
  )
}

/**
 * A page being written with the caret walking down it: on, every line but the
 * one being written is faint; off, all of it is in full ink. Still with motion off.
 */
export function DimLinesSample({ on }: { on: boolean }): React.JSX.Element {
  const [at, setAt] = useState(1)
  const [quiet] = useState(() => still())
  useEffect(() => {
    if (quiet) return
    const timer = setInterval(() => setAt((was) => (was + 1) % 4), 1100)
    return () => clearInterval(timer)
  }, [quiet])
  const widths = [78, 62, 84, 54]
  return (
    <span data-preview="dim-lines" className="flex h-9 w-28 flex-col justify-center gap-[0.2941rem] rounded-md border bg-background px-2">
      {widths.map((width, i) => (
        <span key={i} className="block h-[2px] rounded-full bg-foreground/70 transition-opacity duration-300" style={{ width: `${width}%`, opacity: on && i !== at ? 0.2 : 1 }} />
      ))}
    </span>
  )
}

/**
 * “Dim all but…” as a choice: a page of two paragraphs, the caret on the fourth line, and only the part each choice
 * keeps bright in full ink, the rest faded. Line: that one line. Sentence: the sentence the caret is in, from the end
 * of the line above to partway along its own. Paragraph: all three lines of the second paragraph. Nothing: all of it.
 * The four tiles drew the same caret walking down the same lines, so Line, Sentence and Paragraph looked alike (the
 * owner, 15 Dec: "lacking example").
 */
export type DimPart = 'off' | 'line' | 'sentence' | 'paragraph'
/** Each line's sentences as [from, to] in % of the width, with the paragraph and sentence (by index) it belongs to. */
const DIM_PAGE: { para: number; pieces: { from: number; to: number; sentence: number }[] }[] = [
  { para: 0, pieces: [{ from: 0, to: 46, sentence: 0 }, { from: 50, to: 88, sentence: 1 }] },
  { para: 0, pieces: [{ from: 0, to: 60, sentence: 1 }] },
  { para: 1, pieces: [{ from: 0, to: 40, sentence: 2 }, { from: 44, to: 100, sentence: 3 }] },
  { para: 1, pieces: [{ from: 0, to: 38, sentence: 3 }, { from: 42, to: 86, sentence: 4 }] },
  { para: 1, pieces: [{ from: 0, to: 52, sentence: 4 }] }
]
/** Where the caret is: the fourth line, inside the sentence that began on the line above. */
const DIM_CARET = { line: 3, at: 26, sentence: 3, para: 1 }
export function DimPartSample({ part }: { part: DimPart }): React.JSX.Element {
  const bright = (line: number, sentence: number, para: number): boolean =>
    part === 'off' || (part === 'line' ? line === DIM_CARET.line : part === 'sentence' ? sentence === DIM_CARET.sentence : para === DIM_CARET.para)
  return (
    <span data-dim-sample={part} className="absolute inset-0 flex flex-col justify-center px-3">
      {DIM_PAGE.map((line, i) => (
        <span key={i} className={`relative block h-[7px] ${i === 2 ? 'mt-[5px]' : ''}`}>
          {line.pieces.map((piece) => (
            <span key={piece.from} data-bright={bright(i, piece.sentence, line.para) || undefined}
              className={`absolute top-[2.5px] h-[2px] rounded-full ${bright(i, piece.sentence, line.para) ? 'bg-foreground/75' : 'bg-foreground/15'}`}
              style={{ left: `${piece.from}%`, width: `${piece.to - piece.from}%` }} />
          ))}
          {i === DIM_CARET.line && <span aria-hidden className="absolute top-0 h-[7px] w-px bg-[var(--tt-brand-color-400)]" style={{ left: `${DIM_CARET.at}%` }} />}
        </span>
      ))}
    </span>
  )
}

// A desktop picture for the sticky samples: bright, so what each material does to it shows.
const WALL = 'linear-gradient(135deg, #5b7fd4 0%, #b77fc0 45%, #f2a65e 100%)'
const NOTE_LINES = (ink: string): React.JSX.Element => (
  <span className="flex flex-col gap-[0.1765rem] p-1.5">
    <span className="block h-[2px] w-[80%] rounded-full" style={{ background: ink }} />
    <span className="block h-[2px] w-[60%] rounded-full" style={{ background: ink }} />
    <span className="block h-[2px] w-[70%] rounded-full" style={{ background: ink }} />
  </span>
)
/** Your own desktop picture (main/frost.ts), read once for the material previews; the made-up one until it comes, or when it can't be read. */
let wallpaper: Promise<string | null> | null = null
function useWallpaper(): string {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    void (wallpaper ??= window.api?.wallpaper?.() ?? Promise.resolve(null)).then((one) => live && setUrl(one), () => undefined)
    return () => void (live = false)
  }, [])
  return url ? `center / cover no-repeat url("${url}")` : WALL
}
/**
 * A sticky on your desktop in each material, drawn over your own desktop picture: paper is the note's own colour,
 * solid, nothing showing through; glass is the Mac's window glass, your desktop showing through it, blurred.
 */
function Sticky({ made }: { made: 'paper' | 'glass' }): React.JSX.Element {
  const desk = useWallpaper()
  return (
    <span className="absolute inset-0" style={{ background: desk }}>
      <span className="absolute top-2.5 left-1/2 block h-12 w-16 -translate-x-1/2 overflow-hidden rounded-[5px] shadow-[0_6px_14px_-4px_rgb(0_0_0/0.45)]" style={{ background: made === 'paper' ? '#f6e7a6' : undefined }}>
        {made === 'glass' && <span className="absolute -inset-4 blur-[8px] saturate-150" style={{ background: desk }} />}
        {made === 'glass' && <span className="absolute inset-0 bg-[rgb(255_255_255/0.22)] ring-1 ring-white/40 ring-inset" />}
        <span className="relative block">{NOTE_LINES(made === 'glass' ? 'rgb(20 20 28 / 0.75)' : 'rgb(40 34 25 / 0.6)')}</span>
      </span>
    </span>
  )
}
export const stickyChoices = [
  { id: 'paper', label: 'Paper', said: 'Solid, in the note’s own colour.' },
  { id: 'glass', label: 'Glass', said: 'Your desktop shows through, blurred.' }
].map((one) => ({ ...one, show: <Sticky made={one.id as 'paper'} /> }))

export type DeskLevel = 'calm' | 'balanced' | 'present'
type DeskRules = { goalBeacon: 'off' | 'sometimes' | 'always'; goalTuck: boolean; goalShowUntil: string; goalShowFrom: string; goalBetween: 'peek' | 'tuck'; goalInFocus: 'tuck' | 'peek' | 'stay'; goalPeekOut: boolean }
const DESK_BASE = { goalShowUntil: '09:00', goalShowFrom: '17:00', goalPeekOut: true } as const
export const DESK_RULES: Record<DeskLevel, DeskRules> = {
  calm: { ...DESK_BASE, goalBeacon: 'off', goalTuck: false, goalBetween: 'peek', goalInFocus: 'tuck' },
  balanced: { ...DESK_BASE, goalBeacon: 'sometimes', goalTuck: false, goalBetween: 'peek', goalInFocus: 'tuck' },
  present: { ...DESK_BASE, goalBeacon: 'always', goalTuck: true, goalBetween: 'peek', goalInFocus: 'peek' }
}
/** Which level the desk is at now, read from the settings it stands for. */
export const deskLevel = (settings: { goalBeacon?: string }): DeskLevel =>
  settings.goalBeacon === 'off' ? 'calm' : settings.goalBeacon === 'always' ? 'present' : 'balanced'

/**
 * The desk in small, as each level keeps it: the app's window, and at the screen's right edge the stack of pills
 * (Today, a goal) with a goal's card out as it comes. Pointed at, Balanced plays what happens: its card slides away and
 * out again, as it does at a pause. Calm has no card on the desk; Present has two pills at the edge and a card out.
 */
function Desk({ level }: { level: DeskLevel }): React.JSX.Element {
  const desk = useWallpaper()
  const pill = 'block h-[5px] w-6 rounded-full border border-foreground/15 bg-popover shadow-[0_1px_2px_rgb(0_0_0/0.25)]'
  return (
    <span className="absolute inset-0" style={{ background: desk }}>
      {/* The app, where you work. */}
      <span className="absolute top-2 left-2 block h-10 w-14 rounded-[4px] bg-background shadow-[0_4px_10px_-3px_rgb(0_0_0/0.4)]">{NOTE_LINES('color-mix(in oklab, var(--foreground) 45%, transparent)')}</span>
      {level !== 'calm' && (
        <span className="absolute top-2 right-1.5 flex flex-col items-end gap-[0.1765rem]">
          <span className={pill} />
          {level === 'present' && <span className={pill} />}
        </span>
      )}
      {level !== 'calm' && (
        <span data-preview-card={level}
          className={`absolute right-1.5 bottom-2 flex h-5 w-9 items-start gap-1 rounded-[4px] border border-foreground/10 bg-popover p-1 shadow-[0_3px_6px_-2px_color-mix(in_oklab,var(--mf-shadow-ink)_40%,transparent)] ${level === 'balanced' ? 'group-hover:animate-[mf-desk-pause_3.2s_ease-in-out_infinite] motion-reduce:animate-none' : ''}`}>
          <svg viewBox="0 0 10 10" className="size-2 shrink-0 -rotate-90" aria-hidden>
            <circle cx="5" cy="5" r="3.6" fill="none" stroke="currentColor" strokeOpacity={0.2} strokeWidth={1.6} />
            <circle cx="5" cy="5" r="3.6" fill="none" stroke="var(--tt-color-text-orange)" strokeWidth={1.6} strokeDasharray="14 23" />
          </svg>
          <span className="mt-0.5 block h-[2px] flex-1 rounded-full bg-foreground/50" />
        </span>
      )}
    </span>
  )
}
export const deskChoices = [
  { id: 'calm', label: 'Calm', said: 'Goal cards stay in the app, unless a goal asks for its own.' },
  { id: 'balanced', label: 'Balanced', said: 'A card comes out for a minute when you pause or come back.' },
  { id: 'present', label: 'Present', said: 'Always out: pills at the edge in the day, whole cards before 9 and after 5.' }
].map((one) => ({ ...one, show: <Desk level={one.id as DeskLevel} /> }))

// --- Where things go ------------------------------------------------------------

/** The desktop's wallpaper in the small screens: a soft wash of the accent, so a screen reads as a screen and not an empty box. */
const WALLPAPER = 'linear-gradient(160deg, color-mix(in oklab, var(--tt-brand-color-400) 22%, var(--background)), color-mix(in oklab, var(--tt-brand-color-400) 8%, var(--background)))'
/** The Mac's screen in small, for the samples of what sits on the desktop: the wallpaper under the menu bar, and whatever sits on it. */
const Screen = ({ children, notch = false }: { children?: ReactNode; notch?: boolean }): React.JSX.Element => (
  <span className="absolute inset-1.5 overflow-hidden rounded-md border" style={{ background: WALLPAPER }}>
    <span className="absolute inset-x-0 top-0 h-[5px] bg-background/70" />
    {notch && <span className="absolute top-0 left-1/2 h-[7px] w-7 -translate-x-1/2 rounded-b-[4px] bg-black" />}
    {children}
  </span>
)
/**
 * Whether the window's frame is dark (Settings › “Dark frame”), told by Settings to every small window it draws, so
 * a sample's window stands on the same ground the real one does.
 */
export const DarkFrame = createContext(true)

/**
 * Haligtree's window in small, the one drawing language for every Settings sample that shows the app (item 263): the
 * window's ground (the dark frame, or the paper's own shade) with its three buttons, the sidebar's rows on it (the row
 * you are on lit), a tab strip where a setting touches it, and the page as one raised sheet in the theme's own paper
 * and ink. The page holds the sample's own words (`children`); `Words` draws a heading and lines for it.
 */
export function Win({ children, side = true, right = false, tabs = false, sideCard = false, ribbon = false, list = false, className = 'absolute inset-1.5' }: {
  /** With `ribbon`: Writing drawn as its list (a picture and a line a row) instead of its tree. */
  list?: boolean
  children?: ReactNode
  /** The sidebar shown; `right` puts it on the right. */
  side?: boolean
  right?: boolean
  /** A tab strip over the page, the first tab open and joined to it. */
  tabs?: boolean
  /** The sidebar a card of its own instead of rows straight on the window (“Sidebar style” Island). */
  sideCard?: boolean
  /** “Notes first” (place-homes.tsx): the places a ribbon of icons on the sidebar's outer edge, the sidebar your notes' tree. */
  ribbon?: boolean
  className?: string
}): React.JSX.Element {
  const dark = useContext(DarkFrame)
  const ink = dark ? 'bg-white/40' : 'bg-foreground/25'
  return (
    <span data-win className={`${/\b(absolute|fixed|relative)\b/.test(className) ? '' : 'relative'} flex flex-col overflow-hidden rounded-md ${className}`}
      style={{ background: dark ? 'oklch(from color-mix(in oklab, var(--primary) 35%, var(--background)) calc(l * 0.3) calc(c * 0.8) h)' : 'color-mix(in oklab, var(--foreground) 7%, var(--background))' }}>
      {/* A Mac window keeps its buttons top-left whichever side the sidebar is on: over the page when it is on the right. */}
      {side && right && <span data-win-lights className="absolute top-[6px] left-[6px] z-10 flex gap-[2px]">{['#ff5f57', '#febc2e', '#28c840'].map((one) => <i key={one} className="block size-[0.1765rem] rounded-full" style={{ background: one }} />)}</span>}
      <span className={`flex min-h-0 flex-1 gap-[0.1765rem] p-[0.1765rem] ${right ? 'flex-row-reverse' : ''}`}>
        {side && (
          <span data-win-side className={`flex ${ribbon ? 'w-[34%]' : 'w-[26%]'} shrink-0 flex-col gap-[0.1765rem] rounded-[3px] px-[0.1765rem] pt-[0.1765rem] transition-[width,background-color] duration-200 ${sideCard ? 'bg-background/90' : ''}`}>
            {/* The window's three buttons, where the sidebar leaves room for them. */}
            <span className={`mb-[2px] flex items-center gap-[2px] ${right ? 'flex-row-reverse' : ''}`}>
              <span className={`flex gap-[2px] ${right ? 'invisible' : ''}`}>{['#ff5f57', '#febc2e', '#28c840'].map((one) => <i key={one} className="block size-[0.1765rem] rounded-full" style={{ background: one }} />)}</span>
            </span>
            <span className={`flex min-h-0 flex-1 gap-[0.1765rem] ${right ? 'flex-row-reverse' : ''}`}>
              {ribbon && <span data-win-ribbon className="flex shrink-0 flex-col items-center gap-[0.1765rem]">{[0, 1, 2, 3, 4].map((one) => <i key={one} className={`block size-[0.1765rem] rounded-[1px] ${one === 1 ? (sideCard ? 'bg-foreground/60' : dark ? 'bg-white/75' : 'bg-foreground/60') : sideCard ? 'bg-foreground/25' : ink}`} />)}</span>}
              <span className="flex min-w-0 flex-1 flex-col gap-[0.1765rem]">
                <span className={`-mx-[2px] block rounded-[2px] px-[2px] py-[1.5px] ${sideCard ? 'bg-foreground/10' : dark ? 'bg-white/15' : 'bg-foreground/10'}`}><span className={`block h-[2px] w-[80%] rounded-full ${sideCard ? 'bg-foreground/60' : dark ? 'bg-white/75' : 'bg-foreground/60'}`} /></span>
                {/* Notes first: the sidebar is your notes' tree, a folder open with its pages hung off a line under it. */}
                {ribbon && list ? [70, 55, 80, 65].map((w) => (
                  <span key={w} data-win-list-row className="flex items-center gap-[2px]"><i className={`block size-[0.35rem] shrink-0 rounded-[1px] ${sideCard ? 'bg-foreground/40' : dark ? 'bg-white/55' : 'bg-foreground/40'}`} /><span className={`block h-[2px] rounded-full ${sideCard ? 'bg-foreground/25' : ink}`} style={{ width: `${w}%` }} /></span>
                )) : ribbon ? (<>
                  <span className={`block h-[2px] w-[75%] rounded-full ${sideCard ? 'bg-foreground/25' : ink}`} />
                  <span data-win-tree className={`ml-[2px] flex flex-col gap-[0.1765rem] border-l-[0.5px] pl-[0.1765rem] ${sideCard ? 'border-foreground/25' : dark ? 'border-white/40' : 'border-foreground/25'}`}>
                    {[70, 55].map((w) => <span key={w} className={`block h-[2px] rounded-full ${sideCard ? 'bg-foreground/25' : ink}`} style={{ width: `${w}%` }} />)}
                  </span>
                  {[65, 80].map((w) => <span key={w} className={`block h-[2px] rounded-full ${sideCard ? 'bg-foreground/25' : ink}`} style={{ width: `${w}%` }} />)}
                </>) : [70, 85, 60, 75].map((w) => <span key={w} className={`block h-[2px] rounded-full ${sideCard ? 'bg-foreground/25' : ink}`} style={{ width: `${w}%` }} />)}
              </span>
            </span>
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col">
          {tabs && (
            <span className={`flex h-[7px] shrink-0 items-end gap-[2px] ${side && right ? 'pl-[1.0588rem]' : 'pl-[0.1765rem]'}`}>
              <span className="block h-full w-[30%] rounded-t-[2px] bg-background" />
              <span className={`mb-[2px] block h-[2px] w-[18%] rounded-full ${ink}`} />
              <span className={`mb-[2px] block h-[2px] w-[14%] rounded-full ${ink}`} />
            </span>
          )}
          <span data-win-page className={`relative min-h-0 flex-1 overflow-hidden bg-background text-foreground shadow-[0_1px_2px_color-mix(in_oklab,var(--mf-shadow-ink,#000)_25%,transparent)] ${tabs ? 'rounded-[3px] rounded-tl-none' : 'rounded-[3px]'}`}>
            {children}
          </span>
        </span>
      </span>
    </span>
  )
}

/** A page's words in small: a real heading word in the heading font, then soft lines, in a column `width` wide, centred. */
export const Words = ({ width = '80%', title = 'Notes', lines = [100, 92, 97, 70], top = 5 }: { width?: string; title?: string; lines?: number[]; top?: number }): React.JSX.Element => (
  <span className="absolute inset-x-0 flex justify-center transition-[top] duration-200" style={{ top }}>
    <span data-words-column className="flex flex-col gap-[0.1765rem] transition-[width] duration-200" style={{ width }}>
      <span className="block truncate text-[0.4118rem] leading-[0.4706rem] font-semibold" style={{ fontFamily: 'var(--mf-heading-font, var(--mf-font))' }}>{title}</span>
      {lines.map((w, i) => <span key={i} className="block h-[2px] rounded-full bg-foreground/30" style={{ width: `${w}%` }} />)}
    </span>
  </span>
)

/** Quick capture in small: a box with a line to write on. */
const Box = ({ className = '', style }: { className?: string; style?: CSSProperties }): React.JSX.Element => (
  <span className={`absolute block h-3.5 w-12 rounded-[4px] border border-foreground/30 bg-popover shadow-sm ${className}`} style={style}>
    <span className="absolute top-1/2 left-1.5 block h-[2px] w-5 -translate-y-1/2 rounded-full bg-foreground/50" />
  </span>
)
export const boxPlaceChoices = [
  { id: 'last', label: 'Where you left it', show: <Screen><Box className="bottom-2.5 left-2.5" /></Screen> },
  { id: 'top', label: 'Near the top', show: <Screen><Box className="top-3 left-1/2 -translate-x-1/2" /></Screen> },
  { id: 'centre', label: 'Middle', show: <Screen><Box className="top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" /></Screen> }
]
const Pointer = ({ className = '' }: { className?: string }): React.JSX.Element => (
  <svg viewBox="0 0 10 14" className={`absolute h-3 w-2.5 ${className}`} aria-hidden><path d="M1 1l7.5 7.5H5l2 4.2-1.6.8-2-4.3L1 11.5z" fill="var(--foreground)" stroke="var(--background)" strokeWidth="0.8" /></svg>
)
const TwoScreens = ({ on }: { on: 'left' | 'right' }): React.JSX.Element => (
  <span className="absolute inset-1.5 flex gap-1">
    {(['left', 'right'] as const).map((side) => (
      <span key={side} className="relative flex-1 overflow-hidden rounded-md border" style={{ background: WALLPAPER }}>
        <span className="absolute inset-x-0 top-0 h-[5px] bg-background/70" />
        {on === side && <Box className="top-1/2 left-1/2 w-9 -translate-x-1/2 -translate-y-1/2" />}
        {side === 'right' && <Pointer className="right-2 bottom-1.5" />}
      </span>
    ))}
  </span>
)
export const boxScreenChoices = [
  { id: 'pointer', label: 'Where the pointer is', show: <TwoScreens on="right" /> },
  { id: 'same', label: 'Where it was', show: <TwoScreens on="left" /> }
]


/** A window with a note in it, and where the session's time shows: the bubble above, a line at the note's foot, or both. */
const NoteWindow = ({ bubble, foot }: { bubble: boolean; foot: boolean }): React.JSX.Element => (
  <Screen>
    {bubble && <span className="absolute top-[9px] left-1/2 flex h-2.5 w-11 -translate-x-1/2 items-center gap-1 rounded-full bg-popover px-1 shadow-sm ring-1 ring-foreground/20"><span className="size-1.5 rounded-full shrink-0 border border-[var(--tt-brand-color-400)]" /><span className="h-[2px] flex-1 rounded-full bg-foreground/40" /></span>}
    <span className="absolute inset-x-5 top-[24px] flex flex-col gap-[0.1765rem]">
      <span className="block h-[2px] w-[80%] rounded-full bg-foreground/45" />
      <span className="block h-[2px] w-[65%] rounded-full bg-foreground/30" />
    </span>
    {foot && <span className="absolute inset-x-5 bottom-1.5 flex items-center gap-1 border-t border-foreground/15 pt-1"><span className="flex gap-[2px]">{[1, 1, 1, 0, 0].map((lit, i) => <span key={i} className={`size-[0.1765rem] rounded-full ${lit ? 'bg-[var(--tt-brand-color-400)]' : 'bg-foreground/25'}`} />)}</span><span className="ml-auto text-[0.4706rem] leading-none text-muted-foreground tabular-nums">18:24</span></span>}
  </Screen>
)
export const timerShowsChoices = [
  { id: 'bubble', label: 'The bubble', show: <NoteWindow bubble foot={false} /> },
  { id: 'note', label: 'The note', show: <NoteWindow bubble={false} foot /> },
  { id: 'both', label: 'Both', show: <NoteWindow bubble foot /> }
]
export const pillSitsChoices = [
  {
    id: 'notch', label: 'Under the notch',
    show: <Screen><span className="absolute top-0 left-1/2 flex h-[9px] w-[74px] -translate-x-1/2 items-center justify-between rounded-b-[5px] bg-black px-1"><span className="size-1.5 rounded-full shrink-0 border border-[var(--tt-brand-color-400)]" /><span className="text-[0.3529rem] leading-none font-semibold text-white">18:24</span></span></Screen>
  },
  {
    id: 'free', label: 'Where I put it',
    show: <Screen><span className="absolute right-2.5 bottom-3 flex h-3 w-14 items-center gap-1 rounded-full bg-popover px-1 shadow-sm ring-1 ring-foreground/20"><span className="size-1.5 rounded-full shrink-0 border border-[var(--tt-brand-color-400)]" /><span className="h-[2px] flex-1 rounded-full bg-foreground/40" /></span></Screen>
  }
]

/**
 * “Steps aside for the pointer”, shown: the bubble on a small screen with the pointer at rest just under it. On, it
 * has glided along the top to the corner, clear of the pointer; off, it stays over it. It glides as the switch turns.
 */
export function StepAsideSample({ on }: { on: boolean }): React.JSX.Element {
  return (
    <span data-step-aside-sample={on ? 'aside' : 'stays'} aria-hidden className="relative block h-12 w-[5.5rem] shrink-0">
      <Screen>
        <span className={`absolute top-[9px] left-1/2 flex h-2.5 w-9 items-center gap-1 rounded-full bg-popover px-1 shadow-sm ring-1 ring-foreground/20 ${still() ? '' : 'transition-transform duration-[420ms] ease-in-out'}`}
          style={{ transform: on ? 'translateX(calc(-50% - 17px))' : 'translateX(-50%)' }}>
          <span className="size-1.5 shrink-0 rounded-full border border-[var(--tt-brand-color-400)]" /><span className="h-[2px] flex-1 rounded-full bg-foreground/40" />
        </span>
        <MousePointer2 className="absolute top-[19px] left-[46px] size-2.5 fill-foreground text-foreground" />
      </Screen>
    </span>
  )
}

/** A page in the window: its column narrow, wide, or edge to edge. */
export const Column = ({ width, title = 'Notes' }: { width: string; title?: string }): React.JSX.Element => (
  <Win tabs><Words width={width} title={title} /></Win>
)
/** A page with a picture on it, as wide as each “Pictures in notes” choice draws one: one of Haligtree's own drawings. */
const PicturedPage = ({ width }: { width: string }): React.JSX.Element => (
  <Win side={false} tabs>
    <span className="absolute inset-x-2 top-[4px] flex flex-col gap-[0.1765rem]">
      <span className="block h-[2px] w-[80%] rounded-full bg-foreground/30" />
      <img src={PICTURE} alt="" draggable={false} className="block h-6 rounded-[2px] object-cover" style={{ width }} />
      <span className="block h-[2px] w-[90%] rounded-full bg-foreground/30" />
    </span>
  </Win>
)
export const pictureSizeChoices = [
  { id: 'full', label: 'Full width', show: <PicturedPage width="100%" /> },
  { id: 'medium', label: 'Medium', show: <PicturedPage width="60%" /> },
  { id: 'small', label: 'Small', show: <PicturedPage width="35%" /> }
]
/** A note in small, its title, its words, and its Properties (two quiet rows) above the words or in the right margin. */
const PropsPage = ({ beside }: { beside: boolean }): React.JSX.Element => {
  const rows = (
    <span className="flex flex-col gap-[0.1765rem] rounded-[3px] bg-foreground/[0.07] p-[0.1765rem]">
      {[0, 1].map((row) => (
        <span key={row} className="flex gap-[0.1765rem]"><span className="block h-[2px] w-[35%] rounded-full bg-foreground/35" /><span className="block h-[2px] w-[45%] rounded-full bg-[color-mix(in_oklab,var(--tt-color-text-blue)_55%,transparent)]" /></span>
      ))}
    </span>
  )
  return (
    <Win side={false} tabs>
      <span className="absolute top-[4px] left-2 flex flex-col gap-[0.1765rem] transition-[right] duration-200" style={{ right: beside ? '38%' : '0.5rem' }}>
        <span className="block truncate text-[0.4118rem] leading-[0.4706rem] font-semibold" style={{ fontFamily: 'var(--mf-heading-font, var(--mf-font))' }}>Notes</span>
        {!beside && rows}
        <span className="block h-[2px] w-[90%] rounded-full bg-foreground/30" />
        <span className="block h-[2px] w-[80%] rounded-full bg-foreground/30" />
        <span className="block h-[2px] w-[85%] rounded-full bg-foreground/30" />
      </span>
      {beside && <span className="absolute top-[10px] right-1.5 w-[30%] border-l border-foreground/15 pl-[0.1765rem]">{rows}</span>}
    </Win>
  )
}
export const propsPlaceChoices = [
  { id: 'above', label: 'Above the text', show: <PropsPage beside={false} /> },
  { id: 'beside', label: 'Beside the page', show: <PropsPage beside /> }
]
/** How much of the page each Page width takes in the small windows (also the reader's “As wide as notes”). */
/**
 * Each page width's words as a share of the note's pane, worked out from the real column (main.css: 54rem Narrow,
 * 72rem Wide, the whole pane Full, each less the editor's 4.75rem padding either side) in the owner's window, 1830
 * wide less its sidebar, about 1530. Narrow 46.5%, Wide 65.4%, Full 90.1%. Set by eye at 56, 78 and 94 they looked
 * alike (the owner, 16 Dec: "look very similar, maybe make narrow narrower").
 */
const PANE = 1530
const WORDS_OF = (column: number): string => `${(((column - 2 * 4.75 * 16) / PANE) * 100).toFixed(1)}%`
export const COLUMN_OF: Record<string, string> = { narrow: WORDS_OF(54 * 16), wide: WORDS_OF(72 * 16), full: WORDS_OF(PANE) }
export const widthChoices = [
  { id: 'narrow', label: 'Narrow', show: <Column width={COLUMN_OF.narrow} /> },
  { id: 'wide', label: 'Wide', show: <Column width={COLUMN_OF.wide} /> },
  { id: 'full', label: 'Full', show: <Column width={COLUMN_OF.full} /> }
]

/**
 * Quick capture holding one word, small, and what each “Word meanings”
 * choice does with it: the meaning under it in faint lines whenever the box
 * holds one word, the same only once the Word kind is picked, or nothing.
 */
const OneWordBox = ({ meaning, chip = false }: { meaning: boolean; chip?: boolean }): React.JSX.Element => (
  <span className="absolute inset-1.5 overflow-hidden rounded-md border bg-popover">
    <span className="absolute top-2 left-2 text-[0.625rem] leading-none font-medium text-foreground">petrichor</span>
    {meaning && <>
      <span className="absolute top-[1.15rem] left-2 h-[3px] w-14 rounded-full bg-foreground/35" />
      <span className="absolute top-[1.5rem] left-2 h-[3px] w-9 rounded-full bg-foreground/20" />
    </>}
    {chip && <span className="absolute bottom-1.5 left-2 rounded-full border border-[var(--tt-color-text-green)]/50 px-1 text-[0.5rem] leading-[0.7rem] text-[var(--tt-color-text-green)]">Word</span>}
  </span>
)
/**
 * The Dock icon as the Dock shows it, with the one red number a “Dock number” choice puts on it (Mac only: the Dock is
 * Apple's). Drawn at the Dock's own proportions: the badge sits on the icon's top right corner, its number in the
 * Mac's own badge red, never a wider box than the digits need.
 */
const DockIcon = ({ count }: { count?: number }): React.JSX.Element => (
  <span className="absolute inset-0 flex items-center justify-center">
    {/* With its number, the icon and the badge over its corner stand in the middle together: the badge reaches 8 px
        right and 6 px up, so the pair sits 4 px left and 3 px down of the icon alone. */}
    <span className={`relative size-10 ${count !== undefined ? '-translate-x-1 translate-y-[3px]' : ''}`}>
      <img src={iconBronze} alt="" draggable={false} className="size-10" />
      {count !== undefined && (
        <span data-dock-number className="absolute -top-1.5 -right-2 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-[#ff3b30] px-1 text-[0.625rem] leading-none font-semibold text-white tabular-nums shadow-sm">{count}</span>
      )}
    </span>
  </span>
)
export const dockChoices = [
  { id: 'cards', label: 'Cards due', show: <DockIcon count={12} /> },
  { id: 'tasks', label: 'Tasks due today', show: <DockIcon count={4} /> },
  { id: 'off', label: 'No number', show: <DockIcon /> }
]
export const meaningChoices = [
  { id: 'one-word', label: 'Any one word', show: <OneWordBox meaning /> },
  { id: 'word-kind', label: 'Only for Term', show: <OneWordBox meaning chip /> },
  { id: 'off', label: 'Never', show: <OneWordBox meaning={false} /> }
]

// --- Voice notes ------------------------------------------------------------------

const SAID = ['Pick up eggs on the way home, and the bread if they have it.', 'And call Mum about Sunday.']

/**
 * "Transcribe voice notes as you record them", shown: a recording just kept,
 * then (on) the Orb listening and its words coming in under it as plain
 * paragraphs, labelled, as a note shows them. Off, the recording stays as it is.
 */
export function TranscribeSample({ on }: { on: boolean }): React.JSX.Element {
  const [stage, setStage] = useState<'kept' | 'listening' | 'words'>(on ? 'words' : 'kept')
  // The value last seen: it plays only on a real change, never on a first run.
  const last = useRef(on)
  const play = (): void => {
    chime('saved')
    setStage(on ? 'listening' : 'kept')
  }
  useEffect(() => {
    if (last.current === on) return
    last.current = on
    setStage(on ? 'listening' : 'kept')
  }, [on])
  // The listening lasts a moment, then the words arrive.
  useEffect(() => {
    if (stage !== 'listening') return
    const next = setTimeout(() => (chime('noted'), setStage('words')), 1400)
    return () => clearTimeout(next)
  }, [stage])
  return (
    <div data-preview="transcribe" className="mt-3 flex flex-wrap items-start gap-3">
      <div className="flex w-72 max-w-full flex-col gap-2 rounded-lg border border-border/60 bg-background p-3">
        <div className="flex items-center gap-2 rounded-md bg-muted/60 px-2.5 py-2 text-control">
          <AudioLines className="size-4 shrink-0 text-muted-foreground" />
          <span className="truncate">Voice note 31 Oct 15.51</span>
        </div>
        {stage === 'listening' && <Orb state="listening" label="Listening…" />}
        {stage === 'words' && <p className="text-meta font-semibold text-muted-foreground">Transcript</p>}
        {stage === 'words' && SAID.map((line, i) => (
          <motion.p key={line} initial={still() ? false : { opacity: 0, y: 4, filter: 'blur(3px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ delay: i * 0.35, duration: 0.35, ease: [0.42, 0, 0.58, 1] as const }}
            className="text-control text-muted-foreground">
            {line}
          </motion.p>
        ))}
      </div>
      <Button variant="outline" size="sm" onClick={play} disabled={stage === 'listening'}>{on ? 'Record one' : 'Keep one'}</Button>
    </div>
  )
}


/** Talk to type, shown: the key, then the words coming in faint and firming up, as in a note. */
const TALK_WORDS = ['Pick up', 'Pick up the', 'Pick up the books from', 'Pick up the books from the library.']
export function TalkSample({ on, keys, taps }: { on: boolean; keys: string; taps: boolean }): React.JSX.Element {
  const [heard, setHeard] = useState(on ? TALK_WORDS.length : 0)
  const play = (): void => {
    chime('listen')
    setHeard(1)
  }
  useEffect(() => {
    if (!heard || heard >= TALK_WORDS.length) return
    const next = setTimeout(() => {
      if (heard + 1 === TALK_WORDS.length) chime('listened')
      setHeard(heard + 1)
    }, 450)
    return () => clearTimeout(next)
  }, [heard])
  const listening = heard > 0 && heard < TALK_WORDS.length
  return (
    <div data-preview="talk" className="mt-3 flex flex-wrap items-center gap-3">
      <div className="flex min-h-11 w-72 max-w-full items-center gap-1 rounded-lg border border-border/60 bg-background px-3 py-2 text-control">
        <span className={listening ? 'mf-talk-faint' : ''}>{heard ? TALK_WORDS[heard - 1] : <span className="text-muted-foreground">{on ? `${taps ? 'Tap' : 'Hold'} ${keys} and talk` : 'Talk to type is off'}</span>}</span>
        {listening && <Orb state="listening" />}
      </div>
      <Button variant="outline" size="sm" onClick={play} disabled={!on || listening}>Show me</Button>
    </div>
  )
}

// --- Accent -------------------------------------------------------------------

/**
 * The accent swatches, the theme's own first, then the hues a book can wear: Settings' “Accent” and the welcome's
 * Make it yours both draw this one row. Pointed at, a hue is tried on the theme tiles' accent and the dial's (main.css,
 * data-accent-try), so it is seen before it is chosen; picked, it is the open book's colour, the one setting Your
 * book's “…” colour also sets, so the two never fight.
 */
export function AccentSwatches({ book, className = '' }: { book: Pick<Book, 'id' | 'current' | 'color'>; className?: string }): React.JSX.Element {
  const trying = useRef(false)
  const tryOn = (hue: Hue | null | undefined): void => {
    const root = document.documentElement
    if (hue === undefined) {
      trying.current = false
      delete root.dataset.accentTry
      return void root.style.removeProperty('--accent-try')
    }
    // A tick as the first swatch is reached, as the theme tiles step: the rest glide on quietly.
    if (!trying.current) step(0)
    trying.current = true
    root.dataset.accentTry = hue ?? 'own'
    root.style.setProperty('--accent-try', hue ? `var(--tt-color-text-${hue})` : 'var(--mf-theme-accent, var(--primary))')
  }
  useEffect(() => () => tryOn(undefined), [])
  const hues: (Hue | null)[] = [null, ...HUES]
  return (
    <div role="radiogroup" aria-label="Accent" data-accent-row className={`flex flex-wrap items-center gap-1 ${className}`} onPointerLeave={() => tryOn(undefined)}>
      {hues.map((hue) => {
        const on = hue === book.color
        const name = hue ? hueName(hue) : 'The theme’s own'
        // The theme's own says its name in words already: a tip would only repeat it.
        const tipped = (button: React.JSX.Element): React.JSX.Element => (hue ? <Tip key={hue} label={name}>{button}</Tip> : <span key="own" className="contents">{button}</span>)
        return tipped(
          <button type="button" role="radio" aria-checked={on} aria-label={name} data-accent={hue ?? 'own'}
            onPointerEnter={() => tryOn(hue)} onFocus={() => tryOn(hue)} onBlur={() => tryOn(undefined)}
            onClick={() => (on ? chime('nope') : (chime('tap'), pickBookColor(book, hue)))}
            className={`flex cursor-pointer items-center gap-1.5 rounded-md outline-none hover:bg-accent focus-visible:bg-accent p-1.5 ${hue ? '' : 'pr-2'}`}>
            <ColourSwatch color={markInk(hue)} on={on} />
            {!hue && <span className={`text-control ${on ? 'text-foreground' : 'text-muted-foreground'}`}>The theme’s own</span>}
          </button>
        )
      })}
    </div>
  )
}

// --- The sidebar ------------------------------------------------------------------

/**
 * The sidebar's three choices, each a row of small windows: its look (place-homes.tsx), its side, its style. Settings'
 * Appearance and the welcome's Make it yours both draw these, so each choice is one setting written one way.
 */
export function SidebarLookChoice({ settings, quiet = false }: { settings: Settings; /** No notice (the welcome, whose “Skip this step” is the way back). */ quiet?: boolean }): React.JSX.Element {
  return (
    <Choices label="Sidebar look" min="8rem" options={LOOKS.map((look) => ({ id: look.id, label: look.label, said: look.said, show: <Win right={settings.sidebarSide === 'right'} sideCard={settings.sidebarOnWindow === false} ribbon={look.id === 'notes'} tabs><Words width="80%" /></Win> }))}
      on={(id) => id === (settings.sidebarLook ?? 'haligtree') && !Object.keys(settings.placeHomes ?? {}).length} pick={(look) => void pickLook(look as Look, quiet)} />
  )
}

/** Notes first's Writing in the sidebar: its file tree, or its own list (pictures, groups, filters), each shown as it looks. */
export function WritingViewChoice({ settings, set }: { settings: Settings; set: (patch: Partial<Settings>) => void }): React.JSX.Element {
  return (
    <Choices label="Writing in the sidebar" min="8rem" options={([['tree', 'Tree', 'Folders and pages as a file tree'], ['list', 'List', 'Each page with its picture, age and folder; groups and filters']] as const).map(([id, label, said]) => ({ id, label, said, show: <Win right={settings.sidebarSide === 'right'} sideCard={settings.sidebarOnWindow === false} ribbon list={id === 'list'} tabs><Words width="80%" /></Win> }))}
      on={(id) => id === (settings.sidebarWritingView ?? 'tree')} pick={(id) => set({ sidebarWritingView: id as Settings['sidebarWritingView'] })} />
  )
}

export function SidebarSideChoice({ settings, set }: { settings: Settings; set: (patch: Partial<Settings>) => void }): React.JSX.Element {
  return <Choices label="Sidebar side" min="6rem" options={(['left', 'right'] as const).map((side) => ({ id: side, label: side === 'left' ? 'Left' : 'Right', show: <Win right={side === 'right'} sideCard={settings.sidebarOnWindow === false} tabs><Words width="80%" /></Win> }))} on={(id) => id === (settings.sidebarSide ?? 'left')} pick={(sidebarSide) => set({ sidebarSide: sidebarSide as Settings['sidebarSide'] })} />
}

export function SidebarStyleChoice({ settings, set }: { settings: Settings; set: (patch: Partial<Settings>) => void }): React.JSX.Element {
  return (
    <Choices label="Sidebar style" min="6rem" options={([['inset', 'Inset'], ['island', 'Island']] as const).map(([id, label]) => ({ id, label, show: <SideOnSample on={id === 'inset'} right={settings.sidebarSide === 'right'} /> }))}
      on={(id) => (id === 'inset') === (settings.sidebarOnWindow !== false)} pick={(id) => set({ sidebarOnWindow: id === 'inset' })} />
  )
}

/** “Sidebar style”, shown (Inset, or Island): a small window, its sidebar either rows on the ground or a card of its own, the page a raised sheet. */
function SideOnSample({ on, right = false }: { on: boolean; right?: boolean }): React.JSX.Element {
  return (
    <span data-side-on-sample={on ? 'window' : 'card'} aria-hidden className="contents">
      <Win sideCard={!on} right={right} tabs><Words width="80%" /></Win>
    </span>
  )
}
