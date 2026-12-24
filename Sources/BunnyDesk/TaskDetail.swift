import AppKit
import SwiftUI

struct MessageReceipt: View {
  let source: ReplySource
  @State private var open = false
  private func seconds(_ time: Double) -> String { String(format: "%.2f 秒", time / 1000) }
  var body: some View {
    if source.kind == "legacy" {
      Text("旧版消息 · 未记录模型来源").font(.caption).foregroundStyle(.secondary)
    } else {
      Button {
        open.toggle()
      } label: {
        HStack(spacing: 4) {
          Image(systemName: source.kind == "worker" ? "terminal" : "waveform")
          if source.routineId != nil { Text("定时任务 ·") }
          Text(source.model ?? "Bunny")
          if let delay = source.totalMs { Text("· " + seconds(delay)).monospacedDigit() }
          Image(systemName: "chevron.down").font(.system(size: 9))
        }.font(.caption).foregroundStyle(.secondary)
      }.buttonStyle(.plain).help("查看回复来源").accessibilityLabel("查看回复来源")
        .popover(isPresented: $open) {
          VStack(alignment: .leading, spacing: 10) {
            Text(source.kind == "worker" ? "任务执行" : "Bunny 模型回复").font(.headline)
            Grid(alignment: .leading, horizontalSpacing: 18, verticalSpacing: 9) {
              GridRow {
                Text("来源")
                Text(source.model ?? "模型默认设置")
              }
              if let first = source.firstMs {
                GridRow {
                  Text("首段内容")
                  Text(seconds(first))
                }
              }
              if let total = source.totalMs {
                GridRow {
                  Text("用时")
                  Text(seconds(total))
                }
              }
              if let first = source.timings?.first {
                GridRow {
                  Text("首次调度")
                  Text(seconds(first.startedMs))
                }
              }
              if let rounds = source.timings?.count ?? source.rounds {
                GridRow {
                  Text("模型调用")
                  Text("\(rounds) 次")
                }
              }
              if let last = source.timings?.last, let elapsed = last.elapsedMs {
                GridRow {
                  Text("最近调用")
                  Text(seconds(elapsed))
                }
              }
              if let usage = source.usage {
                GridRow {
                  Text("最近用量")
                  Text("输入 \(usage.input) · 输出 \(usage.output)").monospacedDigit()
                }
              }
            }
            if let list = source.timings, list.count > 1 {
              DisclosureGroup("本轮调用明细") {
                ScrollView {
                  ForEach(Array(list.enumerated()), id: \.element.id) { index, item in
                    HStack {
                      Text("第 \(index+1) 次")
                      Spacer()
                      if let elapsed = item.elapsedMs { Text(seconds(elapsed)) }
                      Button("复制 ID") { copyText(item.id) }.buttonStyle(.link)
                    }
                  }
                }.frame(maxHeight: 135)
              }
            }
            if let id = source.providerTurn ?? source.turn {
              Divider()
              Text(id).font(.system(size: 11, design: .monospaced)).textSelection(.enabled)
              Button(source.providerTurn == nil ? "复制轮次 ID" : "复制模型调用 ID") { copyText(id) }
            }
          }.font(.system(size: 13)).padding(16).frame(width: 315, alignment: .leading)
        }
    }
  }
}

struct EventRow: View {
  var event: ToolEvent
  @State private var more = false
  var body: some View {
    DisclosureGroup(isExpanded: $more) {
      if !event.detail.isEmpty {
        Text(verbatim: event.detail).font(.system(size: 11, design: .monospaced)).textSelection(
          .enabled
        )
        .frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 4)
      }
    } label: {
      HStack {
        Text(
          Date(timeIntervalSince1970: event.time / 1000), format: .dateTime.hour().minute().second()
        ).monospacedDigit()
        Text(event.name)
        Spacer()
        if let code = event.exitCode {
          Text("退出码 \(code)").foregroundStyle(code == 0 ? Color.secondary : Color.orange)
        } else {
          Text(event.finishedAt == nil ? "进行中" : event.status == "failed" ? "失败" : "已结束")
        }
      }.foregroundStyle(.secondary)
    }.font(.caption)
  }
}

