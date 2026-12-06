import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { ChevronLeft, ChevronRight, Columns2, Maximize2, RotateCw, X } from 'lucide-react'

import { chime } from '@/lib/sound'
import { EASING, still } from '@/lib/motion'
import { OVER, fitsOver, openOver, overTake, type OverAsk } from '@/lib/over-page'
import { openAside, openNewTab, takeOver } from '@/lib/split'
import { follow } from '@/lib/capture-links'
import { haligtree, useLive, type ItemFull } from '@/lib/haligtree'
import { TASK_PAGES } from './places'
import { Pressed, Tip, typing } from './ui'
import { CaptureWindow, ItemWindow } from './note-window'
import { Reader } from './reader'
import { GoalDetail } from './goals-view'
import { SourcePageView } from './source-page'
import { EventDetail } from './calendar-events'
import { NoteWaiting } from './note-coming'
import { PdfReader, fromPdfFocus, isReadable } from '../pdf/pdf-reader'
import { WebReader } from '../pdf/web-reader'
import type { PaneName } from './split-pairs'
import { caretTakesEscape } from '@/lib/menu-keys'

/** One stop in the panel's own trail: what it shows, its place in it (a PDF's page), and a reload's count. */
type Stop = { type: string; id: string; at?: string; n?: number }
type Trail = { stops: Stop[]; at: number }

/** A person's or a work's link is its page among the sources, as everywhere else. */
const stopOf = (type: string, id: string, at?: string): Stop =>
  type === 'person' || type === 'character' ? { type: 'source', id: `attribution:${id}` } : type === 'work' ? { type: 'source', id: `medium:${id}` } : { type, id, at }
/** And back again, for a tab or the side, which know a person by their name. */
const askOf = (stop: Stop): [string, string] =>
  stop.type !== 'source' ? [stop.type, stop.id] : stop.id.startsWith('medium:') ? ['work', stop.id.slice(7)] : ['person', stop.id.slice(stop.id.indexOf(':') + 1)]

/** What a row on a page holds, where the row does not say: a task on the task pages, a goal on Goals. */
const pageKind = (page: string | null | undefined): string | null =>
  !page ? null : TASK_PAGES.includes(page) ? 'task' : page === 'goals' ? 'goal' : page === 'questions' ? 'question' : page === 'nuggets' ? 'nugget' : page === 'articles' || page === 'folders' ? 'article' : page === 'inbox' || page === 'all' || page.startsWith('kind:') ? 'capture' : null

/** The row or card a press is on, and the thing it holds, when that thing opens over the page. */
function rowThing(target: EventTarget | null): { type: string; id: string; row: Element; link?: true } | null {
  // Not in the panel, nor in anything else over the page (⌘K, a dialog).
  if (!(target instanceof Element) || target.closest('[role="dialog"]')) return null
  // A link in a note (to another note, a task, a person, a PDF, or a web page), or any row or card that shows its
  // thing's card on hover (note-preview.tsx hoverNote: a mention, a Home card, a post in the Feed).
  const link = target.closest('[data-note]:not([data-note-binned]), .ProseMirror a[href]')
  if (link) {
    const said = link.getAttribute('data-note')
    if (said === null) {
      const href = link.getAttribute('href')
      return isReadable(href) ? { type: 'web', id: href!, row: link } : null
    }
    const [type, id] = said.includes(':') ? [said.slice(0, said.indexOf(':')), said.slice(said.indexOf(':') + 1)] : ['capture', said]
    return fitsOver(type) ? { type, id, row: link, link: true } : null
  }
  const row = target.closest('[data-row][data-id], [data-task-row][data-id], [data-id][data-type]')
  if (!row) return null
  const type = row.getAttribute('data-type') ?? pageKind(row.closest('[data-page]')?.getAttribute('data-page'))
  return type && fitsOver(type) ? { type, id: row.getAttribute('data-id')!, row } : null
}

/** A goal, by the page Goals opens it in. */
function GoalIn({ id }: { id: string }): React.JSX.Element {
  const item = useLive(() => haligtree.item(id), null as ItemFull | null, [id])
  return item?.id === id ? <GoalDetail key={id} item={item} /> : <NoteWaiting />
}

