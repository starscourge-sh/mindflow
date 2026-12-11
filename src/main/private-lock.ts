import { execFile } from 'node:child_process'
import { app, ipcMain, powerMonitor } from 'electron'
import helper from '../../resources/unlock?asset&asarUnpack'

import { privateLockOn } from './haligtree'

/**
 * Touch ID for private notes (the owner, 8 Dec: "add to list"). With “Lock private notes” on in Settings, a private note's
 * page opens only after the Mac has checked that it is you: your fingerprint, or the Mac's password when there is none
 * or it fails (native/unlock.swift). Mac only: LocalAuthentication is Apple's, so on another system the setting is not
 * offered and a private note opens as it always did.
 *
 * Once checked, private notes stay open until the Mac's screen locks, it sleeps, or Haligtree quits: no clock to
 * watch, only those three events. Every window asks here, so one check opens them all.
 *
 * A test run never shows the Mac's box on a person's screen: under HALIGTREE_QA_AWAY the answer is a stand-in, read from
 * HALIGTREE_QA_TOUCHID: "cancel" (always refused), "cancel-then-ok" (refused once, then allowed) or, unset, allowed.
 */

export type Opened = { ok: true } | { ok: false; code: 'cancelled' | 'unavailable' | 'failed' | 'late'; message: string }

let checked = false
let standIn = 0

/** The Mac's own check, or a test's stand-in for it. */
function ask(reason: string): Promise<Opened> {
  if (process.env.HALIGTREE_QA_AWAY) {
    const way = process.env.HALIGTREE_QA_TOUCHID
    if (way === 'cancel' || (way === 'cancel-then-ok' && standIn++ === 0)) return Promise.resolve({ ok: false, code: 'cancelled', message: 'Cancelled' })
    return Promise.resolve({ ok: true })
  }
  return new Promise((done) =>
    execFile(helper, [reason], { timeout: 130_000 }, (error, out) => {
      try {
        const said = JSON.parse(out.trim().split('\n').pop() ?? '') as { ok?: boolean; error?: { code: string; message: string } }
        if (said.ok) return done({ ok: true })
        if (said.error) return done({ ok: false, code: said.error.code as 'failed', message: said.error.message })
      } catch { /* not its line: told below */ }
      done({ ok: false, code: 'failed', message: error?.message ?? 'The Mac could not check who you are' })
    })
  )
}

export function registerPrivateLock(): void {
  // Open a private note: allowed at once when the lock is off, not a Mac, or already checked; else the Mac asks.
  ipcMain.handle('haligtree:private:open', async (_event, reason: unknown): Promise<Opened> => {
    if (process.platform !== 'darwin' || !privateLockOn() || checked) return { ok: true }
    const said = await ask(typeof reason === 'string' && reason ? reason : 'open a private note')
    if (said.ok) checked = true
    return said
  })
  // Shut again, by the three events that mean you may have walked away; and whenever the lock is turned on or off.
  const shut = (): void => void (checked = false)
  powerMonitor.on('lock-screen', shut)
  powerMonitor.on('suspend', shut)
  app.on('haligtree:private-lock' as 'ready', shut)
}
