import { useEffect, useState } from 'react'
import { still as off } from './motion'
import { seeded, typingWaits } from './typing'

/**
 * A placeholder that types itself: each example typed in a person's rhythm
 * (lib/typing.ts), held to be read, cleared, and the next. `still` (Motion off,
 * the field focused or filled) stops it on `rest`; with Motion off from the
 * start it shows the first example whole.
 */
export function useTypedHint(words: string[], still: boolean, rest: string, /** How long before the first letter: a page's headline is glanced at first. */ wait = 1900): string {
  const [shown, setShown] = useState(() => (off() ? words[0] : ''))
  const [stopped, setStopped] = useState(false)
  useEffect(() => {
    if (still) return void setStopped(true)
    setStopped(false)
    if (off()) return void setShown(words[0])
    const random = seeded(7)
    const timers: ReturnType<typeof setTimeout>[] = []
    // It starts once the page's headline has been glanced at: nothing on the page moves while it is.
    let at = wait
    // Four rounds through the list, then it rests on the first, whole.
    for (let round = 0; round < 4; round++) {
      for (const word of words) {
        typingWaits(word, random, 1.4).forEach((pause, i) => {
          at += pause
          timers.push(setTimeout(() => setShown(word.slice(0, i + 1)), at))
        })
        at += 1700
        timers.push(setTimeout(() => setShown(''), at))
        at += 350
      }
    }
    timers.push(setTimeout(() => setShown(words[0]), at))
    return () => timers.forEach(clearTimeout)
  }, [still, words]) // eslint-disable-line react-hooks/exhaustive-deps
  return stopped ? rest : shown
}
