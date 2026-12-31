import Foundation
import ActivityKit

/// The running workout on the Lock Screen and in the Dynamic Island (a Live Activity): what Android shows as the workout card
/// and the capsule. The page sends the same card as on Android (WorkoutNotifier.java there):
/// {"title","text","chip","base" (ms the timer counts from),"paused","elapsed" (ms, while paused),"done","total","btns":[[id, label], …],
///  and since 1.66 "ex" (the exercise), "set" ("Set 3 of 4"), "aim" ("60 kg × 8") and "segs" (how many sets each exercise has)}
struct WorkoutAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var title: String
        var text: String
        var chip: String
        var base: Date
        var paused: Bool
        var elapsed: Double
        var done: Int
        var total: Int
        var buttons: [String]
        var labels: [String]
        var ended: Bool = false
        /// 1.66: the exercise in hand, its set, the weight and reps to do, and how many sets each exercise has.
        var ex: String = ""
        var set: String = ""
        var aim: String = ""
        var segs: [Int] = []

        /// The sets as pieces of a bar: one for each exercise, or one for them all.
        var pieces: [Int] { segs.isEmpty ? [max(1, total)] : segs }

        /// The timer as text when it is not running (paused, or the workout is over).
        var still: String {
            let s = Int(max(0, elapsed))
            return s >= 3600 ? String(format: "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60) : String(format: "%d:%02d", s / 60, s % 60)
        }

        var progress: Double { total > 0 ? min(1, Double(done) / Double(total)) : 0 }
    }

    var name: String
}

extension WorkoutAttributes.ContentState {
    private enum Keys: String, CodingKey { case title, text, chip, base, paused, elapsed, done, total, buttons, labels, ended, ex, set, aim, segs }

    /// A card that 1.65 put on the Lock Screen has none of 1.66's fields: it still reads.
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: Keys.self)
        self.init(title: try c.decode(String.self, forKey: .title), text: try c.decode(String.self, forKey: .text), chip: try c.decode(String.self, forKey: .chip),
                  base: try c.decode(Date.self, forKey: .base), paused: try c.decode(Bool.self, forKey: .paused), elapsed: try c.decode(Double.self, forKey: .elapsed),
                  done: try c.decode(Int.self, forKey: .done), total: try c.decode(Int.self, forKey: .total),
                  buttons: try c.decode([String].self, forKey: .buttons), labels: try c.decode([String].self, forKey: .labels),
                  ended: try c.decodeIfPresent(Bool.self, forKey: .ended) ?? false, ex: try c.decodeIfPresent(String.self, forKey: .ex) ?? "",
                  set: try c.decodeIfPresent(String.self, forKey: .set) ?? "", aim: try c.decodeIfPresent(String.self, forKey: .aim) ?? "",
                  segs: try c.decodeIfPresent([Int].self, forKey: .segs) ?? [])
    }

    init(card o: [String: Any]) {
        let btns = (o["btns"] as? [[Any]]) ?? []
        self.init(title: J.str(o, "title").isEmpty ? "Workout" : J.str(o, "title"),
                  text: J.str(o, "text"), chip: J.str(o, "chip"),
                  base: Date(timeIntervalSince1970: J.num(o, "base", Date().timeIntervalSince1970 * 1000) / 1000),
                  paused: J.bool(o, "paused"), elapsed: J.num(o, "elapsed") / 1000,
                  done: Int(J.num(o, "done")), total: Int(J.num(o, "total")),
                  buttons: btns.compactMap { $0.first as? String }.prefix(5).map { $0 },
                  labels: btns.compactMap { $0.count > 1 ? $0[1] as? String : nil }.prefix(5).map { $0 },
                  ex: J.str(o, "ex"), set: J.str(o, "set"), aim: J.str(o, "aim"),
                  segs: (J.arr(o, "segs") ?? []).prefix(40).map { max(0, ($0 as? NSNumber)?.intValue ?? 0) })
    }

    /// 1.60: the two buttons the widget, the Lock Screen card and the Dynamic Island show (as on Android): the main one
    /// (Tick set; Resume when paused; Finish when every set is ticked) and Pause (Finish when paused). Next is not there.
    var two: [CardButton] {
        let has = Set(buttons)
        var ids: [String] = []
        if has.contains("resume") {
            ids = ["resume"]
            if has.contains("finish") { ids.append("finish") }
        } else {
            if has.contains("tick") { ids.append("tick") } else if has.contains("finish") { ids.append("finish") }
            if has.contains("pause") { ids.append("pause") }
        }
        return ids.enumerated().map { CardButton(id: $0.element, main: $0.offset == 0 && $0.element != "pause") }
    }
}

/// One of the workout's buttons, with its word and its picture (the same words as on Android's widget).
struct CardButton: Hashable {
    let id: String
    /// The main button of the two, filled with the blue: the first, unless it is Pause. (1.80: so Finish too, when every set is ticked, as on Android.)
    let main: Bool

    var word: String {
        switch id {
        case "tick": return "Tick set"
        case "pause": return "Pause"
        case "resume": return "Resume"
        case "finish": return "Finish"
        default: return "Open"
        }
    }

    var symbol: String {
        switch id {
        case "tick": return "checkmark"
        case "pause": return "pause.fill"
        case "resume": return "play.fill"
        case "finish": return "flag.fill"
        default: return "arrow.up.forward.app"
        }
    }
}