/** The thing itself, drawn by the same part that draws it in its own tab. */
function Thing({ stop, onOpen, onClose, onPlace, onKey }: { stop: Stop; onOpen: (type: string, id: string) => void; onClose: () => void; onPlace: (at: string) => void; onKey: (id: string) => void }): React.JSX.Element | null {
  const { type, id, at } = stop
  if (type === 'capture') return <CaptureWindow id={id} pane={{ top: null, onOpen }} />
  if (type === 'goal') return <GoalIn id={id} />
  if (type === 'task') return <Reader type="task" id={id} onOpen={onOpen} onClose={onClose} />
  if (type === 'pdf') return <PdfReader {...fromPdfFocus(id)} page={Number(at) || undefined} at={at} onPage={(page) => onPlace(String(page))} onPlace={onPlace} />
  if (type === 'web') return <WebReader href={id} />
  if (type === 'source') return <SourcePageView focus={id} onOpen={onOpen} />
  if (type === 'event') return <EventDetail eventKey={id} onKey={onKey} onClose={onClose} onOpen={onOpen} />
  return <ItemWindow id={id} pane={{ top: null, onOpen }} />
}

const BAR_TOOL = 'flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-[color,background-color,scale] duration-100 hover:bg-accent/60 hover:text-foreground active:scale-[0.94] disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-4'

/**
 * The panel itself, in the main window's page area (home.tsx), over the panes. One at a time: opening another takes
 * its place. Holds its own Back and Forward for links followed inside it; hands what it shows to a tab or to the
 * side, where its place (a note's scroll and caret, kept by lib/note-place.ts; a PDF's page) goes with it.
 */
