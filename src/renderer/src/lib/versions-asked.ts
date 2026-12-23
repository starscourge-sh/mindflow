/** The note whose version history was asked for, and when: heard at once by its page, or as that page is drawn. */
let wanted: { id: string; at: number } | null = null

export function askVersions(id: string): void {
  wanted = { id, at: Date.now() }
  window.dispatchEvent(new CustomEvent('haligtree:versions', { detail: id }))
}

/** True once for the note asked about; an ask no page took within a few seconds is let go. */
export function versionsAsked(id: string): boolean {
  if (wanted?.id !== id || Date.now() - wanted.at > 5000) return false
  wanted = null
  return true
}
