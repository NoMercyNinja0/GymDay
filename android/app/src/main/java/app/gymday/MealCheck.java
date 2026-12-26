package app.gymday;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import org.json.JSONObject;

import java.util.Calendar;

/**
 * 1.51: the meal reminder. One notification at the chosen time (2 pm to start with) on a day with no food logged yet ("Log your
 * first meal"); a tap opens Add food. It reads the JSON the page keeps for the Today widget and the morning brief ("tData", see
 * Brief), which since 1.51 also has "mOn" / "mMin" (the switch and the time in minutes, default 840). Quiet when food logging is
 * off ("food") or something is logged today ("nf"). Set again after the phone restarts or the app is updated.
 */
public class MealCheck extends BroadcastReceiver {
    static final String ACTION = "app.gymday.MEALCHECK";
    static final String CH = "mealcheck";
    static final int ID = 43, REQ = 14;
    /** 1.55: the notification's tap has a request code of its own (14 is also the protein reminder's "open the Food tab"). */
    static final int REQ_OPEN = 15;

    @Override
    public void onReceive(Context c, Intent i) {
        try {
            if (i != null && ACTION.equals(i.getAction())) show(c);
        } catch (Exception ignored) {
        }
        try {
            schedule(c);
        } catch (Exception ignored) {
        }
    }

    /** {title, text} when the reminder is due now, else null. */
    static String[] lines(JSONObject d, long now) {
        if (!d.optBoolean("mOn", false) || !d.optBoolean("food", false)) return null;
        boolean fresh = Nudges.dayKey(now).equals(d.optString("day", ""));
        if (fresh && d.optInt("nf", 0) > 0) return null;
        return new String[]{Brief.word(d, "mr", "Log your first meal", now), "No meals logged yet today. Type what you ate or add a photo."};
    }

    static void show(Context c) {
        String[] l = lines(Brief.data(c), System.currentTimeMillis());
        if (l == null) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel ch = new NotificationChannel(CH, "Meal reminder", NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription("One notification on a day with no food logged by the time you chose");
        nm.createNotificationChannel(ch);
        Intent go = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP)
                .setAction(MainActivity.ACTION_GO).putExtra("to", "food");
        PendingIntent open = PendingIntent.getActivity(c, REQ_OPEN, go, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = new Notification.Builder(c, CH)
                .setSmallIcon(R.drawable.ic_stat_gym)
                .setColor(0xFF3D9BFF)
                .setContentTitle(l[0])
                .setContentText(l[1])
                .setStyle(new Notification.BigTextStyle().bigText(l[1]))
                .setAutoCancel(true)
                .setContentIntent(open);
        // 1.66: the usual meal of this time in one tap (see WLog), or Add food; and a photo of the meal
        long now = System.currentTimeMillis();
        Face.Day t = new Face.Day(c, now);
        String meal = Face.mealAt(t.min);
        org.json.JSONObject u = t.usual(meal);
        if (u != null) b.addAction(Notes.action(c, "Add " + u.optString("s", u.optString("n")), Nudges.adds(c, u, meal, 77, ID)));
        else b.addAction(Notes.action(c, "Add food", open));
        Intent pic = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP).setAction(MainActivity.ACTION_GO).putExtra("to", "mealphoto");
        b.addAction(Notes.action(c, "Meal photo", PendingIntent.getActivity(c, 78, pic, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)));
        nm.notify(ID, b.build());
    }

    /** The next time the reminder is due after now, or 0 when it is off. */
    static long due(JSONObject d, long now) {
        if (!d.optBoolean("mOn", false)) return 0;
        int mins = Math.max(0, Math.min(1439, d.optInt("mMin", 840)));
        Calendar t = Calendar.getInstance();
        t.setTimeInMillis(now);
        t.set(Calendar.HOUR_OF_DAY, mins / 60);
        t.set(Calendar.MINUTE, mins % 60);
        t.set(Calendar.SECOND, 0);
        t.set(Calendar.MILLISECOND, 0);
        if (t.getTimeInMillis() <= now + 30000) t.add(Calendar.DAY_OF_YEAR, 1);
        return t.getTimeInMillis();
    }

    static void schedule(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = PendingIntent.getBroadcast(c, REQ, new Intent(c, MealCheck.class).setAction(ACTION),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.cancel(pi);
        long when = due(Brief.data(c), System.currentTimeMillis());
        if (when > 0) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);
    }
}
