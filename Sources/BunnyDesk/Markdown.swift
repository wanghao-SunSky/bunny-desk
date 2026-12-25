import AppKit
import SwiftUI

struct DocumentBlock: Identifiable {
  var id: Int
  var text = AttributedString()
  var heading = 0
  var quote = false
  var rule = false
  var language: String?
  var indent = 0
  var marker = ""
  var rows: [[AttributedString]] = []
  var continues = false
  var codeSource: String?
  var tableStart: Int?
  var columnAlignments: [TextAlignment] = []
  var columnWidths: [CGFloat] = []
  var plain: String { String(text.characters) }
}

final class RenderedDocument {
  static let cache: NSCache<NSString, RenderedDocument> = {
    let result = NSCache<NSString, RenderedDocument>()
    result.totalCostLimit = 6_000_000
    result.countLimit = 300
    return result
  }()
  let blocks: [DocumentBlock]
  init(_ blocks: [DocumentBlock]) { self.blocks = blocks }
  static func summary(_ source: String, limit: Int = 160) -> String {
    let blocks = parse(String(source.prefix(limit * 3)))
    let text = blocks.flatMap { block -> [String] in
      if !block.rows.isEmpty {
        return block.rows.map { $0.map { String($0.characters) }.joined(separator: " · ") }
      }
      return [block.plain]
    }.flatMap { $0.components(separatedBy: .newlines) }.filter { !$0.isEmpty }.joined(
      separator: " · ")
    return String(text.prefix(limit))
  }
  static func parse(_ source: String) -> [DocumentBlock] {
    if let doc = cache.object(forKey: source as NSString) { return doc.blocks }
    guard
      let parsed = try? AttributedString(
        markdown: source,
        options: .init(interpretedSyntax: .full, failurePolicy: .returnPartiallyParsedIfPossible))
    else {
      return [DocumentBlock(id: 0, text: AttributedString(source))]
    }
    var blocks: [DocumentBlock] = []
    var seen = Set<Int>()
    for run in parsed.runs {
      let levels = run.presentationIntent?.components ?? []
      var id = levels.first?.identity ?? 0
      var row = 0
      var col = 0
      var table = false
      var ordinal = 0
      var depth = 0
      var block = DocumentBlock(id: id)
      for level in levels {
        switch level.kind {
        case .header(let level): block.heading = level
        case .blockQuote: block.quote = true
        case .thematicBreak: block.rule = true
        case .codeBlock(let languageHint): block.language = languageHint ?? ""
        case .listItem(let n):
          if ordinal == 0 {
            ordinal = n
            block.marker = seen.insert(level.identity).inserted ? "•" : ""
          }
          depth += 1
        case .orderedList: if depth == 1 && !block.marker.isEmpty { block.marker = "\(ordinal)." }
        case .table(let columns):
          if blocks.last?.id != level.identity {
            block.columnAlignments = columns.map { column in
              switch column.alignment {
              case .right: return .trailing
              case .center: return .center
              default: return .leading
              }
            }
          }
          table = true
          id = level.identity
          block.id = id
        case .tableCell(let c): col = c
        case .tableRow(let r): row = r
        default: break
        }
      }
      block.indent = max(0, depth - 1)
      if blocks.last?.id != id { blocks.append(block) }
      let i = blocks.count - 1
      var piece = AttributedString(parsed[run.range])
      piece.presentationIntent = nil
      if let link = piece.link,
        !["https", "http", "mailto"].contains(link.scheme?.lowercased() ?? "")
          && !link.absoluteString.hasPrefix("#bunny/")
      {
        piece.link = nil
      }
      if let flags = run.inlinePresentationIntent {
        if flags.contains(.softBreak) || flags.contains(.lineBreak) {
          piece = AttributedString("\n")
        }
        if flags.contains(.code) {
          piece.font = Font.system(.body, design: .monospaced)
          piece.backgroundColor = Color.black.opacity(0.065)
        }
      }
      if table {
        while blocks[i].rows.count <= row { blocks[i].rows.append([]) }
        while blocks[i].rows[row].count <= col { blocks[i].rows[row].append(AttributedString()) }
        blocks[i].rows[row][col].append(piece)
      } else {
        if blocks[i].marker == "•" && blocks[i].text.characters.isEmpty {
          let start = String(piece.characters.prefix(4)).lowercased()
          if start == "[x] " || start == "[ ] " {
            blocks[i].marker = start == "[x] " ? "☑" : "☐"
            piece = AttributedString(piece.characters.dropFirst(4))
          }
        }
        blocks[i].text.append(piece)
      }
    }
    if blocks.isEmpty { blocks = [DocumentBlock(id: 0, text: AttributedString(source))] }
    cache.setObject(
      RenderedDocument(blocks), forKey: source as NSString,
      cost: source.utf8.count * 6 + blocks.count * 160)
    return blocks
  }
}

