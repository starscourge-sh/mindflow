/**
 * Recording a call as it starts (Settings, “When a call starts”): ask on a card, start by itself, or do nothing.
 *
 * A call is another app holding the microphone (in-meeting.ts's `mic` signal: the Mac's own "in use" flag, read, never
 * opened; Haligtree's own recorder is not counted). No paid service, no list of call apps to keep up: Teams, Zoom,
 * FaceTime, Meet in a browser and the rest all take the microphone. A voice memo or dictation takes it too, which is
 * why “Ask” is where it starts: a wrong guess costs one “Not now”.
 *
 * Pure, so the rule is read and tested apart from any window.
 */
import type { Signals } from './meeting-away'

export type CallRecord = 'ask' | 'auto' | 'off'
export const CALL_RECORD: readonly CallRecord[] = ['ask', 'auto', 'off']

/** A call is on: another app has the microphone. */
export const callOn = (signals: Signals): boolean => signals.mic

/**
 * What to do as the call signal changes. `offered`: the card up now was put up by a call (asked, or started by
 * itself), not by you. `busy`: a recording is under way or its card is up for another reason.
 *   offer  put up the card, waiting on “Start recording” (“Ask”)
 *   start  put up the card and start recording at once (“Start by itself”; the first time it still waits on the card,
 *          for the line about letting people know)
 *   end    the call that put the card up has ended: an offer not taken goes, a recording it started stops and is kept,
 *          and its page opens with what was decided, what to do and what you missed
 */
export function callTurn(was: boolean, now: boolean, mode: CallRecord, offered: boolean, busy: boolean): 'offer' | 'start' | 'end' | null {
  if (was === now) return null
  if (!now) return offered ? 'end' : null
  if (mode === 'off' || busy) return null
  return mode === 'auto' ? 'start' : 'offer'
}
