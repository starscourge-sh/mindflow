// An everyday person with a voice note in a note (the owner, 3 Dec: "when i click on transcribe it dumps the text in
// there with timestaps and speaker ids - this is not polished or clean"). They press “Transcribe” under the recording.
// What the Mac heard is a stand-in (lib/transcribe.ts `haligtreeHeard`): no recording is read, no helper is started and
// no sound device is opened. The words land as plain paragraphs, a new one at the long pause, with no times and no
// speakers in them, set apart in quiet ink under a "Transcript" label. Then they want the times after all: the note's
// ⋯ menu, “Read”, “Show with times” puts each paragraph's time before it; the same line again takes them away. The
// words themselves never change.
// Frames light and dark into QA_SHOTS: the words, and the words with their times.
//   qa/run-one.sh out-x voice-note-words QA_SHOTS=/tmp/voice-note-words
import { mkdirSync } from 'fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const SHOTS = process.env.QA_SHOTS ?? '/tmp/voice-note-words'
mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 860 })
const { h, v } = c
const wait = (ms) => h.waitForTimeout(ms)
const PAGE = '.tiptap.ProseMirror.haligtree-editor:not(.is-line)'
// Three sentences, a long pause (4 s) before the third: two paragraphs.
const HEARD = [
  { text: 'Walked the long way round the reservoir this morning.', start: 0, end: 3.2 },
  { text: 'Um, the the herons were back on the far bank.', start: 3.6, end: 6.8 },
  { text: 'I want to read more about why they nest so high.', start: 10.9, end: 13.4 }
]

try {
  await v('settings:set', { hintRate: 0, tidyTranscripts: true })
  // A note holding one recording, as one kept from the recorder is: a second of silence, stored in the book.
  const id = await h.evaluate(async () => {
    const rate = 8000
    const out = new DataView(new ArrayBuffer(44 + rate * 2))
    const text = (at, words) => [...words].forEach((one, i) => out.setUint8(at + i, one.charCodeAt(0)))
    text(0, 'RIFF'); out.setUint32(4, 36 + rate * 2, true); text(8, 'WAVE'); text(12, 'fmt ')
    out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true); out.setUint32(24, rate, true)
    out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); text(36, 'data'); out.setUint32(40, rate * 2, true)
    const src = await window.api.saveFile('Voice note 5 Dec 09.12.wav', new Uint8Array(out.buffer))
    return window.api.captures.create({ body: { type: 'doc', content: [
      { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Reservoir walk' }] },
      { type: 'attachment', attrs: { src, name: 'Voice note 5 Dec 09.12.wav', size: 16044, duration: 14 } },
      { type: 'paragraph' }
    ] } })
  })
  await c.send('capture', id); await wait(1800)
  await h.waitForSelector(`${PAGE} .tiptap-attachment.is-audio`)
  await h.evaluate((heard) => { window.haligtreeHeard = heard }, HEARD)

  await h.locator(`${PAGE} .tiptap-attachment.is-audio [data-transcribe]`).first().click()
  await wait(1200)
  const lines = await h.$$eval(`${PAGE} .mf-transcript-line`, (all) => all.map((one) => one.textContent ?? ''))
  check('“Transcribe” writes two plain paragraphs, a new one at the long pause', lines.length === 2 && lines[0].startsWith('Walked the long way') && lines[1].startsWith('I want to read'), JSON.stringify(lines))
  check('no times, no speakers and no ums in the words', lines.length > 0 && lines.every((one) => !/\[\d+:\d\d\]|Speaker \d|\bUm\b/i.test(one)) && !/the the/.test(lines.join(' ')), JSON.stringify(lines))
  check('they are set apart, labelled “Transcript”, in quiet ink', await h.evaluate((s) => {
    const first = document.querySelector(`${s} .mf-transcript-line.is-first`)
    const own = document.querySelector(`${s} h1`)
    return !!first && getComputedStyle(first, '::before').content.includes('Transcript') && getComputedStyle(first).color !== getComputedStyle(own).color
  }, PAGE))
  check('no speech bubbles or tabs under the recording', await h.locator('[data-voice-tabs], [data-bubbles]').count() === 0)
  await c.both(`${SHOTS}/1-words`)

  // The times, from the note's menu.
  const times = async () => {
    // The note's own ⋯, at the right of its head (the list beside it has a ⋯ of its own).
    const mores = h.locator('button[aria-label="More"]')
    const xs = await mores.evaluateAll((all) => all.map((one) => one.getBoundingClientRect().x))
    await mores.nth(xs.indexOf(Math.max(...xs))).click(); await wait(400)
    await h.locator('[role="menu"] [data-menu-line="Read"]').first().hover(); await wait(400)
    await h.locator('[role="menu"] [data-menu-line="Show with times"]').first().click(); await wait(600)
    await h.keyboard.press('Escape'); await wait(300)
  }
  await times()
  const timed = await h.$$eval(`${PAGE} .mf-spoken-time`, (all) => all.map((one) => one.textContent))
  check('“Show with times” puts each paragraph\'s time before it', JSON.stringify(timed) === JSON.stringify(['0:00', '0:10']), JSON.stringify(timed))
  check('the words themselves are unchanged', JSON.stringify(await h.$$eval(`${PAGE} .mf-transcript-line`, (all) => all.map((one) => one.textContent?.replace(/^\d+:\d\d/, '')))) === JSON.stringify(lines))
  await c.both(`${SHOTS}/2-with-times`)
  await times()
  check('the same line again takes the times away', await h.locator(`${PAGE} .mf-spoken-time`).count() === 0)
} catch (error) {
  check('the journey ran to the end', false, String(error))
} finally {
  await c.close()
}
done()
