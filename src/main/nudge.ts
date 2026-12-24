/** A task whose time has come: `at` is that time, null for none; `again`: asked for the second time. */
export type DueTask = { id: string; title: string; at: string | null; again: boolean }
/** An in-app nudge: a small card over everything, with its own answers (tasks due, the review, a session ended while away). */
export type Nudge =
  /** Every task due at this look, in one card however many there are. */
  | { kind: 'task'; tasks: DueTask[] }
  /** `minutes`: about how long they take, worked out from your own answers; null, not said. */
  | { kind: 'review'; text: string; again: boolean; cards: number; minutes: number | null }
  | { kind: 'away'; id: string; goal: string; endedAt: string; timer: boolean; breakOf: boolean; idle: boolean; /** Ended by the Mac's sleep (Settings): when it slept, and how it ended. */ sleptAt?: string; choice?: 'abandon' | 'finish' }
  /** A sticky just taken off the desktop, or all of them hidden (`count`), with a way to bring it back: its first words and its paper's colour, to draw it. */
  | { kind: 'sticky'; id: string; title: string; words: string; tint: string | null; count: number }
  /** A website sent away during a focus round (site-block.ts): until when, null with no length; `id` is the site. `allowMinutes`: how long “Allow” lets it through. */
  | { kind: 'blocked'; id: string; site: string; until: string | null; allowMinutes: number; /** Work hours keep it closed, no focus round. */ hours: boolean; /** Said above the pill, the screen's foot being too near under it: its window grows upward. Set by the main process. */ above?: boolean }
  /** A practice offered at its time (practices.ts), when the bubble is not shown. */
  | { kind: 'practice'; id: string; offer: import('./practices').Offer }
  /** What was running in the book just left, ended as this one opened (`book`: that one's name). */
  | ({ kind: 'left'; id: string; book: string } & import('./overrun').LeftRunning)
  /** A save that failed in a window with no notices of its own (the pill, a goal's card, the meeting card): said here. `id` is the words. */
  | { kind: 'failed'; id: string; text: string }
