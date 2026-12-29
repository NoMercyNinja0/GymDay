package app.gymday;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.RectF;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 1.61: the Recovery widget (2 x 2). 1.66: the new body, the page's own figure from the front and the back, each muscle in the colour the
 * Recovery page gives it (green ready, blue almost, yellow and red still resting), with whether today's day is ready and the most
 * tired muscles; wide, those with their % in a list. The page writes what it knows as JSON in preferences ("rData", native.js recData):
 *   {"t":<when>,"g":[["Chest",80,20.5],...] (each muscle group: % recovered then, hours until fully back),
 *    "dr":{"<day id>":[72,30,"Push day"],...} (each day of the list: % rested then, hours until fully rested, its name),
 *    "nx":"<day id>" (with no weekly plan: the day after the last one trained)}
 * Here each % rises evenly to 100 by its hours (GymDay's estimate does too, for one workout), so the widget stays right as
 * the hours pass without the app being opened. Today's day comes from the weekly plan in "wData" (see WeekWidget).
 * Looks: TINY (the body alone), SLIM and FULL (with the words under it), WIDE_LOW and WIDE (the list beside it).
 */
public class BodyWidget extends AppWidgetProvider {
    static final String[] GROUPS = {"Chest", "Back", "Shoulders", "Biceps", "Triceps", "Forearms", "Core", "Quads", "Hamstrings", "Glutes", "Calves"};
    /** The parts of the figure and the muscle group each belongs to (body.js META). */
    static final String[][] PARTS = {
            {"upperChest", "midChest", "lowerChest", "serratus"}, {"upperTraps", "midTraps", "lowerTraps", "rhomboids", "teres", "latsUpper", "latsLower", "lowerBack", "neck"},
            {"frontDelt", "sideDelt", "rearDelt", "rotatorCuff"}, {"bicepsLong", "bicepsShort", "brachialis"}, {"tricepsLong", "tricepsLat", "tricepsMed"}, {"brachiorad", "foreFlex", "foreExt"},
            {"absUpper", "absLower", "obliques", "hipFlexors"}, {"rectusFem", "vastusLat", "vastusMed", "adductors"}, {"hamsOuter", "hamsInner"}, {"gluteMain", "gluteSide", "abductors"},
            {"gastroMed", "gastroLat", "soleus", "tibialis"}};
    static final int TINY = 0, SLIM = 1, FULL = 2, WIDE_LOW = 3, WIDE = 4;
    static final int READY = 0, ALMOST = 1, HALF = 2, REST = 3;
    // the figure's colours for the four (light in the middle, colour at the edge), as on the Recovery page
    private static final int[][] D = {{0xFF43DB92, 0xFF1C9E62}, {0xFF5AB2FF, 0xFF2470E8}, {0xFFFFC44F, 0xFFDF8F0C}, {0xFFFF7E70, 0xFFD43A33}},
            L = {{0xFF53D69A, 0xFF27A86C}, {0xFF6BB4FF, 0xFF2F78EA}, {0xFFF3AE36, 0xFFCC8100}, {0xFFFF8579, 0xFFDE463E}};

    /** The size (dp: width, height) each look is used from; more height when the phone's text is bigger. */
    static int[][] from(Context c) {
        float fs = WStyle.fontScale(c);
        return new int[][]{{40, 40}, {110, Math.round(126 * fs)}, {150, Math.round(134 * fs)}, {280, 40}, {280, Math.round(140 * fs)}};
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) draw(c, m, id);
        WeekWidget.again(c);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) {
        draw(c, m, id);
    }

    private static void draw(Context c, AppWidgetManager m, int id) {
        try {
            WStyle.Pics k = new WStyle.Pics();
            long now = System.currentTimeMillis();
            WStyle.putSized(c, m, id, look -> views(c, look, now, k), from(c));
        } catch (Throwable ignored) {
        }
    }

    static void refresh(Context c) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            for (int id : m.getAppWidgetIds(new ComponentName(c, BodyWidget.class))) draw(c, m, id);
        } catch (Throwable ignored) {
        }
    }

    static JSONObject data(Context c) {
        try {
            return new JSONObject(c.getSharedPreferences("gymday", Context.MODE_PRIVATE).getString("rData", "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    /** A % from then, the hours it had left then and the hours since: risen evenly to 100 by its hours, in steps of 5 as GymDay shows. */
    static int pctNow(double p0, double left, double since) {
        double p = Math.max(0, Math.min(100, p0));
        if (p < 100 && left > 0 && since > 0) p += (100 - p) * Math.min(1, since / left);
        return (int) Math.max(0, Math.min(100, Math.round(p / 5) * 5));
    }

    /** Each muscle group's % now (GymDay's order); empty when the page has sent nothing yet. */
    static Map<String, Integer> groups(JSONObject r, long now) {
        Map<String, Integer> out = new LinkedHashMap<>();
        JSONArray g = r.optJSONArray("g");
        if (g == null) return out;
        double since = Math.max(0, (now - r.optDouble("t", now)) / 3600000.0);
        for (int i = 0; i < g.length(); i++) {
            JSONArray x = g.optJSONArray(i);
            if (x == null || x.optString(0, "").isEmpty()) continue;
            out.put(x.optString(0), pctNow(x.optDouble(1, 100), x.optDouble(2, 0), since));
        }
        return out;
    }

    /** The colour of a %, with the Recovery page's own limits (progress.js recLevel). */
    static int state(int pct) {
        return pct >= 100 ? READY : pct >= 65 ? ALMOST : pct >= 35 ? HALF : REST;
    }

    static Look.Paints paints(Map<String, Integer> g, boolean dark) {
        final Map<String, int[]> m = new HashMap<>();
        for (int i = 0; i < GROUPS.length; i++) {
            Integer p = g.get(GROUPS[i]);
            if (p == null) continue;
            for (String part : PARTS[i]) m.put(part, (dark ? D : L)[state(p)]);
        }
        return m::get;
    }

    /** The line for the next workout: today's while it is still to do, else the next planned one, else (no plan) the next in the list. */
    static String foot(Face.Day t, JSONObject r, boolean fresh) {
        if (t.w.optJSONObject("w") == null && t.w.optBoolean("sched", false) && (t.done || t.on[t.mon0])) {
            String[] l = t.later();
            JSONObject q = l == null ? null : t.plan(Integer.parseInt(l[2])), dr = r.optJSONObject("dr");
            JSONArray x = q == null || dr == null ? null : dr.optJSONArray(q.optString("id", ""));
            return x != null ? ready(x, r, t.now) : l == null ? "Done today" : l[0] + " " + l[1];
        }
        return foot(r, t.w, t.now, fresh);
    }

    /** The line for today's day: whether the weekly plan's (or with no plan the next in the list) is ready. */
    static String foot(JSONObject r, JSONObject w, long now, boolean fresh) {
        JSONObject run = w.optJSONObject("w");
        if (run != null) return "Training: " + run.optString("title", "Workout");
        String id;
        if (w.optBoolean("sched", false)) {
            Calendar cal = Calendar.getInstance();
            cal.setTimeInMillis(now);
            JSONArray plan = w.optJSONArray("plan");
            JSONObject t = plan == null ? null : plan.optJSONObject(cal.get(Calendar.DAY_OF_WEEK) - 1);
            if (t == null) return "Rest day today";
            id = t.optString("id", "");
            JSONArray x = r.optJSONObject("dr") == null ? null : r.optJSONObject("dr").optJSONArray(id);
            if (x == null) return t.optString("name", "Workout") + " today";
            return ready(x, r, now);
        }
        id = r.optString("nx", "");
        JSONArray x = r.optJSONObject("dr") == null || id.isEmpty() ? null : r.optJSONObject("dr").optJSONArray(id);
        if (x != null) return ready(x, r, now);
        return fresh ? "Ready to train" : "";
    }

    private static String ready(JSONArray x, JSONObject r, long now) {
        double since = Math.max(0, (now - r.optDouble("t", now)) / 3600000.0);
        int p = pctNow(x.optDouble(0, 100), x.optDouble(1, 0), since);
        String name = x.optString(2, "").isEmpty() ? "your workout" : x.optString(2);
        return p >= 85 ? "Ready for " + name : p >= 65 ? name + " almost ready" : name + " needs rest";
    }

    static RemoteViews views(Context c, int look, long now) {
        return views(c, look, now, new WStyle.Pics());
    }

    static RemoteViews views(Context c, int look, long now, WStyle.Pics k) {
        JSONObject r = data(c);
        Face.Day t = new Face.Day(c, now);
        Map<String, Integer> g = groups(r, now);
        boolean known = !g.isEmpty(), wide = look >= WIDE_LOW;
        boolean female = "f".equals(t.x.optString("sex", "m"));
        int mode = WStyle.mode(c);
        float fs = Math.min(1.3f, WStyle.fontScale(c));
        RemoteViews v = new RemoteViews(c.getPackageName(), wide ? WStyle.pick(mode, R.layout.wg_body2, R.layout.wg_body2_l, R.layout.wg_body2_d) : WStyle.pick(mode, R.layout.wg_body, R.layout.wg_body_l, R.layout.wg_body_d));
        Intent go = new Intent(c, Home.class).setAction(MainActivity.ACTION_GO).putExtra("to", "recovery");
        v.setOnClickPendingIntent(R.id.y_root, PendingIntent.getActivity(c, 62, go, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));

        float h = look == TINY ? 136 : look <= FULL ? 112 : look == WIDE_LOW ? 100 : 124, room = look == SLIM ? 83 : look == FULL ? 123 : 280 - 34 - h * .79f;
        k.two(v, mode, R.id.y_fig, R.id.y_figd, "p" + h, d -> pair(c, d, female, h, paints(g, d)));

        // the most tired muscles (under 100%), most tired first
        List<String> tired = new ArrayList<>();
        for (String m : GROUPS) if (g.containsKey(m) && g.get(m) < 100) tired.add(m);
        tired.sort((a, b) -> Integer.compare(g.get(a), g.get(b)));          // a stable sort: GymDay's order among equals
        boolean fresh = known && tired.isEmpty();
        String foot = known ? foot(t, r, fresh) : "", title = !known ? "Recovery" : !foot.isEmpty() ? foot : fresh ? "All fresh" : "Still recovering";
        float ts = (wide ? 18 : 16) * fs;
        // "Ready for Push day" where there is room for it, else the day's name and a word, else the word
        String word = foot.startsWith("Ready for ") ? "Ready" : foot.endsWith("almost ready") ? "Almost ready" : foot.endsWith("needs rest") ? "Needs rest" : title;
        final String head = Look.fitWords(c, ts * .8f, true, room, title, foot.startsWith("Ready for ") ? foot.substring(10) + " ready" : title, word);
        StringBuilder said = new StringBuilder(), few = new StringBuilder();
        for (int i = 0; i < Math.min(3, tired.size()); i++) {
            said.append(i == 0 ? "" : ", ").append(tired.get(i)).append(' ').append(g.get(tired.get(i))).append("% recovered");
            if (i < 2) few.append(i == 0 ? "" : " · ").append(tired.get(i)).append(' ').append(g.get(tired.get(i))).append('%');
        }
        // two muscles while they fit in one line, else the first and how many more
        String two = few.toString(), one = tired.isEmpty() ? "" : tired.get(0) + " " + g.get(tired.get(0)) + "%" + (tired.size() > 1 ? " · " + (tired.size() - 1) + " more" : "");
        two = tired.isEmpty() ? "" : Look.fit(c, 12, false, room, two, one, tired.get(0) + " " + g.get(tired.get(0)) + "%");
        String sub = !known ? Look.fit(c, 12, false, room, "Train to see it here", "Train to see it") : fresh ? Look.fit(c, 12, false, room, "Every muscle is ready", "All ready") : two;
        v.setImageViewBitmap(R.id.y_title, k.get("t" + room, false, d -> Look.words(c, head, ts, true, room)));
        v.setContentDescription(R.id.y_title, title);
        v.setTextViewText(R.id.y_sub, sub);
        v.setContentDescription(wide ? R.id.y_fig : R.id.y_one, "Recovery: " + (!known ? "nothing yet" : fresh ? "every muscle is ready" : said));
        if (!wide) {
            v.setViewVisibility(R.id.y_words, look == TINY ? View.GONE : View.VISIBLE);
            return Tint.dress(c, v, mode, R.id.y_root);
        }
        v.setContentDescription(R.id.y_figd, "Recovery: " + (!known ? "nothing yet" : fresh ? "every muscle is ready" : said));
        int[][] rows = {{R.id.y_l0, R.id.y_l0n, R.id.y_l0p, R.id.y_l0c}, {R.id.y_l1, R.id.y_l1n, R.id.y_l1p, R.id.y_l1c}, {R.id.y_l2, R.id.y_l2n, R.id.y_l2p, R.id.y_l2c}};
        int show = look == WIDE_LOW ? 2 : 3;
        v.setViewVisibility(R.id.y_sub, fresh || !known ? View.VISIBLE : View.GONE);
        for (int i = 0; i < 3; i++) {
            if (i >= show || i >= tired.size()) {
                v.setViewVisibility(rows[i][0], View.GONE);
                continue;
            }
            int pct = g.get(tired.get(i));
            v.setViewVisibility(rows[i][0], View.VISIBLE);
            v.setTextViewText(rows[i][1], tired.get(i));
            v.setTextViewText(rows[i][2], pct + "%");
            v.setImageViewBitmap(rows[i][3], k.get("o" + state(pct), false, d -> dot(c, state(pct))));
        }
        return Tint.dress(c, v, mode, R.id.y_root);
    }

    private static Bitmap dot(Context c, int state) {
        return Look.picture(c, 9, 9, cv -> {
            android.graphics.Paint p = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
            p.setColor(D[state][1]);
            cv.drawCircle(4.5f, 4.5f, 4.5f, p);
        });
    }

    /** The body from the front and the back, h dp high. */
    static Bitmap pair(Context c, boolean dark, boolean female, float h, Look.Paints p) {
        float w = h * 156f / 424f, gap = w * .16f;
        return Look.picture(c, 2 * w + gap, h, cv -> {
            Look.body(cv, c, dark, female, Look.FRONT, new RectF(0, 0, w, h), p, false, false);
            Look.body(cv, c, dark, female, Look.BACK, new RectF(w + gap, 0, 2 * w + gap, h), p, false, false);
        });
    }
}
