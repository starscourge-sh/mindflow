import type { ReactNode } from 'react'
import type { Editor } from '@tiptap/core'
import { WorksCitedFoot } from '@/extensions/citation'
import { Mentions } from './mentions'

/**
 * A note's foot band, one band set apart from the words under one rule (the owner, 26 Nov: "i still have a tough time
 * differentiating the note from its footer content"): its works cited, then Related (what links here, and what names
 * it). main.css [data-note-foot]. Every note's page draws this one (a note in Writing or its own window, a gem, a page,
 * a question), so a part added to it reaches them all: built by hand on each page, a question's and a note window's
 * Related were made without the note's editor, and their rows could not link a mention in place (docs/adr/0009).
 *
 * `related` false holds Related back until the page's reads are in (ReadsIn): it arrived a beat late and moved the
 * foot. `children` go last, inside the band (a page's source links).
 */
export function NoteFoot({ id, editor, onOpen, related = true, children }: {
  id: string
  editor: Editor | null
  onOpen?: (type: string, id: string) => void
  related?: boolean
  children?: ReactNode
}): React.JSX.Element {
  return (
    <div data-note-foot>
      <WorksCitedFoot editor={editor} />
      {related && <Mentions id={id} editor={editor} onOpen={onOpen} />}
      {children}
    </div>
  )
}
