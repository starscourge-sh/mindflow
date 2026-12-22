/**
 * The colour of each place a thing is sent to, one list: its row in the sidebar (places.tsx) and what flies there
 * (fly-home.ts) wear the same one. Kept twice, a gem flew purple to a pink row and a question in the accent to a blue
 * one (22 Dec). A file of its own, so the flight never loads the sidebar.
 */
export const PLACE_TINT = { inbox: 'blue', questions: 'blue', nuggets: 'pink', today: 'green', media: 'purple' } as const
