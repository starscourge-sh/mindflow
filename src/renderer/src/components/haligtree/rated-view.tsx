import { HelpCircle } from 'lucide-react'

import { call, unloaded, useLive } from '@/lib/haligtree'
import { Gem } from '@/components/ui/icons'
import { signOf } from '../capture-kinds/capture-kind-picker'
import { EntryRow, type Entry } from './note-list'
import { Page } from './ui'
import { SCORES } from './rate-it'
import { age, plural } from '../../../../main/dates'

type Rated = { type: string; id: string; score: number; at: string; title: string; kind: string }
const ICON = { nugget: Gem, question: HelpCircle } as Record<string, Entry['icon']>
const ratings = (): Promise<Rated[]> => call<Rated[]>('ratings')

/**
 * "Everything rated": each thing you gave a 1 to 7, under its score from 7 (changed my life) down to 1 (did me harm),
 * the newest rated first within a score. Reached from any note's rating and from ⌘K.
 */
export function RatedView({ onOpen }: { onOpen: (type: string, id: string) => void }): React.JSX.Element {
  const list = useLive(ratings, [] as Rated[], [], ['capture', 'item'])
  const total = unloaded(list) ? 0 : list.length
  return (
    <Page waiting={unloaded(list)} title="Everything rated" count={total || undefined} unit={['thing', 'things']}
      lead={!unloaded(list) && !total ? <span data-rated-empty className="whitespace-nowrap">Nothing rated yet: the gauge at the top of any note rates it 1 to 7</span> : undefined}>
      <div data-rated className="w-full pt-6 pb-16">
        {SCORES.map(({ score, word }) => {
          const here = list.filter((one) => one.score === score)
          if (!here.length) return null
          return (
            <section key={score} data-rated-score={score} className="mb-6">
              {/* The score is the heading, its words beside it: the number first, as the ratings are given. */}
              <h2 className="list-words mb-1.5 flex items-baseline gap-2 text-body font-semibold text-foreground">
                <span className="tabular-nums">{score}</span><span>{word}</span>
                <span className="text-meta font-normal text-muted-foreground">{plural(here.length, 'thing')}</span>
              </h2>
              <div className="list-edge flex flex-col gap-px">
                {here.map((one) => (
                  <EntryRow key={`${one.type}:${one.id}`} entry={{ id: one.id, type: one.type, title: one.title || 'Untitled', tags: [], icon: ICON[one.type] ?? signOf(one.type, one.kind), sub: `Rated ${age(one.at) === 'now' ? 'just now' : `${age(one.at)} ago`}` }}
                    onPick={() => onOpen(one.type, one.id)} />
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </Page>
  )
}
