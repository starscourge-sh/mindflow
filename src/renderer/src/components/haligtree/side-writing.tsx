import { type Item } from '@/lib/haligtree'
import { useItemDisplay } from './items-view'
import { ThingRow } from './side-folder-section'
import { useFullMenu } from './side-menu'

/**
 * Writing's pages, unfolded under its row as a folder's are under it (FolderThings' rows): every one, in Writing's own
 * order (its Display's sort, newest first unless you chose another), the page open now lit. No "See all" after four:
 * the sidebar scrolls (the owner, 6 Dec: "remove this limit").
 */
export function WritingPages({ pages, lit, onOpen }: { pages: Item[]; lit?: string; onOpen: (type: string, id: string) => void }): React.JSX.Element {
  const menu = useFullMenu()
  const { groups } = useItemDisplay('article', pages, true)
  return <>{groups.flatMap(([, list]) => list).map((one) => <ThingRow key={one.id} thing={{ type: 'article', id: one.id, title: one.title, private: one.private }} lit={lit === one.id} onOpen={onOpen} menu={menu} />)}</>
}
