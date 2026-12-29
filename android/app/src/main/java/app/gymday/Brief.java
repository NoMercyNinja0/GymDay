package app.gymday;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/**
 * v1.25: the morning brief. One notification a day at the chosen time with today's workout, the calorie target and, when the
 * app already has last night's sleep, the readiness. The page writes what there is to say as JSON in preferences ("tData")
 * whenever something changes; the Today widget reads the same JSON:
 *   {"day":"2026-11-20","ready":78,"rword":"Good to train","kcal":1820,"kt":2960,"done":false,"next":"Push day","when":"Today",
 *    "plan":{"2026-11-20":{"w":"Push day","kt":2960},"2026-11-21":{"w":"","kt":2960}, … eight days},"bOn":true,"bMin":420}
 * Without a weekly plan no day is a gym day or a rest day: "w" is "" and "up" names the workout that comes next whenever it is done.
 * "day" is the day the page wrote it on: readiness, what was eaten and "done" are only true for that day. "plan" is what is
 * known ahead (the planned workout, "" on a rest day, and the calorie target), so the brief is right on a morning when the app
 * has not been opened yet. Readiness needs last night's sleep, which only the app can read, so before the app is opened the
 * brief says to tap for it. Set again after the phone restarts or the app is updated, because alarms do not survive that.
 */
public class Brief extends BroadcastReceiver {
    static final String ACTION = "app.gymday.BRIEF";
    static final String CH = "brief";
    static final int ID = 41, REQ = 12;
    static final long DAY = 24L * 60 * 60 * 1000;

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

