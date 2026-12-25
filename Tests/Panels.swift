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
    let local = AXUIElementCreateApplication(getpid())
    var role: CFTypeRef?
    _ = AXUIElementCopyAttributeValue(local, kAXRoleAttribute as CFString, &role)
    let store = Store.shared
    defer { store.shutdown() }
    let bounds = NSRect(x: 0, y: 0, width: 1190, height: 820)
    let window = NSWindow(
      contentRect: bounds, styleMask: [.titled, .fullSizeContentView], backing: .buffered,
      defer: false)
    window.isReleasedWhenClosed = false
    let suite = "bunny.desk.panels-" + UUID().uuidString
    let defaults = UserDefaults(suiteName: suite)!
    defer { defaults.removePersistentDomain(forName: suite) }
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
    for _ in 0..<80 where !store.online { advance(0.05) }
    precondition(store.online)
    advance(0.3)
    let snapshot = try makeSnapshot(URL(fileURLWithPath: profile))
    store.state = snapshot
    advance(0.45)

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
    func click(_ label: String, _ action: String, expect target: String, left: Bool = false) {
      guard let loc = point(label, left: left) else {
        fatalError("Missing button \(label) before \(action)")
      }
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
      count += 1
      if measuring { samples[action, default: []].append(ms) }
      print("switch", action, String(format: "%.2f", ms))
      guard point(target, includingText: true, left: left) != nil else {
        fatalError("After \(action), missing \(target)")
      }
    }

    func nodes(_ view: NSView) -> [NSView] { [view] + view.subviews.flatMap(nodes) }
    let text = nodes(view).compactMap { $0 as? NSTextView }.first(where: { $0.isEditable })!
    precondition(window.makeFirstResponder(text))
    text.insertText("验收草稿", replacementRange: NSRange(location: 0, length: 0))
    advance(0.04)
    text.setSelectedRange(NSRange(location: 2, length: 0))
    // Measure the rendered chat edge in window points, independent of the split implementation.
    let chatScroll = nodes(view).compactMap { $0 as? NSScrollView }.first {
      let rect = $0.convert($0.bounds, to: nil)
      return rect.height > 200 && rect.minX < 2 && rect.width > 300
    }!
    func edge() -> CGFloat { chatScroll.convert(chatScroll.bounds, to: nil).maxX }
    func endGap() -> CGFloat {
      chatScroll.documentView!.bounds.maxY - chatScroll.documentVisibleRect.maxY
    }
    let initial = edge()
    precondition(endGap() < 8, "Conversation did not start on its latest message")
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
    click("历史对话", "history-open", expect: "收起历史对话", left: true)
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
    store.state.settings.permission = "bypassPermissions"
    advance(0.05)
    click("收起工作台", "hide-reader", expect: "展开工作台")
    click("设置", "gear", expect: "保存")
    precondition(point("关闭文档") == nil, "Collapsed reader obscured settings")
    click("收起工作台", "hide-settings", expect: "展开工作台")
    store.state.settings.permission = "default"
    advance(0.08)
    click("展开工作台", "return-settings", expect: "保存")
    precondition(point("权限未保存", includingText: true) == nil, "Stale permission in settings")
    click("取消", "close-settings", expect: "new.md")
    click("new.md", "doc-again", expect: "关闭文档")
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
  }
}
