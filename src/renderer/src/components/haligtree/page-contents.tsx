import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import '@/components/haligtree/haligtree-editor.scss'
import './page-contents.css'
import { cue } from '@/lib/cues'
import { isKey } from '@/lib/keys'
import { glideIntoView } from '@/lib/glide-into-view'
import { glideTo, listEnd } from './ui'
import { Tree, treeOf } from './branches'
import { TocRail, useRailOn } from '@/components/toc/toc-rail'

/** A row: its name, and, for a group that has one, a few words after it ("2 of 9"). */
type Entry = { level: 1 | 2; text: string; note?: string }

/**
 * The groups on show and the settings in each, in order, as the page has drawn
 * them: each `section[data-group]`, its `data-group-note` said after its name,
 * and each `[data-setting-title]` in it.
 */
function read(page: HTMLElement): { entries: Entry[]; targets: HTMLElement[] } {
  const entries: Entry[] = []
  const targets: HTMLElement[] = []
  // In the order they stand: a search puts the groups with a setting found by its own name first (main.css), so the list
  // beside them named Colours before the Layout that led the page.
  const place = (group: HTMLElement): number => Number(getComputedStyle(group).order) || 0
  for (const group of [...page.querySelectorAll<HTMLElement>('section[data-group]')].sort((a, b) => place(a) - place(b))) {
    // A group a search emptied is still in the page, hidden.
    if (!group.checkVisibility()) continue
    entries.push({ level: 1, text: group.dataset.group!, note: group.dataset.groupNote })
    targets.push(group)
    // Each key in Keys is a row too, but they are listed by their own search.
    for (const row of group.querySelectorAll<HTMLElement>('[data-setting-title]')) {
      if (!row.checkVisibility()) continue
      entries.push({ level: 2, text: row.dataset.settingTitle! })
      targets.push(row)
    }
  }
  return { entries, targets }
}

const same = (a: Entry[], b: Entry[]): boolean => a.length === b.length && a.every((one, i) => one.level === b[i].level && one.text === b[i].text && one.note === b[i].note)

/** Room the strip needs beside the column, folded (the editor's short lines), and open with its words. */
const FOLDED = 52
const OPEN_WIDE = 232
/** The narrowest the column is taken in to, to make room: under it the list is out of sight, behind ⇧⌘O. */
const SMALLEST = 360

/**
 * The note editor's outline, for a long page (Settings, What Haligtree can do, Stats): the groups on show and the
 * settings under each, the one in view lit as you scroll. With room beside
 * the column it is open, its words in the space there; with less it folds to
 * the editor's rules, which open on hover, the column giving up a little of
 * its edge for them if it must; only where it cannot is it out of sight. Tab
 * reaches it after the search (⇧⌘O too, at any width): arrows or j and k move,
 * Return goes there, Escape lets go. Going there glides (at once with Motion
 * off) and the setting lights up for a moment.
 */
