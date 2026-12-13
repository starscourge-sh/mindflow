import { createElement, useEffect, useRef, useState } from 'react'
import { haligtree, useLive, type Settings } from '@/lib/haligtree'
import { chime, recordingBytes } from '@/lib/sound'
import { nextOf, ORDER, startOf, type Track } from '@/lib/digest-track'
import { SongButton } from './wrap-song'

/**
 * Wrapped's music: one playlist of recorded pieces (assets/score, LICENCES.txt) in a fixed order where each leads into
 * the next (lib/digest-track.ts). Where a digest starts in it comes from its span: weeks in the calm stretch, months
 * in the middle, years in the grand stretch, each issue one place on from the last. It is backdrop music: every file
 * is made to one loudness (-20 LUFS) and played 10 dB under it, about -30 LUFS, below the pages' own sounds. It fades
 * in over 2 s as the digest opens and plays on through every page turn; when a piece ends, the next comes in over 4 s
 * as the old one goes (an equal-power crossfade, so the level never dips), never a gap and never a restart. It fades
 * out over 1.5 s on close or “Finish”. Only the playing piece and the next are fetched and kept: the next one 20 s
 * before it is needed. Every reveal also tells the light behind the card to breathe (`haligtree:wrap-swell`,
 * wrap-backdrop.tsx), music on or off.
 *
 * It has its own switch (3 Dec, the owner: the app's sound control should not also control the digest's music): the
 * round music button at the card's top right (wrap-song.tsx), which is the `wrapMusic` setting, also in Settings › Sound
 * as “Music in your digest”. Hovered, it runs the piece's name as a marquee; pressed, it mutes (8 Dec, the owner: "lets
 * subtly display the current playing song ... clicking on the button mutes the music"). It is the only switch on the
 * card: the foot's speaker went. Its `data-wrap-track` names the piece playing now. On the page that asks for your one
 * goal, the music glides down a little (`dim`) to leave you room to think, and back up if you turn back (the owner,
 * 8 Dec: "i think the music should dim a bit on the final page"). The app's Sounds switch and Volume leave it alone. Under test
 * (HALIGTREE_QA_AWAY) nothing is ever made: no context, no nodes, no files fetched (`haligtreeWrapMusic` says so for a
 * probe).
 */

/** The digest's level: the files sit at -20 LUFS, so this puts the music near -30. */
const LEVEL = 10 ** (-10 / 20)
/** Fades, in seconds: in on open, out on close or “Finish”, the crossfade from one piece into the next, and how long
 * before that crossfade the next piece is fetched. */
// Long, and shaped to the ear (glide below): at 2 s in and 1.5 s out, on a straight ramp of the gain, the start and the
// end were heard as a step (the owner, 13 Dec: "the music should tapper in and out longer, somethign still feels abrupt").
const IN = 6
const OUT = 4
const CROSS = 4
const AHEAD = 20
/** The thinking page's level: 8 dB under the digest's own, reached over 3 s so it is felt, never heard as a step. */
const DIM = 10 ** (-8 / 20)
const DIM_OVER = 3
/** Equal-power curves for the crossfade: the two gains' squares always sum to one. */
const RISE = Float32Array.from({ length: 65 }, (_, i) => Math.sin(((i / 64) * Math.PI) / 2))
const FALL = RISE.slice().reverse()

const FILES = import.meta.glob('../../assets/score/*.ogg', { eager: true, import: 'default' }) as Record<string, string>
const urlOf = (track: Track): string => FILES[`../../assets/score/${track}.ogg`]
const buffers = new Map<Track, Promise<AudioBuffer>>()
const bufferOf = (context: BaseAudioContext, track: Track): Promise<AudioBuffer> => {
  let buffer = buffers.get(track)
  if (!buffer) buffers.set(track, (buffer = recordingBytes(urlOf(track)).then((bytes) => context.decodeAudioData(bytes))))
  buffer.catch(() => buffers.delete(track))
  return buffer
}

type Voice = { source: AudioBufferSourceNode; gain: GainNode }
/** `from`: where in the order this run started (null: nothing playing); `at`: the piece heard now; `run` changes
 * whenever a run is stopped, so a late fetch from an old run lays nothing down. */
