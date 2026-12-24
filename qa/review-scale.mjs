// Review at the size real Anki users bring it. A medical student on a deck like AnKing's: 30,000 cards (18,000 cloze
// cards from 7,000 cloze notes, 12,000 basic), 411 decks nested four deep (AnKingMed::Step1::Cardio::Pharmacology), tags
// nested (AK_Step1_v12::Cardio), 300 cards with a picture, a year of past reviews: about 700 due today, 8,000 never
// studied, 200 leeches (8 or more lapses), 400 suspended. And a language learner: 1,500 cards in one deck.
// Both decks are built here (node:sqlite + fflate, one transaction, as anki-apkg.mjs builds its fixture) and come in
// through the screen: dropped on the window, the app's own sheet answered as the person would. Nothing is written to
// the book behind the app.
//
// Each step is timed and checked for its result. Every timing prints a "TIMES <step> <ms>" line, and the run ends with
// a table of them. Budgets are what a person feels: cards drawn within a second, no stall over 200 ms while scrolling,
// a click answered within 300 ms, the next study card within 150 ms, 30,000 cards in under 60 s with the window never
// stuck for more than a second.
//
// Parts (QA_ONLY, one per launch, each re-imports the deck through the screen, each under 5 minutes; default import):
//   import  the import timed, its notice, the window kept alive during it; Review opened from the sidebar, its numbers
//   cards   All cards: scrolling, "Show more", the deck chips, a deep deck from the Deck filter, search, every sort,
//           ⌘A and the right-click menu, the cards as cards: "Turn all over" and "Flip through"
//   decks   Decks: the tree of 411 decks, a deep one opened, the counts adding up, the year of study
//   study   "Study now": 60 cards answered on the keys, the due count going down, left and come back to
//   lang    the language learner: 1,500 cards in one deck, imported, opened, scrolled, 30 cards studied
//
//   qa/run-one.sh out-x review-scale QA_ONLY=import QA_SHOTS=/tmp/review-scale
//   qa/run-one.sh out-x review-scale QA_ONLY=cards  QA_SHOTS=/tmp/review-scale
//   qa/run-one.sh out-x review-scale QA_ONLY=decks  QA_SHOTS=/tmp/review-scale
//   qa/run-one.sh out-x review-scale QA_ONLY=study  QA_SHOTS=/tmp/review-scale
//   qa/run-one.sh out-x review-scale QA_ONLY=lang   QA_SHOTS=/tmp/review-scale
// Frames stay on (run-one.sh takes them); read the sheets as well as the TIMES.
import { writeFileSync, readFileSync, mkdtempSync, rmSync, mkdirSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'
import { DatabaseSync } from 'node:sqlite'
import { zipSync } from 'fflate'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const PART = (process.env.QA_ONLY ?? 'import').split(',')[0].trim()
if (!['import', 'cards', 'decks', 'study', 'lang'].includes(PART)) throw new Error(`QA_ONLY=${PART}: one of import, cards, decks, study, lang`)
const { check, done } = checks()
const SHOTS = process.env.QA_SHOTS
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const started = Date.now()

// ---------------------------------------------------------------------------------------------------------------
// The fixture. Words are made here from short lists (no deck's own text). Seeded, so every run makes the same deck.
const DAY = 86400000
const seeded = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const rand = seeded(20261218)
const pick = (list) => list[Math.floor(rand() * list.length)]
const between = (a, b) => a + Math.floor(rand() * (b - a + 1))
/** As the app makes a tag of a deck or an Anki tag (main/deck-fields.ts tagWord). */
const tagWord = (name) => name.toLowerCase().split('::').map((part) => part.trim().replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '')).filter(Boolean).join('-')

const SUBJECTS = ['Cardio', 'Pulm', 'Renal', 'GI', 'Neuro', 'Endo', 'HemeOnc', 'Repro', 'MSK', 'Derm', 'Psych', 'ID']
const TOPICS = ['Anatomy', 'Physiology', 'Pathology', 'Pharmacology', 'Microbiology', 'Biochemistry', 'Embryology', 'Histology', 'Immunology', 'Genetics', 'Epidemiology', 'Diagnosis', 'Treatment', 'Complications', 'Labs', 'Imaging']
const TOP = 'AnKingMed'
// The words a blank hides (never in a question's frame, so a search for a frame word finds only frames).
const TERMS = ['metoprolol', 'amiodarone', 'digoxin', 'furosemide', 'spironolactone', 'lisinopril', 'losartan', 'heparin', 'warfarin', 'alteplase',
  'atrial natriuretic peptide', 'renin', 'aldosterone', 'angiotensin II', 'vasopressin', 'cortisol', 'insulin', 'glucagon', 'thyroxine', 'parathyroid hormone',
  'sinoatrial node', 'bundle of His', 'Purkinje fibres', 'mitral valve', 'aortic arch', 'left anterior descending artery', 'loop of Henle', 'collecting duct',
  'glomerulus', 'podocytes', 'type II pneumocytes', 'surfactant', 'alveolar macrophages', 'hepatocytes', 'Kupffer cells', 'parietal cells', 'chief cells',
  'Staphylococcus aureus', 'Streptococcus pneumoniae', 'Escherichia coli', 'Pseudomonas aeruginosa', 'Mycobacterium tuberculosis', 'Candida albicans',
  'CD4 T cells', 'plasma cells', 'neutrophils', 'eosinophils', 'mast cells', 'IgE', 'IgA', 'complement C3', 'interleukin 6', 'tumour necrosis factor',
  'dopamine', 'serotonin', 'acetylcholine', 'GABA', 'glutamate', 'substantia nigra', 'hippocampus', 'basal ganglia', 'cerebellum', 'internal capsule']
const SIGNS = ['chest pain', 'dyspnoea', 'palpitations', 'syncope', 'oedema of both ankles', 'a productive cough', 'haemoptysis', 'fever and rigors', 'night sweats',
  'weight loss', 'polyuria', 'polydipsia', 'jaundice', 'pruritus', 'abdominal pain', 'melaena', 'haematuria', 'flank pain', 'a resting tremor', 'ataxia',
  'diplopia', 'a facial droop', 'a malar rash', 'joint swelling', 'morning stiffness', 'low mood', 'insomnia', 'a new murmur', 'tachycardia', 'hypotension']
const PEOPLE = ['woman', 'man', 'boy', 'girl', 'marathon runner', 'pregnant woman', 'smoker', 'farmer', 'nursing home resident', 'recent immigrant']
const PLACES = ['after a long flight', 'two weeks after a sore throat', 'on the second day of a hospital stay', 'after starting a new medicine', 'while on holiday',
  'during a Valsalva manoeuvre at the gym', 'after a fall at home', 'following a dental procedure', 'a month after a camping trip', 'at a routine check-up']
const ASKS = ['What is the most likely cause?', 'Which test should be done first?', 'What is the mechanism of the best treatment?', 'Which structure is affected?',
  'What finding would confirm it?', 'Which complication is most feared?', 'What is the next best step?', 'Which cell type is responsible?']
const EXTRAS = ['Her blood pressure is 92/60 and her pulse is 118.', 'He takes no regular medicines.', 'An ECG shows a narrow complex rhythm.', 'Bloods show a raised white cell count.',
  'There is no history of travel.', 'Her mother had the same at forty.', 'He drinks about thirty units a week.', 'A chest film is clear.', 'Urine dipstick is positive for protein.']
/** A question between 40 and 400 letters. */
const question = () => {
  const want = between(40, 400)
  let out = want < 90 ? `${pick(SIGNS)[0].toUpperCase()}${pick(SIGNS).slice(1)} in a ${pick(PEOPLE)}: ${pick(ASKS).toLowerCase()}` : `A ${between(18, 88)}-year-old ${pick(PEOPLE)} has ${pick(SIGNS)} and ${pick(SIGNS)} ${pick(PLACES)}.`
  while (out.length < want - 40) out += ` ${pick(EXTRAS)}`
  if (want >= 90) out += ` ${pick(ASKS)}`
  return out.length > 400 ? `${out.slice(0, 396).replace(/\s+\S*$/, '')}?` : out
}
const cloze = (blanks) => {
  let out = `In a ${pick(PEOPLE)} with ${pick(SIGNS)}, ${pick(SIGNS)} points to {{c1::${pick(TERMS)}}}`
  for (let n = 2; n <= blanks; n++) out += `${n === blanks ? ', and' : ','} the {{c${n}::${pick(TERMS)}}} ${pick(['is spared', 'is the target', 'rises', 'falls', 'is blocked', 'is first affected'])}`
  if (rand() < 0.5) out += `. ${pick(EXTRAS)}`
  return `${out}.`
}
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

/**
 * Writes an Anki package (the older collection layout every Anki exports) and says what is in it, as the screen should:
 * cards, due, new, leeches, suspended, pictures, cards per deck tag and per tag, and how many questions hold `word`.
 */
