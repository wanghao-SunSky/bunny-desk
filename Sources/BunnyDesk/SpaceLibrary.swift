import AppKit
import SwiftUI

private struct RoundFiles {
  let receipt: String?
  let deliveries: [String]
  let evidence: [String]
  var ordered: [String] { deliveries + evidence + (receipt.map { [$0] } ?? []) }

  init(_ paths: [String], receipt: String?, evidence: [String]?) {
    let receipt =
      receipt.flatMap { $0.isEmpty ? nil : $0 }
      ?? paths.first { path in
        guard path.hasPrefix("/"), (path as NSString).lastPathComponent == "result.md" else {
          return false
        }
        let parent = ((path as NSString).deletingLastPathComponent as NSString).lastPathComponent
        return parent.hasPrefix("receipt-") && parent != "receipt-"
      }
    self.receipt = receipt
    var seen = Set<String>()
    func include(_ path: String) -> Bool {
      !path.isEmpty && path != receipt && seen.insert(path).inserted
    }
    self.evidence = (evidence ?? []).filter(include)
    deliveries = paths.filter(include)
  }
}

extension Job {
  fileprivate var round: RoundFiles { RoundFiles(files, receipt: receipt, evidence: evidence) }
  var receiptPath: String? { round.receipt }
  var deliveries: [String] { round.deliveries }
  var orderedFiles: [String] { round.ordered }
}

struct SpaceMaterials {
  enum Source: String, CaseIterable {
    case all = "全部"
    case starred = "星标"
    case imports = "我导入的"
    case tasks = "任务交付"
  }

  enum Grouping: String, CaseIterable {
    case task = "按任务"
    case time = "按时间"
  }

  enum Kind: String, CaseIterable {
    case all = "全部"
    case document = "文档"
    case spreadsheet = "表格"
    case image = "图片"
    case webpage = "网页"
    case video = "视频"
    case audio = "音频"
    case other = "其他"

    static func of(_ path: String) -> Kind {
      if SpaceMaterials.webURL(path) != nil { return .webpage }
      switch (path as NSString).pathExtension.lowercased() {
      case "md", "mdown", "markdown", "pdf", "txt", "doc", "docx", "odt", "pages", "rtf",
        "rtfd", "key", "ppt", "pptx", "epub":
        return .document
      case "xlsx", "xls", "xlsm", "csv", "tsv", "numbers", "ods": return .spreadsheet
      case "png", "jpg", "jpeg", "gif", "heif", "heic", "bmp", "webp", "svg", "tif", "tiff",
        "avif", "ico", "dng":
        return .image
      case "htm", "html", "webarchive", "webloc", "xhtml": return .webpage
      case "mp4", "m4v", "mov", "avi", "wmv", "mkv", "webm", "mpeg", "mpg": return .video
      case "mp3", "m4a", "flac", "aac", "wav", "ogg", "aif", "aiff", "opus": return .audio
      default: return .other
      }
    }
  }

  static func webURL(_ path: String) -> URL? {
    guard !path.hasPrefix("/"), let url = URL(string: path),
      ["http", "https"].contains(url.scheme?.lowercased() ?? ""), url.host?.isEmpty == false
    else { return nil }
    return url
  }

  struct Item: Identifiable {
    let path: String
    let time: Double
    let taskID: String?
    let title: String
    let messageID: String?
    let isReceipt: Bool
    let isEvidence: Bool
    let starred: Bool
    let retained: Bool
    let hidden: Bool
    var id: String { path }
    var kind: Kind { .of(path) }
    var visible: Bool { !hidden && (!(isReceipt || isEvidence) || retained || starred) }
    var name: String {
      if isReceipt { return "任务收据 · " + title }
      if let url = SpaceMaterials.webURL(path) {
        return url.lastPathComponent.isEmpty || url.lastPathComponent == "/"
          ? url.host ?? path : url.lastPathComponent
      }
      return (path as NSString).lastPathComponent
    }
  }

  struct Group: Identifiable {
    let id: String
    let title: String
    var items: [Item]
  }

