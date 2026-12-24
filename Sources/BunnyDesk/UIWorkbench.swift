import AppKit
import QuickLook
import SwiftUI

let ink = Color(red: 0.16, green: 0.17, blue: 0.18)
let pale = Color(red: 0.956, green: 0.956, blue: 0.956)
let blue = Color(red: 0.23, green: 0.65, blue: 0.98)

struct Workbench: View {
  @ObservedObject var store: Store
  @State private var sidebar = true
  @State private var widePanel = false
  @State private var detailsOnly = false
  @State private var preview: URL?
  @State private var document: DocumentFile?
  @State private var selectedSpace: String?
  @State private var buffer = EntryBuffer()
  @State private var attachments: [String] = []
  @State private var attachmentSource: AttachmentSource?
  @State private var draftReplacement: Chat?
  @State private var recovered = [String: String]()
  @State private var pendingImages = [String: Int]()
  @State private var search = ""
  @State private var searching = false
  @State private var spaceQuery = ""
  @State private var spaceSearching = false
  @State private var historyOpen = false
  @State private var filterSpace = false
  @State private var settingsOpen = false
  @State private var globalSearch = false
  @State private var permissionMenu = false
  @State private var editorOpen = false
  @State private var editingSpace: Space?
  @State private var detailTab = 0
  @State private var statusOpen = false
  @State private var showFinished = false
  @State private var selectedTask: String?
  @State private var quoteID: String?
  @State private var handoffDraft: String?
  @State private var drafts = [String: ChatDraft]()
  @State private var expandedSpaces = Set<String>()
  @State private var followsBottom = true
  @State private var readPending = false
  @Environment(\.controlActiveState) private var activeState
  @State private var expandedAll = Set<String>()
  @State private var sendInFlight = false
  private struct ChatDraft {
    var text: String
    var files: [String]
    var quote: String?
    var space: String?
  }

  private var selected: Space? { store.state.spaces.first { $0.id == selectedSpace } }
  private var liveTasks: [Job] {
    store.state.tasks.filter { ["approval", "running", "queued", "review"].contains($0.state) }
  }

  var body: some View {
    HStack(spacing: 0) {
      if historyOpen {
        historyPanel.frame(width: 240)
        Divider()
      }
      if !detailsOnly {
        conversation.frame(minWidth: 400, maxWidth: .infinity, maxHeight: .infinity)
      }
      if sidebar {
        Rectangle().fill(Color.black.opacity(0.08)).frame(width: 1)
        sidePanel.frame(
          width: detailsOnly
            ? nil
            : historyOpen
              ? 330
              : widePanel
                ? 520 : min(440, max(350, (NSScreen.main?.visibleFrame.width ?? 1250) * 0.3)))
      }
    }
    .background(Color.white).foregroundStyle(ink)
    .onChange(of: store.focusTask, initial: true) { _, id in
      guard let id else { return }
      detailsOnly = false
      historyOpen = false
      showTask(id)
      store.focusTask = nil
    }
    .onChange(of: settingsOpen) { _, open in
      if !open {
        routineID = nil
        initialTab = 0
      }
    }
    .onChange(of: selectedSpace) { _, _ in
      filterSpace = false
      showFinished = false
      detailTab = 0
    }
    .onChange(of: store.state.conversation) { before, after in
      guard let before, let after, before != after else { return }
      followsBottom = true
      settingsOpen = false
      permissionMenu = false
      buffer.leavingConversation()
      drafts[before] = ChatDraft(
        text: buffer.text, files: attachments, quote: quoteID, space: selectedSpace)
      let draft = drafts[after]
      buffer.fill(handoffDraft ?? draft?.text ?? "")
      handoffDraft = nil
      attachments = draft?.files ?? []
      quoteID = draft?.quote
      selectedSpace = draft?.space
      selectedTask = nil
      document = nil
      filterSpace = false
    }
    .environment(
      \.openURL,
      OpenURLAction { url in
        if let fragment = url.fragment, fragment.hasPrefix("bunny/") {
          return openInternal(fragment) ? .handled : .discarded
        }
        return ["https", "http", "mailto"].contains(url.scheme?.lowercased() ?? "")
          ? .systemAction : .discarded
      }
    )
    .onExitCommand {
      if document != nil {
        document = nil
      } else if selectedTask != nil {
        selectedTask = nil
      } else if filterSpace {
        filterSpace = false
      } else if searching {
        searching = false
        search = ""
      } else if spaceSearching {
        spaceSearching = false
        spaceQuery = ""
      }
    }
    .alert(
      "替换当前草稿？",
      isPresented: Binding(
        get: { draftReplacement != nil }, set: { if !$0 { draftReplacement = nil } }),
      presenting: draftReplacement
    ) { msg in
      Button("保留草稿", role: .cancel) {}
      Button("替换", role: .destructive) { editAgain(msg, confirmed: true) }
    }
    .quickLookPreview($preview)
    .sheet(item: $attachmentSource) { source in
      AttachmentPicker(
        source: source, state: store.state, selectedSpace: selectedSpace, add: appendFiles)
    }
    .sheet(isPresented: $globalSearch) {
      GlobalSearch(store: store) { kind, id in
        globalSearch = false
        sidebar = true
        settingsOpen = false
        document = nil
        detailsOnly = false
        filterSpace = false
        switch kind {
        case "message": store.action("locate", id: id)
        case "space":
          selectedTask = nil
          selectedSpace = id
        case "task": showTask(id)
        case "chat": store.action("switchChat", id: id)
        case "newChat": newChat()
        case "newSpace":
          editingSpace = nil
          editorOpen = true
        case "settings":
          initialTab = Int(id) ?? 0
          settingsOpen = true
        case "file": openFile(URL(fileURLWithPath: id))
        case "direct": buffer.fill("/run " + buffer.text)
        default: break
        }
      }
    }
    .background(
      Button("") {
        sidebar = true
        document = nil
        settingsOpen = true
      }.keyboardShortcut(",", modifiers: .command).hidden()
    )
    .sheet(isPresented: $editorOpen) {
      SpaceEditor(space: editingSpace, store: store) { id in
        selectedSpace = id
        selectedTask = nil
        document = nil
        settingsOpen = false
        sidebar = true
      }
    }
  }

  private func openInternal(_ path: String) -> Bool {
    let parts = path.split(separator: "/")
    guard parts.count == 3, parts[0] == "bunny" else { return false }
    let id = String(parts[2])
    switch parts[1] {
    case "task": showTask(id)
    case "space":
      guard let s = store.state.spaces.first(where: { $0.id == id || $0.nativeId == id }) else {
        return false
      }
      selectedSpace = s.id
      selectedTask = nil
      sidebar = true
      document = nil
      settingsOpen = false
    case "cron":
      routineID = id
      sidebar = true
      document = nil
      settingsOpen = true
    default: return false
    }
    return true
  }
  @State private var initialTab = 0
  @State private var routineID: String?
  private func showTask(_ id: String) {
    guard let item = store.state.tasks.first(where: { $0.id == id }) else {
      store.error = "找不到这个任务。"
      return
    }
    sidebar = true
    settingsOpen = false
    document = nil
    selectedSpace = item.space
    selectedTask = id
    statusOpen = false
  }
  private func locate(_ id: String) {
    detailsOnly = false
    search = ""
    filterSpace = false
    store.action("locate", id: id)
  }
  private func newChat() {
    guard !store.state.thinking else {
      store.error = "请先停止当前的安排，或等它结束。"
      return
    }
    search = ""
    searching = false
    filterSpace = false
    detailsOnly = false
    store.post(["kind": "newChat"]) { error in if error != nil { handoffDraft = nil } }
    buffer.focus += 1
  }

  private var historyPanel: some View {
    VStack(alignment: .leading, spacing: 10) {
      HStack {
        Text("历史对话").font(.headline)
        Spacer()
        iconButton("sidebar.left", "收起历史对话") { historyOpen = false }
      }.padding(.top, 10)
      ConversationHistory(
        store: store,
        open: { id in
          detailsOnly = false
          store.action("switchChat", id: id)
          search = ""
          searching = false
          filterSpace = false
        }, newChat: newChat,
        handoff: { draft in
          guard !store.state.thinking else { return }
          handoffDraft = draft
          detailsOnly = false
          newChat()
        })
    }.padding(.horizontal, 14).background(Color(white: 0.97))
  }

  private var starterCards: some View {
    let samples = [
      ("梳理近期工作", "text.badge.checkmark", "帮我梳理最近一周的工作，列出没做完的事、卡点和下一步。", "最近一周"),
      ("新闻简报", "newspaper", "给我一份今日新闻简报，关注 AI 与科技、商业与财经。每条说明发生了什么、为什么值得关注，并附上来源。", "AI 与科技、商业与财经"),
      ("内容创作", "pencil.and.outline", "请围绕团队协作写一篇短文，给出清晰的标题和真实可查的例子。", "团队协作"),
      (
        "做游戏", "gamecontroller", "做一个能在浏览器里玩的赛车小游戏。用键盘操作，显示目标和得分，结束后能重新开始。交付一个可直接打开的 HTML 文件。", "赛车"
      ),
      ("做图片", "photo", "制作一张项目进度信息图，交付可编辑的 SVG 文件和 PNG 预览。", "项目进度"),
      ("做视频", "video", "用本地工具做一个 10 秒的无声产品演示视频，交付 MP4 文件。", "产品演示"),
    ]
    return ScrollView(.horizontal, showsIndicators: false) {
      HStack(spacing: 9) {
        ForEach(samples, id: \.0) { sample in
          Button {
            guard !buffer.composing else { return }
            let original = buffer.trimmed
            buffer.fill((original.isEmpty ? "" : original + "\n") + sample.2, select: sample.3)
          } label: {
            Label(sample.0, systemImage: sample.1).font(.system(size: 13, weight: .medium))
              .padding(.horizontal, 13).padding(.vertical, 10)
              .background(.white, in: Capsule()).overlay(Capsule().stroke(.black.opacity(0.09)))
          }.buttonStyle(.plain).help(sample.2).accessibilityLabel(sample.0)
        }
      }.padding(.vertical, 10)
    }.fixedSize(horizontal: false, vertical: true)
  }

