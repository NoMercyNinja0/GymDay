import UIKit
import WebKit
import WidgetKit
import UserNotifications
import LocalAuthentication
import Speech

/// The iPhone side of the page's "Android" bridge (ios-bridge.js gives the page the same methods as on Android). Each message
/// is { m: method, a: [arguments] }; answers go back through the same window.onXxx callbacks Android uses.
final class Bridge: NSObject, WKScriptMessageHandler {
    weak var host: WebViewController?
    /// Kept until the page asks for them: go (a screen), start (a day), join (a club code).
    var pending: [String: String] = [:]
    /// Photos shared from Photos (data URLs as a JSON list), until the page takes them.
    var shared = ""
    /// 1.77: when each of them was taken (ms, 0: not known), in the same order.
    var sharedAt = ""
    private var notifOK = false

    lazy var health = Health(bridge: self)
    lazy var phone = Phone(bridge: self)
    /// 1.59.1: speaking instead of typing (the iPhone's speech recognition, and GymDay's own voice model)
    lazy var voice = Voice(bridge: self)

    override init() {
        super.init()
        // GymDay's own listener lives as long as the app (a download carries on if the page is made again); its news comes here
        Ears.shared.speechOut = { [weak self] k, a in self?.speechEvent(k, a) }
        Ears.shared.earsOut = { [weak self] k, a in self?.earsEvent(k, a) }
    }

    // MARK: what the page has at once, before its scripts run (window.__GD)

    func startState() -> [String: Any] {
        return ["data": Files.shared.loadData(), "log": Files.shared.loadLog(), "meta": Files.shared.loadMeta(), "pend": pending, "shared": shared, "sharedAt": sharedAt,
                "hc": health.statusObject(), "notif": notifOK, "font": Self.fontScale(), "voice": Self.voiceOK(), "lock": Self.canLock(),
                "live": LiveWorkout.state(), "ears": Ears.shared.info(), "h24": Self.is24h(), "wlogs": WLog.waiting(), "icon": Self.iconNow()]
    }

    /// 1.78 (81): which of the eight signs is on the Home Screen ("electric" is the usual one).
    static func iconNow() -> String {
        guard let n = UIApplication.shared.alternateIconName, n.hasPrefix("AppIcon-") else { return "electric" }
        return String(n.dropFirst(8))
    }

    /// 1.66: hands the page what was logged from a widget or a reminder (it adds each tap once, however often it is told).
    func handLogs() {
        let w = WLog.waiting()
        guard !w.isEmpty else { return }
        set("wlogs", w)
        call("onWidgetLogs")
    }

    /// Permissions and settings that may have changed while GymDay was in the background.
    func refreshState() {
        UNUserNotificationCenter.current().getNotificationSettings { s in
            DispatchQueue.main.async {
                self.notifOK = s.authorizationStatus == .authorized || s.authorizationStatus == .provisional
                self.set("notif", self.notifOK)
            }
        }
        set("font", Self.fontScale())
        set("hc", health.statusObject())
        set("lock", Self.canLock())
        set("live", LiveWorkout.state())
        set("voice", Self.voiceOK())
        set("ears", Ears.shared.info())
        set("h24", Self.is24h())
    }

    func set(_ key: String, _ value: Any) {
        host?.run("window.__gdSet&&window.__gdSet(\(WebViewController.js(key)),\(WebViewController.js(value)))")
    }

    func call(_ fn: String, _ args: Any?...) {
        let a = args.map { WebViewController.js($0) }.joined(separator: ",")
        host?.run("window.\(fn)&&window.\(fn)(\(a))")
    }

    func toast(_ msg: String) { call("toast", msg) }

    /// 1.59.1: listening news for the page's voice panel (arg is JSON: null, a number, a list or an object), as on Android.
    func speechEvent(_ kind: String, _ arg: String) {
        host?.run("window.onSpeech&&window.onSpeech(\(WebViewController.js(kind)),\(arg))")
    }

