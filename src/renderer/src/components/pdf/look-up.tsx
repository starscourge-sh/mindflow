import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { openReader } from "@/lib/reader-here"
import { BookOpen, Gem } from "lucide-react"
import { openArticle } from "./pdf-reader"
import { call, haligtree } from "@/lib/haligtree"
import { toast } from "@/components/haligtree/ui"
import { notes, writeMeaning } from "@/lib/notes"
import { said } from "@/lib/host"
import { FLOAT } from "@/lib/float"
import { cn } from "@/lib/cn"
import { Orb } from "@/components/haligtree/orb"
import { canSplit, openAside } from "@/lib/split"
import type { Answer } from "../../../../main/define"
import { quoted } from '../../../../main/clip'
import { pauseLine, wikiMeaning } from '@/lib/wiki'

/** Two to four words, as a phrase is picked: what WordNet is asked for (one word goes to the dictionary). */
export const PHRASE = /^\p{L}[\p{L}'-]*(?:\s+\p{L}[\p{L}'-]*){1,3}$/u
/** One to three words: a term, which the selection bar offers to look up ("Ebbinghaus bug"). */
export const TERM = /^\p{L}[\p{L}'-]{1,40}(?:\s+\p{L}[\p{L}'-]{0,40}){0,2}$/u

/** The word already in your library: its Lookup (since when), else a gem by that name. */
/** Both are notes: `gem` says a note marked to remember from a Lookup. */
type Known = { type: "capture"; gem: boolean; id: string; title: string; since: string } | null

/** "12 Oct", with the year when it is not this one. */
const dayOf = (at: string): string => {
  const day = new Date(at)
  return day.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(day.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) })
}

/** `near`: no article by the words asked, so the closest title Wikipedia's search found (main/pdf-highlights.ts). */
type Wiki = { title: string; description: string; extract: string; url: string; picture?: string | null; near?: true } | { missing: true } | { offline: true } | { failed: true } | { resting: number } | null

/** Where the words were looked up: said on the Lookup kept, with a link back to the very place. */
export type LookedUpIn = { where: string; link: string; sentence?: string; /** From a PDF: the book alone, and the page, kept apart so the book is one source. */ source?: string; page?: number; /** The note it was looked up in, when it was: the Lookup points back to it. */ origin?: string | null }

/**
 * Picked words looked up where they sit, as a reader's Look Up is: the word
 * as a headword with its meaning, then Wikipedia's summary of the article it
 * names under a hairline. One "Keep" keeps both together as a Lookup, said
 * where it was looked up; then "Why keep this?" asks one line, in place.
 */