  let files: [Item]

  init(space: Space, tasks: [Job]) {
    let stars = Set(space.starred ?? [])
    let retained = Set(space.retained ?? [])
    let hidden = Set(space.hiddenFiles ?? [])
    var records: [String: Item] = [:]
    var paths: [String] = []
    func add(
      _ path: String, time: Double, job: Job? = nil, message: String? = nil, receipt: Bool = false,
      evidence: Bool = false
    ) {
      guard !path.isEmpty else { return }
      if let previous = records[path] {
        guard job != nil && previous.time < time else { return }
      } else {
        paths.append(path)
      }
      records[path] = Item(
        path: path, time: time, taskID: job?.id, title: job?.title ?? Source.imports.rawValue,
        messageID: message, isReceipt: receipt, isEvidence: evidence, starred: stars.contains(path),
        retained: retained.contains(path), hidden: hidden.contains(path))
    }
    for job in tasks where job.space == space.id {
      func appendRound(_ round: RoundFiles, time: Double, message: String?) {
        for path in round.deliveries { add(path, time: time, job: job, message: message) }
        for path in round.evidence {
          add(path, time: time, job: job, message: message, evidence: true)
        }
        if let path = round.receipt {
          add(path, time: time, job: job, message: message, receipt: true)
        }
      }
      appendRound(job.round, time: job.finishedAt ?? job.time, message: job.messageId)
      for version in job.versions ?? [] {
        appendRound(
          RoundFiles(version.files, receipt: version.receipt, evidence: version.evidence),
          time: version.time, message: version.messageId)
      }
    }
    for path in space.files { add(path, time: space.fileTimes?[path] ?? space.time) }
    files = paths.compactMap { records[$0] }.sorted {
      if $0.isReceipt != $1.isReceipt { return !$0.isReceipt }
      if $0.isEvidence != $1.isEvidence { return !$0.isEvidence }
      return $0.time > $1.time
    }
  }

  func items(source: Source = .all, kind: Kind = .all, showAll: Bool = false) -> [Item] {
    files.filter { item in
      guard showAll || item.visible, kind == .all || item.kind == kind else { return false }
      switch source {
      case .all: return true
      case .starred: return item.starred
      case .imports: return item.taskID == nil
      case .tasks: return item.taskID != nil
      }
    }
  }

  func groups(_ items: [Item], by grouping: Grouping, now: Date = Date()) -> [Group] {
    if grouping == .time {
      let week = Calendar.current.dateInterval(of: .weekOfYear, for: now)
      let weekly = Dictionary(grouping: items) {
        week?.contains(Date(timeIntervalSince1970: $0.time / 1000)) == true
      }
      return [true, false].compactMap { recent in
        guard let batch = weekly[recent] else { return nil }
        let name = recent ? "本周" : "更早"
        return Group(id: name, title: name, items: batch.sorted { $0.time > $1.time })
      }
    }
    var groups: [Group] = []
    var indices = [String: Int]()
    for item in items {
      let id = item.taskID ?? ""
      if let index = indices[id] {
        groups[index].items.append(item)
      } else {
        indices[id] = groups.count
        groups.append(Group(id: id, title: item.title, items: [item]))
      }
    }
    return groups
  }
}

extension SpaceMaterials {
  enum Change: String, CaseIterable {
    case starFiles, unstarFiles, retainFiles, releaseFiles, hideFiles, unhideFiles

    var label: String {
      switch self {
      case .starFiles: return "添加星标"
      case .unstarFiles: return "取消星标"
      case .retainFiles: return "保留到资料"
      case .releaseFiles: return "取消保留"
      case .hideFiles: return "移出资料"
      case .unhideFiles: return "恢复到资料"
      }
    }

    func paths(in items: [Item]) -> [String] {
      items.filter { item in
        if item.hidden { return self == .unhideFiles }
        switch self {
        case .starFiles: return !item.starred
        case .unstarFiles: return item.starred
        case .retainFiles: return !item.retained
        case .releaseFiles: return item.retained
        case .hideFiles: return true
        case .unhideFiles: return false
        }
      }.map(\.path)
    }
  }
}

