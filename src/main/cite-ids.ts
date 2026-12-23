/** How a DOI or an ISBN is known in typed or pasted words; shared by the main process and the page. */
import { clip } from './clip.ts'

/** A DOI in what was typed or pasted: bare, "doi:", or a doi.org link. */
export const doiIn = (text: string): string | null => {
  const found = /(?:^|\s|doi:\s*|doi\.org\/)(10\.\d{4,9}\/[^\s"<>]+)/i.exec(text.trim())
  return found ? found[1].replace(/[.,;)\]]+$/, '') : null
}

/** An ISBN in what was typed: ten or thirteen digits (the last may be X), hyphens and spaces allowed, its check digit right. */
export const isbnIn = (text: string): string | null => {
  const bare = text.trim().replace(/^isbn(?:-1[03])?:?\s*/i, '')
  if (!/^[\d\s-]+[\dXx]$/.test(bare)) return null
  const digits = bare.replace(/[\s-]/g, '').toUpperCase()
  if (digits.length === 13 && /^\d{13}$/.test(digits)) {
    const sum = [...digits].reduce((all, one, at) => all + Number(one) * (at % 2 ? 3 : 1), 0)
    return sum % 10 === 0 ? digits : null
  }
  if (digits.length === 10 && /^\d{9}[\dX]$/.test(digits)) {
    const sum = [...digits].reduce((all, one, at) => all + (one === 'X' ? 10 : Number(one)) * (10 - at), 0)
    return sum % 11 === 0 ? digits : null
  }
  return null
}

/** Words that are a DOI or a doi.org link and nothing else. */
export const loneDoi = (text: string): string | null => (/^\s*(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)?10\.\d{4,9}\/\S+\s*$/i.test(text) ? doiIn(text) : null)

export const names = (authors: string): string[] => authors.split(';').map((one) => one.trim()).filter(Boolean)
/** The small words a surname may begin with, written small as people write them: “Simone de Beauvoir” is de Beauvoir, “Leonardo da Vinci” da Vinci. */
const BEFORE = /^(?:da|de|del|della|den|der|des|di|do|dos|du|la|le|ten|ter|van|vom|von|zu|zur|af|av|al|el|bin|ibn|'t|’t)$/
/** A name in its two halves: “Vincent van Gogh” and “van Gogh, Vincent” alike. */
const halves = (name: string): [given: string, surname: string] => {
  if (name.includes(',')) return [name.slice(name.indexOf(',') + 1).trim(), name.slice(0, name.indexOf(',')).trim()]
  const words = name.trim().split(/\s+/)
  let at = words.length - 1
  while (at > 0 && BEFORE.test(words[at - 1])) at--
  return [words.slice(0, at).join(' '), words.slice(at).join(' ')]
}
export const surname = (name: string): string => halves(name)[1]
export const given = (name: string): string => halves(name)[0]

/** "(Shelley 1831, p. 82)": the first author's surname ("and" a second, "et al." for more), or a short title, then year and page. */
export function chipLabel(attrs: { work?: string; authors?: string; year?: string; page?: string; pending?: string }): string {
  if (attrs.pending && !attrs.work) return `(${attrs.pending})`
  const who = names(attrs.authors ?? '')
  const lead = who.length > 2 ? `${surname(who[0])} et al.` : who.length === 2 ? `${surname(who[0])} and ${surname(who[1])}` : who.length ? surname(who[0]) : shortTitle(attrs.work ?? '')
  return `(${[lead, attrs.year].filter(Boolean).join(' ')}${attrs.page ? `, p. ${attrs.page}` : ''})`
}
const shortTitle = (title: string): string => clip(title, 28)
