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
 * 1.61: the Quick log widget (4 x 1): four buttons, Start (today's day, as the app icon's shortcut does; the workout itself while one is
 * running, then the button says Open), Food (Add food), Photo (a meal photo) and Weight (Log body weight). 1.66: round buttons in the new
 * look, each with its word under it; low, the buttons alone (their words are still said by TalkBack).
 */
public class QuickWidget extends AppWidgetProvider {
    /** The look with the words from this height (dp; more when the phone's text is bigger). */
    static int tallFrom(Context c) {
        return Math.round(56 + 22 * WStyle.fontScale(c));
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) draw(c, m, id);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) {
        draw(c, m, id);
    }

    private static void draw(Context c, AppWidgetManager m, int id) {
        try {
            WStyle.putSized(c, m, id, look -> views(c, look == 0), new int[][]{{100, 40}, {100, tallFrom(c)}});
        } catch (Throwable ignored) {
        }
    }

    static void refresh(Context c) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            for (int id : m.getAppWidgetIds(new ComponentName(c, QuickWidget.class))) draw(c, m, id);
        } catch (Throwable ignored) {
        }
    }

    private static PendingIntent go(Context c, String to, int req) {
        Intent i = new Intent(c, Home.class).setAction(MainActivity.ACTION_GO).putExtra("to", to);
        return PendingIntent.getActivity(c, req, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static RemoteViews views(Context c, boolean low) {
        boolean training = WeekWidget.data(c).optJSONObject("w") != null;
        int mode = WStyle.mode(c);
        RemoteViews v = new RemoteViews(c.getPackageName(), WStyle.pick(mode, R.layout.wg_quick, R.layout.wg_quick_l, R.layout.wg_quick_d));
        Intent start = new Intent(c, Home.class).setAction(MainActivity.ACTION_START).putExtra("day", "today").putExtra("tok", MainActivity.widgetToken(c));
        PendingIntent[] to = {PendingIntent.getActivity(c, 63, start, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE), go(c, "food", 64), go(c, "mealphoto", 65), go(c, "weight", 66)};
        int[] ids = {R.id.q_start, R.id.q_food, R.id.q_photo, R.id.q_weight}, words = {R.id.q_startt, R.id.q_foodt, R.id.q_photot, R.id.q_weightt};
        String[] say = {training ? "Open the workout in progress" : "Start today's workout", "Add food", "Meal photo", "Log body weight"};
        for (int i = 0; i < 4; i++) {
            v.setOnClickPendingIntent(ids[i], to[i]);
            v.setContentDescription(ids[i], say[i]);
            v.setViewVisibility(words[i], low ? View.GONE : View.VISIBLE);
        }
        v.setTextViewText(R.id.q_startt, training ? "Open" : "Start");
        return Tint.dress(c, v, mode, R.id.q_root);
    }
}
