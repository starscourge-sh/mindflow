import { useState } from 'react'
import { CircleOff, Snowflake, Telescope } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { chime } from '@/lib/sound'
import { HoldButton } from './hold-button'
import { HintOver, POP, PopIsland } from './goal-marks'
import { PlainField } from './presets'

/** A goal put away from the foot of its page: on ice, for someday, or given up, with a reason if there is one. */
export function PutAway({ name, onIce, onSomeday, onGiveUp }: { name: string; onIce: () => void; onSomeday?: () => void; onGiveUp: (why: string | null) => void }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [why, setWhy] = useState('')
  return (
    <div className="g-ways">
      <button type="button" data-goal-ice onClick={onIce}><Snowflake strokeWidth={1.75} /><span>Put it on ice<small>Its days stop until you take it back</small></span></button>
      {onSomeday && <button type="button" data-goal-no-day onClick={onSomeday}><Telescope strokeWidth={1.75} /><span>Leave it for someday<small>You still want it, with no days for now</small></span></button>}
      <Popover open={open} onOpenChange={(to) => (chime(to ? 'open' : 'fold'), setOpen(to))}>
        <PopoverTrigger asChild><button type="button" data-goal-give-up><CircleOff strokeWidth={1.75} /><span>Give it up…<small>It moves to “Ended”, with its log</small></span></button></PopoverTrigger>
        <PopoverContent align="end" className={`${POP} w-72!`}>
          <p className="px-2 pt-1 pb-1.5 text-pretty">Give up “{name}”?</p>
          <PopIsland compact>
            <HintOver what="why" empty={!why} className="m-2">
              <PlainField data-goal-why-not label="Why, if you want to say" placeholder="" value={why} onChange={setWhy} className="block min-h-10 w-full text-control" />
            </HintOver>
          </PopIsland>
          <p className="px-2 pt-1.5 pb-1.5 text-meta text-muted-foreground text-pretty">A reason is up to you. It is kept as the last line of its log.</p>
          <span data-goal-give-up-hold className="block"><HoldButton variant="outline" className="w-full" done="Giving it up…" onHold={() => (setOpen(false), onGiveUp(why.trim() || null))}>Hold to give it up</HoldButton></span>
        </PopoverContent>
      </Popover>
    </div>
  )
}
