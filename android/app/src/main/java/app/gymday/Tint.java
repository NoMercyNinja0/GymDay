package app.gymday;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.os.Build;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.util.HashMap;
import java.util.Map;

/**
 * 1.78 (81): the colour chosen in Fun mode, for what GymDay draws outside its page: the widgets, the pictures of the notifications and their
 * small icon's colour. The page says it with Android.funLook({h, v}) (h: the place on the wheel, v: how strong, in per cent) or "" for the usual
 * look; kept as "funHV". Only the blues are turned, by the same rule and to the same colours as on the page (colour178.js): each keeps its
 * brightness, so words stay readable. Green, amber and red are never turned: they mean good, careful and stop.
 * Not chosen: every colour is exactly the one it was, and no widget gets a colour from here.
 */
final class Tint {
    private Tint() { }

    private static final int GO_D = 0xFF3D9BFF, GO_W = 0xFF1565E0;
    private static final double HOME = 253.0;
    private static double deg = 0, vivid = 1;
    private static boolean on = false;
    private static final Map<Integer, Integer> memo = new HashMap<>();

    /** Read what is kept (when GymDay's process starts, and in the tests). */
    static synchronized void load(Context c) {
        String s = "";
        try {
            s = ReminderReceiver.prefs(c).getString("funHV", "");
        } catch (Throwable ignored) {
        }
        take(s);
    }

    private static void take(String s) {
        double h = -1, v = 100;
        try {
            String[] p = (s == null ? "" : s).split("/");
            if (p.length == 2) {
                h = Double.parseDouble(p[0]);
                v = Double.parseDouble(p[1]);
            }
        } catch (NumberFormatException e) {
            h = -1;
        }
        boolean ok = h >= 0 && h < 360 && v >= 0 && v <= 130;
        double d = ok ? ((h - homeHue()) + 540) % 360 - 180 : 0;
        on = ok && !(Math.abs(d) < 0.5 && v == 100);
        deg = on ? d : 0;
        vivid = on ? v / 100 : 1;
        synchronized (memo) {
            memo.clear();
        }
        // the one blue that means "on the way" or "an amount": the same two arrays everywhere (Look compares by them)
        Look.GO[0] = Look.GO[1] = of(GO_D);
        Look.GO_L[0] = Look.GO_L[1] = of(GO_W);
    }

    /** From the page. true: something changed, so what is on the home screen is drawn again. */
    static boolean set(Context c, String json) {
        String s = "";
        try {
            if (json != null && !json.isEmpty()) {
                JSONObject o = new JSONObject(json);
                int h = o.optInt("h", -1), v = o.optInt("v", 100);
                if (h >= 0 && h < 360 && v >= 0 && v <= 130) s = h + "/" + v;
            }
        } catch (Throwable ignored) {
        }
        SharedPreferences p = ReminderReceiver.prefs(c);
        if (s.equals(p.getString("funHV", ""))) return false;
        SharedPreferences.Editor e = p.edit().putString("funHV", s);
        if (!s.isEmpty()) e.putBoolean("funOnce", true);
        e.apply();
        synchronized (Tint.class) {
            take(s);
        }
        return true;
    }

    static boolean on() {
        return on;
    }

    // ---------------------------------------------------------------- the turn: colour178.js, number for number
    private static double lin(double c) {
        return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    }

    private static double back(double c) {
        return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
    }

    private static double lum(int r, int g, int b) {
        return 0.2126 * lin(r / 255.0) + 0.7152 * lin(g / 255.0) + 0.0722 * lin(b / 255.0);
    }

    private static double[] lab(double r, double g, double b) {
        double l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
        return new double[]{0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s};
    }

