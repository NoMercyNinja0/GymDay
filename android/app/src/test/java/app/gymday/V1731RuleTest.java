package app.gymday;

import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

import java.util.Calendar;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

/** 1.73.1: only who has not logged is reminded. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34, 36})
public class V1731RuleTest {
    Context c;
    NotificationManager nm;

    @Before
    public void start() {
        c = RuntimeEnvironment.getApplication();
        nm = c.getSystemService(NotificationManager.class);
    }

    static JSONObject day(Object... kv) throws Exception {
        return V173RemindTest.set(V173RemindTest.set(V173RemindTest.day(), "rq", 1), kv);
    }

    String[] at(JSONObject d, JSONObject w, long now, boolean evening) {
        WorkoutNotifier.prefs(c).edit().clear().putString("tData", d.toString()).putString("wData", w == null ? "{}" : w.toString()).commit();
        return MealCheck.missing(new Face.Day(c, now), evening);
    }

    String[] noon(JSONObject d) {
        return at(d, null, V173RemindTest.at(14, 0), false);
    }

    String[] evening(JSONObject d) {
        return at(d, null, V173RemindTest.at(20, 30), true);
    }

    @Test
    public void whoLogsFoodIsLeftAlone() throws Exception {
        // logged today (29 Dec, a Tuesday)
        assertNull(noon(day("lf", "2026-12-29", "nf", 2, "kcal", 400)));
        assertNull(evening(day("lf", "2026-12-29", "nf", 2, "kcal", 400)));
        assertNull("also a food of 0 kcal", evening(day("lf", "2026-12-28", "nf", 1, "kcal", 0)));
        // logged yesterday, nothing yet today: only the evening
        assertNull(noon(day("lf", "2026-12-28")));
        String[] l = evening(day("lf", "2026-12-28"));
        assertEquals("Nothing logged today", l[0]);
        assertEquals("Add what you ate before you sleep. A photo of dinner is a good start.\nTomorrow: rest day", l[1]);
        assertEquals("food", l[2]);
        // nothing yesterday either: both
        l = noon(day("lf", "2026-12-24"));
        assertEquals("Nothing logged since Thursday", l[0]);
        assertEquals("Type what you ate, say it or take a photo. It takes a minute.\nPush day is still to come today, about 55 min.", l[1]);
        assertEquals("food", l[2]);
        assertNotNull(evening(day("lf", "2026-12-24")));
        assertEquals("Nothing logged since Sunday", noon(day("lf", "2026-12-27"))[0]);
        assertEquals("Nothing logged since Wednesday", noon(day("lf", "2026-12-23"))[0]);
        assertEquals("Nothing logged for 7 days", noon(day("lf", "2026-12-22"))[0]);
        assertEquals("Nothing logged for 19 days", noon(day("lf", "2026-12-10"))[0]);
        // never
        assertEquals("Log your first meal", noon(day())[0]);
        assertNotNull(evening(day()));
        assertEquals("a word that is no day", "Log your first meal", noon(day("lf", "soon"))[0]);
        // trained today, no food: the evening says so
        assertTrue(evening(day("lf", "2026-12-28", "done", true, "wn", "Push day", "wmin", 52))[1].endsWith("\nPush day · 52 min ✓"));
    }

    @Test
    public void aFoodFromAWidgetCounts() throws Exception {
        JSONObject sug = new JSONObject("{\"n\":\"Dosa\",\"s\":\"Dosa\",\"kcal\":168,\"p\":4,\"ids\":[\"d\"]}");
        long two = V173RemindTest.at(14, 0), half9 = V173RemindTest.at(20, 30);
        assertNotNull(noon(day("lf", "2026-12-20")));
        WLog.add(c, sug, "b", V173RemindTest.at(9, 0));
        assertNull(MealCheck.missing(new Face.Day(c, two), false));
        assertNull(MealCheck.missing(new Face.Day(c, half9), true));
        // yesterday's: the afternoon stays quiet, the evening comes
        assertNotNull(noon(day("lf", "2026-12-20")));
        WLog.add(c, sug, "d", V173RemindTest.at(20, 0) - Brief.DAY);
        assertNull(MealCheck.missing(new Face.Day(c, two), false));
        assertNotNull(MealCheck.missing(new Face.Day(c, half9), true));
    }

    @Test
    public void gymDayNotOpenedForDays() throws Exception {
        JSONObject d = day("day", "2026-12-27", "lf", "2026-12-27", "nf", 4, "kcal", 1800);          // the page last ran on Sunday, with food logged
        long mon14 = V173RemindTest.at(14, 0) - Brief.DAY, mon20 = V173RemindTest.at(20, 30) - Brief.DAY;
        assertNull("Monday afternoon: Sunday was logged", at(d, null, mon14, false));
        assertNotNull("Monday evening", at(d, null, mon20, true));
        assertEquals("Nothing logged since Sunday", at(d, null, V173RemindTest.at(14, 0), false)[0]);
        Calendar t = Calendar.getInstance();
        for (int i = 1; i < 30; i++) {
            t.setTimeInMillis(V173RemindTest.at(14, 0));
            t.add(Calendar.DAY_OF_YEAR, i);
            assertNotNull("afternoon " + i, at(d, null, t.getTimeInMillis(), false));
            t.set(Calendar.HOUR_OF_DAY, 20);
            assertNotNull("evening " + i, at(d, null, t.getTimeInMillis(), true));
        }
    }

    @Test
    public void someoneWhoOnlyTrains() throws Exception {
        for (Object[] k : new Object[][]{{"fo", false}, {"food", false}}) {
            JSONObject d = day(k);
            assertNull(noon(d.put("lw", "2026-12-29")));
            assertNull(evening(d));
            // trained yesterday, Push day planned today: the evening only
            assertNull(noon(d.put("lw", "2026-12-28")));
            String[] l = evening(d);
            assertEquals("Did you train today?", l[0]);
            assertEquals("Push day was planned for today. Adding a workout takes a minute.", l[1]);
            assertEquals("", l[2]);
            assertNull("two days ago: not in the afternoon", noon(d.put("lw", "2026-12-27")));
            // three days without one: both
            l = noon(d.put("lw", "2026-12-25"));
            assertEquals("Push day is still to do today", l[0]);
            assertEquals("About 55 min. Tap Start when you’re there. Your last workout was on Friday.", l[1]);
            assertEquals("d1", l[3]);
            assertNotNull(evening(d));
            assertTrue(noon(d.put("lw", "2026-12-15"))[1].endsWith(" Your last workout was 14 days ago."));
            // never on a rest day
            d.getJSONObject("plan").getJSONObject("2026-12-29").put("w", "").remove("id");
            assertNull(noon(d));
            assertNull(evening(d));
        }
        // the week's goal is reached
        JSONObject d = day("fo", false, "lw", "2026-12-25"), w = new JSONObject().put("ws", V173RemindTest.at(0, 0) - Brief.DAY).put("n", 3).put("goal", 3).put("days", new JSONArray("[1,0,0,0,0,0,0]"));
        assertNull(at(d, w, V173RemindTest.at(14, 0), false));
        assertNull(at(d, w, V173RemindTest.at(20, 30), true));
        assertNotNull(at(d, w.put("n", 2), V173RemindTest.at(14, 0), false));
        assertNull("trained today, by the week", at(d, w.put("days", new JSONArray("[0,1,0,0,0,0,0]")), V173RemindTest.at(14, 0), false));
        // no weekly plan
        d = day("fo", false, "plan", V173RemindTest.o("{'2026-12-29':{'w':'','up':'Legs'}}"));
        d.getJSONObject("x").put("nx", "d2");
        assertNull(evening(d.put("lw", "2026-12-28")));
        assertNull(noon(d.put("lw", "2026-12-27")));
        assertEquals("Adding a workout takes a minute.", evening(d)[1]);
        String[] l = noon(d.put("lw", "2026-12-26"));
        assertEquals("Next: Legs", l[0]);
        assertEquals("d2", l[3]);
        // nothing at all yet
        d = day("fo", false, "plan", new JSONObject());
        assertEquals("Ready for a workout?", noon(d)[0]);
        assertEquals("Did you train today?", evening(d)[0]);
    }

    Notification shown(int id) {
        return shadowOf(nm).getNotification(id);
    }

    void today(JSONObject d) throws Exception {
        String k = Nudges.dayKey(System.currentTimeMillis());
        d.put("day", k).put("plan", new JSONObject().put(k, V173RemindTest.o("{'w':'Push day','id':'d1','kt':2400}")));
        WorkoutNotifier.prefs(c).edit().clear().putString("tData", d.toString()).commit();
        nm.cancelAll();
    }

    @Test
    public void whatThePhoneShows() throws Exception {
        String k = Nudges.dayKey(System.currentTimeMillis());
        // logged today: nothing comes, but "Show me one now" does
        JSONObject d = day("lf", k, "nf", 3, "nm", 2, "kcal", 900, "p", 40);
        today(d);
        MealCheck.show(c);
        Wrap.show(c);
        assertNull(shown(MealCheck.ID));
        assertNull(shown(Wrap.ID));
        MealCheck.show(c, true);
        Wrap.show(c, true);
        assertNotNull(shown(MealCheck.ID));
        assertNotNull(shown(Wrap.ID));
        // "Every day": both come, with how the day stands
        d.remove("rq");
        today(d);
        MealCheck.show(c);
        Wrap.show(c);
        assertNotNull(shown(MealCheck.ID));
        assertTrue(String.valueOf(shown(Wrap.ID).extras.getCharSequence(Notification.EXTRA_TEXT)).contains("2 meals"));
        // nothing logged for long: both, with their buttons
        d = day("lf", "2026-11-02");
        today(d);
        MealCheck.show(c);
        Wrap.show(c);
        for (int id : new int[]{MealCheck.ID, Wrap.ID}) {
            Notification n = shown(id);
            assertNotNull(n);
            assertEquals(2, n.actions.length);
            assertTrue(String.valueOf(n.actions[0].title).startsWith("Add"));
            assertEquals("Meal photo", String.valueOf(n.actions[1].title));
        }
        assertTrue(String.valueOf(shown(MealCheck.ID).extras.getCharSequence(Notification.EXTRA_TITLE)).startsWith("Nothing logged for "));
        assertEquals("Nothing logged today", String.valueOf(shown(Wrap.ID).extras.getCharSequence(Notification.EXTRA_TITLE)));
        // the gym: Start in the afternoon, a question in the evening
        today(day("fo", false));
        MealCheck.show(c);
        Wrap.show(c);
        assertEquals("Start", String.valueOf(shown(MealCheck.ID).actions[0].title));
        assertEquals("Did you train today?", String.valueOf(shown(Wrap.ID).extras.getCharSequence(Notification.EXTRA_TITLE)));
        // the switches still switch
        d = day("lf", "2026-11-02", "mOn", false, "wOn", false);
        today(d);
        MealCheck.show(c);
        Wrap.show(c);
        assertNull(shown(MealCheck.ID));
        assertNull(shown(Wrap.ID));
    }
}
