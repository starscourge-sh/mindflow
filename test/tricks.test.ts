// Run with: node --test test/tricks.test.ts
// "i just dont want functionality and tricks undocumented" (the owner, 22 Dec): 200 things the app did for a held key, a
// double-click, a drag or a paste were said nowhere. They are lines in lib/tricks.ts now, shown on “What Haligtree can
// do” and on the site's docs page. This keeps the list whole and true: a file that answers such a gesture has its line,
// the files a line names are there, and every button it names is one the app draws.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { TRICKS } from '../src/renderer/src/lib/tricks.ts'

const src = join(import.meta.dirname, '..', 'src')
const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name)
  return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : []
})

/** What a person would not guess, as the code asks for it. A click with ⌥ is said once for every row and link (shortcuts.ts “⌥”). */
const GESTURES: [string, RegExp][] = [
  ['a double-click', /onDoubleClick=|'dblclick'|event\.detail (?:===|>=|>) ?[12]\b/],
  ['a middle click', /onAuxClick=/],
  ['a pinch', /usePinch\w*[<(]|'gesturechange'/],
  ['a paste', /onPaste=|\bhandlePaste\b/],
  ['a drop', /onDrop=\{|\bhandleDrop\b/]
]
/** Said elsewhere, or no trick at all. */
const SAID: Record<string, string> = {
  'renderer/src/components/haligtree/carry.tsx': 'draws the drop of files from Finder for the pages that take them, each named with its page',
  'renderer/src/components/haligtree/cal-pinch.ts': 'the Calendar’s pinch, named with calendar-view.tsx',
  'renderer/src/components/haligtree/context-field.tsx': 'its own placeholder says to paste a picture there',
  'renderer/src/components/haligtree/everything.tsx': 'only keeps a click in its menu from reaching the row under it',
  'renderer/src/components/haligtree/linked-words.tsx': 'only keeps a second click from reaching the row under it',
  'renderer/src/components/haligtree/note-list.tsx': 'a row opens on a click; twice opens it too',
  'renderer/src/components/haligtree/reading/year-spread.tsx': 'a book opens on a double-click, as on its shelf',
  'renderer/src/components/haligtree/review-area.tsx': 'names a button’s own handler; the pasting is paste-cards.tsx',
  'renderer/src/components/haligtree/week-atlas.tsx': 'the day’s own picture button says it',
  'renderer/src/components/pdf/reader-select.ts': 'picks a word and a paragraph, as every page does',
  'renderer/src/extensions/linked-tasks.ts': 'what a pasted checklist becomes, on the card “Lines into tasks”',
  'renderer/src/extensions/note-embed.ts': 'the paste of “Copy as synced”, named with block-menu.tsx',
  'renderer/src/lib/edge.ts': 'double-click an edge to put it back, as in Finder'
}

test('a file that answers a double-click, a middle click, a pinch, a paste or a drop has its line in the tricks', () => {
  const named = new Set(TRICKS.flatMap((one) => one.from))
  const untold = files(join(src, 'renderer/src')).flatMap((path) => {
    const at = relative(src, path)
    if (named.has(at) || at in SAID || at.endsWith('lib/tricks.ts')) return []
    const text = readFileSync(path, 'utf8')
    const asks = GESTURES.filter(([, pattern]) => pattern.test(text)).map(([name]) => name)
    return asks.length ? [`${at}: ${asks.join(', ')}`] : []
  })
  assert.deepEqual(untold, [], 'say what it does in lib/tricks.ts, or why it needs no line in SAID')
})

test('every trick names files that are there and buttons the app draws', () => {
  assert.deepEqual(TRICKS.flatMap((one) => one.from).filter((at) => !existsSync(join(src, at))), [])
  const all = files(src).filter((path) => !path.endsWith('lib/tricks.ts')).map((path) => readFileSync(path, 'utf8')).join('\n').replace(/’/g, "'").toLowerCase()
  // Words a person types or an example, not a name the app draws: they start small, or hold a number.
  const drawn = (label: string): boolean => /^\p{Lu}/u.test(label) && !/\d/.test(label) && !/^(Name:|Words,|Gandalf)/.test(label)
  const wrong = TRICKS.flatMap((one) => [...one.how.matchAll(/“([^”]+)”/g)].map((m) => m[1]).filter(drawn)
    .filter((label) => !all.includes(label.replace(/[….?!:]+$/, '').replace(/’/g, "'").toLowerCase())).map((label) => `${one.what}: “${label}”`))
  assert.deepEqual(wrong, [])
  assert.deepEqual(TRICKS.filter((one) => /—/.test(one.what + one.how)).map((one) => one.what), [])
  assert.equal(new Set(TRICKS.map((one) => one.what)).size, TRICKS.length, 'two tricks of one name')
})
