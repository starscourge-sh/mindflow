/**
 * Wrapped's score: one piece of music across all the pages, in D major at 96 beats a minute, built only from Web Audio
 * (no files, nothing licensed). It works on any BaseAudioContext, so the same code plays live (wrap-music.ts) and
 * renders offline to check it by ear-free numbers.
 *
 * - A bed (a soft pad) never stops: each turn it moves to the page's chord, the old breathing out as the new breathes in.
 * - Over it, layers that each have one job, as an explainer's score does: a curious pizzicato pluck, a ticking pulse,
 *   a heartbeat thump, a pizzicato bass, a playful marimba, a bright xylophone, a music box, a felt piano and a
 *   cinematic string swell. Each page asks for its own mix (MIX); on a turn the layers it wants fade in over a second
 *   or two while the ones it drops fade out, all on one beat grid, so the music never restarts.
 * - The run builds: later pages are brighter, busier and louder, strings creep in, and the last page always comes home
 *   to D with a low hit and the strings swelling. A page also builds while it is open (the heartbeat goes from one
 *   thump a bar to one a beat) and settles if left for long.
 * - Every bar is written fresh from a seeded chance, and never the same phrase twice in a row for one layer.
 * - Under all of it, the score's spine in the manner of a space film's organ score (work list 160; our own notes,
 *   nobody's tune, synthesized, so nothing to license): a pipe organ's held chord swelling slowly, a four-note figure
 *   repeated in eighths from the second page on and thickened by octaves as the run builds, and a clock ticking every
 *   beat; on “Finish” one last low hit on the beat, then silence (`coda`). Sampled organ and strings were the owner's
 *   first pick; no recordings released for any use are on this Mac, so this is the synthesized version.
 */

export type Cue = { opening: boolean; start: number; resolve: number }
export type Layer = 'pluck' | 'tick' | 'heart' | 'bass' | 'marimba' | 'xylo' | 'musicbox' | 'piano' | 'strings' | 'organ' | 'figure' | 'clock'
export const LAYERS: Layer[] = ['pluck', 'tick', 'heart', 'bass', 'marimba', 'xylo', 'musicbox', 'piano', 'strings', 'organ', 'figure', 'clock']

const TEMPO = 96
const STEP = 60 / TEMPO / 4
export const BAR = STEP * 16
/** How long a layer's fade on a turn takes to be mostly over (a time constant: about three of them to arrive). */
const FADE = 0.5

/** Each layer's own level, so they sit together at the same mix number. */
const SEAT: Record<Layer, number> = { pluck: 0.7, tick: 0.22, heart: 0.8, bass: 0.6, marimba: 0.42, xylo: 0.24, musicbox: 0.26, piano: 0.5, strings: 0.32, organ: 0.5, figure: 0.34, clock: 0.3 }

/** Each page's texture: which layers play, and how much (0 to 1). The last page of a run plays 'figures', whatever it is. */
const MIX: Record<string, Partial<Record<Layer, number>>> = {
  intro: { pluck: 1, tick: 0.6, bass: 0.4 },
  quiet: { musicbox: 0.8, piano: 0.5 },
  lines: { piano: 1, musicbox: 0.3 },
  thought: { musicbox: 1, tick: 0.3 },
  reading: { pluck: 0.8, piano: 0.6, tick: 0.3 },
  themes: { marimba: 1, pluck: 0.35, tick: 0.35 },
  words: { xylo: 1, marimba: 0.7, tick: 0.45 },
  pictures: { musicbox: 0.7, marimba: 0.6 },
  journal: { piano: 0.9, musicbox: 0.5 },
  days: { heart: 1, tick: 0.6, bass: 0.6, piano: 0.35 },
  hours: { tick: 1, pluck: 0.7, heart: 0.5, musicbox: 0.3 },
  well: { marimba: 0.7, piano: 0.6, musicbox: 0.35 },
  focus: { heart: 1, tick: 0.9, bass: 0.8, strings: 0.4 },
  sites: { tick: 0.8, heart: 0.6, xylo: 0.5, bass: 0.5 },
  plan: { xylo: 0.8, marimba: 0.5, tick: 0.6, bass: 0.6 },
  figures: { strings: 1, bass: 0.8, piano: 0.7, musicbox: 0.6, heart: 0.4 }
}
/** Each texture in a word, for a reader of the numbers. */
export const TEXTURE: Record<string, string> = {
  intro: 'inquisitive', quiet: 'intimate', lines: 'intimate', thought: 'intimate', reading: 'inquisitive', themes: 'playful',
  words: 'playful', pictures: 'playful', journal: 'intimate', days: 'pulse', hours: 'pulse', well: 'warm', focus: 'pulse',
  sites: 'pulse', plan: 'playful', figures: 'cinematic'
}

