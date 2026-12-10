// An everyday user on a Mac without Apple Intelligence makes groups: none is left called "Group 3". A "Group 3" made
// before is named from its notes' main words as the list opens ("Ambition and Habits"), said once with Undo, and Undo
// gives "Group 3" back; ⌘G on two picked pages opens the new group's name with such a name in it, picked, and a name
// typed over it is the one kept, never replaced afterwards. Real pointer and keys only.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/group-name-no-model.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

// No model on this Mac (macOS 26 with Apple Intelligence off, as standIn in main/needs.ts says), and nothing stands in for an answer.
process.env.HALIGTREE_QA_CAPS = 'macos26'
delete process.env.HALIGTREE_QA_GROUP_NAME
const { check, done } = checks()
const s = await sandbox({ width: 1300, height: 900 })
const { h, v, go, close } = s
const wait = (ms) => h.waitForTimeout(ms)
const nameOf = async (id) => (await v('groups', 'article')).find((one) => one.id === id)?.name
const page = async (title) => { const id = await v('article:new'); await v('item:save', id, { title }); return id }
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  await h.evaluate(() => localStorage.setItem('view:article', JSON.stringify({ sort: 'manual', group: 'none', filter: {}, density: 'list' })))
  // 1. A "Group 3" made before, as in the owner's picture (17 Nov): named as the list opens, with Undo.
  const old = [await page('On ambition and failure'), await page('On habits and addiction')]
  const before = await v('groups', 'article')
  const loose = (await v('items', 'article')).filter((one) => !before.some((g) => g.members.includes(one.id)) && !old.includes(one.id)).map((one) => one.id)
  await v('groups:arrange', 'article', { top: ['g:qa-old', ...before.filter((one) => !one.parent).map((one) => `g:${one.id}`), ...loose], groups: { ...Object.fromEntries(before.map((one) => [one.id, one.members])), 'qa-old': old }, make: { id: 'qa-old', name: 'Group 3' } })
  await go('home'); await go('articles'); await wait(1500)
  check('with no model, a "Group 3" already there is named from its notes as the list opens', (await nameOf('qa-old')) === 'Ambition and Habits', await nameOf('qa-old'))
  const notice = h.locator('[data-toast]', { hasText: 'Named “Ambition and Habits” from its notes' })
  check('the naming is said once, with Undo', await notice.count() === 1, await h.locator('[data-toast]').allInnerTexts().then((all) => all.join(' | ')))
  await notice.locator('button', { hasText: 'Undo' }).first().click().catch(() => {})
  await wait(800)
  check('Undo gives it back its old name', (await nameOf('qa-old')) === 'Group 3', await nameOf('qa-old'))
  await go('home'); await go('articles'); await wait(1500)
  check('and it is never named again behind your back', (await nameOf('qa-old')) === 'Group 3', await nameOf('qa-old'))

  // 2. ⌘G on two picked pages: the field opens with a name from their main words, picked for typing.
  const two = [await page('Courage at dawn'), await page('Fear before sleep')]
  await go('home'); await go('articles'); await wait(1200)
  const row = (id) => h.locator(`[role="main"] [data-sortable-id="${id}"]`)
  await row(two[0]).click({ modifiers: ['Meta'] }); await row(two[1]).click({ modifiers: ['Meta'] }); await h.mouse.move(900, 700)
  await h.keyboard.press('Meta+g'); await wait(800)
  const field = () => h.evaluate(() => { const f = document.querySelector('[role="main"] [data-name-in-place]'); return f && document.activeElement === f ? { value: f.value, picked: f.selectionEnd - f.selectionStart } : null })
  const at = await field()
  check('⌘G opens the new group\'s name, already named from its notes', /^(Courage and Fear|Fear and Courage)$/.test(at?.value ?? ''), JSON.stringify(at))
  check('picked, so typing replaces it', at?.picked === (at?.value ?? '').length && at?.picked > 0, JSON.stringify(at))
  // 3. A name typed over it is yours: kept, and nothing names it again.
  await h.keyboard.type('Brave nights', { delay: 20 }); await h.keyboard.press('Enter'); await wait(1500)
  const made = (await v('groups', 'article')).find((one) => one.members.includes(two[0]))
  check('the name typed is the one kept', made?.name === 'Brave nights', made?.name)
  await go('home'); await go('articles'); await wait(1500)
  check('still yours after the list opens again', (await v('groups', 'article')).find((one) => one.members.includes(two[0]))?.name === 'Brave nights')
} finally {
  await close()
}
done()
