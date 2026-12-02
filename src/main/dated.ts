/**
 * When a note is dated, as you would write it: a year ("1831"), years ("1818 to 1831", "1818–1831"), a month
 * ("March 1990"), a day ("12 March 1990", "March 12, 1990", "1990-03-12"), or a stretch between any two of those.
 * Read as the first and last day it covers; `day` only when it is one day, for "This day in other years" on the Day page.
 * Kept as the note's own words in its `dated` property, so nothing is lost to the reading.
 */
export type Dated = { from: string; to: string; day: boolean }

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const pad = (n: number): string => String(n).padStart(2, '0')
const monthIn = (word: string): number => {
  const at = MONTHS.findIndex((one) => one.startsWith(word.toLowerCase().replace(/\.$/, '')) && word.replace(/\.$/, '').length >= 3)
  return at + 1
}
const lastDay = (year: number, month: number): number => new Date(Date.UTC(year, month, 0)).getUTCDate()

function one(text: string): Dated | null {
  const words = text.trim().replace(/,/g, ' ').replace(/\s+/g, ' ')
  let found = /^(\d{1,4})$/.exec(words)
  if (found) {
    const year = Number(found[1])
    return { from: `${String(year).padStart(4, '0')}-01-01`, to: `${String(year).padStart(4, '0')}-12-31`, day: false }
  }
  found = /^(\d{4})-(\d{2})-(\d{2})$/.exec(words)
  if (found) return valid(Number(found[1]), Number(found[2]), Number(found[3]))
  found = /^(\d{1,2})(?:st|nd|rd|th)? ([a-z.]+) (\d{1,4})$/i.exec(words) ?? null
  if (found) return valid(Number(found[3]), monthIn(found[2]), Number(found[1]))
  found = /^([a-z.]+) (\d{1,2})(?:st|nd|rd|th)? (\d{1,4})$/i.exec(words)
  if (found) return valid(Number(found[3]), monthIn(found[1]), Number(found[2]))
  found = /^([a-z.]+) (\d{1,4})$/i.exec(words)
  if (found) {
    const month = monthIn(found[1])
    const year = Number(found[2])
    if (!month) return null
    const y = String(year).padStart(4, '0')
    return { from: `${y}-${pad(month)}-01`, to: `${y}-${pad(month)}-${pad(lastDay(year, month))}`, day: false }
  }
  return null
}

function valid(year: number, month: number, day: number): Dated | null {
  if (!month || month > 12 || !day || day > lastDay(year, month)) return null
  const at = `${String(year).padStart(4, '0')}-${pad(month)}-${pad(day)}`
  return { from: at, to: at, day: true }
}

export function readDated(text: string | null | undefined): Dated | null {
  const words = (text ?? '').trim()
  if (!words) return null
  const whole = one(words)
  if (whole) return whole
  // Two ends: "1818 to 1831", "1818–1831", "12 March 1990 - 3 April 1991".
  const ends = words.split(/\s*(?:–|—|\bto\b|\s-\s|(?<=^\d{4})-(?=\d{4}$))\s*/i).filter(Boolean)
  if (ends.length !== 2) return null
  const [start, end] = ends.map(one)
  if (!start || !end || end.to < start.from) return null
  return { from: start.from, to: end.to, day: false }
}
