// A test run's moved clock (sandbox({ at }) in qa/sandbox-lib.mjs), set as the app starts rather than after: qa/harness.mjs
// loads this file ahead of the app's own code (electron -r) when HALIGTREE_QA_SHIFT gives the offset in ms. Main is
// moved before its first line runs, and every window before its page's first line runs (a preload of the session), so
// even a sandbox laid down in the first second is laid down by the moved clock. Moved after launch, the first window was
// already setting the book out by the real clock: a probe set to Sunday then read a book from three days later (16 Dec).

/** The clock moved by `offset` ms, in whichever process runs it (main or a window). */
function shiftClock(offset) {
  const Real = globalThis.__realDate ?? Date
  globalThis.__realDate = Real
  class Shifted extends Real {
    constructor(...args) { if (args.length) super(...args); else super(Real.now() + offset) }
    static now() { return Real.now() + offset }
  }
  globalThis.Date = Shifted
  // In main, the reading thread too (src/main/reader.ts): Home and the Week's page are read there, and by the real
  // clock a Sunday-evening run read the real Monday's week, nothing caught in it (14 Dec). Absent in a window.
  globalThis.readerClock?.(offset)
}
exports.shiftClock = shiftClock

const offset = Number(process.env.HALIGTREE_QA_SHIFT)
if (process.versions.electron && process.env.HALIGTREE_QA_SHIFT && Number.isFinite(offset)) {
  if (process.type === 'browser') {
    shiftClock(offset)
    const { app, session } = require('electron')
    // Ahead of the app's own "ready" (this file runs first): the reading thread is told once the app's code has loaded,
    // and every window of the session runs this file as a preload before its page.
    app.once('ready', () => {
      globalThis.readerClock?.(offset)
      session.defaultSession.registerPreloadScript({ type: 'frame', filePath: __filename })
    })
  } else if (process.type === 'renderer') {
    const { contextBridge } = require('electron')
    if (process.contextIsolated) contextBridge.executeInMainWorld({ func: shiftClock, args: [offset] })
    else shiftClock(offset)
  }
}
