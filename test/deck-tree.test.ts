// Run with: node --test test/deck-tree.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { decksList } from '../src/main/deck-tree.ts'

// A medical student's AnKing deck as it comes in: every card in the deepest decks (Deck::Step::Subject::Topic), the
// decks above holding none of their own. The Decks page must show the whole tree, each level counting what is under it.
test('a deck kept only in its leaves comes back as a tree: every level a row, its counts the sum of what is under it', () => {
  const db = new DatabaseSync(':memory:')
  db.exec(`create table nuggets (id text, deck text, tier text, prompt text, state text, due_at text, suspended integer not null default 0,
    held integer not null default 0, created_at text, binned_at text, archived_at text)`)
  const add = db.prepare('insert into nuggets (id, deck, tier, prompt, state, due_at, suspended, held, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)')
  const past = '2026-01-01T00:00:00.000Z'
  const later = '2027-06-01T00:00:00.000Z'
  let n = 0
  const card = (deck: string, kind: 'new' | 'due' | 'later' | 'paused' | 'held'): void => {
    const state = kind === 'new' || kind === 'held' ? null : '{"state":2}'
    add.run(`c${++n}`, deck, 'deck', `Question ${n}`, state, state ? (kind === 'later' ? later : past) : null, kind === 'paused' ? 1 : 0, kind === 'held' ? 1 : 0, `2026-01-01T00:00:${String(n).padStart(2, '0')}.000Z`)
  }
  card('AnKing::Step1::Cardio::Pharm', 'due')
  card('AnKing::Step1::Cardio::Pharm', 'new')
  card('AnKing::Step1::Cardio::Anatomy', 'later')
  card('AnKing::Step1::Cardio::Anatomy', 'paused')
  card('AnKing::Step1::Renal::Physio', 'held')
  card('AnKing::Step2::Renal::Physio', 'due')
  // In the Bin: counted nowhere.
  card('AnKing::Step2::Renal::Physio', 'due')
  db.exec(`update nuggets set binned_at = '${past}' where id = 'c7'`)

  // A question longer than the shelf's line for it.
  db.exec(`update nuggets set prompt = 'Which drug slows the heart by blocking calcium channels, and in whom must it never be given with a beta blocker?' where id != 'c7'`)

  const [shelf, ...others] = decksList(db, '2026-12-18T00:00:00.000Z')
  assert.equal(others.length, 0)
  assert.deepEqual({ name: shelf.name, cards: shelf.cards, due: shelf.due, fresh: shelf.fresh, held: shelf.held }, { name: 'AnKing', cards: 6, due: 2, fresh: 1, held: 1 })
  // The shelf's line from a card says it was cut short, never stopping mid-word as if it ended there.
  assert.equal(shelf.sample, 'Which drug slows the heart by blocking calcium channels, and in whom must it ne…')
  const row = (deck: string): unknown => {
    const one = shelf.topics.find((topic) => topic.deck === deck)
    return one && { label: one.label, cards: one.cards, due: one.due, fresh: one.fresh, held: one.held }
  }
  // The levels above the leaves, which hold no cards themselves, are rows too, named by their own last part.
  assert.deepEqual(row('AnKing::Step1'), { label: 'Step1', cards: 5, due: 1, fresh: 1, held: 1 })
  assert.deepEqual(row('AnKing::Step1::Cardio'), { label: 'Cardio', cards: 4, due: 1, fresh: 1, held: 0 })
  assert.deepEqual(row('AnKing::Step1::Cardio::Pharm'), { label: 'Pharm', cards: 2, due: 1, fresh: 1, held: 0 })
  assert.deepEqual(row('AnKing::Step1::Cardio::Anatomy'), { label: 'Anatomy', cards: 2, due: 0, fresh: 0, held: 0 })
  assert.deepEqual(row('AnKing::Step2::Renal'), { label: 'Renal', cards: 1, due: 1, fresh: 0, held: 0 })
  // Two decks of one name under different parents stay apart.
  assert.deepEqual(row('AnKing::Step1::Renal::Physio'), { label: 'Physio', cards: 1, due: 0, fresh: 0, held: 1 })
  assert.equal(shelf.topics.length, 9)
  // Sorted by name, as the Decks page sorts them, every level comes straight before the decks inside it.
  const sorted = [...shelf.topics].sort((a, b) => a.deck.localeCompare(b.deck)).map((topic) => topic.deck)
  for (const [at, deck] of sorted.entries()) {
    const parent = deck.split('::').slice(0, -1).join('::')
    if (parent !== 'AnKing') assert.ok(sorted.slice(0, at).includes(parent), `${parent} comes before ${deck}`)
  }
})
