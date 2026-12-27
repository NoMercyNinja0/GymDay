package app.gymday;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

import java.util.Calendar;

/** 1.73: two reminders a day that get GymDay opened: every afternoon (MealCheck.noon), every evening (Wrap), and the way to turn them on. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34, 36})
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class V173RemindTest {
    Context c;
    NotificationManager nm;

    @Before
    public void start() {
        c = RuntimeEnvironment.getApplication();
        nm = c.getSystemService(NotificationManager.class);
    }

    static long at(int h, int m) {
        Calendar t = Calendar.getInstance();
        t.set(2026, Calendar.DECEMBER, 29, h, m, 0);          // a Tuesday
        t.set(Calendar.MILLISECOND, 0);
        return t.getTimeInMillis();
    }

    static JSONObject o(String s) throws Exception {
        return new JSONObject(s.replace('\'', '"'));
    }

    /** What the page says on 29 Dec: Push day planned today, Legs on Thursday, nothing logged yet. */
    static JSONObject day() throws Exception {
        return o("{'v':2,'r3':1,'fo':true,'day':'2026-12-29','food':true,'nf':0,'kcal':0,'p':0,'kt':2400,'pt':112,'done':false,'mOn':true,'mMin':840,'wOn':true,'wMin':1230,"
                + "'plan':{'2026-12-29':{'w':'Push day','id':'d1','kt':2400},'2026-12-30':{'w':'','kt':2400},'2026-12-31':{'w':'Legs','id':'d2','kt':2400}},"
                + "'x':{'gym':true,'days':{'d1':{'n':6,'m':55},'d2':{'n':5,'m':48}},'got':[],'us':{'l':{'n':'Dal, rice','s':'Dal + 1','kcal':520,'p':18,'ids':['a']}}}}");
    }

    String[] noon(JSONObject d, long now) {
        c.getSharedPreferences("gymday", Context.MODE_PRIVATE).edit().putString("tData", d.toString()).commit();
        return MealCheck.noon(new Face.Day(c, now));
    }

    static JSONObject set(JSONObject d, Object... kv) throws Exception {
        for (int i = 0; i < kv.length; i += 2) d.put((String) kv[i], kv[i + 1]);
        return d;
    }

    @Test
    public void theAfternoonSaysTheOneNextThing() throws Exception {
        // nothing logged: food first, and the workout still to come
        String[] l = noon(day(), at(14, 0));
        assertEquals("Log your first meal", l[0]);
        assertEquals("Type what you ate or add a photo. It takes a few seconds.\nPush day is still to come today, about 55 min.", l[1]);
        assertEquals("food", l[2]);
        assertEquals("", l[3]);
        // breakfast is in, lunch isn't
        JSONObject d = set(day(), "nf", 2, "kcal", 540, "p", 22);
        d.getJSONObject("x").put("got", new JSONArray().put("b"));
        l = noon(d, at(14, 0));
        assertEquals("Time to add your lunch", l[0]);
        assertEquals("540 kcal and 22 of 112 g protein so far.\nPush day is still to come today, about 55 min.", l[1]);
        assertEquals("food", l[2]);
        // at 11 it is no time for lunch: the workout
        l = noon(d, at(11, 0));
        assertEquals("Push day is still to do", l[0]);
        assertEquals("About 55 min. Food today: 540 kcal and 22 of 112 g protein so far.", l[1]);
        assertEquals("", l[2]);
        assertEquals("d1", l[3]);
        // lunch is in: the workout, with Start
        d.getJSONObject("x").put("got", new JSONArray().put("b").put("l"));
        l = noon(set(d, "kcal", 1240, "p", 61, "nf", 4), at(14, 0));
        assertEquals("Push day is still to do", l[0]);
        assertEquals("d1", l[3]);
        // and trained: the protein to go
        l = noon(set(d, "done", true), at(14, 0));
        assertEquals("51 g protein to go", l[0]);
        assertEquals("1,240 kcal and 61 of 112 g protein so far. Tap to see what fits.", l[1]);
        assertEquals("foodtab", l[2]);
        // all of it: how the day stands
        l = noon(set(d, "p", 110), at(14, 0));
        assertEquals("Your day so far", l[0]);
        assertEquals("foodtab", l[2]);
    }

    @Test
    public void whoeverDoesNotOpenGymDayHearsFromItEveryDay() throws Exception {
        JSONObject d = day();          // written on the 29th
        Calendar t = Calendar.getInstance();
        for (int i = 1; i < 25; i++) {
            t.setTimeInMillis(at(14, 0));
            t.add(Calendar.DAY_OF_YEAR, i);
            String[] l = noon(d, t.getTimeInMillis());
            assertNotNull("day " + i, l);
            assertFalse(l[0].isEmpty() || l[1].isEmpty());
            assertEquals("food", l[2]);
            t.set(Calendar.HOUR_OF_DAY, 20);
            t.set(Calendar.MINUTE, 30);
            String[] w = Wrap.lines(d, t.getTimeInMillis());
            assertNotNull("evening " + i, w);
            assertFalse(w[0].isEmpty() || w[1].isEmpty());
        }
    }

    @Test
    public void someoneWhoOnlyTrainsIsAskedAboutTheGym() throws Exception {
        for (JSONObject d : new JSONObject[]{set(day(), "fo", false), set(day(), "food", false)}) {
            String[] l = noon(d, at(14, 0));
            assertEquals("Push day is still to do today", l[0]);
            assertEquals("About 55 min. Tap Start when you’re there.", l[1]);
            assertEquals("d1", l[3]);
            l = noon(set(d, "done", true, "wn", "Push day"), at(14, 0));
            assertEquals("Workout done today", l[0]);
            assertEquals("Legs on Thursday. Tap to see what you lifted.", l[1]);
            String[] w = Wrap.lines(set(d, "done", false, "wn", ""), at(20, 30));
            assertFalse("no word about meals", (w[0] + w[1]).toLowerCase().contains("meal"));
            assertEquals("", w[2]);
        }
        JSONObject d = set(day(), "food", false);
        d.getJSONObject("plan").getJSONObject("2026-12-29").put("w", "").remove("id");
        String[] l = noon(d, at(14, 0));
        assertEquals("Rest day today", l[0]);
        assertEquals("Legs on Thursday. Tap to see how rested your muscles are.", l[1]);
        // no weekly plan: the day that comes next
        d.put("plan", o("{'2026-12-29':{'w':'','up':'Legs'}}")).getJSONObject("x").put("nx", "d2");
        l = noon(d, at(14, 0));
        assertEquals("Next: Legs", l[0]);
        assertEquals("About 48 min. Whenever you’re ready.", l[1]);
        assertEquals("d2", l[3]);
        // nothing known at all
        d.put("plan", new JSONObject());
        l = noon(d, at(14, 0));
        assertEquals("Ready for a workout?", l[0]);
        String[] w = Wrap.lines(d, at(20, 30));
        assertNotNull("the evening always comes", w);
        assertEquals("Did you train today? It takes a minute to add.", w[1]);
        d.remove("r3");
        assertNull("as in 1.72 without r3", Wrap.lines(d, at(20, 30)));
    }

    @Test
    public void withoutThePagesWordItIsTheOldMealReminder() throws Exception {
        JSONObject d = day();
        d.remove("r3");
        assertEquals("No meals logged yet today. Type what you ate or add a photo.", MealCheck.lines(d, at(14, 0))[1]);
        assertNull(MealCheck.lines(d.put("nf", 2), at(14, 0)));
        // food logged by someone who seemed to only train: the evening tells of it
        String[] w = Wrap.lines(set(day(), "fo", false, "nf", 2, "nm", 1, "kcal", 500), at(20, 30));
        assertTrue(w[1], w[1].startsWith("1 meal · 500 kcal"));
    }

    Notification shown(int id) {
        return shadowOf(nm).getNotification(id);
    }

    @Test
    public void itComesWithItsButtons() throws Exception {
        long now = System.currentTimeMillis();
        String today = Nudges.dayKey(now);
        JSONObject d = set(day(), "day", today);
        d.put("plan", new JSONObject().put(today, o("{'w':'Push day','id':'d1','kt':2400}")));
        c.getSharedPreferences("gymday", Context.MODE_PRIVATE).edit().putString("tData", d.toString()).commit();
        MealCheck.show(c);
        Notification n = shown(MealCheck.ID);
        assertNotNull(n);
        assertFalse(String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TEXT)).contains("\n"));
        assertTrue(n.actions.length >= 2);
        assertEquals("Meal photo", String.valueOf(n.actions[n.actions.length - 1].title));
        assertEquals("Afternoon", String.valueOf(nm.getNotificationChannel(MealCheck.CH).getName()));
        // the workout: Start, and nothing about food
        nm.cancelAll();
        d.put("fo", false);
        c.getSharedPreferences("gymday", Context.MODE_PRIVATE).edit().putString("tData", d.toString()).commit();
        MealCheck.show(c);
        n = shown(MealCheck.ID);
        assertEquals(1, n.actions.length);
        assertEquals("Start", String.valueOf(n.actions[0].title));
        Intent i = shadowOf(n.actions[0].actionIntent).getSavedIntent();
        assertEquals(MainActivity.ACTION_START, i.getAction());
        assertEquals("d1", i.getStringExtra("day"));
        // switched off: quiet, but "Show me one now" shows it
        nm.cancelAll();
        d.put("mOn", false).put("wOn", false);
        c.getSharedPreferences("gymday", Context.MODE_PRIVATE).edit().putString("tData", d.toString()).commit();
        MealCheck.show(c);
        Wrap.show(c);
        assertNull(shown(MealCheck.ID));
        assertNull(shown(Wrap.ID));
        MealCheck.show(c, true);
        Wrap.show(c, true);
        assertNotNull(shown(MealCheck.ID));
        assertNotNull(shown(Wrap.ID));
    }

    @Test
    public void theAlarmGoesOnFromDayToDay() throws Exception {
        c.getSharedPreferences("gymday", Context.MODE_PRIVATE).edit().putString("tData", set(day(), "nf", 5, "kcal", 1900).toString()).commit();
        AlarmManager am = c.getSystemService(AlarmManager.class);
        new MealCheck().onReceive(c, new Intent(c, MealCheck.class).setAction(MealCheck.ACTION));
        assertNotNull("it came although food is logged", shown(MealCheck.ID));
        long next = MealCheck.due(Brief.data(c), System.currentTimeMillis());
        boolean set = false;
        for (org.robolectric.shadows.ShadowAlarmManager.ScheduledAlarm a : shadowOf(am).getScheduledAlarms()) set |= Math.abs(a.getTriggerAtMs() - next) < 2000;
        assertTrue("and the next one is set", set);
        // after an update the phone sets them again by itself
        new Wrap().onReceive(c, new Intent(Intent.ACTION_MY_PACKAGE_REPLACED));
        next = Wrap.due(Brief.data(c), System.currentTimeMillis());
        set = false;
        for (org.robolectric.shadows.ShadowAlarmManager.ScheduledAlarm a : shadowOf(am).getScheduledAlarms()) set |= Math.abs(a.getTriggerAtMs() - next) < 2000;
        assertTrue(set);
    }

    /** The page of the phone that GymDay opened, or null (the phone's own question is no page). */
    private static String opened(MainActivity a) {
        String got = null;
        for (Intent i = shadowOf(a).getNextStartedActivity(); i != null; i = shadowOf(a).getNextStartedActivity())
            if (!"android.content.pm.action.REQUEST_PERMISSIONS".equals(i.getAction())) got = i.getAction();
        return got;
    }

    private static void idle() {
        shadowOf(android.os.Looper.getMainLooper()).idle();
    }

    @Test
    public void turningThemOnAsksOrOpensThePhonesPage() throws Exception {
        shadowOf(nm).setNotificationsEnabled(false);
        MainActivity a = Robolectric.buildActivity(MainActivity.class).setup().get();
        idle();
        opened(a);          // what the start itself opened
        SmokeTestCalls.call(a, "notifTurnOn");
        idle();
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            assertNull("the phone asks first", opened(a));
            assertEquals("android.permission.POST_NOTIFICATIONS", shadowOf(a).getLastRequestedPermission().requestedPermissions[0]);
            int code = shadowOf(a).getLastRequestedPermission().requestCode;
            // a no at once, and Android won't ask again: the phone's page
            a.onRequestPermissionsResult(code, new String[]{"android.permission.POST_NOTIFICATIONS"}, new int[]{PackageManager.PERMISSION_DENIED});
            idle();
            assertEquals("android.settings.APP_NOTIFICATION_SETTINGS", opened(a));
            // the phone's question is already open (a second tap): Android answers at once with an empty list, which is no answer
            SmokeTestCalls.call(a, "notifTurnOn");
            idle();
            a.onRequestPermissionsResult(code, new String[0], new int[0]);
            idle();
            assertNull("an empty answer opens nothing", opened(a));
            // a real no (after a while): nothing opens by itself
            org.robolectric.shadows.ShadowSystemClock.advanceBy(java.time.Duration.ofSeconds(3));
            a.onRequestPermissionsResult(code, new String[]{"android.permission.POST_NOTIFICATIONS"}, new int[]{PackageManager.PERMISSION_DENIED});
            idle();
            assertNull(opened(a));
            // the old way of asking never opens a page by itself
            SmokeTestCalls.call(a, "notifAsk");
            idle();
            a.onRequestPermissionsResult(code, new String[]{"android.permission.POST_NOTIFICATIONS"}, new int[]{PackageManager.PERMISSION_DENIED});
            idle();
            assertNull(opened(a));
        } else assertEquals("android.settings.APP_NOTIFICATION_SETTINGS", opened(a));
        // allowed already: nothing to open
        shadowOf(nm).setNotificationsEnabled(true);
        SmokeTestCalls.call(a, "notifTurnOn");
        idle();
        assertNull(opened(a));
    }
}
