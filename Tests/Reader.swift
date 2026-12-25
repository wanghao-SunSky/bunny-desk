import AppKit
import QuartzCore
import SwiftUI

@main struct ReaderProbe {
  @MainActor static func main() throws {
    setbuf(stdout, nil)
    let app = NSApplication.shared
    app.setActivationPolicy(.accessory)
    app.finishLaunching()
    let temporary = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    let url: URL
    let sample = CommandLine.arguments.dropFirst().first ?? "--report"
    if !sample.hasPrefix("--") {
      let path = sample
      url = URL(fileURLWithPath: path)
    } else {
      url = temporary
      let section = try String(contentsOfFile: "Tests/sample.md", encoding: .utf8)
      let report: String
      switch sample {
      case "--table":
        report =
          "|列 A|列 B|列 C|\n|---|---|---|\n" + String(repeating: "|交付文件|第一版|已核对|\n", count: 1000)
      case "--code":
        report = "```swift\n" + String(repeating: "print(\"一段非常长的代码\")\n", count: 2100) + "```\n"
      case "--long-text": report = String(repeating: "中文报告合成数据，不换行，时间与主题。", count: 1300)
      case "--mixed": report = String(repeating: "# 周报\n\n" + section + "\n\n", count: 2500)
      default: report = (1...155).map { "## 第 \($0) 项\n\n" + section }.joined(separator: "\n\n")
      }
      print("reading", sample)
      try report.write(to: url, atomically: true, encoding: .utf8)
    }
    defer { if url == temporary { try? FileManager.default.removeItem(at: temporary) } }
    let raw = try String(contentsOf: url, encoding: .utf8)
    let width = Double(CommandLine.arguments.dropFirst(2).first ?? "430")!
    let n = Int(CommandLine.arguments.dropFirst(3).first ?? "60")!
    precondition(n >= 4)
    let frame = NSRect(x: 0, y: 0, width: width, height: 735)
    let window = NSWindow(
      contentRect: frame, styleMask: [.titled], backing: .buffered, defer: false)
    window.isReleasedWhenClosed = false
    let start = CACurrentMediaTime()
    let view = NSHostingView(
      rootView: DocumentPreview(file: DocumentFile(url: url), close: {}).preferredColorScheme(
        .light))
    view.frame = frame
    window.contentView = view
    window.orderBack(nil)
    defer { window.close() }
    func draw() {
      view.layoutSubtreeIfNeeded()
      view.displayIfNeeded()
      CATransaction.flush()
    }
    func advance(_ time: Double) {
      RunLoop.current.run(until: Date().addingTimeInterval(time))
      draw()
    }
    func descendants(_ v: NSView) -> [NSView] { [v] + v.subviews.flatMap(descendants) }
    func scrolls() -> [NSScrollView] {
      descendants(view).compactMap { $0 as? NSScrollView }.filter { $0.frame.height > 400 }
    }
    repeat { advance(0.005) } while scrolls().isEmpty && CACurrentMediaTime() - start < 5
    let opened = (CACurrentMediaTime() - start) * 1000
    print("bytes", raw.utf8.count, "width", width, "open_ms", opened)
    if sample.hasPrefix("--") {
      precondition(opened < (sample == "--mixed" ? 4000 : 1250), "Opening the document stalled")
    }
    guard let control = descendants(view).compactMap({ $0 as? NSSegmentedControl }).first,
      let action = control.action, control.selectedSegment == 0,
      control.label(forSegment: 1) == "源码"
    else { fatalError("Missing preview/source control") }
    var samples = [Double]()
    var sourceScroll: NSScrollView?
    var previewScroll: NSScrollView?
    var sourceSize: CGSize?
    var lastPosition: CGFloat?
    var previewPosition: CGFloat?
    for i in 0..<n {
      let source = i % 2 == 0
      let now = CACurrentMediaTime()
      control.selectedSegment = source ? 1 : 0
      precondition(control.sendAction(action, to: control.target))
      draw()
      advance(0.003)
      let ms = (CACurrentMediaTime() - now) * 1000
      samples.append(ms)
      if i < 2 || ms > 100 { print("switch", i, "ms", ms) }
      if ms > 350 {
        print("FAIL main thread blocked")
        exit(1)
      }
      let center = NSPoint(x: width / 2, y: window.contentLayoutRect.height / 2)
      let target = view.hitTest(view.superview!.convert(center, from: nil))
      if source {
        guard let text = target as? NSTextView, let scroll = text.enclosingScrollView else {
          fatalError("Source not reachable")
        }
        if let sourceScroll {
          precondition(scroll === sourceScroll && text.selectedRange().length == 3)
          precondition(abs(scroll.contentView.bounds.minY - lastPosition!) < 2)
        } else {
          precondition(!text.isEditable && text.isSelectable && text.string == raw)
          precondition(scroll.contentView.bounds.minY < 3)
          sourceScroll = scroll
          sourceSize = scroll.frame.size
          text.setSelectedRange(NSRange(location: raw.utf16.count - 3, length: 3))
          text.scrollRangeToVisible(text.selectedRange())
          advance(0.08)
          lastPosition = scroll.contentView.bounds.minY
          precondition(lastPosition! > 400)
        }
      } else {
        precondition(
          sourceScroll?.frame.size == sourceSize,
          "Switching to preview resized the hidden source viewport")
        guard let scroll = scrolls().first(where: { $0 !== sourceScroll }) else {
          fatalError("Missing formatted preview")
        }
        precondition(target != nil && target !== sourceScroll?.documentView)
        if let previewScroll {
          precondition(scroll === previewScroll)
          precondition(abs(scroll.contentView.bounds.minY - previewPosition!) < 2)
        } else {
          previewScroll = scroll
          scroll.contentView.scroll(to: NSPoint(x: 0, y: 980))
          scroll.reflectScrolledClipView(scroll.contentView)
          advance(0.1)
          previewPosition = scroll.contentView.bounds.minY
          precondition(previewPosition! > 300)
        }
      }
      if i < 3 { advance(0.02) }
    }
    samples.sort()
    let p95 = samples[Int(ceil(Double(n) * 0.95)) - 1]
    print("switches", n, "p50_ms", samples[n / 2], "p95_ms", p95, "max_ms", samples.last!)
    precondition(
      p95 < 50 && samples.last! < 150, "Reader no longer responds within the latency budget")
    print(
      "PASS actual segmented control, displayed mode, source integrity, selection and both scroll positions"
    )
  }
}
