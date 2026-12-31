package app.gymday;

import android.annotation.SuppressLint;
import android.app.StatusBarManager;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.graphics.drawable.Icon;
import android.os.Build;

/**
 * 1.79: GymDay's widgets and Quick Settings tiles, added from inside the app. The home screen (or the system) asks the person itself before
 * anything is placed; GymDay only makes the request. The names are the ones the page widgets179.js uses.
 */
final class PinWidget {
    private PinWidget() { }

    static final String[] KINDS = {"main", "food", "today", "bars", "ring", "body", "quick", "streak"};

    /** The widget behind a name, or null for a name that isn't one. */
    static Class<?> of(String kind) {
        if (kind == null) return null;
        switch (kind) {
            case "main": return WeekWidget.class;          // the receiver of the first widget ever keeps its name, so that placed ones live on
            case "food": return FoodWidget.class;
            case "today": return TodayWidget.class;
            case "bars": return BarsWidget.class;
            case "ring": return RingWidget.class;
            case "body": return BodyWidget.class;
            case "quick": return QuickWidget.class;
            case "streak": return StreakWidget.class;
            default: return null;
        }
    }

    /** Can this home screen take a widget from an app? Some launchers can't. */
    static boolean can(Context c) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            return m != null && m.isRequestPinAppWidgetSupported();
        } catch (Throwable t) {
            return false;
        }
    }

    /** Ask the home screen to place it; it shows its own question. false: an unknown name, or this home screen can't. */
    static boolean ask(Context c, String kind) {
        Class<?> w = of(kind);
        if (w == null || !can(c)) return false;
        try {
            return AppWidgetManager.getInstance(c).requestPinAppWidget(new ComponentName(c, w), null, null);
        } catch (Throwable t) {
            return false;
        }
    }

    /** The names of those that are on the home screen now, with a comma between them. */
    static String on(Context c) {
        StringBuilder b = new StringBuilder();
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            for (String k : KINDS) {
                int[] ids = m.getAppWidgetIds(new ComponentName(c, of(k)));
                if (ids != null && ids.length > 0) b.append(b.length() > 0 ? "," : "").append(k);
            }
        } catch (Throwable ignored) {
        }
        return b.toString();
    }

    /** Can a Quick Settings tile be added from inside an app? From Android 13 on. */
    static boolean canTile() {
        return Build.VERSION.SDK_INT >= 33;
    }

    /** What became of the question: 2 the tile is in the menu now, 1 it was there already (then the system asks nothing), 0 not added, anything else: the system couldn't. */
    interface Told {
        void told(String kind, int code);
    }

    /** The page is told in these words (window.onTile in widgets179.js). */
    static String js(String kind, int code) {
        return "window.onTile&&window.onTile('" + ("meal".equals(kind) ? "meal" : "food") + "'," + code + ")";
    }

    /** Ask the system to add one of the two tiles; it shows its own question, unless the tile is there already or was refused several times. The answer may come on any thread. */
    @SuppressLint("WrongConstant")
    static boolean askTile(Context c, String kind, Told back) {
        if (!canTile() || !("meal".equals(kind) || "food".equals(kind))) return false;
        try {
            boolean meal = "meal".equals(kind);
            StatusBarManager s = c.getSystemService(StatusBarManager.class);
            if (s == null) return false;
            s.requestAddTileService(new ComponentName(c, meal ? GoTile.Meal.class : GoTile.Food.class), c.getString(meal ? R.string.tile_meal : R.string.tile_food),
                    Icon.createWithResource(c, meal ? R.drawable.ic_tile_meal : R.drawable.ic_tile_food), Runnable::run, r -> {
                        if (back != null) back.told(kind, r == null ? -1 : r);
                    });
            return true;
        } catch (Throwable t) {
            return false;
        }
    }
}
