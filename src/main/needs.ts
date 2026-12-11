/**
 * Which Macs get which feature: the one record, read by main and the page alike.
 * Every feature that leans on the Mac says what it needs; a Mac that lacks it is
 * never offered the feature as if it worked (lib/needs.ts in the page,
 * Studio/research/mac-features.md for people).
 *   every    every Mac Haligtree runs on
 *   macos13  Apple silicon, or an Intel Mac on macOS 13 or later (the barcode reader, the day's mood and the Share menu are
 *            built for Intel from macOS 13: this build's tools cannot link an older Intel slice; the owner, 11 Dec: "yes
 *            but say so")
 *   macos15  macOS 15 or later
 *   macos26  macOS 26 or later
 *   ai       Apple Intelligence turned on: Apple silicon and macOS 26
 */
export type Need = 'every' | 'macos13' | 'macos15' | 'macos26' | 'ai'

/** What this Mac has, asked once at start (understand.ts). */
export type Caps = {
  macos: string
  major: number
  silicon: boolean
  /** The languages whose sentences can be compared by meaning. */
  embeddings: string[]
  /** "available", or why not: "not-enabled", "not-eligible", "not-ready", "too-old". */
  ai: string
  translation: boolean
}

export function meets(caps: Caps | null, need: Need | undefined): boolean {
  if (!need || need === 'every') return true
  if (!caps) return false
  if (need === 'macos13') return caps.silicon || caps.major >= 13
  if (need === 'macos15') return caps.major >= 15
  if (need === 'macos26') return caps.major >= 26
  return caps.major >= 26 && caps.ai === 'available'
}

/** Which Macs, said quietly on a feature that works here. */
export const WHICH: Record<Need, string> = {
  every: 'Every Mac',
  macos13: 'Apple silicon, or macOS 13 and later',
  macos15: 'macOS 15 and later',
  macos26: 'macOS 26 and later',
  ai: 'Macs with Apple Intelligence'
}

/**
 * Said, once and plainly, where a feature this Mac lacks would be. `whole`: where there is a line to say it in
 * (Settings), rather than a card's foot: what is happening, that nothing need be done, and where to see how far it is.
 * "Not ready" is macOS still downloading or setting up Apple Intelligence (the user's Mac, 12 Nov: "13% complete" in
 * System Settings, where the app said only "still getting ready" and they had to ask what that meant).
 */
export function lacks(caps: Caps | null, need: Need, whole = false): string {
  if (need === 'ai' && caps && caps.major >= 26) {
    if (caps.ai === 'not-enabled') return 'Needs Apple Intelligence, turned on in System Settings'
    if (caps.ai === 'not-ready') return whole
      ? `macOS is still downloading or setting up Apple Intelligence on this Mac. These turn on by themselves when it is ready; System Settings › ${caps.major >= 27 ? 'Siri' : 'Apple Intelligence & Siri'} shows how far it is.`
      : 'Apple Intelligence is still downloading'
  }
  return { every: '', macos13: 'Needs macOS 13 on an Intel Mac', macos15: 'Needs macOS 15', macos26: 'Needs macOS 26', ai: 'Needs Apple Intelligence' }[need]
}

/** What a QA run stands in for this Mac (HALIGTREE_QA_CAPS), so a probe can check what an older Mac is offered. */
export function standIn(level: string, real: Caps): Caps {
  const at = (major: number, ai: string): Caps => ({ ...real, macos: `${major}.0`, major, ai, translation: major >= 26 })
  if (level === 'every') return at(14, 'too-old')
  // An Intel Mac on macOS 12: no barcode, mood or Share.
  if (level === 'intel12') return { ...at(12, 'too-old'), silicon: false }
  if (level === 'macos15') return at(15, 'too-old')
  if (level === 'macos26') return at(26, 'not-enabled')
  if (level === 'ai') return { ...at(26, 'available'), silicon: true }
  // macOS still downloading it: what the app says meanwhile, and that it asks again (understand.ts caps).
  if (level === 'not-ready') return { ...at(27, 'not-ready'), silicon: true }
  return real
}
