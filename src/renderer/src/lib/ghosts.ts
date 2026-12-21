/**
 * Notes made empty that may yet go: a page a `[[name]]` link to nothing made (Obsidian's way), and a blank one (“New
 * note”, ⌘T). Left with nothing but its name, one is not kept, so an empty tab never fills Writing with empty notes.
 * Left means no editor shows it and no tab is open on it: a blank note waits in its tab while you go to another.
 * By the editor id (`documentId`) its page is shown under.
 */
export type Ghost = { id: string; name: string; /** Its editor closed on it empty, its tab still open. */ waiting?: true }
export const ghosts = new Map<string, Ghost>()
export const haunt = (id: string, name = ''): void => void ghosts.set(`capture-${id}`, { id, name })

let inTab: (id: string) => boolean = () => false
/** The main window says which notes its tabs are open on, each time they change: a ghost whose tab went on goes. */
export function tabsHold(holds: (id: string) => boolean): void {
  inTab = holds
  for (const [documentId, ghost] of ghosts) if (ghost.waiting) letGo(documentId)
}

/** A ghost nothing shows any more: gone from the book, once no tab is open on it. */
export function letGo(documentId: string): void {
  const ghost = ghosts.get(documentId)
  if (!ghost) return
  if (inTab(ghost.id)) return void (ghost.waiting = true)
  ghosts.delete(documentId)
  // Its links let go in the book (main's ghost:drop), the one place that happens: a note open on them follows.
  void window.api?.haligtree?.('ghost:drop', ghost.id, ghost.name).then((gone) => gone && window.dispatchEvent(new CustomEvent('haligtree:ghost-gone', { detail: ghost.id }))).catch(() => undefined)
}
