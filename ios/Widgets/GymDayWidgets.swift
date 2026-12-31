import WidgetKit
import SwiftUI
import AppIntents

/// GymDay's widgets, in the new look (1.66, "Glow"): the same as on Android (WeekWidget.java and the others there). The drawing is in
/// Shared/Glow.swift, what they say in Shared/Face.swift. The kinds are the ones of 1.65, so a widget already on a Home Screen
/// changes to the new look by itself; "Week" and "Weeks in a row" are new.
@main
struct GymDayWidgets: WidgetBundle {
    var body: some Widget {
        home
        rest
    }

    @WidgetBundleBuilder private var home: some Widget {
        WeekWidget()
        TodayWidget()
        FoodWidget()
        BarsWidget()
        RecoveryWidget()
        RingWidget()
        StreakWidget()
    }

    @WidgetBundleBuilder private var rest: some Widget {
        LockWidget()
        WorkoutLiveActivity()
        MealPhotoControl()
        AddFoodControl()
        StartWorkoutControl()
    }
}

/// GymDay's theme as the page sent it ("light", "dark" or "auto"; until it has: dark, as GymDay starts).
enum WTheme {
    static var mode: String { AppGroup.defaults.string(forKey: AppGroup.themeKey) ?? "dark" }

    /// Light and Dark always so, Auto as the phone is (the scheme WidgetKit draws the widget in, so it switches with the phone).
    static func isDark(_ phone: ColorScheme) -> Bool {
        switch mode {
        case "light": return false
        case "auto": return phone == .dark
        default: return true
        }
    }

    static func glow(_ phone: ColorScheme) -> Glow { Glow(dark: isDark(phone)) }

    /// The scheme for the system's own parts of a widget (its symbols), the same as the colours.
    static func scheme(_ phone: ColorScheme) -> ColorScheme { isDark(phone) ? .dark : .light }
}

// MARK: when they are drawn

struct DayEntry: TimelineEntry {
    let date: Date
}

/// An entry for now and one for each moment of the next day at which a widget may say something else (the hour's light, a meal's time,
/// the gym's time, midnight); drawn again whenever the page sends new numbers or a button on a widget is pressed.
struct DayProvider: TimelineProvider {
    func placeholder(in context: Context) -> DayEntry { DayEntry(date: Date()) }
    func getSnapshot(in context: Context, completion: @escaping (DayEntry) -> Void) { completion(DayEntry(date: Date())) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<DayEntry>) -> Void) {
        let now = Date(), later = Face.changes(from: now).prefix(14)
        completion(Timeline(entries: [DayEntry(date: now)] + later.map { DayEntry(date: $0) }, policy: .atEnd))
    }
}

/// Recovery changes by the hour: an entry an hour for the next 12 hours.
struct HourProvider: TimelineProvider {
    func placeholder(in context: Context) -> DayEntry { DayEntry(date: Date()) }
    func getSnapshot(in context: Context, completion: @escaping (DayEntry) -> Void) { completion(DayEntry(date: Date())) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<DayEntry>) -> Void) {
        let now = Date()
        completion(Timeline(entries: (0..<12).map { DayEntry(date: now.addingTimeInterval(Double($0) * 3600)) }, policy: .atEnd))
    }
}

// MARK: pieces the widgets share

enum Go {
    static func to(_ s: String) -> URL { URL(string: "gymday://go/" + s) ?? URL(fileURLWithPath: "/") }
    static func start(_ id: String) -> URL { URL(string: "gymday://start/" + (id.isEmpty ? "-" : id)) ?? to("home") }
}

/// The widget's ground: the glass with the light of its hour or subject, and the scheme its parts are drawn in. The widget's own
/// margins are off, so a picture can reach its edge; what is written keeps `pad` from it.
private struct Ground: ViewModifier {
    let g: Glow
    let glow: String
    let phone: ColorScheme
    let url: URL?

    func body(content: Content) -> some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .environment(\.colorScheme, WTheme.scheme(phone))
            .containerBackground(for: .widget) { g.glass(glow) }
            .widgetURL(url)
    }
}

private extension View {
    func ground(_ g: Glow, _ glow: String, _ phone: ColorScheme, url: URL? = nil) -> some View { modifier(Ground(g: g, glow: glow, phone: phone, url: url)) }
}

private let pad: CGFloat = 16

/// The small line at the top of a widget, in the colour of the hour.
private struct Kicker: View {
    let text: String
    let color: Color

    var body: some View {
        Text(text).font(.system(size: 12.5, weight: .semibold)).foregroundStyle(color).lineLimit(1).minimumScaleFactor(0.8)
    }
}

private struct Headline: View {
    let text: String
    let g: Glow
    var size: CGFloat = 20
    var lines = 1

    var body: some View {
        Text(text).font(Glow.num(size)).tracking(-0.2).foregroundStyle(g.ink).lineLimit(lines).minimumScaleFactor(0.72)
    }
}

private struct Small: View {
    let text: String
    let color: Color
    var size: CGFloat = 13

    var body: some View {
        Text(text).font(.system(size: size)).foregroundStyle(color).lineLimit(1).minimumScaleFactor(0.8)
    }
}

/// A line with a small coloured picture in front ("950 kcal left").
private struct Row: View {
    let g: Glow
    let symbol: String
    let tint: Color
    let text: String
    var size: CGFloat = 13.5

    var body: some View {
        HStack(spacing: 7) {
            Image(systemName: symbol).font(.system(size: size - 1, weight: .semibold)).foregroundStyle(tint).frame(width: 18)
            Text(text).font(.system(size: size, weight: .medium)).foregroundStyle(g.ink).lineLimit(1).minimumScaleFactor(0.8)
        }
    }
}

/// One tap logs a food of the person's own; after it the button is Undo for ten minutes. Its words are the food's name, else its short
/// name, else that cut to fit.
private struct LogButton: View {
    let g: Glow
    let log: [String: Any]?
    let added: [String: Any]?
    let meal: String
    var height: CGFloat = 40
    var wide = false

