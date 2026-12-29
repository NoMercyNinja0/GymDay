package app.gymday;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.Shadows;
import org.robolectric.annotation.Config;

import java.util.Calendar;

/** 1.78 (97): yesterday in one sentence, first in the morning's message. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34, 36})
public class V178DayTest {
    private static final String S = "Yesterday you did Leg day (14 sets, 52 min), with a record on Squat, and logged 3 meals (1,840 kcal, 96 g protein).", G = "Yesterday you did Leg day (14 sets, 52 min), with a record on Squat.";
    private Context c;
    private long now;

    @Before
    public void start() {
        c = RuntimeEnvironment.getApplication();
        now = System.currentTimeMillis();
        c.getSharedPreferences("gymday", Context.MODE_PRIVATE).edit().clear().commit();
    }

    private static String day(long now, int plus) {
        Calendar t = Calendar.getInstance();
        t.setTimeInMillis(now);
        t.add(Calendar.DAY_OF_YEAR, plus);
        return Nudges.dayKey(t.getTimeInMillis());
    }

    /** What the page writes in the evening of the day before. */
    private JSONObject data() throws Exception {
        JSONObject plan = new JSONObject().put(day(now, 0), new JSONObject().put("w", "Push day").put("kt", 2960)).put(day(now, 1), new JSONObject().put("w", "").put("kt", 2960));
        return new JSONObject().put("v", 2).put("day", day(now, -1)).put("bOn", true).put("bMin", 450).put("food", true).put("plan", plan).put("wkGoal", 4).put("wkDone", 2).put("wkEnd", now + 3 * 86400000L)
                .put("yOn", true).put("yl", new JSONObject().put(day(now, -1), new JSONArray().put(S).put(G)).put(day(now, -2), new JSONArray().put("Yesterday you logged 2 meals.").put("")));
    }

    private Notification shown(JSONObject d) {
        c.getSharedPreferences("gymday", Context.MODE_PRIVATE).edit().putString("tData", d.toString()).commit();
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.cancelAll();
        Brief.show(c);
        return Shadows.shadowOf(nm).getNotification(Brief.ID);
    }

    private static String text(Notification n) {
        return String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TEXT));
    }

    private static String big(Notification n) {
        return String.valueOf(n.extras.getCharSequence(Notification.EXTRA_BIG_TEXT));
    }

    @Test
    public void theSentenceOfTheDayBefore() throws Exception {
        assertEquals(S, Brief.yesterday(c, data(), now));
        // the page was opened after midnight: both days are in it, and yesterday's is taken
        JSONObject d = data().put("day", day(now, 0));
        d.getJSONObject("yl").put(day(now, 0), new JSONArray().put("Yesterday you logged 1 meal.").put(""));
        assertEquals(S, Brief.yesterday(c, d, now));
        // the next morning the same data is about the day before: nothing was written for it
        assertEquals("", Brief.yesterday(c, data(), now + 86400000L));
    }

    @Test
    public void quietWhenThereIsNothingToSay() throws Exception {
        assertEquals("", Brief.yesterday(c, data().put("yOn", false), now));
        assertEquals("", Brief.yesterday(c, new JSONObject(), now));
        JSONObject d = data();
        d.remove("yl");
        assertEquals("", Brief.yesterday(c, d, now));
        assertEquals("", Brief.yesterday(c, data().put("yl", new JSONArray()), now));
        assertEquals("", Brief.yesterday(c, data().put("yl", new JSONObject().put(day(now, -1), "x")), now));
        assertEquals("", Brief.yesterday(c, data().put("yl", new JSONObject().put(day(now, -1), new JSONArray().put(5))), now));
        assertEquals("", Brief.yesterday(c, data().put("yl", new JSONObject().put(day(now, -1), new JSONArray().put("a\nb"))), now));
        assertEquals("", Brief.yesterday(c, data().put("yl", new JSONObject().put(day(now, -1), new JSONArray().put(new String(new char[401]).replace('\0', 'a')))), now));
        // the card in GymDay has said it this morning
        assertEquals("", Brief.yesterday(c, data().put("ySeen", day(now, 0)), now));
        assertEquals(S, Brief.yesterday(c, data().put("ySeen", day(now, -1)), now));
    }

    @Test
    public void foodAddedFromAWidgetAndNotCountedYet() throws Exception {
        JSONObject dosa = new JSONObject().put("k", "food").put("n", "Dosa").put("kcal", 168).put("p", 4);
        Calendar t = Calendar.getInstance();
        t.setTimeInMillis(now);
        t.add(Calendar.DAY_OF_YEAR, -1);
        assertNotNull(WLog.add(c, dosa, "d", t.getTimeInMillis()));
        assertEquals("the training only: the meals would be wrong", G, Brief.yesterday(c, data(), now));
        assertEquals("only food that day: nothing", "", Brief.yesterday(c, data().put("yl", new JSONObject().put(day(now, -1), new JSONArray().put("Yesterday you logged 2 meals.").put(""))), now));
    }

    @Test
    public void inTheMessage() throws Exception {
        Notification n = shown(data());
        assertEquals("closed, its line", S, text(n));
        assertTrue(big(n), big(n).startsWith(S + "\n") && big(n).contains("Today: Push day") && big(n).contains("2 of 4 workouts done this week"));
        n = shown(data().put("yOn", false));
        assertFalse(text(n), text(n).contains("Yesterday"));
        assertTrue(big(n), big(n).contains("Today: Push day"));
        n = shown(data().put("bOn", false));
        assertNull("the morning is off: nothing", n);
    }

    @Test
    public void openedWithThePicture() throws Exception {
        for (int i = 0; i < 2; i++) {
            boolean y = i == 0;
            JSONObject x = new JSONObject().put("gym", true).put("days", new JSONObject());
            Notification n = shown(data().put("x", x).put("yOn", y));
            assertNotNull(n.bigContentView);
            View v = n.bigContentView.apply(c, new FrameLayout(c));
            TextView t = v.findViewById(R.id.n_text);
            String s = String.valueOf(t.getText());
            assertEquals(s, y, s.startsWith(S + "\n"));
            assertTrue(s, s.contains("Push day today"));
            assertEquals("room for it", y ? 5 : 3, t.getMaxLines());
            assertEquals("the calories only when there is room", !y, s.contains("kcal and") || s.contains("2,960 kcal"));
        }
    }
}
