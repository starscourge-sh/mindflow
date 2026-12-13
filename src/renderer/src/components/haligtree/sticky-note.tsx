import { fieldOf } from '../capture-list'
import { Tape } from './tape'
import { Grabber } from './grabber'
import { currentVim, onVimChange } from '@/lib/vim'
import { usePatience } from '@/lib/patience'
import { useStickyDo } from '@/lib/sticky-do'
import { Suspense, createContext, lazy, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import type { JSONContent } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import { pressUnderLastLine } from '@/lib/press-under'
import { AliveIcon } from '@/components/ui/alive-icon'
import ExternalLinkIcon from '@/components/ui/external-link-icon'
import { Minus } from 'lucide-react'
import { Lexer, type Token, type Tokens } from 'marked'

import '@/assets/styles/_variables.scss'
// The checkbox a checklist line has in a note, so a ticked box looks the same here.
import '@/components/tiptap-node/list-node/list-node.scss'
import './sticky-note.scss'
import { glance } from './note-preview'
import { captionOf } from '@/components/image/image-look'
import { Rolling, Tags, Tip, toast } from './ui'
import { itemName } from '@/lib/tasks'
import { chime, paper } from '@/lib/sound'
import { call, useAppearance, useLive, haligtree } from '@/lib/haligtree'
import { doneById, shownDone, taskAt } from '../../../../main/linked-lines'
import { useSameWords } from '@/lib/same-words'
import { StickyCelebration, type Moment } from './celebrate'
import { SandboxStamp } from '@/components/haligtree/sandbox'
import { Frost } from './frost'
import { Signed } from './signature'
import { cut } from '../../../../main/clip'
import { EASING, still } from '@/lib/motion'
import { menuShowing } from '@/lib/menu-showing'
import { ofTheWriting } from '@/lib/writing-floats'
import { liftCard } from '@/lib/card-pointer'
import { APP_NAME } from '../../../../main/name'
import { num } from '../../../../main/dates'
import { usePillWords } from './desk-pill'
import { signOf } from '@/components/capture-kinds/capture-kind-picker'
import { stickyKindWord } from '../../../../main/sticky-kind'

// The editor only once you edit: at rest a sticky is just the light drawing below.
const HaligtreeEditor = lazy(() => import('@/components/haligtree').then((one) => ({ default: one.HaligtreeEditor })))

// Where a press picks the sticky up, said down the page as a custom property (it passes to children, as a drag region
// did): Haligtree carries it (windows/sticky.tsx, main's handDrags), so it can hold firm on a guide.
export const DRAG = { '--mf-drag': '1' } as CSSProperties
export const STILL = { '--mf-drag': '0' } as CSSProperties
const LIST: CSSProperties = { marginBlock: '0.25rem', paddingLeft: '1rem' }

/** Made as real glass (the setting): the Mac's blur behind, the note sitting straight. */
export const GLASS = new URLSearchParams(location.search).has('glass')
/**
 * Each note's own lean, 1.2 to 3 degrees, sized from its id so it is the same
 * every launch; which way goes by its place in line, so neighbours lean apart.
 */
export const tiltOf = (id: string, nth: number): number => {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) | 0
  const lean = 1.2 + (Math.abs(hash) % 19) / 10
  return nth % 2 ? lean : -lean
}

type Node = { type?: string; text?: string; attrs?: Record<string, unknown>; marks?: { type: string }[]; content?: Node[] }
/** A checklist line in the note: whether it is done, its words, and where it sits (a path in the doc, or a line of Markdown). */
type Todo = { done: boolean; text: string; at: number[] }

const words = (node: Node): string => node.text ?? (node.content ?? []).map(words).join('')

/** Inline Markdown as the editor's text nodes: words with their bold, italics, strike, code and links' words. */
const inlineOf = (tokens: Token[] = [], marks: { type: string }[] = []): Node[] => tokens.flatMap((one): Node[] => {
  const t = one as Tokens.Generic
  if (t.type === 'strong' || t.type === 'em' || t.type === 'del' || t.type === 'codespan') {
    const mark = { type: t.type === 'strong' ? 'bold' : t.type === 'em' ? 'italic' : t.type === 'del' ? 'strike' : 'code' }
    return t.type === 'codespan' ? [{ type: 'text', text: t.text, marks: [...marks, mark] }] : inlineOf(t.tokens, [...marks, mark])
  }
  if (t.type === 'br') return [{ type: 'hardBreak' }]
  if (t.type === 'image') return []
  if (t.tokens?.length) return inlineOf(t.tokens, marks)
  return t.text ? [{ type: 'text', text: t.text, ...(marks.length ? { marks } : {}) }] : []
})

/**
 * A note never opened in the editor is still Markdown: read by the same reader the editor uses (marked), so
 * a quote, bold and links draw as they do on the page, never as > and **. Each checklist line keeps the line it
 * sits on, so a tick here writes the right line back.
 */
const fromMarkdown = (markdown: string): Node => {
  // The lines checklist items sit on, in reading order: the nth task item read is the nth of these.
  const taskLines = markdown.split('\n').flatMap((line, at) => (/^\s*(?:>\s*)*[-*+]\s+\[[ xX]\]/.test(line) ? [at] : []))
  let nth = 0
  const para = (inner: Node[]): Node => ({ type: 'paragraph', content: inner })
  const blocks = (tokens: Token[] = []): Node[] => tokens.flatMap((one): Node[] => {
    const t = one as Tokens.Generic
    switch (t.type) {
      case 'heading': return [{ type: 'heading', attrs: { level: t.depth }, content: inlineOf(t.tokens) }]
      case 'paragraph': case 'text': return [para(t.tokens ? inlineOf(t.tokens) : t.text ? [{ type: 'text', text: t.text }] : [])]
      case 'blockquote': return [{ type: 'blockquote', content: blocks(t.tokens) }]
      case 'code': return [{ type: 'codeBlock', content: [{ type: 'text', text: t.text }] }]
      case 'hr': return [{ type: 'horizontalRule' }]
      case 'list': {
        // A list that mixes checklist lines and plain ones draws as runs of each, as the editor keeps them.
        const out: Node[] = []
        for (const item of (t as Tokens.List).items) {
          const rest = blocks(item.tokens.filter((k) => k.type !== 'checkbox'))
          const node: Node = item.task
            ? { type: 'taskItem', attrs: { checked: !!item.checked, line: taskLines[nth++] ?? -1 }, content: rest }
            : { type: 'listItem', content: rest }
          const kind = item.task ? 'taskList' : t.ordered ? 'orderedList' : 'bulletList'
          const last = out[out.length - 1]
          if (last?.type === kind) last.content!.push(node)
          else out.push({ type: kind, ...(kind === 'orderedList' ? { attrs: { start: Number(t.start) || 1 } } : {}), content: [node] })
        }
        return out
      }
      case 'table': return (t as Tokens.Table).rows.map((row) => para(row.flatMap((cell, at) => [...(at ? [{ type: 'text', text: ' · ' }] : []), ...inlineOf(cell.tokens)])))
      case 'space': return []
      default: return t.text?.trim() ? [para([{ type: 'text', text: t.text.trim() }])] : []
    }
  })
  return { type: 'doc', content: blocks(new Lexer({ gfm: true }).lex(markdown)) }
}

