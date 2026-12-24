import AppKit
import ImageIO
import SwiftUI

enum DeskProfile {
  static var folder: URL {
    if let path = ProcessInfo.processInfo.environment["BUNNY_DESK_PROFILE"] {
      return URL(fileURLWithPath: path, isDirectory: true)
    }
    return FileManager.default.homeDirectoryForCurrentUser
      .appendingPathComponent("Library/Application Support/BunnyDesk", isDirectory: true)
  }
}

enum AttachmentPaste {
  case files([String])
  case image(Data, String)

  @MainActor static func read(_ board: NSPasteboard) -> Self? {
    let files =
      (board.readObjects(forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true])
      as? [URL] ?? [])
      .filter { $0.isFileURL && !$0.hasDirectoryPath }.map(\.path)
    if !files.isEmpty { return .files(files) }
    if let data = board.data(forType: .png) { return .image(data, "png") }
    if let data = board.data(forType: .tiff), board.string(forType: .string)?.isEmpty != false {
      return .image(data, "tiff")
    }
    return nil
  }

  static func saveImage(_ data: Data, format: String, folder: URL) throws -> String {
    guard ["png", "tiff"].contains(format),
      let source = CGImageSourceCreateWithData(data as CFData, nil),
      CGImageSourceGetCount(source) > 0
    else {
      throw CocoaError(.fileReadCorruptFile)
    }
    let dir = folder.appendingPathComponent("pasted", isDirectory: true)
    try FileManager.default.createDirectory(
      at: dir, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
    let file = dir.appendingPathComponent("截图-" + UUID().uuidString.prefix(8) + "." + format)
    try data.write(to: file, options: .withoutOverwriting)
    try FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: file.path)
    return file.path
  }
}

struct AttachmentIcon: View {
  var path: String
  var size: CGFloat
  var fallback: String
  @State private var image: CGImage?
  var body: some View {
    Group {
      if let image {
        Image(decorative: image, scale: 2).resizable().scaledToFill().frame(
          width: size, height: size
        )
        .clipShape(RoundedRectangle(cornerRadius: 6))
      } else {
        Image(systemName: fallback)
      }
    }.task(id: path) {
      image = nil
      guard path.hasPrefix("/"), SpaceMaterials.Kind.of(path) == .image else { return }
      let url = URL(fileURLWithPath: path)
      let preview = await Task.detached(priority: .utility) { () -> CGImage? in
        guard let src = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
        return CGImageSourceCreateThumbnailAtIndex(
          src, 0,
          [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceThumbnailMaxPixelSize: 240,
            kCGImageSourceCreateThumbnailWithTransform: true,
          ] as CFDictionary)
      }.value
      if !Task.isCancelled { image = preview }
    }
  }
}

struct AttachmentChoice: Identifiable {
  var path: String
  var name: String
  var origin: String
  var id: String { path }

  static func library(_ state: Snapshot, selected: String?) -> [Self] {
    var seen = Set<String>()
    return state.spaces.filter { selected == nil || selected == $0.id }.flatMap { space in
      SpaceMaterials(space: space, tasks: state.tasks).items().compactMap { item -> Self? in
        guard item.path.hasPrefix("/"), seen.insert(item.path).inserted else { return nil }
        return Self(path: item.path, name: item.name, origin: space.name + " · " + item.title)
      }
    }
  }

  static func skills(home: URL) -> [Self] {
    var choices = [Self]()
    var seen = Set<String>()
    for root in [".agents/skills", ".codex/skills", ".claude/skills"] {
      let folder = home.appendingPathComponent(root, isDirectory: true)
      let dirs =
        (try? FileManager.default.contentsOfDirectory(
          at: folder, includingPropertiesForKeys: nil, options: .skipsHiddenFiles)) ?? []
      for dir in dirs {
        let doc = dir.appendingPathComponent("SKILL.md").resolvingSymlinksInPath()
        guard FileManager.default.isReadableFile(atPath: doc.path),
          (try? doc.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile) == true,
          seen.insert(doc.path).inserted
        else { continue }
        choices.append(Self(path: doc.path, name: dir.lastPathComponent, origin: root))
      }
    }
    return choices.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
  }
}

enum AttachmentSource: String, Identifiable {
  case library = "从资料空间添加文件"
  case skills = "添加本地技能"
  var id: String { rawValue }
}

struct AttachmentPicker: View {
  var source: AttachmentSource
  var state: Snapshot
  var selectedSpace: String?
  var add: ([String]) -> Void
  @Environment(\.dismiss) private var dismiss
  @State private var query = ""
  @State private var choices = [AttachmentChoice]()
  @State private var selected = Set<String>()
  @State private var loading = true
  var body: some View {
    let filtered = choices.filter {
      query.isEmpty || $0.name.localizedCaseInsensitiveContains(query)
        || $0.origin.localizedCaseInsensitiveContains(query)
    }
    VStack(alignment: .leading, spacing: 13) {
      HStack {
        Text(source.rawValue).font(.headline)
        Spacer()
        if source == .skills {
          Text("将 SKILL.md 作为本次附件").font(.caption).foregroundStyle(.secondary)
        }
      }
      TextField(source == .skills ? "搜索技能" : "搜索文件或事项", text: $query).textFieldStyle(.roundedBorder)
      if loading {
        ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
      } else if filtered.isEmpty {
        ContentUnavailableView(
          query.isEmpty ? (source == .skills ? "未找到本地技能" : "暂无可添加的文件") : "没有匹配项",
          systemImage: "doc.text.magnifyingglass")
      } else {
        ScrollView {
          LazyVStack(alignment: .leading, spacing: 3) {
            ForEach(filtered) { choice in
              Button {
                if !selected.insert(choice.id).inserted { selected.remove(choice.id) }
              } label: {
                HStack(spacing: 12) {
                  AttachmentIcon(
                    path: choice.path, size: 34,
                    fallback: source == .skills ? "wand.and.stars" : "doc"
                  ).frame(width: 36)
                  VStack(alignment: .leading, spacing: 4) {
                    Text(choice.name).lineLimit(1).truncationMode(.middle)
                    Text(choice.origin).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                  }
                  Spacer()
                  Image(
                    systemName: selected.contains(choice.id) ? "checkmark.circle.fill" : "circle"
                  )
                  .foregroundStyle(
                    selected.contains(choice.id) ? Color.accentColor : Color.secondary.opacity(0.35)
                  )
                }.padding(9).background(
                  selected.contains(choice.id) ? Color.accentColor.opacity(0.08) : .clear,
                  in: RoundedRectangle(cornerRadius: 10)
                ).contentShape(Rectangle())
              }.buttonStyle(.plain).help(choice.path)
            }
          }
        }
      }
      HStack {
        Spacer()
        Button("取消") { dismiss() }.keyboardShortcut(.cancelAction)
        Button(selected.isEmpty ? "添加" : "添加 \(selected.count) 项") {
          add(choices.filter { selected.contains($0.id) }.map(\.path))
          dismiss()
        }.disabled(selected.isEmpty).keyboardShortcut(.defaultAction)
      }
    }.padding(20).frame(width: 490, height: 425)
      .task {
        if source == .skills {
          choices = await Task.detached(priority: .utility) {
            AttachmentChoice.skills(home: FileManager.default.homeDirectoryForCurrentUser)
          }.value
        } else {
          choices = AttachmentChoice.library(state, selected: selectedSpace)
        }
        loading = false
      }
  }
}
