import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useMinute } from '@/lib/clock'
import { Square } from 'lucide-react'
import type { Editor } from '@tiptap/react'

import { useCounts } from '@/components/count/word-count'
import { chime } from '@/lib/sound'
import { Kbd } from './ui'
import { num, plural } from '../../../../main/dates'
import { WriterTools, useFocus, useFocusBand, type Focus } from './writer-tools'
import { domOf } from '@/lib/editor-dom'
import { BlurEdge } from './blur-edge'
import { talkLevel, talkStop, useTalkReady, useTalkingInRoom } from './talk'
import { still } from '@/lib/motion'
import { useLive } from '@/lib/haligtree'

/** How the room was come into: to write, or to speak (the words said are written in it as they come). */
export type RoomWay = 'write' | 'speak'
/** How long the room takes to fade back into the page (main.css, mf-room-out). */
const LEAVE = 150
/** How long the words take to fade in on the page once the room is gone (main.css, data-room-back), and a frame more. */
const BACK = 180

/**
 * The quiet room: the page you are writing on, over the whole window, with
 * only its words and their caption or title, and a quiet foot saying what it
 * is, how many words and how long you have been at it. ⇧⌘↵ or the "Quiet
 * room" button goes in, Esc or ⇧⌘↵ comes out. "Speak" comes into the same room
 * to speak instead: the words said are written at the caret as they come, the foot
 * shows the voice's level and one Done, and ending it leaves the room. Nothing is remounted: the page's
 * own editor is laid over the window (main.css, `[data-room]`), so the caret,
 * the undo history and the words stay as they are.
 */
/**
 * Something over the page that Esc should close first: a menu, a dialog or yes-or-no sheet, a popover or Proofread, open and on
 * screen. One left in the page but shut or hidden (a closed dialog kept mounted, an empty popper) is not one:
 * counted, it kept Esc from ever leaving the room.
 */
const overPage = (): boolean =>
  [...document.querySelectorAll<HTMLElement>('[role="menu"], [role="dialog"], [role="alertdialog"], [data-radix-popper-content-wrapper], [data-proofing]')]
    .some((one) => one.getClientRects().length > 0 && one.getAttribute('data-state') !== 'closed' && getComputedStyle(one).visibility !== 'hidden' && !one.closest('[aria-hidden="true"], [hidden], [inert]'))

/**
 * Whether this window has someone writing alone (a day's writing mode, or a quiet room), told to main: the desktop's
 * stickies, goal cards and notch step away while it lasts and come back after (the owner, 17 Dec).
 */
export const tellDeskWriting = (): void => {
  const root = document.documentElement
  window.api.deskWriting(root.hasAttribute('data-day-writing') || root.hasAttribute('data-in-room'))
}

