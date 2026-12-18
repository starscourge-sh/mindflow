import { Node, type Editor } from "@tiptap/core"
import { NodeViewWrapper, ReactNodeViewRenderer, useEditorState, type ReactNodeViewProps } from "@tiptap/react"
import type { Node as PMNode } from "@tiptap/pm/model"
import { Plugin, PluginKey } from "@tiptap/pm/state"
import { Decoration, DecorationSet } from "@tiptap/pm/view"

import { useEffect, useState } from "react"

import { NameInPlace } from "@/components/haligtree/name-in-place"
import { Orb } from "@/components/haligtree/orb"
import { toast } from "@/components/haligtree/ui"
import { chipLabel, citeInto, citeLook, fillChip, looking, loneDoi, useCiteLook, type CiteAttrs } from "@/lib/cite"
import { openSource } from "@/lib/sources"
import { chime } from "@/lib/sound"
import { changedSpan } from "@/lib/text-edit"
import { personKey } from "../../../main/names"
import { num } from "../../../main/dates"
import { entry, entryText, inText, note, STYLES, type CiteMode, type CiteStyle, type Run } from "../../../main/cite-style"

/**
 * A citation in a note: "(Shelley, 1831, p. 82)" as a chip that opens its
 * work's page, keeping a copy of the work's details so it reads offline. The
 * works a note cites gather at its foot under "References" (or "Works Cited",
 * or "Bibliography": the style chosen in Settings › Writing › Citations), one
 * entry each, copyable as text; never part of the saved words, always as the
 * chips say. With footnotes or endnotes chosen, each chip is its note's number
 * and the notes stand first at the foot.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    citation: {
      /** "Cite a source" at the caret: asks for a DOI, an ISBN or a work. */
      citeSource: () => ReturnType
    }
  }
}

const FIELDS = ["work", "authors", "year", "publisher", "doi", "isbn", "url", "what", "page", "pending", "failed"] as const

/** "Edit the page" on a citation's menu: the chip at `pos` opens its page field in place. */
export const editPage = (pos: number): void => void window.dispatchEvent(new CustomEvent("mf:cite-page", { detail: pos }))

/** "82", "p. 82", "pp. 82-84" all as the page alone. */
const pageOf = (typed: string): string => typed.replace(/^(?:p|pp|page|pages)\.?\s*/i, "").replace(/\s*[-–]\s*/g, "–").trim()

function CitationView({ node, editor, getPos }: ReactNodeViewProps): React.JSX.Element {
  const attrs = node.attrs as CiteAttrs
  const waiting = !!attrs.pending && !attrs.work && looking.has(attrs.pending)
  const missing = !!attrs.pending && !attrs.work && !waiting
  const [editing, setEditing] = useState(false)
  const { style, mode } = useCiteLook()
  // Footnotes or endnotes: the chip is its note's number, counted down the note (`numberAt`).
  const number = useEditorState({ editor, selector: ({ editor: one }) => (mode === "in-text" || one.isDestroyed ? 0 : numberAt(one.state.doc, getPos() ?? -1)) }) ?? 0
  const numbered = !!attrs.work && mode !== "in-text" && number > 0
  useEffect(() => {
    const open = (event: Event): void => {
      if ((event as CustomEvent<number>).detail !== getPos()) return
      chime("tap")
      setEditing(true)
    }
    window.addEventListener("mf:cite-page", open)
    return () => window.removeEventListener("mf:cite-page", open)
  }, [getPos])
  /** Enter or a click away keeps the page (one step for ⌘Z); Esc leaves it as it was. The caret comes back after the chip. */
  const done = (typed: string | null): void => {
    setEditing(false)
    const pos = getPos()
    if (editor.isDestroyed || typeof pos !== "number") return
    const page = typed === null ? attrs.page : pageOf(typed)
    const chain = editor.chain().focus().setTextSelection(pos + 1)
    if (page === attrs.page) return void chain.run()
    chain.command(({ tr }) => (tr.setNodeMarkup(pos, undefined, { ...node.attrs, page }), true)).run()
    chime("noted")
  }
  const width = (words: string): string => `${Math.max(3, words.length + 1)}ch`
  return (
    <NodeViewWrapper as="span" className="mf-citation" data-citation={attrs.work || attrs.pending} data-citation-missing={missing ? "" : undefined} data-citation-editing={editing ? "" : undefined}
      data-citation-note={numbered && !editing ? "" : undefined}
      // Carried as the work it opens, as any link in a note is (split-drop.tsx `sourceOf`): to a split, or a row of tabs.
      data-drag-open={attrs.work && !waiting && !editing ? `work:${attrs.work}` : undefined} data-drag-title={attrs.work || undefined}
      title={waiting ? undefined : missing ? "Not found: click to fill it in by hand" : numbered ? inText(attrs, style) : undefined}
      onMouseDown={(event: React.MouseEvent) => event.button === 0 && !editing && event.preventDefault()}
      onClick={() => {
        if (waiting || editing) return
        if (missing) return void fillChip(editor, attrs.pending)
        chime("page")
        openSource("medium", attrs.work)
      }}>
      {waiting ? <Orb label="Looking up…" /> : editing ? (
        // The chip's own words, its page a field where the number stands, as Finder names a file in place.
        <>
          {`${inText({ ...attrs, page: "" }, style).slice(0, -1)}${style === "apa" ? ", p. " : style === "mla" ? " " : ", "}`}
          <NameInPlace initial={attrs.page} label="Page" placeholder="82" onDone={done} data-cite-page=""
            style={{ width: width(attrs.page || "82") }}
            onInput={(event) => (event.currentTarget.style.width = width(event.currentTarget.value))}
            className="rounded-md bg-accent/60 px-1 text-foreground outline-none" />
          {")"}
        </>
      ) : numbered ? String(number) : attrs.work ? inText(attrs, style) : chipLabel(attrs)}
    </NodeViewWrapper>
  )
}

