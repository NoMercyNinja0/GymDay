package app.gymday;

import android.content.Context;
import android.content.res.Configuration;
import android.os.Build;
import android.widget.RemoteViews;

/**
 * 1.60: light or dark for the home-screen widgets (their files are made by tools/gen_look.py), as GymDay itself is set:
 * Light and Dark always so; Auto follows the phone. Each widget layout comes three times with the same ids (name, name_l,
 * name_d): the plain one takes its colours from resources that have dark versions in values-night, so on Auto the home
 * screen switches it by itself when the phone does. The page says which with Android.widgetTheme("light" | "dark" | "auto"),
 * kept as "wTheme" (until then: dark, as GymDay starts).
 */
final class WStyle {
    static final int AUTO = 0, LIGHT = 1, DARK = 2;

    // some of the colours in the layouts (values/ and values-night/colors_wc.xml), for the tests
    static final int TEXT_L = 0xFF0B1322, TEXT_D = 0xFFF2F4F7;
    static final int DOT_INK_L = 0xFF5B6779, DOT_INK_D = 0xFFA2ABB9;
    static final int ON_INK_L = 0xFFFFFFFF, ON_INK_D = 0xFF061224;

    private WStyle() { }

    static int mode(Context c) {
        String t = ReminderReceiver.prefs(c).getString("wTheme", "dark");
        return "light".equals(t) ? LIGHT : "auto".equals(t) ? AUTO : DARK;
    }

