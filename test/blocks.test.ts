// Run with: node --test test/blocks.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blockIn, linesIn, marginMark, nameLineIn, placeMargins, pullMargins, withBlockMarks, withMarginNotes, wordsOf } from '../src/main/blocks.ts'

const line = (text: string, attrs?: Record<string, unknown>) => ({ type: 'paragraph', ...(attrs ? { attrs } : {}), content: text ? [{ type: 'text', text }] : [] })
const doc = (...content: unknown[]) => ({ type: 'doc', content })

test('a note with no named lines reads as it always did: every line offered, none named', () => {
  const body = doc({ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Title' }] }, line('First'), line(''), { type: 'bulletList', content: [{ type: 'listItem', content: [line('Nested')] }] })
  assert.deepEqual(linesIn(body), [
    { index: 0, text: 'Title', id: null, heading: true },
    { index: 1, text: 'First', id: null, heading: false },
    { index: 3, text: 'Nested', id: null, heading: false }
  ])
})

test('naming a line copies the body, names only that line, and keeps a name it already had', () => {
  const body = doc(line('One'), line('Two'), line('Three'))
  const named = nameLineIn(body, 1, 'Two')!
  assert.match(named.id, /^[a-z0-9]{6}$/)
  assert.equal((body.content[1] as { attrs?: unknown }).attrs, undefined)
  assert.equal(blockIn(named.body, named.id)?.content?.[0]?.text, 'Two')
  const again = nameLineIn(named.body, 1, 'Two')!
  assert.equal(again.id, named.id)
  assert.equal(again.body, named.body)
})

test('a line that moved is still found by its words', () => {
  const body = doc(line('New first line'), line('One'), line('Two'))
  const named = nameLineIn(body, 1, 'Two')!
  assert.equal(blockIn(named.body, named.id)?.content?.[0]?.text, 'Two')
  assert.equal(nameLineIn(body, 9, 'Not here'), null)
})

test('Markdown marks a named line with its ^id, as Obsidian does', () => {
  const marked = withBlockMarks(doc(line('Kept', { blockId: 'abc123' }), line('Plain')))
  assert.equal(wordsOf(marked.content![0]), 'Kept ^abc123')
  assert.equal(wordsOf(marked.content![1]), 'Plain')
})

test('a link reads as its words inside a line', () => {
  assert.equal(wordsOf(line('') && { type: 'paragraph', content: [{ type: 'text', text: 'See ' }, { type: 'noteLink', attrs: { label: 'Note' } }] }), 'See Note')
})

test('a gem kept as plain words can have a line named: it becomes the editor\'s document', () => {
  const named = nameLineIn('A gem line worth keeping\n\nA second thought', 1, 'A second')!
  assert.equal((named.body as { type: string }).type, 'doc')
  assert.equal(blockIn(named.body, named.id)?.content?.[0]?.text, 'A second thought')
  assert.equal(nameLineIn('**Marked** up words', 0, 'Marked'), null)
  assert.equal(linesIn('One\nTwo').length, 2)
})

// The person who writes beside their lines, then takes the book elsewhere: an export, a book kept as a folder, lines
// moved to another note. Every one dropped what was in the margin (16 Dec).
test('a margin note leaves in Markdown on the line it stands beside, and comes back as a margin note, not a footnote', () => {
  const text = (node: { content?: { text?: string }[] }) => (node.content ?? []).map((one) => one.text ?? '').join('')
  const body = doc(
    line('The quote itself', { margin: 'book, 2016\nfrom The Revenge of Analog', blockId: 'abc123' }),
    line('A plain line'),
    { type: 'bulletList', attrs: { margin: 'check [this] again' }, content: [{ type: 'listItem', content: [line('First item')] }, { type: 'listItem', content: [line('Second item')] }] }
  )
  // Out: after the line's words and before its `^id`, which must stay last for a link to find it.
  const out = withBlockMarks(withMarginNotes(body))
  assert.equal(text(out.content![0]), 'The quote itself^[book, 2016<br>from The Revenge of Analog]<!--margin--> ^abc123')
  assert.equal(text(out.content![1]), 'A plain line')
  assert.equal(text(out.content![2].content![0].content![0]), 'First item^[check \\[this\\] again]<!--margin-->')
  assert.equal(text(out.content![2].content![1].content![0]), 'Second item')
  // Back: the note's place is held while the Markdown is read, then it is on its block again, the words clean.
  const { rest, notes } = pullMargins(`The quote itself${marginMark('book, 2016\nfrom The Revenge of Analog')} ^abc123\n\n- First item${marginMark('check [this] again')}\n- Second item\n\nA footnote of my own^[stays a footnote]`)
  assert.deepEqual(notes, ['book, 2016\nfrom The Revenge of Analog', 'check [this] again'])
  assert.match(rest, /A footnote of my own\^\[stays a footnote\]$/)
  const held = (n: number) => `${n}`
  const read = doc(line(`The quote itself${held(0)} ^abc123`), { type: 'bulletList', content: [{ type: 'listItem', content: [line(`First item${held(1)}`)] }, { type: 'listItem', content: [line('Second item')] }] })
  const back = placeMargins(read, notes, (type) => type === 'paragraph' || type === 'bulletList')
  // Each note comes back tied to the word written just before its place (since 18 Dec notes are tied to words).
  const tied = (node: { content?: { text?: string; marks?: { type: string; attrs?: Record<string, unknown> }[] }[] }) =>
    (node.content ?? []).flatMap((one) => (one.marks ?? []).filter((m) => m.type === 'marginNote').map((m) => [one.text, m.attrs?.margin]))
  assert.deepEqual(tied(back.content![0]), [['itself', 'book, 2016\nfrom The Revenge of Analog']])
  assert.equal(text(back.content![0]), 'The quote itself ^abc123')
  assert.deepEqual(tied(back.content![1].content![0].content![0]), [['item', 'check [this] again']])
  // A note tied to words leaves after its words, the tie taken off, and comes back on them.
  const words = doc({ type: 'paragraph', content: [{ type: 'text', text: 'We should ' }, { type: 'text', text: 'follow', marks: [{ type: 'marginNote', attrs: { id: 'a1', margin: 'letter 84' } }] }, { type: 'text', text: ' the bees' }] })
  const written = withMarginNotes(words)
  assert.equal(text(written.content![0]), 'We should follow^[letter 84]<!--margin--> the bees')
  assert.ok(!JSON.stringify(written).includes('marginNote'))
})

test('a line said in words says its links, formulas and sources too, never a gap where they stood', () => {
  const said = (...content: unknown[]): string => wordsOf({ type: 'paragraph', content } as never)
  const text = (words: string) => ({ type: 'text', text: words })
  assert.equal(said(text('Eighty years after '), { type: 'noteLink', attrs: { id: 'capture:a', label: 'The Sistine ceiling' } }, text(', the whole ceiling')), 'Eighty years after The Sistine ceiling, the whole ceiling')
  assert.equal(said(text('the size of a thing falls as '), { type: 'inlineMath', attrs: { latex: '\\frac{1}{d}' } }, text(', its distance')), 'the size of a thing falls as 1/d, its distance')
  assert.equal(said({ type: 'inlineMath', attrs: { latex: 'r_s = \\frac{2GM}{c^2}, \\; e^{i\\pi} + 1 \\approx 0' } }), 'r_s = 2GM/(c^2), e^iπ + 1 ≈ 0')
  assert.equal(said(text('one'), { type: 'hardBreak' }, text('two')), 'one two')
})