// Preserve each logical block in the parser. Only its screen representation is
// paged, so a single code fence or table cannot force layout of the entire file.
extension DocumentBlock {
  func previewParts() -> [DocumentBlock] {
    if rows.count > 24 {
      let count = rows.map(\.count).max() ?? 0
      var widths = Array(repeating: CGFloat(60), count: count)
      for row in rows {
        for (i, cell) in row.enumerated() where widths[i] < 270 {
          let units = cell.characters.prefix(36).reduce(0) { $0 + ($1.isASCII ? 1 : 2) }
          widths[i] = min(270, max(widths[i], CGFloat(units) * 8.2 + 26))
        }
      }
      return stride(from: 0, to: rows.count, by: 8).map { index in
        var part = self
        part.continues = index > 0
        part.tableStart = index
        part.columnWidths = widths
        part.rows = Array(rows[index..<min(rows.count, index + 8)])
        return part
      }
    }
    let chars = text.characters
    let limit = language == nil ? 850 : 560
    guard chars.index(chars.startIndex, offsetBy: limit, limitedBy: chars.endIndex) != nil else {
      return [self]
    }
    var parts = [DocumentBlock]()
    var start = chars.startIndex
    let code = language == nil ? nil : plain
    while start < chars.endIndex {
      var end = chars.index(start, offsetBy: limit, limitedBy: chars.endIndex) ?? chars.endIndex
      if end < chars.endIndex {
        let middle = chars.index(start, offsetBy: limit / 3)
        if let last = chars[middle..<end].lastIndex(where: {
          $0 == "\n" || (code == nil && "。？！.、 ".contains($0))
        }) {
          end = chars.index(after: last)
        }
      }
      var part = self
      part.continues = !parts.isEmpty
      if part.continues { part.marker = "" }
      if parts.isEmpty { part.codeSource = code }
      part.text = AttributedString(text[start..<end])
      parts.append(part)
      start = end
    }
    return parts
  }
}

struct MessageBody: View, Equatable {
  let text: String
  var user = false
  var body: some View {
    if user {
      Text(verbatim: text)
    } else {
      VStack(alignment: .leading, spacing: 9) {
        ForEach(RenderedDocument.parse(text)) { block in
          DocumentRow(block: block)
        }
      }
    }
  }
}

struct DocumentRow: View {
  @State private var didCopy = false
  let block: DocumentBlock
  var body: some View {
    HStack(alignment: .top, spacing: 7) {
      if !block.marker.isEmpty { Text(block.marker).foregroundStyle(.secondary).monospacedDigit() }
      content.frame(alignment: .leading)
    }.padding(.leading, CGFloat(min(5, block.indent)) * 15 + (block.quote ? 11 : 0))
      .overlay(alignment: .leading) {
        if block.quote { Capsule().fill(Color.secondary.opacity(0.35)).frame(width: 3) }
      }
      .fixedSize(horizontal: false, vertical: true)
  }
  @ViewBuilder var content: some View {
    if block.rule {
      Divider()
    } else if let lang = block.language {
      VStack(alignment: .leading, spacing: 7) {
        if !block.continues {
          HStack {
            Text(lang.isEmpty ? "代码" : lang).foregroundStyle(.secondary)
            Spacer()
            Button {
              copyText(block.codeSource ?? block.plain)
              didCopy = true
              DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { didCopy = false }
            } label: {
              Label(didCopy ? "已复制" : "复制", systemImage: didCopy ? "checkmark" : "doc.on.doc")
            }.buttonStyle(.plain)
          }.font(.caption)
        }
        ScrollView(.horizontal) {
          Text(verbatim: block.plain.trimmingCharacters(in: .newlines))
            .font(.system(size: 13, design: .monospaced)).fixedSize().textSelection(.enabled)
        }
      }.padding(.horizontal, 12).padding(.vertical, block.continues ? 3 : 12)
        .background(
          Color.black.opacity(0.04), in: RoundedRectangle(cornerRadius: block.continues ? 0 : 10))
    } else if !block.rows.isEmpty {
      ScrollView(.horizontal) {
        Grid(alignment: .leading, horizontalSpacing: 0, verticalSpacing: 0) {
          ForEach(block.rows.indices, id: \.self) { i in
            GridRow {
              ForEach(block.rows[i].indices, id: \.self) { j in
                let axis =
                  block.columnAlignments.indices.contains(j) ? block.columnAlignments[j] : .leading
                let edge: Alignment =
                  axis == .trailing ? .trailing : axis == .center ? .center : .leading
                Text(block.rows[i][j]).multilineTextAlignment(axis).fontWeight(
                  i == 0 && !block.continues ? .semibold : .regular
                )
                .padding(.horizontal, 12).padding(.vertical, 7).frame(
                  maxWidth: 320, alignment: edge
                ).frame(
                  width: block.columnWidths.indices.contains(j) ? block.columnWidths[j] : nil,
                  alignment: edge
                ).gridColumnAlignment(edge.horizontal)
              }
            }.background(
              i == 0 && !block.continues
                ? Color.black.opacity(0.06) : i % 2 == 0 ? Color.black.opacity(0.025) : Color.clear)
          }
        }.fixedSize().clipShape(RoundedRectangle(cornerRadius: block.tableStart == nil ? 7 : 0))
          .overlay(
            RoundedRectangle(cornerRadius: block.tableStart == nil ? 7 : 0).stroke(
              Color.black.opacity(0.12)))
      }
    } else if block.heading > 0 {
      Text(block.text).font(
        .system(size: [23, 20, 17, 16, 15, 15][min(5, block.heading - 1)], weight: .semibold))
    } else {
      Text(block.text)
    }
  }
}

