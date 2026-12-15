/**
 * "Sort this out": a pasted or written page, line by line, into what each
 * line is best kept as (components/haligtree/sort-out.tsx). From any window: the
 * main window opens the sheet; another window asks it to.
 */
export function openSort(text: string, origin: string | null = null): void {
  const detail = { text, origin }
  if (new URLSearchParams(location.search).get('view') === 'home') window.dispatchEvent(new CustomEvent('haligtree:sort-out', { detail }))
  else window.api.openInHome('sort', JSON.stringify(detail))
}

/** A brain dump: everything on your mind, said or pasted, split into tasks to check before any is made. */
export function openDump(text = ''): void {
  const detail = { text, origin: null, dump: true }
  if (new URLSearchParams(location.search).get('view') === 'home') window.dispatchEvent(new CustomEvent('haligtree:sort-out', { detail }))
  else window.api.openInHome('sort', JSON.stringify(detail))
}
