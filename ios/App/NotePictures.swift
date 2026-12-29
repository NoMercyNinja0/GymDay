import SwiftUI
import UIKit
import UserNotifications

/// 1.66: the pictures of GymDay's reminders, in the new look (Notes.java on Android): a sunrise with the readiness or the week's
/// workouts for the morning, the day as three rings over a night sky for the evening, and a ring beside a reminder. They bring their
/// own background, so they are the same on a light and a dark phone; everything on them is also said in the words. An iPhone shows
/// a reminder's picture small beside it, and large when the reminder is held.
struct SunriseCard: View {
    let num: String, unit: String, cap: String
    let v: Double

    var body: some View {
        ZStack {
            LinearGradient(colors: [hue(0x16244A), hue(0x3B3F80), hue(0xB4637C)], startPoint: .top, endPoint: .bottom)
            RadialGradient(stops: [.init(color: hue(0xFFD28A), location: 0), .init(color: hue(0xFF9650, 0.75), location: 0.42), .init(color: hue(0xFF785A, 0), location: 1)],
                           center: UnitPoint(x: 0.5, y: 1.05), startRadius: 0, endRadius: 160)
            Canvas { c, z in
                let n = 41, cx = z.width / 2, cy = z.height - 8
                for i in 0..<n {
                    let a = Double.pi + Double.pi * Double(i) / Double(n - 1), on = Double(i) / Double(n - 1) <= v
                    let r0 = 96.0 - (i % 10 == 0 ? 5 : 0), r1 = 112.0
                    var p = Path()
                    p.move(to: CGPoint(x: cx + r0 * cos(a), y: cy + r0 * sin(a)))
                    p.addLine(to: CGPoint(x: cx + r1 * cos(a), y: cy + r1 * sin(a)))
                    c.stroke(p, with: .color(on ? hue(0xFFF3E0) : Color.white.opacity(0.28)), style: StrokeStyle(lineWidth: on ? 2.9 : 2.2, lineCap: .round))
                }
            }
            VStack(spacing: 2) {
                Spacer()
                (Text(num).font(Glow.num(56)).foregroundStyle(.white) + Text(unit).font(Glow.num(28)).foregroundStyle(hue(0xFFF1DC)))
                    .lineLimit(1).minimumScaleFactor(0.5).frame(maxWidth: 150)
                Text(cap).font(.system(size: 13.5, weight: .semibold)).foregroundStyle(hue(0xFFF6E8)).lineLimit(1).minimumScaleFactor(0.6).frame(maxWidth: 190)
            }
            .shadow(color: hue(0x401830, 0.4), radius: 4, y: 1)
            .padding(.bottom, 16)
        }
        .frame(width: 300, height: 170)
    }
}

/// One ring of the evening: how full, its colours, the number, the word under it, and its sign.
struct NightPart {
    let v: Double, hues: [Color], num: String, word: String, sign: String
}

struct NightCard: View {
    let parts: [NightPart]
    private static let stars: [(Double, Double, Double, Double)] = [(21, 22, 1.2, 0.8), (62, 13, 0.9, 0.5), (112, 9, 1.1, 0.6), (160, 12, 0.9, 0.7), (199, 8, 1.3, 0.8), (238, 14, 0.8, 0.5), (30, 52, 0.8, 0.5), (283, 56, 1, 0.5)]

