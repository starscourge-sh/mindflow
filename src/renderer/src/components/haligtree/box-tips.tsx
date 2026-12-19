import { useEffect, useLayoutEffect, useState } from 'react'
import type { Editor } from '@tiptap/react'
import { Typed } from './ui'

/**
 * What the empty quick capture box says. By default a tip, a new one each time the box opens, typed in: the box reads
 * plain words as commands (lib/box-tokens.ts) and nothing on screen says so (the owner, 19 Dec: "i did not know that
 * 'said by' is a short cut to adding attribution"). Each line here is something the box really reads today; in this
 * order, never at random, so every one is seen. Each is shown as an example you could type, then what it becomes (the owner,
 * 19 Dec: "this looks like helpful text to you?" of a rule told in words, "Start with + and a question’s name…").
 * "Quiet" in Settings keeps the one line it always had.
 */
export const BOX_TIPS = [
  '+Why do we dream: my cat twitching in its sleep  →  a clue to that question',
  '“Know thyself” - Socrates  →  a quote, credited to Socrates',
  'Paste a link  →  kept as a link card',
  'Pasta recipe >Cooking  →  kept in your Cooking folder',
  'dentist friday 3pm  →  a task at that hour',
  'start 25m email  →  a 25 minute timer',
  'Call Sam @1y  →  out of sight until a year from now',
  '!milestone Exam on 3 Dec  →  that day marked',
  '/  →  pictures, drawings, tables and more'
] as const

/** The box's one quiet line, the “Quiet” choice (and the small window's shorter one). */
export const quietLine = (small: boolean): string => (small ? 'Write, or type / for more' : 'Write a thought, a quote, a link… or type / for more')

const KEY = 'box-tip'
/** How long each tip stays before the next one types in. */
const TURN_MS = 10000
/**
 * The tip's ink: the Faded Ink at half strength, as the day's write boxes draw their placeholder ([data-write-box] in
 * main.css). The editor's own placeholder ink is Faded Ink at full strength (4.5:1, made to be read as a hint), and on
 * the glass look it sits close to typed words, so an example in it read as words already there (the owner, 19 Dec:
 * "why isnt the examples grayed out").
 */
const TIP_INK = 'color-mix(in srgb, var(--mf-muted, var(--muted-foreground)) 55%, transparent)'
/** The tip shown now: the one after the last shown, kept on this Mac, so the next opening moves on. */
const shownLast = (): number => Number(localStorage.getItem(KEY) ?? -1)
const next = (): number => {
  const at = (shownLast() + 1) % BOX_TIPS.length
  localStorage.setItem(KEY, String(at))
  return at
}

/**
 * The tip, laid where the empty line's own hint is drawn (its first paragraph, in its type), while the box is empty.
 * The next one each time the box is shown (window.api.onShown), typed in by the app's one typed line (`Typed`), which
 * already says how it behaves with Motion off or Reduce motion.
 */
export function BoxTip({ editor }: { editor: Editor | null }): React.JSX.Element | null {
  const [at, setAt] = useState(() => Math.max(0, shownLast()))
  useEffect(() => window.api.onShown(() => setAt(next())), [])
  // While the box stays open and empty the tips turn over, one every few seconds, so a person waiting sees them all,
  // not one per opening (the owner, 19 Dec: "why dont they cycle?"). Typed types each new one in.
  const [empty, setEmpty] = useState(true)
  // Only while the box is on screen: the window is kept hidden between uses, and turning there would step past tips
  // no one saw (each turn moves the kept place on).
  const [shown, setShown] = useState(() => !document.hidden)
  useEffect(() => {
    const read = (): void => setShown(!document.hidden)
    document.addEventListener('visibilitychange', read)
    return () => document.removeEventListener('visibilitychange', read)
  }, [])
  useEffect(() => {
    if (!empty || !shown) return
    const turn = window.setInterval(() => setAt(next()), TURN_MS)
    return () => window.clearInterval(turn)
  }, [empty, shown])
  const [place, setPlace] = useState<{ top: number; left: number; width: number; font: string; lineHeight: string } | null>(null)
  useLayoutEffect(() => {
    if (!editor || editor.isDestroyed) return
    const read = (): void => {
      setEmpty(editor.isEmpty)
      const line = editor.view.dom.firstElementChild as HTMLElement | null
      const room = editor.view.dom.closest('[data-box-words]') as HTMLElement | null
      if (!line || !room) return setPlace(null)
      const [a, b] = [line.getBoundingClientRect(), room.getBoundingClientRect()]
      const style = getComputedStyle(line)
      setPlace({ top: a.top - b.top, left: a.left - b.left, width: a.width, font: style.font, lineHeight: style.lineHeight })
    }
    read()
    editor.on('update', read)
    const sized = new ResizeObserver(read)
    sized.observe(editor.view.dom)
    return () => (editor.off('update', read), sized.disconnect())
  }, [editor])
  if (!empty || !place) return null
  const tip = BOX_TIPS[at % BOX_TIPS.length]
  return (
    <span data-box-tip className="pointer-events-none absolute" style={{ top: place.top, left: place.left, width: place.width, font: place.font, lineHeight: place.lineHeight, color: TIP_INK }}>
      <Typed text={tip} />
    </span>
  )
}
