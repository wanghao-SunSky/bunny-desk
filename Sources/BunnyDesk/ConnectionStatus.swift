import SwiftUI

struct ModelCheck: Decodable {
  let requested: String
  let connected: Bool
  let model: String?
  let models: [String]
  let detail: String?
}

struct ConnectionStatus: View {
  @ObservedObject var store: Store
  @Binding var model: String
  private var current: ModelCheck? {
    guard let check = store.modelCheck,
      check.requested == model.trimmingCharacters(in: .whitespacesAndNewlines)
    else { return nil }
    return check
  }
  private var issue: Chat? {
    guard let user = store.state.messages.last(where: { $0.role == "user" }),
      user.deliveryState == "failed"
    else { return nil }
    return user
  }
  private var receipt: ReplySource? {
    store.state.messages.last(where: {
      $0.source?.providerTurn != nil && $0.source?.kind == "model"
    })?.source
  }
  var body: some View {
    VStack(alignment: .leading, spacing: 7) {
      if current == nil, let issue = issue?.deliveryError {
        Label("上次请求 · " + issue, systemImage: "exclamationmark.circle")
          .lineLimit(3).foregroundStyle(.orange).fixedSize(horizontal: false, vertical: true)
          .textSelection(.enabled)
      }
      HStack {
        Group {
          if store.checkingModel {
            ProgressView().controlSize(.small)
            Text("正在连接 Codex…")
          } else if let check = current {
            Image(
              systemName: check.connected
                ? "checkmark.circle.fill" : "exclamationmark.triangle.fill"
            )
            .foregroundStyle(check.connected ? Color.green : .orange)
            Text(check.connected ? "本机已连接 · " + (check.model ?? "Codex") : "本机 Codex 未连接")
          } else {
            Text("本机 Codex").foregroundStyle(.secondary)
          }
        }.lineLimit(2).textSelection(.enabled)
        Spacer(minLength: 6)
        Button(current == nil ? "检测连接" : "重新检测") { store.checkModel(model) }
          .disabled(store.checkingModel || !store.online)
          .help("读取本机 Codex 可用模型，不发送聊天消息")
      }
      if current?.connected == false {
        Text(current?.detail ?? "Codex 未响应。").foregroundStyle(.secondary).textSelection(.enabled)
        Text("在终端运行 codex login 登录，再点「重新检测」。").foregroundStyle(.secondary).fixedSize(
          horizontal: false, vertical: true)
      } else if current == nil && !store.checkingModel {
        Text("检测后可从列表选择模型，也可直接输入型号。").foregroundStyle(.secondary).fixedSize(
          horizontal: false, vertical: true)
      }
      if let receipt, let name = receipt.model {
        Text("本对话上次回复 · " + name).foregroundStyle(.secondary).textSelection(.enabled)
      }
    }.font(.caption)
  }
}

struct SelectableModel: View {
  let hint: String
  @Binding var value: String
  let models: [String]
  var body: some View {
    HStack(spacing: 3) {
      TextField(hint, text: $value).textFieldStyle(.roundedBorder)
      if !models.isEmpty {
        Menu {
          Button("跟随 Codex 默认") { value = "" }
          Divider()
          ForEach(models, id: \.self) { id in
            Button {
              value = id
            } label: {
              if value == id { Label(id, systemImage: "checkmark") } else { Text(id) }
            }
          }
        } label: {
          Image(systemName: "chevron.down.circle")
        }
        .menuStyle(.borderlessButton).menuIndicator(.hidden).fixedSize().accessibilityLabel("选择模型")
        .help("选择 Codex 返回的模型")
      }
    }
  }
}

struct DeskSwitch: ToggleStyle {
  func makeBody(configuration: Configuration) -> some View {
    HStack(spacing: 8) {
      configuration.label.fixedSize(horizontal: false, vertical: true)
      Spacer(minLength: 4)
      Text(configuration.isOn ? "已开启" : "已关闭").font(.caption.weight(.medium)).foregroundStyle(
        configuration.isOn ? Color(red: 0.05, green: 0.35, blue: 0.76) : .secondary)
      Toggle(isOn: configuration.$isOn) { configuration.label }.toggleStyle(.switch).labelsHidden()
        .controlSize(.small)
    }.contentShape(Rectangle())
  }
}

struct DeskPrimary: ButtonStyle {
  @Environment(\.isEnabled) var enabled
  func makeBody(configuration: Configuration) -> some View {
    configuration.label.foregroundStyle(.white).fontWeight(.medium)
      .padding(.horizontal, 12).padding(.vertical, 5)
      .background(Color(red: 0.05, green: 0.40, blue: 0.83), in: RoundedRectangle(cornerRadius: 7))
      .opacity(!enabled ? 0.46 : configuration.isPressed ? 0.78 : 1)
  }
}
