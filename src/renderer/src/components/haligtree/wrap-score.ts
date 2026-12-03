/**
 * Wrapped's score (work list 160): one piece of music across all the pages, in D at 96 beats a minute, played on
 * recorded instruments released for any use (a pipe organ, a cello section, a timpani, a bass drum, a gong and a
 * suspended cymbal from VSCO 2 Community Edition, CC0; assets/score/LICENCES.txt), on the page turns. Our own notes,
 * in the manner of a space film's organ score, never anyone's tune. It works on any BaseAudioContext, so the same code
 * plays live (wrap-music.ts) and renders offline to be checked by numbers.
 *
 * Backdrop music (3 Dec, the owner: "deeper and more of backdrop music"): low and dark, under the pages, never on top.
 * - The organ holds the page's chord on its low, open pipes and never stops: on a turn the old chord breathes out as
 *   the new one swells in. Nothing sits above middle C but one soft top note on the last few pages.
 * - A four-note figure low on the organ, in slow quarter notes from the second page on, an octave below joining
 *   near the end.
 * - A clock ticks every beat under everything, low and quiet: time passing.
 * - The cellos carry the swell: in from a third of the way, in full on the last page.
 * - The build: each page a little louder; before the last page a cymbal rolls up into a timpani and bass drum hit.
 *   On “Finish” one last low hit with a gong on the beat, then silence (`coda`).
 * - Every note is a recording, pitched from the nearest of a few root notes, held with a loop cut into the file, in a
 *   warm room made by convolution, and the whole mix through a gentle low-pass (`DARK`).
 */

export type Cue = { opening: boolean; start: number; resolve: number }
/** The decoded recordings, by file name without its ending (organ-48, cello-43, clock, timpani...). */
export type Kit = Record<string, AudioBuffer>

/** The whole score's level at full volume: under everything, never noticed first. */
export const LEVEL = 0.032
/** The whole mix's low-pass, in Hz: nothing bright, nothing hissing. */
const DARK = 2400
const TEMPO = 96
const STEP = 60 / TEMPO / 4
export const BAR = STEP * 16

/**
 * Where each held recording loops, in seconds of the file (the end crossfaded into the start when the file was cut,
 * so the jump makes no seam). The organ loops from 1.2 to 7.5.
 */
const LOOP: Record<string, [number, number]> = { 'cello-36': [1.2, 7.3], 'cello-43': [1.2, 6.45], 'cello-50': [1.2, 7.5], 'cello-57': [1.2, 4.65] }
const loopOf = (name: string): [number, number] => LOOP[name] ?? [1.2, 7.5]

/** Chords as [bass, three tones], MIDI numbers. */
const CHORD: Record<string, number[]> = {
  D: [38, 62, 66, 69], Bm: [47, 59, 62, 66], G: [43, 55, 59, 62], A: [45, 57, 61, 64], Em: [40, 55, 59, 64], Fsm: [42, 57, 61, 66]
}
const PATH = ['Bm', 'G', 'Em', 'A', 'G', 'Bm', 'Fsm', 'G', 'Em', 'Bm', 'G', 'Em']
/** The chord for page `at` of `of`: home on the first and last, the fifth just before the last, a walk between. */
export function chordName(at: number, of: number): string {
  if (at === 0 || (of > 1 && at === of - 1)) return 'D'
  if (at === of - 2) return 'A'
  const pick = PATH[(at - 1) % PATH.length]
  return at === of - 3 && pick === 'A' ? 'G' : pick
}

type Voices = { gain: GainNode; sources: AudioScheduledSourceNode[] }
type Page = { at: number; of: number; lift: number; chord: number[]; since: number; settled: boolean }
type Layer = 'organ' | 'strings' | 'figure' | 'clock'
const LAYERS: Layer[] = ['organ', 'strings', 'figure', 'clock']
/** Each layer's own level, so they sit together. */
const SEAT: Record<Layer, number> = { organ: 0.36, strings: 0.4, figure: 0.13, clock: 0.12 }