/** Every checklist line in the doc, in reading order. */
const todosOf = (doc: Node, path: number[] = []): Todo[] =>
  (doc.content ?? []).flatMap((child, at) => [
    ...(child.type === 'taskItem' ? [{ done: !!child.attrs?.checked, text: words(child.content?.[0] ?? {}), at: [...path, at] }] : []),
    ...todosOf(child, [...path, at])
  ])

/**
 * The body with one checklist line set done or not. Found by its place, or by its words
 * when the note has moved on around it; null when it is gone.
 */
const withTodo = (body: unknown, todo: Todo, done: boolean): unknown => {
  if (typeof body === 'string') {
    const lines = body.split('\n')
    const doc = fromMarkdown(body)
    const all = todosOf(doc)
    const same = all.find((one) => one.at.join() === todo.at.join() && one.text === todo.text) ?? all.find((one) => one.text === todo.text)
    if (!same) return null
    let node: Node = doc
    for (const at of same.at) node = node.content![at]
    const line = node.attrs!.line as number
    if (!(line >= 0 && line < lines.length)) return null
    lines[line] = lines[line].replace(/\[[ xX]\]/, done ? '[x]' : '[ ]')
    return lines.join('\n')
  }
  const doc = structuredClone(body) as Node
  const all = todosOf(doc)
  const same = all.find((one) => one.at.join() === todo.at.join() && one.text === todo.text) ?? all.find((one) => one.text === todo.text)
  if (!same) return null
  let node: Node = doc
  for (const at of same.at) node = node.content![at]
  node.attrs = { ...node.attrs, checked: done }
  return doc
}

/** Words with their bold, italics, strike and code. */
const inline = (node: Node, key: number): ReactNode => {
  if (node.type === 'hardBreak') return <br key={key} />
  if (node.text === undefined) return <span key={key}>{node.type === 'noteLink' ? `@${node.attrs?.label ?? ''}` : (node.content ?? []).map(inline)}</span>
  return (node.marks ?? []).reduce<ReactNode>((inner, mark) =>
    mark.type === 'bold' ? <strong className="font-semibold">{inner}</strong>
      : mark.type === 'italic' ? <em>{inner}</em>
        : mark.type === 'strike' ? <s>{inner}</s>
          : mark.type === 'code' ? <code className="rounded bg-accent px-1 font-mono text-[0.92em]">{inner}</code>
            : inner, <span key={key}>{node.text}</span>)
}

/**
 * The note drawn small: headings, paragraphs, lists, and its checklist lines as the
 * editor's own checkboxes, which tick here and save. Not the editor itself:
 * a card that sits on the desktop all day should cost next to nothing.
 */
/** Tasks by id, done or not: a checklist line linked to a task (extensions/linked-tasks.ts) shows as its task is. */
const LinkedDone = createContext<Map<string, boolean>>(new Map())

function Body({ node, path, tick }: { node: Node; path: number[]; tick: (at: number[], done: boolean) => void }): ReactNode {
  const linked = useContext(LinkedDone)
  const kids = (node.content ?? []).map((child, at) => <Body key={at} node={child} path={[...path, at]} tick={tick} />)
  switch (node.type) {
    case 'doc': return kids
    // Divs, not <p>: the editor's own paragraph sizes would reach in under its class.
    case 'paragraph': return node.content?.length ? <div data-line className="my-1">{node.content.map(inline)}</div> : null
    case 'heading': return <div className="mt-2.5 mb-1 font-medium text-foreground first:mt-0">{(node.content ?? []).map(inline)}</div>
    // Spacing inline: under a checklist line these sit inside the editor's class, whose list margins would otherwise win.
    case 'bulletList': return <ul style={LIST} className="list-disc marker:text-muted-foreground">{kids}</ul>
    case 'orderedList': return <ol style={LIST} start={Number(node.attrs?.start) || 1} className="list-decimal marker:text-muted-foreground">{kids}</ol>
    // A plain item again, under a checklist line: the checklist's own rules make every item below it a flex row with no marker.
    case 'listItem': return <li style={{ display: 'list-item', listStyleType: 'inherit' }} className="[&>[data-line]]:my-0">{kids}</li>
    case 'blockquote': return <blockquote className="my-1 border-l-2 pl-2">{kids}</blockquote>
    case 'codeBlock': return <pre className="my-1 overflow-x-auto rounded bg-accent px-2 py-1 font-mono text-xs">{words(node)}</pre>
    case 'horizontalRule': return <hr className="my-2" />
    // Clicked, it opens in Quick Look (see the scroller's click).
    case 'image': return typeof node.attrs?.src === 'string' ? <img src={node.attrs.src} alt={String(node.attrs.alt ?? '')} draggable={false} /> : null
    // The class the editor's checkbox styles hang from; nothing else of the editor comes with it.
    case 'taskList': return <div className="tiptap ProseMirror my-1"><ul data-type="taskList">{kids}</ul></div>
    case 'taskItem': {
      const done = shownDone(node.attrs, linked)
      return (
        <Tip label={node.attrs?.taskId ? `Also a task in ${APP_NAME}: ticking it here ticks the task` : ''}>
        <li data-type="taskItem" data-checked={done}>
          {/* Lined up with the first line of the words, at this smaller size. */}
          <label style={{ paddingTop: '0.2em', paddingRight: '0.45em' }}>
            <input type="checkbox" checked={done} onChange={(event) => tick(path, event.target.checked)} aria-label={words(node.content?.[0] ?? {}) || 'Checklist item'} />
          </label>
          {/* Done stays in place, struck through and dimmed: the strike draws in rather than snapping. */}
          <div className={`[&>[data-line]]:my-0 [&>[data-line]]:line-through [&>[data-line]]:transition-[color,text-decoration-color] [&>[data-line]]:duration-300 ${done ? '[&>[data-line]]:decoration-current [&>[data-line]]:text-muted-foreground' : '[&>[data-line]]:decoration-transparent'}`}>{kids}</div>
        </li>
        </Tip>
      )
    }
    default: return node.text !== undefined ? inline(node, 0) : kids
  }
}

