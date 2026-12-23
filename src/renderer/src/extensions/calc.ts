import { Extension } from "@tiptap/core"
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state"
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view"
import type { Node as ProseMirrorNode } from "@tiptap/pm/model"
import type { MathJsInstance } from "mathjs"

import { cue } from "@/lib/cues"
import { offline, whenOnline } from "@/lib/offline"
import { changedSpan } from "@/lib/text-edit"
import { dayjs } from "../../../main/dates"

/**
 * Math as you type, the way Soulver and Apple's Math Notes do it.
 *
 * A line ending in `=` gets its answer drawn after it, faint, and Tab or → writes it
 * in. A line like `lunch = 25` names a number for the lines below it, so
 * `lunch * 2 =` answers 50. Names belong to the note: worked out from the top,
 * and a change works them out again from its own first block down.
 *
 * Units are mathjs's own (`5 km in mi`), and money is a unit too, at rates
 * fetched once a day, when a sum needs them, from a free, keyless service
 * (`$40 * 3 in EUR`). Not to be had, the line says so where its answer goes.
 *
 * mathjs is large and most notes never ask it anything, so it is loaded the
 * first time a line has an `=` in it.
 */

const key = new PluginKey<Sums>("calc")

/** A worked answer, kept on the decoration so Tab knows what to write: nothing when the line only says why there is none. */
type Answer = { answer: string | null }

let math: MathJsInstance | null = null
let loading = false
let on = true
const views = new Set<EditorView>()

/** Draw again everywhere: mathjs arrived, the rates did, or the switch moved. */
function refresh(): void {
  for (const view of views) view.dispatch(view.state.tr.setMeta(key, true))
}

/** Whether answers are shown, for every editor on the page at once. */
export function setCalc(enabled: boolean): void {
  if (on === enabled) return
  on = enabled
  refresh()
}

// --- money ---------------------------------------------------------------

const RATES = "https://open.er-api.com/v6/latest/USD"
const CACHE = "mf-currency-rates"
const DAY = 86_400_000

/** The signs people type in front of an amount. */
const SIGNS: Record<string, string> = { $: "USD", "€": "EUR", "£": "GBP", "¥": "JPY", "₹": "INR" }
/** Every currency's code, known before any rate is, so a sum in one is told from words. */
const CODES = new Set(Intl.supportedValuesOf("currency"))
/** The ones there is a rate for: a dollar needs none. */
const CURRENCIES = new Set(["USD"])

/** When the rates in use were fetched (0: there are none), whether newer ones are being asked for, and when that last failed. */
let priced = 0
let asking = false
let failed = 0
/** After a try that failed, the next one waits this long, so a line being typed in does not ask on every key. */
const AGAIN = 30_000

/** How many of each currency a dollar buys, as last fetched and kept by any window: taken in when newer than those in use. */
function useKept(): void {
  let kept: { at: number; rates: Record<string, number> } | null = null
  try {
    kept = JSON.parse(localStorage.getItem(CACHE) ?? "null")
  } catch {
    // Not readable: as if there were none.
  }
  if (kept && kept.at > priced) price(kept.rates, kept.at)
}

function price(table: Record<string, number>, at: number): void {
  for (const [code, rate] of Object.entries(table)) {
    if (code === "USD" || !/^[A-Z]{3}$/.test(code) || !rate) continue
    // A code that is already a unit's name is left as that unit; one priced before takes its new rate.
    try {
      math!.createUnit(code, { definition: `${1 / rate} USD` }, { override: CURRENCIES.has(code) })
      CURRENCIES.add(code)
    } catch {
      /* taken */
    }
  }
  priced = at
}

/** A sum needs rates: asked for when there are none or they are over a day old, and again after a try that failed. */
function askRates(): void {
  if (Date.now() - priced < DAY || asking || Date.now() - failed < AGAIN) return
  useKept()
  if (Date.now() - priced < DAY) return
  asking = true
  void fetch(RATES, { signal: AbortSignal.timeout(20_000) })
    .then(async (answer) => {
      const { rates } = (await answer.json()) as { rates?: Record<string, number> }
      if (!rates) throw new Error("no rates")
      failed = 0
      price(rates, Date.now())
      try {
        localStorage.setItem(CACHE, JSON.stringify({ at: priced, rates }))
      } catch {
        // Not kept for tomorrow, but good for today.
      }
    })
    .catch(() => {
      failed = Date.now()
      // Back on a connection, the line fills in by itself.
      if (offline()) whenOnline(() => ((failed = 0), refresh()))
    })
    .finally(() => ((asking = false), refresh()))
}

