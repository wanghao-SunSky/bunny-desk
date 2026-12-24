import AppKit
import SwiftUI

enum DeskPermission: String, CaseIterable {
  case follow
  case consent = "default"
  case auto
  case always = "bypassPermissions"
  static func globalLabel(writable: Bool) -> String {
    writable ? "每项任务都申请写入" : "按需申请写入"
  }
  var label: String {
    switch self {
    case .follow: return "跟随全局"
    case .consent: return "主动询问"
    case .auto: return "智能授权"
    case .always: return "始终授权"
    }
  }
  var detail: String {
    switch self {
    case .follow: return "当前对话沿用全局默认。"
    case .consent: return "每项任务都先确认，包括只读任务。需要写入时再申请。"
    case .auto: return "固定只读优先，需要写入时再申请。"
    case .always: return "自动批准 Codex 项目写入。"
    }
  }
}

extension Preferences {
  var confirmationScope: String? {
    if agent == "custom" { return "外部程序" }
    if enabledTools?.isEmpty == false { return "MCP 任务" }
    return nil
  }
  var codexPermission: DeskPermission {
    DeskPermission(rawValue: permission ?? "") ?? .follow
  }
  var permissionLabel: String { confirmationScope == nil ? codexPermission.label : "逐次确认" }
  var permissionDetail: String {
    if let scope = confirmationScope { return scope + "每次执行前都需要确认，包括只读任务。" }
    return codexPermission == .follow
      ? DeskPermission.globalLabel(writable: writable) : codexPermission.detail
  }
}

struct PermissionsPanel: View {
  @Binding var settings: Preferences
  var onChoose: (() -> Void)?
  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      if let scope = settings.confirmationScope {
        Label(scope + "权限 · " + settings.permissionLabel, systemImage: "shield").font(.headline)
        Text(settings.permissionDetail).foregroundStyle(.secondary).fixedSize(
          horizontal: false, vertical: true)
      }
      if settings.agent == "custom" {
        if onChoose == nil {
          Divider()
          DisclosureGroup("切换到 Codex 后的权限") { codexOptions.padding(.top, 10) }
        }
      } else {
        codexOptions
      }
    }
  }
  private var codexOptions: some View {
    VStack(alignment: .leading, spacing: 12) {
      Text("当前对话的 Codex 权限").font(.headline)
      ForEach(DeskPermission.allCases, id: \.self) { item in
        Button {
          settings.permission = item.rawValue
          onChoose?()
        } label: {
          HStack(alignment: .top, spacing: 10) {
            let picked = (settings.permission ?? "follow") == item.rawValue
            Image(systemName: picked ? "checkmark.circle.fill" : "circle").foregroundStyle(
              picked ? blue : .secondary)
            VStack(alignment: .leading, spacing: 4) {
              Text(item.label)
              Text(
                item == .follow
                  ? DeskPermission.globalLabel(writable: settings.writable)
                  : item.detail
              ).font(.caption).foregroundStyle(.secondary).fixedSize(
                horizontal: false, vertical: true)
            }
            Spacer(minLength: 0)
          }.contentShape(Rectangle())
        }.buttonStyle(.plain).accessibilityLabel(item.label)
      }
      Label("外部程序和启用 MCP 的任务每次都要确认。", systemImage: "shield").font(.caption).foregroundStyle(
        .secondary
      ).fixedSize(horizontal: false, vertical: true)
      if onChoose == nil {
        Divider()
        Text("Codex 全局默认").fontWeight(.medium)
        Picker("全局默认", selection: $settings.writable) {
          Text(DeskPermission.globalLabel(writable: false)).tag(false)
          Text(DeskPermission.globalLabel(writable: true)).tag(true)
        }.pickerStyle(.menu).labelsHidden()
        Text("适用于新对话和选择「跟随全局」的对话。").font(.caption)
          .foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
        Text(settings.writable ? "每次执行前都申请项目写入权限，即使任务只需读取。" : "未启用 MCP 时，只读任务自动执行，需要交付文件时再申请写入。")
          .font(
            .caption
          )
          .foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
      }
    }
  }
}

