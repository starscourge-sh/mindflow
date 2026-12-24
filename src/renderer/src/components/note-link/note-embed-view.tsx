import { createContext, useContext, useEffect, useRef, useState } from "react"
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react"
import type { Editor, JSONContent } from "@tiptap/core"

import { HaligtreeEditor, TAGS } from "@/components/haligtree"
import { findCaptures, findHeadings, follow } from "@/lib/capture-links"
import { useSameWords } from "@/lib/same-words"
import { haligtree } from "@/lib/haligtree"
import { chime } from "@/lib/sound"
import { bringFromVault, chooseNote, noteNamed } from "@/extensions/note-link"
import { ArrowUpRight, Link, Repeat, Trash2, Unlink } from "@/components/ui/icons"
import { blockIn } from "../../../../main/blocks"
import { notePowers } from "@/components/haligtree/note-powers"
import { Orb } from "@/components/haligtree/orb"
import { toast } from "@/components/haligtree/ui"
import { quoted } from '../../../../main/clip'
import { useEditable } from "@/lib/editable"
import { undoIn } from "@/lib/undo-in"
import { useNoteLocked } from "@/components/haligtree/page-looks"

/**
 * The notes already open around this one, outermost first: a note shown in
 * itself, or two shown in each other, stops at a link instead of drawing
 * forever. Three deep at most, where it would be too narrow to write in.
 */
const Around = createContext<string[]>([])
const DEEPEST = 3

/** Where a link points: a note's id alone, or `nugget:` and a gem's id. */
const partsOf = (link: string): { table: "captures" | "nuggets"; id: string } =>
  link.includes(":") ? { table: "nuggets", id: link.slice(link.indexOf(":") + 1) } : { table: "captures", id: link }

/** Open a note where the app opens notes: the main window, at that note. */
const openNote = (link: string): void =>
  follow(link, (type, id) => window.api.openInHome(type, id))

/**
 * A note shown whole, editable here and saved to the note itself: the same
 * words wherever it is shown. Used for an embed inside a note and for the
 * notes Read opens in place under the note that links to them.
 */
type Powers = Parameters<typeof notePowers>[0]