export function PageContents({ page, scroller, label }: { page: HTMLElement | null; scroller: HTMLElement | null; label: string }): React.JSX.Element | null {
  const id = useId()
  const navRef = useRef<HTMLElement>(null)
  const targets = useRef<HTMLElement[]>([])
  const [entries, setEntries] = useState<Entry[]>([])
  const [active, setActive] = useState(-1)
  const [keyed, setKeyed] = useState<number | null>(null)
  // Where the column ends, and so how much room is left of the pane beside it.
  const [room, setRoom] = useState<{ left: number; width: number }>({ left: 0, width: 0 })
  // Gone to by a click: lit until the next scroll by hand, as the last rows
  // of a page can never reach the top to be lit by scrolling.
  const chosen = useRef<number | null>(null)
  const activeRef = useRef<HTMLButtonElement>(null)

  // What is listed follows the page: a section, a search, a setting that
  // shows or goes as another changes. Read again before the frame is painted:
  // read a frame later, a section that came in was drawn on the page first
  // and in the list a frame after, pushing the list's lines down.
  useLayoutEffect(() => {
    // No page any more (a list of digests in its place): its lines go with it.
    if (!page || !scroller) return setEntries((had) => (had.length ? [] : had))
    let frame = 0
    // How much this has added to the column's right padding (scan, below).
    let own = 0
    const where = (): void => {
      if (chosen.current !== null) return setActive(chosen.current)
      const all = targets.current
      // The reading line slides from near the top to the bottom over the page's last screen, so the last sections light
      // one by one as you near the end, not all at once there (the owner, 9 Dec: "continuing to scroll is jerky").
      const view = scroller.getBoundingClientRect()
      const left = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight
      const near = scroller.scrollTop > 0 ? Math.min(1, Math.max(0, 1 - left / Math.max(1, scroller.clientHeight))) : 0
      const top = view.top + 72 + (view.height - 24 - 72) * near
      // The last one that starts above a line, found by halves (they stand in the page's order, each below the one
      // before): a few reads on each frame of a scroll, where each of the page's sections and settings was read.
      const lastAbove = (above: (y: number) => boolean): number => {
        let low = 0
        let high = all.length
        while (low < high) {
          const middle = (low + high) >> 1
          if (above(all[middle].getBoundingClientRect().top)) low = middle + 1
          else high = middle
        }
        return low - 1
      }
      let at = lastAbove((y) => y <= top)
      setActive(Math.max(0, at))
    }
    const scan = (): void => {
      frame = 0
      const found = read(page)
      targets.current = found.targets
      setEntries((now) => (same(now, found.entries) ? now : found.entries))
      const pane = scroller.parentElement!.getBoundingClientRect()
      // As the editor makes room for its outline, the column's right edge comes in just enough for the folded lines,
      // wherever the column is wide enough to give that up. The column's own padding is worked out from what this added
      // (`own`), never measured by taking it off: taken off and read, the page was laid out wider for that moment, its
      // rows wrapped shorter and its end came up, and a page scrolled to its foot was pulled up to that shorter end on
      // every change inside it (a sample typing its word every 180 ms), so its last rows could not be reached (the
      // owner, 7 and 16 Dec, Settings › Writing: "its refusing to let me scroll to the bottom").
      const column = page.getBoundingClientRect()
      const pad = parseFloat(getComputedStyle(page).paddingRight) - own
      let end = column.right - pad - pane.left
      const short = FOLDED - (pane.width - end)
      const want = short > 0 && column.width - pad - short >= SMALLEST && found.entries.length >= 2 ? short : 0
      if (Math.abs(want - own) > 0.5) {
        page.style.paddingRight = want ? `${pad + want}px` : ''
        own = want
      }
      end -= own
      setRoom((now) => (Math.abs(now.left - end) < 1 && Math.abs(now.width - (pane.width - end)) < 1 ? now : { left: end, width: pane.width - end }))
      where()
    }
    let queued = false
    const soon = (): void => {
      if (queued) return
      queued = true
      // The changes this read's own drawing makes are dropped (takeRecords): heard, they asked for another read,
      // whose drawing asked for another, and the page froze in that loop (a note opened beside its list).
      queueMicrotask(() => ((queued = false), flushSync(scan), changes.takeRecords()))
    }
    // A card's moving picture (aria-hidden) changes every frame and lists nothing.
    const changes = new MutationObserver((all) => all.some((one) => !(one.target instanceof Element ? one.target : one.target.parentElement)?.closest('[aria-hidden="true"]')) && soon())
    changes.observe(page, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-group-note'] })
    const sizes = new ResizeObserver(soon)
    sizes.observe(scroller)
    sizes.observe(page)
    let ticking = 0
    const onScroll = (): void => void (ticking ||= requestAnimationFrame(() => ((ticking = 0), where())))
    const byHand = (): void => void (chosen.current = null)
    scroller.addEventListener('scroll', onScroll, { passive: true })
    scroller.addEventListener('wheel', byHand, { passive: true })
    scroller.addEventListener('pointerdown', byHand)
    scroller.addEventListener('keydown', byHand)
    scan()
    return () => {
      cancelAnimationFrame(frame)
      cancelAnimationFrame(ticking)
      changes.disconnect()
      sizes.disconnect()
      page.style.paddingRight = ''
      scroller.removeEventListener('scroll', onScroll)
      scroller.removeEventListener('wheel', byHand)
      scroller.removeEventListener('pointerdown', byHand)
      scroller.removeEventListener('keydown', byHand)
    }
  }, [page, scroller])

  const lit = keyed ?? active
  const rail = useRailOn()
  useEffect(() => {
    // Following your reading it glides, as the PDF rail does; moved by the keys it is there at once.
    glideIntoView(activeRef.current, { jump: keyed !== null })
  }, [lit])

  // ⇧⌘O on the page, as in a note: the outline takes the keys.
  useEffect(() => {
    if (!scroller) return
    const onKey = (event: KeyboardEvent): void => {
      if (!isKey(event, '⇧⌘O') || !scroller.checkVisibility()) return
      if (!targets.current.length) return
      event.preventDefault()
      cue('outline')
      setKeyed(Math.max(0, active))
      requestAnimationFrame(() => navRef.current?.focus())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [scroller, active])

  useLayoutEffect(() => {
    if (keyed !== null && document.activeElement !== navRef.current) navRef.current?.focus()
  }, [keyed])

  // Two places to go, or no contents: a search that leaves one setting under its group ("Appearance", "Text font") is
  // one place, and its contents stood alone mid-page beside it (13 Dec long run).
  const places = Math.max(entries.filter((one) => one.level === 1).length, entries.filter((one) => one.level === 2).length)
  if (!scroller || places < 2) return null
  const wide = room.width >= OPEN_WIDE
  const folded = !wide && room.width >= FOLDED
  if (!wide && !folded && keyed === null) return null

  const go = (index: number): void => {
    const target = targets.current[index]
    if (!target) return
    chosen.current = index
    setActive(index)
    const top = target.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 16
    glideTo(scroller, Math.max(0, top))
    cue('heading')
    // The row says where you landed, for a moment.
    const row = entries[index].level === 1 ? target.querySelector<HTMLElement>('h2, h3') ?? target : target
    row.removeAttribute('data-landed')
    void row.offsetWidth
    row.setAttribute('data-landed', '')
    row.addEventListener('animationend', () => row.removeAttribute('data-landed'), { once: true })
  }

  const leave = (): void => {
    setKeyed(null)
    cue('outline-close')
    navRef.current?.blur()
  }

  return (
    <nav
      ref={navRef}
      className={rail ? 'tiptap-toc mf-page-toc mf-rail' : 'tiptap-toc mf-page-toc'}
      data-page-contents
      data-wide={wide ? '' : undefined}
      data-open={keyed === null ? undefined : 'true'}
      style={wide ? { left: room.left + 20, maxWidth: Math.min(272, room.width - 36) } : undefined}
      tabIndex={0}
      aria-label={label}
      aria-activedescendant={keyed === null ? undefined : `${id}-${keyed}`}
      onFocus={(event) => {
        if (event.target !== event.currentTarget || keyed !== null) return
        cue('outline')
        setKeyed(Math.max(0, active))
      }}
      onBlur={() => keyed !== null && setKeyed(null)}
      onKeyDown={(event) => {
        if (keyed === null) return
        const down = event.key === 'ArrowDown' || isKey(event, 'J')
        const up = event.key === 'ArrowUp' || isKey(event, 'K')
        // G and g g as End and Home.
        const end = listEnd(event)
        // Spent here: the page's own j and k move between its controls.
        if (down || up || end || event.key === 'Home' || event.key === 'End') {
          event.preventDefault()
          event.stopPropagation()
          const next = event.key === 'Home' || end === 'first' ? 0 : event.key === 'End' || end === 'last' ? entries.length - 1 : Math.min(entries.length - 1, Math.max(0, keyed + (down ? 1 : -1)))
          if (next !== keyed) cue('outline-step', next)
          setKeyed(next)
        } else if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          event.stopPropagation()
          go(keyed)
        } else if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          leave()
        }
      }}
    >
      <div className="tiptap-toc-list mf-more">
      {rail ? (
        <TocRail entries={entries} active={active} keyed={keyed} activeRef={activeRef} onGo={go} rowId={(index) => `${id}-${index}`} scroller={scroller}
          head={<span>{label}</span>} />
      ) : (
      /* Open, the settings hang off a thin trunk under their group, as the sidebar's trees do. */
      <Tree nodes={treeOf(entries, (entry) => entry.level)} here={active} className="tiptap-toc-level" row={({ at: index, item: entry }) => (
        <button
          key={`${entry.level}:${entry.text}:${index}`}
          id={`${id}-${index}`}
          type="button"
          ref={index === lit ? activeRef : undefined}
          tabIndex={-1}
          className="tiptap-toc-item"
          data-level={entry.level}
          data-active={index === active ? 'true' : undefined}
          data-keyed={index === keyed ? 'true' : undefined}
          title={entry.note ? `${entry.text}, ${entry.note}` : entry.text}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => go(index)}
        >
          <span className="tiptap-toc-rule" />
          <span className="tiptap-toc-text">
            {entry.text}
            {entry.note && <span className="mf-page-toc-note"> {entry.note}</span>}
          </span>
        </button>
      )} />
      )}
      </div>
    </nav>
  )
}
