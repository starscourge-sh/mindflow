// Writes docs/FEATURES.md: every feature on the app's own list (src/renderer/src/lib/powers.ts, the "What Haligtree
// can do" page), each one checked against the code. Run it again whenever the list changes:  node scripts/features-doc.mjs
// What it checks, for each feature: its card has a demo (power-demos.tsx); the Settings section and setting it points
// at exist (settings-view.tsx); the page it opens is a page the app has; every “button or menu name” in its words is
// somewhere in the source. A check is the code's word only: nothing here clicks. The hand-kept part of the file, above
// the marker, says which features were tried by a person and which do not work.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

const root = path.resolve(import.meta.dirname, '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')

// The app's list: its imports lean on React and the database, so they are swapped for stand-ins and only the words are kept.
const standIns = `const useEffect = () => {}, useState = () => [null, () => {}]; const haligtree = {}, notes = {}, onboarding = {}; const SANDBOX = ''; const APP_NAME = 'Haligtree', LEARN_TAG = 'learn-haligtree';\n`
const source = read('src/renderer/src/lib/powers.ts').replace(/^import[\s\S]*?from\s+'[^']+'\s*;?\s*$/gm, '')
const js = ts.transpileModule(standIns + source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'features-')), 'powers.mjs')
fs.writeFileSync(tmp, js)
let list
try { list = await import(pathToFileURL(tmp).href) } finally { fs.rmSync(path.dirname(tmp), { recursive: true, force: true }) }

// Everything the app says, to look labels up in (the renderer and the main process, not the tests).
const sources = execFileSync('git', ['ls-files', 'src/renderer/src', 'src/main'], { cwd: root, encoding: 'utf8' }).split('\n').filter((f) => /\.(tsx?|css)$/.test(f))
const all = sources.map((f) => read(f)).join('\n').toLowerCase()
// The same, without the list itself and its demos: a key only those two name has no handler to point at.
const others = sources.filter((f) => !/lib\/powers\.ts$|power-demos\.tsx$/.test(f)).map((f) => read(f)).join('\n')
const home = read('src/renderer/src/home.tsx')
const settings = read('src/renderer/src/components/haligtree/settings-view.tsx')
const demos = read('src/renderer/src/components/haligtree/power-demos.tsx')
const demoIds = new Set([...demos.slice(demos.indexOf('export const DEMOS')).matchAll(/(?:^|[\s,{])'?([\w]+)'?: \w+Demo\b/g)].map((m) => m[1]))
const kinds = new Set([...read('src/renderer/src/components/capture-kinds/capture-kind-picker.tsx').matchAll(/\{ id: "(\w+)", label:/g)].map((m) => m[1]))
const sections = new Set([...settings.matchAll(/\{ title: '([^']+)', icon: /g)].map((m) => m[1]))

/** The words of a “label”, without its end marks, so “Files…” and “Files” both look for "files". */
const clean = (label) => label.replace(/[….?!:]+$/, '').trim().toLowerCase()
// Words a person types, or an example: not a name the app draws.
const EXAMPLE = /^(#|@|\/|[a-z]+:: |\d|essay|will i|write |12 )/i

function check(p) {
  const problems = []
  if (!demoIds.has(p.id)) problems.push('no demo on its card')
  const { view, settings: section, find } = p.show
  if (view?.startsWith('kind:')) { if (!kinds.has(view.slice(5))) problems.push(`kind “${view.slice(5)}” not found`) }
  else if (view && view !== 'settings' && !new RegExp(`['"]${view}['"]`).test(home) && !new RegExp(`id: '${view}'`).test(all)) problems.push(`page “${view}” not found`)
  if (section && !sections.has(section)) problems.push(`Settings section “${section}” not found`)
  if (view === 'settings' && find && !all.includes(find.toLowerCase())) problems.push(`setting “${find}” not in Settings`)
  for (const key of (p.keys ?? []).filter((k) => k.length > 1 && !/^[↵⇥⌫]/.test(k) && k !== 'Space')) if (!others.includes(key)) problems.push(`key ${key} is named nowhere else in the source`)
  for (const text of [p.tryIt, p.line, p.show.text].filter(Boolean)) {
    for (const [, label] of text.matchAll(/“([^”]+)”/g)) {
      if (EXAMPLE.test(label) || label.length > 48) continue
      if (!all.includes(clean(label))) problems.push(`“${label}” is not in the source`)
    }
  }
  return [...new Set(problems)]
}

const rows = list.POWERS.map((p) => ({ p, problems: check(p) }))
const bad = rows.filter((r) => r.problems.length)
console.log(`${rows.length} features, ${bad.length} with a check that failed`)
for (const r of bad) console.log(`- ${r.p.id}: ${r.problems.join('; ')}`)

/** Which Macs get a feature, in the app's own words (src/main/needs.ts). */
const NEEDS = { macos15: 'macOS 15 and later', macos26: 'macOS 26 and later', ai: 'Apple Intelligence (Apple silicon, macOS 26)' }
const cell = (text = '') => text.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim()
const table = (group) => {
  const mine = rows.filter((r) => r.p.group === group.id)
  const lines = [`### ${group.id} (${mine.length})`, '', group.line, '', '| Feature | What it does | How to try it | Keys | Needs | Code check |', '| --- | --- | --- | --- | --- | --- |']
  for (const { p, problems } of mine) {
    lines.push(`| ${cell(p.name)} \`${p.id}\` | ${cell(p.line)} | ${cell(p.tryIt ?? p.show.text)} | ${cell(p.keys?.join(' '))} | ${cell(NEEDS[p.needs])} | ${problems.length ? cell(problems.join('; ')) : 'wired'} |`)
  }
  return lines.join('\n')
}
const generated = [
  `${rows.length} features in ${list.GROUPS.length} groups, read from \`src/renderer/src/lib/powers.ts\` by \`node scripts/features-doc.mjs\`. ${rows.length - bad.length} pass every code check; ${bad.length} are flagged in the last column.`,
  '',
  ...list.GROUPS.map(table).flatMap((block) => [block, '']),
].join('\n')

const file = path.join(root, 'docs/FEATURES.md')
const text = fs.readFileSync(file, 'utf8')
const [start, end] = ['<!-- features:start -->', '<!-- features:end -->']
if (!text.includes(start) || !text.includes(end)) { console.error(`docs/FEATURES.md needs ${start} and ${end} round the list.`); process.exit(1) }
fs.writeFileSync(file, `${text.slice(0, text.indexOf(start) + start.length)}\n\n${generated}\n${text.slice(text.indexOf(end))}`)
console.log('docs/FEATURES.md written')
if (process.argv.includes('--check')) process.exit(bad.length ? 1 : 0)