type Rig = { context: AudioContext; master: GainNode; from: number | null; at: number; run: number; voices: Voice[]; timers: number[]; sleep: number }
let rig: Rig | null = null
/** Whether a context was ever made, for a probe: under test it must stay false. */
let made = false
/** Whether the music is held down for the thinking page, and where its level is bound for: the card says so for a probe. */
let dimmed = false
const level = (): number => (dimmed ? LEVEL * DIM : LEVEL)
;(window as unknown as { haligtreeWrapMusic?: () => unknown }).haligtreeWrapMusic = () => ({
  made, playing: rig?.from != null && rig.context.state === 'running', track: rig?.from != null ? ORDER[rig.at] : null, dimmed, level: level()
})

/** The one context and its master fader, made the first time music is wanted. */
function rigged(): Rig {
  made = true
  if (!rig) {
    const context = new AudioContext()
    const master = context.createGain()
    master.gain.value = 0
    master.connect(context.destination)
    rig = { context, master, from: null, at: 0, run: 0, voices: [], timers: [], sleep: 0 }
  }
  return rig
}

/** Glide a gain to `to` over `over` seconds from now, from wherever it is. */
function glide(param: AudioParam, now: number, to: number, over: number): void {
  const from = param.value
  param.cancelScheduledValues(now)
  // Even steps in loudness, not in the gain: a straight ramp of the gain jumps up out of silence and drops off at the end.
  // The way is drawn in decibels from a floor of -60 dB, eased at both ends, and lands on the exact level.
  const db = (gain: number): number => 20 * Math.log10(Math.max(gain, 0.001))
  const [a, b] = [db(from), db(to)]
  const curve = Float32Array.from({ length: 96 }, (_, i) => {
    const t = i / 95
    const eased = t * t * (3 - 2 * t)
    return i === 95 ? to : i === 0 ? from : 10 ** ((a + (b - a) * eased) / 20)
  })
  param.setValueCurveAtTime(curve, now, Math.max(0.05, over))
}

/** Run `fn` at `time` on the context's clock (now if that has passed); stopped with the run. */
function later(one: Rig, time: number, fn: () => void): void {
  one.timers.push(window.setTimeout(fn, Math.max(0, (time - one.context.currentTime) * 1000)))
}

/** The piece at `at` is the one heard now: the speaker names it, and every file but it and the next is let go. */
function heard(one: Rig, at: number): void {
  one.at = at
  for (const track of buffers.keys()) if (track !== ORDER[at] && track !== ORDER[nextOf(at)]) buffers.delete(track)
  window.dispatchEvent(new CustomEvent<Track>('haligtree:wrap-track', { detail: ORDER[at] }))
}

/**
 * The piece at `at` from `offset`, starting at `when`; `blend` brings it in on the rising curve (a crossfade). Its
 * last 4 s fall on the falling curve, and 20 s before that the next piece is fetched and laid down to rise under them.
 */
function voice(one: Rig, run: number, at: number, buffer: AudioBuffer, when: number, offset: number, blend: boolean): void {
  const { context } = one
  const source = context.createBufferSource()
  source.buffer = buffer
  const gain = context.createGain()
  if (blend) {
    gain.gain.value = 0
    gain.gain.setValueCurveAtTime(RISE, when, CROSS)
  }
  source.connect(gain).connect(one.master)
  const seamAt = when + Math.max(CROSS + 0.05, buffer.duration - offset - CROSS)
  gain.gain.setValueCurveAtTime(FALL, seamAt, CROSS)
  source.start(when, offset)
  source.stop(seamAt + CROSS + 0.05)
  const self = { source, gain }
  source.onended = () => (one.voices = one.voices.filter((v) => v !== self))
  one.voices.push(self)
  later(one, when, () => heard(one, at))
  const next = nextOf(at)
  later(one, seamAt - AHEAD, () => {
    void bufferOf(context, ORDER[next]).then((after) => {
      if (one.run === run) voice(one, run, next, after, Math.max(seamAt, context.currentTime + 0.05), 0, true)
    }, () => undefined)
  })
}

/** Every piece stopped at once and the run forgotten, so the next opening starts from its own first piece. */
function silence(one: Rig): void {
  for (const timer of one.timers) clearTimeout(timer)
  one.timers = []
  for (const { source } of one.voices) source.stop()
  one.voices = []
  one.from = null
  one.run++
}

/** Whether music is wanted now: a hush while the piece still loads keeps it from starting. */
let wanted = false

/**
 * Play the order from `from`, its first piece from `offset` seconds, fading in over `fade`; a run already playing
 * from the same place only comes back up.
 */
