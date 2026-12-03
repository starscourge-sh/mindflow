// A look script, for the lead to read by eye (3 Dec, the owner on the digest: the tag stamp's postmark "still tacky",
// the key type "not fully made to LOOK important", the year's cassette "still tacky"): opens the month's digest and
// the year's, and frames the cover, the Themes page and the Words page of each in light and dark, plus close crops of
// the tag stamp's cancel, the Words hero and the cassette. Lay them beside the board (Studio/research/digest-refs-29nov:
// the J-stamp 0501296..., Side Step 67be9639..., the cassettes e5b5da2f..., 6ebe54bf..., videoframe_5008).
//   qa/run-one.sh out-x zz-digest-ink QA_SHOTS=/some/folder
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const SHOTS = process.env.QA_SHOTS || join(process.cwd(), 'qa/local.noindex/digest-ink')
mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1440, height: 900 })
const { h } = c
const wait = (ms) => h.waitForTimeout(ms)
const kindNow = () => h.evaluate(() => document.querySelector('[data-wrap-story]')?.getAttribute('data-wrap-card') ?? null)
const crop = async (selector, name) => {
  const one = h.locator(selector).last()
  if (await one.count()) for (const look of ['light', 'dark']) { await c.look(look); await wait(500); await one.screenshot({ path: join(SHOTS, `${name}-${look}.png`) }) }
  await c.look('light')
}

const walk = async (span) => {
  await h.keyboard.press('Meta+k')
  await wait(500)
  await h.keyboard.type(`Your ${span}'s digest`, { delay: 15 })
  await wait(700)
  await h.keyboard.press('Enter')
  // The arrival plays first; a click on the light skips it.
  for (let i = 0; i < 40 && !(await h.locator('[data-wrap-story]').count()); i++) await wait(250)
  await wait(1500)
  await h.mouse.click(720, 450)
  await wait(1500)
  const foot = await h.locator('[data-wrap-controls]').boundingBox()
  if (foot) await h.mouse.move(foot.x + 8, foot.y + foot.height / 2)
  await h.keyboard.press('Home')
  await wait(1500)
  const seen = []
  for (let i = 0; i < 20; i++) {
    const kind = await kindNow()
    if (!kind || seen.includes(kind)) break
    seen.push(kind)
    if (i === 0 || kind === 'themes' || kind === 'words' || kind === 'tag') {
      await wait(2500)
      await c.both(join(SHOTS, `${span}-${String(i + 1).padStart(2, '0')}-${kind}`))
      if (kind === 'themes' || kind === 'tag') await crop('[data-series-stamp="tag"]', `${span}-tag-stamp`)
      if (kind === 'words') await crop('[data-series-word-bars]', `${span}-word-hero`)
      if (i === 0) await crop('[data-series-cassette]', `${span}-cassette`)
    }
    await h.keyboard.press('ArrowRight')
    await wait(700)
  }
  check(`the ${span}'s digest was walked page by page`, seen.length >= 4, seen.join(','))
  await h.keyboard.press('Escape')
  await wait(1200)
}

try {
  await walk('month')
  await walk('year')
  check('no errors in the window', !c.errors.length, c.errors.slice(0, 3).join(' | '))
} catch (error) {
  check('the look walk ran', false, String(error?.stack ?? error))
} finally {
  await c.close()
}
done()
