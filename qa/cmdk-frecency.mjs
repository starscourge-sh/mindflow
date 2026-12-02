// ⌘K remembers what a power user picks (main/picks.ts), on keys only, as Raycast and Alfred do:
//   on the sandbox, "ke" and then "Kepler, drawn…" three times: the 4th "ke" lands the light on Kepler, first under
//   Suggested; "Decks" picked three times rises: it leads the actions before anything is typed, and "de" puts it first;
//   on a copy of book-master (cmdk-frecency+book), ⌘K's speed on a big real book: open to first paint under 80 ms
//   (median), and each key, typed and backspaced, answered in under 50 ms (median), none over 150 ms.
//   QA_ARGS=--sandbox QA_DATA=$(mktemp -d) QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/cmdk-frecency.mjs
import { existsSync } from 'fs'
import { join } from 'path'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const book = existsSync(join(process.env.QA_DATA ?? '', 'books.json')) && !/--sandbox/.test(process.env.QA_ARGS ?? '')
if (!book) process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const s = await sandbox({ width: 1300, height: 900, seeded: !book })
const { h, v } = s
const wait = (ms) => h.waitForTimeout(ms)
const lit = () => h.evaluate(() => {
  const row = document.querySelector('[data-search-at]')
  return row?.querySelector('[data-row-title], [data-action-label]')?.textContent ?? null
})
const answered = () => h.waitForFunction(() => {
  const box = document.querySelector('[aria-label="Search"] input')
  return !!box && document.querySelector('[data-answers]')?.getAttribute('data-answers') === box.value
}, null, { timeout: 5000 })
const typeIn = async (words) => { for (const key of words) await h.keyboard.press(key === ' ' ? 'Space' : key); await answered(); await wait(150) }
const open = async () => { await s.go('home'); await wait(500); await h.keyboard.press('Meta+k'); await answered(); await wait(300) }
try {
  await v('settings:set', { sounds: false, hintRate: 0, motion: false })
  if (!book) {
    // Kepler: found under "ke", reached with the arrows, opened with Enter; three times.
    for (let round = 0; round < 3; round++) {
      await open(); await typeIn('ke')
      let found = false
      for (let i = 0; i < 40 && !found; i++) (found = /^Kepler, drawn/.test((await lit()) ?? '')) || (await h.keyboard.press('ArrowDown'), await wait(40))
      check(`round ${round + 1}: Kepler is reached under "ke" with the arrows`, found, await lit())
      await h.keyboard.press('Enter'); await wait(800)
    }
    await open(); await typeIn('ke')
    const first = await h.evaluate(() => {
      const isle = document.querySelector('[data-search-at]')?.closest('[data-island]')
      return { island: isle?.getAttribute('data-island') ?? isle?.querySelector('[data-island-head]')?.textContent ?? null, top: isle?.querySelector('[data-row-title]')?.textContent ?? null }
    })
    check('the 4th "ke" puts the light on Kepler at once', /^Kepler, drawn/.test((await lit()) ?? ''), await lit())
    check('Kepler stands first under Suggested', /Suggested/.test(first.island ?? '') && /^Kepler, drawn/.test(first.top ?? ''), JSON.stringify(first))
    await h.keyboard.press('Escape'); await wait(400)
    // A command picked often rises: "Decks", found by its name, three times.
    for (let round = 0; round < 3; round++) {
      await open(); await typeIn('decks')
      check(`round ${round + 1}: "decks" lights Decks`, (await lit()) === 'Decks', await lit())
      await h.keyboard.press('Enter'); await wait(800)
    }
    await open()
    const before = await h.evaluate(() => [...document.querySelectorAll('[data-action-label]')].map((one) => one.textContent))
    check('before typing, Decks is among the actions offered', before.includes('Decks'), before.join(', '))
    await typeIn('de')
    check('"de" lights Decks first', (await lit()) === 'Decks', await lit())
    await h.keyboard.press('Escape'); await wait(400)
  }
  // Speed: open to first paint, and each key answered, typing "kepler orbit" and backspacing it, three times.
  const took = { open: [], key: [] }
  await h.evaluate(() => {
    window.__arm = (src) => {
      const test = new Function(`return (${src})`)()
      window.__took = null
      document.addEventListener('keydown', () => {
        const at = performance.now()
        const look = () => (test() ? (window.__took = Math.round(performance.now() - at)) : performance.now() - at < 5000 && requestAnimationFrame(look))
        requestAnimationFrame(look)
      }, { capture: true, once: true })
    }
  })
  const timed = async (src, press) => {
    await h.evaluate((one) => window.__arm(one), src)
    await h.keyboard.press(press)
    for (let i = 0; i < 100 && (await h.evaluate(() => window.__took)) === null; i++) await wait(30)
    return h.evaluate(() => window.__took)
  }
  const ANSWERED = '() => { const box = document.querySelector(\'[aria-label="Search"] input\'); return !!box && document.querySelector("[data-answers]")?.getAttribute("data-answers") === box.value }'
  for (let round = 0; round < 3; round++) {
    await s.go('home'); await wait(800)
    took.open.push(await timed('() => !!document.querySelector(\'[aria-label="Search"] input\') && !!document.querySelector("[data-action-label], [data-row]")', 'Meta+k'))
    await wait(500)
    for (const key of 'kepler orbit') took.key.push(await timed(ANSWERED, key === ' ' ? 'Space' : key)), await wait(100)
    for (let i = 0; i < 12; i++) took.key.push(await timed(ANSWERED, 'Backspace')), await wait(100)
    await h.keyboard.press('Escape'); await wait(500)
  }
  const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]
  const all = (list) => list.every((one) => one !== null)
  console.log(`open ${took.open.join(' ')} ms; keys ${took.key.join(' ')} ms`)
  check('⌘K opens to its first paint in under 80 ms (median)', all(took.open) && median(took.open) < 80, took.open.join(' '))
  check('each key is answered in under 50 ms (median)', all(took.key) && median(took.key) < 50, `median ${median(took.key)}`)
  check('no key takes over 150 ms', all(took.key) && Math.max(...took.key) <= 150, `worst ${Math.max(...took.key)}`)
} finally {
  await s.close()
  done()
}
