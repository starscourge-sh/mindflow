/**
 * The selection bar's buttons, each by its name in Settings (selectionBarHidden) and the button (or buttons) it is on
 * the bar, and the one stylesheet that takes the switched-off ones out of the bar (components/haligtree/bar-choice.tsx).
 * Worn from Settings as they load (lib/haligtree.ts), so the bar never shows a button and then drops it.
 */
export const BAR_BUTTONS: Record<string, string> = {
  bold: 'button[aria-label="Bold"]',
  italic: 'button[aria-label="Italic"]',
  link: ':is([data-make-link], [data-edit-link], [data-remove-link], [data-read-link])',
  styles: 'button[aria-label="More text styles"]',
  bookmark: 'button[aria-label="Turn this link into a card"]',
  capture: 'button[aria-label="Capture"][data-keep-word]',
  gem: 'button[aria-label="Gem"][data-keep-word]',
  task: ':is(button[aria-label="Task"], [data-make-tasks])',
  lines: ':is([data-look-up], [data-make-captures])',
  move: '[data-turn-into-page]',
  sync: '[data-pull-out]',
  picture: '[data-copy-image]',
  card: '[data-share-card-button]',
  help: 'button[aria-label="Writing help"]'
}

/**
 * Each switched-off button out of the bar, unless the bar's "…" just brought it back to be used; and, once you have
 * dragged them into your own order (Settings, Selection bar), the buttons in that order. Ordered, the bar's groups
 * stand aside (display: contents) so every button is one row of the bar, and the line between them goes; each button
 * (and whatever wraps it) takes its place from --bar-at, the "…" always last.
 */
export function wearBarHidden(hidden: readonly string[], order: readonly string[] = []): void {
  let sheet = document.getElementById('haligtree-bar-hidden')
  if (!sheet) (sheet = document.createElement('style'), (sheet.id = 'haligtree-bar-hidden'), document.head.append(sheet))
  const rules = hidden.filter((id) => BAR_BUTTONS[id]).map((id) => `[data-selection-bar] ${BAR_BUTTONS[id]}:not([data-bar-brought])`)
  let text = rules.length ? `${rules.join(',\n')} { display: none !important; }` : ''
  const ordered = order.filter((id) => BAR_BUTTONS[id])
  if (ordered.length) {
    text += `
[data-selection-bar] .tiptap-toolbar-group { display: contents; }
[data-selection-bar] .tiptap-separator { display: none; }
[data-selection-bar] .tiptap-toolbar-group * { order: var(--bar-at, 50); }
[data-selection-bar] [data-bar-more] { --bar-at: 99; }
${ordered.map((id, at) => `[data-selection-bar] .tiptap-toolbar-group > :is(${BAR_BUTTONS[id]}, :has(${BAR_BUTTONS[id]})) { --bar-at: ${at}; order: ${at}; }`).join('\n')}`
  }
  if (sheet.textContent !== text) sheet.textContent = text
}