export type Score = {
  context: BaseAudioContext
  kit: Kit
  master: GainNode
  /** Into the room. */
  bus: GainNode
  gains: Record<Layer, GainNode>
  want: Record<Layer, number>
  origin: number
  next: number
  fromStep: number
  page: Page | null
  organ: Voices[]
  strings: Voices[]
  notes: { source: AudioScheduledSourceNode; at: number }[]
  /** Every bar each layer played, for a reader of the numbers. */
  log: { layer: Layer; bar: number }[] | null
}

/** A large warm room's tail, four seconds of dark noise dying away (the convolution's impulse). */
function roomOf(context: BaseAudioContext): ConvolverNode {
  const length = Math.floor(context.sampleRate * 4)
  const impulse = context.createBuffer(2, length, context.sampleRate)
  let seed = 7
  const rng = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel)
    let last = 0
    for (let i = 0; i < length; i++) {
      last = last * 0.94 + rng() * 0.06
      data[i] = last * Math.pow(1 - i / length, 3) * (i < context.sampleRate * 0.02 ? i / (context.sampleRate * 0.02) : 1)
    }
  }
  const room = context.createConvolver()
  room.buffer = impulse
  return room
}

/** The score's rig on `context`, playing `kit` into `out`, silent until the first turn. */
export function scoreOf(context: BaseAudioContext, out: AudioNode, kit: Kit, log = false): Score {
  const master = context.createGain()
  master.gain.value = 0
  const dark = context.createBiquadFilter()
  dark.type = 'lowpass'
  dark.frequency.value = DARK
  dark.Q.value = 0.5
  master.connect(dark).connect(out)
  const bus = context.createGain()
  bus.connect(master)
  const wet = context.createGain()
  wet.gain.value = 0.9
  bus.connect(roomOf(context)).connect(wet).connect(master)
  const gains = {} as Record<Layer, GainNode>
  for (const layer of LAYERS) {
    gains[layer] = context.createGain()
    gains[layer].gain.value = 0
    gains[layer].connect(bus)
  }
  const want = { organ: 0, strings: 0, figure: 0, clock: 0 }
  return { context, kit, master, bus, gains, want, origin: 0, next: 0, fromStep: 0, page: null, organ: [], strings: [], notes: [], log: log ? [] : null }
}

function stop(source: AudioScheduledSourceNode, at: number): void {
  try {
    source.stop(at)
  } catch {
    // Already stopped.
  }
}

function track(s: Score, source: AudioScheduledSourceNode, at: number): void {
  s.notes.push({ source, at })
  if (s.notes.length > 400) s.notes = s.notes.filter((n) => n.at > s.context.currentTime - 6)
}

/** The recording of `family` nearest `midi`, and the rate that brings it there. */
function nearest(s: Score, family: string, midi: number): { name: string; buffer: AudioBuffer; rate: number } | null {
  let best: string | null = null
  for (const name of Object.keys(s.kit)) {
    if (!name.startsWith(family + '-')) continue
    if (!best || Math.abs(Number(name.slice(family.length + 1)) - midi) < Math.abs(Number(best.slice(family.length + 1)) - midi)) best = name
  }
  if (!best) return null
  return { name: best, buffer: s.kit[best], rate: Math.pow(2, (midi - Number(best.slice(family.length + 1))) / 12) }
}

/** One recording played into `dest` at `at`: `rate` its pitch, `loop` held for as long as it is not stopped. */
function sample(s: Score, buffer: AudioBuffer, dest: AudioNode, at: number, rate = 1, loop?: [number, number]): AudioBufferSourceNode {
  const source = s.context.createBufferSource()
  source.buffer = buffer
  source.playbackRate.value = rate
  if (loop) {
    source.loop = true
    source.loopStart = loop[0]
    source.loopEnd = loop[1]
  }
  source.connect(dest)
  source.start(at)
  return source
}

