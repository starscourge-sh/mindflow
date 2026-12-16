import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

/**
 * Words shown whole in the room their neighbours leave (a card's face, between its picture and its foot). They are set
 * at the largest of `sizes` at which no word is broken in two and the words take no more than `ease` of the room, so a
 * short question stands large with air under it and a long one is smaller and still all there; the smallest size is
 * taken whatever it fills. Words too long for the room even then scroll in it, the room's foot fading while more waits
 * below. Never cut with an ellipsis: that left a card nobody could read (the owner, 16 Dec: "whats even the point if i
 * cant even read the content").
 *
 * `of` is what the fit depends on (the words themselves), so it is read again when they change; `className` and
 * `style` dress the words, `room` the space they sit in.
 */
export function FitWords({ sizes, ease = 0.72, of, className, style, room, children, ...data }: {
  sizes: string[]
  ease?: number
  of: string
  className?: string
  style?: CSSProperties
  room?: string
  children: ReactNode
} & { [data: `data-${string}`]: string | boolean | undefined }): React.JSX.Element {
  const space = useRef<HTMLDivElement>(null)
  const words = useRef<HTMLDivElement>(null)
  // More than the room holds at the smallest size, and whether it has been scrolled to its end.
  const [over, setOver] = useState(false)
  const [end, setEnd] = useState(false)
  const tried = sizes.join(' ')
  useLayoutEffect(() => {
    const box = space.current
    const text = words.current
    if (!box || !text) return
    // No word over two lines: a size that breaks "Schwarzschild" in two is a size too large.
    const whole = (): boolean => {
      const walk = document.createTreeWalker(text, NodeFilter.SHOW_TEXT)
      const range = document.createRange()
      for (let node = walk.nextNode(); node; node = walk.nextNode()) {
        for (const word of (node.textContent ?? '').matchAll(/\S+/g)) {
          range.setStart(node, word.index)
          range.setEnd(node, word.index + word[0].length)
          const lines = range.getClientRects()
          if (lines.length > 1 && Math.abs(lines[0].top - lines[lines.length - 1].top) > 1) return false
        }
      }
      return true
    }
    const fit = (): void => {
      const tall = box.clientHeight
      // Not laid out (a card's side turned down): read when it is.
      if (!tall) return
      const all = tried.split(' ')
      for (const [at, size] of all.entries()) {
        text.style.fontSize = size
        const last = at === all.length - 1
        if (last || (text.offsetHeight <= tall * ease && whole())) break
      }
      // The line the words ended up on, for a room that rules its paper under them (main.css, .mf-poster-lines).
      box.style.setProperty('--line', getComputedStyle(text).lineHeight)
      setOver(text.offsetHeight > tall + 0.5)
    }
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(box)
    // The card's own face loaded after the first reading: its letters are another width.
    let gone = false
    void document.fonts.ready.then(() => !gone && fit())
    return () => { gone = true; watch.disconnect() }
  }, [tried, ease, of])
  const fade = over && !end ? 'linear-gradient(to bottom, #000 calc(100% - 2rem), transparent)' : undefined
  return (
    <div ref={space} data-fit-room data-fit-over={over ? (end ? 'end' : 'more') : undefined}
      onScroll={(event) => setEnd(event.currentTarget.scrollTop + event.currentTarget.clientHeight >= event.currentTarget.scrollHeight - 2)}
      className={cn('min-h-0 flex-1 basis-0', over ? 'overflow-y-auto overscroll-auto [scrollbar-width:none]' : 'overflow-hidden', room)}
      style={{ maskImage: fade, WebkitMaskImage: fade }}>
      <div ref={words} {...data} className={className} style={style}>{children}</div>
    </div>
  )
}
