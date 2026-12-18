import { useMemo } from 'react'
import { type CaptureMeta } from '../capture-list'
import { ThingRow } from './side-folder-section'
import { useFullMenu } from './side-menu'

/**
 * Writing's loose notes, unfolded under its row as a folder's are under it (FolderThings' rows): every one, newest
 * edited first, the note open now lit. No "See all" after four: the sidebar scrolls (the owner, 6 Dec: "remove this limit").
 */
export function WritingPages({ pages, lit, onOpen }: { pages: CaptureMeta[]; lit?: string; onOpen: (type: string, id: string) => void }): React.JSX.Element {
  const menu = useFullMenu()
  const ordered = useMemo(() => [...pages].sort((a, b) => (b.editedAt ?? b.capturedAt).localeCompare(a.editedAt ?? a.capturedAt)), [pages])
  return <>{ordered.map((one) => <ThingRow key={one.id} thing={{ type: 'capture', id: one.id, title: one.label, private: one.private }} lit={lit === one.id} onOpen={onOpen} menu={menu} />)}</>
}
