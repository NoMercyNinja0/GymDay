package app.gymday;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

/** 1.80: a tap outside GymDay opens what it is about, Finish opens the finished workout, and a reminder's button says what it did. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34, 36})
public class V180TapTest {
    private Context c;
    private NotificationManager nm;

    @Before
    public void start() {
        c = RuntimeEnvironment.getApplication();
        nm = c.getSystemService(NotificationManager.class);
        c.getSharedPreferences("gymday", Context.MODE_PRIVATE).edit().clear().commit();
        WorkoutNotifier.prefs(c).edit().clear().commit();
        nm.cancelAll();
    }

    private static Intent of(PendingIntent p) {
        return shadowOf(p).getSavedIntent();
    }

    private Notification shown(int id) {
        return shadowOf(nm).getNotification(id);
    }

    private static String title(Notification n) {
        return String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TITLE));
    }

    private static String text(Notification n) {
        return String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TEXT));
    }

    /** How many taps wait for the page. */
    private int logged() throws Exception {
        String w = WLog.waiting(c);
        JSONArray l = w == null || w.isEmpty() ? null : new JSONObject(w).optJSONArray("add");
        return l == null ? 0 : l.length();
    }

    /** Where a tap leads. */
    private static void leads(String what, String to, PendingIntent p) {
        assertTrue(what + ": it opens GymDay", shadowOf(p).isActivityIntent());
        assertEquals(what, MainActivity.ACTION_GO, of(p).getAction());
        assertEquals(what, to, of(p).getStringExtra("to"));
    }

    @Test
    public void everyTapOpensWhatItIsAbout() throws Exception {
        for (boolean paused : new boolean[]{false, true}) {
            Notification n = WorkoutNotifier.build(c, new JSONObject(LookTest.run(paused, "Bench press", "Set 3 of 4", "60 kg × 8")), true);
            leads("the running workout", "workout", n.contentIntent);
        }
        WorkoutNotifier.saved(c, new JSONObject());
        leads("Workout saved", "saved", shown(WorkoutNotifier.ID_SAVED).contentIntent);
        WorkoutNotifier.saved(c, "Push day saved", "58 min in the gym");
        leads("Workout saved, in words", "saved", shown(WorkoutNotifier.ID_SAVED).contentIntent);
        WorkoutNotifier.remind(c, "Still training?", "x", "still");
        leads("Still training?", "still", shown(WorkoutNotifier.ID_REMIND).contentIntent);
        WorkoutNotifier.gymDay(c, "Something else");
        leads("the gym day", "today", shown(WorkoutNotifier.ID_REMIND).contentIntent);
        // each has its own number, so one never takes another's place
        PendingIntent[] all = {WorkoutNotifier.action(c, "finish"), WorkoutNotifier.at(c, "workout", 182), WorkoutNotifier.at(c, "saved", 183), WorkoutNotifier.at(c, "still", 184), WorkoutNotifier.at(c, "today", 185)};
        String[] to = {"finish", "workout", "saved", "still", "today"};
        for (int i = 0; i < all.length; i++) assertEquals(to[i], of(all[i]).getStringExtra("to"));
    }

    @Test
    public void finishOpensGymDayAndOnlyGymDaysOwn() throws Exception {
        PendingIntent p = WorkoutNotifier.action(c, "finish");
        leads("Finish", "finish", p);
        assertEquals(MainActivity.widgetToken(c), of(p).getStringExtra("tok"));
        for (String k : new String[]{"tick", "next", "pause", "resume"}) assertTrue(k + " still works without opening GymDay", shadowOf(WorkoutNotifier.action(c, k)).isBroadcastIntent());
        // the card's own button is that one
        Notification n = WorkoutNotifier.build(c, new JSONObject(LookTest.run(true, "Bench press", "Set 3 of 4", "60 kg × 8")), true);
        if (android.os.Build.VERSION.SDK_INT >= 36) {
            boolean found = false;
            for (Notification.Action a : n.actions) if (String.valueOf(a.title).contains("Finish")) { found = true; leads("the card's Finish", "finish", a.actionIntent); }
            assertTrue("paused: Finish is on the card", found);
        } else {          // the opened card has its own two buttons
            android.view.View v = n.bigContentView.apply(c, new android.widget.FrameLayout(c));
            assertEquals("Finish", String.valueOf(((android.widget.TextView) v.findViewById(R.id.l_b1t)).getText()));
            v.findViewById(R.id.l_b1).performClick();
            Intent i = shadowOf((android.app.Application) c).getNextStartedActivity();
            assertNotNull("the card's Finish opens GymDay", i);
            assertEquals("finish", i.getStringExtra("to"));
            assertEquals(MainActivity.widgetToken(c), i.getStringExtra("tok"));
            // a watch, which can't draw the card, still finishes it without opening the phone
            for (Notification.Action a : new Notification.WearableExtender(n).getActions()) assertTrue(String.valueOf(a.title), shadowOf(a.actionIntent).isBroadcastIntent());
        }
        // the page is told, once
        assertEquals("finish", SmokeTestCalls.call(Robolectric.buildActivity(MainActivity.class, of(p)).create().get(), "pendingGo"));
        // another app that says "finish" without GymDay's own word is not heard
        Intent odd = new Intent(c, MainActivity.class).setAction(MainActivity.ACTION_GO).putExtra("to", "finish");
        assertEquals("", SmokeTestCalls.call(Robolectric.buildActivity(MainActivity.class, odd).create().get(), "pendingGo"));
        assertEquals("", SmokeTestCalls.call(Robolectric.buildActivity(MainActivity.class, new Intent(odd).putExtra("tok", "x")).create().get(), "pendingGo"));
        for (String to : new String[]{"workout", "saved", "still", "today"}) assertEquals(to, SmokeTestCalls.call(Robolectric.buildActivity(MainActivity.class, of(WorkoutNotifier.at(c, to, 190))).create().get(), "pendingGo"));
    }

    @Test
    public void addSaysWhatItDidWithUndo() throws Exception {
        JSONObject idli = new JSONObject().put("k", "food").put("id", "f1").put("n", "2 idli").put("kcal", 155.6).put("p", 5);
        nm.notify(77, new Notification.Builder(c, "x").build());
        new ActionReceiver().onReceive(c, of(Nudges.adds(c, idli, "b", 71, 77)));
        assertNull("the reminder goes", shown(77));
        Notification n = shown(95);
        assertNotNull(n);
        assertEquals("Added: 2 idli", title(n));
        assertEquals("156 kcal", text(n));
        assertEquals("it goes by itself after ten seconds", 10000, n.getTimeoutAfter());
        leads("a tap on it", "today", n.contentIntent);
        assertEquals(1, logged());
        assertEquals("Undo", String.valueOf(n.actions[0].title));
        new ActionReceiver().onReceive(c, of(n.actions[0].actionIntent));
        assertNull("Undo: said and gone", shown(95));
        assertEquals("and not logged", 0, logged());
    }

    @Test
    public void takenHasNoCaloriesAndAWidgetSaysNothing() throws Exception {
        JSONObject pill = new JSONObject().put("k", "supp").put("id", "s1").put("n", "Creatine, 5 g").put("kcal", 0);
        new ActionReceiver().onReceive(c, of(Nudges.adds(c, pill, "", 72, 78)));
        assertEquals("Taken: Creatine, 5 g", title(shown(95)));
        assertFalse(shown(95).extras.containsKey(Notification.EXTRA_TEXT) && !text(shown(95)).equals("null") && !text(shown(95)).isEmpty());
        nm.cancelAll();
        new ActionReceiver().onReceive(c, of(WLog.adds(c, new JSONObject().put("k", "food").put("id", "f2").put("n", "Curd").put("kcal", 90), "l", 73)));
        assertNull("+ on a widget shows it there, not in a notification", shown(95));
    }

    @Test
    public void inAnHourSaysWhen() throws Exception {
        long now = System.currentTimeMillis();
        WorkoutNotifier.prefs(c).edit().putString("sRem", new JSONArray().put(new JSONObject().put("t", now - 60000).put("id", "s1").put("title", "Creatine").put("text", "5 g")).toString()).commit();
        new Nudges().onReceive(c, new Intent(c, Nudges.class).setAction(Nudges.ACT_SUPP));
        Notification n = shown(Nudges.ID_SUPP0 + Math.abs("s1".hashCode() % 30));
        new Nudges().onReceive(c, of(n.actions[1].actionIntent));
        assertTrue(title(shown(95)), title(shown(95)).matches("I’ll remind you again at \\d{1,2}:\\d{2}.*"));
        assertEquals("Creatine", text(shown(95)));
        assertTrue("nothing to undo there", shown(95).actions == null || shown(95).actions.length == 0);
    }
}
