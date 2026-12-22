import { useEffect, useState, useSyncExternalStore } from 'react'
import { Check, X } from 'lucide-react'
import { RecorderBar } from './recorder-bar'
import { createPortal } from 'react-dom'
import type { Editor } from '@tiptap/core'
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

import { startWorking } from '@/components/haligtree/beam'
import { refuse, refuseMic } from '@/components/haligtree/ui'
import { haligtree, useLive, type Settings } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { spoken, spokenGap } from '@/lib/spoken'
import { markSpoken } from '@/extensions/typed-words'
import { dictation, stopRecording } from '@/lib/recording'

/**
 * Talk to type, in any text field: hold the talk key (⌥Space, or the right
 * ⌥ alone) and what you say is typed at the caret, on this Mac
 * (main/dictation.ts). The words come in faint as they are heard and firm up
 * when Apple settles them; Esc takes the faint words away. The talk pill (its
 * levels, × and ✓) is the one sign that it listens: no Orb rides along the
 * words, sliding as they arrive and sitting on the placeholder at the start.
 * The beam turns round the window while it listens, except in quick capture,
 * whose card is a short pill the light could not go evenly round.
 */
type Field = { kind: 'editor'; editor: Editor; at: number } | { kind: 'input'; input: HTMLInputElement | HTMLTextAreaElement; at: number; length: number }
type Session = { field: Field; how: 'hold' | 'tap'; heard: string; /** Spoken in the quiet room (speak-room.tsx): no pill, no beam, a new paragraph at each long pause, Esc keeps the words. */ room: boolean; /** What the Mac heard as it said it, and when it last grew. */ raw: string; grewAt: number; /** Where in `raw` a long pause fell: a new paragraph there. */ breaks: number[]; /** Told the words once they are in the page (the room's themes). */ done?: (words: string) => void; stopping: boolean; endBeam: () => void; off: () => void; /** How loud the voice was, newest last, as the helper says it (an older helper says nothing: the pill rests flat). */ levels: number[]; /** The microphone is on and every word from here is kept: until then the pill says "Getting ready…". */ ready: boolean }

let session: Session | null = null

/** A pause this long between words starts a new paragraph, in the room. */
const PARAGRAPH_PAUSE = 2500

/**
 * Under test (HALIGTREE_QA_AWAY) no microphone and no speech helper are ever started: a probe says the words through
 * `window.haligtreeDictation.say(text, pauseSeconds?)`, as the helper's own lines would come, and stopping settles them.
 */
const stand = (() => {
  if (typeof window === 'undefined' || !window.api?.testRun) return null
  let hear: ((line: Record<string, unknown>) => void) | null = null
  let said = ''
  ;(window as unknown as { haligtreeDictation: unknown }).haligtreeDictation = {
    say: (text: string, pause?: number) => void ((said = text), hear?.({ partial: { text }, pause })),
    level: (level: number) => void hear?.({ level })
  }
  return {
    listen: (to: (line: Record<string, unknown>) => void): (() => void) => {
      hear = to
      said = ''
      queueMicrotask(() => to({ ready: true }))
      return () => void (hear === to && (hear = null))
    },
    stop: (): void => hear?.({ final: { text: said } })
  }
})()

/** The words heard, a new paragraph at each long pause, each paragraph ended with a stop. */
const paragraphed = (raw: string, breaks: number[]): string => {
  let text = raw
  for (const at of [...breaks].reverse()) {
    if (at <= 0 || at >= text.length) continue
    const head = text.slice(0, at).trimEnd()
    text = `${head}${/[.?!]$/.test(head) ? '' : '.'}\n${text.slice(at).trimStart()}`
  }
  return text
}
const listeners = new Set<() => void>()
// While it listens the page says so (data-talking): an empty line's placeholder steps aside at once, so the words
// heard never land on top of "Write a thought…" (main.css).
const tell = (): void => (document.documentElement.toggleAttribute('data-talking', !!session), listeners.forEach((one) => one()))
const subscribe = (listen: () => void): (() => void) => (listeners.add(listen), () => void listeners.delete(listen))