function makeDeck(file, kind) {
  const dir = mkdtempSync(join(tmpdir(), 'review-scale-'))
  const sqlite = join(dir, 'collection.anki2')
  const anki = new DatabaseSync(sqlite)
  anki.exec(`create table col (id integer primary key, models text, decks text);
    create table notes (id integer primary key, guid text, mid integer, tags text, flds text);
    create table cards (id integer primary key, nid integer, did integer, ord integer, queue integer);
    create table revlog (id integer primary key, cid integer, ease integer, ivl integer, time integer, type integer);
    create index ix_revlog_cid on revlog (cid);`)
  const lang = kind === 'lang'
  // Decks: every level a deck of its own in Anki; the cards sit in the deepest.
  const decks = {}
  const leaves = []
  let did = 100
  if (lang) leaves.push([(decks[++did] = { name: 'Japanese 1.5k' }, did), 'Japanese 1.5k'])
  else {
    decks[++did] = { name: TOP }
    for (const step of ['Step1', 'Step2']) {
      decks[++did] = { name: `${TOP}::${step}` }
      for (const subject of SUBJECTS) {
        decks[++did] = { name: `${TOP}::${step}::${subject}` }
        for (const topic of TOPICS) { decks[++did] = { name: `${TOP}::${step}::${subject}::${topic}` }; leaves.push([did, decks[did].name]) }
      }
    }
  }
  anki.prepare('insert into col values (1, ?, ?)').run(JSON.stringify({ 10: { name: 'Basic', type: 0 }, 12: { name: 'Cloze', type: 1 } }), JSON.stringify(decks))
  const addNote = anki.prepare('insert into notes values (?, ?, ?, ?, ?)')
  const addCard = anki.prepare('insert into cards values (?, ?, ?, ?, ?)')
  const addReview = anki.prepare('insert into revlog values (?, ?, ?, ?, ?, ?)')
  const now = Date.now()
  const made = now - 3 * 365 * DAY
  const said = { cards: 0, due: 0, fresh: 0, leeches: 0, suspended: 0, pictures: 0, reviewed: 0, reviews: 0, byDeck: new Map(), byTag: new Map(), word: 'valsalva', withWord: 0, deckNames: leaves.map(([, name]) => name) }
  let cid = 1_000_000_000
  // Anki's review ids are the moment of the review, in ms: one id each.
  const ids = new Set()
  const reviewId = (when) => { let id = Math.min(when, now - 1000); while (ids.has(id)) id += 1; ids.add(id); return id }
  const media = {}
  const files = {}
  // What happens to each card, in the shares asked for: new, due, leeches, suspended, the rest known and not due yet.
  const total = lang ? 1500 : 30000
  const plan = []
  const shares = lang ? { fresh: 600, due: 60, leech: 10, suspended: 20 } : { fresh: 8000, due: 600, leech: 200, suspended: 400 }
  for (const [what, n] of Object.entries(shares)) for (let i = 0; i < n; i++) plan.push(what)
  while (plan.length < total) plan.push('known')
  for (let i = plan.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [plan[i], plan[j]] = [plan[j], plan[i]] }
  // A leech: lapsed 8 to 12 times over the year; half of them due again now (missed two days ago).
  const history = (what, leechDue) => {
    const at = (daysAgo) => now - daysAgo * DAY - between(0, 12) * 3600000
    if (what === 'due') { const first = between(200, 360); return rand() < 0.2 ? [[at(first), 3], [at(first - 20), 3], [at(2), 1]] : [[at(first), 3], [at(first - 4), 3]] }
    if (what === 'leech') {
      const out = []
      let day = between(300, 360)
      for (let lapse = between(8, 12); lapse > 0; lapse--) (out.push([at(day), 3], [at(day - 3), 1])), (day -= between(15, 25))
      return leechDue ? [...out, [at(2), 1]] : [...out, [at(Math.max(day, 50)), 3], [at(40), 3], [at(20), 3], [at(between(1, 3)), 3]]
    }
    // Known: four good answers spread over the year, the last a few days ago, so it is due later.
    const last = between(1, 6)
    const third = last + between(15, 40)
    const second = third + between(10, 30)
    return [[at(second + between(5, 20)), 3], [at(second), 3], [at(third), 3], [at(last), 3]]
  }
  let leechDue = 0
  let n = 0
  let nid = made
  const put = (deckId, deckName, ords, fields, mid, tags) => {
    nid += between(1, 60000)
    addNote.run(nid, `rs${nid}`, mid, ` ${tags.join(' ')} `, fields.join('\x1f'))
    for (const ord of ords) {
      if (n >= total) return
      const what = plan[n++]
      cid += 1
      addCard.run(cid, nid, deckId, ord, what === 'suspended' ? -1 : 0)
      said.cards += 1
      const deckTag = tagWord(deckName)
      said.byDeck.set(deckTag, (said.byDeck.get(deckTag) ?? 0) + 1)
      for (const one of new Set([deckTag, ...tags.map(tagWord)])) said.byTag.set(one, (said.byTag.get(one) ?? 0) + 1)
      if (fields[0].toLowerCase().includes(said.word)) said.withWord += 1
      if (what === 'fresh') { said.fresh += 1; continue }
      const thisLeechDue = what === 'leech' && leechDue < shares.leech / 2 && ++leechDue
      const reviews = history(what === 'suspended' ? 'known' : what, thisLeechDue)
      for (const [when, ease] of reviews) addReview.run(reviewId(when), cid, ease, 1, between(3000, 20000), ease === 1 ? 2 : 1)
      said.reviewed += 1
      said.reviews += reviews.length
      if (what === 'leech') said.leeches += 1
      if (what === 'suspended') said.suspended += 1
      if (what === 'due' || thisLeechDue) said.due += 1
    }
  }
  anki.exec('begin')
  if (lang) {
    const SYL = ['ka', 'ki', 'ku', 'ke', 'ko', 'sa', 'shi', 'su', 'ta', 'chi', 'tsu', 'te', 'to', 'na', 'ni', 'no', 'ha', 'hi', 'fu', 'ma', 'mi', 'mu', 'ya', 'yo', 'ra', 'ri', 'ru', 're', 'wa', 'n']
    const GLOSS = ['river', 'mountain', 'to eat', 'to read', 'quiet', 'teacher', 'station', 'tomorrow', 'expensive', 'umbrella', 'to wait', 'weather', 'library', 'cheap', 'morning', 'friend', 'to walk', 'window', 'yesterday', 'busy']
    for (let i = 0; n < total; i++) {
      const word = Array.from({ length: between(2, 4) }, () => pick(SYL)).join('')
      put(leaves[0][0], leaves[0][1], [0], [`${word}${i % 7 === 0 ? ` (as in "${word} no ${pick(SYL)}${pick(SYL)}")` : ''}`, `${pick(GLOSS)}${rand() < 0.3 ? `; also ${pick(GLOSS)}` : ''}`], 10, ['Japanese::Vocab'])
    }
  } else {
    // 7,000 cloze notes making 18,000 cards (4,000 with two blanks, 2,000 with three, 1,000 with four), then 12,000 basic.
    const clozeNotes = [...Array(4000).fill(2), ...Array(2000).fill(3), ...Array(1000).fill(4)]
    const leafFor = () => leaves[Math.floor(Math.pow(rand(), 1.6) * leaves.length)]
    const tagsFor = (name) => { const [, step, subject, topic] = name.split('::'); return [`AK_${step}_v12::${subject}::${topic}`, ...(rand() < 0.4 ? [`Bootcamp::${subject}`] : []), ...(rand() < 0.1 ? ['AK_Original_Decks::Zanki'] : [])] }
    for (const blanks of clozeNotes) { const [id, name] = leafFor(); put(id, name, Array.from({ length: blanks }, (_, k) => k), [cloze(blanks), rand() < 0.5 ? pick(EXTRAS) : ''], 12, tagsFor(name)) }
    for (let i = 0; n < total; i++) {
      const [id, name] = leafFor()
      let front = question()
      // 300 cards with a small picture (each its own bytes, as each image in a real deck is).
      if (i % 40 === 0 && said.pictures < 300) {
        const index = said.pictures++
        media[index] = `rs-figure-${index}.png`
        files[index] = Buffer.concat([PNG, Buffer.from(`rs${index}`)])
        front += `<br><img src="rs-figure-${index}.png">`
      }
      put(id, name, [0], [front, `${pick(TERMS)}<br>${pick(EXTRAS)}`], 10, tagsFor(name))
    }
  }
  anki.exec('commit')
  anki.close()
  writeFileSync(file, zipSync({ 'collection.anki2': readFileSync(sqlite), media: Buffer.from(JSON.stringify(media)), ...Object.fromEntries(Object.entries(files)) }))
  rmSync(dir, { recursive: true, force: true })
  return said
}

// ---------------------------------------------------------------------------------------------------------------
const work = mkdtempSync(join(tmpdir(), 'review-scale-apkg-'))
const LANG = PART === 'lang'
const deckFile = join(work, LANG ? 'Japanese.apkg' : 'AnKingMed.apkg')
const t0 = Date.now()
const deck = makeDeck(deckFile, LANG ? 'lang' : 'med')
console.log(`NOTE  fixture: ${deck.cards} cards, ${deck.due} due, ${deck.fresh} never studied, ${deck.leeches} leeches, ${deck.suspended} suspended, ${deck.pictures} pictures, ${deck.reviews} past reviews, ${deck.deckNames.length} decks with cards, made in ${Date.now() - t0} ms`)

const times = []
const TIMES = (step, ms, budget) => { times.push({ step, ms, budget }); console.log(`TIMES ${step} ${ms}`) }
const num = (text) => Number(String(text ?? '').replace(/[^\d]/g, '') || NaN)
const fmt = (n) => n.toLocaleString('en-GB')

const c = await sandbox({ width: 1300, height: 860 })
const { h, go, send } = c
/**
 * Home, timed: sandbox-lib's go('home') gives a page 5 seconds, then says "never came; on show instead: home", since
 * Home is in the page from the first frame but out of sight until every one of its reads is in (page-swap.tsx). Here
 * the wait is how long it really took, up to 15 s, read on every frame.
 */
/**
 * The pages that waited out their limit (1.5 s, lib/reads-in.tsx) and what each still waited on, since the last look,
 * and the parts that let their page go last: what a slow page held for, by name.
 */
let heldSince = 0
const heldPages = async (what) => {
  const { held, last, now } = await inPage((since) => ({
    held: (window.haligtreeHeld ?? []).filter((one) => one.at >= since),
    last: (window.haligtreeLetGo ?? []).filter((one) => one.at >= since).slice(-4),
    now: Math.round(performance.now())
  }), heldSince)
  heldSince = now
  for (const one of held) console.log(`  (${what}: a page waited out its limit: ${one.page.slice(0, 120)}${one.self ? ', on its own reads' : ''}; still waiting on ${one.waiting.map((part) => part.slice(0, 100)).join(' | ') || 'nothing'})`)
  for (const one of last) console.log(`  (${what}: let go at ${one.at} ms by ${one.part.slice(0, 140)})`)
}
const toHome = async (step) => {
  heldSince = await inPage(() => Math.round(performance.now()))
  // What main had in hand while Home was waited for (an ask on the reading thread, a file, a job), sampled every 50 ms.
  await c.electron.evaluate(() => {
    const held = (globalThis.__held = new Map())
    let n = 0
    globalThis.__holding = setInterval(() => {
      if (++n > 300) return clearInterval(globalThis.__holding)
      for (const one of globalThis.mainStalls?.().running ?? []) held.set(one.name, Math.max(held.get(one.name) ?? 0, one.seconds))
    }, 50)
  })
  const ms = await until(() => send('view', 'home'), () => [...document.querySelectorAll('[data-page="home"]')].some((one) => one.checkVisibility({ visibilityProperty: true })), 15000)
  const held = await c.electron.evaluate(() => (clearInterval(globalThis.__holding), [...globalThis.__held].filter(([, s]) => s >= 0.3).sort((a, b) => b[1] - a[1])))
  for (const [name, seconds] of held) console.log(`  (while Home was waited for, ${step}: ${name} in hand ${seconds} s)`)
  await heldPages(`Home, ${step}`)
  TIMES(`Home on show, ${step}`, ms, 1000)
  await wait(400)
  return ms
}
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => { if (SHOTS) await h.screenshot({ path: join(SHOTS, `review-scale-${PART}-${name}.png`) }).catch(() => {}) }
/** A check that takes a picture when it fails. */
const verify = async (name, ok, detail = '') => { if (!check(name, ok, detail)) await shot(`fail-${name.replace(/[^a-z0-9]+/gi, '-').slice(0, 60)}`) ; return !!ok }

