/** Asks for one tag with the one picker, beside what was last pressed (components/haligtree/tag-picker.tsx `TagAsker`). `what`: its foot's bold words. Null when put away. */
export const askTag = (what: string): Promise<string | null> =>
  new Promise((answer) => window.dispatchEvent(new CustomEvent('haligtree:ask-tag', { detail: { what, answer } })))
