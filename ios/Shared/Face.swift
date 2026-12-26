import Foundation

/// 1.66: logging from a widget or a notification without opening GymDay ("+ Idli, sambar", "Taken"), as on Android (WLog.java there).
/// The log lives in the page, so a tap is kept here until the page next runs, then added once with the time of the tap. Until then
/// the widgets count it, so the numbers are right at once. A tap can be undone for ten minutes.
enum WLog {
    static let undoFor: TimeInterval = 600
    private static let logsKey = "wLogs", undoKey = "wUndo", lastKey = "wLast"

    private static func list(_ key: String) -> [[String: Any]] {
        guard let s = AppGroup.defaults.string(forKey: key) else { return [] }
        return ((J.parse(s) as? [Any]) ?? []).compactMap { $0 as? [String: Any] }
    }

    private static func keep(_ l: [[String: Any]], _ key: String) { AppGroup.defaults.set(J.text(l), forKey: key) }

    /// Keeps one tap. sug: what the page offered ({"n","kcal","p","ids"}; for a supplement {"k":"supp","n","ids"}).
    static func add(_ sug: [String: Any], meal: String, now: Date = Date()) {
        let ms = (now.timeIntervalSince1970 * 1000).rounded()
        // the same button pressed twice within two seconds is one tap
        if let l = last(now), ms - J.num(l, "t") < 2000, J.str(l, "n") == J.str(sug, "n") { return }
        let o: [String: Any] = ["id": "w" + String(Int64(ms)), "k": J.str(sug, "k").isEmpty ? "food" : J.str(sug, "k"), "day": AppGroup.dayKey(now), "t": ms, "m": meal,
                                "n": J.str(sug, "n"), "kcal": J.num(sug, "kcal"), "p": J.num(sug, "p"), "ids": J.arr(sug, "ids") ?? []]
        var l = list(logsKey)
        l.append(o)
        keep(l, logsKey)
        AppGroup.defaults.set(J.text(o), forKey: lastKey)
    }

    /// The last tap while it can still be undone, else nil.
    static func last(_ now: Date) -> [String: Any]? {
        guard let s = AppGroup.defaults.string(forKey: lastKey), let o = J.parse(s) as? [String: Any] else { return nil }
        let age = now.timeIntervalSince1970 - J.num(o, "t") / 1000
        return J.num(o, "t") > 0 && age >= -1 && age < undoFor && J.str(o, "day") == AppGroup.dayKey(now) ? o : nil
    }

    /// Takes the last tap back: out of the list, or, when the page has it already, asks the page to take it out.
    static func undo(now: Date = Date()) {
        guard let o = last(now) else { return }
        let id = J.str(o, "id")
        let l = list(logsKey), rest = l.filter { J.str($0, "id") != id }
        keep(rest, logsKey)
        AppGroup.defaults.removeObject(forKey: lastKey)
        if rest.count == l.count { keep(list(undoKey) + [o], undoKey) }
    }

    /// For the page: {"add":[…],"undo":[ids]}, or "" when there is nothing.
    static func waiting() -> String {
        let add = list(logsKey), u = list(undoKey)
        if add.isEmpty && u.isEmpty { return "" }
        return J.text(["add": add, "undo": u.map { J.str($0, "id") }])
    }

    /// The page has added (or taken out) these: they are in its own numbers from here on.
    static func done(_ ids: [String]) {
        let s = Set(ids)
        for key in [logsKey, undoKey] { keep(list(key).filter { !s.contains(J.str($0, "id")) }, key) }
    }

    /// (calories, protein) of today's taps the page has not added yet, less what it still has to take out.
    static func sums(_ now: Date) -> (Double, Double) {
        let today = AppGroup.dayKey(now)
        func sum(_ key: String) -> (Double, Double) {
            list(key).filter { (J.str($0, "k").isEmpty || J.str($0, "k") == "food") && J.str($0, "day") == today }
                .reduce((0, 0)) { ($0.0 + J.num($1, "kcal"), $0.1 + J.num($1, "p")) }
        }
        let a = sum(logsKey), b = sum(undoKey)
        return (a.0 - b.0, a.1 - b.1)
    }

    /// Whether a tap today logged this meal (the page may not have it yet).
    static func has(_ meal: String, _ now: Date) -> Bool {
        let today = AppGroup.dayKey(now)
        return list(logsKey).contains { J.str($0, "m") == meal && J.str($0, "day") == today }
    }
}

