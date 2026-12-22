import type { HotUpdateOptions, Plugin } from 'vite'

/** More files than a person saves at once: a branch brought in, or changed to. */
const MANY = 12
/** How long nothing new has changed before the files count as one change. */
const SETTLED = 100

/**
 * Many files changed at once load the windows again once, not once for each file (the dev server only).
 *
 * Bringing a branch into the folder `npm run dev` runs from changed 437 files, and the server told every open window
 * about each in turn. Most of the app's files import each other the long way round, so nearly every one meant loading
 * the window again, about 2,500 files each time, eight windows over: 25 minutes later it was still at it, with one
 * core busy throughout (the owner, 22 Dec: "you are maxing out my cpu"). A few files saved are told as they always were.
 */
export const oneReload = (): Plugin => {
  let now: { files: Set<string>; said: boolean; again: () => void; settled: Promise<void> } | null = null
  const begin = (): NonNullable<typeof now> => {
    let timer: NodeJS.Timeout, done: () => void
    const settled = new Promise<void>((resolve) => (done = resolve))
    const again = (): void => {
      clearTimeout(timer)
      timer = setTimeout(() => ((now = null), done()), SETTLED)
    }
    return { files: new Set(), said: false, again, settled }
  }
  return {
    name: 'haligtree-one-reload',
    hotUpdate: {
      order: 'pre',
      async handler({ file }: HotUpdateOptions) {
        if (this.environment.name !== 'client') return
        const group = (now ??= begin())
        group.files.add(file)
        group.again()
        await group.settled
        if (group.files.size <= MANY) return
        if (!group.said) this.environment.hot.send({ type: 'full-reload', path: '*' })
        group.said = true
        return []
      }
    }
  }
}
