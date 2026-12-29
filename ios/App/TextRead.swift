import UIKit
import Vision

/// 1.78 (88, 93): the words on a photo and where they stand, read on the iPhone itself by Apple's Vision. The photo stays on the
/// phone and it works without internet. What the words mean is worked out in the page (label178.js, camnum178.js).
enum TextRead {
    private static let work = DispatchQueue(label: "gymday.text", qos: .userInitiated)

    /// The answer, on the main thread: {"w":…,"h":…,"words":[{"t":"Protein","q":[x0,y0,…x3,y3]}]} with the corners in reading order, top left
    /// first, or {"err":"picture" | "failed"}.
    static func read(_ dataUrl: String, done: @escaping (String) -> Void) {
        work.async {
            let json = answer(dataUrl)
            DispatchQueue.main.async { done(json) }
        }
    }

    static func err(_ why: String) -> String { return "{\"err\":\"\(why)\"}" }

    /// The picture of a "data:image/…;base64,…" address.
    static func picture(_ dataUrl: String) -> CGImage? {
        guard dataUrl.hasPrefix("data:image/"), let i = dataUrl.firstIndex(of: ","), let d = Data(base64Encoded: String(dataUrl[dataUrl.index(after: i)...])),
              let img = UIImage(data: d)?.cgImage, img.width >= 8, img.height >= 8 else { return nil }
        return img
    }

    private static func answer(_ dataUrl: String) -> String {
        guard let img = picture(dataUrl) else { return err("picture") }
        let w = Double(img.width), h = Double(img.height)
        let rq = VNRecognizeTextRequest()
        rq.recognitionLevel = .accurate
        rq.usesLanguageCorrection = false          // numbers and short words: nothing may be "put right"
        rq.recognitionLanguages = ["en-US"]
        rq.minimumTextHeight = 0.006               // a label's small print (Apple's own limit is 1/32 of the picture)
        do { try VNImageRequestHandler(cgImage: img, options: [:]).perform([rq]) } catch { return err("failed") }
        var words: [[String: Any]] = []
        for o in rq.results ?? [] {
            guard let c = o.topCandidates(1).first else { continue }
            for r in pieces(c.string) {
                guard let b = try? c.boundingBox(for: r) else { continue }
                let q = [b.topLeft, b.topRight, b.bottomRight, b.bottomLeft].flatMap { p in [(Double(p.x) * w).rounded(), ((1 - Double(p.y)) * h).rounded()] }
                words.append(["t": String(c.string[r]), "q": q])
            }
            if words.count >= 1500 { break }
        }
        guard let d = try? JSONSerialization.data(withJSONObject: ["w": img.width, "h": img.height, "words": words] as [String: Any]), let s = String(data: d, encoding: .utf8) else { return err("failed") }
        return s
    }

    /// The words of a line: what stands between spaces.
    static func pieces(_ s: String) -> [Range<String.Index>] {
        var out: [Range<String.Index>] = [], at = s.startIndex
        while at < s.endIndex {
            if s[at].isWhitespace { at = s.index(after: at); continue }
            var to = at
            while to < s.endIndex, !s[to].isWhitespace { to = s.index(after: to) }
            out.append(at..<to)
            at = to
        }
        return out
    }
}
