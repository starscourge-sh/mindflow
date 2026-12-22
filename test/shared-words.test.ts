// “Share › Haligtree” (main/share.ts): a whole chapter shared while the book could not take it is still there, whole, at
// the next start. Run with: node --test test/shared-words.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const world = { shut: true, kept: [] as { url: string; title: string; text: string }[], quit: () => {} }
Object.assign(globalThis, { shareWorld: world })
const made = (code: string): { url: string; shortCircuit: true } => ({ url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true })
registerHooks({
  resolve: (name, context, next) => {
    if (name === 'electron') return made('export class Notification {}; export const app = { once: (_, run) => (shareWorld.quit = run) }')
    if (name === './captures') return made('export const setting = () => true; export const captureShared = (one) => { if (shareWorld.shut) throw new Error("The database connection is not open"); shareWorld.kept.push(one); return "id" }')
    const file = name.startsWith('.') && context.parentURL ? new URL(`${name}.ts`, context.parentURL).href : ''
    return next(file.startsWith('file:') && existsSync(fileURLToPath(file)) ? file : name, context)
  }
})

test('a chapter shared as the book was closing is kept whole at the next start', { skip: process.platform !== 'darwin' }, async () => {
  const drop = mkdtempSync(join(tmpdir(), 'share-'))
  Object.assign(process.env, { HALIGTREE_SHARE_DIR: drop, HALIGTREE_QA_AWAY: '1' })
  const { registerShare } = await import('../src/main/share.ts')
  const chapter = { url: `https://example.com/book?at=${'a'.repeat(5000)}`, title: 'Chapter one', text: 'All happy families are alike. '.repeat(4000) }
  try {
    writeFileSync(join(drop, 'one.json'), JSON.stringify(chapter))
    await registerShare()
    assert.deepEqual([world.kept.length, readdirSync(drop)], [0, ['one.json']], 'it was thrown away before it was kept')
    world.shut = false
    await registerShare()
    assert.deepEqual([world.kept, readdirSync(drop)], [[chapter], []])
  } finally {
    world.quit()
    rmSync(drop, { recursive: true, force: true })
  }
})
