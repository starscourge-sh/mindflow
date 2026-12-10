// An everyday user looks for a subtask they jotted under a task ("Prep for interview ~30min"): Find in Today shows its
// task unfolded with it, its "~30min" read as its length; a search with no match says "Nothing matches", never the
// empty day's picture (the owner, 9 Dec: "its gone now... where?").
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 860 })
const { h, v, go } = c
const shots = process.env.QA_SHOTS
try {
  await v('settings:set', { sounds: false })
  const today = new Date().toDateString()
  const parent = (await v('tasks')).find((t) => t.status === 'open' && !t.stepOf && t.dueAt && new Date(t.dueAt).toDateString() === today)
  const kidId = await v('task:light', parent.id, 'Prep for interview ~30min')
  const kid = (await v('tasks')).find((t) => t.id === kidId)
  check('"~30min" is its length, not its name', kid?.title === 'Prep for interview' && kid?.estimate === 30, JSON.stringify({ title: kid?.title, estimate: kid?.estimate }))
  // A video put in a task's notes is its row's pill, as a pasted link is.
  await v('task:save', parent.id, { notes: { type: 'doc', content: [{ type: 'youtube', attrs: { src: 'https://www.youtube.com/watch?v=UUiGfTI0p4w' } }, { type: 'paragraph' }] } })
  // Several links in another task's notes: the first four as circles, the rest counted.
  const other = (await v('tasks')).find((t) => t.status === 'open' && !t.stepOf && t.id !== parent.id && !t.heldAt && !t.light)
  const card = (n) => ({ type: 'bookmark', attrs: { href: `https://${['wikipedia.org', 'gutenberg.org', 'arxiv.org', 'nature.com', 'bbc.co.uk'][n - 1]}/read/${n}`, title: `Reading ${n}`, icon: '', image: '' } })
  await v('task:save', other.id, { notes: { type: 'doc', content: [{ type: 'youtube', attrs: { src: 'https://www.youtube.com/watch?v=UUiGfTI0p4w' } }, ...[1, 2, 3, 4, 5].map(card)] } })
  await go('today'); await h.waitForTimeout(1500)
  const pill = h.locator('[data-task-row]', { hasText: parent.title }).first().locator('[data-task-link]')
  check('the video in its notes shows as its row pill', (await pill.count()) === 1 && /youtube/i.test(await pill.first().innerText()), await pill.count() ? await pill.first().innerText() : 'no pill')
  await go('alltasks'); await h.waitForTimeout(1500)
  const stack = h.locator('[data-task-row]', { hasText: other.title }).first().locator('[data-task-links]')
  check('six links show as four circles and +2', (await stack.locator('[data-task-link]').count()) === 4 && (await stack.locator('[data-task-links-more]').innerText()) === '+2')
  if (shots) {
    await stack.locator('[data-task-link]').nth(1).hover(); await h.waitForTimeout(700)
    const box = await stack.boundingBox()
    await h.screenshot({ path: `${shots}/stack.png`, clip: { x: box.x - 160, y: box.y - 50, width: 340, height: 90 }, scale: 'device' })
  }
  await go('today'); await h.waitForTimeout(1500)
  const kidRow = h.locator('[data-task-row]', { hasText: 'Prep for interview' })
  check('folded at first: the subtask is out of sight', (await kidRow.count()) === 0)
  const find = h.getByPlaceholder(/^Find in /)
  await find.click(); await h.keyboard.type('prep', { delay: 40 }); await h.waitForTimeout(800)
  check('found by its words, its task unfolded around it', (await kidRow.count()) === 1 && (await h.locator('[data-task-row]', { hasText: parent.title.split(' ')[0] }).count()) >= 1)
  const marks = await kidRow.locator('mark').allInnerTexts()
  const parentFaded = await h.locator('[data-task-row]', { hasText: parent.title }).first().locator('.opacity-45').count()
  check('the found words are marked and its task fades back', marks.join() .toLowerCase() === 'prep' && parentFaded > 0, JSON.stringify({ marks, parentFaded }))
  if (shots) await h.screenshot({ path: `${shots}/find-prep.png` })
  await find.fill(''); await h.keyboard.type('zzqxv', { delay: 30 }); await h.waitForTimeout(800)
  const page = await h.evaluate(() => document.body.innerText)
  check('no match says so', page.includes('Nothing matches') && !page.includes('Nothing due today'))
  if (shots) await h.screenshot({ path: `${shots}/find-none.png` })
} catch (error) { check('ran to the end', false, String(error).slice(0, 400)) } finally { await c.close(); done() }
