// batch: own launch, it lays the example book down afresh on its own Sunday (sandbox({ weekday }))
// Wrapped's new pages and its one music button, an everyday reader on a Sunday night (the clock set to 21:00 so it runs
// the same any day): they open this month's digest and turn through it by the keys. Four new pages come in with real
// things to say (the idea you kept having, the note that came back most, a card you still know, your kind of curious),
// laid over the sandbox's own month as worst-case facts. The one round music button sits at the page's top right (the
// foot has no speaker): pointed at, the piece's name opens beside it; pressed, the music mutes and the button says so;
// pressed again, it is back. On the page that asks for your one goal the music is held down, and turning back lets it up.
// Nothing makes a sound under test (HALIGTREE_QA_AWAY), so the level is read from the music's own record
// (haligtreeWrapMusic), never heard.
//   qa/run-one.sh out-x wrap-new-pages [QA_SHOTS=/some/folder]
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { pastArrival, sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const SHOTS = process.env.QA_SHOTS ?? ''
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 800, at: '21:00', weekday: 0 })
const { h, look } = c
const wait = (ms) => h.waitForTimeout(ms)
// Light then dark in place; the page repaints in its new paper over about a second, so the frame waits for it.
const both = async (file) => { for (const name of ['light', 'dark']) { await look(name); await wait(1800); await h.screenshot({ path: `${file}-${name}.png` }) } await look('light'); await wait(1800) }
const id = await h.evaluate(() => { const d = new Date(); return `month:${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` })
const [from, to] = await h.evaluate(() => { const d = new Date(); const day = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; return [day(new Date(d.getFullYear(), d.getMonth(), 1)), day(new Date(d.getFullYear(), d.getMonth() + 1, 0))] })

// The month's real book, with what the four pages need laid over it.
const worst = await h.evaluate(async ([from, to]) => {
  const book = await window.api.haligtree('wrap:book', from, to)
  return {
    thin: false,
    book: {
      ...book,
      again: { n: 3, notes: [
        { id: 'a1', title: 'Learning is mostly noticing what you already half know', at: `${from}T09:00:00.000Z` },
        { id: 'a2', title: 'You only learn what you notice twice', at: `${from}T12:00:00.000Z` },
        { id: 'a3', title: 'Noticing is the first half of learning anything', at: `${to}T09:00:00.000Z` }
      ] },
      back: { id: 'b1', title: 'The Sistine ceiling was painted standing up, not lying down', shown: 6, opened: 3, kept: `${from}T10:00:00.000Z` },
      about: { returning: [{ word: 'garden', weeks: 4, days: 7, line: 'Spent the morning in the garden again, pulling out the bindweed.', day: `${from}` }, { word: 'sleep', weeks: 3, days: 5, line: 'Slept badly, but the walk helped.', day: `${to}` }], doing: [{ word: 'garden', wrote: 5, closed: 3, open: 'Order bulbs', line: 'Planted the first row of onions.', day: `${from}` }], lastYear: null },
      known: { card: { prompt: 'The Greek root of the word “chaos”', days: 41 }, kept: 12, of: 87 },
      links: { chain: { n: 8, names: ['Why we remember places', 'Memory palaces', 'The method of loci', 'Simonides at the banquet', 'The Greek poets', 'Why rhyme helps recall', 'Rhyme in oral epics', 'Homer and the formula'] }, linked: 14, meeting: { a: 'sistine', b: 'word-origins', n: 6 }, crossings: 4 }
    }
  }
}, [from, to])

await h.evaluate(([one, worst]) => window.dispatchEvent(new CustomEvent('haligtree:wrap', { detail: { id: one, worst } })), [id, worst])
await h.waitForSelector('[data-wrap-card="intro"]', { timeout: 15000 })
await pastArrival(h)
await wait(1200)
// The pointer rests on the foot, so no page turns by itself under the walk.
const foot = await h.locator('[data-wrap-controls]').boundingBox()
if (foot) await h.mouse.move(foot.x + 6, foot.y + foot.height / 2)

// One mute: the button is on the card, and the foot has no speaker beside it.
check('the music button is on the page, and the foot holds no second speaker', (await h.locator('[data-wrap-music]').count()) === 1 && (await h.locator('[data-wrap-controls] [data-wrap-music]').count()) === 0)
const place = await h.evaluate(() => {
  const button = document.querySelector('[data-wrap-music]').getBoundingClientRect()
  const card = document.querySelector('.wrap-card').getBoundingClientRect()
  return { right: Math.round(card.right - button.right), top: Math.round(button.top - card.top), size: Math.round(button.width), round: Math.round(button.height) }
})
check(`it sits in the card's top right corner, round (${JSON.stringify(place)})`, place.right >= 4 && place.right <= 24 && place.top >= 4 && place.top <= 24 && place.size === place.round)

