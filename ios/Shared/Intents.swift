import Foundation
import AppIntents
import WidgetKit

/// What Control Center buttons, the widgets' buttons and the Lock Screen card's buttons do. They run inside the GymDay app (iOS
/// starts it when needed): each one leaves a note in the App Group and tells the app, so the page gets it as soon as it can.
enum GymDayIntents {
    static func go(_ to: String) {
        AppGroup.defaults.set(to, forKey: AppGroup.goKey)
        DispatchQueue.main.async { NotificationCenter.default.post(name: .gymdayGo, object: to) }
    }

    /// One tap logs a food (or a supplement taken): kept for the page, counted by every widget at once, and told to the page if it runs.
    static func log(_ o: [String: Any], meal: String) {
        WLog.add(o, meal: meal)
        told()
    }

    static func undoLog() {
        WLog.undo()
        told()
    }

    /// Something was logged outside the page: every widget is drawn again, and the page takes it if it is running.
    static func told() {
        WidgetCenter.shared.reloadAllTimelines()
        DispatchQueue.main.async { NotificationCenter.default.post(name: .gymdayLogged, object: nil) }
    }

    static func act(_ a: String) {
        AppGroup.defaults.set(a, forKey: AppGroup.actionKey)
        DispatchQueue.main.async { NotificationCenter.default.post(name: .gymdayLiveAction, object: a) }
    }
}

struct OpenMealPhotoIntent: AppIntent {
    static let title: LocalizedStringResource = "Meal photo"
    static let description = IntentDescription("Opens GymDay's camera for a meal photo.")
    static let openAppWhenRun: Bool = true

    func perform() async throws -> some IntentResult {
        GymDayIntents.go("mealphoto")
        return .result()
    }
}

struct OpenAddFoodIntent: AppIntent {
    static let title: LocalizedStringResource = "Add food"
    static let description = IntentDescription("Opens GymDay's food search to add what you ate.")
    static let openAppWhenRun: Bool = true

    func perform() async throws -> some IntentResult {
        GymDayIntents.go("food")
        return .result()
    }
}

struct StartWorkoutIntent: AppIntent {
    static let title: LocalizedStringResource = "Start workout"
    static let description = IntentDescription("Opens GymDay to start today's workout.")
    static let openAppWhenRun: Bool = true

    func perform() async throws -> some IntentResult {
        GymDayIntents.go("start:-")
        return .result()
    }
}

/// 1.66: "+ Idli, sambar" on a widget: logs a food or meal of the person's own without opening GymDay. The page adds it to the log the
/// next time it runs (WLog); until then the widgets count it.
struct LogFoodIntent: AppIntent {
    static let title: LocalizedStringResource = "Log this food"
    static let isDiscoverable: Bool = false

    /// What the page offered, as JSON: {"n","s","kcal","p","ids"}
    @Parameter(title: "Food")
    var food: String

    @Parameter(title: "Meal")
    var meal: String

    init() {}

    init(_ sug: [String: Any], meal: String) {
        self.food = J.text(sug)
        self.meal = meal
    }

    func perform() async throws -> some IntentResult {
        if let o = J.parse(food) as? [String: Any], !J.str(o, "n").isEmpty { GymDayIntents.log(o, meal: meal) }
        return .result()
    }
}

/// 1.66: takes the last food logged from a widget back (for ten minutes).
struct UndoLogIntent: AppIntent {
    static let title: LocalizedStringResource = "Undo"
    static let isDiscoverable: Bool = false

    func perform() async throws -> some IntentResult {
        GymDayIntents.undoLog()
        return .result()
    }
}

/// 1.80: Finish on the running workout's card and widget. The phone is unlocked, then GymDay opens on the finished workout. (A tester,
/// 29 Dec 2026: "Tapping Finish > unlock phone > should load the app"; before, the workout was saved and nothing opened.)
struct FinishWorkoutIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "Finish workout"
    static let isDiscoverable: Bool = false
    static let openAppWhenRun: Bool = true

    func perform() async throws -> some IntentResult {
        GymDayIntents.act("finish")
        return .result()
    }
}

/// Tick set, Next exercise, Pause and Resume on the running workout's card.
struct WorkoutButtonIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "Workout button"
    static let isDiscoverable: Bool = false

    @Parameter(title: "Button")
    var action: String

    init() {}

    init(action: String) {
        self.action = action
    }

    func perform() async throws -> some IntentResult {
        GymDayIntents.act(action)
        return .result()
    }
}
