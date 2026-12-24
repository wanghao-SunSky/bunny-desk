import AppKit
import SwiftUI

@main struct InputProbe {
  @MainActor static func main() throws {
    let app = NSApplication.shared
    app.setActivationPolicy(.accessory)
    app.finishLaunching()
    let me = AXUIElementCreateApplication(getpid())
    var role: CFTypeRef?
    _ = AXUIElementCopyAttributeValue(me, kAXRoleAttribute as CFString, &role)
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
    func press(_ label: String, in targetView: NSView? = nil) {
      let view: NSView = targetView ?? view
      let limit = Date().addingTimeInterval(2)
      while (view.accessibilityChildren()?.count ?? 0) == 0 && Date() < limit { advance(0.05) }
      var found: NSObject?
      func show(_ item: NSObject, _ level: Int) {
        if level >= 28 { return }
        func getter(_ key: String) -> AnyObject? {
          let sel = NSSelectorFromString(key)
          guard item.responds(to: sel) else { return nil }
          return item.perform(sel)?.takeUnretainedValue()
        }
        let labels = ["accessibilityRole", "accessibilityLabel", "accessibilityTitle"].compactMap {
          getter($0) as? String
        }
        if ["AXButton", "AXLink"].contains(labels.first ?? "") && labels.contains(label) {
          found = item
          return
        }
        for child in getter("accessibilityChildren") as? [NSObject] ?? [] { show(child, level + 1) }
      }
      show(view, 0)
      guard let target = found else { fatalError("Missing button: " + label) }
      let action = NSSelectorFromString("accessibilityPerformPress")
      precondition(NSApp.sendAction(action, to: target, from: nil), "could not activate button")
    }
    func descendants(_ v: NSView) -> [NSView] { [v] + v.subviews.flatMap(descendants) }
    try capture("empty")
    let previousOptions = store.state.settings
    store.state.settings.permission = "bypassPermissions"
    precondition(store.state.settings.permissionLabel == "始终授权")
    store.state.settings.agent = "custom"
    precondition(store.state.settings.permissionLabel == "逐次确认")
    precondition(store.state.settings.permissionDetail.contains("外部程序"))
    advance(0.2)
    try capture("external-composer")
    store.state.settings.agent = "codex"
    store.state.settings.enabledTools = ["handbook"]
    precondition(store.state.settings.permissionLabel == "逐次确认")
    precondition(store.state.settings.permissionDetail.contains("MCP"))
    store.state.settings = previousOptions
    advance(0.2)
    print("PASS enforced external and MCP approval labels override saved Codex grants")
    press("梳理近期工作")
    advance(0.35)
    precondition((text.string as NSString).substring(with: text.selectedRange()) == "最近一周")
    precondition(store.state.messages.isEmpty)
    try capture("starter")
    text.insertText("", replacementRange: NSRange(location: 0, length: text.string.utf16.count))
    advance(0.25)
    print("PASS starter highlights editable parameter, no submission")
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
    precondition(
      store.state.messages.last?.role == "user" && store.state.thinking && text.string.isEmpty)
    try capture("waiting")
    let file = URL(fileURLWithPath: ProcessInfo.processInfo.environment["BUNNY_DESK_PROFILE"]!)
      .appendingPathComponent("preview-fixture.txt")
    let partial = "我先把目前确认的进展列出来。"
    try partial.write(to: file, atomically: true, encoding: .utf8)
    let deadline = Date().addingTimeInterval(10)
    while store.stream.text != partial && Date() < deadline { advance(0.05) }
    try FileManager.default.removeItem(at: file)
    precondition(store.stream.text == partial, "no text from the streaming pipe")
    precondition(store.state.planning?.phase == "正在回复", "stale status after streamed content")
    print("PASS streamed reply goes through the coordinator and switches status on first text")
    advance(0.2)
    try capture("streaming")
    store.action("cancelPlan", id: store.state.planning!.id)
    advance(0.2)
    precondition(
      store.stream.text.isEmpty && !store.state.thinking, "stopping a stream must clear it")
    print("PASS hit testing, mouse focus, Chinese text, Return, wait for model")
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
    let limit = Date().addingTimeInterval(10)
    while store.state.engineRoot == nil && Date() < limit { advance(0.05) }
    precondition(store.state.engineRoot != nil && !store.state.thinking)
    advance(0.15)
    let parent = store.state.conversation ?? "main"
    text.insertText("周报草稿", replacementRange: text.selectedRange())
    advance(0.12)
    store.post(["kind": "newChat"])
    advance(0.3)
    precondition(
      store.state.conversation != parent && text.string.isEmpty, "draft leaked into new chat")
    text.setMarkedText(
      "ni'hao", selectedRange: NSRange(location: 6, length: 0),
      replacementRange: NSRange(location: NSNotFound, length: 0))
    advance(0.12)
    precondition(text.hasMarkedText())
    store.action("switchChat", id: parent)
    advance(0.3)
    precondition(
      store.state.conversation == parent && text.string == "周报草稿" && !text.hasMarkedText(),
      "draft not recovered after switching with marked text")
    text.insertText("", replacementRange: NSRange(location: 0, length: text.string.utf16.count))
    advance(0.12)
    print("PASS new chat and return while composing, previous draft restored")
    let doc = try String(contentsOfFile: "Tests/sample.md", encoding: .utf8)
    let url = URL(fileURLWithPath: FileManager.default.currentDirectoryPath).appendingPathComponent(
      "Tests/sample.md")
    let testFolder = URL(
      fileURLWithPath: ProcessInfo.processInfo.environment["BUNNY_DESK_PROFILE"]!)
    let report = testFolder.appendingPathComponent("项目周报.md")
    let reportText: String
    if let path = ProcessInfo.processInfo.environment["DESK_TEST_MARKDOWN"] {
      precondition(ProcessInfo.processInfo.environment["PROOF_DIR"] == nil)
      reportText = try String(contentsOfFile: path, encoding: .utf8)
    } else {
      reportText = (1...180).map { "## 第 \($0) 项\n\n" + doc }.joined(separator: "\n\n")
    }
    print("report bytes", reportText.utf8.count)
    try reportText.write(to: report, atomically: true, encoding: .utf8)
    let now = Date().timeIntervalSince1970 * 1000
    store.state.spaces = [
      Space(id: "paper", name: "周报整理", goal: "复盘交付进度，梳理待办", project: "", time: now, files: [])
    ]
    store.state.tasks = [
      Job(
        id: "report", space: "paper", title: "项目周报", state: "done", progress: "已交付", result: doc,
        time: now, agent: "Codex", files: [report.path], prompt: "生成项目周报", startedAt: now - 23500,
        finishedAt: now,
        activity: [
          Activity(text: "等待批准", time: now - 26000), Activity(text: "已开始处理", time: now - 23500),
          Activity(text: "正在检查文件变更", time: now - 2600), Activity(text: "已交付", time: now),
        ], messageId: "answer", cwd: "/Projects/Weekly",
        execution: ExecutionInfo(
          custom: false, permission: "follow", requestedModel: "gpt-6.3-astra", writable: true,
          tools: [], approvalRequired: true, approvedAt: now - 23800, defaultWritable: false))
    ]
    store.state.messages = [
      Chat(id: "request", role: "user", text: "把这周的进展整理成一份周报", time: now),
      Chat(
        id: "answer", role: "assistant", text: doc, time: now, task: "report", space: "paper",
        files: [report.path]),
    ]
    advance(0.5)
    try capture("report")
    let question = BunnyQuestion(
      id: "q", schemaVersion: 1, space: "paper", subject: "周报整理",
      steps: [
        .init(
          id: "v", question: "这次交付保留哪个版本？",
          options: [.init(id: "draft", label: "初稿"), .init(id: "final", label: "定稿")])
      ])

    let example = store.state.messages
    store.state.question = question
    advance(0.3)
    try capture("question-open")
    press("稍后再说")
    advance(0.25)
    try capture("question-later")
    if let scroll = descendants(view).compactMap({ $0 as? NSScrollView }).first(where: {
      $0.frame.width > 500 && $0.frame.height > 300
    }), let doc = scroll.documentView {
      let clipped =
        doc.isFlipped
        ? doc.bounds.maxY - scroll.contentView.bounds.maxY : scroll.contentView.bounds.minY
      print("last row hidden points after card expands", clipped)
      precondition(clipped < 6, "bottom cut off by composer")
    } else {
      fatalError("missing chat viewport")
    }
    press("继续回答")
    advance(0.3)
    precondition(store.state.question?.id == "q")
    store.state.question = nil
    advance(0.25)
    print("PASS collapse, reopen and retain the pending question")

    let failure = Chat(
      id: "failed", role: "user", text: "你好啊", time: now, space: "paper", files: [report.path],
      deliveryState: "failed", deliveryError: "本机 Codex 连接已断开。", connectionFailed: true)
    store.state.messages = [
      failure,
      Chat(
        id: "error", role: "system", text: "本次请求没有完成。本机 Codex 连接已断开。", time: now + 1,
        connectionIssueFor: "failed"),
    ]
    advance(0.4)
    try capture("failed")
    let marker = testFolder.appendingPathComponent("test-controller-unavailable")
    try Data().write(to: marker)
    func awaitCheck(_ expected: Bool) {
      let until = Date().addingTimeInterval(6)
      while (store.checkingModel || store.modelCheck?.connected != expected) && Date() < until {
        advance(0.05)
      }
      precondition(
        store.modelCheck?.connected == expected && !store.checkingModel, "Connection check failed")
      advance(0.1)
    }
    press("连接设置")
    advance(0.2)
    awaitCheck(false)
    try capture("connection")
    press("取消")
    advance(0.3)
    precondition(store.state.messages.count == 2 && text.string.isEmpty)

    press("恢复到输入框")
    advance(0.3)
    precondition(text.string == "你好啊")
    precondition(store.state.messages.count == 2)
    try capture("recovered")
    text.keyDown(with: key)
    advance(0.25)
    precondition(
      store.state.messages.count == 2 && text.string == "你好啊", "Disconnected draft was sent")
    try capture("model-failed")
    try FileManager.default.removeItem(at: marker)
    press("检测连接并选择模型")
    advance(0.3)
    awaitCheck(true)
    precondition(store.modelCheck?.models.count == 2)
    try capture("model-connected")
    press("取消")
    advance(0.3)
    precondition(store.state.messages.count == 2 && text.string == "你好啊")
    try capture("reconnected")
    print("PASS disconnected draft blocks Return, local model check and listing preserve draft")
    store.state.conversation = "separate"
    advance(0.3)
    precondition(text.string.isEmpty)
    store.state.conversation = parent
    advance(0.3)
    precondition(text.string == "你好啊")
    text.insertText("", replacementRange: NSRange(location: 0, length: text.string.utf16.count))
    press("移除附件 项目周报.md")
    advance(0.2)
    press("取消关联事项")
    advance(0.2)
    store.state.messages = example
    advance(0.45)
    print("PASS failed message restores draft without sending, survives chat switch")
    press("项目周报.md")
    do {
      advance(0.6)
      guard
        let mode = descendants(view).compactMap({ $0 as? NSSegmentedControl }).first(where: {
          $0.label(forSegment: 0) == "预览"
        }), let action = mode.action
      else { fatalError("Reading mode missing") }
      try capture("report-preview")
      var times = [Double]()
      for i in 0..<60 {
        let start = CACurrentMediaTime()
        mode.selectedSegment = i % 2 == 0 ? 1 : 0
        precondition(mode.sendAction(action, to: mode.target))
        RunLoop.current.run(until: Date().addingTimeInterval(0.004))
        view.layoutSubtreeIfNeeded()
        view.displayIfNeeded()
        CATransaction.flush()
        times.append((CACurrentMediaTime() - start) * 1000)
        if i == 0 {
          precondition(
            descendants(view).compactMap { $0 as? NSTextView }.contains {
              !$0.isEditable && $0.string == reportText
            })
          try capture("report-source")
        }
      }
      print(
        "whole workbench switches", times.count, "p95_ms", times.sorted()[56], "max_ms",
        times.max()!)
      precondition(times.sorted()[56] < 50 && times.max()! < 150)
      press("关闭文档")
      advance(0.2)
      precondition(
        !descendants(view).contains { ($0 as? NSSegmentedControl)?.label(forSegment: 0) == "预览" })
      print("PASS report file click and 60 mode switches on full workbench")
    }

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
    precondition(durations.sorted()[56] < 35, "input layout stutter")
    if let scroll = descendants(view).compactMap({ $0 as? NSScrollView }).first(where: {
      $0.frame.width > 500 && $0.frame.height > 300
    }) {
      scroll.contentView.scroll(to: NSPoint(x: 0, y: 1000))
      scroll.reflectScrolledClipView(scroll.contentView)
      advance(0.4)
      let top = scroll.contentView.bounds.minY
      print("scroll requested/observed", 1000, top)
      precondition(abs(top - 1000) < 100, "composer stole manual scroll")
      store.state.messages.append(
        Chat(id: "arrival", role: "assistant", text: "新消息", time: now + 500))
      advance(0.3)
      print("scroll before/after", top, scroll.contentView.bounds.minY)
      precondition(abs(top - scroll.contentView.bounds.minY) < 100)
    } else {
      fatalError("missing conversation scroll")
    }
    print("PASS new message keeps reading position")

    func snapshot<V: View>(_ root: V, _ name: String, _ width: CGFloat, _ height: CGFloat) throws {
      let preview = NSHostingView(
        rootView: root.frame(width: width, height: height).background(Color.white)
          .preferredColorScheme(.light))
      window.contentView = preview
      advance(0.4)
      preview.layoutSubtreeIfNeeded()
      preview.displayIfNeeded()
      if let dir = ProcessInfo.processInfo.environment["PROOF_DIR"],
        let rep = preview.bitmapImageRepForCachingDisplay(in: preview.bounds)
      {
        preview.cacheDisplay(in: preview.bounds, to: rep)
        try rep.representation(using: .png, properties: [:])?.write(
          to: URL(fileURLWithPath: dir + "/" + name + ".png"))
      }
      if name == "permissions" {
        let before = store.state.settings
        press("主动询问", in: preview)
        advance(0.25)
        guard
          let tabs = descendants(preview).compactMap({ $0 as? NSSegmentedControl }).first(where: {
            $0.segmentCount == 6
          })
        else { fatalError("settings tabs missing") }
        tabs.selectedSegment = 2
        precondition(tabs.sendAction(tabs.action, to: tabs.target))
        advance(0.3)
        precondition(store.state.settings == before)
        if let dir = ProcessInfo.processInfo.environment["PROOF_DIR"],
          let rep = preview.bitmapImageRepForCachingDisplay(in: preview.bounds)
        {
          preview.cacheDisplay(in: preview.bounds, to: rep)
          try rep.representation(using: .png, properties: [:])?.write(
            to: URL(fileURLWithPath: dir + "/unsaved.png"))
        }
        press("取消", in: preview)
        precondition(store.state.settings == before)
        print("PASS permission change, switch to memory, cancel keeps active settings")
      }
    }
    let board = NSPasteboard.withUniqueName()
    defer { board.releaseGlobally() }
    board.setString("只粘贴文本", forType: .string)
    precondition(AttachmentPaste.read(board) == nil)
    board.clearContents()
    precondition(board.writeObjects([report as NSURL]))
    guard case .files(let path) = AttachmentPaste.read(board) else {
      fatalError("missing pasted file")
    }
    precondition(path == [report.path])
    board.clearContents()
    let icon = NSImage(systemSymbolName: "folder", accessibilityDescription: nil)!
    let data = NSBitmapImageRep(data: icon.tiffRepresentation!)!.representation(
      using: .png, properties: [:])!
    board.setData(data, forType: .png)
    guard case .image(let bytes, let format) = AttachmentPaste.read(board) else {
      fatalError("missing pasted image")
    }
    let png = try AttachmentPaste.saveImage(bytes, format: format, folder: testFolder)
    let roundtripped = try Data(contentsOf: URL(fileURLWithPath: png))
    precondition(data == roundtripped)
    let permission =
      try FileManager.default.attributesOfItem(atPath: png)[.posixPermissions] as? NSNumber
    precondition(permission?.intValue == 0o600)
    let skill = testFolder.appendingPathComponent(".agents/skills/weekly")
    try FileManager.default.createDirectory(at: skill, withIntermediateDirectories: true)
    try doc.write(to: skill.appendingPathComponent("SKILL.md"), atomically: true, encoding: .utf8)
    precondition(AttachmentChoice.skills(home: testFolder).map(\.name) == ["weekly"])
    print("PASS clipboard text, file URL, image roundtrip and local skill discovery")
    let pastedPictures = try (1...3).map { _ in
      try AttachmentPaste.saveImage(bytes, format: format, folder: testFolder)
    }
    store.state.messages = [
      Chat(id: "pics", role: "user", text: "对比这些图片", time: now, files: pastedPictures)
    ]
    advance(0.4)
    try capture("images")
    store.state.messages = example
    advance(0.3)
    let job = store.state.tasks[0]
    var space = store.state.spaces[0]
    space.files = [url.path, png]
    var state = store.state
    state.spaces = [
      space,
      Space(id: "another", name: "其他", goal: "", project: "", time: now, files: ["/other.md"]),
    ]
    precondition(
      Set(AttachmentChoice.library(state, selected: space.id).map(\.path))
        == Set([url.path, report.path, png]))
    precondition(AttachmentChoice.library(state, selected: nil).count == 4)
    print("PASS selected and global attachment scopes")
    try snapshot(
      AttachmentPicker(source: .library, state: state, selectedSpace: space.id, add: { _ in }),
      "attachments", 490, 425)
    try snapshot(
      TaskDetail(
        store: store, task: job, space: space, back: {}, openFile: { _ in }, locate: { _ in },
        navigate: { _ in }, followUp: FollowUpDraft()), "task", 360, 800)
    var working = job
    working.state = "running"
    working.finishedAt = nil
    working.progress = "正在检查文件变更"
    working.activity?.removeLast()
    working.result = ""
    working.files = []
    try snapshot(
      TaskDetail(
        store: store, task: working, space: space, back: {}, openFile: { _ in }, locate: { _ in },
        navigate: { _ in }, followUp: FollowUpDraft()), "task-running", 360, 650)
    var approval = working
    approval.startedAt = nil
    approval.cwd = "/Projects/Weekly"
    approval.execution?.approvedAt = nil
    approval.activity = Array((working.activity ?? []).prefix(1))
    approval.state = "approval"
    approval.progress = "仅本次允许 Codex 在工作目录内写入"
    approval.result = ""
    approval.files = []
    try snapshot(
      TaskDetail(
        store: store, task: approval, space: space, back: {}, openFile: { _ in }, locate: { _ in },
        navigate: { _ in }, followUp: FollowUpDraft()), "task-approval", 360, 620)
    var readOnly = approval
    readOnly.title = "核对项目数字"
    readOnly.prompt = "只读核对数字，不生成文件"
    readOnly.progress = "允许 Codex 在工作目录内只读执行"
    readOnly.execution?.permission = "default"
    readOnly.execution?.defaultWritable = true
    readOnly.execution?.writable = false
    try snapshot(
      TaskDetail(
        store: store, task: readOnly, space: space, back: {}, openFile: { _ in }, locate: { _ in },
        navigate: { _ in }, followUp: FollowUpDraft()), "task-readonly", 360, 620)
    approval.execution?.tools = ["handbook"]
    approval.progress = "项目写入 · 使用 MCP 工具 handbook"
    try snapshot(
      TaskDetail(
        store: store, task: approval, space: space, back: {}, openFile: { _ in }, locate: { _ in },
        navigate: { _ in }, followUp: FollowUpDraft()), "task-mcp", 360, 650)
    approval.agent = "agy"
    approval.execution = ExecutionInfo(
      custom: true, permission: "bypassPermissions", tools: [], approvalRequired: true,
      defaultWritable: false, command: "/opt/agent/bin/agy", argumentCount: 3,
      optionNames: ["--sandbox", "--print"], promptArgument: true)
    approval.progress = "外部程序使用自身权限 · /opt/agent/bin/agy"
    try snapshot(
      TaskDetail(
        store: store, task: approval, space: space, back: {}, openFile: { _ in }, locate: { _ in },
        navigate: { _ in }, followUp: FollowUpDraft()), "task-agent", 360, 650)
    try snapshot(
      SpaceLibrary(
        space: space, catalog: SpaceMaterials(space: space, tasks: [job]), openFile: { _ in },
        showTask: { _ in }, locate: { _ in },
        update: { _, _ in }), "materials", 360, 570)
    let routine = RoutineApproval(
      id: "draft", action: "create", name: "Bunny · 项目周报", enabled: false,
      prompt: "汇总本周已完成事项，列出下周计划。",
      schedule: .init(kind: "recurring", expression: "30 8 * * 1", timezone: "Asia/Shanghai"))
    try snapshot(RoutineApprovalCard(request: routine, store: store), "routine-confirm", 490, 265)
    try snapshot(
      QuestionCard(question: question, store: store, openSubject: {}), "question", 520, 320)
    store.state.history = [
      PastChat(id: "main", title: "整理周报", time: now),
      PastChat(id: "two", title: "复核项目资料", time: now - 89_000_000),
    ]
    store.state.messages = example
    try snapshot(BunnyDock(store: store, expand: { _ in }, open: { _ in }), "dock", 206, 58)
    try snapshot(
      ConversationHistory(store: store, open: { _ in }, newChat: {}, handoff: { _ in }), "history",
      330, 620)
    try snapshot(SettingsPanel(store: store, initialTab: 1, dismiss: {}), "permissions", 350, 620)
    try snapshot(SettingsPanel(store: store, initialTab: 4, dismiss: {}), "display", 350, 620)
    let priorSettings = store.state.settings
    store.state.settings.showDock = true
    store.state.settings.showEvents = true
    store.state.settings.writable = true
    try snapshot(SettingsPanel(store: store, initialTab: 4, dismiss: {}), "display-on", 350, 620)
    try snapshot(
      SettingsPanel(store: store, initialTab: 1, dismiss: {}), "permissions-on", 350, 620)
    store.state.settings.permission = "default"
    try snapshot(
      SettingsPanel(store: store, initialTab: 1, dismiss: {}), "permissions-consent", 350, 620)
    store.state.settings.agent = "custom"
    store.state.settings.command = "/opt/agent/bin/agy"
    store.state.settings.arguments = ["--sandbox", "--print", "{prompt}"]
    try snapshot(SettingsPanel(store: store, dismiss: {}), "settings-agent", 420, 740)
    try snapshot(
      SettingsPanel(store: store, initialTab: 1, dismiss: {}), "permissions-agent", 350, 620)
    store.state.settings.agent = "codex"
    store.state.settings.enabledTools = ["handbook"]
    try snapshot(
      SettingsPanel(store: store, initialTab: 1, dismiss: {}), "permissions-mcp", 350, 620)
    store.state.settings = priorSettings
    try snapshot(DocumentPreview(file: DocumentFile(url: url)), "preview", 760, 560)
    try snapshot(SettingsPanel(store: store, dismiss: {}), "settings", 420, 700)
    try snapshot(SpaceEditor(space: nil, store: store, onSave: { _ in }), "create", 480, 520)
    try snapshot(GlobalSearch(store: store, choose: { _, _ in }), "search", 600, 450)
    try snapshot(SettingsPanel(store: store, initialTab: 2, dismiss: {}), "memory", 350, 620)
    try snapshot(SettingsPanel(store: store, initialTab: 3, dismiss: {}), "routines", 350, 620)
    try snapshot(SettingsPanel(store: store, initialTab: 5, dismiss: {}), "tools", 360, 650)
    print("PASS task, materials, prompt, history, settings and editor panels")
    func performChange(_ action: String, id: String = "") {
      var confirmed = false
      let payload: [String: Any] = ["action": action, "id": id, "confirmed": true]
      store.post(["kind": "profileAction", "value": payload]) { err in
        precondition(err == nil, err ?? "")
        confirmed = true
      }
      let limit = Date().addingTimeInterval(10)
      while (!confirmed || !store.online || store.changingProfile) && Date() < limit {
        advance(0.10)
      }
      precondition(confirmed && store.online && !store.changingProfile)
    }
    performChange("create")
    try snapshot(BackupPanel(store: store), "backups", 495, 410)
    let originalID = store.state.backups!.first!.id
    precondition(!store.state.messages.isEmpty)
    performChange("reset")
    precondition(store.state.messages.isEmpty && store.generation == 1)
    performChange("restore", id: originalID)
    precondition(store.state.messages.contains { $0.text == "你那如何了？" } && store.generation == 2)
    print("PASS native backup, reset, restore and three store reconnections")
    store.shutdown()
    window.close()
  }
}