/** Chords as [bass, three tones], MIDI numbers, all in D major. */
const CHORD: Record<string, number[]> = {
  D: [50, 62, 66, 69], Bm: [47, 59, 62, 66], G: [43, 55, 59, 62], A: [45, 57, 61, 64], Em: [40, 52, 55, 59], Fsm: [42, 54, 57, 61]
}
const PATH = ['Bm', 'G', 'Em', 'A', 'G', 'Bm', 'Fsm', 'G', 'Em', 'Bm', 'G', 'Em']
/** The chord for page `at` of `of`: home on the first and last, the fifth just before the last, a walk between. */
export function chordName(at: number, of: number): string {
  if (at === 0 || (of > 1 && at === of - 1)) return 'D'
  if (at === of - 2) return 'A'
  const pick = PATH[(at - 1) % PATH.length]
  return at === of - 3 && pick === 'A' ? 'G' : pick
}
const PENTA = [2, 4, 6, 9, 11]
const pc = (m: number): number => ((m % 12) + 12) % 12
const hz = (m: number): number => 440 * Math.pow(2, (m - 69) / 12)
/** The notes from `lo` to `hi` that are in the pentatonic or the chord. */
function pool(chord: number[], lo: number, hi: number): number[] {
  const tones = chord.slice(1).map(pc)
  const out: number[] = []
  for (let m = lo; m <= hi; m++) if (PENTA.includes(pc(m)) || tones.includes(pc(m))) out.push(m)
  return out
}
const tonesIn = (chord: number[], lo: number, hi: number): number[] => {
  const tones = chord.slice(1).map(pc)
  const out: number[] = []
  for (let m = lo; m <= hi; m++) if (tones.includes(pc(m))) out.push(m)
  return out
}

/** A small seeded chance (mulberry32). */
export function chance(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const word = (s: string): number => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0

type Note = { step: number; midi: number; vel: number }
type Voices = { gain: GainNode; sources: AudioScheduledSourceNode[] }
type Page = { kind: string; at: number; of: number; lift: number; chord: number[]; since: number; rng: () => number; settled: boolean }
export type Score = {
  context: BaseAudioContext
  master: GainNode
  bus: GainNode
  dry: GainNode
  noise: AudioBuffer
  gains: Record<Layer, GainNode>
  want: Record<Layer, number>
  /** Until when a layer still sounds after being let go: its notes are written until then. */
  tail: Record<Layer, number>
  last: Partial<Record<Layer, string>>
  origin: number
  next: number
  fromStep: number
  page: Page | null
  bed: Voices[]
  strings: Voices[]
  organ: Voices[]
  notes: { source: AudioScheduledSourceNode; at: number }[]
  turns: number
  seed: number
  /** Every bar each layer played, for a check that no phrase comes twice in a row. */
  log: { layer: Layer; bar: number; sig: string }[] | null
}

/** A dark room's tail, two and a half seconds of smoothed noise dying away. */
function roomOf(context: BaseAudioContext, rng: () => number): ConvolverNode {
  const length = Math.floor(context.sampleRate * 2.5)
  const impulse = context.createBuffer(2, length, context.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel)
    let last = 0
    for (let i = 0; i < length; i++) {
      last = last * 0.86 + (rng() * 2 - 1) * 0.14
      data[i] = last * Math.pow(1 - i / length, 2.4)
    }
  }
  const room = context.createConvolver()
  room.buffer = impulse
  return room
}

/** The score's rig on `context`, playing into `out`, silent until the first turn. */
export function scoreOf(context: BaseAudioContext, out: AudioNode, seed = 1, log = false): Score {
  const rng = chance(seed)
  const master = context.createGain()
  master.gain.value = 0
  master.connect(out)
  const bus = context.createGain()
  bus.connect(master)
  const dry = context.createGain()
  dry.connect(master)
  const wet = context.createGain()
  wet.gain.value = 0.34
  bus.connect(roomOf(context, rng)).connect(wet).connect(master)
  const delay = context.createDelay(1)
  delay.delayTime.value = STEP * 3
  const back = context.createGain()
  back.gain.value = 0.28
  const dark = context.createBiquadFilter()
  dark.type = 'lowpass'
  dark.frequency.value = 1700
  const echo = context.createGain()
  echo.gain.value = 0.16
  bus.connect(delay).connect(dark).connect(back).connect(delay)
  dark.connect(echo).connect(master)
  const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = rng() * 2 - 1
  const gains = {} as Record<Layer, GainNode>
  for (const layer of LAYERS) {
    const g = context.createGain()
    g.gain.value = 0
    g.connect(layer === 'heart' || layer === 'bass' ? dry : bus)
    if (layer === 'bass') g.connect(bus)
    gains[layer] = g
  }
  const zero = (): Record<Layer, number> => Object.fromEntries(LAYERS.map((l) => [l, 0])) as Record<Layer, number>
  return { context, master, bus, dry, noise, gains, want: zero(), tail: zero(), last: {}, origin: 0, next: 0, fromStep: 0, page: null, bed: [], strings: [], organ: [], notes: [], turns: 0, seed, log: log ? [] : null }
}