struct TaskActions: View {
  let task: Job
  let store: Store
  var body: some View {
    HStack(spacing: 9) {
      if task.state == "approval" {
        Button("仅允许本次任务") { store.decide("approve", task: task) }.buttonStyle(DeskPrimary())
        Button("拒绝") { store.decide("reject", task: task) }
      } else if task.inProgress {
        Button("停止") { store.action("stop", id: task.id) }
      } else if ["failed", "stopped", "interrupted", "review_failed"].contains(task.state)
        && task.successor == nil
      {
        Button("重试") { store.action("retry", id: task.id) }
        if task.state != "stopped" {
          Button(task.ignored == true ? "恢复提醒" : "忽略") {
            store.setSpace("ignoreTask", id: task.id, value: task.ignored != true)
          }
        }
      }
    }.buttonStyle(.bordered).controlSize(.small)
  }
}

// A page may be recycled before its owner returns to an unfinished follow-up.
@MainActor final class FollowUpDrafts {
  private struct Key: Hashable {
    let conversation: String?
    let task: String
  }
  private var entries = [Key: FollowUpDraft]()

  func entry(conversation: String?, task: String) -> FollowUpDraft {
    let key = Key(conversation: conversation, task: task)
    if let draft = entries[key] { return draft }
    let draft = FollowUpDraft()
    entries[key] = draft
    return draft
  }
}

@MainActor final class FollowUpDraft: ObservableObject {
  @Published var text = ""
  @Published var files = [String]()
  @Published var sending = false
  @Published var feedback = ""
}

private struct FollowUpBar: View {
  let store: Store
  let taskID: String
  @ObservedObject var input: FollowUpDraft
  let navigate: (String) -> Void

  private func send() {
    let original = input.text
    let text = original.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !text.isEmpty, !input.sending,
      store.state.tasks.first(where: { $0.id == taskID })?.canContinue == true
    else { return }
    let files = input.files
    input.sending = true
    store.post(["kind": "follow", "id": taskID, "text": text, "files": files]) { error in
      input.sending = false
      input.feedback = error ?? ""
      guard error == nil else { return }
      if input.text == original { input.text = "" }
      if input.files == files { input.files = [] }
      if let id = store.state.tasks.first(where: { $0.id == taskID })?.successor { navigate(id) }
    }
  }
  var body: some View {
    VStack(alignment: .leading, spacing: 7) {
      if !input.feedback.isEmpty { Text(input.feedback).foregroundStyle(.red) }
      ForEach(input.files, id: \.self) { path in
        HStack {
          Text((path as NSString).lastPathComponent).lineLimit(1)
          Spacer()
          Button("移除") { input.files.removeAll { $0 == path } }
        }.font(.caption)
      }
      HStack(alignment: .bottom, spacing: 7) {
        iconButton("paperclip", "附加文件") {
          let picker = NSOpenPanel()
          picker.allowsMultipleSelection = true
          if picker.runModal() == .OK {
            for url in picker.urls where !input.files.contains(url.path) {
              input.files.append(url.path)
            }
          }
        }
        TextField("继续这项任务…", text: $input.text, axis: .vertical).textFieldStyle(.plain)
          .lineLimit(1...6).padding(.vertical, 7).onSubmit { send() }
        Button(action: send) {
          Image(systemName: "arrow.up").fontWeight(.semibold).frame(width: 28, height: 28)
            .foregroundStyle(.white).background(
              input.text.isEmpty ? Color.blue.opacity(0.22) : blue, in: Circle())
        }.buttonStyle(.plain).disabled(
          input.sending || input.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        )
        .accessibilityLabel("发送补充要求")
      }.padding(7).overlay(RoundedRectangle(cornerRadius: 19).stroke(.black.opacity(0.09)))
    }.padding(.horizontal, 14).padding(.bottom, 13).padding(.top, 9)
  }
}

