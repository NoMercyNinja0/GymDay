// 1.79 (27): Apple's guidelines ask that an app has no dormant features (2.3.1, 2.5.19). GymDay's server doesn't send notifications from clubs to iPhones yet,
// so none of what follows "#if CLUB_PUSH" is in the iPhone app, and the page has no part for it either (tools/make_www.py). When the keys exist: add CLUB_PUSH to
// SWIFT_ACTIVE_COMPILATION_CONDITIONS in tools/gen_project.py, the key aps-environment (development) to App/GymDay.entitlements, take 'push178.js'
// out of LEFT_OUT in tools/make_www.py, and say so in the review notes.
import UIKit
import UserNotifications

/// 1.78 (18): notifications from clubs. The page turns them on (Android.pushOn) once GymDay's server says they are there; until then nothing is asked of
/// Apple. Apple gives this iPhone an address, which the page hands to the account. What comes says who and where, never the words of a message. The phone
/// shows it itself, unless GymDay is open: then the page looks for what is new instead.
final class Push {
    /// The name of a place in GymDay ("bell", "chat:<id>"), or nothing. In every build: a reminder's own way (Reminders.swift) and the way in (SceneDelegate.swift) ask it too.
    static func place(_ v: Any?) -> String {
        guard let s = v as? String, s.range(of: "^(workin|comment|chat|plan|bell|days|(chat|club):[0-9a-f-]{36})$", options: .regularExpression) != nil else { return "" }
        return s
    }

    #if CLUB_PUSH
    static let shared = Push()
    private let center = UNUserNotificationCenter.current()

    /// {"ios":true,…}: the answer comes to the app delegate.
    func on(json: String) {
        let o = J.parse(json) as? [String: Any] ?? [:]
        guard J.bool(o, "ios") else { return }
        UIApplication.shared.registerForRemoteNotifications()
    }

    /// Signed out, or switched off: the address is given back and what is showing goes. GymDay's own reminders stay.
    func off() {
        UIApplication.shared.unregisterForRemoteNotifications()
        center.getDeliveredNotifications { [center] list in
            let ids = list.filter { $0.request.trigger is UNPushNotificationTrigger }.map { $0.request.identifier }
            if !ids.isEmpty { center.removeDeliveredNotifications(withIdentifiers: ids) }
        }
    }

    func address(_ token: Data) {
        let t = token.map { String(format: "%02x", $0) }.joined()
        Router.shared.host?.run("window.__push&&window.__push({t:'\(t)',k:'ios'})")
    }

    /// Came while GymDay is open: true, and the page looks for what is new. False: one of GymDay's own reminders.
    func cameWhileOpen(_ n: UNNotification) -> Bool {
        guard n.request.trigger is UNPushNotificationTrigger else { return false }
        let i = n.request.content.userInfo, kind = Push.place(i["kind"]), go = Push.place(i["go"])
        Router.shared.host?.run("window.__pushNews&&window.__pushNews('\(kind)','\(go)')")
        return true
    }
    #endif
}