/// What the page knows about today and the numbers of the taps it hasn't added yet, in one place for all the widgets (Face.Day on Android).
struct DayFacts {
    let now: Date
    let d: [String: Any], x: [String: Any], w: [String: Any]
    let today: String
    let min: Int, sun0: Int, mon0: Int
    let fresh: Bool, gym: Bool, food: Bool, done: Bool
    let kcal: Double, kt: Double, p: Double, pt: Double
    let n: Int, goal: Int, streak: Int
    let on: [Bool], mins: [Int]

    init(_ now: Date) {
        self.now = now
        let d = AppGroup.json(AppGroup.todayKey), w = AppGroup.json(AppGroup.weekKey)
        let x = J.obj(d, "x") ?? [:], key = AppGroup.dayKey(now)
        let c = Calendar.current.dateComponents([.hour, .minute, .weekday], from: now)
        self.d = d
        self.w = w
        self.x = x
        today = key
        fresh = J.str(d, "day") == key
        min = (c.hour ?? 0) * 60 + (c.minute ?? 0)
        sun0 = (c.weekday ?? 1) - 1
        mon0 = (sun0 + 6) % 7
        gym = x["gym"] == nil ? true : J.bool(x, "gym")
        food = J.bool(d, "food")
        done = fresh && J.bool(d, "done")
        let s = WLog.sums(now)
        kcal = Swift.max(0, (fresh ? J.num(d, "kcal") : 0) + s.0)
        p = Swift.max(0, (fresh ? J.num(d, "p") : 0) + s.1)
        kt = fresh ? J.num(d, "kt") : J.num(J.obj(J.obj(d, "plan"), key), "kt")
        pt = J.num(d, "pt")
        let ws = Date(timeIntervalSince1970: J.num(w, "ws") / 1000)
        let week = J.num(w, "ws") > 0 && now >= ws && now.timeIntervalSince(ws) < 7 * 86400
        n = week ? Words.int(w, "n") : 0
        goal = Words.int(w, "goal")
        streak = Words.int(x, "str")
        let days = week ? (J.arr(w, "days") ?? []) : [], mm = week ? (J.arr(w, "mins") ?? []) : []
        on = (0..<7).map { $0 < days.count && ((days[$0] as? NSNumber)?.intValue ?? 0) > 0 }
        mins = (0..<7).map { $0 < mm.count ? ((mm[$0] as? NSNumber)?.intValue ?? 0) : 0 }
    }

    /// The plan of the day i days from now (0 = today), or nil.
    func plan(_ i: Int) -> [String: Any]? {
        guard let day = Calendar.current.date(byAdding: .day, value: i, to: now) else { return nil }
        return J.obj(J.obj(d, "plan"), AppGroup.dayKey(day))
    }

    /// Without a weekly plan: the name of the day that comes next ("" with a plan, or with no days).
    var up: String { J.str(plan(0), "up") }

    /// Today's workout while it is still to do: (name, id), else nil.
    var due: (String, String)? {
        if !gym || done || on[mon0] { return nil }
        guard let q = plan(0) else { return nil }
        let a = J.str(q, "w")
        if !a.isEmpty { return (a, J.str(q, "id").isEmpty ? idOf(a) : J.str(q, "id")) }
        let u = J.str(q, "up")
        return u.isEmpty ? nil : (u, J.str(x, "nx").isEmpty ? "-" : J.str(x, "nx"))
    }

    private func idOf(_ name: String) -> String {
        let pl = J.arr(w, "plan") ?? []
        guard sun0 < pl.count, let t = pl[sun0] as? [String: Any], J.str(t, "name") == name, !J.str(t, "id").isEmpty else { return "-" }
        return J.str(t, "id")
    }

    /// The next planned workout after today: (name, "tomorrow" or "on Thursday", days from now), else nil.
    var later: (String, String, Int)? {
        let names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
        for i in 1..<8 {
            let a = J.str(plan(i), "w")
            if !a.isEmpty { return (a, i == 1 ? "tomorrow" : "on " + names[(sun0 + i) % 7], i) }
        }
        return nil
    }

    /// The words for what is next: "Legs on Thursday", "Next: Legs" (no weekly plan) or "".
    var nextWords: String {
        if let l = later { return l.0 + " " + l.1 }
        return up.isEmpty ? "" : "Next: " + up
    }