    var body: some View {
        if let a = added {
            Button(intent: UndoLogIntent()) { GlowPill(g: g, word: "Undo", symbol: "arrow.uturn.backward", height: height, wide: wide) }
                .buttonStyle(.plain).accessibilityLabel(Text("Added \(J.str(a, "n")). Undo"))
        } else if let l = log {
            Button(intent: LogFoodIntent(l, meal: meal)) { NamePill(g: g, names: LogButton.names(l), height: height, wide: wide) }
                .buttonStyle(.plain).accessibilityLabel(Text("Add \(J.str(l, "n")), \(Int(J.num(l, "kcal").rounded())) calories"))
        }
    }

    static func names(_ l: [String: Any]) -> [String] {
        let n = J.str(l, "n"), s = J.str(l, "s")
        return s.isEmpty || s == n ? [n] : [n, s]
    }
}

/// A "+" button whose words are the first of `names` that fits, else the last one with its end cut off.
private struct NamePill: View {
    let g: Glow
    let names: [String]
    var height: CGFloat = 40
    var wide = false

    var body: some View {
        ViewThatFits(in: .horizontal) {
            ForEach(names, id: \.self) { n in inside(n).fixedSize(horizontal: true, vertical: false) }
            inside(names.last ?? "")
        }
        .foregroundStyle(g.chipInk)
        .frame(maxWidth: wide ? CGFloat.infinity : nil)
        .frame(height: height)
        .background(Capsule().fill(g.chip).overlay(Capsule().strokeBorder(g.chipLine, lineWidth: 1)))
    }

    private func inside(_ n: String) -> some View {
        HStack(spacing: 6) {
            Image(systemName: "plus").font(.system(size: 13, weight: .bold)).foregroundStyle(g.accent)
            Text(n).font(.system(size: 13.5, weight: .semibold)).lineLimit(1)
        }
        .padding(.horizontal, 13)
    }
}

/// The body at a widget's right edge, with the muscles of the workout lit.
private struct EdgeBody: View {
    let g: Glow
    let lit: [String: Int]
    let female: Bool
    var share: CGFloat = 0.5
    var most: CGFloat = 178

    var body: some View {
        GeometryReader { z in
            let s = CGSize(width: min(most, z.size.width * share), height: z.size.height)
            Image(uiImage: BodyPic.edge(s, lit: lit, female: female, dark: g.dark)).resizable().widgetAccentedRenderingMode(.desaturated)
                .frame(width: s.width, height: s.height)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .trailing)
        }
        .accessibilityHidden(true)
    }
}

/// The week's seven days as spoken.
private func weekSaid(_ t: DayFacts) -> String {
    let names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
    let count = t.goal > 0 ? "\(t.n) of \(t.goal) workouts this week" : "\(t.n) \(t.n == 1 ? "workout" : "workouts") this week"
    let trained = (0..<7).filter { t.on[$0] }.map { names[$0] }
    return count + (trained.isEmpty ? "" : ". Trained: " + trained.joined(separator: ", ")) + (t.nextWords.isEmpty ? "" : ". " + t.nextWords)
}

// MARK: GymDay: the one next thing, whatever the hour (Android's WeekWidget)

struct WeekWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "GymDayWeek", provider: DayProvider()) { e in FaceView(entry: e) }
            .configurationDisplayName("GymDay")
            .description("The one next thing: how ready you are in the morning, your workout with Start, the meal of the hour in one tap, and the workout while you train.")
            .supportedFamilies([.systemSmall, .systemMedium])
            .contentMarginsDisabled()
    }
}

struct FaceView: View {
    let entry: DayEntry
    @Environment(\.widgetFamily) var family
    @Environment(\.colorScheme) var phone

    var body: some View {
        let g = WTheme.glow(phone), t = DayFacts(entry.date), f = Face(t), small = family == .systemSmall
        Group {
            switch f.kind {
            case .live:
                Training(s: WorkoutAttributes.ContentState(card: J.obj(t.w, "w") ?? [:]), g: g, small: small).padding(small ? 14 : pad)
            case .gym:
                if small { smallGym(g, f) } else { gym(g, f) }
            default:
                if small { smallFace(g, f) } else { face(g, f) }
            }
        }
        // a small widget is one place to tap (its own buttons apart): Start on a workout, the food page at a meal
        .ground(g, f.glow, phone, url: f.kind == .gym && small ? Go.start(f.day) : f.kind == .food && small ? Go.to("foodtab") : Go.to("home"))
    }

    /// Before a workout: its name, Start, and the body with its muscles lit.
    private func gym(_ g: Glow, _ f: Face) -> some View {
        ZStack(alignment: .leading) {
            EdgeBody(g: g, lit: f.lit, female: f.female)
            VStack(alignment: .leading, spacing: 0) {
                Kicker(text: f.kicker, color: g.kicker(f.glow))
                Headline(text: f.title, g: g, size: 26).padding(.top, 3)
                Small(text: f.sub, color: g.sub).padding(.top, 3)
                Spacer(minLength: 6)
                Link(destination: Go.start(f.day)) { GlowPill(g: g, word: "Start", symbol: "play.fill", main: true, height: 42) }
                    .accessibilityLabel(Text("Start \(f.title)"))
            }
            .frame(maxWidth: 196, alignment: .leading)
            .padding(pad)
        }
    }

