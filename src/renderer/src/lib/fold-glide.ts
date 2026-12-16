import { flushSync } from 'react-dom'
import { byKeys, still } from './motion'

/** The longest the old picture is held while the folder's own page draws its rows: past it, the page simply opens. */
const WAIT = 450

/** A row's own key on Writing's pages: a folder's (`data-folder-open`) or a page's (`data-id` on its row). */
const keyOf = (el: Element): string | null => el.getAttribute('data-folder-open') ?? el.getAttribute('data-id')
const find = (key: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-page] [data-folder-open="${CSS.escape(key)}"], [data-page] button[data-row][data-id="${CSS.escape(key)}"]`)

/**
 * A folder opened from its row on a page, with what it holds unfolded under it: its folders and pages slide from where
 * they hang into their places on the folder's own page, the rest of the page crossfading, so going in reads as the
 * same rows moving up, not a new layout (the owner, 26 Nov). By the browser's view transition: each row seen in both
 * is named in both pictures and glides between them on the compositor. Folded, by a key, or with Motion off, it is
 * simply there.
 */
export function glideInto(folder: string, run: () => void): void {
  const rows = [...document.querySelectorAll<HTMLElement>(`[data-folder-page-in="${CSS.escape(folder)}"] [data-folder-open], [data-folder-page-in="${CSS.escape(folder)}"] button[data-row]`)]
    // Only its own rows, never those of a folder unfolded inside it (they hang deeper, and the new page keeps them so).
    .filter((el) => el.closest('[data-folder-page-in]')?.getAttribute('data-folder-page-in') === folder)
  // Only from Writing's page, where the folder's page opens in the same column: from the sidebar's narrow rows the window
  // stretched each one to the page's width, words a hand high flying over the page (the owner, 16 Dec: "what the fuck is
  // this weird glitch when i click on a opened folder"). There the page simply opens.
  if (!rows.length || rows.some((el) => el.closest('aside')) || still() || byKeys() || typeof document.startViewTransition !== 'function') return run()
  const keys = rows.map(keyOf)
  const named: HTMLElement[] = []
  const name = (el: HTMLElement | null, at: number): void => void (el && ((el.style.viewTransitionName = `mf-fold-${at}`), named.push(el)))
  const clear = (): void => void named.splice(0).forEach((el) => (el.style.viewTransitionName = ''))
  rows.forEach((el, at) => name(el, at))
  const root = document.documentElement
  root.dataset.foldGlide = ''
  const turn = document.startViewTransition(async () => {
    clear()
    flushSync(run)
    // The folder's page reads its rows in: waited for, a frame at a time, until the first is drawn.
    const start = performance.now()
    while (!keys.some((key) => key && find(key)) && performance.now() - start < WAIT) await new Promise((done) => requestAnimationFrame(done))
    keys.forEach((key, at) => key && name(find(key), at))
  })
  const end = (): void => {
    clear()
    delete root.dataset.foldGlide
  }
  void turn.finished.then(end, end)
}
