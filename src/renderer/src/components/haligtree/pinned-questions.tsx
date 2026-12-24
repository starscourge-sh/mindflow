import { useEffect, useRef } from 'react'
import { AnimatePresence, motion, useAnimate } from 'motion/react'
import { shift } from '@/lib/motion'

import { chime } from '@/lib/sound'
import { useLive, haligtree, shownName, type PinnedQuestion, type Settings } from '@/lib/haligtree'
import { Tip, refuse, toast } from './ui'
import { num } from '../../../../main/dates'
import { clip } from '../../../../main/clip'
import { Orbit } from '@/components/ui/icons'
import { quoted } from '../../../../main/clip'

const short = (text: string, n = 36): string => clip(text, n) || 'New note'

/**
 * Keep a question in view, or stop; twelve at most, as Feynman kept twelve
 * problems. Undoable.
 */
export async function pinQuestion(id: string, title: string, on: boolean, quiet = false): Promise<void> {
  const done = await haligtree.pinQuestion(id, on)
  if (!done) return refuse('Twelve questions show in quick capture already. Stop showing one first')
  chime(on ? 'watch' : 'unpin')
  if (!quiet) toast(on ? `Now showing in quick capture: ${short(title, 24)}` : 'No longer showing in quick capture', () => void pinQuestion(id, title, !on, true))
}

/**
 * A capture's words as a clue in one of the questions kept in view. With a
 * capture already kept, it moves into the question; with words not yet sent,
 * `text` is the clue, and `doc` the words as written (pictures, links), drawn as the clue.
 */
export async function clueInto(question: PinnedQuestion, from: { captureId?: string; text?: string; doc?: unknown }, onUndo?: () => void): Promise<boolean> {
  const clue = await haligtree.addClue(question.id, from.text ?? '', from.captureId, from.doc)
  if (!clue) {
    refuse('That note or question is no longer kept')
    return false
  }
  chime('clue')
  toast(`A clue in ${quoted(short(shownName(question.title)), 80)}`, () => void haligtree.dropClue(clue).then(() => (chime('undo'), onUndo?.())))
  return true
}

/**
 * A chip that nods once, a 2px lift and back, the moment the words being
 * written come to be about it: the link is felt as it is made, not only
 * shown. Once per time it comes to match; still with Reduce motion.
 */
function Nod({ on, children }: { on: boolean; children: React.ReactNode }): React.JSX.Element {
  const [scope, animate] = useAnimate<HTMLSpanElement>()
  // Arriving already about it (the box shows only those) counts: it nods as it lands.
  const was = useRef(false)
  useEffect(() => {
    const now = on && !was.current
    was.current = on
    if (!now || !scope.current) return
    void animate(scope.current, { transform: [shift('translateY(0px)'), shift('translateY(-2px)'), shift('translateY(0px)')] }, { duration: 0.36, ease: [0.42, 0, 0.58, 1] as const, delay: 0.2 })
  }, [on]) // eslint-disable-line react-hooks/exhaustive-deps
  return <span ref={scope} data-nod={on || undefined} className="inline-block">{children}</span>
}

/**
 * The questions you keep in view, small, beside something new: while you
 * capture, and while you tidy the inbox. One click matches the new thing to
 * what you are actually trying to work out. Nothing at all with none in
 * view, or with the setting off.
 */
export function PinnedQuestions({ onPick, className = '', only, nod }: { onPick: (question: PinnedQuestion) => void; className?: string; /** Only the ones this says yes to: the box offers those its words are about. */ only?: (title: string) => boolean; /** The ones the words being written are about: each nods once as the link is made. */ nod?: (title: string) => boolean }): React.JSX.Element | null {
  const settings = useLive(haligtree.settings, null as Settings | null)
  const every = useLive(haligtree.pinnedQuestions, [] as PinnedQuestion[])
  const pinned = only ? every.filter((one) => only(one.title)) : every
  if (!pinned.length || settings?.pinnedQuestions === false) return null
  return (
    <div className={`flex min-w-0 flex-wrap items-center gap-1 text-xs text-muted-foreground ${className}`}>
      <span className="mr-0.5 flex shrink-0 items-center gap-1.5">
        <Orbit className="size-3.5" />
        Helps answer
      </span>
      <AnimatePresence initial={false}>
        {pinned.map((question, index) => (
          <motion.span key={question.id} layout="position" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.92 }}
            transition={{ duration: 0.18, delay: index * 0.025, ease: [0.42, 0, 0.58, 1] as const }}>
            <Nod on={!!nod?.(shownName(question.title))}>
            <Tip label={`Add this to ${question.private ? 'this question' : quoted(short(shownName(question.title), 60), 80)} as a clue, a piece of the answer. It has ${question.clues === 1 ? '1 clue' : `${num(question.clues)} clues`} so far`}>
              <button type="button" data-private={question.private ? '' : undefined} onClick={() => onPick(question)}
                className="max-w-48 truncate rounded-full border px-2 py-0.5 text-(--mf-muted-strong) transition-colors hover:border-foreground/30 hover:bg-accent hover:text-foreground">
                <span className="private-text">{short(shownName(question.title), 40)}</span>
              </button>
            </Tip>
            </Nod>
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  )
}