struct SpaceLibrary: View {
  let space: Space
  let tasks: [Job]
  let openFile: (URL) -> Void
  let showTask: (String) -> Void
  let locate: (String) -> Void
  let update: (String, [String]) -> Void

  nonisolated static func count(space: Space, tasks: [Job]) -> Int {
    SpaceMaterials(space: space, tasks: tasks).items().count
  }

  @State private var source = SpaceMaterials.Source.all
  @State private var kind = SpaceMaterials.Kind.all
  @State private var grouping = SpaceMaterials.Grouping.task
  @State private var showAll = false
  @State private var selecting = false
  @State private var selected = Set<String>()

  var body: some View {
    let catalog = SpaceMaterials(space: space, tasks: tasks)
    let listed = catalog.items(source: source, kind: kind, showAll: showAll)
    let others =
      showAll ? 0 : catalog.items(source: source, kind: kind, showAll: true).count - listed.count
    VStack(alignment: .leading, spacing: 12) {
      toolbar
      sources
      if selecting { selectionBar(listed) }
      if listed.isEmpty {
        Text(catalog.files.isEmpty ? "这个事项还没有资料" : "暂无展示的文件")
          .foregroundStyle(.secondary).padding(.vertical, 12)
      }
      LazyVStack(alignment: .leading, spacing: 3) {
        ForEach(catalog.groups(listed, by: grouping)) { group in
          Section {
            ForEach(group.items) { item in
              LibraryRow(
                item: item, showTime: grouping == .time,
                selecting: selecting, selected: selected.contains(item.path),
                openFile: openFile, showTask: showTask, locate: locate, update: update
              ) {
                if !selected.insert(item.path).inserted { selected.remove(item.path) }
              }
            }
          } header: {
            HStack(spacing: 5) {
              Text(verbatim: group.title).lineLimit(1)
              Text("· \(group.items.count)").monospacedDigit()
            }.foregroundStyle(.secondary).padding(.top, 8).padding(.bottom, 3)
          }
        }
      }
      if others > 0 {
        Button("显示另外 \(others) 个文件") { showAll = true }.buttonStyle(.link)
      }
    }
    .font(.system(size: 12)).frame(maxWidth: .infinity, alignment: .leading)
    .onChange(of: listed.map(\.path)) { _, paths in selected.formIntersection(paths) }
    .onChange(of: space.id) { _, _ in
      source = .all
      kind = .all
      showAll = false
      selecting = false
      selected.removeAll()
    }
  }

  private var toolbar: some View {
    HStack(spacing: 9) {
      Button {
        let panel = NSOpenPanel()
        panel.title = "添加资料"
        panel.canChooseDirectories = false
        panel.allowsMultipleSelection = true
        if panel.runModal() == .OK { update("addFiles", panel.urls.map(\.path)) }
      } label: {
        Label("添加资料", systemImage: "plus")
      }.buttonStyle(.bordered).controlSize(.small)
      Spacer(minLength: 0)
      Button(selecting ? "完成" : "多选") {
        selected.removeAll()
        selecting.toggle()
      }.buttonStyle(.plain).foregroundStyle(.secondary)
      Menu {
        Picker("按文件类型筛选", selection: $kind) {
          ForEach(SpaceMaterials.Kind.allCases, id: \.self) { type in
            Text(type.rawValue).tag(type)
          }
        }.pickerStyle(.inline)
      } label: {
        HStack(spacing: 4) {
          if kind != .all { Text(kind.rawValue) }
          Image(
            systemName: kind == .all
              ? "line.3.horizontal.decrease.circle" : "line.3.horizontal.decrease.circle.fill")
        }
      }.fixedSize().accessibilityLabel("按文件类型筛选").help("按文件类型筛选")
      Menu {
        Picker("视图选项", selection: $grouping) {
          ForEach(SpaceMaterials.Grouping.allCases, id: \.self) { group in
            Text(group.rawValue).tag(group)
          }
        }.pickerStyle(.inline)
        Divider()
        Toggle("显示全部文件", isOn: $showAll)
      } label: {
        Image(systemName: "slider.horizontal.3")
      }.fixedSize().accessibilityLabel("视图选项").help("视图选项")
    }.menuStyle(.borderlessButton).menuIndicator(.hidden)
  }