const KEY = new PluginKey<DecorationSet>('talk')
/** The faint words in a note: drawn before the caret (side -1), so the caret follows the end of the words as they arrive; not part of the note until they firm up. */
const faint = (at: number, text: string): Plugin =>
  new Plugin({
    key: KEY,
    state: {
      init: (_config, state) => DecorationSet.create(state.doc, text ? [widget(at, text)] : []),
      apply: (tr, set) => {
        const words = tr.getMeta(KEY) as string | undefined
        const moved = set.map(tr.mapping, tr.doc)
        if (words === undefined) return moved
        const place = moved.find()[0]?.from ?? at
        return DecorationSet.create(tr.doc, words ? [widget(place, words)] : [])
      }
    },
    props: { decorations: (state) => KEY.getState(state) }
  })
const widget = (at: number, text: string): Decoration =>
  Decoration.widget(at, () => {
    const span = document.createElement('span')
    span.className = 'mf-talk-faint'
    span.dataset.talk = 'faint'
    // Each new paragraph to come starts on a line of its own while the words settle.
    text.split('\n').forEach((part, i) => (i && span.append(document.createElement('br')), span.append(part)))
    return span
  }, { side: -1, key: text })

/** The text field the caret is in now, if any: a note (TipTap) or a plain field that takes words. */
function fieldHere(): Field | null {
  const active = document.activeElement as HTMLElement | null
  const tiptap = active?.closest?.('.tiptap') as (HTMLElement & { editor?: Editor }) | null
  const editor = tiptap?.editor
  if (editor?.isEditable) return { kind: 'editor', editor, at: editor.state.selection.to }
  if (active instanceof HTMLTextAreaElement || (active instanceof HTMLInputElement && /^(text|search|)$/.test(active.type)))
    if (!active.readOnly && !active.disabled) return { kind: 'input', input: active, at: active.selectionEnd ?? active.value.length, length: 0 }
  return null
}

/** What comes before the caret: a new sentence or the middle of one decides the first capital and the space. */
const before = (field: Field): string =>
  field.kind === 'editor' ? field.editor.state.doc.textBetween(Math.max(0, field.at - 80), field.at, '\n', ' ') : field.input.value.slice(0, field.at)

/**
 * True only while the app itself puts the heard words into a plain field (show): while it listens, the field takes no
 * typing, paste or drop of anyone else's (the owner, 18 Dec: "should i be able to type while speaking. i think not").
 */
let writing = false

/** The words so far, shown where the caret was: faint in a note, picked and greyed in a plain field. */
function show(field: Field, text: string): void {
  if (field.kind === 'editor') {
    if (field.editor.isDestroyed) return
    field.editor.view.dispatch(field.editor.state.tr.setMeta(KEY, text))
    // The newest words kept in sight as they arrive: once the box was full they ran on out of view below it (the
    // user's 8bc629d7: "it does not auto scroll as the person continues to speak"). The caret sits after them.
    keepInSight(field.editor.view.dom.querySelector<HTMLElement>('[data-talk="faint"]'))
    return
  }
  const { input } = field
  input.focus()
  input.setSelectionRange(field.at, field.at + field.length)
  const words = input instanceof HTMLInputElement ? text.replace(/\n+/g, ' ') : text
  // The browser's own typing: React hears it, and ⌘Z takes it back.
  writing = true
  try {
    if (words) document.execCommand('insertText', false, words)
    else if (field.length) document.execCommand('delete')
  } finally {
    writing = false
  }
  field.length = words.length
  input.setSelectionRange(field.at, field.at + field.length)
}

/** The last line of the faint words brought into view in whatever scrolls the note, only when it is out of sight. */
function keepInSight(words: HTMLElement | null): void {
  const text = words?.lastChild
  if (!words || !text) return
  const range = document.createRange()
  range.selectNodeContents(text)
  range.collapse(false)
  const end = range.getBoundingClientRect()
  for (let at = words.parentElement; at; at = at.parentElement) {
    const { overflowY } = getComputedStyle(at)
    if (!/(auto|scroll)/.test(overflowY) || at.scrollHeight <= at.clientHeight) continue
    const box = at.getBoundingClientRect()
    // Under a box of a line or two the bar stands below it (recorder-bar.tsx): the words are kept in sight with the bar.
    const room = document.querySelector('[data-talk-pill][data-recorder-bar="floating"]') ? 72 : 12
    if (end.bottom > box.bottom - room) at.scrollTop += end.bottom - box.bottom + room
    return
  }
}

