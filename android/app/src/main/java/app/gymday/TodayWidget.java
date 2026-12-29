package app.gymday;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;

/**
 * v1.25: the Today widget: the whole day at once. 1.66 (the new look): readiness as a ring, and beside it what to do about it, the
 * calories left, the protein, and the next workout, from the same JSON as the morning brief ("tData", see Brief). A widget whose data is
 * from an earlier day shows what was planned for today instead (the target with nothing eaten, the planned workout) and the
 * week in the ring, so it is never yesterday's numbers.
 */
public class TodayWidget extends AppWidgetProvider {
    static final int LOW = 0, FULL = 1;

    /** The height (dp) from which the full look (with the next workout) is used; more when the phone's text is bigger. */
    static int fullFrom(Context c) {
        return Math.round(142 * WStyle.fontScale(c));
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
            for (int id : m.getAppWidgetIds(new ComponentName(c, TodayWidget.class))) draw(c, m, id);
        } catch (Throwable ignored) {
        }
    }

    static RemoteViews views(Context c, int look, int wide, long now) {
        return views(c, look, wide, now, new WStyle.Pics());
    }

    static RemoteViews views(Context c, int look, int wide, long now, WStyle.Pics k) {
        Face.Day t = new Face.Day(c, now);
        int mode = WStyle.mode(c);
        boolean low = look == LOW;
        float fs = Math.min(1.3f, WStyle.fontScale(c)), s = wide < 300 ? (low ? 70 : 78) : wide < 340 ? (low ? 74 : 90) : low ? 78 : 104, room = wide - (s + 24) - 27;
        RemoteViews v = new RemoteViews(c.getPackageName(), WStyle.pick(mode, R.layout.wg_today, R.layout.wg_today_l, R.layout.wg_today_d));
        v.setInt(R.id.t_root, "setBackgroundResource", WeekWidget.back(t.min >= Face.EVENING_FROM || t.min < Face.DAY_STARTS ? "eve" : t.min < Face.MORNING_TO ? "dawn" : "day", mode));
        v.setOnClickPendingIntent(R.id.t_root, PendingIntent.getActivity(c, 31, new Intent(c, Home.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        String[] r = Brief.ready(t.d, t.today);
        String said;
        if (r != null) {
            float f = Math.max(0, Math.min(1, Integer.parseInt(r[0]) / 100f));
            k.two(v, mode, R.id.t_ring, R.id.t_ringd, "r" + s, d -> Look.ringOf(c, d, s, s * .096f, f, Look.ready(Integer.parseInt(r[0])), r[0], "", "ready"));
            said = "Readiness " + r[0];
        } else {
            float f = t.goal > 0 ? Math.min(1f, t.n / (float) t.goal) : t.n > 0 ? 1 : 0;
            k.two(v, mode, R.id.t_ring, R.id.t_ringd, "w" + s, d -> Look.ringOf(c, d, s, s * .096f, f, Look.reach(t.n, t.goal), String.valueOf(t.n), t.goal > 0 ? "/" + t.goal : "", "this week"));
            said = t.goal > 0 ? t.n + " of " + t.goal + " workouts this week" : t.n + " workouts this week";
        }
        v.setContentDescription(R.id.t_ring, said);
        v.setContentDescription(R.id.t_ringd, said);
        v.setTextViewText(R.id.t_date, new java.text.SimpleDateFormat("EEE d MMM", java.util.Locale.UK).format(new java.util.Date(now)));
        v.setViewVisibility(R.id.t_date, low ? View.GONE : View.VISIBLE);
        String adv = t.x.optString("adv", r == null ? "" : r[1]), word = r == null ? "Open for readiness" : adv.isEmpty() ? "Readiness" : adv.equals("Rest or keep it easy") ? "Take it easy" : adv;
        v.setImageViewBitmap(R.id.t_word, k.get("t" + low + room, false, d -> Look.words(c, word, (low ? 17 : 19) * fs, true, room)));
        v.setContentDescription(R.id.t_word, word);
        String kc = t.kt > 0 ? t.kcal <= t.kt ? Face.n0(t.kt - t.kcal) + " kcal left" : Face.n0(t.kcal - t.kt) + " kcal over" : t.kcal > 0 ? Face.n0(t.kcal) + " kcal eaten" : "";
        String pr = t.pt > 0 ? Look.fit(c, 13.5f, false, room - 25, Math.round(t.p) + " of " + Math.round(t.pt) + " g protein", Math.round(t.p) + " of " + Math.round(t.pt) + " g", Math.round(t.p) + "/" + Math.round(t.pt) + " g") : "";
        float line = room - 25;
        v.setTextViewText(R.id.t_kcal, kc.isEmpty() ? Look.fit(c, 13.5f, false, line, "No calorie target", "No target") : Look.fit(c, 13.5f, false, line, kc, kc.replace(" kcal", ""), kc.replaceAll(" .*", "")));
        v.setViewVisibility(R.id.t_kcalr, !t.food && kc.isEmpty() ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.t_prot, pr);
        v.setViewVisibility(R.id.t_protr, pr.isEmpty() || !t.food ? View.GONE : View.VISIBLE);
        String[] due = t.due();
        String later = t.nextWords(), lift = t.done && t.fresh ? t.d.optString("wl", "") : "";          // 1.71: "You lifted an elephant", on the day it was done
        String next = !lift.isEmpty() ? Look.fit(c, 13.5f, false, line, lift, lift.replaceFirst("^You lifted ", "Lifted ")) : due != null ? Look.fit(c, 13.5f, false, line, due[0] + (t.up().equals(due[0]) ? " next" : " today"), due[0])
                : t.done || t.on[t.mon0] ? Look.fit(c, 13.5f, false, line, later.isEmpty() ? "Done today" : "Done · " + later, later.isEmpty() ? "Done" : later) : later;
        v.setTextViewText(R.id.t_next, next.isEmpty() ? Look.fit(c, 13.5f, false, line, "Plan your week in GymDay", "Plan your week") : next);
        v.setViewVisibility(R.id.t_nextr, !t.gym || low ? View.GONE : View.VISIBLE);
        if (low) v.setViewPadding(R.id.t_rows, 0, 0, 0, 0);
        return Tint.dress(c, v, mode, R.id.t_root);
    }
}
