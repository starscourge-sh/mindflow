// Puts tasks back in the projects Start fresh took them out of (18 Dec 2026). Before that day's fix, Start fresh moved
// every open task into one archived "From before", so each project was left saying "Nothing yet" in the Archive.
//
//   Quit Haligtree first, then:
//   node scripts/put-tasks-back.mjs "<backup folder>/haligtree.db" "<book folder>/haligtree.db"
//
// The backup is the copy Start fresh made first ("before start fresh <day>"): use the earliest of that day, made before
// any task was moved. The book is changed; a whole copy of it is made beside it first. The backup is only read.
// For every task that was open in a project in the backup and now sits in "From before" (or in no project), it puts back
// its project and group, and the note of where it was, so bringing it back from Maybe returns it there. A project missing
// from the book is made again from the backup's row, archived as its siblings are. Nothing is deleted.
import { DatabaseSync } from 'node:sqlite'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

const [from, to] = process.argv.slice(2).map((one) => one && resolve(one))
if (!from || !to || !existsSync(from) || !existsSync(to) || from === to) {
  console.error('Usage: node scripts/put-tasks-back.mjs <backup haligtree.db> <book haligtree.db> (two different files that exist)')
  process.exit(1)
}

const book = new DatabaseSync(to)
const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
const copy = `${to}.before-put-tasks-back-${stamp}`
book.exec(`vacuum into '${copy.replaceAll("'", "''")}'`)
console.log(`Copy of the book made first: ${copy}`)
const old = new DatabaseSync(from, { readOnly: true })

const fromBefore = new Set(book.prepare("select id from note_groups where list = 'projects' and name = 'From before'").all().map((one) => one.id))
const now = new Map(book.prepare('select id, project_id as project from tasks').all().map((one) => [one.id, one.project]))
// Open in a project in the backup, and now in "From before" or in no project.
const lost = old.prepare("select id, project_id as project, task_group, held_at as held, step_of as step from tasks where status = 'open' and project_id is not null").all()
  .filter((one) => now.has(one.id) && (now.get(one.id) === null || fromBefore.has(now.get(one.id))))

const oldProjects = new Map(old.prepare("select * from note_groups where list = 'projects'").all().map((one) => [one.id, one]))
const name = (id) => oldProjects.get(id)?.name ?? id
const columns = new Set(book.prepare('pragma table_info(note_groups)').all().map((one) => one.name))
// Archived as its siblings are: at the moment Start fresh archived them.
const siblingsAt = book.prepare("select max(archived_at) as at from note_groups where list = 'projects' and name != 'From before'").get().at ?? new Date().toISOString()

const per = new Map()
book.exec('begin')
try {
  for (const project of new Set(lost.map((one) => one.project))) {
    if (book.prepare('select 1 from note_groups where id = ?').get(project)) continue
    const row = Object.entries({ ...oldProjects.get(project), archived_at: siblingsAt }).filter(([key]) => columns.has(key))
    book.prepare(`insert into note_groups (${row.map(([key]) => key).join(', ')}) values (${row.map(() => '?').join(', ')})`).run(...row.map(([, value]) => value))
    const place = old.prepare("select position from note_order where list = 'projects' and id = ?").get('g:' + project)
    if (place) book.prepare("insert or ignore into note_order (list, id, position) values ('projects', ?, ?)").run('g:' + project, place.position)
    book.prepare("insert or ignore into fresh_away (kind, id, was, at) values ('project', ?, '{}', ?)").run(project, siblingsAt)
    console.log(`Made again: the project "${name(project)}", archived`)
  }
  for (const one of lost) {
    book.prepare('update tasks set project_id = ?, task_group = ? where id = ?').run(one.project, one.task_group, one.id)
    book.prepare("update fresh_away set was = ? where kind = 'task' and id = ? and back_at is null")
      .run(JSON.stringify({ project: one.project, group: one.task_group, held: one.held }), one.id)
    const count = per.get(one.project) ?? { tasks: 0, steps: 0 }
    one.step ? count.steps++ : count.tasks++
    per.set(one.project, count)
  }
  book.exec('commit')
} catch (error) {
  book.exec('rollback')
  console.error(`Nothing changed: ${error.message}`)
  process.exit(1)
}

const rows = [...per].map(([id, count]) => [name(id), count]).sort((a, b) => a[0].localeCompare(b[0]))
for (const [project, count] of rows) console.log(`${project}: ${count.tasks} task${count.tasks === 1 ? '' : 's'}${count.steps ? ` and ${count.steps} subtask${count.steps === 1 ? '' : 's'}` : ''} put back`)
console.log(`In all: ${lost.length} put back in ${rows.length} project${rows.length === 1 ? '' : 's'}.`)
book.close()
old.close()
