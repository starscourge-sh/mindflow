import { INTRO_DELAY, INTRO_SECONDS, introRise } from '@/components/ui/grainient'
import crumpleUrl from '@/assets/sounds/paper-crumple.m4a'
import saidUrl from '@/assets/sounds/haligtree-said.mp3'
import foldUrl from '@/assets/sounds/paper-fold.m4a'
import pageUrl from '@/assets/sounds/page-turn.m4a'
import tickUrl from '@/assets/sounds/clock-tick.m4a'
import wallUrl from '@/assets/sounds/clock-wall.m4a'
import watchUrl from '@/assets/sounds/clock-watch.m4a'
// One tick of the pocket watch in a second of quiet: under a cinematic sound it ticks once a second, on the second.
import watchSecondUrl from '@/assets/sounds/clock-watch-second.m4a'
import deskUrl from '@/assets/sounds/clock-desk.m4a'
import alarmUrl from '@/assets/sounds/clock-alarm.m4a'
import saberOnUrl from '@/assets/sounds/saber-on.m4a'
import saberOffUrl from '@/assets/sounds/saber-off.m4a'
import sessionPulseUrl from '@/assets/sounds/session-pulse.m4a'
import sessionHeartbeatUrl from '@/assets/sounds/session-heartbeat.m4a'
import sessionTenseLoopUrl from '@/assets/sounds/session-tense-loop.m4a'
import sessionApproachingUrl from '@/assets/sounds/session-approaching.m4a'
import sessionBraamUrl from '@/assets/sounds/session-braam.m4a'
import sessionOminousUrl from '@/assets/sounds/session-ominous.m4a'
import sessionDroneUrl from '@/assets/sounds/session-drone.m4a'
import sessionGrandfatherUrl from '@/assets/sounds/session-grandfather.m4a'
import sessionMantelUrl from '@/assets/sounds/session-mantel.m4a'
import { markKeyed } from './motion'

/**
 * Small sounds for the things you do, synthesised on the spot the way
 * sensory-ui does it: no files, no latency, a few lines of Web Audio. A click
 * that sounds feels faster than one that does not, even with the same pixels.
 *
 * Each cue is a short run of notes on a soft triangle wave with a fast attack
 * and an exponential tail, quiet enough to sit under music. The Sounds setting
 * turns them all off. Not tied to reduced motion: a sound is not motion.
 */
let context: AudioContext | null = null
let enabled = true

/** The Sounds setting. */
export const soundOn = (on: boolean): void => {
  enabled = on
  if (!on) (quietBed(0.3), quietWind(0.3), scapeStop(0.3))
}
let volume = 1
/** The Volume setting, 0 to 1: every sound is scaled by it. */
export const setVolume = (level: number): void => {
  volume = Math.max(0, Math.min(1, level))
  if (bed) bed.out.gain.setTargetAtTime(volume, bed.context.currentTime, 0.1)
  // Mid-build, the build goes on at the new level, never jumping to full.
  if (scape) buildRest(scape, SCAPE_LEVEL * volume)
  if (!volume) scapeStop(0.3)
}

// `to` glides the pitch there over the note, and `swell` is how long it takes
// to come in: together, a sound that grows rather than strikes.
type Note = [frequency: number, delay: number, length?: number, level?: number, to?: number, swell?: number]

const CUES = {
  // Talk to type: the microphone opens, a soft rise; and closes, the same notes falling.
  listen: [[523, 0, 0.12, 0.022], [784, 0.06, 0.18, 0.02]],
  listened: [[784, 0, 0.12, 0.02], [523, 0.06, 0.2, 0.022]],
  // A light tick: switching a tab, moving to a section. Heard more than
  // anything else, so the quietest note here: low, short and soft.
  tap: [[1046, 0, 0.035, 0.03]],
  // A menu or panel unfolds: a quick upward flick, quieter than anything you do.
  open: [[988, 0, 0.04, 0.035], [1318, 0.025, 0.06, 0.035]],
  // A switch turned on climbs a fifth; turned off, it comes back down.
  on: [[523, 0, 0.07, 0.05], [784, 0.045, 0.1, 0.05]],
  off: [[784, 0, 0.07, 0.04], [523, 0.045, 0.1, 0.04]],
  // Undo: three quick steps back down, a rewind.
  undo: [[1046, 0, 0.05, 0.05], [880, 0.04, 0.05, 0.05], [698, 0.08, 0.1, 0.05]],
  // Redo: the same steps back up, quieter, as going forward is the lesser news.
  redo: [[698, 0, 0.05, 0.04], [880, 0.04, 0.05, 0.04], [1046, 0.08, 0.08, 0.04]],
  // A shape set down on a drawing: one round note and its fifth, a soft pop.
  pop: [[659, 0, 0.03, 0.035, 988, 0.002], [988, 0.02, 0.06, 0.025]],
  // Copy: the same high note twice, a duplicate.
  copy: [[1568, 0, 0.04, 0.045], [1568, 0.06, 0.05, 0.045]],
  // Pin: a note pressed down and held, a clip closing.
  pin: [[1175, 0, 0.04], [880, 0.03, 0.14]],
  // Unpinned: the clip let go, the same two notes the other way up, quieter.
  unpin: [[880, 0, 0.04, 0.035], [1175, 0.03, 0.07, 0.03]],
  // Search: one ping with a long tail, sonar going out.
  search: [[1318, 0, 0.45, 0.04]],
  // The side panel slides out (rising) or folds away (falling), low and soft.
  // Something opening out (the side panel, a taller box): a warm swell
  // that rises a fifth as it grows, two voices a fifth apart. Folding away is
  // the same, falling, and a little quieter.
  slide: [[196, 0, 0.36, 0.05, 294, 0.09], [294, 0.03, 0.34, 0.03, 440, 0.1]],
  fold: [[294, 0, 0.3, 0.04, 196, 0.05], [440, 0.02, 0.28, 0.025, 294, 0.06]],
  // A task written down: two light knocks, the second a fourth higher, so it rises and reads as taken. The same note
  // twice sounded like `nope`, the "uh-uh" (the owner, 5 Dec: "sounds like an error rather than success").
  noted: [[784, 0, 0.05], [1046, 0.07, 0.12]],
  // A theme kept: a small major chord, the room settled.
  settled: [[523, 0, 0.3, 0.045], [659, 0.03, 0.3, 0.045], [784, 0.06, 0.4, 0.045]],
  // Reading: a page turned.
  page: [[660, 0, 0.05, 0.03]],
  // Home's rows, and only them: a short airy flick that slides up, like a
  // card riffled past the thumb. Each dot the row passes is a softer one.
  riffle: [[880, 0, 0.06, 0.035, 1320], [1175, 0.04, 0.05, 0.025, 1568]],
  bead: [[1318, 0, 0.02, 0.008]],
  // Into reading: a book opened, three soft notes stepping up; out of it, down.
  read: [[440, 0, 0.16, 0.035], [554, 0.07, 0.16, 0.035], [659, 0.14, 0.26, 0.035]],
  unread: [[659, 0, 0.12, 0.03], [554, 0.06, 0.12, 0.03], [440, 0.12, 0.2, 0.03]],
  // A page joining the sidebar for the first time: one soft high note and the one above it, barely there.
  added: [[988, 0, 0.05, 0.022], [1318, 0.05, 0.12, 0.018]],
  // A capture sent: a quick rising pair, the "got it".
  send: [[587, 0, 0.12], [880, 0.06, 0.18]],
  // Done: a rising third, the small ta-da of a ticked box.
  done: [[660, 0, 0.14], [990, 0.07, 0.22]],
  // Resolve: a short cadence that comes home, dealt with.
  resolve: [[880, 0, 0.08], [784, 0.05, 0.08], [1046, 0.1, 0.22]],
  // Promote: one bright, ringing note, something kept.
  promote: [[880, 0, 0.1], [1320, 0.05, 0.3]],
  // Not allowed: the same low note twice, a soft "uh-uh". Already done, needs
  // something first, nothing to do it to.
  nope: [[196, 0, 0.07], [196, 0.1, 0.1]],
  // Let go: a falling pair, quieter.
  away: [[440, 0, 0.12], [330, 0.06, 0.18]],
  // A hint arrives: two soft bells, rare enough to be noticed.
  hint: [[1046, 0, 0.25], [1568, 0.09, 0.35]],
  // Getting ready to focus: a low note winding up a fourth, a breath in.
  windup: [[262, 0, 0.22, 0.04, 349, 0.05]],
  // A timer set from the box: two quick ticks, a clock wound.
  timer: [[1760, 0, 0.03, 0.04], [1320, 0.09, 0.03, 0.04], [988, 0.18, 0.2, 0.04]],
  // A session or timer run its course: a slow open chord, the bell at the end of a sit.
  finish: [[392, 0, 0.9, 0.045], [587, 0.12, 0.9, 0.04], [784, 0.24, 1.2, 0.035]],
  // Called off: one soft note sinking, nothing to celebrate and nothing wrong.
  called: [[466, 0, 0.5, 0.04, 349, 0.08]],
  // A note stuck on the desktop: a light press and a lift; taken down, the press alone.
  stick: [[988, 0, 0.05, 0.05], [1480, 0.05, 0.16, 0.04]],
  unstick: [[1480, 0, 0.05, 0.04], [988, 0.05, 0.12, 0.035]],
  // Reveal an answer in review.
  reveal: [[740, 0, 0.12]],
  // The four grades, a little scale: "again" sinks, "hard" is one low note,
  // "good" steps up, "easy" runs up three.
  again: [[349, 0, 0.14, 0.045, 294, 0.01]],
  hard: [[440, 0, 0.1, 0.045]],
  good: [[523, 0, 0.06, 0.045], [659, 0.045, 0.1, 0.04]],
  easy: [[587, 0, 0.05, 0.04], [784, 0.04, 0.05, 0.04], [1046, 0.08, 0.14, 0.035]],
  // A row moved in your own order: a short slide of two close notes.
  shift: [[698, 0, 0.05, 0.04], [784, 0.035, 0.07, 0.04]],
  // Picked up to drag: one small note lifting. Let go where it was: one soft
  // low note, nothing changed.
  lift: [[587, 0, 0.05, 0.03, 784, 0.01]],
  stay: [[392, 0, 0.07, 0.03]],
  // Rows gathered into a group: two notes sliding in to meet on a third, a
  // bundle tied. Separated: the same notes leaving the middle, softer.
  gather: [[523, 0, 0.07, 0.035, 587, 0.01], [880, 0.02, 0.07, 0.03, 784, 0.01], [659, 0.08, 0.16, 0.035]],
  separate: [[659, 0, 0.06, 0.03], [587, 0.05, 0.1, 0.025, 523, 0.01], [784, 0.05, 0.1, 0.025, 880, 0.01]],
  // A card carried to another column: a warm glide across, then the landing.
  move: [[523, 0, 0.07, 0.04, 698, 0.01], [784, 0.06, 0.1, 0.035]],
  // A tag put on: a small rising third, a label pressed on. Taken off: the
  // same third falling, softer.
  tag: [[659, 0, 0.045, 0.04], [831, 0.035, 0.08, 0.035]],
  untag: [[831, 0, 0.045, 0.03], [659, 0.035, 0.07, 0.025]],
  // A heading folded under its title: two notes stepping down, a page tucked
  // in. Unfolded: stepping up. Shorter than a panel, which is a bigger thing.
  tuck: [[659, 0, 0.04, 0.03], [494, 0.03, 0.06, 0.025]],
  untuck: [[494, 0, 0.04, 0.025], [659, 0.03, 0.06, 0.03]],
  // Quick Look: a picture lifted up close with a soft glide up, set back with
  // the glide down. A click to zoom is a short glide in or out.
  look: [[440, 0, 0.12, 0.035, 659, 0.02], [880, 0.06, 0.1, 0.02]],
  unlook: [[659, 0, 0.1, 0.03, 440, 0.01]],
  zoomin: [[587, 0, 0.06, 0.03, 880, 0.005]],
  zoomout: [[880, 0, 0.06, 0.03, 587, 0.005]],
  // A note changes kind: two notes a fourth apart, a label swapped.
  retag: [[587, 0, 0.07, 0.05], [784, 0.05, 0.12, 0.05]],
  // Archived: a soft low lid closing, slower than a discard.
  shelve: [[392, 0, 0.16, 0.05, 294, 0.02], [262, 0.08, 0.24, 0.04]],
  // Out of the archive: the same lid lifting.
  unshelve: [[262, 0, 0.12, 0.04], [392, 0.06, 0.2, 0.05]],
  // An older version brought back: a rewind with a landing.
  rewind: [[880, 0, 0.04, 0.04], [740, 0.03, 0.04, 0.04], [587, 0.06, 0.04, 0.04], [784, 0.11, 0.2, 0.05]],
  // Files saved to a folder: three quick drops that land high. Falling all the way, it was `undo` note for note.
  saved: [[880, 0, 0.04, 0.04], [698, 0.05, 0.04, 0.04], [1175, 0.1, 0.12, 0.04]],
  // Pointing at a pile on Files: covers fanned by a thumb, two airy high notes brushed upward, barely there.
  fan: [[1568, 0, 0.035, 0.012, 1760, 0.004], [2093, 0.025, 0.05, 0.009, 2349, 0.006]],
  // A day's page opened: a soft morning fifth.
  day: [[440, 0, 0.2, 0.04, 466, 0.02], [659, 0.06, 0.3, 0.035]],
  // A note opened in its own window: a quick rising pop.
  window: [[784, 0, 0.04, 0.04], [1175, 0.03, 0.1, 0.04]],
  // And back into the main window: the same pop, falling, settling into place.
  homeward: [[1175, 0, 0.04, 0.035], [784, 0.03, 0.14, 0.04]],
  // A piece reaches its word aim: the milestone's chord without its knocks, softer, once.
  aimed: [[523, 0, 0.55, 0.03], [659, 0.05, 0.55, 0.028], [784, 0.1, 0.6, 0.028], [1046, 0.16, 0.7, 0.022]],
  // Nothing left rotting: an open major chord, rolled slowly, all clear.
  clear: [[392, 0, 0.5, 0.04], [494, 0.06, 0.5, 0.04], [587, 0.12, 0.55, 0.04], [784, 0.18, 0.7, 0.04]],
  // A memory arrives: one low bell, then the same an octave up, softly.
  memory: [[523, 0, 0.4, 0.04], [1046, 0.14, 0.5, 0.03]],
  // A recap's last page: a rising arpeggio that lands.
  wrapped: [[523, 0, 0.12], [659, 0.08, 0.12], [784, 0.16, 0.12], [1046, 0.24, 0.4]],
  // A wrap offered in the corner: a postcard through the door, a soft low tap and the fifth above it, held.
  post: [[392, 0, 0.08, 0.035], [587, 0.1, 0.5, 0.03, undefined, 0.06]],
  // A task put off to a later list: a note drifting down and away, unhurried.
  later: [[587, 0, 0.18, 0.04, 494, 0.02], [392, 0.1, 0.3, 0.035]],
  // Arriving in another book (the sandbox, or back to your own): a place unlocked, four notes climbing a major
  // chord to the octave, unhurried, the last one held. Never a rip: nothing was torn or lost.
  arrive: [[523, 0, 0.22, 0.04], [659, 0.09, 0.22, 0.04], [784, 0.18, 0.26, 0.04], [1047, 0.29, 0.6, 0.045]],
  // Another scene: two soft open fifths, slow to arrive, like a view clearing.
  scene: [[392, 0, 0.6, 0.03, undefined, 0.12], [587, 0.12, 0.7, 0.025, undefined, 0.14]],
  // The day's review queue finished: the last grade answered by a soft
  // descending third and its root, a book closed rather than a bell rung.
  reviewed: [[784, 0, 0.3, 0.035], [659, 0.1, 0.35, 0.035], [523, 0.2, 0.7, 0.04]],
  // Held as a question: an open fourth that swells in and is left unresolved,
  // a thing set down to be carried rather than finished.
  hold: [[392, 0, 0.5, 0.04, undefined, 0.06], [523, 0.08, 0.6, 0.035, undefined, 0.08]],
  // A clue dropped in: one small high note, like a pebble into a jar.
  clue: [[1175, 0, 0.06, 0.04], [1568, 0.04, 0.12, 0.03]],
  // Got it: the held fourth finally resolves, up to the octave.
  answered: [[392, 0, 0.18, 0.04], [523, 0.07, 0.18, 0.04], [784, 0.14, 0.5, 0.045]],
  // Let go: the same fourth, sinking softly away.
  release: [[523, 0, 0.3, 0.035, 440, 0.03], [392, 0.1, 0.5, 0.03, 330, 0.04]],
  // A session's recap written into the task's log: a soft low knock and the
  // note above it, a line added at the bottom of a ledger.
  logged: [[440, 0, 0.08, 0.045], [587, 0.06, 0.18, 0.04]],
  // A capture tidied and left behind: a light upward brush, a page smoothed flat.
  tidy: [[880, 0, 0.05, 0.035], [1175, 0.035, 0.09, 0.03]],
  // Set aside for deciding day: a soft low note and its fifth, put down to pick up later.
  back: [[440, 0, 0.14, 0.04, undefined, 0.01], [659, 0.06, 0.24, 0.035]],
  // The tidy pass begun: a light brush upward, sleeves rolled.
  sweep: [[659, 0, 0.1, 0.03, 988, 0.02], [1318, 0.07, 0.12, 0.02]],
  // The tidy pass finished: a small rising triad, all in order.
  tidied: [[659, 0, 0.18, 0.035], [784, 0.07, 0.2, 0.035], [988, 0.14, 0.4, 0.035]],
  // Weighing it up: two notes a step apart, back and forth, undecided.
  weigh: [[587, 0, 0.08, 0.04], [659, 0.07, 0.08, 0.04], [587, 0.14, 0.14, 0.035]],
  // The decide pass begun: two low notes a fourth apart, a breath before choosing.
  sift: [[294, 0, 0.12, 0.04], [392, 0.08, 0.18, 0.035]],
  // The decide pass finished: the same low notes, landing on their octave.
  sifted: [[294, 0, 0.12, 0.04], [392, 0.07, 0.12, 0.04], [587, 0.14, 0.36, 0.035]],
  // Decided: a low fifth set down firmly, a gavel rather than a bell.
  decided: [[196, 0, 0.12, 0.05], [294, 0.05, 0.35, 0.05]],
  // An experiment started: a bubble rising, two quick notes going up.
  trial: [[659, 0, 0.05, 0.04, 880, 0.04], [988, 0.05, 0.12, 0.035]],
  // A finding written down: three notes landing on a sixth, open but settled.
  finding: [[523, 0, 0.1, 0.04], [659, 0.06, 0.1, 0.04], [880, 0.12, 0.3, 0.04]],
  // Another name for a note: a soft echo of one note an octave up.
  alias: [[784, 0, 0.06, 0.035], [1568, 0.05, 0.1, 0.025]],
  // Kept in view: a pin's two notes, softer and lower, for a question.
  watch: [[880, 0, 0.05, 0.035], [659, 0.04, 0.16, 0.035]],
  // A milestone: two quick knocks and a held chord with a bright note on
  // top, a small "ba-da-da". Rare by design, so it can be the boldest here.
  cheer: [[784, 0, 0.06, 0.045], [784, 0.08, 0.06, 0.045], [523, 0.18, 0.7, 0.04], [659, 0.18, 0.7, 0.035], [1046, 0.19, 0.8, 0.04], [1568, 0.3, 0.6, 0.02]],
  // A goal set: a low note and its fifth, then the octave held, a flag planted far off.
  goal: [[262, 0, 0.16, 0.045], [392, 0.08, 0.2, 0.04], [523, 0.18, 0.6, 0.04, undefined, 0.04]],
  // A log against a goal: two soft steps forward, the second a tone higher.
  mark: [[587, 0, 0.07, 0.04], [659, 0.09, 0.14, 0.04]],
  // A week or a month turned over: a page, slower and lower than a day's.
  season: [[330, 0, 0.3, 0.035, 349, 0.03], [494, 0.08, 0.4, 0.03]],
  // A pomodoro round over and its break begun: a slow falling third and a
  // soft low note held, the opposite of the bell that starts work again.
  rest: [[659, 0, 0.5, 0.035], [523, 0.16, 0.6, 0.035], [392, 0.34, 1, 0.03, undefined, 0.08]],
  // Ten more minutes on a session: a crown wound two clicks and a small lift, more time given.
  more: [[880, 0, 0.03, 0.035], [1175, 0.06, 0.03, 0.035], [1318, 0.12, 0.2, 0.035, 1568, 0.02]],
  // A break begins: high, airy notes rising like a wind chime, softer than any work sound.
  breakIn: [[1046, 0, 0.45, 0.024], [1318, 0.08, 0.45, 0.021], [1568, 0.16, 0.55, 0.018], [2093, 0.27, 0.8, 0.012]],
  // A break over: a bright little call up a sixth, back to it, cheerful rather than an alarm.
  breakOut: [[784, 0, 0.08, 0.032], [1046, 0.09, 0.08, 0.032], [1318, 0.18, 0.45, 0.03], [1568, 0.19, 0.55, 0.016]],
  // Go again: the wind-up of a start and a bright note on top, the same thing once more.
  anew: [[392, 0, 0.14, 0.04, 523, 0.02], [659, 0.1, 0.08, 0.035], [784, 0.17, 0.26, 0.035]],
  // Time's up and not yet answered: one soft bell, then two, a tap on the shoulder.
  nudge: [[1318, 0, 0.4, 0.024], [988, 0.14, 0.5, 0.02]],
  nudgeMore: [[1318, 0, 0.35, 0.03], [988, 0.13, 0.4, 0.026], [1318, 0.42, 0.35, 0.03], [988, 0.55, 0.6, 0.026]],
  tick: [[1568, 0, 0.025, 0.035], [784, 0.004, 0.03, 0.02]],
  // A picture taken (a selfie, a screenshot): a soft two-part click, the shutter opening and closing.
  // The welcome's pointer: a press as it starts to select, and the words leaning into italics, a small lift up a step.
  select: [[1175, 0, 0.025, 0.018]],
  slant: [[880, 0, 0.16, 0.022, 988, 0.02]],
  shutter: [[1760, 0, 0.018, 0.03, 1318], [988, 0.05, 0.03, 0.028, 784]]
} satisfies Record<string, Note[]>

