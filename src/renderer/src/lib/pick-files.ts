import { said } from "./host"

/**
 * Files picked in the Mac's own Open sheet, on this window (main's `files:pick`, src/main/pick-files.ts), as `File`s;
 * none when the sheet is cancelled. The one way any part of the app asks for a file: never the browser's
 * `<input type="file">`, which main never hears of, so quick capture put itself away behind it.
 *
 * `accept` is said as a web page says it (`image/*`, `application/pdf,.pdf`); `title` heads the sheet, in plain words
 * ("Add a PDF"). A file that cannot be read is said, and left out.
 */
export async function pickFiles(ask: { title: string; accept?: string; multiple?: boolean }): Promise<File[]> {
  try {
    const picked = await window.api.haligtree<{ name: string; type: string; bytes: Uint8Array }[]>("files:pick", ask)
    return picked.map((one) => new File([one.bytes as BlobPart], one.name, { type: one.type }))
  } catch (cause) {
    // Said in main's words, without the bridge's "Error invoking remote method …" in front.
    const why = cause instanceof Error ? cause.message.replace(/^Error invoking remote method '[^']*': (Error: )?/, "") : ""
    said(why || "That file could not be read", false)
    return []
  }
}

/**
 * A library's own `<input type="file">` (Excalidraw's Picture tool, through browser-fs-access) asks the same sheet:
 * its `click()` is answered by pickFiles, and the picked files are set on it with the `change` it listens for (none:
 * `cancel`). Called once, before anything that could open one loads (main.tsx). The app's own code never makes one
 * (test/pick-files.test.ts).
 */
export function routeFileInputs(): void {
  const click = HTMLInputElement.prototype.click
  HTMLInputElement.prototype.click = function (this: HTMLInputElement): void {
    if (this.type !== "file") return click.call(this)
    const pictures = !!this.accept && this.accept.split(",").every((one) => /^(image\/|\.(png|jpe?g|gif|webp|avif|svg|heic|heif|bmp|tiff?|ico|jfif)$)/i.test(one.trim()))
    void pickFiles({ title: pictures ? "Choose a picture" : "Choose a file", accept: this.accept, multiple: this.multiple }).then((files) => {
      if (!files.length) return void this.dispatchEvent(new Event("cancel"))
      const data = new DataTransfer()
      for (const file of files) data.items.add(file)
      this.files = data.files
      this.dispatchEvent(new Event("input", { bubbles: true }))
      this.dispatchEvent(new Event("change", { bubbles: true }))
    })
  }
}