export function LookUpCard({ words, at, inside, from, range, put, onClose }: { words: string; at: { x: number; /** The foot of the words, and their top. */ y: number; top?: number }; /** The page the words are on, its two edges in the same terms as `at`: the card stays over it. */ inside?: { left: number; right: number }; from: LookedUpIn; /** Where the words sit on the page; else the words picked as the card opens. */ range?: Spot; /** In a note: the meaning put under the line, set apart as the app's words; gives back its undo. */ put?: (text: string) => () => void; onClose: () => void }): React.JSX.Element {
  const one = /^\p{L}[\p{L}'-]{1,40}$/u.test(words)
  // A phrase WordNet holds ("dry run", "rule of thumb", "ad hoc"): its meaning from there, as a word's is from the dictionary.
  const phrase = !one && PHRASE.test(words)
  const [meaning, setMeaning] = useState<Answer | "looking">(one || phrase ? "looking" : null)
  const [wiki, setWiki] = useState<Wiki | "looking">("looking")
  // Wikipedia's meaning, as a word's empty "Meaning or answer" is offered it: the same two sentences (lib/wiki.ts).
  const [wikiText, setWikiText] = useState("")
  // Kept: the Lookup made, and whether its "why" is still being asked.
  const [kept, setKept] = useState<{ id: string; asking: boolean } | null>(null)
  const [why, setWhy] = useState("")
  // Looked up inside a Term that has no meaning yet: this one can be its meaning (owner 28 Nov, "how do i include it in the note?").
  const [term, setTerm] = useState<{ id: string; title: string } | null>(null)
  const [used, setUsed] = useState(false)
  const card = useRef<HTMLDivElement>(null)
  // Under the words, over the page they are on: never past its edge onto the sidebar (13 Dec sheets: "quiet" opened over
  // the Questions and Gems rows), a page narrower than the card having it centred. Over the words instead where there is
  // more room there, and never taller than its room: a word near the foot of a book's page opened a card half out of
  // the window, and one near the right edge of an article or an EPUB ran past the pane (22 Dec).
  const [place, setPlace] = useState<React.CSSProperties>({ top: at.y + 8, opacity: 0 })
  useLayoutEffect(() => {
    const el = card.current
    const holder = el?.offsetParent
    if (!el || !holder) return
    const low = inside ? inside.left : 8
    const high = (inside ? inside.right : holder.clientWidth - 8) - el.offsetWidth
    const words = at.top ?? at.y - 24
    const under = holder.scrollTop + holder.clientHeight - at.y - 16
    const over = words - holder.scrollTop - 16
    const most = parseFloat(getComputedStyle(el).maxHeight)
    const up = under < most && over > under
    setPlace({
      left: high < low ? (low + high) / 2 : Math.min(high, Math.max(low, at.x - el.offsetWidth / 2)),
      top: up ? words - 8 : at.y + 8,
      translate: up ? "0 -100%" : undefined,
      maxHeight: Math.min(most, up ? over : under)
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useLooked(range)
  useEffect(() => {
    let live = true
    const origin = from.origin
    // A term still asked: no "Meaning or answer" yet.
    if (origin) void window.api.captures.get(origin).then((note) => {
      if (live && note?.kind === "word" && note.lookup === "asked") setTerm({ id: origin, title: note.title || words })
    }, () => undefined)
    return () => void (live = false)
  }, [from.origin, words])
  useEffect(() => {
    let live = true
    if (phrase) void haligtree.defineWord(words).then((entry) => {
      const sense = entry?.senses[0]
      if (live) setMeaning(sense ? { found: { word: entry!.word, phonetic: "", audio: "", part: sense.pos, definition: sense.gloss, example: "" } } : null)
    }, () => live && setMeaning({ failed: true }))
    if (one) void call<Answer>("define", words).then((answer) => live && setMeaning(answer), () => live && setMeaning({ failed: true }))
    void call<Wiki>("wiki", words).then((answer) => live && setWiki(answer), () => live && setWiki({ failed: true }))
    void wikiMeaning(words).then((one) => live && setWikiText(one?.text ?? ""))
    return () => void (live = false)
  }, [words, one, phrase])
  useEffect(() => {
    // Esc puts the card away before the page under it hears the key (a note would take it as its own);
    // in "Why keep this?" it only ends the asking, as the field says.
    // Not skipped when the page saw the key first: the PDF reader takes Esc for its own selection, and the card stayed up
    // (10 Nov). A press anywhere off the card puts it away too, wherever it is drawn (the readers draw their own).
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || (event.target instanceof Element && event.target.closest(".look-up input, .look-up [role=menu]"))) return
      event.preventDefault()
      event.stopPropagation()
      onClose()
    }
    const away = (event: Event): void => void (!(event.target as Element | null)?.closest?.(".look-up") && onClose())
    // Scrolling the page puts it away too: the words it points at have moved (10 Nov). Its own list scrolling keeps it.
    window.addEventListener("keydown", onKey, true)
    window.addEventListener("pointerdown", away, true)
    window.addEventListener("wheel", away, { capture: true, passive: true })
    return () => (window.removeEventListener("keydown", onKey, true), window.removeEventListener("pointerdown", away, true), window.removeEventListener("wheel", away, true))
  }, [onClose])

  const found = meaning !== "looking" && meaning && "found" in meaning ? meaning.found : null
  const page = wiki !== "looking" && wiki && "extract" in wiki ? wiki : null
  // Already in your library: said under the headword, and Keep adds this place to it rather than a second Lookup.
  const [known, setKnown] = useState<Known>(null)
  // The closest article is not the words' own: the headword, Keep and the library's check stay on the words asked.
  const named = found || !page || page.near ? words : page.title
  const heldSince = !known ? "" : known.gem ? "Kept as a gem" : `In your Lookups since ${dayOf(known.since)}`
  const pageTitle = page && !page.near ? page.title : undefined
  useEffect(() => {
    let live = true
    void call<Known>("word:known", [words, ...(pageTitle ? [pageTitle] : [])]).then((one) => live && setKnown(one))
    return () => void (live = false)
  }, [words, pageTitle])
  const lookup = known && !known.gem ? known : null

  /** Seen again somewhere new: where, and the sentence round it, added to the same Lookup (the commonplace book's moment). */
  const addPlace = async (id: string): Promise<void> => {
    const had = await window.api.captures.get(id)
    const body = (had?.body ?? { type: "doc", content: [] }) as { type: string; content?: unknown[] }
    const text = (value: string, link?: string): Record<string, unknown> => ({ type: "text", text: value, ...(link ? { marks: [{ type: "link", attrs: { href: link } }] } : {}) })
    // The day and the place are the app's words, set apart as its quiet caption (saidFrom); the sentence is what was read.
    const place = [
      { type: "paragraph", attrs: { saidFrom: true }, content: [text(`Met again ${dayOf(new Date().toISOString())}`), ...(from.where ? [text(" in "), text(from.where, from.link || undefined)] : [])] },
      ...(from.sentence ? [{ type: "blockquote", content: [{ type: "paragraph", content: [text(from.sentence)] }] }] : []),
    ]
    await window.api.captures.save(id, { body: { ...body, content: [...(body.content ?? []), ...place] } })
    setKept({ id, asking: true })
    said(`Added this place to ${quoted(known!.title, 80)}`, true, { type: "capture", id, title: known!.title }, { cue: "saved" })
  }

  /** Kept as one Lookup: the word, its meaning and Wikipedia's summary together, where it was looked up (and the sentence round it). */
  const keep = async (): Promise<void> => {
    if (lookup) return addPlace(lookup.id)
    // Neither knows it (a question, a name): kept as asked, to answer when you find it.
    if (!found && !page) {
      const id = await window.api.captures.create({ kind: "word", body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: words }] }] }, markdown: words, ...(from.origin ? { origin: from.origin } : {}) })
      setKept({ id, asking: true })
      return said(`Kept in Lookups: ${quoted(words, 80)}, to answer later`, true, { type: "capture", id, title: words }, { cue: "saved" })
    }
    const word = named
    const text = (value: string, link?: string): Record<string, unknown> => ({ type: "text", text: value, ...(link ? { marks: [{ type: "link", attrs: { href: link } }] } : {}) })
    // The words hold only what was read: the name and the sentence it was found in (owner 28 Nov, "we need to
    // gracefully handle these cases"). Where it came from is its source and page (properties, the margin's card and
    // "More from this source"); the meaning is its "Meaning or answer", said once. Wikipedia's words, when they are
    // not the meaning, and its licence, go as the app's quiet caption, set apart from the person's words.
    const credit = page ? [text("From "), text(page.near ? `Wikipedia, closest: ${page.title}` : "Wikipedia", page.url), text(", CC BY-SA")] : []
    const body = {
      type: "doc",
      content: [
        { type: "paragraph", content: [text(word)] },
        ...(from.sentence ? [{ type: "blockquote", content: [{ type: "paragraph", content: [text(from.sentence)] }] }] : []),
        ...(page ? [{ type: "paragraph", attrs: { saidFrom: true }, content: found ? [text(`${page.extract} `), ...credit] : [text("Its meaning: "), ...credit] }] : []),
      ],
    }
    // From a PDF the book is its source and the page its place, never one source per page.
    const id = await window.api.captures.create({ kind: "word", title: word, body, medium: from.source || from.where || undefined, ...(from.origin ? { origin: from.origin } : {}) })
    // Its meaning in its "Meaning or answer", where a term's meaning lives; its words stay the person's (the owner, 19 Dec).
    if (meaningText) await notes.setField("captures", id, "definition", meaningText)
    if (from.page) await notes.setField("captures", id, "location", String(from.page))
    if (found?.example) await notes.setField("captures", id, "example", found.example)
    setKept({ id, asking: true })
    said(`Kept in Lookups: ${quoted(word, 80)}`, true, { type: "capture", id, title: word }, { cue: "saved" })
  }
  const done = (): void => setKept((now) => now && { ...now, asking: false })

  // The meaning as one line: the dictionary's (or WordNet's, for a phrase), else Wikipedia's summary.
  const meaningText = found ? found.definition : page ? wikiText : ""
  const useAsMeaning = (): void => {
    if (!term) return
    const id = term.id
    void writeMeaning(id, meaningText, `${quoted(term.title, 60)} has its meaning`).then((done) => {
      if (!done) return
      setUsed(true)
      onClose()
    })
  }
  const putInNote = (): void => {
    if (!put) return
    const from = found ? (found.source === "web" ? "a dictionary" : phrase ? "WordNet" : "the Mac's dictionary") : page?.near ? `Wikipedia's ${quoted(page.title, 80)}, the closest article` : "Wikipedia"
    const undo = put(`${named}${found?.part ? ` (${found.part})` : ""}: ${meaningText} From ${from}.`)
    setUsed(true)
    toast("The meaning is under the line", undo)
    onClose()
  }

  return (
    <div
      ref={card}
      className={cn("look-up", FLOAT)}
      role="dialog"
      aria-label={`Look up ${quoted(words, 80)}`}
      style={place}
      // A press on a button keeps the note's selection where it was; anywhere else on the card selects its words to copy.
      onMouseDown={(event) => void ((event.target as Element).closest?.("button, a") && event.preventDefault())}
    >
      {/* The word itself, as a dictionary prints it. */}
      <h3 className="look-up-headword">{named}</h3>
      {known && !kept && (
        // A link to it, as rows open: click in the page, ⌥-click to the side.
        <button
          type="button"
          className="look-up-known"
          data-look-known={known.type}
          // No tip: one over the headword would hide the word it is about.
          aria-label={`${heldSince}. ${canSplit() ? "Open it. ⌥-click opens it to the side" : "Open it"}`}
          onClick={(event) => (event.altKey && canSplit() ? openAside(known.type, known.id) : openReader(known.type, known.id), onClose())}
        >
          {heldSince}
        </button>
      )}
      {(one || phrase) &&
        (meaning === "looking" ? (
          <p className="look-up-waiting"><Orb label="Opening the dictionary…" /></p>
        ) : found ? (
          <div className="look-up-dictionary" data-look="dictionary">
            {found.part && <p className="look-up-part">{found.part}</p>}
            <p className="look-up-meaning">{found.definition}</p>
            {found.example && <p className="look-up-example">{found.example}</p>}
          </div>
        ) : (
          <p className="look-up-quiet" data-look="dictionary">
            {meaning && "offline" in meaning ? "This Mac is offline, so the dictionary could not be asked." : meaning && "failed" in meaning ? "The dictionary did not answer just now." : meaning && "miss" in meaning && meaning.fix ? `Not in the dictionary. Did you mean ${quoted(meaning.fix, 80)}?` : "Not in the dictionary."}
          </p>
        ))}
      <hr className="look-up-rule" />
      {wiki === "looking" ? (
        <p className="look-up-waiting"><Orb label="Asking Wikipedia…" /></p>
      ) : page ? (
        <div className="look-up-wiki" data-look="wikipedia" data-look-near={page.near ? "" : undefined}>
          {page.near && <p className="look-up-quiet">No article named {quoted(words, 80)}. The closest:</p>}
          {/* Shown once it has come, and left out if it never does: while it came, or offline, an empty framed square sat
              beside the title (13 Dec, read in a test's frames). */}
          {page.picture && <img key={page.picture} className="look-up-picture" data-coming="" src={page.picture} alt="" draggable={false} onLoad={(event) => event.currentTarget.removeAttribute("data-coming")} onError={(event) => (event.currentTarget.hidden = true)} />}
          <p className="look-up-title">
            {page.title}
            {page.description && <span className="look-up-description"> {page.description}</span>}
          </p>
          <p className="look-up-extract">{page.extract}</p>
        </div>
      ) : (
        <p className="look-up-quiet" data-look="wikipedia">{wiki && "offline" in wiki ? "This Mac is offline, so Wikipedia could not be asked." : wiki && "resting" in wiki ? `${pauseLine(wiki.resting)}.` : wiki && "failed" in wiki ? "Wikipedia did not answer just now." : "No Wikipedia article by that name."}</p>
      )}
      <div className="look-up-foot">
        {kept?.asking ? (
          // Kept: why, in one line, as the reader asks it after "Keep" (Enter saves, Esc skips).
          <span className="look-up-kept">
            <Gem className="size-3.5" />
            Kept
            <input
              autoFocus
              className="look-up-why"
              type="text"
              aria-label="Why keep this"
              placeholder="Why? (optional)"
              value={why}
              onChange={(event) => setWhy(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault()
                  if (why.trim()) void call("gloss", kept.id, why.trim()).then(() => said("Why kept with the Lookup"))
                  done()
                } else if (event.key === "Escape") {
                  event.preventDefault()
                  event.stopPropagation()
                  done()
                }
              }}
            />
          </span>
        ) : (
          <span className="look-up-actions">
            {/* Into the note you are on: a Term with no meaning takes it as its meaning; any other note gets it under the line, as the app's words. */}
            {meaningText && term && !used ? (
              <button type="button" className="look-up-keep" data-look-use onClick={useAsMeaning}>Use as its meaning</button>
            ) : meaningText && put && !used && !term ? (
              <button type="button" className="look-up-keep" data-look-put onClick={putInNote}>Add to the note</button>
            ) : null}
            {!(term && !kept) && (
              <button type="button" className="look-up-keep" data-look-keep disabled={!!kept || meaning === "looking" || wiki === "looking"} onClick={() => void keep()}>
                {kept ? (lookup && lookup.id === kept.id ? "Place added" : "Kept in Lookups") : lookup ? "Add this place" : known ? "Keep again" : !found && !page ? "Keep to answer later" : "Keep in Lookups"}
              </button>
            )}
          </span>
        )}
        {/* The whole article, read here in the reader as ⌘K's Wikipedia answers are (⌥-click: to the side). */}
        {page && (
          <a className="look-up-link" href={page.url} title={`Read the whole article in the reader: text from Wikipedia, CC BY-SA${canSplit() ? ". ⌥-click opens it to the side" : ""}`}
            onClick={(event) => (event.preventDefault(), openArticle(page.url))}>
            Wikipedia <BookOpen className="size-3" />
          </a>
        )}
      </div>
    </div>
  )
}

