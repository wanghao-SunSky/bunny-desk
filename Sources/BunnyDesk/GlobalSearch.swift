import AppKit
import SwiftUI

struct GlobalSearch: View {
  @ObservedObject var store: Store
  var choose: (String, String) -> Void
  @Environment(\.dismiss) private var dismiss
  @State private var query = ""
  @State private var selection: String?
  @State private var hover: String?

  private struct Result: Identifiable {
    let group: String
    let icon: String
    let kind: String
    let key: String
    let title: String
    let detail: String
    var id: String { kind + ":" + key }
    init(
      _ group: String, _ icon: String, _ kind: String, _ key: String, _ title: String,
      _ detail: String = ""
    ) {
      self.group = group
      self.icon = icon
      self.kind = kind
      self.key = key
      self.title = title
      self.detail = detail
    }
  }

  private var term: String { query.trimmingCharacters(in: .whitespacesAndNewlines) }

  private var results: [Result] {
    let text = term
    let idle = text.isEmpty
    func matches(_ value: String) -> Bool { idle || value.localizedCaseInsensitiveContains(text) }
    var rows = [
      Result("推荐操作", "square.and.pencil", "newChat", "", "新对话"),
      Result("推荐操作", "folder.badge.plus", "newSpace", "", "新建事项"),
      Result("推荐操作", "gearshape", "settings", "0", "设置 · 模型与执行器"),
      Result("推荐操作", "shield", "settings", "1", "授权模式"),
      Result("推荐操作", "brain", "settings", "2", "记忆"),
      Result("推荐操作", "clock", "settings", "3", "定时任务"),
      Result("推荐操作", "wrench.and.screwdriver", "settings", "5", "工具与插件"),
      Result("推荐操作", "bolt", "direct", "", "直接派单 /run"),
    ].filter { matches($0.title) }

    let history = store.state.history ?? []
    let spaces = store.state.spaces.lazy.filter {
      matches($0.name) || matches($0.goal) || matches($0.project)
    }.prefix(idle ? 3 : 30)
    for space in spaces {
      let subtitle =
        !idle && !matches(space.name) && matches(space.goal) ? space.goal : space.project
      rows.append(Result(idle ? "最近事项" : "事项", "folder", "space", space.id, space.name, subtitle))
    }
    if !idle {
      var paths = Set<String>()
      for space in store.state.spaces {
        let files = SpaceMaterials(
          space: space, tasks: store.state.tasks.filter { $0.space == space.id }
        ).files
        for file in files
        where !file.hidden && file.path.hasPrefix("/") && matches(file.name) && paths.count < 30 {
          if paths.insert(file.path).inserted {
            rows.append(Result("资料", "doc", "file", file.path, file.name, space.name))
          }
        }
      }
      for task in store.state.tasks.reversed().lazy.filter({
        matches($0.title) || matches($0.prompt) || $0.id == text
      }).prefix(30) {
        rows.append(
          Result(
            "任务", "checklist", "task", task.id, task.title, status(task.state) + " · " + task.agent)
        )
      }
      for hit in store.matches {
        let chat = history.first { $0.id == hit.conversation }?.title ?? "对话"
        let time = Date(timeIntervalSince1970: hit.time / 1000).formatted(
          .dateTime.locale(Locale(identifier: "zh_CN")).month().day().hour().minute())
        rows.append(
          Result("消息", "text.bubble", "message", hit.id, hit.snippet, chat + " · " + time))
      }
    }
    for chat in history.lazy.filter({ matches($0.title) }).prefix(idle ? 5 : 30) {
      rows.append(Result(idle ? "最近对话" : "对话", "bubble.left", "chat", chat.id, chat.title))
    }
    return rows
  }

