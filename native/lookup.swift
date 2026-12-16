// Mac only: built on Apple's Visual Look Up (VisionKit, macOS 14 and later). On Linux this feature is simply absent; no equivalent is built (the owner, 8 Dec).
// Apple's own Look Up on a picture in a note, as Photos and Quick Look have it (the owner, 16 Dec: "add the look up badge
// to pictures"): VisionKit reads the picture's file once (ImageAnalyzer, .visualLookUp) and, when it finds something to
// look up, Apple's own overlay view (ImageAnalysisOverlayView) is laid over the picture in the window, so Apple draws its
// own badge (the star, leaf or painting mark) and opens its own result panel (Artwork, Plant, Pet, Landmark, Book...).
// Nothing is drawn when Apple finds nothing. The page is an Electron web view, so the overlay is a native view of its own,
// placed at the picture's rect in the window's content view and moved as the page says the picture moves.
// The pointer goes through to the page everywhere but Apple's own marks (Through.hitTest).
// Called from native/lookup.m (the N-API side); built with it by native/build-lookup.sh into resources/lookup.node.
import AppKit
import VisionKit

/** Told back to lookup.m: the ask `id`, and whether Apple found something to look up (1) or not (0). */
public typealias Told = @convention(c) (Int32, Int32) -> Void

/** The holder of Apple's view: cut to the part of the picture in sight, and the pointer let through but on Apple's marks. */
final class Through: NSView {
  weak var overlay: ImageAnalysisOverlayView?
  override var isFlipped: Bool { true }
  override func hitTest(_ point: NSPoint) -> NSView? {
    guard let overlay, let hit = super.hitTest(point) else { return nil }
    let at = overlay.convert(point, from: superview)
    return overlay.hasSupplementaryInterface(at: at) || overlay.hasInteractiveItem(at: at) ? hit : nil
  }
}

@MainActor final class LookUp: NSObject, ImageAnalysisOverlayViewDelegate {
  static let shared = LookUp()
  var told: Told?
  let analyzer = ImageAnalyzer()
  /** Each file's answer, read once: what Apple found, or nothing to look up. A failed read is not kept, so it is tried again. */
  var found: [String: ImageAnalysis] = [:]
  var nothing: Set<String> = []
  var reading: [String: Task<ImageAnalysis??, Never>] = [:]
  let holder = Through()
  let overlay = ImageAnalysisOverlayView()
  /** The picture on show (nil once hidden), the window's page view it is in, and its place there. */
  var path: String?
  weak var view: NSView?
  var picture = CGRect.zero
  var clip = CGRect.zero

  override init() {
    super.init()
    overlay.delegate = self
    // Apple's own button in the picture's corner, as Photos and Preview have it, instead of its mark on the subject's
    // middle (the owner, 16 Dec: "can you place it somewhere more subtle"): with .automatic the subject's mark shows only
    // once that button is pressed. Kept a little in from the corner, inside the picture's rounded frame.
    overlay.preferredInteractionTypes = .automatic
    overlay.isSupplementaryInterfaceHidden = false
    overlay.supplementaryInterfaceContentInsets = NSEdgeInsets(top: 0, left: 0, bottom: 6, right: 6)
    holder.overlay = overlay
    holder.clipsToBounds = true
    holder.addSubview(overlay)
  }

  /** What Apple found in the file to look up, or nil. Read once per file; asked twice at once, read once. */
  func analysis(_ path: String) async -> ImageAnalysis? {
    if let kept = found[path] { return kept }
    if nothing.contains(path) { return nil }
    let task = reading[path] ?? Task { @MainActor () -> ImageAnalysis?? in
      do {
        let made = try await analyzer.analyze(imageAt: URL(fileURLWithPath: path), orientation: .up, configuration: ImageAnalyzer.Configuration([.visualLookUp]))
        return .some(made.hasResults(for: .visualLookUp) ? made : nil)
      } catch {
        return .none
      }
    }
    reading[path] = task
    let made = await task.value
    reading[path] = nil
    // Kept within bounds: a book's pictures are read as they are picked, and a long session picks many.
    if found.count + nothing.count > 200 { found.removeAll(); nothing.removeAll() }
    switch made {
    case .some(.some(let analysis)): found[path] = analysis; return analysis
    case .some(.none): nothing.insert(path); return nil
    case .none: return nil
    }
  }

