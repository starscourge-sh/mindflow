// Run with: node --test test/day-lines.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { docList, isList, readLines, sortOut, splitDump, tasksOf, tasksSaid, thingsToDo, worthSorting } from '../src/main/day-lines.ts'

test('reads list marks, ticks and indents', () => {
  const lines = readLines('- [ ] Call the bank\n  - [x] Find the form\n* Water plants\n\n1. Book the dentist\n[x] Pay rent')
  assert.deepEqual(lines, [
    { text: 'Call the bank', depth: 0, done: false },
    { text: 'Find the form', depth: 1, done: true },
    { text: 'Water plants', depth: 0, done: false },
    { text: 'Book the dentist', depth: 0, done: false },
    { text: 'Pay rent', depth: 0, done: true }
  ])
  assert.equal(isList('one thing'), false)
  assert.equal(isList('one\ntwo'), true)
})

test('a list copied from halfway in starts at the top', () => {
  assert.deepEqual(readLines('    - a\n      - b').map((one) => one.depth), [0, 1])
})

test('indented lines become steps of the line above', () => {
  const tasks = tasksOf(readLines('Move flat\n  Pack books\n  [x] Book van\nCall Sam'))
  assert.equal(tasks.length, 2)
  assert.deepEqual(tasks[0].steps, [{ text: 'Pack books', done: false }, { text: 'Book van', done: true }])
})

test('a leading [word] is only a suggested tag', () => {
  const [one] = sortOut('Now:\n- [ ] [Harbour Co] Catch up')
  assert.equal(one.text, '[Harbour Co] Catch up')
  assert.equal(one.suggest, 'harbour-co')
  assert.equal(sortOut('Now:\n- [x] Done thing')[0].suggest, null)
})

test('sorts a mixed running page', () => {
  const page = [
    'Now:',
    '- [ ] [atlas] Send the draft',
    '- [x] Reply to Jo',
    'Fix the export:',
    '  - [x] Test on Windows',
    '  - [ ] Ship it',
    'Next:',
    '- Plan the offsite',
    'Bits:',
    '"Slow is smooth, smooth is fast."',
    'Words:',
    'petrichor',
    'https://example.com/long-read',
    'Ideas:',
    'A map of every bench in town'
  ].join('\n')
  const sorted = sortOut(page)
  const by = (text: string) => sorted.find((one) => one.text === text)!
  assert.equal(by('[atlas] Send the draft').kind, 'task')
  assert.equal(by('Reply to Jo').done, true)
  assert.equal(by('Fix the export').kind, 'task')
  assert.equal(by('Fix the export').steps.length, 2)
  assert.equal(by('Plan the offsite').kind, 'task')
  assert.equal(by('"Slow is smooth, smooth is fast."').kind, 'saying')
  assert.equal(by('petrichor').kind, 'word')
  assert.equal(by('https://example.com/long-read').kind, 'link')
  assert.equal(by('A map of every bench in town').kind, 'note')
  assert.equal(by('A map of every bench in town').tag, 'ideas')
  assert.equal(sorted.some((one) => one.text === 'Now' || one.text === 'Bits'), false)
  assert.equal(worthSorting(page), true)
  assert.equal(worthSorting('milk\neggs\nbread'), false)
  // A list whose steps are single words is still one list, not a mixed page.
  assert.equal(worthSorting('- water the plants\n- read chapter 4\n- essay:\n  - outline\n  - draft'), false)
})

test('a nested list is its top lines as tasks, the indented ones their steps, a heading line named without its colon', () => {
  const text = 'buy milk\nconfirm hotel booking\n  ring them\n  pay deposit\ncamping:\n  - pack\n  - [x] book train\n  - print map\nwater plants\nemail Jo\nfix bike'
  const tasks = tasksOf(readLines(text))
  assert.equal(tasks.length, 6)
  assert.equal(tasks[2].text, 'camping')
  assert.deepEqual(tasks[2].steps.map((one) => one.done), [false, true, false])
  assert.equal(tasksSaid(tasks), '6 tasks, 5 subtasks')
  assert.equal(tasksSaid(tasks.slice(1, 2)), 'a task with 2 subtasks')
  assert.equal(tasksSaid(tasks.slice(0, 1)), 'a task')
  // A colon with nothing under it is the line's own words.
  assert.equal(tasksOf(readLines('ask about:\nthen this'))[0].text, 'ask about:')
})

