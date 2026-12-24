import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ProgressBar } from './progress-bar'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronRight, X } from 'lucide-react'

import oxbow from '@/assets/scenery/the-oxbow.webp'
import { EASE, shift, spring, still } from '@/lib/motion'
import { chime } from '@/lib/sound'
import { call } from '@/lib/haligtree'
import { num, plural } from '../../../../main/dates'
import { Orb, StopButton } from './orb'
import { Fades, Grows, Rolling, Tip, toast, VirtualList, whyFailed } from './ui'
import { SheetKey, tabInside } from './import-sheet'
import { hoverNote } from './note-preview'
import { escapeIsWriting } from '@/lib/menu-keys'
import { whenDrawn } from '@/lib/when-drawn'
import './print.css'
import './import-ticket.css'

/** Where it comes from, as its ticket prints it: "From your Obsidian vault" over the vault's own name. */
type Source = { small: string; name: string }
type Progress = { done: number; total: number; what: 'notes' | 'opening' | 'pictures' | 'cards' | 'files'; stop?: boolean; source?: Source | null }

/** Whether an import's closing ticket is up now: what would float under it waits (folder-picker.tsx). */
export const importCardUp = { now: false }

/**
 * Whether the running import's ticket is up. Put away (Esc, or a press beside it) you go on with your work and its small
 * line in the notices says how far it is; a press on that line has the ticket out again.
 */
const ticket = {
  up: false,
  hearing: new Set<() => void>(),
  set(up: boolean): void {
    if (ticket.up === up) return
    ticket.up = up
    for (const tell of ticket.hearing) tell()
  }
}
const useTicketUp = (): boolean => useSyncExternalStore((tell) => (ticket.hearing.add(tell), () => void ticket.hearing.delete(tell)), () => ticket.up)

/** What an import says it did, sent by main once it is over (main/index.ts). */
type ImportDone = {
  from: string
  source?: Source
  /** When it came in: one shown again from the menu is of its own day. */
  at?: string
  /** Already here, from an earlier import, and left alone. */
  already?: number
  /** Where they were filed, in words. */
  filed?: string
  /** It was stopped, and “Go on” carries it on. */
  goOn?: boolean
  made: number
  inbox?: number
  /** Kept in Writing, in a folder for each folder. */
  writing?: number
  /** The import's own folder in Folders named after where it came from ("Obsidian"), which its main button opens. */
  folder?: { id: string; name: string } | null
  /** Anki cards, become gems. */
  gems?: number
  /** Cards from shared decks, on Review's Decks shelf. */
  decks?: number
  pictures?: number
  files?: number
  links?: number
  /** Notes that show a picture the folder did not have. */
  missing?: { link: string; title: string; names: string[] }[]
  /** Anything else worth saying: what was skipped, kept private, could not be read. */
  notes: string[]
  /** What it made is kept, so “Undo import” can take it out again (main/import-undo.ts). */
  undo?: boolean
  /** Taken out: how many went to the Bin. */
  undone?: number
  /** How many stayed, worked on since. */
  stayed?: number
  /** “Undo last import…” with none to undo. */
  none?: boolean
}

const WORDS: Record<Progress['what'], string> = {
  notes: 'Bringing in your notes…',
  opening: 'Opening the deck…',
  pictures: 'Bringing in the pictures…',
  cards: 'Making the cards…',
  files: 'Reading the files…'
}

/** What a ticket comes out for: a deck being opened, or a file or two read in, is over or asks something first. */
const TICKETED = new Set<Progress['what']>(['notes', 'pictures', 'cards'])

/**
 * An import under way, in the toast lane: what it is doing and how far it has
 * got, "312 of 1,240", with a fine line filling under the words. Gone when
 * main says it is over.
 */
