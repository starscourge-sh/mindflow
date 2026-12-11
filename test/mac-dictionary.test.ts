// Run with: node --test test/mac-dictionary.test.ts
// Lines as the Mac's Dictionary gives them, read into what the box shows.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readMac, readThesaurus } from '../src/main/mac-dictionary.ts'

test('a plain entry: sound, part of speech, first sense and its example', () => {
  const read = readMac('serendipity | ˌsɛr(ə)nˈdɪpɪti | noun [mass noun] the occurrence and development of events by chance in a happy or beneficial way: a fortunate stroke of serendipity | [count noun] : a series of small serendipities. ORIGIN 1754: coined by Horace Walpole.')
  assert.deepEqual(read, { word: 'serendipity', phonetic: 'ˌsɛr(ə)nˈdɪpɪti', part: 'noun', definition: 'The occurrence and development of events by chance in a happy or beneficial way.', example: 'a fortunate stroke of serendipity', also: '' })
})

test('two pronunciations keep the first; a sub-sense is left out', () => {
  const read = readMac('ephemera | ɪˈfɛm(ə)rə, ɛˈfɛm(ə)rə | plural noun things that exist or are used or enjoyed for only a short time: there were papers, letters, old boxes, all sorts of ephemera. • collectable items that were originally expected to have only short-term usefulness or popularity: Mickey Mouse ephemera. ORIGIN late 16th century')
  assert.equal(read?.phonetic, 'ɪˈfɛm(ə)rə')
  assert.equal(read?.part, 'plural noun')
  assert.equal(read?.definition, 'Things that exist or are used or enjoyed for only a short time.')
  assert.equal(read?.example, 'there were papers, letters, old boxes, all sorts of ephemera')
})

test('numbered senses: the first, and the second as "also"', () => {
  const read = readMac('running | ˈrʌnɪŋ | noun [mass noun] 1 the action or movement of a runner: his running tore United to shreds. • the sport of racing on foot: marathon running. 2 the action of managing or operating something: the day-to-day running of the office. adjective [attributive] 1 (of water) flowing naturally')
  assert.equal(read?.definition, 'The action or movement of a runner.')
  assert.equal(read?.example, 'his running tore United to shreds')
  assert.equal(read?.also, 'The action of managing or operating something.')
})

test('a plural finds its word; a long sense is cut at its first sentence', () => {
  const read = readMac('cat 1 | kat | noun 1 a small domesticated carnivorous mammal with soft fur, a short snout, and retractable claws. It is widely kept as a pet or for catching mice. • a wild animal of the cat family.')
  assert.equal(read?.word, 'cat')
  assert.equal(read?.definition, 'A small domesticated carnivorous mammal with soft fur, a short snout, and retractable claws.')
  assert.equal(read?.example, '')
})

test('a place and a person', () => {
  const london = readMac("London | ˈlʌndən | 1 the capital of the United Kingdom, situated in south-eastern England on the River Thames; population (Greater London) 7,619,800 (est. 2008). London was settled as a river port. 2 an industrial city in south-western Ontario")
  assert.equal(london?.part, '')
  assert.equal(london?.definition, 'The capital of the United Kingdom, situated in south-eastern England on the River Thames.')
  const bard = readMac("Shakespeare, William | ˈʃeɪkspɪə | (1564–1616), English playwright. Shakespeare's plays are written mostly in blank verse.")
  assert.equal(bard?.word, 'Shakespeare')
  assert.equal(bard?.definition, '(1564–1616), English playwright.')
})

test('a second part of speech ends the first sense', () => {
  const read = readMac('halcyon | ˈhalsiən | adjective denoting a period of time in the past that was idyllically happy and peaceful: the halcyon days of the mid 1980s, when profits were soaring. noun 1 a mythical bird said by ancient writers to breed in a nest floating at sea')
  assert.equal(read?.part, 'adjective')
  assert.equal(read?.example, 'the halcyon days of the mid 1980s, when profits were soaring')
})

test('another spelling in brackets is passed over', () => {
  const read = readMac("uber- | ˈuːbə | (über- | ˈyːbə |) combining form denoting an outstanding or supreme example of a particular kind of person or thing: an audience composed largely of ubergeeks | he was an uber-fan. • to a great or extreme degree")
  assert.equal(read?.part, 'combining form')
  assert.equal(read?.definition, 'Denoting an outstanding or supreme example of a particular kind of person or thing.')
  assert.equal(read?.example, 'an audience composed largely of ubergeeks')
})

test('nothing found reads as nothing', () => {
  assert.equal(readMac(''), null)
})

test("a verb's forms before its first sense are left out, not shown as the meaning", () => {
  const run = readMac('run | rʌn | verb (runs) (, running) (past; ran | ran |) (past participle; run) 1 [no object] move at a speed faster than a walk, never having both or all the feet on the ground at the same time: the dog ran across the road | she ran the last few yards. • run as a sport or for exercise: I run every morning. 2 pass or cause to pass quickly in a particular direction: the rumour ran through the pack.')
  assert.equal(run?.definition, 'Move at a speed faster than a walk, never having both or all the feet on the ground at the same time.')
  assert.equal(run?.example, 'the dog ran across the road')
  assert.equal(run?.also, 'Pass or cause to pass quickly in a particular direction.')
  const take = readMac("take | teɪk | verb (past took | tʊk |) (past participle; taken | ˈteɪk(ə)n |) [with object] 1 lay hold of (something) with one's hands; reach for and hold: Mrs Morgan took another biscuit.")
  assert.equal(take?.definition, "Lay hold of (something) with one's hands; reach for and hold.")
  const put = readMac('put | pʊt | verb (puts, putting; past and past participle put) [with object and adverbial] 1 move to or place in a particular position: I put my hand out towards her.')
  assert.equal(put?.definition, 'Move to or place in a particular position.')
  const well = readMac('well 1 | wɛl | adverb (better, best) 1 in a good or satisfactory way: the whole team played well.')
  assert.equal(well?.definition, 'In a good or satisfactory way.')
})

test('the Thesaurus: the first sense\'s words, nearest first, with no labelled rarities, antonyms or phrases', () => {
  const line = 'ephemeral adjective fashions are ephemeral. transitory, transient, fleeting, passing, short-lived, momentary, brief, short; fading, evanescent; literary fugacious. ANTONYMS long-lived, permanent. WORD LINKS ephemerist: collector of ephemera'
  assert.deepEqual(readThesaurus(line, 'ephemeral'), ['transitory', 'transient', 'fleeting', 'passing', 'short-lived', 'momentary'])
  assert.deepEqual(readThesaurus(line, 'ephemeral', 3), ['transitory', 'transient', 'fleeting'])
  // Two senses: only the first one's words; a labelled word and a long phrase are passed over.
  assert.deepEqual(readThesaurus('run verb 1 she ran across the road. sprint, go like lightning, race, literary scud. 2 the stream runs by. flow, pour', 'run'), ['sprint', 'race'])
  assert.deepEqual(readThesaurus('', 'run'), [])
  assert.deepEqual(readThesaurus(null, 'run'), [])
})

test('a grammar note inside a sense is left out of the meaning', () => {
  const read = readMac('lead 1 | liːd | verb (past and past participle led) [with object] 1 cause (a person or animal) to go with one: she led him into the house. 2 (usually lead to) [no object, with adverbial of direction] be a route or means of access to a particular place: the door led to a long hall.')
  assert.equal(read?.also, '(usually lead to) be a route or means of access to a particular place.')
})
