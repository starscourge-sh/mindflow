import { useSyncExternalStore } from 'react'
import { haligtree, useLive, type Settings } from '@/lib/haligtree'

/**
 * The sidebar's three looks, as the welcome's Make it yours asks them: what it holds ("Everything in the sidebar" or
 * "Notes first"), which side it sits, and whether it is an island of its own or inset on the window.
 *
 * Side and style are Settings' own: “Sidebar side” (sidebarSide) and “Sidebar style” (sidebarOnWindow, inset when on).
 * TODO(helper L): what it holds is helper L's “Sidebar look” (sidebarLook, set through place-homes.tsx pickLook), on
 * L's branch and not on main yet. Until it lands, `holds` is kept in memory only, so the welcome's preview follows it,
 * and writes nothing. Once it is merged: read it from settings.sidebarLook ('haligtree' is 'everything', 'notes' is
 * 'notes') and pick it with pickLook; the welcome needs no other change.
 */
export type SidebarLook = { holds: 'everything' | 'notes'; side: 'left' | 'right'; style: 'island' | 'inset' }

let holds: SidebarLook['holds'] = 'everything'
const told = new Set<() => void>()

export function pickSidebar(patch: Partial<SidebarLook>): void {
  if (patch.side || patch.style) void haligtree.setSettings({ ...(patch.side ? { sidebarSide: patch.side } : {}), ...(patch.style ? { sidebarOnWindow: patch.style === 'inset' } : {}) })
  if (patch.holds && patch.holds !== holds) {
    holds = patch.holds
    // For a probe: what was picked, while it is not kept.
    ;(window as unknown as { haligtreeSidebarHolds?: string }).haligtreeSidebarHolds = holds
    told.forEach((tell) => tell())
  }
}

/** The look as Settings has it now (side, style), with what it holds. */
export const lookOf = (settings: Settings | null): SidebarLook => ({
  holds,
  side: settings?.sidebarSide === 'right' ? 'right' : 'left',
  style: settings?.sidebarOnWindow === false ? 'island' : 'inset'
})

export function useSidebarLook(): SidebarLook {
  const settings = useLive(haligtree.settings, null as Settings | null)
  useSyncExternalStore((tell) => (told.add(tell), () => void told.delete(tell)), () => holds)
  return lookOf(settings)
}
