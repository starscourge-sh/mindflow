import { toast } from '@/components/haligtree/ui'
import { host, said } from '@/lib/host'

/** A stored picture, the kind the Mac can read the words in. */
export const readable = (src: string | null | undefined): boolean => !!src && /^(haligtree|mindflow):\/\/assets\/[a-f0-9]{64}\.(png|jpe?g|webp|gif|heic|tiff?|bmp)$/i.test(src) && !!(host().imageText ?? window.api?.imageText)

/** A stored picture's words as the Mac reads them; null when it could not. */
export const readWords = (src: string): Promise<string | null> => (host().imageText ?? window.api?.imageText)?.(src).catch(() => null) ?? Promise.resolve(null)

/** Something the person asked of a picture: a wait is said, as the first one with words after a macOS update takes the Mac minutes (main/vision.ts). */
export async function waited<T>(reading: Promise<T>): Promise<T> {
  const long = setTimeout(() => toast('Your Mac is still reading the picture. The first one after a macOS update takes a few minutes', undefined, 'info'), 3000)
  return reading.finally(() => clearTimeout(long))
}

/** "Copy text from image": the words in the picture, read by the Mac (Apple's Vision), on the clipboard as plain lines. */
export async function copyImageText(src: string): Promise<void> {
  const text = await waited(readWords(src))
  if (text === null) return void said('Could not read the picture', false)
  if (!text.trim()) return void toast('No words in this picture', undefined, 'info')
  await navigator.clipboard.writeText(text).then(
    () => {
      const lines = text.split('\n').length
      said(lines === 1 ? 'Copied the words in the picture' : `Copied ${lines} lines from the picture`)
    },
    () => said('Could not copy it', false)
  )
}
