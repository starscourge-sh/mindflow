// The owner, 27 Nov: "i have on multiple occasions complained about how weak and sometimes down right pointless your
// gems are". An everyday reader opens their own book (a copy of the owner's Garden of Loose Ends) and reads what the app
// brings back from it: the Feed's posts and "From the archives", the insights Hal AI makes there (stood in,
// HALIGTREE_QA_CAPS=ai), and every folder's "Could be gems" in Writing. Nothing from the drop list (src/main/worth.ts)
// is among them: no meeting transcript ("[0:18] Speaker 1: ..."), no bug note ("pdf export looks like dogshit"), no
// bare link ("davrous.com/..."), no to-do ("reach out honestly on reddit ... halig tree"), no list of places. The owner's own examples by name.
//   qa/run-one.sh out-x worth-shown+book
import { existsSync, mkdirSync } from 'fs'
import { join } from 'path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

const { check, done } = checks()
if (/--sandbox/.test(process.env.QA_ARGS ?? '') || !existsSync(join(process.env.QA_DATA ?? '', 'books.json'))) {
  console.log('FAIL  run on a copy of book-master: qa/run-one.sh out-x worth-shown+book')
  process.exit(1)
}
process.env.HALIGTREE_QA_CAPS = 'ai'
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })

/** What the owner was shown and called pointless, each as it reads on screen. */
const DROP = [
  ['a meeting transcript', /\[\d{1,2}:\d{2}\]\s*Speaker \d+:/],
  ['the song lyrics recording', /If love is on earth as it is in heaven/i],
  ['the pdf export bug', /looks like dogshit/i],
  ['a bare link with a title', /davrous\.com/i],
  ['a to-do', /^(create a skill|reach out honestly|reference rabit)/im],
  ['a list of places', /Botswana · Namibia/]
]
const dropped = (text) => DROP.filter(([, rule]) => rule.test(text)).map(([name]) => name)

const s = await sandbox({ width: 1300, height: 900, seeded: false })
try {
  const { h, v, go } = s
  const until = async (what, ms = 15_000) => { for (const end = Date.now() + ms; Date.now() < end; await h.waitForTimeout(250)) if (await what()) return true; return false }

  // 1. The Feed, read top to bottom as a person scrolls it: every post's words, "From the archives" ones too.
  await go('feed')
  const posts = h.locator('[data-feed-post]:not([data-feed-post="insight"])')
  check('1. the Feed opens on posts from the book', await until(async () => (await posts.count()) >= 5), await posts.count())
  const texts = await posts.evaluateAll((all) => all.map((one) => one.innerText))
  const bad = texts.flatMap((text) => dropped(text).map((why) => `${why}: ${text.replace(/\s+/g, ' ').slice(0, 90)}`))
  check(`1. none of the ${texts.length} posts is from the drop list`, bad.length === 0, bad.join(' | '))
  if (shots) await h.screenshot({ path: join(shots, 'feed.png') })

  // 2. Hal AI's insights made on opening (stood in): each quotes a note worth turning over, never a bug, a to-do or a link.
  const cards = h.locator('[data-feed-post="insight"]')
  await until(async () => (await cards.count()) >= 1, 10_000)
  const day = await v('feed:insights')
  const turns = day.cards.map((card) => `${card.quote}\n${card.words}`)
  const badTurns = turns.flatMap((text) => dropped(text).map((why) => `${why}: ${text.replace(/\s+/g, ' ').slice(0, 90)}`))
  check(`2. none of today's ${turns.length} insights turns over a note from the drop list`, badTurns.length === 0, badTurns.join(' | '))

  // 3. Writing: every folder's "Could be gems", as the folder's line offers them.
  await go('articles')
  const folders = await v('folders')
  const lines = []
  for (const folder of folders) lines.push(...((await v('folders:gem-ideas', folder.id))?.lines ?? []).map((one) => one.line))
  const badLines = lines.flatMap((text) => dropped(text).map((why) => `${why}: ${text.slice(0, 90)}`))
  check(`3. none of the ${lines.length} "Could be gems" lines over ${folders.length} folders is from the drop list`, badLines.length === 0, badLines.join(' | '))
  const shown = await h.locator('[data-folder-gem-idea]').allInnerTexts()
  check('3. nor any line shown in Writing', shown.every((text) => !dropped(text).length), shown.join(' | '))
} finally {
  await s.close()
}
done()
