import AppKit
import SwiftUI

@MainActor final class EntryBuffer: ObservableObject {
  @Published var text = ""
  @Published var composing = false
  @Published var height: CGFloat = 30
  @Published var focus = 0
  @Published var context = 0
  var markedField: NSRange?
  var finishComposition: (() -> Void)?
  func leavingConversation() {
    finishComposition?()
    context += 1
  }
  var trimmed: String { text.trimmingCharacters(in: .whitespacesAndNewlines) }
  func fill(_ value: String, select field: String? = nil) {
    guard !composing else { return }
    markedField = field.flatMap { name in
      let range = (value as NSString).range(of: name, options: .backwards)
      return range.location != NSNotFound ? range : nil
    }
    text = value
    focus += 1
  }
}

private enum EditorInsets {
  static let inline = EdgeInsets(top: 0, leading: 42, bottom: 0, trailing: 152)
  static let aboveButtons = EdgeInsets(top: 0, leading: 6, bottom: 30, trailing: 6)

  static var widthGained: CGFloat {
    inline.leading + inline.trailing - aboveButtons.leading - aboveButtons.trailing
  }
}

struct EntryBar: View {
  @Environment(\.isEnabled) private var enabled
  @ObservedObject var buffer: EntryBuffer
  let history: [String]
  let settings: Preferences
  private var automaticWrite: Bool {
    settings.confirmationScope == nil && settings.codexPermission == .always
  }
  let permissions: () -> Void
  let chooseFiles: () -> Void
  let chooseProject: () -> Void
  let chooseAttachment: (AttachmentSource) -> Void
  let tools: () -> Void
  let pasted: (AttachmentPaste) -> Void
  let attaching: Bool
  let requiresConnection: Bool
  let send: (String) -> Void
  @State private var addOpen = false
  @StateObject private var voice = VoiceInput()
  private var expanded: Bool { buffer.height > 30 }
  private var ready: Bool {
    (!requiresConnection || buffer.trimmed.hasPrefix("/run ")) && !attaching && !buffer.composing
      && !buffer.trimmed.isEmpty
  }
  private func submit() {
    guard ready else { return }
    voice.finish()
    send(buffer.trimmed)
  }
  var body: some View {
    ZStack(alignment: .bottom) {
      MessageInput(buffer: buffer, history: history, submit: submit, pasted: pasted)
        .frame(height: buffer.height)
        .padding(expanded ? EditorInsets.aboveButtons : EditorInsets.inline)
      HStack(spacing: 0) {
        Button {
          addOpen.toggle()
        } label: {
          Image(systemName: "plus").font(.system(size: 16, weight: .medium))
            .frame(width: 30, height: 30).background(Color(white: 0.955), in: Circle())
        }.buttonStyle(.plain).help("添加文件或项目").accessibilityLabel("添加文件或项目")
          .popover(isPresented: $addOpen, arrowEdge: .top) {
            VStack(alignment: .leading, spacing: 12) {
              Button {
                addOpen = false
                chooseFiles()
              } label: {
                Label("添加文件或图片", systemImage: "paperclip")
              }
              Button {
                addOpen = false
                chooseProject()
              } label: {
                Label("添加本地文件夹", systemImage: "folder")
              }
              Button {
                addOpen = false
                chooseAttachment(.library)
              } label: {
                Label("从资料空间添加文件", systemImage: "tray.full")
              }
              Divider()
              Button {
                addOpen = false
                chooseAttachment(.skills)
              } label: {
                Label("技能", systemImage: "wand.and.stars")
              }
              Button {
                addOpen = false
                tools()
              } label: {
                Label("工具与插件", systemImage: "puzzlepiece.extension")
              }
              Divider()
              Button {
                addOpen = false
                if !buffer.text.hasPrefix("/run ") { buffer.fill("/run " + buffer.text) }
              } label: {
                Label("直接派单   /run", systemImage: "bolt")
              }
            }.frame(width: 186, alignment: .leading).buttonStyle(.plain).padding(14)
          }
        Spacer()
        Button(action: permissions) {
          ViewThatFits(in: .horizontal) {
            HStack(spacing: 4) {
              Image(systemName: automaticWrite ? "shield.fill" : "shield")
              Text(settings.permissionLabel).font(.caption)
            }.fixedSize()
            Image(systemName: "shield")
          }.foregroundStyle(automaticWrite ? Color.orange : Color.secondary).frame(
            minWidth: 25, minHeight: 30)
        }.buttonStyle(.plain).help(settings.permissionDetail).accessibilityLabel("执行权限与模型")
          .accessibilityValue(settings.permissionLabel)
        Button {
          if voice.recording { voice.finish() } else { voice.start(buffer) }
        } label: {
          Image(systemName: voice.recording ? "stop.fill" : "mic").foregroundStyle(
            voice.recording ? Color.red : .primary
          ).frame(width: 30, height: 30)
        }
        .buttonStyle(.plain).help(voice.recording ? "停止听写" : "听写").accessibilityLabel(
          voice.recording ? "停止听写" : "听写"
        )
        .alert(
          "听写",
          isPresented: Binding(get: { !voice.error.isEmpty }, set: { if !$0 { voice.error = "" } })
        ) {
          Button("好") { voice.error = "" }
        } message: {
          Text(voice.error)
        }
        if attaching {
          ProgressView().controlSize(.small).frame(width: 30, height: 30).help("正在添加图片")
        } else {
          Button(action: submit) {
            Image(systemName: "arrow.up").font(.system(size: 15, weight: .semibold))
              .foregroundStyle(.white).frame(width: 30, height: 30)
              .background(
                Color(red: 0.18, green: 0.62, blue: 1).opacity(ready ? 1 : 0.25), in: Circle())
          }.buttonStyle(.plain).disabled(!ready).accessibilityLabel("发送")
            .help("发送 ↩  ·  换行 ⇧↩")
        }
      }
    }
    .onChange(of: buffer.context) { _, _ in voice.finish() }
    .onChange(of: enabled) { _, enabled in if !enabled { voice.finish() } }
    .onDisappear { voice.finish() }
    .padding(7)
    .background {
      let shape = RoundedRectangle(cornerRadius: expanded ? 20 : 22, style: .continuous)
      shape.fill(.white)
        .shadow(color: .black.opacity(0.075), radius: 18, y: 3)
        .overlay(shape.strokeBorder(Color.black.opacity(0.09)))
    }
  }
}

