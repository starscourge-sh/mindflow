// Run with: node --test test/worth.test.ts
// The owner, 27 Nov: "i have on multiple occasions complained about how weak and sometimes down right pointless your
// gems are". Every suggestion the app makes from a person's notes passes one check first (src/main/worth.ts). These are
// the owner's own picks from their book, before the check: what they complained of goes, what a reader would keep stays.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { notWorth } from '../src/main/worth.ts'
import { checkConnect, checkStretch } from '../src/main/insight-checks.ts'
import { whyNot } from '../src/main/gem-worth.ts'

test('a reader opening the Feed: the transcript, the bug, the bare link and the to-do no longer come back; their thoughts and quotes do', () => {
  const lyrics = '[0:18] Speaker 1: If love is on earth as it is in heaven\n[0:27] Speaker 1: Baby, we already have...\n[0:35] Speaker 2: Close your eyes'
  assert.equal(notWorth(lyrics, { title: 'Meeting, 6 Nov at 10:03' }), 'a transcript')
  assert.equal(notWorth('pdf export looks like dogshit'), 'a bug note')
  assert.equal(notWorth('davrous.com/2013/06/13/tutorial-series-learning-how-to-write-a-3d-soft-engine', { title: 'C# / TypeScript / JavaScript' }), 'only a link')
  assert.equal(notWorth('', { title: 'reach out honestly on reddit to people who may be willing to try out halig tree' }), 'about the app')
  assert.equal(notWorth('Botswana · Namibia · Cape Town · Bulawayo · Kenya · Madagascar · Serbia', { title: 'Places to live or visit' }), 'a list of names')
  assert.equal(notWorth('i want you to cover everything a junior and an expert would need to know', { title: 'create a skill on uploading categories' }), 'a thing to do')
  for (const [text, ask] of [
    ['Fear the man who sharpens his axe, for when he cuts the tree it will be swift and glorious.', {}],
    ['“Success is failure over a long time horizon”', { kind: 'quote' }],
    // The app was once called Vigil: a note about a real one never came back.
    ['We stood outside the church for the vigil until the candles burned down, and nobody wanted to be first to leave.', {}],
    ['Heliocentrism challenged both the natural philosophy of Aristotle and the traditional ideas of the Catholic Church.', { title: 'Heliocentrism' }],
    ['It must be hard for him to raise two parents. This kid drives his parents to work before going to school.', {}]
  ] as const) assert.equal(notWorth(text, ask), null, text)
})

test('Hal AI\'s turns: a Stretch of a bug, and a Connect on a plain word, are never shown', () => {
  const note = 'pdf export looks like dogshit'
  assert.equal(checkStretch(note, 'What would a plain export need to carry every word you meant to keep?', note), null, 'a bug is no view, whatever the question')
  const both = 'create something new and keep it alive'
  assert.equal(checkConnect('create', 'Both talk about creating something new and managing how it stays alive', [both, both]), null)
  const view = 'Memory is a reconstruction, not a recording of what happened.'
  assert.ok(checkStretch(view, 'If memory is rebuilt each time, which of your memories has changed the most?', view), 'a real view, really stretched, stays')
})

test('Could be gems: a transcript\'s line, a link and a line about the app are no gems', () => {
  assert.equal(whyNot('[0:18] Speaker 1: If love is on earth as it is in heaven, then we already have it.'), 'a transcript')
  assert.equal(whyNot('The whole tutorial series lives at https://davrous.com/2013/06/13/tutorial-series-learning and more.'), 'a link')
  assert.equal(whyNot('Haligtree should open the last page I was reading when it starts in the morning.'), 'about the app')
})
