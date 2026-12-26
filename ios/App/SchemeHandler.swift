import Foundation
import WebKit

/// Serves the page from inside the app at gymday-app://localhost/ (a proper web address, so the page's storage, fetches and
/// images behave as in a browser), and answers the page's one call that must come back at once: a stored photo. 1.59.1: byte
/// ranges for the exercise clips.
final class SchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "gymday-app"

    private let root: URL? = Bundle.main.url(forResource: "www", withExtension: nil)

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else {
            task.didFailWithError(URLError(.badURL))
            return
        }
        var path = url.path
        if path.isEmpty || path == "/" { path = "/index.html" }

        if path.hasPrefix("/__photo/") {
            let id = String(path.dropFirst("/__photo/".count))
            let s = Files.shared.loadPhoto(id: id)
            respond(task, url, s.isEmpty ? 404 : 200, Data(s.utf8), "text/plain; charset=utf-8")
            return
        }

        guard let root = root else {
            respond(task, url, 404, Data(), "text/plain")
            return
        }
        let file = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL
        guard file.path.hasPrefix(root.standardizedFileURL.path + "/") else {
            respond(task, url, 404, Data("Not found".utf8), "text/plain")
            return
        }
        let type = Self.type(of: file.pathExtension.lowercased())
        // 1.59.1: the exercise clips (media/v/*.mp4) are served as a web server serves video, with byte ranges (206 Partial
        // Content), so the player can read the start, jump to the end for the index and come back to loop (as AssetRange.java)
        if let h = task.request.value(forHTTPHeaderField: "Range"), let len = Self.length(file), let r = Self.range(h, len) {
            guard r.lowerBound >= 0 else {
                respond(task, url, 416, Data(), type, ["Content-Range": "bytes */\(len)"])
                return
            }
            if let fh = try? FileHandle(forReadingFrom: file) {
                defer { try? fh.close() }
                if (try? fh.seek(toOffset: UInt64(r.lowerBound))) != nil, let part = try? fh.read(upToCount: Int(r.upperBound - r.lowerBound + 1)),
                   part.count == Int(r.upperBound - r.lowerBound + 1) {
                    respond(task, url, 206, part, type, ["Content-Range": "bytes \(r.lowerBound)-\(r.upperBound)/\(len)"])
                    return
                }
            }
        }
        guard let data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
            respond(task, url, 404, Data("Not found".utf8), "text/plain")
            return
        }
        respond(task, url, 200, data, type)
    }

    static func length(_ file: URL) -> Int64? {
        guard let v = try? file.resourceValues(forKeys: [.fileSizeKey, .isRegularFileKey]), v.isRegularFile == true, let n = v.fileSize else { return nil }
        return Int64(n)
    }

    /// The bytes a Range header asks for in a file of len bytes (inclusive); nil = the whole file (no range, several ranges or
    /// another unit); a range starting at -1 = it can't be met (416). As AssetRange.rangeOf on Android.
    static func range(_ header: String, _ len: Int64) -> ClosedRange<Int64>? {
        let h = header.trimmingCharacters(in: .whitespaces)
        guard h.hasPrefix("bytes="), !h.contains(",") else { return nil }
        let spec = h.dropFirst(6)
        guard let dash = spec.firstIndex(of: "-") else { return nil }
        let a = String(spec[spec.startIndex..<dash]), b = String(spec[spec.index(after: dash)...])
        guard a.allSatisfy({ $0.isASCII && $0.isNumber }), b.allSatisfy({ $0.isASCII && $0.isNumber }) else { return nil }
        let bad: ClosedRange<Int64> = -1 ... -1
        var start: Int64, end: Int64
        if a.isEmpty {          // the last n bytes
            guard let n = Int64(b) else { return nil }
            if n <= 0 { return bad }
            start = Swift.max(0, len - n)
            end = len - 1
        } else {
            guard let s = Int64(a) else { return nil }
            start = s
            end = b.isEmpty ? len - 1 : Swift.min(Int64(b) ?? (len - 1), len - 1)
        }
        if start >= len || end < start { return bad }
        return start ... end
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        // every answer is given at once in start, so there is nothing left to stop
    }

    private func respond(_ task: WKURLSchemeTask, _ url: URL, _ code: Int, _ data: Data, _ type: String, _ more: [String: String] = [:]) {
        var headers = ["Content-Type": type, "Content-Length": String(data.count), "Cache-Control": "no-cache", "Access-Control-Allow-Origin": "*",
                       "Accept-Ranges": "bytes"]
        for (k, v) in more { headers[k] = v }
        guard let r = HTTPURLResponse(url: url, statusCode: code, httpVersion: "HTTP/1.1", headerFields: headers) else {
            task.didFailWithError(URLError(.cannotParseResponse))
            return
        }
        task.didReceive(r)
        task.didReceive(data)
        task.didFinish()
    }

    static func type(of ext: String) -> String {
        switch ext {
        case "html", "htm": return "text/html; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "webp": return "image/webp"
        case "gif": return "image/gif"
        case "ico": return "image/x-icon"
        case "woff2": return "font/woff2"
        case "woff": return "font/woff"
        case "ttf": return "font/ttf"
        case "mp3": return "audio/mpeg"
        case "mp4": return "video/mp4"
        case "txt": return "text/plain; charset=utf-8"
        default: return "application/octet-stream"
        }
    }
}
