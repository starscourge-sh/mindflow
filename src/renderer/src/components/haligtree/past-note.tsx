import type { JSONContent } from '@tiptap/react'
import { HaligtreeEditor } from '../haligtree'
import type { HaligtreeEditorProps } from './haligtree-editor'
import { readOnlyNotice } from '@/lib/notes'

/**
 * A note as it read before (note-extras.tsx `Versions`), in the note's own place: the same column, its properties still
 * over it, and only its words the older ones. Drawn as a plain preview it had another width and no properties, so every
 * line jumped as the history opened (24 Dec). `powers` are the note's own (note-powers.tsx); nothing in it can be
 * changed, and a key typed into it says how to bring it back.
 */
export function PastNote({ past, powers, kind = 'note' }: { past: { body: unknown; key: string }; powers?: Partial<HaligtreeEditorProps>; kind?: 'note' | 'day' }): React.JSX.Element {
  return (
    <HaligtreeEditor {...powers} key={`past-${past.key}`} kind={kind} readOnly offers={undefined}
      // Not the note itself: its place, folds and cards belong to the words it holds now.
      documentId={undefined}
      onLockedKey={() => readOnlyNotice('An older version, only to read: “Restore” brings it back')}
      defaultContent={(past.body as JSONContent | string | null) ?? ''} />
  )
}
