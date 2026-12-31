import Foundation
import UIKit
import UserNotifications

/// GymDay's reminders on iPhone: gym days, "still training?", supplements, the evening protein reminder, the morning brief and
/// the evening wrap-up, from the same JSON the page gives Android. An iPhone runs no code when a reminder is due, so each one is
/// written in full ahead of time and written again whenever the page sends new numbers. iOS keeps at most 64 waiting reminders
/// for an app, so the nearest ones are kept first. 1.66: in the new look, with a picture (NotePictures.swift) and buttons that answer
/// them without opening GymDay ("Add Dosa, curd", "Taken", "In an hour"), as on Android (Notes.java, Nudges.java, MealCheck.java).
@MainActor
final class Reminders {
    static let shared = Reminders()
    private let center = UNUserNotificationCenter.current()
    private let defaults = UserDefaults.standard
    private let cap = 60
    /// The sets of buttons in use. A button's words are part of its set, so each food has a set of its own.
    private var sets: [String: UNNotificationCategory] = [:]

    /// The sets the reminders on the Lock Screen already have stay as they are.
    func registerCategories() {
        center.getNotificationCategories { old in
            Task { @MainActor in
                for c in old where self.sets[c.identifier] == nil && self.sets.count < 120 { self.sets[c.identifier] = c }
                self.center.setNotificationCategories(Set(self.sets.values))
            }
        }
    }

    /// A reminder's buttons: (what it does, its words). "food", "photo" and "start" (1.73) open GymDay there; the others answer without opening it.
    private func buttons(_ c: UNMutableNotificationContent, _ list: [(String, String)]) {
        let id = list.map { $0.0 + ":" + $0.1 }.joined(separator: "|")
        if sets[id] == nil {
            let a = list.map { UNNotificationAction(identifier: $0.0, title: $0.1, options: ["food", "photo", "start"].contains($0.0) ? [.foreground] : []) }
            sets[id] = UNNotificationCategory(identifier: id, actions: a, intentIdentifiers: [], options: [])
            center.setNotificationCategories(Set(sets.values))
        }
        c.categoryIdentifier = id
    }

    /// What a food or supplement button logs goes with the reminder.
    private func logs(_ c: UNMutableNotificationContent, _ o: [String: Any], meal: String) {
        c.userInfo["log"] = J.text(o)
        c.userInfo["meal"] = meal
    }

    private func short(_ o: [String: Any]) -> String { J.str(o, "s").isEmpty ? J.str(o, "n") : J.str(o, "s") }

    /// A button on a reminder was pressed. Returns the screen to open, or "".
    func answer(_ action: String, _ n: UNNotification) -> String {
        let c = n.request.content
        switch action {
        case "add", "taken":
            if let s = c.userInfo["log"] as? String, let o = J.parse(s) as? [String: Any] {
                WLog.add(o, meal: c.userInfo["meal"] as? String ?? "")
                GymDayIntents.told()
                rescheduleAll()          // tonight's protein reminder and the meal reminder count it
                // 1.80: it only went away, and nobody could tell whether it had worked: now it says what was logged, with Undo, for ten seconds
                let supp = J.str(o, "k") == "supp", kcal = Int(J.num(o, "kcal").rounded())
                did((supp ? "Taken: " : "Added: ") + J.str(o, "n"), supp || kcal <= 0 ? "" : "\(kcal) kcal", back: true)
            }
        case "undo":
            WLog.undo()
            GymDayIntents.told()
            rescheduleAll()
        case "hour":
            if let again = c.mutableCopy() as? UNMutableNotificationContent {
                again.attachments = []
                let t = UNTimeIntervalNotificationTrigger(timeInterval: 3600, repeats: false)
                center.add(UNNotificationRequest(identifier: "later." + n.request.identifier, content: again, trigger: t))
                did("I’ll remind you again at " + Date().addingTimeInterval(3600).formatted(date: .omitted, time: .shortened), c.title, back: false)          // 1.80
            }
        case "photo": return "mealphoto"
        case "start": return "start:" + (c.userInfo["day"] as? String ?? "-")          // 1.73: the afternoon's workout begins
        case "food": return "food"
        default: return c.userInfo["to"] as? String ?? Push.place(c.userInfo["go"])          // 1.78 (18): "go": a notification from a club
        }
        return ""
    }