/** A note not yet heard, dropped (stopped before it starts, it never sounds). */
function stop(source: AudioScheduledSourceNode, at: number): void {
  try {
    source.stop(at)
  } catch {
    // Already stopped.
  }
}

function track(s: Score, source: AudioScheduledSourceNode, at: number): void {
  s.notes.push({ source, at })
  if (s.notes.length > 600) s.notes = s.notes.filter((n) => n.at > s.context.currentTime - 6)
}

/** One partial-built strike: `parts` as [ratio, share, decay], through `tone` if given, into `dest`. */
function strike(s: Score, dest: AudioNode, f: number, at: number, vel: number, parts: [number, number, number][], attack = 0.003, type: OscillatorType = 'sine'): void {
  const { context } = s
  for (const [ratio, share, decay] of parts) {
    if (f * ratio > context.sampleRate / 2.2) continue
    const osc = context.createOscillator()
    osc.type = type
    osc.frequency.value = f * ratio
    const g = context.createGain()
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(vel * share, at + attack)
    g.gain.setTargetAtTime(0, at + attack, decay)
    osc.connect(g).connect(dest)
    osc.start(at)
    osc.stop(at + attack + decay * 6)
    track(s, osc, at)
  }
}

/** A lowpass on its way into `dest`, opening on the strike and closing as a real string's or felt's tone does. */
function toneInto(s: Score, dest: AudioNode, at: number, from: number, to: number, close: number): BiquadFilterNode {
  const f = s.context.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.setValueAtTime(from, at)
  f.frequency.setTargetAtTime(to, at, close)
  f.connect(dest)
  return f
}

/** A breath of noise through a band, `long` seconds, at `at`. */
function hiss(s: Score, dest: AudioNode, at: number, vel: number, band: number, q: number, long: number, decay: number): void {
  const { context } = s
  const source = context.createBufferSource()
  source.buffer = s.noise
  const f = context.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.value = band
  f.Q.value = q
  const g = context.createGain()
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(vel, at + 0.002)
  g.gain.setTargetAtTime(0, at + 0.002, decay)
  source.connect(f).connect(g).connect(dest)
  source.start(at, (at * 7.3) % 1.5, long)
  track(s, source, at)
}

/** A sine whose pitch falls, for the heartbeat and the low hit. */
function thump(s: Score, dest: AudioNode, at: number, vel: number, from: number, to: number, fall: number, decay: number): void {
  const { context } = s
  const osc = context.createOscillator()
  osc.frequency.setValueAtTime(from, at)
  osc.frequency.exponentialRampToValueAtTime(to, at + fall)
  const g = context.createGain()
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(vel, at + 0.006)
  g.gain.setTargetAtTime(0, at + 0.006, decay)
  osc.connect(g).connect(dest)
  osc.start(at)
  osc.stop(at + decay * 7)
  track(s, osc, at)
}

