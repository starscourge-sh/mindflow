import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"

import { Branches } from "@/components/haligtree/branches"
import { Highlight, useChosen, useFluidHover } from "@/components/haligtree/glide"
import { refuse, Tip, toast } from "@/components/haligtree/ui"
import { ChevronDown, ChevronRight, ChevronUp, Copy, Link } from "@/components/ui/icons"
import { chime } from "@/lib/sound"
import { keySaid } from "@/lib/keys"
import { EASE, glideWay, spring, still } from "@/lib/motion"
import { plural } from "../../../../main/dates"

/**
 * A code block's JSON drawn as a tree you read at a glance (work list 321, the owner's uiarc.dev reference): each
 * row `key: value`, an object or a list folded to one line that says what is in it, the top level open and every
 * deeper level folded, so a long paste takes a few lines and not a page. A view only: nothing here ever changes the
 * note's words (code-block-node-view.ts keeps the code underneath, and "Code" in the block's header edits it).
 */

type Kind = "object" | "array" | "string" | "number" | "boolean" | "null"
type Entry = { path: string; name: string; index: boolean; kind: Kind; value: unknown; kids: string[]; parent: string; at: number }

/** Rows shown under an open object or list before a "Show more" row: a 2,000-item list draws 50 rows, not 2,000. */
const PAGE = 50
/** The search field shows only on a tree this big (rows in all, folded or not). */
const SEARCHED = 20
/** Hits looked for at most, so a search over a huge paste stays quick. */
const MOST_HITS = 2000

const kindOf = (value: unknown): Kind =>
  value === null ? "null" : Array.isArray(value) ? "array" : typeof value === "object" ? "object" : typeof value === "string" ? "string" : typeof value === "number" ? "number" : "boolean"
const BARE = /^[A-Za-z_$][\w$]*$/
/** A row's path as code reaches it: `customer.email`, `items[0].sku`, `["odd key"]`. */
const pathOf = (parent: string, name: string, index: boolean): string =>
  index ? `${parent}[${name}]` : BARE.test(name) ? (parent ? `${parent}.${name}` : name) : `${parent}[${JSON.stringify(name)}]`
const isOpenable = (entry: Entry): boolean => entry.kids.length > 0

/** Every row of the JSON by its path, read once per text; the top (`""`) holds the first level. */
function entriesOf(value: object): Map<string, Entry> {
  const all = new Map<string, Entry>()
  const walk = (path: string, name: string, index: boolean, one: unknown, parent: string, at: number): void => {
    const kind = kindOf(one)
    const entry: Entry = { path, name, index, kind, value: one, kids: [], parent, at }
    all.set(path, entry)
    if (kind === "array") (one as unknown[]).forEach((item, k) => entry.kids.push(walkTo(path, String(k), true, item, k)))
    else if (kind === "object") Object.entries(one as object).forEach(([key, item], k) => entry.kids.push(walkTo(path, key, false, item, k)))
  }
  const walkTo = (parent: string, name: string, index: boolean, one: unknown, at: number): string => {
    const path = pathOf(parent, name, index)
    walk(path, name, index, one, parent, at)
    return path
  }
  walk("", "", false, value, "", 0)
  return all
}

/** What a row holds, in words: "object, 5 keys", "array, 3 items", "string". */
const kindWords = (entry: Entry): string =>
  entry.kind === "object" ? `object, ${count(entry.kids.length, "key")}` : entry.kind === "array" ? `array, ${count(entry.kids.length, "item")}` : entry.kind
const count = (n: number, word: string): string => plural(n, word)
/** A value as it is copied: words as they are, anything else as JSON. */
const copied = (entry: Entry): string => (entry.kind === "string" ? (entry.value as string) : JSON.stringify(entry.value, null, 2))

const copy = (text: string, said: string): void =>
  void navigator.clipboard.writeText(text).then(() => (chime("copy"), toast(said)), () => refuse("Could not copy it: the clipboard said no"))
const copyValue = (entry: Entry): void => copy(copied(entry), entry.kind === "object" || entry.kind === "array" ? `Copied ${entry.path || "the whole JSON"} as JSON` : "Value copied")
const copyPath = (entry: Entry): void => copy(entry.path, `Path copied: ${entry.path}`)

/** The key of a "Show more" row under `parent`. */
const MORE = "\u0000more:"

