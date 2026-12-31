package app.gymday;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * A button on the workout card (lock screen, capsule) or on the widget was pressed: Tick set, Next exercise,
 * Pause, Resume or Finish. The workout lives in the app's page, so the press is handed to it without opening the app.
 * If the page is not in memory any more, nothing can be changed from here; the card and the widget then say
 * "tap to open" instead of showing buttons that do nothing.
 */
public class ActionReceiver extends BroadcastReceiver {
    static boolean known(String what) {
        return "tick".equals(what) || "next".equals(what) || "pause".equals(what) || "resume".equals(what) || "finish".equals(what);
    }

    @Override
    public void onReceive(Context c, Intent i) {
        try {
            String a = i == null ? null : i.getAction();
            if (a == null) return;
            if (WLog.ACT_ADD.equals(a) || WLog.ACT_UNDO.equals(a)) {          // 1.66: + on a widget or a notification: a food, a meal or a supplement in one tap
                logged(c, i, WLog.ACT_ADD.equals(a));
                return;
            }
            if (!a.startsWith(WorkoutNotifier.ACT)) return;
            String what = a.substring(WorkoutNotifier.ACT.length());
            if (!known(what)) return;
            MainActivity m = MainActivity.live();
            if (m != null && m.act(what)) return;
            WorkoutNotifier.openOnly(c);
        } catch (Throwable ignored) {
        }
    }

    /** Keeps the tap (or takes the last one back), shows it on the widgets at once, and hands it to the page if that is running. */
    static void logged(Context c, Intent i, boolean add) throws Exception {
        long now = System.currentTimeMillis();
        if (add) WLog.add(c, new org.json.JSONObject(i.getStringExtra("sug")), i.getStringExtra("meal"), now);
        else WLog.undo(c, now);
        int note = i.getIntExtra("note", 0);
        if (note > 0) c.getSystemService(android.app.NotificationManager.class).cancel(note);          // the button was on a notification: it is done with
        // 1.80: it only went away, and nobody could tell whether it had worked: now it says what was logged, with Undo, for ten seconds
        if (note > 0 && add) Tell.logged(c, new org.json.JSONObject(i.getStringExtra("sug")));
        WStyle.refreshAll(c);
        MainActivity m = MainActivity.live();
        if (m != null) m.logs();
    }
}
