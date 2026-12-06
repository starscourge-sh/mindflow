import { openApart, openSmall, smallHolds } from '@/lib/apart'
import { asideItem, canSplit, openNewTab } from '@/lib/split'
import { fitsOver, openOver } from '@/lib/over-page'

// Its own file: split.ts and apart.tsx import each other's neighbours, and a cycle between them left quick capture blank.
/**
 * Every other way to open a thing, as a row's menu offers them (folded into "Open in…"): a new tab and to the side in
 * the main window, and for a page, a window of its own or a small one. One list, so no menu offers fewer (6 Dec: a
 * task's "Open in…" had no small window while a note's did).
 */
/** `click`: a list's row, where ⌥⌘-click opens it in a new window too; its line says so. */
export const openItems = (type: string, id: string, click = false): (false | { label: string; keys?: string; hint?: string; run: () => void })[] => [
  // Over the page first (a thing only, lib/over-page.ts): the lightest way to look, as Arc and Dia open a link.
  ...(canSplit() ? [fitsOver(type) && { label: 'Open over the page', keys: '⇧⌥-click', run: () => openOver(type, id, document.querySelector(`[data-pane] [data-id="${CSS.escape(id)}"]`) ?? document.querySelector(`[data-id="${CSS.escape(id)}"]`)) }, { label: 'Open in a new tab', run: () => openNewTab(type, id) }, asideItem(type, id)] : []),
  ...(smallHolds(type) ? [
    { label: 'Open in a new window', ...(click ? { keys: '⌥⌘-click' } : {}), run: () => openApart(type, id) },
    { label: 'Open in a small window', hint: 'Keeps writing there while quick capture stays free', run: () => openSmall(type, id) }
  ] : [])
]