test('a note read as a list, as "Make it a task" and quick capture read it', () => {
  const para = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] })
  const doc = (...content: unknown[]) => ({ type: 'doc', content })
  const checks = { type: 'taskList', content: [
    { type: 'taskItem', attrs: { checked: true }, content: [para('book the ferry')] },
    { type: 'taskItem', attrs: { checked: false }, content: [para('pack the tent'), { type: 'taskList', content: [{ type: 'taskItem', attrs: { checked: true }, content: [para('pegs')] }] }] }
  ] }
  const list = docList(doc(checks), false)!
  assert.deepEqual(list.list, [
    { text: 'book the ferry', done: true, steps: [] },
    { text: 'pack the tent', done: false, steps: [{ text: 'pegs', done: true }] }
  ])
  assert.equal(list.mixed, false)
  // Plain paragraphs: a list only in a Todo; any other note is one task.
  assert.equal(docList(doc(para('Fix the gate'), para('It squeaks on cold mornings.')), false), null)
  assert.equal(docList(doc(para('sweep the porch'), para('oil the hinges')), true)?.list.length, 2)
  // One line is never a list.
  assert.equal(docList(doc(para('ring the plumber')), true), null)
  // Links and sayings among the lines: a page to sort, not a task a line.
  const mixed = docList(doc(...['wash the car', 'https://example.com/garden-ideas', '“Well begun is half done.” - an old saying', 'post the parcel', 'water the herbs'].map(para)), true)!
  assert.equal(mixed.mixed, true)
})

// Someone holds the mic and says what is on their mind in one breath: each thing a task, its day left in its words.
test('a brain dump said in one breath splits into one task a thing', () => {
  assert.deepEqual(splitDump('um so I need to call mum and dad friday, pay rent by 1 Dec, 2026 and then book the dentist. Also buy milk; email Sam at 3:30'),
    ['call mum and dad friday', 'pay rent by 1 Dec, 2026', 'book the dentist', 'buy milk', 'email Sam at 3:30'])
  assert.deepEqual(splitDump('- water plants\n- [ ] renew passport next week then pick up parcel\n\nok'), ['water plants', 'renew passport next week', 'pick up parcel'])
})

// The same breath going on for a minute: fifty things with a comma between are still fifty, not one long sentence (24 Dec).
test('a brain dump of fifty things with only commas between gives all fifty', async () => {
  const { dumpOut } = await import('../src/main/day-lines.ts')
  const things = Array.from({ length: 50 }, (_, n) => ['call mum friday', 'pay the rent', 'book the dentist', 'water the fig tree tomorrow', 'take the library books back'][n % 5] + ` for flat ${'abcdefghij'[Math.floor(n / 5)]}`)
  assert.equal(dumpOut(things.join(', ')).length, 50)
})

// Someone writes a page of what is on their mind, in sentences, worries and all (the owner's own test, 3 Dec): only the
// things to do come out, one each, never a task a comma.
test('a brain dump written in sentences keeps only the things to do', async () => {
  const { dumpOut } = await import('../src/main/day-lines.ts')
  const { readFileSync } = await import('node:fs')
  const said = dumpOut(readFileSync('test/fixtures/brain-dump-prose.txt', 'utf8')).map((one) => one.text)
  assert.ok(said.length >= 15 && said.length <= 25, `${said.length} things`)
  for (const one of ['Reply to Priya’s email from last Tuesday', 'Call Mom back', 'Cancel the gym membership', 'Fix the kitchen tap', 'Send the invoice', 'Get a haircut before the work party', 'Marcus’s performance review due Friday'])
    assert.ok(said.includes(one), `missing: ${one}`)
  assert.ok(!said.some((one) => /\b(?:because|classic|ugh|deep breath)\b/i.test(one)), `no reasons or asides: ${said.filter((one) => /\b(?:because|classic|ugh|deep breath)\b/i.test(one))}`)
})

// The owner's own dump of 18 Dec, sentences as they came: 7 of its 23 things came out, 4 of them meaningless alone
// ("Do that before it lapses", "Look at that", "Nudge them", "Book a service"), and every one with a day was lost.
// Now each thing is kept, once, standing alone, and its day is there for the task to read.
test('a brain dump of plain orders and "it", "them", "then" keeps every thing to do, each standing alone', async () => {
  const { dumpOut } = await import('../src/main/day-lines.ts')
  const { readTask } = await import('../src/main/task-words.ts')
  const { readFileSync } = await import('node:fs')
  const said = dumpOut(readFileSync('test/fixtures/brain-dump-owner-18dec.txt', 'utf8')).map((one) => one.text)
  assert.ok(said.length >= 22 && said.length <= 25, `${said.length} things: ${said.join(' | ')}`)
  for (const one of ['Renew the projektcitadel domain', 'Send Riaan the November invoices', 'Nudge DENOSA about the numbers', 'Book a service for the car',
    'Call mom on Sunday', 'Clean my desk', 'Cancel the subscription before the 20th', 'Sort out Christmas gifts by the 22nd', 'Book the dentist'])
    assert.ok(said.includes(one), `missing: ${one} in ${said.join(' | ')}`)
  assert.ok(!said.some((one) => /^(?:Look at that|Do that|Nudge them)\b/.test(one)), `one says only "that" or "them": ${said.filter((one) => /\b(?:that|them)$/.test(one))}`)
  assert.equal(said.filter((one) => /Dropbox|look at that/i.test(one)).length, 1, 'the Dropbox sync once')
  const days = said.map((one) => readTask(one, new Date('2026-12-18T09:00:00'))).filter((one) => one.due || one.deadline).length
  assert.ok(days >= 4, `${days} with a day`)
})

