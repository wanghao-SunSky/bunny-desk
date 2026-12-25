import AppKit
import SwiftUI

struct WorkbenchLayout {
  private static let minimumChat: CGFloat = 360
  private static let minimumPanel: CGFloat = 330
  let available: CGFloat
  private let requested: CGFloat
  var width: CGFloat { clamped(requested) }
  private let maximum: CGFloat
  var widenTarget: CGFloat? {
    // Only the displayed width is constrained by the current window and history pane.
    let wide: CGFloat = 520
    return width < clamped(wide) ? wide : nil
  }

  init(available: CGFloat, historyOpen: Bool, preference: Double) {
    self.available = available
    maximum = max(0, available - Self.minimumChat - 1)
    let standard =
      historyOpen
      ? Self.minimumPanel : min(440, max(350, (NSScreen.main?.visibleFrame.width ?? 1250) * 0.3))
    requested = preference > 0 ? preference : standard
  }

  func clamped(_ value: CGFloat) -> CGFloat {
    min(maximum, max(Self.minimumPanel, value.rounded()))
  }
}

// The transcript is built outside the geometry reader. Toggling a column only
// changes its proposed size, without reconstructing the message rows.
struct WorkbenchSplit<History: View, Chat: View, Panel: View>: View {
  @Binding var historyOpen: Bool
  @Binding var sidebar: Bool
  @Binding var detailsOnly: Bool
  @Binding var preference: Double
  let history: History
  let conversation: Chat
  let panel: (WorkbenchLayout) -> Panel

  var body: some View {
    GeometryReader { geometry in
      let available = max(0, geometry.size.width - (historyOpen ? 241 : 0))
      let layout = WorkbenchLayout(
        available: available, historyOpen: historyOpen, preference: preference)
      HStack(spacing: 0) {
        PreparedPane(presented: historyOpen, delay: .milliseconds(240)) { _ in history }
          .frame(width: 240).frame(width: historyOpen ? 240 : 0).clipped()
        Rectangle().fill(Color.black.opacity(0.08)).frame(width: historyOpen ? 1 : 0)
        ResizableColumns(
          layout: layout, height: geometry.size.height, sidebar: sidebar, detailsOnly: detailsOnly,
          preference: $preference, conversation: conversation, panel: panel(layout))
      }
    }
  }
}

private struct ResizableColumns<Chat: View, Panel: View>: View {
  let layout: WorkbenchLayout
  let height: CGFloat
  let sidebar: Bool
  let detailsOnly: Bool
  @Binding var preference: Double
  let conversation: Chat
  let panel: Panel
  // Keep live resize local to the two frames. Write the preference only on release.
  @State private var liveWidth: CGFloat?

  var body: some View {
    let pane = liveWidth.map(layout.clamped) ?? layout.width
    let chat = max(0, layout.available - (sidebar ? pane + 1 : 0))
    HStack(spacing: 0) {
      conversation
        .frame(width: chat, height: height)
        .frame(width: detailsOnly ? 0 : chat)
        .clipped()
        .opacity(detailsOnly ? 0 : 1)
        .disabled(detailsOnly)
        .allowsHitTesting(!detailsOnly)
        .accessibilityHidden(detailsOnly)
      Color.clear.frame(width: sidebar && !detailsOnly ? 1 : 0)
      panel
        .frame(width: detailsOnly ? layout.available : pane, height: height)
        .frame(width: sidebar ? nil : 0)
        .clipped()
        .opacity(sidebar ? 1 : 0)
        .allowsHitTesting(sidebar)
        .accessibilityHidden(!sidebar)
    }
    .overlay(alignment: .leading) {
      if sidebar && !detailsOnly {
        WorkbenchDivider(
          width: pane,
          resize: { liveWidth = layout.clamped($0) },
          finish: { value in
            let result = layout.clamped(value)
            if result != layout.width { preference = result }
            liveWidth = nil
          },
          reset: {
            liveWidth = nil
            preference = 0
          }
        )
        .frame(width: 1 + 2 * WorkbenchDivider.hitMargin, height: height)
        .offset(x: chat - WorkbenchDivider.hitMargin)
        .onDisappear { liveWidth = nil }
      }
    }
  }
}

private struct WorkbenchDivider: NSViewRepresentable {
  static let hitMargin: CGFloat = 6
  let width: CGFloat
  let resize: (CGFloat) -> Void
  let finish: (CGFloat) -> Void
  let reset: () -> Void

  func makeNSView(context: Context) -> Handle { Handle(frame: .zero) }
  func updateNSView(_ view: Handle, context: Context) {
    view.control = self
    view.setAccessibilityValue(width)
  }

  final class Handle: NSView {
    var control: WorkbenchDivider?
    private var anchor: (x: CGFloat, width: CGFloat)?
    private var hovering = false
    override var mouseDownCanMoveWindow: Bool { false }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }

    override init(frame: NSRect) {
      super.init(frame: frame)
      toolTip = "左右拖动调整工作台宽度，双击恢复标准宽度"
      setAccessibilityElement(true)
      setAccessibilityRole(.splitter)
      setAccessibilityLabel("工作台宽度")
      setAccessibilityHelp(toolTip)
      setAccessibilityOrientation(.vertical)
      addTrackingArea(
        NSTrackingArea(
          rect: .zero, options: [.mouseEnteredAndExited, .activeInKeyWindow, .inVisibleRect],
          owner: self))
    }
    required init?(coder: NSCoder) { nil }

    override func resetCursorRects() {
      addCursorRect(bounds, cursor: .resizeLeftRight)
    }
    override func mouseEntered(with event: NSEvent) {
      hovering = true
      needsDisplay = true
    }
    override func mouseExited(with event: NSEvent) {
      hovering = false
      needsDisplay = true
    }
    override func draw(_ dirtyRect: NSRect) {
      let active = anchor != nil
      let thickness: CGFloat = active || hovering ? 3 : 1
      let color =
        active || hovering
        ? NSColor.controlAccentColor.withAlphaComponent(active ? 0.85 : 0.45)
        : NSColor.black.withAlphaComponent(0.08)
      color.setFill()
      NSRect(x: bounds.midX - thickness / 2, y: 0, width: thickness, height: bounds.height).fill()
    }
    override func mouseDown(with event: NSEvent) {
      guard let control else { return }
      if event.clickCount == 2 {
        anchor = nil
        control.reset()
      } else {
        anchor = (event.locationInWindow.x, control.width)
      }
      needsDisplay = true
    }
    override func mouseDragged(with event: NSEvent) {
      guard let anchor else { return }
      control?.resize(anchor.width + anchor.x - event.locationInWindow.x)
    }
    override func mouseUp(with event: NSEvent) {
      guard let anchor else { return }
      self.anchor = nil
      control?.finish(anchor.width + anchor.x - event.locationInWindow.x)
      needsDisplay = true
    }
    override func accessibilityPerformIncrement() -> Bool {
      guard let control else { return false }
      control.finish(control.width + 20)
      return true
    }
    override func accessibilityPerformDecrement() -> Bool {
      guard let control else { return false }
      control.finish(control.width - 20)
      return true
    }
  }
}