export const JsonTree = memo(function JsonTree({ value, onLeave, wake, onLaid }: { value: object; /** Esc: back to the note, the block picked. */ onLeave: () => void
  /** Raised when "Tree" is picked: the keys come to the tree's row. */ wake: number
  /** Told once each drawing is laid out, before it is painted: the block glides to its new height then. */ onLaid: () => void }): React.JSX.Element {
  useLayoutEffect(onLaid)
  const entries = useMemo(() => entriesOf(value), [value])
  const top = entries.get("")!
  const [open, setOpen] = useState<Set<string>>(() => new Set())
  const [pages, setPages] = useState<Map<string, number>>(() => new Map())
  const [chosen, setChosen] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [hit, setHit] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const searchShown = entries.size - 1 > SEARCHED
  const field = useRef<HTMLInputElement>(null)
  // Moved by the keys, the focus follows the chosen row once it is drawn.
  const keyed = useRef(false)

  // A search: every row whose key or plain value holds the words, and the rows above each, opened to show it.
  const q = query.trim().toLowerCase()
  const hits = useMemo(() => {
    if (!q) return []
    const found: string[] = []
    for (const entry of entries.values()) {
      if (!entry.path) continue
      const plain = entry.kind !== "object" && entry.kind !== "array" ? String(entry.value).toLowerCase() : ""
      if ((!entry.index && entry.name.toLowerCase().includes(q)) || plain.includes(q)) found.push(entry.path)
      if (found.length >= MOST_HITS) break
    }
    return found
  }, [entries, q])
  const hitSet = useMemo(() => new Set(hits), [hits])
  // Opened for the search, and each page long enough to reach its hit, without touching what you folded yourself.
  const { searchOpen, searchPages } = useMemo(() => {
    const opened = new Set<string>()
    const reach = new Map<string, number>()
    for (const path of hits) {
      let at = entries.get(path)!
      while (at.path) {
        const parent = entries.get(at.parent)!
        reach.set(parent.path, Math.max(reach.get(parent.path) ?? 0, at.at + 1))
        if (parent.path) opened.add(parent.path)
        at = parent
      }
    }
    return { searchOpen: opened, searchPages: reach }
  }, [entries, hits])
  const isOpen = (path: string): boolean => !path || open.has(path) || searchOpen.has(path)
  const shownOf = (path: string): number => Math.max(pages.get(path) ?? PAGE, searchPages.get(path) ?? 0)

  // The rows on show, in order: what the arrow keys walk.
  const rows = useMemo(() => {
    const out: string[] = []
    const walk = (path: string): void => {
      const entry = entries.get(path)!
      const shown = shownOf(path)
      for (const kid of entry.kids.slice(0, shown)) {
        out.push(kid)
        if (isOpenable(entries.get(kid)!) && isOpen(kid)) walk(kid)
      }
      if (entry.kids.length > shown) out.push(MORE + path)
    }
    walk("")
    return out
  }, [entries, open, pages, searchOpen, searchPages])

  // A row that is gone (its parent folded, the text changed) leaves nothing chosen.
  const here = chosen && rows.includes(chosen) ? chosen : null

  useEffect(() => {
    if (!keyed.current || !here) return
    keyed.current = false
    box.current?.querySelector<HTMLElement>(`[data-json-path="${CSS.escape(here)}"]`)?.focus()
  }, [here, rows])
  useEffect(() => {
    if (wake) box.current?.querySelector<HTMLElement>('[data-json-row][tabindex="0"]')?.focus()
  }, [wake])

  // Enter in the search brings the next hit into sight, the keys staying in the field.
  useEffect(() => {
    if (!q || !hits[hit]) return
    box.current?.querySelector<HTMLElement>(`[data-json-path="${CSS.escape(hits[hit])}"]`)?.scrollIntoView({ block: "nearest", behavior: glideWay() })
  }, [hit, q])

  const fold = (path: string, to: boolean): void => {
    if (isOpen(path) === to || !path) return
    chime("tap")
    setOpen((was) => {
      const next = new Set(was)
      if (to) next.add(path)
      else next.delete(path)
      return next
    })
    // Folded while the search held it open: let the search go, or it would stay open under your hand.
    if (!to && searchOpen.has(path)) setQuery("")
  }
  const more = (path: string): void => {
    chime("tap")
    setPages((was) => new Map(was).set(path, shownOf(path) + PAGE * 4))
  }
  const choose = (path: string, byKey = false): void => {
    keyed.current = byKey
    setChosen(path)
  }
  const every = (to: boolean): void => {
    chime("tap")
    setQuery("")
    setOpen(to ? new Set([...entries.values()].filter((entry) => entry.path && isOpenable(entry)).map((entry) => entry.path)) : new Set())
  }

  const onKey = (event: React.KeyboardEvent): void => {
    const target = event.target as HTMLElement
    if (target === field.current) {
      if (event.key === "Escape") {
        event.preventDefault()
        event.stopPropagation()
        if (query) setQuery("")
        else onLeave()
      } else if (event.key === "Enter" && hits.length) {
        event.preventDefault()
        const next = (hit + (event.shiftKey ? hits.length - 1 : 1)) % hits.length
        setHit(next)
        chime("tap")
        setChosen(hits[next])
      } else if (event.key === "ArrowDown" && rows.length) {
        event.preventDefault()
        choose(here ?? (hits[0] && rows.includes(hits[0]) ? hits[0] : rows[0]), true)
      }
      return
    }
    // The chosen row, or else the one the keys are on (the first, as "Tree" hands them over).
    const current = here ?? target.closest<HTMLElement>("[data-json-row]")?.dataset.jsonPath ?? null
    const at = current ? rows.indexOf(current) : -1
    const entry = current ? entries.get(current) : undefined
    const more_ = current?.startsWith(MORE) ? current.slice(MORE.length) : null
    const key = keySaid(event)
    const copying = !!entry && key.toLowerCase() === "c" && event.metaKey && !window.getSelection()?.toString()
    if (!["ArrowDown", "ArrowUp", "Home", "End", "ArrowRight", "ArrowLeft", "Enter", " ", "Escape"].includes(key) && !(key === "/" && searchShown) && !copying) return
    event.preventDefault()
    event.stopPropagation()
    if (copying) {
      if (event.shiftKey) copyPath(entry)
      else copyValue(entry)
    } else if (key === "Escape") onLeave()
    else if (key === "/") field.current?.focus()
    else if (!rows.length) return
    else if (key === "ArrowDown") choose(rows[Math.min(rows.length - 1, at + 1)], true)
    else if (key === "ArrowUp") {
      if (at <= 0 && searchShown) field.current?.focus()
      else choose(rows[Math.max(0, at - 1)], true)
    } else if (key === "Home") choose(rows[0], true)
    else if (key === "End") choose(rows[rows.length - 1], true)
    else if (key === "ArrowRight") {
      if (!entry || !isOpenable(entry)) return
      if (isOpen(entry.path)) return choose(entry.kids[0], true)
      choose(entry.path, true)
      fold(entry.path, true)
    } else if (key === "ArrowLeft") {
      if (entry && isOpenable(entry) && isOpen(entry.path)) {
        choose(entry.path, true)
        fold(entry.path, false)
      } else if (entry?.parent) choose(entry.parent, true)
      else if (more_) choose(more_, true)
    } else if (more_ !== null) more(more_)
    else if (entry && isOpenable(entry)) {
      choose(entry.path, true)
      fold(entry.path, !isOpen(entry.path))
    }
  }

  const hover = useFluidHover(box, { items: "[data-json-row]" })
  const lit = useChosen(box, "[data-json-row][data-chosen]", `${here}:${rows.length}`)
  const footEntry = here && !here.startsWith(MORE) ? entries.get(here)! : top

  const row = (path: string): React.JSX.Element => {
    if (path.startsWith(MORE)) {
      const parent = entries.get(path.slice(MORE.length))!
      const left = parent.kids.length - shownOf(parent.path)
      return (
        <div key={path} role="treeitem" data-json-row data-json-path={path} data-json-more data-chosen={here === path || undefined} tabIndex={here === path ? 0 : -1}
          className="mf-json-row mf-json-more" onClick={() => (choose(path), more(parent.path))}>
          <span className="mf-json-fold" />
          <span>Show {Math.min(left, PAGE * 4).toLocaleString()} more <span className="mf-json-count">of {left.toLocaleString()}</span></span>
        </div>
      )
    }
    const entry = entries.get(path)!
    const openable = isOpenable(entry)
    const opened = openable && isOpen(path)
    return (
      <div key={path} role="treeitem" data-json-row data-json-path={path} aria-expanded={openable ? opened : undefined} aria-selected={here === path}
        data-chosen={here === path || undefined} data-hit={hitSet.has(path) || undefined} tabIndex={here === path || (!here && rows[0] === path) ? 0 : -1}
        className="mf-json-row" onClick={() => (choose(path), openable && fold(path, !opened))}>
        <span className="mf-json-fold">{openable && <ChevronRight aria-hidden className={`size-3 transition-[rotate] duration-80 ${opened ? "rotate-90" : ""}`} />}</span>
        <span className={entry.index ? "mf-json-index" : "mf-json-key"}>{entry.name}</span>
        <span className="mf-json-colon">:</span>
        <Value entry={entry} opened={opened} entries={entries} />
        <span className="mf-json-acts">
          <Tip label="Copy value  ⌘C">
            <button type="button" tabIndex={-1} aria-label="Copy value" onClick={(event) => (event.stopPropagation(), choose(path), copyValue(entry))}><Copy className="size-3.5" /></button>
          </Tip>
          <Tip label="Copy path  ⇧⌘C">
            <button type="button" tabIndex={-1} aria-label="Copy path" onClick={(event) => (event.stopPropagation(), choose(path), copyPath(entry))}><Link className="size-3.5" /></button>
          </Tip>
        </span>
      </div>
    )
  }

  /** One level's rows, the rows under each open one hung off its own trunk, gliding open and shut. */
  const level = (path: string): React.JSX.Element[] => {
    const entry = entries.get(path)!
    const shown = shownOf(path)
    const out: React.JSX.Element[] = []
    for (const kid of entry.kids.slice(0, shown)) {
      out.push(row(kid))
      const child = entries.get(kid)!
      if (!isOpenable(child)) continue
      out.push(
        <AnimatePresence key={`${kid}:in`} initial={false}>
          {isOpen(kid) && (
            <motion.div data-no-twig="" className="overflow-hidden"
              initial={still() ? { opacity: 0 } : { height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1, transitionEnd: { overflow: "visible" } }}
              exit={still() ? { opacity: 0 } : { height: 0, opacity: 0, overflow: "hidden" }} transition={{ duration: 0.18, ease: EASE }}>
              <Branches className="mf-json-level">{level(kid)}</Branches>
            </motion.div>
          )}
        </AnimatePresence>
      )
    }
    if (entry.kids.length > shown) out.push(row(MORE + path))
    return out
  }

  return (
    <div className="mf-json" data-json-tree="" data-own-keys="" onKeyDown={onKey}>
      {searchShown && (
        <div className="mf-json-search">
          <input ref={field} data-json-search value={query} spellCheck={false} placeholder="Search keys and values" aria-label="Search keys and values"
            onChange={(event) => (setQuery(event.target.value), setHit(0))} />
          {q && <span className="mf-json-count" data-json-hits>{hits.length ? `${Math.min(hit + 1, hits.length)} of ${hits.length.toLocaleString()}` : "None"}</span>}
          <Tip label="Unfold all">
            <button type="button" aria-label="Unfold all" onClick={() => every(true)}><ChevronDown className="size-3.5" /></button>
          </Tip>
          <Tip label="Fold all">
            <button type="button" aria-label="Fold all" onClick={() => every(false)}><ChevronUp className="size-3.5" /></button>
          </Tip>
        </div>
      )}
      <div ref={box} role="tree" aria-label="JSON" className="mf-json-rows relative isolate" {...hover.handlers}>
        <Highlight chosen={lit} travel={spring.fast} className="rounded-sm bg-accent" />
        <Highlight light={hover.light} />
        {level("")}
      </div>
      <div className="mf-json-foot" data-json-foot="">
        <span className="mf-json-foot-path">{footEntry.path || "Top level"}</span>
        <span className="mf-json-count">{kindWords(footEntry)}</span>
        {footEntry.path && (
          <Tip label="Copy path">
            <button type="button" aria-label="Copy path" onClick={() => copyPath(footEntry)}><Link className="size-3.5" /></button>
          </Tip>
        )}
      </div>
    </div>
  )
})

