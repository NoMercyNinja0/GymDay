import Foundation
import AVFoundation
import Speech
import QuartzCore
import UIKit

/// 1.59.1: speaking instead of typing on iPhone, as on Android (speech.js is the same page): the page's panel asks GymDay to
/// listen with GymDay's own voice model (Ears.swift) or with the iPhone's speech recognition ("the phone's speech service",
/// PhoneSpeech below, which on Android is Speech.java), and the news comes back through window.onSpeech either way.
///
/// The first time, iOS asks to let GymDay use the microphone (and, for the iPhone's speech recognition, Speech Recognition).
/// The page is told ("asking") first, so its panel waits for the answer instead of closing when the question makes GymDay
/// step back; a no comes back as error 9. If the page stops or cancels while the question is up, nothing starts afterwards.
/// Build 91: iOS 27 makes GymDay step back (not active, then active again) just after the answer, as the question closes,
/// which stopped the listening that had just started (seen in the Simulator on 16 Dec 2026). Listening now starts once that
/// has passed: 1 s after the answer, and only while GymDay is active (otherwise as soon as it is active again).
final class Voice {
    private weak var bridge: Bridge?
    let phone = PhoneSpeech()
    private var gen = 0
    private var asking = 0          // 1 = the iPhone's speech recognition, 2 = GymDay's own listener: waiting for an answer
    private var waiting: (() -> Void)?          // a start that waits for GymDay to be active again

    init(bridge: Bridge) {
        self.bridge = bridge
        phone.out = { [weak bridge] k, a in bridge?.speechEvent(k, a) }
    }

    /// GymDay's own listener: text = the words to lean towards (the model picks the unusual ones, at most max); cont = until
    /// Stop or Send, otherwise one stretch.
    func earsListen(text: String, max: Int, cont: Bool) {
        phone.stop(quiet: true)
        ask(2, speech: false) { Ears.shared.start(context: text, max: max, cont: cont) }
    }

    /// The iPhone's speech recognition in lang (en-IN, hi-IN, ta-IN), leaning towards the words of the JSON list.
    func speechListen(lang: String, words: String, cont: Bool) {
        Ears.shared.stop(quiet: true)
        let w = (J.parse(words) as? [Any])?.compactMap { $0 as? String } ?? []
        ask(1, speech: true) { [weak self] in self?.phone.start(lang: lang, words: w, cont: cont) }
    }

    /// done = true: stop listening and keep what was heard; false: cancel. Whichever is listening.
    func stop(done: Bool) {
        gen += 1
        asking = 0
        waiting = nil
        if Ears.shared.live {
            if done { Ears.shared.finish() } else { Ears.shared.stop(quiet: true) }
        }
        if done { phone.finish() } else { phone.stop(quiet: true) }
    }

    /// After a yes: start once the step back that closes iOS's question has passed (see above). The page keeps waiting
    /// ("asking") until then, so its panel stays open through it.
    private func settled(_ g: Int, _ what: Int, _ go: @escaping () -> Void) {
        let start: () -> Void = { [weak self] in
            guard let self = self, self.gen == g, self.asking == what else { return }
            self.asking = 0
            go()
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) { [weak self] in
            guard let self = self, self.gen == g, self.asking == what else { return }
            if UIApplication.shared.applicationState == .active { start() } else { self.waiting = start }
        }
    }

    /// GymDay is active again (SceneDelegate): a start that waited for it goes now.
    func becameActive() {
        guard let w = waiting else { return }
        waiting = nil
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { w() }
    }

    /// GymDay is leaving the screen: listening stops ("cancel" tells the page). A microphone question on the screen is left to
    /// be answered (it is what made GymDay step back).
    func pause() {
        Ears.shared.stop(quiet: false)
        phone.stop(quiet: false)
    }

