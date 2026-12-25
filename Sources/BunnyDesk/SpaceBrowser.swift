import SwiftUI

struct SpaceBrowser: View {
  @ObservedObject var store: Store
  let followUps: FollowUpDrafts
  @Binding var selectedSpace: String?
  @Binding var selectedTask: String?
  @Binding var filterSpace: Bool
  @Binding var spaceSearching: Bool
  @Binding var spaceQuery: String
  let edit: (Space?) -> Void
  let compose: (String?) -> Void
  let openFile: (URL) -> Void
  let showTask: (String) -> Void
  let locate: (String) -> Void

  private enum Tab: Hashable {
    case tasks, materials, activity
  }

  @State private var detailTab: Tab = .tasks
  @State private var expandedHistory = Set<String>()
  @State private var expandedSpaces = Set<String>()
  @State private var expandedAll = Set<String>()

  private var selected: Space? { store.state.spaces.first { $0.id == selectedSpace } }

  private enum Screen: Hashable {
    case home
    case space(String, Tab)
    case job(String)
  }

  private enum PageInput: Equatable {
    case home(
      spaces: [Space], jobs: [Job], question: String?, approval: String?,
      searching: Bool, query: String, expanded: Set<String>, all: Set<String>)
    case space(Space, [Job], filtered: Bool, finished: Bool)
    case job(Space, [Job])
  }

