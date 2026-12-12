/**
 * What a file picker may show, said the way a web page says it (`accept="image/*,.pdf"`), turned into the Open
 * sheet's filters; and a picked file's kind, told from its ending, as a browser would tell it. Pure, for the tests.
 */

/** Endings by kind. The first ending is the one a kind is known by. */
const ENDINGS: Record<string, string[]> = {
  'image/png': ['png'],
  'image/jpeg': ['jpg', 'jpeg'],
  'image/gif': ['gif'],
  'image/webp': ['webp'],
  'image/avif': ['avif'],
  'image/svg+xml': ['svg'],
  'image/heic': ['heic', 'heif'],
  'image/tiff': ['tif', 'tiff'],
  'image/bmp': ['bmp'],
  'application/pdf': ['pdf'],
  'application/json': ['json'],
  'text/css': ['css'],
  'text/markdown': ['md'],
  'text/plain': ['txt']
}
const PICTURES = Object.entries(ENDINGS).flatMap(([kind, ends]) => (kind.startsWith('image/') ? ends : []))

/**
 * The Open sheet's filters for an `accept` list: kinds (`image/png`), families (`image/*`) and endings (`.pdf`).
 * None (any file at all) when nothing is asked or nothing asked is known: a picker that shows nothing is worse.
 */
export function filtersFor(accept: string | undefined): { name: string; extensions: string[] }[] {
  const ends = new Set<string>()
  for (const raw of (accept ?? '').split(',')) {
    const one = raw.trim().toLowerCase()
    if (!one) continue
    if (one.startsWith('.')) ends.add(one.slice(1))
    else if (one === 'image/*') PICTURES.forEach((end) => ends.add(end))
    else ENDINGS[one]?.forEach((end) => ends.add(end))
  }
  if (!ends.size) return []
  const all = [...ends]
  const name = all.every((end) => PICTURES.includes(end)) ? 'Pictures' : all.length === 1 ? all[0].toUpperCase() : all.map((end) => end.toUpperCase()).join(', ')
  return [{ name, extensions: all }]
}

/** A file's kind from its ending (`image/png`), or '' when it is not known, as a browser leaves it. */
export function kindOf(name: string): string {
  const end = name.includes('.') ? name.split('.').pop()!.toLowerCase() : ''
  return Object.entries(ENDINGS).find(([, ends]) => ends.includes(end))?.[0] ?? ''
}