export function useWritingRoom(editor: Editor | null): { on: boolean; way: RoomWay; toggle: () => void; open: (way: RoomWay) => void; room: { 'data-room'?: ''; 'data-room-leaving'?: '' }; focus: Focus } {
  const [on, setOn] = useState(false)
  const [way, setWay] = useState<RoomWay>('write')
  // Going: the room fades back into the page before it is gone, never a jump.
  const [leaving, setLeaving] = useState(false)
  const going = useRef(0)
  const back = useRef(0)
  // The frames between Esc and the fade's start (close, below): the page drawn again under the room first.
  const rising = useRef(0)
  useEffect(() => () => (clearTimeout(going.current), cancelAnimationFrame(rising.current)), [])
  // The focus band, if chosen: in the room only.
  const focus = useFocus()
  useFocusBand(editor, on && !leaving)
  const open = (how: RoomWay): void => {
    if (on && !leaving && !rising.current) return
    clearTimeout(going.current)
    cancelAnimationFrame(rising.current)
    rising.current = 0
    setLeaving(false)
    setWay(how)
    setOn(true)
    chime('open')
  }
  const close = (): void => {
    if (!on || leaving || rising.current) return
    chime('fold')
    // The page under it drawn again, and open again, before the room fades off it: one look at the window, not two.
    document.querySelectorAll<HTMLElement>('[data-room-shut]').forEach((one) => ((one.inert = false), one.removeAttribute('data-room-shut')))
    if (still()) return setOn(false)
    // And drawn in a frame of its own, the room still whole over it, before the fade starts: laid out in the fade's first
    // frame, the whole window held that frame 35 ms at 1890 by 1050 (week-walk, 19 Dec), as going in once did until
    // what the room covers was shut only once it had faded in (the layout effect, below).
    rising.current = requestAnimationFrame(() => (rising.current = requestAnimationFrame(() => {
      rising.current = 0
      setLeaving(true)
      going.current = window.setTimeout(() => (setOn(false), setLeaving(false)), LEAVE)
    })))
  }
  const toggle = (): void => (on && !leaving && !rising.current ? close() : open('write'))
  // Spoken words ended (Done, Esc, or the Mac stopped listening): the room goes, the words in place on the page.
  const speaking = useTalkingInRoom()
  const spoke = useRef(false)
  useEffect(() => {
    if (spoke.current && !speaking && on && way === 'speak') close()
    spoke.current = speaking
  }) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const mine = editor && !editor.isDestroyed && (editor.isFocused || on)
      if (!mine) return
      if (event.key === 'Enter' && event.metaKey && event.shiftKey) return void (event.preventDefault(), event.stopPropagation(), toggle())
      // Esc leaves, unless something over the page (a menu, the format bar's popover) is the one it closes, or Vim
      // is in insert or visual mode: then Esc goes back to normal mode first.
      const vim = domOf(editor)?.getAttribute('data-vim-mode')
      // Speaking, Esc is talk.tsx's: it ends the speaking, and the room goes with it.
      if (on && event.key === 'Escape' && !overPage() && !(vim && !/normal/i.test(vim))) {
        event.preventDefault()
        event.stopPropagation()
        toggle()
        editor?.commands.focus()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })
  // In, the caret goes back into the words; and the page scrolls to it. Before the first frame, so the room is never
  // drawn inside the page's frame for a frame.
  useLayoutEffect(() => {
    if (!on || !editor || editor.isDestroyed) return
    const frame = requestAnimationFrame(() => editor.commands.focus(undefined, { scrollIntoView: true }))
    // Each box the room sits in is named (data-room-way), so main.css lets it out of their frames. Asked of the page
    // as `:has([data-room])`, going in made the browser look again at every box in the window.
    const way: Element[] = []
    const room = domOf(editor)?.closest('[data-room]')
    for (let up = room?.parentElement; up && up !== document.documentElement; up = up.parentElement) (up.setAttribute('data-room-way', ''), way.push(up))
    // The room covers the whole window, and what it covers is shut while it is up (inert): the sidebar, the tabs and the
    // page's own bar stayed live under it, a Tab away from the words and named to VoiceOver, and the window's check read
    // all of them as covered by the room's foot (43 of them, 13 Dec gate). The notices and a sheet or question asked
    // from the room stay open: they come over it.
    const KEEP = '[data-toast-lane], [data-toast], [role="dialog"], [role="alertdialog"], [data-ask]'
    const shut: HTMLElement[] = []
    const hush = (el: Element): void => {
      if (!(el instanceof HTMLElement) || el.inert || el.matches(KEEP) || /^(SCRIPT|STYLE|TEMPLATE)$/.test(el.tagName)) return
      if (el.querySelector(KEEP)) return void [...el.children].forEach(hush)
      el.inert = true
      shut.push(el)
    }
    // Shut, and left undrawn (main.css [data-room-shut]), once the room has faded in over them: drawn till then, the
    // page never blinks out under a room still coming in. Shut then and not as the room opens: shutting the whole
    // window had it worked out again in the room's first frame (30 ms, the 18 Dec trace at 1890 by 1050), where the
    // fade begins; once the room is whole over them, that work is a frame no one sees move. Never on the fade out's
    // end. Leaving, they are open and drawn again first (close, above).
    const hide = (event?: Event): void => {
      if (event && (event.target !== room || room?.hasAttribute('data-room-leaving'))) return
      if (room) for (let at: Element = room; at.parentElement && at !== document.body; at = at.parentElement) for (const one of at.parentElement.children) if (one !== at) hush(one)
      shut.forEach((one) => one.setAttribute('data-room-shut', ''))
    }
    if (still()) hide()
    else room?.addEventListener('animationend', hide)
    clearTimeout(back.current)
    room?.removeAttribute('data-room-back')
    document.documentElement.removeAttribute('data-room-out')
    document.documentElement.setAttribute('data-in-room', '')
    tellDeskWriting()
    return () => {
      cancelAnimationFrame(frame)
      room?.removeEventListener('animationend', hide)
      way.forEach((one) => one.removeAttribute('data-room-way'))
      shut.forEach((one) => ((one.inert = false), one.removeAttribute('data-room-shut')))
      // Back on the page: its words set at the page's size at once while unseen (main.css data-room-out), then faded in
      // where they land (data-room-back), for as long as that fade lasts.
      const root = document.documentElement
      root.setAttribute('data-room-out', '')
      if (!still()) room?.setAttribute('data-room-back', '')
      back.current = window.setTimeout(() => (root.removeAttribute('data-room-out'), room?.removeAttribute('data-room-back')), BACK)
      root.removeAttribute('data-in-room')
      tellDeskWriting()
    }
  }, [on, editor])
  return { on, way, toggle, open, room: on ? { 'data-room': '', ...(leaving ? { 'data-room-leaving': '' as const } : {}) } : {}, focus }
}

