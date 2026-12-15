// Mines your own Claude Code sessions for the moments you were confused and what answer landed next (item 11). Read-only on
// the logs, nothing leaves this Mac, nothing is sent anywhere, and it runs only when you run it.
//   node scripts/mine-confusion.mjs [--dir ~/.claude/projects] [--max 400] [--out digest.md]
// A moment is a message of yours that says you did not follow ("what does ... mean", "speak english", "i dont understand",
// "what am i looking at"). It "landed" when the next message of yours is not confused again and does not repeat the ask.
// What it prints: how often each kind of confusion came up, then the moments that landed, each with your words and the first
// lines of the reply that did it. Read it, then put what repeats into how Haligtree explains (docs/product/how-i-understand.md).
import { createReadStream, readdirSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'

const arg = (name, fallback) => (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] : fallback)
const dir = arg('dir', join(homedir(), '.claude', 'projects'))
const max = Number(arg('max', 400))
const out = arg('out', '')
const KINDS = {
  'a word or label it did not know': /\bwhat (?:does|do|is|are) ["'“‘]?[\w .'’-]{2,40}["'”’]? (?:even )?(?:mean|do)\b|\bwhat is a\b|\bwhat does .{2,40} (?:even )?mean/i,
  'too much or too jargon': /\bspeak english\b|\bplain (?:english|words)\b|\bwalls? of text\b|\bwhat the (?:hell|fuck|heck) (?:are you saying|is (?:this|that))\b|\btoo (?:long|much)\b|\bjargon\b/i,
  'did not follow what happened': /\bi (?:still )?(?:dont|don't|do not) (?:understand|get|know)\b|\bi'?m (?:lost|confused)\b|\bwhere (?:are|am) (?:we|i)\b|\bwhat am i (?:even )?(?:looking at|supposed)\b|\bwhat(?:'s| is) (?:going on|happening)\b|\bdoesn'?t make sense\b|\bdont know what (?:those|these|this)\b/i,
  'a number or claim it could not check': /\bwhat does (?:this|that|it) (?:count|mean|say)\b|\bhow (?:do|would) (?:i|they) know\b|\bwhy (?:is|does) it say\b/i
}
const textOf = (message) => {
  const c = message?.content
  const raw = typeof c === 'string' ? c : Array.isArray(c) ? c.filter((p) => p?.type === 'text').map((p) => p.text).join('\n') : ''
  // Not yours: a tag the app wraps round a notice, a helper's report or another session's message, a skill's text, a
  // summary carried over a cleared conversation. Counted as yours, they were two in three of the "confused" moments.
  return /^\s*<|^\s*(?:Another Claude session sent|Base directory for this skill|This session is being continued|Caveat:)/.test(raw) ? '' : raw.trim()
}
const kindOf = (text) => Object.entries(KINDS).find(([, re]) => re.test(text))?.[0] ?? null

const files = []
for (const project of readdirSync(dir)) {
  const base = join(dir, project)
  try {
    for (const name of readdirSync(base)) if (name.endsWith('.jsonl')) files.push(join(base, name))
  } catch { /* not a folder */ }
}
const moments = []
const counts = {}
let scanned = 0
for (const file of files.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)) {
  if (moments.length >= max) break
  scanned++
  let open = null
  let reply = ''
  for await (const line of createInterface({ input: createReadStream(file), crlfDelay: Infinity })) {
    // A line is parsed only if it can be a message of yours or the answer: the big tool outputs are skipped unread.
    if (line.length > 400_000 || !(line.includes('"type":"user"') || line.includes('"type":"assistant"'))) continue
    let row
    try { row = JSON.parse(line) } catch { continue }
    if (row.type === 'assistant' && open && !reply) reply = textOf(row.message).replace(/\s+/g, ' ').slice(0, 220)
    if (row.type !== 'user' || row.isSidechain) continue
    const text = textOf(row.message)
    if (!text) continue
    const kind = kindOf(text)
    if (open) {
      const same = text.toLowerCase().slice(0, 40) === open.said.toLowerCase().slice(0, 40)
      if (!kind && !same && reply) moments.push({ ...open, reply })
      open = null
      reply = ''
    }
    if (kind) {
      counts[kind] = (counts[kind] ?? 0) + 1
      open = { kind, said: text.replace(/\s+/g, ' ').slice(0, 260), when: row.timestamp ?? '' }
    }
  }
}
const lines = [`# When I was confused, and what landed`, '', `Read ${scanned} of ${files.length} session files; ${Object.values(counts).reduce((a, b) => a + b, 0)} confused messages; ${moments.length} where the next answer landed.`, '']
for (const [kind, n] of Object.entries(counts).sort((a, b) => b[1] - a[1])) lines.push(`- ${kind}: ${n}`)
for (const m of moments.slice(0, 60)) lines.push('', `**${m.kind}** (${m.when.slice(0, 10)})`, `You: ${m.said}`, `Landed: ${m.reply}`)
const digest = lines.join('\n') + '\n'
if (out) writeFileSync(out, digest)
else process.stdout.write(digest)