    static JSONObject data(Context c) {
        try {
            return new JSONObject(c.getSharedPreferences("gymday", Context.MODE_PRIVATE).getString("tData", "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    static String n0(double v) {
        return String.format(Locale.US, "%,d", Math.round(v));
    }

    /**
     * 1.63: notifications in fresh words. The page sends "wd": lists of wordings for some fixed words (mt and mf for this brief,
     * et, en, er and ed for the evening wrap-up, mr for the meal reminder). One of each list is picked by the day of the year, so
     * a notification says the same all day and something new the next day; the first of each list is the wording up to 1.62.
     * Only words, never numbers: anything that is not a short line of text falls back to the fixed words.
     */
    static String word(JSONObject d, String key, String fixed, long now) {
        try {
            JSONObject wd = d == null ? null : d.optJSONObject("wd");
            JSONArray a = wd == null ? null : wd.optJSONArray(key);
            if (a == null || a.length() == 0) return fixed;
            Calendar c = Calendar.getInstance();
            c.setTimeInMillis(now);
            Object o = a.opt(c.get(Calendar.DAY_OF_YEAR) % a.length());
            if (!(o instanceof String)) return fixed;
            String w = ((String) o).trim();
            if (w.isEmpty() || w.length() > 90) return fixed;
            for (int i = 0; i < w.length(); i++) if (Character.isISOControl(w.charAt(i))) return fixed;
            return w;
        } catch (Exception e) {
            return fixed;
        }
    }

    private static JSONObject planOf(JSONObject d, String key) {
        JSONObject plan = d.optJSONObject("plan");
        return plan == null ? null : plan.optJSONObject(key);
    }

    /** Readiness for today as {"78", "Good to train"}, or null when the page has not worked it out today. */
    static String[] ready(JSONObject d, String today) {
        if (!today.equals(d.optString("day", "")) || !d.has("ready")) return null;
        return new String[]{String.valueOf(Math.round(d.optDouble("ready", 0))), d.optString("rword", "")};
    }

    /** "1,140 kcal left", "120 kcal over", "1,820 kcal eaten" or "" (no target and nothing eaten). */
    static String kcalLine(JSONObject d, String today) {
        boolean fresh = today.equals(d.optString("day", ""));
        JSONObject p = planOf(d, today);
        double kt = fresh ? d.optDouble("kt", 0) : (p == null ? 0 : p.optDouble("kt", 0)), eaten = fresh ? d.optDouble("kcal", 0) : 0;
        if (kt > 0) return eaten <= kt ? n0(kt - eaten) + " kcal left" : n0(eaten - kt) + " kcal over";
        return eaten > 0 ? n0(eaten) + " kcal eaten" : "";
    }

    /** "Next: Push day · today", "Done today ✓ · next: Legs tomorrow", "Rest day" or "" (nothing known). now = this moment. */
    static String nextLine(JSONObject d, long now) {
        String today = Nudges.dayKey(now);
        if (today.equals(d.optString("day", ""))) {
            String next = d.optString("next", ""), when = d.optString("when", "").toLowerCase(Locale.US);
            if (d.optBoolean("done", false)) return next.isEmpty() ? "Done today ✓" : "Done today ✓ · next: " + next + (when.isEmpty() ? "" : " " + when);
            if (!next.isEmpty()) return "Next: " + next + (when.isEmpty() ? "" : " · " + when);
            return planOf(d, today) == null ? "" : "Rest day";
        }
        if (d.optJSONObject("plan") == null) return "";
        Calendar t = Calendar.getInstance();
        t.setTimeInMillis(now);
        String up = "";
        for (int i = 0; i < 8; i++) {
            JSONObject p = planOf(d, Nudges.dayKey(t.getTimeInMillis()));
            String w = p == null ? "" : p.optString("w", "");
            if (!w.isEmpty()) return "Next: " + w + " · " + (i == 0 ? "today" : i == 1 ? "tomorrow" : new SimpleDateFormat("EEEE", Locale.US).format(new Date(t.getTimeInMillis())));
            if (i == 0 && p == null) return "";
            if (i == 0) up = p.optString("up", "");
            t.add(Calendar.DAY_OF_YEAR, 1);
        }
        return up.isEmpty() ? "Rest day" : "Next: " + up;
    }

    /**
     * 1.51: this week's workouts against the weekly goal: "2 of 4 workouts done this week · 2 to go", with " in 2 days" (or
     * " today") when every day left is needed, "… done this week ✓", or "3 workouts this week" with no goal; "" when the page
     * has not said. "wkEnd" is when the page's week ends (ms), "wkDone" the workouts done in it, "wkGoal" the goal; once the
     * week is over, nothing is done in the next one yet.
     */
    static String weekLine(JSONObject d, long now) {
        long end = d.optLong("wkEnd", 0);
        if (end <= 0) return "";
        int goal = d.optInt("wkGoal", 0);
        int done = now < end ? d.optInt("wkDone", 0) : 0;
        while (now >= end) end += 7 * DAY;
        if (goal <= 0) return done > 0 ? done + (done == 1 ? " workout" : " workouts") + " this week" : "";
        if (done >= goal) return done + " of " + goal + " workouts done this week ✓";
        int left = goal - done;
        int days = (int) Math.max(1, (end - now + DAY - 1) / DAY);
        return done + " of " + goal + " workouts done this week · " + left + " to go" + (left >= days ? (days == 1 ? " today" : " in " + days + " days") : "");
    }

    /** Minutes of sleep as "7 h 20 min", "8 h" or "45 min". */
    static String sleepText(int mins) {
        if (mins >= 60) return mins / 60 + " h" + (mins % 60 > 0 ? " " + mins % 60 + " min" : "");
        return mins + " min";
    }

    /**
     * 1.51: the morning brief of the page's "v": 2 data, {"Good morning", text}: readiness and last night's sleep ("sl", minutes)
     * once the app has them, then on a second line today's workout ("Today: Push day", or "Next: Legs" without a weekly plan)
     * and the week's count.
     */
    static String[] lines2(JSONObject d, long now) {
        String today = Nudges.dayKey(now);
        boolean fresh = today.equals(d.optString("day", ""));
        String[] r = ready(d, today);
        int sl = fresh ? d.optInt("sl", 0) : 0;
        String first;
        if (r != null) first = "Readiness " + r[0] + (sl > 0 ? " · Sleep " + sleepText(sl) : "");
        else if (sl > 0) first = "Sleep " + sleepText(sl);
        else first = word(d, "mf", "Tap for today's readiness and sleep", now);
        JSONObject p = planOf(d, today);
        String w = p == null ? "" : p.optString("w", ""), up = p == null ? "" : p.optString("up", "");
        String week = weekLine(d, now);
        String plan = !w.isEmpty() ? "Today: " + w : !up.isEmpty() ? "Next: " + up : "";
        if (!plan.isEmpty()) week = week.isEmpty() ? plan : plan + " · " + week;
        return new String[]{word(d, "mt", "Good morning", now), week.isEmpty() ? first : first + "\n" + week};
    }

    /**
     * 1.78 (97): yesterday in one sentence, first in the morning brief. "yl" holds it for the day the page wrote it on and the day before:
     * {"2026-12-28": ["Yesterday you did Leg day (14 sets, 52 min), and logged 3 meals (1,840 kcal, 96 g protein).", "Yesterday you did Leg day (14 sets, 52 min)."]}.
     * The second is its training only: taken when food was added from a widget that day and the page has not counted it yet. "" when it is switched off
     * ("yOn"), when nothing was logged, or when the card in GymDay has said it this morning ("ySeen").
     */
    static String yesterday(Context c, JSONObject d, long now) {
        try {
            if (!d.optBoolean("yOn", false) || Nudges.dayKey(now).equals(d.optString("ySeen", ""))) return "";
            Calendar t = Calendar.getInstance();
            t.setTimeInMillis(now);
            t.add(Calendar.DAY_OF_YEAR, -1);
            JSONObject l = d.optJSONObject("yl");
            JSONArray a = l == null ? null : l.optJSONArray(Nudges.dayKey(t.getTimeInMillis()));
            if (a == null) return "";
            double[] more = WLog.sums(c, t.getTimeInMillis());
            Object o = a.opt(more[0] == 0 && more[1] == 0 ? 0 : 1);
            if (!(o instanceof String)) return "";
            String s = ((String) o).trim();
            if (s.length() > 400) return "";
            for (int i = 0; i < s.length(); i++) if (Character.isISOControl(s.charAt(i))) return "";
            return s;
        } catch (Exception e) {
            return "";
        }
    }

    /** The brief for this morning: {title, text}. */
    static String[] lines(JSONObject d, long now) {
        if (d.optInt("v", 1) >= 2) return lines2(d, now);
        String today = Nudges.dayKey(now);
        JSONObject p = planOf(d, today);
        String w = p == null ? "" : p.optString("w", ""), up = p == null ? "" : p.optString("up", "");
        String title = p == null ? "Good morning" : !w.isEmpty() ? "Today: " + w : !up.isEmpty() ? "Next up: " + up : "Rest day today";
        String[] r = ready(d, today);
        double kt = p == null ? 0 : p.optDouble("kt", 0);
        String target = kt > 0 ? "Target " + n0(kt) + " kcal" : "";
        String text;
        if (r != null) text = "Readiness " + r[0] + (r[1].isEmpty() ? "" : " · " + r[1]) + (target.isEmpty() ? "" : " · " + target);
        else text = (target.isEmpty() ? "" : target + " · ") + (p == null ? "Tap for today's plan and readiness" : "Tap for today's readiness");
        return new String[]{title, text};
    }

    static void show(Context c) {
        JSONObject d = data(c);
        if (!d.optBoolean("bOn", false)) return;
        String[] l = lines(d, System.currentTimeMillis());
        String y = yesterday(c, d, System.currentTimeMillis());
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel ch = new NotificationChannel(CH, "Morning brief", NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription("One notification each morning: today's workout, calorie target and readiness");
        nm.createNotificationChannel(ch);
        PendingIntent open = PendingIntent.getActivity(c, REQ, new Intent(c, Home.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = new Notification.Builder(c, CH)
                .setSmallIcon(R.drawable.ic_stat_gym)
                .setColor(Tint.of(0xFF3D9BFF))
                .setContentTitle(l[0])
                .setContentText(y.isEmpty() ? l[1].replace("\n", " · ") : y)
                .setStyle(new Notification.BigTextStyle().bigText(y.isEmpty() ? l[1] : y + "\n" + l[1]))
                .setAutoCancel(true)
                .setContentIntent(open);
        if (d.has("x")) picture(c, b, l, y, System.currentTimeMillis());
        nm.notify(ID, b.build());
    }

    /**
     * 1.66: the new look: closed, a ring beside the words; opened, a sunrise with the readiness (or, before GymDay was opened today, the week's
     * workouts) on its dial, over what the day holds: "Push day, about 55 min. 2,960 kcal, 112 g protein." and the week's count.
     */
    static void picture(Context c, Notification.Builder b, String[] l, String y, long now) {
        try {
            Face.Day t = new Face.Day(c, now);
            String[] r = ready(t.d, t.today), due = t.due();
            int sl = t.fresh ? t.d.optInt("sl", 0) : 0;
            String title = l[0];
            if (r != null) {
                String adv = due == null && t.later() != null ? "A rest day." : Face.say(t.x.optString("adv", r[1])) + ".";
                title = l[0].replaceAll("[.!:]$", "") + ". " + adv;
            }
            JSONObject days = t.x.optJSONObject("days"), one = due == null || days == null ? null : days.optJSONObject(due[1]);
            int m = one == null ? 0 : one.optInt("m", 0);
            List<String> s = new ArrayList<>();
            if (!y.isEmpty()) s.add(y);
            if (due != null) s.add(due[0] + (m > 0 ? ", about " + m + " min" : " today"));
            else if (!t.nextWords().isEmpty()) s.add(t.nextWords());
            // 1.78: with yesterday's sentence there is room for what is on today, and no more: the week and the readiness are in the picture
            boolean full = y.isEmpty();
            if (full && t.food && t.kt > 0) s.add(n0(t.kt) + " kcal" + (t.pt > 0 ? " and " + Math.round(t.pt) + " g protein" : "") + " today");
            // the week's count, or, while the dial shows that, what a tap brings
            String week = weekLine(t.d, now);
            if (full && r == null && sl == 0) s.add(word(t.d, "mf", "Tap for today's readiness and sleep", now));
            else if (full && r != null && !week.isEmpty()) s.add(week);
            float v = r != null ? Integer.parseInt(r[0]) / 100f : t.goal > 0 ? Math.min(1, t.n / (float) t.goal) : 0;
            String num = r != null ? r[0] : String.valueOf(t.n), unit = r != null ? "" : t.goal > 0 ? "/" + t.goal : "",
                    cap = r != null ? sl > 0 ? "ready · " + Face.hm(sl) + " asleep" : "ready" : sl > 0 ? "this week · " + Face.hm(sl) + " asleep" : "workouts this week";
            if (r != null) b.setLargeIcon(Notes.ring(c, v, Look.ready(Integer.parseInt(r[0])), r[0]));
            Notes.open(b, c, title, String.join("\n", s), Notes.sunrise(c, num, unit, cap, v), full ? 3 : 5);
        } catch (Throwable ignored) {          // the plain words stand
        }
    }

    /** The next time of day the brief is due after now, or 0 when it is off. */
    static long due(JSONObject d, long now) {
        if (!d.optBoolean("bOn", false)) return 0;
        int mins = Math.max(0, Math.min(1439, d.optInt("bMin", d.optInt("v", 1) >= 2 ? 450 : 420)));   // 1.51: 7:30 am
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
        PendingIntent pi = PendingIntent.getBroadcast(c, REQ, new Intent(c, Brief.class).setAction(ACTION),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.cancel(pi);
        long when = due(data(c), System.currentTimeMillis());
        if (when > 0) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);
    }
}
