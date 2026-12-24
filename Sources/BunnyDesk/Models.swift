import SwiftUI

struct Chat: Codable, Identifiable {
  var id: String
  var role: String
  var text: String
  var time: Double
  var task: String?
  var space: String?
  var relatedSpaces: [String]?
  var files: [String]?
  var conversation: String?
}
struct Space: Codable, Identifiable {
  var id: String
  var name: String
  var goal: String
  var project: String
  var time: Double
  var files: [String]
  var projects: [String]?
  var pinned: Bool?
  var status: String?
}
struct Job: Codable, Identifiable {
  var id: String
  var space: String
  var title: String
  var state: String
  var progress: String
  var result: String
  var time: Double
  var agent: String
  var files: [String]
  var prompt: String
  var startedAt: Double?
  var finishedAt: Double?
  var activity: [Activity]?
}
struct Activity: Codable, Identifiable {
  var text: String
  var time: Double
  var id: String { "\(time) " + text }
}
struct Planning: Codable {
  var id: String
  var phase: String
  var since: Double
  var count: Int
}
struct Preferences: Codable, Equatable {
  var agent = "codex"
  var command = ""
  var arguments: [String] = []
  var model = ""
  var coordinatorModel: String?
  var coordinatorEffort: String?
  var taskEffort: String?
  var writable = false
  var parallel = 3
  var directory = ""
}
struct Snapshot: Codable {
  var messages: [Chat] = []
  var spaces: [Space] = []
  var tasks: [Job] = []
  var settings = Preferences()
  var thinking = false
  var planning: Planning?
  var conversation: String?
  var history: [PastChat]?
  var focusMessage: String?
}
struct PastChat: Codable, Identifiable {
  var id: String
  var title: String
  var time: Double
}

struct SearchHit: Decodable, Identifiable {
  var id: String
  var conversation: String
  var snippet: String
  var time: Double
}