/** Where a double-click landed in the drawing: the words of its line, and how far into them. */
const spot = (left: number, top: number): { left: number; top: number; line: string; offset: number } => {
  const range = document.caretRangeFromPoint(left, top)
  const line = range?.startContainer.parentElement?.closest('[data-line], li > div, div') as HTMLElement | null
  if (!range || !line) return { left, top, line: '', offset: 0 }
  const before = document.createRange()
  before.setStart(line, 0)
  before.setEnd(range.startContainer, range.startOffset)
  return { left, top, line: line.textContent ?? '', offset: before.toString().length }
}

/** The line a text node sits in: a drawn line or heading, or the editor's paragraph or heading. */
const blockOf = (text: globalThis.Node): Element | null => text.parentElement?.closest('p, h1, h2, h3, h4, h5, h6, div') ?? null
/** Every line with words in the card, in reading order, as [line, its first text]. */
const linesIn = (box: HTMLElement): Element[] => {
  const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT)
  const found: Element[] = []
  while (walk.nextNode()) {
    const line = blockOf(walk.currentNode)
    if (line && walk.currentNode.textContent?.trim() && line.getClientRects().length && found.at(-1) !== line) found.push(line)
  }
  return found
}
/** The first line whose bottom is in sight, with how far below the card's top it starts. */
const firstInSight = (box: HTMLElement | null): { text: string; top: number } | null => {
  if (!box) return null
  const top = box.getBoundingClientRect().top
  const line = linesIn(box).find((one) => one.getBoundingClientRect().bottom > top + 1)
  return line ? { text: line.textContent ?? '', top: line.getBoundingClientRect().top - top } : null
}
const lineOf = (box: HTMLElement, text: string): Element | undefined => linesIn(box).find((one) => one.textContent === text)

/** Paper with nothing showing through: plain paper's, and a tucked tab's, which has no glass behind it even on glass. */
const SOLID_PAPER: CSSProperties = { backgroundImage: 'linear-gradient(rgb(255 255 255 / 0.05), transparent 40%), linear-gradient(var(--mf-paper-tint), var(--mf-paper-tint)), linear-gradient(var(--mf-paper), var(--mf-paper)), linear-gradient(var(--background), var(--background))', backgroundColor: 'Canvas' }
/**
 * Real glass: the Mac's blur of the desktop shows through a wash of the theme's paper, Raycast's way, the desktop's
 * colour coming through darkened (--mf-glass-wash, main.css: lighter on a dark page, more on a light one, and the
 * whole paper when there is no glass under it, as with Reduce Transparency).
 */
export const PAPER: CSSProperties = GLASS
  ? { backgroundImage: 'linear-gradient(rgb(255 255 255 / 0.05), transparent 40%), linear-gradient(var(--mf-paper-tint), var(--mf-paper-tint)), linear-gradient(color-mix(in oklab, var(--mf-paper) var(--mf-glass-wash), transparent), color-mix(in oklab, var(--mf-paper) var(--mf-glass-wash), transparent))' }
  : SOLID_PAPER
/**
 * The card itself: on glass, straight with its words lifting on hover; as paper, leaning, and straightening as it lifts.
 * One lift for both, 240ms on one curve, the same as a glass window's own rise (LIFT_MS in main/sticky-place.ts).
 * Picked up by your hand (data-held), it lifts further: paper straightens with a deeper shadow, glass's words rise a little more.
 */
export const CARD = GLASS ? 'mf-card group relative flex h-full flex-col rounded-[10px] text-control text-foreground [&>*]:transition-transform [&>*]:duration-240 [&>*]:ease-(--mf-ease) hover:[&>*]:-translate-y-0.5 data-held:[&>*]:-translate-y-1! motion-reduce:[&>*]:transition-none' : 'mf-card group relative flex h-full rotate-(--tilt) flex-col rounded-lg border border-(--mf-float-ring) text-control text-foreground shadow-[0_1px_2px_color-mix(in_oklab,var(--mf-shadow-ink)_14%,transparent),0_4px_10px_-2px_color-mix(in_oklab,var(--mf-shadow-ink)_16%,transparent)] transition-[rotate,scale,box-shadow] duration-240 ease-(--mf-ease) hover:scale-102 hover:rotate-0 hover:shadow-[0_2px_4px_color-mix(in_oklab,var(--mf-shadow-ink)_12%,transparent),0_10px_18px_-4px_color-mix(in_oklab,var(--mf-shadow-ink)_24%,transparent)] data-held:scale-103! data-held:rotate-0! data-held:shadow-[0_4px_8px_color-mix(in_oklab,var(--mf-shadow-ink)_14%,transparent),0_18px_30px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_30%,transparent)]! motion-reduce:transition-none'

/** How long a list stays all ticked before it is celebrated, so an untick straight after takes it back unseen. */
export const GRACE = 2500

/** A sticky's small controls: the theme's ink washed over its own paper on hover, never a grey patch of another material. */
export const STICKY_BUTTON = 'flex h-6 min-w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground'

/** Motion off in Settings, or Reduce motion on: things change at once. */

/**
 * The paper colours a sticky can have (its right-click menu; STICKY_TINTS in
 * main): the theme's own colour, made into a pastel and laid over its paper on
 * a light theme, washed thinly into it on a dark one (sticky-note.scss), so
 * each reads as tinted paper, never a printed swatch. Plain is the paper alone.
 */
export const TINT_HUE: Record<string, string> = {
  // The theme's yellow is an ochre, which pales to beige: brightened toward butter first.
  butter: 'color-mix(in oklab, var(--tt-color-text-yellow) 40%, var(--mf-sticky-butter))',
  rose: 'var(--tt-color-text-pink)',
  sage: 'var(--tt-color-text-green)',
  sky: 'var(--tt-color-text-blue)'
}
/** The colour laid over the paper, on the page's root, where the frost reads it too. */
const paintTint = (tint: string | null): void => {
  const root = document.documentElement
  const hue = tint ? TINT_HUE[tint] : undefined
  root.toggleAttribute('data-tint', !!hue)
  if (hue) root.style.setProperty('--mf-tint-hue', hue)
}

/**
 * A sticky's page moving with its window (main): coming in, paper's lean
 * swings a degree past and settles; taken down, the card lifts and turns as it
 * peels; picked up by your hand it lifts (data-held, see CARD), and let go it
 * settles with a soft paper tap; given a colour, the paper changes over 360ms
 * with a paper sound. Nothing moves with Motion off; the sounds still play.
 */