/** One note of `layer`. */
function play(s: Score, layer: Layer, midi: number, at: number, vel: number): void {
  const dest = s.gains[layer]
  const f = hz(midi)
  switch (layer) {
    case 'pluck':
      return strike(s, toneInto(s, dest, at, 3200, 900, 0.08), f, at, vel, [[1, 1, 0.16], [2, 0.35, 0.08], [3, 0.12, 0.05]], 0.003, 'triangle')
    case 'bass':
      return strike(s, toneInto(s, dest, at, 900, 260, 0.12), f, at, vel, [[1, 1, 0.32], [2, 0.3, 0.12]], 0.006, 'triangle')
    case 'marimba':
      return strike(s, dest, f, at, vel, [[1, 1, 0.26], [3.98, 0.22, 0.05], [9.9, 0.05, 0.015]], 0.002)
    case 'xylo':
      strike(s, dest, f, at, vel, [[1, 1, 0.11], [3, 0.35, 0.05], [6.1, 0.12, 0.025]], 0.001)
      return hiss(s, dest, at, vel * 0.25, 6000, 1.5, 0.01, 0.004)
    case 'musicbox':
      return strike(s, dest, f, at, vel, [[1, 1, 0.55], [2.01, 0.22, 0.3], [5.43, 0.14, 0.07], [8.9, 0.05, 0.03]], 0.0015)
    case 'piano': {
      const tone = toneInto(s, dest, at, 900 + vel * 3000, 700, 0.5)
      strike(s, tone, f, at, vel, [[1, 1, 0.9], [2, 0.42, 0.55], [3, 0.18, 0.35], [4.02, 0.08, 0.22]], 0.012)
      return strike(s, tone, f * 1.0018, at, vel * 0.5, [[1, 1, 0.8]], 0.014)
    }
    case 'tick':
      return hiss(s, dest, at, vel, 3600 + (midi % 7) * 90, 2.4, 0.03, 0.008)
    case 'heart':
      thump(s, dest, at, vel, 72, 44, 0.09, 0.07)
      return thump(s, dest, at + 0.17, vel * 0.62, 66, 42, 0.08, 0.06)
    case 'figure':
      // A pipe organ's flue stop struck short: its fundamental with the octave and the twelfth, a breath of wind on top.
      strike(s, toneInto(s, dest, at, 2400, 1200, 0.3), f, at, vel, [[1, 1, 0.5], [2, 0.5, 0.4], [3, 0.22, 0.3], [4, 0.12, 0.2]], 0.02)
      return hiss(s, dest, at, vel * 0.04, f * 2, 2, 0.05, 0.03)
    case 'clock':
      // A dry wooden tick: a short click high in the band, its partner a little lower (tick, tock).
      return hiss(s, dest, at, vel, midi ? 4200 : 3300, 9, 0.012, 0.004)
    case 'organ':
    case 'strings':
      return
  }
}

/**
 * The organ's held chord (work list 160): pipe ranks as pure partials, 16', 8', 4', 2 2/3' and 2', breathing in very
 * slowly, as a church organ swells when its box opens. The bed's place in the music; it brightens as the run builds.
 */
function organVoices(s: Score, chord: number[], at: number, bright: number, rise: number): Voices {
  const { context } = s
  const gain = context.createGain()
  gain.gain.setValueAtTime(0, at)
  gain.gain.setTargetAtTime(1, at, rise)
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = bright
  filter.connect(gain).connect(s.gains.organ)
  const sources: AudioScheduledSourceNode[] = []
  const [bass, a, b, c] = chord
  const ranks: [number, number][] = [[0.5, 0.5], [1, 1], [2, 0.45], [3, 0.2], [4, 0.16]]
  for (const [m, share] of [[bass, 1], [a, 0.7], [b, 0.55], [c, 0.5]] as [number, number][]) {
    for (const [ratio, part] of ranks) {
      const osc = context.createOscillator()
      osc.frequency.value = hz(m) * ratio
      osc.detune.value = (ratio * 3) % 5 - 2
      const level = context.createGain()
      level.gain.value = 0.03 * share * part
      osc.connect(level).connect(filter)
      osc.start(at)
      sources.push(osc)
    }
  }
  return { gain, sources }
}

/**
 * The end (131's finish, 160's "then silence"): the organ and the figure swell into one last low hit on the next
 * beat, and everything falls away to nothing over four seconds.
 */
export function coda(s: Score, t: number): void {
  const beat = STEP * 4
  const at = s.origin + Math.ceil((t - s.origin) / beat) * beat
  hit(s, at, 1)
  for (const n of s.notes) if (n.at > at + 0.05) stop(n.source, at + 0.05)
  s.notes = s.notes.filter((n) => n.at <= at + 0.05)
  s.next = Infinity
  s.master.gain.cancelScheduledValues(at)
  s.master.gain.setTargetAtTime(0, at + 0.4, 1.1)
}

