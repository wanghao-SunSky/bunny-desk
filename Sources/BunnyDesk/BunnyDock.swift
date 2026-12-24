import AppKit
import Combine
import SwiftUI

@MainActor final class BunnyDockController {
  private let panel = QuickPanel(
    contentRect: .zero, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered,
    defer: false)
  private var observation: AnyCancellable?
  private var screenChange: AnyCancellable?
  private var expanded = false
  private let store: Store
  private var enabled = false
  private var previous: Set<String>?
  private var showing: NSHostingView<BunnyDock>?
  private final class QuickPanel: NSPanel { override var canBecomeKey: Bool { true } }
  init(_ store: Store) {
    self.store = store
    panel.isOpaque = false
    panel.backgroundColor = .clear
    panel.hidesOnDeactivate = false
    panel.isReleasedWhenClosed = false
    panel.hasShadow = false
    panel.level = .floating
    panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary]
    panel.title = "Bunny 停靠栏"
    observation = store.$state.sink { [weak self] state in self?.update(state) }
    screenChange = NotificationCenter.default.publisher(
      for: NSApplication.didChangeScreenParametersNotification
    )
    .sink { [weak self] _ in self?.position() }
  }
  private func update(_ state: Snapshot) {
    if enabled != (state.settings.showDock == true) {
      enabled.toggle()
      if enabled {
        let view = NSHostingView(
          rootView: BunnyDock(
            store: store,
            expand: { [weak self] flag in
              self?.expanded = flag
              self?.position()
            }, open: { [weak self] id in self?.showMain(id) }))
        showing = view
        panel.contentView = view
        position()
        panel.orderFrontRegardless()
      } else {
        panel.orderOut(nil)
        panel.contentView = nil
        showing = nil
        expanded = false
      }
    }
    var ids = Set((state.unread ?? []).map(\.id))
    for task in state.tasks where task.needsAttention { ids.insert(task.approvalTicket ?? task.id) }
    if let question = state.question { ids.insert(question.id) }
    let notify = state.settings.notifyWhenReady == true
    NSApp.dockTile.badgeLabel = notify && !ids.isEmpty ? String(ids.count) : nil
    if notify, !NSApp.isActive, let previous, !ids.isSubset(of: previous) {
      NSApp.requestUserAttention(.informationalRequest)
    }
    previous = ids
  }
  private func position() {
    guard enabled, let frame = panel.screen?.visibleFrame ?? NSScreen.main?.visibleFrame else {
      return
    }
    let width: CGFloat = expanded ? 385 : 206
    let height: CGFloat = expanded ? 414 : 58
    panel.setFrame(
      NSRect(x: frame.midX - width / 2, y: frame.maxY - height, width: width, height: height),
      display: true)
    if expanded { panel.makeKey() }
  }
  private func showMain(_ task: String?) {
    expanded = false
    position()
    let main = NSApp.windows.first {
      !($0 is NSPanel) && $0.identifier?.rawValue.contains("desk") == true
    }
    main?.deminiaturize(nil)
    main?.makeKeyAndOrderFront(nil)
    NSApp.activate(ignoringOtherApps: true)
    store.focusTask = task
  }
}

struct BunnyDock: View {
  @ObservedObject var store: Store
  var expand: (Bool) -> Void
  var open: (String?) -> Void
  @State private var expanded = false
  @State private var draft = ""
  @State private var feedback = ""
  @State private var sending = false
  private var attention: [Job] { store.state.tasks.filter(\.needsAttention) }
  private var statusText: String {
    if !store.online { return "连接中" }
    if store.state.question != nil { return "等你回答" }
    if !attention.isEmpty { return "\(attention.count) 项待处理" }
    if store.state.thinking { return "正在回复" }
    let running = store.state.tasks.filter(\.inProgress).count
    if running > 0 { return "\(running) 项进行中" }
    let unread = store.state.unread?.count ?? 0
    return unread > 0 ? "\(unread) 条未读" : "Bunny"
  }
  private func toggle(_ value: Bool) {
    expanded = value
    expand(value)
  }
  private func reveal(_ id: String? = nil) {
    toggle(false)
    open(id)
  }
  var body: some View {
    VStack(spacing: 0) {
      Button {
        toggle(!expanded)
      } label: {
        HStack(spacing: 10) {
          Image(systemName: "hare.fill").foregroundStyle(Color.cyan)
          Text(statusText).fontWeight(.medium).lineLimit(1)
          Image(systemName: expanded ? "chevron.up" : "chevron.down").imageScale(.small)
        }.padding(.horizontal, 17).frame(height: 36).foregroundStyle(.white).background(
          .black, in: Capsule())
      }.buttonStyle(.plain).accessibilityLabel("Bunny 停靠栏，" + statusText)
      if expanded {
        VStack(alignment: .leading, spacing: 10) {
          HStack {
            Text("Bunny 停靠栏").font(.headline)
            Spacer()
            Button("打开对话") { reveal() }.buttonStyle(.link)
          }
          if store.state.question != nil {
            Button("查看待回答的问题") { reveal() }
          }
          if let task = attention.first {
            VStack(alignment: .leading, spacing: 6) {
              Button {
                reveal(task.id)
              } label: {
                HStack {
                  Text(task.title).lineLimit(1)
                  Spacer()
                  Text("查看完整请求").foregroundStyle(.blue)
                }
              }.buttonStyle(.plain)
              Text(String(task.progress.prefix(220))).lineLimit(3).foregroundStyle(.secondary)
              if task.state == "approval" {
                HStack {
                  Button("拒绝") { store.decide("reject", task: task) }
                  Spacer()
                  Button("查看并批准") { reveal(task.id) }.buttonStyle(.borderedProminent)
                }
              }
            }.font(.callout).padding(10).background(pale, in: RoundedRectangle(cornerRadius: 12))
          }
          Text("最近消息").font(.caption).foregroundStyle(.secondary)
          ScrollView {
            VStack(alignment: .leading, spacing: 8) {
              ForEach(store.state.messages.suffix(5).reversed()) { m in
                HStack(alignment: .top) {
                  Text(m.role == "user" ? "你" : m.role == "system" ? "系统" : "Bunny")
                    .font(.caption).foregroundStyle(.secondary).frame(
                      width: 42, alignment: .leading)
                  Text(String(m.text.prefix(180))).lineLimit(3).textSelection(.enabled)
                  Spacer(minLength: 0)
                }
              }
            }
          }
          if !feedback.isEmpty { Text(feedback).foregroundStyle(.red).font(.caption) }
          HStack {
            TextField("给 Bunny 发消息", text: $draft).onSubmit { send() }
            Button("发送") { send() }.disabled(
              !store.online || sending
                || draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
          }
        }.font(.system(size: 13)).padding(16).background(
          .white, in: RoundedRectangle(cornerRadius: 18)
        ).foregroundStyle(ink)
          .padding(.top, 8)
      }
      Spacer(minLength: 0)
    }.frame(maxWidth: .infinity, maxHeight: .infinity).padding(10)
      .shadow(color: .black.opacity(0.15), radius: 7, y: 2).preferredColorScheme(.light)
      .disabled(store.changingProfile)
      .onExitCommand { toggle(false) }
      .onChange(of: store.state.conversation) { _, _ in
        draft = ""
        feedback = ""
      }
  }
  private func send() {
    let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !sending, store.online, !text.isEmpty else { return }
    let original = draft
    sending = true
    store.send(text, space: nil, files: []) { error in
      feedback = error ?? ""
      if error == nil && draft == original { draft = "" }
      sending = false
    }
  }
}
