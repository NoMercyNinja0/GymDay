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

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;

/**
 * v1.27: the evening wrap-up. One notification a day at the chosen time (9 pm to start with) with what today held: the
 * workout, the calories and protein against their targets, and what is on tomorrow. On a day with nothing logged it reminds
 * the person to add the day's food, and stays quiet when food logging is off and there was no workout.
 * It reads the JSON the page keeps up to date for the Today widget and the morning brief ("tData", see Brief), which since
 * v1.27 also has: "wOn" / "wMin" (the switch and the time in minutes, default 1260), "food" (calorie logging is on), "nf" (how
 * many foods are logged that day), "p" / "pt" (protein eaten and its target, in grams) and "wn" (the workouts done that day).
 */
public class Wrap extends BroadcastReceiver {
    static final String ACTION = "app.gymday.WRAP";
    static final String CH = "wrap";
    static final int ID = 42, REQ = 13;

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

    static String tomorrow(JSONObject d, long now) {
        JSONObject plan = d.optJSONObject("plan");
        Calendar t = Calendar.getInstance();
        t.setTimeInMillis(now);
        t.add(Calendar.DAY_OF_YEAR, 1);
        JSONObject p = plan == null ? null : plan.optJSONObject(Nudges.dayKey(t.getTimeInMillis()));
        if (p == null) return "";
        String w = p.optString("w", ""), up = p.optString("up", "");
        if (!w.isEmpty()) return "Tomorrow: " + w;
        if (!up.isEmpty()) return "Next: " + up;
        return "Tomorrow: rest day";
    }

    /**
     * 1.51: the evening notification of the page's "v": 2 data, "Your day in GymDay": the meals ("nm"), calories and protein,
     * then on a second line the workout with its minutes ("wmin"), or "No workout today" / "Rest day" with the week's count and
     * what is next. Null (quiet) when food logging is off and there is nothing else to say.
     */
    static String[] lines2(JSONObject d, long now) {
        String today = Nudges.dayKey(now);
        int nf0 = today.equals(d.optString("day", "")) ? d.optInt("nf", 0) : 0;
        // 1.73: for someone who trains but doesn't log food ("fo" false) it is about the training
        boolean fresh = today.equals(d.optString("day", "")), food = d.optBoolean("food", false) && (nf0 > 0 || d.optBoolean("fo", true));
        String wn = fresh ? d.optString("wn", "") : "";
        int nf = nf0, nm = fresh ? d.optInt("nm", 0) : 0, wmin = fresh ? d.optInt("wmin", 0) : 0;
        String next = tomorrow(d, now), week = Brief.weekLine(d, now);
        String eat;
        if (food && nf > 0) {
            double kcal = d.optDouble("kcal", 0), p = d.optDouble("p", 0), pt = d.optDouble("pt", 0);
            int meals = Math.max(1, nm);
            eat = meals + (meals == 1 ? " meal" : " meals") + " · " + Brief.n0(kcal) + " kcal"
                    + (p > 0 ? " · " + Brief.n0(p) + (pt > 0 ? " of " + Brief.n0(pt) : "") + " g protein" : "");
        } else eat = food ? Brief.word(d, "en", "No meals logged today. Add them before you sleep.", now) : "";
        String work;
        if (wn.isEmpty()) {
            JSONObject plan = d.optJSONObject("plan");
            JSONObject p = plan == null ? null : plan.optJSONObject(today);
            boolean rest = p != null && p.optString("w", "").isEmpty() && !p.has("up");
            if (!food && week.isEmpty() && next.isEmpty())          // 1.73: every evening, also with nothing to tell
                return d.optInt("r3", 0) > 0 ? new String[]{Brief.word(d, "et", "Your day in GymDay", now), "Did you train today? It takes a minute to add.", ""} : null;
            List<String> parts = new ArrayList<>();
            parts.add(rest ? Brief.word(d, "ed", "Rest day", now) : Brief.word(d, "er", "No workout today", now));
            if (!week.isEmpty()) parts.add(week);
            if (!next.isEmpty()) parts.add(next);
            work = String.join(" · ", parts);
        } else {
            // 1.71: what the weight comes to in real life ("wl": "You lifted an elephant"), on a line of its own
            String wl = d.optString("wl", "");
            work = wn + (wmin > 0 ? " · " + wmin + " min" : "") + " ✓" + (wl.isEmpty() ? "" : "\n" + wl);
        }
        return new String[]{Brief.word(d, "et", "Your day in GymDay", now), eat.isEmpty() ? work : eat + "\n" + work, food && nf == 0 ? "food" : ""};
    }

