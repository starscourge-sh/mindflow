import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

/**
 * Words in a box that only has so much room (a tile's middle, under its name and over its foot), shown in whole
 * lines only: never a line cut through its middle, its letters' tops showing (item 336, Review's deck cards at a
 * 1300-wide window). The room takes what its neighbours leave (it grows into the space, never asks its words how
 * tall to be), and the words show as many whole lines as fit there, `most` at the most; cut short, the last line
 * fades out at its end. With no room for one line, nothing shows.
 *
 * `className` dresses the words' own box (a ruled card face, say), `room` the space they sit in.
 */
export function WholeLines({ most, className, room, children, ...data }: {
  most: number
  className?: string
  room?: string
  children: ReactNode
} & Pick<React.HTMLAttributes<HTMLSpanElement>, 'aria-hidden'> & { [data: `data-${string}`]: string | boolean | undefined }): React.JSX.Element {
  const space = useRef<HTMLSpanElement>(null)
  const face = useRef<HTMLSpanElement>(null)
  const words = useRef<HTMLSpanElement>(null)
  const [fit, setFit] = useState<{ lines: number; line: number }>({ lines: most, line: 0 })
  const [cut, setCut] = useState(false)
  // The words' line and the face's padding, read while it shows.
  const sizes = useRef({ line: 0, padding: 0 })
  useLayoutEffect(() => {
    const box = space.current
    if (!box) return
    const measure = (): void => {
      const text = words.current
      const own = face.current
      // Not drawn (no room for a line last time): its line and padding as last read.
      if (text && own) {
        sizes.current.line = parseFloat(getComputedStyle(text).lineHeight) || text.getBoundingClientRect().height || 1
        // The face's own padding and border take room too.
        sizes.current.padding = own.offsetHeight - text.offsetHeight
      }
      const { line, padding } = sizes.current
      if (!line) return
      const lines = Math.max(0, Math.min(most, Math.floor((box.clientHeight - padding + 0.5) / line)))
      setFit((was) => (was.lines === lines && was.line === line ? was : { lines, line }))
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(box)
    return () => watch.disconnect()
  }, [most])
  // Whether the words go on past the last line shown: then that line fades out.
  useLayoutEffect(() => {
    const text = words.current
    if (text) setCut(text.scrollHeight > text.clientHeight + 1)
  }, [fit, children])
  const fade: CSSProperties | undefined = cut && fit.line
    ? {
        maskImage: `linear-gradient(#000, #000), linear-gradient(to right, #000 45%, transparent)`,
        maskSize: `100% calc(100% - ${fit.line}px), 100% ${fit.line}px`,
        maskPosition: 'top, bottom',
        maskRepeat: 'no-repeat'
      }
    : undefined
  return (
    <span ref={space} className={cn('flex min-h-0 flex-1 basis-0 flex-col', room)}>
      {fit.lines > 0 && (
        <span ref={face} {...data} className={cn('block', className)}>
          <span ref={words} className="block overflow-hidden" style={{ display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: fit.lines, ...fade }}>{children}</span>
        </span>
      )}
    </span>
  )
}
