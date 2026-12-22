import { useEffect, useState } from 'react'
import { useHas } from '@/lib/needs'
import { call } from '@/lib/haligtree'
import { Switch } from '@/components/ui/switch'
import { RenamePreview, type Long } from './names-preview'
import { Setting } from './settings-view'
import { plural } from '../../../../main/dates'

/** Settings opened at one of its rows (settings-view.tsx `asked`): where a list whose naming finished out of sight is. */
const settingsAt = (row: string) => (): void => void window.dispatchEvent(new CustomEvent('haligtree:settings-at', { detail: row }))

/** A long name and, on, the short one Apple Intelligence gives it, the long one kept under it. */
const LongNamesSample = ({ on }: { on: boolean }): React.JSX.Element => (
  <span data-preview="long-names" data-on={on || undefined} className="flex h-9 w-40 flex-col justify-center overflow-hidden rounded-md border bg-background px-2 leading-none">
    <span className={`truncate text-[0.5882rem] font-semibold text-foreground transition-opacity duration-200 ${on ? '' : 'opacity-0'}`}>Build a database in Go</span>
    <span className="mt-[0.1765rem] truncate text-[0.5294rem] text-muted-foreground">Go: Code a database in 45 steps: a series of…</span>
  </span>
)

/**
 * Settings' "Name long notes for me" (main/long-names.ts): on, each note or task made with a long name is named
 * short by Apple Intelligence on this Mac, its long name kept. "Rename the long ones…" does those already kept:
 * a list to look over first, each name changeable or left out, then one notice with Undo.
 */
export function LongNamesSetting({ on, set, suggest, setSuggest }: { on: boolean; set: (on: boolean) => void; suggest: boolean; setSuggest: (on: boolean) => void }): React.JSX.Element | null {
  // Not drawn at all on a Mac without Apple Intelligence: Settings' "Apple Intelligence" line says what it would add.
  if (!useHas('ai')) return null
  return (
    <div data-mac-needs="ai">
      {/* Asked, one note at a time, under a long note (note-offers.tsx); its banner's “Stop suggesting names” turns this off. */}
      <Setting title="Suggest names for long notes" note="Open a note whose name runs past seven words or 56 letters, and Hal AI offers a short one under it; you choose."
        keywords="suggest name rename shorter long title offer stop suggesting">
        <Switch aria-label="Suggest names for long notes" checked={suggest} onCheckedChange={setSuggest} />
      </Setting>
      <Setting title="Name long notes for me" note="A note or task made with a name past seven words or 56 letters gets a short one from Hal AI; the long one stays."
        more="A note keeps its long first line under the short name, and is found by either. A task's long words move to its description. On this Mac, with nothing sent anywhere."
        keywords="rename long name title short apple intelligence alias backfill task description auto name"
        below={(
          <div data-long-names>
            <RenamePreview run="long-names" again={settingsAt('long-names')} offer="Rename the long ones I have…" list={() => call<Long[]>('names:long')} ask={(one) => call<string | null>('names:ask', one.name)}
              done={(count) => `Renamed ${plural(count, 'note or task', 'notes and tasks')}, their long names kept`} kind={(one) => (one.kind === 'task' ? 'Task' : 'Note')} />
          </div>
        )}>
        <LongNamesSample on={on} />
        <Switch aria-label="Name long notes for me" checked={on} onCheckedChange={set} />
      </Setting>
    </div>
  )
}

/** How recordings were (or would be) named: after their events, by what was said, or some each way. */
const namedHow = (list: Long[]): string => (list.every((one) => one.fromEvent) ? 'after their events' : list.some((one) => one.fromEvent) ? 'after their events or by what was said' : 'by what was said')

/**
 * Under Settings' "Apple Intelligence": the recordings kept before it named them ("Recording, 8 Nov at 15:28"),
 * offered while there are any, each named after its event or by what was said in its first minutes, after a look over the list.
 * Nothing at all where it is off or this Mac lacks it (main/long-names.ts gives none).
 */
export function RecordingNames({ on }: { on: boolean }): React.JSX.Element | null {
  const [offered, setOffered] = useState<Long[]>([])
  const count = offered.length
  const [seen, setSeen] = useState(0)
  useEffect(() => {
    if (!on) return setOffered([])
    let live = true
    void call<Long[]>('names:recordings').then((list) => live && setOffered(list))
    return () => void (live = false)
  }, [on, seen])
  if (!on || !count) return null
  return (
    <div data-recording-names>
      <RenamePreview run="recording-names" again={settingsAt('recording-names')} offer={`Name ${plural(count, 'recording')} ${namedHow(offered).replace('their events', count === 1 ? 'its event' : 'their events')}…`} list={() => call<Long[]>('names:recordings')} ask={(one) => call<string | null>('names:recording', one.id)}
        done={(n, picked) => `Named ${plural(n, 'recording')} ${namedHow(picked)}, their old names kept`} kind={() => 'Recording'} after={() => setSeen((at) => at + 1)} />
    </div>
  )
}
