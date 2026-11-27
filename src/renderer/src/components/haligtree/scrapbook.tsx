import { useLayoutEffect, useRef } from 'react'

import { useLive } from '@/lib/haligtree'
import { notes, type NoteTable } from '@/lib/notes'
import { chime } from '@/lib/sound'
import { toast } from './ui'

/**
 * The scrapbook look, one note at a time and off unless asked for (its menu's "Scrapbook look"): the note's pictures
 * stuck on as prints are, each a little askew one way or the other, a strip of tape across its top, on a warmer page.
 * Only the look: the words and pictures are as they were, and turning it off puts the page back. Kept in the note's
 * own hidden `_scrapbook` property, so it travels with the note.
 */
export const SCRAPBOOK = '_scrapbook'

export const useScrapbook = (table: NoteTable | undefined, id: string): boolean => {
  const fields = useLive<Record<string, unknown>>(() => (table ? notes.fields(table, id) : Promise.resolve({})), {}, [table, id], undefined, `scrapbook:${table}:${id}`)
  return !!fields[SCRAPBOOK]
}

export function scrapbookLine(table: NoteTable, id: string, on: boolean): { label: string; hint: string; run: () => void } {
  return {
    label: on ? 'Plain look' : 'Scrapbook look',
    hint: on ? 'This note’s pictures back to lying straight' : 'This note’s pictures stuck on askew with tape, on a warmer page',
    run: () => {
      chime(on ? 'off' : 'on')
      void notes.setField(table, id, SCRAPBOOK, on ? null : true).then(() => toast(on ? 'The plain look is back' : 'Scrapbook look on, for this note only', () => void notes.setField(table, id, SCRAPBOOK, on ? true : null)))
    }
  }
}

/** Marks the note's pane while the look is on (main.css `[data-scrapbook]`); nothing drawn of its own. */
export function ScrapbookMark({ on }: { on: boolean }): React.JSX.Element {
  const mark = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const pane = mark.current?.closest('[data-open]')
    if (!pane) return
    pane.toggleAttribute('data-scrapbook', on)
    return () => pane.removeAttribute('data-scrapbook')
  }, [on])
  return <span ref={mark} hidden />
}
