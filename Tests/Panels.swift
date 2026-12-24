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
    let view = NSHostingView(rootView: Workbench(store: store).preferredColorScheme(.light))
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

    func point(_ prefix: String, includingText: Bool = false) -> NSPoint? {
      let candidates = elements(in: view, includingText: includingText).filter { item in
        item.labels.contains(where: { $0.hasPrefix(prefix) })
      }
      for item in candidates {
        let mouse = window.convertPoint(fromScreen: NSPoint(x: item.frame.midX, y: item.frame.midY))
        if mouse.x > bounds.midX && bounds.contains(mouse) { return mouse }
      }
      return nil
    }
    var samples = [String: [Double]]()
    var count = 0
    var measuring = true
    func click(_ label: String, _ action: String, expect target: String) {
      guard let loc = point(label) else { fatalError("Missing button \(label) before \(action)") }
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
      guard point(target, includingText: true) != nil else {
        fatalError("After \(action), missing \(target)")
      }
    }

    func nodes(_ view: NSView) -> [NSView] { [view] + view.subviews.flatMap(nodes) }
    let text = nodes(view).compactMap { $0 as? NSTextView }.first(where: { $0.isEditable })!
    precondition(window.makeFirstResponder(text))
    text.insertText("验收草稿", replacementRange: NSRange(location: 0, length: 0))
    advance(0.04)
    text.setSelectedRange(NSRange(location: 2, length: 0))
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
    click("切换面板大小", "zoom", expect: "切换面板大小")
    click("切换面板大小", "reset", expect: "添加资料")
    click("收起工作台", "hide", expect: "展开工作台")
    click("展开工作台", "expand-panel", expect: "添加资料")
    precondition(text.string == "验收草稿" && nodes(view).contains { $0 === text })
    print("PASS zoom and collapse preserve draft, composer and selected tab")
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
    try "内容".write(toFile: profile + "/new.md", atomically: true, encoding: .utf8)
    store.state = fresh
    advance(0.09)
    let total = env["PANEL_STRESS"] == "1" ? 118 : 2
    click("资料  \(total)", "lib2", expect: "new.md")
    precondition(point("已显示 \(total - 1) / \(total) 项", includingText: true) != nil)
    try capture("library")
    click("new.md", "doc", expect: "关闭文档")
    advance(0.09)
    click("关闭文档", "close", expect: "new.md")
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