export type Cue = keyof typeof CUES

/**
 * One soft note from a pentatonic scale, by step: how a row of choices can
 * each have a voice of its own (each theme in the theme menu) and still sound
 * like they belong together.
 */
export function step(n: number): void {
  if (!often()) return
  const SCALE = [523, 587, 659, 784, 880]
  const octave = Math.floor(n / SCALE.length)
  play([[SCALE[((n % SCALE.length) + SCALE.length) % SCALE.length] * 2 ** octave, 0, 0.12, 0.035]])
}

// The sounds heard all the time: a tab, a page, a dot, a step. The clicks are too.
const OFTEN = new Set<Cue>(['tap', 'page', 'bead'])

/** Told of each cue as it is asked for, sounds on or off: what was just done, for a page's hint that teaches it (page-hint.tsx). */
const cueListeners = new Set<(cue: Cue) => void>()
export const onCue = (listen: (cue: Cue) => void): (() => void) => (cueListeners.add(listen), () => void cueListeners.delete(listen))

let hushedUntil = -Infinity
/**
 * One answer for one action: for `ms` after an Undo's own sound, the cues the
 * undone thing plays as it puts itself back (unshelve, undo again) stay quiet.
 */
export const quietFor = (ms: number): void => void (hushedUntil = performance.now() + ms)

/** Every cue asked for, played or not (silent tests, Sounds off), newest last: what a probe reads to know none was. */
const askedCues: string[] = []
;(window as unknown as { haligtreeCued?: string[] }).haligtreeCued = askedCues
/**
 * A soft note that climbs a step at a time as something carried nears a place that will take it (the Bin, split-drop.tsx):
 * step 1 to 3, a third apart, held by the same rules as any frequent cue (Sounds off, silent tests, a burst).
 */
export function nearing(step: number): void {
  if (askedCues.push(`nearing:${step}`) > 50) askedCues.shift()
  if (held() || performance.now() < hushedUntil || !often()) return
  play([[330 * Math.pow(2, (step * 4) / 12), 0, 0.09, 0.018]] as Note[])
}

export function chime(cue: Cue): void {
  if (askedCues.push(cue) > 50) askedCues.shift()
  if (held()) return
  for (const listen of cueListeners) listen(cue)
  if (performance.now() < hushedUntil) return
  if (OFTEN.has(cue) && !often()) return
  chimedAt = performance.now()
  if (!OFTEN.has(cue)) spokeAt = chimedAt
  play(CUES[cue] as Note[])
  // Heard by name too, for the QA runs, only when it could play.
  if (enabled && volume) hear(`cue:${cue}`)
}

/**
 * A menu or popover panel's small sound as it appears, as its ref: once, on
 * open (the wrapper is mounted with every row that has a menu, the panel only
 * on open). Closing is silent, like putting a thing down. `openCue` also marks
 * a panel opened from the keys, so it shows at once (lib/motion.ts); the
 * editor's own menus take `openChime`, the sound alone.
 */
// Once per panel: React's development checks attach a ref twice to the same node, and the open sound played twice.
const cued = new WeakSet<HTMLElement>()
export const openChime = (node: HTMLElement | null): void => void (node && !cued.has(node) && (cued.add(node), chime('open')))
export const openCue = (node: HTMLElement | null): void => void (node && !cued.has(node) && (cued.add(node), chime('open'), markKeyed(node)))

