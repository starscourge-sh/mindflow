import { answersOf, askCloze, clozeNumbers } from '@/lib/blanks'
import { keySaid } from '@/lib/keys'
import { useHere } from '@/lib/split'
import { useToolKeys } from '@/lib/tool-keys'
import { useEffect, useMemo, useRef, useState } from 'react'

import { chime } from '@/lib/sound'
import { call, haligtree, type Due, type Item } from '@/lib/haligtree'
import { sameAnswer } from '../../../../main/study'
import { judge, meaningGrade, useStudyAi } from '@/lib/study-ai'
import { useLive } from '@/lib/haligtree'
import { Orb } from './orb'
import { num } from '../../../../main/dates'
import { textOf } from '../rot-cards'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ProgressBar } from './progress-bar'
import { AskedSide, ItsAnswer } from './card-sides'
import { Flip } from './flip'
import { WithPictures } from './with-pictures'
import { behindOf } from '@/lib/answer-picture'
import { Kbd, toast, typing } from './ui'
import { TAG } from '../../../../main/tag-words'
import { occlusionOf } from '../../../../main/occlusion'
import { clip } from '../../../../main/clip'

/** A card's answer as one short line, for a choice or a typed check. */
const answerLine = (card: Pick<Due, 'prompt' | 'body'>): string => {
  // A fill-in-the-blank's answer is what goes in its gaps, typed Anki-style or made with the blank button.
  const gaps = clozeNumbers(card.prompt).length ? askCloze(card.prompt!).answers : card.prompt?.includes('_____') ? answersOf(card.prompt, textOf(card.body)) : null
  if (gaps?.length) return clip(gaps.join(', '), 140)
  const body = card.body
  // A picture or sound kept in the book is not words to pick: an Anki card's "[bell.mp3](haligtree://assets/...)" read as "bell.mp3".
  const own = typeof body === 'string' ? body.replace(/!?\[[^\]]*\]\(haligtree:\/\/assets\/[^)]*\)/g, '') : body
  const text = textOf(own).replace(new RegExp(`#${TAG}`, 'gu'), '').replace(/\s+/g, ' ').trim()
  return clip(text, 140)
}

/** A card made from a picture answers on its one side: its covered part comes clear. */
const covered = (card: Pick<Item, 'fields'>): boolean => !!occlusionOf(card.fields)

type Step = { card: Due; kind: 'choice' | 'written' }

/**
 * Learn mode: the new cards, learnt before they join the schedule. Each is
 * asked twice, first as a choice of answers and then written out; a miss
 * comes round again a little later. Once both are right it is learnt, and
 * graded for its first time (Good, or Hard if it was ever missed). The bar
 * fills with every right answer.
 */
