import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { chime } from '@/lib/sound'
import { haligtree, useLive } from '@/lib/haligtree'
import { readTyped, tagPicks, tagProblem, type TagPick } from '@/lib/tag-picks'
import { PICK_LIST, PickFoot, PickIsland, PickerAt, placeFor } from './picker-at'
import { TagChip, TagIcon } from './tag-icon'
import { Tip } from './ui'
import { num } from '../../../../main/dates'

/**
 * The one tag picker (the owner, 20 Dec: "why do i feel like tags interface is not consistent with that of notes", "is
 * there a reason things arent shared?"): a note's Tags row, a task's, Tidy, sorting an import, the three card forms,
 * and several rows picked (`askTag`). Drawn as the folder picker is (folder-picker.tsx), its field at its top, its rows
 * in labelled islands; the "#" list in the words draws the same rows (note-link-menu.tsx), the words being its field.
 * What is typed is read in one place, lib/tag-picks.ts.
 */

/** The rows, in their islands, inside a `Command`. */
export function TagPickRows({ rows, onPick }: { rows: TagPick[]; onPick: (tag: string) => void }): React.JSX.Element {
  return (
    <>
      {(['Used lately', 'All tags'] as const).map((title) => {
        const mine = rows.filter((one) => one.island === title)
        return mine.length > 0 && (
          <PickIsland key={title} title={title}>
            {mine.map((one) => (
              <CommandItem key={one.tag} value={one.tag} {...(one.make ? { 'data-tag-new': one.tag } : { 'data-tag-option': one.tag })} onSelect={() => onPick(one.tag)}>
                {one.make ? <Plus aria-hidden className="size-3.5" /> : <TagIcon tag={one.tag} color={one.color} className="size-3.5" />}
                <span className="min-w-0 flex-1 truncate text-foreground">{one.make ? `New tag “${one.tag}”` : one.tag}</span>
                {!one.make && <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{num(one.count ?? 0)}</span>}
              </CommandItem>
            ))}
          </PickIsland>
        )
      })}
    </>
  )
}

function TagPicker({ at, on = [], one = false, what = 'Add a tag.', onPick, onClose }: {
  at: DOMRect
  /** The tags it has already: not offered. */ on?: string[]
  /** One tag is the answer (which tag to gather), never several. */ one?: boolean
  /** What picking does, the foot's bold words. */ what?: string
  onPick: (tags: string[]) => void
  /** Put away with nothing picked. */ onClose: () => void
}): React.JSX.Element {
  const all = useLive(haligtree.tags, [] as Awaited<ReturnType<typeof haligtree.tags>>)
  const [typed, setTyped] = useState('')
  // The keys go back to what had them, so the list or the words go on where they were.
  const before = useRef(document.activeElement)
  useEffect(() => {
    chime('open')
    return () => void (before.current instanceof HTMLElement && before.current.isConnected && before.current.focus({ preventScroll: true }))
  }, [])
  const read = readTyped(typed)
  const several = one ? [] : read.before
  const rows = tagPicks(all, read.word, [...on, ...several])
  const why = tagProblem(typed.split(/[\s,]+/).pop() ?? '')
  return (
    <PickerAt at={at} label="Add a tag" onClose={onClose}>
      <div data-tag-picker="">
        <Command loop shouldFilter={false} onKeyDown={(event) => {
          event.stopPropagation()
          if (event.key === 'Escape') (event.preventDefault(), onClose())
        }}>
          <CommandInput autoFocus value={typed} onValueChange={setTyped} placeholder="Find or make a tag…" />
          <CommandList data-note-side data-tag-pick-list="" className="mf-more" style={PICK_LIST}>
            {several.length > 0 && !read.word && (
              <CommandItem value="these" data-tag-these="" onSelect={() => onPick(several)}>
                <Plus aria-hidden className="size-3.5" /><span className="min-w-0 flex-1 truncate text-foreground">Add {several.map((tag) => `#${tag}`).join(' ')}</span>
              </CommandItem>
            )}
            <TagPickRows rows={rows} onPick={(tag) => onPick([...several, tag])} />
            {why ? <p role="status" data-tag-hint className="px-2 py-1.5 text-xs text-muted-foreground">{why}</p>
              : !rows.length && !several.length && <CommandEmpty>{read.word ? `#${read.word} is on it already` : 'No tags yet. Type a name to make one.'}</CommandEmpty>}
          </CommandList>
        </Command>
        <PickFoot what={what}>Type to find one, or a new name to make it.{!one && ' A space between adds several.'}</PickFoot>
      </div>
    </PickerAt>
  )
}