export function OverPage({ nameOf, openMain }: {
  /** A thing's name, icon and kind, as its tab would say them (home.tsx paneName). */
  nameOf: (type: string, id: string) => PaneName
  /** Opens what is not a thing (a tag, a day, a page of the app) in the page, as a link anywhere would. */
  openMain: (type: string, id: string) => void
}): React.JSX.Element | null {
  const [trail, setTrail] = useState<Trail | null>(null)
  // The × asks once before it closes, as Arc's does (the owner, 6 Dec: "i want to be able to confirm, dont just close
  // it"): the first press turns it into a red “Confirm”, the second closes. It lets go after a moment or when the
  // pointer leaves it. ⌘W goes the same way; Esc closes at once.
  const [asking, setAsking] = useState(false)
  const letGo = useRef<ReturnType<typeof setTimeout> | null>(null)
  const ask = (): void => {
    if (letGo.current) clearTimeout(letGo.current)
    if (asking) return (setAsking(false), close())
    setAsking(true)
    letGo.current = setTimeout(() => setAsking(false), 3000)
  }
  const askRef = useRef(ask)
  askRef.current = ask
  useEffect(() => () => void (letGo.current && clearTimeout(letGo.current)), [])
  useEffect(() => { if (!trail) setAsking(false) }, [!!trail]) // eslint-disable-line react-hooks/exhaustive-deps
  const from = useRef<DOMRect | null>(null)
  const panel = useRef<HTMLDivElement>(null)
  const going = useRef(false)
  const grown = useRef(false)
  const now = useRef(trail)
  now.current = trail
  const stop = trail?.stops[trail.at]

  /** Something new over the page: the panel grows from where it was asked, or, open already, shows it in place of the last. */
  const show = (ask: OverAsk): void => {
    if (!fitsOver(ask.type)) return
    // Asked again while one was going away: it stays, and shows the new one.
    panel.current?.getAnimations().forEach((one) => one.cancel())
    if (!now.current || going.current) chime('open')
    grown.current = !!now.current && !going.current
    going.current = false
    from.current = ask.from ?? null
    setTrail({ stops: [stopOf(ask.type, ask.id, ask.at)], at: 0 })
  }
  useEffect(() => {
    const heard = (event: Event): void => show((event as CustomEvent<OverAsk>).detail)
    window.addEventListener(OVER, heard)
    return () => window.removeEventListener(OVER, heard)
  }, [])

  /** A link followed inside: a step on in the panel, with Back; anything that is not a thing opens in the page. */
  const step = (type: string, id: string, at?: string): void => {
    if (!fitsOver(type)) return void (close(), openMain(type, id))
    chime('tap')
    setTrail((was) => (was ? { stops: [...was.stops.slice(0, was.at + 1), stopOf(type, id, at)], at: was.at + 1 } : was))
  }
  // Every way a PDF, a web page or a person opens (lib/reader-here.ts, home.tsx) asks the panel first, from inside it.
  const stepNow = useRef(step)
  stepNow.current = step
  useEffect(() => (trail ? overTake((type, id, at) => stepNow.current(type, id, at)) : undefined), [!!trail]) // eslint-disable-line react-hooks/exhaustive-deps
  const move = (by: -1 | 1): void => {
    const was = now.current
    if (!was || !was.stops[was.at + by]) return void chime('nope')
    chime('back')
    setTrail({ ...was, at: was.at + by })
  }
  const patch = (change: Partial<Stop>): void => setTrail((was) => (was ? { ...was, stops: was.stops.map((one, at) => (at === was.at ? { ...one, ...change } : one)) } : was))

  // It grows out of the row or link it was opened on, and fades in where there was none, or with Motion off.
  useLayoutEffect(() => {
    const box = panel.current
    if (!trail || !box || grown.current) return
    grown.current = true
    // The keys go to it (Space or Esc put it away), unless what it shows takes them itself (a note's caret).
    box.focus({ preventScroll: true })
    const end = box.getBoundingClientRect()
    const start = from.current
    if (!start || still()) return void box.animate([{ opacity: 0, transform: still() ? 'none' : 'scale(0.98)' }, { opacity: 1, transform: 'none' }], { duration: still() ? 120 : 200, easing: EASING })
    box.animate([{ transform: zoomFrom(start, end), opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: EASING })
  }, [trail])

  /** Put away: back into the row it came from while it still shows the thing it was opened on, else a small fade. */
  const close = (to?: DOMRect | null): void => {
    const box = panel.current
    if (!now.current || going.current) return
    going.current = true
    const end = box?.getBoundingClientRect()
    const back = to !== undefined ? to : now.current.at === 0 ? from.current : null
    if (to === undefined) chime('fold')
    const done = (): void => void (going.current && ((going.current = false), setTrail(null)))
    if (!box || !end) return done()
    const play = still() || !back
      ? box.animate([{ opacity: 1 }, { opacity: 0, transform: still() ? 'none' : 'scale(0.985)' }], { duration: still() ? 100 : 150, easing: EASING, fill: 'forwards' })
      : box.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.5 }, { transform: zoomFrom(back, end), opacity: 0 }], { duration: 220, easing: EASING, fill: 'forwards' })
    play.onfinish = done
  }

  /** Handed on to a tab or the side: it opens there under the panel, which then goes into its place, so nothing flashes. */
  const handOn = (how: 'tab' | 'aside'): void => {
    const shown = now.current?.stops[now.current.at]
    if (!shown || going.current) return
    const [type, id] = askOf(shown)
    const at = shown.type === 'pdf' ? shown.at : undefined
    // Its words and its place (scroll, caret) kept first, as a note handed to a window of its own does (lib/apart.tsx):
    // the tab opens it where the panel left it.
    window.dispatchEvent(new Event('haligtree:flush'))
    if (how === 'tab') openNewTab(type, id, at)
    else openAside(type, id, undefined, at)
    // The pane it went to is in front once it is drawn: the panel closes into it.
    requestAnimationFrame(() => close(document.querySelector('[data-pane-front] [data-pane-card]')?.getBoundingClientRect() ?? document.querySelector('[data-pane-card]')?.getBoundingClientRect() ?? null))
  }

  // Esc puts it away, the caret in its note or not (as Dia's), unless something in it takes Esc first: a menu, a
  // field's own, Vim's normal mode, words picked in the note (Esc lets go of them first).
  useEffect(() => {
    if (!trail) return
    // The editor marks every Esc as handled, so whether this one is spent is read before it gets there, as quick
    // capture's is (App.tsx useEscapeToHide): in the note, free when nothing else would take it.
    let free = false
    const layer = '[role="menu"], [data-radix-popper-content-wrapper]:not(:has([role="tooltip"])), [role="alertdialog"], [role="dialog"]:not([data-over-page]), .tiptap-suggestion-popup, .tiptap-find-bar:not([inert])'
    const before = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        const note = event.target instanceof Element ? event.target.closest('.ProseMirror') : null
        free = !document.querySelector(layer) && (!note || (!note.hasAttribute('data-vim-mode') && (window.getSelection()?.isCollapsed ?? true) && !caretTakesEscape()))
      }
      // ⌘[ and ⌘] step through the panel's own trail, never the page's under it (which stands down while it is up).
      if (event.metaKey && !event.altKey && !event.ctrlKey && !event.shiftKey && (event.key === '[' || event.key === ']')) {
        event.preventDefault()
        event.stopPropagation()
        move(event.key === '[' ? -1 : 1)
      }
    }
    const after = (event: KeyboardEvent): void => {
      // A tip showing on a button of its bar is no layer of its own: Esc goes past it.
      if (event.key !== 'Escape' || !free) return
      free = false
      const note = event.target instanceof Element ? event.target.closest('.ProseMirror') : null
      if (event.defaultPrevented && !note) return
      event.preventDefault()
      close()
    }
    // ⌘W (File › Close) puts the panel away first, before the tab under it (the owner, 6 Dec: "shoudnt we support
    // cdm+w to close here"). Home's own close stands aside while the panel is up (home.tsx).
    const shut = (event: Event): void => {
      event.preventDefault()
      event.stopImmediatePropagation()
      // A menu or field over it (its own Esc) goes first, as Home's ⌘W does for them.
      if (document.querySelector(layer)) return void (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
      askRef.current()
    }
    window.addEventListener('keydown', before, true)
    window.addEventListener('keydown', after)
    window.addEventListener('haligtree:close-front', shut, true)
    return () => (window.removeEventListener('keydown', before, true), window.removeEventListener('keydown', after), window.removeEventListener('haligtree:close-front', shut, true))
  }, [!!trail]) // eslint-disable-line react-hooks/exhaustive-deps

  // A press anywhere outside it puts it away: the sidebar and the tab bar too, which the catcher over the page does
  // not reach. That press still does its own thing (a sidebar row opens its page), as a click outside Dia's does.
  // Not a press in a menu, a tip or another dialog over it, nor a ⇧⌥-click (that opens another thing in it).
  useEffect(() => {
    if (!trail) return
    const away = (event: PointerEvent): void => {
      const at = event.target instanceof Element ? event.target : null
      if (!at || going.current || (event.shiftKey && event.altKey)) return
      if (at.closest('[data-over-page], [data-over-away], [role="menu"], [data-radix-popper-content-wrapper], [role="dialog"], [role="alertdialog"]')) return
      close()
    }
    window.addEventListener('pointerdown', away, true)
    return () => window.removeEventListener('pointerdown', away, true)
  }, [!!trail]) // eslint-disable-line react-hooks/exhaustive-deps

  // ⇧⌥-click on any row, card or link to a thing; Space on the row the keys are on, as Finder's Quick Look, and again to put it away.
  // A force click (the trackpad's hard press) does the same, as Safari's opens a link's preview. The page never hears
  // one: main says it (native/glass.mm), for the thing this press went down on. The press's own click, when the button
  // is let go, is then kept from opening it in the pane as well.
  useEffect(() => {
    let down: ReturnType<typeof rowThing> = null
    let claimed = false
    let forced = false
    // A card that opens its thing in its own way (Home's tiles and covers, a shelf's book: data-drag-open) and opens
    // over the page on ⇧⌥-click: a force click on it is that ⇧⌥-click, so the two never differ (the owner, 6 Dec: "why
    // do i have to keep complaininng about the inability to open little hali on the home page").
    let card: Element | null = null
    let at = { clientX: 0, clientY: 0 }
    const plain = (event: PointerEvent): void => {
      if (!event.isTrusted) return
      forced = false
      pressing = true
      const bare = event.button === 0 && !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey
      down = bare ? rowThing(event.target) : null
      card = bare && !down && event.target instanceof Element && !event.target.closest('[role="dialog"]') ? event.target.closest('[data-drag-open]') : null
      if (card && !fitsOver(card.getAttribute('data-drag-open')?.split(':')[0] ?? '')) card = null
      at = { clientX: event.clientX, clientY: event.clientY }
      const claim = !!down || !!card
      if (claim !== claimed) window.api.claimForce?.((claimed = claim))
    }
    // One force press opens one thing: its own click when the button comes up, and any menu the Mac asks for on the
    // same press (a hard press can come with a right-click), are kept from opening something else as well.
    let pressing = false
    const eat = (event: MouseEvent): void => {
      if (!forced || !event.isTrusted) return
      if (event.type === 'click') forced = pressing
      event.preventDefault()
      event.stopPropagation()
    }
    // The press over: the claim let go a moment later (Look Up elsewhere is the Mac's again), and so is the guard.
    const up = (event: PointerEvent): void => {
      if (!event.isTrusted) return
      pressing = false
      setTimeout(() => {
        if (pressing) return
        forced = false
        if (claimed) window.api.claimForce?.((claimed = false))
      }, 300)
    }
    const off = window.api.onForceClick?.(() => {
      const found = down
      if (!found && card?.isConnected) {
        const press = { bubbles: true, cancelable: true, composed: true, button: 0, shiftKey: true, altKey: true, ...at }
        const on = card
        on.dispatchEvent(new PointerEvent('pointerdown', press))
        on.dispatchEvent(new MouseEvent('mousedown', press))
        on.dispatchEvent(new MouseEvent('mouseup', press))
        on.dispatchEvent(new MouseEvent('click', press))
        forced = true
        return
      }
      if (!found || !found.row.isConnected) return
      forced = true
      if (found.link && found.type === 'capture') return follow(found.id, (type, id) => openOver(type, id, found.row))
      openOver(found.type, found.id, found.row)
    })
    window.addEventListener('pointerdown', plain, true)
    window.addEventListener('pointerup', up, true)
    window.addEventListener('click', eat, true)
    window.addEventListener('contextmenu', eat, true)
    return () => (off?.(), window.removeEventListener('pointerdown', plain, true), window.removeEventListener('pointerup', up, true), window.removeEventListener('click', eat, true), window.removeEventListener('contextmenu', eat, true))
  }, [])

  useEffect(() => {
    const press = (event: MouseEvent): void => {
      if (event.button !== 0 || !event.shiftKey || !event.altKey || event.metaKey || event.ctrlKey) return
      const found = rowThing(event.target)
      if (!found) return
      // Before the editor or the list reads it as picking words or a run of rows.
      event.preventDefault()
      event.stopPropagation()
      if (event.type !== 'click') return
      takeOver()
      // A link to a capture opens what it became (a page, a gem, a goal), as following it does.
      if (found.link && found.type === 'capture') return follow(found.id, (type, id) => openOver(type, id, found.row))
      openOver(found.type, found.id, found.row)
    }
    const key = (event: KeyboardEvent): void => {
      if (event.key !== ' ' || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.defaultPrevented || event.repeat) return
      const held = document.activeElement
      if (now.current) {
        if (held && held !== document.body && !held.hasAttribute('data-over-page')) return
        event.preventDefault()
        return close()
      }
      if (typing()) return
      const at = ':is([data-row], [data-task-row])[data-cursor]'
      const row = document.querySelector(`[data-pane-front] ${at}`) ?? (document.querySelectorAll('[data-pane]').length === 1 ? document.querySelector(`[data-pane] ${at}`) : null)
      const found = row && rowThing(row)
      if (!found) return
      event.preventDefault()
      openOver(found.type, found.id, found.row)
    }
    window.addEventListener('pointerdown', press, true)
    window.addEventListener('mousedown', press, true)
    window.addEventListener('click', press, true)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointerdown', press, true)
      window.removeEventListener('mousedown', press, true)
      window.removeEventListener('click', press, true)
      window.removeEventListener('keydown', key)
    }
  }, [])

  if (!trail || !stop) return null
  const name = nameOf(...askOf(stop))
  const web = stop.type === 'web'
  const site = web ? stop.id.replace(/^https?:\/\/(www\.)?/i, '').split(/[/?#]/)[0] : null
  const Icon = name.icon
  return (
    <>
      {/* The page around it, still in sight and never dimmed: a press there puts the panel away. */}
      <div aria-hidden data-over-away className="absolute inset-0 z-40" onPointerDown={(event) => (event.preventDefault(), close())} />
      <div ref={panel} data-over-page="" role="dialog" aria-modal="false" aria-label={name.title} tabIndex={-1}
        className="absolute z-40 flex flex-col overflow-hidden rounded-xl bg-background text-foreground shadow-(--mf-panel-shadow) ring-1 ring-foreground/10 outline-none [:root:not([data-light])_&]:ring-foreground/15"
        style={{ top: 8, bottom: 8, left: 'clamp(16px, 9%, 200px)', right: 'clamp(16px, 9%, 200px)', WebkitAppRegion: 'no-drag' } as CSSProperties}>
        {/* Its own bar, as Dia's: the way back and on through links followed in it, what it is, and where else it can go. */}
        <div data-over-bar className="flex h-10 shrink-0 items-center gap-0.5 border-b border-foreground/8 px-2">
          <Tip label={<span className="flex items-center gap-1.5">Back <Pressed keys="⌘[" /></span>}>
            <button type="button" aria-label="Back" data-over-back disabled={trail.at === 0} className={BAR_TOOL} onClick={() => move(-1)}><ChevronLeft /></button>
          </Tip>
          <Tip label={<span className="flex items-center gap-1.5">Forward <Pressed keys="⌘]" /></span>}>
            <button type="button" aria-label="Forward" data-over-forward disabled={trail.at >= trail.stops.length - 1} className={BAR_TOOL} onClick={() => move(1)}><ChevronRight /></button>
          </Tip>
          {web && (
            <Tip label="Load the page again">
              <button type="button" aria-label="Reload" data-over-reload className={BAR_TOOL} onClick={() => (chime('tap'), patch({ n: (stop.n ?? 0) + 1 }))}><RotateCw /></button>
            </Tip>
          )}
          <span data-over-title className="ml-2 flex min-w-0 flex-1 items-center gap-1.5 text-control">
            {!web && <Icon className="size-3.5 shrink-0" style={{ color: name.tint }} />}
            <span data-private={name.private ? '' : undefined} className={`private-text min-w-0 truncate ${web ? 'text-foreground' : 'font-medium text-foreground'}`}>{web ? site : name.title}</span>
            {(web ? name.title : name.kind) && <span className="min-w-0 shrink-[2] truncate text-muted-foreground">/ {web ? name.title : name.kind}</span>}
          </span>
          <Tip label="Open to the side">
            <button type="button" aria-label="Open to the side" data-over-aside className={BAR_TOOL} onClick={() => handOn('aside')}><Columns2 /></button>
          </Tip>
          {/* The panel grows into a page of its own: the expand arrows, as Little Arc's bar has them (the owner, 6 Dec). */}
          <Tip label="Open in a new tab">
            <button type="button" aria-label="Open in a new tab" data-over-tab className={BAR_TOOL} onClick={() => handOn('tab')}><Maximize2 /></button>
          </Tip>
          <Tip label={<span className="flex items-center gap-1.5">Close <Pressed keys="Esc" /></span>}>
            <button
              type="button"
              aria-label={asking ? 'Confirm close' : 'Close'}
              data-over-close
              data-asking={asking || undefined}
              onClick={ask}
              onPointerLeave={() => asking && (letGo.current && clearTimeout(letGo.current), (letGo.current = setTimeout(() => setAsking(false), 600)))}
              className={asking
                ? 'flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[0.8125rem] font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18)] transition-[filter,scale] duration-150 hover:brightness-110 active:scale-[0.96] [&_svg]:size-3.5'
                : BAR_TOOL}
              // One deep red in both themes (the dark theme's own red is a pale pink: "why so pale"), with the frame's grain.
              style={asking ? { backgroundColor: 'oklch(0.55 0.19 25)', backgroundImage: 'var(--frame-grain)', backgroundSize: '160px', backgroundBlendMode: 'overlay' } : undefined}
            >
              {asking && <span>Confirm</span>}
              <X />
            </button>
          </Tip>
        </div>
        <div className="@container/page relative flex min-h-0 min-w-0 flex-1 overflow-hidden [&_.note-pane]:border-l-0">
          <Thing key={`${stop.type}:${stop.id}:${stop.n ?? 0}`} stop={stop} onOpen={step} onClose={() => close()} onPlace={(at) => patch({ at })} onKey={(id) => patch({ id })} />
        </div>
      </div>
    </>
  )
}

/**
 * Where the panel stands as it starts to grow from `box` (a row, a link, the pane it goes into): over the box's middle,
 * at one scale both ways (never stretched, so its words never squash), as macOS zooms a window out of its Dock icon.
 */
function zoomFrom(box: DOMRect, end: DOMRect): string {
  const scale = Math.min(1.3, Math.max(0.3, Math.min(box.width / end.width, (box.height * 4) / end.height)))
  const x = box.left + box.width / 2 - (end.left + end.width / 2)
  const y = box.top + box.height / 2 - (end.top + end.height / 2)
  return `translate(${Math.round(x)}px, ${Math.round(y)}px) scale(${scale.toFixed(3)})`
}
