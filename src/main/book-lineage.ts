import type { DatabaseSync } from 'node:sqlite'
import { LABEL } from './book-words'

/**
 * Where something came from and what it became: the lineage both ways. What links to it is the foot's "linked
 * mentions" (cut list #92: "Linked from" in Details said it again). A read of the book and nothing else, on the reading
 * thread: every note's words are looked through for the thing's id, and on main it held every window 40 to 110 ms at each
 * card shown in Review and each note opened with its Details out (23 Dec).
 */
export function lineageOf(db: DatabaseSync, id: string) {
  // Words in a note made into something stay there marked as kept, with its id (extensions/kept.ts).
  const keptIn = `%"keptId":"${id}"%`
  const body = (db.prepare('select body from captures where id = ? union all select body from nuggets where id = ?').get(id, id) as { body: string | null } | undefined)?.body ?? ''
  const kept = [...new Set([...body.matchAll(/"keptId":"([^"]+)"/g)].map((one) => one[1]))]
  const once = (rows: never[]): never[] => rows.filter((row: { id: string }, at) => rows.findIndex((one: { id: string }) => one.id === row.id) === at)
  return {
    from: once([
      ...(db.prepare(`select 'capture' as type, id, ${LABEL} as title, kind, private from captures where id in (select capture_id from nuggets where id = ? union select origin_capture_id from tasks where id = ?
        union select origin_id from captures where id = ? union select item_id from task_links where task_id = ?) or (id != ? and body like ?)`).all(id, id, id, id, id, keptIn) as never[]),
      ...(db.prepare('select tier as type, id, title, private from nuggets where id = (select origin_id from captures where id = ?) or (id != ? and body like ?)').all(id, id, keptIn) as never[]),
      // A task made from another's subtask: that task.
      ...(db.prepare("select 'task' as type, id, title, private from tasks where id = (select origin_capture_id from tasks where id = ?)").all(id) as never[]),
      // The gems a note or a gem was made from (a page from gems: `article`).
      ...(JSON.parse((db.prepare('select origins from captures where id = ? union all select origins from nuggets where id = ?').get(id, id) as { origins: string | null } | undefined)?.origins ?? '[]') as string[])
        .map((origin) => db.prepare('select tier as type, id, title, private from nuggets where id = ?').get(origin) as never)
        .filter(Boolean)
    ]),
    became: once([
      ...(db.prepare("select tier as type, id, title, private from nuggets where capture_id = ? or origins like ?").all(id, `%"${id}"%`) as never[]),
      // A note made from it (a gem in a page made from gems).
      ...(db.prepare(`select 'capture' as type, id, ${LABEL} as title, kind, private from captures where origins like ?`).all(`%"${id}"%`) as never[]),
      // Its own task, or one it became part of with others.
      ...(db.prepare("select 'task' as type, id, title, private from tasks where origin_capture_id = ? or id in (select task_id from task_links where item_id = ?)").all(id, id) as never[]),
      ...(db.prepare(`select 'capture' as type, id, ${LABEL} as title, kind, private from captures where origin_id = ?`).all(id) as never[]),
      // Kept as a clue in a question someone is holding.
      ...(db.prepare('select tier as type, id, title, private from nuggets where id in (select item_id from glosses where source_id = ?)').all(id) as never[]),
      // Its words marked as kept: what they became.
      ...(kept.flatMap((one) => [
        db.prepare('select tier as type, id, title, private from nuggets where id = ?').get(one),
        db.prepare("select 'task' as type, id, title, private from tasks where id = ?").get(one),
        db.prepare(`select 'capture' as type, id, ${LABEL} as title, kind, private from captures where id = ?`).get(one)
      ]).filter(Boolean) as never[])
    ])
  }
}
