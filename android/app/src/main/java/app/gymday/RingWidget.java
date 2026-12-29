package app.gymday;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 1.61: the Week ring widget (2 x 2): this week as seven arcs around "2/4 this week", Monday at the top and clockwise (blue = trained, green once the goal is reached,
 * faint = today, grey = not yet), and today's workout below. 1.66: in the new look, drawn as a picture (Look.weekRing). It reads the same
 * JSON as the GymDay widget ("wData", see WeekWidget) and works "today" and the week out itself, so it is right after midnight.
 * Two looks: SMALL (the ring alone) and FULL (with the line under it); the ring shrinks to the room it has.
 */
public class RingWidget extends AppWidgetProvider {
    static final int SMALL = 0, FULL = 1;

    /** The size (dp: width, height) each look is used from; more height when the phone's text is bigger. */
    static int[][] from(Context c) {
        return new int[][]{{40, 40}, {110, Math.round(132 * WStyle.fontScale(c))}};
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) draw(c, m, id);
        WeekWidget.again(c);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) {
        draw(c, m, id);
    }

    private static void draw(Context c, AppWidgetManager m, int id) {
        try {
            WStyle.Pics k = new WStyle.Pics();
            long now = System.currentTimeMillis();
            WStyle.putSized(c, m, id, look -> views(c, look, now, k), from(c));
        } catch (Throwable ignored) {
        }
    }

    static void refresh(Context c) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            for (int id : m.getAppWidgetIds(new ComponentName(c, RingWidget.class))) draw(c, m, id);
        } catch (Throwable ignored) {
        }
    }

    /** The line below the ring: today's workout ("Push day today", "Rest day today"), the one running, or the last one. */
    static String foot(JSONObject d, int sun0) {
        JSONObject w = d.optJSONObject("w");
        if (w != null) return "Training: " + w.optString("title", "Workout");
        if (d.optBoolean("sched", false)) {
            JSONArray plan = d.optJSONArray("plan");
            JSONObject t = plan == null ? null : plan.optJSONObject(sun0);
            return t == null ? "Rest day today" : t.optString("name", "Workout") + " today";
        }
        String last = d.optString("last", "");
        return last.isEmpty() ? "Ready when you are" : "Last: " + last;
    }

    static RemoteViews views(Context c, int look, long now) {
        return views(c, look, now, new WStyle.Pics());
    }

    static RemoteViews views(Context c, int look, long now, WStyle.Pics k) {
        Face.Day t = new Face.Day(c, now);
        int mode = WStyle.mode(c);
        RemoteViews v = new RemoteViews(c.getPackageName(), WStyle.pick(mode, R.layout.wg_ring, R.layout.wg_ring_l, R.layout.wg_ring_d));
        v.setOnClickPendingIntent(R.id.r_root, PendingIntent.getActivity(c, 61, new Intent(c, Home.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        k.two(v, mode, R.id.r_pic, R.id.r_picd, "w", d -> Look.weekRing(c, d, 116, t.on, t.mon0, String.valueOf(t.n), t.goal > 0 ? "/" + t.goal : "", "this week", Look.reach(t.n, t.goal)));
        // after today's workout: what is next, not "today" again
        String next = t.nextWords(), foot = t.w.optJSONObject("w") == null && (t.done || t.on[t.mon0]) ? next.isEmpty() ? "Done today" : next : foot(t.w, t.sun0);
        v.setTextViewText(R.id.r_foot, foot);
        v.setViewVisibility(R.id.r_foot, look == SMALL ? View.GONE : View.VISIBLE);
        v.setContentDescription(R.id.r_ring, WeekWidget.weekSaid(t) + ". " + foot);
        return Tint.dress(c, v, mode, R.id.r_root);
    }
}