    /// Which day of this week (Monday = 0) has the next workout, or -1.
    var nextDay: Int {
        if let q = due, up != q.0 { return mon0 }
        guard let l = later else { return -1 }
        return mon0 + l.2 < 7 ? mon0 + l.2 : -1
    }

    func got(_ meal: String) -> Bool {
        if WLog.has(meal, now) { return true }
        return fresh && (J.arr(x, "got") ?? []).contains { ($0 as? String) == meal }
    }

    /// The usual meal of this time of the day while it isn't logged, or nil.
    func usual(_ meal: String) -> [String: Any]? { got(meal) ? nil : J.obj(J.obj(x, "us"), meal) }

    /// One food of the person's own that brings the protein still to go, without going much over the calories left; or nil.
    func protein(_ left: Double) -> [String: Any]? {
        var best: [String: Any]?, score = -1.0
        for (i, v) in (J.arr(x, "pr") ?? []).enumerated() {
            guard let o = v as? [String: Any] else { continue }
            let q = J.num(o, "p"), k = J.num(o, "kcal")
            if q < 8 || (kt > 0 && k > Swift.max(150, kt - kcal + 80)) { continue }
            let s = Swift.min(q, left) / Swift.max(left, 1) - 0.15 * Double(i)
            if s > score { score = s; best = o }
        }
        return best
    }
}

/// 1.66: what the GymDay widget says now; it changes with the time of the day and tells the one next thing (Face.java on Android):
/// in the morning how ready you are; around lunch the meal; before the gym the workout and Start; during a workout the workout; in the
/// evening the protein or food still to go, and one food of yours that covers it; and when all is done, that it is.
struct Face {
    enum Kind { case ready, gym, live, food, protein, week, done }
    /// One meaning for each colour, the same as in the app and on Android (1.69, Look.java): blue on the way, or a plain amount; green
    /// reached, or inside its range; amber a warning; red serious.
    enum Hue {
        case go, ok, warn, bad
        static func reach(_ v: Double, _ goal: Double) -> Hue { goal > 0 && v >= goal ? .ok : .go }
        static func kcal(_ v: Double, _ target: Double) -> Hue { !(target > 0) || v < target * 0.9 ? .go : v <= target * 1.1 ? .ok : .warn }
        static func ready(_ score: Int) -> Hue { score >= 80 ? .ok : score >= 60 ? .go : score >= 40 ? .warn : .bad }
    }
    static let morningTo = 660, eveningFrom = 1170, dayStarts = 240

    var kind = Kind.week
    var glow = "day", kicker = "", title = "", sub = "", num = "", unit = "", cap = ""
    var v = 0.0
    var hue = Hue.go
    var day = "-"
    var start = false, food = false, female = false
    var lit: [String: Int] = [:]
    var log: [String: Any]?
    var meal = ""
    var added: [String: Any]?

    /// The meal for this minute of the day, as the page tells them apart.
    static func mealAt(_ m: Int) -> String { m < 240 ? "d" : m < 630 ? "b" : m < 720 ? "ms" : m < 930 ? "l" : m < 1140 ? "es" : "d" }

    static func mealName(_ m: String) -> String { m == "b" ? "breakfast" : m == "l" ? "lunch" : m == "d" ? "dinner" : "snack" }

    static func hm(_ mins: Int) -> String {
        let h = mins / 60, m = mins % 60
        return h == 0 ? "\(m) min" : "\(h) h" + (m > 0 ? " \(m)" : "")
    }

    static func lit(_ o: [String: Any]?) -> [String: Int] { (J.obj(o, "lit") ?? [:]).compactMapValues { ($0 as? NSNumber)?.intValue } }

