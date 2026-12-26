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

/**
 * 1.66: what the GymDay widget says every quarter of an hour in many kinds of days, written to build/look/same_in.jsonl (the page's data) and
 * same_java.txt (what Android says), so the iPhone's copy (Shared/Face.swift) can be asked the same and compared line by line.
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 36)
public class SameWordsTest {
    private final Context c = RuntimeEnvironment.getApplication();

    private static JSONObject t0(long now) throws Exception {
        return LookTest.tData(now);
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
        days.put("tapped", (t, w) -> { });          // + pressed five minutes before
        days.put("tappedlong", (t, w) -> { });      // and forty minutes before

        StringBuilder in = new StringBuilder(), out = new StringBuilder();
        for (Map.Entry<String, Make> e : days.entrySet())
            for (int m = 5; m < 1440; m += 15) {
                long now = LookTest.at(m / 60, m % 60);
                JSONObject t = t0(now), w = LookTest.wData(now, null);
                e.getValue().on(t, w);
                WorkoutNotifier.prefs(c).edit().clear().putString("tData", t.toString()).putString("wData", w.toString()).commit();
                JSONObject one = new JSONObject().put("name", e.getKey()).put("now", now).put("t", t.toString()).put("w", w.toString());
                if (e.getKey().startsWith("tapped")) {
                    long ago = e.getKey().equals("tapped") ? 5 : 40;
                    JSONObject sug = new JSONObject("{\"n\":\"Paneer, 150 g\",\"s\":\"Paneer\",\"kcal\":398,\"p\":27,\"ids\":[\"p\"]}");
                    String meal = Face.mealAt(m);
                    WLog.add(c, sug, meal, now - ago * 60000);
                    one.put("ago", ago).put("sug", sug.toString()).put("meal", meal);
                }
                Face f = Face.now(c, now);
                Face.Day d = new Face.Day(c, now);
                String hue = f.g == Look.OK ? "green" : f.g == Look.WARN ? "amber" : f.g == Look.BAD ? "red" : "blue";          // 1.69: the colour rule
                String[] due = d.due(), later = d.later();
                in.append(one).append('\n');
                out.append(String.join("|", e.getKey(), String.valueOf(m), String.valueOf(f.kind), f.glow, f.kicker, f.title, f.sub, f.num, f.unit, f.cap,
                        String.format(java.util.Locale.US, "%.3f", f.v), f.kind == Face.LIVE ? "blue" : hue, f.day == null ? "-" : f.day, f.start ? "1" : "0", f.food ? "1" : "0", f.log == null ? "" : f.log.optString("n"), f.meal,
                        f.added == null ? "" : f.added.optString("n"), String.valueOf(f.lit == null ? 0 : f.lit.length()), due == null ? "" : due[0] + "/" + due[1], later == null ? "" : later[0] + "/" + later[1] + "/" + later[2],
                        d.nextWords(), String.valueOf(d.nextDay()), String.valueOf(Math.round(d.kcal)), String.valueOf(Math.round(d.kt)), String.valueOf(Math.round(d.p)), String.valueOf(d.n), String.valueOf(d.goal), String.valueOf(d.streak))).append('\n');
            }
        File dir = new File("build/look");
        assertTrue(dir.isDirectory() || dir.mkdirs());
        try (FileOutputStream f = new FileOutputStream(new File(dir, "same_in.jsonl"))) {
            f.write(in.toString().getBytes(StandardCharsets.UTF_8));
        }
        try (FileOutputStream f = new FileOutputStream(new File(dir, "same_java.txt"))) {
            f.write(out.toString().getBytes(StandardCharsets.UTF_8));
        }
    }
}