  private func openFile(_ url: URL) {
    if !url.isFileURL {
      if ["https", "http"].contains(url.scheme?.lowercased() ?? "") {
        NSWorkspace.shared.open(url)
      }
      return
    }
    guard FileManager.default.fileExists(atPath: url.path) else {
      store.error = "文件已移动或删除。"
      return
    }
    if ["md", "markdown", "mdown"].contains(url.pathExtension.lowercased()) {
      sidebar = true
      settingsOpen = false
      document = DocumentFile(url: url)
    } else {
      preview = url
    }
  }

  private func editAgain(_ item: Chat, confirmed: Bool = false) {
    guard !buffer.composing else {
      store.error = "请先完成当前输入。"
      return
    }
    if !confirmed && (!buffer.text.isEmpty || !attachments.isEmpty || quoteID != nil) {
      draftReplacement = item
      return
    }
    if item.deliveryState == "failed" || item.deliveryState == "interrupted" {
      recovered[store.state.conversation ?? "main"] = item.id
    }
    buffer.fill(item.text)
    attachments = item.files ?? []
    quoteID = item.replyTo
    selectedSpace = item.space?.isEmpty == false ? item.space : nil
  }
  private func reconnected(since time: Double) -> ModelCheck? {
    guard let probe = store.modelCheck, probe.connected, store.checkedAt >= time,
      probe.requested == (store.state.settings.coordinatorModel ?? "")
    else { return nil }
    return probe
  }
  private var connectionDraft: Chat? {
    guard let id = recovered[store.state.conversation ?? "main"] else { return nil }
    return store.state.messages.first(where: { $0.id == id && $0.connectionFailed == true })
  }
  private var retryNeedsConnection: Bool {
    guard let draft = connectionDraft else { return false }
    return reconnected(since: draft.time) == nil
  }
  private func showConnection() {
    permissionMenu = false
    historyOpen = false
    detailsOnly = false
    sidebar = true
    document = nil
    routineID = nil
    initialTab = 0
    settingsOpen = true
    store.checkModel(store.state.settings.coordinatorModel ?? "")
  }
  private func messageView(_ message: Chat, summarized: Bool) -> some View {
    let task = store.state.tasks.first { $0.id == message.task }
    let user = message.role == "user"
    let editing = recovered[store.state.conversation ?? "main"] == message.id
    let receipt = task.flatMap { item in
      item.messageId == message.id
        ? item.receiptPath : item.versions?.first(where: { $0.messageId == message.id })?.receipt
    }
    let files = (message.files ?? []).filter { $0 != receipt } + (receipt.map { [$0] } ?? [])
    let related = message.taskIds ?? []
    let text = message.text
    let excerpt = shortExcerpt(text)
    return VStack(alignment: user ? .trailing : .leading, spacing: 6) {
      if let parent = message.replyTo,
        let quoted = store.state.messages.first(where: { $0.id == parent })
      {
        Button {
          locate(parent)
        } label: {
          Label(String(quoted.text.prefix(90)), systemImage: "quote.opening").lineLimit(2)
        }
        .buttonStyle(.plain).font(.caption).foregroundStyle(.secondary)
      }
      if message.role == "system" {
        if message.connectionIssueFor != nil && reconnected(since: message.time) != nil {
          DisclosureGroup("上次发送失败 · 查看原因") { Text(text).textSelection(.enabled) }.font(.caption)
            .foregroundStyle(.secondary).padding(.horizontal, 9)
        } else {
          Label(text, systemImage: "info.circle").font(.system(size: 12)).lineSpacing(3)
            .foregroundStyle(.secondary).textSelection(.enabled).padding(.horizontal, 9)
        }
      } else {
        if !summarized {
          bubble(excerpt, user: user).contextMenu {
            Button("复制") { copyText(message.text) }
            if message.source?.kind == "model" {
              Menu("表情回应") {
                ForEach(["👍", "❤️", "🎉", "👏", "🤔", "👎"], id: \.self) { emoji in
                  Button(emoji) {
                    store.setSpace(
                      "reaction", id: message.id, value: message.reaction == emoji ? "" : emoji)
                  }
                }
                if message.reaction != nil {
                  Button("取消回应") { store.setSpace("reaction", id: message.id, value: "") }
                }
              }
            }
            Button("引用到对话框") {
              quoteID = message.id
              buffer.focus += 1
            }
            if user {
              Button("重新编辑") {
                editAgain(message)
              }
            }
          }
        }
        if excerpt != text && receipt == nil {
          Button("查看全文") {
            sidebar = true
            settingsOpen = false
            document = DocumentFile(
              url: URL(fileURLWithPath: "/" + message.id + "/消息.md"), inline: text)
          }.buttonStyle(.link).padding(.horizontal, 10)
        }
      }
      if let emoji = message.reaction {
        Button(emoji) { store.setSpace("reaction", id: message.id, value: "") }.buttonStyle(.plain)
          .help("取消回应")
          .padding(.horizontal, 7).padding(.vertical, 2).background(pale, in: Capsule())
      }
      if let source = message.source, !summarized {
        MessageReceipt(source: source).padding(.horizontal, 10)
      }
      if !related.isEmpty && !user {
        ForEach(related, id: \.self) { id in
          if let job = store.state.tasks.first(where: { $0.id == id }) {
            Button {
              showTask(id)
            } label: {
              Label(job.title, systemImage: "arrow.turn.down.right").lineLimit(1)
            }.buttonStyle(.plain).font(.caption).foregroundStyle(.secondary).padding(.horizontal, 9)
          }
        }
      }
      let pictures = files.filter { SpaceMaterials.Kind.of($0) == .image }
      if !pictures.isEmpty {
        ScrollView(.horizontal, showsIndicators: false) {
          LazyHStack(spacing: 8) {
            ForEach(pictures, id: \.self) { path in
              Button {
                openFile(SpaceMaterials.webURL(path) ?? URL(fileURLWithPath: path))
              } label: {
                AttachmentIcon(path: path, size: 120, fallback: "photo").frame(
                  width: 120, height: 120
                )
                .background(pale, in: RoundedRectangle(cornerRadius: 8))
              }.buttonStyle(.plain).accessibilityLabel("预览 " + (path as NSString).lastPathComponent)
                .help((path as NSString).lastPathComponent)
            }
          }.frame(height: 120)
        }.frame(maxWidth: min(560, CGFloat(pictures.count) * 128 - 8))
      }
      ForEach(files.filter { SpaceMaterials.Kind.of($0) != .image }, id: \.self) { path in
        let url = SpaceMaterials.webURL(path) ?? URL(fileURLWithPath: path)
        Button {
          openFile(url)
        } label: {
          HStack(spacing: 9) {
            AttachmentIcon(path: path, size: 70, fallback: "doc.text").foregroundStyle(blue)
            Text(
              path == task?.receiptPath
                || task?.versions?.contains(where: { $0.receipt == path }) == true
                ? (task?.result.utf8.count ?? 0 > 2400 ? "查看完整报告  ·  " : "") + (task?.title ?? "结果")
                  + ".md" : url.lastPathComponent
            ).lineLimit(1)
            Image(systemName: "arrow.up.right").font(.caption).foregroundStyle(.secondary)
          }.font(.system(size: 13)).padding(.horizontal, 12).padding(.vertical, 9)
            .overlay(RoundedRectangle(cornerRadius: 11).stroke(.black.opacity(0.08)))
        }.buttonStyle(.plain)
      }
      if user {
        HStack(spacing: 9) {
          switch message.deliveryState {
          case "pending":
            Text(store.state.planning?.id == message.id ? "正在处理" : "排队中")
          case "failed", "interrupted":
            if editing {
              Label("已恢复草稿，尚未重发", systemImage: "pencil")
            } else {
              Text(message.deliveryState == "failed" ? "请求失败" : "处理已中断").foregroundStyle(.red)
              Button("恢复到输入框") { editAgain(message) }.buttonStyle(.plain).foregroundStyle(.blue)
                .accessibilityLabel("恢复到输入框")
            }
            if !editing {
              if let check = reconnected(since: message.time), message.connectionFailed == true {
                Label("本机已连接 · " + (check.model ?? "Codex"), systemImage: "checkmark.circle")
                  .foregroundStyle(.green)
              } else {
                Button("检测连接") { showConnection() }.buttonStyle(DeskPrimary()).disabled(
                  store.checkingModel
                ).accessibilityLabel("连接设置")
              }
            }
          case "cancelled":
            Text("已停止")
          case "partial":
            Text("部分任务已提交，请先核对进度")
          default: EmptyView()
          }
        }.font(.caption).foregroundStyle(.secondary)
      }
      if let task, !user {
        if store.state.settings.showEvents == true, let e = task.events?.last {
          EventRow(event: e).frame(maxWidth: 420).padding(.horizontal, 10)
        }
        HStack {
          Button {
            showTask(task.id)
          } label: {
            HStack {
              Text(task.title).lineLimit(1)
              Image(systemName: "chevron.right").font(.caption2)
            }
          }.buttonStyle(.plain)
          Text(status(task.state)).foregroundStyle(.secondary)
          if task.state == "approval" {
            Button("查看并批准") { statusOpen = true }
          } else if task.successor == nil
            && ["failed", "interrupted", "stopped"].contains(task.state)
          {
            Button("重试") { store.action("retry", id: task.id) }
          } else if task.inProgress {
            Button("停止") { store.action("stop", id: task.id) }
          }
        }.font(.caption).controlSize(.small).padding(.horizontal, 9)
      }
    }
  }

