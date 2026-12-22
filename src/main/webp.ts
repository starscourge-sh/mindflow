import { BrowserWindow } from 'electron'
import { encodeWebP } from './webp-encode'

export { isShot, smaller, TURNS } from './webp-encode'

/**
 * A hidden page that encodes, for as long as `work` runs, then closed: one page for a whole batch (the command turns
 * hundreds through one). Nothing is shown and it takes no focus.
 */
export async function inPage<T>(work: (encode: (bytes: Uint8Array) => Promise<Uint8Array | null>) => Promise<T>): Promise<T> {
  const page = new BrowserWindow({ show: false, focusable: false, skipTaskbar: true, webPreferences: { sandbox: true, backgroundThrottling: false } })
  try {
    await page.loadURL('about:blank')
    const run = `(${encodeWebP.toString()})`
    return await work(async (bytes) => {
      const out: string | null = await page.webContents.executeJavaScript(
        `${run}(Uint8Array.fromBase64(${JSON.stringify(Buffer.from(bytes).toString('base64'))})).then((one) => one && one.toBase64())`
      )
      return out ? new Uint8Array(Buffer.from(out, 'base64')) : null
    })
  } finally {
    page.destroy()
  }
}
