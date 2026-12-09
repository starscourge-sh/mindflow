import { useEffect, useRef } from 'react'
import { Pause, Play, SkipBack, SkipForward, X } from 'lucide-react'
import { FLOAT } from '@/lib/float'
import { num } from '../../../../main/dates'
import { chime } from '@/lib/sound'
import { RATES, leftAt, pauseReadOn, rateReadOn, readOn, skipReadOn, stopReadOn, useReadOn, type ReadSource } from '@/lib/read-on'
import { Tip } from '@/components/haligtree/ui'
import { useClearOfFootHole } from '@/components/haligtree/blur-edge'

/**
 * The small player while a book or article is read on and on (lib/read-on.ts): a part back, pause, a part on, the
 * speed, where it is, and × (or Esc). Opaque, at the foot of the reader, centred; with only a basic voice on this Mac,
 * one line above it says where the free Premium voices are.
 */
export function ReadPlayer(): React.JSX.Element | null {
  const read = useReadOn()
  // The reader closed: so is the voice (where it was is kept).
  useEffect(() => () => stopReadOn(), [])
  // Sharp over the pane's soft foot (blur-edge.tsx), as Tasks' bar is.
  const pill = useRef<HTMLDivElement>(null)
  useClearOfFootHole(pill, read.playing)
  if (!read.playing) return null
  const icon = 'grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-foreground transition-colors hover:bg-foreground/[0.08]'
  return (
    <div data-read-player className="pointer-events-none absolute inset-x-0 bottom-4 z-30 flex flex-col items-center gap-2 animate-in fade-in-0 slide-in-from-bottom-2 duration-200">
      {read.basic && (
        <p data-read-basic className={`${FLOAT} pointer-events-auto flex items-center gap-2 rounded-full px-3 py-1 text-control text-foreground`}>
          This Mac has only a basic voice. A Premium one sounds natural, and is free.
          <button type="button" className="cursor-pointer font-medium underline underline-offset-2" onClick={() => (chime('open'), void window.api.haligtree('voices:get'))}>Get voices…</button>
        </p>
      )}
      <div ref={pill} className={`${FLOAT} pointer-events-auto flex items-center gap-1 rounded-full px-2 py-1`} role="group" aria-label="Reading aloud">
        <Tip label="A part back"><button type="button" data-read-back aria-label="A part back" className={icon} onClick={() => (chime('tap'), skipReadOn(-1))}><SkipBack className="size-4" /></button></Tip>
        <Tip label={read.paused ? 'Go on' : 'Pause'}>
          <button type="button" data-read-pause aria-label={read.paused ? 'Go on' : 'Pause'} className={icon} onClick={() => (chime(read.paused ? 'on' : 'off'), pauseReadOn())}>
            {read.paused ? <Play className="size-4" /> : <Pause className="size-4" />}
          </button>
        </Tip>
        <Tip label="A part on"><button type="button" data-read-on aria-label="A part on" className={icon} onClick={() => (chime('tap'), skipReadOn(1))}><SkipForward className="size-4" /></button></Tip>
        <Tip label="How fast it reads">
          <button type="button" data-read-rate className="h-8 w-12 cursor-pointer rounded-full text-control font-medium tabular-nums text-foreground transition-colors hover:bg-foreground/[0.08]"
            onClick={() => (chime('tap'), rateReadOn(RATES[(RATES.indexOf(read.rate as (typeof RATES)[number]) + 1) % RATES.length]))}>{read.rate}×</button>
        </Tip>
        <span data-read-where className="min-w-24 px-1 text-control text-muted-foreground tabular-nums">{read.resumed ? `${read.where}, where you stopped` : read.where}</span>
        <Tip label="Stop  Esc"><button type="button" data-read-stop aria-label="Stop reading" className={icon} onClick={() => (chime('fold'), stopReadOn())}><X className="size-4" /></button></Tip>
      </div>
    </div>
  )
}

/** A PDF's pages, each brought into view and its words waited for (pdf-pages.tsx lays them once the page shows). */
export function pdfSource(root: HTMLElement, src: string, pages: number): ReadSource {
  const layerOf = (page: number): HTMLElement | null => root.querySelector<HTMLElement>(`.pdf-page[data-page="${page}"] .textLayer`)
  return {
    id: `pdf:${src}`,
    count: pages,
    label: (n) => `p. ${n + 1} of ${pages}`,
    unit: (n) => {
      const page = n + 1
      const sheet = root.querySelector<HTMLElement>(`.pdf-page[data-page="${page}"]`)
      if (!sheet) return Promise.resolve(null)
      const there = layerOf(page)
      if (there) return Promise.resolve(there.textContent?.trim() ? there : null)
      sheet.scrollIntoView({ block: 'start', behavior: 'smooth' })
      // Its words are laid in one go once the page is drawn: the layer arriving is the word they are in.
      return new Promise((done) => {
        const watch = new MutationObserver(() => {
          const layer = layerOf(page)
          if (!layer) return
          watch.disconnect()
          done(layer.textContent?.trim() ? layer : null)
        })
        watch.observe(sheet, { childList: true })
      })
    }
  }
}

/** An article's paragraphs, headings and list lines, in order. */
export function webSource(root: HTMLElement, href: string): ReadSource & { blocks: HTMLElement[] } {
  const blocks = [...root.querySelectorAll<HTMLElement>('.web-reader-column :is(p, h1, h2, h3, h4, li, blockquote)')].filter((one) => !one.querySelector('p, li') && one.textContent?.trim())
  return { id: `web:${href}`, count: blocks.length, blocks, label: (n) => `paragraph ${num(n + 1)} of ${num(blocks.length)}`, unit: (n) => Promise.resolve(blocks[n] ?? null) }
}

/**
 * “Read to me” in a reader: from where it was left when that is where you are (a unit either side), else from the
 * first unit on screen.
 */
export function readFromHere(source: ReadSource, here: number): void {
  const left = leftAt(source.id)
  chime('read')
  void readOn(source, here, left && Math.abs(left.unit - here) <= 1 ? undefined : here)
}
