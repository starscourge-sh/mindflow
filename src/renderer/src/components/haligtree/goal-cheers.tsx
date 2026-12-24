import { CHEERS, setCheer, type Cheer } from '@/lib/cheers'
import { haligtree, useLive, type Settings } from '@/lib/haligtree'
import { Pick } from './display'
import { Island, PanelRow } from './ui'

/** What a goal and a checkpoint play once reached, chosen where they are kept: in Goals' Display. */
export function CheerRows(): React.JSX.Element | null {
  const settings = useLive(haligtree.settings, null as Settings | null)
  if (!settings) return null
  return (
    <Island compact name="Once it is reached" title="Once it is reached">
      {settings.celebrate === false ? (
        <button type="button" data-cheers-off onClick={() => window.dispatchEvent(new CustomEvent('haligtree:settings-at', { detail: 'Celebrate milestones' }))} className="w-full rounded-md px-2 py-1.5 text-left text-pretty hover:bg-accent/50">
          Nothing plays: “Celebrate milestones” is off in Settings
        </button>
      ) : CHEERS.map(({ id, label, options }) => (
        <PanelRow key={id} label={label}>
          <Pick options={options} chosen={[settings[id]]} many={false} onPick={(plays) => setCheer(id, plays as Cheer)} />
        </PanelRow>
      ))}
    </Island>
  )
}