    /** The phone is in dark mode now. */
    static boolean night(Context c) {
        return (c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    /** The resource for the mode: the Auto one, the light one or the dark one. */
    static int pick(int mode, int auto, int light, int dark) {
        return mode == LIGHT ? light : mode == DARK ? dark : auto;
    }

    /** The phone's text size: the heights a look is used from grow with it (never shrink). */
    static float fontScale(Context c) {
        return Math.max(1f, c.getResources().getConfiguration().fontScale);
    }

    /** Is the widget narrower than wide (dp)? Before Android 12 from the size the home screen reports (in portrait the
     *  narrowest width, in landscape the widest); unknown counts as wide. */
    static boolean narrow(Context c, android.os.Bundle o, int wide) {
        boolean portrait = c.getResources().getConfiguration().orientation != Configuration.ORIENTATION_LANDSCAPE;
        int w = o == null ? 0 : o.getInt(portrait ? android.appwidget.AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH : android.appwidget.AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, 0);
        return w > 0 && w < wide;
    }

    /** How tall the widget is (dp) as the home screen reports it before Android 12 (0 = not known). */
    static int height(Context c, android.os.Bundle o) {
        if (o == null) return 0;
        boolean portrait = c.getResources().getConfiguration().orientation != Configuration.ORIENTATION_LANDSCAPE;
        int h = o.getInt(portrait ? android.appwidget.AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT : android.appwidget.AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0);
        return h > 0 ? h : o.getInt(android.appwidget.AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0);
    }

    /** A widget with a low look and a full one (Food, Today), each narrow (under wide dp) and wide: from Android 12 the home
     *  screen gets them all and picks the one that fits, so it switches by itself when the widget is resized. */
    interface Looks { RemoteViews get(boolean low, boolean narrow); }

    static void put(Context c, android.appwidget.AppWidgetManager m, int id, Looks looks, int fullFrom, int wide) {
        int from = Math.round(fullFrom * fontScale(c));
        if (Build.VERSION.SDK_INT >= 31) {
            java.util.Map<android.util.SizeF, RemoteViews> all = new java.util.HashMap<>();
            all.put(new android.util.SizeF(180f, 40f), looks.get(true, true));
            all.put(new android.util.SizeF(wide, 40f), looks.get(true, false));
            all.put(new android.util.SizeF(180f, from), looks.get(false, true));
            all.put(new android.util.SizeF(wide, from), looks.get(false, false));
            m.updateAppWidget(id, new RemoteViews(all));
            return;
        }
        android.os.Bundle o = m.getAppWidgetOptions(id);
        int h = height(c, o);
        m.updateAppWidget(id, looks.get(h > 0 && h < from, narrow(c, o, wide)));
    }

    /** How wide the widget is (dp) as the home screen reports it before Android 12 (0 = not known). */
    static int width(Context c, android.os.Bundle o) {
        if (o == null) return 0;
        boolean portrait = c.getResources().getConfiguration().orientation != Configuration.ORIENTATION_LANDSCAPE;
        return o.getInt(portrait ? android.appwidget.AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH : android.appwidget.AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, 0);
    }

    /** 1.61: a widget with several looks, each used from a size up (dp: width, height). */
    interface Sized { RemoteViews get(int look); }

    /** From Android 12 the home screen gets every look and shows the one that fits best, so it switches by itself when the
     *  widget is resized; before, the look is picked here the same way from the size the home screen reports. */
    static void putSized(Context c, android.appwidget.AppWidgetManager m, int id, Sized looks, int[][] from) {
        if (Build.VERSION.SDK_INT >= 31) {
            java.util.Map<android.util.SizeF, RemoteViews> all = new java.util.HashMap<>();
            for (int i = 0; i < from.length; i++) all.put(new android.util.SizeF(from[i][0], from[i][1]), looks.get(i));
            m.updateAppWidget(id, new RemoteViews(all));
            return;
        }
        android.os.Bundle o = m.getAppWidgetOptions(id);
        m.updateAppWidget(id, looks.get(pickLook(width(c, o), height(c, o), from)));
    }

    /** 1.66: every width with every height, a row of widths for each height (the look i is height i / widths, width i % widths). */
    static int[][] grid(int[] ws, int[] hs) {
        int[][] out = new int[ws.length * hs.length][];
        for (int h = 0; h < hs.length; h++) for (int w = 0; w < ws.length; w++) out[h * ws.length + w] = new int[]{w == 0 ? Math.min(ws[0], 180) : ws[w], hs[h]};
        return out;
    }

    /** As Android 12's RemoteViews picks: of the looks that fit, the one nearest the widget's size; none fits: the smallest.
     *  An unknown size counts as the biggest look's. */
    static int pickLook(int w, int h, int[][] from) {
        if (w <= 0 || h <= 0) return from.length - 1;
        int best = -1, small = 0;
        double bestD = Double.MAX_VALUE;
        for (int i = 0; i < from.length; i++) {
            if ((long) from[i][0] * from[i][1] < (long) from[small][0] * from[small][1]) small = i;
            if (from[i][0] > w || from[i][1] > h) continue;
            double dx = w - from[i][0], dy = h - from[i][1], dd = dx * dx + dy * dy;
            if (dd < bestD) { bestD = dd; best = i; }
        }
        return best >= 0 ? best : small;
    }

    /** 1.66: a picture for the light theme, the dark one, or both (Auto). */
    interface Make { android.graphics.Bitmap of(boolean dark); }

    /** 1.66: the pictures of one drawing of a widget, each made once and shared by all its looks (the phone then keeps one copy). */
    static class Pics {
        private final java.util.Map<String, android.graphics.Bitmap> made = new java.util.HashMap<>();

        android.graphics.Bitmap get(String key, boolean dark, Make m) {
            String k = (dark ? "d:" : "l:") + key;
            android.graphics.Bitmap b = made.get(k);
            if (b == null) made.put(k, b = m.of(dark));
            return b;
        }

        /** A picture that differs between light and dark, in its two places of the layout (see tools/gen_look.py). */
        void two(RemoteViews v, int mode, int light, int dark, String key, Make m) {
            if (mode != DARK) v.setImageViewBitmap(light, get(key, false, m));
            if (mode != LIGHT) v.setImageViewBitmap(dark, get(key, true, m));
        }
    }

    /** Every GymDay widget drawn again (new numbers, a new hour, or the theme changed). */
    static void refreshAll(Context c) {
        WeekWidget.refresh(c);
        TodayWidget.refresh(c);
        FoodWidget.refresh(c);
        RingWidget.refresh(c);           // 1.61
        BodyWidget.refresh(c);
        QuickWidget.refresh(c);
        BarsWidget.refresh(c);           // 1.66
        StreakWidget.refresh(c);
        WeekWidget.again(c);
    }

    private static final android.os.Handler MAIN = new android.os.Handler(android.os.Looper.getMainLooper());
    private static Runnable soon;

    /** The same in a moment: the page sends the day, the week and the food one after another, and one drawing is enough for them. */
    static void refreshSoon(Context c) {
        final Context app = c.getApplicationContext();
        MAIN.post(() -> {
            if (soon != null) MAIN.removeCallbacks(soon);
            soon = () -> {
                soon = null;
                try {
                    refreshAll(app);
                } catch (Throwable ignored) {
                }
            };
            MAIN.postDelayed(soon, 160);
        });
    }
}
