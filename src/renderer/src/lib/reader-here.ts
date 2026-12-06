/**
 * Where a PDF or a web page opens from a window that is not the main one. A note's own window reads it in place, as
 * a step on from the note with Back to return (note-window.tsx takes them); anywhere else it goes to the main window.
 * Every way a PDF or an article is opened outside the main window comes through here.
 */
import { overTakes } from './over-page'

type Here = (type: 'pdf' | 'web', id: string, page?: string) => void

let here: Here | null = null

/** Taken by a window that reads in place; given back when it closes. */
export const readHere = (take: Here): (() => void) => ((here = take), () => void (here === take && (here = null)))

/** A PDF ("src|name", at a page) or a web page, opened in this window if it reads in place, else in the main one. */
export function openReader(type: string, id: string, heading?: string): void {
  // Asked from inside "Open over the page" in the main window: a step on there.
  if (overTakes(type, id, heading)) return
  if (here && (type === 'pdf' || type === 'web')) return here(type, id, heading)
  window.api.openInHome(type, id, heading)
}