/** Said once, the first time anyone comes into the room: what it is for, and the way out. */
const TOLD = 'haligtree:quiet-room-told'
export function RoomFirst({ way }: { way: RoomWay }): React.JSX.Element | null {
  const [shown] = useState(() => {
    try {
      if (localStorage.getItem(TOLD)) return false
      localStorage.setItem(TOLD, '1')
      return true
    } catch {
      return false
    }
  })
  if (!shown) return null
  return (
    <p data-room-first className="mb-6 text-sm text-muted-foreground animate-in fade-in-0 duration-500">
      {way === 'speak' ? 'The quiet room: speak, and your words are written here as you go. ' : 'The quiet room: only your words, nothing else on screen. '}
      <span className="whitespace-nowrap"><Kbd>Esc</Kbd> takes you back to the page.</span>
    </p>
  )
}

/**
 * The voice's level while you speak in the room: one line in the page's ink, still when you are quiet, moving with
 * your voice. Drawn by its own frames, never by React: the foot is not drawn again 60 times a second.
 */
function LevelLine(): React.JSX.Element {
  const path = useRef<SVGPathElement>(null)
  useEffect(() => {
    let frame = 0
    let level = 0
    const begun = performance.now()
    const draw = (): void => {
      frame = requestAnimationFrame(draw)
      // Eased toward the voice, so the line breathes rather than flickers.
      level += (talkLevel() - level) * 0.2
      const t = (performance.now() - begun) / 1000
      const points: string[] = []
      for (let x = 0; x <= 96; x += 3) {
        const fade = Math.sin((Math.PI * x) / 96)
        const y = 8 + Math.sin(x / 7 + t * 5) * Math.sin(x / 13 - t * 3) * 6.5 * level * fade
        points.push(`${x ? 'L' : 'M'}${x} ${y.toFixed(2)}`)
      }
      path.current?.setAttribute('d', points.join(' '))
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [])
  return (
    <svg data-room-level aria-hidden viewBox="0 0 96 16" className="h-4 w-24 shrink-0 text-foreground/70">
      <path ref={path} d="M0 8 L96 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** The room's foot while you speak: the level line and what it is doing on the left, Done and the way out on the right. */
export function SpeakFoot(): React.JSX.Element {
  const speaking = useTalkingInRoom()
  const ready = useTalkReady()
  return (
    <div data-room-foot data-speaking className="text-sm text-muted-foreground tabular-nums">
      <BlurEdge bar />
      <div className="relative mx-auto flex max-w-[64rem] items-center gap-3">
        <LevelLine />
        {ready ? <span data-room-listening>Listening</span> : <span role="status" className="mf-shimmer" data-text="Getting ready…">Getting ready…</span>}
        <span className="flex-1" />
        <button type="button" data-room-done disabled={!speaking} onClick={talkStop} onMouseDown={(event) => event.preventDefault()}
          className="flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-foreground transition-[background-color,scale] duration-150 hover:bg-accent active:scale-[0.97] disabled:cursor-default">
          <Square className="size-2.5 fill-current" /> Done
        </button>
        <span className="flex shrink-0 items-center gap-1.5 pl-1"><Kbd>Esc</Kbd> to finish</span>
      </div>
    </div>
  )
}

/** The room's foot: the writer's tools, then what it is, its words, and the time spent writing, in a quiet line. */
export function RoomFoot({ editor, title, id, spent, proof, live = proof, reads = true }: { editor: Editor | null; title: string; /** A note's own id: its time is the note's writing time (`words:note`), the one Details says. */ id?: string; spent?: number; /** "How it reads": not on the Journal's pages. */ reads?: boolean; /** Proofread and the grammar line: Writing and the Journal. */ proof?: boolean; /** "Check as I write": Writing only. */ live?: boolean }): React.JSX.Element {
  const counts = useCounts(editor)
  const [since] = useState(Date.now)
  // The minutes move on with the clock's minute, never per frame.
  useMinute()
  // A note's time is the one its Details say, from the same count of its writing (`words:note`): counted from the room's
  // opening, the foot said "writing for under a minute" beside Details' "About 3 min" (13 Dec long run).
  const logged = useLive(() => (id ? (window.api.haligtree('words:note', id) as Promise<{ seconds: number }>) : Promise.resolve(null)), null as { seconds: number } | null, [id])
  const minutes = id ? ((logged?.seconds ?? 0) < 60 ? 0 : Math.round(logged!.seconds / 60)) : Math.round((spent ?? Date.now() - since) / 60_000)
  const words = counts?.words ?? 0
  // Out of the way while you write: it fades as you type and comes back as soon as the pointer moves.
  const [typing, setTyping] = useState(false)
  useEffect(() => {
    const dom = editor?.view.dom
    if (!dom) return
    // A real move of the pointer brings it back, never a nudge of a hand resting on the trackpad.
    let from: { x: number; y: number } | null = null
    let quiet = false
    const typed = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.key.length !== 1) return
      quiet = true
      from = null
      setTyping(true)
    }
    const moved = (event: PointerEvent): void => {
      if (!quiet) return
      from ??= { x: event.clientX, y: event.clientY }
      if (Math.hypot(event.clientX - from.x, event.clientY - from.y) < 8) return
      quiet = false
      setTyping(false)
    }
    dom.addEventListener('keydown', typed)
    window.addEventListener('pointermove', moved)
    return () => (dom.removeEventListener('keydown', typed), window.removeEventListener('pointermove', moved))
  }, [editor])
  return (
    <div data-room-foot data-typing={typing || undefined} className="text-sm text-muted-foreground tabular-nums">
      <BlurEdge bar />
      {/* One quiet bar: what it is, how far, how long on the left; "How it reads", the tools and the way out on the right. As wide as the window allows up to 64rem: held to 46rem, in monospace or a bigger text the title was cut to "Ever…" with the window's room to spare (13 Dec long run). */}
      <div className="relative mx-auto flex max-w-[64rem] items-center gap-3">
        <span className="flex min-w-0 items-center gap-2">
          <span data-room-title className="min-w-0 truncate">{title}</span>
          <span aria-hidden>·</span>
          <span className="shrink-0">{num(words)} {words === 1 ? 'word' : 'words'}</span>
          {/* How long, only where the bar has the room: in a narrow window it pushed the title down to "To…". */}
          <span aria-hidden className="hidden sm:inline">·</span>
          <span className="hidden shrink-0 sm:inline">{/* Time spent writing here, said as such: a bare "under a minute" beside the words read as how long they take to read. */}{minutes ? `writing for ${plural(minutes, 'minute')}` : 'writing for under a minute'}</span>
        </span>
        <span className="flex-1" />
        <WriterTools editor={editor} proof={proof} live={live} reads={reads} />
        <span className="flex shrink-0 items-center gap-1.5 pl-1"><Kbd>Esc</Kbd> to leave</span>
      </div>
    </div>
  )
}
