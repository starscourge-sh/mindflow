/**
 * Synced blocks, the everyday journey, end to end: a line's block menu "Copy and sync", pasted into another note, shows
 * there as one quiet panel "Synced from <note>" the size of its words (it stood 180px tall for one line, 5 Dec);
 * typing in the copy writes the line where it lives; the source line wears the same panel and names the note it is
 * synced to, a click away; "Unsync" leaves the words as this note's own (⌘Z brings the sync back); a line deleted at
 * its source says so and offers "Remove". The selection bar no longer makes a page behind your back ("Sync" left an
 * orphan page in Writing after ⌘Z, 5 Dec).
 *   qa/run-one.sh out-x synced-blocks
 */
import { sandbox } from './sandbox-lib.mjs'
import { paste, copiedText } from './pasteboard.mjs'
process.env.QA_ARGS ??= '--sandbox'

const results = []
const check = (name, ok, detail = '') => (results.push(!!ok), console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`))
const c = await sandbox({ width: 1100, height: 760 })
const { h, electron, v, send, close, errors } = c
const wait = (ms) => h.waitForTimeout(ms)
const ED = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
const doc = (...lines) => ({ type: 'doc', content: lines.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })) })
const make = (patch) => h.evaluate((p) => window.api.captures.create(p), patch)
const body = async (id) => JSON.stringify((await h.evaluate((id) => window.api.captures.get(id), id))?.body ?? '')
const open = async (id) => { await send('capture', id); await wait(1800) }
const toasts = () => h.evaluate(() => [...document.querySelectorAll('[data-sonner-toast], [role=status][aria-live]')].map((one) => one.textContent.replace(/\s+/g, ' ').trim()).join(' | '))
const mainEd = `[...document.querySelectorAll('${ED}')].find((one) => !one.closest('.note-embed-body'))?.editor`
const caretEnd = () => h.evaluate((code) => eval(code)?.chain().focus('end').run(), mainEd)
const copy = () => h.locator('[data-embedded-line]').first()

try {
  await v('settings:set', { hintRate: 0, comeBack: { captures: { on: false } }, motion: false, sounds: false })
  await h.evaluate(() => localStorage.setItem('vim', 'off'))
  await h.reload(); await wait(2500)
  const A = await make({ kind: 'note', body: doc('Field notes', 'Low tide at six.', 'Tides follow the moon.', 'Bring boots.') })
  const B = await make({ kind: 'note', body: doc('Sea trip', 'Packing list.') })

  // A first-timer picks words: the bar offers "Move out", and no "Sync" that makes a page they never asked for.
  await open(A)
  await h.evaluate((code) => { const e = eval(code); e.state.doc.descendants((node, pos) => { if (node.isText && node.text.startsWith('Tides')) e.chain().focus().setTextSelection({ from: pos, to: pos + node.text.length }).run() }) }, mainEd)
  await wait(600)
  check('the selection bar has no "Sync" that makes a page', (await h.locator('[data-selection-bar] [data-turn-into-page]:visible').count()) > 0 && !(await h.locator('[data-pull-out]').count()))
  await caretEnd(); await wait(300)

  // The one way in: the line's block menu.
  await h.locator(`${ED} p`, { hasText: 'Tides follow' }).first().click({ button: 'right', position: { x: 30, y: 6 } }); await wait(600)
  const row = h.locator('.tiptap-block-menu [data-copy-line-embed]')
  check('the line\'s block menu offers "Copy and sync"', (await row.textContent().catch(() => '')).includes('Copy and sync'))
  await row.click(); await wait(800)
  const copied = await copiedText(electron)
  check('it says what to do next', /Copied and synced: paste it into any note/.test(await toasts()), await toasts())

  await open(B)
  await caretEnd(); await h.keyboard.press('Enter'); await paste(h, copied); await wait(2000)
  const head = await copy().locator('[contenteditable=false]').first().textContent().catch(() => '')
  check('pasted, it shows as "Synced from Field notes", the words inside', /Synced from\s*Field notes/.test(head) && /Tides follow the moon/.test(await copy().textContent()), head)
  const tall = (await copy().boundingBox())?.height ?? 0
  check('a one-line synced block is the size of its line, not five lines tall', tall > 0 && tall < 90, `${Math.round(tall)}px`)

  await copy().locator('.ProseMirror').click(); await h.keyboard.press('End'); await h.keyboard.type(' And the sun.', { delay: 20 }); await wait(2200)
  check('typing in the copy writes the line where it lives', /Tides follow the moon\. And the sun\./.test(await body(A)))
  check('the note holding the copy keeps no copy of the words', !/And the sun/.test(await body(B)))

  // Back at the source: the line wears the same panel and names where else it lives.
  await open(A)
  const label = h.locator('.mf-synced .mf-synced-label')
  check('the source line is set apart and says "Synced to Sea trip"', /Synced to\s*Sea trip/.test(await label.textContent().catch(() => '')) && /And the sun/.test(await h.locator('.mf-synced').textContent()))
  await label.locator('button', { hasText: 'Sea trip' }).click(); await wait(1800)
  check('its name opens that note', (await copy().count()) === 1 && /Packing list/.test(await h.evaluate((code) => eval(code)?.getText() ?? '', mainEd)))

  // "Unsync": the words stay here as this note's own; the source keeps its line; ⌘Z syncs it again.
  await copy().locator('[data-unsync]').click(); await wait(1500)
  const own = await h.evaluate((code) => eval(code)?.getText() ?? '', mainEd)
  check('"Unsync" leaves the words as plain words of this note', !(await copy().count()) && /Tides follow the moon\. And the sun\./.test(own), own.slice(-80))
  check('and says so, with Undo', /Unsynced/.test(await toasts()), await toasts())
  await wait(1500)
  check('the source keeps its line', /Tides follow the moon\. And the sun\./.test(await body(A)))
  await h.keyboard.press('Meta+z'); await wait(1500)
  check('⌘Z syncs it again', (await copy().count()) === 1)

  // The line deleted where it lives: the copy says so plainly and can go.
  await h.evaluate(async (id) => {
    const now = await window.api.captures.get(id)
    await window.api.captures.save(id, { body: { type: 'doc', content: now.body.content.filter((one) => !JSON.stringify(one).includes('Tides')) }, base: now.body })
  }, A)
  await wait(1500)
  check('a line deleted at its source: the copy says it was deleted', /The line was deleted from/.test(await copy().textContent()), await copy().textContent())
  await copy().locator('[data-synced-remove]').click(); await wait(800)
  check('"Remove" takes the copy away', !(await copy().count()))
  check('no page errors', !errors.length, errors.slice(0, 3).join(' / '))
} catch (error) {
  check('ran to the end', false, error.message.split('\n')[0])
} finally {
  await close()
}
const failed = results.filter((ok) => !ok).length
console.log(`${results.length - failed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