    private func smallGym(_ g: Glow, _ f: Face) -> some View {
        ZStack(alignment: .leading) {
            EdgeBody(g: g, lit: f.lit, female: f.female, share: 0.64, most: 112)
            VStack(alignment: .leading, spacing: 0) {
                Kicker(text: f.kicker == "Today’s workout" ? "Today" : "Next", color: g.kicker(f.glow))
                Headline(text: f.title, g: g, size: 21, lines: 2).padding(.top, 2)
                Spacer(minLength: 4)
                GlowPill(g: g, word: "Start", symbol: "play.fill", main: true, height: 36)
            }
            .frame(maxWidth: 104, alignment: .leading)
            .padding(14)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(f.kicker): \(f.title). Start"))
    }

    /// A ring with the one next thing beside it.
    private func face(_ g: Glow, _ f: Face) -> some View {
        HStack(spacing: 16) {
            GeometryReader { z in
                let s = min(z.size.width, z.size.height, 112)
                GlowRing(g: g, size: s, v: f.v, colors: g.colors(f.hue), num: f.num, unit: f.unit, cap: f.cap).frame(width: z.size.width, height: z.size.height)
            }
            .frame(maxWidth: 112)
            .accessibilityElement(children: .ignore).accessibilityLabel(Text(f.ringSaid))
            VStack(alignment: .leading, spacing: 0) {
                Kicker(text: f.kicker, color: g.kicker(f.glow))
                Headline(text: f.title, g: g, size: 20).padding(.top, 2)
                if !line(f).isEmpty { Small(text: line(f), color: g.sub).padding(.top, 2) }
                if f.food {
                    HStack(spacing: 8) {
                        if f.added != nil || f.log != nil { LogButton(g: g, log: f.log, added: f.added, meal: f.meal) }
                        else { Link(destination: Go.to("food")) { GlowPill(g: g, word: "Add food", symbol: "plus") } }
                        Link(destination: Go.to("mealphoto")) { GlowRound(g: g, symbol: "camera") }.accessibilityLabel(Text("Meal photo"))
                    }
                    .padding(.top, 10)
                } else if f.start {
                    Link(destination: Go.start(f.day)) { GlowPill(g: g, word: "Start", symbol: "play.fill", main: true) }.padding(.top, 10)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(pad)
    }

    private func smallFace(_ g: Glow, _ f: Face) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            GlowRing(g: g, size: 62, v: f.v, colors: g.colors(f.hue), num: f.num, unit: f.unit, cap: f.cap)
                .accessibilityElement(children: .ignore).accessibilityLabel(Text(f.ringSaid))
            Spacer(minLength: 5)
            let act = f.food && (f.added != nil || f.log != nil)
            Headline(text: f.title, g: g, size: 16.5, lines: act ? 1 : 2)
            if act { LogButton(g: g, log: f.log, added: f.added, meal: f.meal, height: 32, wide: true).padding(.top, 6) }
            else if !f.sub.isEmpty { Small(text: f.sub, color: g.sub, size: 12).padding(.top, 2) }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .padding(14)
    }

    private func line(_ f: Face) -> String {
        if let a = f.added { return "Added: " + J.str(a, "n") }
        return f.sub
    }
}

// MARK: Today: readiness, calories, protein and what is next (Android's TodayWidget)

struct TodayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "GymDayToday", provider: DayProvider()) { e in TodayView(entry: e) }
            .configurationDisplayName("GymDay today")
            .description("Readiness, calories and protein left, and your next workout.")
            .supportedFamilies([.systemSmall, .systemMedium])
            .contentMarginsDisabled()
    }
}

struct TodayView: View {
    let entry: DayEntry
    @Environment(\.widgetFamily) var family
    @Environment(\.colorScheme) var phone

    static func dateLine(_ d: Date) -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_GB")
        f.dateFormat = "EEE d MMM"
        return f.string(from: d)
    }

    var body: some View {
        let g = WTheme.glow(phone), t = DayFacts(entry.date), small = family == .systemSmall
        let glow = t.min >= Face.eveningFrom || t.min < Face.dayStarts ? "eve" : t.min < Face.morningTo ? "dawn" : "day"
        let r = Words.ready(t.d, today: t.today)
        let adv = J.str(t.x, "adv").isEmpty ? r?.1 ?? "" : J.str(t.x, "adv")
        let word = r == nil ? "Open for readiness" : adv.isEmpty ? "Readiness" : adv == "Rest or keep it easy" ? "Take it easy" : adv
        let k = t.kt > 0 ? (t.kcal <= t.kt ? Words.n0(t.kt - t.kcal) + " kcal left" : Words.n0(t.kcal - t.kt) + " kcal over") : t.kcal > 0 ? Words.n0(t.kcal) + " kcal eaten" : ""
        let p = t.pt > 0 ? "\(Words.n0(t.p)) of \(Words.n0(t.pt)) g protein" : t.p > 0 ? "\(Words.n0(t.p)) g protein" : ""
        Group {
            if small {
                VStack(alignment: .leading, spacing: 0) {
                    ring(g, t, r, 62)
                    Spacer(minLength: 5)
                    Headline(text: word, g: g, size: 16.5)
                    if t.food || !k.isEmpty { Row(g: g, symbol: "flame.fill", tint: g.tired, text: k.isEmpty ? "No target" : k, size: 12).padding(.top, 4) }
                    if t.gym { Row(g: g, symbol: "dumbbell.fill", tint: g.accent, text: next(t), size: 12).padding(.top, 3) }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .padding(14)
            } else {
                HStack(spacing: 16) {
                    GeometryReader { z in ring(g, t, r, min(z.size.width, z.size.height, 112)).frame(width: z.size.width, height: z.size.height) }.frame(maxWidth: 112)
                    VStack(alignment: .leading, spacing: 0) {
                        Kicker(text: TodayView.dateLine(entry.date), color: g.kicker(glow))
                        Headline(text: word, g: g, size: 19).padding(.top, 2)
                        VStack(alignment: .leading, spacing: 6) {
                            if t.food || !k.isEmpty { Row(g: g, symbol: "flame.fill", tint: g.tired, text: k.isEmpty ? "No calorie target" : k) }
                            if t.food && !p.isEmpty { Row(g: g, symbol: "fork.knife", tint: g.protDot, text: p) }
                            if t.gym { Row(g: g, symbol: "dumbbell.fill", tint: g.accent, text: next(t)) }
                        }
                        .padding(.top, 8)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .padding(pad)
            }
        }
        .ground(g, glow, phone, url: Go.to("home"))
    }

    /// Readiness while the page has it for today, else the week's workouts.
    private func ring(_ g: Glow, _ t: DayFacts, _ r: (String, String)?, _ size: CGFloat) -> some View {
        let v = r.map { max(0, min(1, (Double($0.0) ?? 0) / 100)) } ?? (t.goal > 0 ? min(1, Double(t.n) / Double(t.goal)) : t.n > 0 ? 1 : 0)
        return GlowRing(g: g, size: size, v: v, colors: g.colors(r.map { Face.Hue.ready(Int($0.0) ?? 0) } ?? Face.Hue.reach(Double(t.n), Double(t.goal))), num: r?.0 ?? String(t.n), unit: r != nil || t.goal <= 0 ? "" : "/\(t.goal)",
                        cap: r == nil ? "this week" : "ready")
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(Text(r.map { "Readiness " + $0.0 } ?? (t.goal > 0 ? "\(t.n) of \(t.goal) workouts this week" : "\(t.n) workouts this week")))
    }

    private func next(_ t: DayFacts) -> String {
        let later = t.nextWords, wl = t.done && t.fresh ? J.str(t.d, "wl") : ""          // 1.71: "You lifted an elephant", on the day it was done
        if !wl.isEmpty { return wl }
        if let q = t.due { return q.0 + (t.up == q.0 ? " next" : " today") }
        if t.done || t.on[t.mon0] { return later.isEmpty ? "Done today" : "Done · " + later }
        return later.isEmpty ? "Plan your week" : later
    }
}

// MARK: Food: calories and protein as two rings, and the usual meal of the hour in one tap (Android's FoodWidget)

struct FoodWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "GymDayFood", provider: DayProvider()) { e in FoodView(entry: e) }
            .configurationDisplayName("GymDay food")
            .description("Calories and protein today, your usual meal in one tap, and Meal photo.")
            .supportedFamilies([.systemSmall, .systemMedium])
            .contentMarginsDisabled()
    }
}

