import { useEffect, useMemo, useRef, useState } from 'react'

import { artAgain, patternOf, printsOf, useCardArt, type Worn } from '@/lib/card-art'
import { call, haligtree } from '@/lib/haligtree'
import { byKeys } from '@/lib/motion'
import { readFiles } from '@/lib/media-files'
import { chime } from '@/lib/sound'
import { num } from '../../../../main/dates'
import type { AddResult } from '../../../../main/media-words'
import { Button } from '@/components/ui/button'
import { cardStock } from './card-shelves'
import { CardPanel } from './card-face'
import { PickerAt, placeFor } from './picker-at'
import type { Print } from './print'
import type { RowItem } from './row-menu'
import { refuse, toast } from './ui'

/**
 * “Choose picture…”, in the right-click menu of a card and of a deck: which picture the app prints on it. The app's own
 * choice first, then the deck's pictures, then the ones in Files, and last the pattern drawn from the deck's name.
 */
type Asked =
  | { kind: 'card'; card: Worn }
  /** `shared`: a deck brought in, by its own name; else one of your own, by its tag. */
  | { kind: 'deck'; tag: string; name: string; shared?: string }
type Put = Asked & { at: DOMRect }
const ASK = 'haligtree:choose-picture'

/** The line itself. A card with parts of its picture covered has no other picture to wear. */
export const choosePictureItem = (asked: Asked, at?: () => Element | null, icon?: React.JSX.Element): RowItem => ({
  label: 'Choose picture…', icon,
  run: () => void window.dispatchEvent(new CustomEvent(ASK, { detail: { ...asked, at: placeFor(at?.()) } satisfies Put }))
})

const ACROSS = 3
const MORE = 12

/** Mounted once a window; it opens beside what was right-clicked. */
export function ChoosePicture(): React.JSX.Element | null {
  const [asked, setAsked] = useState<Put | null>(null)
  useEffect(() => {
    const ask = (event: Event): void => (chime('open'), setAsked((event as CustomEvent<Put>).detail))
    window.addEventListener(ASK, ask)
    return () => window.removeEventListener(ASK, ask)
  }, [])
  return asked && <Chooser key={asked.kind === 'card' ? asked.card.id : asked.tag} asked={asked} onClose={() => setAsked(null)} />
}

