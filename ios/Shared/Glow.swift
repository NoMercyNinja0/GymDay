import SwiftUI
import UIKit
import CoreText

/// 1.66: the look of everything GymDay draws outside its page: dark blue glass (or white, when GymDay is light)
/// with the light of the hour, big calm numbers in Outfit, rings and bars from blue to cyan, and the page's own body figure. The same
/// colours and shapes as Android's (tools/gen_look.py and Look.java there).
/// 1.78 (81): the blues in the colour chosen in Fun mode (Tint.swift); said(…) is a colour that means something and stays.
func hue(_ v: UInt32, _ a: Double = 1) -> Color { said(Tint.of(v), a) }

func said(_ v: UInt32, _ a: Double = 1) -> Color {
    Color(.sRGB, red: Double((v >> 16) & 0xFF) / 255, green: Double((v >> 8) & 0xFF) / 255, blue: Double(v & 0xFF) / 255, opacity: a)
}

struct Glow {
    let dark: Bool

    init(dark: Bool) {
        self.dark = dark
        Tint.load(AppGroup.defaults.string(forKey: Tint.key) ?? "")
    }

    var ink: Color { dark ? .white : hue(0x0B1B3A) }
    var sub: Color { dark ? hue(0xB4C3DE) : hue(0x51617F) }
    var cap: Color { dark ? hue(0xC3D0E6) : hue(0x51617F) }
    var track: Color { dark ? Color.white.opacity(0.10) : hue(0x143278, 0.09) }
    var line: Color { dark ? Color.white.opacity(0.09) : hue(0x143278, 0.08) }
    var chip: Color { dark ? Color.white.opacity(0.10) : hue(0x1E50C8, 0.08) }
    var chipLine: Color { dark ? Color.white.opacity(0.15) : hue(0x1E50C8, 0.14) }
    var chipInk: Color { dark ? hue(0xEEF4FF) : hue(0x10244D) }
    var accent: Color { dark ? hue(0x5FE4FF) : hue(0x1F62E6) }
    var timer: Color { dark ? hue(0x6FE9FF) : hue(0x0B5FC2) }
    var warm: Color { dark ? hue(0xFFDDB8) : hue(0x8F4A0B) }
    var tired: Color { dark ? hue(0xFFC58A) : hue(0xA8480A) }
    var day7: Color { dark ? hue(0x9DB0D0) : hue(0x51617F) }
    var protDot: Color { dark ? hue(0x7CE58F) : hue(0x23A35E) }
    static var btnInk: Color { hue(0x03101E) }
    static var button: LinearGradient { LinearGradient(colors: [hue(0x4C93FF), hue(0x22E3FF)], startPoint: .leading, endPoint: .trailing) }

    /// The small line at the top has the colour of the hour or the subject.
    func kicker(_ glow: String) -> Color {
        switch glow {
        case "dawn": return dark ? hue(0xFFCF9B) : hue(0xA8480A)
        case "eve": return dark ? hue(0xCDBFFF) : hue(0x5A44C8)
        case "food": return dark ? hue(0x9FE9DB) : hue(0x0B7466)
        default: return dark ? hue(0x7FE6FF) : hue(0x0E6FB8)
        }
    }

    func colors(_ h: Face.Hue) -> [Color] {
        switch h {
        case .go: return dark ? [hue(0x3D9BFF), hue(0x3D9BFF)] : [hue(0x1565E0), hue(0x1565E0)]
        case .ok: return dark ? [hue(0x3DDC97), hue(0x3DDC97)] : [hue(0x1DA578), hue(0x1DA578)]
        case .warn: return dark ? [hue(0xFFB938), hue(0xFFB938)] : [hue(0xCC8100), hue(0xCC8100)]
        case .bad: return dark ? [hue(0xFF5C6C), hue(0xFF5C6C)] : [hue(0xCC3338), hue(0xCC3338)]
        }
    }

    /// The same as one plain colour.
    func tone(_ h: Face.Hue) -> Color { colors(h)[0] }

    // MARK: letters
    /// Outfit is inside the app (Look/); iOS has to be told about it once in each process.
    static let letters: Bool = {
        for n in ["Outfit-Medium", "Outfit-SemiBold"] {
            if let u = Bundle.main.url(forResource: n, withExtension: "ttf", subdirectory: "Look") ?? Bundle.main.url(forResource: n, withExtension: "ttf") {
                CTFontManagerRegisterFontsForURL(u as CFURL, .process, nil)
            }
        }
        return UIFont(name: "Outfit-Medium", size: 12) != nil
    }()

