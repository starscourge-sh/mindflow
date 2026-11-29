/**
 * A saved picture's file name, from what it shows: its parts joined by " · ", safe in any folder, and never one name
 * for every week ("Your week, wrapped, in figures.png" was the same file each Sunday, the owner, 29 Nov).
 * pictureName('Haligtree Wrapped', '23 to 29 Nov 2026', 'In figures') is "Haligtree Wrapped · 23 to 29 Nov 2026 · In figures.png".
 */
export const pictureName = (...parts: (string | null | undefined)[]): string =>
  `${parts.map((one) => (one ?? '').replace(/[/\\:\0\r\n]+/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean).join(' · ').slice(0, 140).trim()}.png`