/** A held chord on `family`'s recordings, swelling in from `at` over about `rise` seconds, through a lowpass at `bright`. */
function held(s: Score, family: 'organ' | 'cello', notes: [number, number][], at: number, rise: number, bright: number, dest: AudioNode): Voices {
  const { context } = s
  const gain = context.createGain()
  gain.gain.setValueAtTime(0, at)
  gain.gain.setTargetAtTime(1, at, rise / 3)
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = bright
  filter.connect(gain).connect(dest)
  const sources: AudioScheduledSourceNode[] = []
  for (const [midi, share] of notes) {
    const one = nearest(s, family, midi)
    if (!one) continue
    const level = context.createGain()
    level.gain.value = share
    level.connect(filter)
    sources.push(sample(s, one.buffer, level, at, one.rate, loopOf(one.name)))
  }
  return { gain, sources }
}

function letGo(list: Voices[], at: number, fall: number): void {
  for (const one of list) {
    one.gain.gain.cancelScheduledValues(at)
    one.gain.gain.setTargetAtTime(0, at, fall / 3)
    for (const source of one.sources) stop(source, at + fall * 2.5)
  }
  list.length = 0
}

/** One short organ note of the figure: the recording's own attack, let go after `long` seconds. */
function pipe(s: Score, midi: number, at: number, vel: number, long: number): void {
  const one = nearest(s, 'organ', midi)
  if (!one) return
  const g = s.context.createGain()
  g.gain.setValueAtTime(vel, at)
  g.gain.setTargetAtTime(0, at + long, 0.06)
  g.connect(s.gains.figure)
  const source = sample(s, one.buffer, g, at, one.rate)
  stop(source, at + long + 0.5)
  track(s, source, at)
}

/** The clock: a tick on each beat, played low (slowed down), the tock lower still. */
function tick(s: Score, at: number, vel: number, tock: boolean, dest: AudioNode = s.gains.clock): void {
  const buffer = s.kit.clock
  if (!buffer) return
  const g = s.context.createGain()
  g.gain.value = vel
  g.connect(dest)
  track(s, sample(s, buffer, g, at, tock ? 0.5 : 0.6), at)
}

/** A struck recording (`timpani`, `drum`, `gong`) at `at`, pitched by `rate`, straight into the room. */
function strike(s: Score, name: string, at: number, vel: number, rate = 1): void {
  const buffer = s.kit[name]
  if (!buffer) return
  const g = s.context.createGain()
  g.gain.value = vel
  g.connect(s.bus)
  track(s, sample(s, buffer, g, at, rate), at)
}

/** The cymbal rolled up so that its loudest moment lands on `at`. */
function swellInto(s: Score, at: number, vel: number): void {
  const buffer = s.kit['cymbal-swell']
  if (!buffer) return
  const data = buffer.getChannelData(0)
  let peak = 0
  let where = 0
  for (let i = 0; i < data.length; i += 64) if (Math.abs(data[i]) > peak) (peak = Math.abs(data[i])), (where = i)
  const lead = where / buffer.sampleRate
  const from = Math.max(s.context.currentTime, at - lead)
  const g = s.context.createGain()
  g.gain.setValueAtTime(vel, from)
  g.gain.setTargetAtTime(0, at + 0.05, 0.25)
  g.connect(s.bus)
  const source = s.context.createBufferSource()
  source.buffer = buffer
  source.connect(g)
  source.start(from, lead - (at - from))
  stop(source, at + 2)
  track(s, source, from)
}

/** The big moment: a timpani and a bass drum together, tuned to D. */
function hit(s: Score, at: number, loud: number): void {
  strike(s, 'timpani', at, 0.9 * loud, Math.pow(2, (38 - 41.6) / 12))
  strike(s, 'drum', at, 0.8 * loud)
}

