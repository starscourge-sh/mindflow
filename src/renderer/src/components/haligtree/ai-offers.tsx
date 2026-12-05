import { useEffect, useState } from 'react'

import { useHas } from '@/lib/needs'
import { chime } from '@/lib/sound'
import { Orb } from './orb'
import { Grows } from './ui'

/**
 * What Apple Intelligence writes for you on this Mac (main/write.ts), only where
 * the Mac has it: nothing here is drawn at all on a Mac without it, nor listed
 * in What Haligtree can do. Always offered,
 * shown before it is kept, never put in unasked, and said to be written on this Mac.
 */

type Written = { text: string } | { error: string }
const ON_THIS_MAC = 'Written on this Mac by Hal AI, from your notes. Change it as you like.'

/**
 * "Your week, in a paragraph": written on its own as the Week's page opens, no button to ask (the owner, 27 Nov: "do
 * this automatically"). Main keeps it a week at a time and writes it again only when the week's notes changed since
 * (main/write.ts), so opening the page again reads it back at once. The orb's shimmering words while this Mac writes;
 * nothing at all where Hal AI is not, or when there is nothing to sum up. Kept as the week's summary only with "Keep it".
 */
export function WeekParagraph({ monday, had, onKeep }: { monday: string; had: string; onKeep: (text: string) => void }): React.JSX.Element | null {
  const has = useHas('ai')
  const [said, setSaid] = useState<Written | null>(null)
  useEffect(() => {
    if (!has) return
    let live = true
    setSaid(null)
    void window.api.haligtree<Written>('ai:week', monday).then((one) => live && setSaid(one), (error: Error) => live && setSaid({ error: error.message }))
    return () => void (live = false)
  }, [has, monday])
  if (!has) return null
  const text = said && 'text' in said ? said.text.trim() : ''
  // Not written (nothing kept this week, the model busy or away): the page says nothing about it.
  if (said && !text) return null
  const inSummary = !!text && had.includes(text)
  return (
    // Its height glides from the orb's line to the paragraph, so the fields under it slide down, never jump.
    <Grows data-mac-needs="ai" data-ai-week={said ? 'written' : 'writing'} className="list-out mb-6">
      {!said ? <Orb label="Writing your week on this Mac…" /> : (
        // App-made words look app-made: its label first, then the paragraph in the muted ink and the italic of a margin
        // note, never the person's own ink; once kept, in the summary, it is theirs and set as theirs (3 Dec pass).
        <div data-ai-week-text className="animate-in fade-in-0 rounded-xl border bg-[color-mix(in_oklab,var(--foreground)_2.5%,transparent)] px-4 py-3 duration-200">
          <p className="mb-1.5 text-meta font-medium text-muted-foreground">The week, as Hal AI read it</p>
          <p className="text-body text-(--mf-muted-strong) italic text-pretty">{text}</p>
          <p className="mt-1.5 text-meta text-muted-foreground">{ON_THIS_MAC}</p>
          {!inSummary && (
            <div className="mt-2 flex items-center gap-1.5">
              <button type="button" data-ai-keep className="mf-note-offer-button" onClick={() => (chime('noted'), onKeep(had.trim() ? `${had.trim()}\n\n${text}` : text))}>{had.trim() ? 'Add it to the summary' : 'Keep it as the summary'}</button>
            </div>
          )}
        </div>
      )}
    </Grows>
  )
}

/** A name for a note that starts with no words of its own (a picture, a recording), from the words further in. */
export async function nameFor(text: string): Promise<string | null> {
  const said = await window.api.haligtree<Written>('ai:name', text).catch(() => null)
  // The title field the Mac's model filled (main/write.ts `titled`): a name alone, nothing to read out of it.
  return said && 'text' in said ? said.text.trim() || null : null
}

/** The last card of a week's Wrapped: the week in a paragraph, written on this Mac (kept from the Week page). */
export function WrappedParagraph({ monday }: { monday: string }): React.JSX.Element | null {
  const has = useHas('ai')
  const [said, setSaid] = useState<string | null>(null)
  useEffect(() => {
    if (!has) return
    let live = true
    void window.api.haligtree<Written>('ai:week', monday).then((one) => live && 'text' in one && setSaid(one.text), () => undefined)
    return () => void (live = false)
  }, [has, monday])
  if (!has || !said) return null
  return (
    <div data-mac-needs="ai" data-ai-wrapped className="space-y-1.5 pt-2">
      <p className="text-body text-foreground text-pretty">{said}</p>
      <p className="text-meta text-muted-foreground">Written on this Mac by Hal AI, from your notes. Keep it on the Week page.</p>
    </div>
  )
}
