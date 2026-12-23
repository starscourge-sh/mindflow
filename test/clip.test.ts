// Run with: node --test test/clip.test.ts
// Words cut short never split an emoji or leave a lone half of one.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import { clip, clipMiddle, cut, fittedTitle, quoted, unquoted } from '../src/main/clip.ts'

const lone = (text: string): boolean => /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(text)

test('a cut keeps every emoji whole', () => {
  const words = '🎓📚✍️🎉👩🏽‍🎓🎓📚✍️🎉👩🏽‍🎓 thesis'
  for (let n = 1; n < 14; n++) {
    assert.ok(!lone(cut(words, n)), `cut ${n}`)
    assert.ok(!lone(clip(words, n)), `clip ${n}`)
    assert.ok(!lone(clipMiddle(words, n)), `middle ${n}`)
  }
  assert.equal(cut('👩🏽‍🎓👩🏽‍🎓', 1), '👩🏽‍🎓')
  assert.equal(clip('What did the creature learn from 📖 Milton', 34), 'What did the creature learn from…')
  assert.equal(clip('short', 40), 'short')
})

test('look-alike names cut in the middle stay apart', () => {
  const a = clipMiddle('Email the department about the extension, fragment 7', 30)
  const b = clipMiddle('Email the department about the extension, fragment 8', 30)
  assert.notEqual(a, b)
  // Its last words whole: “…he extension” and “ragment 7” said half a word each.
  assert.equal(a, 'Email the … fragment 7')
})

test('a quote is never quoted twice', () => {
  assert.equal(quoted('“To be or not to be”'), '“To be or not to be”')
  assert.equal(quoted('"Plain marks"'), '“Plain marks”')
})

test('words are cut at a word, quoted or not, and inside one only when it is nearly all there is', () => {
  const line = '“You either get what you want, or you just get old”'
  assert.equal(quoted(line, 44), '“You either get what you want, or you just…”')
  // “I ough…” stood in the Feed (22 Dec): every cut but a title's stopped wherever the count ran out.
  assert.equal(clip('Remember that I am thy creature; I ought to be thy Adam', 40), 'Remember that I am thy creature; I…')
  assert.equal(clip('Read the whole Odyssey', 14), 'Read the…')
  assert.equal(clip('Good tired, the best kind. A bench in the sun.', 28), 'Good tired, the best kind…')
  assert.equal(clip('Donaudampfschifffahrtsgesellschaft', 12), 'Donaudampfs…')
  assert.equal(fittedTitle('One line\nand another'), 'One line')
  assert.equal(unquoted(line), 'You either get what you want, or you just get old')
  assert.equal(unquoted('Plain words'), 'Plain words')
})

// Seventeen places still cut a name by counting code units and adding "…", after the shared cut was made: an emoji on
// the cut showed "�" in a menu, a digest or a citation (22 Dec). Eleven more cut at a word's end by hand, each leaving
// other marks before the "…" ("kind.…"), and still broke a letter in words written without spaces (23 Dec). Only a cut
// that counts whole words (a `split` or a list of them, joined again) may be made by hand.
test('every name shown short is cut by the one shared cut', () => {
  const byHand = globSync('src/**/*.{ts,tsx}').filter((file) => !file.endsWith('src/main/clip.ts'))
    .flatMap((file) => readFileSync(file, 'utf8').split('\n').flatMap((line, n) => (/\.slice\(0, [^`]*\}…/.test(line) && !/\.join\(' '\)|\.join\(" "\)|console\./.test(line) ? [`${file}:${n + 1}`] : [])))
  assert.deepEqual(byHand, [])
})

// "Garden of Loo…" at the sidebar's foot (19 Dec), then "Garden of…" cut a second time by its box (23 Dec): the browser
// says a face's shorthand is empty once its figures are set to one width, and the pen measured with its own 10px letters.
test('words are measured, and copied, in their own face, never by the shorthand that can come back empty', () => {
  const byShorthand = globSync('src/renderer/src/**/*.{ts,tsx}').filter((file) => !file.endsWith('lib/face-of.ts'))
    .flatMap((file) => readFileSync(file, 'utf8').split('\n').flatMap((line, n) => (/getComputedStyle\(.*\)\.font\b|\bstyle\.font\b(?! =)/.test(line) ? [`${file}:${n + 1}`] : [])))
  assert.deepEqual(byShorthand, [])
})