/** Write the bar starting at `start`, from sixteenth `from` on: the figure and the clock (the held chords run themselves). */
function writeBar(s: Score, start: number, from: number): void {
  const page = s.page
  if (!page) return
  if (!page.settled && start - page.since > 24) {
    // Left open a while: it settles, thinner and quieter, never stopping.
    page.settled = true
    for (const layer of LAYERS) s.gains[layer].gain.setTargetAtTime(s.want[layer] * 0.65, start, 2)
  }
  const index = Math.round((start - s.origin) / BAR)
  const d = page.lift * (page.settled ? 0.6 : 1)
  if (s.want.figure > 0.001) {
    // The four-note figure (our own, never anyone's tune), low: the chord's root, its fifth, its third, the fifth
    // again, an octave down, in slow quarter notes, over and over, held almost to the next.
    const [, root, third, fifth] = page.chord
    const four = [root - 12, fifth - 12, third > 62 ? third - 12 : third, fifth - 12]
    for (let step = 0; step < 16; step += 4) {
      if (step < from) continue
      const at = start + step * STEP
      const m = four[(step / 4) % 4]
      const long = STEP * 4 * 0.95
      pipe(s, m, at, step % 8 === 0 ? 0.7 : 0.5, long)
      if (d > 0.8 && step % 8 === 0) pipe(s, m - 12, at, 0.4, long * 2)
    }
    s.log?.push({ layer: 'figure', bar: index })
  }
  for (let step = 0; step < 16; step += 4) if (step >= from) tick(s, start + step * STEP, step % 8 === 0 ? 0.9 : 0.7, step % 8 !== 0)
  s.log?.push({ layer: 'clock', bar: index })
}

/** Write the score ahead up to `to` (seconds on the context's clock). Live, a timer calls it; offline, call it once. */
export function advance(s: Score, to: number): void {
  if (!s.page) return
  while (s.next < to) {
    writeBar(s, s.next, s.fromStep)
    s.next += BAR
    s.fromStep = 0
  }
}

/**
 * The page `at` of `of` shows at `t`. With a `cue`, its reveal (cue.resolve) gets an accent; the opening builds to it
 * from nothing. `level`: the whole score's loudness.
 */
