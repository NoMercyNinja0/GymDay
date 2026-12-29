import Foundation

/// The words of the morning brief, the evening wrap-up and the Today widget, worked out from the JSON the page writes ("tData"),
/// by the same rules as on Android (Brief.java and Wrap.java there). An iPhone cannot run code when a reminder is due, so the app
/// works out each day's brief and wrap-up ahead, and again whenever the page writes new numbers.
enum Words {
    static func n0(_ v: Double) -> String {
        let f = NumberFormatter()
        f.numberStyle = .decimal
        f.maximumFractionDigits = 0
        f.locale = Locale(identifier: "en_US")
        return f.string(from: NSNumber(value: v.rounded())) ?? String(Int(v.rounded()))
    }

    static func plan(_ d: [String: Any], _ day: String) -> [String: Any]? { J.obj(J.obj(d, "plan"), day) }

    /// A whole number from the JSON, 0 when it is missing or no number.
    static func int(_ o: [String: Any]?, _ k: String) -> Int {
        let v = J.num(o, k)
        return v.isFinite ? Int(Swift.max(-1e9, Swift.min(1e9, v))) : 0
    }

    /// 1.64 (Android 1.63): notifications in fresh words. The page sends "wd": lists of wordings for some fixed words (mt and mf
    /// for the morning brief, et, en, er and ed for the evening wrap-up, mr for the meal reminder). One of each list is picked by the
    /// day of the year of the day the notification is for, the same pick as on Android, so it says the same all day and something
    /// new the next day. Only a short line of text is taken; anything else gives the fixed words.
    static func word(_ d: [String: Any], _ key: String, _ fixed: String, on day: Date) -> String {
        guard let a = J.arr(J.obj(d, "wd"), key), !a.isEmpty else { return fixed }
        let n = Calendar.current.ordinality(of: .day, in: .year, for: day) ?? 1
        guard let s = a[n % a.count] as? String else { return fixed }
        let w = s.trimmingCharacters(in: .whitespacesAndNewlines)
        if w.isEmpty || w.utf16.count > 90 { return fixed }
        if w.unicodeScalars.contains(where: { $0.value < 0x20 || ($0.value >= 0x7F && $0.value <= 0x9F) }) { return fixed }
        return w
    }

    /// Today's readiness as ("78", "Good to train"), or nil when the page has not worked it out today.
    static func ready(_ d: [String: Any], today: String) -> (String, String)? {
        guard J.str(d, "day") == today, d["ready"] != nil else { return nil }
        return (String(Int(J.num(d, "ready").rounded())), J.str(d, "rword"))
    }

    /// "1,140 kcal left", "120 kcal over", "1,820 kcal eaten" or "" (no target and nothing eaten).
    static func kcalLine(_ d: [String: Any], today: String) -> String {
        let fresh = J.str(d, "day") == today
        let p = plan(d, today)
        let kt = fresh ? J.num(d, "kt") : J.num(p, "kt"), eaten = fresh ? J.num(d, "kcal") : 0
        if kt > 0 { return eaten <= kt ? n0(kt - eaten) + " kcal left" : n0(eaten - kt) + " kcal over" }
        return eaten > 0 ? n0(eaten) + " kcal eaten" : ""
    }

    /// "Next: Push day · today", "Done today ✓ · next: Legs tomorrow", "Rest day" or "" (nothing known).
    static func nextLine(_ d: [String: Any], now: Date = Date()) -> String {
        let today = AppGroup.dayKey(now)
        if J.str(d, "day") == today {
            let next = J.str(d, "next"), when = J.str(d, "when").lowercased()
            if J.bool(d, "done") { return next.isEmpty ? "Done today ✓" : "Done today ✓ · next: " + next + (when.isEmpty ? "" : " " + when) }
            if !next.isEmpty { return "Next: " + next + (when.isEmpty ? "" : " · " + when) }
            return plan(d, today) == nil ? "" : "Rest day"
        }
        if J.obj(d, "plan") == nil { return "" }
        var up = ""
        for i in 0..<8 {
            guard let day = Calendar.current.date(byAdding: .day, value: i, to: now) else { break }
            let p = plan(d, AppGroup.dayKey(day))
            let w = J.str(p, "w")
            if !w.isEmpty {
                let f = DateFormatter()
                f.locale = Locale(identifier: "en_US")
                f.dateFormat = "EEEE"
                return "Next: " + w + " · " + (i == 0 ? "today" : i == 1 ? "tomorrow" : f.string(from: day))
            }
            if i == 0 && p == nil { return "" }
            if i == 0 { up = J.str(p, "up") }
        }
        return up.isEmpty ? "Rest day" : "Next: " + up
    }