let chimedAt = -Infinity
/** When a row's press last ticked: the move it makes says nothing on top. */
let tickedAt = -Infinity
export const tickedWithin = (ms: number): boolean => performance.now() - tickedAt < ms
/** When a cue of its own (not a tap or a step) last played: a page turn right behind one is the same action heard twice. */
let spokeAt = -Infinity
/** Whether a cue played in the last `ms`: an answer that follows an action stays quiet when the action already spoke. */
export const chimedWithin = (ms: number): boolean => performance.now() - chimedAt < ms

/** A key held down and repeating: one sound for the press, none for the repeats. */
function held(): boolean {
  const event = window.event
  return event instanceof KeyboardEvent && event.type === 'keydown' && event.repeat
}

let oftenAt = -Infinity
let keysAt = -Infinity
/**
 * Whether an everyday sound may play now: never two within 70ms, never while
 * a key repeats, and from a run of quick key presses (j j j down a list) only
 * the first, until the keys rest for a quarter of a second.
 */
function often(): boolean {
  if (held()) return false
  const now = performance.now()
  const event = window.event
  if (event instanceof KeyboardEvent && event.type === 'keydown') {
    const burst = now - keysAt < 250
    keysAt = now
    if (burst) return false
  }
  if (now - oftenAt < 70) return false
  oftenAt = now
  return true
}

/**
 * The one way in to the speakers: nothing while sounds are off or the volume
 * is down, otherwise the page's single audio context, awake.
 */
function audio(): AudioContext | null {
  if (!enabled || !volume) return null
  context ??= new AudioContext()
  // A context made before any click starts suspended; resuming is free after.
  if (context.state === 'suspended') void context.resume()
  return context
}

/** One of Calm's notes: rounded in, two voices and a little of the octave below, the glare off, a breath of room. */
function fullNote(context: AudioContext, at: number, frequency: number, to: number | undefined, length: number, peak: number, swell: number, full: NonNullable<(typeof FULL)[keyof typeof PACKS]>): void {
  const level = context.createGain()
  level.gain.setValueAtTime(0.0001, at)
  level.gain.linearRampToValueAtTime(Math.max(0.0002, peak), at + swell)
  level.gain.exponentialRampToValueAtTime(0.0001, at + length)
  const dark = context.createBiquadFilter()
  dark.type = 'lowpass'
  dark.frequency.value = full.cutoff
  dark.Q.value = 0.4
  dark.connect(level)
  level.connect(context.destination)
  const wet = context.createGain()
  wet.gain.value = full.room
  level.connect(wet).connect(room(context))
  for (const [ratio, cents, share] of [[1, -full.detune, 0.5], [1, full.detune, 0.5], [0.5, 0, full.body]] as const) {
    const tone = context.createOscillator()
    tone.type = 'sine'
    tone.detune.value = cents
    tone.frequency.setValueAtTime(frequency * ratio, at)
    if (to) tone.frequency.exponentialRampToValueAtTime(to * ratio, at + length)
    const part = context.createGain()
    part.gain.value = share
    tone.connect(part).connect(dark)
    tone.start(at)
    tone.stop(at + length + 0.05)
  }
}

function play(notes: Note[]): void {
  const context = audio()
  if (!context) return
  const start = context.currentTime
  const sound = PACKS[pack]
  // Square and saw are loud for their level; they are brought down to match.
  const loud = sound.osc === 'square' || sound.osc === 'sawtooth' ? 0.45 : 1
  const full = FULL[pack]
  for (const [frequency, delay, length = 0.18, peak = 0.07, to, swell = 0.004] of notes) {
    const at = start + delay
    if (full) {
      fullNote(context, at, frequency * sound.pitch, to ? to * sound.pitch : undefined, length * sound.decay, peak * sound.gain * volume, Math.max(swell, full.swell), full)
      continue
    }
    const tone = context.createOscillator()
    const level = context.createGain()
    tone.type = sound.osc
    tone.frequency.setValueAtTime(frequency * sound.pitch, at)
    if (to) tone.frequency.exponentialRampToValueAtTime(to * sound.pitch, at + length * sound.decay)
    level.gain.setValueAtTime(0.0001, at)
    level.gain.linearRampToValueAtTime(Math.max(0.0002, peak * sound.gain * loud * volume), at + swell)
    level.gain.exponentialRampToValueAtTime(0.0001, at + length * sound.decay)
    // A glide is kept warm: its brightness taken off above a soft corner.
    const warm = to ? context.createBiquadFilter() : null
    if (warm) {
      warm.type = 'lowpass'
      warm.frequency.value = 1400
      warm.Q.value = 0.5
      tone.connect(warm).connect(level).connect(context.destination)
    } else tone.connect(level).connect(context.destination)
    tone.start(at)
    tone.stop(at + length * sound.decay + 0.02)
  }
}

/**
 * sensory-ui's clicks, to its own recipe: a few milliseconds of white noise
 * with an exponential decay, through a bandpass, under a quiet tone at the
 * same pitch, all bent by the chosen pack.
 */
// Heard dozens of times a minute, so kept low, dark and short: felt more
// than heard, like a key's travel rather than a bell.
const CLICKS = {
  // Hovering a row: sensory-ui's "subtle", the gentlest of the three.
  soft: { duration: 0.006, frequency: 2200, q: 2, volume: 0.1, decay: 16, ease: [0.42, 0, 0.58, 1] as const },
  // Scrolling: its "tap", the "tock" in its button demo.
  tock: { duration: 0.006, frequency: 2000, q: 2, volume: 0.09, decay: 18, ease: [0.42, 0, 0.58, 1] as const },
  // Hovering a rot card, something asking for you: lower and rounder, a knock.
  // Kept below the press's tick, like every hover sound: passing over
  // something must never sound as if it had been clicked.
  knock: { duration: 0.012, frequency: 1100, q: 2, volume: 0.1, decay: 45, ease: [0.42, 0, 0.58, 1] as const },
  // Something carried crossing a group's or folder's edge: lower and fuller than the tick between rows.
  edge: { duration: 0.014, frequency: 1250, q: 2.2, volume: 0.17, decay: 38, ease: [0.42, 0, 0.58, 1] as const },
  // Opening a note: its "confirm", a little brighter than the hover.
  tick: { duration: 0.008, frequency: 2800, q: 3, volume: 0.14, decay: 24, ease: [0.42, 0, 0.58, 1] as const },
  // Brutal chosen in Settings: a low, heavy block dropped. Pressed only:
  // pointing at it is silent, or hovering would sound like choosing.
  slam: { duration: 0.04, frequency: 300, q: 1.2, volume: 0.34, decay: 110, ease: [0.42, 0, 0.58, 1] as const },
  // Paper chosen: a page turned, a soft dry brush of noise.
  leaf: { duration: 0.09, frequency: 1800, q: 0.6, volume: 0.12, decay: 1400, ease: [0.42, 0, 0.58, 1] as const },
  // A pen put to a drawing: a dry, bright scratch, once a stroke.
  scratch: { duration: 0.07, frequency: 4200, q: 0.9, volume: 0.07, decay: 900, ease: [0.42, 0, 0.58, 1] as const },
  // A sticky set down: a short, soft slap of a card pressed flat with the palm, low and over at once.
  slap: { duration: 0.018, frequency: 650, q: 0.7, volume: 0.24, decay: 70, ease: [0.42, 0, 0.58, 1] as const },
  // The welcome's seal pressed on its last page: a low, soft thud of a stamp on paper, felt more than heard.
  thud: { duration: 0.035, frequency: 170, q: 0.8, volume: 0.32, decay: 90, ease: [0.42, 0, 0.58, 1] as const },
  // The eraser: lower and duller, rubber on paper.
  rub: { duration: 0.11, frequency: 1300, q: 0.7, volume: 0.09, decay: 1600, ease: [0.42, 0, 0.58, 1] as const }
}
/**
 * sensory-ui's nine packs, from its published table: the waveform under each
 * sound, and how each pack bends the pitch, the resonance, the length and the
 * level. Every cue plays through whichever pack is chosen in Settings.
 */
export const PACKS = {
  soft: { label: 'Soft', feel: 'Warm and rounded, felt mallets on soft pads', osc: 'sine', pitch: 0.8, q: 1, decay: 1.5, gain: 0.7 },
  aero: { label: 'Aero', feel: 'Airy and breathy, wind through chimes', osc: 'sine', pitch: 1, q: 2, decay: 1, gain: 0.9 },
  organic: { label: 'Organic', feel: 'Natural and wooden, marimba and wood blocks', osc: 'triangle', pitch: 0.9, q: 3, decay: 1.3, gain: 0.85 },
  glass: { label: 'Glass', feel: 'Crystalline and bright, struck glass or bells', osc: 'sine', pitch: 1.8, q: 10, decay: 1.2, gain: 0.75 },
  minimal: { label: 'Minimal', feel: 'Clean and sparse, pure tones only', osc: 'sine', pitch: 1, q: 1, decay: 0.8, gain: 0.4 },
  crisp: { label: 'Crisp', feel: 'Sharp and defined, good headphones', osc: 'triangle', pitch: 1.1, q: 4, decay: 0.6, gain: 1 },
  retro: { label: 'Retro', feel: 'Analog synth, vintage and warm', osc: 'square', pitch: 0.85, q: 2, decay: 1.1, gain: 0.8 },
  arcade: { label: 'Arcade', feel: '8-bit chiptune, square waves, punchy', osc: 'square', pitch: 1.5, q: 8, decay: 0.5, gain: 1 },
  industrial: { label: 'Industrial', feel: 'Metallic and mechanical', osc: 'sawtooth', pitch: 0.7, q: 12, decay: 0.6, gain: 1.2 },
  // The one pack the player itself plays differently (FULL, below): every other pack is the same quick tap in another wave.
  calm: { label: 'Calm', feel: 'Rounded and quiet, clean the way a Mac’s own sounds are', osc: 'sine', pitch: 1, q: 1, decay: 1, gain: 0.75 }
} as const

/**
 * Calm's way of sounding, after Apple's and Arc's: each note rounded off at
 * the start (a few ms, no click), two voices a hair apart and a touch of the
 * octave below so it sounds full rather than thin, the glare taken off above,
 * and only a breath of room. The clicks become small rounded taps, not noise.
 */
const FULL: Partial<Record<keyof typeof PACKS, { swell: number; cutoff: number; body: number; detune: number; room: number; tap: number }>> = {
  calm: { swell: 0.008, cutoff: 3200, body: 0.22, detune: 3, room: 0.12, tap: 700 }
}
/** A small room's tail, made once: a second of dark noise dying away. */
let roomTail: ConvolverNode | null = null
function room(context: BaseAudioContext): ConvolverNode {
  if (roomTail && roomTail.context === context) return roomTail
  const seconds = 1.1
  const length = Math.floor(context.sampleRate * seconds)
  const impulse = context.createBuffer(2, length, context.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel)
    let last = 0
    for (let i = 0; i < length; i++) {
      // Smoothed noise is darker noise: the room has no glare.
      last = last * 0.82 + (Math.random() * 2 - 1) * 0.18
      data[i] = last * Math.pow(1 - i / length, 3)
    }
  }
  roomTail = context.createConvolver()
  roomTail.buffer = impulse
  roomTail.connect(context.destination)
  return roomTail
}
export type PackName = keyof typeof PACKS
let pack: PackName = 'soft'

/** The Sound pack setting. */
export const setPack = (name: string): void => {
  if (name in PACKS) pack = name as PackName
}

/** Play with another pack for a moment: how Settings previews one. */
export function withPack(name: PackName, play: () => void): void {
  const was = pack
  pack = name
  play()
  pack = was
}

export type ClickName = keyof typeof CLICKS
export function click(name: ClickName): void {
  if (!enabled || !volume || !often()) return
  const context = audio()
  if (!context) return
  // Heard by name too, for the QA runs (qa/hover-sounds.mjs).
  hear(`click:${name}`)
  const tune = CLICKS[name]
  const SOFT = PACKS[pack]
  const t = context.currentTime
  const level = Math.max(0.002, tune.volume * SOFT.gain * volume)
  const duration = tune.duration * SOFT.decay
  const frequency = tune.frequency * SOFT.pitch
  // Calm: no tick of noise, a small rounded tap, like a key on a Mac's own keyboard sound.
  const full = FULL[pack]
  if (full) return fullNote(context, t, Math.min(full.tap, frequency / 3), undefined, Math.max(0.045, duration * 5), level * 0.7, 0.003, full)

  const length = Math.floor(context.sampleRate * duration)
  const buffer = context.createBuffer(1, length, context.sampleRate)
  const data = buffer.getChannelData(0)
  const tau = (tune.decay / context.sampleRate) * SOFT.decay
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / context.sampleRate / tau)
  const noise = context.createBufferSource()
  noise.buffer = buffer
  const filter = context.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = frequency
  filter.Q.value = tune.q * SOFT.q
  const gain = context.createGain()
  gain.gain.value = level
  noise.connect(filter).connect(gain).connect(context.destination)
  noise.start(t)

  const tone = context.createOscillator()
  tone.type = SOFT.osc
  tone.frequency.value = frequency
  const envelope = context.createGain()
  envelope.gain.setValueAtTime(0.001, t)
  envelope.gain.linearRampToValueAtTime(level * 0.3, t + 0.001)
  envelope.gain.exponentialRampToValueAtTime(0.001, t + duration * 1.5)
  tone.connect(envelope).connect(context.destination)
  tone.start(t)
  tone.stop(t + duration * 1.5 + 0.01)
}

