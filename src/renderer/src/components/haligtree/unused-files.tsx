import { useEffect, useState } from 'react'
import { chime, click } from '@/lib/sound'
import { haligtree } from '@/lib/haligtree'
import { byKeys } from '@/lib/motion'
import { AudioLines, Film, Maximize2 } from 'lucide-react'
import { openLook } from '@/components/image/image-look'
import { openFileLook } from '@/components/attachment/file-look'
import { dayMonth, num } from '../../../../main/dates'
import { AUDIO_END, VIDEO_END } from '../../../../main/media-words'
import { Decoded, FIRST_PICTURES, Rolling, Typed, refuse, toast, whyFailed } from './ui'
import { small } from '@/lib/small-picture'
import { Orb } from './orb'
import { Key } from './key'
import { MANY, Sheet, SheetCancel, SheetKeys, SheetRows, SheetTick, TickAll } from './sheet'
import { FileText } from '@/components/ui/icons'
import { APP_NAME } from '../../../../main/name'

type Found = { name: string; size: number; image: boolean; at: number }

/** A size the way Finder writes one: 1.2 MB, counted in thousands. */
export const bytes = (n: number): string => {
  const [unit, by] = n >= 1e9 ? ['gigabyte', 1e9] : n >= 1e6 ? ['megabyte', 1e6] : n >= 1e3 ? ['kilobyte', 1e3] : ['byte', 1]
  return new Intl.NumberFormat(undefined, { style: 'unit', unit, unitDisplay: 'short', maximumFractionDigits: 1 }).format(n / (by as number))
}

/** Text only a window holds, like the box's unsent draft, so its pictures count as used. */
const held = (): string[] => {
  try {
    return Object.values(localStorage).filter((value) => value.includes('haligtree://') || value.includes('mindflow://'))
  } catch {
    return []
  }
}

/**
 * A stored file is named by a hash, and nothing remembers what it was called
 * (a note naming it would be using it), so a tile says what kind it is and
 * when it came in: "Picture, 14 Sep".
 */
const named = (one: Found): string => `${one.image ? 'Picture' : (one.name.split('.').pop() ?? '').toUpperCase()}, ${dayMonth(one.at)}`
/** Looked at whole, before it is let go: a picture in the app's viewer, a video or any other file in its look. */
function lookAt(one: Found, tile: Element | null): void {
  const src = `haligtree://assets/${one.name}`
  chime('open')
  if (one.image) void openLook(src, tile, named(one))
  else void openFileLook({ src, name: `${named(one)}.${one.name.split('.').pop()}`, kind: VIDEO_END.test(one.name) ? 'video' : 'document', gone: false }, tile)
}
/** Past this a picture is not drawn as a tile: decoding it would stall the window. */
const DRAWN = 30e6

/**
 * Pictures and files no note uses any more, Obsidian's "clear unused images"
 * the Haligtree way: shown first, each one yours to keep with a click, then moved
 * to the Mac's Bin rather than deleted, so any of them can be put back.
 * Asked for by name (haligtree:unused) from ⌘K and Settings.
 */