function load(): void {
  if (loading) return
  loading = true
  void import("mathjs").then(({ create, all }) => {
    const instance = create(all)
    instance.createUnit("USD")
    // The distances of the sky, which mathjs leaves out: a light year and a parsec.
    instance.createUnit("lightyear", { definition: "9460730472580800 m", aliases: ["lightyears"] })
    instance.createUnit("parsec", { definition: "30856775814913673 m", aliases: ["parsecs"] })
    math = instance
    useKept()
    refresh()
  })
}

// --- working it out ------------------------------------------------------

/** A currency code in small letters, in capitals, when it is one and names nothing else. */
const money = (code: string): string =>
  (CURRENCIES.has(code.toUpperCase()) || CODES.has(code.toUpperCase())) && !math?.Unit.isValuelessUnit(code) && !(math && code in math) ? code.toUpperCase() : code

/** Whether a spot sits inside a function's brackets, where a comma parts the arguments. */
function inCall(before: string): boolean {
  const open: boolean[] = []
  for (let at = 0; at < before.length; at++) {
    if (before[at] === "(") open.push(/\w/.test(before.slice(0, at).trimEnd().slice(-1)))
    else if (before[at] === ")") open.pop()
  }
  return open.at(-1) ?? false
}

/** A time written the short way, `3h` or `1.5 h`: the rest of the line reads `m` as minutes, not metres. */
const HOURS = /\d\s?h(?![A-Za-z])/

/** `3h 20m + 45m`: hours, minutes and seconds the short way, in the words mathjs reads, each `3h 20m` one amount. */
function times(text: string): string {
  if (!HOURS.test(text)) return text
  return text
    .replace(/(\d+(?:\.\d+)?)\s?h(?![A-Za-z])\s*/g, "$1 hour ")
    .replace(/(\d+(?:\.\d+)?)\s?m(?![A-Za-z])\s*/g, "$1 minute ")
    .replace(/(\d+(?:\.\d+)?)\s?s(?![A-Za-z])\s*/g, "$1 second ")
    .replace(/\d+(?:\.\d+)? (?:hour|minute|second)(?:\s+\d+(?:\.\d+)? (?:hour|minute|second))+/g, (run) => `(${run.replace(/(\w)\s+(?=\d)/g, "$1 + ")})`)
}

/** What people type, in the shape mathjs reads. */
function prepare(text: string): string {
  return (
    times(text)
      // `1,000 + 1`: commas in threes are a thousands mark, except in a call
      // like `max(1,000)`, where they part the arguments.
      .replace(/(?<![\w.,])\d{1,3}(?:,\d{3})+(?![\w,])/g, (found: string, at: number, all: string) =>
        inCall(all.slice(0, at)) ? found : found.replace(/,/g, "")
      )
      // The editor's typography turns `2 * 3` into `2 × 3` as you type; read the
      // pretty signs back as the plain ones mathjs knows.
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/−/g, "-")
      // $40 is 40 USD; a thousands comma inside an amount is not an argument list.
      .replace(/([$€£¥₹])\s?(\d[\d,]*(?:\.\d+)?)/g, (_, sign: string, amount: string) => `${amount.replace(/,/g, "")} ${SIGNS[sign]}`)
      // `1usd to zar`: a currency code in small letters is still that currency,
      // but only straight after an amount or after in, to or as, so a word like
      // `try` or `all` stays a word, and never when the letters already name a
      // unit or a function (`cup`, `mad`).
      .replace(/(\d\s*)([a-z]{3})(?![A-Za-z])/g, (_, amount: string, code: string) => `${amount}${money(code)}`)
      .replace(/(\s(?:in|to|as)\s+)([a-z]{3})\s*$/, (_, word: string, code: string) => `${word}${money(code)}`)
      // 10% of 200.
      .replace(/(\d+(?:\.\d+)?)\s*%\s+of\s+/gi, "$1 / 100 * ")
      // A conversion covers everything before it: `$40 * 3 in EUR` is the
      // whole sum in euros, where mathjs alone reads it as 40 × (3 in EUR).
      .replace(/^(.*\S)\s+(?:in|to|as)\s+([$€£¥₹]|[A-Za-z]\w*)\s*$/, (_, sum: string, unit: string) => `(${sum}) to ${SIGNS[unit] ?? unit}`)
  )
}