    /// The morning brief for the morning of `day`: (title, text).
    static func brief(_ d: [String: Any], on day: Date) -> (String, String) {
        let key = AppGroup.dayKey(day)
        let p = plan(d, key)
        let w = J.str(p, "w"), up = J.str(p, "up")
        let title = p == nil ? "Good morning" : !w.isEmpty ? "Today: " + w : !up.isEmpty ? "Next up: " + up : "Rest day today"
        let kt = J.num(p, "kt")
        let target = kt > 0 ? "Target " + n0(kt) + " kcal" : ""
        if let r = ready(d, today: key) {
            return (title, "Readiness " + r.0 + (r.1.isEmpty ? "" : " · " + r.1) + (target.isEmpty ? "" : " · " + target))
        }
        return (title, (target.isEmpty ? "" : target + " · ") + (p == nil ? "Tap for today's plan and readiness" : "Tap for today's readiness"))
    }

    /// "2 of 4 workouts done this week · 2 to go" (with " in 2 days" or " today" when every day left is needed), "… done this week ✓",
    /// or "3 workouts this week" with no goal; "" when the page has not said. As Android's Brief.weekLine: "wkEnd" is when the page's
    /// week ends (ms), "wkDone" the workouts done in it, "wkGoal" the goal; once the week is over, nothing is done in the next one yet.
    static func weekLine(_ d: [String: Any], at now: Date) -> String {
        let dayMs: Int64 = 86_400_000
        let e = J.num(d, "wkEnd")
        guard e.isFinite, e > 0, e < 1e15 else { return "" }
        var end = Int64(e)
        let t = Int64((now.timeIntervalSince1970 * 1000).rounded(.down))
        let goal = int(d, "wkGoal")
        let done = t < end ? int(d, "wkDone") : 0
        if t >= end { end += ((t - end) / (7 * dayMs) + 1) * 7 * dayMs }
        if goal <= 0 { return done > 0 ? "\(done) \(done == 1 ? "workout" : "workouts") this week" : "" }
        if done >= goal { return "\(done) of \(goal) workouts done this week ✓" }
        let left = goal - done
        let days = Int(Swift.max(1, (end - t + dayMs - 1) / dayMs))
        var line = "\(done) of \(goal) workouts done this week · \(left) to go"
        if left >= days { line += days == 1 ? " today" : " in \(days) days" }
        return line
    }

    /// Minutes of sleep as "7 h 20 min", "8 h" or "45 min".
    static func sleepText(_ mins: Int) -> String {
        if mins >= 60 { return mins % 60 > 0 ? "\(mins / 60) h \(mins % 60) min" : "\(mins / 60) h" }
        return "\(mins) min"
    }

    /// 1.64: the morning brief of the page's "v": 2 data, as Android's (Brief.lines2): ("Good morning" in fresh words, text):
    /// readiness and last night's sleep ("sl", minutes) when the page has today's, then on a second line the day's workout
    /// ("Today: Push day", or "Next: Legs" without a weekly plan) and the week's count.
    static func brief2(_ d: [String: Any], on day: Date) -> (String, String) {
        let key = AppGroup.dayKey(day), fresh = J.str(d, "day") == key
        let sl = fresh ? int(d, "sl") : 0
        let first: String
        if let r = ready(d, today: key) { first = sl > 0 ? "Readiness \(r.0) · Sleep \(sleepText(sl))" : "Readiness \(r.0)" }
        else if sl > 0 { first = "Sleep \(sleepText(sl))" }
        else { first = word(d, "mf", "Tap for today's readiness and sleep", on: day) }
        let p = plan(d, key)
        let w = J.str(p, "w"), up = J.str(p, "up")
        var week = weekLine(d, at: day)
        let today = !w.isEmpty ? "Today: " + w : !up.isEmpty ? "Next: " + up : ""
        if !today.isEmpty { week = week.isEmpty ? today : today + " · " + week }
        return (word(d, "mt", "Good morning", on: day), week.isEmpty ? first : first + "\n" + week)
    }

