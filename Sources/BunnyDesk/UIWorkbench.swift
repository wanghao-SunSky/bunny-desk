import AppKit
import QuickLook
import SwiftUI

private let ink = Color(red: 0.16, green: 0.17, blue: 0.18)
private let pale = Color(red: 0.956, green: 0.956, blue: 0.956)
private let blue = Color(red: 0.23, green: 0.65, blue: 0.98)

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

  private var selected: Space? { store.state.spaces.first { $0.id == selectedSpace } }
  private var liveTasks: [Job] {
    store.state.tasks.filter { ["approval", "running", "queued", "review"].contains($0.state) }
  }

  var body: some View {
    HStack(spacing: 0) {
      if historyOpen {
        historyPanel.frame(width: 210)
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
    .onChange(of: selectedSpace) { _, _ in
      filterSpace = false
      showFinished = false
      detailTab = 0
    }
    .onExitCommand {
      if filterSpace {
        filterSpace = false
      } else if searching {
        searching = false
        search = ""
      } else if spaceSearching {
        spaceSearching = false
        spaceQuery = ""
      }
    }
    .quickLookPreview($preview)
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
        case "space": selectedSpace = id
        case "chat": store.action("switchChat", id: id)
        case "newChat": newChat()
        case "newSpace":
          editingSpace = nil
          editorOpen = true
        case "settings": settingsOpen = true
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
        document = nil
        settingsOpen = false
        sidebar = true
      }
    }
  }

  private func newChat() {
    guard !store.state.thinking else {
      store.error = "请先停止当前的安排，或等它结束。"
      return
    }
    selectedSpace = nil
    search = ""
    searching = false
    filterSpace = false
    store.action("newChat", id: "")
    buffer.focus += 1
  }

  private var historyPanel: some View {
    VStack(alignment: .leading, spacing: 10) {
      HStack {
        Text("历史对话").font(.headline)
        Spacer()
        iconButton("sidebar.left", "收起历史对话") { historyOpen = false }
      }.padding(.top, 10)
      Button {
        newChat()
      } label: {
        Label("新对话", systemImage: "square.and.pencil")
      }.buttonStyle(.plain)
      Divider()
      ScrollView {
        LazyVStack(alignment: .leading, spacing: 6) {
          if (store.state.history ?? []).isEmpty { Text("还没有历史对话").foregroundStyle(.secondary) }
          ForEach(store.state.history ?? []) { chat in
            Button {
              store.action("switchChat", id: chat.id)
              selectedSpace = nil
              search = ""
              searching = false
              filterSpace = false
            } label: {
              VStack(alignment: .leading, spacing: 4) {
                Text(verbatim: chat.title).lineLimit(2)
                Text(dateLabel(chat.time)).font(.caption2).foregroundStyle(.secondary)
              }.padding(9).frame(maxWidth: .infinity, alignment: .leading)
                .background(
                  chat.id == store.state.conversation ? Color.white : Color.clear,
                  in: RoundedRectangle(cornerRadius: 9)
                )
                .contentShape(Rectangle())
            }.buttonStyle(.plain)
          }
        }
      }
    }.padding(.horizontal, 14).background(Color(white: 0.97))
  }

  private var starterCards: some View {
    let samples = [
      ("梳理近期工作", "text.badge.checkmark", "帮我梳理最近一周的工作，列出没做完的事、卡点和下一步。"),
      ("新闻简报", "newspaper", "给我一份今日新闻简报，关注 AI 与科技、商业与财经。每条说明发生了什么、为什么值得关注，并附上来源。"),
      ("做游戏", "gamecontroller", "做一个能在浏览器里玩的赛车小游戏。用键盘操作，显示目标和得分，结束后能重新开始。交付一个可直接打开的 HTML 文件。"),
    ]
    return HStack(spacing: 9) {
      ForEach(samples, id: \.0) { sample in
        Button {
          buffer.fill(sample.2)
        } label: {
          Label(sample.0, systemImage: sample.1).font(.system(size: 13, weight: .medium))
            .padding(.horizontal, 13).padding(.vertical, 10)
            .background(.white, in: Capsule()).overlay(Capsule().stroke(.black.opacity(0.09)))
        }.buttonStyle(.plain).help(sample.2)
      }
    }.padding(.vertical, 10)
  }

  private func openFile(_ url: URL) {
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

  private func excerpt(_ text: String) -> String {
    guard text.utf8.count > 2400 else { return text }
    let first = text.prefix(780)
    guard first.count == 780 else { return text }
    let end = first.range(of: "\n\n", options: .backwards)?.lowerBound ?? first.endIndex
    return String(first[..<end]) + "\n\n…"
  }
  private func messageView(_ message: Chat) -> some View {
    let task = store.state.tasks.first { $0.id == message.task }
    let user = message.role == "user"
    let files =
      message.files
      ?? (task?.state == "done" && task?.result.hasPrefix(String(message.text.prefix(120))) == true
        ? task?.files : nil) ?? []
    return VStack(alignment: user ? .trailing : .leading, spacing: 6) {
      bubble(files.isEmpty || user ? message.text : excerpt(message.text), user: user).contextMenu {
        Button("复制") { copyText(message.text) }
        Button("引用到对话框") {
          buffer.fill(
            "> " + message.text.replacingOccurrences(of: "\n", with: "\n> ") + "\n\n" + buffer.text)
        }
        if user {
          Button("重新编辑") {
            buffer.fill(message.text)
            attachments = message.files ?? []
          }
        }
      }
      if user && message.id == store.state.messages.last(where: { $0.role == "user" })?.id {
        Text("已送达").font(.caption2).foregroundStyle(.secondary)
      }
      ForEach(files, id: \.self) { path in
        let url = URL(fileURLWithPath: path)
        Button {
          openFile(url)
        } label: {
          HStack(spacing: 9) {
            Image(systemName: "doc.text").foregroundStyle(blue)
            Text(
              url.lastPathComponent == "result.md"
                ? (task?.result.utf8.count ?? 0 > 2400 ? "查看完整报告  ·  " : "") + (task?.title ?? "结果")
                  + ".md" : url.lastPathComponent
            ).lineLimit(1)
            Image(systemName: "arrow.up.right").font(.caption).foregroundStyle(.secondary)
          }.font(.system(size: 13)).padding(.horizontal, 12).padding(.vertical, 9)
            .overlay(RoundedRectangle(cornerRadius: 11).stroke(.black.opacity(0.08)))
        }.buttonStyle(.plain)
      }
      if let task, files.isEmpty && !user && task.state != "done" {
        HStack {
          Button {
            sidebar = true
            document = nil
            settingsOpen = false
            selectedSpace = task.space
          } label: {
            HStack {
              Text(task.title).lineLimit(1)
              Image(systemName: "chevron.right").font(.caption2)
            }
          }.buttonStyle(.plain)
          Text(status(task.state)).foregroundStyle(.secondary)
          if task.state == "approval" {
            Button("查看并批准") { statusOpen = true }
          } else if ["failed", "interrupted", "stopped"].contains(task.state) {
            Button("重试") { store.action("retry", id: task.id) }
          } else {
            Button("停止") { store.action("stop", id: task.id) }
          }
        }.font(.caption).controlSize(.small).padding(.horizontal, 9)
      }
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
          Text("仅看「" + selected.name + "」相关消息")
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
          LazyVStack(alignment: .leading, spacing: 8) {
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
            ForEach(Array(messages.enumerated()), id: \.element.id) { index, message in
              if index == 0 || message.time - messages[max(0, index - 1)].time > 300_000 {
                Text(dateLabel(message.time)).font(.system(size: 11)).foregroundStyle(.tertiary)
                  .frame(maxWidth: .infinity).padding(.vertical, 8)
              }
              messageView(message).id(message.id)
                .background(
                  store.state.focusMessage == message.id ? Color.yellow.opacity(0.11) : Color.clear,
                  in: RoundedRectangle(cornerRadius: 14))
            }
            if let item = store.state.planning {
              StreamingReply(stream: store.stream) { proxy.scrollTo("bottom", anchor: .bottom) }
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
          }.frame(maxWidth: 768, alignment: .leading).padding(.horizontal, 28).padding(.bottom, 12)
            .frame(maxWidth: .infinity)
        }
        .onChange(of: store.state.focusMessage) { _, id in
          if let id { DispatchQueue.main.async { proxy.scrollTo(id, anchor: .center) } }
        }
        .onChange(of: store.state.messages.last?.id, initial: true) { _, _ in
          if store.state.focusMessage == nil && search.isEmpty && !filterSpace
            && !store.state.messages.isEmpty
          {
            DispatchQueue.main.async { proxy.scrollTo("bottom", anchor: .bottom) }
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
        .padding(.horizontal, 12).padding(.vertical, 9)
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
                    document = nil
                    settingsOpen = false
                    selectedSpace = item.space
                    sidebar = true
                    detailTab = 0
                    statusOpen = false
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
                    Button("批准") { store.action("approve", id: item.id) }
                    Button("拒绝") { store.action("reject", id: item.id) }
                  } else {
                    Button("停止") { store.action("stop", id: item.id) }
                  }
                }
                if item.state == "approval", !item.progress.isEmpty {
                  Text(item.progress).lineLimit(6).font(.caption).foregroundStyle(.secondary)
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
      if !attachments.isEmpty || selected != nil {
        ScrollView(.horizontal, showsIndicators: false) {
          HStack {
            if let selected {
              Label(selected.name, systemImage: "folder").lineLimit(1)
              Button {
                selectedSpace = nil
              } label: {
                Image(systemName: "xmark")
              }.buttonStyle(.plain)
            }
            ForEach(attachments, id: \.self) { path in
              HStack(spacing: 3) {
                Text(URL(fileURLWithPath: path).lastPathComponent).lineLimit(1)
                Button {
                  attachments.removeAll { $0 == path }
                } label: {
                  Image(systemName: "xmark")
                }.buttonStyle(.plain)
              }
            }
          }.font(.caption).foregroundStyle(.secondary).padding(.horizontal, 8)
        }.fixedSize(horizontal: false, vertical: true)
      }
      EntryBar(
        buffer: buffer,
        history: store.state.messages.reversed().filter { $0.role == "user" }.prefix(60).map(
          \.text), permissions: { permissionMenu.toggle() }, chooseFiles: chooseFiles,
        chooseProject: createFromFolder, send: submit
      )
      .popover(isPresented: $permissionMenu) {
        VStack(alignment: .leading, spacing: 9) {
          Text("执行权限").font(.headline)
          if store.state.settings.agent == "custom" {
            Text("外部程序每次执行前需确认。")
          } else {
            ForEach([false, true], id: \.self) { writable in
              Button {
                var pref = store.state.settings
                pref.writable = writable
                store.save(pref)
                permissionMenu = false
              } label: {
                Label(
                  writable ? "每次申请项目写入" : "默认只读，按需申请写入",
                  systemImage: writable == store.state.settings.writable
                    ? "checkmark.circle.fill" : "circle")
              }.buttonStyle(.plain)
            }
          }
          Divider()
          Button("模型与执行器设置…") {
            permissionMenu = false
            sidebar = true
            settingsOpen = true
            document = nil
          }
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
          }.buttonStyle(.plain)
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
      if let doc = document {
        DocumentPreview(file: doc, close: { document = nil }).id(doc.url)
      } else if settingsOpen {
        SettingsPanel(store: store) { settingsOpen = false }
      } else if let selected {
        detail(selected)
      } else {
        spaceList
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
              }.buttonStyle(.bordered).padding(.top, 4)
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
              Text("暂无动态").font(.system(size: 12)).foregroundStyle(.secondary).padding(.leading, 7)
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
    return Button {
      selectedSpace = space.id
      detailTab = 0
    } label: {
      VStack(alignment: .leading, spacing: 9) {
        HStack {
          Text(space.name).fontWeight(.medium).lineLimit(1)
          if let mark = space.status, !mark.isEmpty {
            Text(mark).font(.caption).foregroundStyle(blue)
          }
          Text("· \(tasks.count)").foregroundStyle(.secondary)
          Image(systemName: "chevron.right").font(.caption2).foregroundStyle(.tertiary)
          Spacer()
          if let task = tasks.first(where: {
            ["approval", "running", "review", "queued"].contains($0.state)
          }) ?? tasks.first {
            Text(status(task.state)).font(.caption).foregroundStyle(
              task.state == "approval" ? blue : .secondary)
          }
        }
        if !space.goal.isEmpty {
          Text(space.goal).font(.system(size: 12)).foregroundStyle(.secondary).lineLimit(2).frame(
            maxWidth: .infinity, alignment: .leading)
        }
        if let progress = tasks.first(where: { !$0.progress.isEmpty })?.progress {
          Text(progress).font(.system(size: 12)).foregroundStyle(.secondary).lineLimit(2)
        }
        if let task = tasks.first(where: {
          ["approval", "queued", "running", "review"].contains($0.state)
        }) {
          HStack(alignment: .top, spacing: 10) {
            Image(systemName: task.state == "approval" ? "shield" : "circle.dotted")
              .foregroundStyle(.secondary)
            VStack(alignment: .leading, spacing: 4) {
              Text(task.title).lineLimit(2)
              Text(status(task.state)).font(.caption).foregroundStyle(
                task.state == "approval" ? .orange : .secondary)
            }
            Spacer()
          }.padding(11).frame(maxWidth: .infinity, alignment: .leading).background(
            .white, in: RoundedRectangle(cornerRadius: 10))
        }
      }.font(.system(size: 13)).padding(13).background(pale, in: RoundedRectangle(cornerRadius: 15))
    }.buttonStyle(.plain).contextMenu { spaceActions(space) }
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
    let files = Array(Set(space.files + tasks.flatMap(\.files))).sorted()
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
        if !space.goal.isEmpty { sectionText("目标", space.goal) }
        if let last = tasks.first, !last.progress.isEmpty { sectionText("最新进展", last.progress) }
        Button {
          selectedSpace = space.id
          buffer.focus += 1
        } label: {
          Label("接着说", systemImage: "arrow.up.left").font(.system(size: 12))
        }.buttonStyle(.bordered)
        HStack(spacing: 22) {
          tabButton("任务  \(tasks.count)", index: 0)
          tabButton("资料  \(files.count)", index: 1)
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
          ForEach(tasks.filter { ["approval", "queued", "running", "review"].contains($0.state) }) {
            task in taskRow(task)
          }
          let finished = tasks.filter {
            !["approval", "queued", "running", "review"].contains($0.state)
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
          if files.isEmpty {
            Text("还没有资料。发送消息时可以添加文件。").font(.system(size: 12)).foregroundStyle(.secondary)
          }
          ForEach(files, id: \.self) { path in
            Button {
              let url = URL(fileURLWithPath: path)
              if FileManager.default.fileExists(atPath: path) {
                openFile(url)
              } else {
                store.error = "文件已移动或删除。"
              }
            } label: {
              HStack(spacing: 12) {
                Image(systemName: "doc.text").font(.system(size: 16)).foregroundStyle(.white).frame(
                  width: 34, height: 34
                ).background(Color.gray, in: RoundedRectangle(cornerRadius: 7))
                VStack(alignment: .leading, spacing: 3) {
                  Text(
                    URL(fileURLWithPath: path).lastPathComponent == "result.md"
                      ? (tasks.first(where: { $0.files.contains(path) })?.title ?? "结果") + ".md"
                      : URL(fileURLWithPath: path).lastPathComponent
                  ).lineLimit(1)
                  Text(path).font(.caption2).foregroundStyle(.secondary).lineLimit(1)
                }
                Spacer()
                Image(systemName: "arrow.up.right").foregroundStyle(.secondary)
              }.font(.system(size: 12)).padding(.vertical, 5)
            }.buttonStyle(.plain).contextMenu {
              Button("在访达中显示") {
                NSWorkspace.shared.activateFileViewerSelecting([URL(fileURLWithPath: path)])
              }
              Button("复制路径") {
                NSPasteboard.general.clearContents()
                NSPasteboard.general.setString(path, forType: .string)
              }
            }
            Divider()
          }
        }
      }.padding(.horizontal, 20).padding(.top, 19).padding(.bottom, 25).frame(
        maxWidth: .infinity, alignment: .leading)
    }
  }

  private func taskRow(_ task: Job) -> some View {
    VStack(alignment: .leading, spacing: 8) {
      HStack(alignment: .top) {
        Image(systemName: task.state == "approval" ? "shield" : "circle.dotted").foregroundStyle(
          .secondary)
        VStack(alignment: .leading, spacing: 4) {
          Text(task.title).fontWeight(.medium)
          Text(status(task.state)).font(.caption).foregroundStyle(
            task.state == "approval" ? .orange : .secondary)
        }
        Spacer()
      }
      HStack {
        Text(task.agent)
        if let start = task.startedAt { Elapsed(start: start, end: task.finishedAt) }
        Spacer()
        Button("引用到对话框") { buffer.fill("关于「" + task.title + "」，" + buffer.text) }.buttonStyle(
          .plain)
      }.foregroundStyle(.secondary)
      if !task.progress.isEmpty {
        Text(task.progress).foregroundStyle(.secondary).textSelection(.enabled)
      }
      if !task.result.isEmpty {
        MessageBody(text: excerpt(task.result)).equatable().textSelection(.enabled)
        if let path = task.files.first {
          Button("查看完整结果") { openFile(URL(fileURLWithPath: path)) }.buttonStyle(.link)
        }
      }

      HStack {
        if task.state == "approval" {
          Button("批准") { store.action("approve", id: task.id) }
          Button("拒绝") { store.action("reject", id: task.id) }
        }
        if ["running", "queued", "review"].contains(task.state) {
          Button("停止") { store.action("stop", id: task.id) }
        }
        if ["failed", "stopped", "interrupted"].contains(task.state) {
          Button("重试") { store.action("retry", id: task.id) }
        }
      }.buttonStyle(.bordered).controlSize(.small)
    }.font(.system(size: 12)).padding(12).frame(maxWidth: .infinity, alignment: .leading)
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
    store.send(text, space: selectedSpace, files: attachments)
    buffer.fill("")
    attachments = []
  }
  private func chooseFiles() {
    let panel = NSOpenPanel()
    panel.allowsMultipleSelection = true
    panel.canChooseFiles = true
    panel.canChooseDirectories = false
    if panel.runModal() == .OK {
      attachments += panel.urls.map(\.path).filter { !attachments.contains($0) }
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

private func dateLabel(_ ms: Double) -> String {
  let date = Date(timeIntervalSince1970: ms / 1000)
  let formatter = DateFormatter()
  formatter.locale = Locale(identifier: "zh_CN")
  formatter.dateFormat = Calendar.current.isDateInToday(date) ? "'今天' HH:mm" : "M月d日 HH:mm"
  return formatter.string(from: date)
}

private func status(_ value: String) -> String {
  switch value {
  case "queued": return "排队中"
  case "running": return "运行中"
  case "review": return "检查中"
  case "done": return "已完成"
  case "failed": return "失败"
  case "stopped": return "已停止"
  case "interrupted": return "已中断"
  case "approval": return "等你批准"
  default: return value
  }
}
private func iconButton(_ symbol: String, _ hint: String, action: @escaping () -> Void) -> some View
{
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
              project: project, time: time, files: files, projects: projects))
          onSave(id)
          dismiss()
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
  init(store: Store, dismiss: @escaping () -> Void) {
    self.dismiss = dismiss
    self.store = store
    _settings = State(initialValue: store.state.settings)
    _arguments = State(initialValue: store.state.settings.arguments.joined(separator: "\n"))
  }
  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      ScrollView {
        VStack(alignment: .leading, spacing: 13) {
          VStack(spacing: 5) {
            BunnyAvatar().frame(width: 49, height: 55)
            Text("Bunny").font(.system(size: 16, weight: .medium))
          }.frame(maxWidth: .infinity).padding(.bottom, 12)

          Text("Bunny 助手模型").font(.headline).padding(.top, 10)
          HStack {
            TextField(
              "助手模型 · 跟随默认",
              text: Binding(
                get: { settings.coordinatorModel ?? "" }, set: { settings.coordinatorModel = $0 })
            ).textFieldStyle(.roundedBorder)
            effortPicker(
              Binding(
                get: { settings.coordinatorEffort ?? "low" },
                set: { settings.coordinatorEffort = $0 }))
          }
          Text("用于对话、安排任务和跟踪进度。").font(.caption).foregroundStyle(.secondary)
          Divider()
          Text("执行任务").font(.headline)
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
            HStack {
              TextField("任务模型 · 跟随 Codex 默认", text: $settings.model).textFieldStyle(.roundedBorder)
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
          } else {
            Toggle("每次申请项目写入", isOn: $settings.writable)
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
          Text("记忆").font(.headline)
          Text("在对话里输入「记住：周报分三段」保存偏好。「查看记忆」可列出编号，用「忘记 m-01」移除。事项和主对话分别保存。").font(.caption)
            .foregroundStyle(.secondary).lineSpacing(3)
          if !warning.isEmpty { Text(warning).foregroundStyle(.red) }
        }.font(.system(size: 13)).padding(.trailing, 4)
      }
      HStack {
        Spacer()
        Button("取消") { dismiss() }.keyboardShortcut(.cancelAction)
        Button("保存") {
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
          settings.arguments = arguments.components(separatedBy: .newlines).filter { !$0.isEmpty }
          store.save(settings)
          dismiss()
        }.keyboardShortcut(.defaultAction)
      }
    }.padding(18).frame(maxWidth: 530, maxHeight: .infinity).background(Color.white)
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

private struct Elapsed: View {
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
      MessageBody(text: stream.text).equatable().font(.system(size: 14)).lineSpacing(5).padding(12)
        .frame(maxWidth: 560, alignment: .leading)
        .onChange(of: stream.text, initial: true) { _, _ in follow() }
        .background(pale, in: RoundedRectangle(cornerRadius: 19))
    }
  }
}
