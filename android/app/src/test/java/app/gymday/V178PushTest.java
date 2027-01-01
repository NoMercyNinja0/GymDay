package app.gymday;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.app.Notification;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.os.Looper;
import android.view.ViewGroup;
import android.webkit.WebView;

import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.RemoteMessage;

import org.json.JSONObject;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.Shadows;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowNotificationManager;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** 1.78 (18): notifications from clubs: nothing of Google's runs until the server hands out its values; what comes is shown by GymDay, in the right place. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34, 36})
public class V178PushTest {
    private Context c;
    private NotificationManager nm;
    private static final String CLUB = "0a1b2c3d-0000-4000-8000-00000000abcd";

    private static JSONObject cfg(String project) throws Exception {
        return new JSONObject().put("project", project).put("app", "1:123456789012:android:abcdef0123456789").put("sender", "123456789012").put("key", "A-made-up-key-for-the-test-opens-nothin");
    }

    private static String on(String project) throws Exception {
        return new JSONObject().put("android", cfg(project)).put("ios", true).toString();
    }

    @Before
    public void start() {
        c = RuntimeEnvironment.getApplication();
        nm = c.getSystemService(NotificationManager.class);
        c.getSharedPreferences("push", Context.MODE_PRIVATE).edit().clear().commit();
        c.getSharedPreferences("gymday", Context.MODE_PRIVATE).edit().clear().commit();
        for (FirebaseApp a : new ArrayList<>(FirebaseApp.getApps(c))) a.delete();
        nm.cancelAll();
        MainActivity.shown = false;
    }

    @After
    public void end() {
        for (FirebaseApp a : new ArrayList<>(FirebaseApp.getApps(c))) a.delete();
    }

    private static Map<String, String> msg(String kind, String title, String body, String go, String tag) {
        Map<String, String> m = new HashMap<>();
        m.put("kind", kind);
        m.put("title", title);
        m.put("body", body);
        m.put("go", go);
        m.put("tag", tag);
        return m;
    }

    private ShadowNotificationManager shown() {
        return Shadows.shadowOf(nm);
    }

    private static Intent opens(Notification n) {
        return Shadows.shadowOf(n.contentIntent).getSavedIntent();
    }

    private static WebView web(MainActivity a) {
        return (WebView) ((ViewGroup) ((ViewGroup) a.findViewById(android.R.id.content)).getChildAt(0)).getChildAt(0);
    }

    @Test
    public void notSwitchedOnNothingOfGooglesRuns() {
        assertTrue("the app's own start", c instanceof App);
        assertFalse(Push.start(c));
        assertTrue(FirebaseApp.getApps(c).isEmpty());
        Push.got(c, msg("chat", "Iron Friends", "Asha wrote a message", "chat:" + CLUB, "chat:" + CLUB));
        assertEquals(0, shown().size());
        Push.off(c);          // nothing to give back
        assertTrue(FirebaseApp.getApps(c).isEmpty());
    }

    @Test
    public void onlyWholeAndWellFormedValuesStartIt() throws Exception {
        for (String bad : new String[]{"", "x", "{}", "{\"android\":null}", "{\"android\":{}}", "{\"ios\":true}",
                new JSONObject().put("android", cfg("gymday-test").put("app", "1:2:ios:3")).toString(), new JSONObject().put("android", cfg("Gym Day!")).toString(),
                new JSONObject().put("android", cfg("gymday-test").put("key", "a b")).toString(), new JSONObject().put("android", cfg("gymday-test").put("sender", "")).toString()}) {
            Push.on(c, bad, t -> {
            });
            assertTrue("not started with " + bad, FirebaseApp.getApps(c).isEmpty());
            assertEquals("", c.getSharedPreferences("push", Context.MODE_PRIVATE).getString("cfg", ""));
        }
        Push.on(c, null, t -> {
        });
        assertTrue(FirebaseApp.getApps(c).isEmpty());
    }

    @Test
    public void switchedOnItStartsWithTheServersValuesAndAgainAfterARestart() throws Exception {
        Push.on(c, on("gymday-test"), t -> {
        });
        assertEquals("gymday-test", FirebaseApp.getInstance().getOptions().getProjectId());
        assertEquals("123456789012", FirebaseApp.getInstance().getOptions().getGcmSenderId());
        FirebaseApp first = FirebaseApp.getInstance();
        assertTrue(Push.start(c));
        assertTrue("the same one, not another", first == FirebaseApp.getInstance());
        first.delete();          // the process ended; the phone starts GymDay for a message
        assertTrue(Push.start(c));          // (what App does when the process starts)
        assertEquals("gymday-test", FirebaseApp.getInstance().getOptions().getProjectId());
        Push.on(c, on("gymday-other"), t -> {
        });
        assertEquals("another project: that one from now on", "gymday-other", FirebaseApp.getInstance().getOptions().getProjectId());
        assertEquals(1, FirebaseApp.getApps(c).size());
    }

