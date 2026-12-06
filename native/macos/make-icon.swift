// Renders the app icon with AppKit drawing — no image tooling to install.
// Usage: make-icon <output.png>   (1024×1024)

import AppKit

let target = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "icon-1024.png"
let side: CGFloat = 1024
let canvas = NSImage(size: NSSize(width: side, height: side))

canvas.lockFocus()

let plate = NSBezierPath(
    roundedRect: NSRect(x: 32, y: 32, width: side - 64, height: side - 64),
    xRadius: 210,
    yRadius: 210
)
let background = NSGradient(colors: [
    NSColor(srgbRed: 0.04, green: 0.07, blue: 0.15, alpha: 1),
    NSColor(srgbRed: 0.09, green: 0.15, blue: 0.30, alpha: 1),
])!
background.draw(in: plate, angle: -90)

let mint = NSColor(srgbRed: 0.31, green: 0.89, blue: 0.69, alpha: 1)
mint.setStroke()

let chevron = NSBezierPath()
chevron.lineWidth = 48
chevron.lineCapStyle = .round
chevron.lineJoinStyle = .round
chevron.move(to: NSPoint(x: 320, y: 620))
chevron.line(to: NSPoint(x: 500, y: 512))
chevron.line(to: NSPoint(x: 320, y: 404))
chevron.stroke()

let underscore = NSBezierPath()
underscore.lineWidth = 48
underscore.lineCapStyle = .round
underscore.move(to: NSPoint(x: 590, y: 404))
underscore.line(to: NSPoint(x: 736, y: 404))
underscore.stroke()

canvas.unlockFocus()

guard
    let tiff = canvas.tiffRepresentation,
    let bitmap = NSBitmapImageRep(data: tiff),
    let png = bitmap.representation(using: .png, properties: [:])
else {
    FileHandle.standardError.write(Data("make-icon: could not render the icon\n".utf8))
    exit(1)
}

do {
    try png.write(to: URL(fileURLWithPath: target))
    print("make-icon: wrote \(target)")
} catch {
    FileHandle.standardError.write(Data("make-icon: \(error)\n".utf8))
    exit(1)
}