  private var unread: [Snapshot.Unread] {
    (store.state.unread ?? []).filter { !filterSpace || $0.space == selectedSpace }
  }
  private func markVisible() {
    guard !readPending, activeState != .inactive, followsBottom, !detailsOnly, search.isEmpty,
      store.state.focusMessage == nil
    else { return }
    let ids = store.state.messages.suffix(8).filter {
      $0.unread == true && (!filterSpace || $0.space == selectedSpace)
    }.map(\.id)
    guard !ids.isEmpty else { return }
    readPending = true
    store.post(["kind": "markRead", "value": ["ids": ids]]) { error in
      readPending = false
      if error == nil { markVisible() }
    }
  }

  private var conversation: some View {
    VStack(spacing: 0) {
      HStack {
        iconButton("sidebar.left", "历史对话") { historyOpen.toggle() }
        Button("") { newChat() }.keyboardShortcut("n").hidden().frame(width: 0)
        iconButton("magnifyingglass", "搜索对话、项目或执行命令") { globalSearch = true }.keyboardShortcut("f")
        if searching {
          TextField("搜索对话", text: $search).textFieldStyle(.roundedBorder).frame(width: 180)
        }
        Spacer()
        if !store.online { Text("连接中").font(.caption).foregroundStyle(.secondary) }
        if !sidebar {
          iconButton("gearshape", "设置") {
            sidebar = true
            settingsOpen = true
          }
          iconButton("sidebar.right", "展开工作台") { sidebar = true }
        }
      }.padding(.leading, 82).padding(.trailing, 25).padding(.top, 7)
      if filterSpace, let selected {
        HStack {
          let turns = store.state.messages.filter {
            $0.role == "user"
              && ($0.space == selected.id || $0.relatedSpaces?.contains(selected.id) == true)
          }.count
          Text("仅看「" + selected.name + "」· \(turns) 轮").lineLimit(1)
          Spacer()
          Button("退出筛选  Esc") { filterSpace = false }.buttonStyle(.plain)
        }.font(.caption).padding(10).background(pale, in: RoundedRectangle(cornerRadius: 10))
          .padding(.horizontal, 28)
      }
      VStack(spacing: 0) {
        BunnyAvatar().frame(width: 39, height: 43)
        Text("Bunny").font(.system(size: 13, weight: .medium)).padding(.horizontal, 9).padding(
          .vertical, 4
        )
        .background(.white, in: Capsule()).shadow(color: .black.opacity(0.08), radius: 7, y: 2)
      }.padding(.top, -24).padding(.bottom, 11)
      ScrollViewReader { proxy in
        ScrollView {
          LazyVStack(
            alignment: .leading, spacing: store.state.settings.compactMessages == true ? 4 : 10
          ) {
            if store.state.messages.isEmpty && search.isEmpty && !filterSpace {
              bubble("我是 Bunny，你的 AI 管家。", user: false)
              bubble("手头的工作、想推进的计划，都可以交给我。我会安排任务分头推进，完成后先检查结果。需要你决定时，再来找你。", user: false)
              bubble("有想做的事，直接和我说吧。", user: false)
              starterCards
            }
            let messages = store.state.messages.filter { m in
              (search.isEmpty || m.text.localizedCaseInsensitiveContains(search))
                && (!filterSpace || m.space == selectedSpace
                  || m.relatedSpaces?.contains(selectedSpace ?? "") == true)
            }
            if messages.isEmpty && (filterSpace || !search.isEmpty) {
              Text(filterSpace && search.isEmpty ? "这个事项还没有相关消息" : "没有找到相关消息").foregroundStyle(
                .secondary
              )
              .frame(maxWidth: .infinity).padding()
            }
            let summaries = Set(
              messages.filter { $0.source?.kind == "model" }.flatMap { m in
                (m.taskIds ?? []).map { $0 + "|" + m.text }
              })
            ForEach(Array(messages.enumerated()), id: \.element.id) { index, message in
              if index == 0 || message.time - messages[max(0, index - 1)].time > 300_000 {
                Text(dateLabel(message.time)).font(.system(size: 11)).foregroundStyle(.tertiary)
                  .frame(maxWidth: .infinity).padding(.vertical, 8)
              }
              messageView(
                message,
                summarized: message.source?.kind == "worker"
                  && summaries.contains((message.task ?? "") + "|" + message.text)
              ).id(message.id)
                .background(
                  store.state.focusMessage == message.id ? Color.yellow.opacity(0.11) : Color.clear,
                  in: RoundedRectangle(cornerRadius: 14))
            }
            if let item = store.state.planning {
              StreamingReply(stream: store.stream) {
                if followsBottom && store.state.focusMessage == nil && !filterSpace {
                  proxy.scrollTo("bottom", anchor: .bottom)
                }
              }
              HStack(spacing: 8) {
                ProgressView().controlSize(.small)
                Text(item.phase)
                Elapsed(start: item.since)
                if item.count > 1 { Text("另有 \(item.count-1) 条等待中") }
                Button {
                  store.action("cancelPlan", id: item.id)
                } label: {
                  Image(systemName: "stop.circle").font(.system(size: 15))
                }.buttonStyle(.plain).help("停止安排这条消息").accessibilityLabel("停止安排")
              }.font(.system(size: 13)).foregroundStyle(.secondary).padding(10)
            }
            Color.clear.frame(height: 1).id("bottom")
          }.background(
            ReadingPosition(
              canPin: store.state.focusMessage == nil && search.isEmpty && !filterSpace
            ) { near in
              followsBottom = near
              if near { markVisible() }
            }
          ).frame(maxWidth: 768, alignment: .leading).padding(.horizontal, 28).padding(.bottom, 12)
            .frame(maxWidth: .infinity)
        }
        .overlay(alignment: .bottom) {
          if (!followsBottom || store.state.focusMessage != nil || !unread.isEmpty)
            && !store.state.messages.isEmpty
          {
            HStack(spacing: 12) {
              if let first = unread.first {
                Button("未读 \(unread.count)") {
                  store.action("locate", id: first.id)
                  store.post(["kind": "markRead", "value": ["ids": [first.id]]])
                  proxy.scrollTo(first.id, anchor: .center)
                }
                Button(filterSpace ? "本事项已读" : "全部已读") {
                  let value: [String: Any] =
                    filterSpace ? ["space": selectedSpace ?? ""] : ["all": true]
                  store.post(["kind": "markRead", "value": value])
                }
              }
              if !followsBottom || store.state.focusMessage != nil {
                Button {
                  followsBottom = true
                  proxy.scrollTo("bottom", anchor: .bottom)
                  if store.state.focusMessage != nil { store.action("latest", id: "") }
                } label: {
                  Label("回到最新", systemImage: "arrow.down")
                }
              }
            }.font(.caption).foregroundStyle(blue).buttonStyle(.plain).padding(.horizontal, 14)
              .padding(.vertical, 8)
              .background(.regularMaterial, in: Capsule()).shadow(
                color: .black.opacity(0.08), radius: 4
              ).padding(.bottom, 8)
          }
        }
        .overlay(alignment: .top) {
          if store.state.question != nil {
            LinearGradient(
              colors: [.white, .white.opacity(0.87), .white.opacity(0)], startPoint: .top,
              endPoint: .bottom
            )
            .frame(height: 22).allowsHitTesting(false).accessibilityHidden(true)
          }
        }
        .onChange(of: activeState) { _, _ in markVisible() }
        .onChange(of: store.state.focusMessage) { _, id in
          if let id {
            followsBottom = false
            DispatchQueue.main.async { proxy.scrollTo(id, anchor: .center) }
          } else if followsBottom {
            DispatchQueue.main.async {
              proxy.scrollTo("bottom", anchor: .bottom)
              markVisible()
            }
          }
        }
        .onChange(of: store.state.messages.last?.id, initial: true) { _, _ in
          if store.state.focusMessage == nil && search.isEmpty && !filterSpace
            && !store.state.messages.isEmpty
            && (followsBottom || store.state.messages.last?.role == "user")
          {
            DispatchQueue.main.async {
              proxy.scrollTo("bottom", anchor: .bottom)
              markVisible()
            }
          }
        }
      }
      composer.dropDestination(for: URL.self) { urls, _ in
        let files = urls.filter { $0.isFileURL && !$0.hasDirectoryPath }.map(\.path)
        for path in files where !attachments.contains(path) { attachments.append(path) }
        return !files.isEmpty
      }.frame(maxWidth: 768).padding(.horizontal, 28).padding(.bottom, 20)
    }
  }

  private func bubble(_ text: String, user: Bool) -> some View {
    HStack {
      if user { Spacer(minLength: 32) }
      MessageBody(text: text, user: user).equatable().font(.system(size: 14)).lineSpacing(5)
        .textSelection(.enabled)
        .padding(.horizontal, 12).padding(
          .vertical, store.state.settings.compactMessages == true ? 5 : 9
        )
        .foregroundStyle(user ? Color.white : ink)
        .background(user ? blue : pale, in: RoundedRectangle(cornerRadius: 19))
        .frame(maxWidth: 560, alignment: user ? .trailing : .leading)
      if !user { Spacer(minLength: 32) }
    }
  }

