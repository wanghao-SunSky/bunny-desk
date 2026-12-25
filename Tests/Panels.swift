import AppKit
import QuartzCore
import SwiftUI

/// Runs the full macOS window in a disposable profile. This probe never dispatches a job.
@main struct PanelProbe {
  private static func makeSnapshot(_ folder: URL) throws -> Snapshot {
    var state = Snapshot()
    let now = Date().timeIntervalSince1970 * 1000
    let sample = try String(contentsOfFile: "Tests/sample.md", encoding: .utf8)
    let paragraphs = (1...155).map { "## 第 \($0) 节\n\n" + sample }.joined(separator: "\n\n")
    state.conversation = "test"
    for n in 0...1 {
      let id = "project-\(n)"
      let result = n == 0 ? paragraphs : String(repeating: sample + "\n", count: 5)
      let file = folder.appendingPathComponent("report-\(n).md")
      try result.write(to: file, atomically: true, encoding: .utf8)
      state.spaces.append(
        Space(
          id: id, name: "事项样本\(n)", goal: String(repeating: "逐条核对交付进展和项目状态。", count: 7),
          project: "", time: now - Double(n) * 1000, files: []))
      let activity = (1...(n == 0 ? 1 : 23)).map { i in
        Activity(text: "事项\(n)的第\(i)次状态更新", time: now - Double(60 - i) * 1000)
      }
      state.tasks.append(
        Job(
          id: "job-\(n)", space: id, title: "报告任务\(n)", state: "done", progress: "已交付",
          result: result, time: now, agent: "Codex", files: [file.path], prompt: "请检查这份周报。",
          startedAt: now - 65000, finishedAt: now, activity: activity,
          receipt: file.path, messageId: "message-\(15 + 2*n)"))
    }
    for i in 0..<18 {
      let job = state.tasks.first { $0.messageId == "message-\(i)" }
      state.messages.append(
        Chat(
          id: "message-\(i)", role: i.isMultiple(of: 2) ? "user" : "assistant",
          text: job.map { String($0.result.prefix(4400)) }
            ?? (i.isMultiple(of: 2) ? "整理周报" : "收到需求，核对当前进度。"),
          time: now - Double(18 - i) * 1000, task: job?.id, space: job?.space, files: job?.files,
          source: job.map { _ in ReplySource(kind: "worker") }))
    }
    if ProcessInfo.processInfo.environment["PANEL_STRESS"] == "1" {
      for i in 2..<50 {
        var next = state.spaces[i % 2]
        next.id = "archived-\(i)"
        next.name = "历史事项\(i)"
        next.time -= Double(i) * 200000
        state.spaces.append(next)
      }
      for i in 2..<60 {
        var work = state.tasks[i % 2]
        work.id = "archive-work-\(i)"
        work.title = "已交付工作\(i)"
        work.time -= Double(i) * 200000
        work.finishedAt = work.time
        work.result = "已完成"
        work.messageId = nil
        work.receipt = nil
        work.files = (1...4).map { folder.appendingPathComponent("资料-\(i)-\($0).md").path }
        work.activity = (1...24).map {
          Activity(text: "工作\(i)步骤\($0)", time: work.time + Double($0))
        }
        state.tasks.append(work)
      }
      let more = (0..<482).map { i in
        Chat(
          id: "chat-\(i)", role: i % 2 == 0 ? "user" : "assistant", text: "历史进度消息\(i)",
          time: now - 1_200_000 - Double(482 - i))
      }
      state.messages = more + state.messages
    }
    let historyCount = ProcessInfo.processInfo.environment["PANEL_STRESS"] == "1" ? 500 : 6
    state.history = (0..<historyCount).map { i in
      PastChat(
        archived: i % 3 == 2, id: i == 0 ? "test" : "history-\(i)",
        title: "会话记录 \(i) 的最新工作和讨论", time: now - Double(i) * 60_000)
    }
    return state
  }

  @MainActor private static func elements(in root: NSView, includingText: Bool) -> [(
    labels: [String], frame: NSRect
  )] {
    var found = [(labels: [String], frame: NSRect)]()
    func scan(_ node: NSObject, depth: Int) {
      guard depth < 40 else { return }
      if let view = node as? NSView, view.isHiddenOrHasHiddenAncestor { return }
      func read(_ attr: String) -> AnyObject? {
        let selector = NSSelectorFromString(attr)
        return node.responds(to: selector) ? node.perform(selector)?.takeUnretainedValue() : nil
      }
      let role = read("accessibilityRole") as? String
      if role == "AXButton" || role == "AXLink"
        || (includingText && (role == "AXStaticText" || role == "AXTextField"))
      {
        let names = [
          "accessibilityLabel", "accessibilityTitle", "accessibilityHelp", "accessibilityValue",
        ].compactMap {
          read($0) as? String
        }
        let frame: NSRect = (node as AnyObject).accessibilityFrame()
        if !frame.isEmpty { found.append((names, frame)) }
      }
      for item in read("accessibilityChildren") as? [NSObject] ?? [] {
        scan(item, depth: depth + 1)
      }
    }
    scan(root, depth: 0)
    return found
  }

