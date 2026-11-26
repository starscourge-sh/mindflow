import { createElement, useEffect, useState } from 'react'
import { haligtree, useLive, type Settings } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { Volume2, VolumeX } from '@/components/ui/icons'
import { Tip } from './ui'

/**
 * Wrapped's music: a soft pad played live with Web Audio (no files, nothing licensed), one mood a page, each page's
 * chord breathing in as the last one breathes out over about a second and a half, so the run flows as one piece.
 * It arrives quietly on the title page and builds a little, in level and brightness, as the pages go by, and comes
 * home on the last. A few oscillators a chord through one soft filter, a short echo and a dark room: light on the CPU.
 *
 * It plays only with the app's Sounds on and its volume up, and with the card's own speaker on (remembered). Under
 * test (HALIGTREE_QA_AWAY) nothing is ever made: no context, no nodes (`haligtreeWrapMusic` says so for a probe).
 * Closed, it fades out and its context is put to sleep.
 */

type Mood = 'warm' | 'calm' | 'intimate' | 'building' | 'resolving'

/** Each page's mood. The last page always comes home, whatever it is. */
const MOOD_OF: Record<string, Mood> = {
  quiet: 'warm', intro: 'warm',
  lines: 'calm', reading: 'calm', themes: 'calm', words: 'calm',
  thought: 'intimate', pictures: 'intimate', journal: 'intimate', well: 'intimate',
  days: 'building', hours: 'building', focus: 'building', sites: 'building', plan: 'building',
  figures: 'resolving'
}

/**
 * Each mood's chord, all in D (the welcome's key, lib/sound.ts PENTA), as [hz, share], low to high, and how bright
 * its filter is. Warm: D major with the ninth on top, open. Calm: G under D, a held breath. Intimate: B minor, close
 * and low. Building: A suspended, a little brighter, leaning on. Resolving: D major again, wide, from the bottom up.
 */
const MOODS: Record<Mood, { notes: [number, number][]; bright: number }> = {
  warm: { notes: [[146.83, 1], [220, 0.8], [293.66, 0.55], [369.99, 0.4], [659.25, 0.12]], bright: 1100 },
  calm: { notes: [[98, 1], [146.83, 0.75], [246.94, 0.5], [369.99, 0.32], [587.33, 0.1]], bright: 900 },
  intimate: { notes: [[123.47, 0.9], [185, 0.7], [293.66, 0.42], [329.63, 0.3]], bright: 700 },
  building: { notes: [[110, 1], [164.81, 0.75], [246.94, 0.55], [293.66, 0.42], [440, 0.22], [659.25, 0.12]], bright: 1500 },
  resolving: { notes: [[73.42, 0.8], [146.83, 1], [220, 0.7], [293.66, 0.5], [369.99, 0.36], [587.33, 0.14]], bright: 1300 }
}

/** The whole pad's level at full volume: under everything, never noticed first. */
const LEVEL = 0.05
/** How long a turn's crossfade takes to be mostly over (a time constant: about three of them to arrive). */
const BLEND = 0.5
const KEY = 'haligtree:wrap-music'

type Chord = { mood: Mood; gain: GainNode; sources: AudioScheduledSourceNode[] }
type Rig = { context: AudioContext; master: GainNode; bus: GainNode; chords: Chord[] }
let rig: Rig | null = null
/** Whether a context was ever made, for a probe: under test it must stay false. */
let made = false
;(window as unknown as { haligtreeWrapMusic?: () => unknown }).haligtreeWrapMusic = () => ({ made, playing: !!rig && rig.context.state === 'running' && rig.chords.length > 0 })

/** A dark room's tail, two and a half seconds of smoothed noise dying away. */
function roomOf(context: AudioContext): ConvolverNode {
  const length = Math.floor(context.sampleRate * 2.5)
  const impulse = context.createBuffer(2, length, context.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel)
    let last = 0
    for (let i = 0; i < length; i++) {
      last = last * 0.86 + (Math.random() * 2 - 1) * 0.14
      data[i] = last * Math.pow(1 - i / length, 2.4)
    }
  }
  const room = context.createConvolver()
  room.buffer = impulse
  return room
}

/** The context and what every chord plays into: a level, a short soft echo and the room. Made once, kept asleep when closed. */
function rigged(): Rig {
  if (rig) return rig
  made = true
  const context = new AudioContext()
  const master = context.createGain()
  master.gain.value = 0
  master.connect(context.destination)
  const bus = context.createGain()
  bus.connect(master)
  const room = roomOf(context)
  const wet = context.createGain()
  wet.gain.value = 0.4
  bus.connect(room).connect(wet).connect(master)
  // The echo: about two fifths of a second, each repeat darker and quieter, like a far wall.
  const delay = context.createDelay(1)
  delay.delayTime.value = 0.42
  const back = context.createGain()
  back.gain.value = 0.3
  const dark = context.createBiquadFilter()
  dark.type = 'lowpass'
  dark.frequency.value = 1600
  const echo = context.createGain()
  echo.gain.value = 0.18
  bus.connect(delay).connect(dark).connect(back).connect(delay)
  dark.connect(echo).connect(master)
  rig = { context, master, bus, chords: [] }
  return rig
}

/** A slow wobble on `param`: a sine far below hearing, at its own rate, so no two voices breathe together. */
function wobble(context: AudioContext, param: AudioParam, rate: number, depth: number, at: number, sources: AudioScheduledSourceNode[]): void {
  const lfo = context.createOscillator()
  lfo.frequency.value = rate
  const amount = context.createGain()
  amount.gain.value = depth
  lfo.connect(amount).connect(param)
  lfo.start(at)
  sources.push(lfo)
}

