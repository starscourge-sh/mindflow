/**
 * A margin note's words with any run of its lines said again straight after itself kept once: "A, B, B, B" is "A, B".
 * Two lists joined handed the second's credit to the first, and before 18 Dec it was added whole however often it was
 * there already, so a credit dragged about a few times was saved four and five times in one note (editor-stress
 * crowd, sheet 08: "notebook, 1508 / from Leonardo's notebooks" five times under Seneca's). Only a repeat of 10 or more
 * letters, straight after itself, goes: a note whose words differ anywhere is left exactly as written.
 */
export function oneCredit(text: string): string {
  const lines = text.split("\n")
  for (let again = true; again; ) {
    again = false
    for (let size = 1; size * 2 <= lines.length && !again; size++) {
      for (let at = 0; at + size * 2 <= lines.length; at++) {
        const run = lines.slice(at, at + size)
        if (run.join("\n").trim().length < 10 || run.some((one, i) => one !== lines[at + size + i])) continue
        lines.splice(at + size, size)
        again = true
        break
      }
    }
  }
  return lines.join("\n")
}