export function turn(s: Score, at: number, of: number, cue: Cue | null, t: number, level: number): void {
  const lift = of > 1 ? at / (of - 1) : 0.3
  const last = of > 1 && at === of - 1
  const chord = CHORD[chordName(at, of)]
  const first = !s.page
  const reveal = t + (cue?.resolve ?? 0)
  // The level: the whole run rising, page by page.
  s.master.gain.cancelScheduledValues(t)
  s.master.gain.setTargetAtTime(level * (0.55 + 0.45 * lift), t, first ? 0.15 : 1.2)
  // Notes already written past now belong to the old page: dropped, and the grid picked up at the next sixteenth.
  for (const n of s.notes) if (n.at > t + 0.02) stop(n.source, t + 0.02)
  s.notes = s.notes.filter((n) => n.at <= t + 0.02)
  if (first) {
    s.origin = cue?.opening ? reveal : t
    s.next = s.origin
    s.fromStep = 0
  } else {
    const b = Math.floor((t + 0.03 - s.origin) / BAR)
    const step = Math.ceil((t + 0.03 - s.origin - b * BAR) / STEP)
    s.next = s.origin + b * BAR + (step >= 16 ? BAR : 0)
    s.fromStep = step >= 16 ? 0 : step
  }
  s.page = { at, of, lift, chord, since: first ? s.origin : t, settled: false }
  const want: Record<Layer, number> = {
    organ: 0.55 + 0.45 * lift,
    figure: at === 0 ? 0 : 0.45 + 0.55 * lift,
    clock: 0.5 + 0.35 * lift,
    strings: last ? 1 : Math.max(0, (lift - 0.3) / 0.7) * 0.75
  }
  for (const layer of LAYERS) {
    const g = s.gains[layer].gain
    g.cancelScheduledValues(t)
    if (first) g.setValueAtTime(0, t)
    g.setTargetAtTime(want[layer] * SEAT[layer], want[layer] > s.want[layer] ? (first ? t : reveal) : t, 0.6)
    s.want[layer] = want[layer] * SEAT[layer]
  }
  // The organ moves to the new chord as slowly as pipes can, low: the bass with the pedal's octave below, the
  // chord's tones an octave down (G2 to A3), and one soft top note only near the end: the old dies away as the new swells. On the opening it
  // swells from the very start of the arrival, a long slow breath up to the stamp.
  const [bass, a, b, c] = chord
  const swellFrom = first && cue?.opening ? t + cue.start : first ? t : reveal - 0.4
  const rise = first && cue?.opening ? Math.max(2, reveal - swellFrom) : last ? 3 : 1.8
  letGo(s.organ, first ? t : reveal, first ? 0.1 : 2.4)
  const voicing: [number, number][] = [[bass - 12, 0.7], [bass, 0.9], [bass + 7, 0.45], [a - 12, 0.55], [b - 12, 0.5], [c - 12, 0.45]]
  if (lift > 0.75) voicing.push([a, 0.18 * lift])
  s.organ.push(held(s, 'organ', voicing, swellFrom, rise, 500 + 900 * lift, s.gains.organ))
  // The cellos, once wanted, carry the swell: the bass, its fifth and its octave.
  letGo(s.strings, reveal, 2)
  if (want.strings > 0) {
    const low = bass < 43 ? bass + 12 : bass
    s.strings.push(held(s, 'cello', [[low, 0.8], [low + 7, 0.55], [low + 12, 0.4]], reveal - 0.3, last ? 4 : 3, 1600, s.gains.strings))
  }
  // The accent on the reveal.
  if (cue?.opening) {
    // A clock under the arrival, a tick a beat at first, quickening and louder toward the stamp: the build.
    const span = Math.max(0.2, cue.resolve - cue.start)
    const ticks = Math.max(5, Math.round(span / 0.55))
    for (let i = 0; i < ticks; i++) tick(s, t + cue.start + span * (1 - (1 - i / ticks) ** 1.6), 0.35 + 0.6 * (i / ticks), i % 2 === 1, s.bus)
    strike(s, 'timpani', reveal, 0.5, Math.pow(2, (38 - 41.6) / 12))
  } else if (cue && last) {
    swellInto(s, reveal, 0.5)
    hit(s, reveal, 1)
  } else if (cue && at === of - 2) {
    strike(s, 'timpani', reveal, 0.45, Math.pow(2, (45 - 41.6) / 12))
  }
}

/** The end (“Finish”): one last low hit with a gong on the next beat, and everything falls away to nothing. */
export function coda(s: Score, t: number): void {
  const beat = STEP * 4
  const at = s.origin + Math.ceil((t - s.origin) / beat) * beat
  for (const n of s.notes) if (n.at > at + 0.05) stop(n.source, at + 0.05)
  s.notes = s.notes.filter((n) => n.at <= at + 0.05)
  s.next = Infinity
  hit(s, at, 1)
  strike(s, 'gong', at, 0.5)
  s.gains.figure.gain.setTargetAtTime(0, at, 0.08)
  s.gains.clock.gain.setTargetAtTime(0, at, 0.08)
  s.master.gain.cancelScheduledValues(at)
  s.master.gain.setTargetAtTime(0, at + 0.6, 1.3)
}

/** Everything let go from `t` over `fall`: the master fades, notes not yet heard are dropped, the next turn starts afresh. */
export function release(s: Score, t: number, fall: number): void {
  s.master.gain.cancelScheduledValues(t)
  s.master.gain.setTargetAtTime(0, t, fall)
  for (const n of s.notes) if (n.at > t) stop(n.source, t)
  s.notes = []
  letGo(s.organ, t, fall * 3)
  letGo(s.strings, t, fall * 3)
  for (const layer of LAYERS) {
    s.gains[layer].gain.cancelScheduledValues(t)
    s.gains[layer].gain.setTargetAtTime(0, t, fall)
    s.want[layer] = 0
  }
  s.page = null
}
