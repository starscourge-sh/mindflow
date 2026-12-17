import { useEffect } from 'react'

/**
 * Which readers this window has open, told to main so the View menu greys the rows that would do nothing:
 * "Continuous Scroll", "Single Page" and "Two Pages" with no PDF open, "Read the Page Again" with no web page
 * (main/app-menu.ts). Counted, as a split can show two of one kind; told only when a kind comes or goes.
 */
const open = { pdf: 0, web: 0 }

export function useReaderInMenu(kind: 'pdf' | 'web'): void {
  useEffect(() => {
    if (open[kind]++ === 0) window.api.readerOpen(kind, true)
    return () => void (--open[kind] === 0 && window.api.readerOpen(kind, false))
  }, [kind])
}