struct MemoryPanel: View {
  @ObservedObject var store: Store
  @State private var scope = ""
  @State private var draft = ""
  @State private var editing: MemoryItem?
  @State private var forget: MemoryItem?
  @State private var busy = false
  @State private var error = ""
  private func perform(_ action: String, _ item: MemoryItem? = nil) {
    let current = scope
    var value = ["action": action]
    if let item {
      value["entry_id"] = item.id
      value["type"] = item.type
    }
    if action == "add" || action == "update" { value["content"] = draft }
    busy = true
    store.post(["kind": "memory", "id": current, "value": value]) { outcome in
      guard scope == current else { return }
      busy = false
      error = outcome ?? ""
      if outcome == nil && action != "list" {
        draft = ""
        editing = nil
      }
    }
  }
  var body: some View {
    VStack(alignment: .leading, spacing: 13) {
      Picker("记忆范围", selection: $scope) {
        Text("Bunny 主对话").tag("")
        ForEach(store.state.spaces) { s in Text(s.name).tag(s.id) }
      }.disabled(busy)
      TextField(editing == nil ? "希望 Bunny 记住什么？" : "修改这条记忆", text: $draft, axis: .vertical)
        .lineLimit(2...6).textFieldStyle(.roundedBorder)
      HStack {
        if editing != nil {
          Button("取消编辑") {
            editing = nil
            draft = ""
          }
        }
        Spacer()
        Button(editing == nil ? "添加记忆" : "保存修改") {
          perform(editing == nil ? "add" : "update", editing)
        }.disabled(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || busy)
      }
      if !error.isEmpty { Text(error).foregroundStyle(.red) }
      if let records = store.state.memory, store.state.memoryScope == scope {
        if records.isEmpty { Text("还没有记忆").foregroundStyle(.secondary) }
        ForEach(records) { item in
          VStack(alignment: .leading, spacing: 8) {
            Text(item.content).lineSpacing(3).textSelection(.enabled)
            HStack {
              Text(item.type).foregroundStyle(.secondary)
              if let date = item.updated { Text(date).foregroundStyle(.secondary) }
              Spacer()
              Button("编辑") {
                editing = item
                draft = item.content
              }.buttonStyle(.link)
              Button("忘记") { forget = item }.buttonStyle(.link)
            }.font(.caption)
          }.padding(12).frame(maxWidth: .infinity, alignment: .leading).background(
            pale, in: RoundedRectangle(cornerRadius: 12))
        }
      } else if busy {
        ProgressView().controlSize(.small)
      }
    }.onChange(of: scope, initial: true) { _, _ in
      editing = nil
      draft = ""
      perform("list")
    }
    .alert(
      "忘记这条记忆？", isPresented: Binding(get: { forget != nil }, set: { if !$0 { forget = nil } }),
      presenting: forget
    ) { entry in
      Button("取消", role: .cancel) {}
      Button("忘记", role: .destructive) { perform("forget", entry) }
    } message: { entry in
      Text(entry.content)
    }
  }
}

