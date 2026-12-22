// Run with: node --test test/one-reload.test.ts
// The owner has `npm run dev` open while a finished branch comes into its folder: 437 files changed at once, and every
// window loaded itself again for each of them, for 25 minutes (22 Dec). One save still shows in place, with no reload.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { oneReload } from '../scripts/one-reload.ts'

const change = async (files: string[]): Promise<{ sent: string[]; told: number }> => {
  const sent: string[] = []
  const environment = { name: 'client', hot: { send: ({ type }: { type: string }) => sent.push(type) } }
  const { handler } = oneReload().hotUpdate as unknown as { handler: (this: unknown, change: { file: string }) => Promise<unknown[] | undefined> }
  const answers = await Promise.all(files.map((file) => handler.call({ environment }, { file })))
  return { sent, told: answers.filter((one) => one === undefined).length }
}

test('a branch brought in loads the windows again once; a file or two saved are told as they are', async () => {
  assert.deepEqual(await change(Array.from({ length: 437 }, (_, at) => `src/${at}.tsx`)), { sent: ['full-reload'], told: 0 })
  assert.deepEqual(await change(['src/one.tsx', 'src/two.tsx']), { sent: [], told: 2 })
})