/** The words settled: typed into a note for good, the caret after them. */
function firm(field: Field, text: string): void {
  if (field.kind === 'input') {
    const gap = spokenGap(text, field.input.value.slice(field.at + field.length))
    show(field, text + gap)
    const end = field.at + field.length - gap.length
    field.input.setSelectionRange(end, end)
    return
  }
  const { editor } = field
  if (editor.isDestroyed) return
  const place = (KEY.getState(editor.state)?.find()[0]?.from as number | undefined) ?? field.at
  const tr = editor.state.tr.setMeta(KEY, '')
  let at = Math.min(place, tr.doc.content.size)
  // Each "new line" a new paragraph, the caret after the last word.
  text.split('\n').forEach((part, i) => {
    if (i) (tr.split(at), (at += 2))
    if (part) (tr.insertText(part, at), (at += part.length))
  })
  const gap = spokenGap(text, tr.doc.textBetween(at, Math.min(at + 1, tr.doc.content.size), '\n', ' '))
  if (gap) tr.insertText(gap, at)
  if (text) tr.setSelection(TextSelection.create(tr.doc, at)).scrollIntoView()
  editor.view.dispatch(tr)
  markSpoken(editor, Math.min(place, at), at)
  editor.view.focus()
}

function end(how: 'kept' | 'cancelled'): void {
  const now = session
  if (!now) return
  session = null
  now.off()
  now.endBeam()
  const { field } = now
  // Said in the room, the last sentence ends with a stop too.
  if (now.room && now.heard.trim() && !/[.?!]\s*$/.test(now.heard)) now.heard = `${now.heard.trimEnd()}.`
  if (how === 'cancelled') show(field, '')
  else firm(field, now.heard)
  if (how === 'kept' && now.heard.trim()) now.done?.(now.heard.trim())
  if (field.kind === 'editor' && !field.editor.isDestroyed) {
    field.editor.unregisterPlugin(KEY)
    field.editor.view.dom.removeAttribute('data-talking')
  }
  if (field.kind === 'input') delete field.input.dataset.talking
  chime('listened')
  tell()
}

/**
 * Start listening into the field the caret is in, or into `editor` at its caret
 * (the slash menu's “Dictate”, which may have taken the focus when clicked).
 * `tap`: until the talk key is pressed again, Enter, or a click.
 */
export async function talkInto(how: 'hold' | 'tap' = 'tap', editor?: Editor, room?: { done: (words: string) => void }): Promise<void> {
  // One at a time, counted from the first wait: a second press while the
  // microphone is still being asked for would hang a second listener on the words.
  if (session || starting) return
  // A voice note recording: stopped and kept first. Never both at once.
  stopRecording(true)
  starting = true
  try {
    await beginTalk(how, editor, room)
  } finally {
    starting = false
  }
}
let starting = false