    /// 1.78 (97): yesterday in one sentence, first in the morning brief, as Android's (Brief.yesterday): "yl" holds it for the day the page wrote it on and the day
    /// before: {"2026-12-28": ["Yesterday you did …", "… its training only"]}. "" when it is switched off, when nothing was logged, or when the card in GymDay
    /// has said it this morning ("ySeen").
    static func yesterday(_ d: [String: Any], on day: Date) -> String {
        guard J.bool(d, "yOn"), J.str(d, "ySeen") != AppGroup.dayKey(day), let y = Calendar.current.date(byAdding: .day, value: -1, to: day),
              let a = J.obj(d, "yl")?[AppGroup.dayKey(y)] as? [Any] else { return "" }
        let more = WLog.sums(y), i = more.0 == 0 && more.1 == 0 ? 0 : 1          // (food added from a widget that day, not counted by the page yet: the training only)
        guard i < a.count, let t = a[i] as? String else { return "" }
        let s = t.trimmingCharacters(in: .whitespaces)
        return s.count > 400 || s.unicodeScalars.contains(where: { CharacterSet.controlCharacters.contains($0) }) ? "" : s
    }

    static func tomorrow(_ d: [String: Any], after day: Date) -> String {
        guard let t = Calendar.current.date(byAdding: .day, value: 1, to: day), let p = plan(d, AppGroup.dayKey(t)) else { return "" }
        let w = J.str(p, "w"), up = J.str(p, "up")
        if !w.isEmpty { return "Tomorrow: " + w }
        if !up.isEmpty { return "Next: " + up }
        return "Tomorrow: rest day"
    }

    /// The evening wrap-up for the evening of `day`: (title, text, opens the Food tab), or nil to stay quiet.
    static func wrap(_ d: [String: Any], on day: Date) -> (String, String, Bool)? {
        let key = AppGroup.dayKey(day)
        let fresh = J.str(d, "day") == key, food = J.bool(d, "food")
        let wn = fresh ? J.str(d, "wn") : ""
        let nf = fresh ? Int(J.num(d, "nf")) : 0
        let next = tomorrow(d, after: day)
        if wn.isEmpty && nf == 0 {
            if !food { return nil }
            return ("Nothing logged today", "Add today's meals before you sleep, so this week's numbers stay right." + (next.isEmpty ? "" : " " + next + "."), true)
        }
        var parts: [String] = []
        if food && nf > 0 {
            let kcal = J.num(d, "kcal"), kt = J.num(d, "kt"), p = J.num(d, "p"), pt = J.num(d, "pt")
            parts.append(kt > 0 ? n0(kcal) + " of " + n0(kt) + " kcal" : n0(kcal) + " kcal")
            if pt > 0 { parts.append("protein " + n0(p) + " of " + n0(pt) + " g") } else if p > 0 { parts.append(n0(p) + " g protein") }
        } else if food {
            parts.append("no food logged yet")
        }
        if !next.isEmpty { parts.append(next) }
        let title = wn.isEmpty ? "Today's wrap-up" : "Today: " + wn + " ✓"
        return (title, parts.isEmpty ? "Tap to see your day." : parts.joined(separator: " · "), food && nf == 0)
    }

    /// 1.64: the evening wrap-up of the page's "v": 2 data, as Android's (Wrap.lines2): ("Your day in GymDay" in fresh words, text,
    /// opens the Food tab): the meals ("nm"), calories and protein, then on a second line the workout with its minutes ("wmin"), or
    /// "No workout today" / "Rest day" with the week's count and what is next; nil (quiet) when food logging is off and there is
    /// nothing else to say.
    static func wrap2(_ d: [String: Any], on day: Date) -> (String, String, Bool)? {
        let key = AppGroup.dayKey(day)
        let fresh = J.str(d, "day") == key, nf = fresh ? int(d, "nf") : 0
        let food = J.bool(d, "food") && (nf > 0 || foodFirst(d))          // 1.73: for someone who trains but doesn't log food it is about the training
        let wn = fresh ? J.str(d, "wn") : ""
        let nm = fresh ? int(d, "nm") : 0, wmin = fresh ? int(d, "wmin") : 0
        let next = tomorrow(d, after: day), week = weekLine(d, at: day)
        let eat: String
        if food && nf > 0 {
            let kcal = J.num(d, "kcal"), p = J.num(d, "p"), pt = J.num(d, "pt")
            let meals = Swift.max(1, nm)
            var line = "\(meals) \(meals == 1 ? "meal" : "meals") · \(n0(kcal)) kcal"
            if p > 0 { line += pt > 0 ? " · \(n0(p)) of \(n0(pt)) g protein" : " · \(n0(p)) g protein" }
            eat = line
        } else {
            eat = food ? word(d, "en", "No meals logged today. Add them before you sleep.", on: day) : ""
        }
        let work: String
        if wn.isEmpty {
            let p = plan(d, key)
            let rest = p != nil && J.str(p, "w").isEmpty && p?["up"] == nil
            if !food && week.isEmpty && next.isEmpty {          // 1.73: every evening, also with nothing to tell
                return int(d, "r3") > 0 ? (word(d, "et", "Your day in GymDay", on: day), "Did you train today? It takes a minute to add.", false) : nil
            }
            var parts = [rest ? word(d, "ed", "Rest day", on: day) : word(d, "er", "No workout today", on: day)]
            if !week.isEmpty { parts.append(week) }
            if !next.isEmpty { parts.append(next) }
            work = parts.joined(separator: " · ")
        } else {
            // 1.71: what the weight comes to in real life ("wl": "You lifted an elephant"), on a line of its own, as on Android
            let wl = J.str(d, "wl")
            work = (wmin > 0 ? "\(wn) · \(wmin) min ✓" : "\(wn) ✓") + (wl.isEmpty ? "" : "\n" + wl)
        }
        return (word(d, "et", "Your day in GymDay", on: day), eat.isEmpty ? work : eat + "\n" + work, food && nf == 0)
    }