  private var composer: some View {
    VStack(spacing: 7) {
      if let task = liveTasks.first(where: { $0.state == "approval" }) ?? liveTasks.first {
        Button {
          statusOpen.toggle()
        } label: {
          HStack(spacing: 8) {
            Image(systemName: task.state == "approval" ? "shield" : "circle.dotted")
            Text(task.title).lineLimit(1).foregroundStyle(.secondary)
            if let start = task.startedAt, task.state == "running" { Elapsed(start: start) }
            Text(task.state == "running" ? task.progress : status(task.state)).lineLimit(1)
              .foregroundStyle(
                task.state == "approval" ? .orange : ink)
            Spacer(minLength: 0)
            if liveTasks.count > 1 {
              Text("还有 \(liveTasks.count - 1) 项").foregroundStyle(.secondary)
            }
            Image(systemName: "chevron.down").font(.caption)
          }.font(.system(size: 12)).padding(.horizontal, 13).padding(.vertical, 8)
            .background(.white, in: Capsule()).overlay(Capsule().stroke(Color.black.opacity(0.1)))
        }.buttonStyle(.plain).popover(isPresented: $statusOpen, arrowEdge: .top) {
          VStack(alignment: .leading, spacing: 8) {
            Text("正在推进").font(.headline).padding(.bottom, 4)
            ForEach(liveTasks) { item in
              VStack(alignment: .leading, spacing: 6) {
                HStack {
                  Button {
                    showTask(item.id)
                  } label: {
                    VStack(alignment: .leading, spacing: 4) {
                      Text(item.title).lineLimit(2)
                      Text(item.state == "running" ? item.progress : status(item.state)).font(
                        .caption
                      ).foregroundStyle(
                        item.state == "approval" ? .orange : .secondary)
                    }
                  }.buttonStyle(.plain)
                  Spacer()
                  if item.state == "approval" {
                    Button("批准") { store.decide("approve", task: item) }
                    Button("拒绝") { store.decide("reject", task: item) }
                  } else {
                    Button("停止") { store.action("stop", id: item.id) }
                  }
                }
                if item.state == "approval", !item.progress.isEmpty {
                  ApprovalScope(task: item)
                  Text(item.prompt).lineLimit(4).font(.caption).foregroundStyle(.secondary)
                    .textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading)
                }
              }.padding(9).frame(width: 360, alignment: .leading).background(
                pale, in: RoundedRectangle(cornerRadius: 9))
            }
          }.padding(14)
        }
      }
      if !store.error.isEmpty {
        HStack {
          Text(store.error).font(.caption).foregroundStyle(.red).frame(
            maxWidth: .infinity, alignment: .leading)
          Button {
            store.error = ""
          } label: {
            Image(systemName: "xmark.circle")
          }.buttonStyle(.plain)
        }
      }
      if let target = store.state.routineConversation ?? store.state.questionConversation,
        target != store.state.conversation
      {
        Button {
          store.action("switchChat", id: target)
        } label: {
          HStack {
            Label("另一段对话等你确认", systemImage: "questionmark.bubble")
            Spacer()
            Text("回到原对话").foregroundStyle(.blue)
          }.font(.callout).padding(12).background(pale, in: RoundedRectangle(cornerRadius: 12))
        }.buttonStyle(.plain).disabled(store.state.thinking)
      }
      if let request = store.state.routineApproval {
        RoutineApprovalCard(request: request, store: store).id(request.id)
      }
      if let question = store.state.question {
        QuestionCard(
          question: question, store: store,
          openSubject: question.space.map { space in
            {
              selectedSpace = space
              selectedTask = nil
              document = nil
              settingsOpen = false
              historyOpen = false
              sidebar = true
            }
          }
        ).id(question.id)
      }
      if let id = quoteID, let original = store.state.messages.first(where: { $0.id == id }) {
        HStack {
          Image(systemName: "quote.opening")
          Text(String(original.text.prefix(150))).lineLimit(2)
          Spacer()
          iconButton("xmark", "取消引用") { quoteID = nil }
        }.font(.caption).padding(.horizontal, 10).background(
          pale, in: RoundedRectangle(cornerRadius: 10))
      }
      if !attachments.isEmpty || selected != nil {
        ScrollView(.horizontal, showsIndicators: false) {
          HStack {
            if let selected {
              Label(selected.name, systemImage: "folder").lineLimit(1)
              Button {
                selectedSpace = nil
              } label: {
                Image(systemName: "xmark")
              }.buttonStyle(.plain).accessibilityLabel("取消关联事项")
            }
            ForEach(attachments, id: \.self) { path in
              HStack(spacing: 3) {
                Button {
                  openFile(URL(fileURLWithPath: path))
                } label: {
                  HStack(spacing: 5) {
                    AttachmentIcon(path: path, size: 34, fallback: "paperclip")
                    Text(
                      (path as NSString).lastPathComponent == "SKILL.md"
                        ? URL(fileURLWithPath: path).deletingLastPathComponent().lastPathComponent
                        : URL(fileURLWithPath: path).lastPathComponent
                    )
                    .lineLimit(1).truncationMode(.middle).frame(maxWidth: 190)
                  }
                }.buttonStyle(.plain)
                Button {
                  attachments.removeAll { $0 == path }
                } label: {
                  Image(systemName: "xmark")
                }.buttonStyle(.plain).accessibilityLabel(
                  "移除附件 " + (path as NSString).lastPathComponent)
              }
            }
          }.font(.caption).foregroundStyle(.secondary).padding(.horizontal, 8)
        }.fixedSize(horizontal: false, vertical: true)
      }
      if let draft = connectionDraft, let check = reconnected(since: draft.time) {
        HStack {
          Label("本机已连接 · " + (check.model ?? "Codex"), systemImage: "checkmark.circle.fill")
            .foregroundStyle(.green).lineLimit(1).truncationMode(.middle)
          Spacer()
          Text("确认草稿后发送").foregroundStyle(.secondary)
        }.font(.caption).padding(.horizontal, 10)
      } else if retryNeedsConnection {
        HStack {
          Label(store.checkingModel ? "正在检测本机 Codex…" : "重新连接后可发送草稿", systemImage: "network.slash")
          Spacer()
          Button("检测连接并选择模型") { showConnection() }.buttonStyle(DeskPrimary()).disabled(
            store.checkingModel)
        }.font(.caption).foregroundStyle(.secondary).padding(.horizontal, 10)
      }
      EntryBar(
        buffer: buffer,
        history: store.state.messages.reversed().filter { $0.role == "user" }.prefix(60).map(
          \.text),
        settings: store.state.settings,
        permissions: { permissionMenu.toggle() }, chooseFiles: chooseFiles,
        chooseProject: createFromFolder, chooseAttachment: { attachmentSource = $0 },
        tools: {
          historyOpen = false
          sidebar = true
          document = nil
          routineID = nil
          initialTab = 5
          settingsOpen = true
        }, pasted: paste, attaching: (pendingImages[store.state.conversation ?? "main"] ?? 0) > 0,
        requiresConnection: retryNeedsConnection, send: submit
      )
      .popover(isPresented: $permissionMenu) {
        VStack(alignment: .leading, spacing: 9) {
          PermissionsPanel(
            settings: Binding(get: { store.state.settings }, set: { store.save($0) })
          ) {
            permissionMenu = false
          }
          Divider()
          Button("模型与执行器设置…") { showConnection() }
        }.padding(15).frame(width: 245)
      }
    }
  }

  private var sidePanel: some View {
    VStack(alignment: .leading, spacing: 0) {
      HStack(spacing: 5) {
        Button {
          document = nil
          settingsOpen = false
        } label: {
          HStack(spacing: 6) {
            BunnyAvatar().frame(width: 20, height: 22)
            Text("Bunny 工作台").lineLimit(1)
          }.padding(.horizontal, 7).frame(height: 30).frame(
            maxWidth: .infinity, alignment: .leading
          )
          .background(
            settingsOpen || document != nil ? .clear : pale, in: RoundedRectangle(cornerRadius: 8))
        }.buttonStyle(.plain)
        if let doc = document {
          Button {
            document = nil
          } label: {
            HStack {
              Text(doc.url.lastPathComponent).lineLimit(1)
              Image(systemName: "xmark")
            }.padding(6).background(pale, in: RoundedRectangle(cornerRadius: 7))
          }.buttonStyle(.plain).accessibilityLabel("关闭文档").keyboardShortcut(.cancelAction).help(
            "关闭文档")
        }
        if settingsOpen {
          Button {
            settingsOpen = false
          } label: {
            HStack {
              Image(systemName: "gearshape")
              Text("设置")
              Image(systemName: "xmark").font(.caption2).foregroundStyle(.secondary)
            }
            .padding(.horizontal, 10).frame(height: 30).background(
              pale, in: RoundedRectangle(cornerRadius: 8))
          }.buttonStyle(.plain)
        }
        Spacer(minLength: 0)
        Menu {
          Button("新对话") { newChat() }
          Button("历史对话") {
            historyOpen.toggle()
            detailsOnly = false
          }
          Button(widePanel ? "标准宽度" : "加宽工作台") { widePanel.toggle() }
        } label: {
          Image(systemName: "list.bullet")
        }.menuStyle(.borderlessButton).fixedSize()
        iconButton("gearshape", "设置") {
          document = nil
          settingsOpen.toggle()
        }
        iconButton(
          detailsOnly ? "arrow.down.right.and.arrow.up.left" : "arrow.up.left.and.arrow.down.right",
          "切换面板大小"
        ) { detailsOnly.toggle() }
        iconButton("sidebar.right", "收起工作台") {
          detailsOnly = false
          sidebar = false
        }
      }.font(.system(size: 14)).padding(.horizontal, 10).padding(.vertical, 7)
      ZStack {
        Group {
          if let id = selectedTask, let s = selected,
            let job = store.state.tasks.first(where: { $0.id == id && $0.space == s.id })
          {
            TaskDetail(
              store: store, task: job, space: s, back: { selectedTask = nil }, openFile: openFile,
              locate: locate, navigate: showTask
            ).id(id)
          } else if let selected {
            detail(selected)
          } else {
            spaceList
          }
        }.opacity(settingsOpen || document != nil ? 0 : 1).allowsHitTesting(
          !settingsOpen && document == nil
        )
        .accessibilityHidden(settingsOpen || document != nil)
        if let doc = document {
          DocumentPreview(file: doc, close: { document = nil }).id(doc.url)
        } else if settingsOpen {
          SettingsPanel(store: store, routineID: routineID, initialTab: initialTab) {
            settingsOpen = false
            routineID = nil
            initialTab = 0
          }.id(routineID ?? String(initialTab))
        }
      }
    }.frame(maxHeight: .infinity, alignment: .top)
  }

  private var spaceList: some View {
    VStack(alignment: .leading, spacing: 0) {
      HStack {
        Text("我的事项").font(.system(size: 15, weight: .medium))
        Spacer()
        iconButton("magnifyingglass", "搜索事项") {
          spaceSearching.toggle()
          spaceQuery = ""
        }
        iconButton("plus", "新建事项") {
          editingSpace = nil
          editorOpen = true
        }
      }.padding(.horizontal, 20).padding(.top, 14).padding(.bottom, 20)
      if spaceSearching {
        TextField("搜索事项", text: $spaceQuery).textFieldStyle(.roundedBorder).padding(.horizontal, 20)
          .padding(.bottom, 12)
      }
      ScrollView {
        VStack(alignment: .leading, spacing: 10) {
          let spaces = store.state.spaces.filter {
            spaceQuery.isEmpty || $0.name.localizedCaseInsensitiveContains(spaceQuery)
              || $0.goal.localizedCaseInsensitiveContains(spaceQuery)
          }
          if spaces.isEmpty {
            VStack(alignment: .leading, spacing: 9) {
              Text(spaceQuery.isEmpty ? "交代给我的事会出现在这里" : "没有匹配的事项").font(
                .system(size: 14, weight: .medium))
              Text(spaceQuery.isEmpty ? "相关任务按事项显示" : "换个关键词试试").font(.system(size: 12))
                .foregroundStyle(.secondary).lineSpacing(4)
              Button("添加新事项") {
                editingSpace = nil
                editorOpen = true
              }.buttonStyle(DeskPrimary()).padding(.top, 4)
            }.padding(17).frame(maxWidth: .infinity, alignment: .leading).background(
              pale, in: RoundedRectangle(cornerRadius: 15))
          } else {
            let pinned = spaces.filter { $0.pinned == true }
            if !pinned.isEmpty {
              Text("置顶").font(.caption).foregroundStyle(.secondary)
              ForEach(pinned) { space in spaceCard(space) }
            }
            let active = spaces.filter { $0.pinned != true }.filter { space in
              store.state.tasks.contains {
                $0.space == space.id
                  && ["approval", "queued", "running", "review"].contains($0.state)
              }
            }
            let quiet = spaces.filter { space in
              space.pinned != true && !active.contains { $0.id == space.id }
            }
            if !active.isEmpty {
              Text("进行中").font(.system(size: 12)).foregroundStyle(.secondary).padding(.leading, 7)
                .padding(.bottom, 2)
              ForEach(active) { space in spaceCard(space) }
            }
            if !quiet.isEmpty {
              Text(active.isEmpty && pinned.isEmpty ? "全部事项" : "其他事项").font(.system(size: 12))
                .foregroundStyle(.secondary).padding(.leading, 7)
                .padding(.top, 12)
              ForEach(quiet) { space in spaceCard(space) }
            }
          }
        }.padding(.horizontal, 16).padding(.bottom, 16)
      }
    }
  }

  private func spaceCard(_ space: Space) -> some View {
    let tasks = store.state.tasks.filter { $0.space == space.id }.sorted { $0.time > $1.time }
    let pending = tasks.filter(\.needsAttention).count
    let running = tasks.filter { ["running", "review"].contains($0.state) }.count
    let queued = tasks.filter { $0.state == "queued" }.count
    let complete = tasks.filter { ["done", "closed"].contains($0.state) }.count
    let needsReply =
      store.state.question?.space == space.id || store.state.routineApproval?.space == space.id
    let expanded = expandedSpaces.contains(space.id)
    let all = expandedAll.contains(space.id)
    return VStack(alignment: .leading, spacing: 9) {
      Button {
        selectedSpace = space.id
        selectedTask = nil
        detailTab = 0
      } label: {
        VStack(alignment: .leading, spacing: 7) {
          HStack(spacing: 5) {
            if space.pinned == true {
              Image(systemName: "pin.fill").font(.caption).foregroundStyle(.secondary)
            }
            Text(space.name).fontWeight(.medium).lineLimit(1)
            if let mark = space.status, !mark.isEmpty {
              Text(mark).font(.caption).foregroundStyle(blue)
            }
            Spacer(minLength: 0)
            Text(dateLabel(space.time)).font(.caption2).foregroundStyle(.secondary)
            Image(systemName: "chevron.right").font(.caption2).foregroundStyle(.secondary)
          }
          if !space.goal.isEmpty {
            Text(verbatim: RenderedDocument.summary(space.goal)).font(.system(size: 12))
              .foregroundStyle(.secondary)
              .lineLimit(2)
          }
          if let progress = space.brief?.isEmpty == false
            ? space.brief : tasks.first(where: { $0.needsAttention || $0.inProgress })?.progress
          {
            Text(verbatim: RenderedDocument.summary(progress)).font(.caption).lineLimit(2)
              .foregroundStyle(.secondary)
          }
        }.frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
      }.buttonStyle(.plain)
      if needsReply {
        Label(
          store.state.question?.space == space.id ? "等你回答" : "等你确认",
          systemImage: "questionmark.bubble"
        ).foregroundStyle(.orange).font(.callout)
      }
      if !tasks.isEmpty {
        Button {
          if expanded {
            expandedSpaces.remove(space.id)
            expandedAll.remove(space.id)
          } else {
            expandedSpaces.insert(space.id)
          }
        } label: {
          HStack(spacing: 8) {
            if pending > 0 { Text("等你 \(pending)").foregroundStyle(.orange) }
            if running > 0 { Text("执行中 \(running)") }
            if queued > 0 { Text("排队 \(queued)") }
            Text(needsReply ? "已有 \(complete) 项交付" : "完成 \(complete)/\(tasks.count)")
            Spacer(minLength: 0)
            Image(systemName: expanded ? "chevron.up" : "chevron.down")
          }.font(.caption).foregroundStyle(.secondary).contentShape(Rectangle())
        }.buttonStyle(.plain).help(expanded ? "收起任务" : "展开任务")
        if expanded {
          ForEach(Array(tasks.prefix(all ? tasks.count : 4))) { task in
            Button {
              showTask(task.id)
            } label: {
              HStack(alignment: .top) {
                Image(
                  systemName: task.needsAttention
                    ? "exclamationmark.circle"
                    : task.inProgress ? "circle.dotted" : "checkmark.circle"
                ).foregroundStyle(.secondary)
                Text(task.title).lineLimit(2)
                Spacer(minLength: 0)
                Text(status(task.state)).font(.caption).foregroundStyle(.secondary)
              }.contentShape(Rectangle()).padding(9).background(
                Color.white, in: RoundedRectangle(cornerRadius: 10))
            }.buttonStyle(.plain)
          }
          if tasks.count > 4 {
            Button(all ? "收起更多" : "查看其余 \(tasks.count-4) 个任务") {
              if all { expandedAll.remove(space.id) } else { expandedAll.insert(space.id) }
            }.buttonStyle(.link).font(.caption)
          }
        } else if let last = tasks.first(where: { $0.needsAttention }) ?? tasks.first(where: {
          $0.inProgress
        }) ?? tasks.first {
          Button {
            showTask(last.id)
          } label: {
            HStack {
              Image(
                systemName: last.needsAttention
                  ? "shield" : last.inProgress ? "circle.dotted" : "doc.text")
              Text(last.title).lineLimit(1)
              Spacer(minLength: 0)
              Image(systemName: "arrow.up.right").font(.caption2)
            }.padding(10).background(.white, in: RoundedRectangle(cornerRadius: 10))
          }.buttonStyle(.plain)
        }
      }
    }.font(.system(size: 13)).padding(13).background(pale, in: RoundedRectangle(cornerRadius: 15))
      .contextMenu { spaceActions(space) }
  }

  @ViewBuilder private func spaceActions(_ space: Space) -> some View {
    Button(space.pinned == true ? "取消置顶" : "置顶") {
      store.setSpace("pin", id: space.id, value: space.pinned != true)
    }
    Button("编辑事项") {
      editingSpace = space
      editorOpen = true
    }
    Menu("状态") {
      ForEach(["待办", "进行中", "已完成", ""], id: \.self) { mark in
        Button(mark.isEmpty ? "清除状态" : mark) {
          store.setSpace("spaceStatus", id: space.id, value: mark)
        }
      }
    }
  }

  private func detail(_ space: Space) -> some View {
    let tasks = store.state.tasks.filter { $0.space == space.id }.sorted { $0.time > $1.time }
    let fileCount = SpaceLibrary.count(space: space, tasks: tasks)
    return ScrollView {
      VStack(alignment: .leading, spacing: 17) {
        HStack {
          Button {
            selectedSpace = nil
          } label: {
            Label("我的事项", systemImage: "chevron.left")
          }.buttonStyle(.plain).foregroundStyle(.secondary)
          Spacer()
          iconButton(
            filterSpace
              ? "line.3.horizontal.decrease.circle.fill" : "line.3.horizontal.decrease.circle",
            "筛选相关消息"
          ) { filterSpace.toggle() }
          Menu {
            spaceActions(space)
          } label: {
            Image(systemName: "ellipsis")
          }.menuStyle(.borderlessButton).fixedSize()
          Button {
            editingSpace = space
            editorOpen = true
          } label: {
            Image(systemName: "pencil")
          }.buttonStyle(.plain).help("编辑事项")
        }
        Text(space.name).font(.system(size: 16, weight: .semibold)).textSelection(.enabled)
        if !space.project.isEmpty {
          ForEach(space.projects ?? [space.project], id: \.self) { project in
            HStack {
              Text(project == space.project ? "工作目录" : "参考项目").foregroundStyle(.secondary)
              Button {
                NSWorkspace.shared.open(URL(fileURLWithPath: project))
              } label: {
                Label(URL(fileURLWithPath: project).lastPathComponent, systemImage: "folder")
              }.buttonStyle(.bordered)
            }.font(.system(size: 12))
          }
        }
        if let folder = space.folder {
          Button {
            NSWorkspace.shared.open(URL(fileURLWithPath: folder))
          } label: {
            Label("事项文件夹", systemImage: "folder")
          }.buttonStyle(.plain).font(.caption).foregroundStyle(.secondary)
        }
        if !space.goal.isEmpty { sectionText("目标", space.goal) }
        if let brief = space.brief, !brief.isEmpty {
          sectionText("最新进展", brief)
        } else if let last = tasks.first, !last.progress.isEmpty {
          sectionText("最新进展", String(last.progress.prefix(180)))
        }
        ForEach((space.suggestions ?? []).prefix(2), id: \.self) { suggestion in
          Button {
            detailsOnly = false
            buffer.fill(suggestion)
          } label: {
            Label(suggestion, systemImage: "arrow.up.left")
          }.buttonStyle(.bordered)
        }
        if let deliver = tasks.first(where: { !$0.deliveries.isEmpty }),
          let path = deliver.deliveries.first
        {
          Button {
            openFile(URL(fileURLWithPath: path))
          } label: {
            Label("最新交付  " + (path as NSString).lastPathComponent, systemImage: "doc").lineLimit(1)
          }
          .buttonStyle(.plain).font(.caption).foregroundStyle(blue)
        }
        Button {
          detailsOnly = false
          selectedSpace = space.id
          buffer.focus += 1
        } label: {
          Label("接着说", systemImage: "arrow.up.left").font(.system(size: 12))
        }.buttonStyle(DeskPrimary())
        HStack(spacing: 22) {
          tabButton("任务  \(tasks.count)", index: 0)
          tabButton("资料  \(fileCount)", index: 1)
          tabButton("动态", index: 2)
          Spacer()
        }.padding(.top, 8).overlay(alignment: .bottom) {
          Rectangle().fill(Color.black.opacity(0.08)).frame(height: 1)
        }
        if detailTab == 0 {
          if tasks.isEmpty {
            Text("还没有任务，在左侧说说你想做什么。").font(.system(size: 12)).foregroundStyle(.secondary).padding(
              .top, 4)
          }
          let attention = tasks.filter(\.needsAttention)
          let ongoing = tasks.filter(\.inProgress)
          let finished = tasks.filter(\.isFinished)
          if !attention.isEmpty {
            Text("等你 · \(attention.count)").fontWeight(.medium)
            ForEach(attention) { task in taskRow(task) }
          }
          if !ongoing.isEmpty {
            Text("Bunny 在做 · \(ongoing.count)").fontWeight(.medium)
            ForEach(ongoing) { task in taskRow(task) }
          }
          if !finished.isEmpty {
            Button {
              showFinished.toggle()
            } label: {
              HStack {
                Text("已结束 · \(finished.count)")
                Image(systemName: showFinished ? "chevron.down" : "chevron.right")
                Spacer()
              }.foregroundStyle(.secondary).padding(10).background(
                pale, in: RoundedRectangle(cornerRadius: 9))
            }.buttonStyle(.plain)
            if showFinished { ForEach(finished) { task in taskRow(task) } }
          }
        } else if detailTab == 2 {
          if tasks.isEmpty { Text("暂无动态").foregroundStyle(.secondary) }
          ForEach(tasks) { task in
            Text(task.title).fontWeight(.medium)
            ForEach((task.activity ?? [Activity(text: task.progress, time: task.time)]).reversed())
            { item in
              HStack(alignment: .top) {
                Text(dateLabel(item.time)).monospacedDigit().foregroundStyle(.secondary)
                Text(item.text).textSelection(.enabled)
              }.font(.caption)
            }
          }
        } else {
          SpaceLibrary(
            space: space, tasks: tasks, openFile: openFile, showTask: showTask, locate: locate
          ) { action, paths in
            store.setSpace("library", id: space.id, value: ["action": action, "paths": paths])
          }
        }
      }.padding(.horizontal, 20).padding(.top, 19).padding(.bottom, 25).frame(
        maxWidth: .infinity, alignment: .leading)
    }
  }

  private func taskRow(_ task: Job) -> some View {
    VStack(alignment: .leading, spacing: 8) {
      Button {
        showTask(task.id)
      } label: {
        HStack(alignment: .top, spacing: 8) {
          Image(
            systemName: task.needsAttention
              ? "exclamationmark.circle" : task.inProgress ? "circle.dotted" : "checkmark.circle"
          )
          .foregroundStyle(task.needsAttention ? Color.orange : Color.secondary)
          VStack(alignment: .leading, spacing: 5) {
            Text(task.title).fontWeight(.medium).lineLimit(2)
            HStack(spacing: 5) {
              Text(status(task.state))
              Text("·  " + task.agent).lineLimit(1)
              if let start = task.startedAt { Elapsed(start: start, end: task.finishedAt) }
            }.font(.caption).foregroundStyle(.secondary)
            if !task.progress.isEmpty && task.state != "approval" {
              Text(String(task.progress.prefix(220))).font(.caption).foregroundStyle(.secondary)
                .lineLimit(3)
            }
          }
          Spacer(minLength: 0)
          Image(systemName: "chevron.right").font(.caption).foregroundStyle(.tertiary)
        }.contentShape(Rectangle())
      }.buttonStyle(.plain)
      if let path = task.receiptPath {
        Button("查看完整结果") { openFile(URL(fileURLWithPath: path)) }.buttonStyle(.link).font(.caption)
      }
      if task.state == "approval" { ApprovalScope(task: task) }
      TaskActions(task: task, store: store)
    }.font(.system(size: 13)).padding(12).frame(maxWidth: .infinity, alignment: .leading)
      .background(pale, in: RoundedRectangle(cornerRadius: 12))
  }
  private func sectionText(_ title: String, _ value: String) -> some View {
    VStack(alignment: .leading, spacing: 7) {
      Text(title).foregroundStyle(.secondary)
      Text(value).textSelection(.enabled).lineSpacing(3)
    }.font(.system(size: 12))
  }
  private func tabButton(_ title: String, index: Int) -> some View {
    Button {
      detailTab = index
    } label: {
      Text(title).foregroundStyle(detailTab == index ? ink : .secondary).padding(.bottom, 9)
        .overlay(alignment: .bottom) {
          if detailTab == index { Rectangle().fill(ink).frame(height: 2) }
        }
    }.buttonStyle(.plain)
  }
  private func submit(_ text: String) {
    guard !text.isEmpty else { return }
    guard store.online else {
      store.error = "正在连接，消息已保留在输入框。"
      store.start()
      return
    }
    guard text.utf16.count <= 100000 else {
      store.error = "消息过长，请分段发送。"
      return
    }
    guard attachments.allSatisfy({ FileManager.default.fileExists(atPath: $0) }) else {
      store.error = "附件已移动或删除，请重新选择。"
      return
    }
    searching = false
    search = ""
    guard !sendInFlight else { return }
    sendInFlight = true
    let original = buffer.text
    let files = attachments
    let quote = quoteID
    let conversation = store.state.conversation ?? "main"
    store.send(text, space: selectedSpace, files: files, replyTo: quote) { error in
      sendInFlight = false
      guard error == nil else { return }
      recovered.removeValue(forKey: conversation)
      if (store.state.conversation ?? "main") == conversation {
        if buffer.text == original { buffer.fill("") }
        attachments.removeAll { files.contains($0) }
        if quoteID == quote { quoteID = nil }
      } else if drafts[conversation]?.text == original {
        drafts.removeValue(forKey: conversation)
      }
    }
  }
  private func appendFiles(_ paths: [String]) {
    for path in paths where !attachments.contains(path) { attachments.append(path) }
    buffer.focus += 1
  }
  private func paste(_ item: AttachmentPaste) {
    switch item {
    case .files(let paths): appendFiles(paths)
    case .image(let data, let format):
      let conversation = store.state.conversation ?? "main"
      let space = selectedSpace
      pendingImages[conversation, default: 0] += 1
      Task {
        defer {
          pendingImages[conversation, default: 1] -= 1
          if pendingImages[conversation] == 0 { pendingImages[conversation] = nil }
        }
        do {
          let path = try await Task.detached(priority: .userInitiated) {
            try AttachmentPaste.saveImage(data, format: format, folder: DeskProfile.folder)
          }.value
          if (store.state.conversation ?? "main") == conversation && selectedSpace == space {
            appendFiles([path])
          } else if drafts[conversation]?.space == space && drafts[conversation] != nil {
            drafts[conversation]?.files.append(path)
          } else {
            try? FileManager.default.removeItem(atPath: path)
            store.error = "事项已切换，请在目标对话重新粘贴。"
          }
        } catch { store.error = "未能添加截图。" + error.localizedDescription }
      }
    }
  }
  private func chooseFiles() {
    let panel = NSOpenPanel()
    panel.allowsMultipleSelection = true
    panel.canChooseFiles = true
    panel.canChooseDirectories = false
    if panel.runModal() == .OK {
      appendFiles(panel.urls.map(\.path))
    }
  }
  private func createFromFolder() {
    let panel = NSOpenPanel()
    panel.canChooseFiles = false
    panel.canChooseDirectories = true
    if panel.runModal() == .OK, let url = panel.url {
      editingSpace = Space(
        id: UUID().uuidString, name: url.lastPathComponent, goal: "", project: url.path,
        time: Date().timeIntervalSince1970 * 1000, files: [])
      editorOpen = true
    }
  }
}

