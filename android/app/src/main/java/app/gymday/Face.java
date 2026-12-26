package app.gymday;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.Locale;

/**
 * 1.66: what the GymDay widget says now. It changes with the time of the day and tells the one next thing:
 *   in the morning how ready you are and what to do about it; around lunch the meal; before the gym the workout and Start;
 *   during a workout the workout; in the evening what is left of the day's protein or food, and one food of yours that covers it;
 *   and when all is done, that it is. On a day without a workout, and for someone who doesn't log food, the week.
 * It reads what the page keeps for the widgets ("tData", see Brief, with its part "x" below; "wData", see WeekWidget) and works the day and
 * the hour out itself, so it is right at any time, and on a morning before GymDay was opened.
 *   "x": {"gym":true,"adv":"Go heavy","at":1060 (the usual minute of the day training starts, 0 = not known),
 *         "days":{"d1":{"n":6,"m":55,"lit":{"midChest":3,...}},...} (each day of the list: exercises, minutes, the muscles it trains),
 *         "nx":"d2" (without a weekly plan: the day that comes next), "sex":"m", "str":6 (weeks in a row),
 *         "us":{"b":{"n":"Idli, sambar","kcal":320,"p":9,"ids":[...]},...} (the usual meal of each time of the day),
 *         "got":["b"] (the meals logged on "day"), "pr":[{"n":"Paneer, 150 g","kcal":398,"p":27,"ids":[...]},...] (foods that bring protein)}
 */
final class Face {
    static final int READY = 0, GYM = 1, LIVE = 2, FOOD = 3, PROTEIN = 4, WEEK = 5, DONE = 6;
    static final int MORNING_TO = 660, EVENING_FROM = 1170, DAY_STARTS = 240;

    int kind = WEEK;
    String glow = "day", kicker = "", title = "", sub = "", num = "", unit = "", cap = "", say = "";
    float v;
    int[] g = Look.GO;
    /** The day Start opens ("-": the list of days). */
    String day = "-";
    /** Start is the button (else the food buttons, when food is logged). */
    boolean start, food;
    JSONObject lit;
    /** What + adds in one tap, and to which meal; null: + opens Add food. */
    JSONObject log;
    String meal = "";
    /** The last tap on + while it can still be undone. */
    JSONObject added;
    boolean female;

    static String n0(double v) {
        return String.format(Locale.US, "%,d", Math.round(v));
    }

    static String hm(int mins) {
        int h = mins / 60, m = mins % 60;
        return h == 0 ? m + " min" : h + " h" + (m > 0 ? " " + m : "");
    }

    /** The meal for this minute of the day, as the page tells them apart. */
    static String mealAt(int m) {
        return m < 240 ? "d" : m < 630 ? "b" : m < 720 ? "ms" : m < 930 ? "l" : m < 1140 ? "es" : "d";
    }

    /** What the page knows about today and the numbers of the taps it hasn't added yet, in one place for all the widgets. */
    static final class Day {
        final JSONObject d, x, w;
        final long now;
        final String today;
        final int min, sun0, mon0;
        final boolean fresh, gym, food, done;
        final double kcal, kt, p, pt;
        final int n, goal, streak;
        final boolean[] on = new boolean[7];
        final int[] mins = new int[7];
        final Context c;

        Day(Context c, long now) {
            this.c = c;
            this.now = now;
            d = Brief.data(c);
            w = WeekWidget.data(c);
            JSONObject x0 = d.optJSONObject("x");
            x = x0 == null ? new JSONObject() : x0;
            today = Nudges.dayKey(now);
            fresh = today.equals(d.optString("day", ""));
            Calendar t = Calendar.getInstance();
            t.setTimeInMillis(now);
            min = t.get(Calendar.HOUR_OF_DAY) * 60 + t.get(Calendar.MINUTE);
            sun0 = t.get(Calendar.DAY_OF_WEEK) - 1;
            mon0 = (sun0 + 6) % 7;
            gym = x.optBoolean("gym", true);
            food = d.optBoolean("food", false);
            done = fresh && d.optBoolean("done", false);
            double[] s = WLog.sums(c, now);
            JSONObject pl = plan(0);
            kcal = Math.max(0, (fresh ? d.optDouble("kcal", 0) : 0) + s[0]);
            p = Math.max(0, (fresh ? d.optDouble("p", 0) : 0) + s[1]);
            kt = fresh ? d.optDouble("kt", 0) : pl == null ? 0 : pl.optDouble("kt", 0);
            pt = d.optDouble("pt", 0);
            long ws = (long) w.optDouble("ws", 0);
            boolean week = ws > 0 && now >= ws && now < ws + 7 * Brief.DAY;
            n = week ? w.optInt("n", 0) : 0;
            goal = w.optInt("goal", 0);
            streak = x.optInt("str", 0);
            JSONArray days = week ? w.optJSONArray("days") : null, mm = week ? w.optJSONArray("mins") : null;
            for (int i = 0; i < 7; i++) {
                on[i] = days != null && days.optInt(i, 0) > 0;
                mins[i] = mm == null ? 0 : mm.optInt(i, 0);
            }
        }

