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
  var source: ReplySource?
  var taskIds: [String]?
  var replyTo: String?
  var reaction: String?
  var unread: Bool?
  var deliveryState: String?
  var deliveryError: String?
  var connectionFailed: Bool?
  var connectionIssueFor: String?
}
struct ReplySource: Codable {
  var kind: String
  var model: String?
  var routineId: String?
  var providerTurn: String?
  var turn: String?
  var firstMs: Double?
  var totalMs: Double?
  var rounds: Int?
  struct Call: Codable, Identifiable {
    var id: String
    var startedMs: Double
    var elapsedMs: Double?
    var firstMs: Double?
  }
  struct Tokens: Codable {
    var input: Int
    var output: Int
    var cached: Int?
  }
  var timings: [Call]?
  var usage: Tokens?
}
struct Space: Equatable, Codable, Identifiable {
  var id: String
  var name: String
  var goal: String
  var project: String
  var time: Double
  var files: [String]
  var projects: [String]?
  var pinned: Bool?
  var status: String?
  var nativeId: String?
  var fileTimes: [String: Double]?
  var starred: [String]?
  var hiddenFiles: [String]?
  var retained: [String]?
  var folder: String?
  var brief: String?
  var suggestions: [String]?
}
struct JobVersion: Equatable, Codable, Identifiable {
  var id: String
  var time: Double
  var prompt: String
  var result: String
  var files: [String]
  var outputPaths: [String]?
  var receipt: String?
  var messageId: String?
  var evidence: [String]?
  var execution: ExecutionInfo?
  var cwd: String?
  var agent: String?
  var startedAt: Double?
  var state: String?
  var events: [ToolEvent]?
  var activity: [Activity]?
}
struct ExecutionInfo: Equatable, Codable {
  var custom: Bool
  var permission: String
  var requestedModel: String?
  var reportedModel: String?
  var writable: Bool?
  var tools: [String]
  var approvalRequired: Bool
  var approvedAt: Double?
  var defaultWritable: Bool?
  var command: String?
  var argumentCount: Int?
  var optionNames: [String]?
  var promptArgument: Bool?
}

struct Job: Equatable, Codable, Identifiable {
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
  var events: [ToolEvent]?
  var reportBack: Bool?
  var approvalTicket: String?
  var outputPaths: [String]?
  var receipt: String?
  var messageId: String?
  var requestId: String?
  var versions: [JobVersion]?
  var evidence: [String]?
  var cwd: String?
  var turn: String?
  var instruction: String?
  var completion: String?
  var stalled: String?
  var returning: Bool?
  var reportError: String?
  var nativeTurn: String?
  var nativeState: String?
  var native: Bool?
  var ignored: Bool?
  var continuing: String?
  var predecessor: String?
  var successor: String?
  var execution: ExecutionInfo?
}
struct ToolEvent: Equatable, Codable, Identifiable {
  var id: String
  var time: Double
  var finishedAt: Double?
  var kind: String
  var stage: String
  var detail: String
  var exitCode: Int?
  var status: String?
  var name: String {
    switch kind {
    case "command_execution": return "命令"
    case "file_change": return "文件修改"
    case "web_search": return "搜索"
    case "mcp_tool_call": return "工具调用"
    default: return kind
    }
  }
}
struct Activity: Equatable, Codable, Identifiable {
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
  var permission: String?
  var enabledTools: [String]?
  var workerSearch: Bool?
  var showEvents: Bool?
  var notifyWhenReady: Bool?
  var showDock: Bool?
  var compactMessages: Bool?
  var writable = false
  var parallel = 3
  var directory = ""
}
struct Snapshot: Codable {
  struct Unread: Codable, Identifiable {
    var id: String
    var space: String?
  }
  var unread: [Unread]?
  var messages: [Chat] = []
  var spaces: [Space] = []
  var tasks: [Job] = []
  var settings = Preferences()
  var thinking = false
  var planning: Planning?
  var conversation: String?
  var history: [PastChat]?
  var focusMessage: String?
  var backgroundTurn: String?
  var engineRoot: String?
  var coordinatorError: String?
  var question: BunnyQuestion?
  var questionConversation: String?
  var routineConversation: String?
  var profileBusy: Bool?
  var routineApproval: RoutineApproval?
  var memory: [MemoryItem]?
  var memoryScope: String?
  var schedule: [Routine]?
  var tools: ToolInventory?
  var backups: [DeskBackup]?
}
struct DeskBackup: Codable, Identifiable {
  var id: String
  var time: Double
  var tasks: Int
  var spaces: Int
  var messages: Int
  var conversations: Int
  var action: String
}
struct PastChat: Codable, Identifiable {
  var archived: Bool?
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

struct BunnyQuestion: Codable, Identifiable {
  var id: String
  var schemaVersion: Int
  var space: String?
  var subject: String?
  var title: String?
  var steps: [Step]
  struct Step: Codable, Identifiable {
    var id: String
    var question: String
    var options: [Option]
    var selectionMode: Int?
    var allowOther: Bool?
    var header: String?
    struct Option: Codable, Identifiable {
      var id: String
      var label: String
      var description: String?
      var recommended: Bool?
    }
  }
}

struct MemoryItem: Codable, Identifiable {
  var id: String
  var type: String
  var content: String
  var updated: String?
  var status: String?
}
struct RoutineApproval: Codable, Identifiable {
  var space: String?
  var id: String
  var action: String
  var name: String
  var enabled: Bool
  var prompt: String
  var schedule: Routine.Timing
}

struct Routine: Codable, Identifiable {
  var space: String?
  var id: String { cronId }
  var cronId: String
  var name: String
  var prompt: String
  var enabled: Bool
  var schedule: Timing
  var nextRunAtMs: Double?
  var consumedAtMs: Double?
  var runs: [Run]
  struct Timing: Codable {
    var kind: String
    var expression: String?
    var runAtMs: Double?
    var timezone: String?
  }
  struct Run: Codable, Identifiable {
    var id: String { runId }
    var runId: String
    var sessionId: String?
    var createdAtMs: Double
    var status: String
    var error: String?
  }
}
extension Job {
  var needsAttention: Bool {
    if successor != nil { return false }
    return state == "approval" || state == "waiting_answer"
      || (["failed", "interrupted", "review_failed"].contains(state) && ignored != true)
  }
  var inProgress: Bool { ["queued", "running", "review"].contains(state) }
  var isFinished: Bool { !needsAttention && !inProgress }
  var canContinue: Bool {
    !["cancelled", "taken_over"].contains(state) && successor == nil && continuing == nil
      && !inProgress && state != "approval" && state != "waiting_answer"
  }
}

struct ToolInventory: Codable {
  struct Agent: Codable, Identifiable {
    let name: String
    let path: String?
    var id: String { name }

    var preset: (title: String, arguments: [String]) {
      switch name {
      case "codex": return ("Codex", [])
      case "claude": return ("Claude Code", ["-p", "{prompt}"])
      case "agy": return ("Gemini · agy", ["--sandbox", "--print", "{prompt}"])
      case "gemini": return ("Gemini CLI", ["--sandbox", "-p", "{prompt}"])
      case "opencode": return ("OpenCode", ["run", "{prompt}"])
      default: return (name, [])
      }
    }
  }

  struct Server: Codable, Identifiable {
    let name: String
    let enabled: Bool
    var id: String { name }
  }

  let agents: [Agent]
  let servers: [Server]
  let error: String?
}