    /// 1.80: what a reminder's button did, without a sound; it goes by itself after ten seconds (the phone lets GymDay run that long).
    private func did(_ title: String, _ body: String, back: Bool) {
        let c = content(title, body, to: "today")
        c.sound = nil
        c.interruptionLevel = .passive
        if back { buttons(c, [("undo", "Undo")]) }
        center.add(UNNotificationRequest(identifier: "did", content: c, trigger: nil))
        endDid()
        didTask = UIApplication.shared.beginBackgroundTask(withName: "GymDay said") { [weak self] in self?.endDid() }
        DispatchQueue.main.asyncAfter(deadline: .now() + 10) { [weak self] in
            self?.center.removeDeliveredNotifications(withIdentifiers: ["did"])
            self?.endDid()
        }
    }

    private var didTask = UIBackgroundTaskIdentifier.invalid
    private func endDid() {
        guard didTask != .invalid else { return }
        UIApplication.shared.endBackgroundTask(didTask)
        didTask = .invalid
    }

    /// Everything again (after notifications were allowed, say).
    func rescheduleAll() {
        if let s = defaults.string(forKey: "rem.gym") { gym(json: s) }
        if let s = defaults.string(forKey: "rem.supps") { supps(json: s) }
        if let s = defaults.string(forKey: "rem.protein") { protein(json: s) }
        briefAndWrap()
    }

    private func content(_ title: String, _ body: String, to: String = "") -> UNMutableNotificationContent {
        let c = UNMutableNotificationContent()
        c.title = title
        c.body = body
        c.sound = .default
        if !to.isEmpty { c.userInfo = ["to": to] }
        return c
    }