async function beginTalk(how: 'hold' | 'tap', editor?: Editor, room?: { done: (words: string) => void }): Promise<void> {
  const field: Field | null = editor?.isEditable ? { kind: 'editor', editor, at: editor.state.selection.to } : fieldHere()
  if (!field) return
  if (field.kind === 'editor') field.editor.view.focus()
  if (!stand) {
    if (!(await window.api.haligtree<boolean>('mic:ask'))) {
      refuseMic(true)
      return
    }
    const started = await window.api.haligtree<{ ok: true } | { error: { code: string; message: string } }>('dictate:start')
    if ('error' in started) {
      refuse(started.error.message)
      return
    }
  }
  const lead = before(field)
  const heard = (line: Record<string, unknown>): void => {
    const now = session
    if (!now) return
    if (line.ready) {
      now.ready = true
      tell()
    } else if (typeof line.level === 'number') {
      now.levels.push(line.level)
      if (now.levels.length > 8) now.levels.shift()
      tell()
    } else if (line.error) {
      // The helper heard no microphone at all (native/listen.swift, code "mic"): said the one way, with the way to settings.
      if ((line.error as { code?: string }).code === 'mic') refuseMic(false)
      else refuse(String((line.error as { message: string }).message))
      // What was already heard stays: only Esc takes words away.
      end(now.heard ? 'kept' : 'cancelled')
    } else if (line.partial || line.final) {
      const raw = String(((line.partial ?? line.final) as { text: string }).text)
      const at = performance.now()
      // In the room, words after a long pause start a new paragraph (the stand-in says how long it paused).
      const pause = typeof line.pause === 'number' ? line.pause * 1000 : at - now.grewAt
      if (now.room && now.raw && raw.length > now.raw.length && pause >= PARAGRAPH_PAUSE) now.breaks.push(now.raw.length)
      if (raw !== now.raw) ((now.raw = raw), (now.grewAt = at))
      now.heard = spoken(now.room ? paragraphed(raw, now.breaks) : raw, lead)
      if (line.final) end('kept')
      else show(now.field, now.heard)
      tell()
    } else if (line.ended) {
      // Ended with no one asking (the helper killed or gone): what was heard is kept, and that is said.
      if (!now.stopping && now.heard) refuse('Talk to type stopped. What you said so far is kept.')
      end(now.stopping || now.heard ? 'kept' : 'cancelled')
    }
  }
  // The field being spoken into is marked (data-talking): its caret is hidden while it listens (main.css), as it
  // takes no typing until the words are in.
  if (field.kind === 'editor') (field.editor.registerPlugin(faint(field.at, '')), field.editor.view.dom.setAttribute('data-talking', ''))
  else field.input.dataset.talking = ''
  // Set before the first line can come (the stand-in says "ready" at once).
  session = { field, how, heard: '', room: !!room, raw: '', grewAt: performance.now(), breaks: [], done: room?.done, stopping: false,
    endBeam: room || window.api?.room?.left ? () => undefined : startWorking(), off: () => undefined, levels: [], ready: false }
  session.off = stand ? stand.listen(heard) : window.api.onDictation(heard)
  chime('listen')
  tell()
}

/** Stop listening: the words heard so far are kept once Apple settles them. */
export function talkStop(): void {
  if (!session || session.stopping) return
  session.stopping = true
  if (stand) stand.stop()
  else void window.api.haligtree('dictate:stop')
}

/**
 * Gone elsewhere (a click outside the pill, the window or a key that leads away): what was heard so far is put in at
 * once, while the field is still there to take it. Waiting for Apple to settle the words (talkStop) let a click on a
 * tab take the page away first, and the words were lost with it.
 */
export function talkKeep(): void {
  if (!session || session.room) return
  if (!stand) void window.api.haligtree('dictate:cancel')
  end('kept')
}

/** Esc: nothing more is heard and the faint words go. */
export function talkCancel(): void {
  if (!session) return
  if (!stand) void window.api.haligtree('dictate:cancel')
  end('cancelled')
}

export const talking = (): boolean => session !== null
/** True while words are being heard in this window: quick capture gives its footer's row to the recorder bar. */
export const useTalking = (): boolean => useSyncExternalStore(subscribe, talking)
/** Words being heard into this field now (not the room): its own “Speak” shows it listens and stops it (spoken-entry.tsx). */
export const useTalkingInto = (into: Editor | { current: HTMLElement | null } | null | undefined): boolean =>
  useSyncExternalStore(subscribe, () => {
    const it = into && 'current' in into ? into.current : into
    return !!it && !!session && !session.room && (session.field.kind === 'editor' ? session.field.editor === it : session.field.input === it)
  })
/** “Speak” pressed again while it listens: the words are kept, as ✓ keeps them; otherwise it starts. */
export const speakOrStop = (start: () => void): void => (session ? talkStop() : start())
/** Words being said in the quiet room now (speak-room.tsx). */
export const useTalkingInRoom = (): boolean => useSyncExternalStore(subscribe, () => !!session?.room)
/** How loud the voice is now, 0 to 1, eased so a quiet voice still shows: the room's level line reads it each frame. */
export const talkLevel = (): number => Math.min(1, Math.sqrt(session?.levels.at(-1) ?? 0) * 3)
/** The words are being heard (the microphone on and every word from here kept). */
export const useTalkReady = (): boolean => useSyncExternalStore(subscribe, () => !!session?.ready)
// Told to the recorder (lib/recording.ts): it stops dictation before a voice note starts.
dictation.stop = () => void (session && talkStop())

