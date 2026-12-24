import Foundation

@main struct HistoryProbe {
  static func main() throws {
    let old = try JSONDecoder().decode(
      PastChat.self, from: Data(#"{"id":"main","title":"原对话","time":10}"#.utf8))
    precondition(old.archived == nil)
    let history =
      [old]
      + (1...503).map {
        PastChat(archived: $0.isMultiple(of: 2), id: "chat-\($0)", title: "同名对话", time: Double($0))
      }
    let recent = history.filter { $0.archived != true }
    let archived = history.filter { $0.archived == true }
    var selection = HistorySelection()
    selection.toggleAll(recent)
    precondition(selection.containsAll(recent) && !selection.containsAll(archived))
    selection.toggle("chat-2")
    precondition(selection.ordered(in: history)?.prefix(3) == ["main", "chat-1", "chat-2"])
    selection.toggleAll(recent)
    precondition(selection.ordered(in: history) == ["chat-2"])
    precondition(selection.ordered(in: recent) == nil)
    selection.toggleAll(archived)
    selection.toggleAll(recent)
    precondition(selection.ids.count == 504)
    print("PASS legacy sessions, cross-tab selection, stale selection, 504 sessions")
    var state = Snapshot()
    state.conversation = "main"
    state.messages = [
      Chat(id: "other", role: "user", text: "其他对话", time: 1, conversation: "other"),
      Chat(id: "current", role: "user", text: "当前请求", time: 2),
    ]
    state.spaces = [
      Space(id: "s", name: "跨月复盘", goal: "梳理资料", project: "", time: 1, files: [], brief: "第一轮已核对")
    ]
    let job = Job(
      id: "job", space: "s", title: "整理三季度", state: "running", progress: "正在核对", result: "",
      time: 1, agent: "offline", files: [], prompt: "任务内部输入")
    var waiting = job
    waiting.id = "waiting"
    waiting.title = "核对第四季度"
    waiting.state = "approval"
    var finished = job
    finished.id = "done"
    finished.title = "已完成的事项"
    finished.state = "done"
    state.tasks = [job, waiting, finished]
    state.question = BunnyQuestion(
      id: "question", schemaVersion: 1,
      steps: [
        .init(
          id: "check", question: "需要保留哪版？",
          options: [
            .init(id: "a", label: "草稿"), .init(id: "b", label: "定稿"),
          ])
      ])
    var draft = HistoryHandoff(state)
    for text in [
      "main", "当前请求", "整理三季度", "job", "正在核对", "核对第四季度", "等你批准", "跨月复盘", "梳理资料", "第一轮已核对", "需要保留哪版？",
      "草稿", "定稿",
    ] {
      precondition(draft.text.contains(text), text)
    }
    for text in ["其他对话", "任务内部输入", "已完成的事项"] { precondition(!draft.text.contains(text), text) }
    draft.text = "我自己改过的交接内容"
    precondition(draft.canUse(in: state))
    precondition(
      state.messages.count == 2 && state.question?.id == "question"
        && state.tasks.first?.state == "running")
    state.thinking = true
    precondition(!draft.canUse(in: state))
    state.thinking = false
    state.conversation = "other"
    precondition(!draft.canUse(in: state))
    state.conversation = "main"
    draft.text = "  \n"
    precondition(!draft.canUse(in: state))
    draft.text = String(repeating: "🧭", count: 50001)
    precondition(!draft.canUse(in: state))
    print(
      "PASS editable handoff, real task and question context, conversation isolation and draft limits"
    )
  }
}
