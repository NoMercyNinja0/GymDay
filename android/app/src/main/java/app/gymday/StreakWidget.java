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

/**
 * 1.66: the Streak widget (2 x 2): the weeks in a row the weekly goal was reached, as a ring of twelve arcs around the number. The
 * page counts them ("tData", "x", "str": this week counts from the moment its goal is reached).
 */
public class StreakWidget extends AppWidgetProvider {
    static final int SMALL = 0, FULL = 1;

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
            for (int id : m.getAppWidgetIds(new ComponentName(c, StreakWidget.class))) draw(c, m, id);
        } catch (Throwable ignored) {
        }
    }

    static RemoteViews views(Context c, int look, long now) {
        return views(c, look, now, new WStyle.Pics());
    }

    static RemoteViews views(Context c, int look, long now, WStyle.Pics k) {
        Face.Day t = new Face.Day(c, now);
        int mode = WStyle.mode(c), left = t.goal - t.n;
        RemoteViews v = new RemoteViews(c.getPackageName(), WStyle.pick(mode, R.layout.wg_streak, R.layout.wg_streak_l, R.layout.wg_streak_d));
        v.setOnClickPendingIntent(R.id.s_root, PendingIntent.getActivity(c, 67, new Intent(c, Home.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        k.two(v, mode, R.id.s_pic, R.id.s_picd, "s", d -> Look.streakRing(c, d, 116, t.streak));
        String foot = t.streak == 1 ? "week in a row" : t.streak > 1 || t.goal <= 0 ? "weeks in a row" : left > 0 && left < t.goal ? left + " more to start" : "weeks in a row";
        v.setTextViewText(R.id.s_foot, foot);
        v.setViewVisibility(R.id.s_foot, look == SMALL ? View.GONE : View.VISIBLE);
        v.setContentDescription(R.id.s_ring, t.streak + (t.streak == 1 ? " week" : " weeks") + " in a row at your goal" + (t.goal > 0 && left > 0 ? ". " + left + " more this week to keep it" : ""));
        return Tint.dress(c, v, mode, R.id.s_root);
    }
}
