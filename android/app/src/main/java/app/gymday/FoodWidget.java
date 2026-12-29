package app.gymday;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONObject;

/**
 * v1.20: the Food widget: today's calories and protein against the daily targets. 1.66 (the new look): two rings with what is left
 * in the middle, the two lines beside them, and under them the usual meal of this time of the day, added in one tap without opening
 * GymDay (see WLog; Undo takes it back), or Add food; and a meal photo.
 * The page writes what to show as JSON in preferences ("fData") whenever the food changes:
 *   {"day":"2026-11-17","kcal":1820,"kt":2960,"p":62.4,"pt":95}   (kt / pt: the targets, 0 when none is set)
 * A widget still showing yesterday shows an empty day instead, so it is right after midnight without the app being opened. The usual
 * meals come with the day's JSON ("tData", see Face).
 */
public class FoodWidget extends AppWidgetProvider {
    static final int LOW = 0, FULL = 1;

    /** The height (dp) from which the full look is used (with the name of the usual meal over its button). */
    static int fullFrom(Context c) {
        return Math.round(148 * WStyle.fontScale(c));
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) draw(c, m, id);
        WeekWidget.again(c);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, android.os.Bundle o) {
        draw(c, m, id);
    }

    private static void draw(Context c, AppWidgetManager m, int id) {
        try {
            int full = fullFrom(c);
            WStyle.Pics k = new WStyle.Pics();
            long now = System.currentTimeMillis();
            WStyle.putSized(c, m, id, i -> views(c, i / 3, WeekWidget.WIDTHS[i % 3], now, k), WStyle.grid(WeekWidget.WIDTHS, new int[]{40, full}));
        } catch (Throwable ignored) {
        }
    }

    static void refresh(Context c) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            for (int id : m.getAppWidgetIds(new ComponentName(c, FoodWidget.class))) draw(c, m, id);
        } catch (Throwable ignored) {
        }
    }

    private static PendingIntent go(Context c, String to, int req) {
        Intent i = new Intent(c, Home.class).setAction(MainActivity.ACTION_GO).putExtra("to", to);
        return PendingIntent.getActivity(c, req, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static RemoteViews views(Context c, int look, int wide, long now) {
        return views(c, look, wide, now, new WStyle.Pics());
    }

    static RemoteViews views(Context c, int look, int wide, long now, WStyle.Pics k) {
        SharedPreferences p = c.getSharedPreferences("gymday", Context.MODE_PRIVATE);
        JSONObject d;
        try {
            d = new JSONObject(p.getString("fData", "{}"));
        } catch (Exception e) {
            d = new JSONObject();
        }
        Face.Day t = new Face.Day(c, now);
        double[] more = WLog.sums(c, now);
        boolean today = t.today.equals(d.optString("day", "")), low = look == LOW;
        double kcal = Math.max(0, (today ? d.optDouble("kcal", 0) : 0) + more[0]), kt = d.optDouble("kt", 0), pr = Math.max(0, (today ? d.optDouble("p", 0) : 0) + more[1]), pt = d.optDouble("pt", 0);
        int mode = WStyle.mode(c);
        RemoteViews v = new RemoteViews(c.getPackageName(), WStyle.pick(mode, R.layout.wg_food, R.layout.wg_food_l, R.layout.wg_food_d));
        v.setOnClickPendingIntent(R.id.f_root, go(c, "foodtab", 21));
        v.setOnClickPendingIntent(R.id.f_photo, go(c, "mealphoto", 23));        // 1.60: Meal photo
        float s = wide < 300 ? (low ? 74 : 82) : wide < 340 ? (low ? 80 : 100) : low ? 86 : 116, room = wide - (s + 24) - 23, kv = kt > 0 ? (float) Math.min(1, kcal / kt) : 0, pv = pt > 0 ? (float) Math.min(1, pr / pt) : 0;
        String num = kt > 0 ? Face.n0(Math.abs(kt - kcal)) : Face.n0(kcal), cap = kt > 0 ? kcal <= kt ? "left" : "over" : "kcal";
        int[] kg = Look.kcal(kcal, kt), pg = Look.reach(pr, pt);          // 1.69: blue on the way, green when it is there, amber more than a tenth over
        k.two(v, mode, R.id.f_ring, R.id.f_ringd, "f" + s, dark -> Look.foodRings(c, dark, s, kv, pv, pt > 0, num, cap, kg, pg));
        // which line is which ring: an open ring for the outer one, a dot for the inner one, each in its ring's colour
        v.setImageViewResource(R.id.f_kcali, kg == Look.OK ? WStyle.pick(mode, R.drawable.wg_k_ok, R.drawable.wg_k_ok_l, R.drawable.wg_k_ok_d) : kg == Look.WARN ? WStyle.pick(mode, R.drawable.wg_k_warn, R.drawable.wg_k_warn_l, R.drawable.wg_k_warn_d) : WStyle.pick(mode, R.drawable.wg_k_go, R.drawable.wg_k_go_l, R.drawable.wg_k_go_d));
        v.setImageViewResource(R.id.f_proti, pg == Look.OK ? WStyle.pick(mode, R.drawable.wg_p_ok, R.drawable.wg_p_ok_l, R.drawable.wg_p_ok_d) : WStyle.pick(mode, R.drawable.wg_p_go, R.drawable.wg_p_go_l, R.drawable.wg_p_go_d));
        String said = Face.n0(kcal) + " calories eaten" + (kt > 0 ? ", " + num + " " + cap : "") + (pt > 0 ? ", " + Math.round(pr) + " of " + Math.round(pt) + " grams of protein" : "");
        v.setContentDescription(R.id.f_ring, said);
        v.setContentDescription(R.id.f_ringd, said);
        v.setTextViewText(R.id.f_kcal, Face.n0(kcal));
        v.setTextViewText(R.id.f_kcalt, kt > 0 ? Look.fit(c, 13, false, room - 23 - Look.wide(c, 13, true, Face.n0(kcal)), "of " + Face.n0(kt) + " kcal", "of " + Face.n0(kt), "/" + Face.n0(kt), "") : "kcal");
        v.setTextViewText(R.id.f_prot, Math.round(pr) + " g");
        v.setTextViewText(R.id.f_prott, pt > 0 ? Look.fit(c, 13, false, room - 23 - Look.wide(c, 13, true, Math.round(pr) + " g"), "of " + Math.round(pt) + " g protein", "of " + Math.round(pt) + " g", "of " + Math.round(pt), "") : "protein");

        // the usual meal of this time in one tap; else Add food
        String meal = Face.mealAt(t.min);
        JSONObject u = t.food ? t.usual(meal) : null, added = WLog.last(c, now);
        if (added != null && !"food".equals(added.optString("k", "food"))) added = null;
        float max = room - 49;
        String words;
        if (added != null) {
            v.setTextViewText(R.id.f_k, Look.fit(c, 12, true, room, "Added: " + added.optString("n"), "Added: " + added.optString("s", added.optString("n")), "Added"));
            chip(v, words = "Undo", R.drawable.ic_wg_undo, WLog.undoes(c, 72), "Added " + added.optString("n") + ". Undo");
        } else if (u != null) {
            String nm = meal.equals("b") ? "breakfast" : meal.equals("l") ? "lunch" : meal.equals("d") ? "dinner" : "snack";
            v.setTextViewText(R.id.f_k, Look.fit(c, 12, true, room, "Your usual " + nm, "Usual " + nm));
            words = Look.fit(c, 13, true, max, u.optString("n"), u.optString("s", u.optString("n")));
            words = Look.cut(c, 13, true, max, words);
            chip(v, words, R.drawable.ic_wg_plus, WLog.adds(c, u, meal, 75),
                    "Add your usual " + nm + ", " + u.optString("n") + ", " + Math.round(u.optDouble("kcal", 0)) + " calories");
        } else {
            v.setTextViewText(R.id.f_k, "Today");
            chip(v, words = Look.fit(c, 13, true, max, "Add food", "Food"), R.drawable.ic_wg_plus, go(c, "food", 22), "Add food");
        }
        v.setViewVisibility(R.id.f_photo, Look.wide(c, 13, true, words) <= max - 50 ? View.VISIBLE : View.GONE);
        v.setViewVisibility(R.id.f_k, low || (added == null && u == null) ? View.GONE : View.VISIBLE);
        if (low) v.setViewPadding(R.id.f_chips, 0, 0, 0, 0);
        else if (added == null && u == null) v.setViewPadding(R.id.f_chips, 0, Math.round(8 * Look.density(c)), 0, 0);
        return Tint.dress(c, v, mode, R.id.f_root);
    }

    private static void chip(RemoteViews v, String words, int icon, PendingIntent tap, String say) {
        v.setTextViewText(R.id.f_addt, words);
        v.setImageViewResource(R.id.f_addi, icon);
        v.setOnClickPendingIntent(R.id.f_add, tap);
        v.setContentDescription(R.id.f_add, say);
    }
}