/** Every citation with its work, in the order it stands in the note: its notes, numbered from 1. */
export function citesInOrder(doc: PMNode): CiteAttrs[] {
  const all: CiteAttrs[] = []
  doc.descendants((node) => {
    if (node.type.name === "citation" && node.attrs.work) all.push(node.attrs as CiteAttrs)
    return node.type.name !== "citation"
  })
  return all
}

/** The works cited, once each, in the order the style sorts them (by their entries, so by surname). */
export function worksCited(all: CiteAttrs[], style: CiteStyle = citeLook.style): CiteAttrs[] {
  const seen = new Map<string, CiteAttrs>()
  for (const one of all) if (!seen.has(personKey(one.work))) seen.set(personKey(one.work), one)
  return [...seen.values()].sort((a, b) => entryText(a, style).localeCompare(entryText(b, style)))
}

/** A citation's note number by where it stands: read once a document, for every chip in it. */
const numbers = new WeakMap<PMNode, Map<number, number>>()
function numberAt(doc: PMNode, pos: number): number {
  let known = numbers.get(doc)
  if (!known) {
    const made = new Map<number, number>()
    doc.descendants((node, at) => {
      if (node.type.name === "citation" && node.attrs.work) made.set(at, made.size + 1)
      return node.type.name !== "citation"
    })
    numbers.set(doc, (known = made))
  }
  return known.get(pos) ?? 0
}

/** Whether the stretch a change touched holds a citation, before it or after it. */
function citesTouched(before: PMNode, after: PMNode): boolean {
  const span = changedSpan(before, after)
  if (!span) return false
  let found = false
  const look = (doc: PMNode, from: number, to: number): void => doc.nodesBetween(from, to, (node) => !(found ||= node.type.name === "citation"))
  look(before, span.from, span.oldTo)
  if (!found) look(after, span.from, span.newTo)
  return found
}

type CitedState = { list: CiteAttrs[]; set: DecorationSet }
type Look = { style: CiteStyle; mode: CiteMode }
const worksCitedKey = new PluginKey<CitedState>("worksCited")
/** Editors whose host draws their works cited in the note's foot (`WorksCitedFoot`), not after the last line. */
const citedInFoot = new WeakSet<Editor>()
const NONE: CiteAttrs[] = []

/**
 * A note's works cited, drawn in its foot: the first part on the foot's band, in the one column every part under the
 * words shares (the owner, 26 Nov: the box stood wider and further left than the lists under it, and the foot did not
 * read as apart from the words). The same box as in any other editor (`drawCited`), its list read by the editor's own
 * plugin, so a long note is never read again for it.
 */