  func show(_ view: NSView, _ path: String, _ id: Int32, _ picture: CGRect, _ clip: CGRect, _ open: Bool) {
    self.view = view
    self.path = path
    self.picture = picture
    self.clip = clip
    Task { @MainActor in
      let made = await analysis(path)
      // Moved on meanwhile (another picture picked, or none): only said, never shown.
      guard self.path == path, let made, let view = self.view else {
        if self.path == path { hide() }
        told?(id, made == nil ? 0 : 1)
        return
      }
      if overlay.analysis !== made { overlay.analysis = made }
      if holder.superview !== view { view.addSubview(holder, positioned: .above, relativeTo: nil) }
      place()
      if open { openPanel() }
      told?(id, 1)
    }
  }

  func move(_ picture: CGRect, _ clip: CGRect) {
    self.picture = picture
    self.clip = clip
    if holder.superview != nil { place() }
  }

  func hide() {
    path = nil
    holder.removeFromSuperview()
  }

  /** The holder at the part of the picture in sight, Apple's view at the whole picture inside it (top-left points in). */
  func place() {
    guard let view = holder.superview else { return }
    holder.isHidden = clip.isEmpty
    let y = view.isFlipped ? clip.minY : view.bounds.height - clip.maxY
    holder.frame = CGRect(x: clip.minX, y: y, width: clip.width, height: clip.height)
    overlay.frame = CGRect(x: picture.minX - clip.minX, y: picture.minY - clip.minY, width: picture.width, height: picture.height)
    overlay.setContentsRectNeedsUpdate()
  }

  /**
   * "Look Up" chosen from the picture's own menu: Apple's panel opened as its badge would. The overlay's own menu holds
   * Apple's "Look Up" line (MenuTag.lookupItem, the public tag for finding it); that line is run, as a click on it would.
   * Where the line is not there the badge stays on the picture to be clicked.
   */
  func openPanel() {
    guard let window = overlay.window else { return }
    let middle = overlay.convert(NSPoint(x: overlay.bounds.midX, y: overlay.bounds.midY), to: nil)
    guard let event = NSEvent.mouseEvent(with: .rightMouseDown, location: middle, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
      windowNumber: window.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: 1),
      let menu = overlay.menu(for: event), let item = Self.lookUpLine(menu), let action = item.action else { return }
    NSApp.sendAction(action, to: item.target, from: item)
  }

  static func lookUpLine(_ menu: NSMenu) -> NSMenuItem? {
    for item in menu.items {
      if item.tag == ImageAnalysisOverlayView.MenuTag.lookupItem { return item }
      if let sub = item.submenu, let inner = lookUpLine(sub) { return inner }
    }
    return nil
  }
}

/** The window's page view from Electron's handle (a pointer to its NSView), as glass.mm reads it. */
private func pageView(_ handle: UnsafeRawPointer) -> NSView {
  let view = Unmanaged<NSView>.fromOpaque(handle).takeUnretainedValue()
  return view.window?.contentView ?? view
}

@_cdecl("ht_lookup_listen") public func htLookupListen(_ told: Told) {
  MainActor.assumeIsolated { LookUp.shared.told = told }
}

@_cdecl("ht_lookup_show") public func htLookupShow(_ handle: UnsafeRawPointer, _ path: UnsafePointer<CChar>, _ id: Int32,
  _ x: Double, _ y: Double, _ width: Double, _ height: Double, _ cx: Double, _ cy: Double, _ cwidth: Double, _ cheight: Double, _ open: Bool) {
  let file = String(cString: path)
  MainActor.assumeIsolated {
    LookUp.shared.show(pageView(handle), file, id, CGRect(x: x, y: y, width: width, height: height), CGRect(x: cx, y: cy, width: cwidth, height: cheight), open)
  }
}

@_cdecl("ht_lookup_move") public func htLookupMove(_ x: Double, _ y: Double, _ width: Double, _ height: Double, _ cx: Double, _ cy: Double, _ cwidth: Double, _ cheight: Double) {
  MainActor.assumeIsolated { LookUp.shared.move(CGRect(x: x, y: y, width: width, height: height), CGRect(x: cx, y: cy, width: cwidth, height: cheight)) }
}

@_cdecl("ht_lookup_hide") public func htLookupHide() {
  MainActor.assumeIsolated { LookUp.shared.hide() }
}