struct FoodView: View {
    let entry: DayEntry
    @Environment(\.widgetFamily) var family
    @Environment(\.colorScheme) var phone

    var body: some View {
        let g = WTheme.glow(phone), t = DayFacts(entry.date), small = family == .systemSmall
        let d = AppGroup.json(AppGroup.foodKey), fresh = J.str(d, "day") == t.today, more = WLog.sums(entry.date)
        let kcal = max(0, (fresh ? J.num(d, "kcal") : 0) + more.0), kt = J.num(d, "kt"), p = max(0, (fresh ? J.num(d, "p") : 0) + more.1), pt = J.num(d, "pt")
        let meal = Face.mealAt(t.min), usual = t.food ? t.usual(meal) : nil
        let last = WLog.last(entry.date), added = last.flatMap { J.str($0, "k").isEmpty || J.str($0, "k") == "food" ? $0 : nil }
        let num = kt > 0 ? Words.n0(abs(kt - kcal)) : Words.n0(kcal), cap = kt > 0 ? (kcal <= kt ? "left" : "over") : "kcal"
        let said = Words.n0(kcal) + " calories eaten" + (kt > 0 ? ", \(num) \(cap)" : "") + (pt > 0 ? ", \(Words.n0(p)) of \(Words.n0(pt)) grams of protein" : "")
        let kh = Face.Hue.kcal(kcal, kt), ph = Face.Hue.reach(p, pt)          // blue on the way, green when it is there, amber more than a tenth over
        let rings = { (s: CGFloat) in
            FoodRings(g: g, size: s, kcal: kt > 0 ? min(1, kcal / kt) : 0, prot: pt > 0 ? min(1, p / pt) : 0, withProt: pt > 0, num: num, cap: cap, kHue: kh, pHue: ph)
                .accessibilityElement(children: .ignore).accessibilityLabel(Text(said))
        }
        Group {
            if small {
                VStack(spacing: 0) {
                    HStack(alignment: .top) {
                        rings(78)
                        Spacer(minLength: 4)
                        VStack(alignment: .trailing, spacing: 5) {
                            amount(g, g.tone(kh), Words.n0(kcal), "", open: true)
                            amount(g, g.tone(ph), Words.n0(p) + " g", "")
                        }
                    }
                    Spacer(minLength: 6)
                    if added != nil || usual != nil { LogButton(g: g, log: usual, added: added, meal: meal, height: 34, wide: true) }
                    else { GlowPill(g: g, word: "Add food", symbol: "plus", height: 34, wide: true) }
                }
                .padding(14)
            } else {
                HStack(spacing: 16) {
                    GeometryReader { z in rings(min(z.size.width, z.size.height, 122)).frame(width: z.size.width, height: z.size.height) }.frame(maxWidth: 122)
                    VStack(alignment: .leading, spacing: 0) {
                        amount(g, g.tone(kh), Words.n0(kcal), kt > 0 ? "of \(Words.n0(kt)) kcal" : "kcal", open: true)
                        amount(g, g.tone(ph), Words.n0(p) + " g", pt > 0 ? "of \(Words.n0(pt)) g protein" : "protein").padding(.top, 6)
                        Kicker(text: added.map { "Added: " + J.str($0, "n") } ?? (usual == nil ? "Today" : "Your usual " + Face.mealName(meal)), color: g.kicker("food")).padding(.top, 9)
                        HStack(spacing: 8) {
                            if added != nil || usual != nil { LogButton(g: g, log: usual, added: added, meal: meal) }
                            else { Link(destination: Go.to("food")) { GlowPill(g: g, word: "Add food", symbol: "plus") } }
                            Link(destination: Go.to("mealphoto")) { GlowRound(g: g, symbol: "camera") }.accessibilityLabel(Text("Meal photo"))
                        }
                        .padding(.top, 6)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .padding(pad)
            }
        }
        .ground(g, "food", phone, url: Go.to(small && added == nil && usual == nil ? "food" : "foodtab"))
    }

    /// Which line is which ring: an open ring for the outer one, a dot for the inner one, each in its ring's colour.
    private func amount(_ g: Glow, _ dot: Color, _ n: String, _ of: String, open: Bool = false) -> some View {
        HStack(spacing: 7) {
            ZStack {
                Circle().stroke(open ? dot : Color.clear, lineWidth: 2).frame(width: 8, height: 8)
                Circle().fill(open ? Color.clear : dot).frame(width: 8, height: 8)
            }
            .frame(width: 10, height: 10)
            (Text(n).font(.system(size: 13, weight: .semibold)).foregroundStyle(g.ink) + Text(of.isEmpty ? "" : "  " + of).font(.system(size: 13)).foregroundStyle(g.sub))
                .lineLimit(1).minimumScaleFactor(0.75)
        }
    }
}

// MARK: Week: the workouts of the week as seven bars (1.66; Android's BarsWidget)

struct BarsWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "GymDayBars", provider: DayProvider()) { e in BarsView(entry: e) }
            .configurationDisplayName("GymDay week")
            .description("Your week in seven bars, the next workout and the weeks in a row.")
            .supportedFamilies([.systemMedium])
            .contentMarginsDisabled()
    }
}