        /** The plan of the day i days from now (0 = today), or null. */
        JSONObject plan(int i) {
            JSONObject all = d.optJSONObject("plan");
            if (all == null) return null;
            Calendar t = Calendar.getInstance();
            t.setTimeInMillis(now);
            t.add(Calendar.DAY_OF_YEAR, i);
            return all.optJSONObject(Nudges.dayKey(t.getTimeInMillis()));
        }

        /** Without a weekly plan: the name of the day that comes next ("" with a plan, or with no days). */
        String up() {
            JSONObject q = plan(0);
            return q == null ? "" : q.optString("up", "");
        }

        /** Today's workout while it is still to do: {name, id}, else null. */
        String[] due() {
            if (!gym || done || on[mon0]) return null;
            JSONObject q = plan(0);
            if (q == null) return null;
            String a = q.optString("w", "");
            if (!a.isEmpty()) return new String[]{a, q.optString("id", idOf(a))};
            a = q.optString("up", "");
            return a.isEmpty() ? null : new String[]{a, x.optString("nx", "-")};
        }

        private String idOf(String name) {
            JSONArray pl = w.optJSONArray("plan");
            JSONObject t = pl == null ? null : pl.optJSONObject(sun0);
            return t != null && name.equals(t.optString("name")) ? t.optString("id", "-") : "-";
        }

        /** The next planned workout after today: {name, "tomorrow" or "on Thursday", days from now}, else null. */
        String[] later() {
            String[] names = {"Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"};
            for (int i = 1; i < 8; i++) {
                JSONObject q = plan(i);
                String a = q == null ? "" : q.optString("w", "");
                if (!a.isEmpty()) return new String[]{a, i == 1 ? "tomorrow" : "on " + names[(sun0 + i) % 7], String.valueOf(i)};
            }
            return null;
        }

        /** The words for what is next: "Legs on Thursday", "Next: Legs" (no weekly plan), "Rest day tomorrow" or "". */
        String nextWords() {
            String[] l = later();
            if (l != null) return l[0] + " " + l[1];
            String u = up();
            return u.isEmpty() ? "" : "Next: " + u;
        }

        /** Which day of this week (Monday = 0) has the next workout, or -1. */
        int nextDay() {
            String[] q = due();
            if (q != null && !up().equals(q[0])) return mon0;
            String[] l = later();
            if (l == null) return -1;
            int i = mon0 + Integer.parseInt(l[2]);
            return i < 7 ? i : -1;
        }

        boolean got(String meal) {
            if (WLog.has(c, meal, now)) return true;
            JSONArray a = fresh ? x.optJSONArray("got") : null;
            for (int i = 0; a != null && i < a.length(); i++) if (meal.equals(a.optString(i))) return true;
            return false;
        }

        /** The usual meal of this time of the day while it isn't logged, or null. */
        JSONObject usual(String meal) {
            JSONObject u = x.optJSONObject("us");
            return u == null || got(meal) ? null : u.optJSONObject(meal);
        }

        /** One food of the person's own that brings the protein still to go, without going much over the calories left; or null. */
        JSONObject protein(double left) {
            JSONArray a = x.optJSONArray("pr");
            JSONObject best = null;
            double score = -1;
            for (int i = 0; a != null && i < a.length(); i++) {
                JSONObject o = a.optJSONObject(i);
                if (o == null) continue;
                double q = o.optDouble("p", 0), k = o.optDouble("kcal", 0);
                if (q < 8 || (kt > 0 && k > Math.max(150, kt - kcal + 80))) continue;
                double s = Math.min(q, left) / Math.max(left, 1) - .15 * i;
                if (s > score) {
                    score = s;
                    best = o;
                }
            }
            return best;
        }
    }