export function EmbeddedNote({ link, label, onUnembed, powers = false, reading = false, onLeave }: {
  link: string
  label: string
  onUnembed?: () => void
  /** Written in as a page (Read, its links in place): the selection bar, Gem, Capture, the Properties block, tags and links, as in Pages (note-powers.tsx). */
  powers?: boolean
  /** Locked for reading, as the page around it is (Read with its links open in place). */
  reading?: boolean
  /** A tag or a link followed from it leaves this view first (Read closes). */
  onLeave?: () => void
}): React.JSX.Element {
  const around = useContext(Around)
  const { table, id } = partsOf(link)
  // Its own lock (“Lock this note”, kept with it): written here is written there, so locked there is read only here.
  const locked = useNoteLocked(table, id)
  const [note, setNote] = useState<{ body: unknown; title: string; powers: Omit<Powers, "onOpen"> } | null | undefined>(undefined)
  // Its words put in whole by the book (two notes joined, and that taken back): read again (the one loader meanwhile), its editor made anew.
  const [rev, setRev] = useState(0)
  useEffect(() => {
    let live = true
    const read = table === "captures"
      ? window.api.captures.get(id).then((found) => found && found.status !== "discarded" ? {
          body: found.body,
          title: found.label || found.title,
          powers: { table, id, kind: found.kind, fields: found.fields, text: found.label, created: found.capturedAt, updated: found.editedAt, origin: { captureId: id, from: id } },
        } : null)
      : haligtree.item(id).then((found) => found ? {
          body: found.body,
          title: found.title || "",
          powers: { table, id, kind: found.kind, fields: found.fields, text: found.title, created: found.createdAt, updated: found.updatedAt, origin: { captureId: found.captureId ?? undefined, attribution: found.attribution, from: id } },
        } : null)
    void read.then((found) => live && setNote(found), () => live && setNote(null))
    return () => void (live = false)
  }, [table, id, rev])
  const words = useSameWords(table, note ? id : undefined, note?.body, (at, words, wordsBase, markdown) =>
    table === "captures" ? window.api.captures.save(at, { words, wordsBase, markdown }) : haligtree.saveItem(at, { words, wordsBase }), () => (setNote(undefined), setRev((n) => n + 1)))
  const name = note?.title || label || "New note"
  const looped = around.includes(link) || around.length >= DEEPEST
  return (
    // Inside another note it is framed, to tell it from the words around it.
    <div data-embedded-note={link} className="my-1 rounded-lg ring-1 ring-border">
      <div contentEditable={false} className="flex items-center gap-1 px-3 pt-2 text-control text-muted-foreground">
        <span className="min-w-0 flex-1 truncate font-medium text-foreground">{name}</span>
        <button type="button" className="flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-accent hover:text-foreground" onClick={() => (chime("open"), openNote(link))}>
          <ArrowUpRight className="size-3.5" /> Open
        </button>
        {onUnembed && (
          <button type="button" data-unembed className="flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-accent hover:text-foreground" onClick={onUnembed}>
            <Link className="size-3.5" /> Show as a link
          </button>
        )}
      </div>
      {note === undefined ? (
        <div className="px-3 py-2"><Orb label="Opening the note…" /></div>
      ) : note === null ? (
        <div className="px-3 py-2 text-control">This note is not here any more: it may be in the Bin.</div>
      ) : looped ? (
        <button type="button" className="px-3 py-2 text-left text-control underline" onClick={() => openNote(link)}>{name}: already shown above, open it to see it</button>
      ) : (
        <div className="note-embed-body [--mf-padding:0.25rem_0.75rem_0.75rem]">
          <Around.Provider value={[...around, link]}>
            <HaligtreeEditor
              host={window.api}
              tokens={TAGS}
              documentId={`embed-${link}-${around.length}`}
              defaultContent={(note.body as JSONContent | string | null) ?? ""}
              // One line of the note it sits in, numbered and counted there: no numbers, count or Vim pill of its own.
              kind="embed"
              toolbar={false}
              // Its block handles only where it can be written in place (Read's linked notes).
              handles={powers}
              autofocus={false}
              findNotes={findCaptures}
              findHeadings={findHeadings}
              onOpenNote={(to) => openNote(to)}
              readOnly={reading || locked}
              {...(powers ? notePowers({ ...note.powers, reading, locked, onOpen: (type, at) => (onLeave?.(), window.api.openInHome(type, at)) }) : {})}
              onReady={words.ready}
              onChange={words.save}
            />
          </Around.Provider>
        </div>
      )}
    </div>
  )
}

/** A note's body as stored, and its name, or null when it is gone. */
async function readNote(link: string): Promise<{ body: unknown; title: string } | null> {
  const { table, id } = partsOf(link)
  return table === "captures"
    ? window.api.captures.get(id).then((found) => found && found.status !== "discarded" ? { body: found.body, title: found.label || found.title } : null)
    : haligtree.item(id).then((found) => found ? { body: found.body, title: (found as { title?: string }).title || "" } : null)
}

/** The body with the line named `block` given these words; its kind and marks of its own kept. */
function withLine(body: unknown, block: string, content: JSONContent[] | undefined): unknown {
  const walk = (node: JSONContent): JSONContent =>
    node.attrs?.blockId === block ? { ...node, content: content?.length ? content : undefined } : node.content ? { ...node, content: node.content.map(walk) } : node
  return walk(body as JSONContent)
}

/**
 * One line of another note shown here, live (a block reference): the words
 * are that note's, so editing them here edits them there, and every other
 * place the line is shown. A gem shown in an article stays one gem, still in
 * Review. Changed elsewhere, it changes here, unless you are typing in it.
 * Notion calls it a synced block and Obsidian a block embed: made by "Copy as synced" on a line's block menu and a
 * paste. Set apart as the app's own (a quiet panel, "Synced from" and the note), with "Unsync" to keep the words here
 * as plain words of this note.
 */
