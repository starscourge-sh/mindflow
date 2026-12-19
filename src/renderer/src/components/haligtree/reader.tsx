import { useEffect, useState } from 'react'
import { readNow } from '@/lib/early-read'
import { isNote, useLive, haligtree, type KeptWhole, type TaskFull } from '@/lib/haligtree'
import { TaskDetail } from './tasks-view'
import { ItemDetail } from './items-view'
import { GoalDetail } from './goals-view'

/**
 * A task, goal, gem, article or question, open in the prompt or a small window: the same page the main window
 * shows for its kind (a goal its countdown and road, never a plain note), so reading or changing one never means
 * switching apps.
 */
export function Reader({ type, id, onOpen, onClose }: {
  type: string
  id: string
  onOpen: (type: string, id: string) => void
  onClose: () => void
}): React.JSX.Element | null {
  // Read already (the pointer rested on its row, or it was open lately): drawn on those words at once,
  // not empty first and again once a read comes back. A copy, as the read below marks what it starts on.
  const [early] = useState(() => {
    const got = readNow<TaskFull | KeptWhole>(type, id)
    return got ? { ...got } : null
  })
  const task = useLive(() => (type === 'task' ? haligtree.task(id) : Promise.resolve(null)), (type === 'task' ? early : null) as TaskFull | null, [type, id])
  const item = useLive(() => (type === 'task' ? Promise.resolve(null) : haligtree.item(id)), (type === 'task' ? null : early) as KeptWhole | null, [type, id])
  // Moved to the Bin (from the panel beside it, the main window, anywhere): it closes, back to your note,
  // rather than staying open as if it were still there.
  const binned = type === 'task' ? task?.id === id && task.status === 'dropped' : item?.id === id && !!(item as { binnedAt?: string | null }).binnedAt
  useEffect(() => void (binned && onClose()), [binned]) // eslint-disable-line react-hooks/exhaustive-deps
  // Only once the one asked for has loaded: the last one read lingers while
  // the next loads, and showing it under the new key opened the wrong note,
  // with its edits going to the wrong place.
  if (type === 'task') return task?.id === id ? <TaskDetail key={id} task={task} onClose={onClose} onOpen={onOpen} /> : null
  if (item?.id !== id) return null
  return !isNote(item) && item.tier === 'goal' ? <GoalDetail key={id} item={item} /> : <ItemDetail key={id} item={item} onOpen={onOpen} />
}
