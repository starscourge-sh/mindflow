import { Extension, type AnyExtension, type Editor } from "@tiptap/core"
import { Fragment, Slice, type Node as ProseMirrorNode } from "@tiptap/pm/model"
import { Plugin, PluginKey, type Transaction } from "@tiptap/pm/state"

/**
 * A box that makes only some blocks (a journal's: lib/editor-kinds.ts `blocks`), whichever way in: its `/` menu is cut
 * to them where the menu is built, and here every other way is held to the same list, so the box never makes a block its
 * menu would not offer (the owner, 17 Dec: "### hey jude" became a heading in a day's few lines).
 *
 * - A typed mark (`# `, ```` ``` ````, `---`, `[!note] `): the rules of a block not on the list are never switched on, so
 *   the mark stays the words it was typed as.
 * - A paste or a drop: a heading or a code block comes in as a line of words, a divider or a table of contents not at
 *   all, a callout or a table as the lines inside it.
 * - A key or a menu row (⌥⌘1, “Turn into” › “Heading 1”): refused, so it changes nothing.
 *
 * Only what the person does now is held to it: words already kept with a heading in them (a day written before)
 * open, move and undo as they are.
 */

type Options = {
  /** The block names the box may make; null for every block. */
  blocks: readonly string[] | null
  /** The `/` menu's titles, by which “Turn into” is cut too. */
  slash: readonly string[] | null
}

/** An inline mark that makes a block of its own as it is typed: a footnote's `[^1]` puts the footnotes at the foot. */
const MAKES: Record<string, string> = { footnoteReference: "footnotes" }

/** What the box `editor` may make: its block list and its `/` titles, both null where it may make anything. */
export const onlyOf = (editor: Editor): Options =>
  (editor.extensionManager.extensions.find((one) => one.name === "onlyBlocks")?.options as Options | undefined) ?? { blocks: null, slash: null }

/** Whether `editor` may make a block named `name`. */
export const blockAllowed = (editor: Editor, name: string): boolean => {
  const { blocks } = onlyOf(editor)
  return !blocks || blocks.includes(name)
}

/** Blocks not on the list between `from` and `to`, each block round the range counted too. */
const counted = (doc: ProseMirrorNode, from: number, to: number, ok: (name: string) => boolean): number => {
  let found = 0
  doc.nodesBetween(from, to, (node) => void (node.isBlock && !ok(node.type.name) && found++))
  return found
}

/** A change the person made now, not words laid in, followed from elsewhere or brought back with Undo. */
const made = (tr: Transaction): boolean => !tr.getMeta("history$") && tr.getMeta("addToHistory") !== false && !tr.getMeta("preventUpdate")

/** Whether `tr` makes more blocks off the list than it takes away: a heading moved is one taken and one put. */
const makesOff = (tr: Transaction, ok: (name: string) => boolean): boolean => {
  let more = 0
  tr.steps.forEach((step, index) => {
    const before = tr.docs[index]
    const after = tr.docs[index + 1] ?? tr.doc
    step.getMap().forEach((oldStart, oldEnd, newStart, newEnd) => {
      more += counted(after, newStart, newEnd, ok) - counted(before, oldStart, oldEnd, ok)
    })
  })
  return more > 0
}

/** What is pasted or dropped, with each block off the list made a line of words, or the lines inside it. */
const plainOf = (content: Fragment, ok: (name: string) => boolean, paragraph: (inline: Fragment) => ProseMirrorNode): ProseMirrorNode[] => {
  const out: ProseMirrorNode[] = []
  content.forEach((node) => {
    if (!node.isBlock || ok(node.type.name)) {
      out.push(node.isBlock && !node.isTextblock && node.content.size ? node.copy(Fragment.fromArray(plainOf(node.content, ok, paragraph))) : node)
      return
    }
    // A code block's lines, each its own line of words; a heading's words as a line.
    if (node.type.spec.code) for (const line of node.textContent.split("\n")) out.push(paragraph(line ? Fragment.from(node.type.schema.text(line)) : Fragment.empty))
    else if (node.isTextblock) out.push(paragraph(node.content))
    // A callout, a table, columns: the lines inside. A divider or a contents block holds none, and goes.
    else out.push(...plainOf(node.content, ok, paragraph))
  })
  return out
}

export const OnlyBlocks = Extension.create<Options>({
  name: "onlyBlocks",

  addOptions() {
    return { blocks: null, slash: null }
  },

  // Before the editor builds its view, which is when each extension's typed marks are made into rules.
  onBeforeCreate() {
    const { blocks } = this.options
    const { editor } = this
    if (!blocks || editor.options.enableInputRules === false) return
    const off = (name: string): boolean => !!editor.schema.nodes[name]?.isBlock && !blocks.includes(name)
    const all = editor.extensionManager.extensions
    const on: (string | AnyExtension)[] = Array.isArray(editor.options.enableInputRules) ? editor.options.enableInputRules : all
    editor.options.enableInputRules = on.filter((one) => {
      const name = typeof one === "string" ? one : one.name
      return !off(name) && !(MAKES[name] && off(MAKES[name]))
    })
  },

  addProseMirrorPlugins() {
    const { blocks } = this.options
    if (!blocks) return []
    const ok = (name: string): boolean => blocks.includes(name)
    return [
      new Plugin({
        key: new PluginKey("onlyBlocks"),
        filterTransaction: (tr) => !tr.docChanged || !made(tr) || !makesOff(tr, ok),
        props: {
          transformPasted: (slice, view) => {
            let off = false
            slice.content.descendants((node) => void (node.isBlock && !ok(node.type.name) && (off = true)))
            if (!off) return slice
            const { paragraph } = view.state.schema.nodes
            const content = Fragment.fromArray(plainOf(slice.content, ok, (inline) => paragraph.create(null, inline)))
            // Open where it was at an end that kept its block; at one made a line of words, open into that line only.
            const open = (node: ProseMirrorNode | null, was: ProseMirrorNode | null, depth: number): number =>
              node && was && node.type === was.type ? depth : node?.isTextblock ? Math.min(depth, 1) : 0
            return new Slice(content, open(content.firstChild, slice.content.firstChild, slice.openStart), open(content.lastChild, slice.content.lastChild, slice.openEnd))
          },
        },
      }),
    ]
  },
})
