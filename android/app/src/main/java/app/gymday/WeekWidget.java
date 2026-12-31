package app.gymday;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.RectF;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The GymDay widget. 1.66 (the new look): it changes with the time of the day and says the one next thing (see Face): how ready you
 * are in the morning, the meal, the workout with Start and its muscles lit, during a workout the set with Tick set and Pause,
 * and in the evening the protein still to go. + adds your usual meal, or a food of yours that covers the protein, in one tap,
 * without opening GymDay (see WLog); Undo takes it back. Tall, the week stands under it.
 *
 * The page writes the week and the running workout as JSON in preferences ("wData"):
 *   {"n":2,"goal":3,"ws":<Monday 00:00 of the week n and days are about>,"days":[1,0,1,0,0,0,0] (Monday first),"mins":[58,0,47,0,0,0,0],
 *    "sched":true,"plan":[null,{"id":"d1","name":"Push day"},...] (Sunday first, null = rest day),"last":"Leg day",
 *    "w": the running workout's card as in WorkoutNotifier, or null}
 * and the day as "tData" (see Brief and Face). The day and the hour are worked out here, so the widget is right even if the app
 * has not been opened since yesterday; it is drawn again at the next moment it may change (Face.nextChange).
 * Four looks by height: ROW (one row: the ring, two lines and one button), LOW, FULL, and TALL with the week; each for three
 * widths (WIDTHS). A look is used only from the size it needs (higher with a bigger text size): LookTest checks every one.
 */
public class WeekWidget extends AppWidgetProvider {
    static final int ROW = 0, LOW = 1, FULL = 2, TALL = 3;
    /** The widths (dp) each look is made for; the first is the narrowest the home screen lets the widget be (minResizeWidth). */
    static final int[] WIDTHS = {250, 300, 340};
    static final String ACT_FACE = "app.gymday.FACE";

    /** The heights (dp) from which LOW, FULL and TALL are used, more when the phone's text is bigger. */
    static int[] limits(Context c) {
        float fs = WStyle.fontScale(c);
        return new int[]{Math.round(122 * fs), Math.round(148 * fs), Math.round(204 * fs)};
    }

    static JSONObject data(Context c) {
        try {
            return new JSONObject(c.getSharedPreferences("gymday", Context.MODE_PRIVATE).getString("wData", "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    @Override
    public void onReceive(Context c, Intent i) {
        if (i != null && ACT_FACE.equals(i.getAction())) {       // the hour has moved on: every widget says what is true now
            WStyle.refreshAll(c);
            return;
        }
        super.onReceive(c, i);
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) draw(c, m, id);
        again(c);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle newOptions) {
        draw(c, m, id);
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int id : m.getAppWidgetIds(new ComponentName(c, WeekWidget.class))) draw(c, m, id);
    }

    /** Sets the alarm for the next moment a widget may say something else (it does not wake a sleeping phone). */
    static void again(Context c) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            boolean any = false;
            for (Class<?> k : new Class<?>[]{WeekWidget.class, FoodWidget.class, TodayWidget.class, BarsWidget.class, RingWidget.class, StreakWidget.class, BodyWidget.class})
                any |= m.getAppWidgetIds(new ComponentName(c, k)).length > 0;
            PendingIntent pi = PendingIntent.getBroadcast(c, 16, new Intent(c, WeekWidget.class).setAction(ACT_FACE), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            AlarmManager am = c.getSystemService(AlarmManager.class);
            am.cancel(pi);
            if (any) am.set(AlarmManager.RTC, Face.nextChange(c, System.currentTimeMillis()), pi);
        } catch (Throwable ignored) {
        }
    }

    private static void draw(Context c, AppWidgetManager m, int id) {
        try {
            int[] lim = limits(c);
            int[] hs = {40, lim[0], lim[1], lim[2]};
            Kit k = new Kit(c, System.currentTimeMillis());
            WStyle.putSized(c, m, id, i -> k.view(i / 3, WIDTHS[i % 3]), WStyle.grid(WIDTHS, hs));
        } catch (Throwable ignored) {
        }
    }

    static RemoteViews views(Context c, int look, int wide, long now) {
        return new Kit(c, now).view(look, wide);
    }

    private static PendingIntent open(Context c) {
        return PendingIntent.getActivity(c, 3, new Intent(c, Home.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Opens the app on that day, ready to start ("-" = the list of days). */
    private static PendingIntent start(Context c, String dayId) {
        Intent i = new Intent(c, Home.class).setAction(MainActivity.ACTION_START).putExtra("day", dayId).putExtra("tok", MainActivity.widgetToken(c));          // 1.62 (B4)
        return PendingIntent.getActivity(c, 4, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent go(Context c, String to, int req) {
        Intent i = new Intent(c, Home.class).setAction(MainActivity.ACTION_GO).putExtra("to", to);
        return PendingIntent.getActivity(c, req, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** The word a card button gets on the widget (1.60: Tick set and Pause; Resume and Finish when they are what is left). */
    static String label(String what) {
        switch (what) {
            case "tick": return "Tick set";
            case "pause": return "Pause";
            case "resume": return "Resume";
            case "finish": return "Finish";
            default: return "Open";
        }
    }

    static int icon(String what) {
        switch (what) {
            case "tick": return R.drawable.ic_wg_check;
            case "pause": return R.drawable.ic_wg_pause;
            case "finish": return R.drawable.ic_wg_flag;
            default: return R.drawable.ic_wg_play;
        }
    }

    /** 1.60: the two buttons on the workout: the main one (Tick set; Resume when paused; Finish when every set is
     *  ticked) and Pause (Finish when paused). Next is not on the widget. Null for one that isn't there. */
    static String[] two(JSONArray btns) {
        String tick = null, pause = null, resume = null, finish = null;
        for (int i = 0; btns != null && i < btns.length(); i++) {
            JSONArray one = btns.optJSONArray(i);
            String w = one == null ? "" : one.optString(0);
            if (!ActionReceiver.known(w)) continue;
            if (w.equals("tick")) tick = w;
            else if (w.equals("pause")) pause = w;
            else if (w.equals("resume")) resume = w;
            else if (w.equals("finish")) finish = w;
        }
        if (resume != null) return new String[]{resume, finish};
        return new String[]{tick != null ? tick : finish, pause};
    }

    /** The background with the light of the hour. */
    static int back(String glow, int mode) {
        switch (glow) {
            case "dawn": return WStyle.pick(mode, R.drawable.wg_bg_dawn, R.drawable.wg_bg_dawn_l, R.drawable.wg_bg_dawn_d);
            case "eve": return WStyle.pick(mode, R.drawable.wg_bg_eve, R.drawable.wg_bg_eve_l, R.drawable.wg_bg_eve_d);
            case "live": return WStyle.pick(mode, R.drawable.wg_bg_live, R.drawable.wg_bg_live_l, R.drawable.wg_bg_live_d);
            case "food": return WStyle.pick(mode, R.drawable.wg_bg_food, R.drawable.wg_bg_food_l, R.drawable.wg_bg_food_d);
            default: return WStyle.pick(mode, R.drawable.wg_bg_day, R.drawable.wg_bg_day_l, R.drawable.wg_bg_day_d);
        }
    }

    /** One moment of the widget: what it says and its pictures, each drawn once for all the looks that use it. */
    static final class Kit extends WStyle.Pics {
        final Context c;
        final Face f;
        final Face.Day t;
        final int mode;
        final float dp;
        final float fs;

        Kit(Context c, long now) {
            this.c = c;
            t = new Face.Day(c, now);
            f = Face.now(c, now);
            mode = WStyle.mode(c);
            dp = Look.density(c);
            fs = Math.min(1.3f, WStyle.fontScale(c));
        }

        /** wide: the width (dp) this look is made for, one of WIDTHS. */
        RemoteViews view(int look, int wide) {
            if (look == ROW) return row(wide);
            return f.kind == Face.LIVE ? live(look, wide) : f.kind == Face.GYM ? gym(look, wide) : face(look, wide);
        }

        RemoteViews of(int auto, int light, int dark) {
            RemoteViews v = new RemoteViews(c.getPackageName(), WStyle.pick(mode, auto, light, dark));
            v.setInt(R.id.g_root, "setBackgroundResource", back(f.glow, mode));
            v.setOnClickPendingIntent(R.id.g_root, f.kind == Face.LIVE ? WorkoutNotifier.at(c, "workout", 182) : open(c));          // (1.80: during a workout, the workout)
            return Tint.dress(c, v, mode, R.id.g_root);
        }

        void title(RemoteViews v, String s, float size, float max) {
            v.setImageViewBitmap(R.id.g_title, get("t" + size + "/" + max + s, false, d -> Look.words(c, s, size * fs, true, max)));
            v.setContentDescription(R.id.g_title, s);
        }

        void week(RemoteViews v, int wide) {
            v.setViewVisibility(R.id.g_week, View.VISIBLE);
            float w = wide - 36;
            two(v, mode, R.id.g_wk, R.id.g_wkd, "wk" + w, d -> Look.picture(c, w, 28, cv -> Look.strip(cv, d, w, 5, t.on, t.nextDay(), t.mon0)));
            v.setContentDescription(R.id.g_week, weekSaid(t));
        }

        /** A ring with the one next thing beside it. */
        RemoteViews face(int look, int wide) {
            RemoteViews v = of(R.layout.wg_face, R.layout.wg_face_l, R.layout.wg_face_d);
            boolean low = look == LOW;
            float s = wide < 300 ? (low ? 72 : 78) : wide < 340 ? (low ? 76 : 92) : low ? 80 : 104, room = wide - (s + 24) - 21;
            ring(v, R.id.g_ring, R.id.g_ringd, s, true);
            v.setContentDescription(R.id.g_ring, ringSaid());
            v.setContentDescription(R.id.g_ringd, ringSaid());
            int[] ks = {R.id.g_k0, R.id.g_k1, R.id.g_k2, R.id.g_k3};
            int k = f.glow.equals("dawn") ? 0 : f.glow.equals("eve") ? 2 : f.glow.equals("food") ? 3 : 1;
            for (int i = 0; i < 4; i++) v.setViewVisibility(ks[i], i == k && !low ? View.VISIBLE : View.GONE);
            v.setTextViewText(ks[k], Look.fit(c, 12, true, room, f.kicker, f.kicker.replace(", done", " done")));
            title(v, f.title, low ? 18 : 20, room);
            String sub = f.added != null ? "Added: " + f.added.optString("n") : Look.fit(c, 13, false, room, f.sub, f.sub.replaceAll(" · .*$", ""));
            v.setTextViewText(R.id.g_sub, sub);
            v.setViewVisibility(R.id.g_sub, sub.isEmpty() ? View.GONE : View.VISIBLE);
            if (!f.food && !f.start) v.setViewVisibility(R.id.g_chips, View.GONE);
            else if (!f.food) {
                chip(v, "Start", R.drawable.ic_wg_play, start(c, f.day), "Start " + f.title);
                v.setViewVisibility(R.id.g_cam, View.GONE);
            } else {
                // the room for a chip's words is the column less its icon and paddings; the camera stands beside it when both fit
                float max = room - 49;
                String words;
                if (f.added != null) chip(v, words = "Undo", R.drawable.ic_wg_undo, WLog.undoes(c, 72), "Added " + f.added.optString("n") + ". Undo");
                else if (f.log != null) chip(v, words = named(f.log, max), R.drawable.ic_wg_plus, WLog.adds(c, f.log, f.meal, 71), "Add " + f.log.optString("n") + ", " + Math.round(f.log.optDouble("kcal", 0)) + " calories");
                else chip(v, words = Look.fit(c, 13, true, max, "Add food", "Food"), R.drawable.ic_wg_plus, go(c, "food", 73), "Add food");
                v.setOnClickPendingIntent(R.id.g_cam, go(c, "mealphoto", 74));
                v.setViewVisibility(R.id.g_cam, Look.wide(c, 13, true, words) <= max - 50 ? View.VISIBLE : View.GONE);
            }
            if (look == TALL) week(v, wide);
            return v;
        }

        /** A food's or a meal's name for a chip: whole, else its short form, else cut to fit. */
        String named(JSONObject o, float max) {
            String s = Look.fit(c, 13, true, max, o.optString("n"), o.optString("s", o.optString("n")));
            return Look.cut(c, 13, true, max, s);
        }

        void chip(RemoteViews v, String words, int icon, PendingIntent tap, String say) {
            v.setTextViewText(R.id.g_addt, words);
            v.setImageViewResource(R.id.g_addi, icon);
            v.setOnClickPendingIntent(R.id.g_add, tap);
            v.setContentDescription(R.id.g_add, say);
        }

        void ring(RemoteViews v, int l, int d, float s, boolean words) {
            String cap = words ? f.cap : "";
            two(v, mode, l, d, "r" + s + words, dark -> Look.ringOf(c, dark, s, s * .096f, f.v, f.g, f.num, f.unit, cap));
        }

        String ringSaid() {
            if (f.kind == Face.READY && f.cap.equals("ready")) return "Readiness " + f.num;
            if (f.num.equals("#check")) return "Done";
            if (f.unit.startsWith("/")) return f.num + " of " + f.unit.substring(1) + " workouts this week";
            return (f.num + " " + f.unit + " " + f.cap).replace("  ", " ").trim();
        }

        /** Before a workout: its name, Start, and the body with its muscles lit. */
        RemoteViews gym(int look, int wide) {
            RemoteViews v = of(R.layout.wg_gym, R.layout.wg_gym_l, R.layout.wg_gym_d);
            boolean low = look == LOW;
            v.setTextViewText(R.id.g_k, f.kicker);
            v.setViewVisibility(R.id.g_k, low ? View.GONE : View.VISIBLE);
            float w = wide < 300 ? 126 : wide < 340 ? 150 : 176, h = low ? 124 : look == TALL ? 160 : 168, room = wide - 20 - w * .72f;          // the words may stand over the figure's faded side
            title(v, f.title, low ? 22 : 26, room + 14);
            v.setTextViewText(R.id.g_sub, Look.fit(c, 13, false, room, f.sub, f.sub.replace(" · about ", ", "), f.sub.replaceAll(" · .*$", "")));
            v.setOnClickPendingIntent(R.id.g_start, start(c, f.day));
            v.setContentDescription(R.id.g_start, "Start " + f.title);
            two(v, mode, R.id.g_fig, R.id.g_figd, "b" + w + h, d -> figure(d, w, h, look == TALL));
            if (look == TALL) week(v, wide);
            return v;
        }

        /** The body at the widget's right edge: it comes out of the dark beside the words, and follows the widget's round corners. */
        Bitmap figure(boolean dark, float w, float h, boolean above) {
            // three quarters of the phone's sharpness is plenty for a figure in the dark, and nearly halves its weight
            Bitmap b0 = Look.picture(Look.density(c) * .75f, w, h, cv -> {
                android.graphics.Path p = new android.graphics.Path();
                float r = 27, b = above ? 0 : r;
                p.addRoundRect(new RectF(0, 0, w - .5f, h), new float[]{0, 0, r, r, b, b, 0, 0}, android.graphics.Path.Direction.CW);
                cv.clipPath(p);
                Look.body(cv, c, dark, f.female, Look.best(f.lit), new RectF(0, 0, w, h), Look.levels(f.lit, dark), true, true);
                Look.fadeIn(cv, 0, w * .5f, h);
                if (above) Look.fadeOut(cv, w, h * .66f, h);
            });
            b0.setDensity(Math.round(b0.getDensity() * .75f));          // so it is still w x h dp to the layout
            return b0;
        }

        /** During a workout. */
        RemoteViews live(int look, int wide) {
            RemoteViews v = of(R.layout.wg_live, R.layout.wg_live_l, R.layout.wg_live_d);
            JSONObject w = t.w.optJSONObject("w");
            boolean openOnly = WorkoutNotifier.prefs(c).getBoolean("wOpenOnly", false), paused = w.optBoolean("paused", false), low = look == LOW;
            String[] b = openOnly ? new String[]{null, null} : WeekWidget.two(w.optJSONArray("btns"));
            String ex = w.optString("ex", ""), set = w.optString("set", ""), aim = w.optString("aim", "");
            float room = wide - 36;
            String time = paused ? WorkoutNotifier.clock((long) w.optDouble("elapsed", 0)) : System.currentTimeMillis() - (long) w.optDouble("base", 0) > 3500000L ? "1:00:00" : "59:59";
            title(v, ex.isEmpty() ? w.optString("title", "Workout") : ex, 20, room - 12 - Look.wide(c, 21, false, time));
            clock(v, w, paused);
            v.setViewVisibility(R.id.g_frozen, paused ? View.VISIBLE : View.GONE);
            v.setTextViewText(R.id.g_frozen, WorkoutNotifier.clock((long) w.optDouble("elapsed", 0)));
            // the set and what is in it; when both don't fit, less of the first, never less of the weight
            float left = room - (aim.isEmpty() ? 0 : 6 + Look.wide(c, 13, true, aim));
            String dot = aim.isEmpty() ? "" : " ·", a = set.isEmpty() ? w.optString("text", "") : set + dot;
            v.setTextViewText(R.id.g_sub, openOnly ? "Open GymDay to carry on" : paused ? Look.fit(c, 13, false, left, "Paused · " + a, "Paused" + dot) : Look.fit(c, 13, false, left, a, set.replaceAll("^\\D+", "") + dot));
            v.setTextViewText(R.id.g_aim, aim);
            v.setViewVisibility(R.id.g_aim, openOnly || aim.isEmpty() ? View.GONE : View.VISIBLE);
            int done = w.optInt("done", 0), total = w.optInt("total", 0);
            JSONArray s = w.optJSONArray("segs");
            int[] list = s == null || s.length() == 0 ? new int[]{Math.max(1, total)} : new int[s.length()];
            for (int i = 0; s != null && i < s.length(); i++) list[i] = s.optInt(i, 0);
            v.setViewVisibility(R.id.g_segs, total > 0 && !low ? View.VISIBLE : View.GONE);
            if (total > 0 && !low) two(v, mode, R.id.g_seg, R.id.g_segd, "s" + room, d -> Look.segsOf(c, d, room, list, done));
            v.setContentDescription(R.id.g_segs, done + " of " + total + " sets done");
            if (b[0] == null && b[1] == null) {       // the app's page is not in memory, so its buttons could do nothing: one button that opens it
                button(v, R.id.g_b0, R.id.g_b0t, R.id.g_b0i, "Open GymDay", R.drawable.ic_wg_play, open(c));
                v.setViewVisibility(R.id.g_b1, View.GONE);
                return v;
            }
            if (WStyle.fontScale(c) > 1.1f && wide < 300) {          // big letters: the words, without their icons
                v.setViewVisibility(R.id.g_b0i, View.GONE);
                v.setViewVisibility(R.id.g_b1i, View.GONE);
            }
            v.setViewVisibility(R.id.g_b0, b[0] == null ? View.GONE : View.VISIBLE);
            if (b[0] != null) button(v, R.id.g_b0, R.id.g_b0t, R.id.g_b0i, label(b[0]), icon(b[0]), WorkoutNotifier.action(c, b[0]));
            v.setViewVisibility(R.id.g_b1, b[1] == null ? View.GONE : View.VISIBLE);
            if (b[1] != null) button(v, R.id.g_b1, R.id.g_b1t, R.id.g_b1i, label(b[1]), icon(b[1]), WorkoutNotifier.action(c, b[1]));
            return v;
        }

        void clock(RemoteViews v, JSONObject w, boolean paused) {
            long now = System.currentTimeMillis(), base = (long) w.optDouble("base", now);
            v.setViewVisibility(R.id.g_timer, paused ? View.GONE : View.VISIBLE);
            v.setChronometer(R.id.g_timer, SystemClock.elapsedRealtime() - Math.max(0, now - base), null, !paused);
        }

        void button(RemoteViews v, int id, int text, int icon, String words, int pic, PendingIntent tap) {
            v.setTextViewText(text, words);
            v.setImageViewResource(icon, pic);
            v.setOnClickPendingIntent(id, tap);
            v.setContentDescription(id, words);
        }

        /** One row high. */
        RemoteViews row(int wide) {
            RemoteViews v = of(R.layout.wg_row, R.layout.wg_row_l, R.layout.wg_row_d);
            JSONObject w = t.w.optJSONObject("w");
            boolean narrow = wide < 300;
            if (narrow || w != null) {
                v.setViewVisibility(R.id.g_ring, View.GONE);
                v.setViewVisibility(R.id.g_ringd, View.GONE);
                v.setViewPadding(R.id.g_root, Math.round(8 * dp), 0, Math.round(10 * dp), 0);
            } else {
                ring(v, R.id.g_ring, R.id.g_ringd, 44, false);
                v.setContentDescription(R.id.g_ring, ringSaid());
                v.setContentDescription(R.id.g_ringd, ringSaid());
            }
            if (narrow) v.setViewVisibility(R.id.g_starti, View.GONE);
            if (w != null) {
                boolean openOnly = WorkoutNotifier.prefs(c).getBoolean("wOpenOnly", false), paused = w.optBoolean("paused", false);
                String[] b = openOnly ? new String[]{null, null} : WeekWidget.two(w.optJSONArray("btns"));
                String ex = w.optString("ex", ""), set = w.optString("set", ""), aim = w.optString("aim", "");
                v.setTextViewText(R.id.g_s1, (ex.isEmpty() ? w.optString("title", "Workout") : ex) + (paused ? " · paused" : ""));
                v.setTextViewText(R.id.g_s2, openOnly ? "Open GymDay to carry on" : set.isEmpty() ? w.optString("text", "") : narrow || aim.isEmpty() ? set : set + " · " + aim);
                clock(v, w, paused);
                String what = b[0];
                button(v, R.id.g_start, R.id.g_startt, R.id.g_starti, what == null ? "Open" : label(what), icon(what == null ? "" : what), what == null ? open(c) : WorkoutNotifier.action(c, what));
                return v;
            }
            float btn = 35 + (narrow ? 0 : 25) + Look.wide(c, 14, true, "Start"), room = wide - (narrow ? 18 : 18 + 54 + 8) - btn - 16;
            v.setTextViewText(R.id.g_s1, f.title);
            v.setTextViewText(R.id.g_s2, Look.fit(c, 12, false, room, f.sub, f.sub.replace(" · about ", ", "), f.sub.replaceAll(" · .*$", "")));
            if (f.start) button(v, R.id.g_start, R.id.g_startt, R.id.g_starti, "Start", R.drawable.ic_wg_play, start(c, f.day));
            else if (f.food && f.added != null) {
                v.setTextViewText(R.id.g_s2, "Added: " + f.added.optString("n"));
                button(v, R.id.g_start, R.id.g_startt, R.id.g_starti, "Undo", R.drawable.ic_wg_undo, WLog.undoes(c, 72));
            } else if (f.food && f.log != null) {
                v.setTextViewText(R.id.g_s2, f.log.optString("n"));
                button(v, R.id.g_start, R.id.g_startt, R.id.g_starti, "Add", R.drawable.ic_wg_plus, WLog.adds(c, f.log, f.meal, 71));
                v.setContentDescription(R.id.g_start, "Add " + f.log.optString("n"));
            } else if (f.food) button(v, R.id.g_start, R.id.g_startt, R.id.g_starti, "Food", R.drawable.ic_wg_plus, go(c, "food", 73));
            else button(v, R.id.g_start, R.id.g_startt, R.id.g_starti, "Open", R.drawable.ic_wg_play, open(c));
            return v;
        }
    }

    static final String[] NAMES = {"Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"};

    /** The week in words, for TalkBack. */
    static String weekSaid(Face.Day t) {
        StringBuilder b = new StringBuilder(t.goal > 0 ? t.n + " of " + t.goal + " workouts this week" : t.n + (t.n == 1 ? " workout this week" : " workouts this week"));
        boolean first = true;
        for (int i = 0; i < 7; i++)
            if (t.on[i]) {
                b.append(first ? ". Trained: " : ", ").append(NAMES[i]);
                first = false;
            }
        String next = t.nextWords();
        if (!next.isEmpty()) b.append(". ").append(next);
        return b.toString();
    }
}
