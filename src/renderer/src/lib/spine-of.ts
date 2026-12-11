import { spineColour } from '../../../main/reading-words'

/** A cover's main colour for its spine, "#rrggbb", read from the picture drawn small; null when it cannot be read. */
export const spineOf = (image: string): Promise<string | null> =>
  new Promise((done) => {
    const one = new Image()
    one.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = 24
      canvas.height = 36
      const ink = canvas.getContext('2d', { willReadFrequently: true })
      if (!ink) return done(null)
      ink.drawImage(one, 0, 0, canvas.width, canvas.height)
      done(spineColour(ink.getImageData(0, 0, canvas.width, canvas.height).data))
    }
    one.onerror = () => done(null)
    one.src = image
  })
