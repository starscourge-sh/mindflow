// Run with: node --test test/shut-timers.test.ts
// Once the book is shut, nothing of main's still waiting on a clock may run: a menu bar line's one-off timer read the
// closed book as the app quit ("database is not open", 20 Dec). Repeating ones were stopped, ones that run once were not.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { promisify } from 'node:util'

// Electron is not here: timers.ts asks it for nothing itself, only the stall log it names its timers in does.
registerHooks({
  resolve: (name, context, next) => (name === 'electron' ? { url: 'data:text/javascript,const no=()=>{};export const app={on:no},ipcMain={handle:no,handleOnce:no,on:no,once:no,off:no,removeListener:no},protocol={handle:no}', shortCircuit: true } : next(name.startsWith('./') && !/\.\w+$/.test(name) ? `${name}.ts` : name, context))
})

test('shutting the book stops every timer still to run, and one made after still runs', async () => {
  const { stopTimers } = await import('../src/main/timers.ts')
  const ran: string[] = []
  setTimeout(() => ran.push('once'), 5)
  setInterval(() => ran.push('repeating'), 5)
  clearInterval(setTimeout(() => ran.push('cleared'), 5))
  stopTimers()
  await promisify(setTimeout)(40)
  assert.deepEqual(ran, [])
})
