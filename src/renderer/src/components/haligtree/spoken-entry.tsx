import { useEffect, useRef, useState } from 'react'
import type { Editor } from '@tiptap/react'
import { Mic, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { call, haligtree } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { saveAttachment } from '@/extensions/image-drop'
import { speakOrStop, talkInto, useTalkingInto } from './talk'
import { Chips } from './display'
import { Tip, refuse, toast, whyFailed } from './ui'
import { clockInName, num } from '../../../../main/dates'

/**
 * The spoken journal: “Speak” on a Journal day opens the quiet room and what you say is written at the end of the
 * day's page as you say it (talk.tsx, on this Mac): plain sentences, a new paragraph at each long pause, no times,
 * no speakers and no player. The recording is not kept unless Settings says to (“Keep the recording with the
 * words”); then it follows the words as one quiet line, “Recording · 2:14”. Then the themes in what was said are
 * offered as tags (main/write.ts themesOf), to keep or drop: never put in unasked.
 */
/** A writing box's way in, as the Day's box offers "Quiet room" and "Speak" under its words: the app's own small chip. */
export const WAY = 'flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-control text-muted-foreground transition-[background-color,color,transform] duration-150 hover:bg-accent hover:text-foreground active:scale-[0.97]'

/**
 * "Speak" on a box of a line or two (the Week's, Month's and Year's fields, the Week's notes): what you say is written
 * at its caret (after what is there, if you are not writing in it), in place, by the same voice as the Day's (talk.tsx). No quiet room for them (the owner, 18 Dec: "no
 * quiet room for inputs meant to be 1 or 2 lines, but speak, yes"); the Day's box speaks into the room (speakEntry).
 * In the box's top right corner, shown as the box is pointed at or written in, so a page of fields is not a page of
 * buttons; a key reaches it as any button. While the box listens it says so itself, lit and always shown,
 * “Listening…”, and pressed it stops, keeping the words (as ✓ and Return do): the box spoken into is plain to see.
 */
export function SpeakHere({ editor, label }: { editor: Editor | null; label: string }): React.JSX.Element {
  const listening = useTalkingInto(editor)
  const speak = (): void => speakOrStop(() => {
    if (!editor || editor.isDestroyed) return
    // At its caret while it is written in; pressed on a box not clicked into, after what is there, never in front of it.
    editor.commands.focus(editor.isFocused ? null : 'end')
    void talkInto('tap', editor)
  })
  return (
    <Tip label={listening ? 'Stop listening and keep the words  ↵' : `Speak, and it is written in “${label}”`}>
      <button type="button" data-speak-here data-talk-toggle data-listening={listening || undefined} aria-pressed={listening}
        aria-label={listening ? `Stop listening in “${label}”` : `Speak into “${label}”`} disabled={!editor}
        onMouseDown={(event) => (event.preventDefault(), event.stopPropagation())} onClick={speak}
        className={`${WAY} absolute top-1.5 right-2 transition-[opacity,background-color,color] duration-200 disabled:hidden ${listening ? 'bg-accent text-foreground opacity-100' : 'opacity-0 group-hover/box:opacity-100 group-focus-within/box:opacity-100 focus-visible:opacity-100'}`}>
        <Mic aria-hidden className={`size-3.5 transition-colors duration-200 ${listening ? 'text-[var(--tt-color-text-red)] motion-safe:animate-pulse' : ''}`} />{listening ? 'Listening…' : 'Speak'}
      </button>
    </Tip>
  )
}

export function speakEntry(editor: Editor, enter: () => void, onWords: (words: string) => void): void {
  if (editor.isDestroyed) return
  // Said after words already on the page: a paragraph of its own.
  const last = editor.state.doc.lastChild
  if (last && last.textContent.trim()) editor.chain().insertContentAt(editor.state.doc.content.size, { type: 'paragraph' }).focus('end').run()
  else editor.commands.focus('end')
  enter()
  const kept = keepRecording()
  void talkInto('tap', editor, {
    done: (words) => {
      onWords(words)
      void kept.then((keep) => keep?.(editor))
    }
  })
}

/**
 * With “Keep the recording with the words” on, the same voice recorded beside the words: given back as a way to put
 * it after them once they are in. Never under test (no microphone is ever opened there).
 */
async function keepRecording(): Promise<((editor: Editor) => Promise<void>) | null> {
  if (window.api?.testRun || (await haligtree.settings()).keepSpokenRecording !== true) return null
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch (error) {
    // The microphone not allowed is said by the speaking itself; anything else would leave the words with no recording, unsaid.
    if ((error as DOMException).name !== 'NotAllowedError') refuse(`Your words are kept without their recording: ${whyFailed(error)}`)
    return null
  }
  const type = MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : 'audio/webm'
  const parts: Blob[] = []
  const record = new MediaRecorder(stream, { mimeType: type })
  record.ondataavailable = (event) => void (event.data.size && parts.push(event.data))
  const begun = performance.now()
  record.start(250)
  return (editor) =>
    new Promise<void>((resolve) => {
      const seconds = Math.round((performance.now() - begun) / 100) / 10
      record.onstop = () => {
        stream.getTracks().forEach((track) => track.stop())
        const at = new Date()
        const name = `Spoken ${at.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} ${clockInName(at)}.${type === 'audio/mp4' ? 'm4a' : 'weba'}`
        void saveAttachment(new File(parts, name, { type }))
          .then((stored) => {
            if (editor.isDestroyed) return
            editor.chain().insertContentAt(editor.state.selection.to, { type: 'attachment', attrs: { ...stored, duration: seconds, quiet: true } }).run()
          })
          .catch(() => toast('The recording could not be kept; your words are on the page', undefined, 'info'))
          .finally(resolve)
      }
      record.stop()
    })
}

export function SpokenThemes({ editor, words, onDone }: { editor: Editor | null; words: string; onDone: () => void }): React.JSX.Element | null {
  const [offer, setOffer] = useState<{ tags: string[]; by: 'ai' | 'words' } | null>(null)
  const [kept, setKept] = useState<string[]>([])
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    if (!editor || !words) return
    let gone = false
    void haligtree.tags().catch(() => [])
      .then((tags) => call<{ tags: string[]; by: 'ai' | 'words' }>('ai:themes', words, tags.map((one) => one.tag)))
      .then((found) => {
        if (gone) return
        if (!found.tags.length) return done.current()
        setOffer(found)
        setKept(found.tags)
      }, () => void (!gone && done.current()))
    return () => void (gone = true)
  }, [editor, words])
  if (!offer || !editor) return null
  const add = (): void => {
    if (editor.isDestroyed || !kept.length) return
    const line = kept.map((tag) => `#${tag}`).join(' ')
    const at = editor.state.doc.content.size
    editor.chain().insertContentAt(at, { type: 'paragraph', content: [{ type: 'text', text: line }] }).run()
    chime('tag')
    done.current()
    toast(`Tagged ${line}`, () => {
      if (editor.isDestroyed) return
      const last = editor.state.doc.lastChild
      if (last?.textContent === line) editor.view.dispatch(editor.state.tr.delete(editor.state.doc.content.size - last.nodeSize, editor.state.doc.content.size))
      chime('undo')
    }, 'success')
  }
  // Made by the app, not your words: a quiet panel, labelled, set apart from the page (as every offer under a note is).
  return (
    <div data-spoken-themes={offer.by} className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-accent/25 px-4 py-2.5 text-control animate-in fade-in-0 duration-200">
      <span className="font-medium text-foreground">Themes in what you said</span>
      <Chips options={offer.tags.map((tag) => ({ id: tag, label: `#${tag}` }))} on={(tag) => kept.includes(tag)}
        pick={(tag) => setKept((was) => (was.includes(tag) ? was.filter((one) => one !== tag) : [...was, tag]))} />
      <span className="text-muted-foreground">{offer.by === 'ai' ? 'Read by Hal AI, on this Mac' : 'Your own tags, named in it'}</span>
      <span className="ml-auto flex items-center gap-1">
        <Button size="sm" variant="ghost" data-spoken-themes-add disabled={!kept.length} className="cursor-pointer" onClick={add}>{kept.length === 1 ? 'Add the tag' : `Add ${num(kept.length)} tags`}</Button>
        <Tip label="Not now: no tags added">
          <button type="button" aria-label="Not now" data-spoken-themes-off onClick={() => (chime('fold'), done.current())}
            className="grid size-7 cursor-pointer place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"><X className="size-3.5" /></button>
        </Tip>
      </span>
    </div>
  )
}
