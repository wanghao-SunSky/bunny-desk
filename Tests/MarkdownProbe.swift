import Foundation

@main struct MarkdownProbe {
  static func main() throws {
    let source = try String(contentsOfFile: "Tests/sample.md", encoding: .utf8)
    precondition(
      RenderedDocument.summary("## 交付\n\n**成功**，查看 [报告](https://example.com)") == "交付 · 成功，查看 报告")
    precondition(
      RenderedDocument.summary("### 标题🌱\n正文与 [项目](https://example.com)", limit: 3) == "标题🌱")
    print("PASS sidebar Markdown titles, links and Unicode length")
    let b = RenderedDocument.parse(source)
    precondition(b[0].heading == 1 && b[0].plain == "项目周报")
    precondition(b.contains { $0.quote && $0.plain == "先解决阻塞，再推进发布。" })
    precondition(b.contains { $0.language == "swift" && $0.plain.contains("print") })
    precondition(b.contains { $0.marker == "1." } && b.contains { $0.marker == "2." })
    precondition(b.contains { $0.marker == "☑" } && b.contains { $0.marker == "☐" })
    precondition(
      b.contains {
        $0.rows.count == 3 && $0.rows[1].count == 3 && String($0.rows[1][1].characters) == "12"
      })
    precondition(b.contains { $0.text.runs.contains { $0.link?.host == "example.com" } })
    precondition(
      !RenderedDocument.parse("[危险](javascript:alert)").contains {
        $0.text.runs.contains { $0.link != nil }
      })
    precondition(
      b.contains {
        $0.text.runs.contains { $0.inlinePresentationIntent?.contains(.stronglyEmphasized) == true }
      })
    for route in ["task", "space", "cron"] {
      let link = "#bunny/" + route + "/id"
      precondition(
        RenderedDocument.parse("[打开](" + link + ")")[0].text.runs.contains {
          $0.link?.absoluteString == link
        })
    }
    let aligned = RenderedDocument.parse(
      "|左|中|右|\n|:---|:---:|---:|\n" + String(repeating: "|一|二|三|\n", count: 40))[0]
    for part in aligned.previewParts() {
      precondition(part.columnAlignments == [.leading, .center, .trailing])
    }
    print("PASS left, center and right table alignments preserved across pages")
    let body = String(repeating: "中文内容，**重点**，混合 \u{1F600} 和 e\u{0301}。", count: 360)
    for source in [body, "```text\n" + body + "\n```"] {
      let block = RenderedDocument.parse(source)[0]
      let parts = block.previewParts()
      precondition(parts.count > 3 && parts.map(\.plain).joined() == block.plain)
      if block.language != nil { precondition(parts[0].codeSource == block.plain) }
    }
    let table = RenderedDocument.parse(
      "|a|b|\n|---|---|\n" + String(repeating: "|甲|乙|\n", count: 200))[0]
    precondition(table.previewParts().flatMap(\.rows) == table.rows)
    print("PASS Bunny links and lossless code, Unicode, table and paragraph chunks")
    print(
      "PASS headings, quotes, fenced code, lists, checkboxes, table cells, safe links, emphasis")
    if let path = CommandLine.arguments.dropFirst().first {
      let raw = try String(contentsOfFile: path, encoding: .utf8)
      let time = Date()
      let blocks = RenderedDocument.parse(raw)
      let elapsed = Date().timeIntervalSince(time) * 1000
      let cached = Date()
      for _ in 0..<100 { _ = RenderedDocument.parse(raw) }
      print(
        "blocks", blocks.count, "headings", blocks.filter { $0.heading > 0 }.count, "tables",
        blocks.filter { !$0.rows.isEmpty }.count, "rows", blocks.reduce(0) { $0 + $1.rows.count },
        "lists", blocks.filter { !$0.marker.isEmpty }.count, "parse_ms", elapsed, "100_cached_ms",
        Date().timeIntervalSince(cached) * 1000)
    }
  }
}
