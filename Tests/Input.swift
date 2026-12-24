import AppKit
import SwiftUI

@main struct InputProbe {
  @MainActor static func main() throws {
    let app = NSApplication.shared
    app.setActivationPolicy(.accessory)
    app.finishLaunching()
    setbuf(stdout, nil)
    app.activate(ignoringOtherApps: true)
    let window = NSWindow(
      contentRect: NSRect(x: 0, y: 0, width: 1190, height: 778),
      styleMask: [.titled, .fullSizeContentView], backing: .buffered, defer: false)
    window.isReleasedWhenClosed = false
    let store = Store.shared
    let view = NSHostingView(rootView: Workbench(store: store).preferredColorScheme(.light))
    view.frame = NSRect(x: 0, y: 0, width: 1190, height: 778)
    window.contentView = view
    window.makeKeyAndOrderFront(nil)
    func advance(_ time: Double) {
      RunLoop.current.run(until: Date().addingTimeInterval(time))
      view.layoutSubtreeIfNeeded()
      view.display()
    }
    advance(1.5)
    precondition(store.online, "Backend offline")
    if let path = ProcessInfo.processInfo.environment["PROOF_PNG"],
      let rep = view.bitmapImageRepForCachingDisplay(in: view.bounds)
    {
      view.cacheDisplay(in: view.bounds, to: rep)
      try rep.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: path))
    }
    func input(_ v: NSView) -> NSTextView? {
      if let t = v as? NSTextView, t.isEditable { return t }
      for c in v.subviews { if let t = input(c) { return t } }
      return nil
    }
    guard let text = input(view) else { fatalError("missing input") }
    print("editor", text.frame)
    window.makeFirstResponder(nil)
    for pct in [0.1, 0.5, 0.9] {
      let point = text.convert(NSPoint(x: text.bounds.width * pct, y: 18), to: nil)
      let target = view.hitTest(view.superview!.convert(point, from: nil))
      print("hit", pct, target === text)
      precondition(target === text)
    }
    let loc = text.convert(NSPoint(x: 60, y: 18), to: nil)
    let click = NSEvent.mouseEvent(
      with: .leftMouseDown, location: loc, modifierFlags: [],
      timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber,
      context: nil, eventNumber: 1, clickCount: 1, pressure: 1)!
    let up = NSEvent.mouseEvent(
      with: .leftMouseUp, location: loc, modifierFlags: [],
      timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber,
      context: nil, eventNumber: 2, clickCount: 1, pressure: 0)!
    app.postEvent(up, atStart: true)
    if window.isKeyWindow {
      window.sendEvent(click)
    } else {
      print("Inactive probe window; sending event to hit-tested text view")
      text.mouseDown(with: click)
    }
    advance(0.15)
    print(
      "Active", app.isActive, "Key", window.isKeyWindow, "first responder",
      window.firstResponder === text)
    guard window.firstResponder === text else {
      store.shutdown()
      exit(1)
    }
    func capture(_ name: String) throws {
      guard let dir = ProcessInfo.processInfo.environment["PROOF_DIR"],
        let rep = view.bitmapImageRepForCachingDisplay(in: view.bounds)
      else { return }
      view.cacheDisplay(in: view.bounds, to: rep)
      try rep.representation(using: .png, properties: [:])?.write(
        to: URL(fileURLWithPath: dir + "/" + name + ".png"))
    }
    try capture("empty")
    let initial = text.enclosingScrollView!.frame.height
    text.setMarkedText(
      "ni'hao", selectedRange: NSRange(location: 6, length: 0),
      replacementRange: NSRange(location: NSNotFound, length: 0))
    advance(0.12)
    precondition(text.hasMarkedText() && text.string == "ni'hao" && store.state.messages.isEmpty)
    try capture("pinyin")
    text.insertText("你好", replacementRange: text.markedRange())
    advance(0.12)
    precondition(!text.hasMarkedText() && text.string == "你好")
    text.insertText("\n第二行\n第三行", replacementRange: text.selectedRange())
    advance(0.35)
    let expanded = text.enclosingScrollView!.frame.height
    print("multiline height", initial, expanded)
    try capture("multiline")
    if expanded <= initial + 25 {
      print("FAIL fixed input height")
      store.shutdown()
      exit(1)
    }
    text.insertText(String(repeating: "\n很长的内容", count: 25), replacementRange: text.selectedRange())
    advance(0.22)
    precondition(text.enclosingScrollView!.frame.height <= 165 && text.frame.height > 200)
    text.insertText("", replacementRange: NSRange(location: 0, length: text.string.utf16.count))
    advance(0.25)
    precondition(text.enclosingScrollView!.frame.height == initial)
    text.insertText("你那如何了？", replacementRange: NSRange(location: 0, length: 0))
    advance(0.2)
    let key = NSEvent.keyEvent(
      with: .keyDown, location: loc, modifierFlags: [],
      timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber,
      context: nil, characters: "\r", charactersIgnoringModifiers: "\r", isARepeat: false,
      keyCode: 36)!
    text.keyDown(with: key)
    advance(0.7)
    print(store.state.messages.last?.text ?? "no reply")
    precondition(store.state.messages.last?.role == "assistant" && text.string.isEmpty)
    print("PASS hit testing, mouse focus, Chinese text, Return, status")
    func arrow(_ code: UInt16) {
      let key = NSEvent.keyEvent(
        with: .keyDown, location: loc, modifierFlags: [],
        timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber,
        context: nil, characters: "", charactersIgnoringModifiers: "", isARepeat: false,
        keyCode: code)!
      text.keyDown(with: key)
      advance(0.1)
    }
    arrow(126)
    precondition(text.string == "你那如何了？")
    arrow(125)
    precondition(text.string.isEmpty)
    print("PASS up/down input history")
    let doc = try String(contentsOfFile: "Tests/sample.md", encoding: .utf8)
    let url = URL(fileURLWithPath: FileManager.default.currentDirectoryPath).appendingPathComponent(
      "Tests/sample.md")
    let now = Date().timeIntervalSince1970 * 1000
    store.state.spaces = [
      Space(id: "paper", name: "周报整理", goal: "复盘交付进度，梳理待办", project: "", time: now, files: [])
    ]
    store.state.tasks = [
      Job(
        id: "report", space: "paper", title: "项目周报", state: "done", progress: "已交付", result: doc,
        time: now, agent: "Codex", files: [url.path], prompt: "生成项目周报")
    ]
    store.state.messages = [
      Chat(id: "request", role: "user", text: "把这周的进展整理成一份周报", time: now),
      Chat(id: "answer", role: "assistant", text: doc, time: now, task: "report", space: "paper"),
    ]
    advance(0.5)
    try capture("report")
    store.state.messages = (1...500).map {
      Chat(id: String($0), role: "assistant", text: doc, time: now)
    }
    advance(0.65)
    var durations = [Double]()
    for _ in 0..<60 {
      let start = ProcessInfo.processInfo.systemUptime
      text.insertText("字", replacementRange: text.selectedRange())
      view.layoutSubtreeIfNeeded()
      view.displayIfNeeded()
      durations.append((ProcessInfo.processInfo.systemUptime - start) * 1000)
    }
    print(
      "500-message editor insert+layout p50/p95 ms", durations.sorted()[30], durations.sorted()[56])
    precondition(text.string.count == 60)
    func snapshot<V: View>(_ root: V, _ name: String, _ width: CGFloat, _ height: CGFloat) throws {
      let preview = NSHostingView(
        rootView: root.frame(width: width, height: height).preferredColorScheme(.light))
      window.contentView = preview
      advance(0.4)
      if let dir = ProcessInfo.processInfo.environment["PROOF_DIR"],
        let rep = preview.bitmapImageRepForCachingDisplay(in: preview.bounds)
      {
        preview.cacheDisplay(in: preview.bounds, to: rep)
        try rep.representation(using: .png, properties: [:])?.write(
          to: URL(fileURLWithPath: dir + "/" + name + ".png"))
      }
    }
    try snapshot(DocumentPreview(file: DocumentFile(url: url)), "preview", 760, 560)
    try snapshot(SettingsPanel(store: store, dismiss: {}), "settings", 420, 700)
    try snapshot(SpaceEditor(space: nil, store: store, onSave: { _ in }), "create", 480, 520)
    try snapshot(GlobalSearch(store: store, choose: { _, _ in }), "search", 600, 450)
    store.shutdown()
    window.close()
  }
}
