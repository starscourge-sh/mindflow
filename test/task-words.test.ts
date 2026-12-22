// Run with: node --test test/task-words.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, datesIn, leadingTag, quadrantOf, readTask } from '../src/main/task-words.ts'

// A Monday morning, so "tomorrow" and "friday" land on known days.
const at = new Date(2026, 9, 5, 10, 0)
const day = (iso: string | null): string => (iso ? new Date(iso).toDateString() : 'none')

test('a repeat takes "by" as its start, not a deadline', () => {
  const read = readTask('water plants every week by friday', at)
  assert.equal(read.recurrence, 'every week')
  assert.equal(day(read.due), 'Fri Oct 09 2026')
  assert.equal(read.deadline, null)
})

test('a task that runs over days: said every way, this week\'s days when they are running, words that only look like it kept', () => {
  // A Wednesday: "monday to friday" is this week's, already on its third day.
  const wednesday = new Date(2026, 11, 2, 18, 0)
  const outline = readTask('redo the outline monday to friday', wednesday)
  assert.deepEqual([outline.title, day(outline.due), outline.spanEnd], ['redo the outline', 'Mon Nov 30 2026', '2026-12-04'])
  assert.equal(readTask('read from mon to fri', wednesday).title, 'read')
  // On a Saturday the same words are next week's.
  assert.equal(day(readTask('redo the outline monday to friday', new Date(2026, 11, 5, 10, 0)).due), 'Mon Dec 07 2026')
  // "till the 12th" runs from today; "until" on a repeat is still the end of the series.
  const draft = readTask('draft till the 12th', wednesday)
  assert.deepEqual([day(draft.due), draft.spanEnd], ['Wed Dec 02 2026', '2026-12-12'])
  assert.equal(readTask('water plants every day until friday', wednesday).spanEnd, null)
  assert.equal(readTask('garden all week', wednesday).spanEnd, '2026-12-06')
  assert.equal(readTask('paint for 3 days', wednesday).spanEnd, '2026-12-04')
  for (const line of ['till the soil', 'the mon-fri rota', 'go from london to paris', 'notes from tuesday', 'call mum tomorrow'])
    assert.equal(readTask(line, wednesday).spanEnd, null, line)
})

test('without a repeat, "by" is still a deadline', () => {
  const read = readTask('file taxes by friday', at)
  assert.equal(read.due, null)
  assert.equal(day(read.deadline), 'Fri Oct 09 2026')
})

test('a time-only "by" falls on the scheduled day', () => {
  const read = readTask('call mom tomorrow by 5pm', at)
  assert.equal(day(read.due), 'Tue Oct 06 2026')
  assert.equal(new Date(read.deadline!).toString().slice(0, 21), 'Tue Oct 06 2026 17:00')
  assert.equal(read.deadlineTimed, true)
})

test('"every month" is monthly, not every Monday', () => {
  const read = readTask('pay rent every month', new Date(2026, 9, 7, 10, 0))
  assert.equal(day(read.due), 'Wed Oct 07 2026')
  assert.equal(day(advance(new Date(2026, 9, 7, 9), 'every month').toISOString()), 'Sat Nov 07 2026')
})

test('a repeat of nothing still moves on', () => {
  assert.equal(day(advance(new Date(2026, 9, 5, 9), 'every 0 days').toISOString()), 'Tue Oct 06 2026')
  assert.equal(day(advance(new Date(2026, 9, 5, 9), 'every other day').toISOString()), 'Wed Oct 07 2026')
  assert.equal(day(advance(new Date(2026, 9, 9, 9), 'every other friday').toISOString()), 'Fri Oct 23 2026')
})

test('a monthly series on the 31st keeps its day after a short month', () => {
  const feb = advance(new Date(2026, 0, 31, 9), 'every month', 31)
  assert.equal(day(feb.toISOString()), 'Sat Feb 28 2026')
  assert.equal(day(advance(feb, 'every month', 31).toISOString()), 'Tue Mar 31 2026')
})

test('"tonight" and "this evening" are timed at eight', () => {
  for (const words of ['call mom tonight', 'call mom this evening']) {
    const read = readTask(words, at)
    assert.equal(read.title, 'call mom')
    assert.equal(new Date(read.due!).toString().slice(0, 21), 'Mon Oct 05 2026 20:00')
    assert.equal(read.allDay, false)
  }
})

