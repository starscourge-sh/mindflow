import { call, useLive } from './haligtree'

/** How many of each Start fresh put away and nobody has brought back yet (main start-fresh.ts `fresh:away`). */
type Away = { tasks: number; goals: number; cards: number }
const NOTHING: Away = { tasks: 0, goals: 0, cards: 0 }

/**
 * For an empty page after “Start fresh”: where the person's own went, said after its example's one thing to try, as
 * Gems and Questions say it. Tasks, Goals and Review showed only made-up rows, as if theirs were lost.
 */
export const useFreshAway = (): Away => useLive(() => call<Away>('fresh:away'), NOTHING, [], ['item'], 'fresh-away')