  private var sources: some View {
    HStack(spacing: 3) {
      ForEach(SpaceMaterials.Source.allCases, id: \.self) { option in
        Button {
          source = option
        } label: {
          Text(option.rawValue).lineLimit(1).padding(.horizontal, 9).padding(.vertical, 5)
            .background(source == option ? Color(white: 0.95) : .clear, in: Capsule())
            .contentShape(Rectangle())
        }.buttonStyle(.plain).foregroundStyle(source == option ? Color.primary : Color.secondary)
          .accessibilityAddTraits(source == option ? .isSelected : [])
      }
    }
  }

  private func selectionBar(_ items: [SpaceMaterials.Item]) -> some View {
    let batch = items.filter { selected.contains($0.path) }
    let all = batch.count == items.count
    return HStack {
      Button(all ? "取消全选" : "全选") {
        selected = all ? [] : Set(items.map(\.path))
      }.buttonStyle(.plain).disabled(items.isEmpty)
      Text("已选 \(batch.count) 个").foregroundStyle(.secondary)
      Spacer()
      Menu("批量操作") {
        changeButtons(batch) { action, paths in
          update(action, paths)
          selected.removeAll()
        }
      }.fixedSize().disabled(batch.isEmpty)
    }.padding(8).background(Color(white: 0.96), in: RoundedRectangle(cornerRadius: 8))
  }
}

@ViewBuilder private func changeButtons(
  _ items: [SpaceMaterials.Item], update: @escaping (String, [String]) -> Void
) -> some View {
  ForEach(SpaceMaterials.Change.allCases, id: \.self) { change in
    let paths = change.paths(in: items)
    if !paths.isEmpty {
      Button(change.label) { update(change.rawValue, paths) }
    }
  }
}

extension SpaceMaterials.Kind {
  fileprivate var icon: (name: String, color: Color) {
    switch self {
    case .document: return ("doc.text", .blue)
    case .spreadsheet: return ("tablecells", .green)
    case .image: return ("photo", .indigo)
    case .webpage: return ("globe", .cyan)
    case .video: return ("film", .purple)
    case .audio: return ("waveform", .orange)
    case .all, .other: return ("doc", .gray)
    }
  }
}

private struct LibraryRow: View {
  let item: SpaceMaterials.Item
  let showTime: Bool
  let selecting: Bool
  let selected: Bool
  let openFile: (URL) -> Void
  let showTask: (String) -> Void
  let locate: (String) -> Void
  let update: (String, [String]) -> Void
  let toggle: () -> Void
  @State private var error: String?
  @State private var hovered = false
  @State private var opening: Task<Void, Never>?

