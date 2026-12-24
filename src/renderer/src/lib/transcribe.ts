import type { Editor } from "@tiptap/core"
import type { Node as ProseMirrorNode } from "@tiptap/pm/model"

import { news, refuse, toast } from "@/components/haligtree/ui"
import { haligtree } from "@/lib/haligtree"
import { chime } from "@/lib/sound"
import { tidySpeech } from "@/lib/fillers"
import type { Spoken } from "../../../main/sound-words"
import { num } from '../../../main/dates'
import { editorsWith, nameHere, nameRecording, unnamedSound } from "@/lib/sound-names"
import { quoted } from "../../../main/clip"
import { AUDIO_END } from '../../../main/media-words'

/**
 * A voice note into words (main/transcribe.ts, on this Mac). The words land under the recording as plain paragraphs,
 * a new one where the speaker paused, with no times in them (the owner, 3 Dec: "it dumps the text in there with
 * timestaps and speaker ids - this is not polished or clean"). Each paragraph's time is kept on the recording itself
 * (its `transcript`), so “Show with times” in the note's menu can show them, and a time still plays it from there.
 * Plain paragraphs, so search finds them, they quote, Look Up reads them and they can become cards like any others.
 */
type Segment = { text: string; start: number; end: number }
type Transcript = { segments: Segment[]; text: string; /** Why the words stop before the recording does. */ cut?: string } | { error: { code: string; message: string } } | { stopped: true }
export type { Spoken }

/** A pause this long between sentences, in seconds, starts a new paragraph. */
const PARAGRAPH_PAUSE = 2
/** A paragraph this many words long ends at its next sentence, pause or not. */
const PARAGRAPH_WORDS = 110

/** The sentences heard, as paragraphs: a new one at each long pause, or once one has run long. */
export function paragraphsOf(segments: Segment[], tidy: (text: string) => string = (text) => text): Spoken[] {
  const out: Spoken[] = []
  let words = 0
  segments.forEach((one, i) => {
    const text = tidy(one.text).trim()
    if (!text) return
    const before = segments[i - 1]
    const last = out[out.length - 1]
    if (last && before && one.start - before.end < PARAGRAPH_PAUSE && words < PARAGRAPH_WORDS) {
      last.text += ` ${text}`
      words += text.split(/\s+/).length
    } else {
      out.push({ at: one.start, text })
      words = text.split(/\s+/).length
    }
  })
  return out
}

/** A recording's paragraphs as kept on it (empty for one never turned into words, or one written the old timed way). */
export const spokenOf = (node: ProseMirrorNode | null | undefined): Spoken[] => {
  const kept = node?.attrs.transcript
  return Array.isArray(kept) ? kept.filter((one): one is Spoken => !!one && typeof one.text === "string" && typeof one.at === "number") : []
}

/** What a failed transcription says with no internet. */
export const OFFLINE = "This Mac needs the internet to make out these words. Connect, then press “Transcribe” again"

/** Recordings being turned into words now, by their stored address: their block shows the Orb. */
const busy = new Set<string>()
/** How far into each recording its words have reached, in seconds, from the helper's own parts as they come. */
const reached = new Map<string, number>()
const listeners = new Set<() => void>()
const tell = (): void => listeners.forEach((one) => one())
window.addEventListener("haligtree:transcribe-heard", (event) => {
  const { src, seconds } = (event as CustomEvent<{ src: string; seconds: number }>).detail
  if (!busy.has(src) || seconds <= (reached.get(src) ?? 0)) return
  reached.set(src, seconds)
  tell()
})

export const isTranscribing = (src: string): boolean => busy.has(src)
/** How far the words have reached (0 until the first part is made out). */
export const heardOf = (src: string): number => reached.get(src) ?? 0
/** "Stop": the helper ends, nothing is written, and it says "Stopped". */
export const stopTranscribing = (src: string): void => {
  if (!busy.has(src)) return
  halted.add(src)
  void window.api.haligtree("transcribe-stop", src)
}
/** Stopped while its copy was still being made, before the helper was asked: it is never asked. */
const halted = new Set<string>()
export const onTranscribing = (listener: () => void): (() => void) => (listeners.add(listener), () => void listeners.delete(listener))