    /** The wrap-up for tonight as {title, text, "food" when it should open the Food tab}, or null to stay quiet. */
    static String[] lines(JSONObject d, long now) {
        if (d.optInt("v", 1) >= 2) return lines2(d, now);
        String today = Nudges.dayKey(now);
        boolean fresh = today.equals(d.optString("day", "")), food = d.optBoolean("food", false);
        String wn = fresh ? d.optString("wn", "") : "";
        int nf = fresh ? d.optInt("nf", 0) : 0;
        String next = tomorrow(d, now);
        if (wn.isEmpty() && nf == 0) {
            if (!food) return null;
            return new String[]{"Nothing logged today", "Add today's meals before you sleep, so this week's numbers stay right." + (next.isEmpty() ? "" : " " + next + "."), "food"};
        }
        List<String> parts = new ArrayList<>();
        if (food && nf > 0) {
            double kcal = d.optDouble("kcal", 0), kt = d.optDouble("kt", 0), p = d.optDouble("p", 0), pt = d.optDouble("pt", 0);
            parts.add(kt > 0 ? Brief.n0(kcal) + " of " + Brief.n0(kt) + " kcal" : Brief.n0(kcal) + " kcal");
            if (pt > 0) parts.add("protein " + Brief.n0(p) + " of " + Brief.n0(pt) + " g");
            else if (p > 0) parts.add(Brief.n0(p) + " g protein");
        } else if (food) parts.add("no food logged yet");
        if (!next.isEmpty()) parts.add(next);
        String title = wn.isEmpty() ? "Today's wrap-up" : "Today: " + wn + " ✓";
        return new String[]{title, parts.isEmpty() ? "Tap to see your day." : String.join(" · ", parts), food && nf == 0 ? "food" : ""};
    }

    static void show(Context c) {
        show(c, false);
    }