/** A row's value: a word or number in its colour; an object or list folded to what is in it, open to its count. */
function Value({ entry, opened, entries }: { entry: Entry; opened: boolean; entries: Map<string, Entry> }): React.JSX.Element {
  if (entry.kind === "string") {
    const words = entry.value as string
    return <span className="mf-json-string" title={words.length > 40 ? words : undefined}>&quot;{words}&quot;</span>
  }
  if (entry.kind === "number") return <span className="mf-json-number">{String(entry.value)}</span>
  if (entry.kind === "boolean") return <span className="mf-json-boolean">{String(entry.value)}</span>
  if (entry.kind === "null") return <span className="mf-json-null">null</span>
  const object = entry.kind === "object"
  const n = entry.kids.length
  const counted = <span className="mf-json-count">{count(n, object ? "key" : "item")}</span>
  if (!n) return <span className="mf-json-summary">{object ? "{ }" : "[ ]"}</span>
  if (opened) return counted
  // Folded: the first few keys of an object, as a glance at what it holds; a list says only how long it is.
  const peek = object ? entry.kids.slice(0, 3).map((kid) => entries.get(kid)!.name).join(", ") + (n > 3 ? ", …" : "") : "…"
  return (
    <>
      <span className="mf-json-summary">{object ? `{ ${peek} }` : `[${peek}]`}</span>
      {counted}
    </>
  )
}
