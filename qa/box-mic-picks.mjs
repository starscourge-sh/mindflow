// An everyday person records a voice note from quick capture's microphone (the owner, 7 Dec: "these options are not working
// and are producing mute recordings"). They open the box, press the mic, pick “Record”, talk, press ⌘↵: the note holds
// a recording that is not silent. Chromium's stand-in microphone beeps (never the real one, no sound played): the kept
// file is decoded and its loudness read, so a recording of nothing fails.
// With QA_SILENT=1 the stand-in microphone sends silence (a muted or refused one): the recording is not kept, and the
// person is told so, with the way to the Mac's microphone settings.
//   qa/run-one.sh out-x box-mic-picks            (add QA_SILENT=1 for a mute microphone)
import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { checks } from './harness.mjs'
import { sandbox, CALM_HOUR } from './sandbox-lib.mjs'
const silent = !!process.env.QA_SILENT
let quiet = ''
const fake = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']
if (silent) {
  // Eight seconds of digital silence, 16-bit mono at 8 kHz.
  const folder = mkdtempSync(join(tmpdir(), 'haligtree-silent-'))
  quiet = join(folder, 'silence.wav')
  const rate = 8000
  const out = Buffer.alloc(44 + rate * 2 * 8)
  out.write('RIFF', 0); out.writeUInt32LE(out.length - 8, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16)
  out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(rate, 24); out.writeUInt32LE(rate * 2, 28)
  out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(out.length - 44, 40)
  writeFileSync(quiet, out)
  fake.push(`--use-file-for-fake-audio-capture=${quiet}`)
}
process.env.QA_ARGS = `${process.env.QA_ARGS ?? '--sandbox'} ${fake.join(' ')}`

const { check, done } = checks()
const c = await sandbox({ width: 1200, height: 820, at: CALM_HOUR })
const { page, h, v } = c
const wait = (ms) => h.waitForTimeout(ms)

try {
  await v('settings:set', { sounds: false, hintRate: 0, comeBack: { captures: { on: false } } })
  await page.evaluate(() => window.api.showPrompt())
  await wait(1500)
  await page.click('.ProseMirror')
  await page.keyboard.type('Thoughts on the Krebs cycle lecture', { delay: 10 })
  await page.click('[data-record-button]')
  await wait(500)
  check('the mic shows two choices: Record and Dictate', (await page.locator('[data-shot="record"], [data-shot="dictate"]').count()) === 2)
  await page.click('[data-shot="record"]')
  await page.waitForSelector('[data-voice-recorder]', { timeout: 6000 }).catch(() => {})
  check('Record starts the recorder bar', (await page.locator('[data-voice-recorder]').count()) === 1)
  await wait(2500)
  await page.keyboard.press('Meta+Enter')
  if (silent) {
    await wait(1500)
    check('a mute microphone: nothing is kept in the note', (await page.locator('.ProseMirror [data-sound-player]').count()) === 0)
    const said = await page.evaluate(() => document.body.innerText)
    check('and the person is told, with the way to the microphone settings', /Nothing was heard/.test(said) && /Open Microphone settings/.test(said), said.slice(0, 200))
    await c.close?.()
    rmSync(join(quiet, '..'), { recursive: true, force: true })
    done()
  }
  await page.waitForSelector('.ProseMirror [data-sound-player]', { timeout: 8000 }).catch(() => {})
  await wait(800)
  const heard = await page.evaluate(async () => {
    const audio = document.querySelector('.ProseMirror [data-sound-player] audio')
    if (!audio) return null
    const bytes = await (await fetch(audio.src)).arrayBuffer()
    const ears = new AudioContext()
    try {
      const sound = await ears.decodeAudioData(bytes.slice(0))
      const data = sound.getChannelData(0)
      let peak = 0
      let sum = 0
      for (const one of data) { peak = Math.max(peak, Math.abs(one)); sum += one * one }
      return { seconds: sound.duration, peak, rms: Math.sqrt(sum / data.length), type: audio.src.split('.').pop(), size: bytes.byteLength }
    } finally {
      void ears.close()
    }
  })
  console.log('recording', JSON.stringify(heard))
  check('the kept recording is there and about as long as it ran', !!heard && heard.seconds > 1.5, JSON.stringify(heard))
  check('and it is not silent', !!heard && heard.peak > 0.02, JSON.stringify(heard))
} catch (error) {
  check('the journey ran to the end', false, error instanceof Error ? error.message : String(error))
}
await c.close?.()
done()
