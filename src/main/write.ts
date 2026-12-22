import { createHash } from 'node:crypto'
import { ipcMain } from 'electron'
import { database } from './captures'
import { caps, shaped, understand } from './understand'
import { num, startOfDay } from './dates'
import { isProse, MODEL_KINDS, modelKind } from './import'
import { inTheirCase } from './long-rule'
import { sinceFresh } from './counts'

/**
 * Words written for you by Apple Intelligence's on-device model (FoundationModels,
 * through native/understand.swift "write"), only on a Mac that has it turned on,
 * and only from your own notes: "Your week, in a paragraph", a name for an
 * Untitled note, why a note may help answer a question, and Writing help on
 * picked words (writing-help.tsx). Always offered, never put in unasked; said
 * to be written on this Mac. Nothing leaves the Mac.
 * Under HALIGTREE_QA_CAPS=ai a stand-in answers instead, plainly marked, so a
 * probe can drive the surfaces on a Mac without Apple Intelligence
 * (HALIGTREE_QA_AI_DELAY, in ms, has it take its time, as a real model does).
 */

/** The longest wait for the model: past it, the person is told it took too long and nothing changes. */
const MOST_MS = 30_000

export async function write(instructions: string, prompt: string, stand: string): Promise<{ text: string } | { error: string }> {
  if (process.env.HALIGTREE_QA_CAPS === 'ai') return new Promise((done) => setTimeout(() => done({ text: stand }), Number(process.env.HALIGTREE_QA_AI_DELAY ?? 0)))
  const have = await caps()
  if (have.ai !== 'available') return { error: 'Needs Apple Intelligence' }
  // The wait has its "at the latest": the model's answer, or past MOST_MS a line saying it took too long, its clock
  // stopped as soon as either comes.
  let late: NodeJS.Timeout | undefined
  const said = await Promise.race([
    understand('write', { instructions, prompt: prompt.slice(0, 8000) }),
    new Promise<Awaited<ReturnType<typeof understand>>>((done) => (late = setTimeout(() => done({ error: { code: 'busy', message: `Hal AI took too long (over ${MOST_MS / 1000} seconds)` } }), MOST_MS)))
  ]).finally(() => clearTimeout(late))
  return said.error ? { error: said.error.message } : { text: String(said.text ?? '').trim() }
}

const PLAIN = 'Write in plain, warm English a student could read. Use only what the notes say; never add facts, names or numbers that are not in them. No lists, no headings, no quotation marks around the answer.'

/**
 * A note's short title, filled as a field by Apple Intelligence: its long first line and what follows it (long-names.ts),
 * or the words of a note with none (ai-offers.tsx). Written in the person's own case, as their first line is
 * (long-rule.ts `inTheirCase`): the model answers in Title Case whatever it is shown. A stand-in answers under
 * HALIGTREE_QA_CAPS=ai, in Title Case as the model does, so the person's case is still what makes the name theirs.
 */
export const titled = async (name: string, more = ''): Promise<{ title: string } | { error: string }> => {
  const said = await shaped<{ title: string }>(
    'You give a note a short title, the way a person would name it, from its first words and what follows them.',
    `${name}\n${more}`.trim().slice(0, 1500),
    { type: 'object', properties: [{ name: 'title', type: 'string', description: 'Two to five words, in the note\'s own language, saying what it is about, with capital letters only where its first words have them. Under 56 characters. No quotation marks and no full stop' }] },
    () => ({ title: `${name.replace(/(?<=^|\s)#\S+/g, '').trim().split(/\s+/).slice(0, 3).map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')} (a stand-in name)` }))
  return 'error' in said ? said : { title: inTheirCase(String(said.title ?? '').trim(), name) }
}