/**
 * The tick everywhere, from two listeners on the whole page rather than one
 * per list: once each time the pointer arrives on a row or a card that names
 * its own sound, and once for every 60 or so pixels any scrolling area
 * travels, like the detents of a wheel. Plain buttons are quiet to pass over:
 * they speak when pressed. Installed once per window.
 */
export function installTicks(): () => void {
  let over: Element | null = null
  // Only a hand on the mouse makes a sound. A list redrawing, a menu opening
  // or a page scrolling slides things under a still pointer, and the browser
  // calls that "pointer over" too: without this, ticks came from nowhere.
  let movedAt = 0
  const onMove = (event: PointerEvent): void => {
    if (event.movementX || event.movementY) movedAt = event.timeStamp
  }
  // A press that opened something (⌘K's result, a menu's choice) takes the
  // thing pressed away and slides the page under a pointer that has not moved
  // since: that is the page's doing, heard as its own sound, not a hover too.
  let pressedAt = -Infinity
  const onPress = (event: PointerEvent): void => {
    pressedAt = event.timeStamp
  }
  // The same for scrolling: a detent is felt only when you turned the wheel
  // or dragged, not when the list scrolled itself to follow the cursor.
  let wheelAt = -Infinity
  const onWheel = (event: Event): void => {
    wheelAt = event.timeStamp
  }
  const onOver = (event: PointerEvent): void => {
    const at = event.target as Element | null
    // Not here: the Settings preview plays its own sounds; a menu speaks when
    // it opens and when you choose, not for every row passed; and writing or
    // drawing surfaces are not things you press.
    if (!at || at.closest('[data-silent], [role="menu"], [contenteditable="true"], .excalidraw, canvas')) {
      over = null
      return
    }
    if (!event.movementX && !event.movementY && (event.timeStamp - movedAt > 80 || movedAt <= pressedAt)) return
    // Tabs and chips sound when pressed, not when passed over: a row of them
    // crossed on the way somewhere else would rattle.
    if (at.closest('[data-hover-quiet]')) {
      over = null
      return
    }
    // Only rows and cards that name a sound tick when passed over, and the
    // outermost one: a card and the buttons on it are one sound, not one more
    // for each button. Every button on the page ticking made a rattle.
    const PASSED = '[data-row], [data-tone]'
    let target = at.closest(PASSED)
    for (let outer = target?.parentElement?.closest(PASSED); outer; outer = outer.parentElement?.closest(PASSED)) target = outer
    if (target === over) return
    over = target
    // A card can name its own sound; a row gets the soft click.
    const tone = target?.closest('[data-tone]')?.getAttribute('data-tone') as keyof typeof CLICKS | null
    if (target && !(target as HTMLButtonElement).disabled) click(tone && tone in CLICKS ? tone : 'soft')
  }
  const travelled = new WeakMap<Element, number>()
  const onScroll = (event: Event): void => {
    const box = event.target instanceof Element ? event.target : document.scrollingElement
    if (!box || box.closest('[data-silent]')) return
    const last = travelled.get(box)
    if (last === undefined) return void travelled.set(box, box.scrollTop)
    // A detent every 60px, like the notches of a wheel.
    if (Math.abs(box.scrollTop - last) < 60) return
    travelled.set(box, box.scrollTop)
    // Smooth scrolling coasts on after the wheel stops; a moment's grace
    // keeps the last few detents, anything later moved by itself.
    if (event.timeStamp - wheelAt < 600) click('tock')
  }
  // Pressing a row: the brighter tick, unless what it opened turned a page.
  // A note opening is heard as the page turn alone, never a click on top.
  let downAt = -Infinity
  const onDown = (event: PointerEvent): void => {
    const target = event.target as Element | null
    // The left button only: a right-click opens a menu, which has its own sound.
    downAt = event.button === 0 && target?.closest('[data-row]') && !target.closest('[data-silent]') ? performance.now() : -Infinity
  }
  // After the press is let go and the page has answered it (React has run the
  // click and its effects by the next task), so a page turn can claim it.
  const onClick = (): void => {
    const pressed = downAt
    downAt = -Infinity
    if (pressed === -Infinity) return
    // Nor on top of a cue the press already set off (a move to another page).
    setTimeout(() => {
      if (Math.max(turnedAt.soft, turnedAt.full, turnTriedAt, chimedAt) < pressed) (click('tick'), (tickedAt = performance.now()))
    }, 0)
  }
  // A to-do ticked inside a note sounds like a task done, unticked like a switch off.
  const onChange = (event: Event): void => {
    const box = event.target as HTMLInputElement | null
    if (box?.type === 'checkbox' && box.closest('li[data-type="taskItem"]')) chime(box.checked ? 'done' : 'off')
  }
  document.addEventListener('change', onChange, true)
  document.addEventListener('pointerdown', onDown)
  document.addEventListener('pointerdown', onPress, true)
  document.addEventListener('click', onClick)
  document.addEventListener('pointermove', onMove, true)
  document.addEventListener('pointerover', onOver)
  document.addEventListener('wheel', onWheel, { capture: true, passive: true })
  document.addEventListener('touchmove', onWheel, { capture: true, passive: true })
  document.addEventListener('scroll', onScroll, true)
  return () => {
    document.removeEventListener('pointerdown', onDown)
    document.removeEventListener('pointerdown', onPress, true)
    document.removeEventListener('click', onClick)
    document.removeEventListener('change', onChange, true)
    document.removeEventListener('pointermove', onMove, true)
    document.removeEventListener('wheel', onWheel, true)
    document.removeEventListener('touchmove', onWheel, true)
    document.removeEventListener('pointerover', onOver)
    document.removeEventListener('scroll', onScroll, true)
  }
}

/**
 * A recorded sound, for the few moments a drawn one cannot be: paper crumpled
 * on its way to the Bin, a card folding over. Read once and
 * kept; played through the same switch and volume as every other sound.
 */
/** A bundled recording's bytes: a file small enough is built into the page as a data: address, which the page's rules
 * will not fetch, so it is read straight from its letters; any other is fetched. Wrapped's score reads its files this way too. */
export const recordingBytes = (url: string): Promise<ArrayBuffer> =>
  url.startsWith('data:') ? Promise.resolve(Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (char) => char.charCodeAt(0)).buffer) : fetch(url).then((r) => r.arrayBuffer())
const recordings = new Map<string, Promise<AudioBuffer | null>>()
function load(context: BaseAudioContext, url: string): Promise<AudioBuffer | null> {
  if (url === MADE) return Promise.resolve(clockBuffer(context))
  let buffer = recordings.get(url)
  const bytes = (): Promise<ArrayBuffer> => recordingBytes(url)
  if (!buffer) recordings.set(url, (buffer = bytes().then((data) => context.decodeAudioData(data)).catch(() => null)))
  return buffer
}

/**
 * The recorded sounds that played, newest last, by name: what the QA runs
 * read to see a sound fire (or not, with Sounds off). A few dozen at most.
 */
const heard: string[] = []
;(window as unknown as { haligtreeHeard?: string[] }).haligtreeHeard = heard
const hear = (name: string): void => void (heard.push(name), heard.length > 50 && heard.shift())

/**
 * A recording made to repeat without a seam. A compressed file starts and ends
 * with a little padding (the decoder's silence), which a plain loop plays as a
 * click or a gap at every turn: that silence is cut off, and the last moment of
 * the sound is faded into its first (an equal-power crossfade), so the end runs
 * into the start as one sound. Made once per file.
 */
const loopable = new WeakMap<AudioBuffer, AudioBuffer>()
function seamless(context: BaseAudioContext, sound: AudioBuffer): AudioBuffer {
  const kept = loopable.get(sound)
  if (kept) return kept
  const rate = sound.sampleRate
  const channels = Array.from({ length: sound.numberOfChannels }, (_, at) => sound.getChannelData(at))
  const loud = (at: number): boolean => channels.some((data) => Math.abs(data[at]) > 0.0008)
  let first = 0
  while (first < sound.length - 1 && !loud(first)) first++
  let last = sound.length - 1
  while (last > first && !loud(last)) last--
  const length = last - first + 1
  // The crossfade: 80 ms, or a tenth of the sound when it is very short.
  const blend = Math.min(Math.round(rate * 0.08), Math.floor(length / 10))
  if (blend < 2) return (loopable.set(sound, sound), sound)
  const out = context.createBuffer(sound.numberOfChannels, length - blend, rate)
  const end = length - blend
  channels.forEach((data, channel) => {
    const into = out.getChannelData(channel)
    // The body as it is, from just after the blend to just before the tail...
    into.set(data.subarray(first + blend, first + end), blend)
    // ...and its opening made of the tail fading out over the head fading in, so the
    // last sample of the loop runs straight into the first.
    for (let at = 0; at < blend; at++) {
      const t = at / blend
      into[at] = data[first + at] * Math.sin((t * Math.PI) / 2) + data[first + end + at] * Math.cos((t * Math.PI) / 2)
    }
  })
  loopable.set(sound, out)
  return out
}

/**
 * Play a recording once (or on a loop), through the same switch and volume as
 * every other sound. Resolves to what is playing, so a loop can be stopped,
 * or to null when nothing could be (sounds off, or the file would not load).
 */
function recording(url: string, level: number, name: string, options: { loop?: boolean; at?: number; rate?: number; /** Seconds in: from here it fades out (over `fadeOut`, a quarter second unless said), and stops. */ fadeAt?: number; fadeOut?: number; /** Seconds it takes to rise from silence. */ fadeIn?: number } = {}): Promise<AudioBufferSourceNode | null> {
  if (!enabled || !volume) return Promise.resolve(null)
  const context = audio()
  if (!context) return Promise.resolve(null)
  return load(context, url).then((sound) => {
    // Turned off while it loaded: nothing after all.
    if (!sound || !enabled || !volume) return null
    const source = context.createBufferSource()
    // A loop is trimmed to its sound and crossfaded, except one whose silence is its timing (the made clock, the watch's
    // once-a-second tick): trimmed, the second of quiet went and it ticked ten times a second (the owner, 2 Dec).
    source.buffer = options.loop && url !== MADE && url !== watchSecondUrl ? seamless(context, sound) : sound
    source.loop = Boolean(options.loop)
    // Played faster, the same paper sounds lighter and shorter: a smaller sheet.
    source.playbackRate.value = options.rate ?? 1
    const gain = context.createGain()
    // A recording is louder than the drawn sounds: brought down to sit with them.
    gain.gain.value = level * volume
    source.connect(gain).connect(context.destination)
    const start = context.currentTime + (options.at ?? 0)
    source.start(start)
    if (options.fadeIn) {
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(level * volume, start + options.fadeIn)
    }
    if (options.fadeAt !== undefined) {
      const from = start + options.fadeAt
      const out = options.fadeOut ?? 0.25
      gain.gain.setValueAtTime(level * volume, from)
      gain.gain.linearRampToValueAtTime(0, from + out)
      source.stop(from + out + 0.05)
    }
    hear(name)
    return source
  })
}
// The one sound of anything going to the Bin. The page that opens next in its place (the next note) turns no page on top: one action, one sound.
/** The welcome's easter egg: the name, said aloud, when the word "Haligtree" on the title card is clicked. */
export const sayName = (): void => void recording(saidUrl, 0.9, 'said')
/** Until when a crumple is the sound of the move to the Bin, and the Bin's own sound stays quiet. */
let paperUntil = 0
/** Paper crumpling on screen just now: what it did is shown, so the window's edge needs no beam as well. */
export const crumplingNow = (): boolean => performance.now() < paperUntil
/**
 * The one sound of anything going to the Bin: paper crumpled, as the card on screen crumples on its way there. Never a
 * rip: nothing on screen is torn (the owner, 3 Dec: "stop using paper tear sound effect for random shit").
 */
export const binSound = (): void => void (performance.now() < paperUntil || ((spokeAt = performance.now() + 700), recording(crumpleUrl, 0.5, 'crumple', { rate: 1.25, fadeAt: 0.55 })))
/**
 * A sheet crumpled into a ball: a recording of real paper (paper-crumple.m4a, 1.9s), a touch quicker for a quick
 * crumple, faded out as the paper on screen is done with. `seconds`: how long the hands work at it.
 */
