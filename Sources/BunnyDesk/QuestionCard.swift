import SwiftUI

struct QuestionCard: View {
  let question: BunnyQuestion
  @ObservedObject var store: Store
  var openSubject: (() -> Void)? = nil
  @State private var selected = [String: Set<String>]()
  @State private var other = [String: String]()
  @State private var index = 0
  @State private var sending = false
  @State private var collapsed = false
  private func text(for id: String) -> String {
    (other[id] ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
  }
  private func commit(_ dismiss: Bool) {
    guard !sending else { return }
    sending = true
    let answers: [[String: Any]] = question.steps.map { s in
      let ids = s.options.compactMap { selected[s.id]?.contains($0.id) == true ? $0.id : nil }
      let custom = text(for: s.id)
      return [
        "stepId": s.id, "selectedOptionIds": ids, "selectedOther": !custom.isEmpty,
        "otherText": custom,
      ]
    }
    store.post([
      "kind": "answer", "id": question.id,
      "value": ["dismiss": dismiss, "schemaVersion": question.schemaVersion, "answers": answers],
    ]) { _ in sending = false }
  }
  var body: some View {
    if collapsed {
      Button {
        collapsed = false
      } label: {
        HStack {
          Label((question.subject ?? "Bunny") + " · 等你回答", systemImage: "questionmark.bubble")
            .lineLimit(1).truncationMode(.middle)
          Spacer()
          Text("继续回答").foregroundStyle(.blue)
        }.font(.callout).padding(12).background(pale, in: RoundedRectangle(cornerRadius: 12))
      }.buttonStyle(.plain).accessibilityLabel("继续回答")
    } else if question.steps.indices.contains(index) {
      let step = question.steps[index]
      let multi = step.selectionMode == 1
      VStack(alignment: .leading, spacing: 9) {
        HStack {
          if let subject = question.subject {
            if let openSubject {
              Button(action: openSubject) {
                HStack(spacing: 3) {
                  Label(subject, systemImage: "folder").lineLimit(1)
                  Image(systemName: "chevron.right").font(.caption2)
                }.foregroundStyle(.blue)
              }
              .help("打开所属事项")
              .buttonStyle(.link).font(.caption)
            } else {
              Label(subject, systemImage: "folder").lineLimit(1).font(.caption).foregroundStyle(
                .secondary)
            }
          }
          Text(step.header ?? question.title ?? "需要你确认").font(.caption).foregroundStyle(.secondary)
            .fixedSize()
          Spacer()
          if question.steps.count > 1 {
            Text("\(index+1) / \(question.steps.count)").font(.caption.monospacedDigit())
          }
          Button("稍后再说") { collapsed = true }.buttonStyle(.plain).font(.caption).foregroundStyle(
            .blue)
          Button("跳过") { commit(true) }.buttonStyle(.plain).font(.caption).foregroundStyle(
            .secondary)
        }
        Text(step.question).fontWeight(.medium).textSelection(.enabled)
        ForEach(step.options) { option in
          let checked = selected[step.id]?.contains(option.id) == true
          Button {
            if multi {
              if checked {
                selected[step.id]?.remove(option.id)
              } else {
                selected[step.id, default: []].insert(option.id)
              }
            } else {
              selected[step.id] = [option.id]
              other[step.id] = ""
            }
          } label: {
            HStack {
              Image(
                systemName: multi
                  ? (checked ? "checkmark.square.fill" : "square")
                  : (checked ? "checkmark.circle.fill" : "circle")
              )
              .foregroundStyle(checked ? blue : Color.secondary)
              Text(option.label).fixedSize(horizontal: false, vertical: true)
              if option.recommended == true { Text("推荐").font(.caption).foregroundStyle(blue) }
              Spacer(minLength: 0)
            }.contentShape(Rectangle())
          }.buttonStyle(.plain)
        }
        HStack {
          if step.allowOther != false {
            TextField(
              "其他想法",
              text: Binding(
                get: { other[step.id] ?? "" },
                set: { value in
                  other[step.id] = value
                  if !multi && !value.isEmpty { selected[step.id] = [] }
                })
            ).textFieldStyle(.roundedBorder)
          }
          Spacer(minLength: 0)
          if index > 0 { Button("上一步") { index -= 1 } }
          Button(index + 1 == question.steps.count ? "发送回答" : "下一步") {
            if index + 1 < question.steps.count { index += 1 } else { commit(false) }
          }.buttonStyle(DeskPrimary()).disabled(
            (selected[step.id]?.isEmpty ?? true) && text(for: step.id).isEmpty)
        }
      }.font(.system(size: 13)).padding(14).background(pale, in: RoundedRectangle(cornerRadius: 17))
        .disabled(sending)
    }
  }
}
