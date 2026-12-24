import { shownName } from '@/lib/haligtree'
import { useEffect, useRef, useState } from 'react'
import { quoted } from '../../../../main/clip'
import type { Editor } from '@tiptap/core'
import LinkIcon from '@/components/ui/link-icon'
import { AliveIcon } from '@/components/ui/alive-icon'
import { Island, Tip, toast } from './ui'
import { chime } from '@/lib/sound'
import { undoIn } from '@/lib/undo-in'

type Like = { type: string; id: string; title: string; kind: string; score: number; /** The words the two share, the most telling first: why it is offered. */ shared: string[] }

const words = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' })

/**
 * Notes like this one, found on this Mac from their words alone (similar.ts
 * in main; no AI service). Read again a moment after you stop typing. Click
 * one to link it: a link to it goes at the end of the note, as @ would put it.
 * A note already linked from here is not offered. Each says why it is offered, the words the two share; a note too
 * short to judge, or only faintly like another, is offered nothing (likeness.ts).
 */
export function SimilarNotes({ id, onOpen }: { id: string; onOpen?: (type: string, id: string) => void }): React.JSX.Element | null {
  const [like, setLike] = useState<Like[]>([])
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let gone = false
    const load = (): void => void (window.api.haligtree('like-notes', id) as Promise<Like[]>).then((list) => !gone && setLike(list))
    load()
    let timer: ReturnType<typeof setTimeout> | undefined
    const stop = window.api.captures.onChange(() => {
      clearTimeout(timer)
      timer = setTimeout(load, 1500)
    })
    return () => {
      gone = true
      clearTimeout(timer)
      stop()
    }
  }, [id])
  /** The note's own editor, in the same pane as this panel. */
  const editor = (): Editor | null => {
    const pane = box.current?.closest('[data-pane]') ?? document
    return (pane.querySelector('.ProseMirror') as (Element & { editor?: Editor }) | null)?.editor ?? null
  }
  // Every note this one already links to, read in one walk of the note: written out whole once per offered note, a long
  // note was turned to text five times on each draw.
  // A link's id is the note's own, or its kind and id (`nugget:…`), as other ways of linking write it.
  let linked: Set<string> | undefined
  const linkedIds = (): Set<string> => {
    const ids = new Set<string>()
    editor()?.state.doc.descendants((node) => void (node.type.name === 'noteLink' && node.attrs.id && ids.add(String(node.attrs.id).replace(/^[a-z]+:/, ''))))
    return ids
  }
  const shown = like.filter((one) => !(linked ??= linkedIds()).has(one.id))
  if (!shown.length) return null
  const link = (one: Like): void => {
    const ed = editor()
    if (!ed || ed.isDestroyed || !ed.isEditable) return void onOpen?.(one.type, one.id)
    ed.chain().focus('end').insertContent([{ type: 'paragraph', content: [{ type: 'noteLink', attrs: { id: one.id, label: one.title, kind: one.kind } }] }]).run()
    chime('gather')
    const after = ed.state.doc
    // Undo takes back the link, and only the link: written in since, the words stay and the link's line goes.
    toast(`Linked ${quoted(shownName(one.title), 60)}`, undoIn(ed, () => {
      if (ed.state.doc.eq(after)) return void ed.commands.undo()
      let at = -1
      ed.state.doc.descendants((node, pos) => void (node.type.name === 'noteLink' && node.attrs.id === one.id && (at = pos)))
      if (at < 0) return
      const $at = ed.state.doc.resolve(at)
      const line = $at.parent.childCount === 1 ? { from: $at.before(), to: $at.after() } : { from: at, to: at + 1 }
      ed.chain().deleteRange(line).run()
    }))
    setLike((list) => list.filter((other) => other.id !== one.id))
  }
  return (
    // Its own box between the group above and it: the gap a group keeps from the one above is this box's to give.
    <div ref={box} data-similar className="mt-2 first:mt-0">
      <Island compact title="Like this note" filled={shown.length > 0}>
        <div className="flex flex-col gap-px py-1">
          {shown.map((one) => (
            <div key={one.id} data-similar-row={one.id} className="group flex items-start gap-1 rounded-md px-2 py-1 hover:bg-accent/60">
              <button type="button" onClick={() => onOpen?.(one.type, one.id)} className="grid min-w-0 flex-1 cursor-pointer text-left">
                <span className="truncate text-control text-foreground">{one.title || 'New note'}</span>
                {/* Why it is offered: the words in common, said plainly. */}
                {one.shared.length > 0 && <span data-similar-why className="text-xs text-muted-foreground">Both say {words.format(one.shared.map((word) => quoted(word, 24)))}</span>}
              </button>
              <Tip label="Link it from this note">
                <button type="button" data-similar-link aria-label={`Link ${quoted(shownName(one.title), 200)}`} onClick={() => link(one)}
                  className="flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 text-xs font-medium text-foreground hover:bg-accent">
                  <AliveIcon icon={LinkIcon} size={13} /> Link
                </button>
              </Tip>
            </div>
          ))}
        </div>
      </Island>
    </div>
  )
}
