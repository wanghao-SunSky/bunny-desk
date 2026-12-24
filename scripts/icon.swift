import AppKit
import SwiftUI

@main struct Icon {
  @MainActor static func main() throws {
    for points in [16, 32, 128, 256, 512] {
      for scale in [1, 2] {
        let side = CGFloat(points * scale)
        let view = ZStack {
          RoundedRectangle(cornerRadius: side * 0.19, style: .continuous).fill(
            LinearGradient(
              colors: [Color.white, Color(red: 0.84, green: 0.92, blue: 1)], startPoint: .top,
              endPoint: .bottomTrailing)
          ).frame(width: side * 0.84, height: side * 0.84).shadow(
            color: .black.opacity(0.18), radius: side * 0.016, y: side * 0.016)
          BunnyAvatar().frame(width: side * 0.66, height: side * 0.69).offset(y: side * 0.045)
        }.frame(width: side, height: side)
        let name = "icon_\(points)x\(points)" + (scale == 2 ? "@2x" : "") + ".png"
        let image = ImageRenderer(content: view).cgImage!
        let bitmap = NSBitmapImageRep(cgImage: image)
        try bitmap.representation(using: .png, properties: [:])!.write(
          to: URL(fileURLWithPath: CommandLine.arguments[1]).appendingPathComponent(name))
      }
    }
  }
}
