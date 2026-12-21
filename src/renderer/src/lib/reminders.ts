import { useEffect } from 'react'
import { haligtree, splitTags, type Task } from './haligtree'
import { chime } from './sound'
import { toast } from '@/components/haligtree/ui'
import { quoted } from '../../../main/clip'
import { num } from '../../../main/dates'
import { readTask } from '../../../main/task-words'

/**
 * A task in your Mac's Reminders (main/reminders.ts): the menu line that puts
 * it there or takes it out, and the keeping in step, from the main window: a
 * tick in Reminders makes the task done here (said quietly once), and a task
 * done here is ticked there. Read every minute while the window is open and
 * each time it comes to the front.
 */

let linked = new Set<string>()
const load = (): Promise<void> => window.api.haligtree<string[]>('reminders:linked').then((ids) => void (linked = new Set(ids)), () => undefined)
if (typeof window !== 'undefined' && window.api) void load()

type Said = { status: string; why?: string; unsigned?: boolean }
/** Each cause as main checked it (main/mac-ask.ts): could not ask at all, or refused, and then maybe an earlier build's switch. */
const notIn = (said: Said): void =>
  said.status === 'failed'
    ? toast(`Haligtree could not ask Reminders: ${said.why ?? 'it gave no reason'}. Try once more`, undefined, 'error')
    : toast(said.unsigned
      ? 'macOS refuses Reminders to this build. Builds are not signed by a developer yet, so a switch turned on for an earlier one may not count: remove Haligtree in Privacy & Security, Reminders, and add it again'
      : 'Haligtree can’t reach Reminders yet: allow it in System Settings, Privacy & Security, Reminders', undefined, 'info', { label: 'Open Settings', key: 'S', run: () => void window.api.haligtree('reminders:privacy') })

const nameOf = (task: Task): string => splitTags(task.title).text || task.title
const takeOut = async (tasks: Task[]): Promise<void> => {
  for (const task of tasks) await window.api.haligtree('reminders:remove', task.id)
  await load()
}

/** One task or several, with one notice and one Undo. Refused, it stops there and says why once. */
export async function addToReminders(tasks: Task[]): Promise<void> {
  const put: Task[] = []
  let refused: Said | null = null
  for (const task of tasks) {
    // Known here first, so the lists main redraws on the change already say "Take out of Reminders".
    linked.add(task.id)
    const said = await window.api.haligtree<Said>('reminders:add', task.id, nameOf(task), task.dueAt, !!task.allDay)
    if (said.status === 'on') put.push(task)
    else { linked.delete(task.id); refused = said; break }
  }
  if (put.length) {
    await load()
    chime('noted')
    toast(put.length === 1 ? `In Reminders: ${quoted(nameOf(put[0]), 80)}. Ticked there, it is done here` : `In Reminders: ${num(put.length)} tasks. Ticked there, they are done here`, () => void takeOut(put))
  }
  if (refused) notIn(refused)
}

/** Whether you keep tasks in Reminders already: a brain dump then puts its tasks there too, unless you say not. */
export const remindersInUse = (): boolean => linked.size > 0

/**
 * A task just made (a brain dump's) put in Reminders quietly, its day read from its words as the task's was. Refused,
 * it says so once; true when it is there.
 */
export async function inReminders(id: string, words: string): Promise<boolean> {
  const read = readTask(words)
  const said = await window.api.haligtree<Said>('reminders:add', id, splitTags(read.title).text || read.title, read.due, read.allDay)
  if (said.status !== 'on') return (notIn(said), false)
  linked.add(id)
  return true
}

export async function outOfReminders(tasks: Task[]): Promise<void> {
  for (const task of tasks) linked.delete(task.id)
  await takeOut(tasks)
  chime('off')
  toast(tasks.length === 1 ? 'Taken out of Reminders' : `Taken out of Reminders: ${num(tasks.length)} tasks`, () => void addToReminders(tasks))
}

/**
 * The task menu's line, for one task or several: one-off tasks only (a repeating one repeats in its own way there), and
 * among several the ones not there yet go in; all of them there, they come out. Its words and what it does are read as
 * the menu opens, so a list drawn before the task went to Reminders still says the truth.
 */
export const remindersItem = (all: Task[], after: () => void = () => undefined): { label: string; hint?: string; run: () => void } | false => {
  const tasks = all.filter((task) => task.status === 'open' && !task.recurrence)
  const loose = (): Task[] => tasks.filter((task) => !linked.has(task.id))
  return tasks.length > 0 && {
    get label() { return loose().length ? 'Add to Reminders' : 'Take out of Reminders' },
    get hint() { return loose().length ? `Your Mac’s Reminders; ${all.length === 1 ? 'its tick comes' : 'their ticks come'} back` : all.length === 1 ? 'It stays here' : 'They stay here' },
    run: () => void (loose().length ? addToReminders(loose()) : outOfReminders(tasks)).then(after),
  }
}

/** Ticks kept in step both ways, from the main window. */
export function useRemindersInStep(): void {
  useEffect(() => {
    let busy = false
    const step = async (): Promise<void> => {
      if (busy || !linked.size) return
      busy = true
      try {
        const states = await window.api.haligtree<{ task: string; completed: boolean }[]>('reminders:state')
        if (states.length < linked.size) await load()
        if (!states.length) return
        const tasks = await haligtree.tasks()
        for (const one of states) {
          const task = tasks.find((each) => each.id === one.task)
          if (!task) continue
          if (one.completed && task.status === 'open') {
            await window.api.haligtree('task:done', task.id)
            chime('done')
            toast(`Ticked in Reminders: ${quoted(splitTags(task.title).text || task.title, 80)} is done`)
          } else if (!one.completed && task.status === 'done') await window.api.haligtree('reminders:tick', task.id, true)
        }
      } finally {
        busy = false
      }
    }
    const timer = window.setInterval(() => void step(), 60_000)
    window.addEventListener('focus', step)
    void step()
    return () => (window.clearInterval(timer), window.removeEventListener('focus', step))
  }, [])
}
