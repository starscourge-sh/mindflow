import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { chime } from '@/lib/sound'
import { haligtree } from '@/lib/haligtree'
import { NameInPlace } from './name-in-place'
import { toast } from './ui'

const FIELD = 'w-full min-w-0 rounded-[4px] bg-transparent px-1 -mx-1 text-body text-foreground outline-none ring-1 ring-ring/45 placeholder:text-muted-foreground'

/**
 * A gem's "Why I kept this": one line in your own words under its page, which the Feed shows with the gem when it
 * comes back. Empty, a quiet button; clicked, the line is written where it will stand (NameInPlace): ↵ or a click
 * away keeps it, Esc leaves it as it was. Emptied, it goes, with Undo.
 */
export function KeptWhy({ id, why }: { id: string; why: string | null | undefined }): React.JSX.Element {
  const [text, setText] = useState(why ?? '')
  useEffect(() => setText(why ?? ''), [why])
  const [writing, setWriting] = useState(false)
  const done = (words: string | null): void => {
    setWriting(false)
    if (words === null || words === text) return
    const was = text
    setText(words)
    void haligtree.keptWhy(id, words).then(() => {
      if (words) return chime('settled')
      chime('away')
      toast('Took away why you kept it', () => (setText(was), void haligtree.keptWhy(id, was)))
    })
  }
  return (
    <div data-kept-why={text ? 'said' : 'empty'} className="note-column mt-3 flex flex-col items-start gap-0.5">
      {(text || writing) && <span className="text-control font-medium text-(--mf-muted-strong)">Why I kept this</span>}
      {writing ? (
        <NameInPlace initial={text} label="Why I kept this" placeholder="What made it worth keeping, in a line" onDone={done} maxLength={300} className={FIELD} />
      ) : text ? (
        <button type="button" data-kept-why-line onClick={() => (chime('tap'), setWriting(true))}
          className="-mx-1 max-w-full cursor-pointer rounded-[4px] px-1 text-left text-body text-foreground transition-colors duration-80 [overflow-wrap:break-word] hover:bg-accent">
          {text}
        </button>
      ) : (
        <button type="button" data-kept-why-add onClick={() => (chime('tap'), setWriting(true))}
          className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2 -mx-2 text-control font-medium text-(--mf-muted-strong) transition-colors duration-80 hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 active:scale-[0.97]">
          <Plus className="size-3.5" /> Why I kept this
        </button>
      )}
    </div>
  )
}
