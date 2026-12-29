package app.gymday;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.text.TextPaint;
import android.view.View;
import android.widget.RemoteViews;

/**
 * 1.66: the Week widget (4 x 2): how many of the week's workouts are done, what is next, the weeks in a row, and each day as a bar as tall
 * as its minutes, with an outline on the day planned next. Reads the same JSON as the GymDay widget (see WeekWidget and Face).
 */
public class BarsWidget extends AppWidgetProvider {
    static final int LOW = 0, FULL = 1;

    static int fullFrom(Context c) {
        return Math.round(142 * WStyle.fontScale(c));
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
            for (int id : m.getAppWidgetIds(new ComponentName(c, BarsWidget.class))) draw(c, m, id);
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
        RemoteViews v = new RemoteViews(c.getPackageName(), WStyle.pick(mode, R.layout.wg_bars, R.layout.wg_bars_l, R.layout.wg_bars_d));
        v.setOnClickPendingIntent(R.id.b_root, PendingIntent.getActivity(c, 68, new Intent(c, Home.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        float w = wide < 300 ? 118 : wide < 340 ? 144 : 172, room = wide - 38 - w;
        float size = low ? 32 : 40;
        String n = String.valueOf(t.n), of = t.goal > 0 ? " of " + t.goal : t.n == 1 ? " workout" : " workouts";
        k.two(v, mode, R.id.b_n, R.id.b_nd, "n" + size, d -> {
            TextPaint a = Look.pen(c, size, false, d ? Look.INK_D : Look.INK_L, -0.03f), b = Look.pen(c, size * .5f, false, d ? Look.SUB_D : Look.SUB_L, 0);
            float nw = a.measureText(n);
            return Look.picture(c, nw + b.measureText(of) + 2, size * .80f, cv -> {
                cv.drawText(n, 0, size * .755f, a);
                cv.drawText(of, nw + 1, size * .755f, b);
            });
        });
        String next = t.w.optJSONObject("w") != null ? "Training now" : t.due() != null ? t.due()[0] + (t.up().equals(t.due()[0]) ? " next" : " today") : t.nextWords();
        v.setTextViewText(R.id.b_next, Look.fit(c, 13, false, room, next, next.replaceAll(" on (...)[a-z]*$", ", $1"), next));
        v.setViewVisibility(R.id.b_next, next.isEmpty() ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.b_strt, Look.fit(c, 13, true, room - 24, (t.streak == 1 ? "1 week" : t.streak + " weeks") + " in a row", t.streak == 1 ? "1 week" : t.streak + " weeks", String.valueOf(t.streak)));
        v.setViewVisibility(R.id.b_str, low || t.streak < 1 ? View.GONE : View.VISIBLE);
        v.setViewVisibility(R.id.b_k, low ? View.GONE : View.VISIBLE);
        float h = low ? 84 : 116, bar = wide < 300 ? 11 : wide < 340 ? 13 : 15;
        k.two(v, mode, R.id.b_bars, R.id.b_barsd, "b" + w + h, d -> Look.picture(c, w, h + 16, cv -> Look.bars(cv, d, 2, 8, w - 4, h, bar, t.mins, t.on, t.nextDay(), t.mon0)));
        v.setContentDescription(R.id.b_root, WeekWidget.weekSaid(t) + (t.streak > 0 ? ". " + t.streak + " weeks in a row" : ""));
        return Tint.dress(c, v, mode, R.id.b_root);
    }
}
