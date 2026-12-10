import { Rolling } from "@/components/haligtree/ui"

/** The rail's head: where it is, and the minutes left, rolling as every count does. Handed to a long note's first screen, which draws the same. */
export const railHead = (minutes: number): React.JSX.Element => (
  <>
    <span>On this page</span>
    {minutes > 0 && <span data-rail-minutes><Rolling text={minutes} /> min left</span>}
  </>
)
