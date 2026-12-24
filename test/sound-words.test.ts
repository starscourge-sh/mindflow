import { test } from 'node:test'
import assert from 'node:assert/strict'
import { namesIn, renamedIn, soundFile, soundName, unnamedSound, wordedIn, wordless } from '../src/main/sound-words.ts'

const SRC = `haligtree://assets/${'a'.repeat(64)}.m4a`
const say = (text: string): object => ({ type: 'paragraph', content: [{ type: 'text', text }] })
const sound = (attrs: object = {}): { type: string; attrs: Record<string, unknown> } => ({ type: 'attachment', attrs: { src: SRC, name: 'Voice note 24 Dec 15.28.m4a', ...attrs } })

test('only a recording still under the name it was made with may be named by the app, however the Mac writes a day', () => {
  for (const name of ['', 'Voice note 24 Dec 15.28.m4a', 'Voice note Dec 24 3.28 PM.weba', 'Voice note 24. Dez. 15.28.m4a', 'Voice note 24 de dez. 15.28.m4a', 'Voice note 24 de dez. 15.28.m4a', 'Voice note 12月24日 15.28.m4a']) assert.ok(unnamedSound(name), name)
  for (const name of ['Voice note for Sam.m4a', 'Voice note 2.m4a', 'Ideas for the seminar.m4a', 'Reading Ozymandias aloud.wav', '2026.mp3']) assert.ok(!unnamedSound(name), name)
  assert.equal(soundName('Voice note 24 Dec 15.28.m4a'), 'Voice note, 24 Dec')
  assert.equal(soundName('Voice note for Sam.m4a'), 'Voice note for Sam')
  assert.equal(soundName(''), 'Voice note')
})

test('a new name keeps the file’s ending, so a copy saved out opens; an emptied one changes nothing', () => {
  assert.equal(soundFile('  Pricing   thoughts ', 'Voice note 24 Dec 15.28.m4a', SRC), 'Pricing thoughts.m4a')
  assert.equal(soundFile('Pricing thoughts', '', SRC), 'Pricing thoughts.m4a')
  assert.equal(soundFile('Pricing thoughts.m4a', 'Old.m4a', SRC), 'Pricing thoughts.m4a')
  assert.equal(soundFile('  ', 'Old.m4a', SRC), 'Old.m4a')
})

test('one recording in two places of a note, and in an import kept as Markdown, takes the name in all of them', () => {
  const doc = { type: 'doc', content: [sound(), { type: 'blockquote', content: [sound()] }, say('mine')] }
  const next = renamedIn(doc, SRC, 'Bus idea.m4a')
  assert.deepEqual(namesIn(next, SRC), ['Bus idea.m4a', 'Bus idea.m4a'])
  assert.equal(renamedIn(next, SRC, 'Bus idea.m4a'), null)
  assert.equal(renamedIn(`Hear [old](${SRC}) and [a site](https://a.b)`, SRC, 'Bus [idea].m4a'), `Hear [Bus idea.m4a](${SRC}) and [a site](https://a.b)`)
})

test('words that come after the note was closed land under the recording that asked, and never write over what was typed there', () => {
  const spoken = [{ at: 0, text: 'Pick up eggs.' }, { at: 9, text: 'Call Mum.' }]
  const asked = { type: 'doc', content: [say('before'), sound({ transcribe: true }), say('typed since')] }
  const next = wordedIn(asked, SRC, spoken) as { content: { type: string; attrs?: Record<string, unknown> }[] }
  assert.deepEqual(next.content.map((one) => (one.type === 'attachment' ? '(sound)' : (one as unknown as { content: { text: string }[] }).content[0].text)), ['before', '(sound)', 'Pick up eggs.', 'Call Mum.', 'typed since'])
  assert.equal(next.content[1].attrs?.transcribe, false)
  // Again, for one that has its words and did not ask: nothing.
  assert.equal(wordedIn(next, SRC, spoken, true), null)
  assert.ok(!wordless(next.content as never, 1))
  // No words to come: only the asking goes.
  assert.deepEqual((wordedIn(asked, SRC, null) as typeof next).content.length, 3)
  // A spoken entry's quiet recording is its words already.
  assert.equal(wordedIn({ type: 'doc', content: [sound({ quiet: true })] }, SRC, spoken, true), null)
})
