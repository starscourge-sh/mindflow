import { FolderPlus } from 'lucide-react'
import Suggestion from '@tiptap/suggestion'
import type { Plugin } from '@tiptap/pm/state'
import type { Editor } from '@tiptap/core'
import { matchFolders, folders, type Folder } from './folders'
import { asFolders, projects } from './projects'
import { FOLDER_MARK, withoutWord } from './box-tokens'
import { chime } from './sound'
import { tagHue } from '@/extensions/tokens'
import { IN_WINDOW } from '@/components/suggestion/suggestion-renderer'
import { typedOnly } from './typed-suggestion'
import { toast } from '@/components/haligtree/ui'
import { FolderIcon } from '@/components/haligtree/kept-groups'
import { ProjectMark } from '@/components/haligtree/side-folder-section'
import { placePluginKey, type NoteSuggestion } from '@/extensions/note-link'
import { num, plural } from '../../../main/dates'

/**
 * ">" files what is written, as "#" tags it (the owner, 26 Nov: "should we keep things consistent in how values are
 * suggested?"): a task goes to a project, a note to a folder. The one list for it, in the box and in every task line,
 * drawn as the "#" list is (note-link-menu.tsx NoteList): each row its mark in its colour, where it sits, its name, and
 * how much it holds; a name that fits none offers to make it.
 */

/** ">thesis", ">book-club": a place as the words carry it (a dash for a space), as lib/box-tokens.ts FOLDER_MARK reads it. */
export const markOf = (name: string): string => `>${name.trim().replace(/[^\p{L}\p{N}_'’-]+/gu, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')}`

/** The place a ">name" means, as the box finds it: the best fit among those not archived. */
export const placeFor = (all: Folder[], typed: string): { one: Folder; path: string } | undefined =>
  matchFolders(all, typed.replace(/[-_]+/g, ' '), all.filter((one) => !one.archived))[0]

/** A place's chip colour: its own, else one from its name as a tag without a colour has; never grey. */
export const placeTint = (one: Pick<Folder, 'name' | 'color'>): string => tagHue(one.name, one.color)

/** "3 open" for a project, "12 notes" for a folder (its pages, notes and gems, as the sidebar counts them): quiet at the row's end. */
const heldSaid = (one: Folder, task: boolean): string => (task ? `${num(one.tasks)} open` : plural(one.pages + one.notes + one.gems, 'note'))

/**
 * The rows for ">" and what is typed after it: projects for a task, folders for a note; a new name last. A task only
 * guessed (`folders` given) gets the folders too, under their own heading: picking one makes it a note kept there, as
 * the line under the box then says (box-tokens.ts), so the list and the line never disagree.
 */
export function placeRows(all: Folder[], query: string, task: boolean, folders?: Folder[]): NoteSuggestion[] {
  const typed = query.replace(/[-_]+/g, ' ').trim()
  const group = task ? 'Projects' : 'Folders'
  const rowsOf = (some: Folder[], asTask: boolean, most: number): NoteSuggestion[] => matchFolders(some, typed, some.filter((one) => !one.archived)).slice(0, most).map(({ one, path }) => ({
    id: one.id,
    label: one.name,
    crumb: path || undefined,
    group: asTask ? 'Projects' : 'Folders',
    icon: asTask ? <ProjectMark project={one} className="size-4" /> : <FolderIcon folder={one} className="size-4" />,
    hint: heldSaid(one, asTask)
  }))
  const both = task && !!folders?.length
  const rows = [...rowsOf(all, task, both ? 5 : 8), ...(both ? rowsOf(folders!, false, 5) : [])]
  // Typed all small (">garden"), it is named as a name is written: "Garden". Any capital typed is kept as typed.
  const name = typed === typed.toLowerCase() ? typed.charAt(0).toUpperCase() + typed.slice(1) : typed
  if (typed && ![...all, ...(both ? folders! : [])].some((one) => !one.archived && one.name.toLowerCase() === typed.toLowerCase()))
    rows.push({ id: '', label: name, make: true, group, icon: <FolderPlus className="size-4" />, makeSaid: `New ${task ? 'project' : 'folder'} “${name}”` })
  return rows
}

/** A new project or folder made from ">", said with Undo as anything made is. Gives back its name, or null. */
export async function makePlace(name: string, task: boolean): Promise<string | null> {
  const id = await (task ? projects : folders).make(name).catch(() => null)
  if (!id) return null
  chime('promote')
  toast(`Made the ${task ? 'project' : 'folder'} “${name}”`, () => void (task ? projects : folders).remove(id).then(() => chime('undo')))
  return name
}

/**
 * Quick capture's ">": the list under the mark as it is typed. `places` is read as the list opens: projects when the
 * box reads a task, folders otherwise. Picking writes ">Name " where the mark was, which the box then lights in that
 * place's colour (box-tokens.ts).
 */
export function placeSuggestion({ editor, allow, places, render }: { editor: Editor; allow: () => boolean; places: () => { all: Folder[]; task: boolean; folders?: Folder[] }
  render: Parameters<typeof Suggestion<NoteSuggestion>>[0]['render'] }): Plugin {
  return Suggestion<NoteSuggestion>({
    floatingUi: IN_WINDOW,
    flip: false,
    editor,
    char: '>',
    pluginKey: placePluginKey,
    shouldShow: typedOnly(),
    // At a line's start, ">" and a space is a quote (the slash menu's tip says so, the owner 13 Dec: typed ">" opened the
    // folders instead): the list waits there for a letter after the mark. After words, ">" opens it at once.
    allow: ({ state, range }) => allow() && !/[\p{L}\p{N}_-]/u.test(state.doc.textBetween(range.to, Math.min(range.to + 1, state.doc.content.size), '', '')) &&
      (state.doc.resolve(range.from).parentOffset > 0 || range.to - range.from > 1),
    items: ({ query }) => {
      const { all, task, folders } = places()
      return placeRows(all, query, task, folders)
    },
    command: ({ editor, range, props }) => {
      const write = (name: string): void => void editor.chain().focus().insertContentAt(range, `${markOf(name)} `).run()
      if (!props.make) return write(props.label)
      void makePlace(props.label, places().task).then((name) => name && !editor.isDestroyed && write(name))
    },
    render
  })
}

/**
 * A task's words with ">admin" in them, as typed in any task line: the project it means and the words without the
 * mark, the kept-plain places moved with them. The first mark that fits a project counts; one that fits none stays words.
 */
export async function fileMark(text: string, plain?: { from: number; to: number }[]): Promise<{ filed: { id: string; name: string }; words: string; plain?: { from: number; to: number }[] } | null> {
  const all = asFolders(await projects.list().catch(() => []))
  for (const match of text.matchAll(FOLDER_MARK)) {
    const best = placeFor(all, match[2])
    if (!best) continue
    const at = (match.index ?? 0) + match[0].length - match[1].length
    const words = withoutWord(text, match[1])
    const cut = text.length - words.length
    return { filed: { id: best.one.id, name: best.one.name }, words, plain: plain?.filter((one) => one.to <= at - 1 || one.from >= at + match[1].length).map((one) => (one.from >= at ? { from: one.from - cut, to: one.to - cut } : one)) }
  }
  return null
}
