/**
 * A note's turned and mirrored pictures and its taped prints on a page made outside the app: a PDF (the window's
 * lib/export.ts) and a published website (site.ts). Both are given the note's own sheet for them
 * (renderer components/image/picture-turned.css), its rules read as any page's, so there is one set of sums and one
 * tape. What differs on paper is said here: no black frame, no lift, every picture in the middle. Printed, it has no
 * shadow at all, only a card's thin edge: a PDF keeps a soft shadow as a picture with a see-through part, which Preview
 * drew as a grey box round it (23 Dec).
 */
export const paperSheet = (sheet: string): string =>
  sheet.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\.tiptap\.ProseMirror\.haligtree-editor(?:\.haligtree-editor)?(?: \*)?(?: >)? img/g, 'img').replace(/\n\s*/g, '\n') +
  `
:root{--mf-print-paper:#f8f4ea;--mf-turn-frame:0px}
img:is([data-turn],[data-mirror],[data-print]){display:block;height:auto;max-height:none!important;margin-inline:auto!important}
img:is([data-turn],[data-mirror]):not([data-print]){box-shadow:none!important}
img[data-turn]{--side:0!important;--most:100%!important;--mf-turn-cap:calc(200mm / var(--mf-turn-shape, 0.75));margin-block:calc(var(--mf-paper-gap, 1rem) + var(--mf-turn-room))!important}
img[data-print]:not([data-turn]){margin-block:calc(var(--mf-paper-gap, 1rem) + 0.8rem) var(--mf-paper-gap, 1rem)!important}
[data-picture-room]{display:flow-root;break-inside:avoid;margin-bottom:.75em;--mf-paper-gap:.25em}
figure>[data-picture-room]{margin-bottom:0}
@media print{
img:is([data-turn],[data-mirror],[data-print]){box-shadow:none!important}
img[data-print]{outline:.5px solid rgb(91 70 40 / .28);outline-offset:-.5px}
}
`
