import AppKit
import SwiftUI

struct BackupPanel: View {
  @ObservedObject var store: Store
  @Environment(\.dismiss) private var dismiss
  @State private var selected: DeskBackup?
  @State private var confirming = false
  @State private var notice = ""
  @State private var result = ""
  private var busy: Bool {
    store.state.profileBusy ?? true
  }
  var body: some View {
    VStack(alignment: .leading, spacing: 15) {
      HStack {
        Text("备份与恢复").font(.title3).bold()
        Spacer()
        Button("打开备份文件夹") {
          NSWorkspace.shared.open(DeskProfile.folder.appendingPathComponent("bunny-backups"))
        }.buttonStyle(.link).disabled(store.state.backups?.isEmpty != false)
        Button("立即备份") { run("create") }.disabled(busy || !store.online)
      }
      Text("备份包含本机对话、事项、任务、记忆和交付副本。项目目录中的原件保持不变。")
        .font(.callout).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
      Divider()
      if let entries = store.state.backups {
        if entries.isEmpty {
          ContentUnavailableView(
            "还没有备份", systemImage: "externaldrive", description: Text("重置或恢复前会自动备份。"))
        } else {
          ScrollView {
            LazyVStack(spacing: 14) {
              ForEach(entries) { entry in
                HStack {
                  VStack(alignment: .leading, spacing: 5) {
                    Text(
                      Date(timeIntervalSince1970: entry.time / 1000).formatted(
                        date: .numeric, time: .standard)
                    ).fontWeight(.medium)
                    Text(
                      "\(entry.conversations) 个对话 · \(entry.messages) 条消息 · \(entry.tasks) 个任务 · \(entry.spaces) 个事项"
                    )
                    .font(.caption).foregroundStyle(.secondary)
                  }
                  Spacer()
                  Button("恢复") {
                    selected = entry
                    confirming = true
                  }.disabled(busy || !store.online)
                }
              }
            }
          }
        }
      } else {
        ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
      }
      if !notice.isEmpty { Text(notice).foregroundStyle(.red).font(.caption) }
      if busy { Text("任务结束、审批和提问处理完后可操作。").font(.caption).foregroundStyle(.secondary) }
      HStack {
        Button("重置 Bunny", role: .destructive) {
          selected = nil
          confirming = true
        }
        .disabled(busy || !store.online)
        Spacer()
        if store.changingProfile {
          ProgressView().controlSize(.small)
          Text("正在处理资料…")
        } else if !result.isEmpty {
          Text(result).foregroundStyle(.secondary)
        }
        Button("完成") { dismiss() }.keyboardShortcut(.cancelAction)
      }
    }.padding(22).frame(width: 495, height: 410)
      .disabled(store.changingProfile).interactiveDismissDisabled(store.changingProfile)
      .onChange(of: store.online, initial: true) { _, online in
        if online { store.post(["kind": "backups"]) { notice = $0 ?? "" } }
      }
      .alert(selected == nil ? "重置 Bunny？" : "恢复所选备份？", isPresented: $confirming) {
        Button("取消", role: .cancel) {}
        Button(selected == nil ? "备份并重置" : "备份并恢复", role: .destructive) {
          run(selected == nil ? "reset" : "restore")
        }
      } message: {
        Text(selected == nil ? "先备份当前资料，再清空本机的对话、任务、设置和草稿。" : "先备份当前资料，再切换到所选备份。当前未发送的草稿将被清空。")
      }
  }
  private func run(_ action: String) {
    notice = ""
    result = ""
    let value: [String: Any] = ["action": action, "confirmed": true, "id": selected?.id ?? ""]
    store.post(["kind": "profileAction", "value": value]) { error in
      notice = error ?? ""
      if error == nil && action == "create" { result = "备份已保存" }
    }
  }
}
