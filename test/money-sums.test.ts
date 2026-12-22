// Money sums in a note (`$40 in EUR =`, extensions/calc.ts) when the exchange rates cannot be had: the line says why and
// fills in by itself later. Run with: node --test test/money-sums.test.ts
import { mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { setTimeout as pause } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { Schema } from '@tiptap/pm/model'
import { EditorState, type Plugin } from '@tiptap/pm/state'
import type { DecorationSet } from '@tiptap/pm/view'

registerHooks({
  resolve: (name, context, next) => {
    if (name === '@/lib/motion') return { url: 'data:text/javascript,export const still = () => true', shortCircuit: true }
    const file = name.startsWith('@/') ? new URL(`../src/renderer/src/${name.slice(2)}.ts`, import.meta.url).href : name.startsWith('.') && context.parentURL ? new URL(`${name}.ts`, context.parentURL).href : ''
    return next(file.startsWith('file:') && existsSync(fileURLToPath(file)) ? file : name, context)
  }
})
const line = { on: true, asked: 0, eur: 0.5 as number | null }
const kept = new Map<string, string>()
const windowStub = new EventTarget()
Object.defineProperty(globalThis, 'navigator', { value: { get onLine() { return line.on } }, configurable: true })
Object.assign(globalThis, {
  window: windowStub,
  localStorage: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) },
  fetch: async () => {
    line.asked++
    if (!line.on) throw new TypeError('Failed to fetch')
    return line.eur ? Response.json({ rates: { USD: 1, EUR: line.eur } }) : new Response('busy', { status: 503 })
  }
})
mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-19T10:00:00Z') })
const { Calc } = await import('../src/renderer/src/extensions/calc.ts')

const schema = new Schema({ nodes: { doc: { content: 'paragraph+' }, paragraph: { content: 'text*' }, text: {} } })
const [plugin] = (Calc.config.addProseMirrorPlugins as () => Plugin[]).call({})
let state = EditorState.create({
  plugins: [plugin],
  doc: schema.node('doc', null, ['$40 in EUR =', 'hotel = €30', 'hotel * 2 =', '$40 * 2 ='].map((words) => schema.node('paragraph', null, [schema.text(words)])))
})
plugin.spec.view!({ get state() { return state }, dispatch: (tr: never) => void (state = state.apply(tr)) } as never)
/** What each line that ends in `=` shows after it, once what was asked for has come. */
const shown = async (): Promise<string[]> => {
  await pause(60)
  const drawn = plugin.props.decorations!.call(plugin, state) as DecorationSet
  return drawn.find().map((one) => (one.spec.key as string).replace('calc: ', ''))
}
/** A key pressed in the first line, and taken back. */
const typing = (): void => {
  state = state.apply(state.tr.insertText('0', 2))
  state = state.apply(state.tr.delete(2, 3))
}

test('money sums offline, then online, then days later with the service down', async () => {
  line.on = false
  for (let end = 40; end && !(await shown()).length; end--);
  const none = 'no connection to fetch the exchange rates'
  assert.deepEqual(await shown(), [none, none, '$80.00'], 'a line with no answer says why; dollars alone need no rates')
  typing()
  await shown()
  assert.equal(line.asked, 1, 'a key in the line asked again at once')

  // Back on a connection: the lines fill in by themselves.
  line.on = true
  windowStub.dispatchEvent(new Event('online'))
  assert.deepEqual(await shown(), ['€20.00', '€60.00', '$80.00'])

  // Two days on, the app still open and the service not answering: the last rates, and whose day they are.
  mock.timers.setTime(Date.parse('2026-12-21T10:00:00Z'))
  line.eur = null
  typing()
  assert.deepEqual(await shown(), ['€20.00 at rates of 19 Dec', '€60.00 at rates of 19 Dec', '$80.00'])
  // It answers again: the next key in the line gets the day's own.
  line.eur = 0.25
  mock.timers.setTime(Date.parse('2026-12-21T10:01:00Z'))
  typing()
  assert.deepEqual(await shown(), ['€10.00', '€60.00', '$80.00'])
})
