import { warmBin } from '@/lib/fly-home'
import { useEffect, useState, type CSSProperties } from 'react'
import { ReadsIn } from '@/lib/reads-in'
import type { Editor, JSONContent } from '@tiptap/core'

import { HaligtreeEditor } from '../haligtree'
import { useCaptures } from '../capture-list'
import { CaptureAfter, CaptureLead, CapturePlace, CaptureProps, PageTitle, captureDots, captureHead, isTitled } from './captures-view'
import { ItemDetail } from './items-view'
import { GoalDetail } from './goals-view'
import { TaskDetail } from './tasks-view'
import { NotePreview } from './note-preview'
import { NoteFoot } from './note-foot'
import { SessionFooter } from './session-footer'
import { notePowers } from './note-powers'
import { Tip, Toaster, pin, useEscapeLeavesEditor } from './ui'
import { NoteHeader } from './note-extras'
import { NoteSize } from '@/components/count/note-size'
import { NoteWaiting } from './note-coming'
import { ThoughtDock } from './thought-bar'
import { Board, useBoard } from './board-view'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Search } from '../search'
import { SECTIONS } from './places'
import { pageSaid } from './page-hint'
import { ShortcutSheet } from './shortcut-sheet'
import { WordNotes } from './term'
import { foldEverything } from '@/extensions/heading-fold'
import { collectingNow, collectLine } from '@/lib/collect'
import { themeActions } from '@/lib/theme'
import { chime } from '@/lib/sound'
import { toast, typing } from './ui'
import { useNoteLocked } from './page-looks'
import { EXITS, exit } from '@/lib/capture-links'
import { menuOpen } from '@/lib/menu-keys'
import { noteLinkText, follow, headingIn } from '@/lib/capture-links'
import { readAgain, useSameWords } from '@/lib/same-words'
import { useAppearance, useLive, haligtree, shownName, type ItemFull, type TaskFull } from '@/lib/haligtree'
import { Apart, openInHaligtree, useCarriedHere } from '@/lib/apart'
import { AppWindowMacIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { APP_NAME } from '../../../../main/name'
import { kMeansLink } from '@/extensions/link-tidy'
import { openReader, readHere } from '@/lib/reader-here'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronLeft } from 'lucide-react'
import { PdfReader, fromPdfFocus, pdfName } from '../pdf/pdf-reader'
import { WebReader } from '../pdf/web-reader'
import { EASE } from '@/lib/motion'
import { useCaptureFolderOf, useFolders } from '@/lib/folders'
import { placeLines } from './inside-folders'

type Capture = NonNullable<Awaited<ReturnType<typeof window.api.captures.get>>>

/** Anything a link in here leads to opens in the main window, beside everything else. */
/** A PDF or a web page is read here, a step on from the note (openReader). */
const elsewhere = (type: string, id: string, heading?: string): void => openReader(type, id, heading)

/**
 * One note in a window of its own, opened with ⌘-click from any list: its
 * words and its properties, the same as beside the list, and nothing else.
 */
/** Arc's Little Arc: this small window grows back into the main one, the same page, the caret where it was. With the note's own tools on the right, clear of the traffic lights. */
function OpenHere(): React.JSX.Element {
  return (
    <Tip label={`Open in ${APP_NAME}  ⌘O`}>
      <button type="button" aria-label={`Open in ${APP_NAME}`} data-open-in-haligtree onClick={() => void openInHaligtree()}
        className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
        <AppWindowMacIcon className="size-4" strokeWidth={1.8} />
      </button>
    </Tip>
  )
}