    @Test
    public void aMessageShowsWhoAndWhereAndOpensTheChat() throws Exception {
        Push.on(c, on("gymday-test"), t -> {
        });
        Push.got(c, msg("chat", "Iron Friends", "Asha wrote a message", "chat:" + CLUB, "chat:" + CLUB));
        Notification n = shown().getNotification("chat:" + CLUB, Push.ID);
        assertNotNull(n);
        assertEquals("Iron Friends", String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TITLE)));
        assertEquals("Asha wrote a message", String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TEXT)));
        assertEquals(Push.CH, n.getChannelId());
        assertEquals(NotificationManager.IMPORTANCE_DEFAULT, nm.getNotificationChannel(Push.CH).getImportance());
        assertEquals(MainActivity.ACTION_GO, opens(n).getAction());
        assertEquals("chat:" + CLUB, opens(n).getStringExtra("to"));
        assertTrue((n.flags & Notification.FLAG_AUTO_CANCEL) != 0);
        Push.got(c, msg("chat", "Iron Friends", "3 new messages", "chat:" + CLUB, "chat:" + CLUB));
        assertEquals("the same club: in its place", 1, shown().size());
        assertEquals("3 new messages", String.valueOf(shown().getNotification("chat:" + CLUB, Push.ID).extras.getCharSequence(Notification.EXTRA_TEXT)));
        Push.got(c, msg("comment", "Asha commented on your workout", "Push day. Tap to read it.", "bell", "comment:7"));
        assertEquals("another thing: beside it", 2, shown().size());
        assertEquals("each opens its own place", "bell", opens(shown().getNotification("comment:7", Push.ID)).getStringExtra("to"));
        assertEquals("chat:" + CLUB, opens(shown().getNotification("chat:" + CLUB, Push.ID)).getStringExtra("to"));
    }

    @Test
    public void anAskingToWorkInPopsUpAndDoesNotStay() throws Exception {
        Push.on(c, on("gymday-test"), t -> {
        });
        Push.got(c, msg("workin", "Asha wants to work in", "Push. Tap to answer.", "workin", "workin:9"));
        Notification n = shown().getNotification("workin:9", Push.ID);
        assertEquals(Push.CH_ASK, n.getChannelId());
        assertEquals(NotificationManager.IMPORTANCE_HIGH, nm.getNotificationChannel(Push.CH_ASK).getImportance());
        assertEquals(45 * 60000L, n.getTimeoutAfter());
        assertEquals("workin", opens(n).getStringExtra("to"));
    }

    @Test
    public void strangeMessagesDoNoHarm() throws Exception {
        Push.on(c, on("gymday-test"), t -> {
        });
        Push.got(c, null);
        Push.got(c, new HashMap<>());
        Push.got(c, msg("chat", "", "no title", "bell", "a"));
        assertEquals(0, shown().size());
        Push.got(c, msg("chat", "Line\nbreaks\u0007 here", "x", "https://example.com", "b"));
        Notification n = shown().getNotification("b", Push.ID);
        assertEquals("Line breaks  here", String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TITLE)));
        assertNull("an address is no place in GymDay", opens(n).getStringExtra("to"));
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < 900; i++) s.append('w');
        Push.got(c, msg("zzz", s.toString(), s.toString(), s.toString(), s.toString()));
        for (Notification x : shown().getAllNotifications()) assertTrue(x.extras.getCharSequence(Notification.EXTRA_TITLE).length() <= 120);
        assertEquals(2, shown().size());
    }

    @Test
    public void whileGymDayIsOpenThePageLooksInstead() throws Exception {
        Push.on(c, on("gymday-test"), t -> {
        });
        try (ActivityController<MainActivity> a = Robolectric.buildActivity(MainActivity.class).setup()) {
            Shadows.shadowOf(Looper.getMainLooper()).idle();
            assertTrue(MainActivity.shown);
            Push.got(c, msg("chat", "Iron Friends", "Asha wrote a message", "chat:" + CLUB, "chat:" + CLUB));
            Shadows.shadowOf(Looper.getMainLooper()).idle();
            assertEquals(0, shown().size());
            String js = Shadows.shadowOf(web(a.get())).getLastEvaluatedJavascript();
            assertEquals("window.__pushNews&&window.__pushNews(\"chat\",\"chat:" + CLUB + "\")", js);
            a.pause().stop();
            Push.got(c, msg("chat", "Iron Friends", "Asha wrote a message", "chat:" + CLUB, "chat:" + CLUB));
            assertEquals("behind another app: a notification", 1, shown().size());
        }
    }

    @Test
    public void aTapGoesWhereItSays() throws Exception {
        for (String to : new String[]{"chat:" + CLUB, "club:" + CLUB, "bell", "days", "workin"}) {
            try (ActivityController<MainActivity> a = Robolectric.buildActivity(MainActivity.class, new Intent(c, MainActivity.class).setAction(MainActivity.ACTION_GO).putExtra("to", to)).setup()) {
                Shadows.shadowOf(Looper.getMainLooper()).idle();
                assertEquals(to, SmokeTestCalls.call(a.get(), "pendingGo"));
            }
        }
        for (String to : new String[]{"chat:", "chat:x", "club:" + CLUB + "'", "https://example.com", "settings", "chat:" + CLUB + "1", ""}) {
            try (ActivityController<MainActivity> a = Robolectric.buildActivity(MainActivity.class, new Intent(c, MainActivity.class).setAction(MainActivity.ACTION_GO).putExtra("to", to)).setup()) {
                Shadows.shadowOf(Looper.getMainLooper()).idle();
                assertEquals("not a place: " + to, "", SmokeTestCalls.call(a.get(), "pendingGo"));
            }
        }
    }

    @Test
    public void switchedOffWhatIsShowingGoesAndNothingMoreComes() throws Exception {
        Push.on(c, on("gymday-test"), t -> {
        });
        Push.got(c, msg("chat", "Iron Friends", "Asha wrote a message", "chat:" + CLUB, "chat:" + CLUB));
        Tell.show(c, new JSONObject().put("id", "read").put("title", "Your lunch photo has been read").put("text", "x").toString());
        assertEquals(2, shown().size());
        Push.off(c);
        assertEquals("only GymDay's own stays", 1, shown().size());
        assertNotNull(shown().getNotification(Tell.idOf("read")));
        Push.got(c, msg("chat", "Iron Friends", "Asha wrote a message", "chat:" + CLUB, "chat:" + CLUB));
        assertEquals(1, shown().size());
        for (FirebaseApp a : new ArrayList<>(FirebaseApp.getApps(c))) a.delete();
        assertFalse("not started again either", Push.start(c));
    }

    @Test
    public void googleHandsItToGymDay() throws Exception {
        Push.on(c, on("gymday-test"), t -> {
        });
        PushService s = Robolectric.buildService(PushService.class).create().get();
        RemoteMessage.Builder b = new RemoteMessage.Builder("x");
        for (Map.Entry<String, String> e : msg("days", "Asha sent you a workout day", "Tap to look at it.", "days", "days:3").entrySet()) b.addData(e.getKey(), e.getValue());
        s.onMessageReceived(b.build());
        assertEquals("days", opens(shown().getNotification("days:3", Push.ID)).getStringExtra("to"));
        s.onNewToken("new-address-of-this-phone");          // GymDay isn't open: nothing to tell
        try (ActivityController<MainActivity> a = Robolectric.buildActivity(MainActivity.class).setup()) {
            s.onNewToken("new-address-of-this-phone");
            Shadows.shadowOf(Looper.getMainLooper()).idle();
            assertEquals("window.__push&&window.__push({t:\"new-address-of-this-phone\",k:'android'})", Shadows.shadowOf(web(a.get())).getLastEvaluatedJavascript());
        }
    }

    @Test
    public void theManifestStartsNothingByItself() throws Exception {
        PackageManager pm = c.getPackageManager();
        PackageInfo p = pm.getPackageInfo(c.getPackageName(), PackageManager.GET_PROVIDERS | PackageManager.GET_SERVICES | PackageManager.GET_META_DATA | PackageManager.GET_PERMISSIONS | PackageManager.GET_RECEIVERS);
        for (android.content.pm.ProviderInfo x : p.providers) assertFalse(x.name, x.name.contains("FirebaseInitProvider"));
        assertFalse(p.applicationInfo.metaData.getBoolean("firebase_messaging_auto_init_enabled", true));
        assertFalse(p.applicationInfo.metaData.getBoolean("firebase_analytics_collection_enabled", true));
        ServiceInfo s = pm.getServiceInfo(new ComponentName(c, PushService.class), 0);
        assertFalse(s.exported);
        List<String> odd = new ArrayList<>();
        for (String x : p.requestedPermissions) if (x.contains("AD_ID") || x.contains("LOCATION") || x.contains("CONTACTS") || x.contains("PHONE") || x.contains("ACCOUNTS")) odd.add(x);
        assertTrue("no permission that GymDay doesn't need: " + odd, odd.isEmpty());
        StringBuilder all = new StringBuilder();
        for (String x : p.requestedPermissions) all.append(x.substring(x.lastIndexOf('.') + 1)).append(' ');
        System.out.println("PERMS " + all);
    }
}
