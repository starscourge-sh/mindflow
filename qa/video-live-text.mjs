// Live Text on a paused video: an everyday person keeps a screen recording of a lecture slide in a note, plays it,
// clicks the frame to pause it, and the slide's words can be picked straight off the frame, as QuickTime offers:
// a word under the pointer lights, the Live Text button comes to the frame's top corner, and pressing it lights and
// picks every word; the right-click menu offers Copy and Look Up for them. Played again, the words and the button go.
// The film is made here, silent: a slide drawn on a canvas and recorded with no sound track, muted besides. The
// clipboard is never touched (Copy is only seen in the menu, never chosen). Then a YouTube talk in the same note,
// paused, gives its slide's words the same way.
//   qa/run-one.sh out-x video-live-text [QA_SHOTS=dir]
import { join } from 'node:path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1200, height: 860 })
const { h, v } = c
const SHOTS = process.env.QA_SHOTS
const wait = (ms) => h.waitForTimeout(ms)

try {
  await v('settings:set', { sounds: false })
  // The recording: two seconds of one slide, no sound track at all, kept in the book as a person's file is.
  const src = await h.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    const pen = canvas.getContext('2d')
    const draw = () => {
      pen.fillStyle = '#1e2a3a'
      pen.fillRect(0, 0, 1280, 720)
      pen.fillStyle = '#ffffff'
      pen.font = 'bold 64px Helvetica'
      pen.fillText('Spaced repetition beats cramming', 80, 260)
      pen.fillStyle = '#ffd479'
      pen.font = '44px Helvetica'
      pen.fillText('Ebbinghaus, 1885: the forgetting curve', 80, 360)
    }
    draw()
    const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: 'video/webm' })
    const parts = []
    recorder.ondataavailable = (event) => parts.push(event.data)
    const stopped = new Promise((resolve) => (recorder.onstop = resolve))
    recorder.start()
    const until = performance.now() + 2000
    await new Promise((resolve) => { const step = () => (draw(), performance.now() < until ? requestAnimationFrame(step) : resolve()); step() })
    recorder.stop()
    await stopped
    const bytes = new Uint8Array(await new Blob(parts, { type: 'video/webm' }).arrayBuffer())
    return window.api.saveFile('lecture-slide.webm', bytes)
  })
  check('the recording is kept in the book', /^haligtree:\/\/assets\//.test(src ?? ''), String(src))

  await h.locator('[data-new]').click()
  await wait(1200)
  await h.$eval('.tiptap', (el, src) => el.editor.commands.insertContentAt(1, [{ type: 'attachment', attrs: { src, name: 'lecture-slide.webm' } }]), src)
  const film = h.locator('.tiptap-attachment.is-video video').first()
  await film.waitFor({ timeout: 8000 })
  await film.evaluate((el) => void (el.muted = true))
  await wait(600)

  // Not yet played: nothing is read, no button.
  check('a film never played offers no Live Text yet', (await h.locator('[data-video-live-text]').count()) === 0)

  // Played, then paused by a click on its frame, as a person does.
  await h.locator('.tiptap-attachment.is-video [data-sound-play]').click()
  await wait(700)
  await film.click()
  const button = h.locator('[data-video-live-text]')
  await button.waitFor({ timeout: 15000 }).catch(() => undefined)
  const words = await h.locator('.mf-video-text [data-word]').allTextContents()
  check('paused: the Live Text button comes to the frame', (await button.count()) === 1)
  check('...and the slide\'s words lie over the frame', /repetition/i.test(words.join(' ')) && /Ebbinghaus/i.test(words.join(' ')), JSON.stringify(words))

  // A word under the pointer lights.
  const word = h.locator('.mf-video-text [data-word]', { hasText: 'repetition' }).first()
  await word.hover()
  await wait(250)
  const litOne = await word.evaluate((el) => getComputedStyle(el).backgroundColor)
  check('a word under the pointer lights', litOne !== 'rgba(0, 0, 0, 0)' && litOne !== 'transparent', litOne)
  if (SHOTS) await c.both(join(SHOTS, 'video-live-text-hover'))

  // The button lights and picks every word.
  await button.click()
  await wait(300)
  const picked = await h.evaluate(() => String(getSelection()))
  check('Live Text picks every word on the frame', /Spaced/.test(picked) && /curve/.test(picked), picked)
  check('...and the button shows it is on', (await button.getAttribute('aria-pressed')) === 'true')
  if (SHOTS) await c.both(join(SHOTS, 'video-live-text-lit'))

  // Right-click the picked words: Copy and Look Up, as on a picture (not chosen: the clipboard is never touched).
  await word.click({ button: 'right' })
  const menu = await h.locator('[role=menuitem]').allTextContents()
  check('right-click on the picked words offers Copy and Look Up', menu.some((one) => /^Copy/.test(one)) && menu.some((one) => /^Look Up/.test(one)), JSON.stringify(menu))
  check('...in one menu: the video block\'s own menu does not open under it', !menu.some((one) => /Remove from note/.test(one)), JSON.stringify(menu))
  if (SHOTS) await h.screenshot({ path: join(SHOTS, 'video-live-text-menu.png') })
  await h.keyboard.press('Escape')
  await wait(200)

  // A click on the frame lets go of the words first, without playing.
  await h.keyboard.press('Escape')
  await film.click({ position: { x: 20, y: 20 } })
  await wait(300)
  check('a click on the frame (words let go) does not leave words picked', !String(await h.evaluate(() => String(getSelection()))).includes('Spaced'))

  // Played again: the words and the button go.
  await h.locator('.tiptap-attachment.is-video [data-sound-play]').click()
  await wait(300)
  check('played again, the words and the button go', (await button.count()) === 0 && (await h.locator('.mf-video-text').count()) === 0)
  await film.evaluate((el) => el.pause())

  // The same person keeps a YouTube talk in the note: paused, its slide's words can be picked too, its own title and
  // bar left out. The player is a stand-in answered here (nothing leaves the Mac) that speaks YouTube's iframe API:
  // a click on it pauses or plays, and it says so to the page as the real one does.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAJCAIAAAC0SDtlAAAAGElEQVR4nGP4z8DwnwEJMDAwMIyqHVkAAN3gD/Fv7a5kAAAAAElFTkSuQmCC', 'base64')
  await h.route(/ytimg\.com/, (route) => route.fulfill({ status: 200, contentType: 'image/png', body: png }))
  const stand = `<body style="margin:0;background:#1e2a3a;font:bold 6vw Helvetica;color:#fff;height:100vh;display:grid;place-items:center">
    <div style="position:fixed;top:2vh;left:3vw;font-size:3vw">Talk title bar</div><p>Interleaving beats blocking</p>
    <script>let state = 1, page = null; const say = () => page && page.postMessage(JSON.stringify({ event: 'onStateChange', info: state }), '*')
    addEventListener('message', (e) => { page = e.source; say() }); addEventListener('click', () => { state = state === 1 ? 2 : 1; say() })</script></body>`
  await h.route(/youtube(-nocookie)?\.com\/embed/, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: stand }))
  await h.$eval('.tiptap', (el) => el.editor.commands.insertContentAt(1, [{ type: 'youtube', attrs: { src: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' } }]))
  await wait(600)
  await h.locator('[data-youtube-video] .mf-video-play').click()
  const player = h.locator('[data-youtube-video] iframe')
  await player.waitFor({ timeout: 8000 })
  await h.waitForSelector('[data-youtube-video] iframe[data-loaded]', { timeout: 8000 })
  // In the middle of the window: brought only just into view it sits under the note's bottom bar, which takes the click.
  await player.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await wait(400)
  check('a YouTube film playing offers no Live Text', (await h.locator('[data-youtube-video] [data-video-live-text]').count()) === 0)
  // Paused by a click on the player, at its foot, away from the words.
  const at = await player.boundingBox()
  await h.mouse.click(at.x + at.width / 2, at.y + at.height * 0.8)
  const tube = h.locator('[data-youtube-video] [data-video-live-text]')
  await tube.waitFor({ timeout: 15000 }).catch(() => undefined)
  const tubeWords = (await h.locator('[data-youtube-video] .mf-video-text [data-word]').allTextContents()).join(' ')
  check('a paused YouTube film brings the Live Text button to its corner', (await tube.count()) === 1)
  check('...with the slide\'s words on its frame, and not the player\'s own title', /Interleaving/i.test(tubeWords) && !/title bar/i.test(tubeWords), tubeWords)
  if (SHOTS) await c.both(join(SHOTS, 'video-live-text-youtube'))
  await tube.click()
  await wait(300)
  check('Live Text on it picks the slide\'s words', /Interleaving/.test(await h.evaluate(() => String(getSelection()))))
  await h.keyboard.press('Escape')
  await h.mouse.click(at.x + at.width / 2, at.y + at.height * 0.8)
  await wait(400)
  check('played again, its words and button go', (await tube.count()) === 0)
} catch (error) {
  check('ran', false, error.stack)
} finally {
  await c.close()
}
done()