export function crumple(seconds = 0.6): void {
  // Heard instead of the Bin's sound: the paper on screen crumples, so it is heard once.
  // As long as the paper is on screen and a moment after, so the notice that follows it beams no more than the Bin's sound plays.
  paperUntil = performance.now() + seconds * 1000 + 1200
  const rate = Math.min(1.3, Math.max(1, 1.9 / (seconds + 0.9)))
  void recording(crumpleUrl, 0.6, 'crumple', { rate, fadeAt: Math.max(0.15, seconds - 0.25) })
}
/** A review card turned over. */
export const fold = (): void => void recording(foldUrl, 0.5, 'fold')

// When each kind of page last turned: the soft one of the arrow keys has a clock of its own.
const turnedAt = { soft: -Infinity, full: -Infinity }
/** When a page turn was last asked for, even one too soon after the last to be heard. */
let turnTriedAt = -Infinity
/** The note a page last turned for, and when: its own page, drawn a moment later, turns none for it again. */
let turnedFor: { id: string; at: number } | null = null
/**
 * The note an open turned a page for, until its page is drawn (`pageShown`):
 * that page turns none on top, however long it takes to draw. Timed to a
 * second and a half, a page drawn later than that (a busy machine, a big
 * note) turned a second page.
 */
let turnPending: string | null = null
/** Whether a page has just turned for this note: the move that opened it says nothing on top. */
export const turnedNow = (id: string | undefined): boolean => !!id && turnedFor?.id === id && performance.now() - turnedFor.at < 1500
/**
 * An article or a piece of writing opened: a page turned, short and soft.
 * Stepping down a list faster than one every 400ms turns no pages. `soft`
 * is the lighter turn of stepping between pieces with the arrow keys: the
 * same page, quicker and quieter. `id` is the note opened: asked again for
 * the same one (by the page that shows it, once drawn), it turns no second page.
 */
export function pageTurn(soft = false, id?: string): void {
  if (id) turnPending = id
  turn(soft, id)
}
/**
 * A note's page drawn: its page turns, unless the open that brought it here
 * turned one already. Opened by a way that turned none (Back, a step with the
 * arrow keys), this is its one page turn.
 */
export function pageShown(id: string, soft = false): void {
  const turned = turnPending === id
  turnPending = null
  if (!turned) turn(soft, id)
}
function turn(soft: boolean, id?: string): void {
  const now = performance.now()
  turnTriedAt = now
  if (turnedNow(id)) return
  if (id) turnedFor = { id, at: now }
  const key = soft ? 'soft' : 'full'
  const quick = now - turnedAt[key] < 400
  turnedAt[key] = now
  // A note opened by something that already answered (a new article's chime, a peek's open) turns no page on top.
  if (quick || now - spokeAt < 300) return
  if (soft) void recording(pageUrl, 0.16, 'page-leaf', { rate: 1.18 })
  else void recording(pageUrl, 0.3, 'page-turn')
}

/**
 * The rest of the paper sounds, all quiet. `fold`: a pane folded away, the card fold quicker and softer.
 */
export function paper(kind: 'fold' | 'tap'): void {
  // Counted with the other cues, sounds on or off, so a close can be checked for one sound.
  if (askedCues.push(`paper:${kind}`) > 50) askedCues.shift()
  // `tap`: a sticky set down on the desk, a quick soft slap. The paper slide sped up read as a page tearing.
  if (kind === 'tap') click('slap')
  else void recording(foldUrl, 0.3, 'paper-fold', { rate: 1.3 })
}
/** An ink stamp pressed on a page, once (the welcome's last page). */
export const stamp = (): void => click('thud')

/**
 * Typing sounds (Settings › Writing, off until turned on): "a deep full thock" (the user, 25 Oct), a lubed keyboard's
 * key landing, made here and never recorded. A low body that drops in pitch as the key bottoms out, under a short
 * dark knock of filtered noise; every key a touch different so a run of them never sounds like a machine. The space bar
 * and Return are lower and longer, as their wider keys are. Played for every key, however fast (the everyday sounds'
 * one-per-burst rule would drop most of a word), but never twice inside 18 ms and never for a held key's repeats.
 */
let typing = false
let typedAt = -Infinity
export const typingOn = (on: boolean): void => void (typing = on)
/** Every typing sound asked for, played or not: what a probe counts (the cue list keeps only the last 50). */
const thocks = { asked: 0 }
;(window as unknown as { haligtreeThocks?: typeof thocks }).haligtreeThocks = thocks
export function thock(key: 'key' | 'space' | 'return' = 'key'): void {
  if (askedCues.push(`thock:${key}`) > 50) askedCues.shift()
  thocks.asked++
  const now = performance.now()
  if (held() || now - typedAt < 18) return
  typedAt = now
  const context = audio()
  if (!context) return
  hear(`thock:${key}`)
  const t = context.currentTime
  const vary = 1 + (Math.random() - 0.5) * 0.08
  const { body, length, level } = { key: { body: 168, length: 0.05, level: 0.2 }, space: { body: 122, length: 0.075, level: 0.24 }, return: { body: 104, length: 0.085, level: 0.25 } }[key]
  const loud = level * volume
  // The body: a sine falling a fifth as the key lands, over in a twentieth of a second.
  const tone = context.createOscillator()
  tone.type = 'sine'
  tone.frequency.setValueAtTime(body * 1.5 * vary, t)
  tone.frequency.exponentialRampToValueAtTime(body * vary, t + 0.018)
  const swell = context.createGain()
  swell.gain.setValueAtTime(0.0001, t)
  swell.gain.exponentialRampToValueAtTime(loud, t + 0.002)
  swell.gain.exponentialRampToValueAtTime(0.0001, t + length)
  tone.connect(swell).connect(context.destination)
  tone.start(t)
  tone.stop(t + length + 0.01)
  // The knock: noise through a low filter, shorter than the body, so the key sounds padded rather than clicky.
  const frames = Math.floor(context.sampleRate * 0.03)
  const buffer = context.createBuffer(1, frames, context.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (context.sampleRate * 0.006))
  const noise = context.createBufferSource()
  noise.buffer = buffer
  const dark = context.createBiquadFilter()
  dark.type = 'lowpass'
  dark.frequency.value = 1500 * vary
  dark.Q.value = 0.9
  const knock = context.createGain()
  knock.gain.value = loud * 0.55
  noise.connect(dark).connect(knock).connect(context.destination)
  noise.start(t)
}
/** A key typed where words are written (a note, the Journal, quick capture), as Typing sounds hears it. */
export function typedKey(event: KeyboardEvent): void {
  if (!typing || event.metaKey || event.ctrlKey || event.isComposing) return
  const target = event.target as HTMLElement | null
  if (!target?.isContentEditable || !target.closest(".ProseMirror")) return
  if (event.key === ' ') thock('space')
  else if (event.key === 'Enter') thock('return')
  else if (event.key.length === 1 || event.key === 'Backspace' || event.key === 'Delete' || event.key === 'Tab') thock()
}
// Heard in every window that writes (the main window, quick capture), once, before the editor takes the key.
window.addEventListener('keydown', typedKey, true)
/** The setting's preview: a short word typed out, once, in the sound it will make. */
export function thockSample(): void {
  if (!enabled || !volume) return
  const keys: ('key' | 'space')[] = ['key', 'key', 'key', 'key', 'space', 'key', 'key', 'key']
  keys.forEach((key, i) => setTimeout(() => ((typedAt = -Infinity), thock(key)), i * 105 + (i > 4 ? 40 : 0)))
}

/**
 * Into the sandbox: a lightsaber swung, then its hum swelling and settling,
 * just over a second. Out of it: the hum drawn back in, softer. Recorded; the
 * drawn hum below stands in if the file will not load.
 */
export function hum(up = true): void {
  void recording(up ? saberOnUrl : saberOffUrl, up ? 0.3 : 0.2, up ? 'saber-on' : 'saber-off').then((playing) => playing || drawnHum(up))
}

/** A lit progress bar, the pointer rested on it: the same hum, far quieter and a little lower. */
export const saberTouch = (): void => void recording(saberOnUrl, 0.1, 'saber-touch', { rate: 0.9 })
/** A lit bar reaching 100%: the hum again, quieter still and lower, a slow swell. Once, never looped. */
export const saberCharged = (): void => void recording(saberOnUrl, 0.07, 'saber-charged', { rate: 0.7 })

/** The drawn hum's own lengths, ms, for when the recordings will not load. */
const DRAWN_MS = { on: 860, off: 610 }
let reader: OfflineAudioContext | null = null
/**
 * How long the saber's sound runs, in ms, read from the decoded recording
 * itself: the clock the blade is timed by. Read whether or not Sounds is on
 * (decoding plays nothing), so the moment lasts the same either way. Decoding
 * here also means `hum` then starts at once, on the frame the blade does.
 */
export async function saberLength(up: boolean): Promise<number> {
  const decoder = context ?? (reader ??= new OfflineAudioContext(1, 1, 44100))
  const sound = await load(decoder, up ? saberOnUrl : saberOffUrl)
  return sound ? Math.round(sound.duration * 1000) : up ? DRAWN_MS.on : DRAWN_MS.off
}

/**
 * A focus session's clock. Ticking, if you asked for it, while it runs, the
 * last ten seconds a slower, tenser tick, one a second; and at the end, ticking
 * or not, an alarm clock's three rings. All of it stops the moment the
 * session pauses, ends or is called off, and none of it plays in safe mode.
 */
type Clock = { running: boolean; left: number | null; /** Seconds until the shown clock next turns over: the ticks land on it. */ turn?: number; tick: boolean; level: number; sound?: TickSound; /** Under a cinematic sound, the made clock ticks too, quietly. */ under?: boolean }

/** The clock Haligtree makes itself, never a file: its id in place of a file's address. */
const MADE = 'made:clock'
/**
 * A clock's tick and tock, two seconds of it, drawn here: each a sharp click
 * (a breath of noise, gone in a few milliseconds) on a small metal body ringing
 * at a few close pitches, the tock a touch lower and softer than the tick, as an
 * escapement's two sides are. Looped, it ticks once a second for as long as it
 * runs. Made once.
 */
let madeClock: AudioBuffer | null = null
function clockBuffer(context: BaseAudioContext): AudioBuffer {
  if (madeClock && madeClock.sampleRate === context.sampleRate) return madeClock
  const rate = context.sampleRate
  const out = context.createBuffer(1, rate * 2, rate)
  const data = out.getChannelData(0)
  let seed = 7
  const noise = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
  const strike = (at: number, pitch: number, loud: number): void => {
    const start = Math.round(at * rate)
    const length = Math.round(rate * 0.09)
    const rings = [pitch, pitch * 1.51, pitch * 2.37]
    for (let i = 0; i < length; i++) {
      const t = i / rate
      const click = noise() * Math.exp(-t / 0.0012)
      const body = rings.reduce((sum, f, k) => sum + Math.sin(2 * Math.PI * f * t) * Math.exp(-t / (0.018 / (k + 1))) / (k + 1), 0)
      data[start + i] += loud * (0.55 * click + 0.45 * body)
    }
  }
  strike(0, 2350, 0.9)
  strike(1, 2050, 0.7)
  madeClock = out
  return out
}

