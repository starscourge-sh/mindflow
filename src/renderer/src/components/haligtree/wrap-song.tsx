import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { still } from '@/lib/motion'
import { SONGS, type Track } from '@/lib/digest-track'
import { Marquee } from './marquee'
import { TYPE } from './wrap-look'

/**
 * The digest's one music switch (wrap-music.ts), a small round button at the page's top right (the owner, 8 Dec: "lets
 * subtly display the current playing song somewhere, maybe even a music icon circle button on the top right of the page
 * and when hovered it shows a marquee of the song name ... clicking on the button mutes the music").
 *
 * At rest it is only a quiet note in the page's ink. Pointed at (or kept by the keys), a pill opens to its left and the
 * piece's name runs through it as a marquee, the work in italic as print sets it, its maker after. When a piece leads
 * into the next the pill opens by itself for a few seconds, so the name of what you are hearing is never hidden, never
 * pushed. Pressed, the music mutes: the note is struck through (the line drawn across, never swapped) and the pill
 * says so; pressed again it comes back. It is the same switch as Settings › Sound's “Music in your digest”.
 *
 * Drawn in the page's own inks (`--wp-ink`, `--wp-quiet`, set on the card), a soft fill when pointed at or reached by keys, never a ring (the app's own key ring on buttons is turned off here: `!outline-none`, the fill is the focus).
 */
const PEEK = 4200
/** The widest the pill opens; a longer name glides inside it. At the window's top right it has the room: at 280 the Requiem's movements scrolled (the owner, 14 Dec: "could be wider"). */
const MOST = 440

/** The strike's drawing on (260 ms) and off; its opacity only follows once it is drawn back, so no dot is left at its start. */
const strike = (on: boolean): string => (still() ? 'none' : `stroke-dashoffset 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 0ms linear ${on ? 260 : 0}ms`)

export function SongButton({ track, on, disabled, onToggle }: { track: Track; on: boolean; disabled?: boolean; onToggle: () => void }): React.JSX.Element {
  const [over, setOver] = useState(false)
  const [peek, setPeek] = useState(false)
  const [natural, setNatural] = useState(0)
  const measure = useRef<HTMLSpanElement>(null)
  const first = useRef(true)
  const song = SONGS[track]
  // A new piece coming in: the pill opens on its own a while. Not for the first, which the digest opens on.
  useEffect(() => {
    if (first.current) return void (first.current = false)
    if (!on) return
    setPeek(true)
    const shut = setTimeout(() => setPeek(false), PEEK)
    return () => clearTimeout(shut)
  }, [track]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const read = (): void => setNatural(Math.ceil(measure.current?.getBoundingClientRect().width ?? 0))
    read()
    const watch = new ResizeObserver(read)
    if (measure.current) watch.observe(measure.current)
    return () => watch.disconnect()
  }, [track, on])
  const open = over || peek
  const glide = still() ? 'none' : 'width 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease'
  const words = on
    ? <><i>{song.title}</i>, {song.by}</>
    : <>Music off. Press to turn it on</>
  // At the window's top right, over the dim, not on the page's corner (the owner, 14 Dec: "move it to the window top
  // right, not the digest top right"): in light ink, as it stands on the dark room, the strike's gap in the room's colour.
  // In a layer of its own, so the page's turns and tilts never carry it; its clicks still reach the page's React tree.
  return createPortal(
    <div data-wrap-song className="group/song fixed top-3 right-4 z-[60] flex items-center justify-end gap-1 [-webkit-app-region:no-drag]"
      style={{ fontFamily: TYPE.serif, '--wp-ink': '#f4ece0', '--wp-quiet': 'rgb(244 236 224 / 0.72)', '--wp-page': '#1b1512' } as CSSProperties}
      onPointerEnter={() => setOver(true)} onPointerLeave={() => setOver(false)}>
      {/* The name's room: shut, nothing; open, as wide as the name, up to MOST, and a longer one glides inside it. */}
      <span aria-hidden data-wrap-song-name onClick={disabled ? undefined : onToggle} className="block h-7 cursor-pointer overflow-hidden rounded-full" style={{
        width: open ? Math.min(natural + 22, MOST) : 0, opacity: open ? 1 : 0, transition: glide, pointerEvents: open ? 'auto' : 'none',
        background: 'color-mix(in srgb, var(--wp-ink) 7%, transparent)', color: 'var(--wp-quiet)'
      }}>
        <span className="flex h-7 items-center px-[0.6471rem] text-[0.7353rem] leading-none"><Marquee className="min-w-0 flex-1">{words}</Marquee></span>
      </span>
      {/* Its natural width, unseen, so the pill opens to just the name. */}
      <span ref={measure} aria-hidden className="pointer-events-none invisible absolute right-0 whitespace-nowrap text-[0.7353rem]">{words}</span>
      <button type="button" data-wrap-music={on ? 'on' : 'off'} data-wrap-track={track} aria-pressed={on} aria-label={on ? 'Music off' : 'Music on'} disabled={disabled}
        onClick={onToggle}
        className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-full !outline-none transition-[background-color,color,transform] duration-200 hover:bg-[color-mix(in_srgb,var(--wp-ink)_9%,transparent)] focus-visible:bg-[color-mix(in_srgb,var(--wp-ink)_9%,transparent)] active:scale-[0.94] disabled:cursor-default disabled:opacity-30"
        style={{ color: on ? 'var(--wp-ink)' : 'var(--wp-quiet)' }}>
        <svg viewBox="0 0 24 24" className="size-[0.8824rem] overflow-visible" fill="none" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <g stroke="currentColor" style={{ opacity: on ? 1 : 0.6, transition: still() ? 'none' : 'opacity 240ms ease' }}>
            <circle cx="8" cy="18" r="4" />
            <path d="M12 18V2l7 4" />
          </g>
          {/* The strike: a gap in the page's own colour under it so it reads as drawn across, then the line itself, drawn on. */}
          <path d="M3 3l18 18" stroke="var(--wp-page)" strokeWidth={5} pathLength={1} strokeDasharray={1} strokeDashoffset={on ? 1 : 0} style={{ opacity: on ? 0 : 1, transition: strike(on) }} />
          <path d="M3 3l18 18" stroke="currentColor" pathLength={1} strokeDasharray={1} strokeDashoffset={on ? 1 : 0} style={{ opacity: on ? 0 : 1, transition: strike(on) }} />
        </svg>
      </button>
    </div>,
    document.body
  )
}
