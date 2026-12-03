/** An in-app nudge: a small card over everything, with its own answers (a task due, the review, a session ended while away). */
export type Nudge =
  | { kind: 'task'; id: string; title: string; again: boolean }
  | { kind: 'review'; text: string; again: boolean }
  | { kind: 'away'; id: string; goal: string; endedAt: string; timer: boolean; breakOf: boolean; idle: boolean; /** Ended by the Mac's sleep (Settings): when it slept, and how it ended. */ sleptAt?: string; choice?: 'abandon' | 'finish' }
  /** A sticky just hidden from its own button: said once, with a way to bring it back. `id` is its key. */
  | { kind: 'sticky'; id: string; title: string }
  /** A website sent away during a focus round (site-block.ts): until when, null with no length; `id` is the site. `allowMinutes`: how long “Allow” lets it through. */
  | { kind: 'blocked'; id: string; site: string; until: string | null; allowMinutes: number; /** Said above the pill, the screen's foot being too near under it: its window grows upward. Set by the main process. */ above?: boolean }
  /** A practice offered at its time (practices.ts), when the bubble is not shown. */
  | { kind: 'practice'; id: string; offer: import('./practices').Offer }
  /** A save that failed in a window with no notices of its own (the pill, a goal's card, the meeting card): said here. `id` is the words. */
  | { kind: 'failed'; id: string; text: string }
