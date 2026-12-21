// Run with: node --test test/carry-rule.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { carryAnswer, type CarryPlace, type CarryThing } from '../src/renderer/src/lib/carry-rule.ts'

// Every kind of thing a person can pick up, from any page, against every place that lights. One row a thing, one column a
// place: the words the card says there, or a dash where the place stays dark, says nothing, and letting go puts it back.
const THINGS: Record<string, CarryThing> = {
  'a note in the Inbox': { kind: 'note', inbox: true, folder: null, gem: false },
  'a note at Writing’s top': { kind: 'note', inbox: false, folder: null, gem: false },
  'a gem in the folder Money': { kind: 'note', inbox: false, folder: 'money', gem: true },
  'a question': { kind: 'question' },
  'a task in no project': { kind: 'task', project: null },
  'a task in the project House': { kind: 'task', project: 'house' },
  'a goal': { kind: 'goal' },
  'a study card': { kind: 'card' },
  'a deck': { kind: 'deck' },
  'a picture in the note Rent': { kind: 'file', notes: ['rent'] },
  'a picture in no note': { kind: 'file', notes: [] },
  'the tag #budget': { kind: 'tag', name: 'budget' },
  'a person’s page': { kind: 'page' }
}
const PLACES: CarryPlace[] = [
  { at: 'writing' }, { at: 'folder', id: 'money', name: 'Money' }, { at: 'folder', id: 'trips', name: 'Trips' },
  { at: 'tasks' }, { at: 'project', id: 'house', name: 'House' }, { at: 'group', id: 'g1', name: 'Best lines' }, { at: 'note', id: 'rent', name: 'Rent' },
  { at: 'favorites' }, { at: 'queue' }, { at: 'bin' }, { at: 'tags' }, { at: 'tabs' }
]
const NO = '-'
const [FAV, QUEUE, RENT] = ['Add to Favorites', 'Add to queue', 'Put in “Rent”']
const [MONEY, TRIPS, HOUSE] = ['Move into “Money”', 'Move into “Trips”', 'Move to “House”']
//                             Writing                       Money    Trips    Tasks                      House  a group                 Rent  Favorites Queue  Bin    Tags tabs
const SAID: Record<string, string[]> = {
  'a note in the Inbox':        ['Move to Writing',            MONEY, TRIPS, NO,                        NO,    NO,                     NO,   NO,  QUEUE, 'bin', NO, 'open'],
  'a note at Writing’s top':    [NO,                           MONEY, TRIPS, NO,                        NO,    NO,                     NO,   FAV, QUEUE, 'bin', NO, 'open'],
  'a gem in the folder Money':  ['Move to the top of Writing', NO,    TRIPS, NO,                        NO,    'Move to “Best lines”', NO,   FAV, QUEUE, 'bin', NO, 'open'],
  'a question':                 [NO,                           NO,    NO,    NO,                        NO,    NO,                     NO,   FAV, QUEUE, 'bin', NO, 'open'],
  'a task in no project':       [NO,                           NO,    NO,    NO,                        HOUSE, NO,                     NO,   NO,  NO,    'bin', NO, 'open'],
  'a task in the project House': [NO,                          NO,    NO,    'Take out of its project', NO,    NO,                     NO,   NO,  NO,    'bin', NO, 'open'],
  'a goal':                     [NO,                           NO,    NO,    NO,                        NO,    NO,                     NO,   NO,  NO,    'bin', NO, 'open'],
  'a study card':               [NO,                           NO,    NO,    NO,                        NO,    NO,                     NO,   NO,  NO,    'bin', NO, 'open'],
  'a deck':                     [NO,                           NO,    NO,    NO,                        NO,    NO,                     NO,   NO,  NO,    'bin', NO, 'open'],
  'a picture in the note Rent': [NO,                           NO,    NO,    NO,                        NO,    NO,                     NO,   NO,  NO,    NO,    NO, 'open'],
  'a picture in no note':       [NO,                           NO,    NO,    NO,                        NO,    NO,                     RENT, NO,  NO,    NO,    NO, 'open'],
  'the tag #budget':            [NO, 'Gather #budget into “Money”', 'Gather #budget into “Trips”', NO,  NO,    NO,                     NO,   NO,  NO,    NO,    NO, 'open'],
  'a person’s page':            [NO,                           NO,    NO,    NO,                        NO,    NO,                     NO,   NO,  NO,    NO,    NO, 'open']
}

test('a thing carried from any page: each place says what letting go does, or stays dark', () => {
  assert.deepEqual(Object.keys(SAID), Object.keys(THINGS))
  for (const [name, thing] of Object.entries(THINGS)) {
    const said = PLACES.map((place) => {
      const answer = carryAnswer(thing, place)
      return answer ? answer.words ?? answer.does : NO
    })
    assert.deepEqual(said, SAID[name], name)
  }
})
