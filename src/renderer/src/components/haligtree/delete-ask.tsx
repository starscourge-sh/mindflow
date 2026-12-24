import { useEffect, useMemo, useState, type ComponentType } from 'react'
import { Trash2 } from 'lucide-react'

import { haligtree } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { num, plural } from '../../../../main/dates'
import { HoldButton } from './hold-button'
import { ImportSheet, SheetKey } from './import-sheet'
import { ListSearch } from './note-list'
import { Rolling, VirtualList } from './ui'

/** Past this many, a field to find one stands over them. */
const FIND_OVER = 12
/** What the kinds that have a plain plural of their own are called; a mixed lot is "things". */
const PLAIN: Record<string, string> = { Note: 'note', Capture: 'note', Task: 'task', Gem: 'gem', Card: 'card', Question: 'question', Goal: 'goal', File: 'file', Quote: 'quote', Link: 'link', Event: 'event', Calendar: 'calendar', Practice: 'practice' }

/**
 * “Delete these 312 notes for good?”: what cannot come back, named before it goes. Each by its name and how long it is,
 * the longest first, as they are the ones you would miss; “Keep” on a row takes it out and the heading counts down. Held
 * to delete, never clicked. Notes, gems, tasks, files, or a mix of them: whatever the Bin holds.
 */
export function DeleteAsk<T extends { type: string; id: string; title: string; private?: number }>({ list, nameOf, kindOf, iconOf, onKeep, onForget }: {
  list: T[]
  nameOf: (one: T) => { text: string }
  kindOf: (one: T) => string
  iconOf: (one: T) => ComponentType<{ className?: string }> | undefined
  /** Nothing is deleted. */
  onKeep: () => void
  onForget: (list: T[]) => void
}): React.JSX.Element {
  const key = (one: T): string => `${one.type}:${one.id}`
  const [words, setWords] = useState<Record<string, number>>({})
  const [kept, setKept] = useState<Set<string>>(new Set())
  const [find, setFind] = useState('')
  useEffect(() => {
    let old = false
    void haligtree.binWords(list).then((found) => !old && setWords(found))
    return () => void (old = true)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const sorted = useMemo(() => [...list].sort((a, b) => (words[key(b)] ?? -1) - (words[key(a)] ?? -1)), [list, words])
  const said = find.trim().toLocaleLowerCase()
  const shown = said ? sorted.filter((one) => nameOf(one).text.toLocaleLowerCase().includes(said)) : sorted
  const going = list.filter((one) => !kept.has(key(one)))
  const kinds = new Set(list.map((one) => PLAIN[kindOf(one)] ?? 'thing'))
  const noun = kinds.size === 1 ? [...kinds][0] : 'thing'
  const one = list.length === 1
  const long = list.length > FIND_OVER
  const lengths = Object.keys(words).length > 1
  const flip = (id: string): void => {
    chime(kept.has(id) ? 'off' : 'on')
    setKept((was) => {
      const next = new Set(was)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }
  return (
    <ImportSheet label={`Delete ${plural(going.length, noun)} for good?`} role="alertdialog" width={long ? 460 : 380} data-bin-ask={going.length} first="[data-hold]" onLeave={onKeep}>
      <h2>{one ? `Delete this ${noun} for good?` : going.length ? <>Delete {going.length === 1 ? 'this' : 'these'} <Rolling text={num(going.length)} /> {going.length === 1 ? noun : `${noun}s`} for good?</> : 'You are keeping them all'}</h2>
      <p className="ims-say">There is no way back after this.{long && lengths ? ' The longest are on top, as they are the ones you would miss.' : ''}</p>
      {long && <ListSearch value={find} onChange={setFind} onDone={() => undefined} placeholder="Find one to keep" className="w-full" />}
      <div className={`ims-rows ims-long mf-more ${one ? 'min-h-0!' : ''}`} role="list" aria-label="What is deleted">
        {shown.length ? (
          <VirtualList items={shown} keyOf={key} estimate={38} rowClass="">
            {(each) => {
              const id = key(each)
              const staying = kept.has(id)
              const Icon = iconOf(each) ?? Trash2
              return (
                <div role="listitem" data-delete-row={id} data-private={each.private ? '' : undefined} data-kept={staying ? '' : undefined} className="ims-row ims-still">
                  <Icon className="size-4 shrink-0" />
                  <span className="ims-main private-text">{nameOf(each).text}</span>
                  {words[id] !== undefined && <span className="ims-soft">{plural(words[id], 'word')}</span>}
                  {!one && <button type="button" data-delete-keep="" data-own-focus="" aria-pressed={staying} className="ims-keep" onClick={() => flip(id)}>{staying ? 'Delete it' : 'Keep'}</button>}
                </div>
              )
            }}
          </VirtualList>
        ) : <p className="ims-none">None has “{find.trim()}” in its name.</p>}
      </div>
      <div className="ims-foot">
        <SheetKey look="bare" data-delete-no="" onClick={onKeep}>{one ? 'Keep it' : 'Keep them all'}</SheetKey>
        <HoldButton variant={null} disabled={!going.length} className="timer-key ims-hold" done="Deleting…" onHold={() => onForget(going)}>Hold to delete</HoldButton>
      </div>
    </ImportSheet>
  )
}
