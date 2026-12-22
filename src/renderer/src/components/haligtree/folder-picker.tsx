import { useEffect, useRef, useState } from 'react'
import { ChevronRight, FolderMinus, FolderPlus } from 'lucide-react'
import { Quill } from '@/components/ui/icons'
import { Branches } from './branches'
import { toWriting } from '@/lib/capture-links'
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { FolderIcon } from './kept-groups'
import { ProjectMark } from './side-folder-section'
import { PICK_LIST, PickerAt, PickFoot, PickIsland, placeFor } from './picker-at'
import { importCardUp } from './import-done'
import { chime } from '@/lib/sound'
import { folders, keepIn, keepInNew, matchFolders, useFolders, type Folder, type Thing } from '@/lib/folders'
import { asFolders, moveToNewProject, moveToProject, projects, sayProjectMove, useProjects, type Project } from '@/lib/projects'
import { news, refuse, toast, typing } from './ui'
import { haligtree, useLive } from '@/lib/haligtree'
import { num, plural } from '../../../../main/dates'

/**
 * "Move to…" (and the Inbox's "Move to folder in Writing…"): the one folder picker. Before typing it offers, each in its
 * own island, “Writing, at the top”, the folders “Used lately”, and “All folders” as a tree with lines and fold chevrons
 * (the owner, 19 Dec: "at scale they will want to search", "i like the 'recents' bit"). Type to find any folder by its
 * name or path, ↵ keeps the things there; the last row is always "New folder “<typed>”", which makes it and keeps them in
 * it in one step. Asked for tasks alone, it is "Move to project…": the same picker, its rows the projects (tasks live in
 * projects, never in folders: lib/projects.ts). Drawn as the merge picker is (merge-picker.tsx `MergePicker`), the app's
 * own search field and rows. Mounted once in the main window; anything asks for it with `askFolder` (lib/folders.ts).
 */
/** How many folders “Used lately” names: the last ones something was kept in. */
const RECENT = 3
/** The most folders the tree draws before saying how many more a search finds. */
const TREE_MAX = 150

