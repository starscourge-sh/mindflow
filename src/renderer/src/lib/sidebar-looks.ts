import { useSyncExternalStore } from 'react'

/**
 * The sidebar's three looks, as the welcome's Make it yours asks them: what it holds ("Everything in the sidebar" or
 * "Notes first"), which side it sits, and whether it is an island of its own or inset on the window.
 *
 * TODO(helper L): these three settings are being built by helper L on another branch (work list L1, 5 Dec). Until
 * they land, this adapter only holds the welcome's picks in memory so its previews follow them, and writes NOTHING.
 * When L's keys are in Settings, `read` takes them from `haligtree.settings()` and `pick` calls
 * `haligtree.setSettings` with them; the welcome needs no other change.
 */
export type SidebarLook = { holds: 'everything' | 'notes'; side: 'left' | 'right'; style: 'island' | 'inset' }

export const SIDEBAR_DEFAULT: SidebarLook = { holds: 'everything', side: 'left', style: 'island' }

let now: SidebarLook = SIDEBAR_DEFAULT
const told = new Set<() => void>()

/** Whether the picks are kept anywhere yet (false until helper L's settings land). */
export const SIDEBAR_SAVED = false

export function pickSidebar(patch: Partial<SidebarLook>): void {
  now = { ...now, ...patch }
  // For a probe: what was picked, while nothing is kept.
  ;(window as unknown as { haligtreeSidebarPicks?: SidebarLook }).haligtreeSidebarPicks = now
  told.forEach((tell) => tell())
}

export function useSidebarLook(): SidebarLook {
  return useSyncExternalStore((tell) => (told.add(tell), () => void told.delete(tell)), () => now)
}
