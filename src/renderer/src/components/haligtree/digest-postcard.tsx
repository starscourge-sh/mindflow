import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'

import { Button } from '@/components/ui/button'
import { haligtree } from '@/lib/haligtree'
import { watchInView } from '@/lib/in-view'
import { arrivesOn, CARD_MOST, lettersChanged, useLetters } from '@/lib/letters'
import { EASE, still } from '@/lib/motion'
import { chime } from '@/lib/sound'
import { useAlive } from '@/lib/use-alive'
import { dayjs, dayKey } from '../../../../main/dates'
import type { FutureNote } from '../../../../main/future-notes'
import type { Report } from '../../../../main/report-shape'
import type { Issue } from './digest-prints'
import { LetterPin, nudgeOf, RESTS } from './letter-pin'
import { CARD_SHADOW, H as CARD_H, PlaneRun, PostcardFace, RUN_SECONDS, W as CARD_W, type Run } from './postcard'
import { RingCalendar, useDesk, useReached } from './ring-calendar'
import { Kbd, refuse, whyFailed } from './ui'
import './digest-postcard.css'

/**
 * A note to the next week's, month's or year's you, at the foot of a report (the owner, 22 Dec: "i also want to keep ,
 * sending a note to thyself"). Written on a postcard in the theme's own paper and ink; sent, it folds into a plane and is
 * thrown in one arc to the day it comes, where a pin goes in, while a desk calendar turns its pages to that day where the
 * card lay. Every note on its way is listed under the days, to change or take off. On its day it lands on Home
 * (home-letter.tsx). Saved and read as every letter is (lib/letters.ts, main/future-notes.ts).
 *
 * None of it moves as the page opens: with notes already on their way it opens on the calendar, else on a blank card.
 */

type Period = Report['period']
const WHOSE = { week: 'next week’s you', month: 'next month’s you', year: 'next year’s you' } as const
/** What a card could say, typed into it by itself while nobody is writing: each one after the same first line. */
const COULD: Record<Period, string[]> = {
  week: ['did you ring Sam back?', 'how did the talk go? You were nervous.', 'finish the chapter before you buy the next book.', 'you slept better on the days you walked.'],
  month: ['is the essay done? Be honest.', 'you wanted fewer evenings at the desk.', 'you said you would swim once a week.'],
  year: ['did you ever learn to swim?', 'I hope you still write in the mornings.', 'are you still reading more than you buy?']
}
/** The hints, in a person's hand: a little uneven, a breath after a comma or a full stop. It types only while it is looked at; with Motion off its first line is simply there. */
function Typing({ first, lines }: { first: string; lines: string[] }): React.JSX.Element {
  const line = useRef<HTMLParagraphElement>(null)
  const [seen, setSeen] = useState(false)
  const going = useAlive() && seen
  const [said, setSaid] = useState(() => (still() ? first : ''))
  useEffect(() => watchInView(line.current!, setSeen, { part: 0.5 }), [])
  useEffect(() => {
    if (!going) return
    let [live, timer] = [true, 0]
    const wait = (ms: number): Promise<void> => new Promise((done) => (timer = window.setTimeout(done, ms)))
    const type = async (from: number, to: string): Promise<void> => {
      for (let i = from + 1; live && i <= to.length; i++) (setSaid(to.slice(0, i)), await wait((/[,.?]/.test(to[i - 1]) ? 190 : 34) + ((i * 37) % 30)))
    }
    void (async () => {
      await wait(700)
      await type(0, first)
      for (let n = 0; live; n = (n + 1) % lines.length) {
        const whole = `${first}\n${lines[n]}`
        await wait(320)
        await type(first.length + 1, whole)
        await wait(2300)
        for (let i = whole.length; live && i >= first.length; i--) (setSaid(whole.slice(0, i)), await wait(13))
      }
    })()
    return () => {
      live = false
      clearTimeout(timer)
      setSaid(still() ? first : '')
    }
  }, [going, first]) // eslint-disable-line react-hooks/exhaustive-deps
  return <p ref={line} aria-hidden className="nn-typing">{said}<i /></p>
}