/**
 * A key that would change the words of the field being spoken into: a letter, a space or a mark (⌥ ones too), ⌫ and
 * Delete, Tab, Return, and ⌘V, ⌘X, ⌘Z, ⇧⌘Z, ⌘⌫ and their kin. Arrows and other shortcuts change nothing.
 */
const changesWords = (event: KeyboardEvent): boolean =>
  event.metaKey || event.ctrlKey
    ? /^(v|x|z|y|d|h|k|backspace|delete)$/i.test(event.key)
    : event.key.length === 1 || /^(Backspace|Delete|Tab|Enter|Dead)$/.test(event.key)

/** The talk keys, read from Settings, and the talk pill. One in every window (main.tsx). */
export function Talk(): React.JSX.Element | null {
  const settings = useLive(haligtree.settings, null as Settings | null)
  useSyncExternalStore(subscribe, () => (session ? `${session.heard}|${session.levels.length}|${session.levels.at(-1) ?? ''}` : null))
  // Ways out of listening, however it began (the talk key, a field's “Speak” or the slash menu's “Dictate”, which
  // work with the talk keys off): Esc drops the words (as ×), Return keeps them (as ✓), a click elsewhere or the
  // window put away keeps what was heard. And while it listens the field takes no typing: every key, paste or drop
  // that would change its words does nothing (heard on the document, after the window's own keys: the talk key, Esc,
  // Return and the app's shortcuts are read first).
  useEffect(() => {
    const down = (event: KeyboardEvent): void => {
      if (!session) return
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopImmediatePropagation()
        // In the room, Esc ends it and keeps the words, as leaving the room keeps what was written.
        if (session.room) talkStop()
        else talkCancel()
      } else if (session.how === 'tap' && event.key === 'Enter' && !event.isComposing && !(session.room && (event.metaKey || event.ctrlKey))) {
        // (In the room ⇧⌘↵ still leaves it, keeping the words, as the room says.)
        event.preventDefault()
        event.stopImmediatePropagation()
        talkStop()
      } else if ((event.metaKey || event.ctrlKey) && !changesWords(event) && !/^(Meta|Control|Shift|Alt)$/.test(event.key)) {
        // A shortcut that leads elsewhere (⌘K, ⌘1, ⌘[): the words go in first, while their field is still on show.
        talkKeep()
      }
    }
    const typed = (event: KeyboardEvent): void => {
      if (!session || !changesWords(event)) return
      // The talk key itself (⌥Space) is the window's to hear: it stops listening.
      if (event.code === 'Space' && event.altKey) return
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    // What the keys above cannot see (a word picked from the Edit menu, an accent, a drop): the field's own input.
    const input = (event: Event): void => void (session && !writing && (event.preventDefault(), event.stopImmediatePropagation()))
    // A click anywhere keeps the words, except on the pill, whose own × and ✓ say which, and on the field's own
    // “Speak”, which says “Listening…” and stops it when pressed.
    const click = (event: MouseEvent): void => void (session?.how === 'tap' && !session.room && !(event.target as Element | null)?.closest?.('[data-talk-pill], [data-talk-toggle]') && talkKeep())
    // The window put away or hidden: what was heard is kept.
    const away = (): void => void (session && !session.room && talkKeep())
    const hidden = (): void => void (document.hidden && away())
    window.addEventListener('keydown', down, true)
    document.addEventListener('keydown', typed, true)
    for (const kind of ['beforeinput', 'paste', 'cut', 'drop'] as const) document.addEventListener(kind, input, true)
    window.addEventListener('mousedown', click, true)
    window.addEventListener('blur', away)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.removeEventListener('keydown', down, true)
      document.removeEventListener('keydown', typed, true)
      for (const kind of ['beforeinput', 'paste', 'cut', 'drop'] as const) document.removeEventListener(kind, input, true)
      window.removeEventListener('mousedown', click, true)
      window.removeEventListener('blur', away)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [])
  useEffect(() => {
    if (!settings || settings.talkToType === false) return
    const key = settings.talkKey ?? 'alt-space'
    const taps = settings.talkTaps === true
    /** The right ⌥ held alone: another key while it is down was a chord, so nothing is heard. */
    let chord = false
    const isTalkKey = (event: KeyboardEvent): boolean =>
      key === 'right-alt' ? event.code === 'AltRight' : event.code === 'Space' && event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey
    const down = (event: KeyboardEvent): void => {
      if (isTalkKey(event)) {
        if (!fieldHere() && !session) return
        if (key !== 'right-alt') event.preventDefault()
        if (event.repeat) return
        chord = false
        if (session) return talkStop()
        if (key === 'right-alt' && taps) return
        void talkInto(taps ? 'tap' : 'hold')
        return
      }
      if (key === 'right-alt' && event.altKey) {
        chord = true
        if (session?.how === 'hold' && !session.heard) talkCancel()
      }
    }
    const up = (event: KeyboardEvent): void => {
      if (key === 'right-alt' && event.code === 'AltRight' && taps && !chord && !session) return void talkInto('tap')
      const released = key === 'right-alt' ? event.code === 'AltRight' : event.code === 'Space' || event.key === 'Alt'
      if (released && session?.how === 'hold') talkStop()
    }
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up, true)
    // The window put away mid-word: whatever was heard is kept.
    const away = (): void => void (session?.how === 'hold' && talkStop())
    window.addEventListener('blur', away)
    return () => {
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up, true)
      window.removeEventListener('blur', away)
    }
  }, [settings])
  // In the room, the room's own foot is the sign that it listens.
  if (!session || session.room) return null
  return createPortal(<TalkPill />, document.body)
}