struct BarsView: View {
    let entry: DayEntry
    @Environment(\.colorScheme) var phone

    var body: some View {
        let g = WTheme.glow(phone), t = DayFacts(entry.date)
        let next = t.w["w"] is [String: Any] ? "Training now" : t.due.map { $0.0 + (t.up == $0.0 ? " next" : " today") } ?? t.nextWords
        HStack(spacing: 14) {
            VStack(alignment: .leading, spacing: 0) {
                Kicker(text: "This week", color: g.kicker("week"))
                (Text("\(t.n)").font(Glow.num(40)).foregroundStyle(g.ink)
                 + Text(t.goal > 0 ? " of \(t.goal)" : t.n == 1 ? " workout" : " workouts").font(Glow.num(20)).foregroundStyle(g.sub))
                    .lineLimit(1).minimumScaleFactor(0.6)
                if !next.isEmpty { Small(text: next, color: g.sub) }
                if t.streak > 0 {
                    HStack(spacing: 5) {
                        Image(systemName: "flame.fill").font(.system(size: 12, weight: .semibold))
                        Text("\(t.streak) \(t.streak == 1 ? "week" : "weeks") in a row").font(.system(size: 13, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.75)
                    }
                    .foregroundStyle(g.warm)
                    .padding(.top, 9)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            GlowBars(g: g, mins: t.mins, on: t.on, next: t.nextDay, today: t.mon0).frame(maxWidth: 170)
        }
        .padding(pad)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(weekSaid(t) + (t.streak > 0 ? ". \(t.streak) weeks in a row" : "")))
        .ground(g, "week", phone, url: Go.to("home"))
    }
}

// MARK: the week as a ring (Android's RingWidget)

struct RingWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "GymDayRing", provider: DayProvider()) { e in RingView(entry: e) }
            .configurationDisplayName("GymDay week ring")
            .description("Your week as a ring of seven days, and today's workout.")
            .supportedFamilies([.systemSmall])
            .contentMarginsDisabled()
    }
}

struct RingView: View {
    let entry: DayEntry
    @Environment(\.colorScheme) var phone

    var body: some View {
        let g = WTheme.glow(phone), t = DayFacts(entry.date), next = t.nextWords
        // after today's workout: what is next, not "today" again
        let foot = !(t.w["w"] is [String: Any]) && (t.done || t.on[t.mon0]) ? (next.isEmpty ? "Done today" : next) : WeekInfo(t.w, entry.date).foot
        VStack(spacing: 8) {
            GeometryReader { z in
                GlowWeekRing(g: g, size: min(z.size.width, z.size.height), on: t.on, today: t.mon0, num: "\(t.n)", unit: t.goal > 0 ? "/\(t.goal)" : "", hueOf: Face.Hue.reach(Double(t.n), Double(t.goal)))
                    .frame(width: z.size.width, height: z.size.height)
            }
            Text(foot).font(.system(size: 12.5, weight: .semibold)).foregroundStyle(g.cap).lineLimit(1).minimumScaleFactor(0.75)
        }
        .padding(14)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(weekSaid(t) + ". " + foot))
        .ground(g, "week", phone, url: Go.to("home"))
    }
}

// MARK: weeks in a row (1.66; Android's StreakWidget)

struct StreakWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "GymDayStreak", provider: DayProvider()) { e in StreakView(entry: e) }
            .configurationDisplayName("GymDay streak")
            .description("How many weeks in a row you reached your goal.")
            .supportedFamilies([.systemSmall])
            .contentMarginsDisabled()
    }
}

struct StreakView: View {
    let entry: DayEntry
    @Environment(\.colorScheme) var phone

    var body: some View {
        let g = WTheme.glow(phone), t = DayFacts(entry.date), left = t.goal - t.n
        let foot = t.streak == 1 ? "week in a row" : t.streak > 1 || t.goal <= 0 ? "weeks in a row" : left > 0 && left < t.goal ? "\(left) more to start" : "weeks in a row"
        VStack(spacing: 8) {
            GeometryReader { z in
                StreakRing(g: g, size: min(z.size.width, z.size.height), weeks: t.streak).frame(width: z.size.width, height: z.size.height)
            }
            Text(foot).font(.system(size: 12.5, weight: .semibold)).foregroundStyle(g.warm).lineLimit(1).minimumScaleFactor(0.75)
        }
        .padding(14)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(t.streak) \(t.streak == 1 ? "week" : "weeks") in a row at your goal" + (t.goal > 0 && left > 0 ? ". \(left) more this week to keep it" : "")))
        .ground(g, "streak", phone, url: Go.to("home"))
    }
}

/// What the Lock Screen and the ring say about the week, from the JSON the page writes ("wData"), worked out for `date` (so it is right
/// after midnight and in a new week without the app opened).
struct WeekInfo {
    let done: Int
    let goal: Int
    /// Today's workout, the one running, or the last one.
    let foot: String
    /// Today's planned workout ("" on a rest day or with no weekly plan) and whether a workout is running.
    let todayName: String
    let training: Bool
    let spoken: String