type Point = [number, number]
/** One throw from the hand to the pin: up, over and down in a single arc, flattening as it lands. With no room beside the hand (a narrow page) it goes over and comes down nose first. */
const thrown = (a: Point, b: Point, em: number): Point[] => {
  const wide = b[0] - a[0]
  const [c1, c2]: Point[] = wide > em * 12 ? [[a[0] + wide * 0.34, a[1] - wide * 0.4], [b[0] - wide * 0.4, b[1] - wide * 0.05]] : [[a[0] + em * 5, a[1] - em * 14], [b[0] + em * 2, b[1] - em * 17]]
  return [0.14, 0.28, 0.42, 0.56, 0.7, 0.82, 0.92].map((t) => [0, 1].map((i) => (1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * c1[i] + 3 * (1 - t) * t * t * c2[i] + t ** 3 * b[i]) as Point)
}
/**
 * The last of the flight, in seconds: the plane goes into the day as it slows, and the pin touches down as it is gone. One
 * move, no stop between. Its shrinking is written as a whole transform so it keeps time with its fading whatever else is
 * going on: as a plain scale it fell behind on a busy page, and the plane faded out short of the pin.
 */
const INTO = 1.15
/** The calendar comes up where the card lay once the plane has left it, and its pages go over after that. */
const RISES = RUN_SECONDS.out * 0.44

/** The one just sent, from its fold until another card is begun. With no `run` (Motion off) it is simply there. */
type Flight = { id: string; body: string; run: Run | null; landed: boolean }

function Post({ report, lands }: { report: Report; lands: string }): React.JSX.Element {
  const { period, from } = report
  const today = dayKey()
  const whose = WHOSE[period]
  const said = (form: string): string => dayjs(lands).format(dayjs(lands).isSame(dayjs(), 'year') ? form : `${form} YYYY`)
  const when = said('dddd D MMMM')
  const letters = useLetters()
  /** Those taken `off` and still here to put back for a moment, and those put `back`: as pressed, ahead of the book's own answer. */
  const [moved, setMoved] = useState<Record<string, 'off' | 'back'>>({})
  const [text, setText] = useState('')
  const [near, setNear] = useState(false)
  /** Begun: a blank card asked for or typed on, or one on its way brought back to change (`editing`), which stays on its way until the changed one is sent. Never put away under its words. */
  const [writing, setWriting] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [flight, setFlight] = useState<Flight | null>(null)
  const slot = useRef<HTMLDivElement>(null)
  const rest = useRef<HTMLSpanElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const sending = useRef(false)

  const mine = (letters ?? []).filter((one) => one.arrivesOn === lands && (one.stamp?.period ?? period) === period && one.id !== editing && (!one.openedAt || moved[one.id]))
    .sort((a, b) => a.writtenAt.localeCompare(b.writtenAt))
  const there = mine.filter((one) => moved[one.id] !== 'off')
  const flying = !!flight && !flight.landed
  const sent = !!flight || (!writing && there.length > 0)
  const listed = mine.filter((one) => !flying || one.id !== flight.id)
  const desk = useDesk(today, lands, today, useReached(slot, !!letters) && (!sent || !!flight))

  const send = async (): Promise<void> => {
    const body = text.trim()
    if (!body) return field.current?.focus()
    if (sending.current) return
    sending.current = true
    const [card, end] = [slot, rest].map((one) => one.current!.getBoundingClientRect())
    const em = parseFloat(getComputedStyle(slot.current!).fontSize)
    const hand: Point = [card.left + card.width / 2 - end.left, card.top + card.height / 2 - end.top]
    const level = RESTS(em)
    const to: Point = level[0] - hand[0] > em * 12 ? level : [0, level[0]]
    try {
      const id = await haligtree.writeFutureNote(body, lands, { period, from })
      if (!id) throw new Error('the book did not take it')
      // The changed one is on its way; the one it was changed from leaves the list.
      if (editing) await haligtree.recallFutureNote(editing).catch((error) => refuse(`The note as it was is still on its way too: ${whyFailed(error)}`, 'error'))
      chime('fold')
      setFlight({ id, body, run: still() ? null : { mode: 'out', from: hand, via: thrown(hand, to, em), to, em }, landed: still() })
      setText('')
      setNear(false)
      setWriting(false)
      setEditing(null)
      lettersChanged()
    } catch (error) {
      refuse(`Your note was not sent: ${whyFailed(error)}. It is still here.`, 'error')
    } finally {
      sending.current = false
    }
  }
  const begin = (one?: FutureNote): void => {
    // Words not yet sent are never written over by another note's.
    if (one && text.trim() && text !== letters?.find(({ id }) => id === editing)?.body) return (field.current?.focus(), refuse('Finish the note on the card first'))
    chime('tap')
    setText(one?.body ?? '')
    setEditing(one?.id ?? null)
    setWriting(true)
    setFlight(null)
  }
  // The caret is on a new card as it is laid down, so the first letters typed are never lost.
  useEffect(() => { if (writing) field.current?.focus({ preventScroll: true }) }, [writing, editing])
  const keepAsItWas = (): void => {
    chime('tap')
    setText('')
    setEditing(null)
    setWriting(false)
  }
  // Taken off at once, kept in the book while “Undo” stands beside it, then gone for good.
  const remove = (one: FutureNote): void => {
    chime('fold')
    setMoved((all) => ({ ...all, [one.id]: 'off' }))
    if (there.length === 1) setFlight(null)
    void haligtree.putAwayFutureNote(one.id).then(lettersChanged)
  }
  const putBack = (one: FutureNote): void => {
    chime('undo')
    setMoved((all) => ({ ...all, [one.id]: 'back' }))
    void haligtree.putAwayFutureNote(one.id, false).then(lettersChanged)
  }
  const last = useRef(moved)
  last.current = moved
  const drop = (id: string): void => void haligtree.recallFutureNote(id).then(lettersChanged)
  useEffect(() => () => Object.entries(last.current).forEach(([id, how]) => how === 'off' && drop(id)), []) // eslint-disable-line react-hooks/exhaustive-deps

  const ahead = Math.max(1, dayjs(lands).diff(dayjs(today), 'day'))
  const whole = ahead + Math.max(2, Math.round(ahead / 4))
  const step = whole > 45 ? 7 : 1
  const ticks = Array.from({ length: Math.floor(whole / step) + 1 }, (_, i) => i * step).filter((n) => n !== ahead)
  const atDay = (n: number): string => `${((n / whole) * 100).toFixed(3)}%`
  const issue: Issue = { period, from }
  /** The longest thing said beside the card. Its room is kept whatever is said, so nothing under it moves as a note is sent, the plane's landing place least of all. */
  const before = `It lands at the top of Home on ${when}, when your next report is ready. Only you will ever read it.`
  const paper = (body: ReactNode): React.JSX.Element => <PostcardFace day={today} lands={lands} issue={issue}>{body}</PostcardFace>
  // Its room is kept until the notes are read; then it is there whole, nothing in it opening or fading in.
  return (
    <div data-note-to-next={sent ? (flying ? 'flying' : 'sent') : 'writing'} className="nn" key={letters ? 'read' : 'waiting'} style={{ visibility: letters ? undefined : 'hidden' }}>
      <div className="nn-row">
        <div ref={slot} className="nn-slot" style={{ width: `${CARD_W}em`, height: `${CARD_H}em` }}>
          {/* Time runs to the right: a day done with goes on that way, and a fresh card is laid down from the left. The card sent is not faded: it is the plane that leaves. */}
          <AnimatePresence initial={false} custom={!!flight}>
            {!sent && (
              <motion.div key="card" className="absolute inset-0" style={CARD_SHADOW} variants={{ gone: (thrownNow: boolean) => ({ opacity: 0, transition: { duration: thrownNow ? 0 : 0.2, ease: EASE } }) }}
                initial={{ opacity: 0, x: '-3.4em', rotate: -3 }} animate={{ opacity: 1, x: '0em', rotate: 0 }} exit="gone" transition={{ duration: 0.56, ease: EASE }}>
                {paper(
                  <div className="nn-hand">
                    <textarea ref={field} data-letter-field value={text} maxLength={CARD_MOST} onChange={(event) => (setText(event.target.value), setWriting(true))} onFocus={() => setNear(true)} onBlur={() => setNear(false)}
                      onKeyDown={(event) => (event.metaKey || event.ctrlKey) && event.key === 'Enter' && (event.preventDefault(), void send())}
                      placeholder={near ? `Dear ${whose},` : ''} aria-label={`A postcard to ${whose}`} />
                    {!text && !near && <Typing first={`Dear ${whose},`} lines={COULD[period]} />}
                  </div>
                )}
              </motion.div>
            )}
            {sent && (
              <motion.div key="day" className="nn-day" initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: '4em', transition: { duration: 0.42, ease: EASE } }} transition={{ duration: 0.7, ease: EASE, delay: flight?.run ? RISES : 0 }}>
                <RingCalendar report={report} desk={flight ? desk : undefined} written={flight ? today : dayKey(there.at(-1)?.writtenAt)} turning={flight?.run ? 2.3 : 0} delay={RISES + 0.7} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="nn-words" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={sent ? 'sent' : editing ? 'editing' : 'writing'} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.26, ease: EASE } }} exit={{ opacity: 0, transition: { duration: 0.16, ease: EASE } }}>
              {sent ? (
                <>
                  <b>On its way</b>
                  <p data-longest={before}><span>It lands at the top of Home on {when}, with the day you wrote it.</span></p>
                  <div className="nn-keys"><Button variant="outline" size="lg" data-letter-again onClick={() => begin()}>Write another</Button></div>
                </>
              ) : (
                <>
                  <b>{editing ? 'Change your note' : `Write to ${whose}`}</b>
                  <p data-longest={before}><span>{before}</span></p>
                  <div className="nn-keys">
                    <Button variant="outline" size="lg" data-letter-send data-idle={text.trim() ? undefined : ''} onClick={() => void send()}>Send it<Kbd>⌘↵</Kbd></Button>
                    {(editing || (there.length > 0 && !text)) && <Button variant="ghost" size="lg" data-letter-keep onClick={keepAsItWas}>{editing ? 'Keep it as it was' : 'Not now'}</Button>}
                  </div>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <div className="nn-days">
        <div>
          <i style={{ left: 0, width: atDay(ahead) }} />
          <i data-past="" style={{ left: atDay(ahead), right: 0 }} />
          {ticks.map((n) => <span key={n} aria-hidden className="nn-tick" data-past={n > ahead ? '' : undefined} data-now={n === 0 ? '' : undefined} style={{ left: atDay(n) }} />)}
          <span aria-hidden className="nn-tick" data-lands="" style={{ left: atDay(ahead) }} />
          {/* The words on the plane break where they did in the field (a paragraph's are evened out, main.css), so none of them moves as the card becomes it. */}
          <span ref={rest} className="nn-point" style={{ left: atDay(ahead) }}>
            <AnimatePresence>
              {flight?.run && !flight.landed && (
                <motion.span key={flight.id} data-plane-flying className="absolute size-0" style={{ transformOrigin: '0 0' }} initial={{ transform: 'scale(1)', opacity: 1 }} animate={{ transform: 'scale(0.04)', opacity: [1, 1, 0] }} exit={{ opacity: 0, transition: { duration: 0 } }}
                  transition={{ transform: { delay: RUN_SECONDS.out - INTO, duration: INTO, ease: EASE }, opacity: { delay: RUN_SECONDS.out - INTO, duration: INTO, times: [0, 0.8, 1], ease: 'linear' } }}>
                  <PlaneRun run={flight.run} issue={issue} face={paper(<div className="break-words whitespace-pre-wrap">{flight.body}</div>)} onDone={() => (chime('stay'), setFlight((now) => now && { ...now, landed: true }))} />
                </motion.span>
              )}
            </AnimatePresence>
          </span>
          {/* A pin for each note on its way; one taken off is drawn out of the line and gone. Each stands a little to one side of the last, and closes up when one leaves. */}
          <AnimatePresence initial={false}>
            {there.map((one, i) => {
              const aside = `${nudgeOf(i)}em`
              const comes = flight?.id === one.id && !!flight.run
              return (
                <motion.span key={one.id} className="absolute inset-0" initial={{ opacity: comes ? 1 : 0, x: aside }} animate={{ opacity: 1, x: aside, y: 0 }} exit={{ opacity: 0, y: -22 }} transition={{ duration: 0.32, ease: EASE }}>
                  <LetterPin day={lands} at={atDay(ahead)} still={!comes} delay={RUN_SECONDS.out - 0.4} />
                </motion.span>
              )
            })}
          </AnimatePresence>
          <small style={{ left: 0 }}>Today</small>
          <small data-lands="" style={{ left: atDay(ahead) }}>{said('ddd D MMM')}</small>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {listed.length > 0 && (
          <motion.div key="list" className="nn-list" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease: EASE, delay: flight?.run ? 0.5 : 0 }}>
            <ul aria-label="Notes on their way">
              <AnimatePresence initial={false}>
                {listed.map((one) => <Line key={one.id} one={one} off={moved[one.id] === 'off'} edit={() => begin(one)} remove={() => remove(one)} putBack={() => putBack(one)} drop={() => drop(one.id)} />)}
              </AnimatePresence>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** One note on its way: its words, the day you wrote it and the two things you can do to it; taken off, it says so and can be put back. */
function Line({ one, off, edit, remove, putBack, drop }: { one: FutureNote; off: boolean; edit: () => void; remove: () => void; putBack: () => void; drop: () => void }): React.JSX.Element {
  useEffect(() => {
    if (!off) return
    const late = setTimeout(drop, 6000)
    return () => clearTimeout(late)
  }, [off]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <motion.li data-letter-line={one.id} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: EASE }}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={off ? 'off' : 'on'} className="nn-line" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.14, ease: EASE }}>
          {off ? (
            <><p>Removed. It won’t arrive.</p><Button variant="outline" size="lg" onClick={putBack}>Undo</Button></>
          ) : (
            <><p>{one.body}<small>Written on {dayjs(one.writtenAt).format('dddd D MMMM')}</small></p><Button variant="ghost" size="lg" onClick={edit}>Edit</Button><Button variant="ghost" size="lg" onClick={remove}>Remove</Button></>
          )}
        </motion.div>
      </AnimatePresence>
    </motion.li>
  )
}

/** Nothing once the next report of its kind is out: a note written on an old one has no day left to come on. */
export function NoteToNext({ report }: { report: Report }): React.JSX.Element | null {
  const lands = arrivesOn(report)
  return lands > dayKey() ? <Post key={report.id} report={report} lands={lands} /> : null
}