    private func ask(_ what: Int, speech: Bool, go: @escaping () -> Void) {
        gen += 1
        let g = gen
        let mic = AVAudioApplication.shared.recordPermission
        let sp: SFSpeechRecognizerAuthorizationStatus = speech ? SFSpeechRecognizer.authorizationStatus() : .authorized
        if mic == .denied || sp == .denied || sp == .restricted {
            bridge?.speechEvent("error", "9")
            return
        }
        if mic == .granted && sp == .authorized {
            asking = 0
            go()
            return
        }
        asking = what
        bridge?.speechEvent("asking", "null")
        let done: (Bool) -> Void = { [weak self] ok in
            DispatchQueue.main.async {
                guard let self = self, self.gen == g, self.asking == what else { return }          // stopped meanwhile
                if ok {
                    self.settled(g, what, go)
                } else {
                    self.asking = 0
                    self.bridge?.speechEvent("error", "9")
                }
            }
        }
        let askSpeech = {
            if sp == .authorized { done(true); return }
            SFSpeechRecognizer.requestAuthorization { st in done(st == .authorized) }
        }
        if mic == .granted {
            askSpeech()
        } else {
            AVAudioApplication.requestRecordPermission { ok in
                if ok { askSpeech() } else { done(false) }
            }
        }
    }
}

/// The iPhone's speech recognition without a pop-up (Android: Speech.java): the words show as they are heard ("partial"), and
/// at the end up to five guesses go to the page, which takes the one that makes most sense. cont = keep listening until Stop or
/// Send (each stretch the recogniser finishes comes as "segment", the end as "end"); otherwise one stretch, ended by a pause or
/// Done ("final"). The sound goes to Apple's speech recognition (on the iPhone where it can); GymDay never keeps or sends it.
final class PhoneSpeech {
    var out: (_ kind: String, _ arg: String) -> Void = { _, _ in }

    private var rec: SFSpeechRecognizer?
    private var engine: AVAudioEngine?          // Mic.q only
    private let lock = NSLock()
    private var req: SFSpeechAudioBufferRecognitionRequest?          // the stretch the microphone feeds (lock)
    private var task: SFSpeechRecognitionTask?
    private var cont = false
    private var live = false
    private var ending = false
    private var heardAny = false
    private var gen = 0
    private var words: [String] = []
    private var list: [String] = []          // this stretch's guesses so far
    private var stretchAt = 0.0
    private var quickOnes = 0          // 1.79: how many stretches in a row failed straight away
    private var hush: Timer?
    private var capItem: DispatchWorkItem?
    private var finalWait: DispatchWorkItem?

    static func available() -> Bool {
        (SFSpeechRecognizer(locale: Locale(identifier: "en-IN")) ?? SFSpeechRecognizer())?.isAvailable ?? false
    }

    /// (Main thread; the microphone and Speech Recognition are already allowed.)
    func start(lang: String, words: [String], cont: Bool) {
        stop(quiet: true)
        let l = lang.range(of: "^[a-z]{2}-[A-Z]{2}$", options: .regularExpression) != nil ? lang : "en-IN"
        guard let r = SFSpeechRecognizer(locale: Locale(identifier: l)) else { out("error", "12"); return }          // no such language
        guard r.isAvailable else { out("error", "2"); return }          // needs a connection (no offline speech for it)
        gen += 1
        let g = gen
        rec = r
        self.cont = cont
        self.words = Array(words.prefix(100))
        live = true
        ending = false
        heardAny = false
        quickOnes = 0
        list = []
        Mic.q.async { [weak self] in
            guard let self = self else { return }
            let ok = self.openMic()
            DispatchQueue.main.async {
                guard self.gen == g, self.live else {
                    if ok { self.closeMic() }
                    return
                }
                guard ok else {
                    self.live = false
                    self.out("error", "-1")
                    return
                }
                self.out("ready", "null")
                self.newStretch()
                guard !cont else { return }          // 1.79: until Stop or Send, however long
                let cap = DispatchWorkItem { [weak me = self] in if me?.gen == g { me?.finish() } }          // one stretch: 3 minutes at most
                self.capItem = cap
                DispatchQueue.main.asyncAfter(deadline: .now() + Ears.maxSeconds, execute: cap)
            }
        }
    }