export function UnusedFiles(): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  // Asked for by Enter in ⌘K, it is simply there; by a click it fades and grows in.
  const [keyed, setKeyed] = useState(false)
  const [found, setFound] = useState<Found[] | { error: string } | null>(null)
  const [kept, setKept] = useState<Set<string>>(new Set())
  const [moving, setMoving] = useState(false)
  // Pictures that would not draw, shown by their kind instead.
  const [broken, setBroken] = useState<Set<string>>(new Set())

  useEffect(() => {
    const onAsk = (): void => {
      chime('open')
      setKeyed(byKeys())
      setOpen(true)
      setFound(null)
      setKept(new Set())
      setBroken(new Set())
      // Null is a look stopped or overtaken: the newer one fills the sheet.
      void haligtree.unusedFind(held()).then((got) => got && setFound(got), (error: unknown) => setFound({ error: `${APP_NAME} couldn't look through your notes: ${whyFailed(error)}.` }))
    }
    window.addEventListener('haligtree:unused', onAsk)
    return () => window.removeEventListener('haligtree:unused', onAsk)
  }, [])

  const list = Array.isArray(found) ? found : []
  const chosen = list.filter((one) => !kept.has(one.name))
  const close = (): void => {
    chime('fold')
    // Still looking: the scan stops too, not left running for nobody.
    if (!found) void haligtree.unusedStop()
    setOpen(false)
  }
  const move = (): void => {
    if (!chosen.length || moving) return
    setMoving(true)
    void haligtree.unusedBin(chosen.map((one) => one.name), held()).then(({ moved, size }) => {
      setOpen(false)
      if (!moved) return refuse('Nothing was moved: a note may have taken them up since')
      chime('away')
      toast(`Moved ${num(moved)} to the Mac’s Bin, ${bytes(size)} freed. Finder can put any back.`)
    }, (error: unknown) => refuse(`They weren't moved to the Bin: ${whyFailed(error)}.`, 'error')).finally(() => setMoving(false))
  }

  // Esc closes and ⌘↵ moves, wherever focus is, caught before the page sees them.
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent): void => {
      // A file being looked at over the sheet has the keys: its Esc puts only that away.
      if (document.querySelector('.mf-look')) return
      if (event.key === 'Escape') close()
      else if (event.key === 'Enter' && event.metaKey) move()
      else return
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }) // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null
  const total = chosen.reduce((sum, one) => sum + one.size, 0)
  const pictures = (lot: Found[]): string => (lot.every((one) => one.image) ? (lot.length === 1 ? 'picture' : 'pictures') : lot.length === 1 ? 'file' : 'files')
  const across = innerWidth <= 480 ? 3 : 4
  const rows = Array.from({ length: Math.ceil(list.length / across) }, (_, at) => list.slice(at * across, at * across + across))
  const flip = (one: Found): void => {
    click('soft')
    setKept((was) => {
      const next = new Set(was)
      if (!next.delete(one.name)) next.add(one.name)
      return next
    })
  }
  return (
    <Sheet label="Unused pictures and files" width={500} keyed={keyed} onClose={close}>
      <h2>{!found ? 'Pictures and files no note uses' : !Array.isArray(found) ? 'It could not look' : !list.length ? 'Nothing unused' : !chosen.length ? 'Nothing chosen'
        : <><Rolling text={chosen.length} /> {pictures(chosen)} no note uses, <Rolling text={bytes(total)} /></>}</h2>
      {found && !Array.isArray(found) ? <p className="sht-say">{found.error} Nothing was moved.</p>
        : found && !list.length ? <p className="sht-say"><Typed text="Every picture and file is in a note or in Files." delay={200} /></p>
        : <p className="sht-say">They go to the Mac’s Bin, so you can still put one back. Anything added since yesterday is left alone.{list.length > MANY && ' The largest are first.'}</p>}
      {!found && <div className="flex justify-center pt-8 pb-3"><Orb label="Looking through your notes…" stop={() => (close(), toast('Stopped: nothing was moved', undefined, 'info'))} /></div>}
      {list.length > 0 && (
        // Four to a row, each row's pictures read once it is near: small copies, never a whole photo for a square.
        <SheetRows items={rows} keyOf={(row) => row[0].name} estimate={112} className="mt-[15px]" mark={{ 'data-unused-grid': '' }}>
          {(row, line) => (
            <div className="sht-contact pb-2" style={{ '--across': across } as React.CSSProperties}>
              {row.map((one) => {
                const drawn = one.image && one.size < DRAWN && !broken.has(one.name)
                const Kind = AUDIO_END.test(one.name) ? AudioLines : VIDEO_END.test(one.name) ? Film : FileText
                return (
                  <div key={one.name} className="sht-shot" data-file={one.image ? undefined : ''}>
                    <button type="button" role="checkbox" aria-checked={!kept.has(one.name)} aria-label={`${named(one)}, ${bytes(one.size)}`} title={`${named(one)}. ${kept.has(one.name) ? 'Kept: click to let it go after all' : 'Click to keep it'}`} onClick={() => flip(one)}>
                      <span className="sht-pic">
                        {drawn ? <Decoded src={small(`haligtree://assets/${one.name}`, 256)} ahead={line * across < FIRST_PICTURES} className="size-full object-cover" onError={() => setBroken((was) => new Set(was).add(one.name))} />
                          : <Kind className="size-6" />}
                      </span>
                      <SheetTick />
                      <span className="block truncate tabular-nums">{!one.image && `${named(one).split(',')[0]}, `}{bytes(one.size)}</span>
                    </button>
                    <button type="button" data-unused-look className="sht-look" aria-label={`Look at ${named(one)}`} title="Look at it" onClick={(event) => lookAt(one, event.currentTarget.parentElement?.querySelector('img') ?? null)}><Maximize2 /></button>
                  </div>
                )
              })}
            </div>
          )}
        </SheetRows>
      )}
      <div className="sht-foot">
        {list.length > MANY && <TickAll className="sht-left" all={!kept.size} onAll={(on) => setKept(on ? new Set() : new Set(list.map((one) => one.name)))} />}
        <SheetKeys><SheetCancel onClick={close}>{list.length || !found ? 'Cancel' : 'Close'}</SheetCancel>
        {list.length > 0 && (
          <Key main cap="⌘↵" capSaid="Command Return" disabled={!chosen.length || moving} onClick={move}>
            {!chosen.length ? `Choose a ${pictures(list.slice(0, 1))}` : <>Move <Rolling text={chosen.length} /> to the Mac’s Bin</>}
          </Key>
        )}</SheetKeys>
      </div>
    </Sheet>
  )
}