/** A sustained chord, breathing in from `at`: the bed (sines, warm) or the strings (detuned saws, swelling). */
function chordVoices(s: Score, chord: number[], at: number, kind: 'bed' | 'strings', bright: number, rise: number): Voices {
  const { context } = s
  const gain = context.createGain()
  gain.gain.setValueAtTime(0, at)
  gain.gain.setTargetAtTime(1, at, rise)
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.value = kind === 'bed' ? 0.5 : 0.8
  filter.frequency.value = bright
  filter.connect(gain).connect(kind === 'bed' ? s.bus : s.gains.strings)
  const sources: AudioScheduledSourceNode[] = []
  const lfo = context.createOscillator()
  lfo.frequency.value = kind === 'bed' ? 0.05 : 0.11
  const depth = context.createGain()
  depth.gain.value = bright * 0.18
  lfo.connect(depth).connect(filter.frequency)
  lfo.start(at)
  sources.push(lfo)
  const [bass, a, b, c] = chord
  const voicing: [number, number][] = kind === 'bed' ? [[bass, 1], [a, 0.75], [b, 0.5], [c, 0.42], [b + 12, 0.22]] : [[a, 0.8], [b, 0.7], [c, 0.65], [a + 12, 0.5]]
  for (const [m, share] of voicing) {
    const note = context.createGain()
    note.gain.value = (kind === 'bed' ? 0.07 : 0.05) * share
    note.connect(filter)
    const parts: [OscillatorType, number, number][] = kind === 'bed' ? [['sine', -6, 0.6], ['triangle', 7, 0.4]] : [['sawtooth', -8, 0.5], ['sawtooth', 9, 0.5]]
    for (const [type, cents, part] of parts) {
      const osc = context.createOscillator()
      osc.type = type
      osc.frequency.value = hz(m)
      osc.detune.value = cents
      const level = context.createGain()
      level.gain.value = part
      osc.connect(level).connect(note)
      osc.start(at)
      sources.push(osc)
    }
  }
  return { gain, sources }
}

function letGo(list: Voices[], at: number, fall: number): void {
  for (const one of list) {
    one.gain.gain.cancelScheduledValues(at)
    one.gain.gain.setTargetAtTime(0, at, fall)
    for (const source of one.sources) stop(source, at + fall * 7)
  }
  list.length = 0
}

