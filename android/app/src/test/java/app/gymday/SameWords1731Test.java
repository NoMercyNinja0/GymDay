package app.gymday;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

import static org.junit.Assert.assertTrue;

/** 1.73.1: what is missing (MealCheck.missing) in many kinds of days, at three times, with the last food and the last workout on other days, written to build/look/same1731_*.txt, so the iPhone's
 *  words (Words.missing) can be asked the same and compared line by line. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 36)
public class SameWords1731Test {
    private final Context c = RuntimeEnvironment.getApplication();

    private static final int[] GAPS = {-1, 0, 1, 2, 3, 5, 12};

    private static String say(String[] a) {
        return a == null ? "-" : String.join("|", a).replace("\n", "\\n");
    }

    interface Make {
        void on(JSONObject t, JSONObject w) throws Exception;
    }

    @Test
    public void write() throws Exception {
        Map<String, Make> days = new LinkedHashMap<>();
        days.put("plain", (t, w) -> { });
        days.put("eaten", (t, w) -> {
            t.put("kcal", 1500).put("p", 48);
            t.getJSONObject("x").put("got", new JSONArray("[\"b\",\"l\"]"));
        });
        days.put("trained", (t, w) -> {
            t.put("kcal", 2010).put("p", 74).put("done", true).put("wn", "Push day");
            t.getJSONObject("x").put("got", new JSONArray("[\"b\",\"l\"]"));
            w.put("n", 3).put("days", new JSONArray("[1,0,1,0,0,0,0]"));
        });
        days.put("alldone", (t, w) -> {
            t.put("kcal", 2890).put("p", 118).put("done", true).put("wn", "Push day");
            t.getJSONObject("x").put("got", new JSONArray("[\"b\",\"l\",\"d\"]"));
            w.put("n", 4).put("days", new JSONArray("[1,1,1,0,0,0,1]"));
        });
        days.put("over", (t, w) -> t.put("kcal", 3310).put("p", 90));
        days.put("notready", (t, w) -> {
            t.remove("ready");
            t.put("sl", 0);
        });
        days.put("stale", (t, w) -> t.put("day", "2026-12-20").put("kcal", 900).put("p", 40));
        days.put("noplan", (t, w) -> {
            JSONObject plan = t.getJSONObject("plan");
            for (java.util.Iterator<String> i = plan.keys(); i.hasNext(); ) {
                JSONObject p = plan.getJSONObject(i.next());
                p.put("w", "").put("up", "Pull day").remove("id");
            }
            t.getJSONObject("x").put("nx", "d2").put("at", 0);
            w.put("sched", false).put("plan", JSONObject.NULL);
        });
        days.put("nogym", (t, w) -> t.getJSONObject("x").put("gym", false));
        days.put("nofood", (t, w) -> t.put("food", false).put("kcal", 0).put("p", 0));
        days.put("notargets", (t, w) -> {
            t.put("kt", 0).put("pt", 0).put("kcal", 640).put("p", 22);
            JSONObject plan = t.getJSONObject("plan");
            for (java.util.Iterator<String> i = plan.keys(); i.hasNext(); ) plan.getJSONObject(i.next()).remove("kt");
        });
        days.put("nogoal", (t, w) -> {
            w.put("goal", 0).put("n", 1);
            t.put("food", false);
        });
        days.put("early", (t, w) -> t.getJSONObject("x").put("at", 390));
        days.put("late", (t, w) -> t.getJSONObject("x").put("at", 1230));
        days.put("rest", (t, w) -> {
            t.getJSONObject("plan").getJSONObject(LookTest.day(LookTest.at(12, 0), 0)).put("w", "").put("id", "");
            w.getJSONArray("plan").put(3, JSONObject.NULL);
        });
        days.put("goheavyrest", (t, w) -> t.getJSONObject("x").put("adv", "Rest or keep it easy").put("str", 0));
        days.put("training", (t, w) -> w.put("w", new JSONObject(LookTest.run(false, "Bench press", "Set 3 of 4", "60 kg × 8"))));
        days.put("nothing", (t, w) -> {          // a new phone: no plan, no goal, no log
            t.put("kcal", 0).put("p", 0).put("nf", 0).put("nm", 0).remove("plan");
            t.remove("wkEnd");
            t.getJSONObject("x").put("got", new JSONArray());
            w.put("goal", 0).put("n", 0).put("days", new JSONArray("[0,0,0,0,0,0,0]")).put("plan", JSONObject.NULL);
        });
        days.put("nothingnofood", (t, w) -> {
            t.put("kcal", 0).put("p", 0).put("nf", 0).put("nm", 0).put("food", false).remove("plan");
            t.remove("wkEnd");
            w.put("goal", 0).put("n", 0).put("days", new JSONArray("[0,0,0,0,0,0,0]")).put("plan", JSONObject.NULL);
        });
        days.put("lunchonly", (t, w) -> {
            t.put("kcal", 612).put("p", 21.4).put("nf", 3).put("nm", 1);
            t.getJSONObject("x").put("got", new JSONArray("[\"l\"]"));
        });
        JSONObject wd = new JSONObject()
                .put("mr", new JSONArray().put("Log your first meal").put("What did you eat today?").put("Start your food log").put("A quick meal check").put("Add today's food"))
                .put("ml", new JSONArray().put("Time to add your lunch").put("What was for lunch?").put("Lunch time"))
                .put("ms", new JSONArray().put("Your day so far").put("How today is going").put("Half the day done"))
                .put("en", new JSONArray().put("No meals logged today. Add them before you sleep.").put("Nothing eaten in the log yet."))
                .put("nt", new JSONArray().put("Nothing logged today").put("Today is still empty").put("Don’t lose today").put("One minute for today’s meals"))
                .put("nx", new JSONArray().put("Add what you ate before you sleep. A photo of dinner is a good start.").put("Two or three meals take a minute.").put("Your week stays right when no day is missing."))
                .put("et", new JSONArray().put("Your day in GymDay").put("How today went"));
        StringBuilder in = new StringBuilder(), out = new StringBuilder();
        int n = 0;
        for (Map.Entry<String, Make> e : days.entrySet())
            for (int fo = 0; fo < 2; fo++)
                for (int f = 0; f < GAPS.length; f++)
                    for (int g = 0; g < GAPS.length; g++)
                        for (int m : new int[]{555, 840, 1230}) {
                            long now = LookTest.at(m / 60, m % 60);
                            JSONObject t = LookTest.tData(now), w = LookTest.wData(now, null);
                            e.getValue().on(t, w);
                            t.put("v", 2).put("r3", 1).put("rq", 1).put("mOn", true).put("wOn", true).put("wd", wd).put("fo", fo == 1);
                            t.put("lf", GAPS[f] < 0 ? "" : Nudges.dayKey(now - GAPS[f] * Brief.DAY)).put("lw", GAPS[g] < 0 ? "" : Nudges.dayKey(now - GAPS[g] * Brief.DAY));
                            if (f % 2 == 1) t.put("kcal", 0).put("p", 0).put("nf", 0);
                            WorkoutNotifier.prefs(c).edit().clear().putString("tData", t.toString()).putString("wData", w.toString()).commit();
                            in.append(new JSONObject().put("name", e.getKey()).put("now", now).put("t", t.toString()).put("w", w.toString())).append('\n');
                            Face.Day d = new Face.Day(c, now);
                            out.append(e.getKey()).append('|').append(fo).append(f).append(g).append('|').append(m).append('|').append(say(MealCheck.missing(d, false))).append("||").append(say(MealCheck.missing(d, true))).append('\n');
                            n++;
                        }
        assertTrue(n > 1000);
        File dir = new File("build/look");
        assertTrue(dir.isDirectory() || dir.mkdirs());
        try (FileOutputStream f = new FileOutputStream(new File(dir, "same1731_in.jsonl"))) {
            f.write(in.toString().getBytes(StandardCharsets.UTF_8));
        }
        try (FileOutputStream f = new FileOutputStream(new File(dir, "same1731_java.txt"))) {
            f.write(out.toString().getBytes(StandardCharsets.UTF_8));
        }
    }
}
