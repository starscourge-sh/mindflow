import { createElement, useEffect, useRef, useState } from 'react'
import { haligtree, useLive, type Settings } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { Volume2, VolumeX } from '@/components/ui/icons'
import { Tip } from './ui'

/**
 * Wrapped's music, made live with Web Audio (no files, nothing licensed), in the manner of an explainer's score: an
 * inquisitive plucked figure (a kalimba's tine, a muted marimba bar, a pizzicato bass) over a soft ticking pulse, that
 * asks a question while a page builds and answers it as the page's hero lands, a warm low pad holding underneath.
 *
 * - The opening has the fullest build: the bass, then four plucks rising over a quickening tick as the card lands and
 *   the month types in, resolving on the stamp (wrap-story.tsx's timing table, OPEN.stamp) with a strummed chord, the
 *   pad swelling in under it and an echo of the answer after.
 * - Each turn carries a smaller question: two or three plucks rising just after the page's chime, a few ticks, and the
 *   answer as the page lands (TURN.resolve), the pad moving to the new page's mood under it. The last page comes home.
 * - At rest, now and then (seven to thirteen seconds, never on a beat) a soft two-note figure wonders on, very quiet.
 * Every answer also tells the light behind the card to breathe (`haligtree:wrap-swell`, wrap-backdrop.tsx), music on
 * or off.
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
 * Each mood, all in D (the welcome's key, lib/sound.ts PENTA): its pad chord ([hz, share], low to high) and how
 * bright the pad's filter is; the question (plucks rising, ending away from home), the answer (a chord strummed
 * up from the root) and the bass under both.
 */
const MOODS: Record<Mood, { pad: [number, number][]; bright: number; ask: number[]; answer: number[]; bass: number }> = {
  warm: { pad: [[146.83, 1], [220, 0.8], [293.66, 0.55], [369.99, 0.4]], bright: 1000, ask: [440, 587.33, 659.25, 987.77], answer: [587.33, 880, 1174.66], bass: 73.42 },
  calm: { pad: [[98, 1], [146.83, 0.75], [246.94, 0.5], [369.99, 0.32]], bright: 850, ask: [493.88, 587.33, 739.99], answer: [392, 587.33, 987.77], bass: 98 },
  intimate: { pad: [[123.47, 0.9], [185, 0.7], [293.66, 0.42], [329.63, 0.3]], bright: 700, ask: [440, 493.88, 587.33], answer: [493.88, 739.99, 987.77], bass: 61.74 },
  building: { pad: [[110, 1], [164.81, 0.75], [246.94, 0.55], [293.66, 0.42]], bright: 1300, ask: [440, 587.33, 659.25, 880], answer: [440, 659.25, 880], bass: 110 },
  resolving: { pad: [[73.42, 0.8], [146.83, 1], [220, 0.7], [293.66, 0.5], [369.99, 0.36]], bright: 1200, ask: [587.33, 739.99, 880, 987.77], answer: [587.33, 880, 1174.66, 1479.98], bass: 73.42 }
}

/** The whole score's level at full volume: under everything, never noticed first. */
const LEVEL = 0.06
/** How long a pad's change takes to be mostly over (a time constant: about three of them to arrive). */
const BLEND = 0.5
const KEY = 'haligtree:wrap-music'
/** When a page's question starts and its answer lands, in seconds from the page showing (wrap-story.tsx's timing table). */
export type Cue = { opening: boolean; start: number; resolve: number }

type Pad = { mood: Mood; gain: GainNode; sources: AudioScheduledSourceNode[] }
type Rig = { context: AudioContext; master: GainNode; bus: GainNode; pads: Pad[]; noise: AudioBuffer; notes: AudioScheduledSourceNode[] }
let rig: Rig | null = null
/** Whether a context was ever made, for a probe: under test it must stay false. */
let made = false
;(window as unknown as { haligtreeWrapMusic?: () => unknown }).haligtreeWrapMusic = () => ({ made, playing: !!rig && rig.context.state === 'running' && rig.pads.length > 0 })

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