// Pointed at, the piece's name opens beside it; the button stays where it was.
const before = await h.locator('[data-wrap-music]').boundingBox()
await h.locator('[data-wrap-music]').hover()
await wait(700)
const opened = await h.evaluate(() => ({ width: Math.round(document.querySelector('[data-wrap-song-name]').getBoundingClientRect().width), words: document.querySelector('[data-wrap-song-name]').textContent }))
const after = await h.locator('[data-wrap-music]').boundingBox()
check(`hovered, the pill opens with the piece's name (${opened.words})`, opened.width > 60 && opened.words.length > 6 && !/off/i.test(opened.words))
check('the button did not move under the pointer', before.x === after.x && before.y === after.y)
if (SHOTS) await both(join(SHOTS, 'song-hover'))
await h.mouse.move(foot.x + 6, foot.y + foot.height / 2)

// Pressed: muted, and it says so; pressed again: back. The same setting Settings holds.
await h.locator('[data-wrap-music]').click()
await wait(500)
const muted = await h.evaluate(async () => ({ state: document.querySelector('[data-wrap-music]').getAttribute('data-wrap-music'), saved: (await window.api.haligtree('settings')).wrapMusic }))
check(`pressed, the music is off in the button and in the saved setting (${JSON.stringify(muted)})`, muted.state === 'off' && muted.saved === false)
await h.locator('[data-wrap-music]').hover()
await wait(700)
check('muted, its pill says so', /music off/i.test(await h.evaluate(() => document.querySelector('[data-wrap-song-name]').textContent)))
if (SHOTS) await both(join(SHOTS, 'song-muted'))
await h.locator('[data-wrap-music]').click()
await wait(500)
check('pressed again, it is back on', (await h.locator('[data-wrap-music]').getAttribute('data-wrap-music')) === 'on')
await h.mouse.move(foot.x + 6, foot.y + foot.height / 2)

// The pages, by the keys. The new ones are read and kept as frames; the last asks for the goal and holds the music down.
const seen = []
const words = {}
const level = () => h.evaluate(() => window.haligtreeWrapMusic?.())
for (let i = 0; i < 24; i++) {
  await wait(i === 0 ? 300 : 3900)
  const kind = await h.evaluate(() => document.querySelector('[data-wrap-story]')?.getAttribute('data-wrap-card') ?? '')
  if (seen.at(-1) === kind) break
  seen.push(kind)
  if (['idea', 'back', 'known', 'curious', 'themes', 'lines', 'about'].includes(kind)) {
    words[kind] = await h.evaluate(() => document.querySelector('[data-wrap-page-area]')?.textContent ?? '')
    if (SHOTS) await both(join(SHOTS, `page-${kind}`))
  }
  if (kind === 'next') break
  await h.keyboard.press('ArrowRight')
}
check(`the new pages are in the walk (${seen.join(' ')})`, ['idea', 'back', 'known', 'curious'].every((one) => seen.includes(one)))
check('the idea page sets the notes side by side', /Learning is mostly noticing/.test(words.idea ?? '') && /Noticing is the first half/.test(words.idea ?? ''))
check('the back page counts the returns (6 on its own, 3 opened: 9)', /9/.test(words.back ?? '') && /came back/i.test(words.back ?? ''))
check('the known page says how long, and how many are kept', /41 days/.test(words.known ?? '') && /12/.test(words.known ?? ''))
check('your kind of curious names the Rabbit-Hole Diver, with its chain', /The Rabbit-Hole Diver/.test(words.curious ?? '') && /Memory palaces/.test(words.curious ?? ''))
check('their page on what you keep returning to is still in the walk, beside the new ones', seen.includes('about') && /garden/.test(words.about ?? '') && /different weeks/i.test(words.about ?? ''))
check('the themes page says where two themes met, as a line', /Your #sistine notes linked to your #word-origins notes 6 times/.test(words.themes ?? ''))

// The last page: the music is held down; turning back lets it up.
check('the digest ends on the page that asks for your goal', seen.at(-1) === 'next')
const low = await level()
check(`on that page the music is held down (${JSON.stringify(low)})`, low?.dimmed === true && low.level < 0.2)
await h.keyboard.press('ArrowLeft')
await wait(600)
const back = await level()
check(`turned back, it is let up again (${JSON.stringify(back)})`, back?.dimmed === false && back.level > low.level)
check('and no sound was ever made under test', back?.made === false)

await c.close()
done()
