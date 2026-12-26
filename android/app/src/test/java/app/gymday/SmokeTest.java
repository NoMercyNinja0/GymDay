package app.gymday;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.Application;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.widget.Chronometer;
import android.widget.FrameLayout;
import android.widget.RemoteViews;
import android.widget.TextView;

import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;

/**
 * Runs the parts of GymDay that live outside its page (the workout card, its buttons, the keep-alive service,
 * the widget, the widget's Start button) against a stand-in for Android, on several Android versions.
 * It cannot show how they look on a real phone; it shows that they build, hold the right words and buttons, and do not crash.
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 33, 34, 36})
public class SmokeTest {
    static final String CARD = "{\"title\":\"Push day\",\"text\":\"Bench press · set 2 of 4\",\"chip\":\"Set 2/4\",\"base\":%d,\"paused\":false,\"elapsed\":0,"
            + "\"done\":5,\"total\":14,\"segs\":[4,3,3,4],\"btns\":[[\"tick\",\"Tick set ✓\"],[\"next\",\"Next exercise\"],[\"pause\",\"Pause\"]]}";
    static final String PAUSED = "{\"title\":\"Push day\",\"text\":\"Bench press · set 2 of 4\",\"chip\":\"Paused\",\"base\":1,\"paused\":true,\"elapsed\":754000,"
            + "\"done\":5,\"total\":14,\"segs\":[4,3,3,4],\"btns\":[[\"resume\",\"Resume\"],[\"finish\",\"Finish workout\"]]}";
    static final String DAY = "{\"id\":\"d1\",\"name\":\"Push day\"}";

    Application c;
    NotificationManager nm;

    @Before
    public void setUp() {
        c = RuntimeEnvironment.getApplication();
        nm = c.getSystemService(NotificationManager.class);
        WorkoutNotifier.prefs(c).edit().clear().commit();
    }

    static String card() {
        return String.format(java.util.Locale.US, CARD, System.currentTimeMillis() - 600000);
    }

    static String week(String plan, String w) {
        long ws = System.currentTimeMillis() - 3600000;       // a week that began an hour ago, so "this week" whatever today is
        return "{\"n\":2,\"goal\":3,\"ws\":" + ws + ",\"days\":[1,0,1,0,0,0,0],\"sched\":true,\"plan\":[" + plan + "],\"last\":\"Leg day\",\"w\":" + w + "}";
    }

    static String everyDay(String one) {
        return one + "," + one + "," + one + "," + one + "," + one + "," + one + "," + one;
    }

    View inflate(RemoteViews v) {
        return v.apply(c, new FrameLayout(c));
    }

    static String text(View root, int id) {
        return ((TextView) root.findViewById(id)).getText().toString();
    }

    static boolean shown(View root, int id) {
        return root.findViewById(id).getVisibility() == View.VISIBLE;
    }

    // ---------------------------------------------------------------- the card

    @Test
    public void clock() {
        assertEquals("1:15", WorkoutNotifier.clock(75000));
        assertEquals("1:02:05", WorkoutNotifier.clock(3725000));
        assertEquals("0:00", WorkoutNotifier.clock(-5));
    }

    /** The two buttons of the running workout's card as words: Android 16 has its own plain ones, before it the opened card draws them (1.66). */
    String btns(Notification n) {
        if (Build.VERSION.SDK_INT >= 36) {
            StringBuilder s = new StringBuilder();
            if (n.actions != null) for (Notification.Action a : n.actions) s.append(s.length() > 0 ? "|" : "").append(a.title);
            return s.toString();
        }
        assertTrue("no plain buttons under the drawn ones", n.actions == null || n.actions.length == 0);
        if (n.bigContentView == null) return "";
        View v = n.bigContentView.apply(c, new android.widget.FrameLayout(c));
        StringBuilder s = new StringBuilder();
        int[][] ids = {{R.id.l_b0, R.id.l_b0t}, {R.id.l_b1, R.id.l_b1t}};
        for (int[] id : ids) if (v.findViewById(id[0]).getVisibility() == View.VISIBLE) s.append(s.length() > 0 ? "|" : "").append(((android.widget.TextView) v.findViewById(id[1])).getText());
        assertEquals("a watch keeps them", s.length() == 0 ? 0 : s.toString().split("\\|").length, new Notification.WearableExtender(n).getActions().size());
        return s.toString();
    }

    @Test
    public void cardHasTimerProgressAndTwoButtons() throws Exception {
        Notification n = WorkoutNotifier.build(c, new JSONObject(card()), true);
        assertEquals("Push day", n.extras.getString(Notification.EXTRA_TITLE));
        assertEquals("Bench press · set 2 of 4", n.extras.getCharSequence(Notification.EXTRA_TEXT).toString());
        assertEquals("5 of 14 sets", n.extras.getCharSequence(Notification.EXTRA_SUB_TEXT).toString());
        assertTrue((n.flags & Notification.FLAG_ONGOING_EVENT) != 0);
        assertTrue(n.extras.getBoolean(Notification.EXTRA_SHOW_CHRONOMETER));
        assertTrue(n.extras.getBoolean("android.requestPromotedOngoing"));
        assertEquals("1.63: only Tick set and Pause on the card (no Next exercise)", Build.VERSION.SDK_INT >= 36 ? "Tick set ✓|Pause" : "Tick set|Pause", btns(n));
        assertEquals(Notification.VISIBILITY_PUBLIC, n.visibility);
        if (Build.VERSION.SDK_INT >= 36) {
            assertEquals("android.app.Notification$ProgressStyle", n.extras.getString(Notification.EXTRA_TEMPLATE));
            assertEquals("Set 2/4", n.getShortCriticalText());
            assertTrue("Android 16 itself must find the card fit for the capsule", n.hasPromotableCharacteristics());
            // this copy of Android 16 is the first release, whose rule wants "colorized"; the card must have adapted to it
            assertTrue(n.extras.getBoolean(Notification.EXTRA_COLORIZED));
            assertEquals(0xFF0E1726, n.color);
        } else {
            assertFalse(n.extras.getBoolean(Notification.EXTRA_COLORIZED));
            assertEquals(0xFF3D9BFF, n.color);
            assertEquals(14, n.extras.getInt(Notification.EXTRA_PROGRESS_MAX));
            assertEquals(5, n.extras.getInt(Notification.EXTRA_PROGRESS));
        }
    }

    @Test
    public void pausedCardStandsStillAndOffersResumeAndFinish() throws Exception {
        Notification n = WorkoutNotifier.build(c, new JSONObject(PAUSED), true);
        assertEquals("Push day · paused at 12:34", n.extras.getString(Notification.EXTRA_TITLE));
        assertFalse(n.extras.getBoolean(Notification.EXTRA_SHOW_CHRONOMETER));
        assertEquals(Build.VERSION.SDK_INT >= 36 ? "Resume|Finish workout" : "Resume|Finish", btns(n));
        if (Build.VERSION.SDK_INT >= 36) assertTrue(n.hasPromotableCharacteristics());
    }

    @Test
    public void cardWhenEverySetIsTickedOffersFinishAndPause() throws Exception {
        // 1.63: the two buttons follow the widget's rule: Finish in Tick set's place once every set is ticked
        Notification n = WorkoutNotifier.build(c, new JSONObject("{\"title\":\"Push day\",\"done\":14,\"total\":14,\"btns\":[[\"finish\",\"Finish workout\"],[\"next\",\"Next exercise\"],[\"pause\",\"Pause\"]]}"), true);
        assertEquals(Build.VERSION.SDK_INT >= 36 ? "Finish workout|Pause" : "Finish|Pause", btns(n));
    }

    @Test
    public void nextSetLineGoesUnderTheTimer() throws Exception {
        // 1.63: the page's line with the next set and its weight is the sub text (the line under the timer); the text line then has the count
        JSONObject j = new JSONObject(card()); j.put("sub", "Next: set 3 of 4 · 60 kg × 8 · Bench Press");
        Notification n = WorkoutNotifier.build(c, j, true);
        assertEquals("Next: set 3 of 4 · 60 kg × 8 · Bench Press", n.extras.getCharSequence(Notification.EXTRA_SUB_TEXT).toString());
        assertEquals("5 of 14 sets", n.extras.getCharSequence(Notification.EXTRA_TEXT).toString());
        assertEquals(2, btns(n).split("\\|").length);
        if (Build.VERSION.SDK_INT >= 36) assertTrue("still fit for the capsule", n.hasPromotableCharacteristics());
        // with no page to press the buttons (open only) it is as before
        Notification o = WorkoutNotifier.build(c, j, false);
        assertEquals("Tap to open GymDay and carry on", o.extras.getCharSequence(Notification.EXTRA_TEXT).toString());
        assertEquals("5 of 14 sets", o.extras.getCharSequence(Notification.EXTRA_SUB_TEXT).toString());
        // a card with no sets and a line: the line, and no empty text line
        Notification e = WorkoutNotifier.build(c, new JSONObject("{\"title\":\"Push\",\"sub\":\"No exercises yet\",\"btns\":[[\"pause\",\"Pause\"]]}"), true);
        assertEquals("No exercises yet", e.extras.getCharSequence(Notification.EXTRA_SUB_TEXT).toString());
        assertNull(e.extras.getCharSequence(Notification.EXTRA_TEXT));
    }

    @Test
    public void cardWithoutButtonsSaysTapToOpen() throws Exception {
        Notification n = WorkoutNotifier.build(c, new JSONObject(card()), false);
        assertTrue(n.actions == null || n.actions.length == 0);
        assertEquals("Tap to open GymDay and carry on", n.extras.getCharSequence(Notification.EXTRA_TEXT).toString());
    }

    @Test
    public void oddCardsDoNotCrash() throws Exception {
        assertNotNull(WorkoutNotifier.build(c, new JSONObject("{}"), true));
        Notification n = WorkoutNotifier.build(c, new JSONObject("{\"title\":\"X\",\"total\":0,\"segs\":[0,-2],\"btns\":[[\"rm -rf\",\"Bad\"],[\"tick\",\"A\"],[\"next\",\"B\"],[\"pause\",\"C\"],[\"finish\",\"D\"]]}"), true);
        assertEquals("a button the app does not know is left out; the card has Tick set and Pause only", Build.VERSION.SDK_INT >= 36 ? "A|C" : "Tick set|Pause", btns(n));
    }

    // ---------------------------------------------------------------- page -> card -> buttons -> page

    Object bridge(MainActivity a) {
        WebView web = (WebView) ((ViewGroup) ((ViewGroup) a.findViewById(android.R.id.content)).getChildAt(0)).getChildAt(0);      // 1.30: the page sits in a frame
        return shadowOf(web).getJavascriptInterface("Android");
    }

    static Object call(Object bridge, String name, Object... args) throws Exception {
        Class<?>[] types = new Class<?>[args.length];
        for (int i = 0; i < args.length; i++) types[i] = String.class;
        return bridge.getClass().getMethod(name, types).invoke(bridge, args);
    }

    @Test
    public void wholeLoop() throws Exception {
        ActivityController<MainActivity> ac = Robolectric.buildActivity(MainActivity.class).create().start().resume();
        MainActivity a = ac.get();
        assertEquals(a, MainActivity.live());
        Object b = bridge(a);
        String cap = (String) call(b, "capsuleState");
        assertTrue(cap, Build.VERSION.SDK_INT >= 36 ? cap.equals("yes") || cap.equals("no") : cap.equals("na"));

        // the page describes the workout: the card is posted and the keep-alive service is asked for
        call(b, "workoutCard", card());
        shadowOf(Looper.getMainLooper()).idle();
        Notification n = shadowOf(nm).getNotification(WorkoutNotifier.ID_WORKOUT);
        assertNotNull(n);
        assertEquals("1.63: Tick set and Pause", 2, btns(n).split("\\|").length);
        Intent svc = shadowOf(c).getNextStartedService();
        assertNotNull(svc);
        assertEquals(WorkoutService.class.getName(), svc.getComponent().getClassName());
        WorkoutService s = Robolectric.buildService(WorkoutService.class).create().startCommand(0, 1).get();
        assertNotNull(shadowOf(s).getLastForegroundNotification());
        assertEquals(WorkoutNotifier.ID_WORKOUT, shadowOf(s).getLastForegroundNotificationId());

        // a button press reaches the page
        WebView web = (WebView) ((ViewGroup) ((ViewGroup) a.findViewById(android.R.id.content)).getChildAt(0)).getChildAt(0);      // 1.30: the page sits in a frame
        new ActionReceiver().onReceive(c, new Intent(c, ActionReceiver.class).setAction(WorkoutNotifier.ACT + "pause"));
        assertTrue(shadowOf(web).getLastEvaluatedJavascript().contains("window.noteAction('pause')"));
        assertFalse(WorkoutNotifier.prefs(c).getBoolean("wOpenOnly", false));
        // something that is not one of the five buttons is ignored
        String before = shadowOf(web).getLastEvaluatedJavascript();
        new ActionReceiver().onReceive(c, new Intent(c, ActionReceiver.class).setAction(WorkoutNotifier.ACT + "x');alert(1);('"));
        assertEquals(before, shadowOf(web).getLastEvaluatedJavascript());

        // the page says paused: the card follows
        call(b, "workoutCard", PAUSED);
        shadowOf(Looper.getMainLooper()).idle();
        assertEquals(2, btns(shadowOf(nm).getNotification(WorkoutNotifier.ID_WORKOUT)).split("\\|").length);

        // the screen is closed: no page, so no buttons, on the card and on the widget
        ac.pause().stop().destroy();
        assertNull(MainActivity.live());
        assertTrue(WorkoutNotifier.prefs(c).getBoolean("wOpenOnly", false));
        n = shadowOf(nm).getNotification(WorkoutNotifier.ID_WORKOUT);
        assertTrue(n.actions == null || n.actions.length == 0);
        WorkoutNotifier.prefs(c).edit().putString("wData", week(everyDay(DAY), PAUSED)).commit();
        View w = inflate(WeekWidget.views(c, WeekWidget.FULL, 340, System.currentTimeMillis()));
        assertEquals("Open GymDay", text(w, R.id.g_b0t));
        assertFalse(shown(w, R.id.g_b1));
        // a press with no page to hand it to keeps it that way instead of crashing
        new ActionReceiver().onReceive(c, new Intent(c, ActionReceiver.class).setAction(WorkoutNotifier.ACT + "tick"));
        assertTrue(WorkoutNotifier.prefs(c).getBoolean("wOpenOnly", false));

        // the app is opened again: the page describes the workout again and the buttons are back
        ActivityController<MainActivity> ac2 = Robolectric.buildActivity(MainActivity.class).create().start().resume();
        call(bridge(ac2.get()), "workoutCard", card());
        shadowOf(Looper.getMainLooper()).idle();
        assertEquals("1.63: Tick set and Pause", 2, btns(shadowOf(nm).getNotification(WorkoutNotifier.ID_WORKOUT)).split("\\|").length);
        assertFalse(WorkoutNotifier.prefs(c).getBoolean("wOpenOnly", false));

        // workout over
        call(bridge(ac2.get()), "workoutSaved", "Push day saved", "52 min in the gym · 14 sets. Tap to see how it went.");
        call(bridge(ac2.get()), "workoutClear");
        shadowOf(Looper.getMainLooper()).idle();
        assertNull(shadowOf(nm).getNotification(WorkoutNotifier.ID_WORKOUT));
        assertNotNull(shadowOf(nm).getNotification(WorkoutNotifier.ID_SAVED));
        assertNull(WorkoutNotifier.card(c));
        assertNotNull(shadowOf(c).getNextStoppedService());
        ac2.pause().stop().destroy();       // closing the app with no workout running posts nothing
        assertNull(shadowOf(nm).getNotification(WorkoutNotifier.ID_WORKOUT));
    }

    @Test
    public void serviceWithNothingToShowStopsItself() {
        WorkoutService s = Robolectric.buildService(WorkoutService.class).create().startCommand(0, 1).get();
        assertNull(shadowOf(s).getLastForegroundNotification());
        assertTrue(shadowOf(s).isStoppedBySelf());
    }

    @Test
    public void serviceRestartedByThePhoneShowsTheCardWithoutButtons() {
        WorkoutNotifier.prefs(c).edit().putString("wCard", card()).commit();
        WorkoutService s = Robolectric.buildService(WorkoutService.class).create().startCommand(0, 1).get();       // no screen open
        Notification n = shadowOf(s).getLastForegroundNotification();
        assertNotNull(n);
        assertTrue(n.actions == null || n.actions.length == 0);
        Robolectric.buildService(WorkoutService.class).create().destroy();
    }

    // ---------------------------------------------------------------- the widget's Start button

    @Test
    public void widgetStartHandsTheDayToThePage() throws Exception {
        String tok = MainActivity.widgetToken(c);          // 1.62 (B4): GymDay's own widgets carry this phone's secret
        Intent i = new Intent(c, MainActivity.class).setAction(MainActivity.ACTION_START).putExtra("day", "d1").putExtra("tok", tok);
        MainActivity a = Robolectric.buildActivity(MainActivity.class, i).create().start().resume().get();
        assertEquals("d1", call(bridge(a), "pendingStart"));
        assertEquals("only once", "", call(bridge(a), "pendingStart"));

        Intent odd = new Intent(c, MainActivity.class).setAction(MainActivity.ACTION_START).putExtra("day", "');alert(1);('").putExtra("tok", tok);
        MainActivity a2 = Robolectric.buildActivity(MainActivity.class, odd).create().get();
        assertEquals("alert1", call(bridge(a2), "pendingStart"));

        Intent foreign = new Intent(c, MainActivity.class).setAction(MainActivity.ACTION_START).putExtra("day", "d1");
        assertEquals("another app can't open a chosen day", "", call(bridge(Robolectric.buildActivity(MainActivity.class, foreign).create().get()), "pendingStart"));
        Intent wrong = new Intent(c, MainActivity.class).setAction(MainActivity.ACTION_START).putExtra("day", "d1").putExtra("tok", "0123456789abcdef0123456789abcdef");
        assertEquals("nor with a made-up secret", "", call(bridge(Robolectric.buildActivity(MainActivity.class, wrong).create().get()), "pendingStart"));
        Intent today = new Intent(c, MainActivity.class).setAction(MainActivity.ACTION_START).putExtra("day", "today");
        assertEquals("the app icon's shortcut needs none", "today", call(bridge(Robolectric.buildActivity(MainActivity.class, today).create().get()), "pendingStart"));

        Intent none = new Intent(c, MainActivity.class).setAction(MainActivity.ACTION_START);
        assertEquals("-", call(bridge(Robolectric.buildActivity(MainActivity.class, none).create().get()), "pendingStart"));

        Intent old = new Intent(c, MainActivity.class).setAction(MainActivity.ACTION_START).putExtra("day", "d1").addFlags(Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY);
        assertEquals("reopened from the recent-apps list", "", call(bridge(Robolectric.buildActivity(MainActivity.class, old).create().get()), "pendingStart"));

        assertEquals("an ordinary start", "", call(bridge(Robolectric.buildActivity(MainActivity.class).create().get()), "pendingStart"));
    }

    // ---------------------------------------------------------------- the widget

    /** 1.66: the new look's GymDay widget on every Android version the app runs on (LookTest looks at it closely on one). */
    @Test
    public void widgetBeforeTheAppWasEverOpened() {
        long now = System.currentTimeMillis();
        for (int look = WeekWidget.ROW; look <= WeekWidget.TALL; look++) assertNotNull(inflate(WeekWidget.views(c, look, 340, now)));
        WorkoutNotifier.prefs(c).edit().putString("wData", "not json").putString("tData", "[1]").putString("rData", "x").putString("fData", "{").putString("wLogs", "?").commit();
        for (int look = WeekWidget.ROW; look <= WeekWidget.TALL; look++) assertNotNull(inflate(WeekWidget.views(c, look, 250, now)));
        assertNotNull(inflate(TodayWidget.views(c, TodayWidget.FULL, 340, now)));
        assertNotNull(inflate(FoodWidget.views(c, FoodWidget.FULL, 340, now)));
        assertNotNull(inflate(BarsWidget.views(c, BarsWidget.FULL, 340, now)));
        assertNotNull(inflate(RingWidget.views(c, RingWidget.FULL, now)));
        assertNotNull(inflate(StreakWidget.views(c, StreakWidget.FULL, now)));
        for (int look = BodyWidget.TINY; look <= BodyWidget.WIDE; look++) assertNotNull(inflate(BodyWidget.views(c, look, now)));
        assertNotNull(inflate(QuickWidget.views(c, false)));
    }

    @Test
    public void widgetDuringAWorkout() {
        long now = System.currentTimeMillis();
        WorkoutNotifier.prefs(c).edit().putString("wData", week(everyDay(DAY), card())).commit();
        View w = inflate(WeekWidget.views(c, WeekWidget.FULL, 340, now));
        assertEquals("Bench press · set 2 of 4", text(w, R.id.g_sub));                  // a card from an older page: its text and its title
        assertEquals("Push day", String.valueOf(w.findViewById(R.id.g_title).getContentDescription()));
        assertEquals("5 of 14 sets done", String.valueOf(w.findViewById(R.id.g_segs).getContentDescription()));
        assertTrue(shown(w, R.id.g_timer));
        assertFalse(shown(w, R.id.g_frozen));
        Chronometer ch = w.findViewById(R.id.g_timer);
        long ran = android.os.SystemClock.elapsedRealtime() - ch.getBase();
        assertTrue("the timer starts ten minutes back: " + ran, Math.abs(ran - 600000) < 5000);
        assertEquals("Tick set", text(w, R.id.g_b0t));                      // 1.60: Tick set and Pause only, no Next
        assertEquals("Pause", text(w, R.id.g_b1t));
        assertTrue(w.findViewById(R.id.g_b0).hasOnClickListeners());

        View s = inflate(WeekWidget.views(c, WeekWidget.ROW, 340, now));
        assertEquals("Push day", text(s, R.id.g_s1));
        assertEquals("Tick set", text(s, R.id.g_startt));
        assertTrue(shown(s, R.id.g_timer));

        WorkoutNotifier.prefs(c).edit().putString("wData", week(everyDay(DAY), PAUSED)).commit();
        w = inflate(WeekWidget.views(c, WeekWidget.LOW, 340, now));
        assertFalse(shown(w, R.id.g_timer));
        assertEquals("12:34", text(w, R.id.g_frozen));                     // the time stands still in grey
        assertEquals("Resume", text(w, R.id.g_b0t));
        assertEquals("Finish", text(w, R.id.g_b1t));
        s = inflate(WeekWidget.views(c, WeekWidget.ROW, 340, now));
        assertEquals("Push day · paused", text(s, R.id.g_s1));
        assertEquals("Resume", text(s, R.id.g_startt));
        assertFalse(shown(s, R.id.g_timer));
    }

    @Test
    public void everyWidgetPlacedOnTheHomeScreen() {
        WorkoutNotifier.prefs(c).edit().putString("wData", week(everyDay(DAY), "null")).commit();
        android.appwidget.AppWidgetManager m = android.appwidget.AppWidgetManager.getInstance(c);
        Class<?>[] all = {WeekWidget.class, TodayWidget.class, FoodWidget.class, BarsWidget.class, RingWidget.class, StreakWidget.class, BodyWidget.class, QuickWidget.class};
        int[] first = {R.layout.wg_face, R.layout.wg_today, R.layout.wg_food, R.layout.wg_bars, R.layout.wg_ring, R.layout.wg_streak, R.layout.wg_body, R.layout.wg_quick};
        int[] ids = new int[all.length];
        for (int i = 0; i < all.length; i++) {
            @SuppressWarnings("unchecked") Class<? extends android.appwidget.AppWidgetProvider> k = (Class<? extends android.appwidget.AppWidgetProvider>) all[i];
            ids[i] = shadowOf(m).createWidget(k, first[i]);
            assertNotNull(k.getSimpleName(), shadowOf(m).getViewFor(ids[i]));
        }
        WorkoutNotifier.prefs(c).edit().putString("wData", week(everyDay(DAY), card())).commit();
        WStyle.refreshAll(c);
        View w = shadowOf(m).getViewFor(ids[0]);       // Android 12+: one of the looks, chosen by the (stand-in) home screen
        assertEquals("Tick set", text(w, w.findViewById(R.id.g_s1) != null ? R.id.g_startt : R.id.g_b0t));
        // the next moment the widgets may say something else has its alarm, which does not wake the phone
        boolean face = false;
        for (org.robolectric.shadows.ShadowAlarmManager.ScheduledAlarm a : shadowOf(c.getSystemService(android.app.AlarmManager.class)).getScheduledAlarms())
            if (WeekWidget.ACT_FACE.equals(shadowOf(a.operation).getSavedIntent().getAction())) {
                face = true;
                assertEquals(android.app.AlarmManager.RTC, a.type);
                assertTrue(a.triggerAtTime > System.currentTimeMillis());
            }
        assertTrue(face);
        new WeekWidget().onReceive(c, new Intent(c, WeekWidget.class).setAction(WeekWidget.ACT_FACE));
    }
}
