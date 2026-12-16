import { chime } from '@/lib/sound'
import { haligtree, type Settings } from '@/lib/haligtree'
import { inOrder } from '@/lib/place-order'
import { LIBRARY, OFF_SIDEBAR, FOOT, SECTIONS, SIDE_GROUPS, SHAPE, showGroup, showWords, sidebarItself, type Place } from './places'
import { toast } from './ui'
import type { MenuItem } from './row-menu'
import type { Places } from './carry'
import { quoted } from '../../../../main/clip'
import { AnimatePresence, motion } from 'motion/react'
import { spring, still } from '@/lib/motion'

/**
 * Every place has one of three homes: the ribbon (a column of icons on the sidebar's outer edge), the sidebar (rows
 * with words, as always), or the top (icon tabs beside the window's buttons, each switching what the sidebar shows).
 * A look sets every place's home at once; a place moved by hand keeps its own home until a look is picked again.
 */
export type Home = 'ribbon' | 'sidebar' | 'top'
export type Look = 'haligtree' | 'notes'

/**
 * The settings a look is made of, in one place for whatever sets them (Settings, the welcome):
 * - `sidebarLook`: 'haligtree' (the default: everything in the sidebar) or 'notes' (“Notes first”).
 * - `sidebarSide`: 'left' (the default) or 'right'.
 * - `sidebarOnWindow`: true is “Inset” (the default: flush on the window), false is “Island” (a floating rounded panel).
 * - `thoughtBar` and `noteOffers`: the bar at a note's foot and the offers under it; “Notes first” turns both off.
 * Set a look with `pickLook`, which also clears the places moved by hand and sets those two.
 */
export const LOOK_KEYS = { look: 'sidebarLook', side: 'sidebarSide', style: 'sidebarOnWindow' } as const
export const LOOKS: { id: Look; label: string; said: string }[] = [
  { id: 'haligtree', label: 'Haligtree', said: 'Every place a row in the sidebar' },
  { id: 'notes', label: 'Notes first', said: 'The sidebar for your notes; places in a ribbon' }
]

/** The top holds five at most: more would crowd the window's buttons. */
export const TOP_MOST = 5
/** The groups that can move too: they are not pages, but each has a home. */
export const HOME_GROUPS: Place[] = [LIBRARY, ...SIDE_GROUPS]
/** Every place that has a home, in the usual order: writing first, then the rest, then the groups. */
export const HOMED: Place[] = [...SECTIONS.filter((one) => !OFF_SIDEBAR.includes(one.id) && !(FOOT as readonly string[]).includes(one.id)), ...HOME_GROUPS]
const isGroup = (id: string): boolean => HOME_GROUPS.some((one) => one.id === id)

/**
 * “Notes first”: the sidebar is Favorites over Writing's tree, and every other place an icon in the ribbon, Library,
 * Files, Recent and Tags too. Five tabs over the sidebar were tried on 5 Dec and dropped: a lit # over a sidebar still
 * showing Recent "feels unnatural ... this experiment may have failed, lets try just having them on the ribbon too".
 * Writing keeps its home at the top so its tree is the sidebar's panel; one tab alone is never drawn as a tab group.
 * Library's own pages (Questions, Gems, Feed, Queue, Sources, Stats, Map, Files) are ribbon icons too, not lines in
 * Library's menu (the owner, 6 Dec, of that menu: "move to ribbon too"); each still has one home, so Library's icon
 * goes once it holds none. A page of Library's moved back to the sidebar is in Library again, and its icon returns.
 */
const NOTES_TOP = ['articles']
const NOTES_SIDEBAR = ['pinned']
/** Notes first's own icons, once its tabs: in the ribbon whatever the sidebar shows, as the tabs were. */
export const NOTES_ICONS = ['media', 'recent', 'tags']
/** Those of them that are pages (Recent is a list, switched as Favorites is). */
const NOTES_PAGES = NOTES_ICONS.filter((id) => !isGroup(id))
export const lookHome = (look: Look, id: string): Home =>
  look !== 'notes' ? 'sidebar' : NOTES_TOP.includes(id) ? 'top' : NOTES_SIDEBAR.includes(id) ? 'sidebar' : 'ribbon'

export const lookOf = (settings: Settings | null): Look => (settings?.sidebarLook === 'notes' ? 'notes' : 'haligtree')
export const homeOf = (settings: Settings | null, id: string): Home => settings?.placeHomes?.[id] ?? lookHome(lookOf(settings), id)

/** The places in one home, in that home's own order (dragged), else the usual one. */
export function placesIn(settings: Settings | null, home: Home): Place[] {
  const order = home === 'ribbon' ? settings?.ribbonOrder : home === 'top' ? settings?.topOrder : undefined
  return inOrder(usualIn(settings, home), order ?? [], (one) => one.id).filter((one) => homeOf(settings, one.id) === home)
}

