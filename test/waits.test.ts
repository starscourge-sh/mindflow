import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { CHEER_WAIT } from '../src/main/goal-days.ts'
import { TAKE_BACK } from '../src/main/waits.ts'

// One length each to take back, to read and to answer (the owner, 24 Dec: six notices had six lengths of their own).
const src = new URL('../src/renderer/src', import.meta.url).pathname
const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((one) => /\.tsx?$/.test(one))

test('no notice keeps a length of its own: each reads main/waits.ts', () => {
  const own: string[] = []
  for (const file of files) {
    if (file.endsWith('patience.ts')) continue
    readFileSync(join(src, file), 'utf8').split('\n').forEach((line, at) => {
      const call = line.match(/usePatience\((.*)/)?.[1]
      if (call && /\d{3,}|\d_\d{3}/.test(call.replace(/'[^']*'/g, ''))) own.push(`${file}:${at + 1}`)
      if (/const LINGER_?\w* = \d/.test(line) && !/86400000/.test(line)) own.push(`${file}:${at + 1}`)
    })
  }
  assert.deepEqual(own, [])
})

test('confetti for a goal waits as long as its Undo can be pressed', () => assert.equal(CHEER_WAIT, TAKE_BACK))
