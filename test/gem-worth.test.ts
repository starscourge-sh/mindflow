// Run with: node --test test/gem-worth.test.ts
// A folder's "Could be gems" offers only lines worth copying into a commonplace book and still clear read cold months
// later. The owner, 26 Nov, called four sandbox picks "poor suggestions"; these are those lines and more from the sandbox.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bestInTurns, gemPieces, ownLines, TURN, whyNot } from '../src/main/gem-worth.ts'

const LOCKE = 'Locke kept one, and wrote a whole method for indexing it in 1685: a heading for each subject, a page for each heading, and an index of two letters at the front.'
const NAMED = 'A commonplace book is a notebook of the lines you want to keep, each copied under its subject.'

test('the owner\'s four picks: a note about the note, a line about the app and "Locke kept one" go; the idea stays', () => {
  assert.deepEqual(gemPieces('Brought in from my old Obsidian vault, with the rest of this folder. A little script from the year I tried to count everything.'), [])
  assert.deepEqual(gemPieces('The code block says which file it is in its header, and numbers its lines.'), [])
  assert.deepEqual(gemPieces(LOCKE), [], 'one what? The line leans on a sentence it does not carry')
  const idea = 'The idea is old and simple. You copy out what is worth keeping, under a heading, and you add your own line beside it. Then you read it back.'
  assert.deepEqual(gemPieces(idea), [idea])
})

test('Locke\'s line comes with the sentence that names the commonplace book, as one gem, whole or out of a longer paragraph', () => {
  assert.deepEqual(gemPieces(`${NAMED} ${LOCKE}`), [`${NAMED} ${LOCKE}`])
  assert.deepEqual(gemPieces(`${NAMED} ${LOCKE} I brought it in from my old vault.`), [`${NAMED} ${LOCKE}`])
})

test('more of the sandbox: someone\'s words and a thought said well are kept; notes about the note, todos and leaning lines are not', () => {
  for (const good of [
    '“We are what we repeatedly do. Excellence, then, is not an act, but a habit.” - Will Durant',
    'Cypher eats a steak he knows is not real and says ignorance is bliss. He is the villain, but he says out loud what most of us do quietly: we pick the comfortable story and stop checking.',
    'Memory is a reconstruction, not a recording of what happened.',
    'Put what you know beside what you do not, and the hard thing starts to open.'
  ]) assert.equal(whyNot(good), null, good)
  for (const [bad, why] of [
    ['Rosetta Stone was the note. This is the longer version, because the story is better than the stone.', 'about the note, not an idea'],
    ['He is the villain, but he says out loud what most of us do quietly: we pick the comfortable story and stop checking.', 'points back to something not said'],
    ['Check the library hours before Friday, and bring the card.', 'a thing to do'],
    ['Notes for chapter two', 'too short'],
    ['Things I want to remember from the lecture on memory and sleep:', 'not a whole sentence']
  ]) assert.equal(whyNot(bad), why, bad)
})

test('a note that teaches the app (its first lines, then "Try it:") offers only what comes after, never the lesson', () => {
  const lesson = 'A page is your own writing, made from things you kept. It links to them, and they link back.'
  const myth = 'Mnemosyne was the Greek goddess of memory, and the mother of the nine Muses. The order matters: memory first, then every art.'
  const kept = ownLines([lesson, 'Try it: press ⌘K and type study to find the task this page made, then tick it off.', myth])
  assert.deepEqual(kept, [myth])
  assert.deepEqual(kept.flatMap(gemPieces), [myth])
  assert.deepEqual(ownLines([myth]), [myth], 'a note with no lesson keeps every line')
})

test('a folder of 400 lines whose one good line is the 390th offers it in the end, and no line is read twice (22 Dec: only the first 60 were read)', async () => {
  const lines = Array.from({ length: 400 }, (_, n) => `Line ${n + 1} of the folder`)
  const rated = new Map<string, number>()
  const asked: string[] = []
  const rate = async (turn: string[]): Promise<number[]> => (asked.push(...turn), turn.map((line) => (line === lines[389] ? 5 : 1)))
  assert.deepEqual(await bestInTurns(lines, rated, rate, 3), [], 'the first look stops before the Mac has worked for long')
  assert.ok(asked.length < 400 && asked.length > TURN)
  assert.deepEqual(await bestInTurns(lines, rated, rate, 3), [lines[389]], 'the next goes on from there')
  assert.equal(asked.length, 400)
  await bestInTurns(lines, rated, rate, 3)
  assert.equal(asked.length, 400)
  assert.equal(await bestInTurns(['One more'], new Map(), async () => null, 3), null, 'no answer from the Mac is said as none')
})
