import { useEffect, useRef, useState } from 'react'
import type { Editor } from '@tiptap/react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { call, haligtree } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { isTranscribing, onTranscribing, transcriptOf } from '@/lib/transcribe'
import { recordInto } from './voice-note'
import { Chips } from './display'
import { Tip, toast } from './ui'
import { num } from '../../../../main/dates'

/**
 * The voice journal: “Speak” on a Journal day records at the end of the day's page, and its words are made out on this
 * Mac under the recording (lib/transcribe.ts), the sound kept beside them, so old spoken entries are found by search
 * like any words. Then its themes are offered as tags (main/write.ts themesOf), to keep or drop: never put in unasked.
 */
export async function speakEntry(editor: Editor): Promise<string | null> {
  if (editor.isDestroyed) return null
  editor.commands.focus('end')
  return recordInto(editor, null, true)
}

export function SpokenThemes({ editor, src, onDone }: { editor: Editor | null; src: string; onDone: () => void }): React.JSX.Element | null {
  const [offer, setOffer] = useState<{ tags: string[]; by: 'ai' | 'words' } | null>(null)
  const [kept, setKept] = useState<string[]>([])
  const seen = useRef(false)
  const asked = useRef(false)
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    if (!editor) return
    const look = (): void => {
      if (asked.current || editor.isDestroyed) return
      if (isTranscribing(src)) return void (seen.current = true)
      const lines = transcriptOf(editor, src)
      // Its words not begun yet (the block starts them as it is drawn): wait for the next word of it.
      if (!seen.current && !lines.length) return
      asked.current = true
      if (!lines.length) return done.current()
      void haligtree.tags().catch(() => [])
        .then((tags) => call<{ tags: string[]; by: 'ai' | 'words' }>('ai:themes', lines.join(' '), tags.map((one) => one.tag)))
        .then((found) => {
          if (!found.tags.length) return done.current()
          setOffer(found)
          setKept(found.tags)
        }, () => done.current())
    }
    look()
    return onTranscribing(look)
  }, [editor, src])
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
