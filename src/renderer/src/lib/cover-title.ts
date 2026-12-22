/**
 * A title set on a drawn cover, whole: the largest size, stepping down from `most` to `least`, at which every word stands
 * whole on its line and all the lines stand in the room, measured in the letters it is set in. Sizes picked by a title's
 * count of letters ran one long word off its cover ("Frankenstei", the owner, 20 Dec). `face`: weight and family, and `px`,
 * how many pixels one unit of size stands for: a face drawn for each size (Fraunces) sets its small letters wider than its
 * large ones, so letters are measured at the size they are set, never at one size and scaled.
 */
let pen: CanvasRenderingContext2D | null = null
export function coverTitle(title: string, face: { weight: number; family: string; px: number }, room: { w: number; h: number }, most: number, least: number, lead: number): { size: number; lines: string[] } {
  pen ??= document.createElement('canvas').getContext('2d')!
  const words = title.trim().split(/\s+/)
  const wide = (line: string): number => pen!.measureText(line).width / face.px
  const set = (size: number): string[] => {
    pen!.font = `${face.weight} ${size * face.px}px ${face.family}`
    return words.reduce<string[]>((lines, word) => {
      const last = lines.at(-1)
      return last && wide(`${last} ${word}`) <= room.w ? [...lines.slice(0, -1), `${last} ${word}`] : [...lines, word]
    }, [])
  }
  for (let size = most; size > least; size -= (most - least) / 16) {
    const lines = set(size)
    if (lines.length * lead * size <= room.h && lines.every((line) => wide(line) <= room.w)) return { size, lines }
  }
  return { size: least, lines: set(least) }
}
