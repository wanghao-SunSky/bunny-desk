import AppKit
import SwiftUI

@MainActor final class ReplyStream: ObservableObject {
  @Published var text = ""
}

@MainActor final class Store: ObservableObject {
  private(set) var snapshotVersion: UInt64 = 0
  @Published var state = Snapshot() {
    didSet { snapshotVersion &+= 1 }
  }
  @Published private(set) var modelCheck: ModelCheck?
  private(set) var checkedAt: Double = 0
  @Published private(set) var checkingModel = false
  func checkModel(_ name: String) {
    guard online, !checkingModel else { return }
    checkingModel = true
    post(["kind": "checkModel", "value": name]) { [weak self] _ in self?.checkingModel = false }
  }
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
  @Published var focusTask: String?
  @Published var online = false
  @Published private(set) var changingProfile = false
  @Published private(set) var generation = 0
  private var changingKey: String?
  private var requestedRestart = false
  @Published var error = ""
  static let shared = Store()
  let stream = ReplyStream()
  private var process: Process?
  private var pipe: Pipe?
  private var quitting = false
  private var restarts = 0
  private var awaiting: [String: Data] = [:]
  private var order: [String] = []
  typealias Completion = (String?) -> Void
  private var callbacks = [String: Completion]()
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
    let data = DeskProfile.folder.path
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

      try p.run()
      let handle = output.fileHandleForReading
      DispatchQueue.global(qos: .userInitiated).async { [weak self] in
        var buffer = Data()
        while true {
          let chunk = handle.availableData
          if chunk.isEmpty {
            DispatchQueue.main.async { [weak self] in self?.ended(p) }
            break
          }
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
    var restart: Bool?
    var profileBusy: Bool?
    var modelCheck: ModelCheck?
    var changed: Bool?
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
    if let result = event.modelCheck {
      checkedAt = Date().timeIntervalSince1970 * 1000
      modelCheck = result
    }
    if let id = event.ack {
      if id == changingKey {
        requestedRestart = event.restart == true
        if event.changed == true {
          state = Snapshot()
          matches = []
          stream.text = ""
          generation += 1
        }
        if requestedRestart { online = false } else { changingProfile = false }
        changingKey = nil
      }
      awaiting.removeValue(forKey: id)
      order.removeAll { $0 == id }
      if let callback = callbacks.removeValue(forKey: id) {
        DispatchQueue.main.async { callback(event.error) }
      }
      error = ""
    }
    if event.profileBusy == true { quitting = true }
    if let value = event.error { error = value }
    if let preview = event.preview, preview.id == state.planning?.id { stream.text = preview.text }
    if let snapshot = event.snapshot {
      if snapshot.planning?.id != state.planning?.id { stream.text = "" }
      if let issue = snapshot.messages.last, issue.connectionIssueFor != nil,
        issue.time >= checkedAt
      {
        modelCheck = nil
      }
      state = snapshot
      if !online {
        online = true
        changingProfile = false
        for key in order { if let data = awaiting[key] { write(data) } }
      }
    }
  }
  private func ended(_ proc: Process) {
    guard process === proc else { return }
    online = false
    modelCheck = nil
    checkingModel = false
    process = nil
    pipe = nil
    if let key = changingKey {
      changingKey = nil
      changingProfile = false
      awaiting.removeValue(forKey: key)
      order.removeAll { $0 == key }
      callbacks.removeValue(forKey: key)?("资料操作已中断，请检查备份记录。")
    }
    if !quitting {
      if requestedRestart {
        requestedRestart = false
        restarts = 0
        start()
        return
      }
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
  func post(_ input: [String: Any], completion: Completion? = nil) {
    guard !changingProfile else {
      completion?("正在处理本机资料，请稍候。")
      return
    }
    let key = UUID().uuidString
    var fields = input
    fields["key"] = key
    do {
      let data = try JSONSerialization.data(withJSONObject: fields) + Data([10])
      if input["kind"] as? String == "profileAction" {
        guard online && order.isEmpty else {
          completion?("正在保存，请稍后再试。")
          return
        }
        changingKey = key
        changingProfile = true
      }
      callbacks[key] = completion
      order.append(key)
      awaiting[key] = data
      if online { write(data) } else { start() }
    } catch {
      self.error = error.localizedDescription
      completion?(error.localizedDescription)
    }
  }
  func send(
    _ text: String, space: String?, files: [String], replyTo: String? = nil,
    completion: Completion? = nil
  ) {
    var payload: [String: Any] = [
      "kind": "send", "text": text, "space": space ?? "", "files": files,
    ]
    if let replyTo { payload["replyTo"] = replyTo }
    post(payload, completion: completion)
  }
  func decide(_ kind: String, task: Job) {
    post(["kind": kind, "id": task.id, "ticket": task.approvalTicket ?? ""])
  }
  func action(_ kind: String, id: String) { post(["kind": kind, "id": id]) }
  func setSpace(_ kind: String, id: String, value: Any) {
    post(["kind": kind, "id": id, "value": value])
  }
  func save(_ settings: Preferences, completion: Completion? = nil) {
    encode("settings", settings, completion, conversation: state.conversation)
  }
  func upsert(_ space: Space, completion: Completion? = nil) { encode("space", space, completion) }
  private func encode<T: Encodable>(
    _ kind: String, _ payload: T, _ completion: Completion?, conversation: String? = nil
  ) {
    do {
      var request: [String: Any] = [
        "kind": kind,
        "value": try JSONSerialization.jsonObject(with: JSONEncoder().encode(payload)),
      ]
      request["conversation"] = conversation
      post(request, completion: completion)
    } catch {
      self.error = error.localizedDescription
      completion?(error.localizedDescription)
    }
  }
  func shutdown() {
    quitting = true
    if let input = pipe?.fileHandleForWriting { writes.sync { try? input.close() } }
  }
}