    init(_ t: DayFacts) {
        food = t.food
        female = J.str(t.x, "sex") == "f"
        if let a = WLog.last(t.now), J.str(a, "k").isEmpty || J.str(a, "k") == "food" { added = a }
        if t.w["w"] is [String: Any] {
            kind = .live
            glow = "live"
            return
        }
        let due = t.due, at = Words.int(t.x, "at"), m = t.min
        let night = m >= Face.eveningFrom || m < Face.dayStarts, morning = !night && m < Face.morningTo
        let over = J.str(t.d, "wn").isEmpty ? "Workout, done" : J.str(t.d, "wn") + ", done"
        if morning {
            if let q = due, at > 0, at < 690, m >= at - 50 { workout(t, q) } else if t.gym { early(t, due) } else { meals(t, "b", "Good morning", "dawn") }
        } else if night {
            if let q = due, at >= 1080, m >= Face.dayStarts, m < at + 120 { workout(t, q) } else if t.food { evening(t) } else { week(t, "This evening", "eve") }
        } else {
            let lunch = m >= 720 && m < 930 && t.food && !t.got("l") && (due == nil || at == 0 ? m < 870 || due == nil : at - m > 75)
            if lunch { meals(t, "l", "Lunch", "day") } else if let q = due { workout(t, q) } else if t.food {
                meals(t, Face.mealAt(m), t.done ? over : t.gym && t.later != nil ? "Rest day" : m < 720 ? "This morning" : "This afternoon", "day")
            } else { week(t, t.done ? over : "This week", "day") }
        }
    }

    private mutating func ringWeek(_ t: DayFacts) {
        hue = Hue.reach(Double(t.n), Double(t.goal))
        num = String(t.n)
        unit = t.goal > 0 ? "/\(t.goal)" : ""
        cap = "this week"
        v = t.goal > 0 ? min(1, Double(t.n) / Double(t.goal)) : t.n > 0 ? 1 : 0
    }

    private mutating func ringFood(_ t: DayFacts) {
        hue = Hue.kcal(t.kcal, t.kt)
        unit = ""
        if t.kt > 0 {
            num = Words.n0(abs(t.kt - t.kcal))
            cap = t.kcal > t.kt ? "kcal over" : "kcal left"
            v = min(1, t.kcal / t.kt)
        } else {
            num = Words.n0(t.kcal)
            cap = "kcal eaten"
            v = 0
        }
    }

    private func proteinLine(_ t: DayFacts) -> String {
        t.pt > 0 ? "\(Words.n0(t.p)) of \(Words.n0(t.pt)) g protein" : t.p > 0 ? "\(Words.n0(t.p)) g protein" : ""
    }

    static func say(_ adv: String) -> String {
        switch adv {
        case "Go heavy": return "Go heavy today"
        case "Go lighter": return "Go lighter today"
        case "Rest or keep it easy": return "Take it easy today"
        case "": return "Train as planned"
        default: return adv
        }
    }

    private mutating func early(_ t: DayFacts, _ due: (String, String)?) {
        kind = .ready
        glow = "dawn"
        kicker = "Good morning"
        let r = Words.ready(t.d, today: t.today), sl = t.fresh ? Words.int(t.d, "sl") : 0
        if let r = r {
            let adv = J.str(t.x, "adv").isEmpty ? r.1 : J.str(t.x, "adv")
            hue = Hue.ready(Int(r.0) ?? 0)
            num = r.0
            cap = "ready"
            v = max(0, min(1, (Double(r.0) ?? 0) / 100))
            title = due == nil && t.later != nil ? "Rest day today" : Face.say(adv)
            let next = due?.0 ?? t.nextWords
            sub = sl > 0 ? Face.hm(sl) + " asleep" + (next.isEmpty ? "" : " · " + next) : next.isEmpty ? "Readiness from what you logged" : due == nil ? next : next + " today"
        } else {
            ringWeek(t)
            title = due?.0 ?? (t.done ? "Workout done" : t.later != nil ? "Rest day today" : "Ready when you are")
            sub = "Open for your readiness"
        }
        log = t.food ? t.usual("b") : nil
        meal = "b"
        start = !t.food && due != nil
        if start, let q = due { day = q.1 }
    }

    private mutating func workout(_ t: DayFacts, _ due: (String, String)) {
        kind = .gym
        glow = "day"
        kicker = t.up == due.0 ? "Your next workout" : "Today’s workout"
        title = due.0
        day = due.1
        start = true
        let one = J.obj(J.obj(t.x, "days"), due.1), k = Words.int(one, "n"), mins = Words.int(one, "m")
        sub = k <= 0 ? (t.goal > 0 ? "\(t.n) of \(t.goal) done this week" : "Tap Start when you’re there") : "\(k) \(k == 1 ? "exercise" : "exercises")" + (mins > 0 ? " · about \(mins) min" : "")
        lit = Face.lit(one)
        ringWeek(t)
    }

