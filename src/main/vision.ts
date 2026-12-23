// Mac only: Apple's Vision (native/labels.swift). On Linux it is simply absent; no equivalent is built (the owner, 8 Dec).
import { execFile } from 'node:child_process'
import helper from '../../resources/labels?asset&asarUnpack'

/** Pictures being read for their words now, and whether one with words in it has been since the app opened. */
let reading = 0
let ready = false

/**
 * One picture asked of Apple's Vision, in a process of its own: the last line the helper says, or null when it could not
 * read the picture (asked again another time).
 *
 * Never stopped for taking long. A Mac that has not used Vision for a while, or was just updated, first makes its reader
 * ready, which is minutes of work and is thrown away if whoever asked has gone: stopped at a minute, every picture began
 * it again, nothing was read, and the Mac's processor never rested (23 Dec).
 */
export const vision = <T>(mode: 'text' | 'lines' | 'doc' | 'sight' | 'frame', path: string): Promise<T | null> => {
  const words = mode === 'text' || mode === 'lines' || mode === 'doc'
  if (words) reading++
  return new Promise((done) =>
    execFile(helper, [`--${mode}`, path], { maxBuffer: 32 * 1024 * 1024 }, (error, out) => {
      let said: T | null = null
      try {
        said = error ? null : (JSON.parse(out.trim().split('\n').pop() ?? '') as T)
      } catch {
        // Not a line of ours: not read.
      }
      if (words) {
        reading--
        const { text, lines, blocks } = (said ?? {}) as { text?: string; lines?: unknown[]; blocks?: unknown[] }
        ready ||= !!(text || lines?.length || blocks?.length)
      }
      done(said)
    }))
}

/**
 * True while the first picture with words in it is being read: a moment, or, once after a macOS update, the minutes in
 * which the Mac makes its reader ready. Everything else asked of Vision waits behind that, so what is on its way to the
 * screen (a card's engraving, engraved.ts) goes on without it.
 */
export const readerBusy = (): boolean => reading > 0 && !ready
