// Run with: node --test test/landing.test.ts
// A note filed in a folder while its page, the folder's page and the sidebar all show where it is. Each reads again in
// its own time, and none may put the note back where it was in between.
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { answerOf, keepAnswer, landedBetween, landing, letGo, liveNow, numbered, numberOf, showing, withLanded, type Shows } from '../src/renderer/src/lib/landing.ts'

const WHERE = 'where'
type Where = Record<string, string>
const file = (id: string, folder: string): [string, (was: Where) => Where] => [WHERE, (was) => ({ ...was, [id]: folder })]

/** One view of the list, as `useLive` has it: the answer it stands on, and what it draws. */
function view(first: Where): { draws: () => Where; hears: (asked: Promise<Where>) => Promise<void>; closes: () => void } {
  let [value, sent] = [first, 0]
  const shows: Shows = { sent, tell: () => undefined }
  const off = showing(WHERE, shows)
  const hears = async (asked: Promise<Where>): Promise<void> => {
    ;[value, sent] = [await asked, numberOf(asked)]
    keepAnswer(WHERE, '[]', { value, json: JSON.stringify(value), sent })
    shows.sent = sent
    letGo()
  }
  return { draws: () => withLanded(WHERE, value, sent), hears, closes: off }
}

test('a note filed stays filed on every page that shows it, whichever reads again first', async () => {
  let book: Where = { ring: 'Writing' }
  const ask = (): Promise<Where> => numbered(() => Promise.resolve(book))
  const [page, sidebar] = [view({}), view({})]
  await Promise.all([page.hears(ask()), sidebar.hears(ask())])

  // Asked for before the drop, and late to come back: the old folder is in it.
  const late = ask()
  let written: (() => void) | undefined
  const filed = landing([file('ring', 'Films')], () => new Promise<boolean>((go) => (written = () => ((book = { ring: 'Films' }), go(true)))))
  assert.deepEqual([page.draws().ring, sidebar.draws().ring], ['Films', 'Films'], 'both show it at once, before the book has it')

  await sidebar.hears(late)
  written!()
  await filed
  assert.equal(sidebar.draws().ring, 'Films', 'a late answer from before the drop does not take it back')
  const [first, second] = [ask(), ask()]
  await sidebar.hears(first)
  assert.equal(page.draws().ring, 'Films', 'the page still stands on its old answer, and does not go back to Writing')
  await page.hears(second)
  assert.deepEqual([page.draws().ring, sidebar.draws().ring], ['Films', 'Films'])

  // Let go of by now: what the book says is what they show.
  book = { ring: 'History' }
  await page.hears(ask())
  assert.equal(page.draws().ring, 'History')

  // Filed again and again at once, then taken back: the last word counts, and a refusal puts it back.
  const refused = landing([file('ring', 'Trips')], () => Promise.resolve(false), (yes) => yes)
  assert.equal(page.draws().ring, 'Trips')
  await refused
  assert.equal(page.draws().ring, 'History')
  await assert.rejects(landing([file('ring', 'Trips')], () => Promise.reject(new Error('The disk is full'))))
  assert.equal(page.draws().ring, 'History')

  // A move made while nothing else changed: the same words again are still a newer answer.
  const before = numberOf(ask())
  await landing([file('ring', 'History')], () => Promise.resolve(true))
  assert.ok(landedBetween(WHERE, before, before + 1000))

  // Every page shut: opened again, it starts with the move in it.
  page.closes()
  sidebar.closes()
  await landing([file('ring', 'Films')], () => Promise.resolve(true))
  assert.deepEqual([(answerOf(WHERE, '[]')!.value as Where).ring, liveNow<Where>(WHERE)!.ring], ['Films', 'Films'])
})