export function NoteWindow({ link }: { link: string }): React.JSX.Element {
  useAppearance()
  useEscapeLeavesEditor()
  // The Bin's paper made ready while the app is idle (lib/fly-home.ts).
  useEffect(warmBin, [])
  const [type, id] = link.split(':')
  // The caret and the place it came with, and ⌘O back into the main window.
  useCarriedHere(link)
  // ⌘K: notes and actions; ⌘P: notes only, the same palette as the other windows.
  const [searching, setSearching] = useState<false | 'all' | 'notes'>(false)
  const gone = useGone(type, id)
  // A PDF or a web page opened from the note, or from a link in what is being read: read here, a step on from the
  // note, never sent to the main window (where Back could not come back to it). Back steps back to the note.
  const [trail, setTrail] = useState<{ type: 'pdf' | 'web'; id: string; page?: string }[]>([])
  useEffect(() => readHere((to, at, page) => (chime('open'), setTrail((all) => [...all, { type: to, id: at, page }]))), [])
  const reading = trail.at(-1)
  const back = (): void => (chime('back'), setTrail((all) => all.slice(0, -1)))
  useEffect(() => {
    if (!reading) return
    // ⌘[ steps back, as in the main window.
    const onKey = (event: KeyboardEvent): void => {
      if (!event.metaKey || event.altKey || event.ctrlKey || event.shiftKey || event.key !== '[') return
      event.preventDefault()
      back()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [reading])
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!event.metaKey || event.altKey || event.ctrlKey || event.shiftKey || (event.code !== 'KeyK' && event.code !== 'KeyP')) return
      // On a link, or on words picked, ⌘K is the note's own (the link's box), as in the main window and quick capture.
      if (document.querySelector('[role="dialog"][aria-modal="true"]') || (event.code === 'KeyK' && kMeansLink())) return
      event.preventDefault()
      event.stopPropagation()
      setSearching(event.code === 'KeyK' ? 'all' : 'notes')
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
  return (
    <TooltipProvider delayDuration={600}>
      <div className="relative flex h-screen flex-col bg-background text-foreground">
        <div data-toast-lane className="contents"><Toaster /></div>
        <ShortcutSheet />
        <WordNotes />
        {searching && (
          <Search
            // What finds a note opens it in the main window, beside everything else.
            actions={searching === 'notes' ? [] : [
              { label: `Open in ${APP_NAME}`, hint: 'This note in the main window', keys: '⌘O', cue: null, run: () => void openInHaligtree() },
              { label: 'New capture', hint: 'A blank capture in quick capture: write, then it goes to the Inbox', run: () => window.api.showPrompt() },
              ...SECTIONS.map((section) => ({ label: `Go to ${section.label}`, hint: pageSaid(section.id), run: () => window.api.openInHome('view', section.id) })),
              { label: 'Fold every heading', hint: 'In the note in front: only its headings show', cue: null, run: () => void (foldEverything(true) || chime('nope')) },
              { label: 'Unfold every heading', hint: 'In the note in front: everything under its headings shows again', cue: null, run: () => void (foldEverything(false) || chime('nope')) },
              collectLine(collectingNow()),
              { label: 'Keyboard shortcuts', hint: 'Every key, by what it does', keys: '?', run: () => window.dispatchEvent(new CustomEvent('haligtree:shortcuts')) },
              ...themeActions((text, undo) => toast(text, undo)),
              { label: 'Settings', hint: 'Look, sounds, keys, backups and your book', keys: '⌘,', run: () => window.api.openInHome('view', 'settings') },
              { label: 'Close this window', hint: 'The note stays kept, in its place', cue: null, run: () => window.close() }
            ]}
            onClose={() => setSearching(false)}
            onOpen={(to, at) => {
              setSearching(false)
              // This note is already here.
              if (at !== id) elsewhere(to, at)
            }}
          />
        )}
        <NotePreview />
        {/* Somewhere to hold the window by, behind the note's own header: one row of
            controls level with the traffic lights, not a strip of its own above it.
            The header's controls are kept pressable over it. */}
        <div data-drag-strip="" aria-hidden className="absolute inset-x-0 top-0 h-10" style={{ WebkitAppRegion: 'drag' } as CSSProperties} />
        <div className="@container/page relative flex min-h-0 flex-1 overflow-hidden pt-2 [&_[data-note-head]_:is(button,a,input,[role=button])]:[-webkit-app-region:no-drag]">
          {/* Each kind drawn by its own page, as in the main window: a task's is never read as a gem (it said "deleted"). */}
          {type === 'capture' ? <CaptureWindow id={id} /> : type === 'task' ? <TaskWindow id={id} /> : <ItemWindow id={id} />}
          {/* What is read from the note, over it (the note stays as it was, caret and all, for Back). */}
          <AnimatePresence initial={false}>
            {reading && (
              <motion.div key={`${reading.type}:${reading.id}:${trail.length}`} data-read-here={reading.type} className="absolute inset-0 z-20 flex flex-col bg-background"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18, ease: EASE }}>
                <div className="flex h-12 shrink-0 items-center gap-1 pl-[4.75rem] pr-3 [-webkit-app-region:drag]">
                  <Tip label="Back  ⌘[">
                    <button type="button" aria-label="Back" data-read-back onClick={back}
                      className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors [-webkit-app-region:no-drag] hover:bg-accent hover:text-foreground">
                      <ChevronLeft className="size-4" strokeWidth={1.8} />
                    </button>
                  </Tip>
                  <span className="min-w-0 truncate text-control text-muted-foreground">
                    {reading.type === 'pdf' ? pdfName(fromPdfFocus(reading.id).src, fromPdfFocus(reading.id).name) : reading.id.replace(/^https?:\/\/(www\.)?/, '')}
                  </span>
                </div>
                <div className="relative flex min-h-0 flex-1 flex-col">
                  {reading.type === 'pdf' ? (
                    <PdfReader key={reading.id} {...fromPdfFocus(reading.id)} page={Number(reading.page) || undefined} at={reading.page} />
                  ) : (
                    <WebReader key={reading.id} href={reading.id} />
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {/* Moved to the Bin (or merged) from another window: said here, the words out of reach, with the way back. */}
          {gone && (
            <div data-note-gone role="status" className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-background px-8 text-center">
              <p className="text-body font-semibold text-foreground">{gone === 'bin' ? 'This note is in the Bin' : 'This note was deleted'}</p>
              <p className="max-w-sm text-control text-muted-foreground">{gone === 'bin' ? 'It was moved there from another window. Bring it back to keep writing in it.' : 'It is gone for good, so there is nothing to show here.'}</p>
              <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                {gone === 'bin' && <Button size="sm" onClick={() => void haligtree.restore(type === 'capture' ? 'capture' : type, id).then(() => chime('back'))}>Bring it back</Button>}
                <Button size="sm" variant="ghost" onClick={() => (chime('fold'), window.close())}>Close this window</Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </TooltipProvider>
  )
}

/** Whether the note in this window has gone to the Bin, or for good, since it opened: read again on every change. */
function useGone(type: string, id: string): 'bin' | 'deleted' | null {
  const [gone, setGone] = useState<'bin' | 'deleted' | null>(null)
  useEffect(() => {
    const check = async (): Promise<void> => {
      if (type === 'capture') {
        const capture = await window.api.captures.get(id)
        return setGone(!capture ? 'deleted' : capture.status === 'discarded' ? 'bin' : null)
      }
      // A task is in its own table, and in the Bin once dropped.
      if (type === 'task') {
        const task = await haligtree.task(id)
        return setGone(!task ? 'deleted' : task.status === 'dropped' ? 'bin' : null)
      }
      const item = (await haligtree.item(id)) as (ItemFull & { binnedAt?: string | null }) | null
      setGone(!item ? 'deleted' : item.binnedAt ? 'bin' : null)
    }
    void check()
    return window.api.captures.onChange(() => void check())
  }, [type, id])
  return gone
}

/** Beside a list in the main window that does not hold the note (Archive): its head's left, and where its links go. */
type InPane = { top: React.ReactNode; onOpen: (type: string, id: string) => void }

/**
 * One note by itself: its window's whole page, or (`pane`) beside a list in the main window, as Archive opens what is
 * archived. In a pane it leaves the window's name and the keys to the list, and its links open in the main window.
 */
export function CaptureWindow({ id, pane }: { id: string; pane?: InPane }): React.JSX.Element | null {
  const away = pane?.onOpen ?? elsewhere
  const [capture, setCapture] = useState<Capture | null>(null)
  const meta = useCaptures(true).find((one) => one.id === id)
  // Where it is kept, for its ⋯'s "Take out of …", as its row's menu has it.
  const folderOfNote = useCaptureFolderOf()
  const everyFolder = useFolders()
  // A note kept in Writing shows its own title over its words here too, as on its page (captures-view.tsx `PageTitle`).
  const [titling, setTitling] = useState(false)
  // Locked (“Lock this note”, kept with it): read only here too.
  const locked = useNoteLocked('captures', id)
  // An earlier version shown in place of the words, and a new key once one is restored.
  const [past, setPast] = useState<{ body: unknown; key: string } | null>(null)
  const [rev, setRev] = useState(0)
  useEffect(() => void window.api.captures.get(id).then(setCapture), [id])
  // Its words put in whole by the book (two notes joined, and that taken back): opened again from there, its name and
  // the one loader in their place meanwhile (note-coming.tsx).
  const [rereading, setRereading] = useState(false)
  const reread = (at: string): void => {
    setRereading(true)
    void readAgain(window.api.captures.get(at), (found) => (found && setCapture(found), setRev((n) => n + 1), setRereading(false)))
  }
  // Saved only over the words it was opened on: another window's never lost.
  const words = useSameWords('captures', capture?.id, capture?.body, (at, words, wordsBase, markdown) => window.api.captures.save(at, { words, wordsBase, markdown }), reread)
  const [editor, setEditor] = useState<Editor | null>(null)
  const board = useBoard('captures', capture?.id, editor, capture?.fields)
  const boardShown = board.on && !past && !!editor && !editor.isDestroyed
  // A board takes the room its properties had, until asked for them.
  const [propsOut, setPropsOut] = useState(false)
  const [tools, setTools] = useState<HTMLElement | null>(null)
  useEffect(() => setPropsOut(false), [boardShown])
  // P, ↵, R and ⌫ take that exit here too, as the menu says, when no field has the keys.
  const open = meta?.status === 'open' && !pane
  useEffect(() => {
    if (!open || boardShown) return
    let afterG = false
    const onKey = (event: KeyboardEvent): void => {
      // An open menu (“Where it goes”, the dots) takes the keys its own lines show: the window under it stands down.
      if (typing() || menuOpen() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
      // G then a letter is a place to go, not an exit.
      const g = afterG
      afterG = event.key === 'g'
      // ⌫ is the Bin, as the menu says; D too.
      const one = !g && EXITS.find((e) => e.key === (event.key === 'Backspace' || event.key === 'Delete' ? 'd' : event.key))
      if (!one) return
      event.preventDefault()
      void exit(id, one.status)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [id, open, boardShown])
  // A private note's words never become its window's name: titles show in a screen share.
  useEffect(() => void (!pane && (document.title = (!meta?.private && meta?.label && shownName(meta.label)) || 'Note')), [meta?.label, meta?.private]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!capture || !meta) return pane ? <NoteWaiting title={meta?.label} /> : null
  return (
    // Drawn once every part of it has read what it shows (lib/reads-in.tsx).
    <ReadsIn className="contents">
    {/* Taken by a small window (one note, one window): its place here says so, with its way there and back, as the
        main window's does; back, it is read afresh. */}
    <Apart type="capture" id={id} title={meta.label} hidden={!!meta.private} onBack={() => window.api.captures.get(id).then((found) => found && (setCapture(found), setRev((n) => n + 1)))}>
    <div data-open={pane ? id : undefined} className={`note-pane flex min-w-0 flex-col overflow-y-auto [--mf-padding:1rem_3.25rem] [--mf-foot-left:2.75rem] [--mf-foot-right:2.75rem] @[40rem]/page:flex-row @[40rem]/page:overflow-visible @[40rem]/page:[--mf-padding:1rem_4.75rem] @[40rem]/page:[--mf-foot-left:4.25rem] @[40rem]/page:[--mf-foot-right:4.25rem] ${pane ? 'flex-[1.4] @[56rem]/page:border-l' : 'flex-1'}`}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <NoteHeader back={pane ? undefined : <OpenHere />} left={pane?.top} place={<CapturePlace capture={meta} />} table="captures" id={id} onShow={(body, key) => setPast(body === null ? null : { body, key: key ?? '' })} onRestored={() => void window.api.captures.get(id).then((found) => {
            setCapture(found)
            setRev((n) => n + 1)
          })}
          edited={meta.editedAt} captured={meta.capturedAt} pinned={!!meta.pinnedAt} onPin={() => pin('captures', id, !meta.pinnedAt)}
          copyKey={noteLinkText(meta.id, meta.label)} board={board} details={!boardShown} {...captureHead(meta)}
          menu={[...(boardShown ? [{ label: propsOut ? 'Hide properties' : 'Show properties', run: () => setPropsOut(!propsOut) }, 'separator' as const] : []), ...(meta.status === 'filed' && !isTitled(meta) && !titling ? [{ label: 'Give it a title', run: () => setTitling(true) }] : []), ...captureDots(meta, placeLines([{ type: 'capture', id: meta.id }], folderOfNote, everyFolder)).filter((item) => !item || item === 'separator' || !['Open in a new window', 'Open in a small window'].includes(item.label))]}
          tools={boardShown ? <span ref={setTools} className="contents" /> : undefined} size={past ? undefined : <NoteSize editor={editor} body={capture.body} />} />
        {/* As on the Inbox's page: the event it is for, a word's dictionary entry, why a new note is empty (captures-view.tsx). */}
        <CaptureLead capture={meta} onOpen={away} />
        {(isTitled(meta) || titling) && <PageTitle meta={meta} titled={isTitled(meta)} titling={titling} board={boardShown} onLeave={() => setTitling(false)} />}
        {past ? (
          <HaligtreeEditor key={`past-${past.key}`} defaultContent={(past.body as JSONContent | string | null) ?? ''} kind="preview" />
        ) : rereading ? <NoteWaiting title={meta.label} /> : (
        <div className={boardShown ? 'hidden' : 'contents'}>
        <HaligtreeEditor
          key={`${id}-${rev}`}
          kind="note"
          {...notePowers({ table: 'captures', id, locked, titled: meta.status === 'filed', kind: capture.kind, fields: capture.fields, text: capture.label, body: capture.body, created: capture.capturedAt, updated: capture.editedAt, origin: { captureId: id, from: id }, cites: { who: capture.attribution, where: capture.medium }, onOpen: away })}
          caretOnOpen
          defaultContent={(capture.body as JSONContent | string | null) ?? ''}
          onOpenNote={(to, heading) => (to === id && heading ? headingIn('capture', id, heading) : follow(to, (type, at) => (pane ? pane.onOpen(type, at) : elsewhere(type, at, heading))))}
          after={<><CaptureAfter capture={meta} body={capture.body} /><NoteFoot id={id} editor={editor} onOpen={away} /></>}
          onReady={(ready) => (words.ready(ready), setEditor(ready))}
          onChange={words.save}
          // The same note's foot as in Writing (captures-view.tsx): a focus session's own while one runs.
          foot={(ready) => <SessionFooter editor={ready} note={`capture-${id}`} whole={false} />}
        />
        </div>
        )}
        {boardShown && <Board key={`${id}-${rev}`} editor={editor} id={id} tools={tools} />}
        <ThoughtDock id={id} hidden={boardShown} />
      </div>
      {(!boardShown || propsOut) && <CaptureProps capture={meta} onOpen={away} fold={!boardShown} />}
    </div>
    </Apart>
    </ReadsIn>
  )
}

/** A task by itself in its window: the page Tasks opens it in. Its ✕ closes the window; the task stays kept. */
function TaskWindow({ id }: { id: string }): React.JSX.Element | null {
  const task = useLive(() => haligtree.task(id), null as TaskFull | null, [id])
  useEffect(() => void (document.title = (task?.title && shownName(task.title)) || 'Task'), [task?.title])
  return task?.id === id ? <TaskDetail key={id} task={task} onClose={() => window.close()} onOpen={elsewhere} /> : null
}

/** A goal is drawn by the page Goals opens it in, its countdown and road; anything else here by its own (ItemDetail). */
const itemPage = (item: ItemFull, onOpen: (type: string, id: string) => void, place: { top?: React.ReactNode; back?: React.ReactNode }): React.JSX.Element =>
  item.tier === 'goal' ? <GoalDetail key={item.id} item={item} top={place.top} /> : <ItemDetail key={item.id} item={item} onOpen={onOpen} {...place} />

/** A gem, page, question, goal or card by itself: its window's page, or (`pane`) beside a list that does not hold it (CaptureWindow). */
export function ItemWindow({ id, pane }: { id: string; pane?: InPane }): React.JSX.Element | null {
  const [item, setItem] = useState<ItemFull | null>(null)
  // Read again on any change, so a gloss or a question added shows here too.
  useEffect(() => {
    const load = (): void => void haligtree.item(id).then(setItem)
    load()
    return window.api.captures.onChange(load)
  }, [id])
  useEffect(() => void (!pane && (document.title = (!item?.private && item?.title && shownName(item.title)) || 'Note')), [item?.title, item?.private]) // eslint-disable-line react-hooks/exhaustive-deps
  if (pane) return item?.id === id ? (
    <Apart type={item.tier} id={id} title={item.title} hidden={!!item.private} onBack={() => haligtree.item(id).then((fresh) => fresh && setItem(fresh))}>
      {itemPage(item, pane.onOpen, { top: pane.top })}
    </Apart>
  ) : <NoteWaiting />
  return item ? itemPage(item, elsewhere, { back: <OpenHere /> }) : null
}