/** A bar of `layer`'s notes, written fresh. `d`: how busy (0 to 1); `k`: bars into the page; `odd`: the answering bar. */
function bar(layer: Layer, rng: () => number, chord: number[], d: number, k: number, odd: boolean): Note[] {
  const pick = <T>(list: T[]): T => list[Math.floor(rng() * list.length)]
  const busy = (p: number): boolean => rng() < p
  const out: Note[] = []
  switch (layer) {
    case 'pluck': {
      // A question (rising, ending away from home) then an answer (falling to a chord tone).
      const rhythm = pick([[0, 3, 6, 10], [2, 4, 7, 11, 14], [0, 6, 8, 12], [3, 6, 9, 12, 14], [0, 2, 7, 10, 12], [1, 4, 8, 13]])
      const notes = pool(chord, 64, 81)
      let i = Math.floor(notes.length * (odd ? 0.55 + rng() * 0.3 : 0.15 + rng() * 0.3))
      for (const step of rhythm) {
        if (!busy(0.55 + 0.45 * d) && step !== rhythm[0]) continue
        out.push({ step, midi: notes[Math.max(0, Math.min(notes.length - 1, i))], vel: 0.6 + 0.4 * rng() })
        i += odd ? -pick([1, 1, 2]) : pick([1, 1, 2, 3])
      }
      if (odd) out.push({ step: 15, midi: pick(tonesIn(chord, 62, 74)), vel: 0.5 })
      return out
    }
    case 'tick':
      for (let step = 0; step < 16; step++) {
        const on = step % 4 === 0 ? 1 : step % 2 === 0 ? 0.6 : 0.35
        if (step % 2 && !busy(d * 0.8)) continue
        if (!busy(0.88)) continue
        out.push({ step, midi: Math.floor(rng() * 7), vel: on * (0.7 + 0.3 * rng()) })
      }
      return out
    case 'heart': {
      const steps = k < 1 ? [0] : k < 2 || d < 0.45 ? [0, 8] : [0, 4, 8, 12]
      return steps.map((step, n) => ({ step, midi: 0, vel: (n % 2 ? 0.75 : 1) * (0.9 + 0.1 * rng()) }))
    }
    case 'bass': {
      const root = chord[0] < 45 ? chord[0] + 12 : chord[0]
      out.push({ step: 0, midi: root, vel: 1 })
      out.push({ step: pick([8, 10]), midi: busy(0.5) ? root + 7 : root, vel: 0.8 })
      if (busy(d * 0.7)) out.push({ step: pick([6, 14]), midi: root + pick([5, 7, 12]), vel: 0.55 })
      if (busy(d * 0.5)) out.push({ step: 3, midi: root, vel: 0.5 })
      return out
    }
    case 'marimba': {
      // A run up or down the pentatonic, then a couple of answering knocks.
      const notes = pool(chord, 67, 88)
      const runs = busy(0.3 + 0.5 * d) ? 2 : 1
      let at = pick([0, 2, 4])
      for (let r = 0; r < runs && at < 14; r++) {
        const up = busy(0.5) !== odd
        const len = 3 + Math.floor(rng() * (2 + 4 * d))
        let i = up ? Math.floor(rng() * 4) : notes.length - 1 - Math.floor(rng() * 4)
        for (let n = 0; n < len && at < 16; n++, at++) {
          out.push({ step: at, midi: notes[Math.max(0, Math.min(notes.length - 1, i))], vel: 0.55 + 0.35 * (n / len) + 0.1 * rng() })
          i += up ? pick([1, 1, 2]) : -pick([1, 1, 2])
        }
        at += pick([2, 3, 4])
      }
      if (at < 15) out.push({ step: Math.max(at, 12), midi: pick(tonesIn(chord, 69, 81)), vel: 0.7 })
      return out
    }
    case 'xylo': {
      const notes = pool(chord, 79, 96)
      for (const step of [pick([2, 3]), pick([6, 7]), pick([10, 11]), pick([13, 14])]) {
        if (!busy(0.35 + 0.5 * d)) continue
        const m = pick(notes)
        out.push({ step, midi: m, vel: 0.6 + 0.4 * rng() })
        if (busy(0.3) && step < 15) out.push({ step: step + 1, midi: notes[Math.min(notes.length - 1, notes.indexOf(m) + 1)], vel: 0.5 })
      }
      return out
    }
    case 'musicbox': {
      const tones = tonesIn(chord, 74, 93)
      const order = pick([[0, 1, 2, 3], [0, 2, 1, 3], [3, 2, 1, 0], [0, 3, 1, 2], [1, 2, 3, 2]])
      const every = d > 0.5 ? 2 : 4
      let n = 0
      for (let step = odd ? every : 0; step < 16; step += every) {
        if (!busy(0.7 + 0.3 * d)) continue
        out.push({ step, midi: tones[order[n++ % order.length] % tones.length] + (busy(0.12) ? 12 : 0), vel: 0.6 + 0.4 * rng() })
      }
      return out
    }
    case 'piano': {
      const low = chord[0] < 45 ? chord[0] + 12 : chord[0]
      out.push({ step: 0, midi: low, vel: 0.55 })
      const mid = tonesIn(chord, 57, 69)
      out.push({ step: pick([0, 1]), midi: pick(mid), vel: 0.45 })
      const melody = pool(chord, 66, 81)
      let i = Math.floor(rng() * melody.length)
      for (const step of pick([[4, 8, 12], [6, 8, 14], [4, 7, 10, 12], [8, 11, 12], [2, 6, 12]])) {
        if (!busy(0.6 + 0.4 * d)) continue
        out.push({ step, midi: melody[Math.max(0, Math.min(melody.length - 1, i))], vel: 0.5 + 0.4 * rng() })
        i += pick([-2, -1, 1, 2])
      }
      return out
    }
    case 'figure': {
      // The four-note figure (work list 160, our own, never anyone's tune): the chord's root, its fifth, its third an
      // octave up, the fifth again, in steady eighths, over and over. Thickened as the run builds: an octave above
      // joins from the middle of the run (d past 0.55), an octave below near its end (d past 0.8).
      const [, root, third, fifth] = chord
      const four = [root + 12, fifth + 12, third + 24, fifth + 12]
      for (let step = 0; step < 16; step += 2) {
        const m = four[(step / 2) % 4]
        out.push({ step, midi: m, vel: step % 8 === 0 ? 0.85 : 0.62 })
        if (d > 0.55) out.push({ step, midi: m + 12, vel: 0.32 })
        if (d > 0.8 && step % 4 === 0) out.push({ step, midi: m - 12, vel: 0.4 })
      }
      return out
    }
    case 'clock':
      // A clock's tick on every beat, the second of each pair a shade lower: time passing under everything.
      for (let step = 0; step < 16; step += 4) out.push({ step, midi: step % 8 === 0 ? 1 : 0, vel: step % 8 === 0 ? 0.9 : 0.7 })
      return out
    case 'organ':
    case 'strings':
      return out
  }
}

