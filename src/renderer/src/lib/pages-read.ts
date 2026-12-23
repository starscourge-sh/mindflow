import { useEffect, useRef } from 'react'

import { call } from '@/lib/haligtree'

/** How long a page stays on the screen before it was read. */
const STAYS = 3000

/**
 * The pages of a book you have read, kept as they stay on the screen (main's `pdf_pages`, each on the first day it was
 * read), however you came to them: one flicked past, or landed on by a jump and left at once, was not. `turn` changes
 * with the page on show; `onScreen` gives the pages in sight when the time is up, none when the reader is not on show.
 * Your place in the book is kept on its own (`pdf:read`).
 */
export function useReadPages(src: string, turn: string, onScreen: () => number[]): void {
  const now = useRef(onScreen)
  now.current = onScreen
  useEffect(() => {
    let stays = 0
    // From the start again each time the window comes back in sight.
    const begin = (): void => {
      window.clearTimeout(stays)
      if (turn && !document.hidden) stays = window.setTimeout(() => {
        const pages = now.current()
        if (pages.length) void call('pdf:pages', src, pages)
      }, STAYS)
    }
    begin()
    document.addEventListener('visibilitychange', begin)
    return () => (window.clearTimeout(stays), document.removeEventListener('visibilitychange', begin))
  }, [src, turn])
}
