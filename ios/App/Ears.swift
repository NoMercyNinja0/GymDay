import Foundation
import AVFoundation
import CryptoKit
import Network
import QuartzCore
import UIKit
import Moonshine

/// 1.59.1: GymDay's own listener on iPhone, as on Android (Ears.java, asked for on 16 Dec 2026: "like Claude ... until they
/// click stop or send"): the same model, the same files and checks, the same news for the page.
///
/// GymDay records the microphone itself, so there is no tone and no restarting after pauses: it keeps listening until the
/// person taps Stop or Send (3 minutes at most). The words are worked out on the iPhone by Moonshine, an open-source speech
/// model (MIT licence, github.com/moonshine-ai/moonshine): English "Small Streaming", 123 million parameters, 142 MB. It is
/// downloaded once, the first time the person asks for it, from Moonshine's own server into Application Support (left out of
/// iCloud backups), and each file is checked against the SHA-256 below before it is used. The sound never leaves the iPhone
/// and is never kept. Moonshine's library (ONNX Runtime inside, MIT License) is linked in from Vendor/Moonshine.xcframework
/// (moonshine-swift 0.1.6), and called directly through its C functions, as Ears.java calls them through JNI.
///
/// Listening news goes to the page as window.onSpeech(kind, arg): "ready", "rms" (−2 to 12), "partial" (a JSON list: the
/// words of the stretch still being spoken), "segment" ({"list": [...], "conf": []}: a finished stretch), "end" (Stop or Send:
/// everything is in), "final" (one stretch only, for a set said aloud), "error" and "cancel". Download news goes to
/// window.onEars: "dl", "done", "error" ({"code", "msg"}), "removed". While the model is loading (about a second) the sound is
/// kept and worked through as soon as it is ready, so nothing said at the start is lost. The model stays loaded for 3 minutes
/// after the last use, then its memory is given back (sooner when iOS is short of memory).
final class Ears {
    static let shared = Ears()
    typealias Out = (_ kind: String, _ arg: String) -> Void

    /// Where the news goes (the Bridge sets these); always called on the main thread.
    var speechOut: Out = { _, _ in }
    var earsOut: Out = { _, _ in }

    struct Line {
        let id: UInt64
        let text: String
        let done: Bool
    }

    // ----- the model: the same files and checks as Ears.java -----
    static let model = "small-streaming-en"
    static let base = "https://download.moonshine.ai/model/small-streaming-en/quantized_26_08_21/"
    static let files = ["adapter.ort", "cross_kv.ort", "decoder_kv.ort", "encoder.ort", "frontend.model.ort", "frontend.weights.ort",
                        "streaming_config.json", "tokenizer.bin"]
    static let sizes: [Int64] = [2870368, 5356536, 81878600, 44148576, 26944, 7769464, 512, 249974]
    static let sums = [
        "c665f742364febad597cc9ac1e0b341ffbee0e24a1466e2f3bde95e6e4771762",
        "e2d3417144e9514055ebfefe8dcc4c0a55a55adcb8530435844c75c53e352bf6",
        "1a05465b1dd955858dfcbee039c0020fb5dd982b0f5094c34e61735d518d771b",
        "2d4d973e91e8aca08c51e7e7efa28a46ab265b63d809d5294d18b86bcd85b993",
        "09b1210ae30dc5f0f3e45f0ebab914c254741323114f53fbbe5ae62cca35058f",
        "7ef97521bd4bad3928f5bb6808586f4fcc6e92bd5990394112eed7d4052ec338",
        "26f02b6afb22d60871a5efd85c3d38e569cc0ddb6c5eb6e93d3260152ae8a47a",
        "6884b35fd6377d4c4d32336a0bc152f36b64d1e45b6503683cdc238250a8472d"]
    static let mark = "verified-" + model
    static let rate = 16000.0
    static let maxSeconds = 180.0          // one stretch: 3 minutes at most. 1.79: until Stop or Send there is no limit
    static let renew = 90.0, renewMost = 300.0          // 1.79: seconds of sound in one stream of the model before a new one begins (see work)
    static let keepSeconds = 180.0         // the model stays loaded this long after the last use
    static let minPass = 0.5, maxPass = 5.0          // seconds of new sound between two passes (see work)
    static var total: Int64 { sizes.reduce(0, +) }

