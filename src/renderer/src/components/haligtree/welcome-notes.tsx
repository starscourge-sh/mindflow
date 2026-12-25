import { useState } from 'react'
import { motion } from 'motion/react'
import { ArrowRight, Check } from 'lucide-react'
import { EASE } from '@/lib/motion'
import { chime } from '@/lib/sound'
import { useOnboarding } from '@/lib/onboarding'
import { Button } from '@/components/ui/button'
import { APP_NAME } from '../../../../main/name'
import { MAPS, PANEL, SOURCES, sourceFrom, type Source, type What } from './welcome-import'
import type { PageProps, PageWords } from './welcome-page'

/**
 * Page 7 of the welcome: the apps down the left, as the Mac's own Settings lists its panes, and on the right what each
 * of the chosen app's things becomes here, with the one button that starts that importer. Said as the importers do it
 * (welcome-import.tsx, MAPS, the same words as the sheet in Getting started). Opened on the app named under “Before,
 * you used” on the book's page, when one was.
 */
export const WORDS: PageWords = {
  kicker: 'Your notes',
  title: 'Bring your notes in.',
  line: 'See what each becomes, then bring them in. Or later, from “Settings”.'
}

export function NotesPage({ still, onImport, bringing }: PageProps & {
  /** Chosen to come in (or, with null, not): the import starts as your book opens, with the whole window for its
   *  sheets, and the welcome carries on to its last page meanwhile (welcome.tsx, bring). */
  onImport: (pick: { source: Source; what: What } | null) => void
  /** The app chosen to bring notes from, if one is. */
  bringing: Source | null
}): React.JSX.Element {
  const from = useOnboarding()?.setup.from ?? []
  // Your own pick wins; until you make one, the app you said you came from.
  const [picked, setPicked] = useState<Source | null>(null)
  const source = picked ?? bringing ?? sourceFrom(from) ?? 'Obsidian'
  const map = MAPS[source]
  return (
    <motion.div data-welcome-page="notes" data-import-map className={`grid w-full grid-cols-[13.25rem_minmax(0,1fr)] overflow-hidden ${PANEL}`}
      initial={still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: EASE, delay: 0.12 }}>
      <div role="tablist" aria-label="Bring notes from" aria-orientation="vertical" className="flex flex-col gap-0.5 border-r border-foreground/10 bg-foreground/[0.03] px-2.5 py-3">
        {SOURCES.map((one) => (
          <button key={one} type="button" role="tab" aria-selected={one === source} data-source={one} onClick={() => (chime('tap'), setPicked(one))}
            className={`flex flex-col items-start rounded-lg px-2.5 py-[0.4375rem] text-left ${one === source ? 'bg-foreground/[0.08]' : 'hover:bg-foreground/[0.05]'}`}>
            <span className="text-[0.84375rem] font-semibold text-foreground">{one}</span>
            <span className="text-[0.71875rem] text-muted-foreground">{MAPS[one].kind}</span>
          </button>
        ))}
      </div>
      <div role="tabpanel" className="flex min-w-0 flex-col px-5 pt-4 pb-[1.125rem]">
        <div className="grid grid-cols-[minmax(0,0.85fr)_1.125rem_minmax(0,1.15fr)] items-baseline gap-x-2.5 border-b border-foreground/[0.14] pb-[0.4375rem] text-[0.75rem] font-semibold text-muted-foreground">
          <span>{source === 'Other files' ? 'In those files' : `In ${source}`}</span><span /><span>In {APP_NAME}</span>
        </div>
        {/* A new app's rows fade in where the last ones stood, never a cut. */}
        <motion.div key={source} initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2, ease: EASE }}>
          {map.rows.map(([was, now]) => (
            <div key={was} className="grid grid-cols-[minmax(0,0.85fr)_1.125rem_minmax(0,1.15fr)] items-baseline gap-x-2.5 py-2 text-[0.875rem] text-foreground [&+&]:border-t [&+&]:border-foreground/[0.08]">
              <span>{was}</span>
              <ArrowRight aria-hidden className="size-3.5 self-center text-muted-foreground" />
              <span>{now}</span>
            </div>
          ))}
          <p className="mt-3 text-[0.78125rem] leading-[1.45] text-muted-foreground">{map.note}</p>
        </motion.div>
        <div className="mt-3.5 flex">
          {/* Chosen, the button says so and takes it back; the notes come in once the book opens. */}
          {bringing === source
            ? <Button variant="outline" data-bring-chosen onClick={() => (chime('off'), onImport(null))}><Check aria-hidden className="size-3.5" strokeWidth={2.6} />Comes in as your book opens</Button>
            : <Button data-bring={source} onClick={() => (chime('on'), onImport({ source, what: map.what }))}>{map.pick}</Button>}
        </div>
      </div>
    </motion.div>
  )
}