// --- in the window: a frame meter (the longest gap between painted frames) and a ping to main (the longest a round
// trip to the main process takes: main busy means clicks, menus and the window itself stop answering).
await h.evaluate(() => {
  window.__rs = {
    frames: null,
    ping: null,
    meter() {
      const m = { on: true, max: 0, n: 0, over: 0, last: performance.now() }
      const tick = (t) => { if (!m.on || m.n > 200000) return; const gap = t - m.last; m.last = t; m.n += 1; if (gap > m.max) m.max = gap; if (gap > 50) m.over += 1; requestAnimationFrame(tick) }
      requestAnimationFrame((t) => ((m.last = t), requestAnimationFrame(tick)))
      this.frames = m
    },
    stop() { const m = this.frames; if (!m) return { max: 0, n: 0, over: 0 }; m.on = false; return { max: Math.round(m.max), n: m.n, over: m.over } },
    pinging() {
      const p = { on: true, max: 0, n: 0 }
      const loop = async () => {
        while (p.on && p.n < 6000) {
          const t = performance.now()
          await window.api.haligtree('sandbox:state').catch(() => null)
          const took = performance.now() - t
          if (took > p.max) p.max = took
          p.n += 1
          await new Promise((done) => setTimeout(done, 50))
        }
      }
      void loop()
      this.ping = p
    },
    unping() { const p = this.ping; if (!p) return { max: 0, n: 0 }; p.on = false; return { max: Math.round(p.max), n: p.n } },
    // Where a press's time goes: when each key reached the page (it comes through main, so main busy holds it), and
    // the page's own long tasks (its work holding the next frame).
    keys: [],
    tasks: [],
    watch() {
      if (this.watching) return
      this.watching = true
      window.addEventListener('keydown', (event) => this.keys.push({ key: event.key, at: performance.now() }), true)
      try { new PerformanceObserver((list) => { for (const one of list.getEntries()) this.tasks.push({ at: one.startTime, ms: one.duration }) }).observe({ type: 'longtask', buffered: false }) } catch {}
      // Frames that took long, drawing included (a long task counts only the script): style, layout and paint too.
      try { new PerformanceObserver((list) => { for (const one of list.getEntries()) this.longFrames.push({ at: one.startTime, ms: one.duration, render: one.renderStart ? one.startTime + one.duration - one.renderStart : 0 }) }).observe({ type: 'long-animation-frame', buffered: false }) } catch {}
      // When what the press waits for came into the page, seen from inside it (not through Playwright), and the frame
      // after that: `expect` names it before the press.
      new MutationObserver(() => {
        const want = this.want
        if (!want || want.at) return
        let ok = false
        try { ok = want.cond() } catch {}
        if (!ok) return
        want.at = performance.now()
        requestAnimationFrame(() => requestAnimationFrame(() => { want.painted = performance.now() }))
      }).observe(document.body, { childList: true, subtree: true, characterData: true })
      // The answer's beam's stylesheets put in or taken out, anywhere in the window (the head too).
      const isStyle = (node) => node.nodeName === 'STYLE' && node.textContent.includes('[data-beam')
      new MutationObserver((list) => {
        for (const one of list) {
          for (const node of one.addedNodes) if (isStyle(node)) this.styles.added += 1
          for (const node of one.removedNodes) if (isStyle(node)) this.styles.removed += 1
        }
      }).observe(document.documentElement, { childList: true, subtree: true })
    },
    styles: { added: 0, removed: 0 },
    longFrames: [],
    want: null,
    /** Once what the press waited for is painted (at most a second): read before `since`, or its paint is not in yet. */
    painted() { return new Promise((done) => { const from = performance.now(); const tick = () => (!this.want?.at || this.want.painted || performance.now() - from > 1000 ? done() : requestAnimationFrame(tick)); tick() }) },
    /** What the next press waits for, as a function's source: watched for inside the page from now. */
    expect(cond) { this.want = { cond: (0, eval)(`(${cond})`), at: 0, painted: 0 } },
    /** Since t0: how long the key took to reach the page, and the page's longest task. */
    since(key) {
      const t0 = this.t0
      const came = this.keys.find((one) => one.at >= t0 && one.key === key)
      const tasks = this.tasks.filter((one) => one.at + one.ms >= t0)
      const shown = this.want?.at ? this.want : null
      const frames = this.longFrames.filter((one) => one.at + one.ms >= t0)
      return { key: came ? Math.round(came.at - t0) : -1, task: Math.round(Math.max(0, ...tasks.map((one) => one.ms))), tasks: tasks.length,
        inPage: shown && came ? Math.round(shown.at - came.at) : -1, painted: shown?.painted && came ? Math.round(shown.painted - came.at) : -1,
        frame: Math.round(Math.max(0, ...frames.map((one) => one.ms))), render: Math.round(Math.max(0, ...frames.map((one) => one.render))),
        sheets: document.querySelectorAll('[data-review-sheet]').length }
    }
  }
})
/** The walk's own pictures wait while something is timed: each takes the window's thread for up to a tenth of a second. */
let timing = 0
const timed = async (run) => {
  if (!timing++) await c.holdFrames(true)
  try { return await run() } finally { if (!--timing) await c.holdFrames(false) }
}
const meter = async () => { timing++; await c.holdFrames(true); return h.evaluate(() => window.__rs.meter()) }
const meterStop = async () => { const got = await h.evaluate(() => window.__rs.stop()); if (!--timing) await c.holdFrames(false); return got }
/**
 * Time from now until `cond` (a function run in the window) holds, read on every painted frame: `act` is what the
 * person does (run after the clock starts). -1 when it never held within `timeout`.
 */
const until = (act, cond, timeout = 15000) => timed(async () => {
  await h.evaluate(() => { window.__rs.t0 = performance.now() })
  await act()
  return h.evaluate(`new Promise((resolve) => { const cond = ${cond.toString()}; const tick = () => { let ok = false; try { ok = cond() } catch {} if (ok) return resolve(Math.round(performance.now() - window.__rs.t0)); if (performance.now() - window.__rs.t0 > ${timeout}) return resolve(-1); requestAnimationFrame(tick) }; tick() })`)
})
const inPage = (fn, arg) => h.evaluate(fn, arg)
const heap = () => h.evaluate(() => Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576))
const nodes = () => h.evaluate(() => document.getElementsByTagName('*').length)
/** The page's scrolling box around `selector`. */
const scrollerOf = (selector) => inPage((selector) => {
  for (let el = document.querySelector(selector); el; el = el.parentElement) {
    const style = getComputedStyle(el)
    if (/(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 4) { el.setAttribute('data-rs-scroller', ''); return true }
  }
  return false
}, selector)
/** A fast fling to the bottom of what is loaded, read on every frame: 900 px a frame, at most 600 frames. */
const fling = (down = true) => timed(() => inPage((down) => new Promise((resolve) => {
  const box = document.querySelector('[data-rs-scroller]')
  if (!box) return resolve({ max: -1 })
  let last = performance.now(), max = 0, frames = 0
  const step = (t) => {
    const gap = t - last; last = t; if (frames > 1 && gap > max) max = gap
    box.scrollTop += down ? 900 : -900
    frames += 1
    const end = down ? box.scrollTop + box.clientHeight >= box.scrollHeight - 2 : box.scrollTop <= 0
    if (end || frames > 600) return resolve({ max: Math.round(max), frames, top: Math.round(box.scrollTop), height: box.scrollHeight })
    requestAnimationFrame(step)
  }
  requestAnimationFrame((t) => ((last = t), requestAnimationFrame(step)))
}), down))

// Review's own words, read off the screen.
const cardCounts = () => inPage(() => {
  const text = document.querySelector('[data-card-counts]')?.textContent ?? ''
  const n = (s) => Number(String(s ?? '').replace(/[^\d]/g, '') || NaN)
  const of = /([\d,]+) of ([\d,]+) cards/.exec(text)
  return { due: n(/([\d,]+) due now/.exec(text)?.[1]), shown: n(of?.[1]), all: n(of?.[2]), text: text.slice(0, 200) }
})
const deckRow = (key) => inPage((key) => {
  const row = document.querySelector(`[data-deck-row="${CSS.escape(key)}"]`)
  if (!row) return null
  const cells = [...row.children].map((one) => one.textContent.trim())
  const n = (s) => Number(String(s ?? '').replace(/[^\d]/g, '') || NaN)
  return { name: cells[0], due: n(cells[1]), fresh: n(cells[2]), cards: n(cells[3]), left: Math.round(row.firstElementChild?.firstElementChild?.getBoundingClientRect().left ?? 0) }
}, key)
const tab = (words) => inPage((words) => [...document.querySelectorAll('[data-chips="review"] button')].find((one) => one.textContent.trim().startsWith(words))?.click(), words)
const asked = () => inPage(() => document.querySelector('[data-review-sheet] h2')?.textContent.trim() ?? '')

/** The person opens All cards (Review first, from the sidebar's row or the view). */
async function allCards() {
  await go('review')
  const ms = await until(() => tab('All cards'), () => document.querySelectorAll('[data-card-list] [data-pick]').length > 0 && !!document.querySelector('[data-card-counts]'), 20000)
  return ms
}

/** The deck dropped on the window, the sheet answered as its owner answers it, timed to the notice. */
// QA_PROFILE=1 with QA_SHOTS: main's work and the reading thread's, from "Bring them in" (importDeck) until Review's decks
// are drawn (review-scale-import-main.cpuprofile, review-scale-import-thread.cpuprofile): what held main, and what Home
// waited on. Started in one place and stopped in another, so named here, where both see it.
const profileImport = !!(process.env.QA_PROFILE && SHOTS) && (PART === 'import' || LANG)
async function importDeck() {
  // The person's own export: their past reviews are theirs, and they want every card in play now.
  // Dropped as the window gets a drop outside a note: the file:// visit it starts, which main turns away and imports
  // (index.ts guard). Handed to main as that visit, not started in the page: a visit started in the page and turned
  // away left Playwright waiting for it to finish, so every later locator click and wait hung 30 s, and go('home')
  // said "the home page never came; on show instead: home".
  const ask = await until(() => c.electron.evaluate(({ BrowserWindow }, url) => {
    const page = BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes('view=home'))?.webContents
    page?.emit('will-navigate', { preventDefault() {}, defaultPrevented: false }, url)
  }, `file://${deckFile}`),
    () => !!document.querySelector('[data-apkg-ask] [data-apkg-go]') && getComputedStyle(document.querySelector('[data-apkg-ask] [role="dialog"]')).opacity === '1', 60000)
  TIMES('import: dropped to the sheet asking', ask)
  const sheet = await inPage(() => document.querySelector('[data-apkg-ask]')?.textContent ?? '')
  await shot('import-ask')
  // Its button is on screen: a deck of 411 topics had every one of their names read out over it, past the window's foot (24 Dec).
  const go = await inPage(() => { const r = document.querySelector('[data-apkg-go]').getBoundingClientRect(); return { foot: Math.round(r.bottom), window: innerHeight } })
  check('a deck of hundreds of topics is asked about on one screen, “Bring them in” in sight', go.foot <= go.window, JSON.stringify(go))
  await inPage(() => document.querySelector('[data-apkg-option="keep"]')?.click())
  await inPage(() => document.querySelector('[data-apkg-option="all"]')?.click())
  await wait(300)
  await meter()
  await inPage(() => window.__rs.pinging())
  if (profileImport) await c.electron.evaluate(() => Promise.all([globalThis.mainProfile?.(true), globalThis.readerProfile?.(true)]))
  const ms = await until(() => inPage(() => document.querySelector('[data-apkg-go]')?.click()), () => !!document.querySelector('[data-import-done]'), 180000)
  const frames = await meterStop()
  const ping = await inPage(() => window.__rs.unping())
  TIMES('import: "Bring them in" to the notice', ms, 60000)
  TIMES('import: longest frame gap in the window', frames.max, 1000)
  TIMES('import: longest wait on the main process', ping.max, 1000)
  await wait(700)
  const notice = await inPage(() => document.querySelector('[data-import-done]')?.textContent ?? '')
  await shot('import-notice')
  return { ask, ms, frames, ping, notice, sheet }
}
const closeNotice = async () => { await h.keyboard.press('Escape'); for (let i = 0; i < 30 && (await inPage(() => !!document.querySelector('[data-import-done]'))); i++) await wait(100) }