    /// Stop listening and keep what was heard (Stop, Send, Done).
    func finish() {
        guard live, !ending else { return }
        ending = true
        hush?.invalidate()
        hush = nil
        capItem?.cancel()
        if !cont { out("working", "null") }
        closeMic()
        lock.lock()
        let q = req
        lock.unlock()
        guard let r = q else { stretchDone(nil); return }          // between two stretches: nothing is waiting
        r.endAudio()
        // the last words usually come back within a second; if they don't, what was heard so far is used
        let g = gen
        let w = DispatchWorkItem { [weak self] in
            guard let self = self, self.gen == g, self.live else { return }
            self.task?.cancel()
            self.stretchDone(nil)
        }
        finalWait = w
        DispatchQueue.main.asyncAfter(deadline: .now() + 3, execute: w)
    }

    /// Cancel. quiet = false tells the page ("cancel") when it was listening.
    func stop(quiet: Bool) {
        guard live else { return }
        gen += 1
        live = false
        ending = false
        hush?.invalidate()
        hush = nil
        capItem?.cancel()
        finalWait?.cancel()
        task?.cancel()
        task = nil
        lock.lock()
        req = nil
        lock.unlock()
        closeMic()
        if !quiet { out("cancel", "null") }
    }

    /// (On Mic.q.) The microphone, as it comes, to the stretch being recognised; the level to the page about 11 times a second.
    private func openMic() -> Bool {
        guard Mic.activate() else { return false }
        let e = AVAudioEngine()
        let input = e.inputNode
        let fmt = input.outputFormat(forBus: 0)
        guard fmt.sampleRate > 0, fmt.channelCount > 0 else {
            Mic.release()
            return false
        }
        var rmsAt = 0.0
        input.installTap(onBus: 0, bufferSize: 2048, format: fmt) { [weak self] buf, _ in
            guard let self = self else { return }
            self.lock.lock()
            let r = self.req
            self.lock.unlock()
            r?.append(buf)
            let now = CACurrentMediaTime()
            if now - rmsAt >= 0.09, let ch = buf.floatChannelData, buf.frameLength > 0 {
                rmsAt = now
                let v = Mic.level(Mic.rms(ch[0], Int(buf.frameLength)))
                DispatchQueue.main.async { [weak self] in
                    guard let self = self, self.live, !self.ending else { return }
                    self.out("rms", String(v))
                }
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
        engine = e
        return true
    }

    private func closeMic() {
        Mic.q.async { [weak self] in
            guard let self = self, let e = self.engine else { return }
            e.stop()
            e.inputNode.removeTap(onBus: 0)
            self.engine = nil
            Mic.release()
        }
    }

    /// A new request for the next stretch (the microphone stays on in between).
    private func newStretch() {
        guard let r = rec else { return }
        let q = SFSpeechAudioBufferRecognitionRequest()
        q.shouldReportPartialResults = true
        q.contextualStrings = words
        q.taskHint = .dictation
        lock.lock()
        req = q
        lock.unlock()
        list = []
        stretchAt = CACurrentMediaTime()
        let g = gen
        task = r.recognitionTask(with: q) { [weak self] res, err in
            DispatchQueue.main.async { self?.result(g, q, res, err) }
        }
    }

    private func result(_ g: Int, _ q: SFSpeechAudioBufferRecognitionRequest, _ res: SFSpeechRecognitionResult?, _ err: Error?) {
        guard g == gen, live else { return }
        lock.lock()
        let current = req === q
        lock.unlock()
        guard current else { return }          // a late answer for a stretch that is over
        if let res = res {
            var l: [String] = []
            for t in res.transcriptions.prefix(5) {
                let s = t.formattedString.trimmingCharacters(in: .whitespacesAndNewlines)
                if !s.isEmpty && !l.contains(s) { l.append(s) }
            }
            if !l.isEmpty {
                list = l
                if !heardAny {
                    heardAny = true
                    out("speech", "null")
                }
                if !res.isFinal && !ending { out("partial", J.text([l[0]])) }
                if !cont && !res.isFinal && !ending {          // one stretch: a pause after the words ends it
                    hush?.invalidate()
                    hush = Timer.scheduledTimer(withTimeInterval: 1.5, repeats: false) { [weak self] _ in self?.finish() }
                }
            }
            if res.isFinal {
                stretchDone(nil)
                return
            }
        }
        if let e = err { stretchDone(e) }
    }

    /// A stretch is over: hand it to the page, then keep listening (cont, not stopped) or finish.
    private func stretchDone(_ error: Error?) {
        hush?.invalidate()
        hush = nil
        let l = list
        list = []
        let quick = CACurrentMediaTime() - stretchAt < 1.0
        lock.lock()
        req = nil
        lock.unlock()
        task = nil
        if cont {
            if !l.isEmpty { out("segment", J.text(["list": l, "conf": [Any]()])) }
            // the recogniser ends a stretch by itself after a while; carry on. One that failed straight away (a hiccup in the connection) is tried again
            // a little later, up to six times in a row (1.79: it doesn't stop by itself); only then it is given up on
            let failed = error != nil && l.isEmpty && quick
            quickOnes = failed ? quickOnes + 1 : 0
            if !ending && !failed {
                newStretch()
                return
            }
            if !ending && quickOnes <= 6 {
                let g = gen
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in
                    guard let self = self, self.gen == g, self.live, !self.ending else { return }
                    self.newStretch()
                }
                return
            }
            if !ending && !heardAny {
                end()
                out("error", Self.code(error))
                return
            }
            end()
            out("end", "null")
            return
        }
        end()
        if l.isEmpty { out("error", error == nil ? "7" : Self.code(error)) } else { out("final", J.text(["list": l, "conf": [Any]()])) }
    }

    private func end() {
        gen += 1
        live = false
        ending = false
        capItem?.cancel()
        finalWait?.cancel()
        closeMic()
    }

    /// The error as the page knows it from Android: 2 = needs a connection, 7 = nothing heard.
    private static func code(_ e: Error?) -> String {
        guard let n = e as NSError? else { return "7" }
        if n.domain == NSURLErrorDomain { return "2" }
        if n.domain == "kAFAssistantErrorDomain" && [203, 1101, 1107].contains(n.code) { return "2" }
        return "7"
    }
}

/// 1.65: speaking (Do it for me reads its questions and its answer aloud, then listens for the answer): the iPhone's own voice,
/// in Indian English where the iPhone has it. Other sound is lowered meanwhile and comes back after; it speaks with the silent
/// switch on too, as an assistant does. The page hears window.onSpeak('done' | 'stopped' | 'error', id), as on Android. The
/// audio session is switched on the microphone's queue (Mic.q), never on the main thread, so the listening that follows waits
/// for it.
final class Speaker: NSObject, AVSpeechSynthesizerDelegate {
    static let shared = Speaker()
    weak var bridge: Bridge?
    private let synth = AVSpeechSynthesizer()
    private var ids: [ObjectIdentifier: String] = [:]

