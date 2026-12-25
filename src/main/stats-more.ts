import { ipcMain } from 'electron'
import { database } from './captures'
import { goalWork } from './goal-work'

export function registerStatsMore(): void {
  const db = database()
  // Goals: each open goal's steps (its logs, and what the tasks and habits that are part of it came to, as its page lists
  // them) in each of the last four weeks, and its day.
  ipcMain.handle('haligtree:stats:goals', () => {
    const goals = db.prepare("select id, title, goal_at as day from nuggets where tier = 'goal' and closed_at is null and binned_at is null and archived_at is null order by goal_at is null, goal_at").all() as { id: string; title: string; day: string | null }[]
    const steps = db.prepare(`select * from (select created_at as at from glosses where item_id = ?1 union all select at from (${goalWork('?1')})) where at >= ?2`)
    const from = Date.now() - 28 * 86_400_000
    return goals.map((goal) => {
      const weeks = [0, 0, 0, 0]
      for (const one of steps.all(goal.id, new Date(from).toISOString()) as { at: string }[]) weeks[Math.min(3, Math.floor((Date.parse(one.at) - from) / (7 * 86_400_000)))] += 1
      return { ...goal, weeks }
    })
  })
}