    /// 1.64: the meal reminder of the page's "v": 2 data, as Android's (MealCheck): on a day with no food logged by the chosen time
    /// ("mMin"); nil when it is off, food logging is off, or something is logged that day.
    static func meal(_ d: [String: Any], on day: Date) -> (String, String)? {
        if !J.bool(d, "mOn") || !J.bool(d, "food") { return nil }
        if J.str(d, "day") == AppGroup.dayKey(day) && int(d, "nf") > 0 { return nil }
        if WLog.sums(day).0 > 0 { return nil }          // 1.66: a meal logged from a widget or a reminder counts
        return (word(d, "mr", "Log your first meal", on: day), "No meals logged yet today. Type what you ate or add a photo.")
    }

    /// 1.73: food is what the reminders are about: it is logged at all, and not by someone who only trains ("fo"), as Android's MealCheck.foodFirst.
    static func foodFirst(_ d: [String: Any]) -> Bool { J.bool(d, "food") && (d["fo"] == nil || J.bool(d, "fo")) }

    /// 1.73.1: how many days ago a day ("2026-12-24") was: 0 today, 1 yesterday; -1: there is none (or it is no day).
    static func gap(_ key: String, _ now: Date) -> Int {
        let p = key.split(separator: "-", omittingEmptySubsequences: false)
        guard key.utf8.count == 10, p.count == 3, p[0].count == 4, p[1].count == 2, p[2].count == 2, let y = Int(p[0]), let m = Int(p[1]), let d = Int(p[2]) else { return -1 }
        var c = DateComponents()
        c.year = y; c.month = m; c.day = d; c.hour = 12
        guard let a = Calendar.current.date(from: c), let b = Calendar.current.date(bySettingHour: 12, minute: 0, second: 0, of: now) else { return -1 }
        return max(0, Int((b.timeIntervalSince(a) / 86400).rounded()))
    }

    /// "on Thursday" (up to six days ago) or "9 days ago".
    private static func ago(_ gap: Int, _ now: Date) -> String {
        if gap > 6 { return "\(gap) days ago" }
        let names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
        let day = Calendar.current.date(byAdding: .day, value: -gap, to: now) ?? now
        return "on " + names[(Calendar.current.component(.weekday, from: day) + 6) % 7]
    }

