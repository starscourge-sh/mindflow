import { watch, type FSWatcher } from 'node:fs'
import { mkdir, readFile, readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { Notification, app } from 'electron'
import { captureShared, setting } from './captures'
import { clip } from './clip'

/**
 * "Share › Haligtree" in the Share menu of Safari, Dia and most apps (item 69). Mac only: the extension
 * (native/share/ShareViewController.swift, built by native/build-share.sh into the app's PlugIns) writes what an app
 * shared, the page's exact address and name and any words picked, as one small JSON file into a drop folder, and wakes
 * the app. This reads each file the moment it lands (the folder's own change event, no polling), keeps it as a quote or
 * a link, says so as "Send to Haligtree" does, and deletes the file. A file that landed while the app was shut waits
 * and is read at start. A drop folder rather than a link of its own, so a web page can never put words into the Inbox.
 */

/** The drop folder, beside (never inside) the data folder. A test run sets its own, and never watches the real one. */
const dropFolder = (): string | null =>
  process.env.HALIGTREE_SHARE_DIR ?? (process.env.HALIGTREE_USER_DATA ? null : join(app.getPath('appData'), 'Haligtree Share'))

type Shared = { url?: unknown; title?: unknown; text?: unknown }
const asText = (value: unknown): string => (typeof value === 'string' ? value : '')

/** One dropped file, kept and said, then removed. A file that is not whole JSON is removed too: nothing else would ever read it. */
async function take(folder: string, name: string): Promise<void> {
  const path = join(folder, name)
  let shared: Shared = {}
  try { shared = JSON.parse(await readFile(path, 'utf8')) as Shared } catch { /* not a sharing: removed below */ }
  const [url, title, text] = [asText(shared.url), asText(shared.title), asText(shared.text)]
  // Kept first, whole, then removed: one that could not be kept waits here for the next start, never lost.
  const made = captureShared({ url, title, text })
  await rm(path, { force: true })
  if (!made || process.env.HALIGTREE_QA_AWAY) return
  new Notification({ title: 'In your Inbox', body: clip(text.replace(/\s+/g, ' ').trim() || title || url, 90), silent: !setting('sounds', true) }).show()
}

let watcher: FSWatcher | null = null
/** One look at a time, in turn: two at once found the same file, and one of them said it was done while the other was still keeping it. */
let last: Promise<void> = Promise.resolve()
async function keepAll(folder: string): Promise<void> {
  for (const name of await readdir(folder).catch(() => [] as string[])) if (name.endsWith('.json')) await take(folder, name).catch(() => undefined)
}
/** Read what is waiting, then every file that lands. Quits the watch with the app. */
export async function registerShare(): Promise<void> {
  const folder = process.platform === 'darwin' ? dropFolder() : null
  if (!folder) return
  await mkdir(folder, { recursive: true }).catch(() => undefined)
  const read = (): Promise<void> => (last = last.then(() => keepAll(folder)))
  // The extension renames a whole file into place, so a `.json` is never half written.
  watcher?.close()
  watcher = watch(folder, () => void read())
  app.once('will-quit', () => watcher?.close())
  await read()
}