export const isAudio = (node: ProseMirrorNode | null | undefined): boolean =>
  node?.type.name === "attachment" && AUDIO_END.test(String(node.attrs.name || node.attrs.src || ""))

/** "75" as "1:15", the way a time is written in a line. */
export const clock = (seconds: number): string => {
  const whole = Math.floor(seconds)
  const [h, m, s] = [Math.floor(whole / 3600), Math.floor((whole % 3600) / 60), whole % 60]
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`
}

/**
 * A recording the Mac cannot read well as a WAV it can: Chromium decodes it, at 16 kHz, one channel. Chromium's
 * own recordings are those: a .weba, and a voice note, which is Opus in an MP4 with no length written (AVFoundation
 * opens it as 886,063 seconds long and Apple's speech recognition never finishes it). Null for any other file.
 */
async function wavOf(src: string): Promise<Uint8Array | null> {
  const bytes = await (await fetch(src)).arrayBuffer()
  const head = new TextDecoder("latin1").decode(new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 65536)))
  if (!/\.weba$/i.test(src) && !head.includes("Opus")) return null
  const decoded = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(bytes)
  const rate = 16000
  const length = Math.ceil(decoded.duration * rate)
  const render = new OfflineAudioContext(1, Math.max(1, length), rate)
  const source = render.createBufferSource()
  source.buffer = decoded
  source.connect(render.destination)
  source.start()
  const samples = (await render.startRendering()).getChannelData(0)
  const out = new DataView(new ArrayBuffer(44 + samples.length * 2))
  const text = (at: number, words: string): void => [...words].forEach((one, i) => out.setUint8(at + i, one.charCodeAt(0)))
  text(0, "RIFF"), out.setUint32(4, 36 + samples.length * 2, true), text(8, "WAVE"), text(12, "fmt ")
  out.setUint32(16, 16, true), out.setUint16(20, 1, true), out.setUint16(22, 1, true), out.setUint32(24, rate, true)
  out.setUint32(28, rate * 2, true), out.setUint16(32, 2, true), out.setUint16(34, 16, true), text(36, "data"), out.setUint32(40, samples.length * 2, true)
  samples.forEach((one, i) => out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, one)) * 0x7fff, true))
  return new Uint8Array(out.buffer)
}

/** Where the recording is in the note now (the note may have changed while it was listened to). */
const placeOf = (editor: Editor, src: string): { pos: number; node: ProseMirrorNode } | null => {
  let found: { pos: number; node: ProseMirrorNode } | null = null
  editor.state.doc.descendants((node, pos) => {
    if (found) return false
    if (isAudio(node) && node.attrs.src === src) found = { pos, node }
    return !found
  })
  return found
}

/** A line led by a time, "[0:03] ...": a transcript's line, as one was written before 5 Dec. */
const TIMED = /^\[(?:\d{1,2}:)?\d{1,2}:[0-5]\d\]/

/**
 * The recording's own words: the paragraphs straight after it, as many as it kept (line-cards.ts reads them the same
 * way to set them apart), or, for one written before 5 Dec, the run of timed lines after it. Empty where it has none.
 */
const wordsAfter = (editor: Editor, src: string): { from: number; to: number; lines: ProseMirrorNode[]; pos: number; node: ProseMirrorNode } | null => {
  const place = placeOf(editor, src)
  if (!place) return null
  const { doc } = editor.state
  const from = place.pos + place.node.nodeSize
  const lines: ProseMirrorNode[] = []
  let to = from
  const kept = spokenOf(place.node).length
  const counts = (next: ProseMirrorNode): boolean => next.type.name === "paragraph" && (kept ? lines.length < kept && !!next.textContent.trim() : TIMED.test(next.textContent))
  for (let next = doc.resolve(to).nodeAfter; next && counts(next); next = doc.resolve(to).nodeAfter) {
    lines.push(next)
    to += next.nodeSize
  }
  return { from, to, lines, ...place }
}

/** Put a recording's words under it, in place of the ones it had, and keep their times on it. `show`: the page scrolls to what was asked for. */
const writeWords = (editor: Editor, src: string, spoken: Spoken[], lines?: ProseMirrorNode[], show = true): void => {
  const now = wordsAfter(editor, src)
  if (!now || editor.isDestroyed) return
  const { schema } = editor.state
  const nodes = lines ?? spoken.map((one) => schema.nodes.paragraph.create(null, schema.text(one.text)))
  const tr = editor.state.tr.replaceWith(now.from, now.to, nodes).setNodeMarkup(now.pos, undefined, { ...now.node.attrs, transcript: spoken })
  editor.view.dispatch(show ? tr.scrollIntoView() : tr)
}

/** The recording's `transcribe`: its words are asked for and not in yet. Kept with the note until they are, never an Undo step. */
const asking = (editor: Editor, src: string, on: boolean): void => {
  const place = placeOf(editor, src)
  if (place && !!place.node.attrs.transcribe !== on) editor.view.dispatch(editor.state.tr.setNodeAttribute(place.pos, "transcribe", on).setMeta("addToHistory", false))
}

/** Why a recording has no words, when it was tried by itself: said on its own quiet line, never in a notice nobody asked for. */
const whyNot = new Map<string, { short: string; long: string }>()
export const whyNoWords = (src: string): { short: string; long: string } | undefined => whyNot.get(src)
const SHORT: Record<string, string> = {
  "not-asked": "macOS needs your OK first",
  denied: "Speech recognition is off",
  unavailable: "This Mac cannot do this one",
  offline: "This Mac cannot do this one",
  silent: "No words were heard",
}

/** What came of it: words in, none to write, stopped, or why not. */
type Outcome = { said: string; paragraphs: number; tidied: boolean; cut?: string } | "none" | "stopped" | "elsewhere" | { code: string; message: string }

/**
 * Make out a recording's words and put them where it is used: in a note open here through its editor (`editor`, else
 * whichever holds it by then), else into the stored note by main (main/sounds.ts). Its note may be long closed by the
 * time they come (quick capture's box empties at once), so the words never hang on the editor that asked. `bare`: under
 * every use with no words, asked for or not (Files).
 */
async function make(editor: Editor | null, src: string, pressed: boolean, bare = false): Promise<Outcome> {
  busy.add(src)
  whyNot.delete(src)
  tell()
  // Kept on the recording until the words are in, so a note closed, or the app quit, before then still gets them.
  if (editor) asking(editor, src, true)
  /** Nothing to wait for any more, wherever it is. */
  const over = (): void => {
    const here = editorsWith(src, editor)
    here.forEach((one) => asking(one, src, false))
    if (!here.length) void window.api.haligtree("sounds:words", src, null)
  }
  const failed = (code: string, message: string): Outcome => {
    over()
    if (!pressed) whyNot.set(src, { short: SHORT[code] ?? "The words did not come", long: message })
    return { code, message }
  }
  try {
    // Under test a probe says what was heard (`window.haligtreeSaid`, sentences with their times, or a promise of them), else it is a Mac that
    // was never asked: no recording is read, no helper is started and no sound device is opened.
    const heardInTest = window.api.testRun ? ((await (window as { haligtreeSaid?: Segment[] | Promise<Segment[]> }).haligtreeSaid) ?? null) : undefined
    let wav: Uint8Array | undefined
    try {
      wav = heardInTest === undefined ? ((await wavOf(src)) ?? undefined) : undefined
    } catch {
      return failed("unread", "This recording could not be read for words")
    }
    if (halted.has(src)) return (over(), "stopped")
    const result = heardInTest ? { segments: heardInTest, text: "" }
      : heardInTest === null ? { error: { code: "not-asked", message: "macOS asks once before Haligtree may turn speech into words" } }
      : await window.api.haligtree<Transcript | { elsewhere: true }>("transcribe", src, wav, pressed)
    // Asked for in another window since (its note opened there): that one writes them.
    if ("elsewhere" in result) return "elsewhere"
    if ("stopped" in result || halted.has(src)) return (over(), "stopped")
    // Off the internet, a Mac that cannot make out words on its own (or has not yet fetched the language's words,
    // once) fails with Apple's own message: said plainly instead.
    if ("error" in result) return failed(result.error.code, (result.error.code === "failed" || result.error.code === "unavailable") && !navigator.onLine ? OFFLINE : result.error.message)
    if (!result.segments.length) return (failed("silent", "No words were heard in this recording"), "none")
    // Ums, uhs and doubled words always out, by rules; the words as said kept for Undo (the owner, 16 Dec: "this should be default,
    // does not need setting").
    const said = paragraphsOf(result.segments)
    const spoken = paragraphsOf(result.segments, tidySpeech)
    const words = (all: Spoken[]): string => all.map((one) => one.text).join("\n")
    const out = { said: words(spoken), paragraphs: spoken.length, tidied: words(spoken) !== words(said), cut: "cut" in result && result.cut ? `Only part of it: the words stop at ${clock(result.segments[result.segments.length - 1].end)}. ${result.cut}` : undefined }
    const own = editorsWith(src, editor).find((one) => (bare ? !hasWords(one, src) : true) && placeOf(one, src))
    if (!own) {
      // Answered once they are in the book: with quick capture's box just emptied, its note lands a moment later.
      const landed = window.api.haligtree("sounds:words", src, spoken, bare)
      if (bare) await landed
      return out
    }
    const had = wordsAfter(own, src)!
    const was = { spoken: spokenOf(had.node), lines: had.lines }
    asking(own, src, false)
    writeWords(own, src, spoken, undefined, pressed)
    if (pressed) tellWords(out, had.lines.length ? () => writeWords(own, src, was.spoken, was.lines) : out.tidied ? () => writeWords(own, src, said) : undefined, !!had.lines.length, out.cut && (() => writeWords(own, src, was.spoken, was.lines)))
    return out
  } catch {
    return failed("failed", "The words could not be made out. Try again")
  } finally {
    busy.delete(src)
    reached.delete(src)
    halted.delete(src)
    tell()
  }
}

/** The notice for words someone pressed for, with the way back. */
const tellWords = ({ paragraphs, tidied, cut }: { paragraphs: number; tidied: boolean; cut?: string }, undo: (() => void) | undefined, again: boolean, uncut?: "" | (() => void)): void => {
  chime("saved")
  // Not all of it: said, with where the words stop, never passed off as the whole.
  if (cut) return toast(cut, uncut || undefined, "error")
  const heard = paragraphs === 1 ? "A paragraph" : `${num(paragraphs)} paragraphs`
  // Transcribed again: the words it had are put back by Undo; the first time, Undo puts back the words exactly as said.
  toast(again ? `${heard} of words, in place of the recording's old ones` : tidied ? `${heard} of words under the recording, without the ums and repeats. Undo keeps them as said` : `${heard} of words, under the recording`, undo, "success")
}

