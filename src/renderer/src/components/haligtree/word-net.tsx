import { useEffect, useState } from 'react'
import { haligtree } from '@/lib/haligtree'
import { writeMeaning } from '@/lib/notes'
import { chime } from '@/lib/sound'
import { Check } from 'lucide-react'
import { num } from '../../../../main/dates'
import { SheetKey } from './import-sheet'
import { Orb } from './orb'
import { refuse, whyFailed } from './ui'
import './print.css'
import './word-net.css'

type Sense = { pos: string; gloss: string; synonyms: string[]; broader: string[]; narrower: string[] }
type Entry = { word: string; senses: Sense[] }

/** A word like “set” has 45 meanings: the first few, the rest a press away. */
const FEW = 3

/**
 * ⌘K's "Define …": a word or a phrase from WordNet, on this Mac. Words picked in a note go to the one Look up card
 * instead (pdf/look-up.tsx), under the words, which offers the meaning into the note; this is for a word asked with
 * nothing picked. Printed on a slip, as a page of a dictionary is: with several meanings the one you press is the one
 * “Keep in Lookups” keeps. Esc, or a press beside it, puts it away. Princeton's notice stays with the entry: the database may be used, and that line has to travel with it.
 */
export function WordNetSheet(): React.JSX.Element | null {
  const [word, setWord] = useState<string | null>(null)
  const [entry, setEntry] = useState<Entry | null | undefined>(undefined)
  const [picked, setPicked] = useState(0)
  const [every, setEvery] = useState(false)
  // The meanings kept from this slip, by their place on it.
  const [kept, setKept] = useState<number[]>([])
  useEffect(() => {
    const open = (event: Event): void => {
      const next = String((event as CustomEvent<string>).detail ?? '').trim()
      if (!next) return
      setWord(next)
      setEntry(undefined)
      setPicked(0)
      setEvery(false)
      setKept([])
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
  const senses = entry?.senses ?? []
  const many = senses.length > 1
  // One more than fits is shown too: a key to see a single other is longer than it.
  const more = senses.length > FEW + 1
  const chosen = senses[picked] as Sense | undefined
  const isKept = kept.includes(picked)
  // The term's first line is its name, and its meaning its "Meaning or answer" (the owner, 19 Dec).
  const save = (): void => {
    if (!chosen || isKept) return
    const gloss = chosen.gloss
    // Said on the key itself, and the slip stays: another meaning can be kept too.
    setKept([...kept, picked])
    void window.api.captures.create({
      kind: 'word',
      title: word,
      body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: word }] }] }
    }).then(async (id) => {
      await writeMeaning(id, gloss, null)
      chime('noted')
    }).catch((error: unknown) => (setKept((was) => was.filter((one) => one !== picked)), refuse(`Could not keep “${word}”: ${whyFailed(error)}`, 'error')))
  }
  // As large as the paper is wide, a long phrase smaller.
  const size = Math.max(24, Math.min(53, 590 / Math.max(...word.split(/\s+/).map((one) => one.length))))
  const near = (words: string, list: string[]): React.JSX.Element | null => (list.length ? <span className="wn-near wn-soft block">{words}: {list.join(', ')}</span> : null)
  return (
    <div data-wordnet role="dialog" aria-label={`Define ${word}`} className="wn-slip mf-cut mf-define-arrive fixed! top-16 left-1/2 z-[70] -translate-x-1/2" data-stock="plain">
      <h2 className="wn-word" style={{ '--wn': `${size}px` } as React.CSSProperties}>{word}</h2>
      {entry === undefined ? <p className="mt-3"><Orb label="Opening WordNet…" /></p> : !senses.length ? <p className="wn-soft mt-3">WordNet has no entry for “{word}”.</p> : (
        <div className="wn-senses mf-more mf-clear" data-pick={many ? '' : undefined} role={many ? 'radiogroup' : undefined} aria-label={many ? 'Meanings' : undefined}>
          {(every || !more ? senses : senses.slice(0, FEW)).map((sense, at) => {
            const words = (
              <>
                <span className="wn-soft">{sense.pos}</span>
                <p>{/[\w)]$/.test(sense.gloss) ? `${sense.gloss}.` : sense.gloss}</p>
                {/* What it is near to, under the one in hand alone: under all of three they buried the meanings. */}
                {at === picked && <>{near('Near it', [...new Set([...sense.synonyms, ...sense.broader])])}{near('Kinds of it', sense.narrower)}</>}
              </>
            )
            return many
              ? <button key={at} type="button" role="radio" aria-checked={at === picked} data-sense={sense.pos} data-own-focus="" className="wn-sense" onClick={() => at !== picked && (chime('tap'), setPicked(at))}>{words}</button>
              : <div key={at} data-sense={sense.pos} className="wn-sense">{words}</div>
          })}
        </div>
      )}
      {chosen && (
        <div className="wn-foot mf-clear">
          <SheetKey look="main" data-save-word="" disabled={isKept} onClick={save}>{isKept && <Check aria-hidden className="size-3.5" strokeWidth={2.6} />}{isKept ? 'In Lookups' : 'Keep in Lookups'}</SheetKey>
          {more && <SheetKey look="bare" data-more-senses="" onClick={() => (chime(every ? 'fold' : 'open'), every && picked >= FEW && setPicked(0), setEvery(!every))}>{every ? `Show the first ${num(FEW)}` : `Show the other ${num(senses.length - FEW)}`}</SheetKey>}
        </div>
      )}
      <p className="wn-credit wn-soft mf-clear">WordNet. Copyright 2006 Princeton University.</p>
    </div>
  )
}
