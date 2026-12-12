/**
 * Collect what I copy (main/collect.ts) leaves out what is copied inside Haligtree itself: each page says what it
 * copies, as it copies, so main can tell the app's own copy from another app's by what it holds, whichever window has
 * the keys. Run in the page's own world before its scripts (contextBridge.executeInMainWorld), so it uses nothing but
 * its argument: navigator.clipboard's writes (every Copy button), and ⌘C or ⌘X (the keys, the Edit menu), heard once
 * the page's own handlers have put their words on it. Its words, or '' for a picture with none.
 */
export function sayOwnCopies(tell: (said: string) => void): void {
  const proto = Clipboard.prototype
  const { write, writeText } = proto
  proto.writeText = function (text: string) {
    tell(String(text))
    return writeText.call(this, text)
  }
  proto.write = async function (items: ClipboardItem[]) {
    const words = await Promise.all(items.map(async (item) => (item.types.includes('text/plain') ? (await item.getType('text/plain')).text() : '')))
    tell(words.join('\n'))
    return write.call(this, items)
  }
  const copied = (event: ClipboardEvent): void => {
    const field = document.activeElement
    const typed = field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement
    const set = event.defaultPrevented ? (event.clipboardData?.getData('text/plain') ?? '') : ''
    tell(set || (typed ? field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0) : String(getSelection() ?? '')))
  }
  addEventListener('copy', copied)
  addEventListener('cut', copied)
}