/**
 * Its name, from what was said (main/long-names.ts `nameVoice`): only for one still under the name it was recorded with,
 * and only with Apple Intelligence on. In a note open here it is one step of that note's; else main names it, and says
 * so in the main window unless `quiet`. Gives back the way back, for a run of many with one notice.
 */
async function nameBySaid(src: string, words: string, quiet = false): Promise<(() => Promise<unknown>) | null> {
  const here = nameHere(src)
  if (here !== null && !unnamedSound(here)) return null
  const named = await window.api.haligtree<{ to: string; was: string } | null>("names:voice", src, words, here !== null ? "ask" : quiet ? "quiet" : "tell")
  if (!named) return null
  if (here === null) return () => nameRecording(src, named.was || "Voice note")
  const now = nameHere(src)
  // Its note was closed while the model read it: named in the book instead.
  if (now === null) return nameBySaid(src, words, quiet)
  // Renamed by hand meanwhile: that name stays.
  if (!unnamedSound(now)) return null
  const undo = await nameRecording(src, named.to)
  if (undo && !quiet) news(`Named ${quoted(named.to, 60)} by what was said`, () => void undo().then(() => chime("undo")))
  return undo
}

/** The recording's words written under it, then its name. `pressed`: someone asked for them; else they come by themselves, quietly. */
export async function transcribe(editor: Editor, src: string, pressed = true): Promise<void> {
  if (busy.has(src) || !editor.isEditable) return
  const made = await make(editor, src, pressed)
  if (made === "stopped") return toast("Stopped", undefined, "info")
  if (made === "elsewhere") return
  if (made === "none") return pressed ? refuse("No words were heard in this recording", "info") : undefined
  if ("code" in made) return pressed ? refuse(made.message) : undefined
  // Not all of it, though nobody pressed: still said.
  if (!pressed && made.cut) news(made.cut, undefined, "error")
  await nameBySaid(src, made.said).catch(() => null)
}

