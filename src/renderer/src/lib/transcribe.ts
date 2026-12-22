import type { Editor } from "@tiptap/core"
import type { Node as ProseMirrorNode } from "@tiptap/pm/model"

import { refuse, toast } from "@/components/haligtree/ui"
import { haligtree } from "@/lib/haligtree"
import { chime } from "@/lib/sound"
import { tidySpeech } from "@/lib/fillers"
import { num } from '../../../main/dates'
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
/** One paragraph of a transcript, as it was written under the recording, and when in the recording it starts. */
export type Spoken = { at: number; text: string }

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

/** Put a recording's words under it, in place of the ones it had, and keep their times on it. */
const writeWords = (editor: Editor, src: string, spoken: Spoken[], lines?: ProseMirrorNode[]): void => {
  const now = wordsAfter(editor, src)
  if (!now || editor.isDestroyed) return
  const { schema } = editor.state
  const nodes = lines ?? spoken.map((one) => schema.nodes.paragraph.create(null, schema.text(one.text)))
  const tr = editor.state.tr.replaceWith(now.from, now.to, nodes).setNodeMarkup(now.pos, undefined, { ...now.node.attrs, transcript: spoken })
  editor.view.dispatch(tr.scrollIntoView())
}

/** Turn the recording into words, written under it; words it had already are replaced in place, with Undo. */
export async function transcribe(editor: Editor, src: string): Promise<void> {
  if (busy.has(src) || !editor.isEditable) return
  busy.add(src)
  tell()
  try {
    // Under test a probe says what was heard (`window.haligtreeHeard`, sentences with their times): no recording is
    // read, no helper is started and no sound device is opened.
    const heardInTest = window.api.testRun ? (window as { haligtreeHeard?: Segment[] }).haligtreeHeard : undefined
    let wav: Uint8Array | undefined
    try {
      wav = heardInTest ? undefined : ((await wavOf(src)) ?? undefined)
    } catch {
      return refuse("This recording could not be read for words")
    }
    if (halted.has(src)) return toast("Stopped", undefined, "info")
    const result = heardInTest ? { segments: heardInTest, text: "" } : await window.api.haligtree<Transcript>("transcribe", src, wav)
    if ("stopped" in result || halted.has(src)) return toast("Stopped", undefined, "info")
    // Off the internet, a Mac that cannot make out words on its own (or has not yet fetched the language's words,
    // once) fails with Apple's own message: said plainly instead.
    if ("error" in result) return refuse((result.error.code === "failed" || result.error.code === "unavailable") && !navigator.onLine ? OFFLINE : result.error.message)
    if (editor.isDestroyed) return
    const had = wordsAfter(editor, src)
    if (!had) return
    if (!result.segments.length) return refuse("No words were heard in this recording", "info")
    // Ums, uhs and doubled words always out, by rules; the words as said kept for Undo (the owner, 16 Dec: "this should be default,
    // does not need setting").
    const said = paragraphsOf(result.segments)
    const spoken = paragraphsOf(result.segments, tidySpeech)
    const tidied = spoken.map((one) => one.text).join("\n") !== said.map((one) => one.text).join("\n")
    const was = { spoken: spokenOf(had.node), lines: had.lines }
    writeWords(editor, src, spoken)
    chime("saved")
    const heard = spoken.length === 1 ? "A paragraph" : `${num(spoken.length)} paragraphs`
    // Not all of it: said, with where the words stop, never passed off as the whole.
    if ("cut" in result && result.cut) return toast(`Only part of it: the words stop at ${clock(result.segments[result.segments.length - 1].end)}. ${result.cut}`, () => writeWords(editor, src, was.spoken, was.lines), "error")
    // Undo here puts back the words exactly as said, wherever the note has moved since.
    if (!had.lines.length) return toast(tidied ? `${heard} of words under the recording, without the ums and repeats. Undo keeps them as said` : `${heard} of words, under the recording`, tidied ? () => writeWords(editor, src, said) : undefined, "success")
    // Transcribed again: the words it had are put back by Undo, wherever the note has moved since.
    toast(`${heard} of words, in place of the recording's old ones`, () => writeWords(editor, src, was.spoken, was.lines), "success")
  } catch {
    refuse("The words could not be made out. Try again")
  } finally {
    busy.delete(src)
    reached.delete(src)
    halted.delete(src)
    tell()
  }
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
export const wantsWords = async (): Promise<boolean> => (await haligtree.settings()).transcribeAsYouRecord === true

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
