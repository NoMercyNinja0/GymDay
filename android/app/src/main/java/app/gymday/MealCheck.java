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
 * 1.73: with the page's "r3" this one comes every afternoon and says the one next thing
 * (noon): add the day's food or the lunch, the workout that is still to come, the protein to go, or how the day stands. "fo": food first;
 * false for someone who trains but hasn't logged a food for two weeks: then it is about the gym.
 * 1.73.1: with the page's "rq" it only comes when something is missing (missing()), the evening one too; without it ("Every day" in the settings) as in 1.73.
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

    /** 1.73: food is what the reminders are about: it is logged at all, and not by someone who only trains ("fo"). */
    static boolean foodFirst(JSONObject d) {
        return d.optBoolean("food", false) && d.optBoolean("fo", true);
    }

    /** 1.73.1: how many days ago a day ("2026-12-24") was: 0 today, 1 yesterday; -1: there is none (or it is no day). */
    static int gap(String key, long now) {
        if (key == null || !key.matches("\\d{4}-\\d{2}-\\d{2}")) return -1;
        Calendar a = Calendar.getInstance(), b = Calendar.getInstance();
        a.clear();
        a.set(Integer.parseInt(key.substring(0, 4)), Integer.parseInt(key.substring(5, 7)) - 1, Integer.parseInt(key.substring(8, 10)), 12, 0, 0);
        b.setTimeInMillis(now);
        b.set(Calendar.HOUR_OF_DAY, 12);
        return (int) Math.max(0, Math.round((b.getTimeInMillis() - a.getTimeInMillis()) / (double) Brief.DAY));
    }

    /** "on Thursday" (up to six days ago) or "9 days ago". */
    private static String ago(int gap, long now) {
        if (gap > 6) return gap + " days ago";
        String[] names = {"Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"};
        Calendar t = Calendar.getInstance();
        t.setTimeInMillis(now);
        t.add(Calendar.DAY_OF_YEAR, -gap);
        return "on " + names[t.get(Calendar.DAY_OF_WEEK) - 1];
    }

    /**
     * 1.73.1: what is missing, for the afternoon's or the evening's reminder: {title, text, what a tap opens, the day Start begins}, or null: nothing is, so
     * nobody is bothered. Food: in the evening when nothing is logged that day; in the afternoon when the day before had nothing either. Someone who only
     * trains: in the evening on a planned day without its workout (with no weekly plan: when the day before had none either), in the afternoon after three
     * days without one; never on a rest day, and not once the week's goal is reached. "lf" and "lw" are the last days with a food and with a workout.
     */
    static String[] missing(Face.Day t, boolean evening) {
        JSONObject d = t.d, days = t.x.optJSONObject("days");
        String[] due = t.due();
        boolean planned = due != null && !t.up().equals(due[0]);
        JSONObject one = due == null || days == null ? null : days.optJSONObject(due[1]);
        int m = one == null ? 0 : one.optInt("m", 0);
        String about = m > 0 ? "About " + m + " min. " : "";
        if (foodFirst(d)) {
            int gap = gap(d.optString("lf", ""), t.now);
            if (gap == 0 || t.kcal > 0 || (t.fresh && d.optInt("nf", 0) > 0)) return null;
            if (evening) {
                String wn = t.fresh ? d.optString("wn", "") : "", next = Wrap.tomorrow(d, t.now);
                int min = t.fresh ? d.optInt("wmin", 0) : 0;
                String more = !wn.isEmpty() ? "\n" + wn + (min > 0 ? " · " + min + " min" : "") + " ✓" : next.isEmpty() ? "" : "\n" + next;
                return new String[]{Brief.word(d, "nt", "Nothing logged today", t.now), Brief.word(d, "nx", "Add what you ate before you sleep. A photo of dinner is a good start.", t.now) + more, "food", ""};
            }
            if (gap == 1 || WLog.sums(t.c, t.now - Brief.DAY)[0] > 0) return null;
            String title = gap < 0 ? Brief.word(d, "mr", "Log your first meal", t.now) : gap > 6 ? "Nothing logged for " + gap + " days" : "Nothing logged since " + ago(gap, t.now).substring(3);
            return new String[]{title, "Type what you ate, say it or take a photo. It takes a minute." + (planned ? "\n" + due[0] + " is still to come today" + (m > 0 ? ", about " + m + " min." : ".") : ""), "food", ""};
        }
        int gap = gap(d.optString("lw", ""), t.now);
        if (gap == 0 || t.done || t.on[t.mon0] || (t.goal > 0 && t.n >= t.goal) || (!planned && t.later() != null)) return null;
        if (gap > 0 && gap < (!evening ? 3 : planned ? 1 : 2)) return null;
        String last = gap < 0 ? "" : " Your last workout was " + ago(gap, t.now) + ".";
        if (evening) {
            String week = Brief.weekLine(d, t.now);
            return new String[]{"Did you train today?", (planned ? due[0] + " was planned for today. " : "") + "Adding a workout takes a minute." + (week.isEmpty() ? "" : "\n" + week), "", ""};
        }
        if (planned) return new String[]{due[0] + " is still to do today", about + "Tap Start when you’re there." + last, "", due[1]};
        if (due != null) return new String[]{"Next: " + due[0], about + "Tap Start when you’re there." + last, "", due[1]};
        return new String[]{"Ready for a workout?", "Pick one and press Start. GymDay remembers your weights." + last, "", ""};
    }

    /** 1.73.1: the buttons of a reminder about food: the usual meal of this time in one tap (see WLog), or Add food; and a photo of the meal. */
    static void mealButtons(Context c, Notification.Builder b, Face.Day t, PendingIntent open, int req, int id) {
        String meal = Face.mealAt(t.min);
        JSONObject u = t.usual(meal);
        if (u != null) b.addAction(Notes.action(c, "Add " + u.optString("s", u.optString("n")), Nudges.adds(c, u, meal, req, id)));
        else b.addAction(Notes.action(c, "Add food", open));
        Intent pic = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP).setAction(MainActivity.ACTION_GO).putExtra("to", "mealphoto");
        b.addAction(Notes.action(c, "Meal photo", PendingIntent.getActivity(c, 78, pic, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)));
    }

    /** 1.73: what the afternoon says now: {title, text, what a tap opens: "food" (Add food), "foodtab" or "" (Today), the day Start begins or ""}. */
    static String[] noon(Face.Day t) {
        JSONObject d = t.d, days = t.x.optJSONObject("days");
        String[] due = t.due();
        boolean any = t.kcal > 0 || (t.fresh && d.optInt("nf", 0) > 0), today = due != null && !t.up().equals(due[0]);          // today: on the plan for today, not just the one that comes next
        JSONObject one = due == null || days == null ? null : days.optJSONObject(due[1]);
        int m = one == null ? 0 : one.optInt("m", 0);
        double left = t.pt - t.p;
        String gym = today ? "\n" + due[0] + " is still to come today" + (m > 0 ? ", about " + m + " min." : ".") : "",
                sofar = Brief.n0(t.kcal) + " kcal" + (t.p > 0 ? " and " + Brief.n0(t.p) + (t.pt > 0 ? " of " + Brief.n0(t.pt) : "") + " g protein" : "") + " so far.";
        if (foodFirst(d)) {
            if (!any) return new String[]{Brief.word(d, "mr", "Log your first meal", t.now), "Type what you ate or add a photo. It takes a few seconds." + gym, "food", ""};
            if (t.min >= 720 && t.min < 1080 && !t.got("l")) return new String[]{Brief.word(d, "ml", "Time to add your lunch", t.now), sofar + gym, "food", ""};
            if (today) return new String[]{due[0] + " is still to do", (m > 0 ? "About " + m + " min. " : "") + "Food today: " + sofar, "", due[1]};
            if (t.pt > 0 && left >= 10) return new String[]{Math.round(left) + " g protein to go", sofar + " Tap to see what fits.", "foodtab", ""};
            return new String[]{Brief.word(d, "ms", "Your day so far", t.now), sofar + " Tap to see what’s left.", "foodtab", ""};
        }
        if (today) return new String[]{due[0] + " is still to do today", (m > 0 ? "About " + m + " min. " : "") + "Tap Start when you’re there.", "", due[1]};
        if (due != null) {
            int go = t.goal - t.n;
            return new String[]{"Next: " + due[0], (m > 0 ? "About " + m + " min. " : "") + (go > 0 ? go + (go == 1 ? " workout" : " workouts") + " to go this week." : "Whenever you’re ready."), "", due[1]};
        }
        String next = t.nextWords();
        if (t.done || t.on[t.mon0]) return new String[]{"Workout done today", (next.isEmpty() ? "" : next + ". ") + "Tap to see what you lifted.", "", ""};
        if (t.later() != null) return new String[]{"Rest day today", next + ". Tap to see how rested your muscles are.", "", ""};
        return new String[]{"Ready for a workout?", "Pick one and press Start. GymDay remembers your weights.", "", ""};
    }

    static void show(Context c) {
        show(c, false);
    }

    /** now: "Show me one now" in the settings (1.73): also when the switch is off. */
    static void show(Context c, boolean now0) {
        JSONObject d = Brief.data(c);
        boolean r3 = d.optInt("r3", 0) > 0;
        if (r3 && !now0 && !d.optBoolean("mOn", false)) return;
        // 1.73.1: only when something is missing; "Every day" (and "Show me one now") says how the day stands when nothing is
        String[] l = r3 ? missing(new Face.Day(c, System.currentTimeMillis()), false) : lines(d, System.currentTimeMillis());
        if (r3 && l == null && (now0 || d.optInt("rq", 0) == 0)) l = noon(new Face.Day(c, System.currentTimeMillis()));
        if (l == null) return;
        String to = r3 ? l[2] : "food", day = r3 ? l[3] : "";
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel ch = new NotificationChannel(CH, r3 ? "Afternoon" : "Meal reminder", NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription(r3 ? "In the afternoon, when nothing was logged: what to add or do next" : "One notification on a day with no food logged by the time you chose");
        nm.createNotificationChannel(ch);
        Intent go = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (!to.isEmpty()) go.setAction(MainActivity.ACTION_GO).putExtra("to", to);
        PendingIntent open = PendingIntent.getActivity(c, REQ_OPEN, go, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = new Notification.Builder(c, CH)
                .setSmallIcon(R.drawable.ic_stat_gym)
                .setColor(0xFF3D9BFF)
                .setContentTitle(l[0])
                .setContentText(l[1].replace("\n", " "))
                .setStyle(new Notification.BigTextStyle().bigText(l[1]))
                .setAutoCancel(true)
                .setContentIntent(open);
        // 1.66: the usual meal of this time in one tap (see WLog), or Add food; and a photo of the meal
        long now = System.currentTimeMillis();
        Face.Day t = new Face.Day(c, now);
        if (r3 && t.kt > 0 && t.kcal > 0 && foodFirst(d)) b.setLargeIcon(Notes.ring(c, (float) Math.min(1, t.kcal / t.kt), Look.kcal(t.kcal, t.kt), Brief.n0(t.kcal)));
        if (!day.isEmpty()) {          // 1.73: the workout: Start begins it
            Intent start = new Intent(c, MainActivity.class).setAction(MainActivity.ACTION_START).putExtra("day", day).putExtra("tok", MainActivity.widgetToken(c))
                    .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            b.addAction(Notes.action(c, "Start", PendingIntent.getActivity(c, 84, start, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)));
        }
        if (r3 && !"food".equals(to)) {
            nm.notify(ID, b.build());
            return;
        }
        mealButtons(c, b, t, open, 77, ID);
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