    private func at(_ date: Date, id: String, _ c: UNNotificationContent) -> UNNotificationRequest {
        let comps = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute, .second], from: date)
        return UNNotificationRequest(identifier: id, content: c, trigger: UNCalendarNotificationTrigger(dateMatching: comps, repeats: false))
    }

    /// Takes away the waiting reminders whose names start with `prefix`, then adds `list` (nearest first, up to `max`).
    private func replace(prefix: String, with list: [UNNotificationRequest], max: Int) {
        center.getPendingNotificationRequests { pending in
            let old = pending.map { $0.identifier }.filter { $0.hasPrefix(prefix) }
            self.center.removePendingNotificationRequests(withIdentifiers: old)
            let others = pending.filter { !$0.identifier.hasPrefix(prefix) }.count
            let room = Swift.max(0, Swift.min(max, self.cap - others))
            for r in list.prefix(room) { self.center.add(r) }
        }
    }

    /// A time of day in minutes from the JSON (dflt when missing or no number).
    private func mins(_ o: [String: Any], _ k: String, _ dflt: Int) -> Int {
        let v = J.num(o, k, Double(dflt))
        return v.isFinite ? Int(Swift.max(0, Swift.min(1439, v))) : dflt
    }

    private func time(_ mins: Int, daysAhead: Int, from now: Date = Date()) -> Date? {
        let m = Swift.max(0, Swift.min(1439, mins))
        guard let day = Calendar.current.date(byAdding: .day, value: daysAhead, to: now) else { return nil }
        return Calendar.current.date(bySettingHour: m / 60, minute: m % 60, second: 0, of: day)
    }

    // MARK: gym days: {"on":true,"mins":1020,"days":["","Push day",…]} (Sunday first, "" = rest day)

    func gym(json: String) {
        defaults.set(json, forKey: "rem.gym")
        let o = J.parse(json) as? [String: Any] ?? [:]
        let days = (J.arr(o, "days") as? [String]) ?? []
        var list: [UNNotificationRequest] = []
        if J.bool(o, "on") {
            let now = Date()
            for i in 0..<8 {
                guard let t = time(Int(J.num(o, "mins", 1020)), daysAhead: i, from: now), t > now.addingTimeInterval(30) else { continue }
                let wd = Calendar.current.component(.weekday, from: t) - 1          // 0 = Sunday, as on Android
                let name = wd < days.count ? days[wd] : ""
                if name.isEmpty { continue }
                list.append(at(t, id: "gym.\(i)", content(name + " today", "Time for the gym. Tap to open GymDay.", to: "today")))
            }
        }
        replace(prefix: "gym.", with: list, max: 8)
    }

    /// "Still training?" when a running workout has been left alone too long; 0 (or a time gone by) takes it away.
    func still(at ms: Double) {
        center.removePendingNotificationRequests(withIdentifiers: ["still"])
        let when = Date(timeIntervalSince1970: ms / 1000)
        guard when > Date() else { return }
        center.add(at(when, id: "still", content("Still training?", "Your workout is still running. Tap to finish it or keep going.", to: "still")))
    }

    // MARK: 1.78 (118): meal photos taken without internet (waitread178.js)

    /// Something said at once, while GymDay is behind another app: {"id":"read","title":"Your lunch photo has been read","text":"…","to":"waitread"}
    func tell(json: String) {
        let o = J.parse(json) as? [String: Any] ?? [:], title = String(J.str(o, "title").prefix(90))
        guard !title.isEmpty else { return }
        let to = J.str(o, "to"), ok = to.range(of: "^[a-z][a-z0-9]{1,20}(:[A-Za-z0-9_-]{1,64})?$", options: .regularExpression) != nil
        center.add(UNNotificationRequest(identifier: "tell." + J.str(o, "id"), content: content(title, String(J.str(o, "text").prefix(300)), to: ok ? to : ""), trigger: nil))
    }

    /// Photos still to be read, and whether there is internet: {"n":1,"on":false,"late":"Your lunch photo is waiting to be read. …"}. An iPhone does not wake a closed
    /// app when the internet is back, so one reminder comes an hour after GymDay was left without it.
    func waitReads(json: String) {
        center.removePendingNotificationRequests(withIdentifiers: ["waitread"])
        let o = J.parse(json) as? [String: Any] ?? [:], late = String(J.str(o, "late").prefix(300))
        guard J.num(o, "n") > 0, !J.bool(o, "on"), !late.isEmpty else { return }
        center.add(UNNotificationRequest(identifier: "waitread", content: content("Meal photo", late, to: "waitread"), trigger: UNTimeIntervalNotificationTrigger(timeInterval: 3600, repeats: false)))
    }

    // MARK: supplements: [{"t":<ms>,"id":"…","title":"Creatine","text":"1 scoop · every day"}, …] for the next two weeks

    func supps(json: String) {
        defaults.set(json, forKey: "rem.supps")
        let now = Date()
        let items = ((J.parse(json) as? [Any]) ?? []).compactMap { $0 as? [String: Any] }
            .map { (Date(timeIntervalSince1970: J.num($0, "t") / 1000), $0) }
            .filter { $0.0 > now }
            .sorted { $0.0 < $1.0 }
        var list: [UNNotificationRequest] = []
        for (n, (t, o)) in items.enumerated() {
            let meal = J.str(o, "go") == "foodtab"          // the meal reminders come the same way: a tap opens the Food tab
            let title = J.str(o, "title").isEmpty ? (meal ? "Meal" : "Supplement") : J.str(o, "title")
            let text = J.str(o, "text").isEmpty && !meal ? "Time to take it. Tap to tick it off." : J.str(o, "text")
            let c = content(title, text, to: meal ? "foodtab" : "supps")
            if meal {
                let d = DayFacts(t), m = Face.mealAt(d.min)
                if let u = d.usual(m) { buttons(c, [("add", "Add " + short(u)), ("photo", "Meal photo")]); logs(c, u, meal: m) }
            } else {
                buttons(c, [("taken", "Taken"), ("hour", "In an hour")])
                logs(c, ["k": "supp", "n": title, "ids": [J.str(o, "id")]], meal: "")
                if let p = NotePictures.attach("pill", NoteBadge(sign: "pills.fill")) { c.attachments = [p] }
            }
            list.append(at(t, id: "supp.\(n)", c))
        }
        replace(prefix: "supp.", with: list, max: 36)
    }

    // MARK: protein in the evening: {"on":true,"mins":1140,"day":"2026-11-17","got":62,"goal":95}

    func protein(json: String) {
        defaults.set(json, forKey: "rem.protein")
        let o = J.parse(json) as? [String: Any] ?? [:]
        var list: [UNNotificationRequest] = []
        // only today can be known: it is written again each time food is logged
        if J.bool(o, "on"), J.str(o, "day") == AppGroup.dayKey(), let t = time(Int(J.num(o, "mins", 1140)), daysAhead: 0), t > Date() {
            let got = Int((J.num(o, "got") + WLog.sums(Date()).1).rounded()), goal = Int(J.num(o, "goal").rounded()), left = goal - got
            if goal > 0 && left >= 10 {
                // 1.66: a food of the person's own that covers it, added in one tap; and the ring beside the words
                let d = DayFacts(t), c: UNMutableNotificationContent
                if let f = d.protein(Double(left)) {
                    let p = J.num(f, "p"), l = Double(left)
                    let how = p >= l - 1 ? " covers it." : p >= l * 0.6 ? " covers most of it." : " brings \(Int(p.rounded())) g of it."
                    c = content("\(left) g protein to go", J.str(f, "n") + how + " \(got) of \(goal) g so far.", to: "foodtab")
                    buttons(c, [("add", "Add " + short(f)), ("food", "Something else")])
                    logs(c, f, meal: d.got("d") ? "es" : "d")
                } else {
                    c = content("Protein: \(got) of \(goal) g today",
                                "\(left) g to go. Dal, paneer, curd, eggs, chicken, fish or a glass of milk with dinner gets you there.", to: "foodtab")
                    buttons(c, [("food", "Add food")])
                }
                if let p = NotePictures.attach("ring170|\(got)|\(goal)", NoteBadge(v: Double(got) / Double(goal), hues: Glow(dark: true).colors(.go), num: "\(got)")) { c.attachments = [p] }
                list.append(at(t, id: "protein.0", c))
            }
        }
        replace(prefix: "protein.", with: list, max: 1)
    }

    // MARK: the morning brief, the meal reminder (1.64; since 1.73 the afternoon's: Words.missing and Words.noon) and the evening wrap-up, for the
    // next seven days, from "tData" (the page's "v": 2 data gets Android's words, fresh each day: Words.brief2, wrap2 and meal)

    func briefAndWrap() {
        let d = AppGroup.json(AppGroup.todayKey)
        let now = Date()
        let v2 = J.num(d, "v", 1) >= 2, r3 = v2 && Words.int(d, "r3") > 0, rq = Words.int(d, "rq") > 0
        var list: [UNNotificationRequest] = []
        for i in 0..<7 {
            if J.bool(d, "bOn"), let t = time(mins(d, "bMin", 420), daysAhead: i, from: now), t > now.addingTimeInterval(30) {
                let b = v2 ? Words.brief2(d, on: t) : Words.brief(d, on: t)
                let y = v2 ? Words.yesterday(d, on: t) : ""          // 1.78 (97)
                list.append(at(t, id: "brief.\(i)", d["x"] == nil ? content(b.0, y.isEmpty ? b.1 : y + "\n" + b.1) : morning(b, y, t)))
            }
            if v2, J.bool(d, "mOn"), let t = time(mins(d, "mMin", 840), daysAhead: i, from: now), t > now.addingTimeInterval(30) {
                if r3 { if let c = afternoon(t, all: !rq) { list.append(at(t, id: "brief.m\(i)", c)) } }          // 1.73.1: when something is missing, or every day
                else if let m = Words.meal(d, on: t) {
                    let c = content(m.0, m.1, to: "food")
                    mealButtons(c, DayFacts(t))
                    list.append(at(t, id: "brief.m\(i)", c))
                }
            }
            if J.bool(d, "wOn"), let t = time(mins(d, "wMin", 1260), daysAhead: i, from: now), t > now.addingTimeInterval(30) {
                if r3, let m = Words.missing(DayFacts(t), evening: true) { list.append(at(t, id: "brief.w\(i)", nudge(m, DayFacts(t)))) }          // 1.73.1
                else if !(r3 && rq), let w = v2 ? Words.wrap2(d, on: t) : Words.wrap(d, on: t) {
                    list.append(at(t, id: "brief.w\(i)", d["x"] == nil ? content(w.0, w.1, to: w.2 ? "foodtab" : "") : evening(w, t)))
                }
            }
        }
        list.sort { a, b in
            let x = (a.trigger as? UNCalendarNotificationTrigger)?.nextTriggerDate() ?? .distantFuture
            let y = (b.trigger as? UNCalendarNotificationTrigger)?.nextTriggerDate() ?? .distantFuture
            return x < y
        }
        replace(prefix: "brief.", with: list, max: 21)
    }

    /// 1.66: the usual meal of this time in one tap, or Add food; and a photo of the meal.
    private func mealButtons(_ c: UNMutableNotificationContent, _ f: DayFacts) {
        let k = Face.mealAt(f.min)
        if let u = f.usual(k) { buttons(c, [("add", "Add " + short(u)), ("photo", "Meal photo")]); logs(c, u, meal: k) }
        else { buttons(c, [("food", "Add food"), ("photo", "Meal photo")]) }
    }

    /// 1.73: a reminder with its buttons: Start when it is about a workout, those for a meal when it is about food.
    private func nudge(_ m: (String, String, String, String), _ t: DayFacts) -> UNMutableNotificationContent {
        let c = content(m.0, m.1, to: m.2)
        if !m.3.isEmpty { buttons(c, [("start", "Start")]); c.userInfo["day"] = m.3 }
        else if m.2 == "food" { mealButtons(c, t) }
        return c
    }

    /// 1.73: the afternoon's reminder, as Android's MealCheck.show: what is missing (Words.missing), or with `all` ("Every day" in the settings) also
    /// how the day stands (Words.noon) with its calories in a ring beside the words; nil: nothing is missing.
    private func afternoon(_ when: Date, all: Bool) -> UNMutableNotificationContent? {
        let t = DayFacts(when)
        if let m = Words.missing(t, evening: false) { return nudge(m, t) }
        guard all else { return nil }
        let c = nudge(Words.noon(t), t)
        if Words.foodFirst(t.d), t.kt > 0, t.kcal > 0 {
            let hues = Glow(dark: true).colors(Face.Hue.kcal(t.kcal, t.kt)), num = Words.n0(t.kcal)
            if let p = NotePictures.attach("ring173|\(num)|\(Words.n0(t.kt))", NoteBadge(v: min(1, t.kcal / t.kt), hues: hues, num: num)) { c.attachments = [p] }
        }
        return c
    }

    /// 1.73: "Show me one now" in Settings → Notifications: the reminder of this time of the day, as it would come now.
    func test() {
        let now = Date(), d = AppGroup.json(AppGroup.todayKey)
        guard J.num(d, "v", 1) >= 2, Words.int(d, "r3") > 0 else { return }
        guard var c = afternoon(now, all: true) else { return }
        if Calendar.current.component(.hour, from: now) >= 17 {
            let t = DayFacts(now)
            if let m = Words.missing(t, evening: true) { c = nudge(m, t) }
            else if let w = Words.wrap2(d, on: now) { c = d["x"] == nil ? content(w.0, w.1, to: w.2 ? "foodtab" : "") : evening(w, now) }
        }
        center.add(UNNotificationRequest(identifier: "now173", content: c, trigger: UNTimeIntervalNotificationTrigger(timeInterval: 1, repeats: false)))
    }

    // MARK: 1.66: the new look of the morning and the evening (Brief.picture and Wrap.picture on Android)

    /// A sunrise with the readiness (or, before GymDay was opened that day, the week's workouts), over what the day holds:
    /// "Push day, about 55 min", "2,960 kcal and 112 g protein today" and the week's count, each on its own line.
    private func morning(_ b: (String, String), _ y: String, _ when: Date) -> UNMutableNotificationContent {
        let t = DayFacts(when), r = Words.ready(t.d, today: t.today), due = t.due, sl = t.fresh ? Words.int(t.d, "sl") : 0
        var title = b.0
        if let r = r {
            let adv = due == nil && t.later != nil ? "A rest day." : Face.say(J.str(t.x, "adv").isEmpty ? r.1 : J.str(t.x, "adv")) + "."
            title = title.trimmingCharacters(in: CharacterSet(charactersIn: ".!:")) + ". " + adv
        }
        var s: [String] = y.isEmpty ? [] : [y]
        let full = y.isEmpty          // 1.78: with yesterday's sentence only what is on today: the week and the readiness are in the picture
        if let q = due {
            let m = Words.int(J.obj(J.obj(t.x, "days"), q.1), "m")
            s.append(q.0 + (m > 0 ? ", about \(m) min" : " today"))
        } else if !t.nextWords.isEmpty { s.append(t.nextWords) }
        if full, t.food && t.kt > 0 { s.append(Words.n0(t.kt) + " kcal" + (t.pt > 0 ? " and " + Words.n0(t.pt) + " g protein" : "") + " today") }
        let week = Words.weekLine(t.d, at: when)
        if full { if r == nil && sl == 0 { s.append(Words.word(t.d, "mf", "Tap for today's readiness and sleep", on: when)) } else if r != nil && !week.isEmpty { s.append(week) } }
        let c = content(title, s.isEmpty ? b.1 : s.joined(separator: "\n"))
        let v = r.map { max(0, min(1, (Double($0.0) ?? 0) / 100)) } ?? (t.goal > 0 ? min(1, Double(t.n) / Double(t.goal)) : 0)
        let num = r?.0 ?? String(t.n), unit = r != nil || t.goal <= 0 ? "" : "/\(t.goal)"
        let cap = r != nil ? (sl > 0 ? "ready · " + Face.hm(sl) + " asleep" : "ready") : sl > 0 ? "this week · " + Face.hm(sl) + " asleep" : "workouts this week"
        if let p = NotePictures.attach("sun|\(num)|\(unit)|\(cap)|\(v)", SunriseCard(num: num, unit: unit, cap: cap, v: v)) { c.attachments = [p] }
        return c
    }

    /// The day as three rings over a night sky: the workout (or the week's count on a day without one), the calories and the protein.
    /// A day with no food logged keeps its plain words, with Add food as a button.
    private func evening(_ w: (String, String, Bool), _ when: Date) -> UNMutableNotificationContent {
        if w.2 {
            let c = content(w.0, w.1, to: "food")
            buttons(c, [("food", "Add food")])
            return c
        }
        let t = DayFacts(when), wn = t.fresh ? J.str(t.d, "wn") : "", min0 = t.fresh ? Words.int(t.d, "wmin") : 0, nm = t.fresh ? Words.int(t.d, "nm") : 0
        let trained = !wn.isEmpty, k = t.kt > 0 && t.kcal >= t.kt * 0.9 && t.kcal <= t.kt * 1.1, p = t.pt > 0 && t.p >= t.pt * 0.97
        let g = Glow(dark: true)
        var parts: [NightPart] = []
        if t.gym {
            parts.append(trained ? NightPart(v: 1, hues: g.colors(.ok), num: min0 > 0 ? "\(min0) min" : "Done", word: wn, sign: "dumbbell.fill")
                         : NightPart(v: t.goal > 0 ? min(1, Double(t.n) / Double(t.goal)) : 0, hues: g.colors(Face.Hue.reach(Double(t.n), Double(t.goal))), num: t.goal > 0 ? "\(t.n) of \(t.goal)" : "\(t.n)", word: "this week", sign: "dumbbell.fill"))
        }
        if t.food && t.kcal > 0 {
            parts.append(NightPart(v: t.kt > 0 ? min(1, t.kcal / t.kt) : 1, hues: g.colors(Face.Hue.kcal(t.kcal, t.kt)), num: Words.n0(t.kcal), word: t.kt > 0 ? "of \(Words.n0(t.kt)) kcal" : "kcal", sign: "flame.fill"))
            if t.pt > 0 { parts.append(NightPart(v: min(1, t.p / t.pt), hues: g.colors(Face.Hue.reach(t.p, t.pt * 0.97)), num: Words.n0(t.p) + " g", word: "of \(Words.n0(t.pt)) g protein", sign: "fork.knife")) }
        }
        if parts.isEmpty { return content(w.0, w.1) }
        let next = Words.tomorrow(t.d, after: when), week = trained ? Words.weekLine(t.d, at: when) : ""
        let wl = trained ? J.str(t.d, "wl") : ""          // 1.71: "You lifted an elephant today.", first
        var text = (nm > 0 ? "\(nm) \(nm == 1 ? "meal" : "meals")\(wl.isEmpty ? " today" : ""). " : "") + (next.isEmpty ? "" : next + ".")
        text = text.trimmingCharacters(in: .whitespaces)
        if !wl.isEmpty { text = text.isEmpty ? wl + " today." : wl + " today.\n" + text }
        if !week.isEmpty { text = text.isEmpty ? week : text + "\n" + week }
        let c = content(trained && k && p ? "All three done tonight" : trained && !t.food ? wn + " done" : w.0, text.isEmpty ? w.1 : text)
        let key = parts.map { "\($0.num)|\($0.word)|\($0.v)" }.joined(separator: "|")
        if let a = NotePictures.attach("night|" + key, NightCard(parts: parts)) { c.attachments = [a] }
        return c
    }
}
