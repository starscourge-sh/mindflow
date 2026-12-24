/**
 * Which of a shared deck's fields link it to the rest of the book, guessed
 * from the note type's field names in any of the common languages: the field
 * naming who made each thing (each a Sources page) and the fields naming its
 * kind (a movement, a period: each value a #tag). No Electron here, so tests
 * read it directly.
 */

/** Fields naming who made the thing a card is about: the card's "who", so each one is a Sources page. */
const WHO_FIELD = /^(artists?|artistes?|artista|kunstler(in)?|maler(in)?|peintre|pintor|pittore|painters?|sculptors?|sculpteur|bildhauer|authors?|auteur|autor(in)?|autore|composers?|compositeur|komponist(in)?|compositor|compositore|creators?|createur|poets?|poete|dichter(in)?|poeta|writers?|ecrivain|schriftsteller(in)?|escritor|scrittore|directors?|realisateur|regisseur(in)?|director|regista|architects?|architecte|architekt(in)?|arquitecto|architetto|photographers?|photographe|fotograf(in)?|scientists?|thinkers?|philosophers?|philosophe|philosoph(in)?|by|made by|artist name|creator name|художник|автор|композитор|поэт|поет|писатель|скульптор|архитектор|режиссер|режисер|фотограф|философ|ученыи|καλλιτεχνης|ζωγραφος|συγγραφεας|συνθετης|ποιητης|γλυπτης|αρχιτεκτονας|σκηνοθετης|φιλοσοφος|作者名?|著者名?|作家|画家|畫家|藝術家|艺术家|芸術家|作曲家|诗人|詩人|雕塑家|彫刻家|建筑师|建築家|导演|導演|監督|哲学家|哲學家|哲学者|작가|저자|화가|예술가|작곡가|시인|조각가|건축가|감독|철학자|الفنان|الرسام|المؤلف|الكاتب|الشاعر|الملحن|אמן|צייר|סופר|מחבר|משורר|מלחין)$/
/** A field's name as the guessing reads it, in any script: lower case, accents off ("Künstler" is "kunstler", "Поэт" itself), spaces kept single. */
const plainName = (name: string): string => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M} ]+/gu, ' ').replace(/\s+/g, ' ').trim()
/** The field a deck's cards name their maker in, by the note type's field names; null when none looks like one. */
export const whoFieldOf = (fields: string[]): string | null => fields.find((name) => WHO_FIELD.test(plainName(name))) ?? null
/** The fields a deck's cards name their kind in: each value a #tag. */
export const kindFieldsOf = (fields: string[]): string[] => fields.filter((name) => KIND_FIELD.test(plainName(name)))
/** Fields naming the kind of thing it is (a movement, a period, a genre): each value a #tag that links the deck to your own notes. */
const KIND_FIELD = /movement|mouvement|bewegung|movimiento|movimento|period|periode|periodo|epoche|epoque|epoca|\bera\b|\bage\b|style|\bstil\b|stile|estilo|genre|gattung|genero|school|ecole|schule|escuela|scuola|dynasty|dynastie|tradition|\bism\b|направление|течение|период|період|эпоха|епоха|стиль|жанр|школа|κινημα|ρευμα|περιοδος|εποχη|στυλ|υφος|σχολη|时期|時期|时代|時代|朝代|年代|流派|画派|畫派|学派|學派|风格|風格|様式|运动|運動|体裁|體裁|ジャンル|시대|시기|양식|사조|유파|장르|العصر|الفترة|الحركة|الأسلوب|תקופה|סגנון|זרם/

/** A deck's kind fields' values as #tag words: a movement or a period ("Baroque"), never a date or a list. */
export const kindTags = (values: string[]): string[] =>
  values.map((value) => value.trim()).filter((value) => value && value.length <= 40 && !/\d|[,;/]/.test(value)).map(tagWord)

/** Words for a tag here: lower case, "::" levels joined by "-", spaces as "-". */
export const tagWord = (name: string): string =>
  name.toLowerCase().split('::').map((part) => part.trim().replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '')).filter(Boolean).join('-')

/** How many names are read out before the rest are only counted. */
const SAID = 3
/**
 * Decks as a person says them: “Great Works of Art::Artists” is “Great Works of Art: Artists”, and a deck of 410 topics
 * is “AnKing: 410 decks”, never all their names.
 */
export function deckNames(full: string[]): string[] {
  const tops = new Map<string, Set<string>>()
  for (const name of full) {
    const [top, ...rest] = name.split('::').map((part) => part.trim())
    const parts = tops.get(top) ?? tops.set(top, new Set()).get(top)!
    if (rest.length) parts.add(rest.join(': '))
  }
  const said = [...tops].map(([top, parts]) => (parts.size > SAID ? `${top}: ${parts.size.toLocaleString('en')} decks` : parts.size ? `${top}: ${[...parts].join(', ')}` : top))
  return said.length > SAID ? [...said.slice(0, SAID - 1), `${(said.length - SAID + 1).toLocaleString('en')} more decks`] : said
}
