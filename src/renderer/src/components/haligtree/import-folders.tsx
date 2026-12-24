import { useEffect, useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { FolderClosed } from 'lucide-react'

import { isKey } from '@/lib/keys'
import { chime } from '@/lib/sound'
import { whenDrawn } from '@/lib/when-drawn'
import { num, plural } from '../../../../main/dates'
import type { Asked, NotesFolder } from '../../../../main/apple-notes'
import { Rolling, stopJob, toast, VirtualList } from './ui'
import { ImportSheet, SheetKey, TickBox } from './import-sheet'
import { ListSearch } from './note-list'
import { Orb } from './orb'
import { APP_NAME } from '../../../../main/name'

type From = 'Apple Notes' | 'Obsidian'
/** What main asks for: Apple Notes to be read (folders come once Notes answers), or a vault's folders, already counted. */
type Ask = { from: From; root?: string; name?: string; folders?: NotesFolder[]; refused?: Refused }
type Refused = Extract<Asked, { refused: string }>['refused']
type Step = { at: 'ask' } | { at: 'asking' } | { at: 'refused'; why: Refused; detail?: string } | { at: 'choose'; folders: NotesFolder[] }

/** Past this many folders, a field to find one stands over them. */
const FIND_OVER = 12

/** Notes said yes before: the sheet asks it straight away next time. */
const ALLOWED = 'appleNotesAllowed'
const allowed = (): boolean => {
  try {
    return localStorage.getItem(ALLOWED) === '1'
  } catch {
    return false
  }
}
const remember = (): void => {
  try {
    localStorage.setItem(ALLOWED, '1')
  } catch {
    // Asked with the explanation again next time, which does no harm.
  }
}

const REFUSED: Record<Refused, { head: string; line: string }> = {
  denied: { head: 'macOS said no', line: `${APP_NAME} is not allowed to read Notes. In Privacy & Security, open “Automation” and turn on “Notes” under ${APP_NAME}, then try again.` },
  waiting: { head: 'No answer yet', line: `macOS may still be asking whether ${APP_NAME} can read Notes. Answer “OK” in its box, then try again.` },
  none: { head: 'Nothing to bring in', line: 'Notes has no notes in any folder.' },
  failed: { head: 'Notes could not be read', line: 'Something went wrong asking Notes for its folders. Open Notes once, then try again.' }
}

/**
 * Bringing in Apple Notes or an Obsidian vault, folder by folder: which
 * folders, each with how many notes it holds, before anything comes in. For
 * Apple Notes it first says plainly what macOS will ask, and what a "no"
 * means. Every folder chosen becomes a folder in Writing, its notes "not yet
 * sorted". Main opens it (haligtree:import-folders) from every way in.
 */
export function ImportFolders(): React.JSX.Element {
  const [ask, setAsk] = useState<Ask | null>(null)
  const [step, setStep] = useState<Step>({ at: 'ask' })
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [cursor, setCursor] = useState(0)
  const [find, setFind] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const readNotes = (): void => {
    setStep({ at: 'asking' })
    void window.api.haligtree<Asked>('notes-import:folders').then((said) => {
      // “Stop”: back to the start, nothing read.
      if ('stopped' in said) return (setStep({ at: 'ask' }), toast('Stopped: nothing was read from Notes', undefined, 'info'))
      if ('refused' in said) return (chime('nope'), setStep({ at: 'refused', why: said.refused, detail: said.detail }))
      remember()
      chime('open')
      choose(said.folders)
    })
  }
  const choose = (folders: NotesFolder[]): void => {
    setStep({ at: 'choose', folders })
    // Every folder to begin with: leaving some out is the choice.
    setPicked(new Set(folders.filter((one) => one.count).map((one) => one.id)))
    setCursor(0)
    setFind('')
  }
  useEffect(() => {
    const onAsk = (event: Event): void => {
      const detail = (event as CustomEvent<Ask>).detail
      chime('open')
      setAsk(detail)
      if (detail.refused) return setStep({ at: 'refused', why: detail.refused })
      if (detail.folders) return choose(detail.folders)
      if (allowed()) return readNotes()
      setStep({ at: 'ask' })
    }
    window.addEventListener('haligtree:import-folders', onAsk)
    return () => window.removeEventListener('haligtree:import-folders', onAsk)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => void (ask && whenDrawn(() => list.current, (one) => one.focus())), [ask, step.at])
  const close = (): void => (chime('off'), setAsk(null))
  const folders = step.at === 'choose' ? step.folders : []
  const chosen = folders.filter((one) => picked.has(one.id))
  const total = chosen.reduce((sum, one) => sum + one.count, 0)
  const said = find.trim().toLocaleLowerCase()
  const shown = said ? folders.filter((one) => one.name.toLocaleLowerCase().includes(said)) : folders
  const toggle = (id: string): void => {
    chime('tap')
    setPicked((was) => {
      const next = new Set(was)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  const every = folders.length > 0 && folders.every((one) => picked.has(one.id) || !one.count)
  const all = (on: boolean): void => (chime('tap'), setPicked(new Set(on ? folders.filter((one) => one.count).map((one) => one.id) : [])))
  const bring = (): void => {
    if (!ask || !total) return void chime('nope')
    chime('send')
    void window.api.haligtree('notes-import:run', ask.from, chosen, ask.root)
    setAsk(null)
  }
  const walk = (by: 1 | -1): void => setCursor((at) => Math.max(0, Math.min(shown.length - 1, at + by)))
  const obsidian = ask?.from === 'Obsidian'
  const title = obsidian ? `Bring in ${ask?.name ?? 'your vault'}` : 'Bring in Apple Notes'
  return (
    <AnimatePresence>
      {ask && (
        <ImportSheet key="import-folders" label={title} data-import-folders={step.at} onLeave={close} onKey={(event) => {
          if (step.at !== 'choose') return false
          const typing = (event.target as HTMLElement).tagName === 'INPUT'
          // A key of the sheet in hand (Cancel, “Untick all”) is pressed by Space and ↵; a folder's row is not one.
          const onKey = (event.target as HTMLElement).closest('.timer-key')
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') return (walk(event.key === 'ArrowDown' ? 1 : -1), true)
          if (event.key === ' ' && !typing && !onKey && shown[cursor]) return (shown[cursor].count ? toggle(shown[cursor].id) : chime('nope'), true)
          if (!typing && isKey(event, '⌘A')) return (all(!every), true)
          if (event.key === 'Enter' && !typing && !onKey) return (bring(), true)
          return false
        }}>
          {step.at !== 'choose' && <h2>{title}</h2>}

          {step.at === 'ask' && (
            <div data-notes-ask="">
              <p className="ims-say">{APP_NAME} reads your notes through the Notes app, folder by folder: their words, lists, links, pictures and dates.</p>
              <p className="ims-say mt-2.5!"><strong className="font-semibold text-foreground">macOS will ask once</strong> whether {APP_NAME} may control Notes. Choose “OK”. {APP_NAME} only reads; nothing in Notes is changed.</p>
              <div className="ims-foot">
                <SheetKey look="bare" onClick={close}>Cancel</SheetKey>
                <SheetKey look="main" data-notes-continue="" autoFocus onClick={() => (chime('tap'), readNotes())}>Continue</SheetKey>
              </div>
            </div>
          )}

          {step.at === 'asking' && (
            <div className="mt-3 flex flex-col items-start gap-2">
              <Orb state="working" label="Asking Notes for its folders…" stop={() => stopJob('notes-folders')} />
              <p className="ims-say">If macOS asks whether {APP_NAME} may control Notes, choose “OK”.</p>
            </div>
          )}

          {step.at === 'refused' && (
            <div data-notes-refused={step.why}>
              <p className="mt-2.5 text-[14.9px] font-semibold">{REFUSED[step.why].head}</p>
              <p className="ims-say">{REFUSED[step.why].line}</p>
              {step.detail && <p className="ims-say truncate" title={step.detail}>{step.detail}</p>}
              <div className="ims-foot">
                <SheetKey look="bare" onClick={close}>Close</SheetKey>
                {step.why === 'denied' && <SheetKey onClick={() => (chime('open'), void window.api.haligtree('notes-import:privacy'))}>Open Privacy settings</SheetKey>}
                {step.why !== 'none' && <SheetKey look="main" autoFocus onClick={() => (chime('tap'), readNotes())}>Try again</SheetKey>}
              </div>
            </div>
          )}

          {step.at === 'choose' && (
            <>
              {/* What you are about to do, counting as you tick. */}
              <h2 data-folders-total={total}>{chosen.length ? <><Rolling text={num(total)} /> {total === 1 ? 'note' : 'notes'} from <Rolling text={num(chosen.length)} /> {chosen.length === 1 ? 'folder' : 'folders'}</> : 'No folder chosen'}</h2>
              <p className="ims-say">Each folder keeps its name, in Writing{obsidian ? ', with the folders in it' : ''}. Nothing in {obsidian ? (ask.name ?? 'the vault') : 'Notes'} is changed.</p>
              {folders.length > FIND_OVER && (
                <ListSearch value={find} onChange={(words) => (setFind(words), setCursor(0))} onStep={walk} onDone={() => list.current?.focus()} placeholder="Find a folder" className="w-full" />
              )}
              <div ref={list} tabIndex={0} role="listbox" aria-multiselectable="true" aria-label="Folders" data-walk="" className="ims-rows ims-long mf-more">
                {shown.length ? (
                  <VirtualList items={shown} keyOf={(one) => one.id || '(top)'} cursor={cursor} estimate={38} rowClass="">
                    {(one, at) => {
                      const on = picked.has(one.id)
                      return (
                        <button type="button" role="option" aria-selected={on} tabIndex={-1} data-pickable="" data-on={at === cursor ? '' : undefined} data-import-folder={one.name} disabled={!one.count}
                          onMouseMove={() => at !== cursor && setCursor(at)} onClick={() => toggle(one.id)} className="ims-row">
                          <TickBox />
                          <FolderClosed aria-hidden />
                          <span className="ims-main">{one.name}{obsidian && !one.id && <span className="ims-soft"> (notes at the top)</span>}</span>
                          <span data-folder-unread={one.unread ? '' : undefined} className={one.unread ? 'max-w-[55%] text-[13.4px]' : 'ims-soft'}>{one.unread ? `Could not be read: ${one.unread}` : plural(one.count, 'note')}</span>
                        </button>
                      )
                    }}
                  </VirtualList>
                ) : <p className="ims-none">No folder has “{find.trim()}” in its name.</p>}
              </div>
              <div className="ims-foot">
                <SheetKey look="bare" left data-folders-all="" onClick={() => all(!every)}>{every ? 'Untick all' : 'Tick all'}<kbd className="font-sans font-medium opacity-60">⌘A</kbd></SheetKey>
                <SheetKey look="bare" onClick={close}>Cancel</SheetKey>
                <SheetKey look="main" data-folders-bring={total} disabled={!total} onClick={bring}>{total ? 'Bring them in' : 'Choose a folder'}</SheetKey>
              </div>
            </>
          )}
        </ImportSheet>
      )}
    </AnimatePresence>
  )
}