/** The quiet "+" that opens the picker beside itself. `words`: said beside it, where no tag yet says what the "+" adds. `start`: open at once, asked for by a key or another button. */
export function AddTag({ on, words = false, start = false, onPick, onClose }: { on: string[]; words?: boolean; start?: boolean; onPick: (tags: string[]) => void; /** Put away, picked from or not. */ onClose?: (picked: boolean) => void }): React.JSX.Element {
  const button = useRef<HTMLButtonElement>(null)
  const [at, setAt] = useState<DOMRect | null>(null)
  useLayoutEffect(() => { if (start && button.current) setAt(button.current.getBoundingClientRect()) }, [start])
  const close = (picked: boolean): void => (setAt(null), onClose?.(picked))
  const plus = (
    <button ref={button} type="button" data-tag-add aria-label="Add a tag" aria-haspopup="dialog" onClick={(event) => setAt(event.currentTarget.getBoundingClientRect())}
      className={`mf-hit relative flex h-6 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-full text-control text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground ${words ? 'pr-2.5 pl-[5px]' : 'w-6'}`}><Plus className="size-3.5" />{words && 'Add a tag'}</button>
  )
  return (
    <>
      {words ? plus : <Tip label="Add a tag">{plus}</Tip>}
      {at && <TagPicker at={at} on={on} onPick={(tags) => (close(true), onPick(tags))} onClose={() => close(false)} />}
    </>
  )
}

/** A row of tags on a page, under its name: with none yet, “Add a tag” stands its "+" on the page's own edge, the pill
 * it lights as you point hung out past it, as a note's “Add property” does. In a panel or a form it keeps its place. */
export const TAGS_ON_PAGE = 'mb-3 [&>[data-tag-add]:first-child]:-ml-[5px]'

/** The tags on a thing as chips, each with its ×, then the "+". */
export function TagRow({ tags, onAdd, onRemove, start, onClose, className = '' }: { tags: string[]; onAdd: (tags: string[]) => void; onRemove: (tag: string) => void; className?: string } & Pick<React.ComponentProps<typeof AddTag>, 'start' | 'onClose'>): React.JSX.Element {
  const all = useLive(haligtree.tags, [] as Awaited<ReturnType<typeof haligtree.tags>>)
  return (
    <div data-tag-chips="" className={`flex min-w-0 flex-wrap items-center gap-1.5 text-xs ${className}`}>
      {tags.map((one) => (
        <TagChip key={one} tag={one} color={all.find((other) => other.tag === one)?.color} className="group/tag">
          <button type="button" aria-label={`Take #${one} off`} onMouseDown={(event) => event.preventDefault()} onClick={() => onRemove(one)}
            className="relative after:absolute after:-inset-1 after:rounded-full shrink-0 flex size-4 cursor-pointer items-center justify-center rounded-full text-current opacity-50 transition-opacity group-hover/tag:opacity-100 hover:bg-background">
            <X className="size-3" />
          </button>
        </TagChip>
      ))}
      <AddTag on={tags} words={!tags.length} start={start} onPick={onAdd} onClose={onClose} />
    </div>
  )
}

type Asked = { what: string; at: DOMRect; answer: (tag: string | null) => void }
/** Mounted once in the main window: a menu's “Add a tag…” or “Gather a tag…”, asked with `askTag` (lib/ask-tag.ts). */
export function TagAsker(): React.JSX.Element | null {
  const [asked, setAsked] = useState<Asked | null>(null)
  useEffect(() => {
    const ask = (event: Event): void => {
      const { what, answer } = (event as CustomEvent<Omit<Asked, 'at'>>).detail
      setAsked({ what, answer, at: placeFor() })
    }
    window.addEventListener('haligtree:ask-tag', ask)
    return () => window.removeEventListener('haligtree:ask-tag', ask)
  }, [])
  if (!asked) return null
  const done = (tag: string | null): void => (setAsked(null), asked.answer(tag))
  return <TagPicker one at={asked.at} what={asked.what} onPick={([tag]) => done(tag)} onClose={() => done(null)} />
}