/** What plays while a session runs, to choose from in Settings: clocks, then tenser sounds, each a loop (assets/sounds/SOURCES.txt). */
export const TICKS = [
  // The clocks first, together; then, for a session that wants tension rather than a clock, the cinematic ones the
  // user chose (17 Nov), each a loop of up to 30 s.
  { id: 'made', label: 'Clock', url: MADE, kind: 'clock' },
  { id: 'old', label: 'Old clock', url: tickUrl, kind: 'clock' },
  { id: 'wall', label: 'Wall clock', url: wallUrl, kind: 'clock' },
  { id: 'watch', label: 'Pocket watch', url: watchUrl, kind: 'clock' },
  { id: 'desk', label: 'Desk clock', url: deskUrl, kind: 'clock' },
  { id: 'mantel', label: 'Mantel clock', url: sessionMantelUrl, kind: 'clock' },
  { id: 'grandfather', label: 'Grandfather clock', url: sessionGrandfatherUrl, kind: 'clock' },
  { id: 'pulse', label: 'Dark pulse', url: sessionPulseUrl, kind: 'cinematic' },
  { id: 'heartbeat', label: 'Heartbeat', url: sessionHeartbeatUrl, kind: 'cinematic' },
  { id: 'tense-loop', label: 'Tense loop', url: sessionTenseLoopUrl, kind: 'cinematic' },
  { id: 'approaching', label: 'Approaching', url: sessionApproachingUrl, kind: 'cinematic' },
  { id: 'braam', label: 'Braam', url: sessionBraamUrl, kind: 'cinematic' },
  { id: 'ominous', label: 'Ominous', url: sessionOminousUrl, kind: 'cinematic' },
  { id: 'drone', label: 'Deep drone', url: sessionDroneUrl, kind: 'cinematic' },
] as const
export type TickSound = (typeof TICKS)[number]['id']
const tickOf = (sound?: TickSound): string => (TICKS.find((one) => one.id === (sound ?? 'wall')) ?? TICKS[1]).url
let ticking: { key: string; sources: Promise<AudioBufferSourceNode | null>[] } | null = null
const hush = (): void => {
  if (!ticking) return
  for (const one of ticking.sources) void one.then((source) => source && (source.stop(), hear('clock-stop')))
  ticking = null
}
/** Seconds until the clock on the wall next turns over a second: the made clock's ticks land on it. */
const toNextSecond = (): number => (1000 - (Date.now() % 1000)) / 1000
/** From five minutes left, the clock quickens a little at a time: a fifth faster at the end. No other sound takes over. */
const QUICKEN_FROM = 5 * 60_000
const quickness = (left: number | null): number => (left === null || left >= QUICKEN_FROM || left <= 0 ? 1 : 1 + 0.2 * (1 - left / QUICKEN_FROM))
export function sessionClock({ running, left, turn, tick, level, sound, under }: Clock): void {
  const kind = !running || !tick || !enabled || !volume ? null : left === null || left > 0 ? 'calm' : null
  const cinematic = TICKS.find((one) => one.id === sound)?.kind === 'cinematic'
  // Started again only when what should play changes, or how loud; its pace follows the time left as it plays.
  const key = kind && `${kind} ${level} ${volume} ${sound} ${cinematic && under ? 'under' : ''}`
  const rate = quickness(left)
  if (key && key === ticking?.key) {
    const context = audio()
    // The watch under a cinematic sound keeps the shown clock's seconds: only the main sound quickens.
    for (const one of ticking.sources.slice(0, 1)) void one.then((source) => source && context && source.playbackRate.setTargetAtTime(rate, context.currentTime, 0.5))
    return
  }
  if (key === (ticking?.key ?? null)) return
  hush()
  if (!kind || !key) return
  // The made clock lands on the wall clock's seconds.
  const beat = turn ?? toNextSecond()
  const at = sound === 'made' ? beat : 0
  const sources = [recording(tickOf(sound), 0.35 * level, `clock-tick ${sound ?? 'wall'}`, { loop: true, at, rate })]
  // Under a cinematic sound, time passing, quietly: a pocket watch's one dry tick, once a second: the made clock rang like a ping, and the whole watch ticked five a second (the owner, 2 Dec: "tick by the second").
  if (cinematic && under) sources.push(recording(watchSecondUrl, 0.2 * level, 'clock-under', { loop: true, at: beat }))
  ticking = { key, sources }
}
let sample: Promise<AudioBufferSourceNode | null> | null = null
let sampleUnder: Promise<AudioBufferSourceNode | null> | null = null
/**
 * A sound picked in Settings, heard for five seconds at the session's volume, rising in and dying away, so you know it
 * before a session. `under`: a cinematic one with the pocket watch ticking quietly beneath it, as "Clock under cinematic
 * sounds" plays it in a session, with the same rise and fall.
 */
export function tickSample(sound: TickSound, level: number, under = false): void {
  void sample?.then((source) => source?.stop())
  void sampleUnder?.then((source) => source?.stop())
  const fade = { loop: true, fadeIn: 0.6, fadeAt: 4.2, fadeOut: 0.8 }
  sample = recording(tickOf(sound), 0.35 * level, `tick-sample ${sound}`, fade)
  const cinematic = TICKS.find((one) => one.id === sound)?.kind === 'cinematic'
  sampleUnder = under && cinematic ? recording(watchSecondUrl, 0.2 * level, 'tick-sample-under', { ...fade, at: toNextSecond() }) : null
}
/** Time up: the alarm clock, short; the drawn bell if it cannot load. */
export function alarm(): void {
  hush()
  void recording(alarmUrl, 0.3, 'clock-alarm').then((playing) => playing || chime('finish'))
}

/**
 * The sandbox's hum drawn, for when its recordings will not load: a low hum
 * that rises and ignites, then settles, about 0.8s. Out of it (`up` false):
 * the same hum falling away, softer and shorter. Drawn here like every other sound, two slightly apart saw waves
 * under a filter that opens as the pitch climbs, with a breath of noise at
 * the strike. Same switch and volume as the rest.
 */
function drawnHum(up: boolean): void {
  const context = audio()
  if (!context) return
  const at = context.currentTime + 0.01
  const end = at + (up ? 0.85 : 0.6)
  const peak = (up ? 0.024 : 0.013) * volume
  const out = context.createGain()
  out.gain.setValueAtTime(0.0001, at)
  if (up) {
    out.gain.exponentialRampToValueAtTime(peak, at + 0.16)
    out.gain.exponentialRampToValueAtTime(peak * 0.45, at + 0.42)
  } else {
    out.gain.exponentialRampToValueAtTime(peak, at + 0.04)
    out.gain.exponentialRampToValueAtTime(peak * 0.5, at + 0.3)
  }
  out.gain.exponentialRampToValueAtTime(0.0001, end)
  const warm = context.createBiquadFilter()
  warm.type = 'lowpass'
  warm.Q.value = 2
  warm.frequency.setValueAtTime(up ? 180 : 1100, at)
  if (up) {
    warm.frequency.exponentialRampToValueAtTime(2200, at + 0.18)
    warm.frequency.exponentialRampToValueAtTime(700, at + 0.5)
  } else warm.frequency.exponentialRampToValueAtTime(140, end)
  warm.connect(out).connect(context.destination)
  // The hum's slow wobble, the way a held note never sits quite still.
  const wobble = context.createOscillator()
  const depth = context.createGain()
  wobble.frequency.value = 5.5
  depth.gain.value = 1.5
  wobble.connect(depth)
  for (const [ratio, type] of [[1, 'sawtooth'], [1.012, 'sawtooth'], [2, 'triangle']] as const) {
    const tone = context.createOscillator()
    tone.type = type
    tone.frequency.setValueAtTime((up ? 55 : 98) * ratio, at)
    if (up) {
      tone.frequency.exponentialRampToValueAtTime(118 * ratio, at + 0.2)
      tone.frequency.exponentialRampToValueAtTime(98 * ratio, at + 0.45)
    } else tone.frequency.exponentialRampToValueAtTime(40 * ratio, end)
    depth.connect(tone.frequency)
    tone.connect(warm)
    tone.start(at)
    tone.stop(end + 0.02)
  }
  wobble.start(at)
  wobble.stop(end + 0.02)
  if (!up) return
  // The strike: a short breath of noise as it catches.
  const length = Math.round(context.sampleRate * 0.12)
  const noise = context.createBuffer(1, length, context.sampleRate)
  const data = noise.getChannelData(0)
  for (let n = 0; n < length; n++) data[n] = (Math.random() * 2 - 1) * (1 - n / length) ** 2
  const source = context.createBufferSource()
  source.buffer = noise
  const band = context.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 2400
  band.Q.value = 0.8
  const breath = context.createGain()
  breath.gain.value = 0.02 * volume
  source.connect(band).connect(breath).connect(context.destination)
  source.start(at + 0.1)
}

/**
 * A hold-to-confirm being held ("Hold to start over", "Hold to empty"): two
 * soft voices a fifth apart that climb an octave and swell for as long as the
 * hold takes, so you hear it filling as well as see it. The returned function
 * ends it: 'done' as the hold goes through (a bright settled pair of notes),
 * 'early' when let go too soon (the tone sinks away, with a soft falling note).
 */
export function holding(ms: number): (how: 'done' | 'early') => void {
  const context = audio()
  if (!context) return () => undefined
  const at = context.currentTime
  const sound = PACKS[pack]
  const loud = sound.osc === 'square' || sound.osc === 'sawtooth' ? 0.45 : 1
  const peak = 0.035 * sound.gain * loud * volume
  const level = context.createGain()
  level.gain.setValueAtTime(0.0001, at)
  level.gain.linearRampToValueAtTime(peak * 0.4, at + 0.06)
  level.gain.linearRampToValueAtTime(peak, at + ms / 1000)
  const warm = context.createBiquadFilter()
  warm.type = 'lowpass'
  warm.frequency.value = 1600
  warm.Q.value = 0.5
  warm.connect(level).connect(context.destination)
  const tones = [196, 294].map((from) => {
    const tone = context.createOscillator()
    tone.type = sound.osc
    tone.frequency.setValueAtTime(from * sound.pitch, at)
    tone.frequency.exponentialRampToValueAtTime(from * 2 * sound.pitch, at + ms / 1000)
    tone.connect(warm)
    tone.start(at)
    // Never left running: it ends on its own a little after the hold would.
    tone.stop(at + ms / 1000 + 0.5)
    return tone
  })
  hear('holding')
  let over = false
  return (how) => {
    if (over) return
    over = true
    const now = context.currentTime
    level.gain.cancelScheduledValues(now)
    level.gain.setValueAtTime(Math.max(0.0001, level.gain.value), now)
    if (how === 'done') {
      level.gain.exponentialRampToValueAtTime(0.0001, now + 0.05)
      for (const tone of tones) tone.stop(now + 0.07)
      play([[784, 0, 0.12, 0.045], [1175, 0.06, 0.3, 0.04]])
      hear('held')
    } else {
      for (const tone of tones) {
        tone.frequency.cancelScheduledValues(now)
        tone.frequency.setValueAtTime(tone.frequency.value, now)
        tone.frequency.exponentialRampToValueAtTime(tone.frequency.value * 0.75, now + 0.18)
        tone.stop(now + 0.22)
      }
      level.gain.exponentialRampToValueAtTime(0.0001, now + 0.2)
      play([[392, 0, 0.2, 0.025, 330, 0.02]])
      hear('letgo')
    }
  }
}

/**
 * A session abandoned: three soft notes stepping down a minor third and
 * fading, a page set aside rather than finished. Heard by its own name, so a
 * run can tell it from an ending.
 */
export function abandoned(): void {
  play([[587, 0, 0.1, 0.04], [494, 0.07, 0.12, 0.035], [392, 0.15, 0.4, 0.03, 370, 0.01]])
  hear('abandon')
}

/**
 * The welcome's arrival, timed as one piece of music at 72 beats a minute.
 * Silence and mist first; the low chord blooms from the bottom up (D, then
 * its fifth, then the colour notes); a held breath, the sound easing back a
 * little, the title card standing in the mist; and the first words land on
 * the next beat, at ARRIVE_MS.
 */
export const BEAT_MS = 60000 / 72
// Eighteen beats: the title card tells its story one thing at a time (the dark, the spark, the burst, then the words, then the window), never all at once.
export const ARRIVE_MS = Math.round(BEAT_MS * 18)
/** The key everything in the welcome is in: D, E, F sharp, A and B, an octave up from the chord. */
export const PENTA = [587.33, 659.25, 739.99, 880, 987.77] as const

/** The welcome's sound bed: one at a time, from the arrival until the welcome ends. */
let bed: { context: AudioContext; out: GainNode; swell: GainNode; voices: GainNode[]; sources: AudioScheduledSourceNode[] } | null = null
/** The bed under the chapters, against the arrival's whole: there, never noticed. */
const BED = 0.14

/**
 * The welcome's arrival: a misty morning by the sea. A breath of surf, then
 * the low open chord rising out of nothing, a held breath, and on the beat the
 * first words. It then sinks to a quiet bed that stays under the whole welcome
 * (bedShift, bedResolve) until it ends (quietBed). Nothing while sounds are
 * off or the volume is down.
 */
