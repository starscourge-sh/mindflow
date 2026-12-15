// Every action in ⌘K says what it does in the card beside the list: walked with the arrows through every action a
// few common words find, the card holds the action's icon, its name and a sentence under it, never the name alone
// (user: "New capture" left the card nearly empty). Its key, where it has one, sits under the sentence, not at the
// card's foot. Frames to SHOT, light and dark.
//   QA_ARGS=--sandbox QA_DATA=$(mktemp -d) QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/cmdk-every-hint.mjs
import { CALM_HOUR, sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 900, at: CALM_HOUR })
const { h, v } = c
const wait = (ms) => h.waitForTimeout(ms)
const shots = process.env.SHOT
await v('settings:set', { sounds: false, hintRate: 0, motion: false })

try {
  await c.go('home'); await wait(1000)
  await h.keyboard.press('Meta+k'); await wait(700)
  const card = () => h.evaluate(() => {
    const panel = document.querySelector('[data-cmdk-panel]')
    const line = panel?.querySelector('[data-action-line]')
    const lit = document.querySelector('[data-search-at] [data-action-label]')?.textContent ?? null
    const head = line?.querySelector('p')?.getBoundingClientRect()
    const keys = line?.querySelector('[data-action-keys]')?.getBoundingClientRect()
    return { lit, name: line?.querySelector('p')?.textContent ?? null, said: line?.querySelector('[data-action-said]')?.textContent ?? '', icon: !!line?.querySelector('svg'), keysGap: keys && head ? Math.round(keys.top - head.bottom) : null, foot: !!panel?.querySelector(':scope > .border-t') }
  })
  // Before typing: the few first actions.
  const first = await h.evaluate(() => document.querySelectorAll('[data-action-label]').length)
  const seen = new Map()
  const walk = async (rows) => {
    for (let i = 0; i < rows; i++) {
      const one = await card()
      if (one.lit && !seen.has(one.lit)) seen.set(one.lit, one)
      await h.keyboard.press('ArrowDown'); await wait(60)
    }
  }
  await walk(first)
  if (shots) { await h.keyboard.press('Home'); await c.both(`${shots}/cmdk-new-capture`) }
  for (const words of ['new', 'turn', 'show', 'go to', 'import', 'close', 'theme', 'stick', 'study', 'open', 'hide', 'digest', 'fold', 'make']) {
    await h.locator('[role=dialog][aria-label=Search] input').first().fill(''); await h.keyboard.type(words, { delay: 15 }); await wait(700)
    const rows = await h.evaluate(() => document.querySelectorAll('[data-action-label]').length)
    await walk(rows)
  }
  // One letter typed, as the first key of any word: a note's preview lights it where words start, never inside every
  // word ("note[s], task[s]", 13 Dec, read in a test's frames).
  await h.locator('[role=dialog][aria-label=Search] input').first().fill(''); await h.keyboard.type('s'); await wait(800)
  let midWord = null
  for (let i = 0; i < 14 && midWord === null; i++) {
    await h.keyboard.press('ArrowDown'); await wait(250)
    midWord = await h.evaluate(() => {
      const lit = [...document.querySelectorAll('[role=dialog][aria-label=Search] .find-and-replace-result')]
      if (!lit.length) return null
      return lit.filter((one) => { const block = one.closest('p, h1, h2, h3, li') ?? one.parentElement; const r = document.createRange(); r.setStart(block, 0); r.setEndBefore(one); return /[\p{L}\p{N}]$/u.test(r.toString()) }).map((one) => one.closest('p, h1, h2, h3, li')?.textContent?.slice(0, 40))
    })
  }
  check('"s" typed lights a note\'s words only where they start, never mid-word', midWord !== null && midWord.length === 0, JSON.stringify(midWord))
  // The line under each row's name marks them the same way ("Giorgio Va[s]ari" was marked mid-word).
  const rowMarks = await h.evaluate(() => [...document.querySelectorAll('[role=dialog][aria-label=Search] mark')].map((one) => {
    const before = one.previousSibling?.textContent ?? ''
    return { mark: one.textContent, before: before.slice(-12) }
  }))
  const inside = rowMarks.filter((one) => /[\p{L}\p{N}]$/u.test(one.before))
  check('"s" typed marks the rows\' lines only where a word starts', rowMarks.length > 0 && inside.length === 0, JSON.stringify({ marks: rowMarks.length, inside: inside.slice(0, 4) }))
  const all = [...seen.values()]
  console.log(`  ${all.length} actions walked`)
  const bare = all.filter((one) => !one.said.trim())
  check('every action walked has a sentence under its name in the card', all.length > 40 && bare.length === 0, bare.map((one) => one.lit))
  check('every action card shows the action’s name', all.every((one) => one.name === one.lit), all.filter((one) => one.name !== one.lit).map((one) => [one.lit, one.name]))
  check('every action card has its icon', all.every((one) => one.icon), all.filter((one) => !one.icon).map((one) => one.lit))
  const keyed = all.filter((one) => one.keysGap != null)
  check('an action’s key sits under its sentence, near its name (under 80px), never at the card’s foot', keyed.length > 3 && keyed.every((one) => one.keysGap < 80 && !one.foot), keyed.map((one) => [one.lit, one.keysGap, one.foot]))
  const nc = seen.get('New capture')
  check('"New capture" says what it does', !!nc?.said && /capture/i.test(nc.said), nc?.said)
  // The hidden design language page (work list 98): never in the sidebar, only ⌘K's "Design language" and ↵. It draws
  // the real shared parts, each in an island named for the part.
  await h.locator('[role=dialog][aria-label=Search] input').first().fill(''); await h.keyboard.type('Design language', { delay: 15 }); await wait(800)
  const litNow = () => h.evaluate(() => document.querySelector('[data-search-at] [data-action-label]')?.textContent ?? null)
  for (let i = 0; i < 12 && (await litNow()) !== 'Design language'; i++) { await h.keyboard.press('ArrowDown'); await wait(80) }
  const litDesign = await litNow()
  await h.keyboard.press('Enter'); await wait(1500)
  const parts = await h.evaluate(() => [...document.querySelectorAll('[data-design-page] section[data-group]')].map((one) => one.dataset.group))
  check('⌘K "Design language" and ↵ open the page of live parts: ten or more named islands, Island, PanelRow and Orb among them',
    litDesign === 'Design language' && parts.length >= 10 && ['Island', 'PanelRow', 'Orb'].every((name) => parts.includes(name)), JSON.stringify({ litDesign, parts }))
  // Every word on the page is read whole (the owner's picture, 15 Dec: the largest sample ended "find it aga…", and a colour's name "secondary-foregr…").
  const cut = await h.evaluate(() => [...document.querySelectorAll('[data-design-page] span')].filter((one) => one.childElementCount === 0 && one.textContent?.trim() && one.scrollWidth > one.clientWidth + 1).map((one) => (one.textContent ?? "").trim().slice(0, 40)))
  check('the design language page cuts no words: every type sample and colour name reads whole', cut.length === 0, JSON.stringify(cut.slice(0, 6)))
  // Its contents list, open beside the column in the rail style (the default), starts at the top, not halfway down (the owner, 15 Dec: "is there a reason the TOC is burried? at the bottom?").
  const toc = await h.evaluate(() => { const nav = document.querySelector('nav[data-page-contents]'); const at = nav?.getBoundingClientRect(); return nav ? { wide: nav.hasAttribute('data-wide'), rail: nav.classList.contains('mf-rail'), top: Math.round(at.top), window: innerHeight } : null })
  check('the page\'s contents list, open beside it in the rail style, starts near the top of the window', !!toc && toc.wide && toc.rail && toc.top < toc.window * 0.2, JSON.stringify(toc))
  if (shots) await c.both(`${shots}/design-language`)
} finally {
  await c.close()
}
done()