func copyText(_ value: String) {
  NSPasteboard.general.clearContents()
  NSPasteboard.general.setString(value, forType: .string)
}

struct DocumentFile: Identifiable {
  let url: URL
  var id: URL { url }
  var inline: String?
}
private final class LoadedDocument {
  let source: String
  let blocks: [DocumentBlock]
  init(file: DocumentFile) throws {
    source = try file.inline ?? String(contentsOf: file.url, encoding: .utf8)
    blocks = RenderedDocument.parse(source).flatMap { $0.previewParts() }
  }
}

private struct SourceText: NSViewRepresentable {
  let document: LoadedDocument
  func makeNSView(context: Context) -> NSScrollView {
    let scroll = NSTextView.scrollableTextView()
    let editor = scroll.documentView as! NSTextView
    editor.isEditable = false
    editor.isSelectable = true
    editor.isRichText = false
    editor.importsGraphics = false
    editor.allowsUndo = false
    editor.usesFindBar = true
    editor.isAutomaticLinkDetectionEnabled = false
    editor.isAutomaticDataDetectionEnabled = false
    editor.textContainerInset = NSSize(width: 18, height: 20)
    editor.font = .monospacedSystemFont(ofSize: 13, weight: .regular)
    editor.string = document.source
    editor.setSelectedRange(NSRange(location: 0, length: 0))
    editor.setAccessibilityLabel("Markdown 源码")
    return scroll
  }
  func updateNSView(_ scroll: NSScrollView, context: Context) {}
  func sizeThatFits(_ proposal: ProposedViewSize, nsView: NSScrollView, context: Context) -> CGSize?
  {
    proposal.replacingUnspecifiedDimensions()
  }
}

struct DocumentPreview: View {
  let file: DocumentFile
  var close: (() -> Void)? = nil
  @State private var copied = false
  private var original: String { document?.source ?? "" }
  @State private var source = false
  @State private var document: LoadedDocument?
  @State private var error = ""
  var body: some View {
    VStack(spacing: 0) {
      HStack(spacing: 9) {
        if close == nil { Text(file.url.lastPathComponent).font(.headline).lineLimit(1) }
        Spacer()
        Picker("", selection: $source) {
          Text("预览").tag(false)
          Text("源码").tag(true)
        }
        .pickerStyle(.segmented).frame(width: 108).accessibilityLabel("阅读模式")
        Button(copied ? "已复制" : "复制") {
          copyText(original)
          copied = true
          DispatchQueue.main.asyncAfter(deadline: .now() + 1.6) { copied = false }
        }.disabled(original.isEmpty)
        if file.inline == nil {
          Button {
            NSWorkspace.shared.activateFileViewerSelecting([file.url])
          } label: {
            Label("在访达中显示", systemImage: "folder").labelStyle(.iconOnly)
          }.help("在访达中显示").accessibilityLabel("在访达中显示")
        }

      }.padding(.horizontal, 12).padding(.vertical, 14)
      Divider()
      if !error.isEmpty {
        Text(error).padding()
        Spacer()
      } else if let document {
        // Keep both scroll views mounted. Measuring one selectable SwiftUI Text for the entire
        // source would block the main thread and discard both positions on each switch.
        RetainedLayers(selection: source ? 1 : 0) {
          ScrollView {
            LazyVStack(alignment: .leading, spacing: 0) {
              ForEach(document.blocks.indices, id: \.self) { i in
                DocumentRow(block: document.blocks[i]).padding(
                  .top, document.blocks[i].continues || i == 0 ? 0 : 14)
              }
            }.padding(28).lineSpacing(5).font(.system(size: 15))
          }.textSelection(.enabled)
            .opacity(source ? 0 : 1).allowsHitTesting(!source).accessibilityHidden(source)
          SourceText(document: document)
            .opacity(source ? 1 : 0).allowsHitTesting(source).accessibilityHidden(!source)
        }.id(ObjectIdentifier(document))
      } else {
        Spacer()
        ProgressView()
        Spacer()
      }
    }.frame(maxWidth: .infinity, maxHeight: .infinity).background(.white)
      .task(id: file.id) {
        let file = self.file
        document = nil
        error = ""
        source = false
        copied = false
        do {
          let loaded = try await Task.detached(priority: .userInitiated) {
            try LoadedDocument(file: file)
          }.value
          if !Task.isCancelled { document = loaded }
        } catch {
          if !Task.isCancelled { self.error = error.localizedDescription }
        }
      }
  }
}