    static Face now(Context c, long now) {
        Day t = new Day(c, now);
        Face f = new Face();
        f.food = t.food;
        f.female = "f".equals(t.x.optString("sex", "m"));
        f.added = WLog.last(c, now);
        if (f.added != null && !"food".equals(f.added.optString("k", "food"))) f.added = null;
        JSONObject run = t.w.optJSONObject("w");
        if (run != null) {
            f.kind = LIVE;
            f.glow = "live";
            return f;
        }
        String[] due = t.due();
        int at = t.x.optInt("at", 0), m = t.min;
        boolean night = m >= EVENING_FROM || m < DAY_STARTS, morning = !night && m < MORNING_TO;
        if (morning) {
            if (due != null && at > 0 && at < 690 && m >= at - 50) f.workout(t, due);
            else if (t.gym) f.morning(t, due);
            else f.meal(t, "b", "Good morning", "dawn");
        } else if (night) {
            if (due != null && at >= 1080 && m >= DAY_STARTS && m < at + 120) f.workout(t, due);
            else if (t.food) f.evening(t);
            else f.week(t, "This evening", "eve");
        } else {
            boolean lunch = m >= 720 && m < 930 && t.food && !t.got("l") && (due == null || at == 0 ? m < 870 || due == null : at - m > 75);
            if (lunch) f.meal(t, "l", "Lunch", "day");
            else if (due != null) f.workout(t, due);
            else if (t.food) f.meal(t, mealAt(m), t.done ? t.d.optString("wn", "Workout") + ", done" : t.gym && t.later() != null ? "Rest day" : m < 720 ? "This morning" : "This afternoon", "day");
            else f.week(t, t.done ? t.d.optString("wn", "Workout") + ", done" : "This week", "day");
        }
        f.say = (f.kicker + ". " + f.title + ". " + f.sub).replace(" · ", ", ");
        return f;
    }

    private void ringWeek(Day t) {
        g = Look.reach(t.n, t.goal);
        num = String.valueOf(t.n);
        unit = t.goal > 0 ? "/" + t.goal : "";
        cap = "this week";
        v = t.goal > 0 ? Math.min(1f, t.n / (float) t.goal) : t.n > 0 ? 1 : 0;
    }

    private void ringFood(Day t) {
        g = Look.kcal(t.kcal, t.kt);
        if (t.kt > 0) {
            boolean over = t.kcal > t.kt;
            num = n0(Math.abs(t.kt - t.kcal));
            cap = over ? "kcal over" : "kcal left";
            v = (float) Math.min(1, t.kcal / t.kt);
        } else {
            num = n0(t.kcal);
            cap = "kcal eaten";
            v = 0;
        }
    }

    private String proteinLine(Day t) {
        return t.pt > 0 ? Math.round(t.p) + " of " + Math.round(t.pt) + " g protein" : t.p > 0 ? Math.round(t.p) + " g protein" : "";
    }

    private void morning(Day t, String[] due) {
        kind = READY;
        glow = "dawn";
        kicker = "Good morning";
        String[] r = Brief.ready(t.d, t.today);
        int sl = t.fresh ? t.d.optInt("sl", 0) : 0;
        String adv = t.x.optString("adv", r == null ? "" : r[1]), work = due == null ? "" : due[0];
        if (r != null) {
            g = Look.ready(Integer.parseInt(r[0]));
            num = r[0];
            cap = "ready";
            v = Math.max(0, Math.min(1, Integer.parseInt(r[0]) / 100f));
            title = due == null && t.later() != null ? "Rest day today" : say(adv);
            String next = due == null ? t.nextWords() : work;
            sub = sl > 0 ? hm(sl) + " asleep" + (next.isEmpty() ? "" : " · " + next) : next.isEmpty() ? "Readiness from what you logged" : due == null ? next : next + " today";
        } else {
            ringWeek(t);
            title = due != null ? work : t.done ? "Workout done" : t.later() != null ? "Rest day today" : "Ready when you are";
            sub = "Open for your readiness";
        }
        log = t.food ? t.usual("b") : null;
        meal = "b";
        start = !t.food && due != null;
        if (start) day = due[1];
    }

    static String say(String adv) {
        switch (adv) {
            case "Go heavy": return "Go heavy today";
            case "Go lighter": return "Go lighter today";
            case "Rest or keep it easy": return "Take it easy today";
            case "": return "Train as planned";
            default: return adv;
        }
    }

    private void workout(Day t, String[] due) {
        kind = GYM;
        glow = "day";
        kicker = t.up().equals(due[0]) ? "Your next workout" : "Today’s workout";
        title = due[0];
        day = due[1];
        start = true;
        JSONObject days = t.x.optJSONObject("days"), one = days == null ? null : days.optJSONObject(due[1]);
        int k = one == null ? 0 : one.optInt("n", 0), mins = one == null ? 0 : one.optInt("m", 0);
        sub = k <= 0 ? (t.goal > 0 ? t.n + " of " + t.goal + " done this week" : "Tap Start when you’re there") : k + (k == 1 ? " exercise" : " exercises") + (mins > 0 ? " · about " + mins + " min" : "");
        lit = one == null ? null : one.optJSONObject("lit");
        ringWeek(t);
    }

