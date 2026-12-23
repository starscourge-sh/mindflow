// A recording left behind whose files cannot be made (native/meeting.swift recover), and the reason the person is given.
// Run with: node --test test/meeting-finish.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('“Keep” on a recording whose folder takes no files says that, not that the disk is full', { skip: process.platform !== 'darwin' }, () => {
  const folder = mkdtempSync(join(tmpdir(), 'meeting-'))
  // A second of quiet on each side, 16,000 samples of two bytes.
  for (const name of ['you.pcm', 'others.pcm']) writeFileSync(join(folder, name), Buffer.alloc(32_000))
  writeFileSync(join(folder, 'recording.lock'), '')
  const keep = (): Record<string, { code: string; message: string }>[] =>
    spawnSync(process.env.HALIGTREE_MEETING_HELPER ?? join(import.meta.dirname, '../resources/meeting'), ['recover', folder], { encoding: 'utf8', timeout: 30_000 }).stdout.trim().split('\n').map((line) => JSON.parse(line))
  try {
    chmodSync(folder, 0o555)
    const [{ error }] = keep()
    assert.equal(error?.code, 'unfinished')
    assert.doesNotMatch(error.message, /room|space|full/i)
    assert.match(error.message, /could not be finished: .+Nothing is lost/)
    // Put right, the same “Keep” makes it.
    chmodSync(folder, 0o755)
    assert.ok(keep().some((line) => line.saved))
  } finally {
    chmodSync(folder, 0o755)
    rmSync(folder, { recursive: true, force: true })
  }
})