test('"weekly" before a noun is part of the name, not a repeat', () => {
  for (const words of ['Write the weekly review', 'weekly review notes', 'read my daily log']) {
    const read = readTask(words, at)
    assert.equal(read.title, words)
    assert.equal(read.recurrence, null)
  }
})

test('"weekly" saying when is still a repeat', () => {
  assert.equal(readTask('review the garden weekly', at).recurrence, 'every week')
  assert.equal(readTask('water the ferns fortnightly', at).recurrence, 'every 2 weeks')
  assert.equal(readTask('review the garden weekly', at).title, 'review the garden')
  assert.equal(readTask('water plants weekly on monday', at).recurrence, 'every week')
  assert.equal(readTask('stretch daily !!', at).recurrence, 'every day')
})

test('a leading "Someday:" takes its colon with it', () => {
  const read = readTask('Someday: learn to bind books', at)
  assert.equal(read.title, 'Learn to bind books')
  assert.equal(read.plan, 'someday')
  assert.equal(readTask('Tomorrow: call Sam', at).title, 'Call Sam')
})

test('a date word taken from the front leaves a capital, and nothing else changes case', () => {
  assert.equal(readTask('every monday water plants', at).title, 'Water plants')
  assert.equal(readTask('call mom tonight', at).title, 'call mom')
  assert.equal(readTask('review the garden weekly', at).title, 'review the garden')
})

test('a trailing !alert, !quiet or !pull is the task\'s own reminder level, not its title', () => {
  const alert = readTask('call the vet tomorrow 3pm !alert', at)
  assert.equal(alert.notify, 'alerts')
  assert.equal(alert.title, 'call the vet')
  assert.equal(readTask('stretch !quiet', at).notify, 'quiet')
  assert.equal(readTask('tidy the desk !PULL', at).notify, 'pull')
  assert.equal(readTask('tidy the desk', at).notify, null)
})

test('a reminder word never clashes with the !s of a priority', () => {
  const read = readTask('file taxes by friday !! !alerts', at)
  assert.equal(read.priority, 2)
  assert.equal(read.notify, 'alerts')
  assert.equal(read.title, 'file taxes')
  // Glued to a word, or a word that only starts like one, it stays in the title.
  assert.equal(readTask('say wow!alert', at).notify, null)
  assert.equal(readTask('buy !quieter fan', at).notify, null)
})

test('urgent is late or within two days; important is the flag', () => {
  const on = (days: number): string => new Date(2026, 9, 5 + days, 9).toISOString()
  const task = (days: number | null, important: number, deadline: number | null = null) => ({ dueAt: days === null ? null : on(days), deadline: deadline === null ? null : on(deadline), important })
  assert.equal(quadrantOf(task(0, 1), at), 'do')
  assert.equal(quadrantOf(task(-3, 1), at), 'do')
  assert.equal(quadrantOf(task(2, 0), at), 'handoff')
  assert.equal(quadrantOf(task(3, 1), at), 'plan')
  assert.equal(quadrantOf(task(null, 1), at), 'plan')
  assert.equal(quadrantOf(task(null, 0), at), 'drop')
  assert.equal(quadrantOf(task(9, 0), at), 'drop')
  // A deadline counts as much as a scheduled day.
  assert.equal(quadrantOf(task(9, 0, 1), at), 'handoff')
})

test('words kept as plain text are not read, and stay in the title', () => {
  const text = 'call mom tomorrow 5pm p1'
  const from = text.indexOf('tomorrow 5pm')
  const read = readTask(text, at, [{ from, to: from + 'tomorrow 5pm'.length }])
  assert.equal(read.due, null)
  assert.equal(read.priority, 1)
  assert.equal(read.title, 'call mom tomorrow 5pm')
  const plainP1 = readTask(text, at, [{ from: text.indexOf('p1'), to: text.length }])
  assert.equal(plainP1.priority, 0)
  assert.equal(day(plainP1.due), 'Tue Oct 06 2026')
  assert.equal(plainP1.title, 'call mom p1')
})

test('a bare length is how long, not when: "10 min walk every day"', () => {
  const read = readTask('10 min walk every day', at)
  assert.equal(read.title, '10 min walk')
  assert.equal(read.recurrence, 'every day')
  // All day from today, not ten minutes from now.
  assert.equal(read.allDay, true)
  assert.equal(day(read.due), 'Mon Oct 05 2026')
  assert.ok(!read.spans.some((span) => span.kind === 'date'))
})

test('a length beside a day keeps the day: "read 20 min tomorrow"', () => {
  const read = readTask('read 20 min tomorrow', at)
  assert.equal(read.title, 'read 20 min')
  assert.equal(day(read.due), 'Tue Oct 06 2026')
  assert.equal(read.allDay, true)
})