function EmbeddedLine({ link, block, label, onUnsync, onRemove, reading = false }: {
  link: string
  block: string
  label: string
  /** Locked for reading, as the note it sits in is. */
  reading?: boolean
  /** This copy made plain words of this note's own, these words. */
  onUnsync?: (content: JSONContent[] | undefined) => void
  onRemove?: () => void
}): React.JSX.Element {
  const { table, id } = partsOf(link)
  // The line's own note locked (“Lock this note”): its words read only here too.
  const locked = useNoteLocked(table, id)
  const [note, setNote] = useState<{ title: string; line: JSONContent | null } | null | undefined>(undefined)
  const editor = useRef<Editor | null>(null)
  const shown = useRef("")
  useEffect(() => {
    let live = true
    const read = (): void => void readNote(link).then((found) => {
      if (!live) return
      const line = found ? blockIn(found.body, block) as JSONContent | null : null
      setNote(found ? { title: found.title, line } : null)
      // Changed somewhere else, and you are not typing here: the words follow.
      const ed = editor.current
      const words = JSON.stringify(line?.content ?? [])
      if (ed && !ed.isDestroyed && line && words !== shown.current && !ed.isFocused) {
        shown.current = words
        ed.commands.setContent({ type: "doc", content: [{ type: "paragraph", content: line.content }] }, { emitUpdate: false })
      }
    }, () => live && setNote(null))
    read()
    const stop = window.api.captures.onChange((what) => {
      if (!what || what.some((one) => one.id === id)) read()
    }, [table === "captures" ? "capture" : "item"])
    return () => {
      live = false
      stop()
    }
  }, [link, block, table, id])
  // Your words, written into the line where it lives, from what is stored now.
  const save = (doc: JSONContent): void => {
    const content = doc.content?.[0]?.content
    shown.current = JSON.stringify(content ?? [])
    void readNote(link).then((found) => {
      if (!found || !blockIn(found.body, block)) return
      const body = withLine(found.body, block, content)
      return table === "captures" ? window.api.captures.save(id, { body, base: found.body }) : haligtree.saveItem(id, { body, base: found.body })
    })
  }
  const name = note?.title || label || "New note"
  const button = "flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-accent hover:text-foreground"
  return (
    <div data-embedded-line={`${link}#${block}`} className="my-1 rounded-lg bg-foreground/[0.03] ring-1 ring-border">
      <div contentEditable={false} className="flex items-center gap-1 px-3 pt-1.5 text-control text-muted-foreground">
        <Repeat className="size-3.5 shrink-0" />
        <span className="min-w-0 flex-1 truncate">Synced from <span className="font-medium text-foreground">{name}</span></span>
        <button type="button" data-synced-open className={button} onClick={() => (chime("open"), follow(link, (type, to) => window.api.openInHome(type, to), `^${block}`))}>
          <ArrowUpRight className="size-3.5" /> Open
        </button>
        {onUnsync && note?.line ? (
          <button type="button" data-unsync className={button} onClick={() => onUnsync(editor.current && !editor.current.isDestroyed ? editor.current.getJSON().content?.[0]?.content : note.line?.content)}>
            <Unlink className="size-3.5" /> Unsync
          </button>
        ) : onRemove && note !== undefined ? (
          <button type="button" data-synced-remove className={button} onClick={onRemove}>
            <Trash2 className="size-3.5" /> Remove
          </button>
        ) : null}
      </div>
      {note === undefined ? (
        <div className="px-3 py-2"><Orb label="Opening the note…" /></div>
      ) : !note?.line ? (
        <div className="px-3 py-2 text-control text-foreground">{note ? `The line was deleted from ${quoted(name, 60)}, so there is nothing to show.` : `${quoted(name, 60)} is not here any more (it may be in the Bin): put it back and the line shows again.`}</div>
      ) : (
        <div className="note-embed-body px-3 pb-2 [--mf-padding:0.125rem_0]">
          <HaligtreeEditor
            host={window.api}
            tokens={TAGS}
            shape="line"
            documentId={`line-${link}-${block}`}
            defaultContent={{ type: "doc", content: [{ type: "paragraph", content: note.line.content }] }}
            kind="field"
            toolbar={false}
            autofocus={false}
            findNotes={findCaptures}
            findHeadings={findHeadings}
            onOpenNote={(to) => openNote(to)}
            readOnly={reading || locked}
            onGone={(gone) => void (editor.current === gone && (editor.current = null))}
            onReady={(ready) => void ((editor.current = ready), (shown.current = JSON.stringify(note.line?.content ?? [])))}
            onChange={save}
          />
        </div>
      )}
    </div>
  )
}

