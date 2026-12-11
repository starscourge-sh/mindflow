import { useEffect, useRef, useState } from 'react'
import type { Editor } from '@tiptap/core'
import { AnimatePresence, motion } from 'motion/react'
import { spareTab } from '@/extensions/tab-stays'
import { KIND_ICON, kindOf } from '@/lib/goal-kind'

import { menuShowing } from '@/lib/menu-keys'
import { EASE, shift } from '@/lib/motion'
import { useLive, haligtree, type Item, type PinnedQuestion, type Settings } from '@/lib/haligtree'
import { PinnedQuestions } from './pinned-questions'
import { GoalChips, goalsToLog } from './goals-view'
import { Kbd, Tip } from './ui'
import { clip } from '../../../../main/clip'
import { Orbit } from '@/components/ui/icons'
import { Hash, Quote } from 'lucide-react'
import { hoverNote } from './note-preview'
import { quoted } from '../../../../main/clip'

/** Words too common to say what a note is about. */
const COMMON = new Set('this that with from have what when where which will would about there their them they then than into your just like some more most also been were very much many only over such even does done make made after before because could should still here start keep first every thing things want need know think good time really something going back down well right same each other while being these those'.split(' '))

/** The words of a line that say what it is about, cut to their first four letters: "walking" and "walk" meet. */
const stems = (text: string): Set<string> =>
  new Set((text.toLowerCase().match(/\p{L}{4,}/gu) ?? []).filter((word) => !COMMON.has(word)).map((word) => word.slice(0, 4)))

type Offer = { kind: 'question'; one: PinnedQuestion; shared: number } | { kind: 'goal'; one: Item; shared: number } | { kind: 'ask'; one: { id: string; title: string }; shared: number } | { kind: 'tag'; one: { id: string; title: string }; tags: string[]; shared: number } | { kind: 'said'; one: { id: string; title: string }; who: string; site: string; title?: string; shared: number }

/** The first line that ends in "?", not a clue line ("+name: …"): what "Keep as a question" would keep. */
export const askedLine = (words: string): string | null =>
  words.split('\n').map((line) => line.trim()).find((line) => line.length > 1 && line.endsWith('?') && !line.startsWith('+')) ?? null

const short = (text: string, n = 40): string => clip(text, n) || 'New note'

/**
 * Where else the box's words could go, kept calm: one quiet line, and only
 * when the words are plainly about one thing. A question is offered when two
 * of its words are written (half of them in a long one, or its one word); a
 * goal only when three in four are, so a note is not asked about every goal
 * you have; nothing it already links to, and nothing under a long piece. Tab or a
 * click adds it. The rest wait in the gear menu (`onHidden` says how many,
 * `all` shows them all as chips). With none of those, a line ending in "?"
 * is offered as a question of its own: "Keep as a question", on the same key.
 */
