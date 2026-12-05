// An everyday Journal keeper with Vim on, on a Mac with Hal AI, walks Day, Week, Month and Year (the owner, 27 Nov):
// - the Week, Month and Year pages never take the caret on their own (opened, stepped with →, scrolled); the Day page
//   does put it in its writing, on purpose (day-view.tsx CaretIn), and no Vim mode word shows under writing nobody is in;
// - every reflection field on the three pages is one look: one dashed line under it (mf-ruled), no ruled stack;
// - the Week's parts are headed in one style ("This week in notes", "Caught this week", "Earlier weeks"...), same
//   face, size and left edge, and the Month's headings match;
// - "Your week, in a paragraph" is written as the Week's page opens, with no button;
// - the day's mood: Hal AI's read set apart under the writing, a dot sets their own which wins and stays, the Week's
//   mood dots, and Settings turns it all off.
// Light and dark frames of each page with QA_SHOTS.
//   qa/run-one.sh out-x journal-pages QA_SHOTS=/abs/dir
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
process.env.HALIGTREE_QA_CAPS = 'ai'
process.env.HALIGTREE_QA_MOOD_STILL = '0'
const { check, done } = checks()
const c = await sandbox({ width: 1200, height: 900 })
const { h, go, both, errors } = c
const shots = process.env.QA_SHOTS
const wait = (ms) => h.waitForTimeout(ms)
// Where the caret is: a field's name, the Week's writing, or nothing.
const caret = () => h.evaluate(() => {
  const el = document.activeElement
  if (!el || el === document.body || !el.closest('[contenteditable="true"]')) return null
  return el.closest('[data-plain-field]')?.getAttribute('data-plain-field') ?? (el.closest('[data-week-write]') ? 'the week in notes' : el.closest('[data-day-write]') ? 'the day' : 'an editor')
})
const modeWords = () => h.evaluate(() => [...document.querySelectorAll('[data-vim-status]')].map((one) => one.textContent))
// Each part's heading on the page: its face, size, weight, style and where its words start.
const heads = () => h.evaluate(() => [...document.querySelectorAll('[class*="@container/page"] .page-sheet h2')].filter((one) => one.getBoundingClientRect().height).map((one) => {
  const s = getComputedStyle(one)
  return { text: one.firstChild?.textContent?.trim() ?? '', font: s.fontFamily.split(',')[0], size: s.fontSize, weight: s.fontWeight, style: s.fontStyle, align: s.textAlign, left: (() => { const words = document.createRange(); words.selectNodeContents(one.firstChild ?? one); return Math.round(words.getBoundingClientRect().left) })() }
}))
const fieldLooks = () => h.evaluate(() => [...document.querySelectorAll('[class*="@container/page"] .page-sheet [data-plain-field]')].filter((one) => !one.closest('[data-carried]')).map((one) => { const s = getComputedStyle(one); return `${s.borderBottomStyle}/${s.backgroundImage === 'none' ? 'plain' : 'lines'}` }))
try {
  await h.evaluate(() => { localStorage.setItem('vim', 'on'); window.dispatchEvent(new StorageEvent('storage', { key: 'vim', newValue: 'on' })) })
  // The Day page puts the caret in its writing, so you can start typing.
  await go('day')
  await wait(1200)
  check('the Day page puts the caret in its writing, on purpose', (await caret()) === 'the day', String(await caret()))
  // Over to the Week by its tab, as a person does: the caret leaves with the Day.
  // Day, Week, Month and Year float at the pane's foot (periods-view.tsx ScaleSwitch, FloatingSwitch), outside the bar.
  await h.locator('[data-float-switch] button', { hasText: /^Week$/ }).first().click()
  let text = ''
  for (let t = 0; t < 6000 && !text; t += 300) (await wait(300), (text = await h.evaluate(() => document.querySelector('[data-ai-week-text]')?.textContent ?? '')))
  check('the Week page writes its paragraph on its own as it opens, no button', /A week of \d+ note/.test(text) && !(await h.$('[data-ai-week-ask]')), text.slice(0, 120))
  for (const [scale, view] of [['Week', 'weekpage'], ['Month', 'monthpage'], ['Year', 'yearpage']]) {
    if (scale !== 'Week') (await h.locator('[data-float-switch] button', { hasText: new RegExp(`^${scale}$`) }).first().click(), await wait(1400))
    check(`${scale}: opened, no field holds the caret and no Vim mode word shows`, (await caret()) === null && !(await modeWords()).length, `${await caret()} ${await modeWords()}`)
    // A step back and forward with the keys, then a scroll down the page: still nothing takes the caret.
    await h.keyboard.press('ArrowLeft'); await wait(700); await h.keyboard.press('ArrowRight'); await wait(900)
    await h.mouse.move(700, 500); await h.mouse.wheel(0, 700); await wait(900)
    check(`${scale}: stepped and scrolled, still no caret and no mode word`, (await caret()) === null && !(await modeWords()).length, `${await caret()} ${await modeWords()}`)
    const looks = await fieldLooks()
    check(`${scale}: every field is written over one dashed line, none on ruled lines`, looks.length > 0 && looks.every((one) => one === 'dashed/plain'), JSON.stringify(looks))
    const list = await heads()
    const first = list[0]
    check(`${scale}: every part is headed in one style (face, size, weight, upright, left)`, list.length > 0 && list.every((one) => one.font === first.font && one.size === first.size && one.weight === first.weight && one.style === 'normal' && one.align !== 'center'), JSON.stringify(list))
    if (view !== 'yearpage') check(`${scale}: its headings share one left edge, within 1px`, Math.max(...list.map((one) => one.left)) - Math.min(...list.map((one) => one.left)) <= 1, JSON.stringify(list.map((one) => [one.text, one.left])))
    if (shots) {
      await both(`${shots}/${view}-mid`)
      for (const [part, at] of [['paragraph', '[data-ai-week]'], ['caught', '[data-week-caught]'], ['earlier', 'section[aria-label^="Earlier"]']]) {
        if (!(await h.evaluate((at) => { const one = document.querySelector(`[class*="@container/page"] ${at}`); one?.scrollIntoView({ block: 'center' }); return !!one }, at))) continue
        await wait(700)
        await both(`${shots}/${view}-${part}`)
      }
    }
  }
  // Clicked, a field takes the caret: the pages only stopped taking it on their own.
  await h.locator('[data-plain-field]').first().click()
  await wait(300)
  check('clicked, a Year question takes the caret', !!(await caret()), String(await caret()))
  // The day's mood (the owner, 5 Dec): Hal AI reads today's page and says how it felt, set apart from the words; one
  // click on a dot sets their own, which wins and stays; "Use Hal AI's read" gives it back. The Week shows a dot for it.
  const today = await h.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
  await c.v('notes:day:save', today, { body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'So tired today, and a bit sad about the letter. Long flat afternoon at the desk.' }] }] } })
  await go('day')
  let mood = null
  for (let t = 0; t < 8000 && mood !== 'read'; t += 300) (await wait(300), (mood = await h.evaluate(() => document.querySelector('[data-day-mood]')?.getAttribute('data-day-mood') ?? null)))
  const read = await h.evaluate(() => { const box = document.querySelector('[data-day-mood]'); return { text: box?.textContent ?? '', inWords: !!box?.closest('[data-day-write]'), on: box?.querySelector('[aria-checked="true"]')?.getAttribute('data-mood-step') } })
  check('the Day page shows Hal AI\'s read of the day, apart from the writing: "a bit down" for a tired, sad page', mood === 'read' && /Hal AI’s read/.test(read.text) && /a bit down/.test(read.text) && read.on === '2' && !read.inWords, JSON.stringify({ mood, read }))
  if (shots) { await h.locator('[data-day-mood]').scrollIntoViewIfNeeded(); await both(`${shots}/day-mood-read`) }
  await h.locator('[data-day-mood] [data-mood-step="5"]').click(); await wait(700)
  check('one click on the brightest dot makes it theirs: "Your mood", bright', (await h.evaluate(() => document.querySelector('[data-day-mood]')?.getAttribute('data-day-mood'))) === 'own' && /Your mood/.test(await h.locator('[data-day-mood]').textContent()))
  await h.locator('.ProseMirror').first().click(); await h.keyboard.press('End'); await h.keyboard.type(' Then a call from home.'); await wait(1500)
  await go('home'); await go('day')
  check('theirs stays after the words change and the page is opened again', (await h.evaluate(() => document.querySelector('[data-day-mood] [aria-checked="true"]')?.getAttribute('data-mood-step'))) === '5')
  await go('weekpage'); await wait(1400)
  const dot = await h.evaluate((day) => document.querySelector(`[data-grid-day] [data-mood-dot="${day}"]`)?.getAttribute('data-mood'), today)
  check('the Week\'s day grid shows a mood dot in today\'s own cell, theirs: bright', dot === '5', String(dot))
  if (shots) { await h.locator('[data-mood-key]').scrollIntoViewIfNeeded(); await both(`${shots}/week-mood-dots`) }
  await go('day'); await wait(1200)
  await h.locator('[data-mood-back]').click(); await wait(700)
  check('"Use Hal AI\'s read" gives the day back to Hal AI\'s read', (await h.evaluate(() => document.querySelector('[data-day-mood]')?.getAttribute('data-day-mood'))) === 'read')
  // Someone who would rather not: Settings › In the Journal › "Each day's mood" off, and the day and the week show none.
  // Settings shows one section at a time: the switch is under Calendar's "In the Journal".
  await go('settings'); await wait(600)
  await h.click('[data-section="Calendar"]').catch(() => {}); await wait(600)
  const off = h.getByRole('switch', { name: 'Each day\'s mood' })
  await off.scrollIntoViewIfNeeded(); await off.click(); await wait(600)
  await go('day'); await wait(800)
  const gone = await h.evaluate(() => !document.querySelector('[data-day-mood]'))
  await go('weekpage'); await wait(1200)
  check('turned off in Settings, the day shows no mood and the week no dots', gone && !(await h.$('[data-mood-dot], [data-mood-key]')), String(gone))
  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '))
} catch (error) {
  check('the probe ran to its end', false, error.message)
} finally {
  await h.evaluate(() => localStorage.setItem('vim', 'off')).catch(() => null)
  await c.close()
  done()
}