    var body: some View {
        let g = Glow(dark: true)
        ZStack {
            LinearGradient(stops: [.init(color: hue(0x121637), location: 0), .init(color: hue(0x2A2263), location: 0.62), .init(color: hue(0x50307F), location: 1)], startPoint: .top, endPoint: .bottom)
            RadialGradient(colors: [hue(0xFFD6AA, 0.38), hue(0xFFD6AA, 0)], center: UnitPoint(x: 0.84, y: -0.1), startRadius: 0, endRadius: 170)
            Canvas { c, _ in
                for s in NightCard.stars { c.fill(Path(ellipseIn: CGRect(x: s.0 - s.2, y: s.1 - s.2, width: 2 * s.2, height: 2 * s.2)), with: .color(Color.white.opacity(s.3))) }
            }
            HStack(spacing: 0) {
                ForEach(Array(parts.enumerated()), id: \.offset) { _, p in
                    VStack(spacing: 5) {
                        ZStack {
                            GlowRing(g: g, size: 72, v: p.v, colors: p.hues, line: 7)
                            Image(systemName: p.v >= 0.97 && p.sign != "dumbbell.fill" ? "checkmark" : p.sign).font(.system(size: 20, weight: .semibold)).foregroundStyle(.white)
                        }
                        Text(p.num).font(Glow.num(17, bold: true)).foregroundStyle(.white).lineLimit(1).minimumScaleFactor(0.6).padding(.top, 4)
                        Text(p.word).font(.system(size: 12)).foregroundStyle(hue(0xD6D0F2)).lineLimit(1).minimumScaleFactor(0.8)
                    }
                    .frame(maxWidth: .infinity)
                }
            }
            .padding(.horizontal, 8)
        }
        .frame(width: 300, height: 170)
    }
}

/// A small square beside a reminder: how far along, with the number so far; or a sign on its own light.
struct NoteBadge: View {
    var v = 0.0
    var hues: [Color] = []
    var num = ""
    var sign = ""

    var body: some View {
        let g = Glow(dark: true)
        ZStack {
            LinearGradient(colors: sign.isEmpty ? [hue(0x1C2F57), hue(0x0C1528)] : [hue(0x16423F), hue(0x0B1F26)], startPoint: .top, endPoint: .bottom)
            if sign.isEmpty { GlowRing(g: g, size: 92, v: v, colors: hues, num: num, line: 9) }
            else {
                RadialGradient(colors: [hue(0x2FD8C4, 0.45), hue(0x2FD8C4, 0)], center: .center, startRadius: 0, endRadius: 52)
                Image(systemName: sign).font(.system(size: 44, weight: .medium)).foregroundStyle(hue(0xC9FFF4))
            }
        }
        .frame(width: 120, height: 120)
    }
}

/// Draws those pictures into files for reminders. Each different picture is drawn once and kept (a reminder takes its own copy away).
@MainActor
enum NotePictures {
    private static let folder: URL = {
        let u = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("notes166", isDirectory: true)
        try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true)
        return u
    }()

    /// key: what is on the picture (the same key gives the same picture).
    static func attach<V: View>(_ key: String, _ view: V) -> UNNotificationAttachment? {
        let fm = FileManager.default, look = AppGroup.defaults.string(forKey: Tint.key) ?? ""
        Tint.load(look)
        var h: UInt64 = 0xcbf29ce484222325          // FNV-1a: the same name each time the app runs
        for b in (Tint.on ? key + "|" + look : key).utf8 { h = (h ^ UInt64(b)) &* 0x100000001b3 }
        let kept = folder.appendingPathComponent(String(h, radix: 16) + ".jpg")
        if !fm.fileExists(atPath: kept.path) {
            tidy()
            let r = ImageRenderer(content: view)
            r.scale = 3
            r.isOpaque = true
            guard let d = r.uiImage?.jpegData(compressionQuality: 0.88), (try? d.write(to: kept)) != nil else { return nil }
        }
        let mine = fm.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".jpg")
        guard (try? fm.copyItem(at: kept, to: mine)) != nil else { return nil }
        return try? UNNotificationAttachment(identifier: "p", url: mine, options: nil)
    }

    /// Keeps the newest 40.
    private static func tidy() {
        let fm = FileManager.default
        guard let l = try? fm.contentsOfDirectory(at: folder, includingPropertiesForKeys: [.contentModificationDateKey]), l.count > 60 else { return }
        let when = { (u: URL) in (try? u.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate ?? .distantPast }
        for u in l.sorted(by: { when($0) > when($1) }).dropFirst(40) { try? fm.removeItem(at: u) }
    }
}