/** Write every layer's notes for the bar starting at `start`, from `from` (a sixteenth) on. */
function writeBar(s: Score, start: number, from: number): void {
  const page = s.page
  if (!page) return
  const k = Math.floor((start - page.since) / BAR + 0.01)
  const open = start - page.since
  if (!page.settled && open > 24) {
    // Left open a while: it settles, thinner and quieter, never stopping.
    page.settled = true
    for (const layer of LAYERS) s.gains[layer].gain.setTargetAtTime(s.want[layer] * 0.65, start, 2)
  }
  const d = Math.min(1, (0.25 + 0.6 * page.lift + 0.15 * Math.min(1, k / 3)) * (page.settled ? 0.6 : 1))
  const index = Math.round((start - s.origin) / BAR)
  for (const layer of LAYERS) {
    if (layer === 'strings' || layer === 'organ' || (s.want[layer] < 0.01 && start > s.tail[layer])) continue
    let notes = bar(layer, page.rng, page.chord, d, k, index % 2 === 1)
    let sig = JSON.stringify(notes.map((n) => [n.step, n.midi]))
    for (let again = 0; again < 6 && sig === s.last[layer] && layer !== 'heart' && layer !== 'tick' && layer !== 'figure' && layer !== 'clock'; again++) {
      notes = bar(layer, page.rng, page.chord, d, k, index % 2 === 1)
      sig = JSON.stringify(notes.map((n) => [n.step, n.midi]))
    }
    s.last[layer] = sig
    s.log?.push({ layer, bar: index, sig })
    for (const n of notes) {
      if (n.step < from) continue
      const swing = n.step % 2 ? STEP * 0.08 : 0
      play(s, layer, n.midi, start + n.step * STEP + swing + (page.rng() - 0.5) * 0.01, n.vel * (0.85 + 0.15 * d))
    }
  }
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

/** The big moments: a riser into a low hit, the strings swelling after. */
function hit(s: Score, at: number, loud: number): void {
  const { context } = s
  const source = context.createBufferSource()
  source.buffer = s.noise
  const f = context.createBiquadFilter()
  f.type = 'bandpass'
  f.Q.value = 1.2
  const lead = Math.min(0.9, Math.max(0.2, at - context.currentTime - 0.02))
  f.frequency.setValueAtTime(400, at - lead)
  f.frequency.exponentialRampToValueAtTime(4000, at)
  const g = context.createGain()
  g.gain.setValueAtTime(0, at - lead)
  g.gain.linearRampToValueAtTime(0.18 * loud, at - 0.01)
  g.gain.linearRampToValueAtTime(0, at + 0.02)
  source.connect(f).connect(g).connect(s.bus)
  source.start(at - lead, 0.2, lead + 0.05)
  track(s, source, at - lead)
  thump(s, s.dry, at, 0.9 * loud, 58, 31, 0.5, 0.45)
  hiss(s, s.bus, at, 0.25 * loud, 500, 0.7, 0.4, 0.12)
}

/**
 * The page `kind` (`at` of `of`) shows at `t`. With a `cue`, its reveal (cue.resolve) gets an accent; the opening
 * builds to it from nothing. Returns what each layer is asked for, for a reader of the numbers.
 */
export function turn(s: Score, kind: string, at: number, of: number, cue: Cue | null, t: number, level: number): Record<Layer, number> {
  const lift = of > 1 ? at / (of - 1) : 0.3
  const last = of > 1 && at === of - 1
  const texture = last ? 'figures' : MIX[kind] ? kind : 'lines'
  const chord = CHORD[chordName(at, of)]
  const first = !s.page
  s.turns++
  const reveal = t + (cue?.resolve ?? 0)
  const enter = t + (cue ? (cue.opening ? cue.resolve : cue.start) : 0)
  // The level: the whole run rising a little, page by page.
  s.master.gain.cancelScheduledValues(t)
  s.master.gain.setTargetAtTime(level * (0.78 + 0.22 * lift), t, first ? 0.15 : 0.8)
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
  s.page = { kind: texture, at, of, lift, chord, since: first ? s.origin : t, rng: chance(s.seed * 131 + s.turns * 7919 + word(kind)), settled: false }
  // The layers this page wants fade in over a second or two; the rest fade out, still playing until they are gone.
  const mix = MIX[texture]
  for (const layer of LAYERS) {
    let want = (mix[layer] ?? 0) * (0.72 + 0.28 * lift)
    // Under every page, the score's own spine (work list 160): the organ swelling, the figure from the second page on,
    // thickening, the clock ticking, all rising with the run.
    if (layer === 'organ') want = 0.35 + 0.65 * lift
    if (layer === 'figure') want = at === 0 ? 0 : 0.3 + 0.7 * lift
    if (layer === 'clock') want = 0.45 + 0.4 * lift
    if (layer === 'strings' && !last) want = Math.max(want, 0.45 * Math.max(0, lift - 0.45) / 0.55)
    if (layer === 'bass' && lift > 0.6 && !mix.bass) want = 0.25
    want *= SEAT[layer]
    const had = s.want[layer]
    s.want[layer] = want
    const g = s.gains[layer].gain
    g.cancelScheduledValues(t)
    if (first) g.setValueAtTime(0, t)
    g.setTargetAtTime(want, want > had ? enter : t, want > had ? FADE * (last && layer === 'strings' ? 2 : 1) : FADE * 1.2)
    if (want < had) s.tail[layer] = t + FADE * 6
  }
  // The bed (and the strings, if wanted) move to the new chord, the old breathing out as the new breathes in.
  const bright = 520 + 1300 * lift
  letGo(s.bed, first ? t : reveal, first ? 0.05 : 0.7)
  s.bed.push(chordVoices(s, chord, first ? enter : reveal - 0.2, 'bed', bright, first ? 0.9 : 0.6))
  letGo(s.strings, reveal, 0.8)
  if (s.want.strings > 0 || s.strings.length) s.strings.push(chordVoices(s, chord, reveal - 0.1, 'strings', 900 + 1800 * lift, last ? 1.4 : 0.8))
  // The organ moves to the new chord as slowly as a held chord on pipes can: the old dies away as the new swells.
  letGo(s.organ, first ? t : reveal, first ? 0.05 : 1.2)
  // On the opening the organ swells from the very start of the arrival, a long slow breath up to the stamp (tension).
  const swellFrom = first && cue?.opening ? t + cue.start : first ? enter : reveal - 0.3
  s.organ.push(organVoices(s, chord, swellFrom, 600 + 2200 * lift, first && cue?.opening ? Math.max(1.8, (reveal - swellFrom) / 2.5) : first ? 1.8 : last ? 2.4 : 1.4))
  // The accent on the reveal.
  if (cue?.opening) {
    // The opening's question: plucks rising over a quickening tick, from nothing to the stamp.
    const span = Math.max(0.2, cue.resolve - cue.start)
    const ask = [69, 74, 76, 83]
    ask.forEach((m, i) => play(s, 'pluck', m, t + cue.start + span * (i / ask.length), 0.35 + 0.15 * i))
    // A clock under the arrival, a tick a beat at first, quickening and louder toward the stamp: the build (work list
    // 131 and 160; the onboarding's arrival builds the same way under its fog).
    const ticks = Math.max(5, Math.round(span / 0.55))
    for (let i = 0; i < ticks; i++) play(s, 'clock', i % 2, t + cue.start + span * (1 - (1 - i / ticks) ** 1.6), 0.35 + 0.6 * (i / ticks))
    s.gains.clock.gain.setValueAtTime(SEAT.clock, t)
    s.gains.clock.gain.setTargetAtTime(s.want.clock, reveal + 0.3, FADE)
    s.gains.pluck.gain.setValueAtTime(SEAT.pluck * 0.8, t)
    s.gains.tick.gain.setValueAtTime(SEAT.tick * 0.8, t)
    s.gains.pluck.gain.setTargetAtTime(s.want.pluck, reveal + 0.3, FADE)
    s.gains.tick.gain.setTargetAtTime(s.want.tick, reveal + 0.3, FADE)
    hit(s, reveal, 0.55)
    play(s, 'bass', 50, reveal, 0.9)
    s.gains.bass.gain.setValueAtTime(SEAT.bass * 0.6, reveal - 0.01)
    chord.slice(1).forEach((m, i) => play(s, 'pluck', m + 12, reveal + i * 0.03, 0.6 - i * 0.08))
  } else if (cue) {
    if (last) hit(s, reveal, 1)
    // A strum of the new chord on the page's lead voice, soft, as the page lands.
    const lead = (Object.entries(mix) as [Layer, number][]).filter(([l]) => l !== 'tick' && l !== 'heart' && l !== 'strings').sort((a, b) => b[1] - a[1])[0]?.[0]
    if (lead) {
      const g = s.gains[lead].gain
      g.setTargetAtTime(s.want[lead], enter, FADE * 0.4)
      const tones = tonesIn(chord, lead === 'xylo' ? 79 : lead === 'musicbox' ? 74 : lead === 'bass' ? 45 : 62, 96).slice(0, last ? 4 : 3)
      tones.forEach((m, i) => play(s, lead, m, reveal + i * 0.035, (last ? 0.9 : 0.7) - i * 0.08))
    }
  }
  return { ...s.want }
}

/** Everything let go from `t` over `fall`: the master fades, notes not yet heard are dropped, the next turn starts afresh. */
export function release(s: Score, t: number, fall: number): void {
  s.master.gain.cancelScheduledValues(t)
  s.master.gain.setTargetAtTime(0, t, fall)
  for (const n of s.notes) if (n.at > t) stop(n.source, t)
  s.notes = []
  letGo(s.bed, t, fall)
  letGo(s.strings, t, fall)
  letGo(s.organ, t, fall)
  for (const layer of LAYERS) {
    s.gains[layer].gain.cancelScheduledValues(t)
    s.gains[layer].gain.setTargetAtTime(0, t, fall)
    s.want[layer] = 0
    s.tail[layer] = 0
  }
  s.page = null
}
