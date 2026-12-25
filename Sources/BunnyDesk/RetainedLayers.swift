import SwiftUI

/// Resize only the visible layer. An obscured reader or workbench keeps its last
/// viewport and scroll state until it becomes visible again.
struct RetainedLayers: Layout {
  let showFirst: Bool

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
      let visible = showFirst ? index == 0 : index != 0
      let size = visible ? bounds.size : (cache[index] ?? bounds.size)
      if isViewport { cache[index] = size }
      subviews[index].place(
        at: bounds.origin, anchor: .topLeading, proposal: ProposedViewSize(size))
    }
  }
}
