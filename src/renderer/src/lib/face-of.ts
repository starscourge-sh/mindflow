/**
 * The face an element's words are drawn in, whole, as a `font` value: for a pen that measures them or a copy that wears
 * them. Put together from its parts, never read as `getComputedStyle(el).font`: that is empty as soon as the face holds
 * more than the shorthand can say (figures of one width, on every page's numbers), and a pen given nothing keeps its own
 * small letters: the book's name at the sidebar's foot was measured 54 wide where it stood 69, and was cut twice (23 Dec).
 */
export const faceOf = (el: Element): string => {
  const { fontStyle, fontWeight, fontSize, lineHeight, fontFamily } = getComputedStyle(el)
  return `${fontStyle} ${fontWeight} ${fontSize}/${lineHeight} ${fontFamily}`
}