/**
 * While words are heard: the recorder bar (recorder-bar.tsx), the one every listening thing wears: × drops the
 * words, the voice's level as a waveform growing from the right, ✓ keeps them. In quick capture it takes the
 * footer's row, growing out of the mic; elsewhere it floats under the field, centred on it. The level comes from the
 * helper's own readings; an older helper sends none, and it rests flat.
 */
function TalkPill(): React.JSX.Element | null {
  const field = session?.field
  const over = field ? (field.kind === 'editor' ? (field.editor.isDestroyed ? null : (field.editor.view.dom as HTMLElement)) : field.input) : null
  const [slot] = useState(() => document.querySelector<HTMLElement>('[data-recorder-slot]'))
  const [from] = useState(() => {
    const mic = slot?.parentElement?.querySelector('[data-record-button]')?.getBoundingClientRect()
    return mic && slot ? mic.left + mic.width / 2 - slot.getBoundingClientRect().left : null
  })
  if (!session) return null
  const bar = (
    // Its own box is the bar's (display: contents): the pill is the bar itself, for anything that measures it.
    <div className="contents" onMouseDown={(event) => event.preventDefault()}>
      <RecorderBar label="Talking to type" role="group" data={{ 'data-talk-pill': true }} docked={!!slot} from={from} over={over}
        // Louder is taller, eased so a quiet voice still shows.
        level={() => Math.min(1, Math.sqrt(session?.levels.at(-1) ?? 0) * 3)}
        waiting={!session.ready && <span data-talk-getting-ready role="status" className="mf-shimmer" data-text="Getting ready…">Getting ready…</span>}
        start={(
          <button type="button" aria-label="Cancel" title="Drop the words  Esc" onClick={talkCancel}
            className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-[color,background-color,scale] duration-150 hover:bg-accent hover:text-foreground active:scale-[0.97]">
            <X className="size-3.5" />
          </button>
        )}
        end={(
          <button type="button" aria-label="Keep the words" title="Keep the words" onClick={talkStop}
            className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform duration-150 active:scale-[0.97]">
            <Check className="size-3.5" strokeWidth={3} />
          </button>
        )} />
    </div>
  )
  return slot ? createPortal(bar, slot) : bar
}