    /// A meal's time, or the middle of the day: the calories left, and the usual meal in one tap.
    private mutating func meals(_ t: DayFacts, _ which: String, _ head: String, _ light: String) {
        kind = .food
        glow = light
        kicker = head
        meal = which
        ringFood(t)
        log = t.usual(which)
        let main = ["b", "l", "d"].contains(which), left = t.pt - t.p, line = proteinLine(t), next = t.gym ? t.nextWords : ""
        if main && !t.got(which) {
            title = "Log your " + Face.mealName(which)
            sub = line.isEmpty ? "Tap + or take a photo" : line
        } else if t.pt > 0 && left >= 10 {
            title = Words.n0(left) + " g protein to go"
            sub = next.isEmpty ? line : next
        } else {
            title = t.kcal > 0 ? "On track today" : "Log what you eat"
            sub = !next.isEmpty ? next : line.isEmpty ? "Tap + or take a photo" : line
        }
    }

    private mutating func evening(_ t: DayFacts) {
        let left = t.pt - t.p, kl = t.kt - t.kcal, dinner = t.usual("d")
        glow = "eve"
        kicker = "This evening"
        meal = "d"
        if t.kcal <= 0 {
            meals(t, "d", kicker, "eve")
            title = "Log today’s food"
            sub = "Nothing logged yet today"
            return
        }
        if t.pt > 0 && left >= 10 {
            kind = .protein
            hue = .go
            num = Words.n0(left)
            unit = "g"
            cap = "to go"
            v = min(1, t.p / t.pt)
            title = "Finish your protein"
            sub = "\(Words.n0(t.p)) of \(Words.n0(t.pt)) g" + (t.kt > 0 ? kl >= 0 ? " · " + Words.n0(kl) + " kcal left" : " · " + Words.n0(-kl) + " kcal over" : "")
            if let q = dinner, J.num(q, "p") >= min(left * 0.5, 15) { log = q } else if let q = t.protein(left) { log = q; meal = t.got("d") ? "es" : "d" } else { log = dinner }
            return
        }
        if kl > 200 && !t.got("d") {
            meals(t, "d", kicker, "eve")
            return
        }
        kind = .done
        hue = .ok
        num = "#check"
        v = 1
        title = "All done today"
        let next = t.gym ? t.nextWords : ""
        sub = next.isEmpty ? (t.pt > 0 ? Words.n0(t.p) + " g protein · " : "") + Words.n0(t.kcal) + " kcal" : next
    }

    private mutating func week(_ t: DayFacts, _ head: String, _ light: String) {
        kind = .week
        glow = light
        kicker = head
        ringWeek(t)
        let left = t.goal - t.n, next = t.nextWords
        title = !next.isEmpty ? next : t.goal > 0 && left <= 0 ? "Goal reached" : t.goal > 0 ? "\(left) \(left == 1 ? "workout" : "workouts") to go" : "Ready when you are"
        sub = t.streak > 1 ? "\(t.streak) weeks in a row" : t.goal > 0 && left > 0 && !next.isEmpty ? "\(left) to go this week" : t.goal > 0 && left <= 0 ? "Goal reached this week" : ""
    }

    /// What the ring says aloud.
    var ringSaid: String {
        if kind == .ready && cap == "ready" { return "Readiness " + num }
        if num == "#check" { return "Done" }
        if unit.hasPrefix("/") { return num + " of " + unit.dropFirst() + " workouts this week" }
        return [num, unit, cap].filter { !$0.isEmpty }.joined(separator: " ")
    }

    /// The moments of the next hours at which the widget may say something else (each gets an entry in its timeline).
    static func changes(from now: Date) -> [Date] {
        let at = Words.int(J.obj(AppGroup.json(AppGroup.todayKey), "x"), "at"), day0 = Calendar.current.startOfDay(for: now)
        var marks = [1, dayStarts, 630, morningTo, 720, 870, 930, 1140, eveningFrom]
        if at > 0 { marks += [at - 75, at - 50, at + 120] }
        var out: [Date] = []
        for d in 0..<2 {
            for m in marks where m > 0 {
                guard let day = Calendar.current.date(byAdding: .day, value: d, to: day0), let t = Calendar.current.date(byAdding: .minute, value: m, to: day) else { continue }
                if t > now.addingTimeInterval(20) && t < now.addingTimeInterval(26 * 3600) { out.append(t) }
            }
        }
        if let l = WLog.last(now) { out.append(Date(timeIntervalSince1970: J.num(l, "t") / 1000 + WLog.undoFor + 1)) }
        return Array(Set(out)).sorted()
    }
}
