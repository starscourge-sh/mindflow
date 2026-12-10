// An everyday user types a task that names people (item 294, the owner 1 Dec: "catalog design meeting with shaun and
// rory on friday"). Shaun is someone the book knows; Rory is not. In the Today add bar: Shaun is a chip (as "on friday"
// is "Fri"), the date chip is there too, and Rory is offered once, faintly ("+ Rory"). Shaun's × keeps "shaun" as words,
// so the task made then is linked to no one; typed again and added, the task is linked and shows on Shaun's page.
// Rory's × turns the offer down for good: after the window reloads, "with rory" offers nothing.
//   QA_ARGS=--sandbox QA_DATA=<copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 [QA_SHOTS=/abs/dir] node qa/task-people.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 800 })
const { electron, h, go, both, errors } = c
const wait = (ms) => h.waitForTimeout(ms)
const sql = (q, ...args) => electron.evaluate((_, [q, args]) => globalThis.qaFeedSql(q, ...args), [q, args])
const v = (channel, ...args) => h.evaluate(([ch, a]) => window.api.haligtree(ch, ...a), [channel, args])
const ADD = 'form input[data-task-input]'
const WORDS = 'catalog design meeting with shaun and rory on friday'
const SHOT = process.env.QA_SHOTS ?? process.env.SHOTS
const shoot = async (name) => { if (!SHOT) return; await both(`${SHOT}/${name}`); console.log(`  picture ${SHOT}/${name}-light.png, -dark.png`) }
const chips = async () => ({
  person: await h.locator('form [data-name-chip="person"]').evaluateAll((all) => all.map((el) => el.getAttribute('data-name'))),
  date: await h.locator('form [data-task-chip="date"]').count(),
  offer: await h.locator('form [data-name-offer]').evaluateAll((all) => all.map((el) => el.getAttribute('data-name-offer')))
})
const typeTask = async () => {
  await h.click(ADD)
  await h.fill(ADD, '')
  await h.keyboard.type(WORDS, { delay: 12 })
  // The caret leaves the last word, so a name still being typed is never offered mid-word.
  await h.keyboard.type(' ', { delay: 12 })
  await wait(500)
}
try {
  // Shaun is in People (a page made by hand, as "Add to People" makes one); Rory is nowhere in the book.
  await v('source:set', 'attribution', 'Shaun')
  const known = await v('names:known')
  check('0 the book knows Shaun and not Rory', known.some((one) => one.name === 'Shaun') && !known.some((one) => /rory/i.test(one.name)), JSON.stringify(known.filter((one) => /shaun|rory/i.test(one.name))))
  await go('today')

  // 1 As typed: Shaun's chip, the date's chip, and the faint "+ Rory".
  await typeTask()
  const first = await chips()
  check('1 "shaun" becomes Shaun\'s chip, as "on friday" becomes its date chip', first.person.join() === 'Shaun' && first.date === 1, JSON.stringify(first))
  check('1 "rory", unknown, is offered once and faintly ("+ Rory"), never linked', first.offer.join() === 'Rory' && (await h.locator('form [data-name-add="Rory"]').innerText()).trim() === '+ Rory', JSON.stringify(first))
  await shoot('tp1-typed')

  // 2 Shaun's × keeps his name as words: the task made then is linked to no one.
  await h.locator('form [data-name-keep="Shaun"]').dispatchEvent('mousedown')
  await wait(400)
  check('2 Shaun\'s × takes his chip away and leaves the words', (await chips()).person.length === 0 && (await h.$eval(ADD, (el) => el.value)).includes('shaun'))
  await h.keyboard.press('Enter')
  await wait(1200)
  const plain = (await sql("select t.id, (select count(*) from task_people p where p.task_id = t.id) as n from tasks t where t.title like 'catalog design meeting%' order by t.created_at desc"))[0]
  check('2 the task added after the × is linked to no one', plain && plain.n === 0, JSON.stringify(plain))
  await v('task:save', plain.id, { status: 'dropped' })

  // 3 Rory's × turns the offer down; after the window reloads, "with rory" offers nothing.
  await typeTask()
  await h.locator('form [data-name-turn-down="Rory"]').dispatchEvent('mousedown')
  await wait(400)
  check('3 Rory\'s × puts the offer away', (await chips()).offer.length === 0)
  await h.fill(ADD, '')
  await h.reload()
  await h.waitForLoadState('domcontentloaded')
  await wait(1500)
  await go('today')
  await typeTask()
  const again = await chips()
  check('3 after the window reloads, Rory is never offered again, and Shaun is still a chip', again.offer.length === 0 && again.person.join() === 'Shaun', JSON.stringify(again))

  // 4 Added with Shaun's chip on: linked, and on Shaun's page.
  await h.keyboard.press('Enter')
  await wait(1500)
  const linked = (await sql("select t.id, t.title, t.due_at as due, (select group_concat(p.name) from task_people p where p.task_id = t.id) as people from tasks t where t.title like 'catalog design meeting%' and t.status = 'open' order by t.created_at desc"))[0]
  check('4 the task is linked to Shaun and keeps its Friday', linked?.people === 'Shaun' && !!linked.due, JSON.stringify(linked))
  await h.evaluate(() => window.api.openInHome('person', 'Shaun'))
  await h.waitForSelector('[data-source-page="attribution"]', { timeout: 6000 })
  await wait(800)
  const page = await h.locator('[data-source-page="attribution"]').innerText()
  check('4 Shaun\'s page lists the task under "Tasks with them"', page.includes('Tasks with them') && page.includes('catalog design meeting'), page.slice(0, 400))
  await shoot('tp4-shaun-page')
  check('no page errors', errors.length === 0, errors.join(' | '))
} catch (error) {
  check('the journey ran to its end', false, String(error?.stack ?? error).slice(0, 600))
} finally {
  await c.close()
  done()
}