async function play(from: number, fade = IN, offset = 0): Promise<void> {
  wanted = true
  const one = rigged()
  clearTimeout(one.sleep)
  if (one.context.state === 'suspended') void one.context.resume()
  if (one.from !== from) {
    silence(one)
    one.from = from
    const run = one.run
    heard(one, from)
    const buffer = await bufferOf(one.context, ORDER[from]).catch(() => null)
    if (!buffer || !wanted || one.run !== run) return
    voice(one, run, from, buffer, one.context.currentTime + 0.05, Math.min(offset, buffer.duration / 2), false)
  }
  glide(one.master.gain, one.context.currentTime, level(), fade)
}

/** Faded out, then every piece stopped and the context put to sleep once silent. */
function hush(fall = OUT): void {
  wanted = false
  const one = rig
  if (!one) return
  clearTimeout(one.sleep)
  glide(one.master.gain, one.context.currentTime, 0, fall)
  one.sleep = window.setTimeout(() => {
    silence(one)
    if (one.context.state === 'running') void one.context.suspend()
  }, fall * 1000 + 100)
}

/** “Finish” on the last page: the music fades out with the card. */
export function finale(): void {
  hush(OUT)
}

let tasted = 0
/**
 * A taste of the music for Settings' switch: this month's opening piece comes in from a little way in, is held 4.5 s
 * and fades; `on` false stops a taste still playing. Never while a digest is open, never under test.
 */
export function musicSample(on = true): void {
  if (window.api.quiet || (rig?.from != null && wanted && !tasted)) return
  clearTimeout(tasted)
  tasted = 0
  if (!on) return void hush(0.5)
  const now = new Date()
  void play(startOf(`month:${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`), 0.6, 20).then(() => {
    if (!wanted) return
    tasted = window.setTimeout(() => ((tasted = 0), hush(0.8)), 4500)
  })
}


/**
 * Held down (`dim`) or let back up: a glide over DIM_OVER seconds from wherever the level is, only while music is
 * playing. A digest opened straight on the thinking page starts at the quiet level (`play` reads `level()`).
 */
function setDim(dim: boolean): void {
  if (dimmed === dim) return
  dimmed = dim
  const one = rig
  if (one && wanted && one.from != null) glide(one.master.gain, one.context.currentTime, level(), DIM_OVER)
}

/**
 * The music for a digest (`span`, "month:2026-11"), and its round button for the card's top right (wrap-song.tsx).
 * Mounted with the pages, so the music lives exactly as long as they are open; a page turn (`at`) never touches it.
 * `cue.resolve`: when this page's reveal lands, for the light's breath. `dim`: the page asking for your one goal is up,
 * so the music glides down a little, and back up when you turn away from it.
 */
export function WrapMusic({ span, at, cue, dim = false }: { span: string; at: number; cue: { resolve: number }; dim?: boolean }): React.JSX.Element {
  const settings = useLive(haligtree.settings, null as Settings | null)
  const on = settings?.wrapMusic !== false
  const allowed = !window.api.quiet && !!settings
  const from = startOf(span)
  const [playing, setPlaying] = useState<Track | null>(null)
  const cued = useRef(cue)
  cued.current = cue
  useEffect(() => {
    const now = (event: Event): void => setPlaying((event as CustomEvent<Track>).detail)
    window.addEventListener('haligtree:wrap-track', now)
    return () => window.removeEventListener('haligtree:wrap-track', now)
  }, [])
  // Before the music starts (effects run in order), so what it fades in to is already the right level.
  useEffect(() => setDim(dim), [dim])
  useEffect(() => {
    if (!allowed || !on) return void hush()
    clearTimeout(tasted)
    tasted = 0
    void play(from)
  }, [allowed, on, from])
  // Each reveal: the light behind the card breathes, whether the music is heard or not.
  useEffect(() => {
    const swell = setTimeout(() => window.dispatchEvent(new Event('haligtree:wrap-swell')), cued.current.resolve * 1000)
    return () => clearTimeout(swell)
  }, [at])
  // Closed: the music fades with the card, and the next digest starts at its own level.
  useEffect(() => () => ((dimmed = false), hush(OUT)), [])
  // The piece heard now; under test, where nothing plays, the one the digest opens on, so a probe can read it.
  const track = (allowed && on && playing) || ORDER[from]
  return createElement(SongButton, {
    track, on, disabled: !settings,
    onToggle: () => {
      chime(on ? 'off' : 'on')
      void haligtree.setSettings({ wrapMusic: !on })
    }
  })
}
