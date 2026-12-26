package app.gymday;

import android.app.AlarmManager;
import android.app.Application;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.drawable.Icon;
import android.os.Build;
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
import java.util.List;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

/** 1.66: the notifications in the new look: their words, their pictures and what their buttons do. Draws the opened ones to build/look/notes-*.png. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34, qualifiers = "w411dp-h891dp-xxhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class NotesTest {
    Application c;
    NotificationManager nm;

    @Before
    public void setUp() {
        c = RuntimeEnvironment.getApplication();
        nm = c.getSystemService(NotificationManager.class);
        WorkoutNotifier.prefs(c).edit().clear().commit();
        new File("build/look").mkdirs();
    }

    void put(JSONObject t, JSONObject w) {
        WorkoutNotifier.prefs(c).edit().putString("tData", t.toString()).putString("wData", w.toString()).commit();
    }

    Notification shown(int id) {
        return shadowOf(nm).getNotification(id);
    }

    static String title(Notification n) {
        return String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TITLE));
    }

    static String text(Notification n) {
        return String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TEXT));
    }

    static List<String> buttons(Notification n) {
        List<String> out = new ArrayList<>();
        if (n.actions != null) for (Notification.Action a : n.actions) out.add(String.valueOf(a.title));
        return out;
    }

    View open(Notification n) {
        assertNotNull("an opened form", n.bigContentView);
        FrameLayout host = new FrameLayout(c);
        View v = n.bigContentView.apply(c, host);
        host.addView(v);
        float d = c.getResources().getDisplayMetrics().density;
        host.measure(View.MeasureSpec.makeMeasureSpec(Math.round(300 * d), View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED));
        host.layout(0, 0, host.getMeasuredWidth(), host.getMeasuredHeight());
        assertTrue("an opened notification may be 252dp high: " + host.getMeasuredHeight() / d, host.getMeasuredHeight() / d <= 252);
        // the phone takes a notification's own layouts away when their pictures are heavier than 5 MB (and warns from 2)
        assertTrue("its pictures weigh " + weight(n.bigContentView), weight(n.bigContentView) < 2000000);
        return host;
    }

    /** How heavy (bytes) the phone counts it. */
    static int weight(RemoteViews v) {
        try {
            return ((Number) RemoteViews.class.getMethod("estimateMemoryUsage").invoke(v)).intValue();
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }

    static String at(View v, int id) {
        return ((TextView) v.findViewById(id)).getText().toString();
    }

    /** The opened notifications on cards, as a phone would hold them. */
    final class Cards {
        final List<Object[]> l = new ArrayList<>();

        void add(Notification n) {
            l.add(new Object[]{open(n), buttons(n), n.getLargeIcon()});
        }

        void save(String name, boolean light) throws Exception {
            float d = c.getResources().getDisplayMetrics().density, k = .5f;
            int cols = 2, w = 340, gap = 14;
            float[] y = {gap, gap};
            List<float[]> at = new ArrayList<>();
            for (Object[] o : l) {
                int col = y[0] <= y[1] ? 0 : 1;
                float h = ((View) o[0]).getHeight() / d + 40 + (((List<?>) o[1]).isEmpty() ? 14 : 46);
                at.add(new float[]{gap + col * (w + gap), y[col], h});
                y[col] += h + gap;
            }
            Bitmap b = Bitmap.createBitmap(Math.round((cols * (w + gap) + gap) * d * k), Math.round(Math.max(y[0], y[1]) * d * k), Bitmap.Config.ARGB_8888);
            Canvas cv = new Canvas(b);
            cv.drawColor(light ? 0xFF9FB3D9 : 0xFF2A3345);
            cv.scale(d * k, d * k);
            for (int i = 0; i < l.size(); i++) {
                float[] p = at.get(i);
                Paint q = new Paint(Paint.ANTI_ALIAS_FLAG);
                q.setColor(light ? 0xFFF3F5FA : 0xFF1B1E25);
                cv.drawRoundRect(p[0], p[1], p[0] + w, p[1] + p[2], 24, 24, q);
                android.text.TextPaint t = Look.plain(12.5f, true, light ? 0xFF0B0D12 : 0xFFEEF1F7);
                cv.drawText("GymDay", p[0] + 20, p[1] + 24, t);
                cv.save();
                cv.translate(p[0] + 20, p[1] + 34);
                cv.scale(1 / d, 1 / d);
                ((View) l.get(i)[0]).draw(cv);
                cv.restore();
                Icon big = (Icon) l.get(i)[2];
                if (big != null) {
                    android.graphics.drawable.Drawable dr = big.loadDrawable(c);
                    dr.setBounds(Math.round(p[0] + w - 58), Math.round(p[1] + 10), Math.round(p[0] + w - 14), Math.round(p[1] + 54));
                    dr.draw(cv);
                }
                float x = p[0] + 20;
                for (Object s : (List<?>) l.get(i)[1]) {
                    android.text.TextPaint a = Look.plain(13.5f, true, light ? 0xFF1F62E6 : 0xFF8FC4FF);
                    cv.drawText(String.valueOf(s), x, p[1] + p[2] - 17, a);
                    x += a.measureText(String.valueOf(s)) + 26;
                }
            }
            try (FileOutputStream f = new FileOutputStream("build/look/" + name + ".png")) {
                b.compress(Bitmap.CompressFormat.PNG, 100, f);
            }
        }
    }

    /** Today's data as the page sends it: LookTest's day, moved to the real today. */
    static JSONObject today() throws Exception {
        return LookTest.tData(System.currentTimeMillis()).put("bOn", true).put("wOn", true).put("mOn", true).put("wkDone", 2).put("wkGoal", 4).put("wkEnd", System.currentTimeMillis() + 3 * Brief.DAY);
    }

    void morning(Cards k) throws Exception {
        long now = System.currentTimeMillis();
        put(today(), LookTest.wData(now, null).put("days", new JSONArray("[0,0,0,0,0,0,0]")));
        Brief.show(c);
        Notification n = shown(Brief.ID);
        assertEquals("Good morning", title(n));                    // closed, the words stay as they were
        assertTrue(text(n), text(n).startsWith("Readiness 84 · Sleep 7 h 10 min"));
        assertNotNull(n.getLargeIcon());
        View v = open(n);
        assertEquals("Good morning. Go heavy today.", at(v, R.id.n_title));
        assertEquals("Push day, about 55 min\n2,960 kcal and 112 g protein today\n2 of 4 workouts done this week · 2 to go", at(v, R.id.n_text));
        assertNotNull(((ImageView) v.findViewById(R.id.n_pic)).getDrawable());
        k.add(n);
        // before GymDay was opened today: the week on the dial, and what a tap brings
        put(today().put("day", LookTest.day(now, -1)), LookTest.wData(now, null).put("days", new JSONArray("[0,0,0,0,0,0,0]")));
        Brief.show(c);
        v = open(shown(Brief.ID));
        assertEquals("Good morning", at(v, R.id.n_title));
        assertTrue(at(v, R.id.n_text), at(v, R.id.n_text).endsWith("Tap for today's readiness and sleep"));
        assertNull(shown(Brief.ID).getLargeIcon());
        k.add(shown(Brief.ID));
    }

    void evening(Cards k) throws Exception {
        long now = System.currentTimeMillis();
        JSONObject w = LookTest.wData(now, null).put("n", 3);
        put(today().put("kcal", 2910).put("p", 112).put("nf", 6).put("nm", 3).put("done", true).put("wn", "Push day").put("wmin", 58).put("wkDone", 3), w);
        Wrap.show(c);
        Notification n = shown(Wrap.ID);
        View v = open(n);
        assertEquals("All three done tonight", at(v, R.id.n_title));
        assertTrue(at(v, R.id.n_text), at(v, R.id.n_text).startsWith("3 meals today. Tomorrow: rest day."));
        k.add(n);
        // 1.71: what the workout's weight comes to, on the first line
        put(today().put("kcal", 2910).put("p", 112).put("nf", 6).put("nm", 3).put("done", true).put("wn", "Push day").put("wmin", 58).put("wkDone", 3).put("wl", "You lifted an elephant"), w);
        Wrap.show(c);
        n = shown(Wrap.ID);
        v = open(n);
        assertTrue(at(v, R.id.n_text), at(v, R.id.n_text).startsWith("You lifted an elephant today.\n3 meals. Tomorrow: rest day.\n3 of 4 workouts"));
        assertTrue(text(n), text(n).contains("You lifted an elephant"));
        k.add(n);
        // a day without a workout, protein short
        put(today().put("kcal", 1900).put("p", 74).put("nf", 4).put("nm", 2), w);
        Wrap.show(c);
        v = open(shown(Wrap.ID));
        assertEquals("Your day in GymDay", at(v, R.id.n_title));
        k.add(shown(Wrap.ID));
        // nothing logged: its plain words, and Add food
        put(today(), w);
        Wrap.show(c);
        n = shown(Wrap.ID);
        assertNull(n.bigContentView);
        assertEquals(java.util.Collections.singletonList("Add food"), buttons(n));
        assertTrue(text(n), text(n).startsWith("No meals logged today"));
        // food not logged at all: the workout and the week
        put(today().put("food", false).put("done", true).put("wn", "Push day").put("wmin", 58), w);
        Wrap.show(c);
        assertEquals("Push day done", at(open(shown(Wrap.ID)), R.id.n_title));
        k.add(shown(Wrap.ID));
    }

    void saved(Cards k) throws Exception {
        put(today(), LookTest.wData(System.currentTimeMillis(), null));
        WorkoutNotifier.saved(c, new JSONObject("{\"title\":\"Push day saved\",\"text\":\"58 min in the gym · 16 sets. Tap to see how it went.\",\"name\":\"Push day\",\"min\":58,\"sets\":16,\"kg\":\"7,420 kg\",\"rec\":\"Bench press 62.5 kg\",\"lit\":" + LookTest.LIT_PUSH + "}"));
        Notification n = shown(WorkoutNotifier.ID_SAVED);
        assertEquals("Push day saved", title(n));
        assertNotNull(((ImageView) open(n).findViewById(R.id.n_pic)).getDrawable());
        k.add(n);
        WorkoutNotifier.saved(c, new JSONObject("{\"title\":\"Upper body strength A saved\",\"text\":\"1 h 5 min in the gym · 22 sets. Tap to see how it went.\",\"name\":\"Upper body strength A\",\"min\":65,\"sets\":22,\"kg\":\"\",\"rec\":\"\",\"lit\":" + LookTest.LIT_LEGS + "}"));
        k.add(shown(WorkoutNotifier.ID_SAVED));
        WorkoutNotifier.saved(c, new JSONObject());          // nothing known: still a notification
        assertEquals("Workout saved", title(shown(WorkoutNotifier.ID_SAVED)));
    }

    void running(Cards k) throws Exception {
        for (boolean paused : new boolean[]{false, true}) {
            Notification n = WorkoutNotifier.build(c, new JSONObject(LookTest.run(paused, paused ? "Incline dumbbell bench press" : "Bench press", "Set 3 of 4", "60 kg × 8")), true);
            if (Build.VERSION.SDK_INT >= 36) {          // Android 16: the phone's own card, for the capsule: no layout of ours, two plain buttons
                assertNull(n.bigContentView);
                assertEquals(2, n.actions.length);
                continue;
            }
            View v = open(n);
            assertEquals("Bench press", paused ? "Bench press" : at(v, R.id.l_ex));
            assertEquals((paused ? "Paused · " : "") + "Set 3 of 4 · 60 kg × 8", at(v, R.id.l_set));
            assertEquals(paused ? "Resume" : "Tick set", at(v, R.id.l_b0t));
            assertEquals(paused ? "Finish" : "Pause", at(v, R.id.l_b1t));
            assertTrue(v.findViewById(R.id.l_b0).hasOnClickListeners());
            assertTrue("the opened card's own buttons, not two rows of them", n.actions == null || n.actions.length == 0);
            k.add(n);
        }
        // the page is gone: no buttons that could do nothing
        Notification n = WorkoutNotifier.build(c, new JSONObject(LookTest.run(false, "Bench press", "Set 3 of 4", "60 kg × 8")), false);
        assertNull(n.bigContentView);
        assertEquals("Tap to open GymDay and carry on", text(n));
    }

    void gymDay(Cards k) throws Exception {
        put(today(), LookTest.wData(System.currentTimeMillis(), null).put("days", new JSONArray("[0,0,0,0,0,0,0]")));
        WorkoutNotifier.gymDay(c, "Push day");
        Notification n = shown(WorkoutNotifier.ID_REMIND);
        assertEquals("Push day today", title(n));
        assertEquals(java.util.Collections.singletonList("Start"), buttons(n));
        Intent go = shadowOf(n.actions[0].actionIntent).getSavedIntent();
        assertEquals(MainActivity.ACTION_START, go.getAction());
        assertEquals("d1", go.getStringExtra("day"));
        assertEquals(MainActivity.widgetToken(c), go.getStringExtra("tok"));
        k.add(n);
        WorkoutNotifier.gymDay(c, "Something else");          // not the day the plan has: the plain words
        assertNull(shown(WorkoutNotifier.ID_REMIND).bigContentView);
    }

    void all(String name, boolean light) throws Exception {
        Cards k = new Cards();
        morning(k);
        evening(k);
        saved(k);
        running(k);
        gymDay(k);
        k.save(name, light);
    }

    @Test
    public void onAPhoneInTheDay() throws Exception {
        all("notes-light", true);
    }

    @Test
    @Config(qualifiers = "+night")
    public void onAPhoneAtNight() throws Exception {
        all("notes-dark", false);
    }

    @Test
    @Config(sdk = 36)
    public void onAndroid16() throws Exception {
        all("notes-16", true);
    }

    @Test
    public void withBigLetters() throws Exception {
        RuntimeEnvironment.setFontScale(1.3f);
        all("notes-big", true);
        RuntimeEnvironment.setFontScale(1f);
    }

    @Test
    public void theProteinReminderOffersAFoodOfTheirs() throws Exception {
        long now = System.currentTimeMillis();
        String day = Nudges.dayKey(now);
        put(today().put("kcal", 2010).put("p", 74), LookTest.wData(now, null));
        WorkoutNotifier.prefs(c).edit().putString("pNudge", "{\"on\":true,\"mins\":1170,\"day\":\"" + day + "\",\"got\":74,\"goal\":112}").commit();
        new Nudges().onReceive(c, new Intent(c, Nudges.class).setAction(Nudges.ACT_PROT));
        Notification n = shown(Nudges.ID_PROT);
        assertEquals("38 g protein to go", title(n));
        assertEquals("Paneer, 150 g covers most of it. 74 of 112 g so far.", text(n));
        assertEquals(java.util.Arrays.asList("Add Paneer, 150 g", "Something else"), buttons(n));
        assertNotNull(n.getLargeIcon());
        // its button logs it and the notification goes
        new ActionReceiver().onReceive(c, shadowOf(n.actions[0].actionIntent).getSavedIntent());
        assertNull(shown(Nudges.ID_PROT));
        assertEquals("Paneer, 150 g", new JSONObject(WLog.waiting(c)).getJSONArray("add").getJSONObject(0).getString("n"));
        // with it counted the target is near enough: quiet
        WorkoutNotifier.prefs(c).edit().putString("pNudge", "{\"on\":true,\"mins\":1170,\"day\":\"" + day + "\",\"got\":80,\"goal\":112}").commit();
        new Nudges().onReceive(c, new Intent(c, Nudges.class).setAction(Nudges.ACT_PROT));
        assertNull(shown(Nudges.ID_PROT));
        // no food of theirs known: the words from before
        WorkoutNotifier.prefs(c).edit().remove("tData").remove("wLogs").putString("pNudge", "{\"on\":true,\"mins\":1170,\"day\":\"" + day + "\",\"got\":50,\"goal\":112}").commit();
        new Nudges().onReceive(c, new Intent(c, Nudges.class).setAction(Nudges.ACT_PROT));
        assertEquals("Protein: 50 of 112 g today", title(shown(Nudges.ID_PROT)));
        assertEquals(java.util.Collections.singletonList("Add food"), buttons(shown(Nudges.ID_PROT)));
    }

    @Test
    public void aSupplementCanBeTakenOrPutOff() throws Exception {
        long now = System.currentTimeMillis();
        JSONArray l = new JSONArray().put(new JSONObject().put("t", now - 60000).put("id", "s1").put("title", "Creatine").put("text", "5 g · 12 days without a miss"));
        WorkoutNotifier.prefs(c).edit().putString("sRem", l.toString()).commit();
        new Nudges().onReceive(c, new Intent(c, Nudges.class).setAction(Nudges.ACT_SUPP));
        int id = Nudges.ID_SUPP0 + Math.abs("s1".hashCode() % 30);
        Notification n = shown(id);
        assertEquals("Creatine", title(n));
        assertEquals(java.util.Arrays.asList("Taken", "In an hour"), buttons(n));
        assertNotNull(n.getLargeIcon());
        // put off: it goes, and there is an alarm in an hour
        new Nudges().onReceive(c, shadowOf(n.actions[1].actionIntent).getSavedIntent());
        assertNull(shown(id));
        long next = 0;
        for (org.robolectric.shadows.ShadowAlarmManager.ScheduledAlarm a : shadowOf(c.getSystemService(AlarmManager.class)).getScheduledAlarms())
            if (Nudges.ACT_SUPP.equals(shadowOf(a.operation).getSavedIntent().getAction())) next = a.triggerAtTime;
        assertTrue("in an hour: " + (next - now) / 60000, Math.abs(next - now - 3600000) < 30000);
        // the page writing its list again does not lose it
        Nudges.setSupps(c, "[]");
        next = 0;
        for (org.robolectric.shadows.ShadowAlarmManager.ScheduledAlarm a : shadowOf(c.getSystemService(AlarmManager.class)).getScheduledAlarms())
            if (Nudges.ACT_SUPP.equals(shadowOf(a.operation).getSavedIntent().getAction())) next = a.triggerAtTime;
        assertTrue(Math.abs(next - now - 3600000) < 30000);
        // taken: kept for the page, with the supplement's own id
        new ActionReceiver().onReceive(c, shadowOf(n.actions[0].actionIntent).getSavedIntent());
        JSONObject one = new JSONObject(WLog.waiting(c)).getJSONArray("add").getJSONObject(0);
        assertEquals("supp", one.getString("k"));
        assertEquals("s1", one.getJSONArray("ids").getString(0));
        assertEquals("a supplement is not food", 0, WLog.sums(c, System.currentTimeMillis())[0], .01);
    }

    @Test
    public void theMealReminderOffersTheUsualMeal() throws Exception {
        put(today(), LookTest.wData(System.currentTimeMillis(), null));
        MealCheck.show(c);
        Notification n = shown(MealCheck.ID);
        assertEquals("Log your first meal", title(n));
        assertEquals(2, buttons(n).size());
        assertEquals("Meal photo", buttons(n).get(1));
        assertTrue(buttons(n).get(0), buttons(n).get(0).startsWith("Add "));
    }
}