// Four dumps the reader had never seen, by four kinds of people, each list written before the code was changed (18 Dec).
// Each thing to do is the words it must hold. A task that matches none is wrong, and wrong is worse than missed: none
// may be wrong, and at most one thing may be missed.
const fresh: [string, string[][]][] = [
  // Anyone: the dump that showed the last fix was fitted to the owner's own sentences.
  ['brain-dump-fresh-18dec.txt', [['sign', 'lease', 'friday'], ['renew', 'passport'], ['chase', 'thabo', 'photos'], ['pay', 'electricity bill'],
    ['laptop battery', 'looked at'], ['contact form'], ['images'], ['birthday present', 'lindi', '14th'], ['slides', 'sam'], ['water the plants'],
    ['upload', 'proof of address'], ['run', 'wednesday'], ['vet', 'cat']]],
  // A student in exam season.
  ['brain-dump-student.txt', [['stats assignment'], ['email', 'naidoo', 'extension'], ['replace', 'laptop charger'], ['slides'], ['references'],
    ['return', 'library books'], ['join', 'study group'], ['book', 'bus ticket'], ['print', 'past papers'], ['pay', 'residence fees'],
    ['top', 'printer card'], ['ask', 'lerato'], ['renew', 'gym contract']]],
  // A parent running a home.
  ['brain-dump-parent.txt', [['sign', 'form', 'wednesday'], ['book', 'swimming lessons'], ['call', 'plumber'], ['buy', 'nappies'], ['school shoes'],
    ['book', 'dentist'], ['order', 'cake', 'sister'], ['gutters'], ['back door'], ['pay', 'nanny'], ['renew', 'car insurance'], ['park', 'cousins'],
    ['defrost', 'chicken']]],
  // A small shop's owner.
  ['brain-dump-shop.txt', [['pay', 'supplier invoice'], ['call', 'bank', 'card machine'], ['order', 'paper bags'], ['reply', 'naledi'], ['checkout'],
    ['product photos'], ['black friday'], ['send', 'vat receipts'], ['restock', 'coffee beans'], ['sign light'], ['post', 'opening hours'],
    ['renew', 'business licence'], ['book', 'cleaner']]],
  // Short sentences, written by the lead after the reader was changed: a paragraph even though no sentence runs long.
  ['brain-dump-short.txt', [['plumber', 'tomorrow'], ['send', 'spreadsheet', 'mandla', 'thursday'], ['renew', 'licence disc'], ['physio'],
    ['hedge'], ['cut', 'lawn'], ['return', 'library books'], ['cancel', 'gym contract'], ['fetch', 'kids', 'tuesday'], ['ink', 'printer'],
    ['mom', 'flowers'], ['read', 'chapter']]]
]
for (const [file, want] of fresh)
  test(`a fresh brain dump (${file}) gives its things to do, none wrong, at most one missed`, async () => {
    const { dumpOut } = await import('../src/main/day-lines.ts')
    const { readFileSync } = await import('node:fs')
    const said = dumpOut(readFileSync(`test/fixtures/${file}`, 'utf8')).map((one) => one.text)
    const found = new Set<number>()
    const wrong: string[] = []
    for (const one of said) {
      const at = want.findIndex((words, n) => !found.has(n) && words.every((word) => one.toLowerCase().includes(word)))
      if (at < 0) wrong.push(one)
      else found.add(at)
    }
    const missed = want.filter((_, n) => !found.has(n)).map((words) => words.join(' '))
    assert.deepEqual(wrong, [], `wrong: ${wrong.join(' | ')}`)
    assert.ok(missed.length <= 1, `missed ${missed.length}: ${missed.join(' | ')}`)
  })

test('a dump that names Émilie, her name starting a sentence, is read as one with Emma is (22 Dec)', () => {
  const dump = 'I must call the bank tomorrow. Emma wants the photos from the wedding, so I should send them to her.'
  const accented = (text: string): string => text.replaceAll('Emma', 'Émilie')
  assert.ok(thingsToDo(dump).length === 2, thingsToDo(dump).join(' | '))
  assert.deepEqual(thingsToDo(accented(dump)), thingsToDo(dump).map(accented))
})
