/** A book's title as a person would say it: kept with the main process (src/main/clean-title.ts), so the store's names and the window's agree. */
export { bookName, cleanTitle, chapterTitle } from '../../../main/clean-title'
/** Two names that say the same thing, whatever their case or the spaces round them: a chapter called as its book is. */
export const sameName = (a: string, b: string): boolean => !!a.trim() && a.trim().toLowerCase() === b.trim().toLowerCase()