    /** A meal's time, or the middle of the day: the calories left, and the usual meal in one tap. */
    private void meal(Day t, String which, String head, String light) {
        kind = FOOD;
        glow = light;
        kicker = head;
        meal = which;
        ringFood(t);
        JSONObject u = t.usual(which);
        log = u;
        boolean main = which.equals("b") || which.equals("l") || which.equals("d");
        double left = t.pt - t.p;
        String line = proteinLine(t), next = t.gym ? t.nextWords() : "";
        if (main && !t.got(which)) {
            title = "Log your " + (which.equals("b") ? "breakfast" : which.equals("l") ? "lunch" : "dinner");
            sub = line.isEmpty() ? "Tap + or take a photo" : line;
        } else if (t.pt > 0 && left >= 10) {
            title = Math.round(left) + " g protein to go";
            sub = next.isEmpty() ? line : next;
        } else {
            title = t.kcal > 0 ? "On track today" : "Log what you eat";
            sub = !next.isEmpty() ? next : line.isEmpty() ? "Tap + or take a photo" : line;
        }
    }

    private void evening(Day t) {
        double left = t.pt - t.p, kl = t.kt - t.kcal;
        glow = "eve";
        kicker = "This evening";
        meal = "d";
        JSONObject dinner = t.usual("d");
        if (t.kcal <= 0) {
            meal(t, "d", kicker, "eve");
            title = "Log today’s food";
            sub = "Nothing logged yet today";
            return;
        }
        if (t.pt > 0 && left >= 10) {
            kind = PROTEIN;
            g = Look.GO;
            num = String.valueOf(Math.round(left));
            unit = "g";
            cap = "to go";
            v = (float) Math.min(1, t.p / t.pt);
            title = "Finish your protein";
            sub = Math.round(t.p) + " of " + Math.round(t.pt) + " g" + (t.kt > 0 ? kl >= 0 ? " · " + n0(kl) + " kcal left" : " · " + n0(-kl) + " kcal over" : "");
            log = dinner != null && dinner.optDouble("p", 0) >= Math.min(left * .5, 15) ? dinner : t.protein(left);
            if (log == null) log = dinner;
            if (log != null && log != dinner) meal = t.got("d") ? "es" : "d";
            return;
        }
        if (kl > 200 && !t.got("d")) {
            meal(t, "d", kicker, "eve");
            return;
        }
        kind = DONE;
        g = Look.OK;
        num = "#check";
        cap = "";
        v = 1;
        title = "All done today";
        String next = t.gym ? t.nextWords() : "";
        sub = next.isEmpty() ? (t.pt > 0 ? Math.round(t.p) + " g protein · " : "") + n0(t.kcal) + " kcal" : next;
    }

    private void week(Day t, String head, String light) {
        kind = WEEK;
        glow = light;
        kicker = head;
        ringWeek(t);
        int left = t.goal - t.n;
        String next = t.nextWords();
        title = next.isEmpty() ? (t.goal > 0 && left <= 0 ? "Goal reached" : t.goal > 0 ? left + (left == 1 ? " workout to go" : " workouts to go") : "Ready when you are") : next;
        sub = t.streak > 1 ? t.streak + " weeks in a row" : t.goal > 0 && left > 0 && !next.isEmpty() ? left + " to go this week" : t.goal > 0 && left <= 0 ? "Goal reached this week" : "";
    }

    /** The next moment (ms) at which the widget may say something else, so it is drawn again then. */
    static long nextChange(Context c, long now) {
        int at = 0;
        try {
            at = new JSONObject(Brief.data(c).optString("x", "{}")).optInt("at", 0);
        } catch (Exception ignored) {
        }
        Calendar t = Calendar.getInstance();
        t.setTimeInMillis(now);
        t.set(Calendar.SECOND, 0);
        t.set(Calendar.MILLISECOND, 0);
        t.set(Calendar.HOUR_OF_DAY, 0);
        t.set(Calendar.MINUTE, 0);
        long day0 = t.getTimeInMillis(), best = Long.MAX_VALUE;
        int[] marks = {1, DAY_STARTS, MORNING_TO, 720, 870, 930, EVENING_FROM, 1441, 0, 0, 0};
        if (at > 0) {
            marks[8] = at - 75;
            marks[9] = at - 50;
            marks[10] = at + 120;
        }
        for (int m : marks) {
            long w = day0 + m * 60000L;
            if (m > 0 && w > now + 20000 && w < best) best = w;
        }
        JSONObject l = WLog.last(c, now);
        if (l != null) best = Math.min(best, l.optLong("t") + WLog.UNDO_FOR + 1000);
        return best;
    }
}