/** The most a pick may hold for Writing help: the model reads about this much at once, and a rewrite must see all of it. */
export const HELP_MOST = 4000
const KEEP = 'Keep every fact, name and number; never add one. Answer with the rewritten words alone: no preface, no quotation marks around them. Keep the paragraph breaks.'
/** "Make it a card": asked as two fields (ai:help below). */
const CARD = 'You write one study flashcard from a passage: a question someone would answer from memory, and its short answer, taken from the passage. Never put the answer in the question; never add a fact that is not in the passage.'
/** What each Writing help asks of the model, and the stand-in's answer for tests (marked as a stand-in's). */
const HELP: Record<string, { instructions: string; stand: (words: string) => string }> = {
  fix: { instructions: `You fix spelling, grammar, punctuation, capitals and the slips of dictation (a doubled word, a wrong homophone, a verb that does not agree, a missing small word) in someone's own writing, changing as few of their words as you can: keep their order, their tone and every word that is already right. ${KEEP}`, stand: (words) => `${words} (a stand-in's fix)` },
  card: { instructions: '', stand: () => '' },
  ask: { instructions: 'You turn a passage into one open question its reader could keep thinking about, the kind that gathers clues over months; use only the passage and the NOTE it sits in. Answer with the question alone, ending in a question mark.', stand: (words) => `What follows from “${words.split(/\s+/).slice(0, 6).join(' ')}”? (a stand-in's question)` },
  quote: { instructions: 'You find the one sentence in a passage most worth keeping as a quote. Answer with that sentence alone, copied exactly as it stands in the passage, every word and mark the same.', stand: (words) => [...words.split(/(?<=[.!?])\s+/)].sort((a, b) => b.length - a.length)[0] }
}

