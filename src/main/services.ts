// Mac only: built on the Mac's Services menu (native/services). On Linux this feature is simply absent; no equivalent is built (the owner, 8 Dec).
import { Notification } from 'electron'
import servicesFile from '../../resources/services.node?asset&asarUnpack'
import { captureSent, setting } from './captures'
import { clip } from './clip'
import { plural } from './dates'

/**
 * "Send to Haligtree" (words) and "Send files to Haligtree" (Finder) in every app's Services menu (native/services.mm; the menu
 * lines themselves are declared in electron-builder.yml, each its own name: macOS treats two alike as one): words picked anywhere land in
 * the Inbox as a quote, saying the app and page they came from, with nothing
 * copied, and a notification says so (heard only with Sounds on). Every Mac; listed by macOS once the
 * app is in /Applications.
 */
type Sent = { text?: string; app?: string; url?: string; title?: string; files?: string }
let send: ((text: string, url?: string) => void) | null = null
/** What files picked in Finder become (index.ts: any file into Media, Markdown or text a note): what it says of them. */
let takeFiles: (paths: string[]) => Promise<{ words: number; said: string }> = async () => ({ words: 0, said: '' })
export const whenFilesSent = (take: typeof takeFiles): void => void (takeFiles = take)

/**
 * Continuity Camera (iphone.ts, Mac only): the pictures an iPhone made, as paths to files in the temporary folder, and the
 * native menu ("Take Photo", "Scan Documents", "Add Sketch") that asks it to. `askPhone` is false where there is none.
 */
let phoned: (paths: string[]) => void = () => undefined
let phoneMenu: (() => boolean) | null = null
export const whenPhoned = (take: typeof phoned): void => void (phoned = take)
// False with no window in front to pop it in. A test run never pops the menu on the person's screen: it answers that it would have.
export const askPhone = (): boolean => (process.env.HALIGTREE_QA_AWAY ? !!phoneMenu : !!phoneMenu?.())

export function registerServices(): void {
  if (process.platform !== 'darwin') return
  try {
    const module = { exports: {} as { listen?: (told: (sent: Sent) => void) => void; send?: typeof send } }
    process.dlopen(module, servicesFile)
    module.exports.listen?.((sent) => {
      if (sent.files) {
        void takeFiles(sent.files.split('\n').filter(Boolean)).then(({ words, said }) => {
          if (!words && !said) return
          const body = said || (words === 1 ? 'A file from Finder' : `${plural(words, 'file')} from Finder`)
          // Under test nothing shows on the screen: a walk reads what it would have said.
          if (process.env.HALIGTREE_QA_AWAY) return void Object.assign(globalThis, { servicesSaid: body })
          const sounds = setting('sounds', true)
          new Notification({ title: said ? 'From Finder' : 'In your Inbox', body, silent: !sounds }).show()
        })
        return
      }
      // Under test nothing shows on the screen.
      if (!sent.text || !captureSent(sent.text, sent) || process.env.HALIGTREE_QA_AWAY) return
      const words = sent.text.replace(/\s+/g, ' ').trim()
      const sounds = setting('sounds', true)
      new Notification({ title: 'In your Inbox', body: `${clip(words, 90)}${sent.app ? `\nFrom ${sent.app}` : ''}`, silent: !sounds }).show()
    })
    send = module.exports.send ?? null
    const phone = module.exports as { iphone?: (told: (sent: { files?: string }) => void) => void; iphoneMenu?: () => boolean }
    if (phone.iphone && phone.iphoneMenu) {
      phone.iphone((sent) => sent.files && phoned(sent.files.split('\n').filter(Boolean)))
      phoneMenu = phone.iphoneMenu
      // A probe has no phone: it hands over a picture as the phone would.
      if (process.env.HALIGTREE_QA_AWAY) Object.assign(globalThis, { iphoneArrives: (paths: string[]) => phoned(paths) })
    }
    // A probe sends words through the same path, as macOS would.
    if (process.env.HALIGTREE_QA_AWAY) Object.assign(globalThis, { servicesSend: send, servicesSendFiles: (module.exports as { sendFiles?: (paths: string) => void }).sendFiles })
  } catch {
    // No Services line: the rest of the app is unchanged.
  }
}
