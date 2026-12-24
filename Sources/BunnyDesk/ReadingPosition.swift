import AppKit
import SwiftUI

/// Track scrolling separately from document resizing. An incoming message can
/// make the document taller even when the reader has not moved at all.
struct ReadingPosition: NSViewRepresentable {
  var canPin: Bool
  var update: (Bool) -> Void
  final class Marker: NSView {
    var update: ((Bool) -> Void)?
    weak var scroll: NSScrollView?
    var canPin = false
    private var prior: CGRect?
    private var nearBottom: Bool?
    private var queued = false
    override func viewDidMoveToWindow() {
      super.viewDidMoveToWindow()
      NotificationCenter.default.removeObserver(self)
      guard window != nil else { return }
      DispatchQueue.main.async { [weak self] in self?.attach() }
    }
    private func attach() {
      guard window != nil, let scroll = enclosingScrollView else { return }
      self.scroll = scroll
      scroll.contentView.postsBoundsChangedNotifications = true
      scroll.contentView.postsFrameChangedNotifications = true
      NotificationCenter.default.addObserver(
        self, selector: #selector(checkPosition), name: NSView.frameDidChangeNotification,
        object: scroll.contentView)
      NotificationCenter.default.addObserver(
        self, selector: #selector(checkPosition), name: NSView.boundsDidChangeNotification,
        object: scroll.contentView)
      NotificationCenter.default.addObserver(
        self, selector: #selector(checkPosition), name: NSScrollView.didEndLiveScrollNotification,
        object: scroll)
      checkPosition()
    }
    @objc private func checkPosition() {
      guard let scroll, let doc = scroll.documentView else { return }
      let viewport = scroll.contentView.bounds
      let y = viewport.minY
      let end = doc.isFlipped ? doc.bounds.maxY - viewport.maxY : viewport.minY
      let near = end < 48
      let movedUp = prior.map { doc.isFlipped ? y < $0.minY - 1 : y > $0.minY + 1 } ?? false
      let previous = prior
      prior = viewport
      // Only compensate a viewport contraction at the end of the conversation.
      // A scroll between layout and the next run loop cancels the adjustment.
      if let previous, viewport.height < previous.height, canPin,
        nearBottom == true, !movedUp, end > 1, doc.isFlipped
      {
        DispatchQueue.main.async { [weak self, weak scroll] in
          guard let self, let scroll, let doc = scroll.documentView,
            canPin, nearBottom == true, scroll.contentView.bounds == viewport
          else { return }
          let target = max(0, doc.bounds.maxY - viewport.height)
          scroll.contentView.scroll(to: NSPoint(x: viewport.minX, y: target))
          scroll.reflectScrolledClipView(scroll.contentView)
        }
      }
      guard near || movedUp, near != nearBottom else { return }
      nearBottom = near
      guard !queued else { return }
      queued = true
      DispatchQueue.main.async { [weak self] in
        guard let self else { return }
        queued = false
        if let nearBottom { update?(nearBottom) }
      }
    }
  }
  func makeNSView(context: Context) -> Marker {
    let v = Marker()
    v.canPin = canPin
    v.update = update
    return v
  }
  func updateNSView(_ view: Marker, context: Context) {
    view.canPin = canPin
    view.update = update
  }
}
