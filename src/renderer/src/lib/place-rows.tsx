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
 * ">" names a place, and the place decides what the capture becomes (the owner, 18 Dec: "its too confusing that '>'
 * sends to different places depending on whether the capture is a task or a note"): a project makes it a task in
 * that project, a folder a note in that folder. The one list for it, in the box and in every task line, drawn as the
 * "#" list is (note-link-menu.tsx NoteList): projects and folders in one list, each row its own icon, its name, which
 * it is ("Project", "Folder") and how much it holds; a name that fits none offers to make one. A task line offers
 * projects alone: a line in Tasks stays a task.
 */

/** ">thesis", ">book-club": a place as the words carry it (a dash for a space), as lib/box-tokens.ts FOLDER_MARK reads it. */
export const markOf = (name: string): string => `>${name.trim().replace(/[^\p{L}\p{N}_'’-]+/gu, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')}`

/** The place a ">name" means, as the box finds it: the best fit among those not archived. */
export const placeFor = (all: Folder[], typed: string): { one: Folder; path: string } | undefined =>
  matchFolders(all, typed.replace(/[-_]+/g, ' '), all.filter((one) => !one.archived))[0]

/** A place's chip colour: its own, else one from its name as a tag without a colour has; never grey. */
export const placeTint = (one: Pick<Folder, 'name' | 'color'>): string => tagHue(one.name, one.color)

/** "3 open" for a project, "12 notes" for a folder (its pages, notes and gems, as the sidebar counts them): quiet at the row's end. */
const heldSaid = (one: Folder, project: boolean): string => (project ? `${num(one.tasks)} open` : plural(one.pages + one.notes + one.gems, 'note'))

/** The places ">" can name: every project, and in quick capture every folder too. */
export type Places = { projects: Folder[]; folders?: Folder[] }

/** The one heading over the list: what it holds. */
const placesSaid = (both: boolean): string => (both ? 'Projects and folders' : 'Projects')

/**
 * The rows for ">" and what is typed after it: projects and folders in one list, the best fit first, each row saying
 * which it is; then a new name, as a project or as a folder.
 */
export function placeRows({ projects, folders }: Places, query: string): NoteSuggestion[] {
  const typed = query.replace(/[-_]+/g, ' ').trim()
  const both = !!folders
  const group = placesSaid(both)
  const rowsOf = (some: Folder[], project: boolean): { fit: number; row: NoteSuggestion }[] => matchFolders(some, typed, some.filter((one) => !one.archived)).map(({ one, path, fit }) => ({
    fit,
    row: {
      id: one.id,
      label: one.name,
      crumb: path || undefined,
      group,
      detail: project ? 'Project' : 'Folder',
      icon: project ? <ProjectMark project={one} className="size-4" /> : <FolderIcon folder={one} className="size-4" />,
      hint: heldSaid(one, project)
    }
  }))
  const most = 8
  const mine = rowsOf(projects, true)
  const theirs = both ? rowsOf(folders!, false) : []
  // Nothing typed yet: some of each, so neither kind is hidden under the other. Typed: the best fits, whichever kind.
  const rows = (!typed && both ? [...mine.slice(0, most / 2), ...theirs.slice(0, most / 2)] : [...mine, ...theirs].sort((a, b) => b.fit - a.fit).slice(0, most)).map((one) => one.row)
  // Typed all small (">garden"), it is named as a name is written: "Garden". Any capital typed is kept as typed.
  const name = typed === typed.toLowerCase() ? typed.charAt(0).toUpperCase() + typed.slice(1) : typed
  const taken = (some: Folder[]): boolean => some.some((one) => !one.archived && one.name.toLowerCase() === typed.toLowerCase())
  if (typed && !taken(projects)) rows.push({ id: '', label: name, make: true, makeKind: 'project', group, icon: <FolderPlus className="size-4" />, makeSaid: `New project “${name}”` })
  if (typed && both && !taken(folders!)) rows.push({ id: '', label: name, make: true, makeKind: 'folder', group, icon: <FolderPlus className="size-4" />, makeSaid: `New folder “${name}”` })
  return rows
}

/** A new project or folder made from ">", said with Undo as anything made is. Gives back its name, or null. */
export async function makePlace(name: string, project: boolean): Promise<string | null> {
  const id = await (project ? projects : folders).make(name).catch(() => null)
  if (!id) return null
  chime('promote')
  toast(`Made the ${project ? 'project' : 'folder'} “${name}”`, () => void (project ? projects : folders).remove(id).then(() => chime('undo')))
  return name
}

/**
 * ">" in an editor: the list under the mark as it is typed. `places` is read as the list opens. Picking writes
 * ">Name " where the mark was, which the box then lights in that place's colour and reads as a task or a note by
 * the place's kind (box-tokens.ts).
 */
export function placeSuggestion({ editor, allow, places, render }: { editor: Editor; allow: () => boolean; places: () => Places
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
    items: ({ query }) => placeRows(places(), query),
    command: ({ editor, range, props }) => {
      const write = (name: string): void => void editor.chain().focus().insertContentAt(range, `${markOf(name)} `).run()
      if (!props.make) return write(props.label)
      void makePlace(props.label, props.makeKind === 'project').then((name) => name && !editor.isDestroyed && write(name))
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