test('"in 10 min" is still a time from now', () => {
  const read = readTask('stretch in 10 minutes', at)
  assert.equal(read.title, 'stretch')
  assert.equal(new Date(read.due!).toString().slice(0, 21), 'Mon Oct 05 2026 10:10')
})

test('a length alone is no date at all', () => {
  const read = readTask('10 min walk', at)
  assert.equal(read.due, null)
  assert.equal(read.title, '10 min walk')
})

test('~30m and ~1h set how long a task takes', () => {
  const half = readTask('write the report ~30m tomorrow', at)
  assert.equal(half.estimate, 30)
  assert.equal(half.title, 'write the report')
  assert.equal(day(half.due), 'Tue Oct 06 2026')
  assert.ok(half.spans.some((span) => span.kind === 'length' && 'write the report ~30m tomorrow'.slice(span.from, span.to) === '~30m'))
  assert.equal(readTask('plan the trip ~1h', at).estimate, 60)
  assert.equal(readTask('plan the trip ~1h30m', at).estimate, 90)
  assert.equal(readTask('plan the trip ~1.5h', at).estimate, 90)
  assert.equal(readTask('stretch ~ 10 min', at).estimate, 10)
})

test('~2p and ~3 pomodoros are lengths of 25 minutes each', () => {
  const two = readTask('draft the essay ~2p', at)
  assert.equal(two.estimate, 50)
  assert.equal(two.title, 'draft the essay')
  assert.equal(readTask('revise ~3 pomodoros', at).estimate, 75)
  assert.equal(readTask('tidy ~1 pom', at).estimate, 25)
})

test('a length without a tilde stays in the name', () => {
  const read = readTask('read 20 min tomorrow', at)
  assert.equal(read.estimate, null)
  assert.equal(read.title, 'read 20 min')
})

test('a leading #tag loses the punctuation that parted it from the words', () => {
  assert.equal(readTask('#work, send the invoice', at).title, '#work send the invoice')
  assert.equal(readTask('#work: send the invoice', at).title, '#work send the invoice')
  assert.equal(readTask('#work - send the invoice', at).title, '#work send the invoice')
  assert.equal(readTask('#work send the invoice', at).title, '#work send the invoice')
})

test('a leading #word that is no tag in use and runs into the sentence is its first word', () => {
  const none = (): boolean => false
  assert.equal(leadingTag('#figure out how to pay myself', none), 'figure out how to pay myself')
  assert.equal(leadingTag('#figure out how to pay myself', (tag) => tag === 'figure'), '#figure out how to pay myself')
  assert.equal(leadingTag('#garden buy seeds', none), '#garden buy seeds')
  assert.equal(leadingTag('#work, sort out the post', none), '#work sort out the post')
  assert.equal(leadingTag('#figure out how to pay myself'), '#figure out how to pay myself')
})

test('a bare 1 to 6 is the afternoon: "call Sam at 3" is 3pm, not 3 in the night', () => {
  const clock = (iso: string | null): string => (iso ? new Date(iso).toString().slice(0, 21) : 'none')
  // Monday 10am: the next 3pm is today's.
  assert.equal(clock(readTask('call Sam at 3', at).due), 'Mon Oct 05 2026 15:00')
  // Monday 9pm: today's has gone, so tomorrow's.
  assert.equal(clock(readTask('call Sam at 3', new Date(2026, 9, 5, 21, 0)).due), 'Tue Oct 06 2026 15:00')
  assert.equal(clock(readTask('call Sam tomorrow at 5', at).due), 'Tue Oct 06 2026 17:00')
  assert.equal(clock(readTask('call Sam on the 9th at 4:30', at).due), 'Fri Oct 09 2026 16:30')
  // Said with am, or a 7 or later, as written.
  assert.equal(clock(readTask('run at 6am', at).due), 'Tue Oct 06 2026 06:00')
  assert.equal(clock(readTask('dentist tomorrow at 9', at).due), 'Tue Oct 06 2026 09:00')
  assert.equal(clock(readTask('call Sam at 3pm', at).due), 'Mon Oct 05 2026 15:00')
})

test('a full stop after a date stays on the words, not left hanging', () => {
  assert.equal(readTask('Draft intro for film essay on Saturday.', at).title, 'Draft intro for film essay.')
  assert.equal(readTask('Draft intro for film essay, Saturday.', at).title, 'Draft intro for film essay.')
  assert.equal(readTask('Call Sam tomorrow!', at).title, 'Call Sam!')
  assert.equal(readTask('Read chapter 3.', at).title, 'Read chapter 3.')
})

