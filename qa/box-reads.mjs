// Quick capture reads what is typed (App.tsx, lib/box-tokens.ts, components/haligtree/will-do.tsx, main/write.ts
// `ai:kind`), the Mac's model stood in (HALIGTREE_QA_CAPS=ai, HALIGTREE_QA_KIND). What it read is said on ONE quiet
// line under the words, whose room is kept from the start, so the box never grows as a reading comes:
// 1. "every sat", as the user typed it: one line ("A task, every Saturday from …"), no second row of the day, no
//    "the only one" (a repeat is many), the box no taller than when empty; the kind chip solid, with a sparkle for a
//    guess. ⌫ straight after the lit words leaves that part out of the line.
// 2. A task with a day and a time ("Design meeting tomorrow 10:00") says its when on that line; ⌘↵ makes the task
//    for that time.
// 3. A line the wording's rules read nothing in ("Claude references for the right reddit groups to market to") is read
//    by the Mac's model as a task once the words rest: the kind chip says Task, the line says "A task" and that it was
//    marked Hal AI's guess; pressing that part keeps it a note, and nothing asks again over that.
// 4. The owner's paste (2 Dec): a paragraph of about a hundred words, filed with ">" picked from its list. Its shape
//    makes it a note, whatever the model says ("A task, Hal AI's guess, today, with Claude" was every word wrong): no
//    day, no person, no "+ Any" chips; the ">" list offers the folder and the line says "Keep in" it, never "no project
//    matches"; Cmd+Enter keeps it in that folder.
// 5. A word with its meaning offered under it (the owner, 29 Nov, item 218: "all i did was hit enter to new line"):
//    Return starts a line under the word, and the meaning moves down below that line; its hint is never drawn over
//    the meaning's first line. Return takes the meaning in, and it stays, kept and under the last line, while a line
//    of the person's own is written under the word; ⌘↵ keeps a Word with both.
// Real keys only. QA_SHOTS films each, every 50ms.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-q2/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/box-reads.mjs
import { mkdirSync } from 'fs'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
import { paste } from './pasteboard.mjs'
process.env.QA_ARGS ??= '--sandbox'
process.env.HALIGTREE_QA_CAPS = 'ai'
process.env.HALIGTREE_QA_KIND = 'task'

