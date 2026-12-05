/** foliate-js's overlay drawings (see view.d.ts): a highlight's wash and an underline. */
type Draw = (rects: DOMRect[], options?: Record<string, unknown>) => SVGElement
export class Overlayer {
  static highlight: Draw
  static underline: Draw
  static outline: Draw
}