export function ambience(): void {
  quietBed(0.4)
  const context = audio()
  if (!context) return
  const now = context.currentTime
  const out = context.createGain()
  out.gain.value = volume
  out.connect(context.destination)
  out.connect(room(context))
  const swell = context.createGain()
  const at = ARRIVE_MS / 1000
  // From silence, built as the glow is (grainient.tsx's own clock and curve): nothing while the page holds dark,
  // then rising with the light, steady from its first moment and only quickening, whole as the glow fills the window.
  swell.gain.setValueAtTime(0, now)
  const rise = Float32Array.from({ length: 64 }, (_, i) => introRise(i / 63))
  swell.gain.setValueCurveAtTime(rise, now + INTRO_DELAY, INTRO_SECONDS)
  // The held breath: the chord eases back a little just before the words, and comes in again with them.
  swell.gain.setValueAtTime(1, now + at - 1.2)
  swell.gain.linearRampToValueAtTime(0.72, now + at - 0.15)
  swell.gain.linearRampToValueAtTime(1, now + at + 0.6)
  // Then down to the bed, slowly, while the first line is read.
  swell.gain.setTargetAtTime(BED, now + at + 5, 2.2)
  swell.connect(out)
  const voices: GainNode[] = []
  const sources: AudioScheduledSourceNode[] = []
  // The chord: D, A, E and F sharp, wide and low, each two voices a little apart so it shimmers, entering from the bottom up.
  for (const [hz, level, enter] of [[146.83, 0.03, 0.9], [220, 0.022, 1.5], [329.63, 0.014, 2.2], [369.99, 0.009, 2.7], [587.33, 0.004, 3.2]] as const) {
    const gain = context.createGain()
    gain.gain.setValueAtTime(0, now)
    gain.gain.setValueAtTime(0, now + enter)
    gain.gain.linearRampToValueAtTime(level, now + at - 1.2)
    gain.connect(swell)
    voices.push(gain)
    for (const detune of [-4, 4]) {
      const voice = context.createOscillator()
      voice.type = 'sine'
      voice.frequency.value = hz
      voice.detune.value = detune
      voice.connect(gain)
      voice.start(now)
      sources.push(voice)
    }
  }
  // The surf: soft noise through a low filter, rising and falling slowly, as waves do far off. It comes first.
  const buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate)
  const data = buffer.getChannelData(0)
  let last = 0
  for (let i = 0; i < data.length; i++) (last = last * 0.97 + (Math.random() * 2 - 1) * 0.03), (data[i] = last * 6)
  const surf = context.createBufferSource()
  surf.buffer = buffer
  surf.loop = true
  const low = context.createBiquadFilter()
  low.type = 'lowpass'
  low.frequency.value = 520
  const tide = context.createGain()
  tide.gain.setValueAtTime(0, now)
  tide.gain.linearRampToValueAtTime(0.012, now + 2.5)
  const wave = context.createOscillator()
  wave.frequency.value = 0.11
  const depth = context.createGain()
  depth.gain.value = 0.009
  wave.connect(depth).connect(tide.gain)
  surf.connect(low).connect(tide).connect(swell)
  surf.start(now)
  wave.start(now)
  sources.push(surf, wave)
  bed = { context, out, swell, voices, sources }
  // The spark heard as it is seen: one small high glass note as it pops in at the centre of the dark.
  bell(PENTA[4] * 2, 0.007, 'spark', INTRO_DELAY + 0.05)
  hear('cue:ambience')
}

/** The voices sounding over the bed now, by the layer they belong to (a chapter's pair, the lift, the resolve), for the probes. */
const layers = new Map<string, number>()
;(window as unknown as { haligtreeBed?: () => { swell: number; layers: Record<string, number> } | null }).haligtreeBed = () =>
  bed ? { swell: Math.round(bed.swell.gain.value * 1000) / 1000, layers: Object.fromEntries(layers) } : null

/** A soft voice under the bed: in from nothing over `rise`, held, gone over `fall`. */
function pad(hz: number, level: number, rise: number, hold: number, fall: number, layer = 'shift'): void {
  if (!bed) return
  const { context, out } = bed
  const now = context.currentTime
  layers.set(layer, (layers.get(layer) ?? 0) + 1)
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(level, now + rise)
  gain.gain.setValueAtTime(level, now + rise + hold)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + rise + hold + fall)
  gain.connect(out)
  for (const detune of [-5, 5]) {
    const voice = context.createOscillator()
    voice.type = 'sine'
    voice.frequency.value = hz
    voice.detune.value = detune
    voice.connect(gain)
    voice.start(now)
    voice.stop(now + rise + hold + fall + 0.1)
    if (detune > 0) voice.onended = () => void (layers.get(layer)! > 1 ? layers.set(layer, layers.get(layer)! - 1) : layers.delete(layer))
  }
}

/** What each chapter brings in under the bed: a soft pair from the same key, so turning a page moves the harmony, never changes it. */
const SHIFTS: number[][] = [[220, 329.63], [246.94, 369.99], [196, 293.66], [164.81, 246.94], [220, 329.63]]

/** A chapter turned: the bed swells a little and a soft pair in the key comes in under it, then goes. */
export function bedShift(chapter: number): void {
  if (!bed) return
  if (!enabled || !volume) return quietBed(0.3)
  const now = bed.context.currentTime
  bed.swell.gain.cancelScheduledValues(now)
  bed.swell.gain.setTargetAtTime(BED * 1.5, now, 0.5)
  bed.swell.gain.setTargetAtTime(BED, now + 2, 1.5)
  for (const hz of SHIFTS[(chapter - 1) % SHIFTS.length]) pad(hz, 0.008, 1.4, 1.6, 4)
  hear('cue:bed-shift')
}

/**
 * Naming the book, the welcome's reveal: as a film's score lifts when the thing
 * is finally shown, the bed swells to more than twice itself over a second and
 * a half and a layer joins over it, the chord's own D major an octave up, its
 * notes climbing in one after another, with a high glass note on the top. It
 * holds while the book stands up and is named, then settles back to a little
 * over the bed, never all the way down, so the last page's homecoming has
 * somewhere to land.
 */
export function bedLift(): void {
  if (!bed) return
  if (!enabled || !volume) return quietBed(0.3)
  const now = bed.context.currentTime
  bed.swell.gain.cancelScheduledValues(now)
  bed.swell.gain.setValueAtTime(bed.swell.gain.value, now)
  bed.swell.gain.setTargetAtTime(BED * 2.4, now, 0.5)
  bed.swell.gain.setTargetAtTime(BED * 1.25, now + 5, 2.5)
  // The lift's layer: D, F sharp, A and the D above, in a beat apart, rising together, held, let go slowly.
  const notes = [[293.66, 0.011], [369.99, 0.009], [440, 0.008], [587.33, 0.006]] as const
  notes.forEach(([hz, level], i) => setTimeout(() => pad(hz, level, 1.6, 3.4 - i * 0.2, 5, 'lift'), i * 180))
  bell(PENTA[0] * 4, 0.006, 'lift', 0.9)
  hear('cue:bed-lift')
}

/** The last page: the chord comes home. Its colour note (the E) lets go, and a plain D major swells under it. */
export function bedResolve(): void {
  if (!bed) return
  if (!enabled || !volume) return quietBed(0.3)
  const now = bed.context.currentTime
  bed.voices[2].gain.cancelScheduledValues(now)
  bed.voices[2].gain.setTargetAtTime(0, now, 0.8)
  for (const [hz, level] of [[146.83, 0.012], [220, 0.009], [293.66, 0.008], [369.99, 0.006]]) pad(hz, level, 1.8, 3, 6, 'resolve')
  bell(PENTA[0] * 2, 0.014, 'resolve')
  hear('cue:bed-resolve')
}

/**
 * The first welcome's ending, as the book opens: the home chord's root and
 * fifth low under the bed one last time, the high D rung as the name lands in
 * the sidebar, and the whole bed let go over three seconds, so the music
 * resolves on the moment instead of stopping before it.
 */
export function bedHome(): void {
  if (!bed) return
  if (!enabled || !volume) return quietBed(0.3)
  const now = bed.context.currentTime
  bed.swell.gain.cancelScheduledValues(now)
  bed.swell.gain.setValueAtTime(bed.swell.gain.value, now)
  bed.swell.gain.setTargetAtTime(BED * 1.6, now, 0.3)
  for (const [hz, level] of [[73.42, 0.012], [146.83, 0.01], [220, 0.007]]) pad(hz, level, 0.5, 0.6, 2.4, 'home')
  bell(PENTA[0] * 2, 0.012, 'home', 1.1)
  hear('cue:bed-home')
  const ending = bed
  setTimeout(() => bed === ending && quietBed(3), 900)
}

/** The bed goes, over `seconds`: the welcome ended, was skipped past its end, or sounds were turned off. */
export function quietBed(seconds = 1.6): void {
  if (!bed) return
  const { context, out, sources } = bed
  bed = null
  layers.clear()
  const now = context.currentTime
  out.gain.cancelScheduledValues(now)
  out.gain.setValueAtTime(out.gain.value, now)
  out.gain.setTargetAtTime(0, now, seconds / 4)
  for (const one of sources) one.stop(now + seconds + 0.2)
  hear('cue:bed-end')
}

/** The welcome's wind over its leaves: one at a time, silent till the pointer comes near. */
let wind: { context: AudioContext; out: GainNode; sources: AudioScheduledSourceNode[] } | null = null
/** How loud the wind is asked to be, 0 to 1, for the probes. */
let windLevel = 0
;(window as unknown as { haligtreeRustle?: () => number }).haligtreeRustle = () => windLevel
/** At its loudest: a breath of leaves, under everything else. */
// Under the welcome's bed, never over it: near the card or mid-gust it was the loudest thing on the page.
const WIND = 0.028

/**
 * A soft rustle of leaves in the wind, `level` 0 (silent) to 1 (as loud as it gets, still gentle):
 * dark noise through a wide band, in slow gusts. Every change glides, so it never clicks; at 0 it
 * stays ready, silent. Same switch and volume as every other sound.
 */
export function rustle(level: number): void {
  level = Math.max(0, Math.min(1, level))
  if (!enabled || !volume) return quietWind()
  if (!wind) {
    if (level < 0.01) return
    const context = audio()
    if (!context) return
    const now = context.currentTime
    const length = context.sampleRate * 4
    const buffer = context.createBuffer(1, length, context.sampleRate)
    const data = buffer.getChannelData(0)
    // Smoothed noise is darker noise; the loop's two ends meet at a whisper, so the seam is never heard.
    let last = 0
    for (let i = 0; i < length; i++) (last = last * 0.82 + (Math.random() * 2 - 1) * 0.18), (data[i] = last * 3 * Math.min(1, i / 2000, (length - i) / 2000))
    const noise = context.createBufferSource()
    noise.buffer = buffer
    noise.loop = true
    const band = context.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = 1100
    band.Q.value = 0.5
    // The gusts: a slow swell and fall, never down to nothing.
    const gust = context.createGain()
    gust.gain.value = 0.65
    const swell = context.createOscillator()
    swell.frequency.value = 0.17
    const depth = context.createGain()
    depth.gain.value = 0.35
    swell.connect(depth).connect(gust.gain)
    const out = context.createGain()
    out.gain.setValueAtTime(0, now)
    noise.connect(band).connect(gust).connect(out).connect(context.destination)
    noise.start(now)
    swell.start(now)
    wind = { context, out, sources: [noise, swell] }
    hear('rustle')
  }
  windLevel = level
  // Eased in: a little nearer is a little louder, and only right over the target does it reach its full, soft level.
  wind.out.gain.setTargetAtTime(level ** 1.6 * WIND * volume, wind.context.currentTime, 0.25)
}

/** The wind goes, over `seconds`: its page was left, the welcome ended, or sounds were turned off. */
export function quietWind(seconds = 0.8): void {
  windLevel = 0
  if (!wind) return
  const { context, out, sources } = wind
  wind = null
  const now = context.currentTime
  out.gain.cancelScheduledValues(now)
  out.gain.setValueAtTime(out.gain.value, now)
  out.gain.setTargetAtTime(0, now, seconds / 4)
  for (const one of sources) one.stop(now + seconds + 0.2)
  hear('rustle-end')
}

/**
 * A glass note: a round fundamental and two quiet, slightly out-of-tune
 * partials above it, as a struck glass has, dying away through the room. For
 * the welcome's words and its few key moments; heard as `name`.
 */
export function bell(hz: number, level = 0.02, name = 'bell', delay = 0): void {
  const context = audio()
  if (!context) return
  const now = context.currentTime + delay
  const out = context.createGain()
  out.gain.value = volume
  out.connect(context.destination)
  const wet = context.createGain()
  wet.gain.value = 0.5
  out.connect(wet).connect(room(context))
  for (const [ratio, share, length] of [[1, 1, 2.2], [2.76, 0.18, 0.9], [5.4, 0.05, 0.4]] as const) {
    const gain = context.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(level * share, now + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length)
    gain.connect(out)
    const tone = context.createOscillator()
    tone.type = 'sine'
    tone.frequency.value = hz * ratio
    tone.connect(gain)
    tone.start(now)
    tone.stop(now + length + 0.05)
  }
  hear(`bell:${name}`)
}

/**
 * The name, said in music: as "Haligtree" rises on the title card, three glass notes go up through the welcome's
 * key (D, A, then the D above), over the chord already sounding, so the moment it is revealed is heard too.
 */
export function titleChime(delay = 0): void {
  for (const [i, hz] of [PENTA[0], PENTA[3], PENTA[0] * 2].entries()) bell(hz, 0.022 - i * 0.003, 'title', delay + i * 0.32)
}

/*
 * Sound while you write, made live and never the same twice, each led by its
 * own bed with the welcome's low open D chord well under it (8 to 14 dB):
 * Shore's waves swell and draw back over 8 to 12 s, the filter opening on each
 * crest; Rain is a brighter steady hiss with soft drops, about four a second;
 * Hearth a warm low rumble with crackle in clusters and now and then a pop.
 * The three sit within about 2 dB of each other. qa/scape-measure.mjs renders
 * them offline (haligtreeScapeRender) and measures all of that. No files.
 */
