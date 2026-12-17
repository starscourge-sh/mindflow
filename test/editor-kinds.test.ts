// Run with: node --test test/editor-kinds.test.ts
// Every editor is one of the named kinds (src/renderer/src/lib/editor-kinds.ts, docs/adr/0009): its kind alone says
// which page furniture it carries. These are the owner's decisions about which kind gets which parts, and the rule
// that no page switches a part on or off by hand, which is how a fix to the Day page missed the Week page (26432e7f0)
// and Vim's mode pill was fixed five times in four days, each time for one kind of note.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { EDITOR_KINDS, partsOf } from '../src/renderer/src/lib/editor-kinds.ts'

test('the Day and Week pages write alike: no line numbers, no contents rail, no count or Vim pill at the foot, no Vim band', () => {
  // The owner, 6 Dec: no line numbers on a journal's page ("...?" at 7, 6, 5 ... 1, 8 down the page); 12 Dec: the
  // Week page's one empty line numbered 1, 1, 2. The Day page's writer line is its one count.
  for (const kind of ['day', 'period'] as const) {
    const parts = partsOf(kind)
    assert.equal(parts.lineNumbers, false, `${kind}: line numbers`)
    assert.equal(parts.outline, false, `${kind}: contents rail`)
    assert.equal(parts.foot, 'none', `${kind}: count and Vim pill at the foot`)
    // The words sit on the page itself: Vim's full-width band behind the caret's line read as a stray bar there.
    assert.equal(parts.cursorLine, false, `${kind}: Vim's band behind the caret's line`)
  }
  // The two differ only where the Day page's sheet is built for it: its line held still as you write.
  const { typewriter: dayType, ...day } = partsOf('day')
  const { typewriter: weekType, ...week } = partsOf('period')
  assert.deepEqual(week, day)
  assert.equal(dayType, 'always')
  assert.equal(weekType, false)
})

test('a note\'s page has its numbers and Vim\'s pill; a box inside something else has neither', () => {
  // A note's page: numbered (Settings, “Line numbers”), the mode pill at the end of its words; its size is said in its
  // bar, so the foot counts only words picked.
  assert.equal(partsOf('note').lineNumbers, true)
  assert.equal(partsOf('note').foot, 'picked')
  // A note shown inside another is one line of that note, numbered and counted there: a second "Normal" pill and 40px
  // of empty room inside it read as the embed's own page.
  assert.deepEqual([partsOf('embed').lineNumbers, partsOf('embed').foot], [false, 'none'])
  // A task's description, quick capture's box and a folder's few words: not notes, so no numbers (the owner: "A task's
  // details, not a note"; "A capture box, not a page"); a field has no "Insert" chip under its words.
  assert.equal(partsOf('description').lineNumbers, false)
  assert.equal(partsOf('capture').lineNumbers, false)
  assert.deepEqual([partsOf('field').lineNumbers, partsOf('field').foot], [false, 'none'])
  // Only a note's page is numbered.
  assert.deepEqual(Object.entries(EDITOR_KINDS).filter(([, parts]) => parts.lineNumbers).map(([kind]) => kind), ['note'])
})

const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name)
  return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : []
})

test('no page switches an editor part by hand, and every note page draws the one foot band', () => {
  const EDITOR = 'src/renderer/src/components/haligtree/haligtree-editor.tsx'
  const FOOT = 'src/renderer/src/components/haligtree/note-foot.tsx'
  const found: string[] = []
  for (const file of files('src/renderer/src')) {
    if (file === EDITOR) continue
    readFileSync(file, 'utf8').split('\n').forEach((line, at) => {
      const where = `${file}:${at + 1}`
      // Line numbers, the room under the words, the count and Vim's pill, typewriter scrolling: the kind's alone.
      if (/\blineNumbers=\{/.test(line)) found.push(`${where} lineNumbers`)
      if (/\bfoot=\{\(\) => null\}/.test(line)) found.push(`${where} foot={() => null}`)
      if (/^\s*typewriter(=|\s*$)/.test(line)) found.push(`${where} typewriter`)
      // A note's foot band, put together by hand.
      if (file !== FOOT && /<div[^>]*\bdata-note-foot\b/.test(line)) found.push(`${where} data-note-foot`)
      // A page's part switched by its own mark (a journal's numbers by [data-day-write]).
      if (/closest\([^)]*\[data-day-write\][^)]*\[data-room\]/.test(line)) found.push(`${where} [data-day-write] switch`)
    })
  }
  assert.deepEqual(found, [], `pick a kind (lib/editor-kinds.ts) or use <NoteFoot>: ${found.join(', ')}`)
})

test("a journal's / menu is a journal's: lists, a quote, a picture, a voice, a link; no headings, columns or tables", async () => {
  const { partsOf, JOURNAL_SLASH } = await import('../src/renderer/src/lib/editor-kinds.ts')
  const items = readFileSync('src/renderer/src/components/slash/slash-items.tsx', 'utf8')
  for (const kind of ['day', 'period'] as const) assert.deepEqual(partsOf(kind).slashOnly, JOURNAL_SLASH)
  assert.equal(partsOf('note').slashOnly, undefined)
  for (const title of JOURNAL_SLASH) assert.ok(items.includes(`title: '${title}'`), `${title} is a / menu item`)
  for (const page of ['Heading 1', 'Columns', 'Table', 'Code', 'Newsletter columns', 'Divider']) assert.ok(!(JOURNAL_SLASH as readonly string[]).includes(page))
})