    init(_ d: [String: Any], _ date: Date) {
        let ws = Date(timeIntervalSince1970: J.num(d, "ws") / 1000)
        let thisWeek = date >= ws && date.timeIntervalSince(ws) < 7 * 86400
        let k = thisWeek ? Words.int(d, "n") : 0, g = Words.int(d, "goal")
        let run = d["w"] as? [String: Any], t = WeekInfo.today(d, date)
        let name: String = t.map { J.str($0, "name").isEmpty ? "Workout" : J.str($0, "name") } ?? ""
        let last = J.str(d, "last")
        var f: String
        if let run = run {
            f = "Training: " + (J.str(run, "title").isEmpty ? "Workout" : J.str(run, "title"))
        } else if J.bool(d, "sched") {
            f = name.isEmpty ? "Rest day today" : name + " today"
        } else {
            f = last.isEmpty ? "Ready when you are" : "Last: " + last
        }
        done = k
        goal = g
        training = run != nil
        todayName = name
        foot = f
        spoken = (g > 0 ? "\(k) of \(g) workouts this week" : "\(k) " + (k == 1 ? "workout" : "workouts") + " this week") + ". " + f
    }

    /// Today's day from the week plan (Sunday first), if the plan has one for today.
    static func today(_ d: [String: Any], _ date: Date) -> [String: Any]? {
        let wd = Calendar.current.component(.weekday, from: date) - 1          // 0 = Sunday
        let plan = (d["plan"] as? [Any]) ?? []
        return J.bool(d, "sched") && wd < plan.count ? plan[wd] as? [String: Any] : nil
    }

    /// "2/4" or "2"
    var fraction: String { goal > 0 ? "\(done)/\(goal)" : "\(done)" }
}

// MARK: Recovery: the page's body from the front and the back, each muscle in the Recovery page's colours (Android's BodyWidget)

/// GymDay's recovery as the page sends it ("rData"; see BodyWidget.java on Android): each % rises evenly to 100 by its hours,
/// so the widget is right as the hours pass without the app opened.
enum Rec {
    static let groups = ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Forearms", "Core", "Quads", "Hamstrings", "Glutes", "Calves"]
    /// The parts of the figure and the muscle group each belongs to (body.js META).
    static let parts: [[String]] = [
        ["upperChest", "midChest", "lowerChest", "serratus"], ["upperTraps", "midTraps", "lowerTraps", "rhomboids", "teres", "latsUpper", "latsLower", "lowerBack", "neck"],
        ["frontDelt", "sideDelt", "rearDelt", "rotatorCuff"], ["bicepsLong", "bicepsShort", "brachialis"], ["tricepsLong", "tricepsLat", "tricepsMed"],
        ["brachiorad", "foreFlex", "foreExt"], ["absUpper", "absLower", "obliques", "hipFlexors"], ["rectusFem", "vastusLat", "vastusMed", "adductors"],
        ["hamsOuter", "hamsInner"], ["gluteMain", "gluteSide", "abductors"], ["gastroMed", "gastroLat", "soleus", "tibialis"],
    ]
    /// Ready, almost, half way, still resting: light in the middle, colour at the edge.
    private static let dark: [(UInt32, UInt32)] = [(0x43DB92, 0x1C9E62), (0x5AB2FF, 0x2470E8), (0xFFC44F, 0xDF8F0C), (0xFF7E70, 0xD43A33)]
    private static let light: [(UInt32, UInt32)] = [(0x53D69A, 0x27A86C), (0x6BB4FF, 0x2F78EA), (0xF3AE36, 0xCC8100), (0xFF8579, 0xDE463E)]

    static func pctNow(_ p0: Double, _ left: Double, _ since: Double) -> Int {
        var p = max(0, min(100, p0))
        if p < 100 && left > 0 && since > 0 { p += (100 - p) * min(1, since / left) }
        return Int(max(0, min(100, (p / 5).rounded() * 5)))
    }

    private static func num(_ a: [Any], _ i: Int, _ dflt: Double) -> Double { i < a.count ? ((a[i] as? NSNumber)?.doubleValue ?? dflt) : dflt }

    private static func hoursSince(_ r: [String: Any], _ now: Date) -> Double {
        let ms = now.timeIntervalSince1970 * 1000
        return max(0, (ms - J.num(r, "t", ms)) / 3_600_000)
    }

    /// Each muscle group's % now; empty when the page has sent nothing yet.
    static func now(_ r: [String: Any], _ date: Date) -> [String: Int] {
        guard let g = r["g"] as? [Any] else { return [:] }
        let since = hoursSince(r, date)
        var out: [String: Int] = [:]
        for x in g {
            guard let a = x as? [Any], let name = a.first as? String, !name.isEmpty else { continue }
            out[name] = pctNow(num(a, 1, 100), num(a, 2, 0), since)
        }
        return out
    }

    /// The colour of a %, with the Recovery page's own limits.
    static func state(_ p: Int) -> Int { p >= 100 ? 0 : p >= 65 ? 1 : p >= 35 ? 2 : 3 }

    static func dot(_ p: Int) -> Color { said(dark[state(p)].1) }

    static func paint(_ g: [String: Int], dark d: Bool) -> BodyPic.Paint {
        var m: [String: (UInt32, UInt32)] = [:]
        for (i, name) in groups.enumerated() {
            guard let p = g[name] else { continue }
            for part in parts[i] { m[part] = (d ? dark : light)[state(p)] }
        }
        return { m[$0] }
    }

    /// The muscles under 100%, most tired first (GymDay's order among equals).
    static func tired(_ g: [String: Int]) -> [String] {
        groups.enumerated().filter { (g[$0.element] ?? 100) < 100 }
            .sorted { a, b in
                let pa = g[a.element] ?? 100, pb = g[b.element] ?? 100
                return pa != pb ? pa < pb : a.offset < b.offset
            }
            .map { $0.element }
    }

