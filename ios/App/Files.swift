import Foundation

/// The same files as on Android: the workout data, this device's own sign-in and sync notes ("meta"), and the setup and meal
/// photos, in the app's Application Support folder (which iPhone backs up to iCloud with the rest of the phone). 1.64: the sign-in notes are left out of the backups, as on Android, so a restored or copied backup carries no
/// sign-in; that phone signs in again.
final class Files {
    static let shared = Files()

    let dir: URL
    let photos: URL

    private init() {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        dir = base.appendingPathComponent("GymDay", isDirectory: true)
        photos = dir.appendingPathComponent("photos", isDirectory: true)
        try? FileManager.default.createDirectory(at: photos, withIntermediateDirectories: true)
        Self.keepOut(dir.appendingPathComponent("gymday-meta.json"))          // a file written by an older build too
    }

    private var dataFile: URL { dir.appendingPathComponent("gymday-data.json") }
    private var metaFile: URL { dir.appendingPathComponent("gymday-meta.json") }

    /// 1.78: what changed since the last whole write of the log, one line a save (store.js).
    private var logFile: URL { dir.appendingPathComponent("gymday-log.txt") }
    private let disk = DispatchQueue(label: "app.gymday.disk", qos: .utility)
    private var unread = false

    func loadData() -> String {
        if let s = try? String(contentsOf: dataFile, encoding: .utf8) { return s }
        unread = FileManager.default.fileExists(atPath: dataFile.path)          // 1.78: it is there but can't be read (the phone wasn't unlocked yet): put aside before anything is written over it
        return ""
    }

    /// "?" when it is there but not readable: the page then writes the whole log again (a line it can't understand says so).
    func loadLog() -> String {
        guard FileManager.default.fileExists(atPath: logFile.path) else { return "" }
        guard let d = try? Data(contentsOf: logFile) else { return "?" }
        return String(decoding: d, as: UTF8.self)          // (a line cut off in the middle of a letter is still text; its length gives it away)
    }

    /// One more line of changes, written at once; the wait until it is really on the disk happens beside the page.
    func appendLog(_ line: String) -> Bool {
        let d = Data(line.utf8)
        do {
            if !FileManager.default.fileExists(atPath: logFile.path) { try Data().write(to: logFile) }
            let h = try FileHandle(forWritingTo: logFile)
            try h.seekToEnd()
            try h.write(contentsOf: d)
            disk.async { try? h.synchronize(); try? h.close() }
            return true
        } catch {
            return false
        }
    }

    func clearLog() { try? FileManager.default.removeItem(at: logFile) }
    func loadMeta() -> String { (try? String(contentsOf: metaFile, encoding: .utf8)) ?? "" }

    @discardableResult func saveData(_ json: String) -> Bool {
        if unread {
            unread = false
            let old = dir.appendingPathComponent("gymday-data.unread.json")
            if !FileManager.default.fileExists(atPath: old.path) { try? FileManager.default.moveItem(at: dataFile, to: old) }
        }
        let ok = write(json, to: dataFile)
        if ok { clearLog() }          // 1.78: all of it is in the new file (and its lines name the old one, should the phone stop right here)
        return ok
    }
    @discardableResult func saveMeta(_ json: String) -> Bool {
        let ok = write(json, to: metaFile)
        if ok { Self.keepOut(metaFile) }          // each write makes a new file, so the mark goes on again every time
        return ok
    }

    /// Marks a file as not to be backed up (iCloud, or a computer).
    static func keepOut(_ file: URL) {
        var u = file
        var v = URLResourceValues()
        v.isExcludedFromBackup = true
        try? u.setResourceValues(v)
    }

    private func write(_ s: String, to url: URL) -> Bool {
        do {
            try Data(s.utf8).write(to: url, options: [.atomic])
            return true
        } catch {
            return false
        }
    }

    static func safeId(_ id: String) -> String {
        let s = String(id.unicodeScalars.filter { CharacterSet.alphanumerics.contains($0) && $0.isASCII || $0 == "_" || $0 == "-" })
        return s.isEmpty ? "x" : String(s.prefix(120))
    }

    private func photoFile(_ id: String) -> URL { photos.appendingPathComponent(Self.safeId(id) + ".jpg") }

    /// dataUrl = "data:image/jpeg;base64,…"
    @discardableResult func savePhoto(id: String, dataUrl: String) -> Bool {
        let b64 = dataUrl.firstIndex(of: ",").map { String(dataUrl[dataUrl.index(after: $0)...]) } ?? dataUrl
        guard let d = Data(base64Encoded: b64, options: [.ignoreUnknownCharacters]) else { return false }
        do {
            try d.write(to: photoFile(id), options: [.atomic])
            return true
        } catch {
            return false
        }
    }

    func loadPhoto(id: String) -> String {
        guard let d = try? Data(contentsOf: photoFile(id)) else { return "" }
        return "data:image/jpeg;base64," + d.base64EncodedString()
    }

    func deletePhoto(id: String) {
        try? FileManager.default.removeItem(at: photoFile(id))
    }
}