/** A theme as a #tag reads: lower case, words joined by hyphens, letters and numbers only. */
const asTag = (word: string): string => word.toLowerCase().normalize('NFKC').replace(/^#/, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 30)

/**
 * The themes of a spoken Journal entry, as up to three tags to offer (never put in unasked): with Hal AI, read from its
 * words, your own tags first where one fits; without it, the tags you already use that its words name. Found on this Mac.
 */
export async function themesOf(text: string, known: string[]): Promise<{ tags: string[]; by: 'ai' | 'words' }> {
  const words = text.replace(/\[\d{1,2}(?::\d{2}){1,2}\]\s*/g, ' ').replace(/\s+/g, ' ').trim()
  const yours = known.map(asTag).filter((tag) => tag.length > 2 && new RegExp(`(?<![\\p{L}\\p{N}])${tag.replace(/-/g, '[\\s-]')}(?![\\p{L}\\p{N}])`, 'iu').test(words))
  const said = await shaped<{ themes: string[] }>(
    'You name the themes of a short spoken journal entry, as tags someone would file it under. Prefer one of THEIR TAGS where it fits. Never invent events; only what the words are about.',
    `THEIR TAGS: ${known.slice(0, 80).join(', ')}\n\nENTRY: ${words.slice(0, 3000)}`,
    { type: 'object', properties: [{ name: 'themes', type: 'array', min: 1, max: 3, description: 'One to three themes, each one or two plain words in the entry\'s language, such as sleep, work, family', items: { type: 'string' } }] },
    () => ({ themes: [...yours, 'stand-in'].slice(0, 3) }))
  if ('error' in said) return { tags: [...new Set(yours)].slice(0, 3), by: 'words' }
  return { tags: [...new Set(said.themes.map(asTag).filter(Boolean))].slice(0, 3), by: 'ai' }
}

export function registerWrite(): void {
  const db = database()
  ipcMain.handle('haligtree:ai:themes', (_event, text: unknown, known: unknown) =>
    themesOf(String(text ?? ''), Array.isArray(known) ? known.map(String).slice(0, 400) : []))
  // A week's notes (made that week, not private), a few hundred words each at most, as the model's prompt.
  ipcMain.handle('haligtree:ai:week', async (_event, monday: unknown) => {
    const start = new Date(`${String(monday)}T00:00`)
    const to = new Date(startOfDay(7, start)).toISOString()
    // Never from before “Start fresh…”, nor anything archived: a week read the notes written minutes before the fresh
    // moment ("math app for ios and mac", 02:26) beside those after it (the owner, 18 Dec: "after starting over, can you
    // explain why im still seeing this"). A week wholly before it has nothing to read.
    const from = sinceFresh(db, start.toISOString())
    const rows = db.prepare(
      // Gems and questions are notes too (kept-things.ts): each read once, as the note it is.
      `select label(title, body, named) as title, words(id, body) as text from captures where status != 'discarded' and archived_at is null and superseded_by is null and private = 0 and captured_at >= ? and captured_at < ?`
    ).all(from, to) as { title: string | null; text: string | null }[]
    // A page begun and never written in holds nothing to sum up: it was read out as a note called “” (22 Dec).
    const held = rows.map((row) => [row.title?.trim(), (row.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 300)].filter(Boolean).join(': ')).filter(Boolean)
    if (!held.length) return { error: 'Nothing was written this week to sum up' }
    const notes = held.map((one) => `- ${one}`).join('\n')
    // Written once a week and kept, apart from the person's own page (never one of its fields, so it is never taken for
    // their words): written again only when the week's notes changed since (the owner, 27 Nov: "do this automatically").
    db.exec('create table if not exists week_paragraphs (monday text primary key, sign text not null, text text not null, at text not null)')
    // The way it is asked is part of what it was written from: asked a new way, each week is written again once.
    const ask = `You describe what someone's week held, from the notes they kept, in one short paragraph of three to five sentences, as a diary's margin note in the past tense ("A week of ...", "Most of it went to ..."). Say what the notes were about; never tell them what to do, never "you need to" or "you should". Find the two or three threads that ran through the week and what connects them; never list the notes or repeat their titles one by one, and name at most two of them. Never count them: the page beside it gives the counts. ${PLAIN}`
    const sign = createHash('sha1').update(ask).update(notes).digest('hex')
    const kept = db.prepare('select sign, text from week_paragraphs where monday = ?').get(String(monday)) as { sign: string; text: string } | undefined
    // The draft the person kept as the week's summary: that draft is not offered again, however the summary is
    // changed since; a newer draft (the week's notes changed) is, as it says something new.
    db.exec('create table if not exists week_paragraphs_kept (monday text primary key, text text not null)')
    const taken = (db.prepare('select text from week_paragraphs_kept where monday = ?').get(String(monday)) as { text: string } | undefined)?.text
    if (kept?.sign === sign) return { text: kept.text, kept: taken === kept.text }
    // It read as orders in the second person ("you need to read the bible cover to cover", 3 Dec pass): a summary says
    // what the week held, in the past tense, and leaves the doing to the person.
    const said = await write(ask, notes,
      // No count of its own: the quiet page said "4 things caught" beside "A week of 5 notes" (pages and gems are
      // counted apart there), so the read names what the week held and leaves the counting to the page (13 Dec walk).
      `A week of notes, among them “${held[0].split(': ')[0].replace(/[.!?]+$/, '')}”. (Written by a stand-in for Hal AI, for a test.)`)
    if ('text' in said && said.text.trim()) db.prepare(`insert into week_paragraphs (monday, sign, text, at) values (?, ?, ?, ?)
      on conflict (monday) do update set sign = excluded.sign, text = excluded.text, at = excluded.at`).run(String(monday), sign, said.text.trim(), new Date().toISOString())
    return 'text' in said ? { text: said.text, kept: taken === said.text.trim() } : said
  })
  // "Keep it as the summary": this draft is the week's now, and its panel goes.
  ipcMain.handle('haligtree:ai:week:keep', (_event, monday: unknown, text: unknown) => {
    db.exec('create table if not exists week_paragraphs_kept (monday text primary key, text text not null)')
    db.prepare('insert into week_paragraphs_kept (monday, text) values (?, ?) on conflict (monday) do update set text = excluded.text').run(String(monday), String(text).trim())
    return true
  })
  ipcMain.handle('haligtree:ai:name', async (_event, text: unknown) => {
    const words = String(text ?? '').trim()
    if (words.length < 12) return { error: 'Too few words to name' }
    const said = await titled(words)
    // A name not offered is silent on the page: its reason kept in the log, so "where is the rename suggestion" has an answer.
    if ('error' in said) console.warn(`No name offered for a note (${words.slice(0, 60).replace(/\s+/g, ' ')}…): ${said.error}`)
    return 'error' in said ? said : { text: said.title }
  })
  // Tags for a note, a gem or a quote, picked by the Mac's model from the person's own tags alone (choices it cannot step
  // outside), never a new one: no #productivity beside #productivity-tips (the owner, 28 Nov: "suggest tags … similar to
  // how it suggests a shorter name"). `tags`: theirs, most used first, those the note carries already left out.
  ipcMain.handle('haligtree:ai:tags', async (_event, text: unknown, tags: unknown) => {
    const words = String(text ?? '').trim().slice(0, 2400)
    const own = [...new Set((Array.isArray(tags) ? tags : []).map((one) => String(one ?? '').trim().toLowerCase()).filter(Boolean))].slice(0, 200)
    if (words.length < 12 || !own.length) return { error: 'Nothing to pick from' }
    const said = await shaped<{ tags: string[] }>('You pick the tags that fit a note, choosing only among the person\'s own tags. Pick one to three, only those that clearly fit what the note\'s own words are about: never a tag so broad it fits any note, and never one about the book, film or story the words came out of rather than the words. Fewer is better, and none if none fits.',
      words, { type: 'object', properties: [{ name: 'tags', type: 'array', min: 0, max: 3, items: { type: 'string', choices: own }, description: 'Up to three of the given tags that fit the note' }] },
      // A test run's stand-in: the tags whose words the note holds.
      () => ({ tags: own.filter((tag) => tag.split(/[-_]/).every((part) => words.toLowerCase().includes(part))).slice(0, 3) }))
    if ('error' in said) return said
    return { tags: [...new Set(said.tags.map((one) => String(one).toLowerCase()).filter((one) => own.includes(one)))].slice(0, 3) }
  })
  // Quick capture's line, where the wording's own rules read no kind: something to do, or a note. Never someone's words:
  // a quote is read only from its own signs (import.ts kindOf, MODEL_KINDS); no answer is no reading (null), a note.
  ipcMain.handle('haligtree:ai:kind', async (_event, text: unknown) => {
    const line = String(text ?? '').trim()
    // A paragraph is a note by its shape: the model is never asked to make it a task (import.ts isProse).
    if (line.split(/\s+/).length < 4 || isProse(line)) return null
    // A test run that stands no model in asks this Mac's none: every quick capture probe would read its lines through it.
    if (process.env.HALIGTREE_QA_AWAY && !process.env.HALIGTREE_QA_CAPS) return null
    const said = await shaped<{ kind: string }>('You sort a line someone typed into a quick capture box.', line.slice(0, 400),
      { type: 'object', properties: [{ name: 'kind', type: 'string', choices: [...MODEL_KINDS], description: 'task: something they mean to do (an errand, a job, a thing to send, buy, call, fix, find or finish). note: anything else (their own idea, thought, plan or fact)' }] },
      () => ({ kind: process.env.HALIGTREE_QA_KIND ?? 'note' }))
    return 'error' in said ? null : modelKind(said.kind)
  })
  // Writing help on picked words: the words alone (and, for "Ask me about this", the note they sit in). Every refusal
  // says what it found, never a catch-all.
  ipcMain.handle('haligtree:ai:help', async (_event, op: unknown, text: unknown, note: unknown) => {
    const help = Object.hasOwn(HELP, String(op)) ? HELP[String(op)] : null
    const words = String(text ?? '').trim()
    if (!help) return { error: 'There is no such help' }
    if (!words) return { error: 'There are no words picked' }
    if (words.length > HELP_MOST) return { error: `Too long for Hal AI on this Mac: ${num(words.length)} characters picked, ${num(HELP_MOST)} at most` }
    const prompt = op === 'ask' ? `NOTE:\n${String(note ?? '').slice(0, 3000)}\n\nPASSAGE:\n${words}` : words
    // A card is two fields the model fills, never a "Q: … || A: …" line read back.
    if (op === 'card') {
      const card = await shaped<{ question: string; answer: string }>(CARD, words, { type: 'object', properties: [
        { name: 'question', type: 'string', description: 'A question someone would answer from memory, without its answer in it' },
        { name: 'answer', type: 'string', description: 'Its short answer, taken from the passage' }
      ] }, () => ({ question: 'What do these words say?', answer: words.split(/(?<=[.!?])\s/)[0] }))
      if ('error' in card) return card
      const question = String(card.question ?? '').trim(), answer = String(card.answer ?? '').trim()
      return question && answer ? { question, answer } : { error: 'Hal AI did not write a question and answer' }
    }
    const clean = (text: string): string => text.replace(/^["“'‘]+|["”'’]+$/g, '').trim()
    const said = await write(help.instructions, prompt, help.stand(words))
    if ('error' in said) return said
    const answer = clean(said.text)
    if (!answer) return { error: 'Hal AI gave no answer' }
    if (op === 'quote') return { text: lineIn(words, answer) }
    if (answer === words) return { error: op === 'fix' ? 'Nothing to fix: Hal AI found it right as it is' : 'Hal AI gave your words back unchanged' }
    return { text: answer }
  })
}

/**
 * The quote, as the passage has it: the model's line when it is there word for word, else the passage's sentence
 * that shares most of its words, so a pulled quote is always the author's own words, never a model's rewording.
 */
function lineIn(passage: string, line: string): string {
  if (passage.includes(line)) return line
  const sentences = passage.split(/(?<=[.!?…])\s+|\n+/).map((one) => one.trim()).filter(Boolean)
  const said = new Set(line.toLowerCase().match(/\p{L}+/gu) ?? [])
  const shared = (one: string): number => (one.toLowerCase().match(/\p{L}+/gu) ?? []).filter((word) => said.has(word)).length
  return sentences.reduce((best, one) => (shared(one) > shared(best) ? one : best), sentences[0] ?? line)
}