export function ImportProgress(): React.JSX.Element {
  const [at, setAt] = useState<Progress | null>(null)
  useEffect(() => window.api.onImportProgress(setAt), [])
  const up = useTicketUp()
  const share = at && at.total ? Math.min(1, at.done / at.total) : 0
  return (
    <AnimatePresence initial={false}>
      {at && !up && (
        <motion.span
          key="import"
          layout="position"
          role="status"
          data-import-progress={`${num(at.done)}/${num(at.total)}`}
          initial={{ opacity: 0, transform: shift('translateY(8px)') }}
          animate={{ opacity: 1, transform: shift('translateY(0px)') }}
          exit={{ opacity: 0, transform: shift('translateY(8px)'), transition: { duration: 0.16, ease: EASE } }}
          transition={spring.slow}
          className="mf-orb-pill pointer-events-auto relative h-8 overflow-hidden rounded-full whitespace-nowrap bg-popover! pl-1.5 pr-3 shadow-(--mf-panel-shadow)"
        >
          <Orb state="working" />
          <Tip label="Show its ticket"><button type="button" data-import-show="" disabled={!TICKETED.has(at.what)} className="cursor-pointer font-medium text-foreground disabled:cursor-default" onClick={() => (chime('slide'), ticket.set(true))}>{WORDS[at.what]}</button></Tip>
          {/* As wide as the last count from the first, so the chip, and its “Stop”, never move while it counts. */}
          <span className="text-foreground tabular-nums" style={{ minWidth: `${num(at.total).length * 2 + 4 + (at.what === 'opening' ? 3 : 0)}ch` }}><Rolling text={at.done} /> of {num(at.total)}{at.what === 'opening' ? ' MB' : ''}</span>
          {/* Every import can be stopped while it reads (not while a deck's cards are written, a second or two):
              notes already in stay whole, a deck stopped part way keeps nothing. */}
          {at.stop && <StopButton data={{ 'data-import-stop': '' }} stop={() => (chime('off'), void window.api.haligtree('notes-import:stop'))} />}
          <ProgressBar edge square value={share} label={`${num(at.done)} of ${num(at.total)}`} thick={2} duration={200} silent fill="var(--tt-brand-color-400)" className="absolute! inset-x-0 bottom-0" />
        </motion.span>
      )}
    </AnimatePresence>
  )
}

/** "1,240 notes are in.", "1 note is in.", "412 cards are in." for Anki alone, or, when everything was here already, says so. */
const headline = (done: ImportDone): string => {
  const what = (done.gems ?? 0) + (done.decks ?? 0) === done.made ? ['card is', 'cards are'] : ['note is', 'notes are']
  if (done.undone !== undefined) return `${plural(done.undone, what[0], what[1])} in the Bin.`
  return done.made === 0 ? 'Nothing new came in.' : `${plural(done.made, what[0], what[1])} in.`
}

/** What came with them, in one sentence, leaving out what there was none of. */
const withThem = (done: ImportDone): string => {
  const parts = [
    done.pictures ? `${plural(done.pictures, 'picture')}` : '',
    done.files ? `${plural(done.files, 'file')}` : '',
    done.links ? `${plural(done.links, 'link')}` : ''
  ].filter(Boolean)
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]
  const stayed = done.stayed ? ` ${done.stayed === 1 ? 'One' : num(done.stayed)} you have worked on since ${done.stayed === 1 ? 'is' : 'are'} still here.` : ''
  if (done.undone !== undefined) return `The import from ${done.from} is undone.${stayed}`
  return `From ${done.from}${list ? `, with ${list}` : ''}.`
}

/** Opens one imported note in the main window: an article by its tier, anything else as a capture. */
const refused = (error: unknown): void => toast(whyFailed(error), undefined, 'error')
const openLink = (link: string): void =>
  window.api.openInHome('capture', link)

/** Few enough of the notes with a lost picture to read at once; the rest a press away. */
const FEW = 20
/** A quick import is over before a ticket could come out for it: one is printed once it has run this long. */
const SOON = 400
/** Its last count and its end come a moment apart: the ticket waits this long for the end before it goes. */
const HOLD_ON = 1500
/** How far up in its slot the ticket starts, in percent of itself, and where it goes when the import is undone. */
const INSIDE = -86
const TAKEN = -106

