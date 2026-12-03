import { createElement, useEffect, useRef } from 'react'
import { haligtree, useLive, type Settings } from '@/lib/haligtree'
import { chime, recordingBytes } from '@/lib/sound'
import { trackOf, type Track } from '@/lib/digest-track'
import { Volume2, VolumeX } from '@/components/ui/icons'
import { Tip } from './ui'

/**
 * Wrapped's music: one recorded piece per digest (assets/score, LICENCES.txt), chosen from the digest's span
 * (lib/digest-track.ts) so the next digest along plays another. It is backdrop music: every file is made to one
 * loudness (-20 LUFS) and played 10 dB under it, about -30 LUFS, below the pages' own sounds. It fades in over 2 s as
 * the digest opens, plays on through every page turn, runs into its own start with a 3 s crossfade if the digest
 * outlasts it, and fades out over 1.5 s on close or “Finish”. Only the chosen piece is fetched, the first time it is
 * wanted. Every reveal also tells the light behind the card to breathe (`haligtree:wrap-swell`, wrap-backdrop.tsx),
 * music on or off.
 *
 * It has its own switch (3 Dec, the owner: the app's sound control should not also control the digest's music): the
 * card's speaker, which is the `wrapMusic` setting, also in Settings › Sound as “Music in your digest”. The app's
 * Sounds switch and Volume leave it alone. Under test (HALIGTREE_QA_AWAY) nothing is ever made: no context, no nodes,
 * no files fetched (`haligtreeWrapMusic` says so for a probe).
 */

/** The digest's level: the files sit at -20 LUFS, so this puts the music near -30. */
const LEVEL = 10 ** (-10 / 20)
/** Fades, in seconds: in on open, out on close or “Finish”, and the crossfade where a piece runs into its start. */
const IN = 2
const OUT = 1.5
const SEAM = 3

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
type Rig = { context: AudioContext; master: GainNode; track: Track | null; voices: Voice[]; seam: number; sleep: number }
let rig: Rig | null = null
/** Whether a context was ever made, for a probe: under test it must stay false. */
let made = false
;(window as unknown as { haligtreeWrapMusic?: () => unknown }).haligtreeWrapMusic = () => ({ made, playing: !!rig?.track && rig.context.state === 'running', track: rig?.track ?? null })

/** The one context and its master fader, made the first time music is wanted. */
function rigged(): Rig {
  made = true
  if (!rig) {
    const context = new AudioContext()
    const master = context.createGain()
    master.gain.value = 0
    master.connect(context.destination)
    rig = { context, master, track: null, voices: [], seam: 0, sleep: 0 }
  }
  return rig
}

/** Glide a gain to `to` over `over` seconds from now, from wherever it is. */
function glide(param: AudioParam, now: number, to: number, over: number): void {
  param.cancelScheduledValues(now)
  param.setValueAtTime(param.value, now)
  param.linearRampToValueAtTime(to, now + over)
}

/**
 * One pass of the piece from `offset`, starting at `when`; `blend` fades it in (the seam). Just before it ends the
 * next pass is laid down to start under its tail, so the piece runs into its own start.
 */
function voice(one: Rig, buffer: AudioBuffer, when: number, offset: number, blend: boolean): void {
  const { context } = one
  const source = context.createBufferSource()
  source.buffer = buffer
  const gain = context.createGain()
  gain.gain.setValueAtTime(blend ? 0 : 1, when)
  if (blend) gain.gain.linearRampToValueAtTime(1, when + SEAM)
  source.connect(gain).connect(one.master)
  const length = buffer.duration - offset
  const seamAt = when + Math.max(SEAM, length - SEAM)
  gain.gain.setValueAtTime(1, seamAt)
  gain.gain.linearRampToValueAtTime(0, seamAt + SEAM)
  source.start(when, offset)
  source.stop(seamAt + SEAM + 0.05)
  const self = { source, gain }
  source.onended = () => (one.voices = one.voices.filter((v) => v !== self))
  one.voices.push(self)
  clearTimeout(one.seam)
  one.seam = window.setTimeout(() => one.track && voice(one, buffer, seamAt, 0, true), Math.max(0, (seamAt - context.currentTime - 1) * 1000))
}

