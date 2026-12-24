import AppKit
import SwiftUI

@MainActor final class ReplyStream: ObservableObject {
  @Published var text = ""
}

@MainActor final class Store: ObservableObject {
  @Published var state = Snapshot()
  @Published var matches: [SearchHit] = []
  private var query = ""
  func search(_ text: String) {
    query = text
    matches = []
    if text.isEmpty { return }
    if let data = try? JSONSerialization.data(withJSONObject: ["kind": "search", "text": text]) {
      write(data + Data([10]))
    }
  }
  @Published var online = false
  @Published var error = ""
  static let shared = Store()
  let stream = ReplyStream()
  private var process: Process?
  private var pipe: Pipe?
  private var quitting = false
  private var restarts = 0
  private var awaiting: [String: Data] = [:]
  private let writes = DispatchQueue(label: "desk.writer")
  init() { start() }
  func start() {
    guard process == nil, !quitting else { return }
    let env = ProcessInfo.processInfo.environment
    let home = FileManager.default.homeDirectoryForCurrentUser.path
    let paths = [
      Bundle.main.bundleURL.appendingPathComponent("Contents/Helpers").path,
      home + "/.local/share/node-arm64/bin", "/usr/local/opt/node@22/bin",
      "/opt/homebrew/opt/node@22/bin", "/opt/homebrew/bin", "/usr/local/bin", home + "/.local/bin",
      "/usr/bin", "/bin", "/usr/sbin", "/sbin",
    ]
    guard
      let node = paths.map({ $0 + "/node" }).first(where: {
        FileManager.default.isExecutableFile(atPath: $0)
      })
    else {
      error = "未找到 Node.js 22 或更新版本"
      return
    }
    let bundled = Bundle.main.resourceURL!.appendingPathComponent("Runtime/main.mjs")
    let runtime =
      FileManager.default.fileExists(atPath: bundled.path)
      ? bundled
      : URL(fileURLWithPath: FileManager.default.currentDirectoryPath).appendingPathComponent(
        "Runtime/main.mjs")
    let data = env["BUNNY_DESK_PROFILE"] ?? home + "/Library/Application Support/BunnyDesk"
    let input = Pipe()
    let output = Pipe()
    let p = Process()
    do {
      try FileManager.default.createDirectory(
        atPath: data, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
      p.executableURL = URL(fileURLWithPath: node)
      p.arguments = ["--no-warnings", runtime.path, data]
      p.currentDirectoryURL = URL(fileURLWithPath: data)
      var child = env
      child["PATH"] = ([home + "/.local/bin"] + paths + [env["PATH"] ?? ""]).joined(separator: ":")
      p.environment = child
      p.standardInput = input
      p.standardOutput = output
      p.standardError = FileHandle.nullDevice
      process = p
      pipe = input
      p.terminationHandler = { [weak self] proc in
        Task { @MainActor in self?.ended(proc) }
      }
      try p.run()
      let handle = output.fileHandleForReading
      DispatchQueue.global(qos: .userInitiated).async { [weak self] in
        var buffer = Data()
        while true {
          let chunk = handle.availableData
          if chunk.isEmpty { break }
          buffer.append(chunk)
          while let end = buffer.firstIndex(of: 10) {
            let body = Data(buffer[..<end])
            buffer.removeSubrange(...end)
            do {
              let event = try JSONDecoder().decode(Envelope.self, from: body)
              DispatchQueue.main.async { [weak self] in self?.receive(event, from: p) }
            } catch {
              DispatchQueue.main.async { [weak self] in
                self?.error = "工作台数据读取失败，" + error.localizedDescription
              }
            }
          }
        }
      }
    } catch {
      process = nil
      self.error = error.localizedDescription
    }
  }
  private struct Envelope: Decodable {
    var snapshot: Snapshot?
    var matches: [SearchHit]?
    var query: String?
    var error: String?
    var ack: String?
    struct Preview: Decodable {
      let id: String
      let text: String
    }
    var preview: Preview?
  }
  private func receive(_ event: Envelope, from p: Process) {
    guard process === p else { return }
    if let hits = event.matches, event.query == query {
      matches = hits
      return
    }
    if let id = event.ack {
      awaiting.removeValue(forKey: id)
      error = ""
    }
    if let value = event.error { error = value }
    if let preview = event.preview, preview.id == state.planning?.id { stream.text = preview.text }
    if let snapshot = event.snapshot {
      if snapshot.planning?.id != state.planning?.id { stream.text = "" }
      state = snapshot
      if !online {
        online = true
        for data in awaiting.values { write(data) }
      }
    }
  }
  private func ended(_ proc: Process) {
    guard process === proc else { return }
    online = false
    process = nil
    pipe = nil
    if !quitting {
      restarts += 1
      if restarts <= 2 {
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { self.start() }
      } else {
        error = "调度服务已停止，请重新打开 Bunny Desk。"
      }
    }
  }
  private func write(_ data: Data) {
    guard let handle = pipe?.fileHandleForWriting else { return }
    writes.async { try? handle.write(contentsOf: data) }
  }
  private func post(_ input: [String: Any]) {
    let key = UUID().uuidString
    var fields = input
    fields["key"] = key
    do {
      let data = try JSONSerialization.data(withJSONObject: fields) + Data([10])
      awaiting[key] = data
      if online { write(data) } else { start() }
    } catch { self.error = error.localizedDescription }
  }
  func send(_ text: String, space: String?, files: [String]) {
    post(["kind": "send", "text": text, "space": space ?? "", "files": files])
  }
  func action(_ kind: String, id: String) { post(["kind": kind, "id": id]) }
  func setSpace(_ kind: String, id: String, value: Any) {
    post(["kind": kind, "id": id, "value": value])
  }
  func save(_ settings: Preferences) { encode("settings", settings) }
  func upsert(_ space: Space) { encode("space", space) }
  private func encode<T: Encodable>(_ kind: String, _ payload: T) {
    do {
      post([
        "kind": kind,
        "value": try JSONSerialization.jsonObject(with: JSONEncoder().encode(payload)),
      ])
    } catch { self.error = error.localizedDescription }
  }
  func shutdown() {
    quitting = true
    if let input = pipe?.fileHandleForWriting { writes.sync { try? input.close() } }
  }
}