    static func num(_ size: CGFloat, bold: Bool = false) -> Font {
        letters ? .custom(bold ? "Outfit-SemiBold" : "Outfit-Medium", fixedSize: size) : .system(size: size, weight: bold ? .semibold : .medium, design: .rounded)
    }

    // MARK: the glass and its two lights
    /// (x, y as parts of the widget, radius, colour and strength in the dark, colour and strength in the light)
    private static let lights: [String: [(Double, Double, CGFloat, UInt32, Double, UInt32, Double)]] = [
        "dawn": [(0.06, 1.16, 210, 0xFFA054, 0.52, 0xFFAA5A, 0.42), (1.0, -0.12, 230, 0x4696FF, 0.34, 0x78B4FF, 0.35)],
        "day": [(0.88, 0.30, 210, 0x22AAFF, 0.38, 0x50AAFF, 0.35), (0.0, 1.20, 190, 0x3D8BFF, 0.18, 0x789BFF, 0.16)],
        "eve": [(0.03, 1.12, 215, 0x805CFF, 0.50, 0x967BFF, 0.35), (1.04, -0.10, 210, 0xFF6EAA, 0.22, 0xFF8CBE, 0.20)],
        "live": [(0.50, 1.28, 230, 0x22E3FF, 0.34, 0x50D2FF, 0.30), (0.0, -0.10, 170, 0x3D8BFF, 0.12, 0x789BFF, 0.14)],
        "week": [(0.80, 1.18, 220, 0x22C8FF, 0.30, 0x50C8FF, 0.30), (0.0, -0.10, 170, 0x3D8BFF, 0.12, 0x789BFF, 0.14)],
        "food": [(0.10, 1.16, 210, 0x2FD8C4, 0.36, 0x46D8C0, 0.32), (1.0, -0.12, 180, 0x3D8BFF, 0.12, 0x789BFF, 0.14)],
        "rec": [(0.50, 0.36, 130, 0x2FD8C4, 0.22, 0x46D8C0, 0.25), (1.0, 1.10, 120, 0x3D8BFF, 0.08, 0x789BFF, 0.14)],
        "streak": [(0.50, 1.12, 135, 0xFF9646, 0.48, 0xFFAA5A, 0.40), (0.0, -0.10, 120, 0x3D8BFF, 0.12, 0x789BFF, 0.14)],
    ]

    func glass(_ glow: String) -> some View {
        ZStack {
            LinearGradient(stops: dark ? [.init(color: hue(0x182B4E), location: 0), .init(color: hue(0x0D182B), location: 0.55), .init(color: hue(0x0A111F), location: 1)]
                           : [.init(color: .white, location: 0), .init(color: hue(0xF2F6FF), location: 0.55), .init(color: hue(0xE9F0FF), location: 1)],
                           startPoint: .top, endPoint: .bottom)
            ForEach(Array((Glow.lights[glow] ?? []).enumerated()), id: \.offset) { _, l in
                let c = dark ? hue(l.3) : hue(l.5), a = dark ? l.4 : l.6
                RadialGradient(stops: [.init(color: c.opacity(a), location: 0), .init(color: c.opacity(a * 0.36), location: 0.5), .init(color: c.opacity(0), location: 1)],
                               center: UnitPoint(x: l.0, y: l.1), startRadius: 0, endRadius: l.2)
            }
        }
    }
}

// MARK: rings

/// A ring filled v (0 to 1) from the top, with its light and a number inside ("84" / "ready", "2/4", "38 g", or a tick).
struct GlowRing: View {
    let g: Glow
    var size: CGFloat
    var v: Double
    var colors: [Color]
    var num = "", unit = "", cap = ""
    var line: CGFloat? = nil
    var inner: CGFloat? = nil          // how wide the room for the words is, when another ring is inside this one

    private var w: CGFloat { line ?? size * 0.096 }

