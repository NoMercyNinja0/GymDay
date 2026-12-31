import UIKit
import UserNotifications

@main
final class AppDelegate: UIResponder, UIApplicationDelegate, UNUserNotificationCenterDelegate {

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        Reminders.shared.registerCategories()
        return true
    }

    func application(_ application: UIApplication, configurationForConnecting connectingSceneSession: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let c = UISceneConfiguration(name: "Default Configuration", sessionRole: connectingSceneSession.role)
        c.delegateClass = SceneDelegate.self
        return c
    }

    // A reminder that comes while GymDay is open still shows, as a banner.
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        #if CLUB_PUSH          // 1.79: Push.swift says why it is left out
        if Push.shared.cameWhileOpen(notification) { completionHandler([]); return }          // 1.78 (18): from a club: the page looks for what is new
        #endif
        completionHandler([.banner, .list, .sound])
    }

    #if CLUB_PUSH
    // 1.78 (18): this iPhone's address for notifications from clubs (asked for only when GymDay's server has them: Push.swift). No address: nothing changes.
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        Push.shared.address(deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {}
    #endif

    // Tapping a reminder opens the screen it is about (the Food tab, the supplements page, …); 1.66: its buttons answer it.
    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        let to = Reminders.shared.answer(response.actionIdentifier, response.notification)
        if !to.isEmpty && response.actionIdentifier != UNNotificationDismissActionIdentifier { Router.shared.go(to) }
        completionHandler()
    }
}
