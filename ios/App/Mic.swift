import Foundation
import AVFoundation
import QuartzCore
import os

/// 1.59.1: the microphone, shared by GymDay's own listener (Ears.swift) and the iPhone's speech recognition (Listen.swift).
/// Switching the audio session and the audio engine on and off can take a moment, so it is done on this one serial queue,
/// never on the main thread (Xcode's "AVAudioSession Hang Risk"): stopping always comes before the next start.
enum Mic {
    static let q = DispatchQueue(label: "app.gymday.mic", qos: .userInitiated)

    /// Recording only, with the iPhone's voice processing off (as Android's VOICE_RECOGNITION source); music on the phone
    /// pauses while GymDay listens, as on Android, so it isn't heard too. (On Mic.q.)
    static func activate() -> Bool {
        let s = AVAudioSession.sharedInstance()
        do {
            try s.setCategory(.record, mode: .measurement, options: [])
            try s.setActive(true, options: [])
            return true
        } catch {
            return false
        }
    }

    /// Done listening: other apps' sound may carry on, and the session is left as GymDay found it. (On Mic.q.)
    static func release() {
        let s = AVAudioSession.sharedInstance()
        try? s.setActive(false, options: .notifyOthersOnDeactivation)
        try? s.setCategory(.soloAmbient, mode: .default, options: [])
    }

    /// The level as the page's meter knows it from Android (−2 quiet … 12 loud): −50 dB → −2, −10 dB → 10.
    static func level(_ rms: Double) -> Double {
        let db = 20 * log10(Swift.max(rms, 1e-6))
        let v = (db + 50) / 40 * 12 - 2
        return (Swift.max(-2, Swift.min(12, v)) * 10).rounded() / 10
    }

    /// The level of one buffer of sound (its first channel).
    static func rms(_ p: UnsafePointer<Float>, _ n: Int) -> Double {
        guard n > 0 else { return 0 }
        var sum = 0.0
        for i in 0..<n { let v = Double(p[i]); sum += v * v }
        return (sum / Double(n)).squareRoot()
    }
}

/// Sound waiting for the model: the microphone puts 16 kHz pieces in, the model's thread takes them out (an empty piece is the
/// end of the sound). Build 92: the model's thread looks every 10 ms instead of waiting to be woken by the microphone's
/// thread, which runs at a lower priority (Xcode flagged that wait as a "Hang Risk"); the list itself is behind an unfair
/// lock, which lends its priority to whoever holds it.
final class Chunks {
    private let items = OSAllocatedUnfairLock(initialState: [[Float]]())

    func put(_ x: [Float]) {
        items.withLock { $0.append(x) }
    }

    /// The next piece, or nil when none came within the wait.
    func take(timeout: TimeInterval) -> [Float]? {
        let until = CACurrentMediaTime() + timeout
        while true {
            if let x = items.withLock({ (l: inout [[Float]]) -> [Float]? in l.isEmpty ? nil : l.removeFirst() }) { return x }
            if CACurrentMediaTime() >= until { return nil }
            Thread.sleep(forTimeInterval: 0.01)
        }
    }

    var isEmpty: Bool {
        items.withLock { $0.isEmpty }
    }
}