/** The block in a note: the other note drawn in place, and found by name when it came in as an Obsidian `![[Name]]`. */
export function NoteEmbedView({ node, updateAttributes, editor, getPos }: NodeViewProps): React.JSX.Element {
  const { id, label, block } = node.attrs as { id: string; label: string; block: string }
  const editable = useEditable(editor)
  // A note named but not found: as a link to nothing, it is made only when asked for.
  const [missing, setMissing] = useState(false)
  useEffect(() => {
    if (id || !label) return
    void noteNamed(label, findCaptures, { make: false }).then((found) => (found ? updateAttributes({ id: found.id, label: found.label }) : setMissing(true)))
  }, [id, label]) // eslint-disable-line react-hooks/exhaustive-deps
  // Back to a plain link, in one undoable step: the note itself is untouched.
  const unembed = (): void => {
    const pos = getPos()
    if (typeof pos !== "number") return
    chime("fold")
    editor.chain().focus().insertContentAt({ from: pos, to: pos + node.nodeSize }, { type: "paragraph", content: [{ type: "noteLink", attrs: { id, label, block: block || "" } }] }).run()
  }
  // A synced line unsynced: its words now, as plain words of this note, in one undoable step; the line where it lives is untouched.
  const unsync = (content: JSONContent[] | undefined): void => {
    const pos = getPos()
    if (typeof pos !== "number") return
    chime("fold")
    editor.chain().focus().insertContentAt({ from: pos, to: pos + node.nodeSize }, { type: "paragraph", content: content?.length ? content : undefined }).run()
    toast(`Unsynced: the words here are this note's own now; ${quoted(label || "the other note", 40)} keeps its line`, undoIn(editor, () => void editor.commands.undo()))
  }
  const remove = (): void => {
    const pos = getPos()
    if (typeof pos !== "number") return
    chime("fold")
    editor.chain().focus().deleteRange({ from: pos, to: pos + node.nodeSize }).run()
  }
  // In the Obsidian vault the book's notes came from: brought in as its import would, and said with Undo (two of
  // that name: asked which, at the button). Else made, empty, as before.
  const made = (found: { id: string; label: string } | null): void => (found ? (chime("settled"), updateAttributes({ id: found.id, label: found.label })) : chime("nope"))
  const make = (event: React.MouseEvent, path?: string): void => {
    const at = { x: event.clientX, y: event.clientY }
    void bringFromVault(label, path).then((brought) => {
      if (brought?.found === "brought" || brought?.found === "here") return made({ id: brought.link, label: brought.title })
      if (brought?.found === "several" && !path) return chooseNote(brought, at, (one) => make(event, one), () => void noteNamed(label, findCaptures).then(made))
      void noteNamed(label, findCaptures).then(made)
    })
  }
  return (
    <NodeViewWrapper data-note-embed={id} className="note-embed">
      {id && block ? <EmbeddedLine link={id} block={block} label={label} onUnsync={editable ? unsync : undefined} onRemove={editable ? remove : undefined} reading={!editable} />
        : id ? <EmbeddedNote link={id} label={label} onUnembed={editable ? unembed : undefined} reading={!editable} />
        : missing ? (
          <div contentEditable={false} className="my-1 flex items-center gap-2 rounded-lg px-3 py-2 text-control ring-1 ring-border">
            <span className="min-w-0 flex-1 text-foreground">{quoted(label, 80)} is not a page yet.</span>
            {editable && <button type="button" data-make-page className="shrink-0 rounded-md px-2 py-0.5 font-medium hover:bg-accent" onClick={(event) => make(event)}>Make it</button>}
          </div>
        ) : (
        <div className="my-1 rounded-lg px-3 py-2 text-control ring-1 ring-border">Finding {quoted(label, 80)}…</div>
      )}
    </NodeViewWrapper>
  )
}