/** Every pass stopped at once and the piece forgotten, so the next opening starts from its beginning. */
function silence(one: Rig): void {
  clearTimeout(one.seam)
  for (const { source } of one.voices) source.stop()
  one.voices = []
  one.track = null
}

/** Whether music is wanted now: a hush while the piece still loads keeps it from starting. */
let wanted = false

/** Play `track` from `offset` seconds, fading in over `fade`; the same piece already playing only comes back up. */
async function play(track: Track, fade = IN, offset = 0): Promise<void> {
  wanted = true
  const one = rigged()
  clearTimeout(one.sleep)
  if (one.context.state === 'suspended') void one.context.resume()
  if (one.track !== track) {
    silence(one)
    one.track = track
    const buffer = await bufferOf(one.context, track).catch(() => null)
    if (!buffer || !wanted || one.track !== track) return
    voice(one, buffer, one.context.currentTime + 0.05, Math.min(offset, buffer.duration / 2), false)
  }
  glide(one.master.gain, one.context.currentTime, LEVEL, fade)
}

/** Faded out, then every pass stopped and the context put to sleep once silent. */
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
 * A taste of the music for Settings' switch: this month's piece comes in from a little way in, is held 4.5 s and
 * fades; `on` false stops a taste still playing. Never while a digest is open, never under test.
 */
export function musicSample(on = true): void {
  if (window.api.quiet || (rig?.track && wanted && !tasted)) return
  clearTimeout(tasted)
  tasted = 0
  if (!on) return void hush(0.5)
  const now = new Date()
  const track = trackOf(`month:${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)
  void play(track, 0.6, 20).then(() => {
    if (!wanted) return
    tasted = window.setTimeout(() => ((tasted = 0), hush(0.8)), 4500)
  })
}

/**
 * The music for a digest (`span`, "month:2026-11"), and its speaker for the card's foot. Mounted with the foot, so
 * the music lives exactly as long as the pages are open; a page turn (`at`) never touches it. `cue.resolve`: when
 * this page's reveal lands, for the light's breath.
 */
export function WrapMusic({ span, at, cue }: { span: string; at: number; cue: { resolve: number } }): React.JSX.Element {
  const settings = useLive(haligtree.settings, null as Settings | null)
  const on = settings?.wrapMusic !== false
  const allowed = !window.api.quiet && !!settings
  const track = trackOf(span)
  const cued = useRef(cue)
  cued.current = cue
  useEffect(() => {
    if (!allowed || !on) return void hush()
    clearTimeout(tasted)
    tasted = 0
    void play(track)
  }, [allowed, on, track])
  // Each reveal: the light behind the card breathes, whether the music is heard or not.
  useEffect(() => {
    const swell = setTimeout(() => window.dispatchEvent(new Event('haligtree:wrap-swell')), cued.current.resolve * 1000)
    return () => clearTimeout(swell)
  }, [at])
  // Closed: the music fades with the card.
  useEffect(() => () => hush(OUT), [])
  const label = on ? 'Music off' : 'Music on'
  // Shown as the setting says even under test, where nothing plays, so a probe can read the switch and the piece.
  const button = createElement('button', {
    type: 'button', 'data-wrap-music': on ? 'on' : 'off', 'data-wrap-track': track, 'aria-pressed': on, 'aria-label': label, disabled: !settings,
    onClick: () => {
      chime(on ? 'off' : 'on')
      void haligtree.setSettings({ wrapMusic: !on })
    },
    className: 'grid size-8 shrink-0 cursor-pointer place-items-center rounded-full transition-colors hover:text-foreground active:scale-[0.97] disabled:cursor-default disabled:opacity-25'
  }, createElement(on ? Volume2 : VolumeX, { className: 'size-4', strokeWidth: 1.8 }))
  return createElement(Tip, { label, side: 'bottom', children: button })
}
