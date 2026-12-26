package app.gymday;

import android.app.Application;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Shader;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.RemoteViews;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

/**
 * 1.66: the home-screen widgets in the new look. What the GymDay widget says at each time of the day (Face), logging in one tap (WLog), and
 * every widget in every state at every width it can have and at the lowest height each of its looks is used from: nothing may be
 * cut off or hang over the edge. Draws them all to build/look/*.png too, so they can be looked at without a phone.
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 36, qualifiers = "w411dp-h891dp-xxhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class LookTest {
    static final String LIT_PUSH = "{\"midChest\":3,\"lowerChest\":3,\"upperChest\":3,\"frontDelt\":2,\"sideDelt\":3,\"tricepsLat\":2,\"tricepsLong\":2,\"serratus\":1}",
            LIT_PULL = "{\"latsUpper\":3,\"latsLower\":3,\"rhomboids\":3,\"midTraps\":2,\"rearDelt\":2,\"bicepsLong\":3,\"bicepsShort\":3,\"brachialis\":2}",
            LIT_LEGS = "{\"rectusFem\":3,\"vastusLat\":3,\"vastusMed\":3,\"gluteMain\":2,\"adductors\":2,\"hamsOuter\":2,\"hamsInner\":2,\"gastroMed\":2}";
    Application c;

    @Before
    public void setUp() {
        c = RuntimeEnvironment.getApplication();
        WorkoutNotifier.prefs(c).edit().clear().commit();
        new File("build/look").mkdirs();
    }

    /** Wednesday 23 December 2026 at this hour. */
    static long at(int h, int min) {
        Calendar t = Calendar.getInstance();
        t.clear();
        t.set(2026, Calendar.DECEMBER, 23, h, min, 0);
        return t.getTimeInMillis();
    }

    static String day(long t, int plus) {
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(t);
        k.add(Calendar.DAY_OF_YEAR, plus);
        return Nudges.dayKey(k.getTimeInMillis());
    }

    /** The page's data for that moment: a weekly plan with Push today, Legs on Friday; two workouts done this week. */
    static JSONObject tData(long now) throws Exception {
        JSONObject plan = new JSONObject();
        String[] w = {"Push day", "", "Legs", "", "", "Push day", "Pull day", "Push day"}, id = {"d1", "", "d3", "", "", "d1", "d2", "d1"};
        for (int i = 0; i < 8; i++) plan.put(day(now, i), new JSONObject().put("w", w[i]).put("id", id[i]).put("kt", 2960));
        JSONObject us = new JSONObject()
                .put("b", new JSONObject("{\"n\":\"Idli, sambar\",\"kcal\":320,\"p\":9,\"ids\":[\"a\",\"b\"]}"))
                .put("l", new JSONObject("{\"n\":\"Rice, dal, curd\",\"kcal\":640,\"p\":21,\"ids\":[\"c\"]}"))
                .put("d", new JSONObject("{\"n\":\"Dosa, curd\",\"kcal\":420,\"p\":14,\"ids\":[\"d\"]}"));
        JSONObject x = new JSONObject().put("gym", true).put("adv", "Go heavy").put("at", 1060).put("sex", "m").put("str", 6).put("us", us).put("got", new JSONArray())
                .put("pr", new JSONArray("[{\"n\":\"Paneer, 150 g\",\"kcal\":398,\"p\":27,\"ids\":[\"p\"]},{\"n\":\"Whey, 1 scoop\",\"kcal\":130,\"p\":24,\"ids\":[\"q\"]}]"))
                .put("days", new JSONObject().put("d1", new JSONObject("{\"n\":6,\"m\":55,\"lit\":" + LIT_PUSH + "}")).put("d2", new JSONObject("{\"n\":7,\"m\":60,\"lit\":" + LIT_PULL + "}")).put("d3", new JSONObject("{\"n\":5,\"m\":65,\"lit\":" + LIT_LEGS + "}")));
        return new JSONObject().put("day", Nudges.dayKey(now)).put("v", 2).put("ready", 84).put("rword", "Go heavy").put("sl", 430).put("kcal", 0).put("kt", 2960).put("p", 0).put("pt", 112)
                .put("done", false).put("food", true).put("plan", plan).put("x", x);
    }

    static JSONObject wData(long now, String run) throws Exception {
        Calendar t = Calendar.getInstance();
        t.setTimeInMillis(now);
        t.add(Calendar.DAY_OF_YEAR, -((t.get(Calendar.DAY_OF_WEEK) + 5) % 7));
        t.set(Calendar.HOUR_OF_DAY, 0);
        t.set(Calendar.MINUTE, 0);
        t.set(Calendar.SECOND, 0);
        t.set(Calendar.MILLISECOND, 0);
        return new JSONObject().put("n", 2).put("goal", 4).put("ws", t.getTimeInMillis()).put("days", new JSONArray("[1,1,0,0,0,0,0]")).put("mins", new JSONArray("[58,47,0,0,0,0,0]")).put("sched", true)
                .put("plan", new JSONArray("[null,{\"id\":\"d1\",\"name\":\"Push day\"},{\"id\":\"d2\",\"name\":\"Pull day\"},{\"id\":\"d1\",\"name\":\"Push day\",\"n\":6},null,{\"id\":\"d3\",\"name\":\"Legs\"},null]"))
                .put("last", "Pull day").put("w", run == null ? JSONObject.NULL : new JSONObject(run));
    }

    static String run(boolean paused, String ex, String set, String aim) {
        long base = System.currentTimeMillis() - 42 * 60000L - 18000;
        return "{\"title\":\"Push day\",\"text\":\"" + ex + " · " + set + "\",\"ex\":\"" + ex + "\",\"set\":\"" + set + "\",\"aim\":\"" + aim + "\",\"base\":" + base + ",\"paused\":" + paused + ",\"elapsed\":" + (paused ? 2538000 : 0)
                + ",\"done\":9,\"total\":16,\"segs\":[4,4,3,3,2],\"btns\":" + (paused ? "[[\"resume\",\"Resume\"],[\"finish\",\"Finish workout\"]]" : "[[\"tick\",\"Tick set\"],[\"next\",\"Next\"],[\"pause\",\"Pause\"]]") + "}";
    }

    static String rData(long now) {
        return "{\"t\":" + now + ",\"g\":[[\"Chest\",100,0],[\"Back\",70,20],[\"Shoulders\",100,0],[\"Biceps\",55,24],[\"Triceps\",100,0],[\"Forearms\",85,8],[\"Core\",100,0],[\"Quads\",30,40],[\"Hamstrings\",45,30],[\"Glutes\",60,20],[\"Calves\",90,4]],"
                + "\"dr\":{\"d1\":[100,0,\"Push day\"],\"d2\":[60,20,\"Pull day\"],\"d3\":[40,30,\"Legs\"]},\"nx\":\"d1\"}";
    }

    void put(long now, JSONObject t, JSONObject w) {
        WorkoutNotifier.prefs(c).edit().putString("tData", t.toString()).putString("wData", w.toString()).putString("rData", rData(now))
                .putString("fData", "{\"day\":\"" + t.optString("day") + "\",\"kcal\":" + t.optDouble("kcal") + ",\"kt\":" + t.optDouble("kt") + ",\"p\":" + t.optDouble("p") + ",\"pt\":" + t.optDouble("pt") + "}").commit();
    }

    void theme(String th) {
        WorkoutNotifier.prefs(c).edit().putString("wTheme", th).commit();
    }

    // ---------------------------------------------------------------- pictures to look at
    View lay(RemoteViews rv, int wDp, int hDp) {
        float d = c.getResources().getDisplayMetrics().density;
        int w = Math.round(wDp * d), h = Math.round(hDp * d);
        FrameLayout host = new FrameLayout(c);
        View v = rv.apply(c, host);
        host.addView(v, new FrameLayout.LayoutParams(w, h));
        host.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY));
        host.layout(0, 0, w, h);
        return host;
    }

    /** One sheet: rows of widgets on a wallpaper. */
    final class Sheet {
        final List<Object[]> items = new ArrayList<>();
        final int cols;

        Sheet(int cols) {
            this.cols = cols;
        }

        boolean stay;

        void add(RemoteViews v, int w, int h) {
            if (v == null) stay = true;
            else {
                items.add(new Object[]{lay(v, w, h), w, h, stay});
                stay = false;
            }
        }

        void save(String name) throws Exception {
            float d = c.getResources().getDisplayMetrics().density, k = .5f;
            int gap = 16, wide = 0, tall = gap, rowH = 0, x = gap, n = 0;
            List<int[]> at = new ArrayList<>();
            for (Object[] o : items) {
                if ((Boolean) o[3]) n--;
                else if (n > 0 && n % cols == 0) {
                    tall += rowH + gap;
                    x = gap;
                    rowH = 0;
                }
                at.add(new int[]{x, tall});
                x += (Integer) o[1] + gap;
                wide = Math.max(wide, x);
                rowH = Math.max(rowH, (Integer) o[2]);
                n++;
            }
            tall += rowH + gap;
            Bitmap b = Bitmap.createBitmap(Math.round(wide * d * k), Math.round(tall * d * k), Bitmap.Config.ARGB_8888);
            Canvas cv = new Canvas(b);
            Paint p = new Paint();
            p.setShader(new LinearGradient(0, 0, b.getWidth() * .3f, b.getHeight(), new int[]{0xFF3A4C7E, 0xFF7284B5, 0xFFCDB2B4}, null, Shader.TileMode.CLAMP));
            cv.drawPaint(p);
            cv.scale(k, k);
            for (int i = 0; i < items.size(); i++) {
                cv.save();
                cv.translate(at.get(i)[0] * d, at.get(i)[1] * d);
                ((View) items.get(i)[0]).draw(cv);
                cv.restore();
            }
            try (FileOutputStream f = new FileOutputStream("build/look/" + name + ".png")) {
                b.compress(Bitmap.CompressFormat.PNG, 100, f);
            }
        }
    }

    @Test
    public void pictures() throws Exception {
        for (String th : new String[]{"dark", "light"}) {
            theme(th);
            int[] lim = WeekWidget.limits(c);
            Sheet s = new Sheet(3);
            for (int wd : new int[]{360, 260}) {
                int nw = wd < 300 ? 250 : 340;
                // morning
                long t = at(7, 10);
                put(t, tData(t), wData(t, null));
                s.add(WeekWidget.views(c, WeekWidget.FULL, nw, t), wd, 170);
                // before the gym
                t = at(17, 20);
                JSONObject d = tData(t).put("kcal", 1500).put("p", 48);
                d.getJSONObject("x").put("got", new JSONArray("[\"b\",\"l\"]"));
                put(t, d, wData(t, null));
                s.add(WeekWidget.views(c, WeekWidget.FULL, nw, t), wd, 170);
                // evening
                t = at(20, 45);
                d = tData(t).put("kcal", 2010).put("p", 74).put("done", true).put("wn", "Push day");
                d.getJSONObject("x").put("got", new JSONArray("[\"b\",\"l\",\"d\"]"));
                put(t, d, wData(t, null).put("n", 3).put("days", new JSONArray("[1,1,1,0,0,0,0]")).put("mins", new JSONArray("[58,47,61,0,0,0,0]")));
                s.add(WeekWidget.views(c, WeekWidget.FULL, nw, t), wd, 170);
                s.add(WeekWidget.views(c, WeekWidget.LOW, nw, t), wd, lim[0]);
                s.add(WeekWidget.views(c, WeekWidget.ROW, nw, t), wd, 68);
                s.add(WeekWidget.views(c, WeekWidget.TALL, nw, t), wd, 226);
            }
            s.save("main-" + th);
            s = new Sheet(3);
            for (int wd : new int[]{360, 260}) {
                int nw = wd < 300 ? 250 : 340;
                long t = at(18, 0);
                put(t, tData(t), wData(t, run(false, "Bench press", "Set 3 of 4", "60 kg × 8")));
                s.add(WeekWidget.views(c, WeekWidget.FULL, nw, t), wd, 170);
                s.add(WeekWidget.views(c, WeekWidget.LOW, nw, t), wd, lim[0]);
                s.add(WeekWidget.views(c, WeekWidget.ROW, nw, t), wd, 68);
                put(t, tData(t), wData(t, run(true, "Incline dumbbell bench press", "Set 12 of 12", "22.5 kg × 12")));
                s.add(WeekWidget.views(c, WeekWidget.FULL, nw, t), wd, 170);
                t = at(17, 20);
                put(t, tData(t), wData(t, null));
                s.add(WeekWidget.views(c, WeekWidget.LOW, nw, t), wd, lim[0]);
                s.add(WeekWidget.views(c, WeekWidget.ROW, nw, t), wd, 68);
                s.add(WeekWidget.views(c, WeekWidget.TALL, nw, t), wd, 226);
                t = at(13, 10);
                JSONObject d = tData(t).put("kcal", 480).put("p", 16);
                d.getJSONObject("x").put("got", new JSONArray("[\"b\"]"));
                put(t, d, wData(t, null));
                s.add(WeekWidget.views(c, WeekWidget.FULL, nw, t), wd, 170);
                t = at(21, 30);
                d = tData(t).put("kcal", 2890).put("p", 118).put("done", true).put("wn", "Push day");
                d.getJSONObject("x").put("got", new JSONArray("[\"b\",\"l\",\"d\"]"));
                put(t, d, wData(t, null));
                s.add(WeekWidget.views(c, WeekWidget.FULL, nw, t), wd, 170);
            }
            s.save("live-" + th);
            // the others
            s = new Sheet(3);
            long t = at(19, 40);
            JSONObject d = tData(t).put("kcal", 2010).put("p", 74).put("done", true).put("wn", "Push day");
            d.getJSONObject("x").put("got", new JSONArray("[\"b\",\"l\"]"));
            put(t, d, wData(t, null).put("n", 3).put("days", new JSONArray("[1,0,1,0,0,0,0]")).put("mins", new JSONArray("[58,0,47,0,0,0,0]")));
            for (int wd : new int[]{360, 260}) {
                int nw = wd < 300 ? 250 : 340;
                s.add(FoodWidget.views(c, FoodWidget.FULL, nw, t), wd, 170);
                s.add(BarsWidget.views(c, BarsWidget.FULL, nw, t), wd, 170);
                s.add(TodayWidget.views(c, TodayWidget.FULL, nw, t), wd, 170);
                s.add(FoodWidget.views(c, FoodWidget.LOW, nw, t), wd, 116);
                s.add(BarsWidget.views(c, BarsWidget.LOW, nw, t), wd, 116);
                s.add(TodayWidget.views(c, TodayWidget.LOW, nw, t), wd, 116);
            }
            s.save("others-" + th);
            s = new Sheet(4);
            s.add(RingWidget.views(c, RingWidget.FULL, t), 170, 170);
            s.add(StreakWidget.views(c, StreakWidget.FULL, t), 170, 170);
            s.add(BodyWidget.views(c, BodyWidget.FULL, t), 170, 170);
            s.add(BodyWidget.views(c, BodyWidget.WIDE, t), 300, 170);
            s.add(RingWidget.views(c, RingWidget.SMALL, t), 110, 110);
            s.add(StreakWidget.views(c, StreakWidget.SMALL, t), 110, 110);
            s.add(BodyWidget.views(c, BodyWidget.TINY, t), 110, 110);
            s.add(BodyWidget.views(c, BodyWidget.WIDE_LOW, t), 300, 116);
            s.add(QuickWidget.views(c, false), 360, 92);
            s.add(QuickWidget.views(c, true), 260, 60);
            s.save("small-" + th);
        }
    }

    // ---------------------------------------------------------------- nothing may be cut
    final StringBuilder report = new StringBuilder();
    final List<String> problems = new ArrayList<>();

    String name(View v) {
        try {
            return v.getId() == View.NO_ID ? v.getClass().getSimpleName() : c.getResources().getResourceEntryName(v.getId());
        } catch (Exception e) {
            return v.getClass().getSimpleName();
        }
    }

    /** How tall (dp) it wants to be at that width when nothing limits it. */
    int wants(RemoteViews rv, int wDp) {
        float d = c.getResources().getDisplayMetrics().density;
        View v = rv.apply(c, new FrameLayout(c));
        v.measure(View.MeasureSpec.makeMeasureSpec(Math.round(wDp * d), View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED));
        return (int) Math.ceil(v.getMeasuredHeight() / d);
    }

    /** Every shown view: words that don't fit, pictures of words shrunk too far, anything over an edge, and buttons too small to tap. */
    void walk(View v, int x, int y, int w, int h, String where, boolean button) {
        if (v.getVisibility() != View.VISIBLE) return;
        float d = c.getResources().getDisplayMetrics().density;
        int l = x + v.getLeft(), t = y + v.getTop(), r = l + v.getWidth(), b = t + v.getHeight();
        String n = name(v);
        if (v.getWidth() > 0 && v.getHeight() > 0 && (b > h + 1 || t < -1 || r > w + 1 || l < -1)) problems.add(where + " " + n + " over the edge by " + Math.round(Math.max(Math.max(b - h, -t), Math.max(r - w, -l)) / d) + "dp");
        boolean tap = v.hasOnClickListeners() && !n.endsWith("_root");
        if (tap && (v.getWidth() < 44 * d - 1 || v.getHeight() < 44 * d - 1) && !n.startsWith("q_")) problems.add(where + " " + n + " is " + Math.round(v.getWidth() / d) + " x " + Math.round(v.getHeight() / d) + "dp to tap");
        if (tap && (v.getContentDescription() == null || v.getContentDescription().length() == 0)) problems.add(where + " " + n + " has no words for TalkBack");
        if (v instanceof ImageView && n.matches("g_title|t_word|y_title")) {
            android.graphics.drawable.Drawable k = ((ImageView) v).getDrawable();
            if (k == null) problems.add(where + " " + n + " has no picture");
            else if (v.getWidth() < k.getIntrinsicWidth() * .97f) problems.add(where + " " + n + " shrunk to " + Math.round(100f * v.getWidth() / k.getIntrinsicWidth()) + "%");
            if (v.getContentDescription() == null) problems.add(where + " " + n + " has no words for TalkBack");
        }
        if (v instanceof TextView) {
            TextView q = (TextView) v;
            String s = q.getText().toString();
            android.text.Layout a = q.getLayout();
            if (!s.isEmpty() && a != null) {
                int last = Math.max(0, Math.min(a.getLineCount(), q.getMaxLines()) - 1);
                boolean ell = a.getEllipsisCount(last) > 0;
                if (s.endsWith("…")) report.append("   note: ").append(where).append(" ").append(n).append(" says \"").append(s).append("\"\n");
                if (ell) {
                    String what = where + " " + n + " \"" + s + "\" shortened at " + Math.round(q.getWidth() / d) + "dp";
                    if (button || n.matches("[a-z]_k.*|t_kcal|t_prot|f_kcal|f_prot|f_kcalt|f_prott|b_strt|s_foot|y_l[0-2][np]|g_aim")) problems.add(what);
                    else report.append("   note: ").append(what).append('\n');
                }
                if (q.getHeight() + 1 < a.getLineBottom(last) + q.getTotalPaddingTop() + q.getTotalPaddingBottom()) problems.add(where + " " + n + " \"" + s + "\" squeezed in height");
            }
        }
        if (v instanceof ViewGroup) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) walk(((ViewGroup) v).getChildAt(i), l, t, w, h, where, button || tap);
    }

    void check(String what, RemoteViews rv, int wDp, int hDp) {
        float d = c.getResources().getDisplayMetrics().density;
        ViewGroup host = (ViewGroup) lay(rv, wDp, hDp);
        walk(host.getChildAt(0), 0, 0, Math.round(wDp * d), Math.round(hDp * d), what + " @" + wDp + "x" + hDp, false);
        // the rings and the body of these shrink to the room there is, so only what hangs over counts for them
        boolean shrinks = what.contains(" ring") || what.contains(" streak") || what.contains(" recovery") || host.findViewById(R.id.g_fig) != null;
        int need = shrinks ? 0 : wants(rv, wDp);
        if (need > hDp) problems.add(what + " @" + wDp + " needs " + need + "dp, has " + hDp);
    }

    interface State { void set() throws Exception; }

    void main(String what, long t) {
        int[] lim = WeekWidget.limits(c);
        for (int w : new int[]{250, 280, 299, 300, 330, 360, 400}) {
            int nw = w < 300 ? 250 : w < 340 ? 300 : 340;
            check(what + " row", WeekWidget.views(c, WeekWidget.ROW, nw, t), w, 54);
            check(what + " low", WeekWidget.views(c, WeekWidget.LOW, nw, t), w, lim[0]);
            check(what + " full", WeekWidget.views(c, WeekWidget.FULL, nw, t), w, lim[1]);
            check(what + " tall", WeekWidget.views(c, WeekWidget.TALL, nw, t), w, lim[2]);
        }
    }

    void others(String what, long t) {
        float fs = WStyle.fontScale(c);
        for (int w : new int[]{250, 299, 300, 360, 400}) {
            int nw = w < 300 ? 250 : w < 340 ? 300 : 340;
            check(what + " food low", FoodWidget.views(c, FoodWidget.LOW, nw, t), w, Math.round(110 * Math.max(1, fs * .97f)));
            check(what + " food", FoodWidget.views(c, FoodWidget.FULL, nw, t), w, FoodWidget.fullFrom(c));
            check(what + " week low", BarsWidget.views(c, BarsWidget.LOW, nw, t), w, 110);
            check(what + " week", BarsWidget.views(c, BarsWidget.FULL, nw, t), w, BarsWidget.fullFrom(c));
            check(what + " today low", TodayWidget.views(c, TodayWidget.LOW, nw, t), w, 110);
            check(what + " today", TodayWidget.views(c, TodayWidget.FULL, nw, t), w, TodayWidget.fullFrom(c));
            check(what + " quick low", QuickWidget.views(c, true), w, 50);
            check(what + " quick", QuickWidget.views(c, false), w, QuickWidget.tallFrom(c));
        }
        for (int w : new int[]{110, 150, 180}) {
            check(what + " ring", RingWidget.views(c, RingWidget.FULL, t), w, RingWidget.from(c)[1][1]);
            check(what + " streak", StreakWidget.views(c, StreakWidget.FULL, t), w, StreakWidget.from(c)[1][1]);
            check(what + " recovery", BodyWidget.views(c, w < 150 ? BodyWidget.SLIM : BodyWidget.FULL, t), w, BodyWidget.from(c)[w < 150 ? 1 : 2][1]);
        }
        for (int w : new int[]{280, 300, 400}) {
            check(what + " recovery wide", BodyWidget.views(c, BodyWidget.WIDE, t), w, BodyWidget.from(c)[4][1]);
            check(what + " recovery wide low", BodyWidget.views(c, BodyWidget.WIDE_LOW, t), w, 112);
        }
    }

    void all(String pass) throws Exception {
        for (String th : new String[]{"dark", "light"}) {
            WorkoutNotifier.prefs(c).edit().clear().putString("wTheme", th).commit();
            String k = pass + " " + th;
            // nothing known yet: a new install
            main(k + " new", at(9, 0));
            others(k + " new", at(9, 0));
            // each time of the day
            long t = at(7, 10);
            put(t, tData(t), wData(t, null));
            main(k + " morning", t);
            others(k + " morning", t);
            t = at(13, 10);
            put(t, tData(t).put("kcal", 480).put("p", 16), wData(t, null));
            main(k + " lunch", t);
            t = at(17, 20);
            put(t, tData(t).put("kcal", 1480).put("p", 46), wData(t, null));
            main(k + " gym", t);
            JSONObject d = tData(t);          // a long name
            for (java.util.Iterator<String> i = d.getJSONObject("plan").keys(); i.hasNext(); ) d.getJSONObject("plan").getJSONObject(i.next()).put("w", "Upper body strength A");
            put(t, d, wData(t, null));
            main(k + " gym long", t);
            others(k + " long", t);
            t = at(20, 45);
            d = tData(t).put("kcal", 12010).put("kt", 12960).put("p", 174).put("pt", 212).put("done", true).put("wn", "Upper body strength A");
            d.getJSONObject("x").put("str", 104).put("us", new JSONObject().put("d", new JSONObject("{\"n\":\"Masala dosa, coconut chutney, sambar\",\"kcal\":620,\"p\":31,\"ids\":[]}")));
            put(t, d, wData(t, null));
            main(k + " evening", t);
            others(k + " evening", t);
            WLog.add(c, d.getJSONObject("x").getJSONObject("us").getJSONObject("d"), "d", t);
            main(k + " added", t + 5000);
            others(k + " added", t + 5000);
            WLog.undo(c, t + 6000);
            t = at(22, 0);
            d = tData(t).put("kcal", 2890).put("p", 118).put("done", true).put("wn", "Push day");
            d.getJSONObject("x").put("got", new JSONArray("[\"d\"]"));
            put(t, d, wData(t, null));
            main(k + " done", t);
            // the gym only (food not logged), the week done, and food only
            d = tData(t).put("food", false).put("done", true);
            put(t, d, wData(t, null).put("n", 4));
            main(k + " gym only", t);
            others(k + " gym only", t);
            d = tData(t);
            d.getJSONObject("x").put("gym", false);
            put(t, d, wData(t, null));
            main(k + " food only", t);
            // a workout: running, paused, long, all ticked, and with the page gone
            for (String[] r : new String[][]{{"", "Bench press", "Set 3 of 4", "60 kg × 8"}, {"p", "Bench press", "Set 3 of 4", "60 kg × 8"}, {"", "Incline dumbbell bench press", "Warm-up 2 of 2", "122.5 kg × 12"}}) {
                put(t, tData(t), wData(t, run(r[0].equals("p"), r[1], r[2], r[3])));
                main(k + " training" + r[0] + " " + r[1], t);
            }
            WorkoutNotifier.prefs(c).edit().putBoolean("wOpenOnly", true).commit();
            main(k + " open only", t);
            WorkoutNotifier.prefs(c).edit().putBoolean("wOpenOnly", false).commit();
        }
    }

    @Test
    public void nothingIsCutOff() throws Exception {
        all("text 1");
        RuntimeEnvironment.setFontScale(1.3f);
        all("text 1.3");
        RuntimeEnvironment.setFontScale(1f);
        report.append("\n").append(problems.size()).append(" problems\n");
        for (String p : problems) report.append(p).append('\n');
        java.nio.file.Files.write(new File("build/look-fit.txt").toPath(), report.toString().getBytes("UTF-8"));
        assertTrue(problems.size() + " problems, see build/look-fit.txt; first: " + (problems.isEmpty() ? "" : problems.get(0)), problems.isEmpty());
    }

    // ---------------------------------------------------------------- what the GymDay widget says, hour by hour
    Face at(int h, int min, JSONObject d, JSONObject w) {
        long t = at(h, min);
        WorkoutNotifier.prefs(c).edit().putString("tData", d.toString()).putString("wData", w.toString()).commit();
        return Face.now(c, t);
    }

    static void says(Face f, int kind, String kicker, String title, String sub) {
        assertEquals(title, f.title);
        assertEquals(kicker, f.kicker);
        assertEquals(sub, f.sub);
        assertEquals(kind, f.kind);
    }

    @Test
    public void itSaysTheOneNextThing() throws Exception {
        long day = at(12, 0);
        JSONObject w = wData(day, null);
        // the morning: how ready, the sleep, the workout, and the usual breakfast in one tap
        Face f = at(7, 10, tData(day), w);
        says(f, Face.READY, "Good morning", "Go heavy today", "7 h 10 asleep · Push day");
        assertEquals("84", f.num);
        assertEquals("Idli, sambar", f.log.optString("n"));
        assertEquals("b", f.meal);
        // breakfast logged: nothing to add in one tap any more
        JSONObject d = tData(day);
        d.getJSONObject("x").put("got", new JSONArray("[\"b\"]"));
        assertNull(at(7, 10, d, w).log);
        // the morning before GymDay was opened: yesterday's readiness is not today's
        d = tData(day).put("day", day(day, -1));
        says(at(7, 10, d, w), Face.READY, "Good morning", "Push day", "Open for your readiness");
        // someone who trains at seven: the workout, not the readiness
        d = tData(day);
        d.getJSONObject("x").put("at", 430);
        says(at(6, 40, d, w), Face.GYM, "Today’s workout", "Push day", "6 exercises · about 55 min");
        // lunch, when the gym is hours away; then the workout
        d = tData(day).put("kcal", 480).put("p", 16);
        d.getJSONObject("x").put("got", new JSONArray("[\"b\"]"));
        f = at(13, 10, d, w);
        says(f, Face.FOOD, "Lunch", "Log your lunch", "16 of 112 g protein");
        assertEquals("2,480", f.num);
        assertEquals("Rice, dal, curd", f.log.optString("n"));
        f = at(17, 0, d, w);
        says(f, Face.GYM, "Today’s workout", "Push day", "6 exercises · about 55 min");
        assertEquals("d1", f.day);
        assertTrue(f.start);
        assertEquals(3, f.lit.optInt("midChest"));
        // without a weekly plan: the day that comes next
        d = tData(day);
        for (java.util.Iterator<String> i = d.getJSONObject("plan").keys(); i.hasNext(); ) d.getJSONObject("plan").getJSONObject(i.next()).put("w", "").put("up", "Legs").remove("id");
        d.getJSONObject("x").put("nx", "d3");
        f = at(17, 0, d, w);
        says(f, Face.GYM, "Your next workout", "Legs", "5 exercises · about 65 min");
        assertEquals("d3", f.day);
        // trained: what is left of the day, and the next workout
        d = tData(day).put("kcal", 1500).put("p", 48).put("done", true).put("wn", "Push day");
        says(at(18, 30, d, w), Face.FOOD, "Push day, done", "64 g protein to go", "Legs on Friday");
        // the evening: the protein still to go, and a food of theirs that covers it
        d.put("kcal", 2010).put("p", 74).getJSONObject("x").put("got", new JSONArray("[\"b\",\"l\",\"d\"]"));
        f = at(20, 45, d, w);
        says(f, Face.PROTEIN, "This evening", "Finish your protein", "74 of 112 g · 950 kcal left");
        assertEquals("38", f.num);
        assertEquals("Paneer, 150 g", f.log.optString("n"));
        // little left to eat: the leaner one
        d.put("kcal", 2800);
        assertEquals("Whey, 1 scoop", at(20, 45, d, w).log.optString("n"));
        // all done, past midnight too (that is still the evening)
        d.put("kcal", 2890).put("p", 118);
        says(at(22, 0, d, w), Face.DONE, "This evening", "All done today", "Legs on Friday");
        // nothing logged all day
        d.put("kcal", 0).put("p", 0);
        says(at(21, 0, d, w), Face.FOOD, "This evening", "Log today’s food", "Nothing logged yet today");
        // a rest day
        w = wData(day, null);
        d = tData(day).put("kcal", 900).put("p", 40);
        d.getJSONObject("plan").getJSONObject(day(day, 0)).put("w", "").put("id", "");
        d.getJSONObject("x").put("got", new JSONArray("[\"b\",\"l\"]"));
        says(at(16, 0, d, w), Face.FOOD, "Rest day", "72 g protein to go", "Legs on Friday");
        says(at(7, 0, d, w), Face.READY, "Good morning", "Rest day today", "7 h 10 asleep · Legs on Friday");
        // food not logged: the workout, then the week
        d = tData(day).put("food", false).put("done", true).put("wn", "Push day");
        f = at(18, 30, d, w);
        says(f, Face.WEEK, "Push day, done", "Legs on Friday", "6 weeks in a row");
        assertEquals("2", f.num);
        assertEquals("/4", f.unit);
        assertFalse(f.food);
        // a workout running wins over everything
        assertEquals(Face.LIVE, at(20, 45, tData(day), wData(day, run(false, "Bench press", "Set 3 of 4", "60 kg × 8"))).kind);
        // nothing known at all
        WorkoutNotifier.prefs(c).edit().clear().commit();
        for (int h = 0; h < 24; h++) {
            f = Face.now(c, at(h, 30));
            assertTrue("at " + h, f.title.length() > 0 && f.kicker.length() > 0);
        }
    }

    @Test
    public void itIsDrawnAgainWhenTheHourChanges() throws Exception {
        long day = at(12, 0);
        WorkoutNotifier.prefs(c).edit().putString("tData", tData(day).toString()).commit();          // the usual start is 17:40
        assertEquals(at(11, 0), Face.nextChange(c, at(7, 0)));
        assertEquals(at(12, 0), Face.nextChange(c, at(11, 0)));
        assertEquals(at(16, 25), Face.nextChange(c, at(15, 40)));
        assertEquals(at(19, 30), Face.nextChange(c, at(19, 0)));
        assertEquals(at(0, 1) + Brief.DAY, Face.nextChange(c, at(23, 0)));
        assertEquals(at(4, 0), Face.nextChange(c, at(1, 0)));
    }

    // ---------------------------------------------------------------- logging in one tap
    @Test
    public void oneTapIsKeptCountedAndCanBeUndone() throws Exception {
        long now = System.currentTimeMillis();
        String today = Nudges.dayKey(now);
        WorkoutNotifier.prefs(c).edit().putString("tData", new JSONObject().put("day", today).put("food", true).put("kcal", 1000).put("kt", 2960).put("p", 40).put("pt", 112).toString())
                .putString("fData", "{\"day\":\"" + today + "\",\"kcal\":1000,\"kt\":2960,\"p\":40,\"pt\":112}").commit();
        JSONObject sug = new JSONObject("{\"n\":\"Paneer, 150 g\",\"s\":\"Paneer\",\"kcal\":398,\"p\":27,\"ids\":[\"e1\"]}");
        android.content.Intent tap = org.robolectric.Shadows.shadowOf(WLog.adds(c, sug, "d", 71)).getSavedIntent();
        new ActionReceiver().onReceive(c, tap);
        new ActionReceiver().onReceive(c, tap);          // a double press is one tap
        JSONObject w = new JSONObject(WLog.waiting(c));
        assertEquals(1, w.getJSONArray("add").length());
        JSONObject one = w.getJSONArray("add").getJSONObject(0);
        assertEquals("Paneer, 150 g", one.getString("n"));
        assertEquals("d", one.getString("m"));
        assertEquals(today, one.getString("day"));
        assertEquals("e1", one.getJSONArray("ids").getString(0));
        assertTrue(Math.abs(one.getLong("t") - now) < 20000);
        // counted at once, on every widget
        assertEquals(1398, new Face.Day(c, now).kcal, .01);
        assertEquals(67, new Face.Day(c, now).p, .01);
        assertTrue(new Face.Day(c, now).got("d"));
        View v = lay(FoodWidget.views(c, FoodWidget.FULL, 340, System.currentTimeMillis()), 360, 170);
        assertEquals("1,398", ((TextView) v.findViewById(R.id.f_kcal)).getText().toString());
        assertEquals("Undo", ((TextView) v.findViewById(R.id.f_addt)).getText().toString());
        // the page takes it over: from here it is in the page's numbers
        String id = one.getString("id");
        WLog.done(c, new JSONArray().put(id));
        assertEquals("", WLog.waiting(c));
        assertEquals(0, WLog.sums(c, now)[0], .01);
        // undone after that: the page has to take it out, and until then it is not counted
        assertNotNull(WLog.last(c, System.currentTimeMillis()));
        new ActionReceiver().onReceive(c, org.robolectric.Shadows.shadowOf(WLog.undoes(c, 72)).getSavedIntent());
        w = new JSONObject(WLog.waiting(c));
        assertEquals(id, w.getJSONArray("undo").getString(0));
        assertEquals(-398, WLog.sums(c, now)[0], .01);
        WLog.done(c, new JSONArray().put(id));
        assertEquals("", WLog.waiting(c));
        assertNull(WLog.last(c, System.currentTimeMillis()));
        assertFalse(WLog.undo(c, System.currentTimeMillis()));
        // undone before the page heard of it: as if it had not been
        long t = System.currentTimeMillis() + 5000;
        WLog.add(c, sug, "d", t);
        assertTrue(WLog.undo(c, t + 1000));
        assertEquals("", WLog.waiting(c));
        // Undo is gone after ten minutes, and the next day
        WLog.add(c, sug, "d", t + 9000);
        assertNotNull(WLog.last(c, t + 9000 + 9 * 60000));
        assertNull(WLog.last(c, t + 9000 + 11 * 60000));
        // rubbish from outside does nothing
        new ActionReceiver().onReceive(c, new android.content.Intent(WLog.ACT_ADD).putExtra("sug", "nonsense"));
        new ActionReceiver().onReceive(c, new android.content.Intent(WLog.ACT_ADD));
    }

    // ---------------------------------------------------------------- light and dark
    void themes(boolean phoneDark) throws Exception {
        long now = at(7, 10);
        for (String th : new String[]{"auto", "light", "dark"}) {
            WorkoutNotifier.prefs(c).edit().clear().putString("wTheme", th).commit();
            put(now, tData(now), wData(now, null));
            boolean dark = th.equals("dark") || (th.equals("auto") && phoneDark);
            RemoteViews[] all = {WeekWidget.views(c, WeekWidget.FULL, 340, now), TodayWidget.views(c, TodayWidget.FULL, 340, now), FoodWidget.views(c, FoodWidget.FULL, 340, now), BarsWidget.views(c, BarsWidget.FULL, 340, now),
                    RingWidget.views(c, RingWidget.FULL, now), StreakWidget.views(c, StreakWidget.FULL, now), BodyWidget.views(c, BodyWidget.FULL, now), BodyWidget.views(c, BodyWidget.WIDE, now)};
            int[][] two = {{R.id.g_ring, R.id.g_ringd}, {R.id.t_ring, R.id.t_ringd}, {R.id.f_ring, R.id.f_ringd}, {R.id.b_bars, R.id.b_barsd}, {R.id.r_pic, R.id.r_picd}, {R.id.s_pic, R.id.s_picd}, {R.id.y_fig, R.id.y_figd}, {R.id.y_fig, R.id.y_figd}};
            for (int i = 0; i < all.length; i++) {
                View v = all[i].apply(c, new FrameLayout(c));
                ImageView l = v.findViewById(two[i][0]), k = v.findViewById(two[i][1]);
                assertEquals(th + " " + i, dark ? View.GONE : View.VISIBLE, l.getVisibility());
                assertEquals(th + " " + i, dark ? View.VISIBLE : View.GONE, k.getVisibility());
                assertNotNull(th + " " + i, (dark ? k : l).getDrawable());
            }
            View v = all[0].apply(c, new FrameLayout(c));
            assertEquals(th, dark ? 0xFFB4C3DE : 0xFF51617F, ((TextView) v.findViewById(R.id.g_sub)).getCurrentTextColor());
        }
    }

    @Test
    public void followsGymDaysThemeInTheDay() throws Exception {
        themes(false);
    }

    @Test
    @Config(qualifiers = "+night")
    public void followsGymDaysThemeAtNight() throws Exception {
        themes(true);
    }

    // ---------------------------------------------------------------- 1.69: one meaning for each colour, as on the page
    /** The colour a ring is drawn in, read off its picture (its middle line, just right of the top). */
    private static int inkOf(android.graphics.Bitmap b, float room, float w, float d) {
        return b.getPixel(Math.round((b.getWidth() / 2f) + 3 * d), Math.round((room + w / 2) * d));
    }

    private static void near(String what, int want, int got) {
        for (int k = 0; k <= 16; k += 8) assertTrue(what + ": " + Integer.toHexString(got) + " for " + Integer.toHexString(want), Math.abs(((want >> k) & 255) - ((got >> k) & 255)) <= 6);
    }

    @Test
    public void oneMeaningForEachColour() throws Exception {
        // the page's own lines (nav166.js TONE): reach, kcal, ready
        org.junit.Assert.assertSame(Look.GO, Look.reach(74, 112));
        org.junit.Assert.assertSame(Look.OK, Look.reach(112, 112));
        org.junit.Assert.assertSame(Look.GO, Look.reach(3, 0));
        org.junit.Assert.assertSame(Look.GO, Look.kcal(2010, 2960));
        org.junit.Assert.assertSame(Look.OK, Look.kcal(2670, 2960));
        org.junit.Assert.assertSame(Look.OK, Look.kcal(3250, 2960));
        org.junit.Assert.assertSame(Look.WARN, Look.kcal(3300, 2960));
        org.junit.Assert.assertSame(Look.GO, Look.kcal(900, 0));
        int[][] want = {{84, 0}, {80, 0}, {79, 1}, {60, 1}, {59, 2}, {40, 2}, {39, 3}, {0, 3}};
        int[][] tone = {Look.OK, Look.GO, Look.WARN, Look.BAD};
        for (int[] x : want) org.junit.Assert.assertSame("readiness " + x[0], tone[x[1]], Look.ready(x[0]));
        // and that is what is drawn, on the dark glass and on the white one
        float d = Look.density(c);
        for (boolean dark : new boolean[]{true, false}) for (int[] g : tone) near("a ring, dark " + dark, Look.on(g, dark)[0], inkOf(Look.ringOf(c, dark, 104, 10, 1, g, "", "", ""), Look.ROOM, 10, d));
        for (boolean dark : new boolean[]{true, false}) near("the outer food ring, dark " + dark, Look.on(Look.WARN, dark)[0], inkOf(Look.foodRings(c, dark, 116, 1, 1, true, "", "", Look.WARN, Look.OK), Look.ROOM, 116 * .078f, d));
        // the widget through the day: readiness by its advice, the week green when its goal is reached, calories by the target
        long m = at(8, 0), noon = at(13, 0), eve = at(21, 0);
        JSONObject t = tData(m);
        put(t, wData(m, null));
        org.junit.Assert.assertSame("84 ready", Look.OK, Face.now(c, m).g);
        put(t.put("ready", 52), wData(m, null));
        org.junit.Assert.assertSame("52 ready", Look.WARN, Face.now(c, m).g);
        put(tData(m).put("ready", 31), wData(m, null));
        org.junit.Assert.assertSame("31 ready", Look.BAD, Face.now(c, m).g);
        put(tData(eve).put("kcal", 2010).put("p", 74), wData(eve, null));
        org.junit.Assert.assertSame("38 g protein to go", Look.GO, Face.now(c, eve).g);
        put(tData(eve).put("kcal", 2900).put("p", 118).put("wn", "Push day"), wData(eve, null).put("n", 4).put("goal", 4));
        org.junit.Assert.assertSame("all done", Look.OK, Face.now(c, eve).g);
        assertTrue("the face says 84 is readiness", noon > m);
    }

    private void put(JSONObject t, JSONObject w) {
        WorkoutNotifier.prefs(c).edit().clear().putString("tData", t.toString()).putString("wData", w.toString()).commit();
    }

    // ---------------------------------------------------------------- recovery (from 1.61)
    @Test
    public void recoveryRisesWithTheHours() throws Exception {
        assertEquals(30, BodyWidget.pctNow(30, 40, 0));
        assertEquals(65, BodyWidget.pctNow(30, 40, 20));         // half way: 30 + 70 / 2 = 65
        assertEquals(100, BodyWidget.pctNow(30, 40, 40));
        assertEquals(55, BodyWidget.pctNow(55, 0, 10));          // no hours left known: as it was
        assertEquals(35, BodyWidget.pctNow(33, 0, 0));           // steps of 5, as GymDay shows
        // the Recovery page's own colours and limits
        assertEquals(BodyWidget.READY, BodyWidget.state(100));
        assertEquals(BodyWidget.ALMOST, BodyWidget.state(95));
        assertEquals(BodyWidget.ALMOST, BodyWidget.state(65));
        assertEquals(BodyWidget.HALF, BodyWidget.state(60));
        assertEquals(BodyWidget.HALF, BodyWidget.state(35));
        assertEquals(BodyWidget.REST, BodyWidget.state(30));
        long now = at(17, 0);
        JSONObject w = wData(now, null), r = new JSONObject(rData(now));
        assertEquals("Ready for Push day", BodyWidget.foot(r, w, now, false));
        assertEquals("Training: Push day", BodyWidget.foot(r, wData(now, run(false, "Bench press", "Set 1 of 4", "60 kg × 8")), now, false));
        r.getJSONObject("dr").put("d1", new JSONArray("[70,30,\"Push day\"]"));
        assertEquals("Push day almost ready", BodyWidget.foot(r, w, now, false));
        r.getJSONObject("dr").put("d1", new JSONArray("[40,30,\"Push day\"]"));
        assertEquals("Push day needs rest", BodyWidget.foot(r, w, now, false));
        assertEquals("Rest day today", BodyWidget.foot(r, w, now + Brief.DAY, false));
        // every part of the figure has a muscle group, so none stays grey
        java.util.Map<String, Integer> all = new java.util.HashMap<>();
        for (String g : BodyWidget.GROUPS) all.put(g, 100);
        JSONObject body = new JSONObject(new java.util.Scanner(c.getResources().openRawResource(R.raw.look_body), "UTF-8").useDelimiter("\\A").next());
        for (String s : new String[]{"m", "f"}) for (String v : new String[]{"f", "b"}) {
            JSONArray parts = body.getJSONObject(s).getJSONObject(v).getJSONArray("parts");
            for (int i = 0; i < parts.length(); i++) assertNotNull(parts.getJSONArray(i).getString(0), BodyWidget.paints(all, true).of(parts.getJSONArray(i).getString(0)));
        }
    }

    @Test
    public void theLooksArePickedAsAndroid12Does() {
        int[][] from = {{40, 40}, {100, 130}, {150, 176}};
        assertEquals(2, WStyle.pickLook(180, 180, from));
        assertEquals(1, WStyle.pickLook(140, 180, from));
        assertEquals(0, WStyle.pickLook(180, 120, from));
        assertEquals(0, WStyle.pickLook(30, 30, from));          // nothing fits: the smallest
        assertEquals(2, WStyle.pickLook(0, 0, from));            // not known: the biggest
        int[][] g = WStyle.grid(WeekWidget.WIDTHS, new int[]{40, 122, 148, 204});
        assertEquals(12, g.length);
        assertEquals(2 * 3 + 2, WStyle.pickLook(360, 180, g));       // four columns, two rows: FULL for the widest
        assertEquals(1 * 3 + 0, WStyle.pickLook(270, 130, g));
        assertEquals(3 * 3 + 1, WStyle.pickLook(320, 260, g));
        assertEquals(0, WStyle.pickLook(200, 60, g));
    }

    /** The page's own data (test resources page166, made by new166/t_out.js from the simulator's sample log), as the widgets draw it. */
    @Test
    public void thePagesOwnData() throws Exception {
        android.content.SharedPreferences.Editor e = WorkoutNotifier.prefs(c).edit();
        JSONObject d = null;
        for (String k : new String[]{"tData", "wData", "rData", "fData"}) {
            java.io.InputStream in = getClass().getResourceAsStream("/page166/" + k + ".json");
            assertNotNull(k, in);
            String s = new java.util.Scanner(in, "UTF-8").useDelimiter("\\A").next();
            if (k.equals("tData")) d = new JSONObject(s);
            e.putString(k, s);
        }
        e.putString("wTheme", "dark").commit();
        Calendar t = Calendar.getInstance();
        t.setTime(new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).parse(d.getString("day")));
        long day0 = t.getTimeInMillis();
        Sheet s = new Sheet(3);
        for (double h : new double[]{7.2, 13.2, 17.5, 21}) s.add(WeekWidget.views(c, WeekWidget.FULL, 340, day0 + (long) (h * 3600000)), 360, 170);
        s.add(FoodWidget.views(c, FoodWidget.FULL, 340, day0 + 9 * 3600000L), 360, 170);
        s.add(TodayWidget.views(c, TodayWidget.FULL, 340, day0 + 9 * 3600000L), 360, 170);
        s.add(BarsWidget.views(c, BarsWidget.FULL, 340, day0 + 9 * 3600000L), 360, 170);
        s.add(BodyWidget.views(c, BodyWidget.WIDE, day0 + 23 * 3600000L), 300, 170);
        // the next morning, GymDay not opened yet
        s.add(WeekWidget.views(c, WeekWidget.FULL, 340, day0 + Brief.DAY + 8 * 3600000L), 360, 170);
        s.save("page");
    }

    /** The phone refuses a widget whose pictures weigh more than one and a half screens (all its looks together). */
    @Test
    public void thePicturesAreNotTooHeavy() throws Exception {
        long t = at(17, 20);
        WorkoutNotifier.prefs(c).edit().putString("wTheme", "auto").commit();          // Auto sends the light and the dark ones
        put(t, tData(t), wData(t, null));
        android.util.DisplayMetrics m = c.getResources().getDisplayMetrics();
        int most = (int) (6L * m.widthPixels * m.heightPixels);
        StringBuilder s = new StringBuilder();
        for (int hour : new int[]{7, 13, 17, 21}) {
            WeekWidget.Kit k = new WeekWidget.Kit(c, at(hour, 20));
            java.util.Map<android.util.SizeF, RemoteViews> all = new java.util.HashMap<>();
            int[][] from = WStyle.grid(WeekWidget.WIDTHS, new int[]{40, 122, 148, 204});
            for (int i = 0; i < from.length; i++) all.put(new android.util.SizeF(from[i][0], from[i][1]), k.view(i / 3, WeekWidget.WIDTHS[i % 3]));
            int w = NotesTest.weight(new RemoteViews(all));
            s.append(hour).append(":20 ").append(w / 1024).append(" KB of ").append(most / 1024).append("; ");
            assertTrue(s.toString(), w < most * .8);
        }
        WStyle.Pics p = new WStyle.Pics();
        java.util.Map<android.util.SizeF, RemoteViews> all = new java.util.HashMap<>();
        int[][] from = BodyWidget.from(c);
        for (int i = 0; i < from.length; i++) all.put(new android.util.SizeF(from[i][0], from[i][1]), BodyWidget.views(c, i, t, p));
        int w = NotesTest.weight(new RemoteViews(all));
        s.append("recovery ").append(w / 1024).append(" KB");
        assertTrue(s.toString(), w < most * .8);
        java.nio.file.Files.write(new File("build/look-weight.txt").toPath(), s.toString().getBytes("UTF-8"));
    }

    /** One picture of them all, to look at. */
    @Test
    public void forTheOwner() throws Exception {
        for (String th : new String[]{"dark", "light"}) {
            theme(th);
            long t1 = at(7, 10), t2 = at(17, 20), t3 = at(20, 45);
            JSONObject eve = tData(t3).put("kcal", 2010).put("p", 74).put("done", true).put("wn", "Push day"), eve2 = new JSONObject(eve.toString());
            eve.getJSONObject("x").put("got", new JSONArray("[\"b\",\"l\",\"d\"]"));
            eve2.getJSONObject("x").put("got", new JSONArray("[\"b\",\"l\"]"));
            JSONObject w = wData(t3, null).put("n", 3).put("days", new JSONArray("[1,1,1,0,0,0,0]")).put("mins", new JSONArray("[58,47,61,0,0,0,0]"));
            Sheet s = new Sheet(2);
            put(t1, tData(t1), wData(t1, null));
            s.add(WeekWidget.views(c, WeekWidget.FULL, 340, t1), 360, 170);
            put(t3, eve2, w);
            s.add(FoodWidget.views(c, FoodWidget.FULL, 340, t3), 360, 170);
            put(t2, tData(t2), wData(t2, null));
            s.add(WeekWidget.views(c, WeekWidget.FULL, 340, t2), 360, 170);
            put(t3, eve2, w);
            s.add(BarsWidget.views(c, BarsWidget.FULL, 340, t3), 360, 170);
            put(t2, tData(t2), wData(t2, run(false, "Bench press", "Set 3 of 4", "60 kg × 8")));
            s.add(WeekWidget.views(c, WeekWidget.FULL, 340, t2), 360, 170);
            put(t2, tData(t2), wData(t2, null));
            s.add(BodyWidget.views(c, BodyWidget.WIDE, t2), 360, 170);
            put(t3, eve, w);
            s.add(WeekWidget.views(c, WeekWidget.FULL, 340, t3), 360, 170);
            s.add(RingWidget.views(c, RingWidget.FULL, t3), 172, 170);
            s.add(null, 0, 0);          // the streak beside it, in the same row
            s.add(StreakWidget.views(c, StreakWidget.FULL, t3), 172, 170);
            s.save("owner-" + th);
        }
    }

    /** One widget on its own, on nothing, for the phone's list of widgets (tools/previews.py makes them webp). */
    private void one(String name, RemoteViews v, int w, int h) throws Exception {
        View view = (View) lay(v, w, h);
        float k = .72f;          // about twice a dp: sharp in the list, small in the app
        Bitmap b = Bitmap.createBitmap(Math.round(view.getWidth() * k), Math.round(view.getHeight() * k), Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        cv.scale(k, k);
        view.draw(cv);
        try (FileOutputStream f = new FileOutputStream("build/look/prev_" + name + ".png")) {
            b.compress(Bitmap.CompressFormat.PNG, 100, f);
        }
    }

    /** The pictures in the phone's list of widgets, drawn by the widgets themselves (a sample day). */
    @Test
    public void forTheList() throws Exception {
        theme("dark");
        long t2 = at(17, 20), t3 = at(20, 45);
        JSONObject eve = tData(t3).put("kcal", 2010).put("p", 74).put("done", true).put("wn", "Push day");
        eve.getJSONObject("x").put("got", new JSONArray("[\"b\",\"l\"]"));
        JSONObject w = wData(t3, null).put("n", 3).put("days", new JSONArray("[1,1,1,0,0,0,0]")).put("mins", new JSONArray("[58,47,61,0,0,0,0]"));
        put(t2, tData(t2), wData(t2, null));
        one("main", WeekWidget.views(c, WeekWidget.FULL, 340, t2), 360, 170);
        put(t2, tData(t2).put("kcal", 1640).put("p", 62), wData(t2, null));
        one("today", TodayWidget.views(c, TodayWidget.FULL, 340, t2), 360, 170);
        one("body", BodyWidget.views(c, BodyWidget.WIDE, t2), 360, 170);
        one("quick", QuickWidget.views(c, false), 360, 76);
        put(t3, eve, w);
        one("food", FoodWidget.views(c, FoodWidget.FULL, 340, t3), 360, 170);
        one("bars", BarsWidget.views(c, BarsWidget.FULL, 340, t3), 360, 170);
        one("ring", RingWidget.views(c, RingWidget.FULL, t3), 172, 170);
        one("streak", StreakWidget.views(c, StreakWidget.FULL, t3), 172, 170);
    }

    static String textAt(View v, int id) {
        TextView t = v.findViewById(id);
        return t == null || t.getVisibility() != View.VISIBLE ? "" : String.valueOf(t.getText());
    }

    /** 1.71: "You lifted an elephant" on the GymDay widget, on the day of the workout alone, whole at every width and text size. */
    @Test
    public void whatYouLiftedOnTheWidget() throws Exception {
        long t = at(20, 15);
        String[] all = {"You lifted an elephant", "You lifted almost 12 humpback whales", "You lifted a scooter", "You lifted almost an ISRO rocket", "You lifted 11 motorbikes"};
        for (String th : new String[]{"dark", "light"}) {
            theme(th);
            for (float fs : new float[]{.85f, 1f, 1.3f, 2f}) {
                c.getResources().getConfiguration().fontScale = fs;
                for (int w : new int[]{250, 299, 300, 360, 400}) {
                    int nw = w < 300 ? 250 : w < 340 ? 300 : 340;
                    for (String s : all) {
                        put(t, tData(t).put("done", true).put("wn", "Push day").put("wl", s), wData(t, null));
                        RemoteViews rv = TodayWidget.views(c, TodayWidget.FULL, nw, t);
                        check("lifted " + th + " " + fs + " " + s, rv, w, TodayWidget.fullFrom(c));
                        String said = textAt(rv.apply(c, new FrameLayout(c)), R.id.t_next);
                        assertTrue(w + " " + fs + ": " + said, said.startsWith("You lifted ") || said.startsWith("Lifted ") || said.endsWith("…"));
                    }
                }
                c.getResources().getConfiguration().fontScale = 1f;
            }
        }
        assertTrue(String.join("\n", problems), problems.isEmpty());
        theme("dark");
        put(t, tData(t).put("done", true).put("wn", "Push day").put("wl", all[0]), wData(t, null));
        assertEquals("You lifted an elephant", textAt(TodayWidget.views(c, TodayWidget.FULL, 340, t).apply(c, new FrameLayout(c)), R.id.t_next));
        one("lifted", TodayWidget.views(c, TodayWidget.FULL, 340, t), 360, 170);
        // the day after: the plan again, not yesterday's elephant
        long next = t + 12 * 3600000L;
        assertFalse(textAt(TodayWidget.views(c, TodayWidget.FULL, 340, next).apply(c, new FrameLayout(c)), R.id.t_next).contains("elephant"));
        // no workout done, or an app before 1.71: nothing changes
        put(t, tData(t).put("wl", all[0]), wData(t, null));
        assertFalse(textAt(TodayWidget.views(c, TodayWidget.FULL, 340, t).apply(c, new FrameLayout(c)), R.id.t_next).contains("elephant"));
        put(t, tData(t).put("done", true).put("wn", "Push day"), wData(t, null));
        assertTrue(textAt(TodayWidget.views(c, TodayWidget.FULL, 340, t).apply(c, new FrameLayout(c)), R.id.t_next).startsWith("Done"));
    }

    /** 1.71: the evening notification has it on a line of its own. */
    @Test
    public void whatYouLiftedInTheEvening() throws Exception {
        long t = at(20, 30);
        JSONObject d = new JSONObject().put("v", 2).put("day", Nudges.dayKey(t)).put("food", false).put("wn", "Push day").put("wmin", 55).put("wl", "You lifted 2 rhinos");
        assertEquals("Push day · 55 min ✓\nYou lifted 2 rhinos", Wrap.lines(d, t)[1]);
        d.put("food", true).put("nf", 4).put("nm", 2).put("kcal", 1500).put("p", 80);
        assertEquals("2 meals · 1,500 kcal · 80 g protein\nPush day · 55 min ✓\nYou lifted 2 rhinos", Wrap.lines(d, t)[1]);
        d.remove("wl");
        assertEquals("2 meals · 1,500 kcal · 80 g protein\nPush day · 55 min ✓", Wrap.lines(d, t)[1]);
        // written yesterday: today says nothing about it
        assertFalse(String.valueOf(Wrap.lines(d.put("wl", "You lifted 2 rhinos"), t + Brief.DAY)[1]).contains("rhinos"));
    }
}
