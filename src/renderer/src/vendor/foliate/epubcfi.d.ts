/** The few parts of foliate-js's epubcfi.js the app uses (see view.d.ts). */
export const fromRange: (range: Range, filter?: unknown) => string
export const joinIndir: (...cfis: string[]) => string
export const compare: (a: string, b: string) => number
export const fake: { fromIndex: (index: number) => string }
