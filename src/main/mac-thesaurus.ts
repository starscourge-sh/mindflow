import { execFile } from 'child_process'
import helper from '../../resources/thesaurus?asset&asarUnpack'

/**
 * The Mac's own Thesaurus, the one Dictionary and Look Up carry (native/thesaurus.swift): offline, at once. Mac only:
 * Dictionary Services is Apple's, so on another system a word shows no "Like:" line and nothing else changes.
 * Its line is read into words by readThesaurus (mac-dictionary.ts).
 */

/** The Thesaurus's whole entry for a word, '' when it has none or this is not a Mac, null when it did not answer in time. */
export const macThesaurus = (word: string): Promise<string | null> =>
  process.platform !== 'darwin'
    ? Promise.resolve('')
    : new Promise((done) => execFile(helper, [word], { timeout: 2000 }, (error, out) => done(error ? null : out.trim())))
