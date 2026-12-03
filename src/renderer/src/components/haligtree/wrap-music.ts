import { createElement, useEffect, useRef } from 'react'
import { haligtree, useLive, type Settings } from '@/lib/haligtree'
import { chime, recordingBytes } from '@/lib/sound'
import { Volume2, VolumeX } from '@/components/ui/icons'
import { Tip } from './ui'
import clockUrl from '@/assets/sounds/clock-watch-second.m4a'
import { advance, BAR, coda, LEVEL, release, scoreOf, turn, type Cue, type Kit } from './wrap-score'

export type { Cue }

/**
 * Wrapped's music, played live with Web Audio (wrap-score.ts): one score across all the pages on recorded instruments
 * released for any use (assets/score, CC0): a low organ holding each page's chord, a slow four-note figure, a quiet
 * clock, cellos swelling in as the run builds, a hit on the last page and silence after “Finish”.
 * Every reveal also tells the light behind the card to breathe (`haligtree:wrap-swell`, wrap-backdrop.tsx), music on
 * or off.
 *
 * It has its own switch (3 Dec, the owner: the app's sound control should not also control the digest's music): the
 * card's speaker, which is the `wrapMusic` setting, also in Settings › Sound as “Music in your digest”. The app's
 * Sounds switch and Volume leave it alone; they still rule the interface sounds, the digest's paper and stamp taps
 * included. Under test (HALIGTREE_QA_AWAY) nothing is ever made: no context, no nodes, no files fetched
 * (`haligtreeWrapMusic` says so for a probe). Closed, it fades out and its context is put to sleep.
 */

/** How far ahead the score is written, and how often: enough to ride over a busy moment, near enough to turn at once. */
const AHEAD = 1.2
const EVERY = 200

/** The recordings, by name (organ-48, cello-43, timpani...), fetched and decoded once, the first time music is wanted. */
const FILES: Record<string, string> = {
  clock: clockUrl,
  ...Object.fromEntries(Object.entries(import.meta.glob('../../assets/score/*.ogg', { eager: true, import: 'default' }) as Record<string, string>)
    .map(([path, url]) => [path.split('/').pop()!.replace('.ogg', ''), url]))
}
let kit: Promise<Kit> | null = null
const kitOf = (context: BaseAudioContext): Promise<Kit> => (kit ??= Promise.all(Object.entries(FILES).map(async ([name, url]) =>
  [name, await context.decodeAudioData(await recordingBytes(url))] as const)).then(Object.fromEntries))

type Rig = { context: AudioContext; score: ReturnType<typeof scoreOf>; timer: number; sleep: number }
let rig: Rig | null = null
/** Whether a context was ever made, for a probe: under test it must stay false. */
let made = false
;(window as unknown as { haligtreeWrapMusic?: () => unknown }).haligtreeWrapMusic = () => ({ made, playing: !!rig && rig.context.state === 'running' && !!rig.score.page })

/**
 * For a probe: the score written into an OfflineAudioContext (rendered into memory, never to a speaker, so a test
 * stays silent): an opening and a second page, and what came out (the loudest sample, which layers wrote notes, how
 * many organ voices hold the chord, how many clock ticks the arrival built with).
 */
;(window as unknown as { haligtreeWrapScore?: () => Promise<unknown> }).haligtreeWrapScore = async () => {
  const context = new OfflineAudioContext(2, 44100 * 10, 44100)
  const score = scoreOf(context, context.destination, await kitOf(context), true)
  turn(score, 0, 12, { opening: true, start: 0.3, resolve: 4 }, 0, 0.1)
  const opening = { organ: score.organ.length, clock: score.notes.length }
  advance(score, 6)
  turn(score, 1, 12, { opening: false, start: 0.06, resolve: 0.45 }, 6, 0.1)
  advance(score, 10)
  const sound = await context.startRendering()
  let peak = 0
  for (let c = 0; c < sound.numberOfChannels; c++) for (const v of sound.getChannelData(c)) peak = Math.max(peak, Math.abs(v))
  return { peak, opening, layers: [...new Set(score.log?.map((one) => one.layer))], figureBars: score.log?.filter((one) => one.layer === 'figure').length ?? 0 }
}

let rigging: Promise<Rig> | null = null
/** Whether music is wanted now: a hush while the recordings still load keeps them from starting. */
let wanted = false
function rigged(): Promise<Rig> {
  made = true
  return (rigging ??= (async () => {
    const context = new AudioContext()
    rig = { context, score: scoreOf(context, context.destination, await kitOf(context)), timer: 0, sleep: 0 }
    return rig
  })())
}

