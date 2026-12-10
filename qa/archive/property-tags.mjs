// A tag added from Properties stays on the note and out of its words.
// The Tags row ends in "+" until that is clicked.
// Typing in it offers the book's own tags (item 185): a person on keys types three letters, ↓ and Return, and the
// book's tag goes on, spelled as the book has it.
// Then a first-timer on notes with no tags yet (the owner, 5 Dec): "Add property" named "Tags" opens the real Tags field,
// never a second text property; the empty strip's "Add a tag" is one click; and an older note that already holds such a
// "Tags" property opens with its words as real tags.
import { DatabaseSync } from 'node:sqlite'
import { join } from 'path'
import { sandbox } from './sandbox-lib.mjs'

const SHOTS = process.env.QA_SHOTS
// The older note, set on this run's copy before the app opens it, as "Add property" used to leave it.
const file = join(process.env.QA_DATA, 'sandbox', 'haligtree.db')
const db = new DatabaseSync(file)
const old = db.prepare("select id from captures where status = 'open' and kind != 'word' and (fields is null or json_valid(fields)) order by captured_at desc limit 1").get()?.id
if (old) db.prepare("update captures set fields = json_set(coalesce(fields, '{}'), '$.Tags', 'tags, reading/notes') where id = ?").run(old)
db.close()
const c = await sandbox({ width: 1280, height: 860 })
const { h, v } = c
const fails = []
const check = (ok, name, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `: ${JSON.stringify(got)}`}`); if (!ok) fails.push(name) }
const paragraph = (text) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  await h.evaluate(() => localStorage.removeItem('propertiesShut'))
  const id = await v('article:new')
  await v('item:save', id, { body: paragraph('The note stays as written. #seed') })
  await c.send('article', id)
  await h.waitForSelector('[data-open] .ProseMirror', { timeout: 8000 })
  await h.waitForSelector('[data-tag-chip="seed"]', { timeout: 8000 })
  const shut = await h.evaluate(() => document.querySelector('[data-properties-head]')?.getAttribute('aria-expanded') === 'false')
  if (shut) {
    await h.click('[data-properties-head]')
    await h.waitForTimeout(250)
  }
  const closed = await h.evaluate(() => ({
    plus: !!document.querySelector('[data-tag-add]'),
    field: !!document.querySelector('[data-tag-input]')
  }))
  check(closed.plus && !closed.field, 'the Tags row ends in + until it is clicked', closed)
  await h.click('[data-tag-add]')
  await h.waitForSelector('[data-tag-input]')
  await h.locator('[data-tag-input]').fill('propertyonly')
  await h.keyboard.press('Enter')
  await h.waitForSelector('[data-tag-chip="propertyonly"]', { timeout: 8000 })
  const seen = await h.evaluate(() => ({
    // The properties row is drawn inside the editor, so its chips are not the note's words.
    words: document.querySelector('[data-open] .ProseMirror')?.editor?.getText() ?? '',
    chips: [...document.querySelectorAll('[data-tag-chip]')].map((one) => one.getAttribute('data-tag-chip'))
  }))
  const stored = JSON.stringify(await v('notes:body', 'nuggets', id))
  const fields = await v('notes:fields', 'nuggets', id)
  const listed = await v('notes:tags', 'nuggets', id)
  check(seen.words.includes('#seed') && !/propertyonly/i.test(seen.words), 'the words still say #seed and not the new tag', seen.words)
  check(!/propertyonly/i.test(stored), 'the saved note does not contain the new tag', stored.slice(0, 240))
  check(Array.isArray(fields?._tags) && fields._tags.includes('propertyonly'), 'Properties keeps the tag', fields?._tags)
  check(seen.chips.includes('seed') && seen.chips.includes('propertyonly'), 'both tags show on the row', seen.chips)
  check(Array.isArray(listed) && listed.includes('seed') && listed.includes('propertyonly'), 'the note is listed under both tags', listed)
  if (SHOTS) await c.both(`${SHOTS}/property-tags`)
  await h.click('[aria-label="Remove #propertyonly"]')
  await h.waitForFunction(() => !document.querySelector('[data-tag-chip="propertyonly"]'), { timeout: 8000 })
  const after = await h.evaluate(() => document.querySelector('[data-open] .ProseMirror')?.editor?.getText() ?? '')
  const fieldsAfter = await v('notes:fields', 'nuggets', id)
  check(after.includes('#seed'), 'taking the Properties tag off leaves the words', after)
  check(!fieldsAfter?._tags?.includes('propertyonly'), 'the tag is gone from Properties', fieldsAfter?._tags ?? null)

  // The book's tags offered as one is typed: three letters, ↓, Return.
  const book = (await v('tags')).filter((one) => one.tag !== 'seed' && one.tag.length > 3).sort((a, b) => b.count - a.count)[0]
  check(!!book, 'the example book has a tag to offer', null)
  if (book) {
    await h.click('[data-tag-add]')
    await h.waitForSelector('[data-tag-input]')
    await h.keyboard.type(book.tag.slice(0, 3), { delay: 40 })
    const offered = await h.waitForSelector(`[data-tag-option="${book.tag}"]`, { timeout: 4000 }).then(() => true, () => false)
    const rows = await h.evaluate(() => [...document.querySelectorAll('[data-tag-option]')].map((one) => one.textContent))
    check(offered, `typing "${book.tag.slice(0, 3)}" offers #${book.tag} with its count`, rows)
    if (SHOTS) await c.both(`${SHOTS}/property-tags-offered`)
    const first = await h.evaluate(() => document.querySelector('[data-tag-option]')?.getAttribute('data-tag-option'))
    await h.keyboard.press('ArrowDown')
    await h.keyboard.press('Enter')
    const on = await h.waitForSelector(`[data-tag-chip="${first}"]`, { timeout: 8000 }).then(() => true, () => false)
    check(on, '↓ and Return put the first one offered on the note', first)
  }

  // A first-timer, a note with no tags: "Add property", types "Tags" and Return, as Obsidian has it.
  const bare = await v('article:new')
  await v('item:save', bare, { body: paragraph('Nothing tagged here yet.') })
  await c.send('article', bare)
  await h.waitForSelector('[data-add-first-tag]', { timeout: 8000 })
  if (SHOTS) await c.both(`${SHOTS}/property-tags-empty`)
  await h.click('[data-add-property]')
  await h.waitForSelector('[data-new-property] input')
  await h.keyboard.type('Tags', { delay: 30 })
  await h.keyboard.press('Enter')
  const field = await h.waitForSelector('[data-tag-input]', { timeout: 4000 }).then(() => true, () => false)
  const focused = await h.evaluate(() => document.activeElement?.hasAttribute('data-tag-input') ?? false)
  check(field && focused, '"Tags" as a new property opens the Tags field, ready to type in', { field, focused })
  await h.keyboard.type('ideas', { delay: 30 })
  await h.keyboard.press('Enter')
  const chip = await h.waitForSelector('[data-tag-chip="ideas"]', { timeout: 8000 }).then(() => true, () => false)
  const bareFields = await v('notes:fields', 'nuggets', bare)
  const rows = await h.$$eval('[data-property-strip] [data-property]', (all) => all.map((one) => one.getAttribute('data-property')))
  check(chip, 'the tag shows as a chip on the Tags row', rows)
  check(!Object.keys(bareFields ?? {}).some((key) => /^tags?$/i.test(key)) && bareFields?._tags?.includes('ideas'), 'no second "Tags" property is made: the tag is a real one', bareFields)
  if (SHOTS) await c.both(`${SHOTS}/property-tags-first`)

  // The empty strip's own "Add a tag": one click, type, Return.
  const other = await v('article:new')
  await v('item:save', other, { body: paragraph('Another with none.') })
  await c.send('article', other)
  await h.waitForSelector('[data-add-first-tag]', { timeout: 8000 })
  await h.click('[data-add-first-tag]')
  await h.waitForSelector('[data-tag-input]', { timeout: 4000 })
  await h.keyboard.type('first', { delay: 30 })
  await h.keyboard.press('Enter')
  check(await h.waitForSelector('[data-tag-chip="first"]', { timeout: 8000 }).then(() => true, () => false), '"Add a tag" on an empty note puts the tag on in one step', null)

  // The older note: its "Tags" property's words are its tags, in the lists before it is opened and on it after.
  check(!!old, 'the example book has a note to give an old "Tags" property', null)
  if (old) {
    const listed = await v('notes:tags', 'captures', old)
    check(['tags', 'reading-notes'].every((tag) => listed?.includes(tag)), 'before it is opened, the note is listed under its "Tags" property\'s words', listed)
    await c.send('capture', old)
    await h.waitForSelector('[data-tag-chip="reading-notes"]', { timeout: 8000 }).catch(() => {})
    const chips = await h.$$eval('[data-tag-chip]', (all) => all.map((one) => one.getAttribute('data-tag-chip')))
    const oldFields = await v('notes:fields', 'captures', old)
    check(chips.includes('tags') && chips.includes('reading-notes'), 'opened, its words show as tag chips', chips)
    check(!('Tags' in (oldFields ?? {})) && ['tags', 'reading-notes'].every((tag) => oldFields?._tags?.includes(tag)), 'the "Tags" property is folded into the real tags, nothing lost', oldFields)
    check(!(await h.$('[data-property-strip] [data-property="Tags"]')), 'no second "Tags" row is drawn', null)
    if (SHOTS) await c.both(`${SHOTS}/property-tags-folded`)
  }
} catch (error) {
  fails.push('threw: ' + error.message.split('\n')[0])
  console.log('threw', error.message.split('\n').slice(0, 4).join(' '))
} finally {
  await c.close()
}
console.log(fails.length ? `FAIL ${fails.length}: ${fails.join('; ')}` : 'PASS property tags')
process.exit(fails.length ? 1 : 0)
