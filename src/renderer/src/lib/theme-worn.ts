/**
 * How long each theme is worn, for Settings › Appearance's tiles to say which ones you rarely wear (the owner, 16 Dec:
 * "im curious to see what themes i rarely use").
 *
 * Only the main window counts, and only while it is in front: a stretch starts when it comes to the front with a theme
 * on, and ends when the theme changes, the window leaves the front, or it closes. Each stretch's seconds are added to
 * the book's own count in main (`themes:wore`) as it ends; nothing is written on a timer.
 */
import { useEffect, useState } from 'react'
import { call } from './haligtree'
import { currentTheme, whenKept, type Theme } from './theme'

let totals: Record<string, number> = {}
let stretch: { theme: Theme; since: number } | null = null
const watchers = new Set<() => void>()
const tell = (): void => watchers.forEach((run) => run())

function end(): void {
  if (!stretch) return
  const { theme, since } = stretch
  stretch = null
  const seconds = Math.round((Date.now() - since) / 1000)
  if (seconds < 1) return
  totals = { ...totals, [theme]: (totals[theme] ?? 0) + seconds }
  tell()
  void call<Record<string, number>>('themes:wore', theme, seconds).then((now) => ((totals = now), tell()), () => {})
}

function begin(): void {
  if (stretch || !document.hasFocus() || document.visibilityState !== 'visible') return
  stretch = { theme: currentTheme(), since: Date.now() }
  tell()
}

/** Starts counting in this window: the main window's, once. */
export function countThemesWorn(): void {
  void call<Record<string, number>>('themes:worn').then((now) => ((totals = now), tell()), () => {})
  const changed = (): void => (end(), begin())
  whenKept(changed)
  // Kept in another window (the box, the prompt): this one wears it too.
  window.addEventListener('storage', (event) => event.key === 'theme' && changed())
  window.addEventListener('focus', begin)
  // Checked a moment later, as main.tsx does: focus going into an embed blurs the page but not the window.
  window.addEventListener('blur', () => setTimeout(() => document.hasFocus() || end(), 0))
  document.addEventListener('visibilitychange', () => (document.visibilityState === 'visible' ? begin() : end()))
  window.addEventListener('pagehide', end)
  begin()
}

/** Seconds each theme has been worn in this book, the stretch going on now included. */
function wornNow(): Record<string, number> {
  if (!stretch) return totals
  // At least a second: the one on now is being worn, so it never reads “never worn”.
  const now = Math.max(1, Math.round((Date.now() - stretch.since) / 1000))
  return { ...totals, [stretch.theme]: (totals[stretch.theme] ?? 0) + now }
}

/** The same, for a picker: read as it opens and again each time a stretch ends. */
export function useThemesWorn(): Record<string, number> {
  const [worn, setWorn] = useState(wornNow)
  useEffect(() => {
    const run = (): void => setWorn(wornNow())
    watchers.add(run)
    return () => void watchers.delete(run)
  }, [])
  return worn
}

/** “worn 3 h”, “worn 12 min”, “worn under 1 min”, or “never worn”. */
export function wornFor(seconds: number | undefined): string {
  if (!seconds) return 'never worn'
  if (seconds < 60) return 'worn under 1 min'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `worn ${minutes} min`
  const hours = Math.round(minutes / 60)
  return hours < 48 ? `worn ${hours} h` : `worn ${Math.round(hours / 24)} d`
}