    private static double[] rgb(double L, double a, double b) {
        double l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3), m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3), s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
        return new double[]{4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s};
    }

    private static double homeHue() {
        double[] o = lab(lin(0x3D / 255.0), lin(0x9B / 255.0), lin(1));
        double h = (Math.toDegrees(Math.atan2(o[2], o[1])) + 360) % 360;
        return Math.abs(h - HOME) < 5 ? h : HOME;
    }

    /** The colour of brightness y with that hue and colourfulness, or null when a screen can't show it. */
    private static double[] at(double y, double c, double cs, double sn) {
        double lo = 0, hi = 1.05;
        double[] x = null;
        for (int i = 0; i < 20; i++) {
            double L = (lo + hi) / 2;
            x = rgb(L, c * cs, c * sn);
            if (0.2126 * x[0] + 0.7152 * x[1] + 0.0722 * x[2] < y) lo = L;
            else hi = L;
        }
        for (double v : x) if (!(v > -0.0006 && v < 1.0006)) return null;
        return x;
    }

    /** One colour turned by d degrees, v times as colourful, at the same brightness. How see-through it is stays. */
    static int turn(int color, double d, double v) {
        if (d == 0 && v == 1) return color;
        int r = color >> 16 & 255, g = color >> 8 & 255, b = color & 255;
        double y = lum(r, g, b);
        double[] o = lab(lin(r / 255.0), lin(g / 255.0), lin(b / 255.0));
        double c0 = Math.hypot(o[1], o[2]) * v, h = Math.atan2(o[2], o[1]) + Math.toRadians(d), cs = Math.cos(h), sn = Math.sin(h);
        double[] x = at(y, c0, cs, sn);
        if (x == null) {
            double lo = 0, hi = c0;
            for (int i = 0; i < 14; i++) {
                double c = (lo + hi) / 2;
                double[] t = at(y, c, cs, sn);
                if (t != null) {
                    lo = c;
                    x = t;
                } else hi = c;
            }
            if (x == null) x = at(y, 0, 1, 0);
            if (x == null) x = new double[]{y, y, y};
        }
        // whole numbers from 0 to 255: of the ones around it, the one whose brightness is nearest
        double[] w = new double[3];
        int[] fl = new int[3], best = null;
        for (int i = 0; i < 3; i++) {
            w[i] = Math.min(1, Math.max(0, back(Math.min(1, Math.max(0, x[i]))))) * 255;
            fl[i] = (int) Math.floor(w[i]);
        }
        double bd = 9;
        for (int i = 0; i < 8; i++) {
            int[] q = new int[3];
            double off = 0;
            for (int k = 0; k < 3; k++) {
                q[k] = Math.min(255, fl[k] + (i >> k & 1));
                off += Math.abs(q[k] - w[k]);
            }
            double e = Math.abs(lum(q[0], q[1], q[2]) - y) + 1e-5 * off;
            if (e < bd) {
                bd = e;
                best = q;
            }
        }
        return color & 0xFF000000 | best[0] << 16 | best[1] << 8 | best[2];
    }

    /** One of GymDay's blues in the chosen colour; the same colour when none is chosen. */
    static int of(int color) {
        if (!on) return color;
        synchronized (memo) {
            Integer m = memo.get(color);
            if (m == null) memo.put(color, m = turn(color, deg, vivid));
            return m;
        }
    }

    // ---------------------------------------------------------------- the widgets' own words, signs, buttons and glass
    private static final int[] WORDS = {R.id.b_k, R.id.g_k, R.id.g_k1}, TIMER = {R.id.g_timer}, SIGNS = {R.id.g_addi, R.id.f_addi, R.id.g_b1i}, BUTTONS = {R.id.g_start, R.id.g_b0, R.id.q_startc};

    /**
     * Give a widget the chosen colour: its small heading, the timer and the signs, and (from Android 12, where a widget's background can be coloured)
     * the main button and the glass itself. Once a colour was chosen the usual ones are said too, so that a widget goes back when it is switched off;
     * on a phone where none ever was, nothing is added. A view that a widget hasn't got is passed over by the home screen.
     */
    static RemoteViews dress(Context c, RemoteViews v, int mode, int root) {
        if (!on && !ReminderReceiver.prefs(c).getBoolean("funOnce", false)) return v;
        for (int id : WORDS) ink(v, id, mode, 0xFF0E6FB8, 0xFF7FE6FF);
        for (int id : TIMER) ink(v, id, mode, 0xFF0B5FC2, 0xFF6FE9FF);
        if (Build.VERSION.SDK_INT < 31) return v;
        for (int id : SIGNS) {
            if (mode == WStyle.AUTO) v.setColorStateList(id, "setImageTintList", ColorStateList.valueOf(of(0xFF1F62E6)), ColorStateList.valueOf(of(0xFF5FE4FF)));
            else v.setColorStateList(id, "setImageTintList", ColorStateList.valueOf(of(mode == WStyle.LIGHT ? 0xFF1F62E6 : 0xFF5FE4FF)));
        }
        for (int id : BUTTONS) v.setColorStateList(id, "setBackgroundTintList", on ? ColorStateList.valueOf(of(0xFF35BCFF)) : null);
        if (!on) v.setColorStateList(root, "setBackgroundTintList", null);
        else if (mode == WStyle.AUTO) v.setColorStateList(root, "setBackgroundTintList", ColorStateList.valueOf(of(0xFFF2F6FF)), ColorStateList.valueOf(of(0xFF101D34)));
        else v.setColorStateList(root, "setBackgroundTintList", ColorStateList.valueOf(of(mode == WStyle.LIGHT ? 0xFFF2F6FF : 0xFF101D34)));
        return v;
    }

    private static void ink(RemoteViews v, int id, int mode, int light, int dark) {
        if (mode == WStyle.AUTO) {
            if (Build.VERSION.SDK_INT >= 31) v.setColorInt(id, "setTextColor", of(light), of(dark));
        } else v.setTextColor(id, of(mode == WStyle.LIGHT ? light : dark));
    }
}
