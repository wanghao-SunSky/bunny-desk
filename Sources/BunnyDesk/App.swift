import AppKit
import SwiftUI

@MainActor final class Delegate: NSObject, NSApplicationDelegate {
  private var dock: BunnyDockController?
  func applicationDidFinishLaunching(_ notification: Notification) {
    signal(SIGPIPE, SIG_IGN)
    dock = BunnyDockController(.shared)
    NSApp.setActivationPolicy(.regular)
    NSApp.activate(ignoringOtherApps: true)
  }
  func applicationWillTerminate(_ notification: Notification) { Store.shared.shutdown() }
  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool
  {
    if !flag {
      sender.windows.first(where: { $0.identifier?.rawValue.contains("desk") == true })?
        .makeKeyAndOrderFront(nil)
    }
    return true
  }
}
@main struct BunnyDeskApp: App {
  @NSApplicationDelegateAdaptor(Delegate.self) var delegate
  @StateObject private var store = Store.shared
  var body: some Scene {
    Window("Bunny Desk", id: "desk") {
      Workbench(store: store).id(store.generation).disabled(store.changingProfile).frame(
        minWidth: 940, minHeight: 610
      ).preferredColorScheme(.light)
    }.defaultSize(width: 1190, height: 778).windowStyle(.hiddenTitleBar)
  }
}