export function LearnMode({ onDone }: { onDone: () => void }): React.JSX.Element {
  const [cards, setCards] = useState<Due[] | null>(null)
  const [steps, setSteps] = useState<Step[]>([])
  const [right, setRight] = useState(0)
  const [missed, setMissed] = useState<Set<string>>(new Set())
  const [said, setSaid] = useState<{ ok: boolean; picked?: string } | null>(null)
  const [typed, setTyped] = useState('')
  const started = useRef(Date.now())
  // The cards beside each in its deck: what its wrong answers are drawn from.
  const [beside, setBeside] = useState<Record<string, Due[]>>({})
  useEffect(() => void haligtree.round('new').then(async (found) => {
    const some = found.slice(0, 8)
    setBeside(await call<Record<string, Due[]>>('review:beside', some.map((one) => one.id)))
    setCards(some)
    setSteps(some.map((card) => ({ card, kind: some.length > 1 ? 'choice' : 'written' })))
  }), [])
  const step = steps[0]
  // Left partway: what was learnt is kept, and the rest stay new for next time.
  const leave = (): void => {
    if (step && cards?.length) toast(right ? `${num(right)} of ${num(total)} right so far. The rest stay new for next time` : 'The new cards stay new for next time')
    onDone()
  }
  const total = (cards?.length ?? 0) * ((cards?.length ?? 0) > 1 ? 2 : 1)
  // The choices: the right answer and up to three others, in an order fixed for this step.
  const choices = useMemo(() => {
    if (!step || step.kind !== 'choice' || !cards) return []
    // Each choice once, and never the right answer again: two cards with the same answer (an Anki
    // cloze note's blanks, a reversed pair) gave two buttons of the same words under one key, and
    // the round stuck on them.
    const right = answerLine(step.card)
    // Others from its own deck, and only where it has none, cards of its own kind and then the rest of the round: drawn
    // from any of the round's, a Matrix question was offered David, a Leonardo quote and "Sfumato" (R1, 13 Dec), which no
    // one could pick. Two choices that could both be right beat four with two that could not.
    const lines = (some: Due[]): string[] => [...new Set(some.map(answerLine))].filter((one) => one && one !== right)
    const near = (one: Due): number => (one.tier === step.card.tier && one.kind === step.card.kind ? 0 : 1)
    const own = lines([...(beside[step.card.id] ?? [])].sort(() => Math.random() - 0.5))
    const others = own.length ? own : lines(cards.filter((one) => one.id !== step.card.id).sort(() => Math.random() - 0.5).sort((a, b) => near(a) - near(b)))
    const pool = [right, ...others.slice(0, 3)]
    return pool.sort(() => Math.random() - 0.5)
  }, [step, cards, beside])

  const answer = (ok: boolean, picked?: string): void => {
    if (!step || said) return
    chime(ok ? 'good' : 'again')
    setSaid({ ok, picked })
    if (ok) setRight((n) => n + 1)
    else setMissed((all) => new Set(all).add(step.card.id))
  }
  const next = (): void => {
    if (!step || !said) return
    const rest = steps.slice(1)
    if (!said.ok) rest.splice(Math.min(2, rest.length), 0, step)
    else if (step.kind === 'choice') rest.push({ card: step.card, kind: 'written' })
    else void haligtree.grade(step.card.id, missed.has(step.card.id) ? 2 : 3, Date.now() - started.current)
    if (!rest.length) chime('reviewed')
    setSteps(rest)
    setSaid(null)
    setAsking(null)
    setAgain(false)
    setTyped('')
    started.current = Date.now()
  }
  // A written answer: right at once only word for word (capitals and stops aside). Otherwise this Mac judges what it
  // means where it can; elsewhere the answer is shown beside your words and you say whether you had it. How many
  // letters they share decides nothing (19 Nov, the user's ruling: not reliable).
  const ai = useStudyAi(useLive(haligtree.settings, null as Awaited<ReturnType<typeof haligtree.settings>> | null))
  const [asking, setAsking] = useState<'judging' | 'yours' | null>(null)
  // A written answer given, the card shows its own; turned back to its question by hand, it stays so.
  const turned = step?.kind === 'written' && (!!said || asking === 'yours')
  const [again, setAgain] = useState(false)
  const check = (): void => {
    if (!step || said || asking || !typed.trim()) return
    const line = answerLine(step.card)
    if (sameAnswer(typed, line)) return answer(true)
    if (!ai) return setAsking('yours')
    setAsking('judging')
    const card = step.card
    void judge(card.prompt ?? '', line, typed).then((got) => {
      if (step?.card.id !== card.id) return
      setAsking(null)
      if ('verdict' in got) answer(meaningGrade(got.verdict) >= 3)
      else setAsking('yours')
    })
  }
  // Yours to say, beside the answer.
  const own = (ok: boolean): void => (setAsking(null), answer(ok))
  // A tool's keys (lib/tool-keys.ts), as Review's own are: listened for on the window, a key that also moved something else was lost here.
  const here = useHere()
  useToolKeys((event) => {
    if (!here() || event.metaKey || event.ctrlKey || typing()) return false
    const picked = step?.kind === 'choice' && !said && /^[1-4]$/.test(keySaid(event)) ? choices[Number(keySaid(event)) - 1] : undefined
    if (said && (event.key === 'Enter' || event.key === ' ')) next()
    else if (step && picked) answer(picked === answerLine(step.card), picked)
    else if (event.key === 'Escape') leave()
    else return false
    return true
  })

  if (!cards) return <div />
  return (
    <section aria-label="Learn mode" data-learn-mode className="mf-study flex flex-col gap-4 px-5 pt-6 pb-8">
      <div className="flex items-center gap-3 text-sm">
        <p className="flex-1"><strong className="font-semibold">Learn mode.</strong> <span className="text-muted-foreground">Each new card twice, picked then written, until it is learnt.</span></p>
        <Button variant="ghost" size="sm" onClick={leave}>Leave</Button>
      </div>
      {total > 0 && <ProgressBar value={Math.min(1, right / total)} label={`${right} of ${num(total)} right`} thick={4} />}
      {!step ? (
        <div className="flex flex-col items-start gap-3" data-learn-done>
          <h2 className="font-heading text-title font-semibold tracking-[-0.018em]">{cards.length ? `All ${num(cards.length)} learnt` : 'No new cards to learn'}</h2>
          <p className="text-sm text-muted-foreground">{cards.length ? 'They are in your schedule now, and come back in Review when they are due.' : 'Give a gem a question and it waits here as a new card.'}</p>
          <Button variant="outline" size="sm" onClick={onDone}>Back to Review</Button>
        </div>
      ) : (
        <>
          {/* The card itself, as it is studied after. Written, it turns over to be read beside your words: never before, by hand. */}
          <div className={`mf-card-room mf-stage ${turned ? '' : 'pointer-events-none'}`} {...(turned ? { 'data-learn-answer': '' } : {})}>
            <Flip key={`${step.card.id}-${step.kind}`} over={turned && !again && !covered(step.card)} onTurn={(over) => (chime('tap'), setAgain(!over))}
              front={<AskedSide card={step.card} shown={!!said} />} back={turned && <ItsAnswer card={step.card} />} />
          </div>
          <p className="-mb-1 text-control text-(--mf-muted-strong)">{step.kind === 'choice' ? 'Pick the answer' : 'Write the answer'}</p>
          {step.kind === 'choice' ? (
            <div className="grid gap-2" data-choices>
              {choices.map((choice, at) => {
                const isRight = choice === answerLine(step.card)
                const tone = said && (isRight ? 'border-[var(--tt-color-text-green)] bg-[color-mix(in_srgb,var(--tt-color-text-green)_10%,var(--background))]' : said.picked === choice ? 'border-[var(--tt-color-text-red)] bg-[color-mix(in_srgb,var(--tt-color-text-red)_8%,var(--background))]' : 'opacity-60')
                return (
                  <button key={choice} type="button" disabled={!!said} onClick={() => answer(isRight, choice)}
                    className={`relative flex items-start gap-3 rounded-md border bg-background px-3 py-2.5 text-left text-sm transition-colors enabled:hover:bg-accent/50 ${tone || ''}`}>
                    <Kbd className="mt-0.5 shrink-0">{at + 1}</Kbd>
                    <span className="min-w-0 flex-1">{choice}</span>
                  </button>
                )
              })}
            </div>
          ) : (
              <Input autoFocus value={typed} disabled={!!said} onChange={(event) => setTyped(event.target.value)} placeholder="In your own words is fine"
                onKeyDown={(event) => event.key === 'Enter' && !said && (event.preventDefault(), event.stopPropagation(), check())} className="h-10 text-base" />
          )}
          {/* Behind the answer, once it is answered: the picture, the bigger story, why it is so. */}
          {said && behindOf(step.card) && (
            <div data-card-context className="flex flex-col gap-0.5 text-sm leading-relaxed">
              <span className="text-control font-medium text-(--mf-muted-strong)">Behind the answer</span>
              <div className="text-muted-foreground"><WithPictures text={behindOf(step.card)} /></div>
            </div>
          )}
          {said ? (
            <div className="flex items-center gap-3">
              <p className={`flex-1 text-base font-semibold ${said.ok ? 'text-[var(--tt-color-text-green)]' : 'text-[var(--tt-color-text-orange)]'}`}>
                {said.ok ? 'Right.' : 'Not this time: it comes round again shortly.'}
              </p>
              <Button size="sm" onClick={next}>Continue</Button>
            </div>
          ) : step.kind === 'written' && asking === 'yours' ? (
            <div data-learn-yours className="flex flex-wrap items-center gap-2">
              <p className="mr-auto text-base text-foreground">Set your words beside the answer: did you have it?</p>
              <Button size="sm" variant="outline" data-learn-own="no" onClick={() => own(false)}>Not yet</Button>
              <Button size="sm" data-learn-own="yes" onClick={() => own(true)}>I had it</Button>
            </div>
          ) : step.kind === 'written' && asking === 'judging' ? (
            <p className="h-8"><Orb label="Checking what it means, on this Mac…" /></p>
          ) : step.kind === 'written' && <Button size="sm" className="self-start" onClick={check}>Check</Button>}
        </>
      )}
    </section>
  )
}