struct RoutinesPanel: View {
  @ObservedObject var store: Store
  let selectedID: String?
  @State private var error = ""
  @State private var editing: Routine?
  @State private var deleting: Routine?
  @State private var showEditor = false
  @State private var busy = false
  @State private var expanded: String?
  private func perform(_ action: String, _ routine: Routine? = nil, _ fields: [String: Any] = [:]) {
    var value = fields
    value["action"] = action
    if let routine { value["cronId"] = routine.id }
    busy = true
    store.post(["kind": "schedule", "value": value]) { outcome in
      error = outcome ?? ""
      busy = false
      if outcome == nil {
        showEditor = false
        editing = nil
      }
    }
  }
  private func when(_ time: Double) -> String {
    Date(timeIntervalSince1970: time / 1000).formatted(
      .dateTime.locale(Locale(identifier: "zh_CN")).month().day().hour().minute())
  }
  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      HStack {
        Text("定时任务").font(.headline)
        Spacer()
        iconButton("arrow.clockwise", "刷新执行记录") { perform("list") }
        Button("新建") {
          editing = nil
          showEditor = true
        }
      }
      if !error.isEmpty && !showEditor { Text(error).foregroundStyle(.red) }
      if store.state.schedule?.isEmpty == true { Text("还没有定时任务").foregroundStyle(.secondary) }
      if busy && store.state.schedule == nil { ProgressView().controlSize(.small) }
      ForEach(store.state.schedule ?? []) { routine in
        VStack(alignment: .leading, spacing: 9) {
          HStack {
            Text(routine.name).fontWeight(.medium).lineLimit(2)
            Spacer()
            Toggle(
              "启用",
              isOn: Binding(
                get: { routine.enabled }, set: { perform("update", routine, ["enabled": $0]) })
            ).toggleStyle(.switch).controlSize(.small).labelsHidden().disabled(
              routine.consumedAtMs != nil)
          }
          if let space = store.state.spaces.first(where: { $0.id == routine.space }) {
            Label(space.name, systemImage: "folder").font(.caption).foregroundStyle(.secondary)
          }
          Text(routine.prompt).lineLimit(expanded == routine.id ? nil : 3).textSelection(.enabled)
          if let run = routine.nextRunAtMs, routine.enabled {
            Label("下次执行  " + when(run), systemImage: "clock").font(.caption).foregroundStyle(
              .secondary)
          } else if routine.consumedAtMs != nil {
            Text("已结束").font(.caption).foregroundStyle(.secondary)
          } else {
            Text(routine.enabled ? "等待执行" : "已暂停").font(.caption).foregroundStyle(.secondary)
          }
          HStack {
            Button("运行一次") { perform("run", routine) }
            Button(routine.consumedAtMs != nil ? "重新设置时间" : "编辑") {
              editing = routine
              showEditor = true
            }
            Spacer()
            Button("记录") { expanded = expanded == routine.id ? nil : routine.id }
            Button(role: .destructive) {
              deleting = routine
            } label: {
              Image(systemName: "trash")
            }.help("删除定时任务")
          }.buttonStyle(.bordered).controlSize(.small)
          if expanded == routine.id {
            Divider()
            if routine.runs.isEmpty { Text("暂无执行记录").font(.caption) }
            ForEach(routine.runs) { run in
              HStack {
                Text(when(run.createdAtMs))
                Spacer()
                Text(run.status == "delivered" ? "已派发" : run.status == "failed" ? "派发失败" : "派发中")
              }.font(.caption)
              if let detail = run.error { Text(detail).foregroundStyle(.red).font(.caption) }
            }
          }
        }.padding(12).background(pale, in: RoundedRectangle(cornerRadius: 12))
      }
      Text("定时任务在 Bunny Desk 运行时触发。").font(.caption).foregroundStyle(.secondary)
    }.disabled(busy)
      .onAppear {
        expanded = selectedID
        perform("list")
      }
      .sheet(
        isPresented: $showEditor,
        onDismiss: {
          editing = nil
          error = ""
        }
      ) {
        RoutineEditor(routine: editing, error: error, busy: busy) { fields in
          perform(editing == nil ? "create" : "update", editing, fields)
        }
      }
      .alert(
        "删除这个定时任务？",
        isPresented: Binding(get: { deleting != nil }, set: { if !$0 { deleting = nil } }),
        presenting: deleting
      ) { r in
        Button("取消", role: .cancel) {}
        Button("删除", role: .destructive) { perform("delete", r) }
      } message: { r in
        Text(r.name)
      }
  }
}

