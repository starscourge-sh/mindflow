import { useEffect, useState } from 'react'
import { haligtree } from '@/lib/haligtree'
import { notes } from '@/lib/notes'
import { chime } from '@/lib/sound'
import { FLOAT } from '@/lib/float'
import { cn } from '@/lib/cn'
import { Orb } from './orb'
import { Island, POP_ISLANDS, toast } from './ui'

type Sense = { pos: string; gloss: string; synonyms: string[]; broader: string[]; narrower: string[] }
type Entry = { word: string; senses: Sense[] }

/**
 * ⌘K's "Define …": a word or a phrase from WordNet, on this Mac. Words picked in a note go to the one Look up card
 * instead (pdf/look-up.tsx), under the words, which offers the meaning into the note; this is for a word asked with
 * nothing picked. Each sense in an island of its own, "Keep in Lookups" under it; Esc puts it away. Princeton's notice
 * stays with the entry: the database may be used, and that line has to travel with it.
 */
export function WordNetSheet(): React.JSX.Element | null {
  const [word, setWord] = useState<string | null>(null)
  const [entry, setEntry] = useState<Entry | null | undefined>(undefined)
  useEffect(() => {
    const open = (event: Event): void => {
      const next = String((event as CustomEvent<string>).detail ?? '').trim()
      if (!next) return
      setWord(next)
      setEntry(undefined)
      void haligtree.defineWord(next).then(setEntry)
    }
    window.addEventListener('haligtree:define', open)
    return () => window.removeEventListener('haligtree:define', open)
  }, [])
  useEffect(() => {
    if (!word) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      setWord(null)
    }
    const away = (event: PointerEvent): void => void (!(event.target as Element | null)?.closest?.('[data-wordnet]') && setWord(null))
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('pointerdown', away, true)
    return () => (window.removeEventListener('keydown', onKey, true), window.removeEventListener('pointerdown', away, true))
  }, [word])
  if (!word) return null
  // The term's words are only its name; the meaning is its "Meaning or answer", never written into the words too.
  const save = (sense: Sense): void => {
    const gloss = sense.gloss
    void window.api.captures.create({
      kind: 'word',
      title: word,
      body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: word }] }] }
    }).then(async (id) => {
      await notes.setField('captures', id, 'definition', gloss)
      chime('noted')
      toast(`Kept “${word}” in Lookups`)
      setWord(null)
    })
  }
  return (
    <div data-wordnet role="dialog" aria-label={`Define ${word}`}
      className={cn(FLOAT, POP_ISLANDS, 'fixed top-16 left-1/2 z-[70] w-[min(26rem,calc(100%-2rem))] -translate-x-1/2 p-3 text-control')}>
      <h2 className="px-1 text-title">{word}</h2>
      {entry === undefined ? <p className="mt-2 px-1"><Orb label="Opening WordNet…" /></p> : !entry?.senses.length ? <p className="mt-2 px-1 text-muted-foreground">WordNet has no entry for “{word}”.</p> : (
        <div className="mt-2 flex max-h-[min(28rem,60vh)] flex-col overflow-auto">
          {entry.senses.map((sense, at) => (
            <Island key={`${sense.pos}-${at}`} title={sense.pos} compact>
              <div data-sense={sense.pos} className="flex flex-col gap-1 px-3 py-2">
                <p>{sense.gloss}</p>
                {sense.synonyms.length > 0 && <p className="text-meta text-muted-foreground">Same sense: {sense.synonyms.join(', ')}</p>}
                {sense.broader.length > 0 && <p className="text-meta text-muted-foreground">Broader: {sense.broader.join(', ')}</p>}
                {sense.narrower.length > 0 && <p className="text-meta text-muted-foreground">Narrower: {sense.narrower.join(', ')}</p>}
                <button type="button" data-save-word className="-ml-1.5 mt-0.5 w-fit cursor-pointer rounded-md px-1.5 py-0.5 font-medium transition-colors hover:bg-accent" onClick={() => save(sense)}>Keep in Lookups</button>
              </div>
            </Island>
          ))}
        </div>
      )}
      <p className="mt-2 px-1 text-meta text-muted-foreground">WordNet. Copyright 2006 Princeton University.</p>
    </div>
  )
}