/** Play page `at` of `of`; with a `cue` its reveal is played, without one the music only comes in. */
async function sound(at: number, of: number, cue: Cue | null): Promise<void> {
  wanted = true
  const asked = performance.now()
  const one = await rigged()
  if (!wanted) return
  // The first time, the recordings take a moment to load: the cue is kept to the page's own clock.
  const late = (performance.now() - asked) / 1000
  if (cue && late > 0.05) cue = { ...cue, start: Math.max(0, cue.start - late), resolve: Math.max(0.05, cue.resolve - late) }
  const { context, score } = one
  clearTimeout(one.sleep)
  if (context.state === 'suspended') void context.resume()
  turn(score, at, of, cue, context.currentTime + 0.01, LEVEL)
  advance(score, context.currentTime + AHEAD)
  clearInterval(one.timer)
  one.timer = window.setInterval(() => advance(score, context.currentTime + AHEAD), EVERY)
}

/**
 * Seconds from `after` seconds from now to the score's next bar line, so a page turned on its own lands on it (work
 * list 147). 0 when no music is playing (its switch off, under test): the turn simply comes when the page is read.
 */
export function barLeft(after: number): number {
  const one = rig
  if (!one || one.context.state !== 'running' || !one.score.page) return 0
  const t = one.context.currentTime + after
  const k = Math.ceil((t - one.score.origin) / BAR - 0.001)
  return Math.max(0, one.score.origin + k * BAR - t)
}

/** The score's last word as the digest is finished (131's finish): one low hit on the next beat, then silence. */
export function finale(): void {
  const one = rig
  if (!one || one.context.state !== 'running' || !one.score.page) return
  coda(one.score, one.context.currentTime + 0.05)
  clearInterval(one.timer)
}

/** Faded out, every voice let go, and the context put to sleep once silent. */
function hush(fall = 0.35): void {
  wanted = false
  const one = rig
  if (!one) return
  clearInterval(one.timer)
  clearTimeout(one.sleep)
  release(one.score, one.context.currentTime, fall)
  one.sleep = window.setTimeout(() => void (one.context.state === 'running' && one.context.suspend()), fall * 7000)
}

let tasted = 0
/**
 * A taste of the music for Settings' switch: a page from late in a month's run comes in, is held a few seconds and
 * fades; `on` false stops a taste still playing. Never while a digest is open, never under test.
 */
export function musicSample(on = true): void {
  if (window.api.quiet || (rig?.score.page && !tasted)) return
  clearTimeout(tasted)
  tasted = 0
  if (!on) return void hush(0.5)
  void sound(6, 10, null).then(() => {
    if (!wanted) return
    tasted = window.setTimeout(() => ((tasted = 0), hush(0.8)), 4500)
  })
}

/**
 * The music for the page showing (`at` of `of`), and its speaker for the card's foot. Mounted with the foot,
 * so the music lives exactly as long as the pages are open. `cue`: when this page's reveal starts and lands, read as
 * the page shows.
 */
export function WrapMusic({ at, of, cue }: { page: string; at: number; of: number; cue: Cue }): React.JSX.Element {
  const settings = useLive(haligtree.settings, null as Settings | null)
  const on = settings?.wrapMusic !== false
  const allowed = !window.api.quiet && !!settings
  const cued = useRef(cue)
  cued.current = cue
  // The page whose reveal has been played: played once as it shows; the speaker turned on later only brings the music in.
  const asked = useRef<number | null>(null)
  useEffect(() => {
    if (!allowed || !on) return void hush()
    const fresh = asked.current !== at
    asked.current = at
    clearTimeout(tasted)
    tasted = 0
    void sound(at, of, fresh ? cued.current : null)
  }, [allowed, on, at, of])
  // Each reveal: the light behind the card breathes, whether the music is heard or not.
  useEffect(() => {
    const swell = setTimeout(() => window.dispatchEvent(new Event('haligtree:wrap-swell')), cued.current.resolve * 1000)
    return () => clearTimeout(swell)
  }, [at])
  // Closed: the music fades with the card.
  useEffect(() => () => hush(0.3), [])
  const label = on ? 'Music off' : 'Music on'
  // Shown as the setting says even under test, where nothing plays, so a probe can read the switch.
  const button = createElement('button', {
    type: 'button', 'data-wrap-music': on ? 'on' : 'off', 'aria-pressed': on, 'aria-label': label, disabled: !settings,
    onClick: () => {
      chime(on ? 'off' : 'on')
      void haligtree.setSettings({ wrapMusic: !on })
    },
    className: 'grid size-8 shrink-0 cursor-pointer place-items-center rounded-full transition-colors hover:text-foreground active:scale-[0.97] disabled:cursor-default disabled:opacity-25'
  }, createElement(on ? Volume2 : VolumeX, { className: 'size-4', strokeWidth: 1.8 }))
  return createElement(Tip, { label, side: 'bottom', children: button })
}