    private let lock = NSLock()
    private let worker = DispatchQueue(label: "app.gymday.ears.model", qos: .userInitiated)
    private var engine: Moon?              // the loaded model (worker queue only)
    private var downloading = false, dlStop = false
    private var got: Int64 = 0
    private var tellAt = 0.0
    private var err = ""
    private var metered = false
    private var cur: Session?
    private var unloadItem: DispatchWorkItem?          // main thread
    private var bgTask: UIBackgroundTaskIdentifier = .invalid          // main thread
    private let monitor = NWPathMonitor()

    private init() {
        monitor.pathUpdateHandler = { [weak self] p in
            guard let self = self else { return }
            self.lock.lock()
            self.metered = p.isExpensive || p.isConstrained
            self.lock.unlock()
        }
        monitor.start(queue: DispatchQueue(label: "app.gymday.ears.net"))
        NotificationCenter.default.addObserver(forName: UIApplication.didReceiveMemoryWarningNotification, object: nil, queue: .main) { [weak self] _ in
            self?.trim()
        }
        // a phone call (or another app taking the microphone): keep what was heard
        NotificationCenter.default.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] n in
            if let t = n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt, t == AVAudioSession.InterruptionType.began.rawValue { self?.finish() }
        }
    }

    // ---------------------------------------------------------------- what the page asks

    var dir: URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        return base.appendingPathComponent("voice", isDirectory: true).appendingPathComponent(Self.model, isDirectory: true)
    }

    static func size(_ u: URL) -> Int64 {
        if let v = try? u.resourceValues(forKeys: [.fileSizeKey]), let s = v.fileSize { return Int64(s) }
        return -1
    }

    /// Every file is there at its size and was checked after downloading.
    func have() -> Bool {
        let d = dir
        guard FileManager.default.fileExists(atPath: d.appendingPathComponent(Self.mark).path) else { return false }
        for (i, f) in Self.files.enumerated() where Self.size(d.appendingPathComponent(f)) != Self.sizes[i] { return false }
        return true
    }

    private func onDisk() -> Int64 {
        let d = dir
        var n: Int64 = 0
        for (i, f) in Self.files.enumerated() {
            let s = Self.size(d.appendingPathComponent(f))
            if s == Self.sizes[i] { n += s } else { n += Swift.min(Swift.max(Self.size(d.appendingPathComponent(f + ".part")), 0), Self.sizes[i]) }
        }
        return n
    }

    var live: Bool {
        lock.lock()
        defer { lock.unlock() }
        return cur.map { !$0.over } ?? false
    }

    /// {"can", "have", "dl", "got", "total", "metered", "err", "live"} for the page (window.__GD.ears).
    func info() -> [String: Any] {
        lock.lock()
        let dl = downloading, g = got, e = err, m = metered
        lock.unlock()
        return ["can": true, "have": have(), "dl": dl, "got": dl ? g : onDisk(), "total": Self.total, "metered": m, "err": e, "live": live]
    }

    // ---------------------------------------------------------------- download

    private struct Fail: Error {
        let code: String
        let msg: String
    }
    private struct Stopped: Error {}

    private var stopping: Bool {
        lock.lock()
        defer { lock.unlock() }
        return dlStop
    }

    private var isDownloading: Bool {
        lock.lock()
        defer { lock.unlock() }
        return downloading
    }

    /// Download the model (each file resumes where it stopped), check every file, then tell the page "done". (Main thread.)
    func download() {
        if have() { post(.ears, "done", "null"); return }
        lock.lock()
        if downloading { lock.unlock(); return }
        downloading = true
        dlStop = false
        err = ""
        lock.unlock()
        let g = onDisk()
        lock.lock()
        got = g
        lock.unlock()
        post(.ears, "dl", "{\"got\":\(g),\"total\":\(Self.total)}")
        // iOS gives a download that is under way some more time when GymDay goes to the background; after that it stops, and
        // carries on from where it stopped next time
        if bgTask == .invalid {
            bgTask = UIApplication.shared.beginBackgroundTask(withName: "GymDay voice model") { [weak self] in self?.endBackground() }
        }
        let t = Thread { [weak self] in
            self?.downloadNow()
            DispatchQueue.main.async { self?.endBackground() }
        }
        t.name = "gymday-voice-download"
        t.qualityOfService = .utility
        t.start()
    }

    private func endBackground() {
        if bgTask != .invalid {
            UIApplication.shared.endBackgroundTask(bgTask)
            bgTask = .invalid
        }
    }

    func cancelDownload() {
        lock.lock()
        dlStop = true
        lock.unlock()
    }

    private func downloadNow() {
        let d = dir
        let fm = FileManager.default
        do {
            do {
                try fm.createDirectory(at: d, withIntermediateDirectories: true)
            } catch {
                throw Fail(code: "space", msg: "GymDay couldn't make a folder for the voice model.")
            }
            var voice = d.deletingLastPathComponent()          // not in iCloud backups: it can be downloaded again
            var rv = URLResourceValues()
            rv.isExcludedFromBackup = true
            try? voice.setResourceValues(rv)
            let need = Self.total - onDisk() + 50_000_000
            if let v = try? d.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]),
               let free = v.volumeAvailableCapacityForImportantUsage, free < need {
                throw Fail(code: "space", msg: "Not enough free space: the voice model needs \(Self.mb(need)) free.")
            }
            var before: Int64 = 0
            tellAt = 0
            for (i, f) in Self.files.enumerated() {
                let file = d.appendingPathComponent(f)
                if Self.size(file) == Self.sizes[i] {
                    before += Self.sizes[i]
                    continue
                }
                let part = d.appendingPathComponent(f + ".part")
                guard let url = URL(string: Self.base + f) else { throw Fail(code: "server", msg: "The voice model's address is wrong.") }
                try fetch(url, part, Self.sizes[i], before)
                if Self.sha256(of: part) != Self.sums[i] {
                    try? fm.removeItem(at: part)
                    throw Fail(code: "check", msg: "The download didn't check out (\(f)). Try again.")
                }
                try? fm.removeItem(at: file)
                do {
                    try fm.moveItem(at: part, to: file)
                } catch {
                    throw Fail(code: "space", msg: "GymDay couldn't save the voice model.")
                }
                before += Self.sizes[i]
                lock.lock()
                got = before
                lock.unlock()
            }
            // every file once more, as a whole, before it is called ready
            for (i, f) in Self.files.enumerated() where Self.sha256(of: d.appendingPathComponent(f)) != Self.sums[i] {
                try? fm.removeItem(at: d.appendingPathComponent(f))
                throw Fail(code: "check", msg: "The download didn't check out (\(f)). Try again.")
            }
            do {
                try Data((Self.model + "\n").utf8).write(to: d.appendingPathComponent(Self.mark))
            } catch {
                throw Fail(code: "space", msg: "GymDay couldn't save the voice model.")
            }
            lock.lock()
            downloading = false
            got = Self.total
            lock.unlock()
            post(.ears, "done", "null")
        } catch let f as Fail {
            lock.lock()
            downloading = false
            err = f.msg
            lock.unlock()
            post(.ears, "error", Self.errJson(f.code, f.msg))
        } catch {
            lock.lock()
            downloading = false
            let stopped = dlStop
            err = stopped ? "" : "The download stopped. Check the connection and try again; it carries on from where it stopped."
            let m = err
            lock.unlock()
            post(.ears, "error", Self.errJson(stopped ? "stopped" : "net", stopped ? "Download stopped." : m))
        }
    }

    /// One file, from where its .part stopped (a byte range), written as it comes.
    private func fetch(_ url: URL, _ part: URL, _ size: Int64, _ before: Int64) throws {
        let fm = FileManager.default
        var have = Swift.max(Self.size(part), 0)
        if have > size {
            try? fm.removeItem(at: part)
            have = 0
        }
        if have == size { return }
        if !fm.fileExists(atPath: part.path) { _ = fm.createFile(atPath: part.path, contents: nil) }
        guard let out = try? FileHandle(forWritingTo: part) else { throw Fail(code: "space", msg: "GymDay couldn't save the voice model.") }
        defer { try? out.close() }
        var req = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 30)
        req.setValue("GymDay (iPhone)", forHTTPHeaderField: "User-Agent")
        if have > 0 { req.setValue("bytes=\(have)-", forHTTPHeaderField: "Range") }
        let g = Getter(size: size, have: have, out: out, stop: { [weak self] in self?.stopping ?? true }) { [weak self] now in
            guard let self = self else { return }
            let all = before + now
            self.lock.lock()
            self.got = all
            self.lock.unlock()
            let t = CACurrentMediaTime()
            if t - self.tellAt > 0.3 {
                self.tellAt = t
                self.post(.ears, "dl", "{\"got\":\(all),\"total\":\(Ears.total)}")
            }
        }
        let cfg = URLSessionConfiguration.ephemeral
        cfg.timeoutIntervalForRequest = 30
        cfg.waitsForConnectivity = false
        let q = OperationQueue()
        q.maxConcurrentOperationCount = 1
        let s = URLSession(configuration: cfg, delegate: g, delegateQueue: q)
        s.dataTask(with: req).resume()
        g.done.wait()
        s.finishTasksAndInvalidate()
        if let f = g.fail as? Fail { throw f }
        if g.fail is Stopped { throw Stopped() }
        if g.status != 0 && g.status != 200 && g.status != 206 {
            throw Fail(code: "server", msg: g.status == 404 ? "The voice model isn't on Moonshine's server any more. GymDay keeps using the phone's speech service."
                : "Moonshine's server answered \(g.status). Try again later.")
        }
        if let e = g.fail { throw e }
        if g.have != size { throw URLError(.networkConnectionLost) }
    }

    /// Writes the answer to the .part file as it comes (on the session's own queue).
    private final class Getter: NSObject, URLSessionDataDelegate {
        let size: Int64
        var have: Int64
        let out: FileHandle
        let stop: () -> Bool
        let tick: (Int64) -> Void
        var status = 0
        var fail: Error?
        let done = DispatchSemaphore(value: 0)

        init(size: Int64, have: Int64, out: FileHandle, stop: @escaping () -> Bool, tick: @escaping (Int64) -> Void) {
            self.size = size
            self.have = have
            self.out = out
            self.stop = stop
            self.tick = tick
        }

        func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive response: URLResponse,
                        completionHandler: @escaping (URLSession.ResponseDisposition) -> Void) {
            status = (response as? HTTPURLResponse)?.statusCode ?? 0
            guard status == 200 || status == 206 else { completionHandler(.cancel); return }
            do {
                if status == 206 && have > 0 {
                    try out.seekToEnd()
                } else {
                    try out.truncate(atOffset: 0)
                    have = 0
                }
            } catch {
                fail = Fail(code: "space", msg: "GymDay couldn't save the voice model.")
                completionHandler(.cancel)
                return
            }
            completionHandler(.allow)
        }

        func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive data: Data) {
            guard fail == nil else { return }
            if stop() {
                fail = Stopped()
                dataTask.cancel()
                return
            }
            if have + Int64(data.count) > size {
                fail = Fail(code: "check", msg: "The download didn't check out. Try again.")
                dataTask.cancel()
                return
            }
            do {
                try out.write(contentsOf: data)
            } catch {
                fail = Fail(code: "space", msg: "Not enough free space for the voice model.")
                dataTask.cancel()
                return
            }
            have += Int64(data.count)
            tick(have)
        }

        func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
            if fail == nil, let e = error { fail = e }
            done.signal()
        }
    }

    static func sha256(of url: URL) -> String {
        guard let h = try? FileHandle(forReadingFrom: url) else { return "" }
        defer { try? h.close() }
        var hasher = SHA256()
        while true {
            let more: Bool = autoreleasepool {
                guard let d = try? h.read(upToCount: 1 << 20), !d.isEmpty else { return false }
                hasher.update(data: d)
                return true
            }
            if !more { break }
        }
        return hasher.finalize().map { String(format: "%02x", $0) }.joined()
    }

    static func mb(_ b: Int64) -> String {
        "\(Int((Double(b) / 1e6).rounded())) MB"          // as the page counts: 1 MB = 1,000,000 bytes
    }

    private static func errJson(_ code: String, _ msg: String) -> String { J.text(["code": code, "msg": msg]) }

    /// Delete the model (Settings → Remove); voice goes back to the phone's speech service. (Main thread.)
    func remove() {
        lock.lock()
        dlStop = true
        lock.unlock()
        stop(quiet: true)
        worker.async { [weak self] in
            guard let self = self else { return }
            for _ in 0..<80 where self.isDownloading { Thread.sleep(forTimeInterval: 0.05) }          // a download lets go first
            self.unloadNow()
            try? FileManager.default.removeItem(at: self.dir)
            self.lock.lock()
            self.err = ""
            self.lock.unlock()
            self.post(.ears, "removed", "null")
        }
    }

    // ---------------------------------------------------------------- listening

    private final class Session {
        let cont: Bool
        let context: String
        let max: Int32
        let tr: Tracker
        let q = Chunks()
        private let l = NSLock()
        private var f = false, c = false, o = false, m = false
        var engine: AVAudioEngine?          // Mic.q only
        var watch: NSObjectProtocol?        // Mic.q only

        init(cont: Bool, context: String, max: Int32) {
            self.cont = cont
            self.context = context
            self.max = max
            self.tr = Tracker(cont: cont)
        }

        private func read(_ v: () -> Bool) -> Bool {
            l.lock()
            defer { l.unlock() }
            return v()
        }
        /// Stop, Send, Done (or cancelled): the microphone is being let go of.
        var finishing: Bool {
            get { read { f } }
            set { l.lock(); f = newValue; l.unlock() }
        }
        var cancelled: Bool {
            get { read { c } }
            set { l.lock(); c = newValue; l.unlock() }
        }
        var over: Bool {
            get { read { o } }
            set { l.lock(); o = newValue; l.unlock() }
        }
        /// The microphone is off and the end of the sound is in the queue.
        var micClosed: Bool {
            get { read { m } }
            set { l.lock(); m = newValue; l.unlock() }
        }
    }

    /// Start listening. cont = until finish() (Stop or Send); otherwise one stretch (a set said aloud). context = the words to
    /// lean towards (the foods or the exercise names), read by the model itself. The microphone is already allowed. (Main.)
    func start(context: String, max: Int, cont: Bool) {
        stop(quiet: true)
        if !have() {
            post(.speech, "error", "21")
            return
        }
        unloadItem?.cancel()
        unloadItem = nil
        let s = Session(cont: cont, context: context, max: Int32(Swift.max(0, Swift.min(max <= 0 ? 200 : max, 400))))
        lock.lock()
        cur = s
        lock.unlock()
        Mic.q.async { [weak self] in
            guard let self = self else { return }
            if s.cancelled {          // stopped before the microphone came on
                s.over = true
                s.micClosed = true
                return
            }
            guard self.openMic(s) else {
                s.over = true
                s.micClosed = true
                self.lock.lock()
                if self.cur === s { self.cur = nil }
                self.lock.unlock()
                if !s.cancelled { self.post(.speech, "error", "-1") }
                return
            }
            self.post(.speech, "ready", "null")
            self.worker.async { self.work(s) }
            guard !s.cont else { return }          // 1.79: only the person ends it
            DispatchQueue.main.asyncAfter(deadline: .now() + Ears.maxSeconds) { [weak self] in
                guard let self = self else { return }
                self.lock.lock()
                let same = self.cur === s
                self.lock.unlock()
                if same && !s.finishing { self.finish() }
            }
        }
    }

    /// Stop listening and keep everything (Stop, Send, Done).
    func finish() {
        lock.lock()
        let s = cur
        lock.unlock()
        guard let s = s, !s.finishing else { return }
        s.finishing = true
        closeMic(s)
    }

    /// Cancel. quiet = false tells the page ("cancel") when it was listening.
    func stop(quiet: Bool) {
        lock.lock()
        let s = cur
        cur = nil
        lock.unlock()
        guard let s = s, !s.over else { return }
        s.cancelled = true
        s.finishing = true
        closeMic(s)
        if !quiet { post(.speech, "cancel", "null") }
    }

    /// iOS is short of memory: give the model back when it isn't in use.
    func trim() {
        if !live { worker.async { [weak self] in self?.unloadNow() } }
    }

    /// (On Mic.q.) The microphone at 16 kHz, one channel, to the model's queue; the level to the page about 11 times a second.
    private func openMic(_ s: Session) -> Bool {
        guard Mic.activate() else { return false }
        let e = AVAudioEngine()
        let input = e.inputNode
        let inFmt = input.outputFormat(forBus: 0)
        guard inFmt.sampleRate > 0, inFmt.channelCount > 0,
              let outFmt = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: Ears.rate, channels: 1, interleaved: false),
              let conv = AVAudioConverter(from: inFmt, to: outFmt) else {
            Mic.release()
            return false
        }
        let ratio = Ears.rate / inFmt.sampleRate
        var rmsAt = 0.0
        input.installTap(onBus: 0, bufferSize: 4096, format: inFmt) { [weak self] buf, _ in
            if s.finishing { return }
            let cap = AVAudioFrameCount(Double(buf.frameLength) * ratio) + 64
            guard let out = AVAudioPCMBuffer(pcmFormat: outFmt, frameCapacity: cap) else { return }
            var fed = false
            var error: NSError?
            let st = conv.convert(to: out, error: &error) { _, status in
                if fed {
                    status.pointee = .noDataNow
                    return nil
                }
                fed = true
                status.pointee = .haveData
                return buf
            }
            guard st != .error, out.frameLength > 0, let ch = out.floatChannelData else { return }
            let n = Int(out.frameLength)
            s.q.put(Array(UnsafeBufferPointer(start: ch[0], count: n)))
            let now = CACurrentMediaTime()
            if now - rmsAt >= 0.09, let self = self {
                rmsAt = now
                self.post(.speech, "rms", String(Mic.level(Mic.rms(ch[0], n))))
            }
        }
        e.prepare()
        do {
            try e.start()
        } catch {
            input.removeTap(onBus: 0)
            Mic.release()
            return false
        }
        s.engine = e
        // headphones plugged in or out, AirPods connecting: the engine stops; keep what was heard
        s.watch = NotificationCenter.default.addObserver(forName: .AVAudioEngineConfigurationChange, object: e, queue: .main) { [weak self] _ in
            self?.finish()
        }
        return true
    }

    /// The microphone off, then the end of the sound in the queue (a second call only adds another end).
    private func closeMic(_ s: Session) {
        s.finishing = true
        Mic.q.async {
            if let e = s.engine {
                e.stop()
                e.inputNode.removeTap(onBus: 0)
                s.engine = nil
                Mic.release()
            }
            if let w = s.watch {
                NotificationCenter.default.removeObserver(w)
                s.watch = nil
            }
            s.micClosed = true
            s.q.put([])
        }
    }

    private struct LoadFail: Error {}

    /// The model's thread: load (the sound waits in the queue meanwhile), then work through the sound in passes. A pass is made
    /// once there is at least as much new sound as the last pass took to make (at least half a second, at most 5), so a slower
    /// phone makes fewer, bigger passes instead of falling behind.
    private func work(_ s: Session) {
        defer {
            if !s.finishing { closeMic(s) }          // (the model didn't start: the microphone is let go of too)
            s.over = true
            lock.lock()
            if cur === s { cur = nil }
            lock.unlock()
            DispatchQueue.main.async { [weak self] in self?.unloadLater() }
        }
        do {
            if engine == nil {
                let m = Moon()
                do {
                    try m.load(dir.path)
                } catch {
                    lock.lock()
                    err = "GymDay's voice model couldn't start on this iPhone."
                    lock.unlock()
                    throw LoadFail()
                }
                engine = m
            }
            guard let m = engine else { throw LoadFail() }
            m.context(s.context, s.context.isEmpty ? 0 : s.max)
            try m.begin()
            var pending = 0.0, lastPass = 0.0, inStream = 0.0
            while !s.cancelled {
                guard let f = s.q.take(timeout: 0.08) else {
                    if s.finishing && s.micClosed && s.q.isEmpty { break }
                    continue
                }
                if f.isEmpty { break }          // the end of the sound
                m.add(f)
                pending += Double(f.count) / Ears.rate
                inStream += Double(f.count) / Ears.rate
                if s.finishing { continue }          // Stop was tapped: work through the rest without passes in between
                if pending >= Swift.min(Swift.max(Ears.minPass, lastPass), Ears.maxPass) {
                    let t0 = CACurrentMediaTime()
                    let lines = m.pass(last: false)
                    lastPass = CACurrentMediaTime() - t0
                    pending = 0
                    if show(s, lines, last: false) {          // one-stretch mode: the stretch is finished
                        closeMic(s)
                    } else if s.cont && ((inStream >= Ears.renew && s.tr.quiet) || inStream >= Ears.renewMost) {
                        // 1.79: the model keeps every line and its sound for as long as a stream lasts, and hands all of them back at each
                        // pass. With no limit on how long someone speaks, a new stream begins now and then, in a pause between two sentences
                        // (after 5 minutes without one, wherever it is), so a long talk stays as quick and as small as a short one
                        _ = show(s, m.pass(last: true), last: true)
                        s.tr.fresh()
                        try m.begin()
                        inStream = 0
                    }
                }
            }
            if s.cancelled {
                _ = m.pass(last: true)          // closes the stream; nothing is shown
                return
            }
            _ = show(s, m.pass(last: true), last: true)
            if s.cont { post(.speech, "end", "null") } else { post(.speech, "final", s.tr.finalJson()) }
        } catch is LoadFail {
            if !s.cancelled { post(.speech, "error", "20") }
        } catch {
            if !s.cancelled {
                if s.cont && s.tr.heard { post(.speech, "end", "null") } else { post(.speech, "error", "20") }
            }
        }
    }

    /// Hand the page what is new (see Tracker). Returns true in one-stretch mode once the stretch has finished.
    private func show(_ s: Session, _ lines: [Line], last: Bool) -> Bool {
        var ev: [(String, String)] = []
        let done = s.tr.step(lines, last: last, &ev)
        for (k, a) in ev { post(.speech, k, a) }
        return done
    }

    /// What has been heard, turned into the page's events: each finished stretch once ("segment"), the one still being spoken as
    /// "partial" (in one-stretch mode everything so far, and the end comes as "final"). The same as Ears.Tracker on Android.
    final class Tracker {
        let cont: Bool
        private var sent = Set<UInt64>()
        private var partial = ""
        private var all = ""

        init(cont: Bool) { self.cont = cont }

        var heard: Bool { !all.isEmpty }

        /// Nothing is being spoken just now: every line so far is finished.
        var quiet: Bool { partial.isEmpty }

        /// A new stream of the model: its lines are numbered anew.
        func fresh() {
            sent.removeAll()
            partial = ""
        }

        func finalJson() -> String { "{\"list\":" + J.text([all.trimmingCharacters(in: .whitespaces)]) + ",\"conf\":[]}" }

        /// Adds the events for this pass to ev; true in one-stretch mode when a stretch has just finished.
        func step(_ lines: [Line], last: Bool, _ ev: inout [(String, String)]) -> Bool {
            var part: [String] = []
            var doneOne = false
            for l in lines where !l.text.isEmpty {
                if l.done || last {
                    if sent.insert(l.id).inserted {
                        if !all.isEmpty { all += " " }
                        all += l.text
                        if cont { ev.append(("segment", "{\"list\":" + J.text([l.text]) + ",\"conf\":[]}")) }
                        doneOne = true
                    }
                } else {
                    part.append(l.text)
                }
            }
            let p = part.joined(separator: " ")
            if p != partial {
                partial = p
                let shown = cont ? p : (all.isEmpty ? p : all + (p.isEmpty ? "" : " " + p)).trimmingCharacters(in: .whitespaces)
                if !last && !shown.isEmpty { ev.append(("partial", J.text([shown]))) }
            }
            return !cont && doneOne && !last
        }
    }

    private func unloadLater() {          // main thread
        unloadItem?.cancel()
        let it = DispatchWorkItem { [weak self] in
            guard let self = self else { return }
            self.worker.async { self.unloadNow() }
        }
        unloadItem = it
        DispatchQueue.main.asyncAfter(deadline: .now() + Ears.keepSeconds, execute: it)
    }

    private func unloadNow() {          // worker queue
        if live { return }
        engine?.close()
        engine = nil
    }

    private enum To { case speech, ears }

    private func post(_ to: To, _ kind: String, _ arg: String) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            if to == .speech { self.speechOut(kind, arg) } else { self.earsOut(kind, arg) }
        }
    }

    // ---------------------------------------------------------------- Moonshine's own functions

    /// Moonshine's C functions (moonshine-c-api.h), as Ears.java's Moon calls them through JNI.
    final class Moon {
        private var h: Int32 = -1, st: Int32 = -1
        private static let smallStreaming: UInt32 = 4          // MOONSHINE_MODEL_ARCH_SMALL_STREAMING
        private static let headerVersion: Int32 = 30000        // MOONSHINE_HEADER_VERSION
        private static let forceUpdate: UInt32 = 1             // MOONSHINE_FLAG_FORCE_UPDATE

        struct Failed: Error { let code: Int32 }

        func load(_ dir: String) throws {
            h = dir.withCString { moonshine_load_transcriber_from_files($0, Moon.smallStreaming, nil, 0, Moon.headerVersion) }
            if h < 0 {
                let c = h
                h = -1
                throw Failed(code: c)
            }
        }

        func context(_ text: String, _ max: Int32) {
            guard h >= 0 else { return }
            _ = text.withCString { moonshine_transcriber_set_context(h, $0, max) }
        }

        func begin() throws {
            guard h >= 0 else { throw Failed(code: -1) }
            if st >= 0 { _ = moonshine_free_stream(h, st) }
            st = moonshine_create_stream(h, 0)
            if st < 0 {
                let c = st
                st = -1
                throw Failed(code: c)
            }
            _ = moonshine_start_stream(h, st)
        }

        func add(_ pcm: [Float]) {
            guard h >= 0, st >= 0, !pcm.isEmpty else { return }
            pcm.withUnsafeBufferPointer { b in
                _ = moonshine_transcribe_add_audio_to_stream(h, st, b.baseAddress, UInt64(b.count), Int32(Ears.rate), 0)
            }
        }

        /// What has been heard so far; last = the sound has ended (the final pass).
        func pass(last: Bool) -> [Line] {
            guard h >= 0, st >= 0 else { return [] }
            if last { _ = moonshine_stop_stream(h, st) }
            var t: UnsafeMutablePointer<transcript_t>?
            let rc = moonshine_transcribe_stream(h, st, last ? Moon.forceUpdate : 0, &t)
            guard rc == 0, let tp = t, let lines = tp.pointee.lines else { return [] }
            var out: [Line] = []
            for i in 0..<Int(tp.pointee.line_count) {
                let l = lines[i]
                let text = l.text.map { String(cString: $0) } ?? ""
                out.append(Line(id: l.id, text: text.trimmingCharacters(in: .whitespacesAndNewlines), done: l.is_complete != 0))
            }
            return out
        }

        func close() {
            if h >= 0 {
                if st >= 0 { _ = moonshine_free_stream(h, st) }
                moonshine_free_transcriber(h)
            }
            h = -1
            st = -1
        }
    }
}
