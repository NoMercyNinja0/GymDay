import Foundation

/// 1.78 (81): the colour chosen in Fun mode, for what GymDay draws outside its page: the widgets, the Lock Screen card and the pictures of reminders. The page says it
/// with funLook({h, v}) (h: the place on the wheel, v: how strong, in per cent) or "" for the usual look; kept as "funHV". The blues are turned by the page's own rule
/// (colour178.js): each keeps its brightness, so words stay readable. Green, amber and red are not of that family and are never turned: they mean good, careful and stop.
/// Not chosen: every colour is exactly the one it was.
enum Tint {
    static let key = "funHV"
    private static let lock = NSLock()
    private static var said: String?
    private static var deg = 0.0, vivid = 1.0
    private static var memo: [UInt32: UInt32] = [:]
    private(set) static var on = false

    /// What is kept, read again: at every drawing, because a widget lives on while the app changes it.
    static func load(_ s: String) {
        lock.lock(); defer { lock.unlock() }
        if said == s { return }
        said = s
        memo = [:]
        let p = s.split(separator: "/").map(String.init)
        guard p.count == 2, let h = Double(p[0]), let v = Double(p[1]), h >= 0, h < 360, v >= 0, v <= 130 else { on = false; deg = 0; vivid = 1; return }
        let d = ((h - home) + 540).truncatingRemainder(dividingBy: 360) - 180
        on = !(abs(d) < 0.5 && v == 100)
        deg = on ? d : 0
        vivid = on ? v / 100 : 1
    }

    /// "36/100" for {"h": 36, "v": 100}; "" for anything else.
    static func words(_ o: [String: Any]) -> String {
        guard let h = (o["h"] as? NSNumber)?.intValue, let v = (o["v"] as? NSNumber)?.intValue, h >= 0, h < 360, v >= 0, v <= 130 else { return "" }
        return "\(h)/\(v)"
    }

    /// Of GymDay's own colour family: hue 170 to 262 degrees (cyan, blue, navy, bluish greys), as in tools/bundle.py.
    static func family(_ c: UInt32) -> Bool {
        let r = Double((c >> 16) & 255), g = Double((c >> 8) & 255), b = Double(c & 255), mx = max(r, g, b), mn = min(r, g, b), d = mx - mn
        if d < 6 { return false }
        var h = mx == r ? ((g - b) / d).truncatingRemainder(dividingBy: 6) : mx == g ? (b - r) / d + 2 : (r - g) / d + 4
        if h < 0 { h += 6 }
        return h * 60 >= 170 && h * 60 <= 262
    }

    /// One of GymDay's colours in the chosen one; the same when none is chosen, or when it isn't one of the family.
    static func of(_ c: UInt32) -> UInt32 {
        lock.lock(); defer { lock.unlock() }
        if !on { return c }
        if let m = memo[c] { return m }
        let t = family(c) ? turn(c, deg, vivid) : c
        memo[c] = t
        return t
    }

    // MARK: the turn, number for number as in colour178.js
    private static func lin(_ c: Double) -> Double { c <= 0.04045 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4) }
    private static func back(_ c: Double) -> Double { c <= 0.0031308 ? 12.92 * c : 1.055 * pow(c, 1 / 2.4) - 0.055 }
    private static func lum(_ r: Int, _ g: Int, _ b: Int) -> Double { 0.2126 * lin(Double(r) / 255) + 0.7152 * lin(Double(g) / 255) + 0.0722 * lin(Double(b) / 255) }

    private static func lab(_ r: Double, _ g: Double, _ b: Double) -> (Double, Double, Double) {
        let l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
        let x = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, y = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, z = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
        return (x, y, z)
    }

    private static func rgb(_ L: Double, _ a: Double, _ b: Double) -> [Double] {
        let l = pow(L + 0.3963377774 * a + 0.2158037573 * b, 3), m = pow(L - 0.1055613458 * a - 0.0638541728 * b, 3), s = pow(L - 0.0894841775 * a - 1.291485548 * b, 3)
        let x = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, y = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, z = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
        return [x, y, z]
    }

    private static let home: Double = {
        let o = lab(lin(61.0 / 255), lin(155.0 / 255), lin(1)), h = atan2(o.2, o.1) * 180 / Double.pi
        return h < 0 ? h + 360 : h
    }()

    /// The colour of brightness y with that hue and colourfulness, or nil when a screen can't show it.
    private static func at(_ y: Double, _ c: Double, _ cs: Double, _ sn: Double) -> [Double]? {
        var lo = 0.0, hi = 1.05, x = [0.0, 0.0, 0.0]
        for _ in 0..<20 {
            let L = (lo + hi) / 2
            x = rgb(L, c * cs, c * sn)
            let now = 0.2126 * x[0] + 0.7152 * x[1] + 0.0722 * x[2]
            if now < y { lo = L } else { hi = L }
        }
        return x.allSatisfy { $0 > -0.0006 && $0 < 1.0006 } ? x : nil
    }

    /// One colour turned by d degrees, v times as colourful, at the same brightness.
    static func turn(_ color: UInt32, _ d: Double, _ v: Double) -> UInt32 {
        if d == 0 && v == 1 { return color }
        let r = Int((color >> 16) & 255), g = Int((color >> 8) & 255), b = Int(color & 255), y = lum(r, g, b)
        let o = lab(lin(Double(r) / 255), lin(Double(g) / 255), lin(Double(b) / 255)), c0 = (o.1 * o.1 + o.2 * o.2).squareRoot() * v, h = atan2(o.2, o.1) + d * Double.pi / 180, cs = cos(h), sn = sin(h)
        var x = at(y, c0, cs, sn)
        if x == nil {
            var lo = 0.0, hi = c0
            for _ in 0..<14 {
                let c = (lo + hi) / 2
                if let t = at(y, c, cs, sn) { lo = c; x = t } else { hi = c }
            }
            if x == nil { x = at(y, 0, 1, 0) ?? [y, y, y] }
        }
        // whole numbers from 0 to 255: of the ones around it, the one whose brightness is nearest
        let w = (x ?? [y, y, y]).map { min(1, max(0, back(min(1, max(0, $0))))) * 255 }, fl = w.map { Int($0) }
        var best = fl, bd = 9.0
        for i in 0..<8 {
            var q = fl, off = 0.0
            for k in 0..<3 {
                q[k] = min(255, fl[k] + ((i >> k) & 1))
                off += abs(Double(q[k]) - w[k])
            }
            let e = abs(lum(q[0], q[1], q[2]) - y) + 1e-5 * off
            if e < bd { bd = e; best = q }
        }
        return UInt32(best[0]) << 16 | UInt32(best[1]) << 8 | UInt32(best[2])
    }
}
