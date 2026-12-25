import AppKit
import SwiftUI
import UniformTypeIdentifiers

struct HistoryHandoff: Identifiable {
  let id: String
  var text: String

  init(_ state: Snapshot) {
    let chat = state.conversation ?? "main"
    id = chat
    var lines = ["Bunny 会话接力", "旧对话：\(chat)"]
    func section(_ title: String, _ rows: [String]) {
      if !rows.isEmpty { lines += ["", title] + rows.map { "• " + $0 } }
    }
    func excerpt(_ text: String, _ limit: Int = 400) -> String {
      let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
      let prefix = trimmed.prefix(limit)
      return String(prefix) + (prefix.endIndex == trimmed.endIndex ? "" : "…")
    }
    let recent = state.messages.filter {
      ($0.conversation ?? "main") == chat && ["user", "assistant"].contains($0.role)
    }.suffix(4)
    section(
      "最近对话",
      recent.map {
        ($0.role == "user" ? "用户" : "Bunny") + "：" + excerpt($0.text, 700)
      })
    let names = Dictionary(
      state.spaces.map { ($0.id, $0.name) }, uniquingKeysWith: { first, _ in first })
    func taskLine(_ job: Job) -> String {
      let space = names[job.space].map { "（\($0)）" } ?? ""
      let phase = job.continuing == nil ? status(job.state) : "正在提交补充要求"
      let detail = job.inProgress && !job.progress.isEmpty ? "，" + excerpt(job.progress, 160) : ""
      return "\(job.title)\(space)：\(phase)\(detail) [\(job.id)]"
    }
    section("正在推进的事", state.tasks.filter { $0.inProgress || $0.continuing != nil }.map(taskLine))
    var pending = state.tasks.filter { $0.needsAttention && $0.continuing == nil }.map(taskLine)
    for step in state.question?.steps ?? [] {
      let labels = step.options.map(\.label).joined(separator: "、")
      pending.append(step.question + (labels.isEmpty ? "" : "（选项：\(labels)）"))
    }
    section("待用户处理", pending)
    section(
      "各事项的状态",
      state.spaces.map { space in
        var details = ["\(space.name) [\(space.id)]"]
        if let status = space.status, !status.isEmpty { details.append(status) }
        if !space.goal.isEmpty { details.append("目标：" + excerpt(space.goal, 180)) }
        if let brief = space.brief, !brief.isEmpty { details.append(excerpt(brief)) }
        return details.joined(separator: " · ")
      })
    text = lines.joined(separator: "\n")
  }

  func canUse(in state: Snapshot) -> Bool {
    state.conversation == id && !state.thinking && text.utf16.count <= 100_000
      && !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
  }
}

struct HistorySelection {
  private(set) var ids: Set<String> = []

  mutating func toggle(_ id: String) {
    if !ids.insert(id).inserted { ids.remove(id) }
  }

  func containsAll(_ rows: [PastChat]) -> Bool {
    !rows.isEmpty && rows.allSatisfy { ids.contains($0.id) }
  }

  mutating func toggleAll(_ rows: [PastChat]) {
    if containsAll(rows) { ids.subtract(rows.map(\.id)) } else { ids.formUnion(rows.map(\.id)) }
  }

  func ordered(in history: [PastChat]) -> [String]? {
    let ordered = history.map(\.id).filter(ids.contains)
    return ordered.count == ids.count ? ordered : nil
  }
}

struct ConversationHistory: View {
  @ObservedObject var store: Store
  var presented: Binding<Bool> = .constant(true)
  let open: (String) -> Void
  let newChat: () -> Void
  let handoff: (String) -> Void
  @State private var draft: HistoryHandoff?
  @State private var archived = false
  @State private var selecting = false
  @State private var managing = false
  @State private var selection = HistorySelection()
  @State private var saving = false
  @State private var notice = ""
  @State private var failed = false

  private var history: [PastChat] { store.state.history ?? [] }

  var body: some View {
    let visible = history.filter { ($0.archived == true) == archived }
    VStack(alignment: .leading, spacing: 10) {
      if selecting {
        HStack {
          Button(selection.containsAll(visible) ? "取消全选" : "全选") {
            selection.toggleAll(visible)
          }.disabled(visible.isEmpty)
          Spacer()
          Button("取消导出") { finishSelection() }
        }.buttonStyle(.plain)
      } else {
        HStack(spacing: 10) {
          Button(action: newChat) {
            Label("新对话", systemImage: "square.and.pencil")
          }
          Spacer(minLength: 0)
          Button("接力") {
            draft = HistoryHandoff(store.state)
          }.help("Bunny 会话接力").disabled(store.state.thinking || store.state.messages.isEmpty)
          Button {
            selecting = true
            notice = ""
          } label: {
            Image(systemName: "square.and.arrow.up").frame(width: 24, height: 24)
          }.help("导出会话").accessibilityLabel("导出会话").disabled(history.isEmpty)
        }.buttonStyle(.plain)
      }
      Picker("会话列表", selection: $archived) {
        Text("会话列表").tag(false)
        Text("已归档").tag(true)
      }.labelsHidden().pickerStyle(.segmented)
      ScrollView {
        LazyVStack(alignment: .leading, spacing: 4) {
          if visible.isEmpty {
            Text(archived ? "还没有归档的对话" : "还没有历史对话")
              .foregroundStyle(.secondary).padding(.vertical, 12)
          }
          ForEach(visible) { chat in row(chat) }
        }
      }
      if !selecting {
        Divider()
        Button {
          managing = true
        } label: {
          Label("备份与恢复", systemImage: "externaldrive.badge.timemachine").padding(.leading, 9)
            .padding(.vertical, 4)
        }.buttonStyle(.plain).foregroundStyle(.secondary)
      }
      if !notice.isEmpty {
        Text(verbatim: notice).font(.caption).foregroundStyle(failed ? Color.red : .secondary)
          .fixedSize(horizontal: false, vertical: true)
      }
      if selecting {
        Text("导出内容只包含附件的引用。附件需要单独保存。").font(.caption).foregroundStyle(.secondary)
          .fixedSize(horizontal: false, vertical: true)
        Button(action: exportSelection) {
          Text(saving ? "正在导出…" : "导出所选 (\(selection.ids.count))").frame(maxWidth: .infinity)
        }.buttonStyle(.borderedProminent).disabled(selection.ids.isEmpty || !store.online)
      }
    }.padding(.bottom, 12).disabled(saving)
      .onChange(of: (archived || selecting || !notice.isEmpty) && !presented.wrappedValue) {
        _, reset in
        if reset {
          archived = false
          finishSelection()
        }
      }
      .sheet(isPresented: $managing) { BackupPanel(store: store) }
      .sheet(item: $draft) { value in
        HandoffEditor(store: store, draft: value, handoff: handoff)
      }
      .onChange(of: store.state.conversation) {
        if !selecting { archived = false }
      }
  }

