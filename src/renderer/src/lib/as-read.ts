import { useEffect, useRef } from 'react'

/**
 * What a list is drawn with ahead of its save (a drop's new places, a card in the box it was sent to), let go of in the
 * very draw that has the list read again. Let go of in an effect, after that draw, the whole list was drawn a second time
 * straight after the first, in one go, while its rows were still landing (Tasks: 83 and 66 ms, 23 Dec). `letGo` lets it
 * go, or leaves it for a later read; it is asked only while something is held.
 */
export function useAsRead<T>(read: unknown, held: T | null, letGo: (held: T) => void): void {
  const drawn = useRef(read)
  useEffect(() => void (drawn.current = read), [read])
  if (held !== null && drawn.current !== read) letGo(held)
}
