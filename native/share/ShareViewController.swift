// "Share › Haligtree" in the Share menu of Safari, Dia and most apps (the owner, 8 Dec, item 69). Mac only: this is an
// Apple Share extension, built by native/build-share.sh into Haligtree.app/Contents/PlugIns, and it has no counterpart on Linux.
//
// It has no window. macOS hands it what the app shared: the page's exact address, the page's name and any words picked.
// It writes them as one small JSON file into the folder Haligtree watches (src/main/share.ts) and wakes Haligtree
// without bringing it to the front, then says it is done. A drop folder rather than a link of its own, so a web
// page can never put words into the Inbox by opening an address.
import Cocoa
import UniformTypeIdentifiers

@objc(ShareViewController)
class ShareViewController: NSViewController {
  override func loadView() {
    view = NSView(frame: NSRect(x: 0, y: 0, width: 1, height: 1))
  }

  override func viewDidLoad() {
    super.viewDidLoad()
    var url = ""
    var text = ""
    var title = ""
    let group = DispatchGroup()
    let lock = NSLock()
    for item in (extensionContext?.inputItems as? [NSExtensionItem]) ?? [] {
      if title.isEmpty, let name = item.attributedTitle?.string, !name.isEmpty { title = name }
      // The words an app picked often arrive as the item's own text.
      if let said = item.attributedContentText?.string, !said.isEmpty { text = said }
      for provider in item.attachments ?? [] {
        if provider.hasItemConformingToTypeIdentifier(UTType.url.identifier) {
          group.enter()
          provider.loadItem(forTypeIdentifier: UTType.url.identifier, options: nil) { value, _ in
            if let address = value as? URL, address.scheme?.hasPrefix("http") == true {
              lock.lock(); if url.isEmpty { url = address.absoluteString }; lock.unlock()
            }
            group.leave()
          }
        }
        if provider.hasItemConformingToTypeIdentifier(UTType.plainText.identifier) {
          group.enter()
          provider.loadItem(forTypeIdentifier: UTType.plainText.identifier, options: nil) { value, _ in
            if let said = value as? String, !said.isEmpty { lock.lock(); text = said; lock.unlock() }
            group.leave()
          }
        }
      }
    }
    group.notify(queue: .main) { [self] in
      // Some apps share the address as the text itself: that is an address, not words.
      if url.isEmpty, text.hasPrefix("http"), !text.contains(" "), !text.contains("\n") { url = text; text = "" }
      if text == url { text = "" }
      if url.isEmpty && text.isEmpty {
        extensionContext?.cancelRequest(withError: NSError(domain: "Haligtree", code: 1, userInfo: [NSLocalizedDescriptionKey: "There was nothing to keep: no address and no words"]))
        return
      }
      // Done only once it is written: a full disk or a folder that takes nothing goes back to the app that shared as why.
      do {
        try hand(url: url, title: title, text: text)
        extensionContext?.completeRequest(returningItems: nil)
      } catch {
        extensionContext?.cancelRequest(withError: NSError(domain: "Haligtree", code: 2, userInfo: [NSLocalizedDescriptionKey: "Not kept in Haligtree: \(error.localizedDescription)", NSUnderlyingErrorKey: error]))
      }
    }
  }

  /// The folder Haligtree watches, in the real home (this extension's own home is its sandbox).
  private func dropFolder() -> URL {
    let home = String(cString: getpwuid(getuid()).pointee.pw_dir)
    return URL(fileURLWithPath: home).appendingPathComponent("Library/Application Support/Haligtree Share", isDirectory: true)
  }

  private func hand(url: String, title: String, text: String) throws {
    let folder = dropFolder()
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    let name = UUID().uuidString
    // Written under a name Haligtree does not read, then renamed whole: it never sees half a file.
    let partial = folder.appendingPathComponent("\(name).part")
    let whole = folder.appendingPathComponent("\(name).json")
    let said: [String: Any] = ["url": url, "title": title, "text": text, "at": ISO8601DateFormatter().string(from: Date())]
    do {
      try JSONSerialization.data(withJSONObject: said).write(to: partial)
      try FileManager.default.moveItem(at: partial, to: whole)
    } catch {
      try? FileManager.default.removeItem(at: partial)
      throw error
    }
    // Haligtree is three folders up from this extension's own binary (Haligtree.app/Contents/PlugIns/….appex). Opened
    // without coming to the front; if it was not running it starts and finds the file waiting.
    let app = Bundle.main.bundleURL.deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
    let how = NSWorkspace.OpenConfiguration()
    how.activates = false
    NSWorkspace.shared.openApplication(at: app, configuration: how, completionHandler: nil)
  }
}
