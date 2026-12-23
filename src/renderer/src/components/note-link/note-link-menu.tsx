import { Fragment, forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react"
import type { SuggestionProps } from "@tiptap/suggestion"

import {
  createSuggestionRenderer,
  type SuggestionListHandle,
} from "@/components/suggestion/suggestion-renderer"
import { FilePlus } from "lucide-react"

import { EMBED_ASK, LINK_ASK, embedPluginKey, placePluginKey, saidByPluginKey, noteLinkPluginKey, tagPluginKey, wikiPluginKey, type NoteSuggestion } from "@/extensions/note-link"
import { listDirection, step, revealRow } from "@/lib/menu-keys"
import { realMove } from "@/lib/real-move"
import { TagIcon } from "@/components/haligtree/tag-icon"
import { TagPickRows } from "@/components/haligtree/tag-picker"
import { PickFoot } from "@/components/haligtree/picker-at"
import { Command, CommandList } from "@/components/ui/command"
import { type TagPick } from "@/lib/tag-picks"
import { hoverNote } from "@/components/haligtree/note-preview"
import { Kbd } from "@/components/haligtree/ui"
import { ShowMore, useShowMore } from "@/components/haligtree/show-more"

/** Rows drawn before “Show more”: a long note has a thousand lines to link to. */
const FEW = 60

/** A code like `H-85` typed: the rows say theirs, so it can be told which matched. */
const typingCode = (query = ""): boolean => /^[a-z]{1,3}-\d/i.test(query.trim())

/**
 * The note lists, `@`, `[[` and "Sync a note here": one look. What picking does,
 * said over the rows with a word that typing searches; each row its kind's
 * icon, its title and a quiet word to choose by (when it was last written
 * in). Codes stay out of sight unless one is typed, at the row's end, so every
 * title starts at the same left edge.
 */
export const NoteList = forwardRef<SuggestionListHandle, Pick<SuggestionProps<NoteSuggestion>, "items" | "command"> & { query?: string; ask?: string; stepIn?: (item: NoteSuggestion) => void; /** Tab takes the row too, as ↵ does: a name being finished (a quote's "- who"). */ tabPicks?: boolean }>(
  function NoteList({ items, command, query, ask, stepIn, tabPicks }, ref) {
    const [selected, setSelected] = useState(0)
    // Moving past the fold brings the row with it, as in the / menu.
    const selectedRef = useRef<HTMLButtonElement>(null)
    useEffect(() => {
      revealRow(selectedRef.current)
    }, [selected])
    useEffect(() => setSelected(0), [items])
    const open = useShowMore(items, FEW, items)
    // The arrows walk the whole list: a row past the fold comes out as they reach it.
    const shown = selected < open.shown.length ? open.shown : items.slice(0, selected + 1)

    useImperativeHandle(ref, () => ({
      onKeyDown: ({ event }) => {
        const direction = listDirection(event)
        if (direction) {
          setSelected((was) => step(was, direction, items.length))
          return true
        }
        // Into a note, to show one of its parts rather than all of it ("Sync a note here").
        const into = items[selected]
        if (stepIn && (event.key === "Tab" || event.key === "ArrowRight") && !event.shiftKey && into?.id && !into.make && into.blockIndex === undefined) {
          stepIn(into)
          return true
        }
        // ⌘↵ sends what is written, menu open or not: only a plain Return picks.
        if ((event.key === "Enter" || (tabPicks && event.key === "Tab" && !event.shiftKey)) && !event.metaKey && !event.ctrlKey && items[selected]) {
          command(items[selected])
          return true
        }
        return false
      },
    }))

    if (!items.length) return null

    return (
      // Says it takes Tab itself (a name finished, a note stepped into), so quick capture leaves Tab to it (windows/box.tsx).
      <div className="tiptap-slash-menu" data-note-picker={ask ? "" : undefined} data-takes-tab={tabPicks || stepIn ? "" : undefined}>
        <div className="tiptap-slash-menu-list mf-more" data-note-side>
          {ask ? (
            // Each part whole: with no room for both, how to use it goes under the question, never either one broken in two.
            <div className="tiptap-slash-menu-ask flex flex-wrap items-baseline justify-between gap-x-3 whitespace-nowrap">
              <span data-ask-what>{ask}</span>
              <span data-ask-how className="text-xs font-normal text-muted-foreground">{stepIn ? <>Type to search · <Kbd>⇥</Kbd> one part</> : "Type to search"}</span>
            </div>
          ) : null}
          {shown.map((item, index) => (
            <Fragment key={`${item.id}#${item.heading ?? ""}#${item.blockIndex ?? ""}#${item.makeKind ?? ""}`}>
              {item.group && item.group !== items[index - 1]?.group ? <div className="tiptap-slash-menu-group">{item.group}</div> : null}
              <button
                type="button"
                ref={index === selected ? selectedRef : undefined}
                data-make={item.make || undefined}
                className={index === selected ? "is-selected" : undefined}
                onMouseMove={(event) => realMove(event) && setSelected(index)}
                onClick={() => command(item)}
              >
                {/* A heading row is the heading: its note is the group above. */}
                {item.make ? item.icon ?? <FilePlus /> : item.heading || item.blockText ? null : item.icon ?? (item.group === 'Tags' ? <TagIcon tag={item.id} tint={item.tint} className="size-4" /> : null)}
                <span {...(item.id && !item.heading && !item.fileBlock && !["Tags", "Projects", "Folders", "Projects and folders"].includes(item.group ?? "") ? hoverNote(item.id.includes(":") ? item.id.slice(0, item.id.indexOf(":")) : "capture", item.id.includes(":") ? item.id.slice(item.id.indexOf(":") + 1) : item.id) : {})} className="tiptap-slash-menu-title tiptap-note-link-title" style={item.tint ? { color: item.tint } : undefined}>
                  {/* Where it sits, quieter than its name, as the folder picker draws a path. */}
                  {item.crumb && !item.make ? <span data-link-crumb className="text-muted-foreground">{item.crumb} › </span> : null}
                  {item.make ? item.makeSaid ?? `Make a new note \u201c${item.label}\u201d` : item.heading ? `# ${item.heading}` : item.blockText ? `${item.headingLine ? "#" : "¶"} ${item.blockText}` : item.label || "New note"}
                  {/* A character's work, after the name: "Paul Atreides · Dune". */}
                  {item.detail && !item.heading && !item.blockText ? <span data-link-detail className="text-muted-foreground"> · {item.detail}</span> : null}
                </span>
                {/* Quietly at the end: a tag's use count, a note's last edit, or its code when a code is typed. */}
                {(typingCode(query) && item.key && !item.heading && !item.blockText) || item.hint ? (
                  <span className="ml-auto shrink-0 pl-3 text-xs tabular-nums text-muted-foreground">{typingCode(query) && item.key && !item.heading && !item.blockText ? item.key : item.hint}</span>
                ) : null}
              </button>
            </Fragment>
          ))}
          <ShowMore total={items.length} shown={shown.length} few={FEW} onMore={open.onMore} onFewer={open.onFewer} />
        </div>
      </div>
    )
  }
)

type ListProps = Pick<SuggestionProps<NoteSuggestion>, "items" | "command" | "query" | "editor" | "range">
/** A note list that says over its rows what picking does. */
const Asking = (ask: string) =>
  forwardRef<SuggestionListHandle, ListProps>(function AskingList(props, ref) {
    // "Sync a note here": ⇥ (or →) on a note lists its headings and paragraphs, to show one alone.
    const stepIn = ask === EMBED_ASK ? (item: NoteSuggestion) => void props.editor.chain().focus().insertContentAt(props.range, `[[${item.label}#`).run() : undefined
    return <NoteList ref={ref} items={props.items} command={props.command} query={props.query} ask={ask} stepIn={stepIn} />
  })

export const noteLinkRenderer = createSuggestionRenderer(Asking(LINK_ASK), noteLinkPluginKey)
/** "#" in the words: the one tag picker's rows and foot (tag-picker.tsx), the words themselves being its field. */
export const tagRenderer = createSuggestionRenderer(forwardRef<SuggestionListHandle, ListProps>(function TagMenu({ items, command }, ref) {
  const [selected, setSelected] = useState(items[0]?.id ?? "")
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => setSelected(items[0]?.id ?? ""), [items])
  useEffect(() => revealRow(box.current?.querySelector('[data-selected="true"]')), [selected])
  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      const at = items.findIndex((one) => one.id === selected)
      const direction = listDirection(event)
      if (direction && items.length) {
        setSelected(items[step(Math.max(0, at), direction, items.length)].id)
        return true
      }
      if (event.key !== "Enter" || event.metaKey || event.ctrlKey || !items[at]) return false
      command(items[at])
      return true
    },
  }))
  if (!items.length) return null
  return (
    <div ref={box} data-tag-menu="" className="tiptap-slash-menu p-1.5">
      <Command shouldFilter={false} value={selected} onValueChange={setSelected} className="min-h-0 bg-transparent">
        <CommandList data-note-side className="mf-more max-h-none min-h-0">
          <TagPickRows rows={items.map((one) => ({ tag: one.id, island: one.group as TagPick["island"], count: Number(one.hint), color: one.color }))} onPick={(tag) => command(items.find((one) => one.id === tag)!)} />
        </CommandList>
      </Command>
      <PickFoot what="Add a tag.">Type on to find one, or to make it.</PickFoot>
    </div>
  )
}), tagPluginKey)
// ">" in quick capture: its projects or folders, Tab or ↵ taking one, as "#" takes a tag (lib/place-rows.tsx).
export const placeRenderer = createSuggestionRenderer(forwardRef<SuggestionListHandle, ListProps>(function PlaceList(props, ref) {
  return <NoteList ref={ref} items={props.items} command={props.command} query={props.query} tabPicks />
}), placePluginKey)
// A quote's "- who, where": the people and works in the book, Tab or ↵ taking the whole name (lib/source-rows.tsx).
export const saidByRenderer = createSuggestionRenderer(forwardRef<SuggestionListHandle, ListProps>(function SaidByList(props, ref) {
  return <NoteList ref={ref} items={props.items} command={props.command} query={props.query} tabPicks />
}), saidByPluginKey)
export const wikiRenderer = createSuggestionRenderer(Asking(LINK_ASK), wikiPluginKey)
// "Sync a note here": Escape takes the unfinished `[[name` with it, as it would a lone `/`.
export const embedRenderer = createSuggestionRenderer(Asking(EMBED_ASK), embedPluginKey, { dropOnEscape: true })
