import Foundation
import Vision
import CoreImage
import AppKit

// usage: sprite <in.jpg> <out.png> <faceTargetPx> <upscale>
let a = CommandLine.arguments
let inURL = URL(fileURLWithPath: a[1]), outURL = URL(fileURLWithPath: a[2])
let target = Double(a[3]) ?? 80, up = Int(a[4]) ?? 3
guard let img = CIImage(contentsOf: inURL, options: [.applyOrientationProperty: true]) else { print("load fail"); exit(1) }
let ctx = CIContext()
guard let cg = ctx.createCGImage(img, from: img.extent) else { exit(1) }
let W = Double(cg.width), H = Double(cg.height)

let faceReq = VNDetectFaceRectanglesRequest()
let segReq = VNGeneratePersonSegmentationRequest(); segReq.qualityLevel = .accurate
segReq.outputPixelFormat = kCVPixelFormatType_OneComponent8
let handler = VNImageRequestHandler(cgImage: cg, options: [:])
try handler.perform([faceReq, segReq])
let faces = (faceReq.results ?? []).filter { $0.confidence > 0.6 && $0.boundingBox.width * W > 60 }
if faces.isEmpty { print("NOFACE"); exit(2) }
// face rects in pixel coords (Vision origin bottom-left -> CI coords are bottom-left too)
let rects = faces.map { CGRect(x: $0.boundingBox.minX * W, y: $0.boundingBox.minY * H, width: $0.boundingBox.width * W, height: $0.boundingBox.height * H) }
var u = rects[0]; for r in rects.dropFirst() { u = u.union(r) }
let fw = rects.map { Double($0.width) }.reduce(0, +) / Double(rects.count)
// head + shoulders: extend up 0.7 face, down 1.3 face, sides 0.8 face
var crop = CGRect(x: u.minX - fw * 0.8, y: u.minY - fw * 1.3, width: u.width + fw * 1.6, height: u.height + fw * 2.0)
crop = crop.intersection(CGRect(x: 0, y: 0, width: W, height: H)).integral

var out = img
if let mask = segReq.results?.first?.pixelBuffer {
  var m = CIImage(cvPixelBuffer: mask)
  m = m.transformed(by: CGAffineTransform(scaleX: W / m.extent.width, y: H / m.extent.height))
  // soften the mask edge a bit, then harden after pixelation
  out = img.applyingFilter("CIBlendWithMask", parameters: [kCIInputBackgroundImageKey: CIImage.empty(), kCIInputMaskImageKey: m])
}
out = out.cropped(to: crop).transformed(by: CGAffineTransform(translationX: -crop.minX, y: -crop.minY))
// downscale so a face is ~target px wide
let s = target / fw
let small = out.applyingFilter("CILanczosScaleTransform", parameters: [kCIInputScaleKey: s, kCIInputAspectRatioKey: 1.0])
let sw = Int(small.extent.width.rounded(.down)), sh = Int(small.extent.height.rounded(.down))
guard let smallCG = ctx.createCGImage(small, from: CGRect(x: 0, y: 0, width: sw, height: sh)) else { exit(1) }
// hard alpha (pixel-art edges) + slight warm/pink tint is done in the draw below
let cs = CGColorSpaceCreateDeviceRGB()
let bm = CGContext(data: nil, width: sw, height: sh, bitsPerComponent: 8, bytesPerRow: sw * 4, space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
bm.draw(smallCG, in: CGRect(x: 0, y: 0, width: sw, height: sh))
let p = bm.data!.bindMemory(to: UInt8.self, capacity: sw * sh * 4)
for i in 0..<(sw * sh) {
  let o = i * 4; let al = p[o + 3]
  if al < 110 { p[o] = 0; p[o+1] = 0; p[o+2] = 0; p[o+3] = 0; continue }
  // un-premultiply, quantize to 5 bits/channel for a retro look, full alpha
  let f = 255.0 / Double(al)
  for c in 0..<3 { var v = Double(p[o + c]) * f; v = (v / 8).rounded() * 8; p[o + c] = UInt8(min(255, max(0, v))) }
  p[o + 3] = 255
}
let px = bm.makeImage()!
// upscale with nearest neighbor
let ow = sw * up, oh = sh * up
let big = CGContext(data: nil, width: ow, height: oh, bitsPerComponent: 8, bytesPerRow: ow * 4, space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
big.interpolationQuality = .none
big.draw(px, in: CGRect(x: 0, y: 0, width: ow, height: oh))
let rep = NSBitmapImageRep(cgImage: big.makeImage()!)
try rep.representation(using: .png, properties: [:])!.write(to: outURL)
print("faces=\(faces.count) small=\(sw)x\(sh) out=\(ow)x\(oh)")