  @MainActor static func main() throws {
    setbuf(stdout, nil)
    let env = ProcessInfo.processInfo.environment
    guard let profile = env["BUNNY_DESK_PROFILE"], profile.hasPrefix("/tmp/bunny-panels-") else {
      fatalError("Run through scripts/panels.sh with a disposable profile")
    }
    let app = NSApplication.shared
    app.setActivationPolicy(.accessory)
    app.finishLaunching()
    func enableAccessibility() {
      let local = AXUIElementCreateApplication(getpid())
      var role: CFTypeRef?
      _ = AXUIElementCopyAttributeValue(local, kAXRoleAttribute as CFString, &role)
    }
    let launch = env["PANEL_LAUNCH"] ?? ""
    if launch.isEmpty { enableAccessibility() }
    let store = Store.shared
    defer { store.shutdown() }
    let snapshot = try makeSnapshot(URL(fileURLWithPath: profile))
    if !launch.isEmpty {
      for _ in 0..<80 where !store.online {
        RunLoop.current.run(until: Date().addingTimeInterval(0.05))
      }
      precondition(store.online)
      store.state = snapshot
    }
    let bounds = NSRect(x: 0, y: 0, width: 1190, height: 820)
    let window = NSWindow(
      contentRect: bounds, styleMask: [.titled, .fullSizeContentView], backing: .buffered,
      defer: false)
    window.isReleasedWhenClosed = false
    let suite = "bunny.desk.panels-" + UUID().uuidString
    let defaults = UserDefaults(suiteName: suite)!
    defer { defaults.removePersistentDomain(forName: suite) }
    let started = CACurrentMediaTime()
    let view = NSHostingView(
      rootView: Workbench(store: store).defaultAppStorage(defaults).preferredColorScheme(.light))
    window.contentView = view
    view.frame = bounds
    window.orderBack(nil)
    func draw() {
      view.layoutSubtreeIfNeeded()
      view.displayIfNeeded()
      CATransaction.flush()
    }
    func advance(_ seconds: Double) {
      RunLoop.current.run(until: Date().addingTimeInterval(seconds))
      draw()
    }
    let originalSession: Snapshot
    if launch.isEmpty {
      for _ in 0..<80 where !store.online { advance(0.05) }
      precondition(store.online)
      advance(0.3)
      originalSession = store.state
      store.state = snapshot
      advance(0.45)
    } else {
      originalSession = store.state
      draw()
      print("first render", launch, String(format: "%.2f", (CACurrentMediaTime() - started) * 1000))
    }

    func capture(_ name: String) throws {
      guard let folder = env["PROOF_DIR"] else { return }
      let image = view.bitmapImageRepForCachingDisplay(in: view.bounds)!
      view.cacheDisplay(in: view.bounds, to: image)
      try image.representation(using: .png, properties: [:])!.write(
        to: URL(fileURLWithPath: folder).appendingPathComponent("switch-" + name + ".png"))
    }

    func point(_ prefix: String, includingText: Bool = false, left: Bool = false) -> NSPoint? {
      let candidates = elements(in: view, includingText: includingText).filter { item in
        item.labels.contains(where: { $0.hasPrefix(prefix) })
      }
      for item in candidates {
        let mouse = window.convertPoint(fromScreen: NSPoint(x: item.frame.midX, y: item.frame.midY))
        if (left ? mouse.x < bounds.midX : mouse.x > bounds.midX) && bounds.contains(mouse) {
          return mouse
        }
      }
      return nil
    }
    var samples = [String: [Double]]()
    var count = 0
    var measuring = false
    func press(at loc: NSPoint) -> (start: Double, elapsed: Double, nextDraw: Double) {
      func make(_ type: NSEvent.EventType) -> NSEvent {
        .mouseEvent(
          with: type, location: loc, modifierFlags: [],
          timestamp: ProcessInfo.processInfo.systemUptime,
          windowNumber: window.windowNumber, context: nil, eventNumber: count, clickCount: 1,
          pressure: type == .leftMouseDown ? 1 : 0)!
      }
      let down = make(.leftMouseDown)
      let up = make(.leftMouseUp)
      let hit = window.contentView?.hitTest(loc)
      precondition(!(hit is NSTextField) && !(hit is NSTextView), "Control obscured at \(loc)")
      let start = CACurrentMediaTime()
      // AppKit buttons may consume mouse-up inside a tracking loop during mouse-down.
      app.postEvent(up, atStart: true)
      window.sendEvent(down)
      if let queued = app.nextEvent(
        matching: .leftMouseUp, until: .distantPast,
        inMode: .default, dequeue: true)
      {
        window.sendEvent(queued)
      }
      draw()
      let ms = (CACurrentMediaTime() - start) * 1000
      advance(0.007)
      let nextDraw = (CACurrentMediaTime() - start) * 1000
      count += 1
      return (start, ms, nextDraw)
    }
    @discardableResult
    func click(_ label: String, _ action: String, expect target: String, left: Bool = false)
      -> Double
    {
      guard let loc = point(label, left: left) else {
        fatalError("Missing button \(label) before \(action)")
      }
      let (start, ms, nextDraw) = press(at: loc)
      if measuring { samples[action, default: []].append(ms) }
      print("switch", action, String(format: "%.2f", ms))
      guard let destination = point(target, includingText: true, left: left),
        window.contentView?.hitTest(destination) != nil
      else {
        fatalError("After \(action), missing \(target)")
      }
      if action == "history-open" || action == "settings-open"
        || action == "gear"
      {
        let verified = (CACurrentMediaTime() - start) * 1000
        print(
          "confirmed", action,
          String(format: "next-draw %.2f including-AX %.2f", nextDraw, verified))
      }
      return ms
    }

    func nodes(_ view: NSView) -> [NSView] { [view] + view.subviews.flatMap(nodes) }
    // Measure the rendered chat edge in window points, independent of the split implementation.
    let chatScroll = nodes(view).compactMap { $0 as? NSScrollView }.first {
      let rect = $0.convert($0.bounds, to: nil)
      return rect.height > 200 && rect.minX < 2 && rect.width > 300
    }!
    if !launch.isEmpty {
      // A first AX traversal can take longer than constructing the pane. Send
      // real window events immediately, check native geometry after each, then
      // inspect accessibility once at the end of the burst.
      precondition(launch == "history" || launch == "settings")
      let history = launch == "history"
      let bar = window.contentLayoutRect
      var responses = [Double]()
      var stalls = [Double]()
      for index in 0..<11 {
        let opening = index.isMultiple(of: 2)
        let x = history ? bar.minX + (opening ? 96 : 212) : bar.maxX - 90
        let tap = press(at: NSPoint(x: x, y: bar.maxY - 22))
        let visible: Bool
        if history {
          visible = chatScroll.convert(chatScroll.bounds, to: nil).minX > 200
        } else {
          visible = nodes(view).compactMap { $0 as? NSSegmentedControl }.contains {
            $0.segmentCount == 6 && !$0.isHiddenOrHasHiddenAncestor
          }
        }
        precondition(visible == opening, "Panel missed a click during launch")
        print(
          "burst", launch, index,
          String(format: "draw %.2f next-draw %.2f", tap.elapsed, tap.nextDraw))
        responses.append(tap.nextDraw)
        let gap = CACurrentMediaTime()
        advance(0.028)
        stalls.append(max(0, (CACurrentMediaTime() - gap) * 1000 - 28))
      }
      enableAccessibility()
      guard let target = point(history ? "会话记录 0" : "检测连接", includingText: true, left: history),
        view.hitTest(target) != nil
      else { fatalError("Missing content after rapid navigation") }
      print(
        "launch", launch, String(format: "first %.2f", responses[0]),
        metrics(responses.dropFirst().sorted()), "idle overrun", metrics(stalls.sorted()))
      precondition(
        responses[0] < 165 && responses.dropFirst().max()! < 125 && stalls.max()! < 50,
        "Slow launch interaction or stalled event loop")
      return
    }
    let text = nodes(view).compactMap { $0 as? NSTextView }.first(where: { $0.isEditable })!
    precondition(window.makeFirstResponder(text))
    text.insertText("验收草稿", replacementRange: NSRange(location: 0, length: 0))
    advance(0.04)
    text.setSelectedRange(NSRange(location: 2, length: 0))
    func edge() -> CGFloat { chatScroll.convert(chatScroll.bounds, to: nil).maxX }
    func endGap() -> CGFloat {
      chatScroll.documentView!.bounds.maxY - chatScroll.documentVisibleRect.maxY
    }
    let initial = edge()
    precondition(endGap() < 8, "Conversation did not start on its latest message")
    var navigation = [String: [Double]]()
    for cycle in 0..<6 {
      navigation["history-open", default: []].append(
        click("历史对话", "history-open", expect: "会话记录 0", left: true))
      precondition(point("备份与恢复", left: true) != nil)
      if cycle == 0 { try capture("history") }
      navigation["history-close", default: []].append(
        click("收起历史对话", "history-close", expect: "历史对话", left: true))
      precondition(point("会话记录 0", left: true) == nil)
      navigation["settings-open", default: []].append(
        click("设置", "settings-open", expect: "检测连接"))
      if cycle == 0 { try capture("settings") }
      navigation["settings-close", default: []].append(
        click("取消", "settings-close", expect: "我的事项"))
      precondition(point("检测连接") == nil && point("保存") == nil)
    }
    precondition(abs(edge() - initial) <= 1 && endGap() < 8)
    precondition(window.firstResponder === text && text.string == "验收草稿")
    precondition(text.selectedRange() == NSRange(location: 2, length: 0))
    var slow = false
    for action in navigation.keys.sorted() {
      let times = navigation[action]!
      let repeated = times.dropFirst().sorted()
      print("navigation", action, String(format: "first %.2f", times[0]), metrics(repeated))
      if times[0] > 100 || repeated[repeated.count / 2] > 50 || repeated.last! > 100 {
        slow = true
      }
    }
    if slow {
      print("FAIL slow history or settings")
      store.shutdown()
      exit(1)
    }
    print("PASS history and settings interaction, composer focus, draft and scroll")
    click("历史对话", "history-export", expect: "导出会话", left: true)
    click("导出会话", "select-history", expect: "取消导出", left: true)
    click("选择 会话记录 0", "select-first", expect: "导出所选 (1)", left: true)
    click("收起历史对话", "hide-selection", expect: "历史对话", left: true)
    store.state.history?[0].title = "已经更新的会话"
    advance(0.08)
    click("历史对话", "updated-history", expect: "已经更新的会话", left: true)
    precondition(point("取消导出", left: true) == nil && point("备份与恢复", left: true) != nil)
    guard
      let historyPicker = nodes(view).compactMap({ $0 as? NSSegmentedControl }).first(where: {
        $0.segmentCount == 2 && $0.label(forSegment: 1) == "已归档"
      })
    else { fatalError("Missing history archive control") }
    historyPicker.selectedSegment = 1
    precondition(historyPicker.sendAction(historyPicker.action, to: historyPicker.target))
    advance(0.05)
    precondition(point("会话记录 2 的最新工作", left: true) != nil)
    click("收起历史对话", "hide-archive", expect: "历史对话", left: true)
    click("历史对话", "restore-list", expect: "已经更新的会话", left: true)
    precondition(historyPicker.selectedSegment == 0)
    click("收起历史对话", "hide-history", expect: "历史对话", left: true)
    precondition(point("备份与恢复", left: true) == nil)
    print("PASS closed history clears export selection, resets archive and shows refreshed titles")

    func modelField() -> NSTextField? {
      nodes(view).compactMap { $0 as? NSTextField }.first {
        $0.isEditable && !$0.isHiddenOrHasHiddenAncestor && $0.placeholderString == "跟随 Codex 默认"
      }
    }
    @discardableResult
    func editModel() -> NSTextView {
      guard let model = modelField(), model.stringValue.isEmpty, window.makeFirstResponder(model),
        let fieldEditor = model.currentEditor() as? NSTextView
      else { fatalError("Expected a clean, editable model in settings") }
      fieldEditor.insertText("draft-model", replacementRange: NSRange(location: 0, length: 0))
      advance(0.05)
      precondition(point("执行未保存", includingText: true) != nil)
      return fieldEditor
    }
    let originalSettings = store.state.settings
    click("设置", "edit-settings", expect: "检测连接")
    let fieldEditor = editModel()
    click("收起工作台", "collapse-draft", expect: "展开工作台")
    precondition(window.firstResponder !== fieldEditor && modelField() == nil)
    func shortcut(_ key: String) -> Bool {
      precondition(window.makeFirstResponder(nil))
      let event = NSEvent.keyEvent(
        with: .keyDown, location: .zero, modifierFlags: [],
        timestamp: ProcessInfo.processInfo.systemUptime,
        windowNumber: window.windowNumber, context: nil, characters: key,
        charactersIgnoringModifiers: key, isARepeat: false, keyCode: key == "\r" ? 36 : 53)!
      let consumed = window.performKeyEquivalent(with: event)
      if !consumed { window.sendEvent(event) }
      advance(0.06)
      return consumed
    }
    for key in ["\r", "\u{1b}"] {
      let consumed = shortcut(key)
      precondition(
        !consumed && store.state.settings == originalSettings && modelField() == nil,
        "A collapsed form must not handle Return or Escape")
    }
    click("展开工作台", "restore-draft", expect: "执行未保存")
    precondition(modelField()?.stringValue == "draft-model")
    click("取消", "discard-draft", expect: "我的事项")
    precondition(modelField() == nil && store.state.settings == originalSettings)
    click("设置", "reopen-cancelled", expect: "检测连接")
    precondition(modelField()?.stringValue == "" && point("执行未保存", includingText: true) == nil)
    for close in ["关闭设置", "设置", "Bunny 工作台"] {
      editModel()
      click(close, "dismiss-edited", expect: "我的事项")
      precondition(store.state.settings == originalSettings && modelField() == nil)
      click("设置", "check-discard", expect: "检测连接")
      precondition(modelField()?.stringValue == "" && point("执行未保存", includingText: true) == nil)
    }
    guard
      let tabs = nodes(view).compactMap({ $0 as? NSSegmentedControl }).first(where: {
        $0.segmentCount == 6 && !$0.isHiddenOrHasHiddenAncestor
      })
    else { fatalError("Missing settings tabs") }
    tabs.selectedSegment = 5
    precondition(tabs.sendAction(tabs.action, to: tabs.target))
    advance(0.05)
    precondition(point("对话显示", includingText: true) != nil, "Display tab was not shown")
    click("收起工作台", "collapse-display", expect: "展开工作台")
    click("展开工作台", "restore-display", expect: "对话显示")
    click("关闭设置", "dismiss-display", expect: "我的事项")
    click("设置", "reopen-execution", expect: "检测连接")
    precondition(modelField()?.stringValue == "" && store.state.settings == originalSettings)
    print("PASS hidden shortcuts, close tab, gear, workbench, active tab and discard on dismissal")
    click("取消", "settings-dismiss", expect: "我的事项")
    click("设置", "edit-before-chat-change", expect: "检测连接")
    editModel()
    store.state.conversation = "other"
    advance(0.1)
    precondition(modelField() == nil)
    store.state = snapshot
    advance(0.1)
    click("设置", "settings-after-chat-change", expect: "检测连接")
    precondition(modelField()?.stringValue == "" && store.state.settings == originalSettings)
    click("取消", "dismiss-after-chat-change", expect: "我的事项")
    print("PASS settings draft discarded across conversations")
    store.state.settings.coordinatorModel = "updated-model"
    advance(0.55)
    click("设置", "reopen-updated", expect: "检测连接")
    precondition(modelField()?.stringValue == "updated-model")
    click("取消", "settings-dismiss", expect: "我的事项")
    store.state = snapshot
    advance(0.1)
    precondition(window.makeFirstResponder(text))
    text.setSelectedRange(NSRange(location: 2, length: 0))
    precondition(text.string == "验收草稿")
    print(
      "PASS collapse retains settings draft, cancel discards it and reopen loads current values")
    func checkSave() {
      // Only the disposable backend owns this conversation. The large synthetic
      // snapshot above lives in the UI and cannot be used to test persistence.
      store.state = originalSession
      advance(0.6)
      click("设置", "keyboard-save", expect: "检测连接")
      editModel()
      precondition(shortcut("\r"), "Visible Settings did not handle Return")
      for _ in 0..<40 where modelField() != nil { advance(0.05) }
      precondition(modelField() == nil && store.state.settings.coordinatorModel == "draft-model")
      click("设置", "verify-saved", expect: "检测连接")
      precondition(modelField()?.stringValue == "draft-model")
      click("取消", "dismiss-saved", expect: "我的事项")
      print("PASS Return saves to the isolated backend and reopening reads the new model")
    }
    if env["PANEL_NAV_ONLY"] == "1" {
      checkSave()
      return
    }
    var dragTimes: [Double] = []
    func drag(_ dx: CGFloat, offset: CGFloat = 0, steps: Int = 1, clicks: Int = 1) {
      let start = edge()
      let previousCount = dragTimes.count
      // A double-click starts with a complete first click on the same control.
      if clicks == 2 { drag(0) }
      func mouse(_ kind: NSEvent.EventType, _ delta: CGFloat) {
        let loc = NSPoint(x: start + 0.5 + offset + delta, y: bounds.midY)
        let event = NSEvent.mouseEvent(
          with: kind, location: loc, modifierFlags: [],
          timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber,
          context: nil, eventNumber: count, clickCount: clicks,
          pressure: kind == .leftMouseUp ? 0 : 1)!
        let before = CACurrentMediaTime()
        window.sendEvent(event)
        draw()
        if steps > 1 && kind == .leftMouseDragged {
          dragTimes.append((CACurrentMediaTime() - before) * 1000)
          if abs(edge() - start - delta) > 1 {
            print("FAIL live resize", start, delta, edge())
            store.shutdown()
            exit(1)
          }
        }
      }
      mouse(.leftMouseDown, 0)
      if dx != 0 {
        for step in 1...steps {
          autoreleasepool { mouse(.leftMouseDragged, dx * CGFloat(step) / CGFloat(steps)) }
        }
      }
      mouse(.leftMouseUp, dx)
      advance(0.035)
      print("drag", start, dx, "result", edge(), clicks, "clicks")
      if steps > 1 { print("timings", metrics(Array(dragTimes.dropFirst(previousCount)).sorted())) }
    }
    drag(-112, offset: 5, steps: 28)
    precondition(abs(edge() - initial + 112) <= 1)
    precondition(endGap() < 8, "Drag moved the chat away from the latest message")
    drag(112, offset: -5, steps: 28)
    precondition(abs(edge() - initial) <= 1)
    drag(-1000)
    precondition(abs(edge() - 360) <= 1)
    print("narrow input", text.enclosingScrollView!.contentSize.width)
    text.setMarkedText(
      "ni", selectedRange: NSRange(location: 2, length: 0), replacementRange: text.selectedRange())
    advance(0.025)
    precondition(text.hasMarkedText())
    text.insertText("你", replacementRange: text.markedRange())
    advance(0.04)
    let composerScroll = text.enclosingScrollView!
    let singleLineWidth = composerScroll.contentSize.width
    func checkVisibleText(_ expected: String) {
      precondition(text.string == expected && window.firstResponder === text)
      for index in expected.indices {
        let range = NSRange(index..<expected.index(after: index), in: expected)
        let glyph = text.firstRect(forCharacterRange: range, actualRange: nil)
        let point = window.convertPoint(fromScreen: NSPoint(x: glyph.midX, y: glyph.midY))
        precondition(
          composerScroll.bounds.contains(composerScroll.convert(point, from: nil)),
          "A character was clipped after resizing the composer")
      }
    }
    for count in [7, 8, 9, 6, 5] {
      let extra = String(repeating: "好", count: count - 5)
      text.insertText(
        extra, replacementRange: NSRange(location: 3, length: text.string.utf16.count - 5))
      advance(0.36)
      var widths = [CGFloat]()
      for _ in 0..<12 {
        advance(0.015)
        widths.append(composerScroll.contentSize.width)
      }
      print("narrow composition", count, widths.min()!, widths.max()!)
      precondition(
        widths.max()! - widths.min()! < 1 && (widths.last! > singleLineWidth + 100) == (count >= 7),
        "Composer did not settle at the expected width")
      checkVisibleText("验收你" + extra + "草稿")
    }
    text.insertText(
      "甲乙丙丁戊己庚辛", replacementRange: NSRange(location: 0, length: text.string.utf16.count))
    advance(0.35)
    try capture("eight")
    for delta in [100, -100] {
      drag(CGFloat(delta), steps: 10)
      advance(0.35)
      checkVisibleText("甲乙丙丁戊己庚辛")
    }
    text.insertText("壬", replacementRange: text.selectedRange())
    advance(0.2)
    precondition(text.string == "甲乙丙丁戊己庚辛壬")
    for _ in 0..<3 {
      text.deleteBackward(nil)
      advance(0.12)
    }
    advance(0.25)
    precondition(composerScroll.contentSize.width == singleLineWidth)
    checkVisibleText("甲乙丙丁戊己")
    try capture("back-six")
    // During a collapse AppKit may try to follow the caret before the document
    // view has caught up with its narrower viewport.
    let clip = composerScroll.contentView
    let compactSize = text.frame.size
    text.setFrameSize(NSSize(width: compactSize.width + 100, height: compactSize.height))
    let proposed = clip.bounds.offsetBy(dx: 42, dy: 0)
    let constrained = clip.constrainBoundsRect(proposed)
    text.setFrameSize(compactSize)
    precondition(abs(constrained.minX - text.frame.minX) < 1, "Wrapped input scrolled horizontally")
    advance(0.05)
    checkVisibleText("甲乙丙丁戊己")
    text.insertText(
      "验收你草稿", replacementRange: NSRange(location: 0, length: text.string.utf16.count))
    advance(0.35)
    precondition(text.string == "验收你草稿", "Failed to restore the test draft before the drag")
    text.setSelectedRange(NSRange(location: 3, length: 0))
    print("PASS stable narrow composer at the single-line wrapping boundary")
    drag(1500)
    precondition(text.string == "验收你草稿", "Narrow input lost its composition after a resize")
    precondition(text.selectedRange() == NSRange(location: 3, length: 0))
    text.deleteBackward(nil)
    advance(0.05)
    precondition(text.selectedRange() == NSRange(location: 2, length: 0))
    precondition(abs(view.bounds.width - edge() - 331) <= 1)
    drag(0, clicks: 2)
    precondition(abs(edge() - initial) <= 1)
    precondition(text.string == "验收草稿" && window.firstResponder === text)
    precondition(text.selectedRange().location == 2)
    print("PASS continuous native resize, both hit margins, limits, double-click and caret")
    guard let splitter = nodes(view).first(where: { $0.accessibilityRole() == .splitter }) else {
      fatalError("Missing accessible divider")
    }
    precondition(splitter.accessibilityPerformIncrement())
    advance(0.04)
    precondition(abs(edge() - initial + 20) <= 1)
    precondition(splitter.accessibilityPerformDecrement())
    advance(0.04)
    precondition(abs(edge() - initial) <= 1)
    drag(0, clicks: 2)
    print("PASS accessible width controls and narrow Chinese input")
    precondition(endGap() < 8, "Reset lost the end of the conversation")
    if env["PANEL_STRESS"] == "1" {
      chatScroll.contentView.scroll(to: NSPoint(x: 0, y: 1000))
      chatScroll.reflectScrolledClipView(chatScroll.contentView)
      advance(0.25)
      let y = chatScroll.documentVisibleRect.minY
      drag(-76, steps: 19)
      drag(76, steps: 19)
      precondition(
        abs(chatScroll.documentVisibleRect.minY - y) < 100, "Manual history lost on resize")
      store.state.focusMessage = "chat-300"
      advance(0.3)
      precondition(
        chatScroll.documentVisibleRect.minY > 4000 && endGap() > 500, "History lookup failed")
      store.state.focusMessage = nil
      advance(0.05)
      click("回到最新", "latest", expect: "历史对话", left: true)
      advance(0.3)
      print("end after latest", endGap())
      precondition(endGap() < 8, "Back to latest failed after history lookup")
      print("PASS history reading position, message lookup and latest after resize")
    }
    measuring = true
    let iterations = Int(env["PANEL_CYCLES"] ?? "") ?? (env["PANEL_STRESS"] == "1" ? 30 : 6)
    precondition(iterations >= 3)
    for _ in 0..<iterations {
      for n in 0..<2 {
        let project = "事项样本\(n),"
        let job = "报告任务\(n),"
        autoreleasepool {
          click(project, "open", expect: "任务  ")
          click("资料  ", "library", expect: "添加资料")
          click("动态", "activity", expect: "事项\(n)的第\(n == 0 ? 1 : 23)次状态更新")
          precondition(point("添加资料") == nil, "Library still visible after activity")
          click("任务  ", "jobs", expect: "已结束")
          if point(job) == nil { click("已结束", "expand", expect: job) }
          click(job, "detail", expect: "返回事项")
          click("返回事项", "back", expect: "我的事项")
          click("我的事项", "home", expect: project)
        }
      }
    }
    measuring = false
    let all = samples.values.flatMap { $0 }.sorted()
    func metrics(_ sorted: [Double]) -> String {
      String(
        format: "n %d p50 %.2f p95 %.2f max %.2f", sorted.count,
        (sorted[(sorted.count - 1) / 2] + sorted[sorted.count / 2]) / 2,
        sorted[Int(ceil(0.95 * Double(sorted.count))) - 1], sorted.last!)
    }
    for key in samples.keys.sorted() { print(key, metrics(samples[key]!.sorted())) }
    print("all", metrics(all))
    precondition(samples["expand"]?.count == 2, "Each project's completed group should stay open")
    precondition(all.count == iterations * 14 + 2)
    let p95 = all[Int(ceil(0.95 * Double(all.count))) - 1]
    if p95 > 50 || all.last! > 180 {
      print("FAIL slow workbench switching")
      store.shutdown()
      exit(1)
    }
    precondition(text.string == "验收草稿")
    precondition(
      text.selectedRange().location == 2 && window.firstResponder === text,
      "Right navigation stole keyboard focus or changed the caret")
    try capture("home")
    click("事项样本1,", "project", expect: "任务  ")
    click("动态", "events", expect: "事项1的第23次状态更新")
    try capture("activity")
    func rightScroll() -> NSScrollView {
      nodes(view).compactMap { $0 as? NSScrollView }.first { area in
        let frame = area.convert(area.bounds, to: view)
        return !area.isHiddenOrHasHiddenAncestor && frame.midX > bounds.midX
          && frame.height > 200 && (area.documentView?.bounds.height ?? 0) > frame.height + 60
      }!
    }
    let scroll = rightScroll()
    let offset = min(480, scroll.documentView!.bounds.height - scroll.contentView.bounds.height - 8)
    scroll.contentView.scroll(to: NSPoint(x: 0, y: offset))
    scroll.reflectScrolledClipView(scroll.contentView)
    advance(0.03)
    let y = scroll.contentView.bounds.minY
    precondition(y > 30)
    try capture("scrolled")
    click("资料  ", "swap", expect: "添加资料")
    click("动态", "restore", expect: "任务  ")
    precondition(nodes(view).contains { $0 === scroll } && !scroll.isHiddenOrHasHiddenAncestor)
    precondition(abs(scroll.contentView.bounds.minY - y) <= 1)
    click("我的事项", "list", expect: "事项样本0,")
    print("PASS composer and activity reading position")

    click("事项样本0,", "enter", expect: "任务  ")
    click("资料  ", "lib", expect: "添加资料")
    drag(-96, steps: 12)
    click("切换面板大小", "zoom", expect: "切换面板大小")
    click("切换面板大小", "reset", expect: "添加资料")
    click("收起工作台", "hide", expect: "展开工作台")
    click("展开工作台", "expand-panel", expect: "添加资料")
    precondition(text.string == "验收草稿" && nodes(view).contains { $0 === text })
    precondition(abs(edge() - initial + 96) <= 1)
    drag(0, clicks: 2)
    precondition(abs(edge() - initial) <= 1, "Double-click after expand must reset width")
    print("PASS zoom and collapse preserve custom width, draft, composer and selected tab")
    drag(-300)
    let wide = edge()
    window.setContentSize(NSSize(width: 940, height: bounds.height))
    advance(0.09)
    precondition(abs(edge() - 360) <= 1)
    let narrowHistory = click("历史对话", "history-open", expect: "收起历史对话", left: true)
    precondition(narrowHistory < 100, "Slow history in a narrow window")
    precondition(abs(chatScroll.bounds.width - 360) <= 1)
    let narrow = WorkbenchLayout(available: 940 - 241, historyOpen: true, preference: 0)
    guard let target = narrow.widenTarget else { fatalError("Missing widen action") }
    precondition(narrow.clamped(target) == 338)
    precondition(
      WorkbenchLayout(available: 940, historyOpen: false, preference: target).width == 520)
    try capture("narrow")
    window.setContentSize(bounds.size)
    advance(0.09)
    click("收起历史对话", "history-close", expect: "历史对话", left: true)
    precondition(abs(edge() - wide) <= 1, "Clamping must not overwrite the preferred width")
    drag(0, clicks: 2)
    click("历史对话", "history-open", expect: "收起历史对话", left: true)
    let triple = edge()
    drag(-68, steps: 17)
    precondition(abs(edge() - triple + 68) <= 1)
    click("收起历史对话", "history-close", expect: "历史对话", left: true)
    precondition(abs(edge() - triple + 68) <= 1)
    drag(0, clicks: 2)
    precondition(abs(edge() - initial) <= 1)
    print("PASS window resize, history, clamping and restore")
    click("任务  ", "jobs2", expect: "已结束")
    if point("报告任务0,") == nil { click("已结束", "expand2", expect: "报告任务0,") }
    try capture("jobs")
    click("报告任务0,", "check", expect: "返回事项")
    try capture("detail")
    func followUp() -> NSTextField? {
      nodes(view).compactMap { $0 as? NSTextField }.first {
        $0.isEditable && !$0.isHiddenOrHasHiddenAncestor
          && $0.convert($0.bounds, to: view).midX > bounds.midX
      }
    }
    let input = followUp()!
    precondition(window.makeFirstResponder(input))
    let editor = input.currentEditor() as! NSTextView
    editor.insertText("任务草稿零", replacementRange: NSRange(location: 0, length: 0))
    advance(0.04)
    drag(-96, steps: 12)
    drag(96, steps: 12)
    precondition(window.firstResponder === editor && editor.string == "任务草稿零")
    let detailScroll = rightScroll()
    detailScroll.contentView.scroll(to: NSPoint(x: 0, y: 75))
    detailScroll.reflectScrolledClipView(detailScroll.contentView)
    advance(0.04)
    let detailOffset = detailScroll.contentView.bounds.minY
    precondition(detailOffset > 30)
    click("返回事项", "leave-job", expect: "我的事项")
    precondition(window.firstResponder !== editor)
    click("报告任务0,", "re-enter-job", expect: "返回事项")
    precondition(followUp()?.stringValue == "任务草稿零", "Follow-up draft lost on return")
    precondition(detailScroll === rightScroll())
    precondition(abs(detailScroll.contentView.bounds.minY - detailOffset) <= 1)
    for changed in [false, true] {
      click("设置", "detail-settings", expect: "检测连接")
      if changed { editModel() }
      precondition(shortcut("\u{1b}"), "Visible Settings did not handle Escape")
      precondition(
        point("返回事项") != nil && modelField() == nil && store.state.settings == originalSettings)
      precondition(
        detailScroll === rightScroll()
          && abs(detailScroll.contentView.bounds.minY - detailOffset) <= 1)
      precondition(followUp()?.stringValue == "任务草稿零")
    }
    print(
      "PASS Escape closes clean and edited settings without leaving the task or losing its draft")
    detailScroll.contentView.scroll(to: .zero)
    detailScroll.reflectScrolledClipView(detailScroll.contentView)
    advance(0.04)
    print("PASS task draft, focus, scroll and completed group on return")
    var changed = snapshot
    changed.tasks[0].title = "新版本的标题"
    changed.tasks[0].prompt = "这条消息已经更新"
    changed.tasks[0].state = "failed"
    changed.tasks[0].result = ""
    store.state = changed
    advance(0.15)
    precondition(point("重试") != nil && point("这条消息已经更新", includingText: true) != nil)
    changed.tasks[0].state = "approval"
    changed.tasks[0].approvalTicket = "test-ticket"
    store.state = changed
    advance(0.09)
    precondition(point("仅允许本次任务") != nil && point("重试") == nil)
    print("PASS live detail refresh")
    click("返回事项", "back2", expect: "我的事项")
    store.state = snapshot
    advance(0.09)
    click("报告任务0,", "check", expect: "返回事项")
    precondition(point("重试") == nil && point("这条消息已经更新", includingText: true) == nil)
    precondition(point("仅允许本次任务") == nil && point("拒绝") == nil)
    print("PASS hidden detail refresh, including expired approvals")
    click("返回事项", "back2", expect: "我的事项")
    click("资料  ", "lib", expect: "添加资料")
    click("任务  ", "jobs2", expect: "已结束")
    var fresh = snapshot
    fresh.spaces[0].files = [profile + "/new.md"]
    fresh.spaces[0].fileTimes = [profile + "/new.md": Date().timeIntervalSince1970 * 1000]
    try snapshot.tasks[0].result.write(
      toFile: profile + "/new.md", atomically: true, encoding: .utf8)
    store.state = fresh
    advance(0.09)
    let total = env["PANEL_STRESS"] == "1" ? 118 : 2
    click("资料  \(total)", "lib2", expect: "new.md")
    precondition(point("已显示 \(total - 1) / \(total) 项", includingText: true) != nil)
    try capture("library")
    click("new.md", "doc", expect: "关闭文档")
    func sourceView() -> NSTextView? {
      nodes(view).compactMap { $0 as? NSTextView }.first { $0.string == snapshot.tasks[0].result }
    }
    for _ in 0..<60 {
      if sourceView() != nil { break }
      advance(0.05)
    }
    guard let source = sourceView(),
      let reader = nodes(view).compactMap({ $0 as? NSSegmentedControl }).first(where: {
        $0.segmentCount == 2 && $0.label(forSegment: 1) == "源码"
      }), let action = reader.action
    else { fatalError("Markdown document did not load") }
    func mode(_ segment: Int) {
      reader.selectedSegment = segment
      precondition(reader.sendAction(action, to: reader.target))
      advance(0.03)
    }
    for i in [0, 1] {
      if i == 1 {
        mode(1)
        source.setSelectedRange(NSRange(location: 36, length: 5))
      }
      print("Markdown resize", i)
      drag(-96, steps: 24)
      drag(96, steps: 24)
      precondition(reader.selectedSegment == i && sourceView() === source)
    }
    mode(0)
    let oldWidth = source.enclosingScrollView!.frame.width
    drag(-80, steps: 16)
    precondition(abs(source.enclosingScrollView!.frame.width - oldWidth) <= 1)
    mode(1)
    precondition(abs(source.enclosingScrollView!.frame.width - oldWidth - 80) <= 1)
    precondition(source.selectedRange() == NSRange(location: 36, length: 5))
    drag(0, clicks: 2)
    print("PASS long Markdown, selected mode, source and selection through resize")
    let readerScroll = source.enclosingScrollView!
    readerScroll.contentView.scroll(to: NSPoint(x: 0, y: 950))
    readerScroll.reflectScrolledClipView(readerScroll.contentView)
    advance(0.05)
    let readingOffset = readerScroll.documentVisibleRect.minY
    precondition(readingOffset > 100)
    func checkReader() {
      precondition(
        sourceView() === source && reader.selectedSegment == 1
          && !reader.isHiddenOrHasHiddenAncestor)
      precondition(source.selectedRange() == NSRange(location: 36, length: 5))
      precondition(abs(readerScroll.documentVisibleRect.minY - readingOffset) <= 1)
    }
    click("收起工作台", "collapse-document", expect: "展开工作台")
    precondition(!shortcut("\u{1b}"), "A hidden document handled Escape")
    click("展开工作台", "restore-document", expect: "关闭文档")
    checkReader()
    click("设置", "reader-to-settings", expect: "检测连接")
    precondition(source.isHiddenOrHasHiddenAncestor && point("关闭文档") == nil)
    precondition(shortcut("\u{1b}") && point("关闭文档") != nil)
    checkReader()
    print(
      "PASS Escape protects hidden Markdown and restores source position and selection from settings"
    )
    var fromReader = [Double]()
    var restored = [Double]()
    for _ in 0..<4 {
      store.state.settings.permission = "bypassPermissions"
      advance(0.05)
      click("收起工作台", "hide-reader", expect: "展开工作台")
      fromReader.append(click("设置", "gear", expect: "检测连接"))
      precondition(point("关闭文档") == nil, "Collapsed reader obscured settings")
      click("收起工作台", "hide-settings", expect: "展开工作台")
      store.state.settings.permission = "default"
      advance(0.08)
      restored.append(click("展开工作台", "return-settings", expect: "保存"))
      precondition(point("权限未保存", includingText: true) == nil, "Stale permission in settings")
      click("取消", "close-settings", expect: "关闭文档")
      checkReader()
    }
    print("collapsed reader", metrics(fromReader.sorted()))
    print("collapsed settings", metrics(restored.sorted()))
    precondition((fromReader + restored).max()! < 100, "Slow settings from collapsed workbench")
    let viewport = readerScroll.convert(readerScroll.bounds, to: nil)
    let middle = view.superview!.convert(NSPoint(x: viewport.midX, y: viewport.midY), from: nil)
    precondition(view.hitTest(middle) === source, "Source is visible but cannot be selected")
    mode(0)
    guard
      let preview = nodes(view).compactMap({ $0 as? NSScrollView }).first(where: {
        guard $0 !== readerScroll && !$0.isHiddenOrHasHiddenAncestor else { return false }
        let area = $0.convert($0.bounds, to: nil)
        return abs(area.midX - viewport.midX) <= 1 && abs(area.midY - viewport.midY) <= 1
          && abs(area.height - viewport.height) <= 1
      })
    else { fatalError("Missing formatted preview") }
    preview.contentView.scroll(to: NSPoint(x: 0, y: 980))
    preview.reflectScrolledClipView(preview.contentView)
    advance(0.1)
    let previewOffset = preview.documentVisibleRect.minY
    precondition(previewOffset > 100)
    click("设置", "preview-settings", expect: "检测连接")
    precondition(preview.isHiddenOrHasHiddenAncestor)
    click("关闭设置", "return-preview", expect: "关闭文档")
    precondition(!preview.isHiddenOrHasHiddenAncestor && reader.selectedSegment == 0)
    precondition(abs(preview.documentVisibleRect.minY - previewOffset) <= 1)
    precondition(view.hitTest(middle) != nil && view.hitTest(middle) !== source)
    try capture("reader-return")
    mode(1)
    checkReader()
    print("PASS preview and source remain interactive at their own reading positions")
    click("关闭文档", "close", expect: "new.md")
    print("PASS settings from collapsed reader, external permission refresh and return")
    print("resize", metrics(dragTimes.sorted()))
    let dragP95 = dragTimes.sorted()[Int(ceil(0.95 * Double(dragTimes.count))) - 1]
    precondition(dragP95 < 50 && dragTimes.max()! < 180, "Slow continuous resize")
    click("星标", "filter", expect: "暂无展示的文件")
    click("动态", "activity-filter", expect: "事项0的第1次状态更新")
    click("资料  ", "filtered", expect: "暂无展示的文件")
    precondition(point("new.md") == nil)
    click("全部", "clear-filter", expect: "new.md")
    click("显示其余 1 项", "unfold", expect: "new.md")
    precondition(point("显示其余") == nil)
    print("PASS hidden library refresh, filter, total count, unfolding and file round trip")
    var archive = fresh
    for index in 0..<15 {
      var item = fresh.tasks[1]
      item.id = "extra-\(index)"
      item.title = "归档任务 \(index)"
      item.prompt = "归档要求 \(index) 号"
      item.activity = []
      item.files = []
      item.result = "简报"
      archive.tasks.append(item)
    }
    store.state = archive
    advance(0.09)
    for index in Array(0..<15) + [0, 14, 2] {
      autoreleasepool {
        store.focusTask = "extra-\(index)"
        advance(0.04)
        precondition(point("归档要求 \(index) 号", includingText: true) != nil)
        precondition(point("仅允许本次任务") == nil)
        precondition(followUp()?.stringValue == "", "Draft carried into another job")
      }
    }
    precondition(text.string == "验收草稿")
    store.focusTask = "job-0"
    advance(0.08)
    precondition(
      followUp()?.stringValue == "任务草稿零", "Follow-up draft lost after visiting other tasks")
    print("PASS revisiting 15 distinct task details after eviction")
    store.state = Snapshot(conversation: "second")
    advance(0.09)
    precondition(point("新建事项") != nil && point("归档要求", includingText: true) == nil)
    precondition(text.string.isEmpty)
    var other = snapshot
    other.conversation = "second"
    store.state = other
    advance(0.06)
    store.focusTask = "job-0"
    advance(0.09)
    precondition(followUp()?.stringValue == "")
    store.state = snapshot
    advance(0.1)
    precondition(text.string == "验收草稿")
    store.focusTask = "job-0"
    advance(0.1)
    precondition(followUp()?.stringValue == "任务草稿零")
    print("PASS conversation isolation and draft restore")
    print("PASS native project, task, material and activity clicks reached their destinations")
    checkSave()
  }
}