export function BoxOffers({ words, linked, all, onHidden, onClue, onLog, onAsk, onTag, author, onSaid, quietAsk = false }: { /** A quote's author as the page in front states it (App.tsx pageSaid), and its site: offered first. */ author?: { who: string; site: string; title?: string } | null; onSaid?: () => void; words: string; /** Put these tags on the words (the tags the notes most like them carry, from your own). */ onTag?: (tags: string[]) => void; /** Said on the line of what it will be (WillDo's "or a question"): Tab still takes it, nothing shown here. */ quietAsk?: boolean; /** The note as saved (JSON): what it links to already. */ linked?: string; all: boolean; onHidden: (count: number) => void; onClue: (question: PinnedQuestion) => void; onLog: (goal: Item) => void; /** Keep the box's words as a new question, this line its name. */ onAsk: (line: string) => void }): React.JSX.Element | null {
  const settings = useLive(haligtree.settings, null as Settings | null)
  const pinned = useLive(haligtree.pinnedQuestions, [] as PinnedQuestion[])
  const goals = useLive(() => haligtree.items('goal'), [] as Item[], [], ['item'])
  // Added once: the line goes, so it is not offered twice.
  const [taken, setTaken] = useState<string[]>([])
  const said = stems(words)
  const count = (title: string): number => [...stems(title)].filter((stem) => said.has(stem)).length
  const questions = settings?.pinnedQuestions === false ? [] : pinned
  const offers: Offer[] = [
    ...questions.map((one) => ({ kind: 'question' as const, one, shared: count(one.title) })),
    ...goalsToLog(goals).map((one) => ({ kind: 'goal' as const, one, shared: count(one.title) }))
  ]
  // A question: half its words at least, and two once it has two. A goal: three in four, and two at least.
  const strong = (offer: Offer): boolean => {
    const size = stems(offer.one.title).size
    return offer.shared >= (offer.kind === 'goal' ? Math.max(2, Math.ceil(size * 0.75)) : Math.max(Math.min(2, size), Math.ceil(size / 2)))
  }
  // The best one: the most words in common, a question before a goal.
  // One the note already links to is not offered again; nor is anything for a
  // long piece, which shares a few words with everything (the gear menu has them).
  const long = words.trim().split(/\s+/).length > 80
  const matched = all || long ? undefined : offers.filter((offer) => strong(offer) && !taken.includes(offer.one.id) && !linked?.includes(offer.one.id)).sort((a, b) => b.shared - a.shared)[0]
  const hidden = all ? 0 : offers.length - (matched ? 1 : 0)
  // Your own tags the notes most like these words carry (the offer line's “Tag it”, offers.ts), two at most, read
  // once the words rest: what sorting a capture by hand would give it, offered before it is kept.
  const [near, setNear] = useState<string[]>([])
  useEffect(() => {
    let live = true
    if (!onTag || all || long || words.trim().split(/\s+/).length < 4) return setNear([])
    void window.api.haligtree<{ tags: { tag: string }[] } | null>('offers:note', '', words, [], 'box').then((found) => live && setNear((found?.tags ?? []).map((one) => one.tag).slice(0, 2)), () => undefined)
    return () => void (live = false)
  }, [words, all, long]) // eslint-disable-line react-hooks/exhaustive-deps
  const tagged = near.length ? `tag:${near.join(' ')}` : ''
  const tagOffer: Offer | undefined = tagged && !taken.includes(tagged) ? { kind: 'tag', one: { id: tagged, title: near.map((tag) => `#${tag}`).join(' ') }, tags: near, shared: 0 } : undefined
  // Nothing it is about yet, and a line asks something: it can be a question of its own.
  const asked = askedLine(words)
  const saidOffer: Offer | undefined = author?.who && onSaid ? { kind: 'said', one: { id: `said:${author.who}`, title: author.who }, who: author.who, site: author.site, title: author.title, shared: 0 } : undefined
  const best: Offer | undefined = saidOffer ?? matched ?? tagOffer ?? (all || long || !asked || taken.includes(`ask:${asked}`) ? undefined : { kind: 'ask', one: { id: `ask:${asked}`, title: asked }, shared: 0 })
  useEffect(() => onHidden(hidden), [hidden]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onHidden(0), []) // eslint-disable-line react-hooks/exhaustive-deps
  const take = (): void => {
    if (!best) return
    setTaken((was) => [...was, best.one.id])
    if (best.kind === 'question') onClue(best.one)
    else if (best.kind === 'ask') onAsk(best.one.title)
    else if (best.kind === 'tag') onTag?.(best.tags)
    else if (best.kind === 'said') onSaid?.()
    else onLog(best.one)
  }
  const latest = useRef(take)
  latest.current = take
  // Tab in the writing adds it, once nothing else has taken Tab (a list's indent, a word's meaning, a menu of
  // suggestions): a Tab with no job in the words (spareTab), taken before the words hear it. Left to them, it stayed
  // put in the note (TabStays) and quick capture's grown box then wrote it as a tab (windows/box.tsx), so "Add ⇥"
  // never added it.
  const on = !!best
  useEffect(() => {
    if (!on) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Tab' || event.defaultPrevented || event.shiftKey || event.metaKey || event.altKey || event.ctrlKey) return
      const editor = (event.target as HTMLElement | null)?.closest?.<HTMLElement & { editor?: Editor }>('.ProseMirror')?.editor
      if (!editor || !spareTab(editor) || menuShowing('.tiptap-suggestion-popup')) return
      event.preventDefault()
      event.stopPropagation()
      latest.current()
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [on])
  if (all) {
    if (!offers.length) return null
    return (
      <div data-chrome data-box-offers className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 px-[4.75rem] pb-1">
        <PinnedQuestions onPick={onClue} />
        <GoalChips onPick={onLog} />
      </div>
    )
  }
  return (
    <AnimatePresence initial={false}>
      {best && !(quietAsk && best.kind === 'ask') && (
        <motion.div key={best.kind === 'ask' ? 'ask' : best.one.id} data-chrome data-box-offers data-offer={best.kind}
          initial={{ opacity: 0, transform: shift('translateY(3px)') }} animate={{ opacity: 1, transform: shift('translateY(0px)') }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: EASE }}
          className="flex min-w-0 items-center gap-1.5 px-[4.75rem] pb-1 text-xs text-muted-foreground">
          {best.kind === 'said' ? (
            <>
              <Quote className="size-3.5 shrink-0" />
              <span className="min-w-0 truncate">{best.title ? 'The video names its channel: ' : 'The page names its author: '}<span data-box-said className="text-(--mf-muted-strong)">{clip(best.who, 40)}</span>{best.title ? <> · {clip(best.title, 44)}</> : best.site ? <>, on {clip(best.site, 30)}</> : null}</span>
              <span aria-hidden className="shrink-0">·</span>
              <Tip label={best.title ? 'Read from the video page itself, not guessed. Fills Who said it with the channel and Where from with the video' : `Read from the page's own author line, not guessed. Fills Who said it${best.site ? ' and Where from' : ''}`}>
                <button type="button" data-box-said-take onClick={take} className="flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1 py-0.5 font-medium text-(--mf-muted-strong) transition-colors hover:bg-accent hover:text-foreground">
                  Use it <Kbd>⇥</Kbd>
                </button>
              </Tip>
            </>
          ) : best.kind === 'tag' ? (
            <>
              <Hash className="size-3.5 shrink-0" />
              <span className="min-w-0 truncate">Tag it <span className="text-(--mf-muted-strong)">{best.one.title}</span></span>
              <span aria-hidden className="shrink-0">·</span>
              <Tip label="Your notes most like this one carry it">
                <button type="button" data-box-tag onClick={take} className="flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1 py-0.5 font-medium text-(--mf-muted-strong) transition-colors hover:bg-accent hover:text-foreground">
                  Add <Kbd>⇥</Kbd>
                </button>
              </Tip>
            </>
          ) : best.kind === 'ask' ? (
            <>
              <Orbit className="size-3.5 shrink-0" />
              <span className="min-w-0 truncate text-(--mf-muted-strong)">{quoted(short(best.one.title, 48), 80)}</span>
              <span aria-hidden className="shrink-0">·</span>
              <Tip label="A question of its own in Writing: it collects dated clues until you know the answer">
                <button type="button" onClick={take} className="flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1 py-0.5 font-medium text-(--mf-muted-strong) transition-colors hover:bg-accent hover:text-foreground">
                  Keep as a question <Kbd>⇥</Kbd>
                </button>
              </Tip>
            </>
          ) : <>
          {best.kind === 'question' ? <Orbit className="size-3.5 shrink-0" /> : (() => { const Mark = KIND_ICON[kindOf(best.one)]; return <Mark data-goal-mark={kindOf(best.one)} className="size-3.5 shrink-0" /> })()}
          <span className="min-w-0 truncate">
            {best.kind === 'question' ? 'Helps answer' : 'Log to'}{' '}
            <span {...hoverNote(best.kind, best.one.id)} data-private={best.kind === 'goal' && best.one.private ? '' : undefined} className={`text-(--mf-muted-strong) ${best.kind === 'goal' ? 'private-text' : ''}`}>{quoted(short(best.one.title), 80)}</span>
          </span>
          <span aria-hidden className="shrink-0">·</span>
          <Tip label={best.kind === 'question' ? `Add this to ${quoted(short(best.one.title, 60), 80)} as a clue, a piece of the answer` : `Log this against ${quoted(short(best.one.title, 60), 80)}`}>
            <button type="button" onClick={take} className="flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1 py-0.5 font-medium text-(--mf-muted-strong) transition-colors hover:bg-accent hover:text-foreground">
              Add <Kbd>⇥</Kbd>
            </button>
          </Tip>
          </>}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
