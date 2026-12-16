// Mac only: built on the Mac trackpad's haptics (native/haptic). On Linux this feature is simply absent; no equivalent is built (the owner, 8 Dec).
import hapticFile from '../../resources/haptic.node?asset&asarUnpack'
import { setting } from './captures'

/**
 * A firm tap on a Force Touch trackpad (native/haptic.mm), the Mac's level-change
 * pattern, the strongest it lets an app play. Kept rare: a sticky or a goal's
 * card coming into line with an edge or another sticky while you drag it,
 * and a dragged row coming over a new place in a list (the renderer's
 * slotTicker, at most one each 60ms).
 * The Mac plays it only while a finger is on such a trackpad; anywhere else,
 * or should the module not load, nothing happens.
 */
let tapper: ((kind: number) => void) | null | undefined
/** How many taps were asked for: what the stickies' probe reads. */
export let taps = 0
/** Each tap's kind, in order: what the scrub probe reads (tests never play one). */
export const tapKinds: Array<'align' | 'level'> = []
export function tap(kind: 'align' | 'level' = 'align'): void {
  if (process.platform !== 'darwin') return
  // "Haptic taps" off in Settings: none at all, played or counted.
  if (!setting('haptics', true)) return
  if (tapper === undefined && !process.env.HALIGTREE_QA_AWAY) {
    try {
      const module = { exports: {} as { tap?: (kind: number) => void } }
      process.dlopen(module, hapticFile)
      tapper = module.exports.tap ?? null
    } catch {
      tapper = null
    }
  }
  taps += 1
  if (tapKinds.push(kind) > 500) tapKinds.shift()
  // Tests count the taps and never play one (HALIGTREE_QA_AWAY).
  if (process.env.HALIGTREE_QA_AWAY) return
  // macOS gives no control of strength beyond which pattern plays. The firm tap is its level change; the light one its
  // generic tap, since the alignment pattern was too light to feel (the user asked for stronger).
  tapper?.(kind === 'level' ? 1 : 2)
}

/**
 * Quick capture is a panel that takes the keys without making Haligtree the
 * active app, and macOS shows only the active app's cursor: over its buttons
 * the hand never came, over its writing never the I-beam. This lets the
 * window server show Haligtree's cursor from the background too (native/haptic.mm).
 * Says whether it took; false off a Mac or should the module not load.
 */
export let cursorShown = false
/**
 * Mac only: the cursor a page last asked for, set by hand as its window takes the pointer back from the clear room
 * (native/haptic.mm, setCursor). Chromium's own names: 'default', 'pointer', 'text'; any other is left as it is.
 * Says whether it was set.
 */
const KINDS: Record<string, number> = { default: 0, pointer: 1, text: 2 }
let setter: ((kind: number) => number) | null | undefined
export function cursorAgain(type: string | undefined): boolean {
  if (process.platform !== 'darwin' || type === undefined || !(type in KINDS)) return false
  if (setter === undefined) {
    try {
      const module = { exports: {} as { setCursor?: (kind: number) => number } }
      process.dlopen(module, hapticFile)
      setter = module.exports.setCursor ?? null
    } catch {
      setter = null
    }
  }
  return setter ? setter(KINDS[type]) === KINDS[type] : false
}
export function cursorInBackground(): boolean {
  if (process.platform !== 'darwin') return false
  try {
    const module = { exports: {} as { cursorInBackground?: () => boolean } }
    process.dlopen(module, hapticFile)
    cursorShown = module.exports.cursorInBackground?.() ?? false
  } catch {
    cursorShown = false
  }
  return cursorShown
}

/**
 * Whether the Mac's main mouse button is held now (native/haptic.mm, read in the app itself); null off a Mac or
 * should the module not load. A test run reads it too: it only reads, never moves or presses anything.
 */
let pressed: (() => boolean) | null | undefined
export function buttonDown(): boolean | null {
  if (process.platform !== 'darwin') return null
  // A probe's button (globalThis.qaButton, qa/sticky-drag.mjs): in a test run the Mac's own button is never the one held.
  const stood = (globalThis as { qaButton?: unknown }).qaButton
  if (process.env.HALIGTREE_QA_AWAY && typeof stood === 'boolean') return stood
  if (pressed === undefined) {
    try {
      const module = { exports: {} as { buttonDown?: () => boolean } }
      process.dlopen(module, hapticFile)
      pressed = module.exports.buttonDown ?? null
    } catch {
      pressed = null
    }
  }
  return pressed ? pressed() : null
}

/**
 * Seconds since a mouse button was last pressed anywhere on the Mac (native/haptic.mm, the window server's own count);
 * null off a Mac or should the module not load. A key (⌥ and a number for AeroSpace, ⌘-Tab) or a pointer carried by
 * another app presses no button, so this tells a hand's click from them. In a test run the Mac's own clicks are never
 * the ones meant: a probe says when its click was (globalThis.qaClickAt, a Date.now()), and with none it is null.
 */
let clicks: (() => number) | null | undefined
export function sinceClick(): number | null {
  if (process.platform !== 'darwin') return null
  if (process.env.HALIGTREE_QA_AWAY) {
    const at = (globalThis as { qaClickAt?: unknown }).qaClickAt
    return typeof at === 'number' ? (Date.now() - at) / 1000 : null
  }
  if (clicks === undefined) {
    try {
      const module = { exports: {} as { sinceClick?: () => number } }
      process.dlopen(module, hapticFile)
      clicks = module.exports.sinceClick ?? null
    } catch {
      clicks = null
    }
  }
  return clicks ? clicks() : null
}
