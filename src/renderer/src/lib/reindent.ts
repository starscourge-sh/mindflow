import { languageOf, nameOf } from "./code-language.ts"

/**
 * Vim's `=` in a code block, as text in and text out: each line set at its bracket depth, the way the code above it
 * opens and closes `{ ( [`. Brackets inside strings and comments are words, not nesting.
 *
 * - A line that begins with a closer sits with the line that opened it (`}`, `})`, `) {`).
 * - All the brackets one line opens take the next line in by one level, not one each: `t.Run("x", func() {`.
 * - Go's `case` and `default:` sit at the switch's level, as gofmt has them; elsewhere they sit inside it, their lines
 *   one further in, as C and JavaScript are written.
 * - A comment's later lines sit with its first; a string's later lines are its own words and never move.
 * - Lines of only spaces become empty.
 * - The step is the block's own: a tab if its lines start with tabs, else the step its spaces go up by most often,
 *   else the two spaces `>>` puts in.
 *
 * Languages whose indents mean something (Python, YAML) or that nest by words or tags (Ruby's `end`, HTML) are left as
 * they are, with the reason to show. Only lines `first` to `last` (from 0) change; the ones above still count.
 */
export function reindent(
  text: string,
  language: string | null | undefined,
  lines: { first: number; last: number } = { first: 0, last: Infinity }
): { text: string } | { left: string } {
  const lang = languageOf(language)
  const left = leftAlone(lang)
  if (left) return { left }

  const rows = text.split("\n")
  const go = lang === "go"
  const hashOnly = HASH_COMMENTS.has(lang)
  const hashAtWord = !lang
  // Escapes in backticks are JavaScript's; Go's raw strings take a backslash as it is.
  const rawBackticks = go

  /** What each line begins inside, and the level it would take. */
  const plan: { inside: "code" | "comment" | "string"; level: number }[] = []
  const stack: { in: number; open: number; cases: boolean }[] = []
  let mode: "code" | "block" | "'" | '"' | "`" = "code"
  let commentLevel = 0

  for (const row of rows) {
    const trimmed = row.trim()
    let level: number
    if (mode === "block") level = commentLevel
    else if (mode !== "code") level = 0
    else {
      const top = stack.at(-1)
      if (/^[)\]}]/.test(trimmed)) level = top ? top.open : 0
      else if (top && /^(case\s|default\s*:\s*($|\/[/*]))/.test(trimmed)) {
        top.cases = true
        level = go ? top.in - 1 : top.in
      } else level = top ? top.in + (top.cases && !go ? 1 : 0) : 0
    }
    plan.push({ inside: mode === "code" ? "code" : mode === "block" ? "comment" : "string", level })

    for (let i = 0; i < row.length; i++) {
      const ch = row[i]
      if (mode === "block") {
        if (row.startsWith("*/", i)) {
          mode = "code"
          i += 1
        }
        continue
      }
      if (mode !== "code") {
        if (ch === "\\" && !(mode === "`" && rawBackticks)) i += 1
        else if (ch === mode) mode = "code"
        continue
      }
      if (ch === "#" && (hashOnly || (hashAtWord && (i === 0 || /\s/.test(row[i - 1]))))) break
      if (!hashOnly && row.startsWith("//", i)) break
      if (!hashOnly && row.startsWith("/*", i)) {
        mode = "block"
        commentLevel = level
        i += 1
        continue
      }
      // Rust's lifetimes ('a) are not the start of a character.
      if (ch === "'" && lang === "rust" && /^'[A-Za-z_][^']/.test(row.slice(i, i + 3))) continue
      if (ch === '"' || ch === "'" || ch === "`") mode = ch
      else if (ch === "(" || ch === "[" || ch === "{") stack.push({ in: level + 1, open: level, cases: false })
      else if (ch === ")" || ch === "]" || ch === "}") stack.pop()
    }
    // Quotes and apostrophes end with their line; only backticks carry on past it.
    if (mode === "'" || mode === '"') mode = "code"
  }

  const unit = unitOf(rows.filter((_, i) => plan[i].inside === "code"))
  const out = rows.map((row, i) => {
    if (i < lines.first || i > lines.last || plan[i].inside === "string") return row
    const trimmed = row.trim()
    if (!trimmed) return ""
    const star = plan[i].inside === "comment" && trimmed.startsWith("*") ? " " : ""
    return unit.repeat(Math.max(0, plan[i].level)) + star + row.trimStart()
  })
  return { text: out.join("\n") }
}

/** Languages whose `#` starts a comment and whose `//` does not. */
const HASH_COMMENTS = new Set(["perl", "r", "toml", "dockerfile", "graphql", "gql", "cmake", "nginx", "conf", "ini", "hcl", "terraform", "tf"])

/** Indents that are the meaning: moving one changes what the code says. */
const MEANING = new Set(["python", "yaml", "makefile", "haskell", "coffeescript", "nim", "fsharp", "markdown", "sass", "stylus", "pug", "elm", "purescript", "idris", "agda", "diff", "mermaid"])
/** Nested by words (`do … end`, `if … fi`), which brackets do not show. */
const WORDS = new Set(["bash", "fish", "ruby", "lua", "sql", "elixir", "julia", "vbnet", "vba", "pascal", "delphi", "fortran", "matlab", "erlang", "crystal", "ada", "applescript"])
/** Nested by tags. */
const TAGS = new Set(["xml", "vue"])

/** The names of the ones not in the picker that a plain capital would get wrong. */
const NAMES: Record<string, string> = { fsharp: "F#", coffeescript: "CoffeeScript", vbnet: "VB.NET", vba: "VBA" }
const named = (lang: string): string => {
  const name = nameOf(lang)
  return name !== lang ? name : (NAMES[lang] ?? lang.charAt(0).toUpperCase() + lang.slice(1))
}

/** Why `=` leaves a language's lines as they are, or null when brackets say how deep they go. */
function leftAlone(lang: string): string | null {
  if (MEANING.has(lang)) return `${named(lang)}'s indents are its meaning: left as they are`
  if (WORDS.has(lang)) return `${named(lang)} nests by words, not brackets: left as it is`
  if (TAGS.has(lang)) return `${named(lang)} nests by tags, not brackets: left as it is`
  if (lang === "plaintext") return "Plain text has no brackets to go by: left as it is"
  return null
}

/** The block's own step: a tab, the rise its spaces make most often (the smaller on a tie), or two spaces. */
function unitOf(rows: string[]): string {
  const filled = rows.filter((row) => row.trim())
  const tabs = filled.filter((row) => row.startsWith("\t")).length
  if (tabs && tabs >= filled.filter((row) => row.startsWith(" ")).length) return "\t"
  const rises = new Map<number, number>()
  let before: number | null = null
  for (const row of filled) {
    const spaces = /^ */.exec(row)![0].length
    if (before !== null && spaces > before) rises.set(spaces - before, (rises.get(spaces - before) ?? 0) + 1)
    before = spaces
  }
  const [step] = [...rises].sort(([a, many], [b, more]) => more - many || a - b)[0] ?? [2]
  return " ".repeat(step)
}
