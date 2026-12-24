import AppKit
import SwiftUI

struct AgentTools: View {
  @ObservedObject var store: Store
  @Binding var settings: Preferences
  var onPreset: ((String) -> Void)? = nil
  @State private var refreshing = false
  @State private var warning = ""

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      HStack {
        Text("任务执行器").font(.headline)
        Spacer()
        if refreshing {
          ProgressView().controlSize(.small)
        }
        Button(action: refresh) {
          Image(systemName: "arrow.clockwise")
        }.buttonStyle(.borderless).disabled(refreshing)
          .help("重新检测执行器和 MCP 服务").accessibilityLabel("重新检测")
      }
      if let inventory = store.state.tools {
        agents(inventory.agents)
        Divider()
        if settings.agent == "codex" {
          Toggle(
            "允许任务搜索网页",
            isOn: Binding(
              get: { settings.workerSearch ?? true }, set: { settings.workerSearch = $0 }))
          servers(inventory)
        } else {
          Text("工具权限由所选程序管理。可在「执行」中编辑命令参数。")
            .font(.caption).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
        }
      }
      if !warning.isEmpty {
        Text(warning).font(.caption).foregroundStyle(.red)
      }
    }.frame(maxWidth: .infinity, alignment: .leading).onAppear(perform: refresh)
  }

  private func agents(_ entries: [ToolInventory.Agent]) -> some View {
    let selectedName =
      settings.agent == "codex"
      ? "codex"
      : entries.first { agent in
        agent.name != "codex" && agent.path == settings.command
          && agent.preset.arguments == settings.arguments
      }?.name
    let custom = settings.agent == "custom" && selectedName == nil
    return VStack(alignment: .leading, spacing: 5) {
      ForEach(entries) { agent in
        let selected = agent.name == selectedName
        Button {
          guard let path = agent.path, !selected else { return }
          warning = ""
          if agent.name == "codex" {
            settings.agent = "codex"
          } else {
            choose(path, arguments: agent.preset.arguments)
          }
        } label: {
          row(agent.preset.title, selected, agent.path == nil ? "未找到" : "已安装")
        }.buttonStyle(.plain).disabled(agent.path == nil).help(agent.path ?? "未找到可执行文件")
      }
      Button(action: chooseCustom) {
        row(
          "自定义程序…", custom, custom ? URL(fileURLWithPath: settings.command).lastPathComponent : "")
      }.buttonStyle(.plain)
    }
  }

  private func row(_ title: String, _ selected: Bool, _ status: String) -> some View {
    HStack(spacing: 8) {
      Image(systemName: selected ? "checkmark.circle.fill" : "circle")
        .foregroundStyle(selected ? Color.accentColor : Color.secondary)
      Text(title).layoutPriority(1)
      Spacer(minLength: 4)
      Text(status).font(.caption).foregroundStyle(.secondary).lineLimit(1).truncationMode(.middle)
    }.padding(.vertical, 3).contentShape(Rectangle())
      .accessibilityAddTraits(selected ? .isSelected : [])
  }

  private func servers(_ inventory: ToolInventory) -> some View {
    let enabled = Set(inventory.servers.filter(\.enabled).map(\.name))
    let allowed = enabled.intersection(settings.enabledTools ?? [])
    return VStack(alignment: .leading, spacing: 9) {
      HStack {
        Text("MCP 服务").font(.headline)
        Text("\(allowed.count)/\(enabled.count)").font(.caption).foregroundStyle(.secondary)
        Spacer()
        if settings.enabledTools?.isEmpty == false {
          Button("全部关闭") { settings.enabledTools = [] }.controlSize(.small)
        }
      }
      if let error = inventory.error {
        Text(error).foregroundStyle(.red).font(.caption)
      } else if inventory.servers.isEmpty {
        Text("未检测到本机 Codex 的 MCP 服务。").font(.caption).foregroundStyle(.secondary)
      } else {
        Text("勾选后仅供 Codex 执行任务时使用。").font(.caption).foregroundStyle(.secondary)
        ForEach(inventory.servers) { server in
          HStack {
            Toggle(
              isOn: Binding(
                get: { allowed.contains(server.name) },
                set: { isOn in
                  var names = enabled.intersection(settings.enabledTools ?? [])
                  if isOn { names.insert(server.name) } else { names.remove(server.name) }
                  settings.enabledTools = names.sorted()
                })
            ) {
              Text(verbatim: server.name).lineLimit(1).truncationMode(.middle)
            }.disabled(!server.enabled).help(server.name)
            if !server.enabled {
              Spacer(minLength: 4)
              Text("本机已停用").font(.caption).foregroundStyle(.secondary).fixedSize()
            }
          }
        }
      }
    }
  }

  private func choose(_ path: String, arguments: [String]) {
    settings.agent = "custom"
    settings.command = path
    settings.arguments = arguments
    onPreset?(arguments.joined(separator: "\n"))
    warning = ""
  }

  private func chooseCustom() {
    let panel = NSOpenPanel()
    panel.prompt = "选择"
    panel.canChooseDirectories = false
    panel.canChooseFiles = true
    panel.showsHiddenFiles = true
    guard panel.runModal() == .OK, let path = panel.url?.path else { return }
    guard FileManager.default.isExecutableFile(atPath: path) else {
      warning = "请选择可执行文件。"
      return
    }
    if path == settings.command {
      settings.agent = "custom"
      warning = ""
    } else {
      choose(path, arguments: [])
    }
  }

  private func refresh() {
    guard !refreshing else { return }
    refreshing = true
    store.post(["kind": "tools"]) { error in
      refreshing = false
      warning = error ?? ""
    }
  }
}