  var body: some View {
    let rows = results
    let index = rows.firstIndex { $0.id == selection } ?? 0
    return ScrollViewReader { proxy in
      VStack(spacing: 0) {
        HStack(spacing: 11) {
          Image(systemName: "magnifyingglass").font(.system(size: 17)).foregroundStyle(.secondary)
          SearchEditor(
            text: $query,
            move: { delta in
              guard !rows.isEmpty else { return }
              let next = rows[(index + delta + rows.count) % rows.count]
              selection = next.id
              hover = nil
              proxy.scrollTo(next.id)
            },
            submit: {
              guard rows.indices.contains(index) else { return }
              choose(rows[index].kind, rows[index].key)
            }, cancel: { dismiss() }
          )
          .frame(maxWidth: .infinity).frame(height: 24)
          Button("Esc") { dismiss() }.buttonStyle(.plain).font(.system(size: 11))
            .foregroundStyle(.secondary).padding(.horizontal, 6).padding(.vertical, 3)
            .background(Color.black.opacity(0.05), in: RoundedRectangle(cornerRadius: 5))
            .accessibilityLabel("关闭搜索")
        }.padding(.horizontal, 19).frame(height: 56)
        Divider()
        if rows.isEmpty {
          VStack(spacing: 10) {
            Image(systemName: "magnifyingglass").font(.system(size: 27)).foregroundStyle(.tertiary)
            Text("没有找到相关结果").foregroundStyle(.secondary)
          }.frame(maxWidth: .infinity, maxHeight: .infinity)
        } else {
          ScrollView {
            LazyVStack(alignment: .leading, spacing: 2) {
              ForEach(Array(rows.enumerated()), id: \.element.id) { offset, row in
                VStack(alignment: .leading, spacing: 0) {
                  if offset == 0 || rows[offset - 1].group != row.group {
                    Text(row.group).font(.system(size: 12, weight: .medium)).foregroundStyle(
                      .secondary
                    )
                    .padding(.leading, 11).padding(.top, 11).padding(.bottom, 5)
                  }
                  resultButton(row, selected: index == offset)
                }.id(row.id)
              }
            }.padding(.horizontal, 10).padding(.bottom, 10)
          }
        }
        Divider()
        HStack(spacing: 4) {
          Image(systemName: "arrow.up")
          Image(systemName: "arrow.down")
          Text("选择")
          Image(systemName: "return").padding(.leading, 12)
          Text("打开")
          Spacer()
        }.font(.system(size: 11)).foregroundStyle(.secondary)
          .padding(.horizontal, 19).frame(height: 32)
      }
      .onChange(of: term) { _, value in
        selection = nil
        hover = nil
        store.search(value)
        if let first = results.first { proxy.scrollTo(first.id, anchor: .top) }
      }
    }
    .frame(width: 590, height: 420)
    .background(.white)
    .preferredColorScheme(.light)
    .onExitCommand { dismiss() }
    .onDisappear { store.search("") }
  }

  private func resultButton(_ row: Result, selected: Bool) -> some View {
    Button {
      choose(row.kind, row.key)
    } label: {
      HStack(spacing: 10) {
        Image(systemName: row.icon).font(.system(size: 15))
          .foregroundStyle(selected ? Color.accentColor : .secondary).frame(width: 20)
        VStack(alignment: .leading, spacing: 3) {
          Text(verbatim: row.title).lineLimit(row.kind == "message" ? 2 : 1)
          if !row.detail.isEmpty {
            Text(verbatim: row.detail).font(.caption).foregroundStyle(.secondary)
              .lineLimit(1).truncationMode(.middle)
          }
        }
        Spacer(minLength: 8)
        if selected { Image(systemName: "return").font(.caption).foregroundStyle(.secondary) }
      }
      .padding(.horizontal, 11).padding(.vertical, 8).frame(minHeight: 36)
      .background(
        selected ? Color.accentColor.opacity(0.1) : Color.black.opacity(hover == row.id ? 0.04 : 0),
        in: RoundedRectangle(cornerRadius: 8)
      )
      .contentShape(Rectangle())
    }.buttonStyle(.plain)
      .onHover { inside in
        if inside { hover = row.id } else if hover == row.id { hover = nil }
      }
  }
}

// Handle editing commands after the input method has processed the keystroke.
private struct SearchEditor: NSViewRepresentable {
  @Binding var text: String
  var move: (Int) -> Void
  var submit: () -> Void
  var cancel: () -> Void

  func makeCoordinator() -> Coordinator { Coordinator(self) }

  func makeNSView(context: Context) -> NSTextField {
    let field = NSTextField()
    field.placeholderString = "搜索对话、消息和事项"
    field.setAccessibilityLabel("全局搜索")
    field.font = .systemFont(ofSize: 16)
    field.isBordered = false
    field.drawsBackground = false
    field.focusRingType = .none
    field.usesSingleLineMode = true
    field.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
    field.setContentHuggingPriority(.defaultLow, for: .horizontal)
    field.delegate = context.coordinator
    DispatchQueue.main.async { field.window?.makeFirstResponder(field) }
    return field
  }

  func updateNSView(_ field: NSTextField, context: Context) {
    context.coordinator.parent = self
  }

  final class Coordinator: NSObject, NSTextFieldDelegate {
    var parent: SearchEditor
    init(_ parent: SearchEditor) { self.parent = parent }

    func controlTextDidChange(_ notification: Notification) {
      guard let field = notification.object as? NSTextField,
        (field.currentEditor() as? NSTextView)?.hasMarkedText() != true
      else { return }
      parent.text = field.stringValue
    }

    func control(_ control: NSControl, textView: NSTextView, doCommandBy command: Selector) -> Bool
    {
      guard !textView.hasMarkedText() else { return false }
      switch command {
      case #selector(NSResponder.moveUp(_:)): parent.move(-1)
      case #selector(NSResponder.moveDown(_:)): parent.move(1)
      case #selector(NSResponder.insertNewline(_:)): parent.submit()
      case #selector(NSResponder.cancelOperation(_:)): parent.cancel()
      default: return false
      }
      return true
    }
  }
}