/**
 * The looked-up words stay marked where they sit while the card is open, in
 * the selection's colour, drawn over the page by the browser (a custom
 * highlight), so the note, the PDF and the article are never changed. Picking
 * "Why keep this?" moves the selection away; the mark stays. It goes with the card.
 */
function useLooked(range?: Spot): void {
  useLayoutEffect(() => {
    const picked = window.getSelection()
    const find = typeof range === "function" ? range : null
    const at = find ? find() : ((range as Range | null | undefined) ?? (picked && picked.rangeCount && !picked.isCollapsed ? picked.getRangeAt(0).cloneRange() : null))
    if (!at) return
    // A band per line of the words, drawn from their boxes a little wider each side: the browser's
    // own highlight stops at each letter's box, and a letter that reaches past it (the hook of a
    // serif "j", a italic's lean) was left half out of the mark.
    const layer = document.createElement("div")
    layer.className = "mf-look-up-marks"
    document.body.append(layer)
    let shown: Range = at
    const draw = (): void => {
      layer.replaceChildren(...[...shown.getClientRects()].filter((box) => box.width > 0.5).map((box) => {
        const band = document.createElement("span")
        Object.assign(band.style, { left: `${box.left - 2}px`, top: `${box.top}px`, width: `${box.width + 4}px`, height: `${box.height}px` })
        return band
      }))
    }
    // Kept in the page's highlight list too (no colour of its own), which says which words are marked.
    const paint = (one: Range): void => {
      shown = one
      if (typeof Highlight !== "undefined") CSS.highlights.set("look-up", new Highlight(one))
      draw()
    }
    paint(at)
    // The page scrolls or the window resizes under it: drawn again where the words now are.
    const again = (): void => void requestAnimationFrame(draw)
    window.addEventListener("scroll", again, true)
    window.addEventListener("resize", again)
    // A note's editor may draw the line again (a menu closing, a save): the words are found again in what it drew.
    const root = find ? (at.commonAncestorContainer instanceof Element ? at.commonAncestorContainer : at.commonAncestorContainer.parentElement)?.closest(".ProseMirror") : null
    const redrawn = root ? new MutationObserver(() => { const now = find!(); if (now) paint(now) }) : null
    if (root) redrawn!.observe(root, { childList: true, subtree: true, characterData: true })
    return () => {
      redrawn?.disconnect()
      window.removeEventListener("scroll", again, true)
      window.removeEventListener("resize", again)
      layer.remove()
      if (typeof Highlight !== "undefined") CSS.highlights.delete("look-up")
    }
    // Taken once, as the card opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}

/** Look Up opened anywhere: the words, where on screen, and where they were read. Shown by the one card (LookUpHost). */
/** Where looked-up words sit: a range, or (in a note's editor, which may draw the line again) a way to find it each time. */
export type Spot = Range | (() => Range | null) | null

type LookUpAsk = { words: string; x: number; y: number; from: LookedUpIn; range?: Spot; put?: (text: string) => () => void }

/** Look the words up in the one Look Up card, from a note, Review or anywhere words can be picked. */
export const lookUp = (ask: LookUpAsk): void => void window.dispatchEvent(new CustomEvent<LookUpAsk>("haligtree:look-up", { detail: ask }))

/**
 * The Look Up card for every place that is not a reader (which shows its own
 * in its pages): a note's right-click and selection bar, Review. Mounted once;
 * over everything, where it was asked; Esc or a press away puts it away.
 */
export function LookUpHost(): React.JSX.Element | null {
  const [ask, setAsk] = useState<LookUpAsk | null>(null)
  useEffect(() => {
    const open = (event: Event): void => setAsk((event as CustomEvent<LookUpAsk>).detail)
    const away = (event: PointerEvent): void => {
      if (!(event.target as Element | null)?.closest?.(".look-up")) setAsk(null)
    }
    window.addEventListener("haligtree:look-up", open)
    window.addEventListener("pointerdown", away, true)
    return () => (window.removeEventListener("haligtree:look-up", open), window.removeEventListener("pointerdown", away, true))
  }, [])
  if (!ask) return null
  return (
    <div className="look-up-layer" data-look-up-host>
      <LookUpCard key={`${ask.words}|${ask.x}|${ask.y}`} words={ask.words} at={ask} from={ask.from} range={ask.range} put={ask.put} onClose={() => setAsk(null)} />
    </div>
  )
}