  var body: some View {
    let space = selected
    let tasks = space.map { item in store.state.tasks.filter { $0.space == item.id } } ?? []
    let job = selectedTask.flatMap { id in tasks.first { $0.id == id } }
    let screen =
      job.map { Screen.job($0.id) } ?? space.map { Screen.space($0.id, detailTab) } ?? .home
    let input: PageInput =
      if let space {
        if job != nil {
          .job(space, tasks)
        } else {
          .space(
            space, tasks, filtered: filterSpace,
            finished: detailTab == .tasks && expandedHistory.contains(space.id))
        }
      } else {
        .home(
          spaces: store.state.spaces, jobs: store.state.tasks,
          question: store.state.question?.space, approval: store.state.routineApproval?.space,
          searching: spaceSearching, query: spaceQuery, expanded: expandedSpaces, all: expandedAll)
      }

    PanelHost(key: screen, input: input) {
      if let job, let space {
        TaskDetail(
          store: store, task: job, space: space, back: { selectedTask = nil }, openFile: openFile,
          locate: locate,
          navigate: { id in
            if selectedTask == job.id { showTask(id) }
          }, followUp: followUps.entry(conversation: store.state.conversation, task: job.id)
        )
      } else if let space {
        detail(space, tasks: tasks.sorted { $0.time > $1.time }, tab: detailTab)
      } else {
        spaceList
      }
    }
    .onChange(of: selectedSpace) { _, _ in
      if filterSpace { filterSpace = false }
      if detailTab != .tasks { detailTab = .tasks }
    }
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
          edit(nil)
        }
      }.padding(.horizontal, 20).padding(.top, 14).padding(.bottom, 20)
      if spaceSearching {
        TextField("搜索事项", text: $spaceQuery).textFieldStyle(.roundedBorder).padding(.horizontal, 20)
          .padding(.bottom, 12)
      }
      ScrollView {
        LazyVStack(alignment: .leading, spacing: 10) {
          let spaces = store.state.spaces.filter {
            spaceQuery.isEmpty || $0.name.localizedCaseInsensitiveContains(spaceQuery)
              || $0.goal.localizedCaseInsensitiveContains(spaceQuery)
          }
          let grouped = Dictionary(grouping: store.state.tasks, by: \.space)
          if spaces.isEmpty {
            VStack(alignment: .leading, spacing: 9) {
              Text(spaceQuery.isEmpty ? "交代给我的事会出现在这里" : "没有匹配的事项").font(
                .system(size: 14, weight: .medium))
              Text(spaceQuery.isEmpty ? "相关任务按事项显示" : "换个关键词试试").font(.system(size: 12))
                .foregroundStyle(.secondary).lineSpacing(4)
              Button("添加新事项") {
                edit(nil)
              }.buttonStyle(DeskPrimary()).padding(.top, 4)
            }.padding(17).frame(maxWidth: .infinity, alignment: .leading).background(
              pale, in: RoundedRectangle(cornerRadius: 15))
          } else {
            let pinned = spaces.filter { $0.pinned == true }
            if !pinned.isEmpty {
              Text("置顶").font(.caption).foregroundStyle(.secondary)
              ForEach(pinned) { space in spaceCard(space, jobs: grouped[space.id] ?? []) }
            }
            let busy = Set(
              store.state.tasks.filter { $0.inProgress || $0.state == "approval" }.map(\.space))
            let active = spaces.filter { $0.pinned != true && busy.contains($0.id) }
            let quiet = spaces.filter { $0.pinned != true && !busy.contains($0.id) }
            if !active.isEmpty {
              Text("进行中").font(.system(size: 12)).foregroundStyle(.secondary).padding(.leading, 7)
                .padding(.bottom, 2)
              ForEach(active) { space in spaceCard(space, jobs: grouped[space.id] ?? []) }
            }
            if !quiet.isEmpty {
              Text(active.isEmpty && pinned.isEmpty ? "全部事项" : "其他事项").font(.system(size: 12))
                .foregroundStyle(.secondary).padding(.leading, 7)
                .padding(.top, 12)
              ForEach(quiet) { space in spaceCard(space, jobs: grouped[space.id] ?? []) }
            }
          }
        }.padding(.horizontal, 16).padding(.bottom, 16)
      }
    }
  }

  private func spaceCard(_ space: Space, jobs: [Job]) -> some View {
    let tasks = jobs.sorted { $0.time > $1.time }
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
        detailTab = .tasks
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
      edit(space)
    }
    Menu("状态") {
      ForEach(["待办", "进行中", "已完成", ""], id: \.self) { mark in
        Button(mark.isEmpty ? "清除状态" : mark) {
          store.setSpace("spaceStatus", id: space.id, value: mark)
        }
      }
    }
  }

  private func detail(_ space: Space, tasks: [Job], tab: Tab) -> some View {
    let catalog = SpaceMaterials(space: space, tasks: tasks)
    let fileCount = catalog.files.count
    return VStack(alignment: .leading, spacing: 0) {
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
          edit(space)
        } label: {
          Image(systemName: "pencil")
        }.buttonStyle(.plain).help("编辑事项")
      }.padding(.horizontal, 20).padding(.top, 19).padding(.bottom, 9)
      ScrollView {
        LazyVStack(alignment: .leading, spacing: 17, pinnedViews: [.sectionHeaders]) {
          Text(space.name).font(.system(size: 16, weight: .semibold)).textSelection(.enabled)
            .padding(.top, 8)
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
              compose(suggestion)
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
              Label("最新交付  " + (path as NSString).lastPathComponent, systemImage: "doc").lineLimit(
                1)
            }
            .buttonStyle(.plain).font(.caption).foregroundStyle(blue)
          }
          Button {
            compose(nil)
          } label: {
            Label("接着说", systemImage: "arrow.up.left").font(.system(size: 12))
          }.buttonStyle(DeskPrimary())
          Section {
            tabContent(tab, space: space, tasks: tasks, catalog: catalog)
          } header: {
            HStack(spacing: 22) {
              tabButton("任务  \(tasks.count)", index: .tasks, selected: tab)
              tabButton("资料  \(fileCount)", index: .materials, selected: tab)
              tabButton("动态", index: .activity, selected: tab)
              Spacer()
            }.padding(.top, 8).overlay(alignment: .bottom) {
              Rectangle().fill(Color.black.opacity(0.08)).frame(height: 1)
            }.padding(.bottom, 8).background(Color.white)
          }
        }.padding(.horizontal, 20).padding(.bottom, 25)
          .frame(maxWidth: .infinity, alignment: .leading)
      }
    }
  }

  @ViewBuilder private func tabContent(
    _ tab: Tab, space: Space, tasks: [Job], catalog: SpaceMaterials
  ) -> some View {
    if tab == .tasks {
      if tasks.isEmpty {
        Text("还没有任务，在左侧说说你想做什么。").font(.system(size: 12)).foregroundStyle(.secondary).padding(
          .top, 4)
      }
      let attention = tasks.filter(\.needsAttention)
      let ongoing = tasks.filter(\.inProgress)
      let finished = tasks.filter(\.isFinished)
      if !attention.isEmpty {
        Text("等你 · \(attention.count)").fontWeight(.medium)
        LazyVStack(alignment: .leading, spacing: 17) {
          ForEach(attention) { task in taskRow(task) }
        }
      }
      if !ongoing.isEmpty {
        Text("Bunny 在做 · \(ongoing.count)").fontWeight(.medium)
        LazyVStack(alignment: .leading, spacing: 17) {
          ForEach(ongoing) { task in taskRow(task) }
        }
      }
      if !finished.isEmpty {
        let showFinished = expandedHistory.contains(space.id)
        Button {
          if !expandedHistory.insert(space.id).inserted { expandedHistory.remove(space.id) }
        } label: {
          HStack {
            Text("已结束 · \(finished.count)")
            Image(systemName: showFinished ? "chevron.down" : "chevron.right")
            Spacer()
          }.foregroundStyle(.secondary).padding(10).background(
            pale, in: RoundedRectangle(cornerRadius: 9))
        }.buttonStyle(.plain)
        if showFinished {
          LazyVStack(alignment: .leading, spacing: 17) {
            ForEach(finished) { task in taskRow(task) }
          }
        }
      }
    } else if tab == .activity {
      if tasks.isEmpty { Text("暂无动态").foregroundStyle(.secondary) }
      LazyVStack(alignment: .leading, spacing: 17) {
        ForEach(tasks) { task in
          Text(task.title).fontWeight(.medium)
          let events = task.activity ?? [Activity(text: task.progress, time: task.time)]
          ForEach(events.indices.reversed(), id: \.self) { index in
            let item = events[index]
            HStack(alignment: .top) {
              Text(dateLabel(item.time)).monospacedDigit().foregroundStyle(.secondary)
              Text(item.text).textSelection(.enabled)
            }.font(.caption)
          }
        }
      }
    } else {
      SpaceLibrary(
        space: space, catalog: catalog,
        openFile: { url in
          if selectedSpace == space.id && selectedTask == nil && detailTab == .materials {
            openFile(url)
          }
        }, showTask: showTask, locate: locate,
        update: { action, paths in
          store.setSpace("library", id: space.id, value: ["action": action, "paths": paths])
        })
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
  private func tabButton(_ title: String, index: Tab, selected: Tab) -> some View {
    Button {
      detailTab = index
    } label: {
      Text(title).foregroundStyle(selected == index ? ink : .secondary).padding(.bottom, 9)
        .overlay(alignment: .bottom) {
          if selected == index { Rectangle().fill(ink).frame(height: 2) }
        }
    }.buttonStyle(.plain)
  }
}
