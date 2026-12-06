// An everyday person opens today's Journal first: the day's own name over the painting ("Sunday, 6 December", no
// "Report"), the weather under it in diary words and nothing about the app (no time, no days left, no notes waiting),
// one prompt, a bar of only the day's arrows, "Today" and one ⋯, and the painting's name only while they point at it.
// Then a first-timer on the same page, which asks "What's on your mind…?". Under the question are two ways in:
// "Write in the quiet room" and "Speak instead". They try the room first (a line inside says what it is and that Esc
// leaves, once), leave with Esc, then press "Speak instead". The same room opens, now listening: its foot has a level
// line and one Done. They speak (the stand-in for the Mac's speech recognition, talk.tsx `haligtreeDictation`: no
// microphone is ever opened), pause a while, speak again, and press Done. The room fades out and the page holds
// clean paragraphs: capitals, full stops, a new paragraph at the long pause, no times, no speakers, no audio block.
// Frames light and dark into QA_SHOTS: the prompt with the two ways in, the room writing, the room speaking, the page
// after, and the setting "Keep the recording with the words".
//   qa/run-one.sh out-x journal-speak QA_SHOTS=/tmp/journal-speak
import { mkdirSync } from 'fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const SHOTS = process.env.QA_SHOTS ?? '/tmp/journal-speak'
mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1440, height: 900 })
const { h, v } = c
const wait = (ms) => h.waitForTimeout(ms)
const shown = (selector) => h.evaluate((s) => { const one = document.querySelector(s); return !!one && one.getClientRects().length > 0 }, selector)
const page = '[data-day-write] .tiptap'
/** The day's page as its blocks: each one's kind and words. */
/** Today's page emptied, through its editor (the sandbox writes on it; a first-timer's starts empty). */
const empty = async () => { await h.evaluate((s) => document.querySelector(s).editor.commands.clearContent(true), page); await h.mouse.click(5, 5); await wait(800) }
const blocks = () => h.evaluate((s) => [...document.querySelector(s).children].map((one) => ({ tag: one.tagName, cls: one.className, text: one.textContent })), page)