    override init() {
        super.init()
        synth.delegate = self
    }

    func say(_ text: String, lang: String, id: String) {
        let t = String(text.prefix(600))
        guard !t.isEmpty else { bridge?.call("onSpeak", "error", id); return }
        Mic.q.async {
            let s = AVAudioSession.sharedInstance()
            try? s.setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
            try? s.setActive(true, options: [])
            DispatchQueue.main.async {
                if self.synth.isSpeaking { _ = self.synth.stopSpeaking(at: .immediate) }
                let u = AVSpeechUtterance(string: t)
                u.voice = AVSpeechSynthesisVoice(language: lang.isEmpty ? "en-IN" : lang) ?? AVSpeechSynthesisVoice(language: "en-GB")
                self.ids[ObjectIdentifier(u)] = id
                self.synth.speak(u)
            }
        }
    }

    func stop() {
        DispatchQueue.main.async { if self.synth.isSpeaking { _ = self.synth.stopSpeaking(at: .immediate) } }
    }

    private func end(_ u: AVSpeechUtterance, _ kind: String) {
        DispatchQueue.main.async {
            let id = self.ids.removeValue(forKey: ObjectIdentifier(u)) ?? ""
            self.bridge?.call("onSpeak", kind, id)
            if !self.synth.isSpeaking { Mic.q.async { try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) } }
        }
    }

    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) { end(utterance, "done") }
    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) { end(utterance, "stopped") }
}