    /// The line for the next workout: today's while it is still to do, else the next planned one, else (no plan) the next in the list.
    static func foot(_ r: [String: Any], _ t: DayFacts, fresh: Bool) -> String {
        if let run = t.w["w"] as? [String: Any] { return "Training: " + (J.str(run, "title").isEmpty ? "Workout" : J.str(run, "title")) }
        let dr = J.obj(r, "dr")
        if J.bool(t.w, "sched") {
            if t.done || t.on[t.mon0] {
                guard let l = t.later else { return "Done today" }
                if let x = dr?[J.str(t.plan(l.2), "id")] as? [Any] { return ready(x, r, t.now) }
                return l.0 + " " + l.1
            }
            guard let d = WeekInfo.today(t.w, t.now) else { return "Rest day today" }
            guard let x = dr?[J.str(d, "id")] as? [Any] else { return (J.str(d, "name").isEmpty ? "Workout" : J.str(d, "name")) + " today" }
            return ready(x, r, t.now)
        }
        let nx = J.str(r, "nx")
        if !nx.isEmpty, let x = dr?[nx] as? [Any] { return ready(x, r, t.now) }
        return fresh ? "Ready to train" : ""
    }

    private static func ready(_ x: [Any], _ r: [String: Any], _ date: Date) -> String {
        let p = pctNow(num(x, 0, 100), num(x, 1, 0), hoursSince(r, date))
        let name = (x.count > 2 ? x[2] as? String : nil) ?? ""
        let n = name.isEmpty ? "your workout" : name
        return p >= 85 ? "Ready for " + n : p >= 65 ? n + " almost ready" : n + " needs rest"
    }
}

struct RecoveryWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "GymDayRecovery", provider: HourProvider()) { e in RecoveryView(entry: e) }
            .configurationDisplayName("GymDay recovery")
            .description("Your body with each muscle's recovery, and whether your next workout is ready.")
            .supportedFamilies([.systemSmall, .systemMedium])
            .contentMarginsDisabled()
    }
}

struct RecoveryView: View {
    let entry: DayEntry
    @Environment(\.widgetFamily) var family
    @Environment(\.colorScheme) var phone

    var body: some View {
        let g = WTheme.glow(phone), t = DayFacts(entry.date), r = AppGroup.json(AppGroup.recKey), small = family == .systemSmall
        let m = Rec.now(r, entry.date), known = !m.isEmpty, tired = Rec.tired(m), fresh = known && tired.isEmpty
        let foot = known ? Rec.foot(r, t, fresh: fresh) : ""
        let title = !known ? "Recovery" : !foot.isEmpty ? foot : fresh ? "All fresh" : "Still recovering"
        let few = tired.prefix(2).map { "\($0) \(m[$0] ?? 100)%" }
        let sub = !known ? "Train to see it here" : fresh ? "Every muscle is ready" : few.first! + (tired.count > 2 ? " · \(tired.count - 1) more" : few.count > 1 ? " · " + few[1] : "")
        let said = !known ? "nothing yet" : fresh ? "every muscle is ready" : tired.prefix(3).map { "\($0) \(m[$0] ?? 100)% recovered" }.joined(separator: ", ")
        Group {
            if small {
                VStack(alignment: .leading, spacing: 0) {
                    pair(g, m, female: J.str(t.x, "sex") == "f").frame(maxWidth: .infinity)
                    Spacer(minLength: 5)
                    Headline(text: title, g: g, size: 15.5)
                    Small(text: sub, color: known && !fresh ? g.tired : g.sub, size: 12).padding(.top, 1)
                }
                .padding(14)
            } else {
                HStack(spacing: 16) {
                    pair(g, m, female: J.str(t.x, "sex") == "f")
                    VStack(alignment: .leading, spacing: 0) {
                        Headline(text: title, g: g, size: 18)
                        if fresh || !known { Small(text: sub, color: g.sub).padding(.top, 4) }
                        ForEach(Array(tired.prefix(3)), id: \.self) { n in
                            HStack(spacing: 8) {
                                Circle().fill(Rec.dot(m[n] ?? 100)).frame(width: 9, height: 9)
                                (Text(n).foregroundStyle(g.ink) + Text("  \(m[n] ?? 100)%").foregroundStyle(g.sub)).font(.system(size: 13.5, weight: .medium)).lineLimit(1).minimumScaleFactor(0.8)
                            }
                            .padding(.top, 7)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .padding(pad)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Recovery: " + said + (foot.isEmpty ? "" : ". " + foot)))
        .ground(g, "rec", phone, url: Go.to("recovery"))
    }

    /// The body from the front and the back.
    private func pair(_ g: Glow, _ m: [String: Int], female: Bool) -> some View {
        let s = CGSize(width: 46, height: 125), paint = Rec.paint(m, dark: g.dark)
        return HStack(spacing: 10) {
            ForEach([false, true], id: \.self) { back in
                Image(uiImage: BodyPic.whole(s, back: back, female: female, dark: g.dark, paint: paint)).resizable().widgetAccentedRenderingMode(.fullColor).scaledToFit()
            }
        }
    }
}

// MARK: the workout while it runs: on the widget and on the Lock Screen (WorkoutLiveActivity)

/// The workout's timer: running in the light blue, standing still in grey when paused.
struct TimerText: View {
    let s: WorkoutAttributes.ContentState
    let g: Glow

    var body: some View {
        if s.paused || s.ended {
            Text(s.still).foregroundStyle(g.sub)
        } else {
            // timerInterval is the Live Activity timer: it keeps ticking on the Lock Screen (the .timer date style showed "2 minutes" there)
            Text(timerInterval: s.base...Date.distantFuture, countsDown: false, showsHours: true)
                .foregroundStyle(g.timer).multilineTextAlignment(.trailing)
        }
    }
}

/// The workout's two buttons (Tick set and Pause; Resume and Finish when paused), as on Android's widget.
struct WorkoutButtons: View {
    let s: WorkoutAttributes.ContentState
    let g: Glow
    var height: CGFloat = 40
    var most = 2

    var body: some View {
        HStack(spacing: 8) {
            ForEach(Array(s.two.prefix(most)), id: \.self) { b in
                if b.id == "finish" {          // 1.80: opens GymDay
                    Button(intent: FinishWorkoutIntent()) { GlowPill(g: g, word: b.word, symbol: b.symbol, main: b.main, height: height, wide: true) }
                        .buttonStyle(.plain)
                } else {
                    Button(intent: WorkoutButtonIntent(action: b.id)) { GlowPill(g: g, word: b.word, symbol: b.symbol, main: b.main, height: height, wide: true) }
                        .buttonStyle(.plain)
                }
            }
        }
    }
}

/// The running workout: the exercise and its timer, the set with its weight and reps, the sets as a bar in pieces, and the two buttons.
struct Training: View {
    let s: WorkoutAttributes.ContentState
    let g: Glow
    var small = false

    var body: some View {
        let ex = s.ex.isEmpty ? s.title : s.ex, set = s.set.isEmpty ? s.text : s.set
        if small {
            VStack(alignment: .leading, spacing: 0) {
                TimerText(s: s, g: g).font(Glow.num(27).monospacedDigit()).lineLimit(1).minimumScaleFactor(0.7)
                Text(ex).font(.system(size: 14, weight: .semibold)).foregroundStyle(g.ink).lineLimit(1).minimumScaleFactor(0.8).padding(.top, 3)
                Small(text: s.paused ? "Paused" : s.aim.isEmpty ? set : s.aim, color: g.sub, size: 12.5).padding(.top, 1)
                Spacer(minLength: 4)
                if s.total > 0 { GlowSegs(g: g, list: s.pieces, done: s.done, height: 5).padding(.bottom, 9) }
                WorkoutButtons(s: s, g: g, height: 34, most: 1)
            }
        } else {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .firstTextBaseline, spacing: 10) {
                    Headline(text: ex, g: g, size: 20)
                    Spacer(minLength: 4)
                    TimerText(s: s, g: g).font(Glow.num(21).monospacedDigit()).lineLimit(1).fixedSize(horizontal: s.paused, vertical: false)
                }
                (Text(s.paused ? "Paused" + (set.isEmpty ? "" : " · " + set) : set).foregroundStyle(g.sub)
                 + Text(s.aim.isEmpty ? "" : (set.isEmpty ? "" : " · ") + s.aim).fontWeight(.semibold).foregroundStyle(g.ink))
                    .font(.system(size: 13.5)).lineLimit(1).minimumScaleFactor(0.8).padding(.top, 3)
                Spacer(minLength: 6)
                if s.total > 0 { GlowSegs(g: g, list: s.pieces, done: s.done).padding(.bottom, 12).accessibilityHidden(true) }
                WorkoutButtons(s: s, g: g)
            }
        }
    }
}

// MARK: the Lock Screen: this week's ring, today's workout with the calories left and readiness, or one line

struct LockWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "GymDayLock", provider: DayProvider()) { e in LockView(entry: e) }
            .configurationDisplayName("GymDay")
            .description("This week's workouts, today's workout, the calories left and your readiness.")
            .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}

struct LockView: View {
    let entry: DayEntry
    @Environment(\.widgetFamily) var family