try {
  // ---- the baseline the sandbox already holds, read off All cards before anything comes in
  await allCards()
  const before = await cardCounts()
  console.log(`NOTE  before the import: ${before.text}`)

  const imported = await importDeck()
  const who = LANG ? 'a language learner with 1,500 cards' : 'a med student with 30,000 cards'
  await verify(`${who} imports the deck in under a minute (${fmt(imported.ms)} ms)`, imported.ms > 0 && imported.ms < 60000, imported.ms)
  await verify(`while ${LANG ? '1,500' : '30,000'} cards come in, the window never stops answering for over a second (frames ${imported.frames.max} ms, main ${imported.ping.max} ms over ${imported.ping.n} pings)`,
    imported.frames.max < 1000 && imported.ping.max < 1000, JSON.stringify({ frames: imported.frames, ping: imported.ping }))
  await verify(`the sheet asks about the past reviews of ${fmt(deck.reviewed)} cards`, new RegExp(`past reviews for ${fmt(deck.reviewed)} cards`).test(imported.sheet), imported.sheet.slice(0, 300))
  await verify(`the notice says ${fmt(deck.cards)} cards came in${deck.pictures ? `, with ${deck.pictures} pictures` : ''}`,
    new RegExp(`^${fmt(deck.cards)} cards are in`).test(imported.notice) && (!deck.pictures || new RegExp(`${deck.pictures} pictures`).test(imported.notice)), imported.notice.slice(0, 300))
  await closeNotice()

  if (PART === 'import' || LANG) {
    // ---- Review from the sidebar: the decks drawn, then the cards
    const afterImport = await c.electron.evaluate(() => Date.now())
    await toHome('after the import')
    await meter()
    heldSince = await inPage(() => Math.round(performance.now()))
    const side = h.locator('aside').locator('button, [role="button"], a, [data-row]', { hasText: /^Review/ }).first()
    const fromSide = await until(async () => { if (await side.count()) await side.click(); else await go('review') },
      (() => !!document.querySelector('[data-deck-list] [data-deck-row]')?.checkVisibility({ visibilityProperty: true })), 15000)
    const opening = await meterStop()
    await heldPages('Review from the sidebar')
    TIMES('Review from the sidebar to its decks drawn', fromSide, 1000)
    if (profileImport) {
      const [mainSaid, threadSaid] = await c.electron.evaluate(() => Promise.all([globalThis.mainProfile?.(false), globalThis.readerProfile?.(false)]))
      if (mainSaid?.profile) writeFileSync(join(SHOTS, 'review-scale-import-main.cpuprofile'), JSON.stringify(mainSaid.profile))
      if (threadSaid) writeFileSync(join(SHOTS, 'review-scale-import-thread.cpuprofile'), JSON.stringify(threadSaid))
    }
    TIMES('Review opening: longest frame gap', opening.max, 200)
    // What held main while Home and then Review were waited for: each read they ask goes through it.
    for (const one of await c.electron.evaluate((since) => globalThis.mainStalls?.().slow.filter((one) => one.at >= since && one.ms >= 100) ?? [], afterImport)) console.log(`  (after the import, main held its thread ${one.ms} ms: ${one.name})`)
    // And the asks answered late (waiting on the reading thread or a file, main free meanwhile), slowest this run.
    for (const one of await c.electron.evaluate(() => (globalThis.mainStalls?.().rows ?? []).filter((one) => one.waited >= 500).sort((a, b) => b.waited - a.waited).slice(0, 12))) console.log(`  (an ask answered after ${one.waited} ms at worst this run: ${one.name}, ${one.calls} calls)`)
    await verify(`${who} opens Review from the sidebar and sees the decks within a second (${fromSide} ms)`, fromSide > 0 && fromSide < 1000, fromSide)
    await shot('review-decks')
    const shelf = await deckRow(LANG ? 'Japanese 1.5k' : TOP)
    await verify(`the deck's row says ${fmt(deck.cards)} cards, about ${deck.due} due (said: ${shelf?.cards} cards, ${shelf?.due} due)`,
      !!shelf && shelf.cards === deck.cards && shelf.due >= deck.due * 0.7 && shelf.due <= deck.due * 1.6, JSON.stringify(shelf))
    await meter()
    const clicked = await inPage(() => performance.now())
    const cardsMs = await until(() => tab('All cards'), () => !!document.querySelector('[data-card-list] [data-pick]')?.checkVisibility({ visibilityProperty: true }) && /of [\d,]+ cards/.test(document.querySelector('[data-card-counts]')?.textContent ?? ''), 20000)
    const cardsFrames = await meterStop()
    TIMES('All cards: first cards drawn', cardsMs, 1000)
    TIMES('All cards opening: longest frame gap', cardsFrames.max, 200)
    // Where the wait went, by the marks the card browser sets (card-browser.tsx, card-shelves.tsx): asked to came is the
    // reading thread's read, main and the 30,000 cards sent over; came to the first run drawn is the window's own work.
    // Only the marks of this opening: the ones before it are the look at All cards before the import. A step not reached says -1.
    const marks = await inPage((clicked) => Object.fromEntries(['cards:asked', 'cards:came', 'cards:first-run'].map((name) => [name, performance.getEntriesByName(name).find((one) => one.startTime >= clicked)?.startTime ?? -1])), clicked)
    const part = (from, to) => (marks[from] < 0 || marks[to] < 0 ? -1 : Math.round(marks[to] - marks[from]))
    TIMES('All cards: asked to the cards come (thread, main, sending)', part('cards:asked', 'cards:came'))
    TIMES('All cards: cards come to the first run drawn (the window)', part('cards:came', 'cards:first-run'))
    await verify(`${who} opens All cards and sees cards within a second (${cardsMs} ms)`, cardsMs > 0 && cardsMs < 1000, cardsMs)
    const after = await cardCounts()
    await verify(`All cards counts every card: ${fmt(before.all + deck.cards)} (said ${fmt(after.all)})`, after.all === before.all + deck.cards, after.text)
    await verify(`All cards says about ${deck.due} more due now (${fmt(after.due - before.due)} more)`, after.due - before.due >= deck.due * 0.7 && after.due - before.due <= deck.due * 1.6, `${before.due} before, ${after.due} after`)
    await shot('all-cards')
  }

  if (PART === 'cards' || LANG) {
    // ---- All cards: a fast scroll, "Show more", the deck chips, a deep deck, search, every sort, ⌘A, right-click, the grid
    if (!LANG) await allCards()
    const heapBefore = await heap()
    const nodesBefore = await nodes()
    await scrollerOf('[data-card-list]')
    const firstFling = await fling(true)
    TIMES('All cards: fast scroll to the end of what is loaded, longest frame gap', firstFling.max, 200)
    await verify(`scrolling the first ${fmt(await inPage(() => document.querySelectorAll('[data-card-list] [data-pick]').length))} cards fast never stalls over 200 ms (${firstFling.max} ms over ${firstFling.frames} frames)`, firstFling.max >= 0 && firstFling.max < 200, JSON.stringify(firstFling))
    const presses = []
    // How far under the window's foot "Show more" lay each time the list had been flung to its end: a list whose undrawn
    // part is guessed too short grows as you come to it, and its end is not where you stopped.
    const under = []
    for (let i = 0; i < (LANG ? 3 : 6); i++) {
      // The list is drawn near the screen, in runs of 24 (card-shelves.tsx Windowed): the press counts once more cards
      // are drawn from the run the old end was in onward, where the person is looking. (The old end's run fills up
      // first: waiting for the next run alone missed every press whose new cards all fell into it.)
      const runs = await inPage(() => document.querySelectorAll('[data-card-list] [data-card-run]').length)
      const rows = runs * 24
      const tail = `() => [...document.querySelectorAll('[data-card-list] [data-card-run]')].slice(${Math.max(0, runs - 1)}).reduce((n, run) => n + run.querySelectorAll('[data-pick]').length, 0)`
      const drawnBefore = await inPage(`(${tail})()`)
      if (!(await inPage(() => !!document.querySelector('[data-card-more]')))) break
      under.push(await inPage(() => Math.max(0, Math.round(document.querySelector('[data-card-more]').getBoundingClientRect().bottom - document.querySelector('[data-rs-scroller]').getBoundingClientRect().bottom))))
      const ms = await until(() => inPage(() => document.querySelector('[data-card-more]')?.click()), `() => (${tail})() > ${drawnBefore}`, 10000)
      presses.push(ms)
      TIMES(`All cards: "Show more" press ${i + 1} (${rows} rows on show)`, ms, 300)
      const again = await fling(true)
      TIMES(`All cards: fast scroll after "Show more" ${i + 1}, longest frame gap`, again.max, 200)
      if (again.max >= 200) await verify(`scrolling after "Show more" ${i + 1} never stalls over 200 ms`, false, JSON.stringify(again))
    }
    await verify(`every "Show more" press answers within 300 ms (${presses.join(', ')} ms)`, presses.length > 0 && presses.every((one) => one > 0 && one < 300), JSON.stringify(presses))
    await verify(`…and it is on show each time the list has been flung to its end (${under.join(', ')} px under the foot)`, under.length > 0 && under.every((one) => one === 0), JSON.stringify(under))
    const heapAfter = await heap()
    const nodesAfter = await nodes()
    TIMES('All cards: JS heap before scrolling (MB)', heapBefore)
    TIMES('All cards: JS heap after scrolling and "Show more" (MB)', heapAfter)
    TIMES('All cards: page nodes before', nodesBefore)
    TIMES('All cards: page nodes after', nodesAfter)
    await verify(`after scrolling and "Show more", the page holds under 40,000 nodes (${fmt(nodesAfter)}) and its memory stays under 600 MB (${heapAfter} MB)`, nodesAfter < 40000 && heapAfter < 600, `${nodesBefore} to ${nodesAfter} nodes, ${heapBefore} to ${heapAfter} MB`)
    await shot('all-cards-scrolled')
    await inPage(() => { const box = document.querySelector('[data-rs-scroller]'); if (box) box.scrollTop = 0 })
    await wait(400)

    // The deck chips: one row that slides sideways, never a wall that pushes the cards off the screen.
    const chips = await inPage(() => {
      const row = document.querySelector('[data-card-browser] button[data-chip=""]')?.parentElement
      const first = document.querySelector('[data-card-list] [data-pick]')?.getBoundingClientRect()
      if (!row) return null
      const box = row.getBoundingClientRect()
      return { chips: row.querySelectorAll('button[data-chip]').length, tall: Math.round(box.height), wide: row.scrollWidth > row.clientWidth + 1, overflow: getComputedStyle(row).overflowX, firstCard: first ? Math.round(first.top) : null, window: innerHeight }
    })
    await verify(`with ${LANG ? 'one deck' : '411 decks'}, the deck chips stay one line and the first card is still in the top half of the window (${JSON.stringify(chips)})`,
      !!chips && chips.tall <= 44 && chips.firstCard !== null && chips.firstCard < chips.window / 2, JSON.stringify(chips))

    if (!LANG) {
      // A deep deck, from the Deck filter in Display (F): every deck is there; the one picked shows only its cards.
      const deep = tagWord(`${TOP}::Step2::Renal::Pharmacology`)
      const want = deck.byDeck.get(deep) ?? 0
      await inPage(() => document.activeElement?.blur())
      const panel = await until(() => h.keyboard.press('f'), () => [...document.querySelectorAll('[data-slot="popover-content"], [data-slot="sheet-content"], [role="dialog"]')].some((one) => /Filter/.test(one.textContent) && /Deck/.test(one.textContent)), 5000)
      TIMES('Display (F) opened', panel, 300)
      const deckField = await inPage(() => {
        const label = [...document.querySelectorAll('[data-slot="popover-content"] *, [data-slot="sheet-content"] *, [role="dialog"] *')].find((one) => one.children.length === 0 && one.textContent.trim() === 'Deck')
        const row = label?.closest('div:has(button)')
        const button = row?.querySelector('button')
        if (button) button.setAttribute('data-rs-deck-field', '')
        return !!button
      })
      let options = 0
      let menuFits = null
      if (deckField) {
        // The Deck filter opens on its tree, folded to the top decks, a search at its top (display.tsx Pick): a med
        // student types a few letters of the deck they want, never reads 780 rows.
        // Opened on keys, as a med student flying through Display does: focus the field, ⏎. (A pointer click here sat
        // 30 s in Playwright's wait for a navigation that never came; the frames show the panel open and still.)
        const opened = await until(async () => { await inPage(() => document.querySelector('[data-rs-deck-field]')?.focus()); await h.keyboard.press('Enter') }, () => !!document.querySelector('[data-pick-search]') && document.querySelectorAll('[data-pick-level]').length > 0, 8000)
        TIMES('Display: the Deck filter\'s menu opened', opened, 300)
        ;({ options, menuFits } = await inPage(() => {
          const menu = document.querySelector('[data-pick-search]')?.closest('[role="menu"]')
          const box = menu?.getBoundingClientRect()
          return { options: document.querySelectorAll('[data-pick-level]').length, menuFits: !!box && box.bottom <= innerHeight + 1 && box.top >= -1 }
        }))
        await shot('deck-filter-menu')
        await verify(`the Deck filter opens as a folded tree of top decks (${options} rows, not a wall of 780) with a search, inside the window`, options > 0 && options < 60 && menuFits, JSON.stringify({ options, menuFits, opened }))
        await h.keyboard.type('step2 renal pharm', { delay: 40 })
        const key = deep.replace(/[^a-z0-9]/g, '')
        const typedTo = await until(async () => {}, `() => [...document.querySelectorAll('[role="menuitemcheckbox"]')].some((item) => item.textContent.toLowerCase().replace(/[^a-z0-9]/g, '').endsWith(${JSON.stringify(key)}))`, 3000)
        TIMES('Display: "step2 renal pharm" typed to its deck shown', typedTo, 300)
        await verify(`typing "step2 renal pharm" in the Deck filter finds AnKingMed › Step2 › Renal › Pharmacology by its whole path (${typedTo} ms)`, typedTo >= 0 && typedTo < 300, String(typedTo))
        const pickedDeep = await until(() => inPage((key) => {
          const flat = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
          const one = [...document.querySelectorAll('[role="menuitemcheckbox"]')].find((item) => flat(item.textContent) === key || flat(item.textContent).endsWith(key))
          one?.scrollIntoView({ block: 'center' })
          one?.click()
        }, key), `() => /in the deck/.test(document.querySelector('[data-card-counts]')?.textContent ?? '') || Number(((/([\\d,]+) of ([\\d,]+) cards/.exec(document.querySelector('[data-card-counts]')?.textContent ?? '') ?? [])[1] ?? '0').replace(/,/g, '')) === ${want}`, 8000)
        TIMES('Display: a deep deck picked to its cards shown', pickedDeep, 300)
        await h.keyboard.press('Escape'); await wait(200); await h.keyboard.press('Escape'); await wait(400)
        const only = await cardCounts()
        const decksShown = await inPage(() => [...document.querySelectorAll('[data-card-list] [data-card-decks]')].slice(0, 40).map((one) => one.textContent.toLowerCase().replace(/[^a-z0-9]/g, '')))
        await verify(`picking AnKingMed › Step2 › Renal › Pharmacology shows its ${want} cards and only them (said ${only.shown}; rows ${decksShown.length})`,
          only.shown === want && decksShown.length > 0 && decksShown.every((one) => one.includes('renal') && one.includes('pharmacology')), `${only.text} | ${decksShown.slice(0, 3).join(' | ')}`)
        await shot('deep-deck')
        // Reset all, from the same panel.
        await h.keyboard.press('f'); await wait(400)
        await inPage(() => [...document.querySelectorAll('button')].find((one) => one.textContent.trim() === 'Reset all')?.click())
        await h.keyboard.press('Escape'); await wait(500)
      } else await verify('Display (F) has a Deck filter', false, 'no Deck field found in the panel')

      // Search: a word only question frames hold, typed as a person types it.
      const field = h.locator('[data-card-browser] input, input[placeholder="Search cards"], input[placeholder="Search"]').first()
      await field.click()
      await meter()
      await h.keyboard.type('Valsalva', { delay: 60 })
      const found = await until(async () => {}, `() => Number(((/([\\d,]+) of ([\\d,]+) cards/.exec(document.querySelector('[data-card-counts]')?.textContent ?? '') ?? [])[1] ?? '-1').replace(/,/g, '')) === ${deck.withWord}`, 5000)
      const typing = await meterStop()
      TIMES('Search: last letter to the results', found, 300)
      TIMES('Search: longest frame gap while typing', typing.max, 200)
      const rows = await inPage(() => [...document.querySelectorAll('[data-card-list] [data-pick]')].slice(0, 30).map((one) => one.textContent))
      await verify(`searching "Valsalva" shows its ${deck.withWord} cards within 300 ms of the last letter (${found} ms), each holding the word, typing never stalling over 200 ms (${typing.max} ms)`,
        found >= 0 && found < 300 && typing.max < 200 && rows.length > 0 && rows.every((one) => /valsalva/i.test(one)), `${(await cardCounts()).text} | ${rows[0]?.slice(0, 80)}`)
      await shot('search')
      await field.click()
      await h.keyboard.press('Meta+a'); await h.keyboard.press('Backspace')
      const cleared = await until(async () => {}, `() => Number(((/([\\d,]+) of ([\\d,]+) cards/.exec(document.querySelector('[data-card-counts]')?.textContent ?? '') ?? [])[1] ?? '-1').replace(/,/g, '')) === ${before.all + deck.cards}`, 5000)
      TIMES('Search: cleared back to every card', cleared, 300)
      await inPage(() => document.activeElement?.blur())

      // Every sort, once: timed, and the first card right for it.
      await h.keyboard.press('f'); await wait(500)
      const sorts = await inPage(() => [...document.querySelectorAll('[data-sort-row]')].map((one) => one.getAttribute('data-sort-row')))
      await h.keyboard.press('Escape'); await wait(300)
      await verify(`Display (F) offers the orders a big deck needs (${sorts.join(', ')})`, ['due', 'hard', 'forgot', 'az'].every((one) => sorts.includes(one)), JSON.stringify(sorts))
      for (const sort of sorts) {
        await h.keyboard.press('f'); await wait(400)
        const firstBefore = await inPage(() => document.querySelector('[data-card-list] [data-pick]')?.getAttribute('data-pick'))
        const ms = await until(() => inPage((sort) => document.querySelector(`[data-sort-row="${sort}"] [role="menuitemradio"]`)?.click(), sort),
          `() => document.querySelector('[data-sort-row="${sort}"] [role="menuitemradio"]')?.getAttribute('aria-checked') === 'true' && document.querySelectorAll('[data-card-list] [data-pick]').length > 0`, 5000)
        await h.keyboard.press('Escape'); await wait(500)
        const top = await inPage(() => [...document.querySelectorAll('[data-card-list] [data-pick]')].slice(0, 2).map((one) => ({ text: one.textContent, stage: one.querySelector('[data-card-stage]')?.textContent ?? '', mark: one.querySelector('[data-card-needs]')?.textContent ?? '', question: one.querySelector('[data-table-lead] + *')?.textContent ?? '' })))
        TIMES(`Sort "${sort}"`, ms, 300)
        const right = {
          due: () => !/^new/i.test(top[0]?.stage ?? 'new'),
          hard: () => !/^new/i.test(top[0]?.stage ?? 'new'),
          forgot: () => /Forgotten (\d+)/.test(top[0]?.mark ?? '') && Number(/Forgotten (\d+)/.exec(top[0].mark)[1]) >= 8,
          az: () => top.length < 2 || top[0].question.localeCompare(top[1].question, undefined, { sensitivity: 'base', numeric: true }) <= 0
        }[sort]
        await verify(`sorting by "${sort}" answers within 300 ms (${ms} ms)${right ? ' and puts the right card first' : ''}`, ms >= 0 && ms < 300 && (!right || right()), JSON.stringify({ firstBefore, top: top.map((one) => one.text.slice(0, 80)) }))
      }
      // Back to the default order for what follows.
      await h.keyboard.press('f'); await wait(400)
      await inPage(() => document.querySelector('[data-sort-row="due"] [role="menuitemradio"]')?.click())
      await h.keyboard.press('Escape'); await wait(500)
    }

    // ⌘A on the list, then the right-click menu: everything picked, nothing stops.
    await inPage(() => document.activeElement?.blur())
    await h.keyboard.press('ArrowDown'); await wait(300)
    await meter()
    const pickedAll = await until(() => h.keyboard.press('Meta+a'), () => /[\d,]{4,}/.test(document.querySelector('[data-card-picked]')?.closest('div')?.textContent ?? '') || document.querySelectorAll('[data-card-list] [data-picked]').length > 150, 15000)
    const pickFrames = await meterStop()
    TIMES('⌘A on every card', pickedAll, 300)
    TIMES('⌘A: longest frame gap', pickFrames.max, 200)
    const bar = await inPage(() => document.querySelector('[data-card-picked]')?.closest('div')?.textContent.replace(/\s+/g, ' ').slice(0, 120) ?? '')
    await verify(`⌘A picks all ${fmt(before.all + deck.cards)} cards within 300 ms (${pickedAll} ms), the window never stuck over 200 ms (${pickFrames.max} ms)`, pickedAll >= 0 && pickedAll < 300 && pickFrames.max < 200, bar)
    await shot('picked-all')
    await meter()
    const menuMs = await until(() => inPage(() => {
      const row = document.querySelector('[data-card-list] [data-pick]')
      const box = row.getBoundingClientRect()
      row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: box.left + 40, clientY: box.top + box.height / 2, button: 2 }))
    }), () => document.querySelectorAll('[role="menuitem"]').length > 2, 10000)
    const menuFrames = await meterStop()
    const menuText = await inPage(() => [...document.querySelectorAll('[role="menuitem"]')].map((one) => one.textContent.trim()).join(' | '))
    TIMES('Right-click menu on every card picked', menuMs, 300)
    await verify(`right-click with every card picked opens its menu within 300 ms (${menuMs} ms), offering to pause all ${fmt(before.all + deck.cards)}`,
      menuMs >= 0 && menuMs < 300 && menuFrames.max < 300 && new RegExp(`Pause ${fmt(before.all + deck.cards)}`).test(menuText), menuText.slice(0, 300))
    await shot('picked-menu')
    await h.keyboard.press('Escape'); await wait(300)
    const unpick = await until(() => h.keyboard.press('Escape'), () => !document.querySelector('[data-card-list] [data-picked]'), 5000)
    TIMES('Esc lets every card go', unpick, 300)

    // The cards as cards: View as "Cards" (F), a fast scroll through the grid, "Turn all over", "Flip through".
    await h.keyboard.press('f'); await wait(500)
    await h.locator('[data-tile][aria-label="Cards"]').first().click({ timeout: 3000 }).catch((error) => console.log(`  ("Cards" not pressed: ${error.message.split('\n')[0]})`))
    await wait(300); await h.keyboard.press('Escape')
    const gridMs = await until(async () => {}, () => document.querySelectorAll('[data-card-grid] [data-pick]').length > 0, 8000)
    TIMES('View as Cards: the grid drawn', gridMs, 1000)
    await scrollerOf('[data-card-grid]')
    // QA_PROFILE=1 with QA_SHOTS: the window's own work from the fling to every card turned (review-scale-grid.cpuprofile).
    const gridWork = process.env.QA_PROFILE && SHOTS ? await h.context().newCDPSession(h) : null
    if (gridWork) { await gridWork.send('Profiler.enable'); await gridWork.send('Profiler.setSamplingInterval', { interval: 200 }); await gridWork.send('Profiler.start') }
    const gridFling = await fling(true)
    TIMES('Cards grid: fast scroll through every card, longest frame gap', gridFling.max, 200)
    await verify(`the grid of ${fmt(before.all + deck.cards)} cards scrolls top to bottom fast with no stall over 200 ms (${gridFling.max} ms over ${gridFling.frames} frames)`, gridFling.max >= 0 && gridFling.max < 200, JSON.stringify(gridFling))
    TIMES('Cards grid: page nodes at the bottom', await nodes())
    await shot('grid-bottom')
    await fling(false)
    await meter()
    const turnMs = await until(() => inPage(() => document.querySelector('[data-turn-all]')?.click()), () => document.querySelector('[data-turn-all]')?.getAttribute('aria-pressed') === 'true' && !!document.querySelector('[data-card-grid] [data-card-face="back"]'), 8000)
    const turnFrames = await meterStop()
    if (gridWork) { const { profile } = await gridWork.send('Profiler.stop'); writeFileSync(join(SHOTS, 'review-scale-grid.cpuprofile'), JSON.stringify(profile)); await gridWork.detach() }
    TIMES('"Turn all over"', turnMs, 300)
    TIMES('"Turn all over": longest frame gap', turnFrames.max, 200)
    await verify(`"Turn all over" on ${fmt(before.all + deck.cards)} cards answers within 300 ms (${turnMs} ms), no frame stuck over 200 ms (${turnFrames.max} ms)`, turnMs >= 0 && turnMs < 300 && turnFrames.max < 200, JSON.stringify(turnFrames))
    await shot('turned-over')
    await inPage(() => document.querySelector('[data-turn-all]')?.click()); await wait(500)
    await meter()
    const flowMs = await until(() => inPage(() => document.querySelector('[data-card-flow]')?.click()), () => !!document.querySelector('[data-card-flowing] [data-pick]'), 8000)
    TIMES('"Flip through" opened', flowMs, 300)
    const steps = []
    for (let i = 0; i < 10; i++) {
      // The card in the middle: the row's own words start with the first card for the first three steps.
      const was = await inPage(() => document.querySelector('[data-card-flowing] [data-flip-at="0"]')?.textContent.slice(0, 200))
      steps.push(await until(() => h.keyboard.press('ArrowRight'), `() => (document.querySelector('[data-card-flowing] [data-flip-at="0"]')?.textContent.slice(0, 200) ?? ${JSON.stringify(was)}) !== ${JSON.stringify(was)}`, 3000))
    }
    const flowFrames = await meterStop()
    TIMES('"Flip through": slowest → step', Math.max(...steps), 150)
    TIMES('"Flip through": longest frame gap', flowFrames.max, 200)
    await verify(`"Flip through" ${fmt(before.all + deck.cards)} cards opens within 300 ms (${flowMs} ms) and each → brings the next within 150 ms (${steps.join(', ')} ms)`,
      flowMs >= 0 && flowMs < 300 && steps.every((one) => one >= 0 && one < 150) && flowFrames.max < 200, JSON.stringify(flowFrames))
    await shot('flip-through')
    await inPage(() => document.querySelector('[data-card-flow]')?.click()); await wait(400)
    // Back to the list for the next run (the view is kept per browser).
    await h.keyboard.press('f'); await wait(500)
    await h.locator('[data-tile][aria-label="List"]').first().click({ timeout: 3000 }).catch(() => {})
    await h.keyboard.press('Escape'); await wait(300)
  }

  if (PART === 'decks') {
    // ---- Decks: 411 decks drawn as a tree, a deep one opened, the counts adding up, the year of study
    await go('review')
    await tab('All cards'); await wait(800)
    await meter()
    // The top two levels stand open (AnKingMed, Step1), so the subjects show, each folded over its topics: a tree a
    // person can read, never 411 rows at once.
    const subjectKey = `${TOP}::Step1::Cardio`
    const drawn = await until(() => tab('Decks'), `() => !!document.querySelector('[data-deck-row="${subjectKey}"]')`, 20000)
    const drawFrames = await meterStop()
    TIMES('Decks: drawn, top two levels open', drawn, 1000)
    TIMES('Decks: longest frame gap while drawing', drawFrames.max, 200)
    const rows = await inPage((top) => document.querySelectorAll(`[data-deck-row^="${top}::"]`).length, TOP)
    const topicShut = await inPage((key) => !document.querySelector(`[data-deck-row="${CSS.escape(key)}"]`), `${subjectKey}::Pharmacology`)
    await verify(`a med student with 411 decks opens Decks within a second on its subjects, their topics folded (${drawn} ms, ${rows} rows)`, drawn >= 0 && drawn < 1000 && topicShut && rows > 2 && rows < deck.deckNames.length, `${rows} rows, topics folded ${topicShut}`)
    await shot('decks')
    // A subject unfolded to its topics, at once.
    const opened3 = await until(() => inPage((key) => document.querySelector(`[data-deck-fold-kids="${CSS.escape(key)}"]`)?.click(), subjectKey), `() => !!document.querySelector('[data-deck-row="${subjectKey}::Pharmacology"]')`, 5000)
    TIMES('Decks: a subject unfolded to its topics', opened3, 300)
    // The tree: Step1 and Step1 › Cardio are decks of their own, each counting the cards of every deck inside it.
    const top = await deckRow(TOP)
    const step = await deckRow(`${TOP}::Step1`)
    const subject = await deckRow(`${TOP}::Step1::Cardio`)
    const leaf = await deckRow(`${TOP}::Step1::Cardio::Pharmacology`)
    const kids = await Promise.all(TOPICS.map((topic) => deckRow(`${TOP}::Step1::Cardio::${topic}`)))
    const sum = kids.reduce((n, one) => n + (one?.cards ?? 0), 0)
    const cardioWant = TOPICS.reduce((n, topic) => n + (deck.byDeck.get(tagWord(`${TOP}::Step1::Cardio::${topic}`)) ?? 0), 0)
    await verify(`the whole deck's row counts all ${fmt(deck.cards)} cards (said ${top?.cards})`, top?.cards === deck.cards, JSON.stringify(top))
    await verify('Step1 and Step1 › Cardio each have a row of their own, as in Anki', !!step && !!subject, JSON.stringify({ step, subject }))
    await verify(`Step1 › Cardio counts the ${fmt(cardioWant)} cards of its 16 topics (said ${subject?.cards}, the topics add to ${sum})`, !!subject && subject.cards === sum && sum === cardioWant, JSON.stringify({ subject, sum, cardioWant }))
    await verify('a deep deck sits further in than its parent, drawn as a tree', !!leaf && !!subject && leaf.left > subject.left + 4, JSON.stringify({ leaf, subject }))
    // Due and Not studied are numbers on every row of the imported deck, its parents adding up their decks, never "–".
    const counted = [step, subject, leaf].every((one) => one && Number.isFinite(one.due) && Number.isFinite(one.fresh))
    const kidsDue = kids.reduce((n, one) => n + (one?.due ?? 0), 0)
    await verify(`Step1, Step1 › Cardio and a topic each say how many are due and not studied (Cardio ${subject?.due} due, its topics ${kidsDue})`, counted && subject?.due === kidsDue, JSON.stringify({ step, subject, leaf }))
    const fold = await inPage((top) => !!document.querySelector(`[data-deck-fold-kids="${CSS.escape(top)}"]`), TOP)
    await verify('the deck has a fold chevron for the decks inside it', fold)
    if (fold) {
      const shown = await inPage((top) => document.querySelectorAll(`[data-deck-row^="${top}::"]`).length, TOP)
      const folded = await until(() => inPage((top) => document.querySelector(`[data-deck-fold-kids="${CSS.escape(top)}"]`)?.click(), TOP), `() => document.querySelectorAll('[data-deck-row^="${TOP}::"]').length === 0`, 5000)
      TIMES('Decks: fold 411 decks away', folded, 300)
      const unfolded = await until(() => inPage((top) => document.querySelector(`[data-deck-fold-kids="${CSS.escape(top)}"]`)?.click(), TOP), `() => document.querySelectorAll('[data-deck-row^="${TOP}::"]').length >= ${shown}`, 5000)
      TIMES('Decks: unfold them again', unfolded, 300)
      await verify(`folding and unfolding the 411 decks answers within 300 ms (${folded}, ${unfolded} ms)`, folded >= 0 && folded < 300 && unfolded >= 0 && unfolded < 300)
    }
    // A deep deck opened: its first card.
    const deepKey = `${TOP}::Step2::Renal::Pharmacology`
    // Its subject unfolded first, as a person reaches it (Step2 stands open; Renal is folded over its topics).
    await inPage((key) => document.querySelector(`[data-deck-row="${CSS.escape(key)}"]`) || document.querySelector(`[data-deck-fold-kids="${CSS.escape(key.split('::').slice(0, -1).join('::'))}"]`)?.click(), deepKey)
    await inPage((key) => document.querySelector(`[data-deck-row="${CSS.escape(key)}"]`)?.scrollIntoView({ block: 'center' }), deepKey)
    await wait(400)
    await meter()
    const opened = await until(() => inPage((key) => document.querySelector(`[data-deck-row-study="${CSS.escape(key)}"]`)?.click(), deepKey), () => (document.querySelector('[data-review-sheet] h2')?.textContent.trim().length ?? 0) > 3, 10000)
    const openFrames = await meterStop()
    TIMES('Decks: a deep deck clicked to its first card', opened, 1000)
    await verify(`clicking AnKingMed › Step2 › Renal › Pharmacology brings its first card within a second (${opened} ms)`, opened >= 0 && opened < 1000 && openFrames.max < 300, `${await asked()} | frames ${openFrames.max}`)
    await shot('deep-deck-study')
    await h.keyboard.press('Escape')
    await until(async () => {}, () => !!document.querySelector('[data-deck-list]'), 8000)
    // The year of study: a year of reviews drawn as days.
    await tab('All cards'); await wait(800)
    const year = await until(() => tab('Decks'), () => Number(document.querySelector('[data-year-field]')?.getAttribute('data-drawn')) > 0, 15000)
    TIMES('Decks: the year of study drawn', year, 1000)
    const map = await inPage(() => ({ studied: Number(document.querySelector('[data-year-field]')?.getAttribute('data-drawn')), numbers: [...document.querySelectorAll('[data-study-year-map] [data-year-number]')].map((one) => one.textContent.replace(/\s+/g, ' ').trim()) }))
    await verify(`the year of study draws within a second with a year of reviews on it (${year} ms, ${map.studied} days studied)`, year >= 0 && year < 1000 && map.studied > 150, JSON.stringify(map))
    const struggling = await inPage(() => document.querySelector('[data-struggling]')?.textContent.replace(/\s+/g, ' ').slice(0, 200) ?? null)
    await verify(`the ${deck.leeches} leeches show among the cards that keep slipping`, !!struggling, struggling ?? 'no [data-struggling]')
    await inPage(() => document.querySelector('[data-study-year-map]')?.scrollIntoView({ block: 'center' }))
    await wait(500)
    await shot('year')
  }

  if (PART === 'study' || LANG) {
    // ---- "Study now": answered on the keys as a power user answers, then left and come back to
    await go('review')
    await tab('Decks')
    await until(async () => {}, () => !!document.querySelector('[data-deck-list] [data-deck-row]'), 10000)
    const shelfKey = LANG ? 'Japanese 1.5k' : TOP
    const dueBefore = (await deckRow(shelfKey))?.due
    const n = LANG ? 30 : 60
    const first = await until(() => inPage(() => document.querySelector('[data-study-now]')?.click()), () => (document.querySelector('[data-review-sheet] h2')?.textContent.trim().length ?? 0) > 3, 10000)
    TIMES('"Study now" to the first card', first, 1000)
    await verify(`"Study now" shows the first card within a second (${first} ms)`, first >= 0 && first < 1000, await asked())
    await shot('study-first')
    const turns = []
    const turnWhere = []
    await inPage(() => window.__rs.watch())
    const nexts = []
    const nextIn = []
    const seen = new Set()
    const stallsBefore = await c.electron.evaluate(() => {
      // Main's garbage collections of 100 ms or more: a pause no job's name covers, which holds every key.
      const { PerformanceObserver } = process.getBuiltinModule('node:perf_hooks')
      globalThis.__gcs = []
      globalThis.__gcWatch?.disconnect()
      globalThis.__gcWatch = new PerformanceObserver((list) => { for (const one of list.getEntries()) if (one.duration >= 100) globalThis.__gcs.push(Math.round(one.duration)) })
      globalThis.__gcWatch.observe({ entryTypes: ['gc'] })
      // Read once so the event loop's delay counts from here.
      globalThis.mainStalls?.()
      // Each time main's loop ran 150 ms or more late, when, and what it had in hand then: a late key with no job named
      // is put beside the gap that held it.
      globalThis.__gaps = []
      clearInterval(globalThis.__gapWatch)
      let last = performance.now()
      globalThis.__gapWatch = setInterval(() => {
        const now = performance.now()
        const gap = now - last - 20
        last = now
        // What ran in the gap: the named jobs of 50 ms or more that ended in it, and what is still in hand (this
        // watch's own timer left out: it is in hand whenever it looks).
        const end = Date.now()
        if (gap >= 150 && globalThis.__gaps.length < 200) globalThis.__gaps.push({ at: end, gap: Math.round(gap),
          ran: (globalThis.mainSlow?.() ?? []).filter((one) => one.at >= end - gap - 20).map((one) => `${one.name} ${one.ms} ms`),
          inHand: (globalThis.mainInHand?.() ?? []).filter((name) => !name.startsWith('timer <anonymous>')) })
      }, 20)
      return Date.now()
    })
    // QA_PROFILE=1 with QA_SHOTS: main's own work over the whole session too (review-scale-main.cpuprofile).
    if (process.env.QA_PROFILE && SHOTS) await c.electron.evaluate(() => globalThis.mainProfile?.(true))
    const pressedAt = []
    let answered = 0
    let missed = 0
    await meter()
    // QA_PROFILE=1 with QA_SHOTS: the window's own work over the first 20 cards, saved as a CPU profile beside the pictures
    // (review-scale-study.cpuprofile), to say what each answer and next card spends its 80 to 100 ms on.
    const profiler = process.env.QA_PROFILE && SHOTS ? await h.context().newCDPSession(h) : null
    if (profiler) { await profiler.send('Profiler.enable'); await profiler.send('Profiler.setSamplingInterval', { interval: 200 }); await profiler.send('Profiler.start') }
    for (let i = 0; i < n; i++) {
      if (profiler && i === 20) { const { profile } = await profiler.send('Profiler.stop'); writeFileSync(join(SHOTS, 'review-scale-study.cpuprofile'), JSON.stringify(profile)); await profiler.detach() }
      await inPage(() => document.activeElement?.blur())
      const q = await asked()
      seen.add(q)
      // Every sixth card is read for a second first, as people do: its answer is made by then, and is only to be turned to.
      const read = i % 6 === 5
      if (read) await wait(1000)
      const graded = () => !!document.querySelector('[data-grades]')
      await inPage((cond) => window.__rs.expect(cond), graded.toString())
      pressedAt.push(Date.now())
      const turn = await until(() => h.keyboard.press('Space'), graded, 4000)
      if (turn < 0) { console.log(`  (card ${i + 1}: Space showed no grades: "${q.slice(0, 60)}")`); await shot(`study-stuck-${i + 1}`); break }
      turns.push(turn)
      // Where the turn's time went: Space reaching the page late is main busy; a long task is the page's own work.
      const where = await inPage(async () => (await window.__rs.painted(), window.__rs.since(' ')))
      if (turn >= 150) console.log(`  (card ${i + 1}: Space to the answer ${turn} ms: the key reached the page after ${where.key} ms; the grades were in the page ${where.inPage} ms after the key and painted by ${where.painted} ms; the page's longest task ${where.task} ms of ${where.tasks}, longest frame ${where.frame} ms (${where.render} ms of it drawing))`)
      turnWhere.push({ ...where, read })
      const grade = i % 9 === 4 ? '1' : i % 11 === 7 ? '2' : i % 13 === 3 ? '4' : '3'
      if (grade === '1') missed += 1
      const nextCard = `() => !document.querySelector('[data-grades]') && (document.querySelector('[data-review-sheet] h2')?.textContent.trim() ?? '') !== ${JSON.stringify(q)} && (document.querySelector('[data-review-sheet] h2')?.textContent.trim().length ?? 0) > 3`
      await inPage((cond) => window.__rs.expect(cond), nextCard)
      const next = await until(() => h.keyboard.press(grade), nextCard, 4000)
      const nextWhere = await inPage(async (key) => (await window.__rs.painted(), window.__rs.since(key)), grade)
      nextIn.push(nextWhere)
      if (next >= 150) console.log(`  (card ${i + 1}: grade to the next card ${next} ms: the key reached the page after ${nextWhere.key} ms; the next card was in the page ${nextWhere.inPage} ms after the key and painted by ${nextWhere.painted} ms; the page's longest task ${nextWhere.task} ms, longest frame ${nextWhere.frame} ms; ${nextWhere.sheets} cards in the page)`)
      answered += 1
      if (next < 0) {
        // A leech missed again asks what to do with it (split or pause): the person puts that away with Esc and goes on.
        console.log(`  (card ${i + 1}: grade ${grade} brought no next card at once: ${(await inPage(() => document.querySelector('[data-review-sheet]')?.textContent.replace(/\s+/g, ' ').slice(0, 160) ?? 'no sheet'))})`)
        await shot(`study-after-grade-${i + 1}`)
        await h.keyboard.press('Escape')
        if ((await until(async () => {}, nextCard, 3000)) < 0) break
        continue
      }
      nexts.push(next)
    }
    const studyFrames = await meterStop()
    const slowest = Math.max(...nexts, -1)
    const median = [...nexts].sort((a, b) => a - b)[Math.floor(nexts.length / 2)] ?? -1
    TIMES(`Study: Space to the answer, slowest of ${turns.length}`, Math.max(...turns, -1), 150)
    TIMES('Study: Space reaching the page, slowest (main busy)', Math.max(...turnWhere.map((one) => one.key), -1))
    TIMES('Study: the page\'s longest task during a turn', Math.max(...turnWhere.map((one) => one.task), -1))
    TIMES('Study: Space to the grades in the page, seen inside it, slowest', Math.max(...turnWhere.map((one) => one.inPage), -1))
    TIMES('Study: Space to the grades painted, seen inside it, slowest', Math.max(...turnWhere.map((one) => one.painted), -1))
    TIMES(`Study: grade to the next card, median of ${nexts.length} (Playwright's round trip)`, median)
    TIMES(`Study: grade to the next card, slowest of ${nexts.length} (Playwright's round trip)`, slowest)
    const mid = (all) => [...all].sort((a, b) => a - b)[Math.floor(all.length / 2)] ?? -1
    TIMES('Study: Space to the grades painted, seen inside it, median', mid(turnWhere.filter((one) => !one.read).map((one) => one.painted)), 150)
    TIMES('Study: Space to the grades painted after a second of reading, median', mid(turnWhere.filter((one) => one.read).map((one) => one.painted)), 60)
    const nextPainted = nextIn.map((one) => one.painted)
    const nextMedian = [...nextPainted].sort((a, b) => a - b)[Math.floor(nextPainted.length / 2)] ?? -1
    TIMES('Study: grade key to the next card painted, seen inside it, median', nextMedian, 150)
    TIMES('Study: grade key to the next card painted, seen inside it, slowest', Math.max(...nextPainted, -1), 150)
    TIMES('Study: longest frame gap over the session', studyFrames.max, 200)
    // A card at rest asks for its own next picture and no more: a drawing left running behind every card with a hidden
    // word (24 Dec) had asked for 1,521 in half a second by the fiftieth card, and each card was slower than the last.
    const asks = await inPage(async () => { let n = 0; const own = window.requestAnimationFrame; window.requestAnimationFrame = (f) => (n++, own.call(window, f)); await new Promise((r) => setTimeout(r, 500)); window.requestAnimationFrame = own; return n })
    await verify(`after ${turns.length} cards nothing of them is still being drawn (${asks} pictures asked for in half a second at rest)`, asks < 150)
    // Judged as the person sees it: from the key reaching the window to the answer or the next card painted, timed inside
    // the window. Playwright's own round trip (its key release and its next look) adds 700 ms or more that no person waits.
    const turnPainted = turnWhere.map((one) => one.painted)
    await verify(`${who} answers ${n} cards on the keys: every answer and every next card is painted within 150 ms of the key (answer ${Math.max(...turnPainted, -1)} ms, next ${Math.max(...nextPainted, -1)} ms, median ${nextMedian} ms)`,
      answered === n && turnPainted.every((one) => one >= 0 && one < 150) && nextPainted.every((one) => one >= 0 && one < 150), JSON.stringify({ answered, turns: turnPainted, nexts: nextPainted }))
    // A key comes through main: main busy holds every press, so a person feels it however fast the window is.
    const late = [...turnWhere, ...nextIn].map((one) => one.key)
    // Main's event loop: how late it ran at worst over the session, whatever held it (a job with no name, native work
    // of the window's own thread shows here only as a key late with the loop on time).
    const { stalls, loop } = await c.electron.evaluate((since) => {
      const now = globalThis.mainStalls?.()
      return { stalls: now?.slow.filter((one) => one.at >= since && one.ms >= 200) ?? [], loop: now?.delay ?? null }
    }, stallsBefore)
    if (loop) console.log(`  (main's event loop over the session: ran late by ${loop.worst} ms at worst, ${loop.mean} ms on average, 99 in 100 under ${loop.most} ms)`)
    for (const one of stalls) console.log(`  (main held its thread ${one.ms} ms: ${one.name})`)
    const gaps = await c.electron.evaluate(() => (clearInterval(globalThis.__gapWatch), globalThis.__gaps ?? []))
    for (const one of gaps) {
      const card = pressedAt.findLastIndex((at) => at <= one.at + one.gap)
      console.log(`  (main's loop ran ${one.gap} ms late at ${Math.round((one.at - stallsBefore) / 100) / 10} s into the session, by card ${card + 1}'s Space; ran: ${one.ran.join(', ') || 'nothing named of 50 ms or more'}; in hand: ${one.inHand.join(', ') || 'nothing'})`)
    }
    if (process.env.QA_PROFILE && SHOTS) {
      const said = await c.electron.evaluate(() => globalThis.mainProfile?.(false))
      if (said?.profile) writeFileSync(join(SHOTS, 'review-scale-main.cpuprofile'), JSON.stringify(said.profile))
    }
    const gcs = await c.electron.evaluate(() => (globalThis.__gcWatch?.disconnect(), globalThis.__gcs ?? []))
    console.log(gcs.length ? `  (main paused to collect garbage ${gcs.length} times for 100 ms or more: ${gcs.join(', ')} ms)` : '  (main never paused 100 ms or more to collect garbage over the session)')
    // Each stylesheet put in or taken out has the browser work out the style of the whole window again: the answer's beam
    // brought its own at every answer and took it out at every grade. Now it is put in once.
    const styled = await inPage(() => window.__rs.styles)
    await verify(`turning over ${turns.length} answers puts the beam's stylesheet in the window at most once (${styled.added} put in, ${styled.removed} taken out)`,
      styled.added <= 1 && styled.removed === 0, JSON.stringify(styled))
    await verify(`every key of the session reaches the window within 100 ms (slowest ${Math.max(...late, -1)} ms; main held its thread 200 ms or more ${stalls.length} times${stalls.length ? `: ${[...new Set(stalls.map((one) => one.name))].join(', ')}` : ''})`,
      late.every((one) => one >= 0 && one < 100), JSON.stringify(late))
    await shot('study-mid')
    // The day's count on the card (“67/716”): its total, the cards missed today still to come round once more included.
    const dayTotal = () => inPage(() => Number(document.querySelector('[data-review-sheet] .mf-no')?.getAttribute('aria-label')?.match(/of (\d+)/)?.[1]) || -1)
    const totalBefore = await dayTotal()
    // Left mid-session for Home, then back: Study now goes on with a card not yet answered.
    await toHome('mid-session')
    await go('review')
    const back = await until(() => inPage(() => document.querySelector('[data-study-now]')?.click()), () => (document.querySelector('[data-review-sheet] h2')?.textContent.trim().length ?? 0) > 3, 10000)
    TIMES('Study: back from Home to a card', back, 1000)
    const again = await asked()
    await verify(`left for Home and back, "Study now" goes on within a second (${back} ms) with a card not answered yet`, back >= 0 && back < 1000 && !seen.has(again), again.slice(0, 80))
    // Again promised each missed card comes round once more before you finish: leaving for Home and back kept the
    // promise only in words, the day's count fell by the missed cards (716 to 709 for 7 missed, scale10).
    const totalBack = await dayTotal()
    await verify(`left for Home and back, the day's count keeps the ${missed} missed cards still to come round (${totalBefore} before, ${totalBack} after)`,
      missed > 0 && totalBefore > 0 && totalBack === totalBefore, JSON.stringify({ totalBefore, totalBack, missed }))
    await shot('study-back')
    await go('review')
    await tab('Decks')
    await until(async () => {}, () => !!document.querySelector('[data-deck-list] [data-deck-row]'), 10000)
    await wait(800)
    const dueAfter = (await deckRow(shelfKey))?.due
    const fell = dueBefore - dueAfter
    await verify(`the deck's due count goes down by what was answered (${dueBefore} to ${dueAfter}: ${fell} fewer for ${answered} answered, ${missed} missed)`,
      Number.isFinite(fell) && fell >= Math.floor(answered * 0.8) - missed && fell <= answered, JSON.stringify({ dueBefore, dueAfter, answered, missed }))
  }

  await verify('no window stopped and no page error was thrown', !c.errors.some((one) => /PAGEERROR/.test(one)), c.errors.filter((one) => /PAGEERROR/.test(one)).slice(0, 3).join(' | '))
} catch (error) {
  console.log(String(error.stack ?? error).split('\n').filter((line) => /review-scale.mjs|waiting for|intercepts|not visible/.test(line)).slice(0, 8).join('\n'))
  await shot('fail-run')
  check('the run finished', false, error.message.split('\n')[0])
} finally {
  // The summary: every step, its time and its budget.
  const wide = Math.max(...times.map((one) => one.step.length), 10)
  console.log(`\nSUMMARY  review-scale ${PART} (${LANG ? '1,500-card language deck' : '30,000-card medical deck'}), ${Math.round((Date.now() - started) / 1000)} s`)
  console.log(`  ${'step'.padEnd(wide)}  ${'ms'.padStart(7)}  ${'budget'.padStart(7)}  over?`)
  for (const one of times) console.log(`  ${one.step.padEnd(wide)}  ${String(one.ms).padStart(7)}  ${one.budget ? String(one.budget).padStart(7) : '      -'}  ${one.budget && (one.ms < 0 || one.ms >= one.budget) ? 'OVER' : ''}`)
  await c.close()
  rmSync(work, { recursive: true, force: true })
}
done()
