import SwiftUI

/// Resize only the visible layer. An obscured reader or workbench keeps its last
/// viewport and scroll state until it becomes visible again.
struct RetainedLayers: Layout {
  let selection: Int

  func makeCache(subviews: Subviews) -> [Int: CGSize] { [:] }

  // The default implementation recreates the cache even for a width change.
  func updateCache(_ cache: inout [Int: CGSize], subviews: Subviews) {
    if cache.count > subviews.count {
      cache = cache.filter { subviews.indices.contains($0.key) }
    }
  }

  func sizeThatFits(
    proposal: ProposedViewSize, subviews: Subviews, cache: inout [Int: CGSize]
  ) -> CGSize {
    proposal.replacingUnspecifiedDimensions()
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout [Int: CGSize]
  ) {
    // NSHostingView also probes the minimum and ideal size after placement.
    // Caching those probes would shrink a hidden scroll view and lose its position.
    let isViewport =
      proposal.width?.isFinite == true && proposal.height?.isFinite == true && !bounds.isEmpty
    for index in subviews.indices {
      let visible = index == selection
      let size = visible ? bounds.size : (cache[index] ?? bounds.size)
      if isViewport { cache[index] = size }
      subviews[index].place(
        at: bounds.origin, anchor: .topLeading, proposal: ProposedViewSize(size))
    }
  }
}

// Only clean panes can outlive a dismissal. A visit to a stateful tab or an
// edit ends reuse for this session, even if the user later switches back.
struct PreparedPane<Content: View>: View {
  let presented: Bool
  let delay: Duration
  @ViewBuilder let content: (@escaping () -> Void) -> Content
  @State private var prepared = false

  var body: some View {
    ZStack {
      if presented || prepared {
        content { prepared = false }.opacity(presented ? 1 : 0)
          .allowsHitTesting(presented)
          .accessibilityHidden(!presented)
      }
    }
    .onChange(of: presented, initial: true) { _, open in
      if open { prepared = true }
    }
    .task(id: presented || prepared) {
      guard !presented && !prepared else { return }
      // Mounting the other pane during a burst of clicks can block a frame.
      // Require a quiet interval. Opening this pane cancels the wait.
      do {
        var remaining = delay
        repeat {
          try await Task.sleep(for: remaining)
          guard let event = NSApp.currentEvent, event.timestamp > 0 else { break }
          let elapsed = max(0, ProcessInfo.processInfo.systemUptime - event.timestamp)
          remaining = delay - .seconds(elapsed)
        } while remaining > .zero
      } catch { return }
      prepared = true
    }
  }
}