test('a day looked back on stays in the words and is no due date', () => {
  for (const words of ['Email the office and attach the note from Tuesday', 'Ask why the heating is off since Monday', 'Tidy the notes from last week', 'Reread the paper I found 2 days ago', 'Go over last Friday’s notes']) {
    const read = readTask(words, at)
    assert.equal(read.title, words, words)
    assert.equal(read.due, null, words)
  }
  // A day ahead is still read, and so is a time "from 3pm".
  assert.equal(day(readTask('call Sam Friday', at).due), 'Fri Oct 09 2026')
  assert.equal(readTask('meet Ana tomorrow from 3pm', at).title, 'meet Ana')
})

test('"show again" and "snooze until" hide a task until a day, and leave its dates alone', () => {
  const read = readTask('renew the library card show again monday', at)
  assert.equal(read.snooze, '2026-10-12')
  assert.equal(read.title, 'renew the library card')
  assert.equal(read.due, null)
  const until = readTask('snooze until 3 nov sort the shed', at)
  assert.equal(until.snooze, '2026-11-03')
  assert.equal(until.until, null)
  assert.equal(until.title, 'Sort the shed')
  // "snooze" with no day after it is just a word.
  assert.equal(readTask('fix the snooze button', at).snooze, null)
})

test('"get ready 1 week before" sets a lead before the due-by date', () => {
  const read = readTask('hand in the essay by 30 oct get ready 1 week before', at)
  assert.equal(read.getReady, 7)
  assert.equal(day(read.deadline), 'Fri Oct 30 2026')
  assert.equal(read.title, 'hand in the essay')
  assert.equal(readTask('pack get ready 3 days before by friday', at).getReady, 3)
})

test('"now" in a sentence is no time', () => {
  assert.equal(readTask('you now have a good understanding', new Date('2026-10-29T12:00:00')).due, null)
  assert.equal(readTask('call mum now', new Date('2026-10-29T12:00:00')).title, 'call mum now')
})

test('a place in a recording is never a time, a day or a task', () => {
  const now = new Date('2026-10-31T18:00:00')
  for (const line of ['[0:03] So I was thinking about the plan', '[1:12] call mom about it', '[12:45] then we went on', 'jump to 1:02:15 in the talk', 'Read chapter (p. 12) of the book', 'Update to version 2.10 soon'])
    assert.equal(readTask(line, now).due, null, line)
  assert.equal(readTask('[0:03] call mom about it', now).title.startsWith('[0:03]'), true)
  assert.notEqual(readTask('Meeting at 10:30 today', now).due, null)
})

test('a day and month said on that very day, in the afternoon, is today, not next year', () => {
  // "!milestone Exam on 3 Dec" typed at 4 pm on 3 Dec marked 3 Dec of the year after.
  const at = new Date(2026, 11, 3, 16, 0)
  assert.equal(datesIn('Exam on 3 Dec', at)[0].date.toDateString(), new Date(2026, 11, 3).toDateString())
  assert.equal(datesIn('Exam on 2 Dec', at)[0].date.getFullYear(), 2027)
})

test('numbers that count something are never an hour: a student writes "chapters 3 to 5"', () => {
  for (const line of ['Reread chapters 11 to 16', 'Read chapters 3-5', 'Do exercises 1 to 10', 'Review problems 1, 2 and 4', 'pp. 10 to 12', 'Buy 2 to 3 lemons', 'finish level 5 to 6']) {
    const read = readTask(line, at)
    assert.deepEqual([read.title, read.due], [line, null], line)
  }
  // The day beside them is still the day, and the numbers stay whole.
  const pages = readTask('Read pages 4-12 tomorrow', at)
  assert.deepEqual([pages.title, pages.allDay, !!pages.due], ['Read pages 4-12', true, true])
  // What is held at an hour still is, and am or pm makes any number one.
  for (const line of ['meeting 3 to 5', 'lecture 3 to 5', 'chapters 3 to 5pm']) assert.ok(readTask(line, at).due, line)
})

test('"an hour before" is before something else, never an hour ago', () => {
  for (const line of ['Music cue: one minute before', 'Set the alarm an hour before']) {
    const read = readTask(line, at)
    assert.deepEqual([read.title, read.due], [line, null], line)
  }
})
