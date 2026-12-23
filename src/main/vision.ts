// Mac only: Apple's Vision (native/labels.swift). On Linux it is simply absent; no equivalent is built (the owner, 8 Dec).
import { execFile } from 'node:child_process'
import helper from '../../resources/labels?asset&asarUnpack'

/**
 * One picture asked of Apple's Vision, in a process of its own: the last line the helper says, or null when it could not
 * read the picture (asked again another time).
 *
 * Never stopped for taking long. A Mac that has not used Vision for a while, or was just updated, first makes its reader
 * ready, which is minutes of work and is thrown away if whoever asked has gone: stopped at a minute, every picture began
 * it again, nothing was read, and the Mac's processor never rested (23 Dec).
 */
export const vision = <T>(mode: 'text' | 'lines' | 'doc' | 'sight' | 'frame', path: string): Promise<T | null> =>
  new Promise((done) =>
    execFile(helper, [`--${mode}`, path], { maxBuffer: 32 * 1024 * 1024 }, (error, out) => {
      try {
        done(error ? null : (JSON.parse(out.trim().split('\n').pop() ?? '') as T))
      } catch {
        done(null)
      }
    }))
