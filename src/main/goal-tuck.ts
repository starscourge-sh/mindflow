/**
 * Whether a goal's card that is up comes down when the goals are looked at again (index.ts, beacons: as a goal
 * changes, and every half minute by the menu bar's clock). It stays while its goal asks for a card of its own; and
 * one stuck by hand stays while its goal is open, whatever the goal's “Goal on screen” says: it is the person's own,
 * and taken down here it vanished by itself within half a minute of being stuck, with nothing changed.
 *
 * Pure, so it can be read and tested apart from any window.
 */
export const cardComesDown = (goalAsksForIt: boolean, stuckByHand: boolean, goalOpen: boolean): boolean => !goalAsksForIt && !(stuckByHand && goalOpen)