/**
 * A home's usual order, before any is dragged: the ribbon runs the daily places first, then Library's, then the rest,
 * as the sidebar runs them. A drag saves its order against this one (home.tsx `dropOrder`): saved against HOMED's own
 * order, the first drag in the ribbon pulled Questions and Gems up beside Inbox (6 Dec, helper D's frames).
 */
export function usualIn(settings: Settings | null, home: Home): Place[] {
  return home === 'top' && lookOf(settings) === 'notes' ? inOrder(HOMED, NOTES_TOP, (one) => one.id)
    : home === 'ribbon' ? [...HOMED.filter((one) => one.group === 'Write'), ...HOMED.filter((one) => one.group === 'Library'), ...HOMED.filter((one) => !one.group)] : HOMED
}

const WHERE: Record<Home, string> = { ribbon: 'the ribbon', sidebar: 'the sidebar', top: 'the top' }
const MOVE: Record<Home, string> = { ribbon: 'Move to ribbon', sidebar: 'Move to sidebar', top: 'Move to top' }

const FULL = 'The top holds five. Move one of its tabs away first'
const full = (settings: Settings | null, id: string): boolean => homeOf(settings, id) !== 'top' && placesIn(settings, 'top').length >= TOP_MOST

/**
 * One place to another home, said, with Undo. One hidden from the sidebar shows again where it goes. In the ribbon or
 * at the top it joins the end, after the ones already there, as anything newly put on a shelf does.
 */
export async function moveHome(place: Place, to: Home): Promise<void> {
  const settings = await haligtree.settings()
  if (to === 'top' && full(settings, place.id)) return void (chime('nope'), toast(FULL))
  const was = { placeHomes: settings.placeHomes ?? {}, sidebarShown: settings.sidebarShown, sidebarGroupsOff: settings.sidebarGroupsOff ?? [], ribbonOrder: settings.ribbonOrder ?? [], topOrder: settings.topOrder ?? [] }
  const shown = settings.sidebarShown ?? []
  const key = to === 'ribbon' ? 'ribbonOrder' : to === 'top' ? 'topOrder' : null
  const there = key ? placesIn(settings, to).map((one) => one.id).filter((id) => id !== place.id) : []
  chime('shift')
  await haligtree.setSettings({
    placeHomes: { ...was.placeHomes, [place.id]: to },
    ...(key ? { [key]: [...there, place.id] } : {}),
    ...(!isGroup(place.id) && !shown.includes(place.id) ? { sidebarShown: [...shown, place.id] } : {}),
    ...(was.sidebarGroupsOff.includes(place.id) ? { sidebarGroupsOff: was.sidebarGroupsOff.filter((one) => one !== place.id) } : {})
  })
  toast(`Moved ${quoted(place.label, 80)} to ${WHERE[to]}`, () => void haligtree.setSettings(was).then(() => chime('shift')))
}

/** A place's right-click lines for the two homes it is not in; “Move to top” greyed while the top is full. */
export function moveItems(settings: Settings | null, place: Place): MenuItem[] {
  const now = homeOf(settings, place.id)
  return (['ribbon', 'sidebar', 'top'] as Home[]).filter((home) => home !== now).map((home) => (
    home === 'top' && full(settings, place.id) ? { label: MOVE.top, hint: 'The top holds five', disabled: true, run: () => {} } : { label: MOVE[home], id: `move-${home}`, run: () => void moveHome(place, home) }
  ))
}

/**
 * A place's right-click line to hide it, wherever it lives: the same as its switch in "Customize sidebar…", so it is
 * gone from the ribbon, the sidebar or the top alike, and G with its letter or ⌘K still opens it. Home stays, and so
 * does the last page shown, as their switches do; Library is no page of its own (its pages each have a switch).
 */
export function hideItem(settings: Settings | null, place: Place): MenuItem {
  if (place.id === LIBRARY.id || place.id === 'home' || sidebarItself(settings, place.id)) return null
  const group = isGroup(place.id)
  if (!group && (settings?.sidebarShown ?? SHAPE).length <= 1) return null
  return { label: `Hide from ${WHERE[homeOf(settings, place.id)]}`, id: 'hide-place', run: () => void hidePlace(place) }
}

/** A place switched off, said with how to reach it still, with Undo. */
async function hidePlace(place: Place): Promise<void> {
  const said = showWords(place, true).said
  if (isGroup(place.id)) {
    const was = await showGroup(place.id, false)
    return void toast(said, () => void haligtree.setSettings({ sidebarGroupsOff: was }).then(() => chime('on')))
  }
  const was = (await haligtree.settings()).sidebarShown ?? SHAPE
  chime('off')
  await haligtree.setSettings({ sidebarShown: was.filter((one) => one !== place.id) })
  toast(said, () => void haligtree.setSettings({ sidebarShown: was }).then(() => chime('on')))
}

