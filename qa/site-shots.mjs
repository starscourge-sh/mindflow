// Whole-window stills of the app as it is today, for the site (haligtree-site/RETAKE.md). Not a test: filming.
//   qa/run-one.sh out site-shots QA_SHOTS=/some/folder [PAGES=home,calendar] [LOOKS=light,gruvbox]
// 1920x1206 at 2x, the size the site's window pictures are (3840x2412). Also lists the sandbox's notes, to pick from.
import { mkdirSync, writeFileSync } from 'node:fs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const OUT = process.env.QA_SHOTS
mkdirSync(OUT, { recursive: true })
const c = await sandbox({ width: 1920, height: 1206, at: '10:20' })
const { h, v, go, look, send } = c
h.setDefaultTimeout(6000)
// The page is drawn at 1920x1206 and twice the density whatever screen this Mac has: an off-screen window on a plain
// 1080p display gave 1920x1080 pictures, half as sharp as the site's (14 Dec).
const cdp = await h.context().newCDPSession(h)
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1206, deviceScaleFactor: 2, mobile: false })
const wait = (ms) => h.waitForTimeout(ms)
// Taken through the same session that set the density: Playwright's own screenshot came out at 1920x1206 (14 Dec).
const shot = async (path) => writeFileSync(path, Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'))
let passed = 0, failed = 0
try {
  await v('onboarding:set', { pageHints: false }).catch(() => {})
  // The margin's line numbers are a setting, on by default; off here, the picture is of the page. Beside a cut-out
  // they also read out of order (4, 3, 5), which looks like a fault in a still.
  await v('settings:set', { lineNumbers: false })
  // A title is looked for among the pages first, then among the notes: each opens its own way.
  const caps = await h.evaluate(() => window.api.captures.list().then((all) => all.map((one) => ({ id: one.id, kind: one.kind ?? '', title: one.label ?? one.text ?? '' }))))
  writeFileSync(`${OUT}/notes.tsv`, caps.map((one) => `${one.id}\t${one.kind}\t${one.title.slice(0, 70)}`).join('\n'))
  const pages = await v('items', 'article')
  writeFileSync(`${OUT}/pages.txt`, pages.map((p) => p.title).join('\n'))
  const NOTES = (process.env.NOTES ?? "Leonardo's notebooks|The Odyssey|Mnemosyne|Mission log").split('|').filter(Boolean)
  const PAGES = (process.env.PAGES ?? 'home,day,calendar,feed,map,sources,goals,reading,today,review').split(',')
  // LOOKS=light is the plain light look, Paper (as sandbox-lib's look has it); "=light" is the theme named Light.
  for (const asked of (process.env.LOOKS ?? 'light,gruvbox').split(',')) {
    const t = asked.replace('=', '')
    if (asked === t) await look(t)
    else await h.evaluate((id) => { localStorage.setItem('theme', id); window.dispatchEvent(new StorageEvent('storage', { key: 'theme' })) }, t)
    const as = asked === 'light' ? 'paper' : t
    await wait(900)
    for (const title of NOTES) {
      try {
        const page = pages.find((p) => (p.title ?? '').startsWith(title))
        const note = caps.find((one) => (one.title ?? '').startsWith(title))
        if (!page && !note) throw new Error('no page or note starts with this title')
        await send(page ? 'article' : 'capture', (page ?? note).id); await wait(3000)
        await h.evaluate(() => { document.activeElement?.blur?.(); getSelection()?.removeAllRanges() })
        await h.mouse.move(2, 640); await wait(900)
        // A note opens beside the Inbox's list: the list is folded to its pictures, so the page has the room.
        const fold = h.getByRole('button', { name: 'Fold the list to pictures' })
        if (await fold.count()) { await fold.first().click({ timeout: 2000 }).catch(() => {}); await h.mouse.move(2, 640); await wait(1200) }
        const name = `${OUT}/now-note-${title.slice(0, 8).toLowerCase().replace(/\W/g, '')}-${as}`
        await shot(`${name}.png`)
        // And once more further down, for what the first screen does not reach.
        await h.mouse.move(1200, 700); await h.mouse.wheel(0, 760); await wait(1200); await h.mouse.move(2, 640); await wait(600)
        await shot(`${name}-b.png`)
        console.log('PASS note', title, t); passed++
      } catch (e) { console.log('FAIL note', title, t, e.message.split('\n')[0]); failed++ }
    }
    // Two pages side by side (SPLIT=today+yearpage): the first, then ⌘\\, then the second in the new side.
    for (const pair of (process.env.SPLIT ?? '').split(',').filter(Boolean)) {
      try {
        const [left, right] = pair.split('+')
        await go(left); await wait(2200)
        await h.evaluate(() => document.activeElement?.blur?.())
        await h.keyboard.press('Meta+Backslash'); await wait(1500)
        await go(right); await wait(2600)
        await h.evaluate(() => { document.activeElement?.blur?.(); getSelection()?.removeAllRanges() })
        await h.mouse.move(2, 640); await wait(900)
        await shot(`${OUT}/now-split-${left}-${as}.png`)
        console.log('PASS split', pair, t, 'panes', await h.locator('[data-split-area] [data-pane]').count()); passed++
        // Back to one page, so the next picture is of a whole window.
        for (let i = 0; i < 3 && (await h.locator('[data-split-area] [data-pane]').count()) > 1; i++) { await h.locator('[data-split-area] [data-pane]').last().locator('[data-tab-close]').first().click({ force: true }).catch(() => {}); await wait(700) }
      } catch (e) { console.log('FAIL split', pair, t, e.message.split('\n')[0]); failed++ }
    }
    for (const id of PAGES) {
      try {
        await go(id); await wait(2600)
        for (let k = 0; k < 3; k++) { const b = h.getByRole('button', { name: 'Got it', exact: true }); if (!(await b.count())) break; await b.first().click({ timeout: 1000 }).catch(() => {}); await wait(500) }
        await h.evaluate(() => { document.activeElement?.blur?.(); getSelection()?.removeAllRanges() })
        await h.mouse.move(2, 640); await wait(900)
        await shot(`${OUT}/now-${id}-${as}.png`)
        console.log('PASS shot', id, t); passed++
      } catch (e) { console.log('FAIL shot', id, t, e.message.split('\n')[0]); failed++ }
    }
  }
} finally {
  await c.close()
}
console.log(`site-shots: ${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