    /// 1.73.1: what is missing, for the afternoon's or the evening's reminder: (title, text, what a tap opens, the day Start begins), or nil: nothing
    /// is, so nobody is bothered; the same as Android's MealCheck.missing. Food: in the evening when nothing is logged that day; in the afternoon when
    /// the day before had nothing either. Someone who only trains: in the evening on a planned day without its workout (with no weekly plan: when the day
    /// before had none either), in the afternoon after three days without one; never on a rest day, and not once the week's goal is reached.
    static func missing(_ t: DayFacts, evening: Bool) -> (String, String, String, String)? {
        let d = t.d, due = t.due, name = due?.0 ?? "", id = due?.1 ?? "", planned = due != nil && t.up != name
        let m = due == nil ? 0 : int(J.obj(J.obj(t.x, "days"), id), "m"), about = m > 0 ? "About \(m) min. " : ""
        if foodFirst(d) {
            let g = gap(J.str(d, "lf"), t.now)
            if g == 0 || t.kcal > 0 || (t.fresh && int(d, "nf") > 0) { return nil }
            if evening {
                let wn = t.fresh ? J.str(d, "wn") : "", min0 = t.fresh ? int(d, "wmin") : 0, next = tomorrow(d, after: t.now)
                let more = !wn.isEmpty ? "\n" + wn + (min0 > 0 ? " · \(min0) min" : "") + " ✓" : next.isEmpty ? "" : "\n" + next
                return (word(d, "nt", "Nothing logged today", on: t.now), word(d, "nx", "Add what you ate before you sleep. A photo of dinner is a good start.", on: t.now) + more, "food", "")
            }
            if g == 1 || WLog.sums(Calendar.current.date(byAdding: .day, value: -1, to: t.now) ?? t.now).0 > 0 { return nil }
            let title = g < 0 ? word(d, "mr", "Log your first meal", on: t.now) : g > 6 ? "Nothing logged for \(g) days" : "Nothing logged since " + ago(g, t.now).dropFirst(3)
            return (title, "Type what you ate, say it or take a photo. It takes a minute." + (planned ? "\n" + name + " is still to come today" + (m > 0 ? ", about \(m) min." : ".") : ""), "food", "")
        }
        let g = gap(J.str(d, "lw"), t.now)
        if g == 0 || t.done || t.on[t.mon0] || (t.goal > 0 && t.n >= t.goal) || (!planned && t.later != nil) { return nil }
        if g > 0 && g < (!evening ? 3 : planned ? 1 : 2) { return nil }
        let last = g < 0 ? "" : " Your last workout was " + ago(g, t.now) + "."
        if evening {
            let week = weekLine(d, at: t.now)
            return ("Did you train today?", (planned ? name + " was planned for today. " : "") + "Adding a workout takes a minute." + (week.isEmpty ? "" : "\n" + week), "", "")
        }
        if planned { return (name + " is still to do today", about + "Tap Start when you’re there." + last, "", id) }
        if due != nil { return ("Next: " + name, about + "Tap Start when you’re there." + last, "", id) }
        return ("Ready for a workout?", "Pick one and press Start. GymDay remembers your weights." + last, "", "")
    }

    /// 1.73: what the afternoon says, every day, as Android's MealCheck.noon: (title, text, what a tap opens: "food" (Add food), "foodtab" or ""
    /// (Today), the day Start begins or ""): add the day's food or the lunch, the workout still to come, the protein to go, or how the day stands.
    static func noon(_ t: DayFacts) -> (String, String, String, String) {
        let d = t.d, due = t.due, name = due?.0 ?? "", id = due?.1 ?? ""
        let any = t.kcal > 0 || (t.fresh && int(d, "nf") > 0)
        let today = due != nil && t.up != name          // on the plan for today, not just the one that comes next
        let m = due == nil ? 0 : int(J.obj(J.obj(t.x, "days"), id), "m"), about = m > 0 ? "About \(m) min. " : ""
        let left = t.pt - t.p
        let gym = today ? "\n" + name + " is still to come today" + (m > 0 ? ", about \(m) min." : ".") : ""
        let protein = t.p > 0 ? " and " + n0(t.p) + (t.pt > 0 ? " of " + n0(t.pt) : "") + " g protein" : ""
        let sofar = n0(t.kcal) + " kcal" + protein + " so far."
        if foodFirst(d) {
            if !any { return (word(d, "mr", "Log your first meal", on: t.now), "Type what you ate or add a photo. It takes a few seconds." + gym, "food", "") }
            if t.min >= 720 && t.min < 1080 && !t.got("l") { return (word(d, "ml", "Time to add your lunch", on: t.now), sofar + gym, "food", "") }
            if today { return (name + " is still to do", about + "Food today: " + sofar, "", id) }
            if t.pt > 0 && left >= 10 { return ("\(Int(left.rounded())) g protein to go", sofar + " Tap to see what fits.", "foodtab", "") }
            return (word(d, "ms", "Your day so far", on: t.now), sofar + " Tap to see what’s left.", "foodtab", "")
        }
        if today { return (name + " is still to do today", about + "Tap Start when you’re there.", "", id) }
        if due != nil {
            let go = t.goal - t.n
            return ("Next: " + name, about + (go > 0 ? "\(go) \(go == 1 ? "workout" : "workouts") to go this week." : "Whenever you’re ready."), "", id)
        }
        let next = t.nextWords
        if t.done || t.on[t.mon0] { return ("Workout done today", (next.isEmpty ? "" : next + ". ") + "Tap to see what you lifted.", "", "") }
        if t.later != nil { return ("Rest day today", next + ". Tap to see how rested your muscles are.", "", "") }
        return ("Ready for a workout?", "Pick one and press Start. GymDay remembers your weights.", "", "")
    }
}
