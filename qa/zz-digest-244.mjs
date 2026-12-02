// A look script for the lead (work list 244, the digest as printed things), not a pass or fail journey: it opens last
// week's, last month's and this year's digest on the sandbox, the way ⌘K opens them, and takes pictures to read by eye.
// For each span: every page in light and in dark (after its one motion has finished), frames every 50 ms (at most 30)
// across one page turn (title to the next page, where the next page's motion plays), and the share sheet's three
// shapes (Spread, Square, Story). It also says, per page, which printed thing was drawn (stamp, ticket, cassette,
// stubs, shelf, timeline, tree, film, calendar, chart card, stamp sheet) so a page that fell back is plain to see.
//   qa/run-one.sh out-x zz-digest-244 QA_SHOTS=/some/folder
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const SHOTS = process.env.QA_SHOTS || join(process.cwd(), 'qa/local.noindex/digest-244')
mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 800 })
const { h, look, close } = c
const wait = (ms) => h.waitForTimeout(ms)
const shot = (name) => h.screenshot({ path: join(SHOTS, `${name}.png`) })

/** Last week's, last month's and this year's ids, read from the app's own clock. */
const ids = await h.evaluate(() => {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  const week = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 7)
  const month = new Date(d.getFullYear(), d.getMonth() - 1, 1)
  return [`week:${week.getFullYear()}-${pad(week.getMonth() + 1)}-${pad(week.getDate())}`, `month:${month.getFullYear()}-${pad(month.getMonth() + 1)}`, `year:${d.getFullYear()}`]
})
/** The page showing, and which printed things it drew. */
const state = () => h.evaluate(() => {
  const story = document.querySelector('[data-wrap-story]')
  if (!story) return null
  const sheet = [...document.querySelectorAll('[data-wrap-sheet]')].at(-1)
  const drawn = sheet ? [...new Set([...sheet.querySelectorAll('[data-series-stamp],[data-series-ticket],[data-series-cassette],[data-series-sheet],[data-series-stub],[data-series-shelf],[data-series-timeline],[data-series-tree],[data-series-film],[data-series-calendar],[data-series-mono],[data-series-figures],[data-series-detail],[data-wrap-ruled]')].map((one) => [...one.attributes].find((a) => a.name.startsWith('data-series-') || a.name === 'data-wrap-ruled').name.replace('data-series-', '').replace('data-wrap-', '')))] : []
  return { kind: story.getAttribute('data-wrap-card'), at: Number(story.getAttribute('data-wrap-at')), count: document.querySelector('[data-wrap-count]')?.textContent?.trim() ?? '', drawn }
})
const open = async (id) => {
  await h.evaluate((one) => window.dispatchEvent(new CustomEvent('haligtree:wrap', { detail: one })), id)
  await h.waitForSelector('[data-wrap-stage="set"]', { timeout: 20000 })
  await h.waitForFunction(() => document.querySelector('[data-wrap-story]')?.getAttribute('data-wrap-card') !== 'loading', null, { timeout: 20000 })
  // The title page's object is set down and postmarked about a second in; read it after that.
  await wait(2200)
}

try {
  for (const id of ids) {
    const name = id.replace(':', '-')
    await look('light')
    await open(id)
    let now = await state()
    check(`${id}: opens on its title page`, now?.kind === 'intro' || now?.kind === 'quiet', JSON.stringify(now))
    const pages = Number((now?.count ?? '1 / 1').split('/')[1]) || 1
    console.log(`${id}: ${pages} pages`)

    // Every page, light then dark, each after its one motion has played out.
    for (let at = 0; at < pages; at++) {
      now = await state()
      console.log(`  ${String(at + 1).padStart(2)} ${now?.kind}: ${now?.drawn.join(', ') || '(no printed thing)'}`)
      for (const ink of ['light', 'dark']) {
        await look(ink)
        await shot(`${name}-${String(at + 1).padStart(2, '0')}-${now?.kind}-${ink}`)
      }
      await look('light')
      if (at < pages - 1) { await h.keyboard.press('ArrowRight'); await wait(1600) }
    }

    // One page turn, filmed: back to the title, then forward one page, a frame every 50 ms, at most 30.
    if (pages > 1) {
      await h.keyboard.press('Home')
      await wait(1600)
      await h.keyboard.press('ArrowRight')
      const started = Date.now()
      for (let frame = 0; frame < 30; frame++) {
        const t = Date.now() - started
        await shot(`${name}-turn-${String(frame).padStart(2, '0')}-${String(t).padStart(4, '0')}ms`)
        const next = started + (frame + 1) * 50
        if (next > Date.now()) await wait(next - Date.now())
      }
      await wait(800)
    }

    // The share sheet: its three shapes, each drawn as this span's object (stamp, ticket or cassette label).
    const share = await h.$('[data-wrap-share]')
    check(`${id}: has its Share… button`, !!share || now?.kind === 'quiet')
    if (share) {
      await share.click()
      await h.waitForSelector('[data-share-card] [data-card-canvas][data-card-ready]', { timeout: 10000 })
      for (const size of ['spread', 'square', 'story']) {
        await h.click(`[data-card-size="${size}"]`)
        await wait(500)
        const sheet = await h.$('[data-share-card] [role="dialog"]')
        await sheet.screenshot({ path: join(SHOTS, `${name}-share-${size}.png`) })
      }
      await h.keyboard.press('Escape')
      await wait(400)
    }
    await h.keyboard.press('Escape')
    await wait(800)
    check(`${id}: closes with Esc`, !(await state()))
  }
  console.log(`pictures in ${SHOTS}`)
} finally {
  await close()
  done()
}
