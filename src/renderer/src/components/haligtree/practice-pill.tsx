import { useEffect, useRef, useState } from 'react'

import { chime } from '@/lib/sound'
import { ANSWER, TAKE_BACK } from '../../../../main/waits'
import { offerUndo, takeBack } from '@/lib/float-undo'
import { Check, X } from '@/components/ui/icons'
import { IDLE_PAUSE_SEC, START_MIN, type Fill } from '../../../../main/practice-rules'
import { practices, type Ended } from '@/lib/practices'
import { haligtree, type Focus } from '@/lib/haligtree'
import { usePatience } from '@/lib/patience'
import { Tip, Typed } from './ui'

/**
 * A practice in the timer: what its stage is in words, the guard against a timer left
 * running, and "What stuck?" as it ends (main/practices.ts).
 * Started with “Try 5 min”, it asks at 5 whether to keep going (never stops you).
 */

/** Bright gold for the first 5 minutes, the part that counts most. */
const GOLD = 'var(--mf-gold)'
/** The gold's glow, for the moment at 5 and the target met. */
const GLOW = 'color-mix(in oklab, var(--mf-gold) 55%, transparent)'

/** What the stage is, in words, for the line under the time (never the only sign of it). */
export const stageWords = (fill: Fill, target: number): string =>
  fill.stage === 'start' ? `${target} min target` : fill.stage === 'min' ? `${START_MIN} min done` : 'Target reached'

/** Whether this session is asked this for the first time, from now on no longer. */
function firstAsk(what: string, id: string): boolean {
  try {
    if (localStorage.getItem(what) === id) return false
    localStorage.setItem(what, id)
  } catch {
    // Nowhere to keep it: asked as if new.
  }
  return true
}

/**
 * The two safeguards, for a practice running: nobody at the Mac for a few
 * minutes pauses it (from when they left, so those minutes never count) and
 * it carries on once they are back; and at twice the target, one gentle ask
 * whether you are still going. Gives back whether that ask is up, and its answer.
 */
export function usePracticeGuard(focus: Focus, ms: number): { asking: boolean; idlePaused: boolean; keepGoing: () => void; five: boolean; carryOn: () => void } {
  const target = focus.practiceTarget ?? 0
  const [idlePaused, setIdlePaused] = useState(false)
  const latest = useRef({ focus, idlePaused })
  latest.current = { focus, idlePaused }
  useEffect(() => {
    if (!target) return
    const look = setInterval(() => void window.api.idleSeconds().then((seconds) => {
      const { focus: one, idlePaused: held } = latest.current
      if (!held && !one.pausedAt && seconds >= IDLE_PAUSE_SEC)
        void practices.idle(one.id, new Date(Date.now() - seconds * 1000).toISOString()).then((done) => done && setIdlePaused(true))
      // Back at the Mac: on again, the minutes away left out.
      else if (held && seconds < 5) void haligtree.resumeSession(one.id).then(() => (setIdlePaused(false), chime('on')))
    }), 5000)
    return () => clearInterval(look)
  }, [target])
  // Paused or resumed by hand meanwhile: that is yours, not the guard's.
  useEffect(() => void (!focus.pausedAt && setIdlePaused(false)), [focus.pausedAt])
  // Each asked once a session, kept where both of the timer's pages see it: carried onto the strip, it does not ask again.
  const [asking, setAsking] = useState(false)
  useEffect(() => {
    if (target && ms >= target * 2 * 60_000 && firstAsk('practice-long', focus.id)) setAsking(true)
  }, [ms, target, focus.id])
  // “Try 5 min”, and they are up: the session goes on toward its full length, asked once whether to. Left alone it
  // keeps running. Never asked of one first seen long past the 5, nor of one started for its whole length.
  const [five, setFive] = useState(false)
  const short = target && focus.plannedMs && ms >= focus.plannedMs ? focus.id : null
  useEffect(() => {
    if (!short) return
    if (firstAsk('practice-five', short) && ms < (START_MIN + 15) * 60_000) (setFive(true), chime('hint'))
    void practices.pastFive(short)
  }, [short]) // eslint-disable-line react-hooks/exhaustive-deps
  return { asking, idlePaused, keepGoing: () => (setAsking(false), chime('tap')), five, carryOn: () => (setFive(false), chime('tap')) }
}

/**
 * As a practice ends: the minutes, said plainly (under 5 is still minutes,
 * nothing negative), the tick from 5 and the glow past the target, and one
 * optional question, "What stuck?". Answered, it is a gem on the practice's
 * tag, so it comes back in the feed and in the next session.
 */
export function WhatStuck({ id, ended, onDone }: { id: string; ended: Ended | null; onDone: () => void }): React.JSX.Element {
  const [words, setWords] = useState('')
  const [kept, setKept] = useState<string | null>(null)
  // Kept, ⌘Z takes it back as its Undo does, here or in the main window.
  useEffect(() => (kept === null ? undefined : offerUndo('Kept as a gem', () => practices.unstuck(kept, id), onDone)), [kept]) // eslint-disable-line react-hooks/exhaustive-deps
  const wait = usePatience(kept === null ? ANSWER : TAKE_BACK, onDone, !(words && kept === null))
  const skip = (): void => (chime('fold'), onDone())
  const keep = (): void => {
    if (!words.trim()) return skip()
    void practices.stuck(id, words.trim()).then((gem) => (gem ? (chime('logged'), setKept(gem)) : chime('nope')))
  }
  const stage = ended?.stage ?? 'partial'
  return (
    <span data-what-stuck={stage} {...(kept === null ? wait : {})} className="flex min-w-0 flex-1 items-center gap-2.5">
      <span data-practice-ended={stage} title={ended ? `${ended.minutes} min` : undefined}
        className="flex h-[22px] shrink-0 items-center gap-1 rounded-full px-2 text-[0.7059rem] font-semibold tabular-nums"
        style={{ background: stage === 'partial' ? 'color-mix(in oklab, var(--foreground) 10%, transparent)' : GOLD, color: stage === 'partial' ? 'var(--foreground)' : 'var(--mf-gold-ink)', boxShadow: stage === 'met' ? `0 0 8px 1px ${GLOW}` : undefined }}>
        {stage !== 'partial' && <Check className="size-3" strokeWidth={3} />}
        {ended ? `${ended.minutes} min` : ''}
      </span>
      {kept === null ? (
        <>
          <label className="relative min-w-0 flex-1">
            {!words && <span aria-hidden className="pointer-events-none absolute inset-0 truncate text-muted-foreground"><Typed text="What stuck?" step={45} delay={250} /></span>}
            <input autoFocus value={words} aria-label="What stuck?" data-what-stuck-field onChange={(event) => setWords(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) (event.preventDefault(), keep())
                if (event.key === 'Escape') (event.preventDefault(), skip())
              }}
              className="w-full bg-transparent font-medium outline-none" />
          </label>
          <Tip label="Skip"><button type="button" aria-label="Skip" onClick={skip} className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
            <X className="size-3.5" />
          </button></Tip>
        </>
      ) : (
        <span data-stuck-kept {...wait} className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="min-w-0 flex-1 truncate font-medium"><Typed text="Kept as a gem" step={35} delay={0} /></span>
          <button type="button" onClick={() => (chime('undo'), void takeBack())} className="flex h-7 shrink-0 items-center rounded-md px-3 text-[0.7059rem] font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
            Undo
          </button>
        </span>
      )}
    </span>
  )
}