    var body: some View {
        let paint = LinearGradient(colors: colors, startPoint: .bottomLeading, endPoint: .topTrailing)
        ZStack {
            Circle().stroke(g.track, lineWidth: w)
            if v > 0 {
                Circle().trim(from: 0, to: max(0.002, min(1, v))).stroke(paint, style: StrokeStyle(lineWidth: w, lineCap: .round)).rotationEffect(.degrees(-90))
                    .shadow(color: g.dark ? (colors.last ?? .clear).opacity(0.5) : .clear, radius: size * 0.055)
            }
            words.frame(width: (inner ?? size - 2 * w) * 0.84)
        }
        .padding(w / 2)
        .frame(width: size, height: size)
    }

    @ViewBuilder private var words: some View {
        if num == "#check" {
            Image(systemName: "checkmark").font(.system(size: size * 0.30, weight: .semibold)).foregroundStyle(g.ink)
        } else if !num.isEmpty {
            let s = size * (cap.isEmpty ? 0.40 : 0.365), slash = unit.hasPrefix("/")
            VStack(spacing: size * 0.01) {
                (Text(num).font(Glow.num(s)).foregroundStyle(g.ink)
                 + Text(unit.isEmpty ? "" : (slash ? "" : " ") + unit).font(Glow.num(s * (slash ? 0.58 : 0.46))).foregroundStyle(slash ? g.sub : g.ink))
                    .tracking(-0.4).lineLimit(1).minimumScaleFactor(0.4)
                if !cap.isEmpty {
                    Text(cap).font(.system(size: max(9.5, size * 0.108), weight: .semibold)).foregroundStyle(g.cap).lineLimit(1).minimumScaleFactor(0.7)
                }
            }
        }
    }
}

/// Calories outside, protein inside, and what is left in the middle.
struct FoodRings: View {
    let g: Glow
    var size: CGFloat
    var kcal: Double, prot: Double
    var withProt: Bool
    var num: String, cap: String
    var kHue = Face.Hue.go, pHue = Face.Hue.go

    var body: some View {
        ZStack {
            GlowRing(g: g, size: size, v: kcal, colors: g.colors(kHue), num: withProt ? "" : num, cap: withProt ? "" : cap, line: size * 0.078)
            if withProt { GlowRing(g: g, size: size * 0.80, v: prot, colors: g.colors(pHue), num: num, cap: cap, line: size * 0.069, inner: size * 0.60) }
        }
        .frame(width: size, height: size)
    }
}

/// The week as seven arcs, Monday at the top and round clockwise: blue = trained (green once the week's goal is reached), faint = today, grey = not yet.
struct GlowWeekRing: View {
    let g: Glow
    var size: CGFloat
    var on: [Bool]
    var today: Int
    var num: String, unit: String, cap = "this week"
    var hueOf = Face.Hue.go

