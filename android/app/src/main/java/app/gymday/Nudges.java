package app.gymday;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/**
 * v1.20: supplement reminders and the evening protein nudge.
 *
 * Supplements: the page works out when each one is due over the next two weeks and writes the list ("sRem"):
 *   [{"t": <ms>, "id": "<plan id>", "title": "Creatine", "text": "1 scoop · every day"}, ...]
 * One alarm waits for the earliest one still to come; when it rings, every reminder due within the minute shows, and the alarm
 * moves on to the next. The page writes the list again whenever it opens or a plan changes (a dose already ticked is left out).
 *
 * Protein: the page writes {"on": true, "mins": 1140, "day": "2026-11-17", "got": 62, "goal": 95} ("pNudge") whenever the food
 * changes. At "mins" each day the alarm looks: when food was logged today and protein is 10 g or more short, it says how much.
 *
 * Both are set again after the phone restarts or the app is updated, because alarms do not survive that.
 */
public class Nudges extends BroadcastReceiver {
    static final String ACT_SUPP = "app.gymday.SUPP", ACT_PROT = "app.gymday.PROTEIN", ACT_LATER = "app.gymday.LATER";
    static final String CH = "nudges";
    static final int ID_PROT = 21, ID_SUPP0 = 30;

    @Override
    public void onReceive(Context c, Intent i) {
        String a = i == null ? null : i.getAction();
        try {
            if (ACT_SUPP.equals(a)) suppsDue(c);
            else if (ACT_LATER.equals(a)) later(c, new JSONObject(i.getStringExtra("one")), i.getIntExtra("note", 0));
            else if (ACT_PROT.equals(a)) proteinCheck(c);
        } catch (Exception ignored) {
        }
        try {
            scheduleSupps(c);
        } catch (Exception ignored) {
        }
        try {
            scheduleProtein(c);
        } catch (Exception ignored) {
        }
    }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("gymday", Context.MODE_PRIVATE);
    }

    static String dayKey(long t) {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(t));
    }

    private static void channel(Context c) {
        NotificationChannel ch = new NotificationChannel(CH, "Food and supplement reminders", NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription("Your supplement reminders and the evening protein reminder");
        c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
    }

    /** Opens the app on a screen: "supps" (the supplements page) or "foodtab" (the Food tab). */
    private static PendingIntent go(Context c, String to, int req) {
        Intent i = new Intent(c, Home.class).setAction(MainActivity.ACTION_GO).putExtra("to", to)
                .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, req, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** + on a notification: logs it without opening GymDay, and the notification goes. */
    static PendingIntent adds(Context c, JSONObject sug, String meal, int req, int note) {
        Intent i = new Intent(c, ActionReceiver.class).setAction(WLog.ACT_ADD).putExtra("sug", sug.toString()).putExtra("meal", meal).putExtra("note", note);
        return PendingIntent.getBroadcast(c, req, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void notify(Context c, int id, String title, String text, PendingIntent tap, android.graphics.drawable.Icon pic, Notification.Action... buttons) {
        channel(c);
        Notification.Builder n = new Notification.Builder(c, CH)
                .setSmallIcon(R.drawable.ic_stat_gym)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setColor(Tint.of(0xFF3D9BFF))
                .setAutoCancel(true)
                .setContentIntent(tap);
        if (pic != null) n.setLargeIcon(pic);          // 1.66
        for (Notification.Action a : buttons) if (a != null) n.addAction(a);
        c.getSystemService(NotificationManager.class).notify(id, n.build());
    }

    // ---------------- supplements ----------------

    static void setSupps(Context c, String json) {
        try {
            new JSONArray(json);
            prefs(c).edit().putString("sRem", json).apply();
        } catch (Exception e) {
            prefs(c).edit().remove("sRem").apply();
        }
        scheduleSupps(c);
    }

    private static PendingIntent suppAlarm(Context c) {
        return PendingIntent.getBroadcast(c, 11, new Intent(c, Nudges.class).setAction(ACT_SUPP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void scheduleSupps(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = suppAlarm(c);
        am.cancel(pi);
        SharedPreferences p = prefs(c);
        long now = System.currentTimeMillis(), after = Math.max(now, p.getLong("sDone", 0)), next = Long.MAX_VALUE;
        try {
            JSONArray a = list(p);
            for (int i = 0; i < a.length(); i++) {
                long t = (long) a.getJSONObject(i).optDouble("t", 0);
                if (t > after && t < next) next = t;
            }
        } catch (Exception ignored) {
        }
        if (next != Long.MAX_VALUE) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pi);
    }

    /** Every reminder due by now (and not more than half an hour late) that has not shown yet. */
    private static void suppsDue(Context c) throws Exception {
        SharedPreferences p = prefs(c);
        long now = System.currentTimeMillis(), done = p.getLong("sDone", 0);
        JSONArray a = list(p);
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.getJSONObject(i);
            long t = (long) o.optDouble("t", 0);
            if (t <= done || t > now + 60000 || t < now - 30 * 60000) continue;
            String id = o.optString("id", String.valueOf(i));
            // 1.47: the meal reminders come the same way with "go": "foodtab" (a tap opens the Food tab, not the supplements)
            boolean meal = "foodtab".equals(o.optString("go", ""));
            int note = ID_SUPP0 + Math.abs(id.hashCode() % 30);
            if (meal) {          // 1.66: the usual meal of this time in one tap
                Face.Day d = new Face.Day(c, now);
                String m = Face.mealAt(d.min);
                JSONObject u = d.usual(m);
                notify(c, note, o.optString("title", "Meal"), o.optString("text", ""), go(c, "foodtab", 14), null,
                        u == null ? null : Notes.action(c, "Add " + u.optString("s", u.optString("n")), adds(c, u, m, 79, note)));
                continue;
            }
            // 1.66: "Taken" ticks it off without opening GymDay; "In an hour" says it again then
            JSONObject sug = new JSONObject().put("k", "supp").put("n", o.optString("title", "Supplement")).put("ids", new JSONArray().put(id));
            PendingIntent hour = PendingIntent.getBroadcast(c, 200 + note, new Intent(c, Nudges.class).setAction(ACT_LATER).putExtra("one", o.toString()).putExtra("note", note),
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            notify(c, note, o.optString("title", "Supplement"), o.optString("text", "Time to take it. Tap to tick it off."), go(c, "supps", 12), Notes.badge(c, "pill"),
                    Notes.action(c, "Taken", adds(c, sug, "", 300 + note, note)), Notes.action(c, "In an hour", hour));
        }
        p.edit().putLong("sDone", now + 60000).apply();
    }

    /** "In an hour": the notification goes and the same reminder joins the list an hour from now (until the page writes the list again,
     *  it stays there: the page keeps it too, see setSupps). */
    private static void later(Context c, JSONObject one, int note) throws Exception {
        long at = System.currentTimeMillis() + 3600000;
        if (note > 0) c.getSystemService(NotificationManager.class).cancel(note);
        prefs(c).edit().putString("sLater", new JSONArray(keepLater(c)).put(new JSONObject(one.toString()).put("t", at)).toString()).commit();
        if (note > 0) Tell.did(c, "I’ll remind you again at " + android.text.format.DateFormat.getTimeFormat(c).format(new java.util.Date(at)), one.optString("title", ""), null);          // 1.80
    }

    /** What was put off and is still to come (half an hour of grace), as a list. */
    private static String keepLater(Context c) {
        JSONArray out = new JSONArray();
        try {
            JSONArray l = new JSONArray(prefs(c).getString("sLater", "[]"));
            for (int i = 0; i < l.length(); i++) if (l.getJSONObject(i).optDouble("t", 0) > System.currentTimeMillis() - 30 * 60000) out.put(l.getJSONObject(i));
        } catch (Exception ignored) {
        }
        return out.toString();
    }

    /** The page's reminders and the ones put off, together. */
    private static JSONArray list(SharedPreferences p) throws Exception {
        JSONArray a = new JSONArray(p.getString("sRem", "[]")), l;
        try {
            l = new JSONArray(p.getString("sLater", "[]"));
        } catch (Exception e) {
            return a;
        }
        for (int i = 0; i < l.length(); i++) a.put(l.getJSONObject(i));
        return a;
    }

    // ---------------- protein in the evening ----------------

    static void setProtein(Context c, String json) {
        try {
            new JSONObject(json);
            prefs(c).edit().putString("pNudge", json).apply();
        } catch (Exception e) {
            prefs(c).edit().remove("pNudge").apply();
        }
        scheduleProtein(c);
    }

    private static PendingIntent protAlarm(Context c) {
        return PendingIntent.getBroadcast(c, 13, new Intent(c, Nudges.class).setAction(ACT_PROT), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void scheduleProtein(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = protAlarm(c);
        am.cancel(pi);
        JSONObject o;
        try {
            o = new JSONObject(prefs(c).getString("pNudge", "{}"));
        } catch (Exception e) {
            return;
        }
        if (!o.optBoolean("on", false)) return;
        int mins = Math.max(0, Math.min(1439, o.optInt("mins", 19 * 60)));
        Calendar t = Calendar.getInstance();
        t.set(Calendar.HOUR_OF_DAY, mins / 60);
        t.set(Calendar.MINUTE, mins % 60);
        t.set(Calendar.SECOND, 0);
        t.set(Calendar.MILLISECOND, 0);
        if (t.getTimeInMillis() <= System.currentTimeMillis() + 30000) t.add(Calendar.DAY_OF_YEAR, 1);
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t.getTimeInMillis(), pi);
    }

    private static void proteinCheck(Context c) throws Exception {
        JSONObject o = new JSONObject(prefs(c).getString("pNudge", "{}"));
        if (!o.optBoolean("on", false)) return;
        if (!dayKey(System.currentTimeMillis()).equals(o.optString("day", ""))) return;      // nothing logged today: nothing to say
        int got = (int) Math.round(o.optDouble("got", 0) + WLog.sums(c, System.currentTimeMillis())[1]), goal = (int) Math.round(o.optDouble("goal", 0)), left = goal - got;
        if (goal <= 0 || left < 10) return;
        // 1.66: a food of the person's own that covers it, added in one tap; and the ring beside the words
        Face.Day t = new Face.Day(c, System.currentTimeMillis());
        JSONObject food = t.protein(left);
        android.graphics.drawable.Icon ring = Notes.ring(c, got / (float) goal, Look.GO, String.valueOf(got));
        if (food == null) {
            notify(c, ID_PROT, "Protein: " + got + " of " + goal + " g today",
                    left + " g to go. Dal, paneer, curd, eggs, chicken, fish or a glass of milk with dinner gets you there.", go(c, "foodtab", 14), ring, Notes.action(c, "Add food", go(c, "food", 17)));
            return;
        }
        double p = food.optDouble("p", 0);
        String how = p >= left - 1 ? " covers it." : p >= left * .6 ? " covers most of it." : " brings " + Math.round(p) + " g of it.";
        notify(c, ID_PROT, left + " g protein to go", food.optString("n") + how + " " + got + " of " + goal + " g so far.", go(c, "foodtab", 14), ring,
                Notes.action(c, "Add " + food.optString("s", food.optString("n")), adds(c, food, t.got("d") ? "es" : "d", 80, ID_PROT)), Notes.action(c, "Something else", go(c, "food", 17)));
    }
}