private struct MessageInput: NSViewRepresentable {
  // The editor wraps at the viewport width. AppKit can otherwise scroll the
  // insertion point horizontally while the field moves back beside the buttons.
  private final class WrappingClipView: NSClipView {
    override func constrainBoundsRect(_ proposedBounds: NSRect) -> NSRect {
      var bounds = super.constrainBoundsRect(proposedBounds)
      bounds.origin.x = documentView?.frame.minX ?? 0
      return bounds
    }
  }

  @ObservedObject var buffer: EntryBuffer
  var history: [String]
  var submit: () -> Void
  var pasted: (AttachmentPaste) -> Void
  func makeCoordinator() -> Coordinator { Coordinator(self) }
  func makeNSView(context: Context) -> NSScrollView {
    let scroll = NSScrollView()
    scroll.contentView = WrappingClipView(frame: .zero)
    scroll.drawsBackground = false
    scroll.hasVerticalScroller = true
    scroll.scrollerStyle = .overlay
    scroll.autohidesScrollers = true
    scroll.borderType = .noBorder
    let view = InputTextView(frame: NSRect(x: 0, y: 0, width: 300, height: 30))
    view.minSize = NSSize(width: 0, height: 30)
    view.maxSize = NSSize(
      width: CGFloat.greatestFiniteMagnitude, height: CGFloat.greatestFiniteMagnitude)
    view.autoresizingMask = [.width]
    view.isRichText = false
    view.allowsUndo = true
    view.isAutomaticQuoteSubstitutionEnabled = false
    view.isAutomaticDashSubstitutionEnabled = false
    view.isAutomaticTextReplacementEnabled = false
    view.isAutomaticSpellingCorrectionEnabled = false
    view.isContinuousSpellCheckingEnabled = false
    view.setAccessibilityLabel("发消息给 Bunny")
    view.drawsBackground = false
    view.font = .systemFont(ofSize: 15)
    view.textColor = .labelColor
    view.textContainerInset = NSSize(width: 0, height: 5)
    view.isVerticallyResizable = true
    view.isHorizontallyResizable = false
    view.textContainer?.lineFragmentPadding = 0
    view.textContainer?.widthTracksTextView = true
    let paragraph = NSMutableParagraphStyle()
    paragraph.minimumLineHeight = 21
    paragraph.maximumLineHeight = 21
    view.defaultParagraphStyle = paragraph
    view.delegate = context.coordinator
    let coordinator = context.coordinator
    buffer.finishComposition = { [weak view] in
      guard let view else { return }
      if view.hasMarkedText() { view.unmarkText() }
      view.historyIndex = -1
      view.undoManager?.removeAllActions(withTarget: view)
    }
    view.pasted = { coordinator.parent.pasted($0) }
    view.submit = { coordinator.parent.submit() }
    view.history = { coordinator.parent.history }
    view.hint = history.isEmpty ? "问任何问题" : "试试按 ↑ 调出历史记录"
    view.measure = { [weak view] in
      guard let view else { return }
      coordinator.measure(view)
    }
    scroll.documentView = view
    DispatchQueue.main.async {
      if coordinator.enabled { view.window?.makeFirstResponder(view) }
    }
    return scroll
  }
  func updateNSView(_ scroll: NSScrollView, context: Context) {
    let coordinator = context.coordinator
    coordinator.parent = self
    coordinator.enabled = context.environment.isEnabled
    guard let view = scroll.documentView as? InputTextView else { return }
    let hint = history.isEmpty ? "问任何问题" : "试试按 ↑ 调出历史记录"
    if view.hint != hint {
      view.hint = hint
      view.needsDisplay = true
    }
    if view.string != buffer.text && !view.hasMarkedText() {
      view.historyIndex = -1
      view.string = buffer.text
      view.setSelectedRange(NSRange(location: view.string.utf16.count, length: 0))
      view.needsDisplay = true
      if view.string.isEmpty { view.undoManager?.removeAllActions(withTarget: view) }
      view.scheduleMeasure()
    }
    if coordinator.focus != buffer.focus {
      coordinator.focus = buffer.focus
      let field = buffer.markedField
      let revision = buffer.focus
      buffer.markedField = nil
      DispatchQueue.main.async {
        guard coordinator.enabled, revision == buffer.focus, !view.hasMarkedText() else { return }
        view.window?.makeFirstResponder(view)
        if let field, NSMaxRange(field) <= view.string.utf16.count {
          view.setSelectedRange(field)
          view.scrollRangeToVisible(field)
        }
      }
    }
  }
  @MainActor final class Coordinator: NSObject, NSTextViewDelegate {
    var parent: MessageInput
    var enabled = true
    var focus = 0
    init(_ parent: MessageInput) { self.parent = parent }
    func measure(_ view: InputTextView) {
      let buf = parent.buffer
      if buf.composing != view.hasMarkedText() { buf.composing = view.hasMarkedText() }
      if !view.hasMarkedText() && buf.text != view.string { buf.text = view.string }
      guard let width = view.enclosingScrollView?.contentSize.width, width > 0 else { return }
      // Always measure against the collapsed width so a wrapped line cannot toggle layouts forever.
      let collapsedWidth = width - (buf.height > 30 ? EditorInsets.widthGained : 0)
      let content = view.string as NSString
      let style: [NSAttributedString.Key: Any] = [.font: view.font ?? .systemFont(ofSize: 15)]
      let multiline =
        content.length > 0
        && (content.length > 256 || view.string.contains("\n")
          || content.size(withAttributes: style).width > collapsedWidth - 2)
      var height: CGFloat = 30
      if multiline, let layout = view.layoutManager, let container = view.textContainer {
        layout.ensureLayout(for: container)
        height = min(
          156,
          max(
            32,
            ceil(max(layout.usedRect(for: container).height, layout.extraLineFragmentRect.maxY))
              + 10))
      }
      if buf.height != height { buf.height = height }
    }
    func textDidChange(_ notification: Notification) {
      guard let view = notification.object as? InputTextView else { return }
      view.needsDisplay = true
      measure(view)
    }
  }
  final class InputTextView: NSTextView {
    var pasted: ((AttachmentPaste) -> Void)?
    override func paste(_ sender: Any?) {
      if let pasted, let content = AttachmentPaste.read(.general) {
        pasted(content)
      } else {
        super.paste(sender)
      }
    }
    var hint = ""
    var history: (() -> [String])?
    var historyIndex = -1
    var submit: (() -> Void)?
    var measure: (() -> Void)?
    private var scheduled = false
    func scheduleMeasure() {
      guard !scheduled else { return }
      scheduled = true
      DispatchQueue.main.async { [weak self] in
        guard let self else { return }
        self.scheduled = false
        self.measure?()
      }
    }
    override func setFrameSize(_ size: NSSize) {
      let changed = size.width != frame.width
      super.setFrameSize(size)
      if changed { scheduleMeasure() }
    }
    override func draw(_ rect: NSRect) {
      super.draw(rect)
      guard string.isEmpty && !hasMarkedText() else { return }
      let font = font ?? NSFont.systemFont(ofSize: 15)
      (hint as NSString).draw(
        at: NSPoint(x: 0, y: 5),
        withAttributes: [.font: font, .foregroundColor: NSColor.placeholderTextColor])
    }
    override func setMarkedText(_ string: Any, selectedRange: NSRange, replacementRange: NSRange) {
      super.setMarkedText(string, selectedRange: selectedRange, replacementRange: replacementRange)
      measure?()
      needsDisplay = true
      scheduleMeasure()
    }
    override func unmarkText() {
      super.unmarkText()
      measure?()
      needsDisplay = true
      scheduleMeasure()
    }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override func mouseDown(with event: NSEvent) {
      if window?.firstResponder !== self { window?.makeFirstResponder(self) }
      super.mouseDown(with: event)
    }
    override func keyDown(with event: NSEvent) {
      if !hasMarkedText()
        && event.modifierFlags.intersection([.command, .shift, .option, .control]).isEmpty,
        let values = history?(), !values.isEmpty
      {
        if historyIndex >= values.count || (historyIndex >= 0 && values[historyIndex] != string) {
          historyIndex = -1
        }
        if (event.keyCode == 126 && (string.isEmpty || historyIndex >= 0))
          || (event.keyCode == 125 && historyIndex >= 0)
        {
          historyIndex = min(values.count - 1, historyIndex + (event.keyCode == 126 ? 1 : -1))
          string = historyIndex < 0 ? "" : values[historyIndex]
          setSelectedRange(NSRange(location: string.utf16.count, length: 0))
          needsDisplay = true
          measure?()
          return
        }
      }
      if (event.keyCode == 36 || event.keyCode == 76) && !hasMarkedText() {
        if event.modifierFlags.contains(.shift) || event.modifierFlags.contains(.option) {
          insertNewlineIgnoringFieldEditor(nil)
        } else if !event.isARepeat {
          submit?()
        }
      } else {
        super.keyDown(with: event)
      }
    }
  }
}