struct TaskDetail: View {
  let store: Store
  let task: Job
  let space: Space
  let back: () -> Void
  let openFile: (URL) -> Void
  let locate: (String) -> Void
  let navigate: (String) -> Void
  let followUp: FollowUpDraft
  @State private var expandSteps = false
  @State private var fullRequest = false
  @State private var showVersions = true
  @State private var cancelling = false
  private func closeTask(_ state: String) {
    store.post([
      "kind": "closeTask", "id": task.id, "ticket": task.nativeTurn ?? "", "value": state,
    ])
  }
  private var otherTasks: [Job] {
    store.state.tasks.filter { $0.space == space.id && $0.id != task.id }
  }
  var body: some View {
    VStack(spacing: 0) {
      HStack {
        Button(action: back) { Label(space.name, systemImage: "chevron.left").lineLimit(1) }
          .buttonStyle(.plain).foregroundStyle(.secondary).help("返回事项")
        Spacer()
        if let id = task.requestId {
          iconButton("arrow.uturn.backward", "定位原消息") { locate(id) }
        }
        Menu {
          if task.native == true && task.completion == nil && task.successor == nil {
            if !task.inProgress && task.state != "approval" {
              Button("标记完成") { closeTask("completed") }
            }
            Button("取消任务", role: .destructive) { cancelling = true }
            Divider()
          }
          Button("复制会话 ID") { copyText(task.id) }
          Button("复制完整要求") { copyText(task.instruction ?? task.prompt) }
          if !task.result.isEmpty { Button("复制完整结果") { copyText(task.result) } }
          if let cwd = task.cwd {
            Button("打开工作目录") { NSWorkspace.shared.open(URL(fileURLWithPath: cwd)) }
          }
          if !otherTasks.isEmpty {
            Divider()
            ForEach(otherTasks) { item in Button(item.title) { navigate(item.id) } }
          }
        } label: {
          Image(systemName: "ellipsis")
        }.menuStyle(.borderlessButton).fixedSize()
      }.padding(.horizontal, 18).padding(.vertical, 9)
        .alert("取消这项任务？", isPresented: $cancelling) {
          Button("保留任务", role: .cancel) {}
          Button("取消任务", role: .destructive) { closeTask("cancelled") }
        } message: {
          Text("取消后会保留记录。如需稍后重试，请使用停止。")
        }
      Divider()
      ScrollView {
        LazyVStack(alignment: .leading, spacing: 14) {
          Text(task.title).font(.system(size: 17, weight: .semibold)).textSelection(.enabled)
          HStack(spacing: 7) {
            Label(
              status(task.state),
              systemImage: task.needsAttention
                ? "exclamationmark.circle" : task.inProgress ? "circle.dotted" : "checkmark.circle"
            )
            .foregroundStyle(task.needsAttention ? Color.orange : Color.secondary)
            Text("·  " + task.agent)
            if let start = task.startedAt { Elapsed(start: start, end: task.finishedAt) }
          }.font(.caption).foregroundStyle(.secondary)
          if let execution = task.execution {
            ExecutionSummary(info: execution)
          }
          if let cwd = task.cwd, task.state != "approval" {
            Button {
              NSWorkspace.shared.open(URL(fileURLWithPath: cwd))
            } label: {
              Label(cwd, systemImage: "folder").lineLimit(1).truncationMode(.middle)
            }.font(.caption).foregroundStyle(.secondary).buttonStyle(.plain).help(cwd)
          }
          if let next = task.successor {
            Button {
              navigate(next)
            } label: {
              Label("查看接续任务", systemImage: "arrow.forward.circle")
            }
            .buttonStyle(.link)
          }
          if let previous = task.predecessor {
            Button {
              navigate(previous)
            } label: {
              Label("查看原任务和交付", systemImage: "clock.arrow.circlepath")
            }
            .buttonStyle(.link)
          }
          if let versions = task.versions, !versions.isEmpty {
            DisclosureGroup("历史记录 · \(versions.count)", isExpanded: $showVersions) {
              ForEach(versions) { version in
                VStack(alignment: .leading, spacing: 8) {
                  HStack {
                    Text(dateLabel(version.time))
                    if let agent = version.agent { Text(agent) }
                    if let state = version.state { Text(status(state)) }
                    if let start = version.startedAt { Elapsed(start: start, end: version.time) }
                  }.font(.caption).foregroundStyle(.secondary)
                  if let info = version.execution { ExecutionSummary(info: info) }
                  if let path = version.cwd {
                    Label(path, systemImage: "folder").font(.caption).textSelection(.enabled)
                  }
                  if let events = version.events, !events.isEmpty {
                    DisclosureGroup("工具记录 · \(events.count)") {
                      ForEach(events) { event in EventRow(event: event) }
                    }
                  }
                  if let steps = version.activity, !steps.isEmpty {
                    DisclosureGroup("执行过程 · \(steps.count)") {
                      ForEach(Array(steps.enumerated()), id: \.offset) { _, step in
                        HStack(alignment: .top, spacing: 8) {
                          Text(
                            Date(timeIntervalSince1970: step.time / 1000),
                            format: .dateTime.hour().minute().second()
                          ).monospacedDigit().foregroundStyle(.secondary)
                          Text(step.text).textSelection(.enabled)
                        }.font(.caption).frame(maxWidth: .infinity, alignment: .leading)
                      }
                    }
                  }
                  Text(version.prompt).lineLimit(4).textSelection(.enabled)
                  if let id = version.messageId {
                    Button("定位这次交付") { locate(id) }.buttonStyle(.link)
                  }
                  resultPanel(version.result, files: version.files, receipt: version.receipt)
                }.padding(.vertical, 8)
              }
            }
            Divider()
          }
          Text("本轮要求").fontWeight(.semibold)
          LongInstruction(text: task.prompt)
          if let instruction = task.instruction, instruction != task.prompt {
            DisclosureGroup("完整执行指令", isExpanded: $fullRequest) {
              LongInstruction(text: instruction).font(.system(size: 12)).lineSpacing(3)
                .padding(.top, 7).frame(maxWidth: .infinity, alignment: .leading)
            }
          }
          if let error = task.reportError {
            Label(error, systemImage: "exclamationmark.triangle").foregroundStyle(.orange)
          }
          if task.returning == true { Text("正在向 Bunny 汇报结果…").foregroundStyle(.secondary) }
          if let stalled = task.stalled, !stalled.isEmpty { Text(stalled).foregroundStyle(.orange) }
          if task.state == "approval" || task.needsAttention {
            VStack(alignment: .leading, spacing: 10) {
              if task.state == "approval" {
                ApprovalScope(task: task)
              } else {
                Text(task.progress).textSelection(.enabled)
              }
              TaskActions(task: task, store: store)
            }.padding(12).frame(maxWidth: .infinity, alignment: .leading)
              .background(Color.orange.opacity(0.07), in: RoundedRectangle(cornerRadius: 12))
          } else {
            if task.state != "done" || task.progress != "已交付" {
              HStack {
                Text(task.progress).foregroundStyle(.secondary)
                Spacer()
                TaskActions(task: task, store: store)
              }
            }
          }
          if let tools = task.events, !tools.isEmpty {
            DisclosureGroup("工具记录 · \(tools.count)") {
              ForEach(tools) { event in EventRow(event: event).padding(.vertical, 3) }
            }
          }
          if let events = task.activity, !events.isEmpty {
            DisclosureGroup("执行过程 · \(events.count)", isExpanded: $expandSteps) {
              ForEach(Array(events.enumerated()), id: \.offset) { _, item in
                HStack(alignment: .top, spacing: 8) {
                  Circle().fill(Color.secondary.opacity(0.35)).frame(width: 6, height: 6).padding(
                    .top, 5)
                  VStack(alignment: .leading, spacing: 3) {
                    Text(item.text).textSelection(.enabled)
                    Text(
                      Date(timeIntervalSince1970: item.time / 1000),
                      format: .dateTime.hour().minute().second()
                    )
                    .monospacedDigit().foregroundStyle(.secondary)
                  }
                  Spacer(minLength: 0)
                }.font(.caption).padding(.vertical, 4)
              }
            }
          }
          if !task.result.isEmpty || !task.files.isEmpty {
            Divider()
            HStack {
              Text("本次交付").fontWeight(.semibold)
              Spacer()
              if let id = task.messageId { Button("定位消息") { locate(id) }.buttonStyle(.link) }
            }
            resultPanel(
              task.result, files: task.orderedFiles, receipt: task.receiptPath,
              originals: task.outputPaths ?? [])
          }
        }.padding(18).frame(maxWidth: 820, alignment: .leading)
      }
      if task.continuing != nil { ProgressView("正在接续任务…").controlSize(.small).padding() }
      if task.canContinue {
        FollowUpBar(store: store, taskID: task.id, input: followUp, navigate: navigate)
      }
    }.font(.system(size: 13)).onAppear { expandSteps = store.state.settings.showEvents == true }
  }
  @ViewBuilder private func resultPanel(
    _ text: String, files: [String], receipt: String?, originals: [String] = []
  ) -> some View {
    if !text.isEmpty {
      LazyVStack(alignment: .leading, spacing: 9) {
        ForEach(RenderedDocument.parse(shortExcerpt(text))) { block in
          DocumentRow(block: block)
        }
      }.textSelection(.enabled).lineSpacing(4)
    }
    ForEach(files, id: \.self) { path in
      Button {
        openFile(SpaceMaterials.webURL(path) ?? URL(fileURLWithPath: path))
      } label: {
        HStack {
          Image(systemName: path == receipt ? "doc.richtext" : "doc")
          Text(path == receipt ? "查看完整结果" : (path as NSString).lastPathComponent).lineLimit(1)
          Spacer()
          Image(systemName: "arrow.up.right").font(.caption2)
        }.padding(11).background(pale, in: RoundedRectangle(cornerRadius: 10))
      }.buttonStyle(.plain).help(path)
        .contextMenu {
          Button("复制交付路径") { copyText(path) }
          if let index = task.files.filter({ $0 != receipt }).firstIndex(of: path),
            originals.indices.contains(index)
          {
            let original = URL(fileURLWithPath: originals[index])
            Button("在访达中显示项目原件") {
              if FileManager.default.fileExists(atPath: original.path) {
                NSWorkspace.shared.activateFileViewerSelecting([original])
              } else {
                store.error = "项目原件已移动或删除，仍可查看交付副本。"
              }
            }
          }
        }
    }
  }
}

