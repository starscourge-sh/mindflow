// The Apple Intelligence features ("Your week, in a paragraph" on the Week page and in Wrapped, a name for a
// note with none, why a clue may help) run as four Macs (HALIGTREE_QA_CAPS=every|macos15|macos26|ai). On the
// first three none is drawn anywhere, nor listed in What Haligtree can do (the user, 20 Nov); on "ai" a
// stand-in model answers (main/write.ts), and each is driven to its end: the week's paragraph read, then kept
// as its summary; a name offered for a note that starts with a picture, then used; a why line under a clue; a
// question answered in one sentence from the notes found for it, the notes named (ask your book).
// These were never seen running on real Apple Intelligence: the build Mac has it turned off.
//   QA_ARGS=--sandbox QA_DATA=$(mktemp -d) QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/mac-ai.mjs
import { readFileSync } from 'node:fs'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const { check, done } = checks()
const para = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })
for (const level of ['every', 'macos15', 'macos26', 'ai']) {
  process.env.HALIGTREE_QA_CAPS = level
  const c = await sandbox({ width: 1200, height: 900 })
  const { h, v, send } = c
  const wait = (ms) => h.waitForTimeout(ms)
  const ai = level === 'ai'
  try {
    // A note that starts with a picture, and words further in.
    const src = await h.evaluate((bytes) => window.api.saveFile('board.png', new Uint8Array(bytes)), Array.from(readFileSync(new URL('./fixtures/notebook-page.png', import.meta.url))))
    const note = await h.evaluate((body) => window.api.captures.create({ kind: 'note', body }), { type: 'doc', content: [{ type: 'image', attrs: { src } }, para('Notes from the lecture on Stoic ethics: virtue alone is good, and judgement is ours.')] })
    await send('capture', note)
    let offer = null
    for (let t = 0; t < 15000 && !offer; t += 300) (await wait(300), (offer = await h.evaluate(() => document.querySelector('[data-note-offer="name"]')?.textContent ?? null)))
    check(`${level}: a note with no name of its own is ${ai ? 'offered one' : 'offered none'}`, ai ? /Name it “.+”\?/.test(offer ?? '') && /Written on this Mac/.test(offer) : offer === null, offer)
    if (ai && offer) {
      // About the note's name, so under its properties, above its first line: not after its last (the user, 22 Nov).
      const at = await h.evaluate(() => { const card = document.querySelector('[data-note-offer="name"]'); const first = document.querySelector('.tiptap img'); return { slot: !!card?.closest('[data-name-offer-slot]'), above: !!card && !!first && card.getBoundingClientRect().bottom <= first.getBoundingClientRect().top + 1 } })
      check('ai: the name offer sits under the properties, above the note\'s first line', at.slot && at.above, JSON.stringify(at))
      if (process.env.SHOT) await c.both(`${process.env.SHOT}/ai-name`)
      await h.click('[data-offer-action="name"]')
      await wait(2500)
      const body = JSON.stringify((await h.evaluate((id) => window.api.captures.get(id), note))?.body)
      check('ai: “Use this name” puts it at the top as a heading', /"type":"heading".*stand-in name/.test(body), body.slice(0, 200))
    }
    // A gem whose title is far too long for a name (any shape): a shorter one offered, the whole title kept as its first line.
    const longTitle = 'The tendency to search for, interpret, favour and recall information in a way that confirms what you already believe'
    const gem = (await v('items', 'nugget')).find((one) => one.kind !== 'card')?.id
    if (gem) {
      await v('item:save', gem, { title: longTitle, body: { type: 'doc', content: [para('It is the default mode of all thinking, not a flaw in some.')] } })
      await send('nugget', gem)
      let short = null
      for (let t = 0; t < 15000 && !short; t += 300) (await wait(300), (short = await h.evaluate(() => document.querySelector('[data-note-offer="name"]')?.textContent ?? null)))
      check(`${level}: a gem with a very long title is ${ai ? 'offered a shorter name' : 'offered none'}`, ai ? /A shorter name: “.+”\?/.test(short ?? '') && /whole title stays/.test(short) : short === null, short)
    } else console.log('NOTE  no gem in this book: the long title not driven')
    // The Week page.
    // Written on its own as the page opens, no button to ask for it (the owner, 27 Nov: "do this automatically").
    await c.go('weekpage')
    let text = ''
    for (let t = 0; t < 6000 && ai && !text; t += 300) (await wait(300), (text = await h.evaluate(() => document.querySelector('[data-ai-week-text]')?.textContent ?? '')))
    if (!ai) (await wait(1500), (text = await h.evaluate(() => document.querySelector('[data-ai-week]')?.textContent ?? '')))
    check(`${level}: the Week page ${ai ? 'writes' : 'does not write'} “Your week, in a paragraph” on its own, with no button`, (ai ? /This week you kept/.test(text) : !text) && !(await h.$('[data-ai-week-ask]')), text.slice(0, 120))
    if (ai) {
      check('ai: the paragraph is said to be written on this Mac, not kept yet', /Written on this Mac/.test(text), text.slice(0, 160))
      // Opened again, the week unchanged: read back at once, never written again (main/write.ts week_paragraphs).
      await c.go('home')
      await wait(600)
      await c.go('weekpage')
      await wait(400)
      const back = await h.evaluate(() => document.querySelector('[data-ai-week]')?.getAttribute('data-ai-week'))
      check('ai: opened again with the week unchanged, the kept paragraph is back at once', back === 'written', String(back))
      if (process.env.SHOT) await c.both(`${process.env.SHOT}/ai-week`)
      await h.click('[data-ai-keep]')
      await wait(1200)
      const monday = await h.evaluate(() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
      const page = await v('period', `week:${monday}`).catch(() => null)
      check('ai: “Keep it as the summary” keeps it, to change as you like', /This week you kept/.test(page?.fields?.summary ?? ''), JSON.stringify(page?.fields ?? {}).slice(0, 200))
    }
    // A question's clue.
    const question = await v('question:new', 'What did the Stoics think about judgement?')
    await send('question', question)
    // Each clue offered shows its own sentence that matches the question, on every Mac, never a model's reason. (Each
    // round asks the same question again in one book, so the earlier asks come up as clues too, with no words to quote.)
    let clues = []
    for (let t = 0; t < 12000 && !clues.some((one) => one.line); t += 300) (await wait(300), (clues = await h.evaluate(() => [...document.querySelectorAll('[data-offer-clue]')].map((one) => ({ name: one.querySelector('[data-offer-note]')?.textContent ?? '', line: one.querySelector('[data-clue-line]')?.textContent ?? '' })))))
    const notes = clues.filter((one) => !/^What did the Stoics think/.test(one.name))
    check(`${level}: each clue offered quotes its own matching line, and no Mac-written reason`, clues.length > 0 && (notes.length > 0 || level === 'ai') && notes.every((one) => /^“.+”$/.test(one.line)) && !(await h.$('[data-ai-why]')), JSON.stringify(clues).slice(0, 300))
    // Ask your book: every Mac gets the notes; with the model, one short sentence from those notes only.
    let answer = null
    for (let t = 0; t < 8000 && ai && !/stand-in|Not answered|do not answer/.test(answer ?? ''); t += 300) (await wait(300), (answer = await h.evaluate(() => document.querySelector('[data-ai-answer]')?.textContent ?? null)))
    if (!ai) answer = await h.evaluate(() => document.querySelector('[data-ai-answer]')?.textContent ?? null)
    check(`${level}: the question's notes ${ai ? 'come with one sentence from them, said in full on pointing' : 'come alone, no answer line'}`,
      ai ? /^Your notes say: /.test(answer ?? '') && /Written on this Mac/.test(await h.$eval('[data-ai-answer]', (one) => one.title)) : answer === null, answer)
    // Held to two lines for good (20 Nov), so nothing under it moves when the Mac's words come in late.
    if (ai) {
      await wait(400)
      const held = await h.evaluate(() => [...document.querySelectorAll('[data-ai-answer]')].map((one) => one.clientHeight / parseFloat(getComputedStyle(one).lineHeight)))
      check(`${level}: the answer keeps two lines`, held.length === 1 && Math.abs(held[0] - 2) < 0.1, JSON.stringify(held))
    }
    if (ai && process.env.SHOT) await c.both(`${process.env.SHOT}/ai-why`)
    // What Haligtree can do.
    // The page opens in tabs (27d91f0ff): each tab clicked in turn, its Apple Intelligence cards read.
    await c.go('powers')
    await wait(1200)
    const cards = []
    for (const tab of await h.evaluate(() => [...document.querySelectorAll('[data-section]')].map((one) => one.getAttribute('data-section')))) {
      await h.evaluate((name) => document.querySelector(`[data-section="${name}"]`)?.click(), tab)
      await wait(300)
      cards.push(...await h.evaluate(() => [...document.querySelectorAll('[data-power][data-mac-needs="ai"]')].map((one) => ({ id: one.getAttribute('data-power'), lacking: one.hasAttribute('data-mac-lacking'), says: /Needs Apple Intelligence/.test(one.textContent) }))))
    }
    const three = cards.filter((one) => ['weekparagraph', 'untitled', 'cluewhy'].includes(one.id))
    check(`${level}: What Haligtree can do ${ai ? 'lists the three as working here' : 'lists no Apple Intelligence feature at all'}`, ai ? three.length === 3 && cards.every((one) => !one.lacking) : !cards.length, JSON.stringify(cards))
    check(`${level}: no page errors`, !c.errors.length, c.errors.slice(0, 3).join(' | '))
  } finally {
    await c.close()
  }
}
done()