try {
  await v('settings:set', { hintRate: 0 })
  await c.go('day'); await wait(1500)
  // Today's page starts empty for a first-timer: anything the sandbox wrote on it is taken off first.
  await h.waitForSelector(page)
  await empty()

  // 0. An everyday person opens today's Journal: a page about their day, nothing about the app (the owner, 6 Dec).
  const now = new Date()
  const part = (o) => now.toLocaleDateString('en-GB', o)
  const dayName = `${part({ weekday: 'long' })}, ${part({ day: 'numeric' })} ${part({ month: 'long' })}`
  const top = await h.evaluate(() => {
    const said = (s) => document.querySelector(`[data-page] ${s}`)?.textContent?.trim() ?? null
    const bar = document.querySelector('[data-page] header')
    return {
      title: said('[data-day-title]'),
      weather: said('[data-today-line]'),
      greeting: !!document.querySelector('[data-day-greeting]'),
      caption: !!document.querySelector('[data-day-caption]'),
      bar: bar?.innerText ?? '',
      more: !!bar?.querySelector('[data-day-more]'),
      page: document.querySelector('[data-page]')?.innerText ?? ''
    }
  })
  check('the title is the day\'s own name, no “Report”', top.title === dayName && !/Report/.test(top.page), `${top.title} vs ${dayName}`)
  // Offline (or the weather off) the line is simply empty; when it says something, it is the weather as a diary notes it.
  check('under it the weather only, in diary words (“19°C, patchy rain”): no time, no days left', top.weather === null || top.weather === '' || (/^-?\d+°C(, [a-z][a-z ]*)?$/.test(top.weather) && !/nearby|possible/.test(top.weather)), JSON.stringify(top.weather))
  // What the old banner said about the app: "26 days left in 2026", "Your morning is open…", "…notes are waiting to be
  // tidied". A goal's own "11 days left" further down is the person's deadline, not the app's year count.
  const status = top.page.match(/[^\n]*(days left in \d{4}|waiting to be tidied|morning is open)[^\n]*/i)?.[0]
  check('nothing about the app: no greeting, no days left in the year, no notes waiting to be tidied', !top.greeting && !status, status ?? 'a greeting line')
  check('one prompt: no “Morning pages: …” line over the question', !top.caption && !/(Morning|Afternoon|Evening|Night) pages:/.test(top.page))
  check('the bar holds the day\'s arrows, “Today” and one ⋯; no “Speak”, no “Quiet room”', /Today/.test(top.bar) && top.more && !/Speak|Quiet room|Mark looked back/.test(top.bar), top.bar)
  await h.click('[data-page] header [data-day-more]'); await wait(300)
  const rows = await h.evaluate(() => document.querySelector('[data-day-more-menu]')?.innerText ?? '')
  check('its ⋯ holds “Copy link”, “Name this day” and “Looked back”', ['Copy link', 'Name this day', 'Looked back'].every((one) => rows.includes(one)), rows)
  await h.keyboard.press('Escape'); await wait(300)
  // The painting's name waits until you point at the picture, as a museum label does (it fades: main.css .mf-over).
  const label = () => h.evaluate(() => { const one = document.querySelector('[data-page] [data-credit-over]'); return one && { o: Number(getComputedStyle(one).opacity), text: one.textContent } })
  await h.mouse.move(5, 5); await wait(400)
  const rest = await label()
  check('the painting\'s name is not shown at rest', !!rest && rest.o === 0, JSON.stringify(rest))
  await h.hover('[data-page] .mf-over-host'); await wait(500)
  const pointed = await label()
  check('pointing at the picture shows its name', !!pointed && pointed.o === 1 && pointed.text.length > 3, JSON.stringify(pointed))
  await c.both(`${SHOTS}/0-top-pointing-at-painting`)
  await h.mouse.move(5, 5); await wait(500)
  check('and it goes again when the pointer leaves', (await label()).o === 0)
  await c.both(`${SHOTS}/0-top`)

  // 1. The two ways in, under the question, as part of the page.
  check('the empty page offers “Write in the quiet room” and “Speak instead” under its question',
    (await shown('[data-way-write]')) && (await shown('[data-way-speak]')) && (await h.textContent('[data-ways-in]')).includes('Speak instead'))
  await wait(2500)
  await c.both(`${SHOTS}/1-prompt-ways-in`)

  // 2. The quiet room, by its way in: the line saying what it is shows, once.
  await h.click('[data-way-write]'); await wait(500)
  check('“Write in the quiet room” opens the room', await shown('[data-room]'))
  check('the first time, a line in the room says what it is and that Esc leaves', ((await h.textContent('[data-room-first]').catch(() => '')) ?? '').includes('Esc'))
  await h.keyboard.type('The house was quiet before anyone woke. ', { delay: 12 }); await wait(400)
  await h.mouse.move(700, 500); await h.mouse.move(760, 560); await wait(500)
  await c.both(`${SHOTS}/2-room-writing`)
  // The owner, 6 Dec: "remoive 'how it reads' from journal". A day's pages are not read for style; the tools and Esc stay.
  check('the Journal\'s room has no “How it reads”, its tools still there', !(await shown('[data-report-ask]')) && (await shown('[data-writer-tools]')))
  await h.keyboard.press('Escape'); await wait(400)
  check('Esc leaves the room, the words on the page', !(await shown('[data-room]')) && (await h.textContent(page)).includes('house was quiet'))
  // Wrong way round for today: they take the line back off to speak instead.
  await empty()

  // 3. "Speak instead": the same room, listening.
  check('with the page empty again, “Speak instead” is back', await shown('[data-way-speak]'))
  await h.click('[data-way-speak]'); await wait(500)
  check('“Speak instead” opens the same room, listening, with one Done', (await shown('[data-room]')) && (await shown('[data-room-foot][data-speaking]')) && (await shown('[data-room-done]')))
  check('the room\'s first-time line is not shown a second time', !(await shown('[data-room-first]')))
  check('no recorder pill or audio player while speaking in the room', !(await shown('[data-talk-pill]')) && !(await shown('[data-voice-recorder]')))
  const said1 = 'I walked down to the river this morning, the water was high and brown'
  const said2 = `${said1} and the light stayed grey all day`
  const said3 = `${said2} later I called my sister and we talked about moving`
  await h.evaluate((t) => window.haligtreeDictation.say(t), said1); await wait(150)
  await h.evaluate(() => window.haligtreeDictation.level(0.35))
  await h.evaluate((t) => window.haligtreeDictation.say(t), said2); await wait(150)
  // A long pause, then more: a new paragraph.
  await h.evaluate((t) => window.haligtreeDictation.say(t, 3.2), said3); await wait(400)
  await c.both(`${SHOTS}/3-room-speaking`)

  // 4. Done: back to the page, the words in place as clean paragraphs.
  await h.click('[data-room-done]'); await wait(600)
  check('Done ends it and the room goes', !(await shown('[data-room]')))
  const after = await blocks()
  const words = after.map((one) => one.text).filter((text) => text.trim())
  console.log('page after:', JSON.stringify(after))
  check('the words are two paragraphs, split at the long pause', words.length === 2, JSON.stringify(words))
  check('each paragraph starts with a capital and ends with a full stop', words.length > 0 && words.every((text) => /^[A-Z]/.test(text) && /[.?!]$/.test(text)), JSON.stringify(words))
  check('the second paragraph starts with its own capital (“Later I called…”)', /^I walked/.test(words[0] ?? '') && /^Later I called/.test(words[1] ?? ''), JSON.stringify(words))
  check('no times, no speaker names', !words.some((text) => /\[\d+:\d\d\]|speaker/i.test(text)), JSON.stringify(words))
  check('no audio element or recording block in the page', !(await h.evaluate((s) => !!document.querySelector(s).querySelector('audio, .tiptap-attachment, [data-quiet-recording]'), page)))
  await h.mouse.move(5, 5); await wait(400)
  await c.both(`${SHOTS}/4-page-after-speaking`)

  // 5. The setting, beside the voice settings.
  await c.go('settings'); await wait(1200)
  await h.click('[data-section="Writing"]'); await wait(1200)
  await h.evaluate(() => document.querySelector('[data-keep-spoken-recording]')?.scrollIntoView({ block: 'center' })); await wait(500)
  check('Settings has “Keep the recording with the words”, off to start', (await shown('[data-keep-spoken-recording]')) && (await h.getAttribute('[data-keep-spoken-recording]', 'aria-checked')) === 'false')
  await c.both(`${SHOTS}/5-setting`)
} catch (error) {
  check('the journey ran to its end', false, String(error?.stack ?? error))
} finally {
  await c.close()
  done()
}