/** Files' “Transcribe 12 recordings”: how far it is, kept here so it goes on while you are elsewhere. */
export type Batch = { at: number; of: number; src: string }
let batch: Batch | null = null
let ended = false
export const batchNow = (): Batch | null => batch
export const stopBatch = (): void => {
  if (!batch) return
  ended = true
  stopTranscribing(batch.src)
}
/** What stops the whole run, not one recording: said once. */
const STOPS = new Set(["not-asked", "denied", "unstarted"])

/** Every one of these recordings its words, one at a time, then one notice for the lot, whose Undo takes back the names. */
export async function transcribeAll(srcs: string[]): Promise<void> {
  if (batch || !srcs.length) return
  ended = false
  let worded = 0
  let silent = 0
  let failed: string | null = null
  const names: (() => Promise<unknown>)[] = []
  for (const [i, src] of srcs.entries()) {
    batch = { at: i + 1, of: srcs.length, src }
    tell()
    if (busy.has(src)) continue
    const made = await make(null, src, true, true)
    if (typeof made === "object" && "code" in made) {
      failed = made.message
      if (STOPS.has(made.code)) break
    } else if (typeof made === "object") {
      worded++
      const undo = await nameBySaid(src, made.said, true).catch(() => null)
      if (undo) names.push(undo)
    } else if (made === "none") silent++
    if (ended) break
  }
  batch = null
  tell()
  if (!worded && failed) return refuse(failed)
  chime("saved")
  const parts = [
    ended ? !worded ? "Stopped" : `Stopped. ${num(worded)} of ${num(srcs.length)} recordings have their words` : worded ? `${worded === 1 ? "The recording has its words" : `${num(worded)} recordings have their words`}` : "",
    names.length ? `${num(names.length)} named by what was said` : "",
    silent ? `no words were heard in ${num(silent)}` : "",
    failed ? `one could not be read: ${failed}` : "",
  ].filter(Boolean)
  const text = parts.join(", ")
  toast(text.charAt(0).toUpperCase() + text.slice(1), names.length ? () => void Promise.all(names.map((undo) => undo())).then(() => chime("undo")) : undefined, worded ? "success" : "info")
}