/** The context and what everything plays into: a level, a short soft echo and the room. Made once, kept asleep when closed. */
function rigged(): Rig {
  if (rig) return rig
  made = true
  const context = new AudioContext()
  const master = context.createGain()
  master.gain.value = 0
  master.connect(context.destination)
  const bus = context.createGain()
  bus.connect(master)
  const wet = context.createGain()
  wet.gain.value = 0.38
  bus.connect(roomOf(context)).connect(wet).connect(master)
  // The echo: about two fifths of a second, each repeat darker and quieter, like a far wall.
  const delay = context.createDelay(1)
  delay.delayTime.value = 0.42
  const back = context.createGain()
  back.gain.value = 0.3
  const dark = context.createBiquadFilter()
  dark.type = 'lowpass'
  dark.frequency.value = 1600
  const echo = context.createGain()
  echo.gain.value = 0.2
  bus.connect(delay).connect(dark).connect(back).connect(delay)
  dark.connect(echo).connect(master)
  // A thirtieth of a second of noise, for the ticks.
  const noise = context.createBuffer(1, Math.floor(context.sampleRate * 0.03), context.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  rig = { context, master, bus, pads: [], noise, notes: [] }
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

/** A mood's pad, breathing in from `at`. `lift` (0 to 1, how far into the run) brightens it a little. */
function padOf(one: Rig, mood: Mood, lift: number, at: number, swell = BLEND): Pad {
  const { context } = one
  const { pad, bright } = MOODS[mood]
  const gain = context.createGain()
  gain.gain.setValueAtTime(0, context.currentTime)
  gain.gain.setTargetAtTime(1, at, swell)
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.value = 0.5
  filter.frequency.value = bright * (0.85 + 0.3 * lift)
  filter.connect(gain).connect(one.bus)
  const sources: AudioScheduledSourceNode[] = []
  wobble(context, filter.frequency, 0.035 + Math.random() * 0.03, bright * 0.2, at, sources)
  for (const [hz, share] of pad) {
    const note = context.createGain()
    note.gain.value = 0.07 * share
    note.connect(filter)
    wobble(context, note.gain, 0.03 + Math.random() * 0.07, 0.02 * share, at, sources)
    for (const [type, cents, part] of [['sine', -6, 0.6], ['triangle', 7, 0.4]] as const) {
      const voice = context.createOscillator()
      voice.type = type
      voice.frequency.value = hz
      voice.detune.value = cents
      const level = context.createGain()
      level.gain.value = part
      voice.connect(level).connect(note)
      voice.start(at)
      sources.push(voice)
    }
  }
  return { mood, gain, sources }
}

/** A pad let go over `fall` (a time constant) from `at`, its voices stopped once it is silent. */
function letGo(one: Rig, pad: Pad, fall = BLEND, at = one.context.currentTime): void {
  pad.gain.gain.cancelScheduledValues(at)
  pad.gain.gain.setTargetAtTime(0, at, fall)
  for (const source of pad.sources) source.stop(at + fall * 6)
  one.pads = one.pads.filter((other) => other !== pad)
}

/**
 * One plucked note at `at`: a kalimba's tine (the note and its bright fifth partial, which dies first), a muted
 * marimba bar (the note and its fourth partial, short), or a pizzicato bass (a soft triangle, closed down fast).
 */
function pluck(one: Rig, hz: number, at: number, loud: number, voice: 'tine' | 'bar' | 'pizz' = 'tine'): void {
  const { context } = one
  const out = context.createGain()
  const ring = voice === 'tine' ? 0.9 : voice === 'bar' ? 0.32 : 0.5
  out.gain.setValueAtTime(0, at)
  out.gain.linearRampToValueAtTime(loud, at + 0.004)
  out.gain.setTargetAtTime(0, at + 0.004, ring / 4)
  const tone = context.createBiquadFilter()
  tone.type = 'lowpass'
  tone.frequency.setValueAtTime(voice === 'pizz' ? 1400 : 4200, at)
  tone.frequency.setTargetAtTime(voice === 'pizz' ? 300 : 1800, at, 0.12)
  tone.connect(out).connect(one.bus)
  const partials: [OscillatorType, number, number][] = voice === 'tine' ? [['sine', 1, 1], ['sine', 5.4, 0.18]] : voice === 'bar' ? [['sine', 1, 1], ['sine', 4, 0.12]] : [['triangle', 1, 1]]
  for (const [type, ratio, share] of partials) {
    const osc = context.createOscillator()
    osc.type = type
    osc.frequency.value = hz * ratio
    const g = context.createGain()
    g.gain.value = share
    if (ratio > 1) g.gain.setTargetAtTime(0, at, 0.05)
    osc.connect(g).connect(tone)
    osc.start(at)
    osc.stop(at + ring * 2.2)
    one.notes.push(osc)
  }
}

/** A soft tick of the pulse at `at`: a breath of noise through a narrow band, like a clock's escapement heard close. */
function tick(one: Rig, at: number, loud: number): void {
  const { context } = one
  const source = context.createBufferSource()
  source.buffer = one.noise
  const band = context.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 3600 + Math.random() * 600
  band.Q.value = 2.2
  const g = context.createGain()
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(loud, at + 0.002)
  g.gain.setTargetAtTime(0, at + 0.002, 0.008)
  source.connect(band).connect(g).connect(one.bus)
  source.start(at)
  one.notes.push(source)
}

/** Notes not yet sounded from a question cut short by a turn: stopped, so two questions never talk over each other. */
function hushNotes(one: Rig): void {
  const now = one.context.currentTime
  for (const source of one.notes) {
    try {
      source.stop(now + 0.01)
    } catch {
      // Already stopped.
    }
  }
  one.notes = []
}

/** A little uneven, as a player is. */
const human = (n: number): number => n + (Math.random() - 0.5) * 0.012

/**
 * Play `mood`, `lift` into the run, at `level`. With a `cue` (a page has just shown): its question from `cue.start`,
 * building, and its answer at `cue.resolve`, where the pad moves to this mood. Without one: the pad, now.
 */
function sound(mood: Mood, lift: number, level: number, cue: Cue | null): void {
  const one = rigged()
  const { context, master } = one
  if (context.state === 'suspended') void context.resume()
  const now = context.currentTime
  const full = LEVEL * level * (0.75 + 0.25 * lift)
  master.gain.cancelScheduledValues(now)
  master.gain.setTargetAtTime(full, now, master.gain.value < 0.001 ? 0.25 : 0.6)
  hushNotes(one)
  const m = MOODS[mood]
  const answerAt = now + (cue?.resolve ?? 0)
  if (cue) {
    const start = now + cue.start
    const span = Math.max(0.15, cue.resolve - cue.start - 0.05)
    const ask = cue.opening || mood === 'resolving' ? m.ask : m.ask.slice(-3)
    // The question: plucks rising, each a little louder, their gaps closing, as a question leans in.
    if (cue.opening) pluck(one, m.bass, start, 0.5, 'pizz')
    ask.forEach((hz, i) => {
      const k = ask.length > 1 ? i / (ask.length - 1) : 0
      pluck(one, hz, human(start + span * (1 - (1 - k) ** 1.4) * 0.9), 0.2 + 0.18 * k, i % 2 ? 'bar' : 'tine')
    })
    // The pulse under it: quickening and growing toward the answer, then gone.
    const ticks = cue.opening ? 7 : 4
    for (let i = 0; i < ticks; i++) {
      const k = i / ticks
      tick(one, human(start + span * (1 - (1 - k) ** 1.3)), (cue.opening ? 0.16 : 0.1) * (0.5 + 0.5 * k))
    }
    // The answer: the chord strummed up from the root, the bass under it; the opening's and the last page's fuller,
    // with an echo of its top note after.
    const big = cue.opening || mood === 'resolving'
    pluck(one, m.bass, answerAt, big ? 0.55 : 0.35, 'pizz')
    m.answer.forEach((hz, i) => pluck(one, hz, answerAt + i * 0.025, (big ? 0.42 : 0.3) * (1 - i * 0.12), 'tine'))
    if (big) pluck(one, m.answer.at(-1)! * 2, answerAt + 0.38, 0.12, 'tine')
  }
  // The pad moves to this mood as the answer lands (at once without a cue): the old breathes out as the new breathes in.
  const playing = one.pads.at(-1)
  if (playing?.mood === mood && !cue) return
  for (const old of one.pads.slice(0, -1)) letGo(one, old, 0.05)
  if (playing) letGo(one, playing, BLEND, answerAt)
  one.pads.push(padOf(one, mood, lift, answerAt, cue?.opening ? 0.9 : BLEND))
}

/** Now and then at rest, a soft two-note figure that wonders on. */
function wonder(mood: Mood): void {
  if (!rig || rig.context.state !== 'running') return
  const { ask } = MOODS[mood]
  const from = Math.floor(Math.random() * (ask.length - 1))
  const at = rig.context.currentTime + 0.02
  pluck(rig, ask[from], at, 0.1, 'tine')
  pluck(rig, ask[from + 1], human(at + 0.22 + Math.random() * 0.1), 0.13, 'bar')
}

/** Faded out, every voice stopped, and the context put to sleep once silent. */
function hush(fall = 0.35): void {
  const one = rig
  if (!one) return
  const now = one.context.currentTime
  one.master.gain.cancelScheduledValues(now)
  one.master.gain.setTargetAtTime(0, now, fall)
  hushNotes(one)
  const last = one.pads.at(-1)
  for (const pad of [...one.pads]) letGo(one, pad, fall)
  const asleep = (): void => void (one.pads.length === 0 && one.context.state === 'running' && one.context.suspend())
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
 * so the music lives exactly as long as the pages are open. `cue`: when this page's question starts and its answer
 * lands, read as the page shows.
 */
export function WrapMusic({ page, at, of, cue }: { page: string; at: number; of: number; cue: Cue }): React.JSX.Element {
  const settings = useLive(haligtree.settings, null as Settings | null)
  const [on, setOn] = useState(remembered)
  const allowed = !window.api.quiet && !!settings && settings.sounds !== false && (settings.volume ?? 1) > 0
  const level = settings?.volume ?? 1
  const mood: Mood = at === of - 1 && of > 1 ? 'resolving' : (MOOD_OF[page] ?? 'calm')
  const lift = of > 1 ? at / (of - 1) : 0
  const cued = useRef(cue)
  cued.current = cue
  // The page whose question has been asked: asked once as it shows; the speaker turned on later only brings the pad.
  const asked = useRef<number | null>(null)
  useEffect(() => {
    if (!allowed || !on) return void hush()
    const fresh = asked.current !== at
    asked.current = at
    sound(mood, lift, level, fresh ? cued.current : null)
  }, [allowed, on, at, mood, lift, level])
  // Each answer: the light behind the card breathes, whether the music is heard or not.
  useEffect(() => {
    const swell = setTimeout(() => window.dispatchEvent(new Event('haligtree:wrap-swell')), cued.current.resolve * 1000)
    return () => clearTimeout(swell)
  }, [at])
  // At rest, now and then, a two-note figure: seven to thirteen seconds apart, never on a beat.
  useEffect(() => {
    if (!allowed || !on) return
    let timer = 0
    const next = (): void => void (timer = window.setTimeout(() => (wonder(mood), next()), 7000 + Math.random() * 6000))
    next()
    return () => clearTimeout(timer)
  }, [allowed, on, mood])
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