  private func row(_ chat: PastChat) -> some View {
    let current = store.state.conversation == chat.id
    let checked = selection.ids.contains(chat.id)
    return HStack(spacing: 4) {
      Button {
        if selecting { selection.toggle(chat.id) } else { open(chat.id) }
      } label: {
        HStack(spacing: 7) {
          if selecting {
            Image(systemName: checked ? "checkmark.square.fill" : "square")
              .foregroundStyle(checked ? Color.accentColor : .secondary)
          }
          VStack(alignment: .leading, spacing: 4) {
            Text(verbatim: chat.title).lineLimit(2).multilineTextAlignment(.leading)
            Text((current ? "当前对话 · " : "") + dateLabel(chat.time))
              .font(.caption2).foregroundStyle(.secondary).lineLimit(1)
          }.frame(maxWidth: .infinity, alignment: .leading)
        }.contentShape(Rectangle())
      }.buttonStyle(.plain)
        .accessibilityLabel(selecting ? "选择 \(chat.title)" : chat.title)
        .accessibilityAddTraits(selecting && checked ? .isSelected : [])
      if !selecting {
        Menu {
          Button("复制会话 ID") {
            let pasteboard = NSPasteboard.general
            pasteboard.clearContents()
            failed = !pasteboard.setString(chat.id, forType: .string)
            notice = failed ? "复制失败，请重试。" : "已复制会话 ID"
          }
          Button("导出会话") {
            notice = ""
            selection.toggle(chat.id)
            selecting = true
          }
          Divider()
          Button(chat.archived == true ? "恢复" : "归档") {
            let value = ["action": chat.archived == true ? "restore" : "archive", "id": chat.id]
            store.post(["kind": "history", "value": value]) { error in
              failed = error != nil
              notice = error ?? ""
            }
          }.disabled(current || !store.online)
        } label: {
          Image(systemName: "ellipsis").frame(width: 20, height: 22)
        }.menuStyle(.borderlessButton).menuIndicator(.hidden).fixedSize()
          .accessibilityLabel("会话操作 · " + chat.title)
      }
    }.padding(8)
      .background(
        (selecting ? checked : current) ? Color.white : .clear,
        in: RoundedRectangle(cornerRadius: 9))
  }

  private func finishSelection() {
    selecting = false
    selection = HistorySelection()
    notice = ""
  }

  private func exportSelection() {
    guard !saving else { return }
    guard let ids = selection.ordered(in: history), !ids.isEmpty else {
      selection = HistorySelection()
      failed = true
      notice = "会话列表已变化，请重新选择。"
      return
    }
    let panel = NSSavePanel()
    panel.title = "导出会话"
    panel.nameFieldStringValue = "Bunny 会话.md"
    if let type = UTType(filenameExtension: "md") { panel.allowedContentTypes = [type] }
    guard panel.runModal() == .OK, let url = panel.url, url.isFileURL else { return }
    saving = true
    notice = ""
    let value: [String: Any] = ["action": "export", "ids": ids, "path": url.path]
    store.post(["kind": "history", "value": value]) { error in
      saving = false
      failed = error != nil
      if let error {
        notice = error
      } else {
        finishSelection()
        notice = "已导出 \(ids.count) 个会话"
      }
    }
  }
}

private struct HandoffEditor: View {
  @ObservedObject var store: Store
  @State var draft: HistoryHandoff
  let handoff: (String) -> Void
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      Text("Bunny 会话接力").font(.title2.bold())
      Text("以下内容将带入新对话。可补充最近的决定或待解决的问题。")
        .foregroundStyle(.secondary)
      TextEditor(text: $draft.text)
        .font(.body).padding(8).accessibilityLabel("交接内容")
        .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.secondary.opacity(0.3)))
      HStack {
        if draft.text.utf16.count > 100_000 {
          Text("消息过长，请删减交接内容。").foregroundStyle(.red)
        }
        Spacer()
        Button("取消") { dismiss() }.keyboardShortcut(.cancelAction)
        Button("带入新对话") {
          guard draft.canUse(in: store.state) else { return }
          dismiss()
          handoff(draft.text)
        }.buttonStyle(.borderedProminent).disabled(!store.online || !draft.canUse(in: store.state))
      }
    }.padding(22).frame(width: 570, height: 480)
  }
}