/** A mood's chord, breathing in from nothing. `lift` (0 to 1, how far into the run) brightens it a little. */
function chordOf(one: Rig, mood: Mood, lift: number): Chord {
  const { context } = one
  const now = context.currentTime
  const { notes, bright } = MOODS[mood]
  const gain = context.createGain()
  gain.gain.setValueAtTime(0, now)
  gain.gain.setTargetAtTime(1, now, BLEND)
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.value = 0.5
  filter.frequency.value = bright * (0.85 + 0.3 * lift)
  filter.connect(gain).connect(one.bus)
  const sources: AudioScheduledSourceNode[] = []
  // The filter opens and closes a little, very slowly: the chord's colour moves while its notes hold.
  wobble(context, filter.frequency, 0.035 + Math.random() * 0.03, bright * 0.22, now, sources)
  for (const [hz, share] of notes) {
    const note = context.createGain()
    note.gain.value = 0.16 * share
    note.connect(filter)
    // Each note swells and ebbs on its own slow breath.
    wobble(context, note.gain, 0.03 + Math.random() * 0.07, 0.05 * share, now, sources)
    for (const [type, cents, part] of [['sine', -6, 0.6], ['triangle', 7, 0.4]] as const) {
      const voice = context.createOscillator()
      voice.type = type
      voice.frequency.value = hz
      voice.detune.value = cents
      const level = context.createGain()
      level.gain.value = part
      voice.connect(level).connect(note)
      voice.start(now)
      sources.push(voice)
    }
  }
  return { mood, gain, sources }
}

/** A chord let go over `fall` (a time constant), its voices stopped once it is silent. */
function letGo(one: Rig, chord: Chord, fall = BLEND): void {
  const now = one.context.currentTime
  chord.gain.gain.cancelScheduledValues(now)
  chord.gain.gain.setTargetAtTime(0, now, fall)
  for (const source of chord.sources) source.stop(now + fall * 6)
  one.chords = one.chords.filter((other) => other !== chord)
}

/** Play `mood`, `lift` into the run, at `level`: the chord sounding now breathes out as the new one breathes in. */
function play(mood: Mood, lift: number, level: number): void {
  const one = rigged()
  const { context, master } = one
  if (context.state === 'suspended') void context.resume()
  const now = context.currentTime
  master.gain.cancelScheduledValues(now)
  master.gain.setTargetAtTime(LEVEL * level * (0.72 + 0.28 * lift), now, master.gain.value < 0.001 ? 1.2 : 0.8)
  const playing = one.chords.at(-1)
  if (playing?.mood === mood) return
  // Pages turned fast never pile chords up: past the one fading, an older one goes at once.
  for (const old of one.chords.slice(0, -1)) letGo(one, old, 0.05)
  if (playing) letGo(one, playing)
  one.chords.push(chordOf(one, mood, lift))
}

/** Faded out, every voice stopped, and the context put to sleep once silent. */
function hush(fall = 0.35): void {
  const one = rig
  if (!one) return
  const now = one.context.currentTime
  one.master.gain.cancelScheduledValues(now)
  one.master.gain.setTargetAtTime(0, now, fall)
  const last = one.chords.at(-1)
  for (const chord of [...one.chords]) letGo(one, chord, fall)
  const asleep = (): void => void (one.chords.length === 0 && one.context.state === 'running' && one.context.suspend())
  if (last) last.sources[0].onended = asleep
  else asleep()
}

/** The card's speaker, remembered: on unless turned off. */
const remembered = (): boolean => {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

/**
 * The music for the page showing (`page`, `at` of `of`), and its speaker for the card's foot. Mounted with the foot,
 * so the music lives exactly as long as the pages are open.
 */
export function WrapMusic({ page, at, of }: { page: string; at: number; of: number }): React.JSX.Element {
  const settings = useLive(haligtree.settings, null as Settings | null)
  const [on, setOn] = useState(remembered)
  const allowed = !window.api.quiet && !!settings && settings.sounds !== false && (settings.volume ?? 1) > 0
  const level = settings?.volume ?? 1
  const mood: Mood = at === of - 1 && of > 1 ? 'resolving' : (MOOD_OF[page] ?? 'calm')
  const lift = of > 1 ? at / (of - 1) : 0
  useEffect(() => {
    if (allowed && on) play(mood, lift, level)
    else hush()
  }, [allowed, on, mood, lift, level])
  // Closed: the music fades with the card.
  useEffect(() => () => hush(0.3), [])
  const shut = !allowed && !window.api.quiet
  const label = shut ? 'Sounds are off in Settings' : on ? 'Music off' : 'Music on'
  const button = createElement('button', {
    type: 'button', 'data-wrap-music': on && allowed ? 'on' : 'off', 'aria-pressed': on && allowed, 'aria-label': label, disabled: shut,
    onClick: () => {
      const next = !on
      setOn(next)
      chime(next ? 'on' : 'off')
      try {
        localStorage.setItem(KEY, next ? 'on' : 'off')
      } catch {
        // Not remembered: it still turns.
      }
    },
    className: 'grid size-8 shrink-0 cursor-pointer place-items-center rounded-full transition-colors hover:text-foreground active:scale-[0.97] disabled:cursor-default disabled:opacity-25'
  }, createElement(on && allowed ? Volume2 : VolumeX, { className: 'size-4', strokeWidth: 1.8 }))
  return createElement(Tip, { label, side: 'bottom', children: button })
}