    var body: some View {
        let w = size * 0.085, r = (size - w) / 2, gap = (Double(w / r) * 180 / .pi + 5) / 360
        ZStack {
            ForEach(0..<7, id: \.self) { i in
                let hit = i < on.count && on[i]
                Circle().trim(from: Double(i) / 7 + gap / 2, to: Double(i + 1) / 7 - gap / 2)
                    .stroke(hit ? AnyShapeStyle(g.tone(hueOf))
                            : AnyShapeStyle(i == today ? g.tone(.go).opacity(0.42) : g.dark ? Color.white.opacity(0.14) : hue(0x143278, 0.11)),
                            style: StrokeStyle(lineWidth: w, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                    .shadow(color: hit && g.dark ? g.tone(hueOf).opacity(0.49) : .clear, radius: 5)
            }
            .padding(w / 2)
            GlowRing(g: Glow(dark: g.dark), size: size, v: 0, colors: [], num: num, unit: unit, cap: cap, line: 0.001, inner: size - 2 * w)
        }
        .frame(width: size, height: size)
    }
}

/// Weeks in a row as twelve arcs (a full ring at twelve; the thirteenth week starts the next ring). Green: each is a week whose goal was reached.
struct StreakRing: View {
    let g: Glow
    var size: CGFloat
    var weeks: Int

    var body: some View {
        let w = size * 0.067, full = weeks <= 0 ? 0 : (weeks - 1) % 12 + 1, sun = g.tone(.ok)
        ZStack {
            ForEach(0..<12, id: \.self) { i in
                Circle().trim(from: (Double(i) * 30 + 5.5) / 360, to: (Double(i) * 30 + 24.5) / 360)
                    .stroke(i < full ? sun : g.dark ? Color.white.opacity(0.14) : hue(0x143278, 0.11), style: StrokeStyle(lineWidth: w, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                    .shadow(color: i < full && g.dark ? sun.opacity(0.5) : .clear, radius: 5)
            }
            .padding(w / 2 + 1)
            Text("\(weeks)").font(Glow.num(size * 0.46)).tracking(-1).foregroundStyle(g.ink).lineLimit(1).minimumScaleFactor(0.5).padding(size * 0.18)
        }
        .frame(width: size, height: size)
    }
}

// MARK: bars

/// The week's seven days as bars (Monday first), each as tall as the time trained; an outline on the next planned day.
struct GlowBars: View {
    let g: Glow
    var mins: [Int], on: [Bool]
    var next: Int, today: Int
    var bar: CGFloat = 15

    static let letters = ["M", "T", "W", "T", "F", "S", "S"]

    var body: some View {
        let most = Double(max(45, mins.max() ?? 0))
        HStack(spacing: 0) {
            ForEach(0..<7, id: \.self) { i in
                let hit = i < on.count && on[i], m = i < mins.count ? mins[i] : 0
                VStack(spacing: 6) {
                    GeometryReader { z in
                        ZStack(alignment: .bottom) {
                            Capsule().fill(g.dark ? Color.white.opacity(0.09) : hue(0x143278, 0.08))
                            if hit {
                                Capsule().fill(g.tone(.go))
                                    .frame(height: z.size.height * (m > 0 ? max(0.42, min(1, Double(m) / most)) : 0.62))
                                    .shadow(color: g.dark ? g.tone(.go).opacity(0.6) : .clear, radius: 5)
                            } else if i == next {
                                Capsule().strokeBorder(g.tone(.go).opacity(g.dark ? 0.85 : 0.75), lineWidth: 1.5).frame(height: z.size.height * 0.64)
                            }
                        }
                    }
                    .frame(width: bar)
                    Text(GlowBars.letters[i]).font(.system(size: 11.5, weight: i == today ? .bold : .medium)).foregroundStyle(i == today ? g.ink : g.day7)
                }
                .frame(maxWidth: .infinity)
            }
        }
        .accessibilityHidden(true)
    }
}

/// The workout's sets as a bar, one piece for each exercise: green when it is done, blue while it goes.
struct GlowSegs: View {
    let g: Glow
    var list: [Int]
    var done: Int
    var height: CGFloat = 6

    var body: some View {
        let l = list.filter { $0 > 0 }, tot = CGFloat(max(1, l.reduce(0, +))), gap: CGFloat = l.count > 24 ? 1.5 : l.count > 14 ? 3 : 5
        GeometryReader { z in
            let room = max(1, z.size.width - gap * CGFloat(max(0, l.count - 1)))
            ZStack(alignment: .leading) {
                pieces(l, tot, room, gap, filled: false)
                pieces(l, tot, room, gap, filled: true)
            }
        }
        .frame(height: height)
        .accessibilityHidden(true)
    }

    private func pieces(_ l: [Int], _ tot: CGFloat, _ room: CGFloat, _ gap: CGFloat, filled: Bool) -> some View {
        HStack(spacing: gap) {
            ForEach(Array(l.enumerated()), id: \.offset) { i, k in
                let before = l.prefix(i).reduce(0, +), d = max(0, min(k, done - before)), w = room * CGFloat(k) / tot
                let ink = !filled ? (g.dark ? Color.white.opacity(0.13) : hue(0x143278, 0.12)) : d <= 0 ? Color.clear : g.tone(d >= k ? .ok : .go)
                Capsule().fill(ink)
                    .frame(width: filled ? (d > 0 ? max(height, w * CGFloat(d) / CGFloat(k)) : 0) : w, height: height)
                    .shadow(color: filled && d > 0 && g.dark ? ink.opacity(0.6) : .clear, radius: 3)
                    .frame(width: w, alignment: .leading)
            }
        }
    }
}

// MARK: buttons

/// A round-ended button's face: the main one from blue to cyan, the others of glass. Its word is never cut off: where the icon and
/// the word don't both fit, the word goes alone.
struct GlowPill: View {
    let g: Glow
    let word: String
    var symbol: String? = nil
    var main = false
    var height: CGFloat = 40
    var wide = false

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 6) {
                if let s = symbol { Image(systemName: s).font(.system(size: 13, weight: .bold)).foregroundStyle(main ? Glow.btnInk : g.accent) }
                Text(word).font(.system(size: 14, weight: .semibold)).lineLimit(1).fixedSize(horizontal: true, vertical: false)
            }
            .padding(.horizontal, 14)
            Text(word).font(.system(size: 14, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.7).padding(.horizontal, 9)
        }
        .foregroundStyle(main ? Glow.btnInk : g.chipInk)
        .frame(maxWidth: wide ? CGFloat.infinity : nil)
        .frame(height: height)
        .background { if main { Capsule().fill(Glow.button) } else { Capsule().fill(g.chip).overlay(Capsule().strokeBorder(g.chipLine, lineWidth: 1)) } }
    }
}

struct GlowRound: View {
    let g: Glow
    let symbol: String
    var size: CGFloat = 40

    var body: some View {
        Circle().fill(g.chip).overlay(Circle().strokeBorder(g.chipLine, lineWidth: 1)).frame(width: size, height: size)
            .overlay(Image(systemName: symbol).font(.system(size: size * 0.40, weight: .semibold)).foregroundStyle(g.chipInk))
    }
}

// MARK: the body: the page's own figure

/// The page's body figure as a picture: a piece of it (a view), its parts in their colours, light and shadow over them (Look.body).
enum BodyPic {
    struct View { let back: Bool; let r: CGRect }
    static let front = View(back: false, r: CGRect(x: 22, y: 6, width: 156, height: 424)), rear = View(back: true, r: CGRect(x: 22, y: 6, width: 156, height: 424))
    private static let pieces: [([String], View)] = [
        (["upperChest", "midChest", "lowerChest", "frontDelt", "sideDelt", "bicepsLong", "bicepsShort", "brachialis", "serratus"], View(back: false, r: CGRect(x: 36, y: 34, width: 128, height: 118))),
        (["latsUpper", "latsLower", "rhomboids", "midTraps", "lowerTraps", "teres", "rearDelt", "tricepsLong", "tricepsLat", "tricepsMed", "rotatorCuff", "upperTraps"], View(back: true, r: CGRect(x: 36, y: 34, width: 128, height: 118))),
        (["rectusFem", "vastusLat", "vastusMed", "adductors", "hipFlexors"], View(back: false, r: CGRect(x: 28, y: 197, width: 144, height: 137))),
        (["gluteMain", "gluteSide", "hamsOuter", "hamsInner", "abductors"], View(back: true, r: CGRect(x: 28, y: 186, width: 144, height: 137))),
        (["gastroMed", "gastroLat", "soleus"], View(back: true, r: CGRect(x: 34, y: 270, width: 132, height: 126))),
        (["absUpper", "absLower", "obliques"], View(back: false, r: CGRect(x: 30, y: 86, width: 140, height: 134))),
    ]

    /// The piece of the body that shows best what a workout trains.
    static func best(_ lit: [String: Int]) -> View {
        var at = 0, most = -1.0
        for (i, p) in pieces.enumerated() {
            let sum = p.0.reduce(0.0) { $0 + ((lit[$1] ?? 0) >= 3 ? 3 : lit[$1] == 2 ? 1 : 0) } / Double(p.0.count).squareRoot()
            if sum > most + 0.01 { most = sum; at = i }
        }
        return pieces[at].1
    }

    /// A part's colour: light in its middle and colour at its edge, or nil when it isn't lit.
    typealias Paint = (String) -> (UInt32, UInt32)?

    static func levels(_ lit: [String: Int], dark: Bool) -> Paint {
        { p in
            let c: (UInt32, UInt32)
            switch lit[p] ?? 0 {
            case 1: c = dark ? (0x2F64D6, 0x2450B4) : (0xA8C8FF, 0x93B9FA)
            case 2: c = dark ? (0x4AA0FF, 0x2670EE) : (0x5EA2FF, 0x3F86F6)
            case 3...: c = dark ? (0x3BE9FF, 0x0FA6F2) : (0x1E8BFF, 0x0B55E0)
            default: return nil
            }
            return (Tint.of(c.0), Tint.of(c.1))          // 1.78 (81)
        }
    }

    private struct Figure { var sil = CGMutablePath(), head = CGMutablePath(), hair = CGMutablePath(); var parts: [(String, CGPath)] = [] }
    private static var figures: [String: Figure] = [:]

    private static func url(_ name: String, _ ext: String) -> URL? {
        Bundle.main.url(forResource: name, withExtension: ext, subdirectory: "Look") ?? Bundle.main.url(forResource: name, withExtension: ext)
    }

    /// The drawing's own small language: M, L and Q with absolute numbers, and Z.
    static func path(_ d: String) -> CGMutablePath {
        let p = CGMutablePath(), b = Array(d.utf8)
        var i = 0, cmd = UInt8(ascii: "M")
        while i < b.count {
            let ch = b[i]
            if (ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122) {
                cmd = ch & 0xDF
                i += 1
                if cmd == UInt8(ascii: "Z") { if !p.isEmpty { p.closeSubpath() } }
                continue
            }
            if ch == 32 || ch == 44 { i += 1; continue }
            var a: [CGFloat] = []
            let need = cmd == UInt8(ascii: "Q") ? 4 : 2
            while a.count < need && i < b.count {
                while i < b.count && (b[i] == 32 || b[i] == 44) { i += 1 }
                let s = i
                if i < b.count && b[i] == 45 { i += 1 }
                while i < b.count && ((b[i] >= 48 && b[i] <= 57) || b[i] == 46) { i += 1 }
                guard i > s, let v = Double(String(decoding: b[s..<i], as: UTF8.self)) else { return p }          // not a number where one belongs: what is drawn so far stands
                a.append(CGFloat(v))
            }
            if a.count < need { return p }
            if cmd == UInt8(ascii: "M") { p.move(to: CGPoint(x: a[0], y: a[1])); cmd = UInt8(ascii: "L") }
            else if p.isEmpty { return p }
            else if cmd == UInt8(ascii: "L") { p.addLine(to: CGPoint(x: a[0], y: a[1])) }
            else if cmd == UInt8(ascii: "Q") { p.addQuadCurve(to: CGPoint(x: a[2], y: a[3]), control: CGPoint(x: a[0], y: a[1])) }
            else { return p }
        }
        return p
    }

    private static func figure(_ female: Bool, _ back: Bool) -> Figure {
        let key = (female ? "f" : "m") + (back ? "b" : "f")
        if let f = figures[key] { return f }
        var f = Figure()
        if let u = url("look_body", "json"), let d = try? Data(contentsOf: u), let o = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any],
           let v = J.obj(J.obj(o, female ? "f" : "m"), back ? "b" : "f") {
            f.sil = path(J.str(v, "sil"))
            f.head = path(J.str(v, "head"))
            f.hair = path(J.str(v, "hair"))
            for one in J.arr(v, "parts") ?? [] {
                if let a = one as? [Any], a.count > 1, let id = a[0] as? String, let s = a[1] as? String { f.parts.append((id, path(s))) }
            }
        }
        figures[key] = f
        return f
    }

    private static func rgb(_ v: UInt32, _ a: CGFloat = 1) -> CGColor {
        CGColor(srgbRed: CGFloat((v >> 16) & 0xFF) / 255, green: CGFloat((v >> 8) & 0xFF) / 255, blue: CGFloat(v & 0xFF) / 255, alpha: a)
    }

    /// The body in the box, scaled to fill it from the top. deep: darker skin, for a figure that stands behind words.
    static func draw(_ c: CGContext, _ box: CGRect, _ v: View, female: Bool, dark: Bool, deep: Bool, glow: Bool, paint: Paint) {
        let f = figure(female, v.back), k = max(box.width / v.r.width, box.height / v.r.height)
        c.saveGState()
        c.clip(to: box)
        c.translateBy(x: box.minX + (box.width - v.r.width * k) / 2 - v.r.minX * k, y: box.minY - v.r.minY * k)
        c.scaleBy(x: k, y: k)
        func both(_ draw: () -> Void) {
            draw()
            c.saveGState()
            c.concatenate(CGAffineTransform(a: -1, b: 0, c: 0, d: 1, tx: 200, ty: 0))
            draw()
            c.restoreGState()
        }
        func fill(_ p: CGPath, _ col: CGColor) { both { c.addPath(p); c.setFillColor(col); c.fillPath() } }
        if glow {
            for (id, p) in f.parts {
                guard let col = paint(id) else { continue }
                c.saveGState()
                c.setShadow(offset: .zero, blur: 15 * k * abs(c.ctm.a) / max(k, 0.01) / 2, color: rgb(col.0, dark ? 0.62 : 0.30))
                fill(p, rgb(col.1))
                c.restoreGState()
            }
        }
        fill(f.sil, rgb(Tint.of(dark ? (deep ? 0x3D4D74 : 0x7787AB) : 0xD3DCEB)))
        fill(f.head, rgb(Tint.of(dark ? (deep ? 0x455680 : 0x8292B4) : 0xDAE2EF)))
        fill(f.hair, rgb(Tint.of(dark ? (deep ? 0x1D2A4B : 0x33446E) : 0x7C8BAB)))
        for (id, p) in f.parts {
            guard let col = paint(id) else { fill(p, rgb(Tint.of(dark ? (deep ? 0x31426B : 0x5F719B) : 0xB6C4DC))); continue }
            let b = p.boundingBoxOfPath
            guard let gr = CGGradient(colorsSpace: CGColorSpace(name: CGColorSpace.sRGB), colors: [rgb(col.0), rgb(col.1)] as CFArray, locations: [0, 1]) else { continue }
            both {
                c.saveGState()
                c.addPath(p)
                c.clip()
                c.translateBy(x: b.minX + b.width * 0.46, y: b.minY + b.height * 0.38)
                c.scaleBy(x: max(0.1, b.width * 0.66), y: max(0.1, b.height * 0.66))
                c.drawRadialGradient(gr, startCenter: .zero, startRadius: 0, endCenter: .zero, endRadius: 1, options: [.drawsAfterEndLocation])
                c.restoreGState()
            }
        }
        if let u = url("body_" + (female ? "f" : "m") + (v.back ? "b" : "f") + (dark ? "_d" : "_l"), "webp"), let sh = UIImage(contentsOfFile: u.path) {
            UIGraphicsPushContext(c)
            sh.draw(in: CGRect(x: 22, y: 6, width: 156, height: 424))
            UIGraphicsPopContext()
        }
        c.restoreGState()
    }

    /// A figure at the edge of a widget: it comes out of the dark beside the words (left), and ends softly (low) above something else.
    static func edge(_ size: CGSize, lit: [String: Int], female: Bool, dark: Bool, low: Bool = false, scale: CGFloat = 2.4) -> UIImage {
        let fm = UIGraphicsImageRendererFormat()
        fm.scale = scale
        fm.opaque = false
        return UIGraphicsImageRenderer(size: size, format: fm).image { r in
            let c = r.cgContext
            draw(c, CGRect(origin: .zero, size: size), best(lit), female: female, dark: dark, deep: true, glow: true, paint: levels(lit, dark: dark))
            fade(c, [(0, 0), (0.45, 0.40), (1, 1)], from: .zero, to: CGPoint(x: size.width * 0.5, y: 0), size)
            if low { fade(c, [(0, 1), (1, 0)], from: CGPoint(x: 0, y: size.height * 0.66), to: CGPoint(x: 0, y: size.height), size) }
        }
    }

    /// The whole figure from the front or the back, on nothing.
    static func whole(_ size: CGSize, back: Bool, female: Bool, dark: Bool, paint: @escaping Paint, scale: CGFloat = 3) -> UIImage {
        let fm = UIGraphicsImageRendererFormat()
        fm.scale = scale
        fm.opaque = false
        return UIGraphicsImageRenderer(size: size, format: fm).image { r in
            draw(r.cgContext, CGRect(origin: .zero, size: size), back ? rear : front, female: female, dark: dark, deep: false, glow: false, paint: paint)
        }
    }

    /// Keeps what is drawn as strong as the ramp says between two points (and as at its ends beyond them).
    private static func fade(_ c: CGContext, _ stops: [(CGFloat, CGFloat)], from a: CGPoint, to b: CGPoint, _ size: CGSize) {
        guard let gr = CGGradient(colorsSpace: CGColorSpace(name: CGColorSpace.sRGB), colors: stops.map { rgb(0, $0.1) } as CFArray, locations: stops.map { $0.0 }) else { return }
        c.saveGState()
        c.setBlendMode(.destinationIn)
        c.drawLinearGradient(gr, start: a, end: b, options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
        c.restoreGState()
    }
}
