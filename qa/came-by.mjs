// "How I got here", walked as a reader follows links: a page opened from its list has no trail over it; a link
// followed to a second page, and from there to a third, shows the pages come through ("How I got here · On monsters ›
// Milton's Satan"); a press on the first goes straight back to it, as Back pressed twice, and the trail goes with it.
// Light and dark frames under QA_SHOTS.
//   QA_DATA=$(mktemp -d) QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/came-by.mjs
import { mkdirSync } from 'node:fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1320, height: 820 })
const { h, v, errors } = c
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => shots && h.screenshot({ path: `${shots}/came-by-${name}.png` })
const sel = '.note-pane[data-open] .tiptap:not(.is-line):not(.is-plain)'
const trail = () => h.evaluate(() => [...document.querySelectorAll('[data-came-by] [data-came-step]')].map((one) => one.textContent))
const openTitle = () => h.evaluate(() => document.querySelector('.note-pane[data-open]')?.getAttribute('data-open') ?? '')
const follow = async (words) => {
  const link = h.locator(`${sel} .tiptap-note-link`, { hasText: words }).first()
  await link.click(); await wait(1400)
}

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  const make = async (title, words) => {
    const id = await v('article:new')
    await v('item:save', id, { title, body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: words }] }] } })
    return id
  }
  const third = await make('Paradise Lost, book one', 'The fall, told from below.')
  const second = await make('Milton’s Satan', 'He reads as the hero for a while. ')
  const first = await make('On monsters', 'The creature reads Milton. ')
  // Each page's link typed as a person types one: [[ and the page's name.
  for (const [id, to] of [[first, 'Milton’s Satan'], [second, 'Paradise Lost, book one']]) {
    await c.send('article', id); await wait(1300)
    await h.evaluate((sel) => document.querySelector(sel).editor.commands.focus('end'), sel)
    await h.keyboard.type(`See [[${to}]] `, { delay: 10 }); await wait(700)
  }

  // 1. Opened from its list: nothing over it.
  await c.go('articles'); await wait(500)
  await c.send('article', first); await wait(1300)
  check('a page opened from its list has no trail over it', !(await h.locator('[data-came-by]').count()))

  // 2. Two links followed: the trail names the pages come through, oldest first.
  await follow('Milton’s Satan')
  check('one link followed: "How I got here" names the page it came from', (await trail()).includes('On monsters') && (await openTitle()) === second, JSON.stringify({ trail: await trail(), open: await openTitle() }))
  await follow('Paradise Lost')
  const steps = await trail()
  check('two links on: both pages, in the order they were read', steps.indexOf('On monsters') >= 0 && steps.indexOf('On monsters') < steps.indexOf('Milton’s Satan') && (await openTitle()) === third, JSON.stringify(steps))
  const head = await h.evaluate(() => { const nav = document.querySelector('[data-came-by]')?.getBoundingClientRect(); const top = document.querySelector('[data-open] [data-note-head]')?.getBoundingClientRect(); return nav && top ? { above: nav.bottom <= top.top + 1, gap: Math.round(top.top - nav.bottom) } : null })
  check('the trail sits above the note’s header, never over it', !!head?.above, JSON.stringify(head))
  for (const name of ['light', 'dark']) { await c.look(name); await wait(250); await shot(name) }
  await c.look('light')

  // 3. A press on the first page goes straight back to it, two steps at once, and the trail is gone there.
  await h.locator('[data-came-by] [data-came-step]', { hasText: 'On monsters' }).click(); await wait(1300)
  check('a press on "On monsters" opens it again', (await openTitle()) === first, await openTitle())
  check('…with no trail over it, as where the walk began', !(await h.locator('[data-came-by]').count()))
  await h.keyboard.press('Meta+]'); await wait(1300)
  check('Forward still goes on to the page after it', (await openTitle()) === second, await openTitle())

  check('no page errors', !errors.filter((one) => !/ResizeObserver/.test(one)).length, errors.join(' | '))
} catch (error) {
  check('ran', false, error.stack)
} finally {
  await c.close()
}
done()
