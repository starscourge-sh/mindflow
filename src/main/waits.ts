/**
 * How long a notice stays, one of three by what it asks of you (the owner, 24 Dec: "there are arbitrary places with
 * arbitrary graceperiod seconds that dont agree"). Every window and the main process read these; test/waits.test.ts fails
 * on a notice with a number of its own.
 */

/** Something you did, with “Undo”: how long it can be taken back, and how long confetti waits for it. */
export const TAKE_BACK = 6_000
/** Something to read: a problem, a site sent away, a notice with a button. */
export const READ = 12_000
/** Something to answer: a practice, a review, a task, what a session came to. */
export const ANSWER = 2 * 60_000
/** Asked while you were away from the Mac: it is still there when you are back. */
export const ANSWER_AWAY = 10 * 60_000
/** Nothing asked and nothing to take back: a word that it was done. */
export const SAID = 3_200
