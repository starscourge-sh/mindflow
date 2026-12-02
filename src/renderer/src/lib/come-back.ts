import { haligtree, type Settings } from '@/lib/haligtree'
import type { BackDial, BackKind } from '../../../main/come-back'

/** One kind's switch or dial in "What comes back" changed, the others kept as they are (Settings, the Feed's switches). */
export const setBack = (settings: Settings, kind: BackKind, patch: Partial<BackDial>): Promise<unknown> =>
  haligtree.setSettings({ comeBack: { ...settings.comeBack, [kind]: { ...settings.comeBack?.[kind], ...patch } } })
