// Writes the app's own lists for the site's docs page: every key (lib/shortcuts.ts) and every small trick
// (lib/tricks.ts). The page kept a copy of the keys by hand and it went stale
// (22 Dec: the Calendar's keys, picture cards' and ⇧⌘T were not on it).
//   node scripts/site-docs.mjs ../haligtree-site/lib/app-lists.json
// Run it when either list changes; without a file named, it prints what it would write.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

const root = path.resolve(import.meta.dirname, '..')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'site-docs-'))
// Only the words are wanted: what the lists lean on is stood in for, as in features-doc.mjs.
const words = async (file, standIns) => {
  const source = fs.readFileSync(path.join(root, 'src/renderer/src/lib', file), 'utf8').replace(/^import[\s\S]*?from\s+'[^']+'\s*;?\s*$/gm, '')
  const to = path.join(tmp, file.replace('.ts', '.mjs'))
  fs.writeFileSync(to, ts.transpileModule(standIns + source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText)
  return import(pathToFileURL(to).href)
}
try {
  const { SHORTCUTS, TYPED } = await words('shortcuts.ts', "const APP_NAME = 'Haligtree', focusToolsShown = () => true;\n")
  const { TRICKS } = await words('tricks.ts', '')
  const out = {
    keys: SHORTCUTS.filter((one) => !TYPED.includes(one.group)).map(({ group, keys, does, where }) => ({ group, keys, does, where })),
    typed: SHORTCUTS.filter((one) => TYPED.includes(one.group)).map(({ group, keys, does }) => ({ group, words: keys, does })),
    tricks: TRICKS.map(({ group, what, how }) => ({ group, what, how }))
  }
  const text = `${JSON.stringify(out, null, 1)}\n`
  const [to] = process.argv.slice(2)
  if (to) fs.writeFileSync(path.resolve(to), text)
  else process.stdout.write(text)
  console.error(`${out.keys.length} keys, ${out.typed.length} typed words, ${out.tricks.length} small tricks${to ? ` in ${to}` : ''}`)
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}