func dateLabel(_ ms: Double) -> String {
  let date = Date(timeIntervalSince1970: ms / 1000)
  let formatter = DateFormatter()
  formatter.locale = Locale(identifier: "zh_CN")
  formatter.dateFormat = Calendar.current.isDateInToday(date) ? "'今天' HH:mm" : "M月d日 HH:mm"
  return formatter.string(from: date)
}

func status(_ value: String) -> String {
  switch value {
  case "queued": return "排队中"
  case "running": return "运行中"
  case "review": return "检查中"
  case "done": return "已完成"
  case "failed": return "执行失败"
  case "waiting_answer": return "等你回答"
  case "review_failed": return "核对失败"
  case "stopped": return "已停止"
  case "cancelled": return "已取消"
  case "taken_over": return "已转到新任务"
  case "closed": return "已标记完成"
  case "interrupted": return "已中断"
  case "approval": return "等你批准"
  default: return value
  }
}
func iconButton(_ symbol: String, _ hint: String, action: @escaping () -> Void) -> some View {
  Button(action: action) {
    Image(systemName: symbol).font(.system(size: 15)).foregroundStyle(.secondary).frame(
      width: 28, height: 28
    ).contentShape(Rectangle())
  }.buttonStyle(.plain).help(hint)
}

private struct BunnyAvatar: View {
  var body: some View {
    GeometryReader { geo in
      let w = geo.size.width
      ZStack {
        Capsule().fill(Color(red: 0.68, green: 0.79, blue: 0.92)).frame(
          width: w * 0.20, height: w * 0.55
        ).rotationEffect(.degrees(-20)).offset(x: -w * 0.22, y: -w * 0.30)
        Capsule().fill(Color(red: 0.68, green: 0.79, blue: 0.92)).frame(
          width: w * 0.20, height: w * 0.55
        ).rotationEffect(.degrees(20)).offset(x: w * 0.22, y: -w * 0.30)
        Capsule().fill(Color(red: 1, green: 0.68, blue: 0.75)).frame(
          width: w * 0.08, height: w * 0.35
        ).rotationEffect(.degrees(-20)).offset(x: -w * 0.22, y: -w * 0.31)
        Capsule().fill(Color(red: 1, green: 0.68, blue: 0.75)).frame(
          width: w * 0.08, height: w * 0.35
        ).rotationEffect(.degrees(20)).offset(x: w * 0.22, y: -w * 0.31)
        Ellipse().fill(Color(red: 0.16, green: 0.52, blue: 0.88)).frame(
          width: w * 0.76, height: w * 0.68
        ).offset(y: w * 0.08)
        Ellipse().fill(Color(red: 0.43, green: 0.75, blue: 1)).frame(
          width: w * 0.65, height: w * 0.48
        ).offset(y: w * 0.08)
        HStack(spacing: w * 0.17) {
          eye(w)
          eye(w)
        }.offset(y: w * 0.03)
        Capsule().fill(Color.white.opacity(0.85)).frame(width: w * 0.12, height: w * 0.035).offset(
          y: w * 0.22)
      }.frame(width: geo.size.width, height: geo.size.height)
    }
  }
  private func eye(_ w: CGFloat) -> some View {
    Circle().fill(Color(red: 0.07, green: 0.19, blue: 0.31)).frame(width: w * 0.105).overlay(
      alignment: .topLeading
    ) { Circle().fill(.white).frame(width: w * 0.035).offset(x: w * 0.02, y: w * 0.01) }
  }
}

