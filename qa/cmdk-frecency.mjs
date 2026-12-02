// ⌘K remembers what a power user picks (main/picks.ts), on keys only, as Raycast and Alfred do:
//   on the sandbox, "ke" and then "Kepler, drawn…" three times: the 4th "ke" lands the light on Kepler, first under
//   Suggested; "Decks" picked three times rises: it leads the actions before anything is typed, and "de" puts it first;
//   on a copy of book-master (cmdk-frecency+book), ⌘K's speed on a big real book: open to first paint under 80 ms
//   (median), and each key, typed and backspaced, answered in under 50 ms (median), none over 200 ms.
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
// ⌘K opened afresh from Home: anything left open by a failed step is closed first, and the box must open empty.
const open = async () => {
  for (let i = 0; i < 4 && (await h.locator('[role="dialog"][aria-label="Search"]').count()); i++) await h.keyboard.press('Escape'), await wait(300)
  await s.go('home'); await wait(500); await h.keyboard.press('Meta+k'); await answered(); await wait(300)
  const words = await h.evaluate(() => document.querySelector('[aria-label="Search"] input')?.value ?? null)
  if (words !== '') check('⌘K opens with an empty box', false, JSON.stringify(words))
}
try {
  await v('settings:set', { sounds: false, hintRate: 0, motion: false })
  if (!book) {
    // Kepler, three times: "ke" first; where it is not among the rows showing (its island shows its newest few, and
    // the sandbox has newer gems with "ke" in their names), one more letter, "kep", as a person narrows; reached with
    // the arrows (never past the results, onto "Look it up"), opened with Enter. A pick after "kep" counts for "ke".
    const reach = async () => {
      for (let i = 0; i < 15; i++) {
        if (/^Kepler, drawn/.test((await lit()) ?? '')) return true
        if (await h.evaluate(() => !!document.querySelector('[data-search-at][data-look], [data-search-at][data-look-asking]'))) return false
        await h.keyboard.press('ArrowDown'); await wait(40)
      }
      return false
    }
    for (let round = 0; round < 3; round++) {
      await open(); await typeIn('ke')
      const found = (await reach()) || ((await typeIn('p')), await reach())
      check(`round ${round + 1}: Kepler is reached with the arrows, under "ke" or "kep"`, found, await lit())
      if (found) await h.keyboard.press('Enter')
      await wait(800)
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
  // Which key was slowest says where the time went: the 1st after opening (the book's list read again after a change),
  // the 4th "kepl" (the first search forgiving a slip), or another.
  const KEYS = [...'kepler orbit'].map((one) => (one === ' ' ? 'space' : one)).concat(Array(12).fill('⌫'))
  const worst = took.key.indexOf(Math.max(...took.key))
  console.log(`open ${took.open.join(' ')} ms; keys ${took.key.join(' ')} ms; slowest: round ${Math.floor(worst / 24) + 1}, key ${(worst % 24) + 1} (${KEYS[worst % 24]}); load ${(await import('os')).loadavg()[0].toFixed(1)}`)
  check('⌘K opens to its first paint in under 80 ms (median)', all(took.open) && median(took.open) < 80, took.open.join(' '))
  check('each key is answered in under 50 ms (median)', all(took.key) && median(took.key) < 50, `median ${median(took.key)}`)
  check('no key takes over 200 ms', all(took.key) && Math.max(...took.key) <= 200, `worst ${Math.max(...took.key)}`)
} finally {
  await s.close()
  done()
}