/** A name in the ticket's large letters, a size down when it is long. */
const named = (name: string): React.CSSProperties => ({ '--named': name.length > 40 ? '16px' : name.length > 12 ? '23px' : '31px' }) as React.CSSProperties

/** The main key's place: what "Open" opens, its mark for the tests, and its whole name for a screen reader. */
const opens = (done: ImportDone): { to: string; mark: Record<string, string>; go: () => void } | null =>
  done.folder ? { to: `“${done.folder.name}”, in Writing`, mark: { 'data-open-import-folder': '' }, go: () => window.api.openInHome('folder', done.folder!.id) }
    : done.writing ? { to: 'Writing', mark: { 'data-open-writing': '' }, go: () => window.api.openInHome('view', 'articles') }
      : done.inbox ? { to: 'the Inbox', mark: { 'data-open-inbox': '' }, go: () => window.api.openInHome('view', 'inbox') }
        : done.decks ? { to: 'Review’s Decks shelf', mark: { 'data-open-decks': '' }, go: () => window.api.openInHome('view', 'review', ':decks') }
          : done.gems ? { to: 'Gems', mark: { 'data-open-gems': '' }, go: () => window.api.openInHome('view', 'nuggets') } : null

/**
 * An import's ticket. It comes out of its slot as the notes arrive, counting them, with “Stop” under it; stopped, “Go on”
 * carries on from there. Whole, it prints what came in and from where, and a row for what could not be found and one for
 * what else is worth knowing: press one and the ticket turns over to the list. “Undo import” draws it back into the slot,
 * and “Put them back” has it out again. The `wrapped` chord as it lands. Esc, × or a press beside it puts it away.
 */
