import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/tiptap-utils'
import { justEmptied } from '@/lib/to-bin'
import { InboxBinned } from './inbox-zero'
import { Rest, ROOM_OVER } from './scenery'
import { NewButton } from './ui'
import { still } from '@/lib/motion'

/**
 * A page with nothing of yours in it yet, shown filled with a few made-up rows
 * (lib/examples.ts) so you can see what it is for. A quiet label on top says
 * it is an example and the one thing to try; under it the page's own rows,
 * faded, which nothing can click, select or reach with the keys, so none of it
 * can ever be saved. Your first real one takes its place.
 *
 * `on` false draws the children as they are, so a page wraps its list once
 * and switches with a flag.
 */
/**
 * A way to act from the example, as a real button under its words in the look of the top bar's “New goal” (the owner,
 * 18 Dec: the underlined words in the sentence read as text). `attrs`: the page's own data mark, for its tests.
 */
export type Act = { label: string; run: () => void; attrs?: Record<string, string> }

export function Example({ on = true, tryIt, acts, children, className, compact = false, flush = false, seed }: {
  on?: boolean
  /** The painting's pick, where the page's empty state shows one too: the same one behind both. */
  seed?: string
  /** The one thing to do, after "Try it:", as words. */
  tryIt: ReactNode
  /** Its buttons, under the words: the first is the page's own “New …”. */
  acts?: Act[]
  children: ReactNode
  className?: string
  /** For the box's narrow panel. */
  compact?: boolean
  /** In a column that has its own margins already: the label lines up with it. */
  flush?: boolean
}): React.JSX.Element {
  // Emptied into the Bin a moment ago, here: not the made-up rows, which would look as if some stayed,
  // but where they went, with Undo. The example is back the next time the page opens.
  const frame = useRef<HTMLDivElement>(null)
  const [emptied, setEmptied] = useState<string[] | null>(null)
  useLayoutEffect(() => {
    if (!on) return setEmptied(null)
    setEmptied(justEmptied(frame.current?.closest<HTMLElement>('[data-page]')?.dataset.page ?? null)?.ids ?? null)
  }, [on])
  // Said on the page while it shows, so the page's own first-visit line steps aside (page-hint.tsx): one guide at a time.
  useEffect(() => {
    if (!on) return
    shown += 1
    document.documentElement.toggleAttribute('data-example-on', true)
    return () => void (--shown || document.documentElement.removeAttribute('data-example-on'))
  }, [on])
  // Your first one in, the example fades out over it as the row eases in, never simply gone (the owner, 18 Dec: from
  // Upcoming's example, a task typed in swapped the page at once). Its drawing is kept from its last frame, with the
  // painting it stands on where there is one (`drawn`, called by Framed), and laid over the same place while it fades.
  const ghost = useRef<{ el: HTMLElement; at: DOMRect; cut: string } | null>(null)
  const drawn = (): void => {
    const el = (flush ? null : frame.current?.closest<HTMLElement>('[data-rest]')) ?? frame.current
    if (!el) return
    // Only what its page shows of it: laid on the window, a scrolled one faded out over the tabs too (24 Dec).
    const at = el.getBoundingClientRect(), page = el.closest('[data-page-scroll]')?.getBoundingClientRect() ?? at
    ghost.current = { el, at, cut: `inset(${Math.max(0, page.top - at.top)}px 0 ${Math.max(0, at.bottom - page.bottom)}px)` }
  }
  useLayoutEffect(() => {
    if (on) return
    const was = ghost.current
    ghost.current = null
    if (!was || was.el.isConnected || still()) return
    Object.assign(was.el.style, { position: 'fixed', left: `${was.at.left}px`, top: `${was.at.top}px`, width: `${was.at.width}px`, margin: '0', pointerEvents: 'none', zIndex: '1', clipPath: was.cut })
    was.el.setAttribute('inert', '')
    document.body.append(was.el)
    void was.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => undefined).then(() => was.el.remove())
  })
  if (!on) return <>{children}</>
  // Behind every page's example the scenery picture, as behind every other empty page, when Scenery is on.
  // Not in a column with its own words above (`flush`): there it would sit in the middle of the page.
  if (!flush) return <Rest seed={seed ?? (wordsOf(tryIt) || 'example')} compact={compact} className={className}><Framed tryIt={tryIt} acts={acts} compact={compact} className={className} frame={frame} drawn={drawn} emptied={emptied}>{children}</Framed></Rest>
  return <Framed tryIt={tryIt} acts={acts} compact={compact} flush className={className} frame={frame} drawn={drawn} emptied={emptied}>{children}</Framed>
}

