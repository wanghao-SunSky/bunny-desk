import Foundation

@main struct SpaceLibraryTests {
  static func main() throws {
    let delivered = "/workspace/result.md"
    let old = "/workspace/receipt-turn1/result.md"
    let copy = "/documents/result.md"
    var job = Job(
      id: "task", space: "s", title: "交付", state: "done", progress: "", result: "",
      time: 1_800_000_000_000, agent: "local", files: [old, delivered, copy, delivered], prompt: "")
    precondition(job.receiptPath == old)
    precondition(job.deliveries == [delivered, copy])
    precondition(job.orderedFiles == [delivered, copy, old])
    job.receipt = "/workspace/receipt-turn2/report.md"
    precondition(job.deliveries == [old, delivered, copy])
    precondition(job.orderedFiles == [old, delivered, copy, "/workspace/receipt-turn2/report.md"])
    job.receipt = nil
    job.files = [
      delivered, "/workspace/receipt-turn1/notes/result.md",
      "/workspace/my-receipt-turn1/result.md",
      "/workspace/receipt-/result.md", "https://example.org/receipt-turn1/result.md",
    ]
    precondition(job.receiptPath == nil && job.orderedFiles == job.files)
    print("PASS receipt precedence, legacy paths, stable order, duplicate basenames")
    let source = "/workspace/library.swift"
    let older = "/work/older/report.md"
    let week: Double = 604_800_000
    let now = Date(timeIntervalSince1970: job.time / 1000)
    job.files = [delivered, copy, source]
    job.messageId = "current-message"
    job.versions = [
      JobVersion(
        id: "first", time: job.time - week, prompt: "a", result: "",
        files: [old, older, delivered],
        receipt: nil, messageId: "old-message")
    ]
    var other = job
    other.space = "another"
    other.files = ["/hidden.md"]
    var space = Space(
      id: "s", name: "事项", goal: "", project: "", time: job.time, files: ["/imports/report.md"])
    space.starred = [delivered]
    space.hiddenFiles = [copy]
    var catalog = SpaceMaterials(space: space, tasks: [job, other])
    let listed = catalog.items()
    precondition(Set(listed.map(\.path)) == [delivered, source, older, "/imports/report.md"])
    precondition(catalog.items(source: .imports).map(\.path) == ["/imports/report.md"])
    precondition(catalog.items(source: .starred).map(\.messageID) == ["current-message"])
    precondition(catalog.items(source: .tasks, kind: .document).map(\.path) == [delivered, older])
    precondition(catalog.items(kind: .video).isEmpty)
    precondition(catalog.items(showAll: true).count == 6)
    precondition(catalog.groups(listed, by: .task).count == 2)
    let weeks = catalog.groups(listed, by: .time, now: now)
    precondition(weeks.map(\.title) == ["本周", "更早"])
    precondition(weeks.last?.items.map(\.messageID) == ["old-message"])
    space.retained = [old]
    catalog = SpaceMaterials(space: space, tasks: [job])
    precondition(catalog.items().last?.path == old)
    precondition(catalog.items().last?.isReceipt == true)
    print(
      "PASS space isolation, imported and starred filters, hidden files, week grouping, history")
    let screenshot = "/work/evidence.png"
    let picture = "/work/photo.png"
    let video = "/work/evidence.mp4"
    let link = "https://example.org/presentation?id=1"
    job.files = [screenshot, picture, source, link]
    job.evidence = [screenshot, video, video]
    job.versions?[0].evidence = [older]
    space.retained = [screenshot]
    space.fileTimes = ["/imports/report.md": job.time - 2 * week]
    catalog = SpaceMaterials(space: space, tasks: [job])
    precondition(job.deliveries == [picture, source, link])
    precondition(job.orderedFiles == [picture, source, link, screenshot, video])
    precondition(catalog.items(kind: .webpage).map(\.path) == [link])
    precondition(catalog.items(kind: .image).map(\.path) == [picture, screenshot])
    precondition(catalog.items(kind: .video, showAll: true).map(\.path) == [video])
    precondition(catalog.items(kind: .document).map(\.path).contains(older) == false)
    let byTime = catalog.groups(catalog.items(source: .imports), by: .time, now: now)
    precondition(byTime.map(\.title) == ["更早"])
    precondition(SpaceMaterials.Kind.of("表.CsV") == .spreadsheet)
    precondition(SpaceMaterials.Kind.of("音频.m4a") == .audio)
    precondition(SpaceMaterials.Kind.of("script.swift") == .other)
    precondition(SpaceMaterials.webURL("file:///local") == nil)
    precondition(SpaceMaterials.webURL("javascript:alert()") == nil)
    print("PASS evidence roles, retained files, all 7 file types, links, import timestamps")
    space.hiddenFiles = [video]
    space.starred = [picture]
    space.retained = [screenshot]
    catalog = SpaceMaterials(space: space, tasks: [job])
    let batch = catalog.items(showAll: true).filter {
      [picture, screenshot, video].contains($0.path)
    }
    typealias Change = SpaceMaterials.Change
    precondition(Change.starFiles.paths(in: batch) == [screenshot])
    precondition(Change.unstarFiles.paths(in: batch) == [picture])
    precondition(Change.hideFiles.paths(in: batch) == [picture, screenshot])
    precondition(Change.unhideFiles.paths(in: batch) == [video])
    precondition(Change.retainFiles.paths(in: batch) == [picture])
    precondition(Change.releaseFiles.paths(in: batch) == [screenshot])
    precondition(catalog.files.count == catalog.items(showAll: true).count)
    precondition(catalog.files.count > catalog.items().count)
    print("PASS mixed selection, change scopes, badge count")
  }
}