/** A look picked: every place to its home in it, the places moved by hand let go of; said, with Undo (`quiet`: not said, as in the welcome, where “Skip this step” puts it back). */
export async function pickLook(look: Look, quiet = false): Promise<void> {
  const settings = await haligtree.settings()
  const shown = settings.sidebarShown ?? SHAPE
  const was = { sidebarLook: lookOf(settings), placeHomes: settings.placeHomes ?? {}, ribbonOrder: settings.ribbonOrder ?? [], topOrder: settings.topOrder ?? [], thoughtBar: settings.thoughtBar !== false, noteOffers: settings.noteOffers !== false, sidebarShown: shown, sidebarGroupsOff: settings.sidebarGroupsOff ?? [] }
  chime('slide')
  // “Notes first” is the page alone: no bar for a thought at a note's foot, no offers under it. Either can be turned on again by hand.
  // Its own icons (Files, Recent, Tags) are switched on with it, so the ribbon shows them and their switches in
  // "Customize sidebar…" say so; a switch turned off later hides one from the ribbon as from anywhere (the owner, 8 Dec).
  // Writing is switched on with either look: it is Notes first's whole sidebar, and the first run of Haligtree's. Notes
  // first drew it whatever its switch said (places.tsx sidebarItself), so a switch turned off long before stayed off
  // unseen, and picking Haligtree took Writing and every note's row away (the owner, 16 Dec: "ive switched to the
  // haligtree sidebar. where did my notes and writing go?").
  const icons = look === 'notes' ? { sidebarGroupsOff: was.sidebarGroupsOff.filter((id) => !NOTES_ICONS.includes(id)) } : {}
  await haligtree.setSettings({ sidebarLook: look, placeHomes: {}, ribbonOrder: [], topOrder: [], thoughtBar: look !== 'notes', noteOffers: look !== 'notes', sidebarShown: [...new Set([...shown, 'articles', ...(look === 'notes' ? NOTES_PAGES : [])])], ...icons })
  if (!quiet) toast(`The sidebar looks like ${quoted(LOOKS.find((one) => one.id === look)!.label, 80)} now`, () => void haligtree.setSettings(was).then(() => chime('shift')))
}

/**
 * The ribbon, the sidebar and the top as places a place is carried to (carry.tsx `data-row-drop`, marked with the home's
 * name): letting go there moves it, the card saying where, or that the top is full. The home it is in takes nothing.
 * `lifted` is told what is carried, so an empty home can open while it is.
 */
export function homePlaces(settings: Settings | null, lifted?: (id: string | null) => void, aimed?: (home: string | null) => void): Places {
  const place = (id: string): Place | undefined => HOMED.find((one) => one.id === id)
  return {
    leaves: true,
    lifted,
    // The home aimed at opens a place of its own shape at its end (home.tsx): an icon's in the ribbon or the top.
    aimed: aimed && ((home, id) => aimed(home && id && place(id) && homeOf(settings, id) !== home ? home : null)),
    // Carried over the ribbon or the top it is an icon, as they draw it; over the sidebar, a row.
    shape: (home) => (home === 'sidebar' ? 'row' : 'icon'),
    said: (home, id) => (!(home in WHERE) || !place(id) || homeOf(settings, id) === home ? null : MOVE[home as Home]),
    refuses: (home, id) => (home === 'top' && full(settings, id) ? FULL : null),
    drop: (id, home) => {
      const one = place(id)
      if (one) void moveHome(one, home as Home)
    }
  }
}

/**
 * Where a place carried in from another home will go, in this home's own shape: a gap the size of one of its icons
 * at its end (an icon tile down the ribbon, a tab along the top), opening and shutting with a glide of its length.
 * Lit while the hand is over the home, so the home itself says it takes it. No dashed outline: a soft tile, as the
 * place it stands for is drawn.
 */
export function HomeSlot({ home, open, lit }: { home: 'ribbon' | 'top'; open: boolean; lit: boolean }): React.JSX.Element {
  const down = home === 'ribbon'
  const [shut, full] = down ? [{ height: 0, marginTop: 0 }, { height: 32, marginTop: 2 }] : [{ width: 0 }, { width: 28 }]
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.span key="slot" data-home-slot={home} data-lit={lit ? '' : undefined} aria-hidden
          className={`block shrink-0 rounded-lg transition-colors duration-150 ${down ? 'w-8' : 'h-6 rounded-md'} ${lit ? 'bg-accent' : 'bg-foreground/[0.06]'}`}
          initial={still() ? false : shut} animate={full} exit={still() ? undefined : shut} transition={still() ? { duration: 0 } : spring.moderate} />
      )}
    </AnimatePresence>
  )
}