export function WorksCitedFoot({ editor }: { editor: Editor | null }): React.JSX.Element | null {
  const list = useEditorState({ editor, selector: ({ editor: one }) => (one && !one.isDestroyed ? worksCitedKey.getState(one.state)?.list ?? NONE : NONE) }) ?? NONE
  const [holder, setHolder] = useState<HTMLDivElement | null>(null)
  const { style, mode } = useCiteLook()
  // Taken out of the words while the foot holds it; given back if the foot goes (a transaction redraws the decorations).
  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    citedInFoot.add(editor)
    editor.view.dispatch(editor.state.tr.setMeta("addToHistory", false))
    return () => {
      citedInFoot.delete(editor)
      if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta("addToHistory", false))
    }
  }, [editor])
  useEffect(() => void holder?.replaceChildren(...(list.length ? [drawCited(list, { style, mode })] : [])), [holder, list, style, mode])
  if (!list.length) return null
  return <div ref={setHolder} data-chrome data-works-cited-foot className="page-narrow mx-auto mt-10 w-full px-[4.5rem]" />
}

/** Runs of words as nodes, the titles in italics. */
const spans = (runs: Run[]): globalThis.Node[] => runs.map((run) => {
  if (!run.italic) return document.createTextNode(run.text)
  const em = document.createElement("em")
  em.textContent = run.text
  return em
})

const heading = (words: string, copy?: HTMLElement): HTMLElement => {
  const head = document.createElement("div")
  head.className = "mf-works-cited-head"
  const title = document.createElement("h3")
  title.textContent = words
  head.append(title, ...(copy ? [copy] : []))
  return head
}

/**
 * The works cited at a note's foot, written in the chosen style under its own name ("References" in APA); with
 * footnotes or endnotes, the numbered notes first, one for each citation. A fresh element each time it is placed.
 */
function drawCited(all: CiteAttrs[], look: Look = citeLook): HTMLElement {
  const { style, mode } = look
  const named = STYLES.find((one) => one.id === style) ?? STYLES[0]
  const list = worksCited(all, style)
  const box = document.createElement("section")
  box.className = "mf-works-cited"
  box.contentEditable = "false"
  box.dataset.worksCited = style
  const copy = document.createElement("button")
  copy.type = "button"
  copy.className = "mf-works-cited-copy"
  copy.dataset.worksCitedCopy = ""
  copy.textContent = "Copy"
  copy.addEventListener("mousedown", (event) => event.preventDefault())
  copy.addEventListener("click", () => {
    const notes = mode === "in-text" ? [] : [mode === "footnote" ? "Footnotes" : "Endnotes", ...all.map((one, at) => `${at + 1}. ${note(one, style).map((run) => run.text).join("")}`), "", named.list]
    void navigator.clipboard.writeText([...notes, ...list.map((one) => entryText(one, style))].join("\n")).then(() => {
      chime("copy")
      toast(list.length === 1 ? "Copied the work cited" : `Copied ${num(list.length)} works cited`, undefined, "info")
    })
  })
  if (mode !== "in-text") {
    // The notes the numbers in the words point at, in their order: the same work cited twice is two notes.
    const notes = document.createElement("ol")
    notes.className = "mf-works-cited-notes"
    notes.dataset.citeNotes = mode
    for (const one of all) {
      const row = document.createElement("li")
      row.append(...spans(note(one, style)))
      notes.append(row)
    }
    box.append(heading(`${mode === "footnote" ? "Footnotes" : "Endnotes"} · ${named.label}`, copy), notes)
  }
  const head = heading(`${named.list} · ${mode === "in-text" ? `${named.label}, ` : ""}made from your citations`, mode === "in-text" ? copy : undefined)
  if (mode !== "in-text") head.dataset.second = ""
  const items = document.createElement("div")
  for (const one of list) {
    const row = document.createElement("p")
    row.dataset.workCited = ""
    const runs = entry(one, style)
    const link = one.doi ? `https://doi.org/${one.doi}` : ""
    const last = runs.at(-1)
    const at = link && last ? last.text.indexOf(link) : -1
    const words = document.createElement("button")
    words.type = "button"
    words.className = "mf-works-cited-work"
    // The words open the work's page; its DOI stays a link of its own after them.
    words.append(...spans(at >= 0 ? [...runs.slice(0, -1), { ...last!, text: last!.text.slice(0, at).trimEnd() }] : runs))
    words.addEventListener("click", () => (chime("page"), openSource("medium", one.work)))
    // Carried as the work it opens, as the citation in the note is.
    words.dataset.dragOpen = `work:${one.work}`
    words.dataset.dragTitle = one.work
    row.append(words)
    if (at >= 0) {
      const anchor = document.createElement("a")
      anchor.href = link
      anchor.target = "_blank"
      anchor.rel = "noreferrer"
      anchor.textContent = link
      row.append(" ", anchor, last!.text.slice(at + link.length))
    }
    items.append(row)
  }
  box.append(head, items)
  return box
}