    /** now: "Show me one now" in the settings (1.73): also when the switch is off. */
    static void show(Context c, boolean now) {
        JSONObject d = Brief.data(c);
        if (!now && !d.optBoolean("wOn", false)) return;
        // 1.73.1: what is missing (MealCheck.missing); with nothing missing the day in short, only with "Every day" (or "Show me one now")
        Face.Day t0 = d.optInt("r3", 0) > 0 ? new Face.Day(c, System.currentTimeMillis()) : null;
        String[] miss = t0 == null ? null : MealCheck.missing(t0, true);
        if (t0 != null && miss == null && !now && d.optInt("rq", 0) > 0) return;
        String[] l = miss != null ? miss : lines(d, System.currentTimeMillis());
        if (l == null) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel ch = new NotificationChannel(CH, t0 == null ? "Evening wrap-up" : "Evening", NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription(t0 == null ? "One notification each evening: today's workout, calories and protein, and what is on tomorrow" : "In the evening, when nothing is logged that day");
        nm.createNotificationChannel(ch);
        Intent go = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        // 1.51: with nothing eaten yet, a tap opens Add food ("food"); the older words open the Food tab
        if ("food".equals(l[2])) go.setAction(MainActivity.ACTION_GO).putExtra("to", d.optInt("v", 1) < 2 ? "foodtab" : "food");
        PendingIntent open = PendingIntent.getActivity(c, REQ, go, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = new Notification.Builder(c, CH)
                .setSmallIcon(R.drawable.ic_stat_gym)
                .setColor(0xFF8A6BFF)
                .setContentTitle(l[0])
                .setContentText(l[1].replace("\n", " · "))
                .setStyle(new Notification.BigTextStyle().bigText(l[1]))
                .setAutoCancel(true)
                .setContentIntent(open);
        if (miss != null) {
            if ("food".equals(l[2])) MealCheck.mealButtons(c, b, t0, open, 86, ID);
        } else if (d.has("x")) picture(c, b, l, System.currentTimeMillis());
        nm.notify(ID, b.build());
    }

    /**
     * 1.66: the new look: opened, the day as three rings over a night sky: the workout (or the week's count on a day without one), the
     * calories and the protein; over them what is next. A day with no food logged keeps its plain words, with Add food as a button.
     */
    static void picture(Context c, Notification.Builder b, String[] l, long now) {
        try {
            Face.Day t = new Face.Day(c, now);
            JSONObject d = t.d;
            String next = tomorrow(d, now);
            if ("food".equals(l[2])) {
                Intent go = new Intent(c, MainActivity.class).setAction(MainActivity.ACTION_GO).putExtra("to", "food").addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                b.addAction(Notes.action(c, "Add food", PendingIntent.getActivity(c, REQ + 100, go, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)));
                return;
            }
            java.util.List<Notes.Part> parts = new ArrayList<>();
            String wn = t.fresh ? d.optString("wn", "") : "";
            int min = t.fresh ? d.optInt("wmin", 0) : 0, nm = t.fresh ? d.optInt("nm", 0) : 0;
            boolean trained = !wn.isEmpty(), k = t.kt > 0 && t.kcal >= t.kt * .9 && t.kcal <= t.kt * 1.1, p = t.pt > 0 && t.p >= t.pt * .97;
            if (t.gym) {
                if (trained) parts.add(new Notes.Part(1, Look.OK, min > 0 ? min + " min" : "Done", wn, "dumbbell"));
                else parts.add(new Notes.Part(t.goal > 0 ? Math.min(1, t.n / (float) t.goal) : 0, Look.reach(t.n, t.goal), t.goal > 0 ? t.n + " of " + t.goal : String.valueOf(t.n), "this week", "dumbbell"));
            }
            if (t.food && t.kcal > 0) {
                parts.add(new Notes.Part(t.kt > 0 ? (float) Math.min(1, t.kcal / t.kt) : 1, Look.kcal(t.kcal, t.kt), Brief.n0(t.kcal), t.kt > 0 ? "of " + Brief.n0(t.kt) + " kcal" : "kcal", "flame"));
                if (t.pt > 0) parts.add(new Notes.Part((float) Math.min(1, t.p / t.pt), Look.reach(t.p, t.pt * .97), Math.round(t.p) + " g", "of " + Math.round(t.pt) + " g protein", "protein"));
            }
            if (parts.isEmpty()) return;
            String title = trained && k && p ? "All three done tonight" : trained && !t.food ? wn + " done" : l[0];
            String wl = trained ? d.optString("wl", "") : "";          // 1.71: "You lifted an elephant today.", first
            String text = (nm > 0 ? nm + (nm == 1 ? " meal" : " meals") + (wl.isEmpty() ? " today" : "") + ". " : "") + (next.isEmpty() ? "" : next + ".");
            if (!wl.isEmpty()) text = (wl + " today.\n" + text).trim();
            String week = trained ? Brief.weekLine(d, now) : "";          // on a day without a workout the first ring shows it
            if (!week.isEmpty()) text = (text.trim() + "\n" + week).trim();
            if (text.trim().isEmpty()) text = l[1];          // 1.73.1: "Did you train today? …" also when it is opened
            Notes.open(b, c, title, text.trim(), Notes.night(c, parts.toArray(new Notes.Part[0])));
        } catch (Throwable ignored) {
        }
    }

    /** The next time the wrap-up is due after now, or 0 when it is off. */
    static long due(JSONObject d, long now) {
        if (!d.optBoolean("wOn", false)) return 0;
        int mins = Math.max(0, Math.min(1439, d.optInt("wMin", d.optInt("v", 1) >= 2 ? 1230 : 1260)));   // 1.51: 8:30 pm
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
        PendingIntent pi = PendingIntent.getBroadcast(c, REQ, new Intent(c, Wrap.class).setAction(ACTION),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.cancel(pi);
        long when = due(Brief.data(c), System.currentTimeMillis());
        if (when > 0) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);
    }
}
