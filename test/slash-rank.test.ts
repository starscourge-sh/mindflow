// Run with: node --test test/slash-rank.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findItems } from '../src/renderer/src/lib/slash-rank.ts'

// A few of the `/` menu's own items, in the menu's order.
const items = [
  { title: 'Heading 1', group: 'Basic blocks', hint: '#', keywords: ['h1', 'heading one', 'title'] },
  { title: 'Heading 2', group: 'Basic blocks', hint: '##', keywords: ['h2', 'heading two', 'title'] },
  { title: 'Bulleted list', group: 'Basic blocks', hint: '-', keywords: ['bullets', 'ul', 'list'] },
  { title: 'To-do list', group: 'Basic blocks', hint: '[]', keywords: ['todo', 'task', 'check', 'checkbox'] },
  { title: 'Math', group: 'Basic blocks', keywords: ['equation', 'latex'] },
  { title: 'Divider', group: 'Basic blocks', hint: '---', keywords: ['hr', 'rule', 'line'] },
  { title: 'Columns', group: 'Basic blocks', hint: 'side by side', keywords: ['columns', 'layout'] },
  { title: 'Table of contents', group: 'Basic blocks', hint: '[TOC]', keywords: ['toc', 'contents'] },
  { title: 'Table', group: 'Media', keywords: ['grid'] },
  { title: 'Insert row above', group: 'Table' },
  { title: 'Insert row below', group: 'Table' }
]
const find = (query: string): string[] => findItems(items, query).map((item) => item.title)

test('the exact title comes first, ahead of one it starts', () => {
  assert.equal(find('table')[0], 'Table')
  assert.equal(find('table')[1], 'Table of contents')
})

test('spaces are part of the search', () => {
  assert.deepEqual(find('heading 2'), ['Heading 2'])
  assert.deepEqual(find('insert row above'), ['Insert row above'])
  assert.deepEqual(find('row above'), ['Insert row above'])
})

test('common words find their block', () => {
  assert.deepEqual(find('h1'), ['Heading 1'])
  assert.equal(find('todo')[0], 'To-do list')
  assert.equal(find('check')[0], 'To-do list')
  assert.equal(find('math')[0], 'Math')
})

test('the middle of a word finds nothing', () => {
  assert.deepEqual(find('hr'), ['Divider'])
  assert.deepEqual(find('able'), [])
})

test('nothing typed keeps the menu as it is', () => {
  assert.deepEqual(find(''), items.map((item) => item.title))
})

test('a slip of the keys still finds it, and meaning words find Dictate and Record', () => {
  const items = [{ title: 'Dictate', group: 'Media', keywords: ['talk', 'transcribe', 'speech to text'] }, { title: 'Record', group: 'Media', keywords: ['voice', 'transcribe'] }, { title: 'Table', group: 'Media' }, { title: 'Divider', group: 'Basic', keywords: ['hr'] }]
  assert.deepEqual(findItems(items, 'dicate').map((one) => one.title), ['Dictate'])
  assert.deepEqual(findItems(items, 'transcribe').map((one) => one.title), ['Dictate', 'Record'])
  assert.deepEqual(findItems(items, 'tabel').map((one) => one.title), ['Table'])
  assert.deepEqual(findItems(items, 'speach').map((one) => one.title), ['Dictate'])
  assert.deepEqual(findItems(items, 'hx').map((one) => one.title), [])
})

test('forgives: one slip and meaning words, as ⌘K and Settings search', async () => {
  const { forgives, names } = await import('../src/renderer/src/lib/slash-rank.ts')
  const record = 'Record a voice note Kept as a new capture dictate dictation transcribe speech to text voice memo talk'
  assert.ok(forgives('dictate', record))
  assert.ok(forgives('transcibe', record))
  assert.ok(forgives('speech to text', record))
  assert.ok(forgives('recrod', record))
  // “Mnemo” is one letter from “memo”: forgiven, and known to be a guess, so a note called that is what Enter opens.
  assert.ok(forgives('Mnemo', record) && !names('Mnemo', record) && names('memo', record))
  assert.ok(forgives('ze', 'Customize sidebar') && !names('ze', 'Customize sidebar'))
  const imports = 'Import… Obsidian, Notion, Apple Notes, highlights and files, or an Anki deck import bring in readwise kindle anki flashcards csv'
  assert.ok(forgives('import anki', imports))
  assert.ok(forgives('flashcard', imports))
  assert.ok(forgives('apperance', 'Appearance Theme'))
  assert.ok(!forgives('zebra', record))
  assert.ok(!forgives('tbale chair', 'Table'))
  assert.ok(forgives('', 'anything'))
})

test('a name the typing starts comes first, the closest first: tab is Table, not Table of contents', () => {
  const menu = [
    { title: 'Table of contents', group: 'Basic blocks', keywords: ['toc', 'outline'] },
    { title: 'Table', group: 'Basic blocks', keywords: ['grid'] }
  ]
  assert.equal(findItems(menu, 'tab')[0].title, 'Table')
  assert.equal(findItems(menu, 'table')[0].title, 'Table')
  assert.equal(findItems(menu, 'toc')[0].title, 'Table of contents')
  assert.equal(findItems(menu, 'table of')[0].title, 'Table of contents')
})

test('an old name still finds its item, its words across the name and keywords: embed a note is Sync a note here', () => {
  const menu = [
    { title: 'Callout', group: 'Basic blocks', keywords: ['note', 'aside'] },
    { title: 'Sync a note here', group: 'Links', keywords: ['embed', 'transclude'] }
  ]
  assert.equal(findItems(menu, 'embed a note')[0]?.title, 'Sync a note here')
})
