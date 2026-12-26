package app.gymday;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

import java.util.Calendar;
import java.util.HashSet;
import java.util.Set;

/**
 * 1.63 (spec 6): the morning brief, the evening wrap-up and the meal reminder say their fixed words in one of a few wordings the
 * page sends ("wd"), picked by the day of the year: the same all day, something new the next day. The first of each list is the
 * wording up to 1.62. Only words change: the numbers and their order never do, and anything odd falls back to the fixed words.
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34, 36})
public class V163NativeTest {

    static long at(int y, int mo, int d, int h, int mi) {
        Calendar c = Calendar.getInstance();
        c.set(y, mo - 1, d, h, mi, 0);
        c.set(Calendar.MILLISECOND, 0);
        return c.getTimeInMillis();
    }

    static int doy(long t) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(t);
        return c.get(Calendar.DAY_OF_YEAR);
    }

    /** The same lists as WD163 in native.js (t163n checks the two stay the same). */
    static JSONObject wd() throws Exception {
        return new JSONObject()
                .put("mt", new JSONArray().put("Good morning").put("Morning").put("Here's your day").put("Your morning brief").put("Today in GymDay"))
                .put("mf", new JSONArray().put("Tap for today's readiness and sleep").put("Open GymDay for today's readiness").put("Your readiness is one tap away"))
                .put("et", new JSONArray().put("Your day in GymDay").put("Your day in short").put("Today, wrapped up").put("How today went").put("Day done"))
                .put("en", new JSONArray().put("No meals logged today. Add them before you sleep.").put("Today's meals aren't in yet. Add them before bed.")
                        .put("Nothing logged for food today. A minute now keeps your week right."))
                .put("er", new JSONArray().put("No workout today").put("No training today").put("A day off the gym"))
                .put("ed", new JSONArray().put("Rest day").put("Rest day: recover well").put("Rest day today"))
                .put("mr", new JSONArray().put("Log your first meal").put("Nothing logged yet today").put("What have you eaten so far?"));
    }

    static String pick(JSONObject wd, String k, long t) throws Exception {
        JSONArray a = wd.getJSONArray(k);
        return a.getString(doy(t) % a.length());
    }

    @Test
    public void theMorningBriefPicksTheDaysWording() throws Exception {
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < 10; i++) {
            long now = at(2026, 12, 20, 7, 30) + i * Brief.DAY;
            String day = Nudges.dayKey(now);
            JSONObject d = new JSONObject().put("v", 2).put("day", day).put("ready", 78).put("rword", "Good to train").put("sl", 455)
                    .put("plan", new JSONObject().put(day, new JSONObject().put("w", "Push day").put("kt", 2960)));
            String[] plain = Brief.lines(d, now);
            String[] fresh = Brief.lines(new JSONObject(d.toString()).put("wd", wd()), now);
            assertEquals("Good morning", plain[0]);
            assertEquals(pick(wd(), "mt", now), fresh[0]);
            assertEquals("the numbers and their order never change", plain[1], fresh[1]);
            assertTrue(fresh[1], fresh[1].startsWith("Readiness 78 · Sleep 7 h 35 min\nToday: Push day"));
            seen.add(fresh[0]);
            // before the app is opened: the line that asks to tap changes too, and the same wording all day
            JSONObject old = new JSONObject().put("v", 2).put("day", "2026-01-01").put("wd", wd());
            String morning = Brief.lines(old, now)[1], later = Brief.lines(old, now + 10 * 60 * 60 * 1000L)[1];
            assertEquals(pick(wd(), "mf", now), morning);
            assertEquals("the same all day", morning, later);
        }
        assertEquals("all five titles over ten days", 5, seen.size());
    }

    @Test
    public void theFirstWordingIsTheOldOne() throws Exception {
        // a day of the year that is a multiple of 15 picks the first of every list (lists of 5 and of 3)
        long now = at(2026, 1, 15, 7, 30);       // day 15: 15 % 5 = 0 and 15 % 3 = 0
        assertEquals(15, doy(now));
        String day = Nudges.dayKey(now);
        JSONObject d = new JSONObject().put("v", 2).put("day", day).put("food", true).put("nf", 0).put("mOn", true).put("wd", wd())
                .put("plan", new JSONObject().put(day, new JSONObject().put("w", "")));
        assertEquals("Good morning", Brief.lines(d, now)[0]);
        String[] w = Wrap.lines(d, now);
        assertEquals("Your day in GymDay", w[0]);
        assertEquals("No meals logged today. Add them before you sleep.\nRest day", w[1]);
        assertEquals("Log your first meal", MealCheck.lines(d, now)[0]);
    }

    @Test
    public void theEveningWrapAndTheMealReminder() throws Exception {
        long now = at(2026, 12, 21, 20, 30);    // day 355: 355 % 5 = 0 for titles, 355 % 3 = 1 for the lists of three
        assertEquals(355, doy(now));
        String day = Nudges.dayKey(now);
        JSONObject rest = new JSONObject().put("v", 2).put("day", day).put("food", true).put("nf", 0).put("wd", wd())
                .put("plan", new JSONObject().put(day, new JSONObject().put("w", "")));
        String[] l = Wrap.lines(rest, now);
        assertEquals("Your day in GymDay", l[0]);
        assertEquals("Today's meals aren't in yet. Add them before bed.\nRest day: recover well", l[1]);
        assertEquals("still opens the Food tab", "food", l[2]);
        JSONObject none = new JSONObject().put("v", 2).put("day", day).put("food", true).put("nf", 4).put("nm", 2).put("kcal", 1500).put("p", 80).put("wd", wd())
                .put("wkGoal", 4).put("wkDone", 2).put("wkEnd", now + 3 * Brief.DAY)
                .put("plan", new JSONObject().put(day, new JSONObject().put("w", "Legs")));
        l = Wrap.lines(none, now);
        String plain = Wrap.lines(new JSONObject(none.toString()).put("wd", JSONObject.NULL), now)[1];
        assertTrue(l[1], l[1].startsWith("2 meals · 1,500 kcal · 80 g protein\nNo training today"));
        assertEquals("only the words change", plain.replace("No workout today", "No training today"), l[1]);
        JSONObject meal = new JSONObject().put("mOn", true).put("food", true).put("day", day).put("nf", 0).put("wd", wd());
        String[] m = MealCheck.lines(meal, at(2026, 12, 21, 14, 0));
        assertEquals("Nothing logged yet today", m[0]);
        assertEquals("No meals logged yet today. Type what you ate or add a photo.", m[1]);
        assertNull("still quiet once something is logged", MealCheck.lines(meal.put("nf", 1), now));
        // a workout done: the words around it are not touched
        JSONObject done = new JSONObject().put("v", 2).put("day", day).put("food", false).put("wn", "Push day").put("wmin", 55).put("wd", wd());
        assertEquals("Push day · 55 min ✓", Wrap.lines(done, now)[1]);
    }

    @Test
    public void theNewYearStartsTheListsAgain() throws Exception {
        long eve = at(2026, 12, 31, 20, 30), day1 = at(2027, 1, 1, 20, 30);
        assertEquals(365, doy(eve));
        assertEquals(1, doy(day1));
        JSONObject d = new JSONObject().put("v", 2).put("day", "x").put("food", true).put("wd", wd());
        assertEquals("Your day in GymDay", Wrap.lines(d, eve)[0]);
        assertEquals("Your day in short", Wrap.lines(d, day1)[0]);
    }

    @Test
    public void anythingOddFallsBackToTheFixedWords() throws Exception {
        long now = at(2026, 12, 22, 7, 30);     // day 356: 356 % 5 = 1, so a good list would say "Morning"
        String day = Nudges.dayKey(now);
        JSONObject base = new JSONObject().put("v", 2).put("day", day);
        assertEquals("Morning", Brief.lines(new JSONObject(base.toString()).put("wd", wd()), now)[0]);
        // one-item lists, so the odd item is the one picked whatever the day
        Object[] bad = {
                null,
                "not an object",
                new JSONObject(),
                new JSONObject().put("mt", new JSONArray()),
                new JSONObject().put("mt", "Morning"),
                new JSONObject().put("mt", new JSONArray().put(42)),
                new JSONObject().put("mt", new JSONArray().put("")),
                new JSONObject().put("mt", new JSONArray().put("   ")),
                new JSONObject().put("mt", new JSONArray().put(new String(new char[91]).replace('\0', 'a'))),
                new JSONObject().put("mt", new JSONArray().put("Two\nlines")),
                new JSONObject().put("mt", new JSONArray().put("Tab\there")),
                new JSONObject().put("mt", new JSONArray().put(JSONObject.NULL)),
                new JSONObject().put("mt", new JSONArray().put(new JSONArray().put("Morning"))),
                new JSONObject().put("mt", new JSONArray().put(new JSONObject().put("w", "Morning"))),
        };
        for (Object b : bad) {
            JSONObject d = new JSONObject(base.toString());
            if (b != null) d.put("wd", b);
            assertEquals(String.valueOf(b), "Good morning", Brief.lines(d, now)[0]);
        }
        // a short line with spaces around it is fine, without the spaces
        JSONObject ok = new JSONObject(base.toString()).put("wd", new JSONObject().put("mt", new JSONArray().put("  Morning  ")));
        assertEquals("Morning", Brief.lines(ok, now)[0]);
        assertEquals("exactly 90 letters is fine", 90, Brief.word(new JSONObject().put("wd", new JSONObject().put("k",
                new JSONArray().put(new String(new char[90]).replace('\0', 'b')))), "k", "x", now).length());
        assertEquals("no data at all", "x", Brief.word(null, "k", "x", now));
        assertNotEquals("Good morning", Brief.word(new JSONObject().put("wd", wd()), "mt", "Good morning", now));
    }

    @Test
    public void olderPagesAndTheOldDataAreUnchanged() throws Exception {
        long now = at(2026, 12, 22, 7, 30);
        // "v": 1 (a page before 1.51) never had "wd" and its brief is untouched even if one turns up
        JSONObject v1 = new JSONObject().put("wd", wd());
        assertEquals("Good morning", Brief.lines(v1, now)[0]);
        assertEquals("Tap for today's plan and readiness", Brief.lines(v1, now)[1]);
    }
}