struct SpaceEditor: View {
  @Environment(\.dismiss) private var dismiss
  @ObservedObject var store: Store
  var onSave: (String) -> Void
  @State private var id: String
  @State private var name: String
  @State private var goal: String
  @State private var projects: [String]
  @State private var time: Double
  @State private var files: [String]
  @State private var warning = ""
  private var isNew: Bool { !store.state.spaces.contains { $0.id == id } }
  init(space: Space?, store: Store, onSave: @escaping (String) -> Void) {
    self.store = store
    self.onSave = onSave
    _id = State(initialValue: space?.id ?? UUID().uuidString)
    _name = State(initialValue: space?.name ?? "")
    _goal = State(initialValue: space?.goal ?? "")
    _projects = State(
      initialValue: space?.projects ?? [space?.project ?? ""].filter { !$0.isEmpty })
    _time = State(initialValue: space?.time ?? Date().timeIntervalSince1970 * 1000)
    _files = State(initialValue: space?.files ?? [])
  }
  var body: some View {
    VStack(alignment: .leading, spacing: 11) {
      HStack {
        Text(isNew ? "新建事项" : "编辑事项").font(.title2.bold())
        Spacer()
        iconButton("xmark", "关闭") { dismiss() }
      }
      Text("名称（必填）").font(.headline)
      TextField("事项名称", text: $name).textFieldStyle(.roundedBorder)
      Text("目标（选填）").font(.headline)
      TextField("想达成的目标", text: $goal, axis: .vertical).lineLimit(3...5).textFieldStyle(
        .roundedBorder)
      Text("\(goal.utf16.count) / 8000").font(.caption).foregroundStyle(
        goal.utf16.count > 8000 ? .red : .secondary
      ).frame(maxWidth: .infinity, alignment: .trailing)
      HStack {
        Text("关联项目（选填）").font(.headline)
        Spacer()
        Button("添加文件夹") {
          let panel = NSOpenPanel()
          panel.canChooseDirectories = true
          panel.canChooseFiles = false
          panel.allowsMultipleSelection = true
          if panel.runModal() == .OK {
            for u in panel.urls where !projects.contains(u.path) { projects.append(u.path) }
          }
        }
      }
      if !projects.isEmpty {
        ScrollView {
          VStack(alignment: .leading, spacing: 5) {
            ForEach(projects, id: \.self) { path in
              HStack {
                Image(systemName: "folder")
                Text(path).truncationMode(.middle).lineLimit(1)
                Spacer()
                Text(projects.first == path ? "工作目录" : "参考").font(.caption).foregroundStyle(
                  .secondary)
                Button {
                  projects.removeAll { $0 == path }
                } label: {
                  Image(systemName: "xmark.circle")
                }.buttonStyle(.plain)
              }
            }
          }
        }.frame(height: min(64, CGFloat(projects.count * 25)))
      }
      Text("参考资料（选填）").font(.headline)
      if !files.isEmpty {
        ScrollView {
          VStack(alignment: .leading, spacing: 6) {
            ForEach(files, id: \.self) { path in
              HStack {
                Label(URL(fileURLWithPath: path).lastPathComponent, systemImage: "doc").lineLimit(1)
                  .help(path)
                Spacer()
                Button {
                  files.removeAll { $0 == path }
                } label: {
                  Image(systemName: "xmark.circle")
                }.buttonStyle(.plain)
              }
            }
          }
        }.frame(height: min(80, CGFloat(files.count * 25)))
      }
      Button {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = true
        if panel.runModal() == .OK {
          for path in panel.urls.map(\.path) where !files.contains(path) { files.append(path) }
        }
      } label: {
        Label("选择或拖入文件，保存后复制到事项", systemImage: "paperclip").frame(maxWidth: .infinity).padding(10)
          .background(pale, in: RoundedRectangle(cornerRadius: 9))
      }.buttonStyle(.plain).dropDestination(for: URL.self) { urls, _ in
        for url in urls where url.isFileURL && !url.hasDirectoryPath && !files.contains(url.path) {
          files.append(url.path)
        }
        return true
      }
      if !warning.isEmpty { Text(warning).font(.caption).foregroundStyle(.red) }
      HStack {
        Spacer()
        Button("取消") { dismiss() }.keyboardShortcut(.cancelAction)
        Button(isNew ? "新建事项" : "保存") {
          guard
            !store.state.spaces.contains(where: {
              $0.name == name.trimmingCharacters(in: .whitespacesAndNewlines) && $0.id != id
            })
          else {
            warning = "已经有同名事项。"
            return
          }
          let project = projects.first ?? ""
          var folder: ObjCBool = false
          guard
            project.isEmpty
              || (FileManager.default.fileExists(atPath: project, isDirectory: &folder)
                && folder.boolValue)
          else {
            warning = "请选择有效的项目目录。"
            return
          }
          store.upsert(
            Space(
              id: id, name: name.trimmingCharacters(in: .whitespacesAndNewlines), goal: goal,
              project: project, time: time, files: files, projects: projects)
          ) { error in
            if let error {
              warning = error
              return
            }
            onSave(id)
            dismiss()
          }
        }.keyboardShortcut(.defaultAction).disabled(
          name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || goal.utf16.count > 8000)
      }
    }.padding(24).frame(width: 470).background(.white)
  }
}