export function useStickyMotion(card: RefObject<HTMLElement | null>, tilt: number): void {
  useEffect(() => {
    // Registered as a colour so a change of tint can glide rather than switch.
    try {
      CSS.registerProperty({ name: '--mf-paper-tint', syntax: '<color>', inherits: true, initialValue: 'transparent' })
    } catch {
      // Already registered.
    }
    paintTint(new URLSearchParams(location.search).get('tint'))
    // As kept now, in case it changed since the window was made (a reload).
    void window.api.stickyTint().then(paintTint)
    document.documentElement.style.transition = still() ? '' : '--mf-paper-tint 360ms var(--mf-ease)'
    return window.api.onStickyMotion((what, value) => {
      const el = card.current
      if (what === 'tint') return (paper('tap'), paintTint(String(value)))
      if (!el) return
      const lean = GLASS ? 0 : Math.sign(tilt) || 1
      if (what === 'held') {
        el.toggleAttribute('data-held', Boolean(value))
        if (value) return
        paper('tap')
        if (!still()) el.animate([{ transform: 'scale(0.985)' }, { transform: 'none' }], { duration: 120, easing: EASING, composite: 'add' })
        return
      }
      if (still()) return
      if (what === 'arrive' && lean)
        el.animate([{ transform: `rotate(${-lean * 1.5}deg)` }, { transform: `rotate(${lean}deg)`, offset: 0.55 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.42, 0, 0.58, 1)', composite: 'add' })
      if (what === 'peel')
        // Out on the strong ease-in-out, as the window under it lifts (peelSticky in main).
        el.animate([{ transform: 'none' }, { transform: `translateY(-10px) rotate(${lean * 3}deg)` }], { duration: 160, easing: EASING, fill: 'forwards', composite: 'add' })
    })
  }, [card, tilt])
}

/**
 * A sticky's top line: its title, and at the right its count at rest. Pointed
 * at, its controls slide in over the count rather
 * than beside it, so the title keeps its room and is the last thing cut
 * short. `slot` sizes the count's place where it gives way first (All done to ✓).
 */
export function StickyHead({ title, count, controls, open = false, slot = '', titleClass = '', pad = 'px-3 pt-2' }: { title: ReactNode; count?: ReactNode; controls: ReactNode; open?: boolean; slot?: string; titleClass?: string; /** Its room inside the card: a goal's card keeps its own padding. */ pad?: string }): React.JSX.Element {
  return (
    // A control reached by Tab shows them too: focus inside this line, never a
    // :has() rule, which made every page in every window restyle whole on each change.
    // Everything on the title's first line: a title over two lines keeps its buttons and count at its top, never
    // centred beside it (25 Nov). Each part is one button tall (24 points), the title's first line centred in that.
    // On glass the tape lies on the card's head (tape.tsx): the head starts under it, so a long title never runs
    // beneath the tape and its "Sandbox" ("Bronze leaves f[Sandbox]r the cover", 13 Dec frames).
    <div className={`group/head flex items-start gap-1 ${pad} ${GLASS ? 'mt-3' : ''}`}>
      <p className={`min-w-0 grow truncate py-0.5 font-medium ${titleClass}`}>{title}</p>
      {/* The practice copy's stamp steps aside while the controls are out, so the title is never cut to "To…". */}
      <span className={`flex min-h-6 shrink-0 items-center group-hover:hidden group-focus-within/head:hidden ${open ? 'hidden' : ''}`}><SandboxStamp inline /></span>
      <span className={`grid min-h-6 min-w-4 grid-cols-[100%] items-center justify-items-end [grid-template-areas:'slot'] ${open ? 'shrink-0' : `shrink-[1000] group-hover:shrink-0 group-hover:basis-auto group-focus-within/head:shrink-0 group-focus-within/head:basis-auto ${slot}`}`} style={STILL}>
        {count && <span className={`flex min-w-0 justify-end justify-self-stretch pl-1 transition-opacity duration-200 ease-in-out [grid-area:slot] group-hover:opacity-0 group-focus-within/head:opacity-0 ${open ? 'opacity-0' : ''}`}>{count}</span>}
        <span className={`grid [grid-area:slot] group-hover:grid-cols-[1fr] group-focus-within/head:grid-cols-[1fr] motion-reduce:transition-none ${open ? 'grid-cols-[1fr]' : 'grid-cols-[0fr]'}`}>
          {/* Its clip reaches 8 points past the buttons up and right (taken back by the margins), so the last
              button's target can run into the card's corner (CardControls). */}
          <span className={`-mt-2 -mr-2 flex min-w-0 items-center justify-end overflow-hidden pt-2 pr-2 transition-[opacity,translate] duration-150 ease-(--mf-ease) group-hover:translate-x-0 group-hover:opacity-100 group-focus-within/head:translate-x-0 group-focus-within/head:opacity-100 motion-reduce:transition-none ${open ? 'translate-x-0 opacity-100' : 'translate-x-2 opacity-0'}`}>{controls}</span>
        </span>
      </span>
    </div>
  )
}

/**
 * Every card's controls on its head, one set for a note, Today and a goal: ↗ opens it where it lives, and − takes it
 * off the desktop at once, said where it is seen with “Put it back” (main's takeDownSticky), as ⌘W and its menu's
 * “Take it down” do. Folding into its pill is ⌃⌥⌘H's and the menu bar's, never this button's (25 Nov: "like stickies,
 * they will be closing it. in what world does that icon mean fold?").
 */
export function CardControls({ openLabel, onOpen, onDown }: { openLabel: string; onOpen: (event: React.MouseEvent) => void; onDown: () => void }): React.JSX.Element {
  return (
    <>
      <button type="button" aria-label={openLabel} onClick={(event) => (chime('open'), onOpen(event))} className={STICKY_BUTTON}>
        <AliveIcon icon={ExternalLinkIcon} size={14} />
      </button>
      {/* Its target runs 8 points further up and right, into the card's corner, where a pointer heading for it lands. */}
      <button type="button" aria-label="Take it off the desktop" data-sticky-close onClick={() => (chime('unstick'), onDown())}
        className={`${STICKY_BUTTON} relative after:absolute after:-top-2 after:-right-2 after:bottom-0 after:left-0`}>
        <Minus className="size-3.5" strokeWidth={2.25} />
      </button>
    </>
  )
}

/** Each paper colour's swatch on a note's foot: the paper itself for plain, the pastel laid over it for the rest. */
const FOOT_TINTS: [string, string, string][] = [['plain', 'Plain', 'var(--mf-paper)'], ...Object.entries(TINT_HUE).map(([tint, hue]): [string, string, string] => [tint, tint[0].toUpperCase() + tint.slice(1), `color-mix(in oklab, ${hue} 55%, var(--mf-paper))`])]

/**
 * A note's foot, as the reference's stickies have it (work-waiting 81): its paper colours on the left, the chosen one
 * ringed, and on the right “Delete” (into the Bin) and “Archive” (out of sight), each said on the card with
 * “Bring it back”. Shown while the pointer is on the card, fading in as the grip does, so a note at rest is its words
 * alone. The right-click menu keeps all three.
 */
function StickyFoot({ onComplete, onBin }: { onComplete: () => void; onBin: () => void }): React.JSX.Element {
  const [tint, setTint] = useState('plain')
  useEffect(() => {
    void window.api.stickyTint().then((now) => setTint(now ?? 'plain'))
    return window.api.onStickyMotion((what, value) => void (what === 'tint' && setTint(String(value))))
  }, [])
  const word = 'cursor-pointer rounded-md px-1.5 py-0.5 text-xs font-medium transition-colors hover:bg-foreground/8'
  return (
    <div data-sticky-foot className="absolute inset-x-0 bottom-0 z-[5] flex items-center gap-1 pr-5 pl-3 pb-2 opacity-0 transition-opacity duration-200 ease-in-out group-hover:opacity-100 focus-within:opacity-100 motion-reduce:transition-none" style={STILL}>
      <div role="radiogroup" aria-label="Paper colour" className="flex items-center gap-1">
        {FOOT_TINTS.map(([id, label, color]) => (
          <Tip key={id} label={label}>
            <button type="button" role="radio" aria-checked={tint === id} aria-label={label} data-sticky-swatch={id}
              onClick={() => tint !== id && window.api.setStickyTint(id)}
              className={`size-3.5 cursor-pointer rounded-full border border-foreground/25 transition-[box-shadow,scale] duration-150 active:scale-90 ${tint === id ? 'ring-2 ring-foreground/45 ring-offset-1 ring-offset-transparent' : 'hover:scale-110'}`}
              style={{ background: color }} />
          </Tip>
        ))}
      </div>
      <span className="flex-1" />
      <button type="button" data-sticky-bin onClick={onBin} className={`${word} text-(--tt-color-text-red)`}>Delete</button>
      <button type="button" data-sticky-complete onClick={onComplete} className={`${word} text-foreground`}>Archive</button>
    </div>
  )
}

/**
 * Its corner grip: the window is not resizable by the system (see stick in
 * main), so the size is sent, once a frame at most; past its limits the
 * window gives a little and springs back when let go (main's sticky:resize).
 */
export function Grip(): React.JSX.Element {
  return (
    <span aria-hidden style={STILL} onPointerDown={(event) => {
      const from = { x: event.clientX, y: event.clientY, width: window.innerWidth, height: window.innerHeight }
      const grip = event.currentTarget
      grip.setPointerCapture(event.pointerId)
      let frame = 0
      let want = { width: from.width, height: from.height }
      grip.onpointermove = (move) => {
        want = { width: from.width + move.screenX - (event.screenX), height: from.height + move.screenY - event.screenY }
        frame ||= requestAnimationFrame(() => ((frame = 0), window.api.resizeSticky(want.width, want.height)))
      }
      grip.onpointerup = grip.onpointercancel = () => {
        cancelAnimationFrame(frame)
        grip.onpointermove = grip.onpointerup = grip.onpointercancel = null
        window.api.resizeSticky(want.width, want.height, true)
      }
    }}
      className="absolute right-0.5 bottom-0.5 flex size-4 cursor-nwse-resize items-end justify-end p-0.5 text-muted-foreground/60 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
      <svg viewBox="0 0 8 8" className="size-2"><path d="M7 1 1 7M7 4 4 7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" fill="none" /></svg>
    </span>
  )
}

/** Stick a note on the desktop, or take it down, with its own sound; undoable. */
export const stickOnDesktop = (type: string, id: string, on = true): void => {
  chime(on ? 'stick' : 'unstick')
  window.api.stick(type, id, on)
  toast(on ? 'Stuck on the desktop' : 'Taken off the desktop', () => window.api.stick(type, id, !on))
}

/**
 * One note stuck on the desktop: a small card in a window of its own, over
 * everything, in the theme's colours. The card drags anywhere; its words
 * follow every edit, since it reads the note live.
 */
export function StickyNote({ type, id }: { type: string; id: string }): React.JSX.Element | null {
  // Vim keys while editing, when they are on everywhere else.
  const [vimOn, setVimOn] = useState(currentVim)
  useEffect(() => onVimChange(setVimOn), [])
  // Sounds, Motion and tag colours obey Settings here as in any window.
  useAppearance()
  const note = useLive(
    () => (type === 'capture'
      ? window.api.captures.get(id).then((found) => found && { title: found.title || '', body: found.body, private: !!found.private, tier: 'capture', kind: found.kind, who: found.kind === 'quote' ? found.attribution : null, where: found.medium, year: fieldOf(found.fields, 'year'), binned: found.status === 'discarded', done: !!found.archivedAt })
      : haligtree.item(id).then((found) => found && { title: found.title, body: found.body, private: !!found.private, tier: found.tier as string, kind: found.kind, who: found.kind === 'quote' ? found.attribution : null, where: found.medium, year: fieldOf(found.fields, 'year'), binned: !!(found as { binnedAt?: string | null }).binnedAt, done: false })),
    undefined as { title: string; body: unknown; private: boolean; tier: string; kind?: string | null; who: string | null; where?: string | null; year?: string | null; binned: boolean; done?: boolean } | null | undefined,
    [type, id]
  )
  // A see-through window: only the card is drawn.
  useEffect(() => {
    document.documentElement.style.background = 'transparent'
    document.body.style.background = 'transparent'
    // For the styles that keep the editor's picture controls out of a card this small.
    document.body.dataset.sticky = GLASS ? 'glass' : 'paper'
  }, [])
  // Taken down (its −, ⌘W, its menu's line): peeled off at once, and the window in sight offers "Put it back".
  const titleNow = useRef('')
  const takeDown = (): void => window.api.takeDownSticky(titleNow.current)
  // Its right-click menu's own lines: open it as its ↗ does, and take it down as its − does.
  // A note's own end, from its foot or its right-click menu: done with (into the Archive) or into the Bin. The card says
  // which, with “Bring it back”, then peels off the desktop (the `gone` panel below).
  const complete = (): void => (chime('tuck'), void call('notes:archive', 'captures', [id], true))
  const bin = (): void => (chime('away'), void window.api.captures.save(id, { status: 'discarded', bin: true }))
  useStickyDo({
    open: () => (chime('open'), window.api.openSticky(note?.tier ?? type, id, titleNow.current, false)),
    down: () => (chime('unstick'), takeDown()),
    complete,
    bin
  })
  // ⌘W does just what its − does (the window has no close of its own, so macOS would not).
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!event.metaKey || event.key.toLowerCase() !== 'w') return
      event.preventDefault()
      chime('unstick')
      window.api.takeDownSticky(titleNow.current)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  // Its note put in the Bin (or deleted for good) since it was stuck: the card
  // greys over 300ms and says so, with the way back while it can be had; four
  // seconds on, it peels off the desktop. Brought back in time, it stays.
  const gone = note === null ? 'deleted' : note?.binned ? 'bin' : note?.done ? 'done' : null
  // The peel waits while the pointer rests on the card or it is hidden, so “Bring it back” is still there to reach.
  const peel = usePatience(gone === 'bin' || gone === 'done' ? 4000 : 2500, () => window.api.stick(type, id, false), !!gone)
  const card = useRef<HTMLDivElement>(null)
  const tilt = tiltOf(id, Number(new URLSearchParams(location.search).get('nth')) || 0)
  useStickyMotion(card, GLASS ? 0 : tilt)
  // A box ticked here shows at once; the stored note takes over when it comes back.
  // Kept with the words it was ticked on, so any newer read drops it.
  const [ticked, setTicked] = useState<{ on: unknown; body: unknown }>()
  const body = ticked && ticked.on === note?.body ? ticked.body : note?.body
  const doc: Node = typeof body === 'string' ? fromMarkdown(body) : ((body as Node) ?? { type: 'doc' })
  // Double-click or E edits it in place; Esc or clicking away puts it back.
  // The words it opened on, held, so a save elsewhere does not rebuild the editor under the caret.
  const [editing, setEditing] = useState<{ body: unknown; at?: { left: number; top: number; line: string; offset: number } } | null>(null)
  const area = useRef<HTMLDivElement>(null)
  // The picture out in the look window: its place here stands empty till it comes back.
  const out = useRef<HTMLImageElement | null>(null)
  useEffect(() => window.api.onLookOver(() => {
    if (out.current) out.current.style.visibility = ''
    out.current = null
  }), [])
  /** The note's pictures to the look window, each with its place on screen when all of it is in view. */
  const lookFrom = (img: HTMLImageElement): void => {
    const box = area.current
    if (!box || out.current) return
    const all = [...box.querySelectorAll('img')].filter((one) => one.naturalWidth > 0 && !one.dataset.missing && !one.closest("[data-type='emoji'], .tiptap-bookmark-image"))
    const at = all.indexOf(img)
    if (at < 0) return
    const view = box.getBoundingClientRect()
    const pictures = all.map((one) => {
      const r = one.getBoundingClientRect()
      const seen = r.width > 0 && r.top >= view.top - 1 && r.bottom <= view.bottom + 1
      return { src: one.currentSrc || one.src, width: one.naturalWidth, height: one.naturalHeight, caption: captionOf(one),
        rect: seen ? { x: window.screenX + r.left, y: window.screenY + r.top, width: r.width, height: r.height } : undefined }
    })
    out.current = img
    img.style.visibility = 'hidden'
    window.api.look(pictures, at)
  }
  // The first line in sight as editing starts or ends, so the same words stay at the top after the swap.
  const held = useRef<{ text: string; top: number } | null>(null)
  const hold = (): void => void (held.current = firstInSight(area.current))
  // Drawn from the editor's words at once: the store has them only once the save lands.
  const writing = useRef<{ destroyed: boolean; doc: () => unknown } | null>(null)
  // The editor's own view while writing, for a press on the card's room under the last line (lib/press-under.ts).
  const writerView = useRef<EditorView | null>(null)
  const leave = (): void => {
    hold()
    if (writing.current && !writing.current.destroyed && note) setTicked({ on: note.body, body: writing.current.doc() })
    setEditing(null)
  }
  useLayoutEffect(() => {
    const box = area.current
    const was = held.current
    held.current = null
    const now = was && box && lineOf(box, was.text)
    if (now) box.scrollTop += now.getBoundingClientRect().top - box.getBoundingClientRect().top - was.top
  }, [editing])
  // While editing, the first line stays hidden as long as it only repeats the title and the caret is elsewhere.
  const [hideFirst, setHideFirst] = useState(false)
  const titled = useRef('')
  // Its pill in the desk's stack: the name its card is headed by (its title, or its first line), its paper as the dot.
  const firstLine = doc.content?.[0] ? glance(doc.content[0]).trim() : ''
  usePillWords(note === undefined ? null : { words: itemName(type, note?.title || cut(firstLine, 80) || 'New note').text || 'New note' })
  const typed = useSameWords(type === 'capture' ? 'captures' : 'nuggets', editing ? id : undefined, editing?.body, (at, words, wordsBase, markdown) =>
    type === 'capture' ? window.api.captures.save(at, { words, wordsBase, markdown }) : haligtree.saveItem(at, { words, wordsBase }))
  // A double-click says where: the caret goes there. E starts at the end.
  const edit = (at?: { left: number; top: number; line: string; offset: number }): void => {
    if (!note || editing) return
    setHideFirst(twice)
    hold()
    setEditing({ body: note.body, at })
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (editing && event.key === 'Escape') {
        // A menu hanging from the words (a misspelt word's fixes) is on top: the first Escape is its own, and
        // closes it; the writing stays open.
        if (menuShowing()) return
        // With Vim keys, the first Escape is Vim's (back to normal mode); one
        // more from normal mode leaves editing, as Escape does without Vim.
        const mode = document.querySelector('.tiptap.ProseMirror[data-vim-mode]')?.getAttribute('data-vim-mode')
        if (mode && mode !== 'normal') return
        return (event.preventDefault(), leave())
      }
      if (!editing && event.key.toLowerCase() === 'e' && !(event.target as Element | null)?.closest?.('textarea, input:not([type=checkbox]), [contenteditable="true"]'))
        return (event.preventDefault(), edit())
    }
    // A press on such a menu, or on the spelling pill, is a press in the writing (both are drawn at the foot of the
    // page, outside the card): leaving then took the editor away before the press reached it, and the fix was
    // never made.
    const onDown = (event: PointerEvent): void => {
      const target = event.target as Element | null
      if (editing && !area.current?.contains(target) && !ofTheWriting(target)) leave()
    }
    const away = (): void => void (editing && leave())
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('blur', away)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('blur', away)
    }
  })
  const todos = todosOf(doc)
  // Linked checklist lines as their tasks are, ticked anywhere.
  const tasks = useLive(haligtree.tasks, [] as Awaited<ReturnType<typeof haligtree.tasks>>)
  const linkedDone = doneById(tasks)
  const left = todos.filter((todo) => !todo.done).length
  // A list of two or more going from not all ticked to all ticked, here or in
  // the note elsewhere, is celebrated once it has stayed so a moment. One all
  // ticked when the sticky opens is not; main says whether one may show now.
  const allDone = todos.length >= 2 && !left
  const wasDone = useRef<boolean | undefined>(undefined)
  const [cheer, setCheer] = useState<Moment | null>(null)
  const loaded = note !== undefined
  useEffect(() => {
    if (!loaded) return
    const before = wasDone.current
    wasDone.current = allDone
    if (before !== false || !allDone) return
    const timer = setTimeout(() => void haligtree.stickyDone(id).then((moment) => moment && setCheer(moment)), GRACE)
    return () => clearTimeout(timer)
  }, [allDone, loaded, id])
  // A single checklist line ticked here or elsewhere gets a small "Done" of its own: its
  // sound, and the word in green with a glint, not the whole celebration.
  // One already ticked when the sticky opens is not news.
  const oneDone = todos.length === 1 && !left
  const wasOne = useRef<boolean | undefined>(undefined)
  const [glint, setGlint] = useState(0)
  useEffect(() => {
    if (!loaded) return
    const before = wasOne.current
    wasOne.current = oneDone
    if (before === false && oneDone) (chime('done'), setGlint(Date.now()))
  }, [oneDone, loaded])
  if (note === undefined) return null
  // The note's own title, or else its first line alone: never the whole note run together.
  const first = doc.content?.[0]
  const opening = first ? glance(first).trim() : ''
  const title = note?.title || cut(opening, 80) || 'New note'
  // The title is not said twice: a first line that is the title is left out below it.
  const twice = !!opening && opening === title
  titled.current = title
  // A task's or an Inbox note's #tags as tags after its words, never in its name, as on every list.
  const named = itemName(type, title)
  const Sign = signOf(type, note?.kind)
  titleNow.current = named.text || title
  // Its window's name, as the menus list it.
  document.title = titleNow.current || 'A sticky note'
  // Nothing written yet below its title: where to start.
  const empty = !(doc.content ?? []).some((child, at) => (at || !twice) && (child.type !== 'paragraph' || !!child.content?.length))

  // Saved as the main window saves: only over the words it was drawn from.
  // Changed elsewhere first, the tick is made again on what is there now.
  const tick = (at: number[], done: boolean): void => {
    const todo = todos.find((one) => one.at.join() === at.join())
    if (!todo) return
    // Heard every time; a lone checklist line's "Done" plays its own sound (above), so not twice.
    if (!(done && todos.length === 1)) chime(done ? 'done' : 'off')
    // A line that is a task too: the task ticks with it.
    const task = taskAt(doc, at)
    if (task) {
      if (done) void haligtree.doneTask(task)
      else void haligtree.task(task).then((one) => one?.status === 'done' && haligtree.undoneTask(task, { dueAt: one.dueAt, doneAt: one.completedAt ?? new Date().toISOString(), notifiedAt: new Date().toISOString(), deadlineAt: one.deadline }))
    }
    const save = (base: unknown, next: unknown): Promise<{ conflict?: boolean; body?: unknown } | undefined> =>
      (type === 'capture'
        ? window.api.captures.save(id, { body: next as never, base, ...(typeof next === 'string' ? { markdown: next } : {}) })
        : haligtree.saveItem(id, { body: next, base })) as Promise<{ conflict?: boolean; body?: unknown } | undefined>
    const next = withTodo(body, todo, done)
    if (next === null) return
    setTicked({ on: note?.body, body: next })
    void save(body, next).then((answer) => {
      if (!answer?.conflict) return
      const again = withTodo(answer.body, todo, done)
      if (again === null) return void setTicked(undefined)
      setTicked({ on: note?.body, body: again })
      void save(answer.body, again)
    })
  }

  const drawn = <LinkedDone.Provider value={linkedDone}>{(doc.content ?? []).map((child, at) => (at || !twice) && <Body key={at} node={child} path={[at]} tick={tick} />)}</LinkedDone.Provider>

  return (
    // Room all round for the lean, the lift and the shadow, so none of it is cut off at the window's edge.
    <div data-clear className={GLASS ? 'h-screen' : 'h-screen p-[1.1765rem]'}>
      <div
        ref={card}
        // Pointed at, a glass note's window rises a little (main sets it down); paper lifts in its own window.
        onPointerEnter={(event) => GLASS && liftCard(event)}
        onPointerMove={GLASS ? liftCard : undefined}
        data-private={note?.private ? '' : undefined}
        // Paper: solid, as the timer pill is (a glass theme's colours would let the desktop show through),
        // the theme's own paper (--mf-paper, sticky-note.scss), warmed a little by its own yellow (or the colour you gave it) and lit from the top. Frosted (the setting), <Frost> lays the blurred desktop under it. Leans its own way; pointed at, it straightens and lifts.
        style={{
          ...DRAG,
          '--tilt': GLASS ? '0deg' : `${tilt}deg`,
          ...PAPER
        } as unknown as CSSProperties}
        className={CARD}
      >
        {/* Frosted: the desktop picture behind it, blurred, under the same paper. */}
        {!GLASS && <Frost tint="--mf-paper-tint" lift />}
        <SandboxStamp />
        {/* The strip of tape that holds it up. While the card grows out of its pill it stays hidden until the clip has cleared it. */}
        <div data-pill-later aria-hidden className="pointer-events-none absolute inset-0 z-20"><Tape inside={GLASS} /></div>
        <Grabber label="Move this sticky" inside={GLASS} />
        <StickyHead title={<span className="flex min-w-0 items-center gap-1.5">{/* What it is, before its words: its sign, and its name when pointed at (a note, a task, a gem). */}<Tip label={stickyKindWord(type, note?.kind)}><Sign className="size-3.5 shrink-0 text-muted-foreground" aria-hidden /></Tip><span className="truncate">{named.tags.length ? named.text : title}</span>{named.tags.length > 0 && <Tags tags={named.tags} go={false} />}</span>} titleClass="private-text"
          // "All done" gives way first when the title needs the room, down to a ✓.
          slot={todos.length > 0 && !left ? 'basis-15' : ''}
          count={todos.length > 0 && (left ? (
            // How far through its checklist lines: green once all are done, settling rather than celebrating.
            <span role="img" className="text-xs text-muted-foreground tabular-nums" aria-label={`${todos.length - left} of ${num(todos.length)} done`}>
              <Rolling text={`${num(todos.length - left)}/${num(todos.length)}`} by="word" />
            </span>
          ) : (
            <span role="img" key={glint} className={`@container flex w-full justify-end text-xs whitespace-nowrap text-(--tt-color-text-green) ${glint ? 'mf-sticky-glint' : ''}`} aria-label={todos.length === 1 ? 'Done' : 'All done'}>
              <span className="hidden @min-[3.25rem]:inline"><Rolling text={todos.length === 1 ? 'Done' : 'All done'} by="word" /></span>
              <span className="@min-[3.25rem]:hidden">✓</span>
            </span>
          ))}
          controls={<CardControls openLabel="Open it" onOpen={(event) => window.api.openSticky(note?.tier ?? type, id, title, event.altKey)} onDown={takeDown} />} />
        {/* A long note scrolls, and fades out at the bottom as the box does, instead of stopping hard at the edge. */}
        <div ref={area} data-hide-first={(editing && hideFirst) || undefined}
          // Scrolled down, the top fades as the bottom does (see sticky-note.scss), so nothing is cut flat.
          onScroll={(event) => event.currentTarget.toggleAttribute('data-scrolled', event.currentTarget.scrollTop > 0)}
          onDoubleClick={(event) => !(event.target as Element).closest('input, img') && edit(spot(event.clientX, event.clientY))}
          // Writing, a press on the card's own room under the last line puts the caret at the end, as in every editor.
          onMouseDown={(event) => void (editing && event.target === event.currentTarget && writerView.current && !writerView.current.isDestroyed && pressUnderLastLine(writerView.current, event.nativeEvent))}
          // A picture opens in Haligtree's Quick Look, over the whole screen, edited or not.
          onClick={(event) => event.target instanceof HTMLImageElement && lookFrom(event.target)}
          // The editor's own double-click and Space would open its viewer inside this small window instead.
          onDoubleClickCapture={(event) => event.target instanceof HTMLImageElement && event.stopPropagation()}
          onKeyDownCapture={(event) => {
            const picked = area.current?.querySelector('img.ProseMirror-selectednode')
            if (event.key !== ' ' || !(picked instanceof HTMLImageElement)) return
            event.preventDefault()
            event.stopPropagation()
            lookFrom(picked)
          }}
          className="sticky-text private-text min-h-0 flex-1 overflow-y-auto px-3 pt-1 pb-6 text-muted-foreground [mask-image:linear-gradient(to_bottom,#000_calc(100%-1.75rem),transparent)]" style={STILL}>
          {editing ? (
            // The note's own editor, small and bare: no handles, toolbar or slash menu, saving as you type.
            <Suspense fallback={drawn}>
              <div className="[&_.tiptap-word-count]:hidden">
                <HaligtreeEditor defaultContent={(editing.body as JSONContent | string | null) ?? ''} host={window.api} placeholder="Write…"
                  kind="box" toolbar={false} slash={false} vim={vimOn} smoothScroll={false} autofocus={editing.at ? false : 'end'}
                  onReady={(editor) => {
                    typed.ready(editor)
                    writerView.current = editor.view
                    writing.current = { get destroyed() { return editor.isDestroyed }, doc: () => editor.getJSON() }
                    // The page keeps a third of the window clear round the caret, more than this card has:
                    // every key scrolled it one way, then the other. Here it moves only as far as keeps the caret in sight, above the fade.
                    editor.registerPlugin(new Plugin({ props: { handleScrollToSelection: (view) => {
                      const box = area.current
                      if (!box) return false
                      const caret = view.coordsAtPos(view.state.selection.head)
                      const { top, bottom } = box.getBoundingClientRect()
                      if (caret.top < top + 8) box.scrollTop -= top + 8 - caret.top
                      else if (caret.bottom > bottom - 32) box.scrollTop += caret.bottom - bottom + 32
                      return true
                    } } }))
                    const hide = (): void => {
                      const { doc, selection } = editor.state
                      setHideFirst(doc.childCount > 1 && doc.firstChild!.textContent.trim() === titled.current && selection.$from.index(0) > 0)
                    }
                    hide()
                    editor.on('transaction', hide)
                    const at = editing.at
                    // Once laid out, the spot clicked on the drawing, in the editor; the end when it lands on nothing.
                    // The drawing hides a first line that repeats the title, so the same words are looked for
                    // before the point is: the line clicked, then that many letters in.
                    if (at) requestAnimationFrame(() => {
                      if (editor.isDestroyed) return
                      let pos: number | undefined
                      editor.state.doc.descendants((node, start) => {
                        if (pos === undefined && node.isTextblock && node.textContent === at.line) pos = start + 1 + Math.min(at.offset, node.content.size)
                        return pos === undefined
                      })
                      editor.chain().focus(pos ?? editor.view.posAtCoords(at)?.pos ?? 'end').run()
                    })
                  }} onChange={typed.save} />
              </div>
            </Suspense>
          ) : <>
            {drawn}
            {/* Nothing written yet: where to start, in the card's own dimmed words. */}
            {empty && !gone && <p className="my-1 text-muted-foreground">Double-click to write here.</p>}
            {/* A quote signed under its words, in a pen's hand. */}
            {note?.who && <p className="mt-1.5"><Signed who={note.who} where={note.where} year={note.year} /></p>}
          </>}
        </div>
        {/* Its note gone to the Bin (or for good): the card greys, says so with the way back, then peels off. */}
        <div aria-live="polite" data-peel {...peel}
          className={`absolute inset-0 z-10 flex flex-col items-start justify-end gap-1.5 rounded-[inherit] px-3 pb-3 transition-opacity duration-300 ease-in-out motion-reduce:transition-none ${gone ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
          // The paper itself, washed grey over its words: the same material, faded, not a panel laid over it.
          style={{ ...STILL, backgroundImage: 'linear-gradient(color-mix(in oklab, color-mix(in oklab, var(--mf-paper) 86%, var(--muted-foreground)) 84%, transparent), color-mix(in oklab, color-mix(in oklab, var(--mf-paper) 86%, var(--muted-foreground)) 84%, transparent))' }}>
          {gone && <>
            <p className="text-control leading-snug font-medium text-foreground">{gone === 'bin' ? 'This note went to the Bin' : gone === 'done' ? 'Put in the Archive' : 'This note was deleted'}</p>
            {(gone === 'bin' || gone === 'done') && (
              <button type="button" onClick={() => (chime('back'), void (gone === 'done' ? call('notes:archive', 'captures', [id], false) : haligtree.restore(note?.tier ?? type, id)))}
                className="rounded-md px-1.5 py-0.5 -ml-1.5 text-control font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:bg-foreground/8 hover:decoration-foreground/60">
                Bring it back
              </button>
            )}
          </>}
        </div>
        {/* A note's foot, shown on hover as its grip is: its paper colours, “Delete” and “Archive”. */}
        {type === 'capture' && !gone && !editing && <StickyFoot onComplete={complete} onBin={bin} />}
        {/* Its size, from the corner: shown on hover. */}
        <Grip />
        {cheer && <StickyCelebration moment={cheer} onDone={() => setCheer(null)} />}
      </div>
    </div>
  )
}