export const Citation = Node.create({
  name: "citation",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return Object.fromEntries(FIELDS.map((key) => [key, { default: "", parseHTML: (el: HTMLElement) => el.getAttribute(`data-${key}`) ?? "", renderHTML: (attrs: Record<string, string>) => (attrs[key] ? { [`data-${key}`]: attrs[key] } : {}) }]))
  },

  parseHTML() {
    return [{ tag: "span[data-cite]" }]
  },

  renderHTML({ node, HTMLAttributes }) {
    return ["span", { ...HTMLAttributes, "data-cite": "" }, chipLabel(node.attrs as CiteAttrs)]
  },

  renderText: ({ node }) => chipLabel(node.attrs as CiteAttrs),

  renderMarkdown: (node) => chipLabel((node.attrs ?? {}) as CiteAttrs),

  addNodeView() {
    return ReactNodeViewRenderer(CitationView, { as: "span", className: "mf-citation-holder" })
  },

  addCommands() {
    return {
      citeSource:
        () =>
        ({ editor }) => {
          void citeInto(editor as Editor)
          return true
        },
    }
  },

  addProseMirrorPlugins() {
    const editor = this.editor
    const key = worksCitedKey
    const place = (doc: PMNode): CitedState => {
      const list = citesInOrder(doc)
      if (!list.length) return { list: NONE, set: DecorationSet.empty }
      const sign = `${citeLook.style}:${citeLook.mode}:${list.map((one) => `${one.work}|${one.page}|${one.authors}|${one.year}`).join("\n")}`
      return { list, set: DecorationSet.create(doc, [Decoration.widget(doc.content.size, () => drawCited(list), { side: 1, key: `works-cited:${sign}`, ignoreSelection: true, stopEvent: () => true })]) }
    }
    return [
      new Plugin<CitedState>({
        key,
        // Read again only when a change touched a citation, before or after it (lib/text-edit.ts `changedSpan`); else
        // the list only moves. Read on every change, a long note pasted a stretch at a time read the whole note each time.
        state: { init: (_, state) => place(state.doc), apply: (tr, was) => (!tr.docChanged ? was : citesTouched(tr.before, tr.doc) ? place(tr.doc) : { list: was.list, set: was.set.map(tr.mapping, tr.doc) }) },
        props: {
          // A note draws its works cited in its foot instead (`WorksCitedFoot`), first on the foot's band: the same
          // list, read once here.
          decorations: (state) => (citedInFoot.has(editor) ? null : key.getState(state)?.set),
          // A DOI pasted alone on a line goes in as its words (a doi.org link, not a link card), and "Make it a citation?" is offered.
          handlePaste: (view, event) => {
            const text = event.clipboardData?.getData("text/plain") ?? ""
            const doi = loneDoi(text)
            const { $from, empty } = view.state.selection
            if (!doi || !empty || $from.parent.textContent.trim() || $from.parent.type.spec.code) return false
            const from = $from.pos
            const words = text.trim()
            toast("That is a DOI. Make it a citation?", undefined, "info", {
              label: "Make it a citation",
              key: "C",
              run: () => {
                const to = from + words.length
                if (editor.isDestroyed || editor.state.doc.textBetween(from, Math.min(to, editor.state.doc.content.size)) !== words) return
                void citeInto(editor, doi, { from, to })
              },
            })
            view.dispatch(view.state.tr.insertText(words))
            return true
          },
        },
      }),
    ]
  },
})