private struct RoutineEditor: View {
  var routine: Routine?
  var error: String
  var busy: Bool
  var apply: ([String: Any]) -> Void
  @Environment(\.dismiss) private var dismiss
  @State private var name = ""
  @State private var prompt = ""
  @State private var cadence = 0
  @State private var when = Date().addingTimeInterval(3600)
  @State private var enabled = true
  @State private var expression = ""
  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      Text(routine == nil ? "新建定时任务" : "编辑定时任务").font(.headline)
      TextField("名称", text: $name).textFieldStyle(.roundedBorder)
      TextField("告诉 Bunny 到时间要做什么", text: $prompt, axis: .vertical).lineLimit(4...10)
        .textFieldStyle(.roundedBorder)
      Picker("重复", selection: $cadence) {
        Text("仅一次").tag(0)
        Text("每天").tag(1)
        Text("周一至周五").tag(2)
        Text("每周").tag(3)
        Text("自定义 Cron").tag(4)
      }
      if cadence == 4 {
        TextField("分钟 小时 日 月 星期", text: $expression).textFieldStyle(.roundedBorder)
      } else {
        DatePicker(
          "执行时间", selection: $when,
          displayedComponents: (cadence == 0 || cadence == 3)
            ? [.date, .hourAndMinute] : [.hourAndMinute])
        if cadence == 0 && when <= Date() { Text("执行时间已过期").foregroundStyle(.red) }
      }
      Toggle("启用", isOn: $enabled)
      if !error.isEmpty { Text(error).foregroundStyle(.red) }
      HStack {
        Spacer()
        Button("取消") { dismiss() }.keyboardShortcut(.cancelAction)
        Button("保存") {
          let timing: [String: Any]
          if cadence == 0 {
            timing = ["kind": "once", "runAtMs": Int64(when.timeIntervalSince1970 * 1000)]
          } else {
            let c = Calendar.current.dateComponents([.minute, .hour, .weekday], from: when)
            let day = cadence == 1 ? "*" : cadence == 2 ? "1-5" : String((c.weekday ?? 1) - 1)
            let cron = cadence == 4 ? expression : "\(c.minute ?? 0) \(c.hour ?? 0) * * " + day
            timing = [
              "kind": "recurring", "expression": cron, "timezone": TimeZone.current.identifier,
            ]
          }
          apply(["name": name, "prompt": prompt, "schedule": timing, "enabled": enabled])
        }.keyboardShortcut(.defaultAction)
          .disabled(
            name.trimmingCharacters(in: .whitespaces).isEmpty
              || prompt.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
              || (cadence == 0 && when <= Date()) || (cadence == 4 && expression.isEmpty) || busy)
      }
    }.frame(width: 400).padding(24).onAppear {
      guard let r = routine else { return }
      name = r.name
      prompt = r.prompt
      enabled = r.enabled
      if let date = r.schedule.runAtMs { when = Date(timeIntervalSince1970: date / 1000) }
      if let cron = r.schedule.expression {
        cadence = 4
        expression = cron
      }
    }
  }
}

struct RoutineApprovalCard: View {
  var request: RoutineApproval
  @ObservedObject var store: Store
  @State private var submitting = false
  private var title: String {
    switch request.action {
    case "delete": return "删除定时任务"
    case "update": return "修改定时任务"
    default: return "新建定时任务"
    }
  }
  private var timing: String {
    if let date = request.schedule.runAtMs {
      return Date(timeIntervalSince1970: date / 1000).formatted(date: .numeric, time: .standard)
    }
    return [request.schedule.expression, request.schedule.timezone].compactMap { $0 }.joined(
      separator: " · ")
  }
  private func decide(_ value: Bool) {
    submitting = true
    store.post(["kind": "routineReply", "id": request.id, "value": value]) { _ in submitting = false
    }
  }
  var body: some View {
    VStack(alignment: .leading, spacing: 9) {
      HStack {
        Label(title, systemImage: "clock.badge.questionmark").font(.headline)
        Spacer()
        if request.action != "delete" {
          Text(request.enabled ? "启用" : "暂停").foregroundStyle(.secondary)
        }
      }
      if let space = store.state.spaces.first(where: { $0.id == request.space }) {
        Label(space.name, systemImage: "folder").foregroundStyle(.secondary).lineLimit(1)
      }
      Text(request.name).fontWeight(.medium).lineLimit(2)
      Text(timing).font(.callout).monospacedDigit().foregroundStyle(.secondary)
      ScrollView {
        Text(request.prompt).textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading)
      }.frame(maxHeight: 90)
      HStack {
        Spacer()
        Button("取消") { decide(false) }
        if request.action == "delete" {
          Button("确认删除", role: .destructive) { decide(true) }
        } else {
          Button("确认保存") { decide(true) }.buttonStyle(.borderedProminent)
        }
      }.disabled(submitting)
    }.font(.system(size: 13)).padding(14).background(pale, in: RoundedRectangle(cornerRadius: 16))
  }
}