export const SCAPES = [
  { id: 'off', label: 'Off' },
  { id: 'shore', label: 'Shore' },
  { id: 'rain', label: 'Rain' },
  { id: 'hearth', label: 'Hearth' }
] as const
export type Scape = (typeof SCAPES)[number]['id']
/**
 * How long it takes to come in once you start writing: a long build, as a film's score does, never a switch. The
 * bed comes first out of near silence, slow to start, and the chord's voices come in under it one by one, low to
 * high, the last about a minute and a half in.
 */
const SCAPE_IN = 90
const SCAPE_LEVEL = 0.55
let scape: { kind: Scape; context: AudioContext; out: GainNode; sources: AudioScheduledSourceNode[]; timer: number; start: number; slow: boolean } | null = null
/** How far into its build a soundscape is, 0 to 1. */
const built = (one: NonNullable<typeof scape>): number => (one.slow ? Math.min(1, (one.context.currentTime - one.start) / SCAPE_IN) : 1)
/** The build's curve from where it is now to its end, at the level `to`: slow to start, then swelling (its square). */
const buildRest = (one: NonNullable<typeof scape>, to: number): void => {
  const now = one.context.currentTime
  const from = built(one)
  one.out.gain.cancelScheduledValues(now)
  if (from >= 1) return void one.out.gain.setTargetAtTime(to, now, 0.1)
  const steps = 64
  const curve = new Float32Array(steps).map((_, i) => to * Math.pow(from + (1 - from) * (i / (steps - 1)), 2))
  one.out.gain.setValueCurveAtTime(curve, now, (1 - from) * SCAPE_IN)
}
;(window as unknown as { haligtreeScape?: () => unknown }).haligtreeScape = () => scape && { kind: scape.kind, level: scape.out.gain.value, volume, built: built(scape) }

/** Noise, dark (`smooth` near 1) or bright, `seconds` long, its two ends meeting at a whisper so a loop has no seam. */
function noise(context: BaseAudioContext, seconds: number, smooth: number, lift: number): AudioBuffer {
  const length = Math.round(context.sampleRate * seconds)
  const buffer = context.createBuffer(1, length, context.sampleRate)
  const data = buffer.getChannelData(0)
  let last = 0
  // A short burst meets its ends in a few samples: a 4000-sample fade left a 30 ms grain at a third of its level, and the drops and crackle near silent.
  const ends = Math.min(4000, Math.max(8, length / 16))
  for (let i = 0; i < length; i++) (last = last * smooth + (Math.random() * 2 - 1) * (1 - smooth)), (data[i] = last * lift * Math.min(1, i / ends, (length - i) / ends))
  return buffer
}
/** A slow glide to somewhere new between `from` and `to`. */
const roam = (param: AudioParam, at: number, from: number, to: number, over: number): void => void param.setTargetAtTime(from + Math.random() * (to - from), at, over)

/** The writing soundscape, `kind`, building over SCAPE_IN (or in a second, `slow` false, for a taste); a new kind takes over from the last. */
export function scapeStart(kind: Scape, slow = true): void {
  if (kind === 'off') return scapeStop()
  if (scape?.kind === kind) return
  scapeStop(1.5)
  const context = audio()
  if (!context) return
  const now = context.currentTime
  const out = context.createGain()
  out.gain.setValueAtTime(0, now)
  // Slow to start, then swelling: the level along a curve that lingers low (its square), so the first half minute is
  // felt more than heard. A taste comes in within a second.
  if (!slow) out.gain.linearRampToValueAtTime(SCAPE_LEVEL * volume, now + 1)
  out.connect(context.destination)
  out.connect(room(context))
  const { sources, wander } = scapeGraph(context, kind, out, now, 'all', slow)
  wander(now)
  scape = { kind, context, out, sources, timer: window.setInterval(() => wander(context.currentTime), 4000), start: now, slow }
  if (slow) buildRest(scape, SCAPE_LEVEL * volume)
  hear(`scape:${kind}`)
}

/**
 * One soundscape's sound into `out` from `now`: its chord and its bed (and
 * `wander`, called every 4 s, moves them on and lays down the next drops or
 * crackle). `parts` leaves one out, for the probe that measures them.
 */
function scapeGraph(context: BaseAudioContext, kind: Exclude<Scape, 'off'>, out: AudioNode, now: number, parts: 'all' | 'chord' | 'bed' = 'all', slow = false): { sources: AudioScheduledSourceNode[]; wander: (at: number) => void } {
  const sources: AudioScheduledSourceNode[] = []
  // A part left out goes to a gain connected to nothing.
  const chordOut = parts === 'bed' ? context.createGain() : out
  const bedOut = parts === 'chord' ? context.createGain() : out
  const look = SCAPE_LOOK[kind]
  const chord: { gain: GainNode; tone: OscillatorNode[]; level: number }[] = []
  // The chord, as the welcome's: D, A, E and F sharp, low and wide, two voices each a little apart, from the bottom up; well under the bed.
  for (const [hz, full, enter] of [[146.83, 0.03, 0], [220, 0.022, 0.8], [329.63, 0.012, 1.6], [369.99, 0.008, 2.4], [587.33, 0.003, 3.2]] as const) {
    const level = full * look.chord
    const gain = context.createGain()
    gain.gain.setValueAtTime(0, now)
    // Built slowly, each voice waits its turn under the bed (the lowest about twenty seconds in, the next ones
    // fourteen apart) and takes twenty seconds to arrive; a taste has them all in a few seconds.
    const wait = slow ? 20 + enter * 17.5 : enter
    gain.gain.setValueAtTime(0, now + wait)
    gain.gain.linearRampToValueAtTime(level, now + wait + (slow ? 20 : 3))
    gain.connect(chordOut)
    const tone = ([-4, 4] as const).map((detune) => {
      const voice = context.createOscillator()
      voice.frequency.value = hz
      voice.detune.value = detune
      voice.connect(gain)
      voice.start(now)
      sources.push(voice)
      return voice
    })
    chord.push({ gain, tone, level })
  }
  // The bed, which leads: long noise, darker or brighter, through a filter that moves.
  const bed = context.createBufferSource()
  bed.buffer = noise(context, look.loop, look.smooth, look.lift)
  bed.loop = true
  const filter = context.createBiquadFilter()
  filter.type = look.filter
  filter.frequency.value = look.hz[0]
  filter.Q.value = look.q
  const tide = context.createGain()
  tide.gain.setValueAtTime(0, now)
  tide.gain.linearRampToValueAtTime(look.bed, now + (slow ? 25 : 2.5))
  bed.connect(filter).connect(tide).connect(bedOut)
  bed.start(now)
  sources.push(bed)
  // Rain's drops and the fire's crackle and pops: one short burst, played now and then at a new pitch and level.
  const grain = kind === 'shore' ? null : noise(context, 0.03, 0.2, 1)
  const speck = (at: number, hz: number, level: number, rate: number, q: number, length = 0.03): void => {
    if (!grain) return
    const one = context.createBufferSource()
    one.buffer = grain
    one.playbackRate.value = rate
    const band = context.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = hz
    band.Q.value = q
    const gain = context.createGain()
    gain.gain.setValueAtTime(level, at)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length / rate)
    one.connect(band).connect(gain).connect(bedOut)
    one.start(at)
  }
  // A drop: a soft high tick that falls a little in pitch as it goes.
  const drop = (at: number, hz: number, level: number): void => {
    const tone = context.createOscillator()
    tone.frequency.setValueAtTime(hz, at)
    tone.frequency.exponentialRampToValueAtTime(hz * 0.7, at + 0.04)
    const gain = context.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(level, at + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.07)
    tone.connect(gain).connect(bedOut)
    tone.start(at)
    tone.stop(at + 0.08)
  }
  // The shore's waves, each 8 to 12 s: swelling in, the filter opening on its crest, and drawing back.
  let wave = now
  const waves = (until: number): void => {
    for (; wave < until; ) {
      const length = 8 + Math.random() * 4
      const crest = look.bed * (1.6 + Math.random() * 0.6)
      tide.gain.setTargetAtTime(crest, wave, length * 0.14)
      filter.frequency.setTargetAtTime(look.hz[1] * (0.8 + Math.random() * 0.3), wave, length * 0.14)
      tide.gain.setTargetAtTime(look.bed * 0.4, wave + length * 0.42, length * 0.16)
      filter.frequency.setTargetAtTime(look.hz[0], wave + length * 0.42, length * 0.18)
      wave += length
    }
  }
  // Every 4 s each part wanders a little somewhere new, and the next few seconds' waves, drops or crackle are laid down.
  const wander = (at: number): void => {
    if (kind === 'shore') waves(at + 8)
    else {
      roam(filter.frequency, at, look.hz[0], look.hz[1], 3)
      roam(tide.gain, at, look.bed * 0.8, look.bed * 1.15, 2)
    }
    for (const voice of chord) {
      roam(voice.gain.gain, at + 1, voice.level * 0.55, voice.level * 1.15, 4)
      voice.tone.forEach((tone, i) => roam(tone.detune, at, i ? 1 : -7, i ? 7 : -1, 5))
    }
    // Rain: soft drops, four to seven a second, never in time.
    if (kind === 'rain') for (let i = 0; i < 16 + Math.random() * 8; i++) {
      const when = at + Math.random() * 4
      drop(when, 1400 + Math.random() * 1600, 0.1 + Math.random() * 0.06)
      speck(when, 2500 + Math.random() * 2500, 0.03 + Math.random() * 0.03, 0.8 + Math.random() * 0.6, 3)
    }
    // The fire: crackle in small clusters with rests between, and now and then a deeper pop.
    if (kind === 'hearth') {
      for (let n = 0; n < 2 + Math.random() * 3; n++) {
        const from = at + Math.random() * 4
        for (let i = 0; i < 2 + Math.random() * 5; i++) speck(from + Math.random() * 0.4, 1200 + Math.random() * 2800, 0.1 + Math.random() * 0.12, 0.6 + Math.random() * 0.8, 0.9, 0.02)
      }
      for (let n = 0; n < Math.random() * 2.5; n++) speck(at + Math.random() * 4, 260 + Math.random() * 300, 0.12 + Math.random() * 0.1, 0.5, 1.5, 0.05)
    }
  }
  return { sources, wander }
}

/** Each soundscape's own bed, and how far under it its chord sits (a share of the welcome's chord). */
const SCAPE_LOOK: Record<Exclude<Scape, 'off'>, { chord: number; bed: number; loop: number; smooth: number; lift: number; filter: BiquadFilterType; hz: [number, number]; q: number }> = {
  // Surf: dark noise through a lowpass that opens on each wave.
  shore: { chord: 0.22, bed: 0.055, loop: 9.7, smooth: 0.97, lift: 6, filter: 'lowpass', hz: [300, 1300], q: 0.6 },
  // A steady, brighter hiss.
  rain: { chord: 0.2, bed: 0.056, loop: 7.3, smooth: 0.3, lift: 1.6, filter: 'bandpass', hz: [2800, 4200], q: 0.5 },
  // A warm low rumble.
  hearth: { chord: 0.25, bed: 0.06, loop: 9.7, smooth: 0.985, lift: 9, filter: 'lowpass', hz: [160, 260], q: 0.8 }
}

/**
 * For the probes: `seconds` of a soundscape rendered offline at full level
 * (no fade in), all of it or only its chord or its bed, as samples.
 */
;(window as unknown as { haligtreeScapeRender?: unknown }).haligtreeScapeRender = async (kind: Exclude<Scape, 'off'>, parts: 'all' | 'chord' | 'bed' = 'all', seconds = 20): Promise<Float32Array> => {
  const context = new OfflineAudioContext(1, Math.round(44100 * seconds), 44100)
  const out = context.createGain()
  out.gain.value = SCAPE_LEVEL
  out.connect(context.destination)
  out.connect(room(context))
  const { wander } = scapeGraph(context, kind, out, 0, parts)
  for (let at = 0; at < seconds; at += 4) wander(at)
  return (await context.startRendering()).getChannelData(0)
}

/** The soundscape goes, over `seconds`: you left the page, closed the window, or stopped writing a while. */
export function scapeStop(seconds = 2): void {
  if (!scape) return
  const { context, out, sources, timer } = scape
  scape = null
  clearInterval(timer)
  const now = context.currentTime
  out.gain.cancelScheduledValues(now)
  out.gain.setValueAtTime(out.gain.value, now)
  out.gain.setTargetAtTime(0, now, seconds / 4)
  for (const one of sources) one.stop(now + seconds + 0.3)
  hear('scape-end')
}

let sampled = 0
/** A taste of a soundscape for Settings: in over a second, held a few seconds, gone. */
export function scapeSample(kind: Scape): void {
  scapeStop(0.6)
  clearTimeout(sampled)
  if (kind === 'off') return
  scapeStart(kind, false)
  const playing = scape
  if (!playing) return
  playing.out.gain.cancelScheduledValues(playing.context.currentTime)
  playing.out.gain.setTargetAtTime(SCAPE_LEVEL * volume, playing.context.currentTime, 0.3)
  sampled = window.setTimeout(() => scape === playing && scapeStop(1.5), 4000)
}