    /// 1.59.1: the voice model's download news; the page's copy of its state (earsInfo) is brought up to date first.
    func earsEvent(_ kind: String, _ arg: String) {
        set("ears", Ears.shared.info())
        host?.run("window.onEars&&window.onEars(\(WebViewController.js(kind)),\(arg))")
    }

    // MARK: messages from the page

    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        // 1.64: only GymDay's own page, in the top frame, may use the bridge
        let from = message.frameInfo
        guard from.isMainFrame, from.securityOrigin.protocol == SchemeHandler.scheme, from.securityOrigin.host == "localhost" else { return }
        guard let body = message.body as? [String: Any], let m = body["m"] as? String else { return }
        let a = body["a"] as? [Any] ?? []
        func s(_ i: Int) -> String {
            guard i < a.count else { return "" }
            if let x = a[i] as? String { return x }
            if let n = a[i] as? NSNumber { return n.stringValue }
            return ""
        }
        func b(_ i: Int) -> Bool { i < a.count ? ((a[i] as? Bool) ?? ((a[i] as? NSNumber)?.boolValue ?? false)) : false }
        func d(_ i: Int) -> Double { i < a.count ? ((a[i] as? NSNumber)?.doubleValue ?? Double(s(i)) ?? 0) : 0 }

        switch m {
        // storage
        case "save": if !Files.shared.saveData(s(0)) { call("onSaveFail") }
        case "logAppend": if !Files.shared.appendLog(s(0)) { call("onLogFail") }          // 1.78: one line of changes (store.js)
        case "logClear": Files.shared.clearLog()
        case "metaSave": Files.shared.saveMeta(s(0))
        case "savePhoto": Files.shared.savePhoto(id: s(0), dataUrl: s(1))
        case "deletePhoto": Files.shared.deletePhoto(id: s(0))
        case "sharedTaken": shared = ""; sharedAt = ""

        // Apple Health (Health Connect on Android)
        case "hcRequest": health.request(.basic)
        case "hcAutoAsk": health.request(.auto)
        case "hcWeightAsk": health.request(.weight)
        case "hcBodyAsk": health.request(.body)          // 1.78
        case "hcSessionsAsk": health.request(.workouts)
        case "hcBringAsk": health.request(.bring)          // 1.78
        case "hcWriteAsk": health.request(.write)
        case "hcOpen": health.open()
        case "hcRead": health.read(key: s(0), from: d(1), to: d(2))
        case "hcDay": health.day(key: s(0), from: d(1), to: d(2))
        case "hcWeight": health.weight(key: s(0))
        case "hcBody": health.body(key: s(0))
        case "hcSessions": health.sessions(key: s(0), from: d(1), to: d(2))
        case "hcWrite": health.write(key: s(0), json: s(1))
        case "hcRemove": health.remove(key: s(0), idsJson: s(1))

        // the running workout on the Lock Screen and in the Dynamic Island (the card and the capsule on Android)
        case "workoutCard": LiveWorkout.shared.show(json: s(0))
        case "workoutSaved": LiveWorkout.shared.saved(title: s(0), text: s(1))
        case "workoutClear": LiveWorkout.shared.clear()

        // reminders
        case "notifAsk": askNotifications()
        case "openSettings": phone.openSettings()
        case "notifTest": Reminders.shared.test()          // 1.73: "Show me one now"
        case "stillAt": Reminders.shared.still(at: d(0))
        case "tellNow": Reminders.shared.tell(json: s(0))          // 1.78 (118)
        case "waitReads": Reminders.shared.waitReads(json: s(0))
        #if CLUB_PUSH
        case "pushOn": Push.shared.on(json: s(0))          // 1.78 (18)
        case "pushOff": Push.shared.off()
        #endif
        case "remindersSet": Reminders.shared.gym(json: s(0))
        case "suppRemindSet": Reminders.shared.supps(json: s(0))
        case "proteinNudgeSet": Reminders.shared.protein(json: s(0))

        // widgets (and the morning brief and evening wrap-up, which read the same numbers)
        case "todayData":
            AppGroup.defaults.set(s(0), forKey: AppGroup.todayKey)
            Reminders.shared.briefAndWrap()
            reload("GymDayWeek", "GymDayToday", "GymDayFood", "GymDayBars", "GymDayStreak", "GymDayLock")          // 1.66: they all read it
        case "foodWidgetData":
            AppGroup.defaults.set(s(0), forKey: AppGroup.foodKey)
            reload("GymDayFood")
        case "widgetData":
            AppGroup.defaults.set(s(0), forKey: AppGroup.weekKey)
            reload("GymDayWeek", "GymDayToday", "GymDayBars", "GymDayRing", "GymDayStreak", "GymDayRecovery", "GymDayLock")
        case "recoveryData":                                                   // 1.61: the Recovery widget
            AppGroup.defaults.set(s(0), forKey: AppGroup.recKey)
            reload("GymDayRecovery")
        case "widgetLogsDone":                                                 // 1.66: the page has these in its log
            WLog.done(((J.parse(s(0)) as? [Any]) ?? []).compactMap { $0 as? String })

        // 1.60: the widgets and the Lock Screen card follow GymDay's theme (light, dark, or auto: the phone's own)
        case "widgetTheme":
            let t = ["light", "dark", "auto"].contains(s(0)) ? s(0) : "dark"
            if AppGroup.defaults.string(forKey: AppGroup.themeKey) != t {
                AppGroup.defaults.set(t, forKey: AppGroup.themeKey)
                WidgetCenter.shared.reloadAllTimelines()
                LiveWorkout.shared.redraw()
            }

        // 1.78 (81): the colour chosen in Fun mode, for the widgets, the Lock Screen card and the pictures of reminders (Tint.swift)
        case "funLook":
            let w = Tint.words((J.parse(s(0)) as? [String: Any]) ?? [:])
            if (AppGroup.defaults.string(forKey: Tint.key) ?? "") != w {
                AppGroup.defaults.set(w, forKey: Tint.key)
                WidgetCenter.shared.reloadAllTimelines()
                LiveWorkout.shared.redraw()
            }
        // 1.78 (81): GymDay's sign on the Home Screen in one of eight colours; iOS says itself that it was changed. nil is the usual one
        case "appIcon":
            let name = s(0) == "electric" ? nil : "AppIcon-" + s(0)
            guard UIApplication.shared.supportsAlternateIcons, UIApplication.shared.alternateIconName != name else { break }
            UIApplication.shared.setAlternateIconName(name) { [weak self] _ in
                DispatchQueue.main.async { self?.set("icon", Self.iconNow()); self?.call("__iconIs", Self.iconNow()) }
            }

        // the phone
        case "themeBars": host?.setTheme(light: b(0))
        case "blackBars": host?.setBlack(b(0))          // 1.78
        case "share": phone.shareText(s(0))
        case "shareFile": phone.shareFile(name: s(0), mime: s(1), text: s(2))
        case "shareImage": phone.shareImage(dataUrl: s(0), text: s(1))
        case "saveFile": phone.saveFile(name: s(0), mime: s(1), text: s(2), done: "Saved")
        case "exportBackup": phone.saveFile(name: "gymday-backup-" + AppGroup.dayKey() + ".json", mime: "application/json", text: s(0), done: "Backup saved")
        case "importBackup": phone.importBackup()
        case "keepAwake": UIApplication.shared.isIdleTimerDisabled = b(0)
        case "vibrate": phone.vibrate(ms: d(0))
        case "openUrl": if let u = URL(string: s(0)), ["http", "https", "mailto", "tel"].contains(u.scheme ?? "") { UIApplication.shared.open(u) }
        case "unlock": phone.unlock()
        case "voiceListen": phone.listen(lang: s(0), prompt: s(1))
        // 1.59.1: speaking instead of typing, as on Android (speech.js): the iPhone's speech recognition and GymDay's own listener
        case "speechListen": voice.speechListen(lang: s(0), words: s(1), cont: b(2))
        case "speechStop": voice.stop(done: b(0))
        case "speak": Speaker.shared.bridge = self; Speaker.shared.say(s(0), lang: s(1), id: s(2))          // 1.65: Do it for me speaks
        case "speakStop": Speaker.shared.stop()
        case "earsListen": voice.earsListen(text: s(0), max: Int(d(1)), cont: b(2))
        case "earsGet": Ears.shared.download()
        case "earsCancel": Ears.shared.cancelDownload()
        case "earsRemove": Ears.shared.remove()
        case "scanBarcode": phone.scanBarcode(key: s(0))
        case "readText":                                                       // 1.78 (88, 93): the words on a picture; the answer is JSON
            let id = s(0)
            TextRead.read(s(1)) { [weak self] json in self?.host?.run("window.onText&&window.onText(\(WebViewController.js(id)),\(json))") }
        default: break
        }
    }

    private func reload(_ kinds: String...) {
        for k in kinds { WidgetCenter.shared.reloadTimelines(ofKind: k) }
    }

    private func askNotifications() {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { ok, _ in
            DispatchQueue.main.async {
                self.notifOK = ok
                self.set("notif", ok)
                self.call("onNotifPerm", ok)
                if ok { Reminders.shared.rescheduleAll() }
            }
        }
    }

    // MARK: photos shared from Photos (the Share extension leaves them in the App Group's Inbox)

    func takeSharedPhotos() {
        let fm = FileManager.default
        guard let names = try? fm.contentsOfDirectory(at: AppGroup.inbox, includingPropertiesForKeys: [.contentModificationDateKey]), !names.isEmpty else { return }
        let files = names.filter { ["jpg", "jpeg"].contains($0.pathExtension.lowercased()) }
            .sorted { $0.lastPathComponent < $1.lastPathComponent }
        var list: [String] = [], times: [Int64] = []
        for f in files.prefix(4) {
            guard let d = try? Data(contentsOf: f) else { continue }
            list.append("data:image/jpeg;base64," + d.base64EncodedString())
            let name = f.deletingPathExtension().lastPathComponent.components(separatedBy: "-t")          // 1.77: "…-t<ms>"
            times.append(name.count > 1 ? Int64(name[name.count - 1]) ?? 0 : 0)
        }
        for f in names { try? fm.removeItem(at: f) }
        guard !list.isEmpty else { return }
        shared = J.text(list)
        sharedAt = J.text(times)
        set("sharedAt", sharedAt)
        set("shared", shared)
        host?.run("window.onSharedPhotos&&window.onSharedPhotos()")
    }

    // MARK: small answers the page asks for at once

    /// The phone's text size (Settings → Display & Brightness → Text Size), as Android's font scale: 1 is the usual size.
    static func fontScale() -> Double {
        switch UIApplication.shared.preferredContentSizeCategory {
        case .extraSmall: return 0.82
        case .small: return 0.88
        case .medium: return 0.94
        case .large: return 1.0
        case .extraLarge: return 1.12
        case .extraExtraLarge: return 1.24
        case .extraExtraExtraLarge: return 1.35
        case .accessibilityMedium: return 1.5
        case .accessibilityLarge: return 1.65
        case .accessibilityExtraLarge: return 1.8
        case .accessibilityExtraExtraLarge: return 1.95
        case .accessibilityExtraExtraExtraLarge: return 2.0
        default: return 1.0
        }
    }

    static func voiceOK() -> Bool { SFSpeechRecognizer(locale: Locale(identifier: "en-IN"))?.isAvailable ?? SFSpeechRecognizer()?.isAvailable ?? false }

    /// The iPhone shows times as 14:30 (Settings → General → Date & Time → 24-Hour Time, or the region's way).
    static func is24h() -> Bool { !(DateFormatter.dateFormat(fromTemplate: "j", options: 0, locale: Locale.current) ?? "").contains("a") }

    /// Face ID / Touch ID or the phone's passcode can be asked for (the phone has a passcode).
    static func canLock() -> Bool { LAContext().canEvaluatePolicy(.deviceOwnerAuthentication, error: nil) }
}
