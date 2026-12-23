// Speech into words when it goes wrong: a voice note whose words stop part way, and a helper that will not run, each
// said as what it is (main/transcribe.ts, main/dictation.ts). A small script stands in for Apple's helpers: nothing is
// heard, asked or played. Run with: node --test test/speech-into-words.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chmodSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const folder = mkdtempSync(join(tmpdir(), 'speech-'))
const helper = join(folder, 'helper')
const handlers = new Map<string, (...args: unknown[]) => unknown>()
Object.assign(globalThis, { speechWorld: { handle: (name: string, run: (...args: unknown[]) => unknown) => handlers.set(name, run) } })
const made = (code: string): { url: string; shortCircuit: true } => ({ url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true })
registerHooks({
  resolve: (name, context, next) => {
    if (name === 'electron') return made('export const ipcMain = globalThis.speechWorld; export const app = { getLocale: () => "en-GB", on: () => undefined }; export const shell = {}')
    if (name.includes('?asset')) return made(`export default ${JSON.stringify(helper)}`)
    if (name === './pictures') return made(`export const assetsDir = () => ${JSON.stringify(folder)}`)
    const file = name.startsWith('.') && context.parentURL ? new URL(`${name}.ts`, context.parentURL).href : ''
    return next(file.startsWith('file:') && existsSync(fileURLToPath(file)) ? file : name, context)
  }
})
process.env.HALIGTREE_QA_AWAY = '1'
const { transcribe } = await import('../src/main/transcribe.ts')
const { registerDictation } = await import('../src/main/dictation.ts')
registerDictation()
const note = `haligtree://assets/${'a'.repeat(64)}.m4a`
/** The helper as a script: what it says of permission, then the lines it says of a recording. */
const says = (...lines: object[]): void => {
  writeFileSync(helper, `#!/bin/sh\nif [ "$1" = --status ]; then echo '{"status":"granted"}'; exit 0; fi\n${lines.map((line) => `echo '${JSON.stringify(line)}'`).join('\n')}\n`)
  chmodSync(helper, 0o755)
}
const first = { text: 'Ring the plumber.', start: 0, end: 2.5 }
const stopped = { error: { code: 'failed', message: 'The words could not be made out: the recogniser went away' } }

test('a voice note into words: whole, half, quiet, and with a helper that will not run', { skip: process.platform !== 'darwin' }, async () => {
  try {
    says({ segment: first }, { done: { text: first.text } })
    assert.deepEqual(await transcribe(note), { segments: [first], text: first.text })
    says({ segment: first }, stopped)
    assert.deepEqual(await transcribe(note), { segments: [first], text: first.text, cut: stopped.error.message }, 'half the words passed for the whole, or were thrown away')
    says(stopped)
    assert.deepEqual(await transcribe(note), stopped)
    says({ done: { text: '' } })
    assert.deepEqual(await transcribe(note), { segments: [], text: '' })

    rmSync(helper)
    const talk = (await handlers.get('haligtree:dictate:start')!({ sender: { isDestroyed: () => true } })) as typeof stopped
    for (const { error } of [(await transcribe(note)) as typeof stopped, talk]) {
      assert.match(error.message, /did not start|could not start/)
      assert.doesNotMatch(error.message, /may not|Allow/, 'a helper that did not run was read as macOS saying no')
    }
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})