func shortExcerpt(_ text: String) -> String {
  guard text.utf8.count > 2400 else { return text }
  let first = text.prefix(800)
  guard first.endIndex != text.endIndex else { return text }
  let boundary = first.range(of: "\n\n", options: .backwards)?.lowerBound
  let end =
    boundary.flatMap { first.distance(from: first.startIndex, to: $0) > 100 ? $0 : nil }
    ?? first.endIndex
  return String(first[..<end]) + "\n\n…"
}

private struct LongInstruction: View {
  let text: String
  var body: some View {
    if text.utf8.count < 3000 {
      Text(verbatim: text).textSelection(.enabled).fixedSize(horizontal: false, vertical: true)
    } else {
      TextEditor(text: .constant(text)).font(.body).frame(height: 180)
      Button("复制全部") { copyText(text) }.buttonStyle(.link)
    }
  }
}

private struct ExecutionSummary: View {
  let info: ExecutionInfo
  private var modelLabel: String {
    if let model = info.reportedModel { return "执行模型 · " + model }
    if let model = info.requestedModel { return "指定模型 · " + model }
    return "使用 Codex CLI 默认模型"
  }
  private var access: String {
    if info.custom { return "外部程序自身权限 · 逐次确认" }
    let policy: String
    if info.permission == "follow", let writable = info.defaultWritable {
      policy = "跟随全局（" + DeskPermission.globalLabel(writable: writable) + "）"
    } else {
      policy = DeskPermission(rawValue: info.permission)?.label ?? "跟随全局"
    }
    let scope = info.writable == true ? "写入" : "只读"
    if info.approvalRequired {
      return policy + " · " + (info.approvedAt == nil ? "本次申请" : "本次已批准") + scope
    }
    return policy + " · 项目" + scope
  }
  var body: some View {
    VStack(alignment: .leading, spacing: 5) {
      if !info.custom { Label(modelLabel, systemImage: "cpu").textSelection(.enabled) }
      Label(access, systemImage: "shield")
      if !info.tools.isEmpty {
        Label("MCP · " + info.tools.joined(separator: "、"), systemImage: "wrench.and.screwdriver")
      }
      if let date = info.approvedAt {
        Label(
          "本次批准 · "
            + Date(timeIntervalSince1970: date / 1000).formatted(
              date: .abbreviated, time: .standard), systemImage: "checkmark.circle")
      }
    }.font(.caption).foregroundStyle(.secondary)
  }
}