    var body: some View {
        let t = DayFacts(entry.date), info = WeekInfo(t.w, entry.date), f = Face(t)
        Group {
            switch family {
            case .accessoryCircular:
                Gauge(value: Double(info.done), in: 0...Double(max(1, info.goal > 0 ? info.goal : info.done))) {
                    Image(systemName: "dumbbell.fill")
                } currentValueLabel: {
                    Text(info.fraction).minimumScaleFactor(0.6)
                }
                .gaugeStyle(.accessoryCircularCapacity)
                .widgetAccentable()
                .accessibilityLabel(Text(info.spoken))
            case .accessoryRectangular:
                // 1.66: the one next thing here too, with the ring's number
                HStack(spacing: 8) {
                    if f.kind != .live && f.kind != .gym && !f.num.isEmpty {
                        Gauge(value: max(0, min(1, f.v))) { EmptyView() } currentValueLabel: {
                            if f.num == "#check" { Image(systemName: "checkmark") } else { Text(f.num).minimumScaleFactor(0.5) }
                        }
                        .gaugeStyle(.accessoryCircularCapacity)
                        .widgetAccentable()
                        .accessibilityLabel(Text(f.ringSaid))
                    }
                    VStack(alignment: .leading, spacing: 1) {
                        Text(f.kind == .live ? info.foot : f.title).font(.system(size: 14.5, weight: .semibold)).lineLimit(2).minimumScaleFactor(0.8).widgetAccentable()
                        if !f.sub.isEmpty { Text(f.sub).font(.system(size: 12.5)).foregroundStyle(.secondary).lineLimit(1).minimumScaleFactor(0.8) }
                    }
                    Spacer(minLength: 0)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            default:
                Label(info.training ? info.foot
                      : (info.todayName.isEmpty ? "" : info.todayName + " today · ") + (info.goal > 0 ? "\(info.done) of \(info.goal)" : "\(info.done) this week"),
                      systemImage: "dumbbell.fill")
            }
        }
        .containerBackground(.clear, for: .widget)
        .widgetURL(f.kind == .gym ? Go.start(f.day) : Go.to(f.kind == .live ? "workout" : "home"))          // (1.80: during a workout, the workout)
    }
}

// MARK: Control Center buttons (Android's Quick Settings tiles)

struct MealPhotoControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "app.gymday.control.mealphoto") {
            ControlWidgetButton(action: OpenMealPhotoIntent()) {
                Label("Meal photo", systemImage: "camera.fill")
            }
        }
        .displayName("Meal photo")
        .description("Opens GymDay's camera for a meal photo.")
    }
}

struct AddFoodControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "app.gymday.control.food") {
            ControlWidgetButton(action: OpenAddFoodIntent()) {
                Label("Add food", systemImage: "fork.knife")
            }
        }
        .displayName("Add food")
        .description("Opens GymDay's food search.")
    }
}

struct StartWorkoutControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "app.gymday.control.start") {
            ControlWidgetButton(action: StartWorkoutIntent()) {
                Label("Start workout", systemImage: "figure.strengthtraining.traditional")
            }
        }
        .displayName("Start workout")
        .description("Opens GymDay to start today's workout.")
    }
}