// Always a dot and no thousands commas, whatever the Mac's region: an answer
// written in has to read back as the same number on the next line.
const number = (n: number): string =>
  n.toLocaleString("en-US", { maximumFractionDigits: Math.abs(n) < 1 ? 6 : 4, useGrouping: false })

/** An answer worth showing, or null for anything that is not a quantity. */
function show(result: unknown): string | null {
  if (!math) return null
  if (typeof result === "number") return Number.isFinite(result) ? number(result) : null
  if (math.isBigNumber(result) || math.isFraction(result)) return number(Number(result))
  if (math.isUnit(result)) {
    const unit = result.formatUnits()
    const value = result.toNumber(unit)
    if (!Number.isFinite(value)) return null
    if (CURRENCIES.has(unit)) {
      const as = (currencyDisplay: "symbol" | "narrowSymbol"): string =>
        value.toLocaleString("en-US", { style: "currency", currency: unit, currencyDisplay, useGrouping: false })
      // Its own sign where it has one, `R16.53` rather than `ZAR 16.53`, but
      // `CA$` stays: the narrow form of that is a `$` no one could tell apart.
      const shown = as("symbol")
      // Snug to the number as a sign is: `R16.53`, not `R 16.53`. A code
      // with no sign of its own, `CHF`, keeps its space.
      const narrow = as("narrowSymbol")
      return shown.includes(unit) && !narrow.includes(unit) ? narrow.replace(/(\p{L})\s(?=\d)/u, "$1") : shown
    }
    // A time reads as a clock would say it: `4h 5m`, not `4.0833 hour`.
    if (/^(h|hour|hours|min|minute|minutes|s|second|seconds)$/.test(unit)) {
      const seconds = Math.round(result.toNumber("s"))
      const parts = [[Math.floor(seconds / 3600), "h"], [Math.floor((seconds % 3600) / 60), "m"], [seconds % 60, "s"]] as const
      const said = parts.filter(([n]) => n).map(([n, sign]) => `${n}${sign}`).join(" ")
      return said || "0m"
    }
    return `${number(value)} ${unit}`
  }
  return null
}

/** The name as the note first gave it, whatever its capitals: `Lunch` is `lunch`. */
const nameIn = (word: string, scope: Map<string, unknown>): string | undefined =>
  scope.has(word) ? word : [...scope.keys()].find((name) => name.toLowerCase() === word.toLowerCase())

/** A letter a name may hold, as the sums themselves read one (math.js): Latin with its accents, and Greek. Not × or ÷, which lie among them. */
const LETTER = "A-Za-z_\\u00c0-\\u00d6\\u00d8-\\u00f6\\u00f8-\\u02af\\u0370-\\u03ff"
const NAME = `[${LETTER}][${LETTER}\\d]*`
const ONE_NAME = new RegExp(`^${NAME}$`)
const EACH_NAME = new RegExp(NAME, "g")
/** One word on its own that names nothing in the note: `g =` is not asking what a gram is. */
const bare = (text: string, scope: Map<string, unknown>): boolean => ONE_NAME.test(text.trim()) && !nameIn(text.trim(), scope)

function evaluate(text: string, scope: Map<string, unknown>): string | null {
  if (!math || !text.trim() || bare(text, scope)) return null
  text = text.replace(EACH_NAME, (word) => nameIn(word, scope) ?? word)
  try {
    return show(math.evaluate(prepare(text), scope))
  } catch {
    // A label in front of the sum, `Dinner: 25 * 2 =`, is words, not math.
    const colon = text.lastIndexOf(":")
    if (colon < 0 || bare(text.slice(colon + 1), scope)) return null
    try {
      return show(math.evaluate(prepare(text.slice(colon + 1)), scope))
    } catch {
      return null
    }
  }
}

