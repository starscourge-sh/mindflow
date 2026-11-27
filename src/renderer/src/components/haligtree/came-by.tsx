import { createContext, useContext, useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { CornerUpLeft } from 'lucide-react'

import { haligtree } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { EASE } from '@/lib/motion'
import { Tip } from './ui'

/**
 * "How I got here": the notes you came through to the one open, as a trail above its header, each a step back along
 * it (the pane's own Back, taken several steps at once). Read from the pane's trail (home.tsx): the notes before this
 * one, back to where the walk began (a page such as Home or the Feed, named first). Shown only once you have come
 * through at least one other note, so a note opened from its list has nothing over it.
 */
export type CameStep = { at: number; id?: string; page?: string }
export type Came = { here: string; steps: CameStep[]; to: (at: number) => void; name: (page: string) => string }
export const CameContext = createContext<Came | null>(null)

/** Pages whose focus is a note of the nuggets table: a page, a gem or a question. */
export const NOTE_PAGES = new Set(['articles', 'nuggets', 'questions', 'folders'])
const MOST = 4

/** The trail behind step `at`: the notes back to the first page that is not one, newest last, at most five notes. */
export function cameSteps(views: { id: string; focus?: string }[], at: number): CameStep[] {
  const steps: CameStep[] = []
  const here = views[at]
  if (!here?.focus || !NOTE_PAGES.has(here.id)) return []
  for (let index = at - 1; index >= 0 && steps.length < MOST; index--) {
    const one = views[index]
    if (one.focus && NOTE_PAGES.has(one.id)) {
      // The same note twice in a row (a tab or a fold kept as a step) is one stop.
      // A note met again further back (a walk that went round) counts once, at its latest visit: the trail is the way here, not every lap.
      if (one.focus !== here.focus && !steps.some((step) => step.id === one.focus)) steps.unshift({ at: index, id: one.focus })
      continue
    }
    steps.unshift({ at: index, page: one.id })
    break
  }
  return steps.some((one) => one.id) ? steps : []
}

/** Names last read, so a trail comes back drawn whole; each is read again as the trail is shown (a note renamed since). */
const named = new Map<string, string>()
const wordsOf = (node: unknown): string => {
  if (!node || typeof node !== 'object') return ''
  const one = node as { text?: string; content?: unknown[] }
  return one.text ?? (one.content ?? []).map(wordsOf).join(' ')
}
const nameOf = (item: { title?: string; line?: string | null; body?: unknown } | null): string => {
  const title = item?.title?.trim()
  if (title && title !== 'Untitled') return title
  const body = (() => {
    try {
      return typeof item?.body === 'string' ? JSON.parse(item.body) : item?.body
    } catch {
      return null
    }
  })()
  const words = (item?.line?.trim() || wordsOf(body)).replace(/\s+/g, ' ').trim()
  return words ? (words.length > 48 ? `${words.slice(0, 46).trim()}…` : words) : 'Untitled'
}

export function CameBy({ id }: { id: string }): React.JSX.Element | null {
  const came = useContext(CameContext)
  const steps = came && came.here === id ? came.steps : []
  const [, setRead] = useState(0)
  const ids = steps.flatMap((one) => (one.id ? [one.id] : []))
  useEffect(() => {
    if (!ids.length) return
    let gone = false
    void Promise.all(ids.map((one) => haligtree.item(one).then((item) => named.set(one, nameOf(item)), () => named.set(one, named.get(one) ?? 'Untitled')))).then(() => !gone && setRead((n) => n + 1))
    return () => void (gone = true)
  }, [ids.join()]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!came || !steps.length) return null
  return (
    <motion.nav data-came-by aria-label="How I got here" initial={{ opacity: 0, transform: 'translateY(-3px)' }} animate={{ opacity: 1, transform: 'translateY(0px)' }} transition={{ duration: 0.2, ease: EASE }}
      className="flex min-w-0 items-center gap-1 px-3 mb-3.5 text-meta text-muted-foreground @[40rem]/page:px-[clamp(0.75rem,10%,4.25rem)]">
      <Tip label="The notes you came through: each one goes back to it">
        <span className="flex shrink-0 items-center gap-1 pr-0.5 text-muted-foreground/70"><CornerUpLeft aria-hidden className="size-3.5" /><span>How I got here</span></span>
      </Tip>
      {steps.map((one, index) => (
        <span key={`${one.at}-${one.id ?? one.page}`} className={`flex items-center gap-1 ${one.page ? 'shrink-0' : 'min-w-[4.5rem] shrink'}`}>
          {index > 0 && <span aria-hidden className="shrink-0 text-muted-foreground/60">›</span>}
          <button type="button" data-came-step={one.at} onClick={() => (chime('page'), came.to(one.at))}
            className={`min-w-0 cursor-pointer truncate rounded-md px-1 py-0.5 transition-colors hover:bg-accent hover:text-foreground ${one.page ? 'shrink-0' : 'max-w-[14rem]'}`}>
            {one.page ? came.name(one.page) : named.get(one.id!) ?? '…'}
          </button>
        </span>
      ))}
    </motion.nav>
  )
}
