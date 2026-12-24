import { useEffect, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { Check, FolderClosed, FolderOpen } from 'lucide-react'

import { chime } from '@/lib/sound'
import { switchBook } from '@/lib/books'
import { refuse, whyFailed } from './ui'
import { num } from '../../../../main/dates'
import type { VaultChoice } from '../../../../main/obsidian'
import { ImportSheet, SheetKey, TickBox } from './import-sheet'

/** `here`: the book open now, by name; `apart`: a new book of its own can be made for it (not from the sandbox). */
type Asked = { into: string | null; here: string; apart: boolean; vaults: VaultChoice[] }

/** Where a vault is, the home folder said as ~, and a long one cut at its start so its own folder shows. */
const shortPath = (path: string): string => {
  const home = path.replace(/^\/Users\/[^/]+/, '~')
  return home.length > 56 ? `…${home.slice(-55)}` : home
}
/** "1,240 notes"; "50,000+ notes" for one too large to count to its end. */
const notesIn = (one: VaultChoice): string => `${num(one.notes)}${one.more ? '+' : ''} ${one.notes === 1 && !one.more ? 'note' : 'notes'}`

/**
 * Import's first question when Obsidian is on this Mac: which of its vaults. Each by name, where it is and how many
 * notes it holds, the open one first and picked. It goes into the book you have open unless the box under the list asks
 * for a new book of its own. “Choose folders…” brings in part of one (import-folders.tsx), and the last row opens the folder dialog, for
 * a Notion export or anything else. ↑ and ↓ pick, ↵ brings it in, Esc puts it away.
 */
export function VaultPicker(): React.JSX.Element {
  const [asked, setAsked] = useState<Asked | null>(null)
  const [picked, setPicked] = useState(0)
  // Your own book unless you ask for another (the owner, 24 Dec: "why are we suggesting they first put them into a test book?").
  const [alone, setAlone] = useState(false)
  useEffect(() => {
    const onAsk = (event: Event): void => {
      chime('open')
      setPicked(0)
      setAlone(false)
      setAsked((event as CustomEvent<Asked>).detail)
    }
    window.addEventListener('haligtree:vault-pick', onAsk)
    return () => window.removeEventListener('haligtree:vault-pick', onAsk)
  }, [])
  const close = (): void => (chime('off'), setAsked(null))
  const apart = !!asked?.apart && alone
  /** `whole`: all of it, with no asking which folders. No vault: the folder dialog chooses one. */
  const bring = async (one: VaultChoice | null, whole = false): Promise<void> => {
    chime(whole ? 'send' : 'tap')
    setAsked(null)
    if (!apart) return void window.api.importFrom('vault', one?.path ?? null, whole)
    // Another folder: chosen here first, so the new book knows what to bring in.
    const root = one?.path ?? (await window.api.haligtree<string | null>('books:pick-vault').catch(() => null)) ?? null
    if (!root) return
    const named = one?.name ?? root.split('/').filter(Boolean).pop() ?? 'Vault'
    const id = await window.api.haligtree<string>('books:create', named).catch((error: unknown) => void refuse(`Could not make a book for ${named}: ${whyFailed(error)}`, 'error'))
    if (!id) return
    await switchBook(id, { root, whole })
  }
  const one = asked?.vaults[picked]
  const step = (to: number): void => {
    if (!asked) return
    const next = (to + asked.vaults.length) % asked.vaults.length
    setPicked(next)
    requestAnimationFrame(() => document.querySelectorAll<HTMLElement>('[data-vault]')[next]?.focus())
  }
  return (
    <AnimatePresence>
      {asked && one && (
        <ImportSheet key="vault" label="Which vault?" data-vault-picker="" first="[data-vault]" onLeave={close} onKey={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') return (step(picked + (event.key === 'ArrowDown' ? 1 : -1)), true)
          // On a vault ↵ brings it in; on any other key of the sheet it presses that one.
          if (event.key === 'Enter' && !(event.target as HTMLElement).closest('button:not([data-vault])')) return (void bring(one, true), true)
          return false
        }}>
          <h2>Which vault?</h2>
          <p data-vault-where className="ims-say">Its notes, tags, links and pictures are copied into {apart ? 'a new book' : asked.apart ? `${asked.here}, the book you have open` : asked.here}. The vault itself is never changed.</p>
          <div className="ims-rows ims-long mf-more" role="radiogroup" aria-label="Vaults">
            {asked.vaults.map((vault, at) => (
              <button key={vault.path} type="button" role="radio" aria-checked={at === picked} tabIndex={at === picked ? 0 : -1} data-vault={vault.name} data-own-focus="" className="ims-row"
                onClick={() => at !== picked && (chime('tap'), setPicked(at))} onDoubleClick={() => void bring(vault, true)}>
                <FolderClosed aria-hidden />
                <span className="ims-main"><b>{vault.name}</b><span className="ims-soft block truncate" title={vault.path}>{shortPath(vault.path)}</span></span>
                <span className="ims-soft">{notesIn(vault)}</span>
                <span aria-hidden className="ims-tick">{at === picked && <Check />}</span>
              </button>
            ))}
          </div>
          <div className="ims-rows">
            <button type="button" data-vault-other="" data-own-focus="" className="ims-row" onClick={() => void bring(null)}>
              <FolderOpen aria-hidden />
              <span className="ims-main">Choose another folder…</span>
              <span className="ims-soft">or a Notion export</span>
            </button>
          </div>
          {asked.apart && (
            <div className="ims-rows mt-3.5!">
              <button type="button" role="checkbox" aria-checked={alone} data-vault-apart="" data-own-focus="" className="ims-row" onClick={() => (chime(alone ? 'off' : 'on'), setAlone(!alone))}>
                <TickBox />
                <span className="ims-main">Put them in a new book of their own<br /><span className="ims-soft">Named “{one.name}”, and kept apart from your notes</span></span>
              </button>
            </div>
          )}
          <div className="ims-foot">
            <SheetKey look="bare" left data-vault-folders="" onClick={() => void bring(one)}>Choose folders…</SheetKey>
            <SheetKey look="bare" onClick={close}>Cancel</SheetKey>
            <SheetKey look="main" data-vault-bring="" onClick={() => void bring(one, true)}>{one.notes ? `Bring in ${notesIn(one)}` : 'Bring it in'}</SheetKey>
          </div>
        </ImportSheet>
      )}
    </AnimatePresence>
  )
}