struct SettingsPanel: View {
  let dismiss: () -> Void
  @ObservedObject var store: Store
  @State private var settings: Preferences
  @State private var arguments: String
  @State private var warning = ""
  @State private var saving = false
  private var modified: Bool { settings != store.state.settings }
  private func hasChanges(_ id: Int) -> Bool {
    let old = store.state.settings
    let changed: Bool
    switch id {
    case 0:
      changed =
        settings.model != old.model || settings.coordinatorModel != old.coordinatorModel
        || settings.coordinatorEffort != old.coordinatorEffort
        || settings.taskEffort != old.taskEffort
        || settings.agent != old.agent || settings.arguments != old.arguments
        || settings.command != old.command
        || settings.directory != old.directory || settings.parallel != old.parallel
    case 1: changed = settings.permission != old.permission || settings.writable != old.writable
    case 4:
      changed =
        settings.showDock != old.showDock || settings.notifyWhenReady != old.notifyWhenReady
        || settings.showEvents != old.showEvents || settings.compactMessages != old.compactMessages
    case 5:
      changed =
        settings.enabledTools != old.enabledTools || settings.workerSearch != old.workerSearch
    default: changed = false
    }
    return changed
  }
  private func tabName(_ name: String, _ id: Int) -> String {
    name + (hasChanges(id) ? "·" : "")
  }
  private var unsavedLabel: String {
    let names = [(0, "执行"), (1, "权限"), (5, "工具"), (4, "显示")]
      .compactMap { id, name in hasChanges(id) ? name : nil }
    return (names.isEmpty ? "设置" : names.joined(separator: "、")) + "未保存"
  }
  @State private var tab = 0
  let routineID: String?
  private var coordinator: Binding<String> {
    Binding(
      get: { settings.coordinatorModel ?? settings.model }, set: { settings.coordinatorModel = $0 })
  }
  init(store: Store, routineID: String? = nil, initialTab: Int = 0, dismiss: @escaping () -> Void) {
    self.routineID = routineID
    _tab = State(initialValue: routineID == nil ? initialTab : 3)
    self.dismiss = dismiss
    self.store = store
    _settings = State(initialValue: store.state.settings)
    _arguments = State(initialValue: store.state.settings.arguments.joined(separator: "\n"))
  }
  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      Picker("设置", selection: $tab) {
        Text(tabName("执行", 0)).tag(0)
        Text(tabName("权限", 1)).tag(1)
        Text("记忆").tag(2)
        Text("定时").tag(3)
        Text(tabName("工具", 5)).tag(5)
        Text(tabName("显示", 4)).tag(4)
      }.pickerStyle(.segmented).labelsHidden()
      ScrollView {
        VStack(alignment: .leading, spacing: 13) {
          if tab == 1 {
            PermissionsPanel(settings: $settings)
          } else if tab == 2 {
            Text("记忆单独保存").font(.caption).foregroundStyle(.secondary)
            MemoryPanel(store: store)
          } else if tab == 3 {
            Text("定时任务单独保存").font(.caption).foregroundStyle(.secondary)
            RoutinesPanel(store: store, selectedID: routineID)
          } else if tab == 5 {
            AgentTools(store: store, settings: $settings, onPreset: { arguments = $0 })
          } else if tab == 4 {
            Text("工作台").font(.headline)
            Group {
              Toggle(
                "显示 Bunny 灵动岛",
                isOn: Binding(get: { settings.showDock ?? false }, set: { settings.showDock = $0 }))
              Toggle(
                "未读消息和审批在程序坞提示",
                isOn: Binding(
                  get: { settings.notifyWhenReady ?? false }, set: { settings.notifyWhenReady = $0 }
                ))
              Divider()
              Text("对话显示").font(.headline)
              Toggle(
                "在主对话中显示执行细节",
                isOn: Binding(
                  get: { settings.showEvents ?? false }, set: { settings.showEvents = $0 }))
              Toggle(
                "紧凑显示",
                isOn: Binding(
                  get: { settings.compactMessages ?? false }, set: { settings.compactMessages = $0 }
                ))
            }.toggleStyle(DeskSwitch())
          } else {
            VStack(spacing: 5) {
              BunnyAvatar().frame(width: 49, height: 55)
              Text("Bunny").font(.system(size: 16, weight: .medium))
            }.frame(maxWidth: .infinity).padding(.bottom, 12)

            Text("Bunny 助手模型 · 全局").font(.headline)
            HStack {
              SelectableModel(
                hint: "跟随 Codex 默认", value: coordinator, models: store.modelCheck?.models ?? [])
              effortPicker(
                Binding(
                  get: { settings.coordinatorEffort ?? "low" },
                  set: { settings.coordinatorEffort = $0 }))
            }
            ConnectionStatus(store: store, model: coordinator)
            Divider()
            Text("任务执行器 · 全局").font(.headline)
            HStack {
              Picker("执行方式", selection: $settings.agent) {
                Text("Codex").tag("codex")
                Text("自定义程序").tag("custom")
              }
              Spacer()
              if settings.agent == "custom" {
                Menu("选择 Agent…") {
                  Button("Gemini · agy") { preset("agy", "--sandbox\n--print\n{prompt}") }
                  Button("Claude Code") { preset("claude", "-p\n{prompt}") }
                  Button("Gemini CLI") { preset("gemini", "--sandbox\n-p\n{prompt}") }
                  Button("OpenCode") { preset("opencode", "run\n{prompt}") }
                  Divider()
                  Button("本地回显测试") { preset("cat", "") }
                }.fixedSize()
              }
            }
            if settings.agent == "codex" {
              Text("任务模型").font(.callout)
              HStack {
                SelectableModel(
                  hint: "跟随 Codex 默认", value: $settings.model,
                  models: store.modelCheck?.models ?? [])
                effortPicker(
                  Binding(get: { settings.taskEffort ?? "" }, set: { settings.taskEffort = $0 }))
              }
            }
            if settings.agent == "custom" {
              VStack(alignment: .leading, spacing: 4) {
                Text("可执行文件")
                TextField("输入绝对路径", text: $settings.command).textFieldStyle(.roundedBorder)
              }
              VStack(alignment: .leading, spacing: 4) {
                Text("参数（每行一个）")
                TextEditor(text: $arguments).font(.system(.body, design: .monospaced)).frame(
                  height: 70
                ).overlay(RoundedRectangle(cornerRadius: 4).stroke(Color.black.opacity(0.1)))
                Text("可用 {prompt} 和 {cwd}。省略 {prompt} 时使用标准输入，读取标准输出作为结果。").font(.caption)
                  .foregroundStyle(.secondary)
              }
            }
            VStack(alignment: .leading, spacing: 4) {
              Text("默认项目目录")
              HStack {
                TextField("选择文件夹", text: $settings.directory).textFieldStyle(.roundedBorder)
                Button("选择…") {
                  let panel = NSOpenPanel()
                  panel.canChooseDirectories = true
                  panel.canChooseFiles = false
                  if panel.runModal() == .OK {
                    settings.directory = panel.url?.path ?? settings.directory
                  }
                }
              }
            }
            Stepper("并行任务：\(settings.parallel)", value: $settings.parallel, in: 1...8)
            Divider()
            Button {
              tab = 1
            } label: {
              HStack {
                Label((settings.confirmationScope ?? "当前对话") + "权限", systemImage: "shield")
                Spacer()
                Text(settings.permissionLabel).foregroundStyle(
                  .secondary)
                Image(systemName: "chevron.right").font(.caption)
              }.contentShape(Rectangle())
            }.buttonStyle(.plain)
          }
          if !warning.isEmpty { Text(warning).foregroundStyle(.red) }
        }.font(.system(size: 13)).padding(.horizontal, 4)
      }
      HStack {
        Spacer()
        if modified {
          Text(unsavedLabel).font(.caption.weight(.medium)).foregroundStyle(blue)
            .fixedSize(horizontal: false, vertical: true)
        }
        Button("取消") { dismiss() }.keyboardShortcut(.cancelAction)
        Group {
          Button(saving ? "保存中…" : "保存") {
            guard
              settings.agent != "custom"
                || (settings.command.hasPrefix("/")
                  && FileManager.default.isExecutableFile(atPath: settings.command))
            else {
              warning = "请选择可执行程序的完整路径。"
              return
            }
            var dir: ObjCBool = false
            guard
              settings.directory.isEmpty
                || (FileManager.default.fileExists(atPath: settings.directory, isDirectory: &dir)
                  && dir.boolValue)
            else {
              warning = "请选择有效的项目目录。"
              return
            }
            settings.coordinatorModel = coordinator.wrappedValue.trimmingCharacters(
              in: .whitespacesAndNewlines)
            settings.model = settings.model.trimmingCharacters(in: .whitespacesAndNewlines)
            settings.arguments = arguments.components(separatedBy: .newlines).filter { !$0.isEmpty }
            guard !saving else { return }
            saving = true
            store.save(settings) { error in
              saving = false
              if let error {
                warning = error
                return
              }
              dismiss()
            }
          }.buttonStyle(DeskPrimary()).keyboardShortcut(.defaultAction).disabled(!modified)
        }
      }.disabled(saving)
    }.padding(18).frame(maxWidth: 530, maxHeight: .infinity).background(Color.white)
      .onChange(of: arguments) { _, value in
        settings.arguments = value.components(separatedBy: .newlines).filter { !$0.isEmpty }
      }
  }
  private func preset(_ name: String, _ args: String) {
    let home = NSHomeDirectory()
    let folders =
      [
        home + "/.local/bin", home + "/.opencode/bin", "/opt/homebrew/bin", "/usr/local/bin",
        "/usr/bin", "/bin",
      ] + (ProcessInfo.processInfo.environment["PATH"] ?? "").components(separatedBy: ":")
    settings.agent = "custom"
    settings.command =
      folders.map { $0 + "/" + name }.first { FileManager.default.isExecutableFile(atPath: $0) }
      ?? ""
    arguments = args
    warning = settings.command.isEmpty ? "未找到 " + name + "，请填写已安装程序的路径。" : ""
  }
  private func effortPicker(_ value: Binding<String>) -> some View {
    Picker("推理", selection: value) {
      Text("默认").tag("")
      Text("低").tag("low")
      Text("中").tag("medium")
      Text("高").tag("high")
      Text("最高").tag("xhigh")
    }.frame(width: 135)
  }
}

struct Elapsed: View {
  var start: Double
  var end: Double?
  var body: some View {
    TimelineView(.periodic(from: .now, by: end == nil ? 1 : 3600)) { time in
      let seconds = max(0, Int(((end ?? time.date.timeIntervalSince1970 * 1000) - start) / 1000))
      Text(seconds >= 60 ? "\(seconds/60)分\(seconds%60)秒" : "\(seconds)秒").monospacedDigit().font(
        .caption
      ).foregroundStyle(.secondary)
    }
  }
}

private struct StreamingReply: View {
  @ObservedObject var stream: ReplyStream
  let follow: () -> Void
  var body: some View {
    if !stream.text.isEmpty {
      MessageBody(text: shortExcerpt(stream.text)).equatable().font(.system(size: 14)).lineSpacing(
        5
      ).padding(12)
        .frame(maxWidth: 560, alignment: .leading)
        .onChange(of: stream.text, initial: true) { _, _ in follow() }
        .background(pale, in: RoundedRectangle(cornerRadius: 19))
    }
  }
}