  var body: some View {
    HStack(spacing: 5) {
      Button {
        selecting ? toggle() : open()
      } label: {
        HStack(spacing: 9) {
          if selecting {
            Image(systemName: selected ? "checkmark.circle.fill" : "circle")
              .foregroundStyle(selected ? Color.accentColor : Color.secondary)
          }
          let icon = item.kind.icon
          Image(systemName: icon.name).font(.system(size: 16)).foregroundStyle(icon.color)
            .frame(width: 32, height: 32)
            .background(icon.color.opacity(0.11), in: RoundedRectangle(cornerRadius: 8))
          VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 4) {
              Text(verbatim: item.name).lineLimit(1).truncationMode(.middle)
              if item.retained {
                Image(systemName: "bookmark.fill").font(.caption2).foregroundStyle(.secondary)
                  .accessibilityLabel("已保留")
              }
            }
            HStack(spacing: 4) {
              if item.hidden {
                Text("已移出").fixedSize()
              } else if item.isEvidence {
                Text("证据").fixedSize()
              }
              if let error {
                Text(error).foregroundStyle(.orange)
              } else if opening != nil {
                Text("正在加载资料")
              } else {
                if showTime {
                  Text(
                    Date(timeIntervalSince1970: item.time / 1000),
                    format: .dateTime.month(.defaultDigits).day().hour().minute()
                  )
                  .monospacedDigit().fixedSize()
                }
                Text(verbatim: item.path).truncationMode(.middle)
              }
            }.font(.caption2).foregroundStyle(.secondary).lineLimit(1)
          }.frame(maxWidth: .infinity, alignment: .leading)
        }.padding(.vertical, 5).contentShape(Rectangle())
      }.buttonStyle(.plain).help(item.path)
      if !selecting {
        if !item.hidden {
          let star = item.starred ? SpaceMaterials.Change.unstarFiles : .starFiles
          Button {
            update(star.rawValue, [item.path])
          } label: {
            Image(systemName: item.starred ? "star.fill" : "star")
              .foregroundStyle(item.starred ? Color.orange : Color.secondary)
              .frame(width: 20, height: 26).contentShape(Rectangle())
          }.buttonStyle(.plain).help(star.label).accessibilityLabel(star.label)
        }
        Menu {
          actions
        } label: {
          Image(systemName: "ellipsis").frame(width: 19, height: 26)
        }.menuStyle(.borderlessButton).menuIndicator(.hidden).fixedSize()
          .accessibilityLabel("资料操作")
      }
    }.padding(.horizontal, 5)
      .background(
        hovered || selected ? Color(white: 0.96) : .clear, in: RoundedRectangle(cornerRadius: 8)
      )
      .onHover { hovered = $0 }
      .contextMenu { actions }
      .onDisappear {
        opening?.cancel()
        opening = nil
      }
  }

  @ViewBuilder private var actions: some View {
    let isLink = SpaceMaterials.webURL(item.path) != nil
    Button(isLink ? "打开链接" : "预览") { open() }
    if !isLink { Button("打开所在文件夹") { open(reveal: true) } }
    Button(isLink ? "复制链接" : "复制路径") {
      NSPasteboard.general.clearContents()
      NSPasteboard.general.setString(item.path, forType: .string)
    }
    if let taskID = item.taskID {
      Button("在任务对话中查看") { showTask(taskID) }
    }
    if let messageID = item.messageID, !messageID.isEmpty {
      Button("跳到会话中的位置") { locate(messageID) }
    }
    Divider()
    changeButtons([item], update: update)
  }

  private func open(reveal: Bool = false) {
    if let url = SpaceMaterials.webURL(item.path) {
      if !NSWorkspace.shared.open(url) { error = "资料加载失败，请重试" }
      return
    }
    guard opening == nil else { return }
    error = nil
    opening = Task {
      let issue = await item.fileIssue(preview: !reveal)
      guard !Task.isCancelled else { return }
      opening = nil
      if let issue {
        error = issue
        return
      }
      let url = URL(fileURLWithPath: item.path, isDirectory: false)
      if reveal { NSWorkspace.shared.activateFileViewerSelecting([url]) } else { openFile(url) }
    }
  }
}

extension SpaceMaterials.Item {
  func fileIssue(preview: Bool) async -> String? {
    guard path.hasPrefix("/") else { return "文件路径无效" }
    var directory: ObjCBool = false
    guard FileManager.default.fileExists(atPath: path, isDirectory: &directory) else {
      return "文件已移动或删除"
    }
    guard preview else { return nil }
    guard !directory.boolValue, FileManager.default.isReadableFile(atPath: path) else {
      return "无法读取文件"
    }
    let url = URL(fileURLWithPath: path, isDirectory: false)
    switch url.pathExtension.lowercased() {
    case "png", "jpeg", "jpg", "gif", "tif", "tiff", "heic", "webp":
      guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
        CGImageSourceCopyPropertiesAtIndex(source, 0, nil) != nil
      else { return "图片加载失败，请重试" }
    case "pdf":
      guard CGPDFDocument(url as CFURL) != nil else { return "文档加载失败，请重试" }
    default: break
    }
    return nil
  }
}