/** Whether a sum needs the day's rates: it has money other than dollars in it, or a name whose value has (NaN: one that had no rate). */
function needsRates(text: string, scope: Map<string, unknown>): boolean {
  if (!math) return false
  return (prepare(text).match(/[A-Za-z_]\w*/g) ?? []).some((word) => {
    if (word !== "USD" && (CODES.has(word) || CURRENCIES.has(word))) return true
    const value = scope.get(nameIn(word, scope) ?? "")
    return Number.isNaN(value) || (math!.isUnit(value) && CURRENCIES.has(value.formatUnits()) && value.formatUnits() !== "USD")
  })
}

/** What a money line says of its rates after its answer, or in place of one: nothing while they are the day's own or on their way. */
function ofRates(): string {
  if (Date.now() - priced < DAY || !failed) return ""
  if (priced) return `at rates of ${dayjs(priced).format("D MMM")}`
  return offline() ? "no connection to fetch the exchange rates" : "the exchange rates could not be fetched"
}

/** A name being given a value, at the start of a line: `lunch = 25`. */
const NAMING = new RegExp(`^\\s*${NAME}\\s*=[^=]`)

// Whether a top-level block has an `=` in it outside code. Kept per node: a
// block an edit did not touch is the same object after it, so a long note
// reads again only what changed, not every line on every key.
const equals = new WeakMap<ProseMirrorNode, boolean>()
function hasEquals(block: ProseMirrorNode): boolean {
  let known = equals.get(block)
  if (known !== undefined) return known
  known = false
  const look = (node: ProseMirrorNode): boolean => {
    if (known) return false
    if (!node.isTextblock) return true
    if (!node.type.spec.code && node.textContent.includes("=")) known = true
    return false
  }
  if (look(block)) block.descendants(look)
  equals.set(block, known)
  return known
}

/**
 * The answers drawn after lines ending in `=`, and the names the note has given by the end of each of its blocks with
 * an `=` (`names`, by the block's place among the note's blocks): a change works out again only from its first block
 * on, from the names given before it.
 */
type Sums = { set: DecorationSet; names: { index: number; scope: Map<string, unknown> }[] }

/** Every answer from the note's block `start` on (all of them when it is 0), the answers before it kept from `was`. */
function answers(doc: ProseMirrorNode, was: Sums | null = null, start = 0): Sums {
  if (!on) return { set: DecorationSet.empty, names: [] }
  const found: Decoration[] = []
  const names = was ? was.names.filter((one) => one.index < start) : []
  const scope = new Map(names.at(-1)?.scope)
  const each = (node: ProseMirrorNode, pos: number): boolean => {
    if (!node.isTextblock) return true
    // Code is code: an `=` there is an assignment in some other language.
    if (node.type.spec.code) return false
    const text = node.textContent
    if (!text.includes("=")) return false
    if (!math) {
      load()
      return false
    }
    const trimmed = text.trimEnd()
    if (trimmed.endsWith("=") && !trimmed.endsWith("==")) {
      const sum = trimmed.slice(0, -1)
      const foreign = needsRates(sum, scope)
      if (foreign) askRates()
      const said = evaluate(sum, scope)
      const line = [said, foreign && ofRates()].filter(Boolean).join(" ")
      if (line) {
        const shown = `${text.endsWith(" ") ? "" : " "}${line}`
        const ghost = (): HTMLElement => {
          const span = document.createElement("span")
          span.className = "mf-calc-ghost"
          span.contentEditable = "false"
          if (said) span.title = "Tab or → writes it in"
          span.textContent = shown
          return span
        }
        // The space is part of the key, or typing one keeps the old widget and
        // the answer shows two spaces off.
        found.push(Decoration.widget(pos + node.nodeSize - 1, ghost, { side: 1, key: `calc:${shown}`, answer: said } satisfies Answer & { side: number; key: string }))
      }
    } else if (NAMING.test(text)) {
      // Once Tab has written the answer in, `lunch = 12 * 2 = 24`: the name
      // is what comes before the second `=`.
      const second = text.indexOf("=", text.indexOf("=") + 1)
      const naming = second < 0 ? text : text.slice(0, second)
      const foreign = needsRates(naming.slice(naming.indexOf("=") + 1), scope)
      if (foreign) askRates()
      // No rate for it yet: the name is known to be money that cannot be worked out, for the lines below to say so.
      if (!evaluate(naming, scope) && foreign && !priced) scope.set(naming.split("=")[0].trim(), NaN)
    }
    return false
  }
  let from = 0
  for (let i = 0; i < start; i++) from += doc.child(i).nodeSize
  for (let i = start, offset = from; i < doc.childCount; offset += doc.child(i++).nodeSize) {
    const block = doc.child(i)
    if (!hasEquals(block)) continue
    if (each(block, offset)) block.descendants((node, pos) => each(node, offset + 1 + pos))
    names.push({ index: i, scope: new Map(scope) })
  }
  if (!was || !start) return { set: DecorationSet.create(doc, found), names }
  return { set: was.set.remove(was.set.find(from, doc.content.size)).add(doc, found), names }
}

