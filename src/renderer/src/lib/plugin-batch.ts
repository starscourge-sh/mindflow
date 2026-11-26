import type { Editor } from "@tiptap/core"
import type { Plugin, PluginKey } from "@tiptap/pm/state"

type Merge = (plugin: Plugin, plugins: Plugin[]) => Plugin[]

/**
 * Plugins added to a note after it is made (the grip, the picture, table and selection bars) join in one step.
 * Each one added rebuilt every plugin's view and drew the note again: on the 6,672-block "Exam Cliff Notes" one
 * took 136 ms, and four joined one after another as it opened. Those asked for in one breath are added together at
 * its end, in one change; one taken away before then is simply never added. Only while the note opens (its first
 * two seconds): later, a plugin added is added at once, for code that speaks to it straight after.
 */
export function batchPlugins(editor: Editor): void {
  let queued: [Plugin, Merge | undefined][] = []
  const register = editor.registerPlugin.bind(editor)
  const unregister = editor.unregisterPlugin.bind(editor)
  const flush = (): void => {
    const list = queued
    queued = []
    if (editor.isDestroyed || !list.length) return
    if (list.length === 1) return void register(list[0][0], list[0][1])
    let plugins = [...editor.state.plugins]
    for (const [plugin, merge] of list) plugins = merge ? merge(plugin, plugins) : [...plugins, plugin]
    editor.view.updateState(editor.state.reconfigure({ plugins }))
  }
  const until = performance.now() + 2000
  editor.registerPlugin = ((plugin: Plugin, merge?: Merge) => {
    if (performance.now() > until) return (flush(), register(plugin, merge))
    queued.push([plugin, merge])
    if (queued.length === 1) queueMicrotask(flush)
    return editor.state
  }) as typeof editor.registerPlugin
  editor.unregisterPlugin = ((name: string | PluginKey | (string | PluginKey)[]) => {
    const names = ([] as (string | PluginKey)[]).concat(name).map((one) => (typeof one === "string" ? `${one}$` : (one as unknown as { key: string }).key))
    queued = queued.filter(([plugin]) => !names.some((start) => (plugin as unknown as { key: string }).key.startsWith(start)))
    return unregister(name)
  }) as typeof editor.unregisterPlugin
}
