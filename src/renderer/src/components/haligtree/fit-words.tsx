import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

/**
 * Words shown whole in the room their neighbours leave (a card's face, between its head and its foot), at the one size
 * every card wears. Words too long for the room scroll in it, the room's foot fading while more waits below. Never cut
 * with an ellipsis: that left a card nobody could read (the owner, 16 Dec: "whats even the point if i cant even read the
 * content"). Each card once found a size of its own, so a grid of them shouted at four sizes (the owner, the same day:
 * "concistent font size please").
 */
export function FitWords({ of, className, children, onOver, ...data }: { /** The words, read again as they change. */ of: string; className?: string; children: ReactNode; /** Told whether the words run past their room, so what shares it can give way. */ onOver?: (over: boolean) => void } & { [data: `data-${string}`]: string | boolean | undefined }): React.JSX.Element {
  const room = useRef<HTMLDivElement>(null)
  const [over, setOver] = useState<'more' | 'end' | undefined>()
  const read = (): void => {
    const box = room.current
    // Not laid out (a card's side turned down): read when it is.
    if (!box?.clientHeight) return
    const runs = box.scrollHeight > box.clientHeight + 1
    setOver(!runs ? undefined : box.scrollTop + box.clientHeight >= box.scrollHeight - 2 ? 'end' : 'more')
    onOver?.(runs)
  }
  useLayoutEffect(() => {
    read()
    const watch = new ResizeObserver(read)
    watch.observe(room.current!)
    watch.observe(room.current!.firstElementChild!)
    return () => watch.disconnect()
  }, [of])
  const fade = over === 'more' ? 'linear-gradient(to bottom, #000 calc(100% - 2rem), transparent)' : undefined
  return (
    <div ref={room} data-fit-room data-fit-over={over} onScroll={read}
      className={cn('min-h-0 flex-1 basis-0', over ? 'overflow-y-auto overscroll-auto [scrollbar-width:none]' : 'overflow-hidden')}
      style={{ maskImage: fade, WebkitMaskImage: fade }}>
      <div {...data} className={className}>{children}</div>
    </div>
  )
}