const { check, done } = checks()
const c = await sandbox({ width: 1100, height: 760 })
const { page, v } = c
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const wait = (ms) => page.waitForTimeout(ms)
const film = async (name, n) => { if (!shots) return; for (let i = 0; i < n; i++) { await page.screenshot({ path: `${shots}/${name}-${String(i).padStart(2, '0')}.png` }); await wait(50) } }
const EDITOR = '.tiptap.ProseMirror.haligtree-editor'
const chip = () => page.evaluate(() => document.querySelector('[data-kind-chip]')?.textContent?.trim() ?? '')
const line = () => page.evaluate(() => document.querySelector('[data-will-line]')?.textContent?.replace(/\s+/g, ' ').trim() ?? '')
/** The box as drawn: its card's height, how many lines under the words, and how tall the one line is. */
const box = () => page.evaluate(() => ({
  card: Math.round(document.querySelector('.app-container')?.getBoundingClientRect().height ?? 0),
  lines: document.querySelectorAll('[data-will-line]').length,
  tall: Math.round(document.querySelector('[data-will-line]')?.getBoundingClientRect().height ?? 0),
  stacked: document.querySelectorAll('[data-day-around]:not([data-will-line] *), [data-box-from]:not([data-will-line] *)').length,
  page: document.body.innerText
}))
const fresh = async () => {
  await page.evaluate(() => window.api.showPrompt())
  await wait(1000)
  await page.click(EDITOR)
  await page.keyboard.press('Meta+a'); await page.keyboard.press('Backspace')
  await wait(300)
}
try {
  await v('settings:set', { hintRate: 0, comeBack: { captures: { on: false } }, sounds: false, boxOneLine: false, boxGlance: false })
  // 1. "every sat": one calm line, the box the same height, the wording says it repeats.
  await fresh()
  const empty = await box()
  check('empty, the line’s room is kept but says nothing', empty.lines === 1 && !(await line()), JSON.stringify({ ...empty, page: undefined }))
  await page.keyboard.type('every sat', { delay: 30 })
  await film('every-sat', 16)
  await wait(500)
  const sat = await box()
  const said = await line()
  check('“every sat”: one line under the words, no rows stacked under it', sat.lines === 1 && sat.stacked === 0 && sat.tall <= 30, JSON.stringify({ ...sat, page: undefined }))
  check('the box is no taller than it was empty', sat.card === empty.card, `${empty.card} → ${sat.card}`)
  check('the line says a task that repeats, and from when', /^A task, every Saturday from \S+/.test(said), said)
  check('and never “the only one”', !/only one/.test(sat.page), said)
  const look = await page.evaluate(() => { const one = document.querySelector('[data-kind-chip]'); return { style: one && getComputedStyle(one).borderStyle, guessed: !!one?.querySelector('[data-kind-guessed]') } })
  check('the kind chip is solid, a sparkle saying it was guessed', look.style !== 'dashed' && look.guessed, JSON.stringify(look))
  await page.keyboard.press('Backspace')
  await wait(400)
  check('⌫ straight after the lit words leaves that part out of the line', !/every Saturday/.test(await line()) && !(await page.$('[data-box-token="repeat"]')), await line())
  await page.keyboard.press('Escape'); await wait(400)

  // 2. A task with a day and a time: its when on the line; ⌘↵ makes it.
  await fresh()
  await page.keyboard.type('Design meeting tomorrow 10:00', { delay: 15 })
  await film('day', 12)
  await wait(500)
  const day = await line()
  check('the line says the day and time it lands on', /^A task, tomorrow at (10:00|10:00 AM)/.test(day), day)
  await page.keyboard.press('Meta+Enter'); await wait(1200)
  const made = (await v('tasks')).find((one) => one.title === 'Design meeting')
  const tomorrow = new Date(Date.now() + 86_400_000)
  check('⌘↵ makes the task for that day and time', !!made && new Date(made.dueAt).getDate() === tomorrow.getDate() && new Date(made.dueAt).getHours() === 10, JSON.stringify(made && { dueAt: made.dueAt, allDay: made.allDay }))

  // 3. Read by the Mac: "A task", said so; pressing it keeps a note.
  await fresh()
  await page.keyboard.type('Claude references for the right reddit groups to market to', { delay: 15 })
  await wait(300)
  check('while the words are still coming, it is a note', /note/i.test(await chip()), await chip())
  await film('read', 30)
  // The Mac's reading lands in its own time (the model, or its stand-in, after the words rest): waited for, up to 6 s.
  await page.waitForFunction(() => /task/i.test(document.querySelector('[data-kind-chip]')?.textContent ?? ''), null, { timeout: 6000 }).catch(() => {})
  check('rested, the Mac reads it as a task: the kind chip says so', /task/i.test(await chip()), await chip())
  const will = await line()
  check('the line under the box says a task, Hal AI’s guess', /^A task/.test(will) && /Hal AI.s guess/.test(will), will)
  await page.locator('[data-will="task"] [data-will-off]').click()
  await wait(500)
  check('pressing it keeps it a note', /note/i.test(await chip()), await chip())
  await wait(1200)
  check('and the Mac is not asked over the kind picked', /note/i.test(await chip()), await chip())
  await page.keyboard.press('Escape'); await wait(400)

  // 4. A pasted paragraph, filed with ">": a note in that folder, nothing read into its sentences.
  const folder = await v('folders:make', 'agentic-work')
  await fresh()
  const PARAGRAPH = 'Spent the afternoon wiring the build pipeline so every hook runs before a commit lands. Today the agents kept stepping on each other, so I moved the checks into one queue that runs a job at a time. Working with Claude on this made the gaps obvious: the hooks fired twice when a worktree was fresh, and the logs never said which one failed. Any change to the pipeline now has to name its cause before it merges. No more silent retries or timeouts hiding a real fault. So the next step is a small report after each run that a person can read.'
  await paste(page, PARAGRAPH, EDITOR)
  await page.keyboard.press('Meta+ArrowDown')
  await page.keyboard.type(' >agentic', { delay: 40 })
  await wait(500)
  const menu = await page.evaluate(() => document.querySelector('.tiptap-slash-menu')?.textContent?.replace(/\s+/g, ' ').trim() ?? '')
  check('“>” lists the folder by name, under Folders', /Folders/.test(menu) && /agentic-work/.test(menu), menu.slice(0, 160))
  await page.keyboard.press('Enter')
  await film('paragraph', 20)
  // Long enough for the Mac's stand-in to have answered "task", had it been asked.
  await wait(2000)
  const para = await line()
  check('the paragraph stays a note: the kind chip says so', /note/i.test(await chip()), await chip())
  check('the line says it is kept in agentic-work', /Keep in agentic-work/.test(para), para)
  check('and nothing else: no task, no day, no Hal AI guess, no project', !/task|today|all day|Hal AI|project/i.test(para), para)
  check('no person is offered from its sentences (“+ Any”, “+ No”, “+ So”, Claude)', (await page.locator('[data-will="person-new"], [data-box-token="person"]').count()) === 0, para)
  if (shots) await page.screenshot({ path: `${shots}/paragraph-filed.png` })
  await page.keyboard.press('Meta+Enter'); await wait(1500)
  const of = await v('folders:of', 'captures')
  const filed = Object.keys(of).filter((id) => of[id] === folder)
  check('⌘↵ keeps it in agentic-work', filed.length === 1, JSON.stringify(filed))
  check('and no task was made of it', !(await v('tasks')).some((one) => /build pipeline/.test(one.title)))

  // 5. "assimilate", its meaning offered, then Return: the meaning hangs under the new line, not over it.
  await fresh()
  await page.keyboard.type('assimilate', { delay: 30 })
  const found = await page.waitForSelector('[data-define="ghost"]', { timeout: 6000 }).then(() => true, () => false)
  check('a word alone has its meaning offered under it', found, 'the Mac dictionary gave no meaning')
  if (found) {
    await page.keyboard.press('Enter')
    await film('meaning-return', 8)
    await wait(400)
    const laid = await page.evaluate(() => {
      const lines = [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor > *')]
      const meaning = document.querySelector('[data-define="ghost"], [data-define="kept"]')?.getBoundingClientRect()
      const last = lines.at(-1)?.getBoundingClientRect()
      return { lines: lines.length, top: Math.round(meaning?.top ?? 0), lastBottom: Math.round(last?.bottom ?? 0) }
    })
    check('Return starts a line, and the meaning sits under it, not over it', laid.lines === 2 && laid.top >= laid.lastBottom, JSON.stringify(laid))
    check('and Return took the meaning in: it says it is saved with the word', (await page.locator('[data-define="kept"]').count()) === 1)
    // The person's own line under the word: the meaning stays, kept, and moves down under it.
    await page.keyboard.type('to take in and make it your own, as I did with the Stoics', { delay: 20 })
    await film('meaning-write-under', 8)
    await wait(1200)
    const under = await page.evaluate(() => {
      const lines = [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor > *')]
      const meaning = document.querySelector('[data-define="kept"]')
      const at = meaning?.getBoundingClientRect()
      return { kept: !!meaning && getComputedStyle(meaning).visibility !== 'hidden', top: Math.round(at?.top ?? 0), lastBottom: Math.round(lines.at(-1)?.getBoundingClientRect().bottom ?? 0) }
    })
    check('typing on the next line keeps the meaning, under that line', under.kept && under.top >= under.lastBottom, JSON.stringify(under))
    check('the kind stays a Word (its chip says Term)', /^term$/i.test(await chip()), await chip())
    await page.keyboard.press('Meta+Enter'); await wait(1500)
    const saved = (await page.evaluate(async () => (await window.api.captures.list()) ?? [])).find((one) => /^assimilate/i.test(one.label ?? ''))
    const fields = saved ? await v('notes:fields', 'captures', saved.id) : {}
    const whole = saved ? await page.evaluate((id) => window.api.captures.get(id), saved.id) : null
    check('⌘↵ keeps a Word with its meaning and the line under it', saved?.kind === 'word' && !!fields.definition && /Stoics/.test(JSON.stringify(whole?.body ?? '')), JSON.stringify({ kind: saved?.kind, label: saved?.label, definition: fields.definition }))
  }
} finally {
  await c.close()
}
done()
