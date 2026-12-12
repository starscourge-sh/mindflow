/**
 * Offered in a code block's picker. The empty value is auto-detect, which is what the
 * extension does whenever the language attribute is unset.
 */
export const LANGUAGES: [value: string, label: string][] = [
  ["", "Auto detect"],
  ["plaintext", "Plain text"],
  ["bash", "Bash"],
  ["c", "C"],
  ["cpp", "C++"],
  ["csharp", "C#"],
  ["css", "CSS"],
  ["go", "Go"],
  ["java", "Java"],
  ["javascript", "JavaScript"],
  ["json", "JSON"],
  ["markdown", "Markdown"],
  ["python", "Python"],
  ["rust", "Rust"],
  ["sql", "SQL"],
  ["typescript", "TypeScript"],
  ["xml", "HTML / XML"],
  ["yaml", "YAML"],
]

/** The short names notes are written with (Markdown fences, imports): "js" reads as JavaScript, not as a code. */
const SHORT: Record<string, string> = { js: "javascript", jsx: "javascript", mjs: "javascript", ts: "typescript", tsx: "typescript", py: "python", sh: "bash", shell: "bash", zsh: "bash", console: "bash", yml: "yaml", md: "markdown", rs: "rust", golang: "go", "c++": "cpp", cs: "csharp", html: "xml", svg: "xml", text: "plaintext", txt: "plaintext", rb: "ruby", hs: "haskell", mk: "makefile", make: "makefile", coffee: "coffeescript", fs: "fsharp", ex: "elixir", exs: "elixir", jl: "julia", erl: "erlang", styl: "stylus", jade: "pug", vb: "vbnet" }

/** A code block's language as the picker knows it, from its value or a short name for it ("py" is "python"). */
export const languageOf = (value: string | null | undefined): string => {
  const key = (value ?? "").toLowerCase()
  return SHORT[key] ?? key
}

/** A language's name in the picker, by its value or a short name for it; anything else as written. */
export const nameOf = (value: string): string => LANGUAGES.find(([one]) => one === languageOf(value))?.[1] ?? value