/**
 * A change worked out again only from its first block, when it touched a line with an `=` (lib/text-edit.ts
 * `changedSpan`), before it or after it: no other change can alter an answer, and theirs only move.
 */
function sumsAfter(tr: Transaction, was: Sums): Sums {
  const span = changedSpan(tr.before, tr.doc)
  const set = was.set.map(tr.mapping, tr.doc)
  if (!span) return { set, names: was.names }
  let found = false
  const look = (doc: ProseMirrorNode, from: number, to: number): void => doc.nodesBetween(from, to, (block) => ((found ||= hasEquals(block)), false))
  look(tr.before, span.from, span.oldTo)
  if (!found) look(tr.doc, span.from, span.newTo)
  const start = tr.doc.resolve(span.from).index(0)
  if (found) return answers(tr.doc, { set, names: was.names }, start)
  // Blocks with no `=` came or went: the names given after them are given as many blocks on, or back.
  const moved = tr.doc.childCount - tr.before.childCount
  return { set, names: moved ? was.names.map((one) => (one.index < start ? one : { ...one, index: one.index + moved })) : was.names }
}

/** Tab or →, with the caret at the end of a line that has an answer: write it in. */
function accept(view: EditorView, state: EditorState): boolean {
  const { selection } = state
  if (!selection.empty || !view.editable) return false
  const { $head } = selection
  if ($head.parentOffset !== $head.parent.content.size) return false
  const [ghost] = key.getState(state)?.set.find($head.pos, $head.pos) ?? []
  const answer = (ghost?.spec as Answer | undefined)?.answer
  if (!answer) return false
  const gap = $head.parent.textContent.endsWith(" ") ? "" : " "
  view.dispatch(state.tr.insertText(`${gap}${answer}`))
  cue("math")
  return true
}

export const Calc = Extension.create({
  name: "calc",
  // Ahead of every other Tab: indenting a list, a code block's own tab.
  priority: 1000,

  addProseMirrorPlugins() {
    return [
      new Plugin<Sums>({
        key,
        state: {
          init: (_, state) => answers(state.doc),
          // Worked out again only from the first block a change touched, when it touched a line with an `=`. Worked
          // out again whole on each, a long note pasted in a stretch at a time did it once a stretch over all the note
          // had so far (678 ms on the largest), and every key in a line with an `=` did it over the whole note.
          apply: (tr, old) => (tr.getMeta(key) ? answers(tr.doc) : tr.docChanged ? sumsAfter(tr, old) : old),
        },
        view: (view) => {
          views.add(view)
          return { destroy: () => views.delete(view) }
        },
        props: {
          decorations: (state) => key.getState(state)?.set,
          handleKeyDown: (view, event) => {
            if ((event.key !== "Tab" && event.key !== "ArrowRight") || event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return false
            if (!accept(view, view.state)) return false
            event.preventDefault()
            return true
          },
        },
      }),
    ]
  },
})