/** The recording has its words under it already. */
export const hasWords = (editor: Editor, src: string): boolean => {
  return !!wordsAfter(editor, src)?.lines.length
}

/** Recordings on show with no words yet: what ⌘K's "Transcribe the voice notes" turns into words. */
export const recordingsWithoutWords = (): number => document.querySelectorAll(".tiptap-attachment.is-audio:not([data-words])").length

/** ⌘K's "Transcribe the voice notes": every recording on show without its words. */
export const transcribePage = (): void => void window.dispatchEvent(new Event("haligtree:transcribe-page"))

/** A recording just kept is turned into words as soon as its block is on the page, when Settings says so. */
export const wantsWords = async (): Promise<boolean> => (await haligtree.settings()).transcribeAsYouRecord !== false

/** The recordings in a note whose words are under them (or one of them, by its address), with “Show with times” on or off. */
const withWords = (editor: Editor, src?: string): { pos: number; on: boolean }[] => {
  const found: { pos: number; on: boolean }[] = []
  editor.state.doc.descendants((node, pos) => {
    if (isAudio(node) && spokenOf(node).length && (!src || node.attrs.src === src)) found.push({ pos, on: !!node.attrs.times })
    return !node.isAtom
  })
  return found
}

/** Whether the note has recordings with their words under them, and whether all of them show their times. */
export const timesShown = (editor: Editor | null): { on: boolean } | null => {
  const found = editor && !editor.isDestroyed ? withWords(editor) : []
  return found.length ? { on: found.every((one) => one.on) } : null
}

/**
 * “Show with times”: each paragraph of a recording's words led by when it was said, which plays it from there
 * (extensions/line-cards.ts draws them). For every recording in the note, or one. Kept with the note, never an Undo step.
 */
export function showTimes(editor: Editor, on: boolean, src?: string): void {
  const found = withWords(editor, src)
  if (!found.length) return
  const tr = editor.state.tr
  found.forEach(({ pos }) => tr.setNodeAttribute(pos, "times", on))
  editor.view.dispatch(tr.setMeta("addToHistory", false))
  chime(on ? "slide" : "fold")
}
