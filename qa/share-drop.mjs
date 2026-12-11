// "Share › Haligtree" from Safari, Dia and most apps (work list item 69, Mac only), as far as a test can reach without
// the Share sheet itself (macOS shows that, and a test never opens one on the person's screen): the extension's hand-off
// is one small file in a drop folder, and this walks what the app does with it, as a person's week would.
//   1. A first-timer shared a page and words from it while Haligtree was shut: the file waited, and is kept at start.
//   2. An everyday sharing with the app open: words picked on a page land as a quote that says the site and links the
//      EXACT address (not only the site's name); a page shared with no words lands as a link named by its page.
//   3. A mistaken sharing (an empty one, a half-written one, an address that is not a web page) keeps nothing and
//      leaves no file behind.
//   qa/run-one.sh out-x share-drop
import { mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

process.env.QA_ARGS ??= '--sandbox'
const drop = mkdtempSync(join(tmpdir(), 'haligtree-share-'))
process.env.HALIGTREE_SHARE_DIR = drop
const { check, done } = checks()
/** As the extension does: written under a name the app does not read, then renamed whole. */
const share = (name, body) => {
  writeFileSync(join(drop, `${name}.part`), typeof body === 'string' ? body : JSON.stringify(body))
  renameSync(join(drop, `${name}.part`), join(drop, `${name}.json`))
}
const PAGE = 'https://www.reddit.com/r/books/comments/abc123/what_is_the_one_book/?context=3'
share('while-shut', { url: PAGE, title: 'What is the one book you reread?', text: 'I reread it every winter, and it is always a different book.' })

let c
try {
  c = await sandbox({ width: 1300, height: 860 })
  const { h } = c
  const wait = (ms) => h.waitForTimeout(ms)
  /** The newest notes, whole: the list carries no words, so each is asked for. */
  const all = () => h.evaluate(async () => {
    const rows = (await window.api.captures.list()).sort((a, b) => b.number - a.number).slice(0, 12)
    return Promise.all(rows.map((row) => window.api.captures.getRaw(row.id)))
  })
  const total = () => h.evaluate(async () => (await window.api.captures.list()).length)
  const body = (one) => String(one?.body ?? '')
  const until = async (find) => { for (let i = 0; i < 40; i++) { const one = (await all()).find(find); if (one) return one; await wait(250) } return null }

  // 1. Shared while the app was shut: kept at start, and the file is gone.
  const waited = await until((one) => body(one).includes('I reread it every winter'))
  check('a sharing that waited while the app was shut is kept at start, as a quote', waited?.kind === 'quote', JSON.stringify(waited)?.slice(0, 200))
  check('...it says the site it came from', waited?.source === 'reddit.com', String(waited?.source))
  check('...and links the exact address, not only the site', body(waited ?? {}).includes('/r/books/comments/abc123/what_is_the_one_book/?context=3'))
  check('...and the file is gone', !readdirSync(drop).includes('while-shut.json'))

  // 2. App open: a page with no words becomes a link named by its page.
  share('page-only', { url: 'https://en.wikipedia.org/wiki/Ex_libris', title: 'Ex libris: Wikipedia', text: '' })
  const link = await until((one) => one.kind === 'link' && body(one).includes('en.wikipedia.org/wiki/Ex_libris'))
  check('a page shared with no words becomes a link holding its exact address', !!link, 'no link')
  check('...named by the page\'s own name, and says the site', link?.title === 'Ex libris: Wikipedia' && link?.source === 'en.wikipedia.org', `${link?.title} / ${link?.source}`)

  // 3. Mistakes keep nothing, and leave nothing behind.
  const before = await total()
  share('empty', {})
  share('not-a-page', { url: 'javascript:alert(1)', title: 'Nope', text: '' })
  share('broken', '{"url": "https://exam')
  writeFileSync(join(drop, 'half.part'), '{"url":"https://example.com/half","title":"Half"}')
  await wait(2000)
  check('an empty sharing, a script address and a broken file keep nothing', (await total()) === before, `${before} -> ${await total()}`)
  check('...and none of them is left in the folder', readdirSync(drop).filter((name) => name.endsWith('.json')).length === 0, readdirSync(drop).join(', '))
  check('...a file still being written is left alone, and not kept', readdirSync(drop).includes('half.part') && !(await all()).some((one) => body(one).includes('example.com/half')))
} catch (error) {
  check('the walk ran to its end', false, String(error?.stack ?? error).slice(0, 300))
} finally {
  await c?.close().catch(() => {})
  rmSync(drop, { recursive: true, force: true })
}
done()