export function ImportDoneCard(): React.JSX.Element {
  const [done, setDone] = useState<ImportDone | null>(null)
  const [run, setRun] = useState<Progress | null>(null)
  const running = useTicketUp()
  const [side, setSide] = useState<'front' | 'lost' | 'more'>('front')
  // The list its other side holds, kept while the ticket turns back.
  const [behind, setBehind] = useState<'lost' | 'more'>('lost')
  const [every, setEvery] = useState(false)
  // Laid inside the slot first, then let out.
  const [out, setOut] = useState(false)
  // Its last count, which “Go on” carries on from.
  const last = useRef<Progress | null>(null)
  // How many are in already as it goes on: main reads the vault from its top again, and the ticket never goes back up for it.
  const had = useRef(0)
  const card = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let soon = 0
    let gone = 0
    const off = window.api.onImportProgress((at) => {
      clearTimeout(gone)
      if (!at) {
        clearTimeout(soon)
        soon = 0
        gone = window.setTimeout(() => (setRun(null), ticket.set(false)), HOLD_ON)
        return
      }
      // A deck being opened asks how it comes in (apkg-ask.tsx): never a ticket under its sheet.
      if (!TICKETED.has(at.what)) return void (ticket.up && ticket.set(false))
      const now = { ...at, done: Math.max(at.done, had.current) }
      setRun(now)
      last.current = now
      // Carried on from its own ticket: it is out already.
      if (ticket.up) return
      // Once an import: put away, it stays away until its line is pressed.
      if (!soon) soon = window.setTimeout(() => (setDone(null), setSide('front'), setOut(false), ticket.set(true)), SOON)
    })
    const onDone = (event: Event): void => {
      const detail = (event as CustomEvent<ImportDone>).detail
      had.current = 0
      if (detail.none) return void toast('There is no import to undo', undefined, 'warning')
      clearTimeout(gone)
      clearTimeout(soon)
      soon = 0
      setSide('front')
      setBehind(detail.missing?.length ? 'lost' : 'more')
      setEvery(false)
      if (!ticket.up) setOut(false)
      setDone(detail)
      setRun(null)
      ticket.set(false)
      chime(detail.made ? 'wrapped' : 'noted')
    }
    window.addEventListener('haligtree:import-done', onDone)
    return () => (off(), clearTimeout(soon), clearTimeout(gone), window.removeEventListener('haligtree:import-done', onDone))
  }, [])
  const up = !!done || (running && !!run)
  // Out of the slot a frame after it is laid in it, so it is seen to come.
  useEffect(() => {
    if (!up || out) return
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setOut(true)))
    return () => cancelAnimationFrame(frame)
  }, [up, out])
  useEffect(() => void (up && whenDrawn(() => card.current?.querySelector<HTMLElement>('[data-autofocus]') ?? card.current, (one) => one.focus({ preventScroll: true }))), [up, done])
  // A ticket put away while its import runs leaves it running; put away at its end, it is over.
  const close = (): void => (done ? setDone(null) : ticket.set(false))
  // The ticket stays and says what became of it: what was taken out can be put back from the same place.
  const undoIt = (): void => {
    chime('undo')
    setSide('front')
    void call<{ gone: number; stayed: number } | null>('import:undo').then((was) => was && setDone((now) => now && { ...now, undone: was.gone, stayed: was.stayed }), refused)
  }
  const redoIt = (): void => {
    chime('redo')
    void call<boolean>('import:redo').then((back) => back && setDone((now) => now && { ...now, undone: undefined, stayed: undefined }), refused)
  }
  // Put away: what waited for it (an import's "Archive" offer, folder-picker.tsx) may speak now, one float at a time.
  // Told as it changes, not read off the page: the ticket stays drawn while it leaves (AnimatePresence).
  useEffect(() => {
    importCardUp.now = !!done
    if (!done) window.dispatchEvent(new CustomEvent('haligtree:import-closed'))
  }, [done])
  // Escape turns it back, then puts it away, wherever the focus is (the page under it can take the focus back as the
  // import ends), except in words being written, where it is the writing's: to leave Vim's Insert or the field
  // (lib/menu-keys.ts escapeIsWriting).
  const turned = side !== 'front'
  const turn = (to: 'front' | 'lost' | 'more'): void => {
    chime(to === 'front' ? 'fold' : 'slide')
    if (to !== 'front') setBehind(to)
    setSide(to)
    // The side now up has the keys; the other is behind it.
    requestAnimationFrame(() => card.current?.querySelector<HTMLElement>(to === 'front' ? `[data-turn="${behind}"]` : '.itk-over')?.focus({ preventScroll: true }))
  }
  useEffect(() => {
    if (!up) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || escapeIsWriting(event)) return
      event.preventDefault()
      event.stopPropagation()
      if (turned) turn('front')
      else close()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })
  const lost = done?.missing?.reduce((sum, one) => sum + one.names.length, 0) ?? 0
  const missing = done?.missing ?? []
  const lines = done ? [done.filed, ...done.notes].filter((line): line is string => !!line) : []
  const source = done?.source ?? run?.source ?? { small: 'From', name: done?.from ?? 'your files' }
  const day = new Date(done?.at ?? Date.now())
  const cards = done ? (done.gems ?? 0) + (done.decks ?? 0) === done.made && done.made > 0 : run?.what === 'cards'
  const share = run && run.total ? Math.min(1, run.done / run.total) : 0
  const undone = done?.undone !== undefined
  // As far out as the import has got; whole at its end; back inside once undone. Stopped, it stays where it had come to.
  const [stoppedAt, setStoppedAt] = useState(0)
  if (run && !done && share !== stoppedAt) setStoppedAt(share)
  const at = undone ? TAKEN : !out ? (still() ? 0 : INSIDE) : done ? (done.goOn && !still() ? INSIDE * (1 - Math.max(0.45, stoppedAt)) : 0) : still() ? 0 : INSIDE * (1 - share)
  const go = done && opens(done)
  const rows: [string, number | undefined][] = done ? [['Pictures', done.pictures], ['Files', done.files], ['Links', done.links], ['Already here, left alone', done.already]] : []
  const count = done ? done.made : run?.done ?? 0
  const unit = cards ? 'card' : 'note'
  const under = done ? (done.made ? `${done.made === 1 ? unit : `${unit}s`} brought in` : 'nothing new came in') : run?.what === 'pictures' ? `of ${plural(run.total, 'picture')}` : `of ${plural(run?.total ?? 0, unit)}`
  return (
    <AnimatePresence>
      {up && (
        <motion.div key="ticket" className="itk-dim" {...(done ? { 'data-import-done': '' } : { 'data-import-progress': `${num(run!.done)}/${num(run!.total)}` })}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: 'none', transition: { duration: 0.14, ease: EASE } }} transition={{ duration: 0.16, ease: EASE }}
          onMouseDown={(event) => !(event.target as HTMLElement).closest('.itk-paper, .itk-keys') && close()}>
          <div ref={card} role="dialog" aria-modal="true" aria-label={done ? 'Import finished' : 'Import under way'} tabIndex={-1} className="itk" onKeyDown={(event) => (event.stopPropagation(), tabInside(event, card.current))}>
            <p role="status" className="sr-only">{done ? `${headline(done)} ${withThem(done)}` : WORDS[run!.what]}</p>
            <div className="itk-slot" data-empty={undone ? '' : undefined}>
              <div className="itk-out" style={{ '--out': at, '--ms': undone ? '1.1s' : done ? '1.6s' : '0.5s' } as React.CSSProperties} inert={undone}>
                <div className="itk-turn" data-turned={turned ? '' : undefined}>
                  <div className="itk-paper mf-stockpaper mf-printed" data-stock="plain" data-front="" inert={turned}>
                    <figure className="mf-clear"><img src={oxbow} alt="" draggable={false} /></figure>
                    <div className="itk-head">
                      <div><small className="mf-clear">{source.small}</small><b data-long={source.name.length > 12 ? '' : undefined} title={source.name} style={named(source.name)}>{source.name}</b></div>
                      <span className="itk-day mf-clear">{day.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}<br />{day.getFullYear()}</span>
                    </div>
                    <Grows>
                      <div className="itk-rows">
                        {rows.filter(([, n]) => n).map(([words, n]) => <div key={words}><span className="mf-clear">{words}</span><b>{num(n!)}</b></div>)}
                        {lost > 0 && <button type="button" data-turn="lost" data-own-focus="" data-missing-toggle="" aria-label={`${num(lost)} not found: show which`} onClick={() => turn('lost')}><span className="mf-clear">{lost === 1 ? 'Picture' : 'Pictures'} not found</span><b>{num(lost)}</b><ChevronRight aria-hidden className="mf-clear" /></button>}
                        {lines.length > 0 && <button type="button" data-turn="more" data-own-focus="" onClick={() => turn('more')}><span className="mf-clear">Worth knowing</span><b>{num(lines.length)}</b><ChevronRight aria-hidden className="mf-clear" /></button>}
                      </div>
                    </Grows>
                    <div className="itk-stub"><span><b data-count={count}><Rolling text={count} eager /></b><small className="mf-clear"><Fades>{under}</Fades></small></span><i aria-hidden className="itk-bars mf-clear" /></div>
                  </div>
                  <div className="itk-paper mf-stockpaper mf-printed" data-stock="plain" data-back="" inert={!turned}>
                    {done && (
                      <>
                        <div className="itk-head"><div>{behind === 'lost' && <small className="mf-clear">In {missing.length === 1 ? 'one note' : `${num(missing.length)} notes`}</small>}<b>{behind === 'lost' ? `${num(lost)} not found` : 'Worth knowing'}</b></div></div>
                        <div className="itk-list mf-more mf-clear" key={behind}>
                          {behind === 'lost' ? (
                            <>
                              <VirtualList items={every ? missing : missing.slice(0, FEW)} keyOf={(one) => one.link} estimate={49} rowClass="">
                                {(one) => {
                                  const [type, id] = one.link.includes(':') ? [one.link.slice(0, one.link.indexOf(':')), one.link.slice(one.link.indexOf(':') + 1)] : ['capture', one.link]
                                  return (
                                    <div className="itk-item">
                                      <button type="button" data-lost-in="" data-own-focus="" {...hoverNote(type, id)} onClick={() => (chime('tap'), close(), openLink(one.link))}><strong className="private-text">{one.title || 'New note'}</strong><span>{one.names.join(', ')}</span></button>
                                      <i>{num(one.names.length)}</i>
                                    </div>
                                  )
                                }}
                              </VirtualList>
                              {!every && missing.length > FEW && <button type="button" data-missing-more="" data-own-focus="" className="itk-rest" onClick={() => (chime('open'), setEvery(true))}>Show the other {plural(missing.length - FEW, 'note')}</button>}
                            </>
                          ) : lines.map((line) => <div key={line} className="itk-item"><p>{line}</p></div>)}
                        </div>
                        <div className="itk-stub"><small className="mf-clear">{behind === 'lost' ? <>Each picture’s name<br />stands in its place.</> : null}</small><button type="button" data-own-focus="" className="itk-over mf-clear" onClick={() => turn('front')}>Turn it back</button></div>
                      </>
                    )}
                  </div>
                </div>
              </div>
              {undone && (
                <motion.div className="itk-gone" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: still() ? 0 : 0.7, duration: 0.3, ease: EASE }}>
                  <p>{done!.undone === 0 ? 'Nothing went to the Bin.' : done!.undone === 1 ? `The ${unit} is in the Bin.` : `The ${num(done!.undone!)} ${unit}s are in the Bin.`}</p>
                  {!!done!.stayed && <p>{done!.stayed === 1 ? 'One' : num(done!.stayed)} you have worked on since {done!.stayed === 1 ? 'is' : 'are'} still here.</p>}
                </motion.div>
              )}
            </div>
            <div className="itk-keys">
              {!done ? (
                <>
                  {/* Never where ↵ is as it comes out: the ↵ that began the import would stop it. */}
                  <SheetKey data-import-stop="" disabled={!run?.stop} onClick={() => (chime('off'), void window.api.haligtree('notes-import:stop'))}>Stop</SheetKey>
                  <SheetKey look="bare" data-import-tuck="" onClick={() => (chime('fold'), close())}>Carry on working</SheetKey>
                </>
              ) : undone ? (
                <>
                  <SheetKey look="main" data-autofocus="" data-redo-import="" onClick={redoIt}>Put them back</SheetKey>
                  <SheetKey onClick={() => (chime('tap'), close())}>Done</SheetKey>
                </>
              ) : done.goOn ? (
                <>
                  <SheetKey look="main" data-autofocus="" data-import-go-on="" onClick={() => (chime('send'), had.current = done.made, setRun(last.current), ticket.set(!!last.current), setDone(null), void window.api.haligtree('notes-import:go-on'))}>Go on</SheetKey>
                  <SheetKey data-import-keep="" onClick={() => (chime('tap'), setDone({ ...done, goOn: false }))}>Keep what came in</SheetKey>
                </>
              ) : (
                <>
                  {go ? <SheetKey look="main" data-autofocus="" aria-label={`Open ${go.to}`} {...go.mark} onClick={() => (chime('tap'), close(), go.go())}>Open</SheetKey> : <SheetKey look="main" data-autofocus="" onClick={() => (chime('tap'), close())}>Done</SheetKey>}
                  {!!done.decks && !done.folder && !done.writing && !done.inbox && <SheetKey data-show-new="" onClick={() => (chime('tap'), close(), window.api.openInHome('view', 'review', `:newest:${done.decks}`))}>Show the new cards</SheetKey>}
                  {done.undo && <SheetKey look="bare" data-undo-import="" onClick={undoIt}>Undo import</SheetKey>}
                  <Tip label="Close"><SheetKey look="bare" aria-label="Close" data-import-close="" className="px-2!" onClick={() => (chime('tap'), close())}><X aria-hidden className="size-3.5" /></SheetKey></Tip>
                </>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
