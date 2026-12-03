/**
 * What a code block's words are, when they are JSON worth a tree (components/code/json-tree.tsx): an object or a
 * list with something in it. Anything else (a bare number or word, broken JSON, an empty `{}`) is null. Words that
 * do not start like JSON are never parsed, so typing in a long block of other code costs nothing.
 */
export function jsonOf(text: string): object | null {
  const start = text.trimStart()[0]
  if (start !== "{" && start !== "[") return null
  try {
    const value: unknown = JSON.parse(text)
    return value && typeof value === "object" && Object.keys(value).length > 0 ? value : null
  } catch {
    return null
  }
}
