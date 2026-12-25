import AppKit
import SwiftUI

/// Keep recent pages mounted in independent layout trees. Changing selection only
/// exposes the requested page. Incoming data is applied before a page is shown.
struct PanelHost<Key: Hashable, Input: Equatable, Content: View>: NSViewRepresentable {
  let key: Key
  var visible = true
  let input: Input
  @ViewBuilder let content: () -> Content

  struct Page: View {
    let key: Key
    let content: Content
    let openURL: OpenURLAction
    let enabled: Bool
    let colorScheme: ColorScheme

    var body: some View {
      content.id(key)
        .environment(\.openURL, openURL)
        .environment(\.colorScheme, colorScheme)
        .disabled(!enabled)
        .foregroundStyle(ink)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
  }

  final class Container: NSView {
    struct Entry {
      let key: Key
      let host: NSHostingView<Page>
      let input: Input
    }
    private var pages: [Entry] = []

    func show(
      _ key: Key, visible: Bool, input: Input, enabled: Bool, scheme: ColorScheme,
      makePage: () -> Page
    ) {
      let previous = pages.last?.host
      let page: NSHostingView<Page>
      if let index = pages.firstIndex(where: { $0.key == key }) {
        let prior = pages.remove(at: index)
        page = prior.host
        if prior.input != input
          || page.rootView.enabled != enabled || page.rootView.colorScheme != scheme
        {
          page.rootView = makePage()
        }
      } else if pages.count >= 10 {
        // Recycle the least recently used host. Page.id starts a fresh SwiftUI
        // subtree so text, scroll positions and approvals cannot cross tasks.
        page = pages.removeFirst().host
        page.rootView = makePage()
      } else {
        page = NSHostingView(rootView: makePage())
        page.sizingOptions = []
      }
      pages.append(Entry(key: key, host: page, input: input))
      if previous === page && page.isHidden == !visible { return }

      if let previous, let responder = window?.firstResponder as? NSView,
        responder.isDescendant(of: previous)
          || (responder as? NSTextView)?.delegate.flatMap({ $0 as? NSView })?.isDescendant(
            of: previous) == true
      {
        window?.makeFirstResponder(nil)
      }
      previous?.isHidden = true
      page.frame = bounds
      if page.superview == nil { addSubview(page) }
      page.isHidden = !visible
    }

    override func layout() {
      super.layout()
      if let current = pages.last?.host, current.frame != bounds { current.frame = bounds }
    }
  }

  func makeNSView(context: Context) -> Container { Container() }

  func updateNSView(_ view: Container, context: Context) {
    let env = context.environment
    view.show(key, visible: visible, input: input, enabled: env.isEnabled, scheme: env.colorScheme)
    {
      Page(
        key: key, content: content(), openURL: env.openURL, enabled: env.isEnabled,
        colorScheme: env.colorScheme)
    }
  }
}