struct ApprovalScope: View {
  let task: Job
  var body: some View {
    if let info = task.execution {
      VStack(alignment: .leading, spacing: 6) {
        let scope = info.writable == true ? "项目写入" : "只读执行"
        Text(info.custom ? "本次运行外部程序" : "本次申请" + scope + (info.tools.isEmpty ? "" : "与 MCP 访问"))
          .fontWeight(.semibold)
        if info.custom {
          Text("使用程序自身权限，Bunny Desk 不额外限制文件访问。").font(.caption).foregroundStyle(.secondary)
        }
        if let path = info.command {
          Label(path, systemImage: "terminal").textSelection(.enabled)
          Text(
            "\(info.argumentCount ?? 0) 个参数 · "
              + (info.promptArgument == true ? "通过参数传入任务" : "通过标准输入传入任务")
          ).foregroundStyle(.secondary)
          if let names = info.optionNames, !names.isEmpty {
            Text("已识别选项 · " + names.joined(separator: " ")).font(.caption.monospaced())
              .textSelection(.enabled)
          }
        }
        if let path = task.cwd, !path.isEmpty {
          Label(path, systemImage: "folder").textSelection(.enabled)
        }
        if !info.tools.isEmpty {
          Label(
            "本次任务可多次调用 MCP · " + info.tools.joined(separator: "、"),
            systemImage: "wrench.and.screwdriver"
          ).fontWeight(.medium)
        }
      }.font(.callout).fixedSize(horizontal: false, vertical: true).frame(
        maxWidth: .infinity, alignment: .leading)
    } else {
      Text(task.progress).textSelection(.enabled)
    }
  }
}