function Chooser({ asked, onClose }: { asked: Put; onClose: () => void }): React.JSX.Element {
  const art = useCardArt()
  const [found, setFound] = useState<string[] | null>(null)
  const [most, setMost] = useState(MORE)
  const grid = useRef<HTMLDivElement>(null)
  const card: Worn = asked.kind === 'card' ? asked.card : { id: '', tags: [asked.tag], shared: asked.shared }
  const stock = cardStock({ id: card.id, tags: card.tags, source: card.shared ?? card.source ?? null })
  const pattern = patternOf(card)
  const now = !art ? undefined : (asked.kind === 'card' ? art.cards[card.id] : art.chosen[asked.tag]) ?? null
  // What the app would choose with nothing chosen: this card's, or this deck's, own word left out.
  const own = asked.kind === 'card' ? card.picture : null
  const usual: Print | null = useMemo(() => {
    if (!art) return null
    const without = <T,>(all: Record<string, T>, key: string): Record<string, T> => Object.fromEntries(Object.entries(all).filter(([one]) => one !== key))
    return printsOf(card, asked.kind === 'card' ? { ...art, cards: without(art.cards, card.id) } : { ...art, chosen: without(art.chosen, asked.tag) }).front
  }, [art]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let gone = false
    const deck = asked.kind === 'deck' ? asked.shared ?? asked.tag : card.shared ?? card.tags[0]
    const shared = asked.kind === 'deck' ? !!asked.shared : !!card.shared
    void Promise.all([deck ? call<string[]>('decks:art', deck, shared) : [], readFiles()]).then(([decks, files]) => {
      if (!gone) setFound([...new Set([...decks, ...files.filter((one) => one.kind === 'picture' && !one.gone && !one.private).map((one) => one.src)])])
    }, () => !gone && setFound([]))
    return () => { gone = true }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // The one in use has the keys as it opens, so ↵ changes nothing.
  const ready = !!found && now !== undefined
  useEffect(() => {
    if (ready) (grid.current?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? grid.current?.querySelector('button'))?.focus({ preventScroll: true })
  }, [ready])

  const put = (to: string | null): Promise<unknown> => (asked.kind === 'card' ? call('cards:art:set', card.id, to) : haligtree.setTag(asked.tag, { art: to })).then(artAgain)
  const choose = (to: string | null): void => {
    onClose()
    if (now === undefined || to === now) return
    void put(to).then(() => {
      chime('settled')
      toast(to === null ? 'The app chooses the picture again' : 'Picture changed', () => void put(now).then(() => chime('undo')))
    }, () => refuse('The picture could not be changed', 'error'))
  }
  const bring = async (): Promise<void> => {
    const [picked] = await call<{ path: string }[]>('media:pick')
    if (!picked) return
    const told = await call<AddResult>('media:add', [{ path: picked.path }])
    const one = [...told.added, ...told.revived, ...told.met][0]
    if (one?.kind === 'picture') return choose(one.src)
    onClose()
    refuse(one ? 'That file is not a picture. It is in Files' : told.refused[0]?.why ?? 'That file could not be read')
  }

  const shown = (found ?? []).filter((src) => src !== own && !(usual && 'src' in usual && usual.src === src))
  // The one in use is always there to see, however far down it would stand.
  const first = [...shown.filter((src) => src === now), ...shown.filter((src) => src !== now)].slice(0, most)
  const one = (key: string, to: string | null, label: string, print: Print | null, picture?: string | null): React.JSX.Element => (
    <button key={key} type="button" data-pick-picture={key} aria-pressed={to === now} aria-label={label} onClick={() => choose(to)} className="mf-choice">
      <span className="mf-cut" data-stock={stock}><CardPanel own={picture} print={print} stock={stock} tiny picking /></span>
    </button>
  )
  return (
    <PickerAt at={asked.at} label="Choose a picture" onClose={onClose}>
      <div data-choose-picture={asked.kind} className="flex flex-col gap-2 p-1.5">
        <h2 className="px-1 text-body font-semibold text-foreground">{asked.kind === 'card' ? 'Picture for this card' : `Picture for ${asked.name}`}</h2>
        {ready && (
          <div ref={grid} className="mf-choices" data-moved={byKeys() || undefined}
            onKeyDown={(event) => {
              const all = [...event.currentTarget.querySelectorAll<HTMLElement>('.mf-choice')]
              const at = all.indexOf(document.activeElement as HTMLElement)
              const to = ({ ArrowRight: at + 1, ArrowLeft: at - 1, ArrowDown: at + ACROSS, ArrowUp: at - ACROSS, Home: 0, End: all.length - 1 } as Record<string, number | undefined>)[event.key]
              if (at < 0 || to === undefined) return
              event.preventDefault()
              all[Math.min(all.length - 1, Math.max(0, to))].focus()
            }}>
            {one('auto', null, 'The app’s own choice', usual, own)}
            {first.map((src) => one(src, src, 'A picture', { src }))}
            {one('pattern', '~', 'The deck’s pattern', pattern)}
          </div>
        )}
        <p className="px-1 text-meta text-pretty text-muted-foreground">The first is the app’s own choice, the last a pattern drawn from the deck’s name.</p>
        <div className="flex flex-wrap gap-1">
          {shown.length > most && <Button variant="ghost" size="sm" data-more-pictures onClick={() => (chime('open'), setMost(most + MORE))}>Show {num(Math.min(MORE, shown.length - most))} more</Button>}
          <Button variant="ghost" size="sm" data-bring-picture onClick={() => void bring()}>From your Mac…</Button>
        </div>
      </div>
    </PickerAt>
  )
}