function Framed({ tryIt, acts, children, className, compact = false, flush = false, frame, drawn, emptied }: {
  tryIt: ReactNode
  acts?: Act[]
  children: ReactNode
  className?: string
  compact?: boolean
  flush?: boolean
  frame: React.RefObject<HTMLDivElement | null>
  /** Called each time it is drawn, a painting come in under it too. */
  drawn: () => void
  emptied: string[] | null
}): React.JSX.Element {
  useLayoutEffect(drawn)
  if (emptied) return <div ref={frame} data-emptied className={cn('flex min-w-0 flex-col', className)}><InboxBinned compact={compact} left={emptied} title="Nothing here now" /></div>
  return (
    <div ref={frame} data-example-frame className={cn('flex min-w-0 flex-col', !compact && !flush && ROOM_OVER, className)}>
      {/* One look on every page, over a picture or not: a solid line, opaque, so the scenery never shows through its words.
          Its border on the page's box edge, flush with the painting over it (Rest). */}
      <div role="note" data-example-line className={cn('relative flex shrink-0 items-baseline gap-2 rounded-lg border border-foreground/15 bg-background text-control text-muted-foreground', compact ? 'mx-1 mt-2 mb-1 px-2.5 py-1.5' : flush ? 'mb-1 py-2 pr-3 pl-3' : 'list-edge mb-1 py-2 pr-3 pl-[calc(var(--list-ink)-var(--list-edge)-1px)]')}>
        <span className="shrink-0 rounded-full bg-foreground/[0.06] px-2 py-px text-meta font-medium text-muted-foreground">Example</span>
        {/* Dia's way: what to do, in bold, carries it; what then happens is plain. */}
        <span className="flex min-w-0 flex-col items-start gap-2">
          <span className={cn('mf-prose min-w-0', compact ? 'text-body' : 'text-[0.9375rem]')}>
            Try it: <Said text={tryIt} />
          </span>
          {!!acts?.length && (
            <span data-example-acts className="flex flex-wrap gap-2">
              {acts.map((one) => (
                <NewButton key={one.label} quiet type="button" className="text-foreground" data-example-act={one.label} {...one.attrs} onClick={one.run}>{one.label}</NewButton>
              ))}
            </span>
          )}
        </span>
      </div>
      {/* Faded toward the foot as well as dimmed, so it reads as a picture of the page rather than your notes. */}
      <div data-example inert aria-hidden className="pointer-events-none flex min-h-0 min-w-0 flex-1 flex-col opacity-55 saturate-[0.85] select-none [mask-image:linear-gradient(to_bottom,black_calc(100%-4rem),rgb(0_0_0/0.4))]">
        {children}
      </div>
    </div>
  )
}

/** How many examples are on screen now. */
let shown = 0

/** Words given as text: the first sentence, what to do, in bold. Anything richer is set as it comes. */
function Said({ text }: { text: ReactNode }): React.JSX.Element {
  if (typeof text !== 'string') return <>{text}</>
  const end = /[.!?](?=\s)/.exec(text)
  if (!end) return <strong>{text}</strong>
  return <><strong>{text.slice(0, end.index + 1)}</strong>{text.slice(end.index + 1)}</>
}

/** The words in "Try it:", whatever holds them: each page's example its own seed, where every one with a button in it shared one. */
function wordsOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(wordsOf).join('')
  if (node && typeof node === 'object' && 'props' in node) return wordsOf((node.props as { children?: ReactNode }).children)
  return ''
}
