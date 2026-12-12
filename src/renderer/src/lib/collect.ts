import { useSyncExternalStore } from 'react'

import { cue } from './cues'

/**
 * Collect what I copy, as every window sees it. The collecting itself is main's (main/collect.ts): it watches the
 * clipboard and writes each copy into the note, window or none. A window only shows it (components/haligtree/
 * collect-pill.tsx) and asks for it on or off.
 */
export type Collecting = { id: string; title: string; count: number; made: boolean }

type Api = {
  collect?: {
    now: () => Promise<Collecting | null>
    start: (into?: string) => Promise<Collecting | null>
    stop: () => Promise<void>
    undo: (id: string) => Promise<boolean | 'changed'>
  }
}
export const collectApi = (): Api['collect'] => (window as unknown as { api?: Api }).api?.collect

let state: Collecting | null = null
const listeners = new Set<() => void>()
const tell = (): void => listeners.forEach((one) => one())
const subscribe = (listener: () => void): (() => void) => (
  listeners.add(listener),
  () => void listeners.delete(listener)
)
const put = (now: Collecting | null): void => {
  if (JSON.stringify(now) === JSON.stringify(state)) return
  state = now
  tell()
}

window.addEventListener('haligtree:collect-state', (event) =>
  put((event as CustomEvent<Collecting | null>).detail ?? null)
)
// A window opened while collecting is on shows it from its first frame on.
void collectApi()
  ?.now()
  .then(put, () => undefined)

export const isCollecting = (): boolean => !!state
export const collectingNow = (): Collecting | null => state
export const useCollecting = (): Collecting | null => useSyncExternalStore(subscribe, () => state)

/** On: into a new note in the Inbox, or into `into` (a note's own menu). */
export function startCollect(into?: string): void {
  const api = collectApi()
  if (!api) return
  cue('collect-start')
  void api.start(into).then((now) => put(now))
}

export function stopCollect(): void {
  if (!state) return
  cue('collect-stop')
  void collectApi()?.stop()
}

/** ⌘K's line, the same in every window: on, or how far it has got and the way to stop. */
export const collectLine = (
  now: Collecting | null
): { label: string; hint: string; keys: string; cue: null; run: () => void } =>
  now
    ? {
        label: 'Stop collecting what I copy',
        hint: `${now.count === 1 ? '1 copy' : `${now.count} copies`} so far, in “${now.title}”`,
        keys: '⌃⌥⌘C',
        cue: null,
        run: stopCollect
      }
    : {
        label: 'Collect what I copy',
        hint: 'Everything you copy goes into a new note, until you stop',
        keys: '⌃⌥⌘C',
        cue: null,
        run: () => startCollect()
      }
