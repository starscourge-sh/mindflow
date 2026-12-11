// "Send to Haligtree" from another app (the owner, 7 Dec: "i've never seen it work though"), as far as a test can go without
// the Mac's own menu: the words a person picked in a browser arrive through the same native path macOS uses (services.node's
// provider, the pasteboard and all), and land in the Inbox as a quote that keeps the page's exact address and name.
// Two menu lines, two names (electron-builder.yml): the words' and the files'.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/services-send.mjs
import { readFileSync } from 'fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const s = await sandbox({ width: 1100, height: 760 })
const { h, v, electron, close } = s
h.setDefaultTimeout(8000)
const wait = (ms) => h.waitForTimeout(ms)
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  // The two lines in the built app's Info.plist have different names, or macOS sends files to the words' handler.
  const plist = readFileSync(new URL('../electron-builder.yml', import.meta.url), 'utf8')
  const names = [...plist.matchAll(/NSMenuItem:\s*\n\s*default: (.+)/g)].map((one) => one[1].trim())
  check('the words and the files each have their own menu name', names.length === 2 && names[0] !== names[1], JSON.stringify(names))
  check('the native services module loaded: both senders exist', await electron.evaluate(() => typeof globalThis.servicesSend === 'function' && typeof globalThis.servicesSendFiles === 'function'))

  const words = 'The only way to get rid of a temptation is to yield to it, said at a dinner'
  const before = (await h.evaluate(() => window.api.captures.list())).length
  await electron.evaluate((_, [text, url]) => globalThis.servicesSend(text, url), [words, 'https://example.org/dinner-talk#:~:text=temptation'])
  await wait(1200)
  const list = await h.evaluate(() => window.api.captures.list())
  const made = list.find((one) => (one.label ?? '').includes('get rid of a temptation'))
  check('words sent from another app land as one new quote', list.length === before + 1 && made?.kind === 'quote', JSON.stringify({ before, now: list.length, kind: made?.kind }))
  check('…keeping the exact page address, not only its site', made?.pageUrl === 'https://example.org/dinner-talk#:~:text=temptation', JSON.stringify(made?.pageUrl))

  // Words with no page (a plain app): still kept, still a quote, no address invented.
  await electron.evaluate((_, text) => globalThis.servicesSend(text, ''), ['A line picked in a plain text app, with no page behind it'])
  await wait(2000)
  console.log('newest', JSON.stringify((await h.evaluate(() => window.api.captures.list())).slice(0, 4).map((one) => [one.kind, one.label, one.source])))
  const plain = (await h.evaluate(() => window.api.captures.list())).find((one) => (one.label ?? '').includes('plain text app'))
  check('words from an app with no page land as a quote with no address', plain?.kind === 'quote' && !plain.pageUrl, JSON.stringify({ kind: plain?.kind, url: plain?.pageUrl }))

  // The files line (Finder's "Send files to Haligtree") opens the file in the app's own window, not as a capture: only its menu name and the native sender are checked above.
  console.log('errors', JSON.stringify(s.errors.slice(0, 5)))
} catch (error) { check('ran', false, error.stack) } finally { await close() }
done()