/**
 * Practise a tag without counting: its cards one after another, the answer
 * on Space, and nothing scheduled or graded. J or → for the next, K or ← for
 * the one before, Esc to stop.
 */
export function PractiseTag({ tag, onClose }: { tag: string; onClose: () => void }): React.JSX.Element {
  const [cards, setCards] = useState<(Item & { body: unknown })[] | null>(null)
  const [at, setAt] = useState(0)
  const [shown, setShown] = useState(false)
  useEffect(() => void haligtree.tagCards(tag).then(setCards), [tag])
  const go = (by: number): void => {
    if (!cards?.length) return
    const to = Math.max(0, Math.min(cards.length - 1, at + by))
    if (to === at) return void chime('nope')
    chime('page')
    setAt(to)
    setShown(false)
  }
  const here = useHere()
  useToolKeys((event) => {
    if (!here() || event.metaKey || event.ctrlKey || typing()) return false
    const run = { ' ': () => (shown ? go(1) : (chime('reveal'), setShown(true))), j: () => go(1), ArrowRight: () => go(1), k: () => go(-1), ArrowLeft: () => go(-1), Escape: onClose }[keySaid(event)]
    run?.()
    return !!run
  })
  if (!cards) return <div />
  const card = cards[at]
  return (
    <section aria-label="Practise" data-practise className="mf-study flex flex-col gap-4 px-5 py-6">
      <div className="flex items-center gap-3 text-sm">
        <p className="flex-1"><strong className="font-semibold">Practise #{tag}.</strong> <span className="text-muted-foreground">Nothing here is counted or scheduled.</span></p>
        <span className="text-muted-foreground tabular-nums">{cards.length ? `${num(at + 1)} of ${num(cards.length)}` : ''}</span>
        <Button variant="ghost" size="sm" onClick={onClose}>Stop</Button>
      </div>
      {!card ? <p className="text-sm text-muted-foreground">No card carries #{tag} yet. Give one of its gems a question, or write a line as question :: answer.</p> : (
        <>
          <div className="mf-card-room mf-stage" {...(shown ? { 'data-practise-answer': '' } : {})}>
            <Flip key={card.id} over={shown && !covered(card)} onTurn={(over) => (chime('reveal'), setShown(over))} front={<AskedSide card={card} shown={shown} />} back={shown && <ItsAnswer card={card} />} />
          </div>
          <Button size="lg" onClick={() => (shown ? go(1) : (chime('reveal'), setShown(true)))} className={`self-center ${shown && at === cards.length - 1 ? 'invisible' : ''}`}>{shown ? 'Next card' : 'Show the answer'} <Kbd>Space</Kbd></Button>
        </>
      )}
    </section>
  )
}