export function FolderPicker({ open, onFolders, onProjects }: { /** The note or task open in the pane in front: what ⇧⌘M moves with the caret in it. */ open?: { type: string; id: string } | null; /** "Show me" on the move's notice: the Folders page. */ onFolders: () => void; /** "Show me" on the tasks' move into projects: Tasks. */ onProjects: () => void }): React.JSX.Element | null {
  // `moving`: a folder's own "Move to…": the same picker, each row a folder it may go into.
  const [asked, setAsked] = useState<{ things: Thing[]; at: DOMRect; moving?: Folder; movingProject?: Project; merging?: Project; /** Not a move: whoever asked is told the folder (lib/folders.ts `pickFolder`). */ pick?: { what: string; picked: (folder: { id: string; name: string }) => void }; after?: { moved: () => void; undone: () => void } } | null>(null)
  const things = asked?.things ?? null
  const [typed, setTyped] = useState('')
  // Folders folded shut in the tree, by id, for this opening.
  const [foldedIds, setFoldedIds] = useState<Set<string>>(() => new Set())
  // Tasks asked about that sit in a project: "No project" is offered first, to take them out (the owner, 30 Nov).
  const [inProject, setInProject] = useState(false)
  useEffect(() => {
    setInProject(false)
    const tasks = asked && !asked.moving && !asked.movingProject && !asked.merging && asked.things.length && asked.things.every((one) => one.type === 'task') ? asked.things : []
    let live = true
    if (tasks.length) void Promise.all(tasks.map((one) => haligtree.task(one.id))).then((all) => live && setInProject(all.some((task) => !!task?.projectId)))
    return () => void (live = false)
  }, [asked])
  const before = useRef<HTMLElement | null>(null)
  const allFolders = useFolders()
  const allProjects = useProjects()
  const opened = useRef(open)
  opened.current = open
  useEffect(() => {
    const ask = (event: Event): void => {
      const { things: these, at, moving, movingProject, merging, pick, name, after } = (event as CustomEvent<{ things: Thing[]; pick?: NonNullable<typeof asked>['pick']; at?: Element | null; moving?: Folder; movingProject?: Project; merging?: Project; name?: string; after?: { moved: () => void; undone: () => void } }>).detail
      if (!these.length && !moving && !movingProject && !merging && !pick) return
      chime('open')
      setTyped(name ?? '')
      setFoldedIds(new Set())
      // Given back on closing, so the list (and ⌘Z for the move) has the keys again, as before it opened.
      before.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      setAsked({ things: these, at: placeFor(at), moving, movingProject, merging, pick, after })
    }
    // ⇧⌘M in any list the lists of Writing and Gems have not taken (items-view.tsx): the Inbox's, Tasks', a folder's.
    // The rows picked, or the one the cursor is on, each by what its row says it is. Written in, or with no list beside
    // it, the open note or task is the one moved: ⌘K and its own menu name the key for it, and it did nothing (22 Dec).
    const key = (event: KeyboardEvent): void => {
      // Taken already by a list that knows its picked rows whole (Tasks, task-pick.tsx): nothing more here.
      if (!(event.shiftKey && event.metaKey && !event.ctrlKey && !event.altKey && event.code === 'KeyM') || event.defaultPrevented) return
      const page = document.activeElement?.closest<HTMLElement>('.note-pane[data-open]')
      if (typing() && !page) return
      const picked = [...document.querySelectorAll<HTMLElement>('[data-row][data-picked]')]
      const rows = page ? [] : picked.length ? picked : [...document.querySelectorAll<HTMLElement>('[data-cursor]')].slice(0, 1)
      const kinds = ['capture', 'task']
      const now = rows.length ? null : opened.current
      const these = now
        ? kinds.includes(now.type) ? [{ type: now.type as Thing['type'], id: now.id }] : []
        : rows.flatMap((row) => {
            const type = row.closest('[data-task-row]') ? 'task' : row.dataset.type
            return row.dataset.id && type && kinds.includes(type) ? [{ type: type as Thing['type'], id: row.dataset.id }] : []
          })
      if (!these.length) return
      event.preventDefault()
      window.dispatchEvent(new CustomEvent('haligtree:keep-in-folder', { detail: { things: these, at: rows[0] } }))
    }
    window.addEventListener('haligtree:keep-in-folder', ask)
    window.addEventListener('keydown', key)
    return () => (window.removeEventListener('haligtree:keep-in-folder', ask), window.removeEventListener('keydown', key))
  }, [])
  // The one-time move of Writing's and Gems' folders into Folders (folders.ts `moveFolders`), said once; or why it
  // could not be made, said on each start until it is.
  useEffect(() => {
    void folders.moved().then((said) => {
      if (!said) return
      if ('failed' in said) return refuse(`Writing's and Gems' folders were not moved into Writing: ${said.failed}. Nothing was changed.`)
      news(`Writing's and Gems' folders are folders in Writing now: ${plural(said.folders, 'folder')} holding ${plural(said.things, 'thing')}. Nothing was lost, and a copy of your book from before is in your backups.`, undefined, 'info',
        { label: 'Show me', key: 'S', run: onFolders })
    })
    // And tasks kept in folders, moved once into projects of the same names.
    void sayProjectMove(onProjects)
  }, [])
  // An import's "Archive" folder, offered once: archive what it holds instead (Folders are places, Archive is a state).
  const offers = useLive(folders.offers, [] as { id: string; name: string; n: number }[], [], undefined, 'folders:offers')
  // Kept until said: the list of offers is emptied as it is read, so an offer met while the card is up waits here.
  const pending = useRef<{ id: string; name: string; n: number }[]>([])
  const offered = useRef(new Set<string>())
  useEffect(() => {
    const say = (): void => {
      // Said once the import's own card is put away: never a notice under that card (one floating thing at a time).
      if (importCardUp.now) return
      for (const one of pending.current.splice(0))
        toast(`The import brought a folder called “${one.name}”. Archive ${one.n === 1 ? 'its 1 note' : `these ${num(one.n)} notes`} instead?`, undefined, 'info', {
          label: 'Archive them', key: 'A',
          run: () => void folders.archiveInstead(one.id).then((was) => was && (chime('tuck'), toast(`Archived ${num(was.things.length)}: kept, out of sight, in the folder that held “${one.name}”`, () => void folders.unarchive(was))))
        })
    }
    // Each once, by its folder: a draw run twice (StrictMode) never says it twice.
    for (const one of offers) if (!offered.current.has(one.id)) (offered.current.add(one.id), pending.current.push(one))
    say()
    window.addEventListener('haligtree:import-closed', say)
    return () => window.removeEventListener('haligtree:import-closed', say)
  }, [offers])
  if (!asked || !things) return null
  const close = (): void => (setAsked(null), before.current?.isConnected ? before.current.focus({ preventScroll: true }) : (document.activeElement as HTMLElement | null)?.blur())
  // Tasks alone, or a project moved: projects, never folders. Each project read as a folder is (name, icon, path).
  const forProjects = !!asked.movingProject || !!asked.merging || (!asked.moving && things.length > 0 && things.every((one) => one.type === 'task'))
  const all = forProjects ? asFolders(allProjects) : allFolders
  const moving = (asked.moving ?? asked.movingProject) as Folder | undefined
  const word = forProjects ? 'project' : 'folder'
  // Notes put where the row says, and whoever asked told once they are there.
  const putAway = (move: Promise<unknown>): void => (close(), void move.then((went) => went && asked.after?.moved()))
  const onUndo = asked.after?.undone
  // Moving a folder: never into itself or a folder inside it, nor where it already is.
  const inside = (id: string | null): boolean => { for (let at = id; at; at = all.find((one) => one.id === at)?.parent ?? null) if (at === moving?.id) return true; return false }
  // A project goes into a top-level project only: projects nest one level (main/project-shapes.ts PROJECT_DEPTH).
  const shown = all.filter((one) => !one.archived && !(moving && (inside(one.id) || one.id === moving.parent)) && !(asked.movingProject && one.parent) && one.id !== asked.merging?.id)
  const name = typed.trim()
  // Into the folder picked, with its notice and Undo; a refusal says why (too deep).
  const moveInto = async (to: Folder): Promise<void> => {
    if (!moving) return
    const done = await (forProjects ? projects : folders).nest(moving.id, to.id)
    if (done !== true) return refuse(done)
    chime('gather')
    toast(`Moved “${moving.name}” into “${to.name}”`, () => void (forProjects ? projects : folders).nest(moving.id, moving.parent).then(() => chime('undo')))
  }
  // One project merged into the one picked: its tasks, groups, sections and sub-projects go there, and it goes; Undo brings it back.
  const mergeInto = async (to: Folder): Promise<void> => {
    const from = asked.merging
    if (!from) return
    const back = await projects.merge(from.id, to.id)
    if (!back) return refuse(`“${from.name}” could not be merged: it or “${to.name}” is gone`)
    chime('gather')
    toast(`Merged “${from.name}” into “${to.name}”`, () => void projects.unmerge(back).then(() => chime('undo')))
  }
  const exact = shown.some((one) => one.name.toLowerCase() === name.toLowerCase())
  const what = things.length === 1 ? 'it' : `these ${num(things.length)}`
  const ids = things.map((one) => one.id)
  // Found by the words of its name and path, as typed, never by its id; the first 100 drawn. Left to the menu's own
  // fuzzy filter, every key over 1,000 folders sorted all 1,000 rows again (and a "7" matched nearly every id).
  // Before typing, the folders kept in most and most lately first (frecency); typing, the best match first (lib/folders.ts).
  const found = matchFolders(all, name, shown)
  // Notes (never tasks, a folder moved or a project): Writing's top, the folders used lately and every folder as a tree,
  // until a name is typed.
  const forNotes = !forProjects && !moving && !asked.merging && things.some((one) => one.type === 'capture')
  const browsing = forNotes && !name
  const notes = things.filter((one) => one.type === 'capture').map((one) => one.id)
  const recent = browsing ? shown.filter((one) => one.lastUsed).sort((a, b) => (b.lastUsed ?? '').localeCompare(a.lastUsed ?? '')).slice(0, RECENT) : []
  // At the top: a folder in none, or in one out of sight (archived, Passages hidden).
  const kidsOf = (parent: string | null): Folder[] => shown.filter((one) => (parent === null ? !one.parent || !shown.some((up) => up.id === one.parent) : one.parent === parent)).sort((a, b) => a.name.localeCompare(b.name))
  // Drawn rows counted, so a book of a thousand folders draws the first TREE_MAX and says how many more are a search away.
  let drawn = 0
  const pickRow = (one: Folder, extra: Record<string, string> = {}, fold?: React.ReactNode): React.JSX.Element => (
    <CommandItem key={`${Object.keys(extra)[0] ?? 'tree'}-${one.id}`} value={`${Object.keys(extra)[0] ?? 'tree'}-${one.id}`} keywords={[one.name]} {...extra} onSelect={() => putAway(keepIn(things, one, { onUndo }))}>
      {fold}
      <FolderIcon folder={one} />
      <span className="min-w-0 flex-1 truncate text-foreground">{one.name}</span>
    </CommandItem>
  )
  const tree = (parent: string | null): React.ReactNode => kidsOf(parent).map((one) => {
    if (drawn >= TREE_MAX) return null
    drawn++
    const kids = kidsOf(one.id)
    const shut = foldedIds.has(one.id)
    // Its chevron folds what is in it; pressing it picks nothing and keeps the field's keys.
    const chevron = kids.length > 0 ? (
      <span role="button" aria-label={shut ? `Unfold ${one.name}` : `Fold ${one.name}`} data-pick-fold={one.id} className="-ml-1 flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground"
        onPointerDown={(event) => event.preventDefault()} onClick={(event) => (event.stopPropagation(), chime(shut ? 'slide' : 'fold'), setFoldedIds((now) => { const next = new Set(now); if (shut) next.delete(one.id); else next.add(one.id); return next }))}>
        <ChevronRight aria-hidden className={`size-3 transition-transform duration-150 ${shut ? '' : 'rotate-90'}`} />
      </span>
    ) : <span aria-hidden className="-ml-1 size-4 shrink-0" />
    return (
      <div key={one.id} className="flex flex-col">
        {pickRow(one, { 'data-folder-pick': one.id }, chevron)}
        {kids.length > 0 && !shut && <Branches className="ml-5 flex flex-col">{tree(one.id)}</Branches>}
      </div>
    )
  })
  return (
    <PickerAt at={asked.at} label={asked.pick ? 'Pick a folder' : asked.merging ? 'Merge into project' : moving ? `Move ${word}` : forProjects ? 'Move to project' : 'Move to'} onClose={close}>
      <div data-folder-picker="" data-project-picker={forProjects ? '' : undefined}>
        <Command loop shouldFilter={false} onKeyDown={(event) => {
          event.stopPropagation()
          if (event.key === 'Escape') close()
        }}>
          {/* A name it was asked with (a tag's, "app ideas") starts picked, so typing another replaces it. */}
          <CommandInput autoFocus onFocus={(event) => event.currentTarget.select()} value={typed} onValueChange={setTyped} placeholder={forNotes ? 'Find a folder…' : `Find or make a ${word}…`} />
          {/* About seven rows, the rest a scroll away under the lists' own fades at either edge (main.css .mf-more). */}
          <CommandList data-note-side data-folder-pick-list="" className="mf-more" style={PICK_LIST}>
            {browsing && (
              <>
                <PickIsland title="Writing" said={false}>
                  <CommandItem data-folder-top="" value="writing-top" onSelect={() => putAway(toWriting(notes, null, onUndo))}>
                    <Quill aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate text-foreground">Writing, at the top</span>
                  </CommandItem>
                </PickIsland>
                {recent.length > 0 && <PickIsland title="Used lately">{recent.map((one) => pickRow(one, { 'data-folder-recent': one.id }))}</PickIsland>}
                {shown.length > 0 && <PickIsland title="All folders">
                  {tree(null)}
                  {shown.length > drawn && <p className="px-2 py-1.5 text-xs text-muted-foreground">{num(shown.length - drawn)} more: type to find them</p>}
                </PickIsland>}
              </>
            )}
            {!name && !shown.length && <CommandEmpty>No {word}s yet. Type a name to make one.</CommandEmpty>}
            {!browsing && found.length > 100 && <p className="px-3 py-1.5 text-xs text-muted-foreground">{num(found.length - 100)} more: type more of the name</p>}
            {/* Out of its project, first, while nothing is typed: a task can be project-less again from the picker too. */}
            {forProjects && inProject && !name && (
              <CommandItem data-folder-pick="none" value="no-project" onSelect={() => (close(), void moveToProject(ids, null))}>
                <FolderMinus className="size-3.5" />
                <span className="min-w-0 flex-1 truncate">No project</span>
              </CommandItem>
            )}
            {!browsing && found.slice(0, 100).map(({ one, path }) => {
              return (
                <CommandItem key={one.id} data-folder-pick={one.id} value={one.id} keywords={[one.name, path]} onSelect={() => asked.pick ? (close(), asked.pick.picked(one)) : putAway(asked.merging ? mergeInto(one) : moving ? moveInto(one) : forProjects ? moveToProject(ids, one) : keepIn(things, one, { onUndo }))}>
                  {/* A project's own mark and colour, as the sidebar draws it: drawn as a folder, every project in the list looked
                      the same (26 Nov, "project icons"). */}
                  {forProjects ? <ProjectMark project={one} /> : <FolderIcon folder={one} />}
                  {/* Where it sits, faint, before its own name in full ink; a long way cut from its start, never its end. */}
                  <span className="flex min-w-0 flex-1 items-baseline gap-1">
                    {path && <span data-folder-crumb="" className="min-w-0 shrink truncate text-muted-foreground [direction:rtl] [text-align:left]"><bdi>{path} ›</bdi></span>}
                    <span className="min-w-0 shrink-0 truncate text-foreground [max-width:100%]">{one.name}</span>
                  </span>
                </CommandItem>
              )
            })}
            {/* Always last, whatever the filter: the folder made and filled in one step. */}
            {name && !exact && !asked.merging && (
              <CommandItem forceMount data-folder-new-pick="" value="new-folder" keywords={[name]} onSelect={() => asked.pick ? (close(), void folders.make(name, null).then((id) => asked.pick!.picked({ id, name }))) : putAway(moving ? (forProjects ? projects.make(name) : folders.make(name, null)).then((id) => moveInto({ ...moving, id, name, parent: null })) : forProjects ? moveToNewProject(ids, name) : keepInNew(things, name, null, onUndo))}>
                <FolderPlus className="size-3.5" />
                <span className="min-w-0 flex-1 truncate">New {word} “{name}”</span>
              </CommandItem>
            )}
          </CommandList>
        </Command>
        <PickFoot what={asked.pick ? asked.pick.what : asked.merging ? `Merge ${asked.merging.name} into another project.` : moving ? `Move ${moving.name} into a ${word}.` : forProjects ? `Move ${what} to a project.` : `Move ${what} to a folder, or Writing's top.`}>Type to find one, or a new name to make it.</PickFoot>
      </div>
    </PickerAt>
  )
}
