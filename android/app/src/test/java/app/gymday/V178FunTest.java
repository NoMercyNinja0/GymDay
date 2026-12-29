package app.gymday;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.media.AudioManager;
import android.os.Build;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.RemoteViews;
import android.widget.TextView;

import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.Shadows;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** 1.78 (65, 68, 81): the colour of Fun mode on the widgets and in the notifications, the app's sign in eight colours, the phone's own colour, silent phones. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34, 36})
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class V178FunTest {
    private Context c;

    @Before
    public void start() {
        c = RuntimeEnvironment.getApplication();
        ReminderReceiver.prefs(c).edit().clear().commit();
        Tint.load(c);
    }

    @After
    public void end() {
        ReminderReceiver.prefs(c).edit().clear().commit();
        Tint.load(c);
    }

    private static int rgb(String h) {
        return 0xFF000000 | Integer.parseInt(h, 16);
    }

    // ------------------------------------------------ the colours
    @Test
    public void sameColoursAsThePage() throws Exception {
        int n = 0;
        try (BufferedReader r = new BufferedReader(new InputStreamReader(getClass().getResourceAsStream("/turns178.txt")))) {
            String was = "";
            for (String s; (s = r.readLine()) != null; ) {
                String[] p = s.split(" ");
                if (!p[0].equals(was)) {
                    String[] q = p[0].split("/");
                    Tint.set(c, "{\"h\":" + q[0] + ",\"v\":" + q[1] + "}");
                    was = p[0];
                }
                int got = Tint.of(rgb(p[1]));
                for (int k = 0; k < 24; k += 8) assertTrue(s + " got " + Integer.toHexString(got), Math.abs((got >> k & 255) - (rgb(p[2]) >> k & 255)) <= 1);
                assertEquals("how see-through it is stays", 0x5A000000, Tint.of(rgb(p[1]) & 0x5AFFFFFF) & 0xFF000000);
                n++;
            }
        }
        assertEquals(312, n);
    }

    @Test
    public void nothingChosenChangesNothing() {
        assertFalse(Tint.on());
        for (int k : new int[]{0xFF3D9BFF, 0xFF1565E0, 0x5722E3FF, 0xFF123456}) assertEquals(k, Tint.of(k));
        assertEquals(0xFF3D9BFF, Look.GO[0]);
        assertEquals(0xFF1565E0, Look.GO_L[1]);
        assertEquals(0xFF4C93FF, Live36.along(0));
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.wg_gym_d);
        int before = size(v);
        assertEquals("nothing is added to a widget", before, size(Tint.dress(c, v, WStyle.DARK, R.id.g_root)));
    }

    private static int size(RemoteViews v) {
        android.os.Parcel p = android.os.Parcel.obtain();
        v.writeToParcel(p, 0);
        int n = p.dataSize();
        p.recycle();
        return n;
    }

    @Test
    public void oddWordsFromThePage() {
        for (String s : new String[]{null, "", "x", "{}", "[]", "{\"h\":-1}", "{\"h\":360,\"v\":100}", "{\"h\":20,\"v\":131}", "{\"h\":\"a\"}"}) {
            assertFalse(String.valueOf(s), Tint.set(c, s));
            assertFalse(Tint.on());
        }
        assertTrue(Tint.set(c, "{\"a\":\"#fff\",\"h\":36,\"v\":100}"));
        assertTrue(Tint.on());
        assertFalse("the same again: nothing to draw", Tint.set(c, "{\"h\":36,\"v\":100}"));
        assertTrue(Tint.set(c, ""));
        assertFalse(Tint.on());
        assertEquals(0xFF3D9BFF, Look.GO[0]);
        // the usual blue, picked on the wheel, is the usual look
        assertTrue(Tint.set(c, "{\"h\":" + 253 + ",\"v\":100}"));
        int d = Tint.of(0xFF3D9BFF);
        for (int k = 0; k < 24; k += 8) assertTrue(Math.abs((d >> k & 255) - (0xFF3D9BFF >> k & 255)) <= 3);
    }

    @Test
    public void meaningsKeepTheirColours() {
        int[] ok = Look.OK.clone(), warn = Look.WARN.clone(), bad = Look.BAD.clone(), okL = Look.OK_L.clone();
        Tint.set(c, "{\"h\":22,\"v\":120}");
        assertTrue(Arrays.equals(ok, Look.OK) && Arrays.equals(warn, Look.WARN) && Arrays.equals(bad, Look.BAD) && Arrays.equals(okL, Look.OK_L));
        assertNotEquals(0xFF3D9BFF, Look.GO[0]);
        assertEquals("still the same thing for the code that asks", Look.GO, Look.reach(1, 5));
        assertEquals(Look.GO_L, Look.on(Look.GO, false));
        // after the process starts again it is read from what was kept
        Look.GO[0] = Look.GO[1] = 0xFF3D9BFF;
        Tint.load(c);
        assertNotEquals(0xFF3D9BFF, Look.GO[0]);
    }

    // ------------------------------------------------ on the widgets
    private static boolean has(Bitmap b, int colour) {
        for (int y = 0; y < b.getHeight(); y += 1) for (int x = 0; x < b.getWidth(); x += 1) {
            int p = b.getPixel(x, y);
            if ((p >>> 24) > 250 && Math.abs((p >> 16 & 255) - (colour >> 16 & 255)) < 5 && Math.abs((p >> 8 & 255) - (colour >> 8 & 255)) < 5 && Math.abs((p & 255) - (colour & 255)) < 5) return true;
        }
        return false;
    }

    @Test
    public void picturesInTheChosenColour() {
        Bitmap a = Look.ringOf(c, true, 80, 8, .6f, Look.GO, "3", "", "of 5"), g = Look.ringOf(c, true, 80, 8, .6f, Look.OK, "5", "", "of 5");
        assertTrue(has(a, 0xFF3D9BFF));
        Tint.set(c, "{\"h\":36,\"v\":100}");
        int orange = Tint.of(0xFF3D9BFF);
        Bitmap b = Look.ringOf(c, true, 80, 8, .6f, Look.GO, "3", "", "of 5"), g2 = Look.ringOf(c, true, 80, 8, .6f, Look.OK, "5", "", "of 5");
        assertTrue(has(b, orange));
        assertFalse(has(b, 0xFF3D9BFF));
        assertTrue("a goal that is reached stays green", g.sameAs(g2));
        int[] lit = Look.levels(new org.json.JSONObject(java.util.Collections.singletonMap("chest", 3)), true).of("chest");
        assertEquals(Tint.of(0xFF3BE9FF), lit[0]);
        assertNull(Look.levels(null, true).of("chest"));
    }

    private View on(RemoteViews v, FrameLayout box) {
        box.removeAllViews();
        View w = v.apply(c, box);
        box.addView(w);
        return w;
    }

    @Test
    public void buttonsWordsAndGlass() {
        FrameLayout box = new FrameLayout(c);
        RemoteViews plain = new RemoteViews(c.getPackageName(), R.layout.wg_gym_d);
        View w = on(Tint.dress(c, plain, WStyle.DARK, R.id.g_root), box);
        int word = ((TextView) w.findViewById(R.id.g_k)).getCurrentTextColor();
        assertEquals(0xFF7FE6FF, word);
        Tint.set(c, "{\"h\":36,\"v\":100}");
        w = on(Tint.dress(c, new RemoteViews(c.getPackageName(), R.layout.wg_gym_d), WStyle.DARK, R.id.g_root), box);
        assertEquals(Tint.of(0xFF7FE6FF), ((TextView) w.findViewById(R.id.g_k)).getCurrentTextColor());
        if (Build.VERSION.SDK_INT >= 31) {
            assertEquals(Tint.of(0xFF101D34), w.findViewById(R.id.g_root).getBackgroundTintList().getDefaultColor());
            assertEquals(Tint.of(0xFF35BCFF), w.findViewById(R.id.g_start).getBackgroundTintList().getDefaultColor());
        }
        // switched off: the same view on the home screen goes back to exactly what it was
        Tint.set(c, "");
        RemoteViews off = Tint.dress(c, new RemoteViews(c.getPackageName(), R.layout.wg_gym_d), WStyle.DARK, R.id.g_root);
        off.reapply(c, w);
        assertEquals(0xFF7FE6FF, ((TextView) w.findViewById(R.id.g_k)).getCurrentTextColor());
        if (Build.VERSION.SDK_INT >= 31) {
            assertNull(w.findViewById(R.id.g_root).getBackgroundTintList());
            assertNull(w.findViewById(R.id.g_start).getBackgroundTintList());
        }
        // light, and the one that follows the phone
        Tint.set(c, "{\"h\":300,\"v\":110}");
        w = on(Tint.dress(c, new RemoteViews(c.getPackageName(), R.layout.wg_face_l), WStyle.LIGHT, R.id.g_root), box);
        assertEquals(Tint.of(0xFF0E6FB8), ((TextView) w.findViewById(R.id.g_k1)).getCurrentTextColor());
        if (Build.VERSION.SDK_INT >= 31) assertEquals(Tint.of(0xFF1F62E6), ((ImageView) w.findViewById(R.id.g_addi)).getImageTintList().getDefaultColor());
        w = on(Tint.dress(c, new RemoteViews(c.getPackageName(), R.layout.wg_face), WStyle.AUTO, R.id.g_root), box);
        if (Build.VERSION.SDK_INT >= 31) assertEquals("the phone is light", Tint.of(0xFF0E6FB8), ((TextView) w.findViewById(R.id.g_k1)).getCurrentTextColor());
    }

    @Test
    public void everyWidgetDrawsInAnyColour() {
        long now = System.currentTimeMillis();
        for (String theme : new String[]{"dark", "light", "auto"}) for (String look : new String[]{"", "{\"h\":36,\"v\":100}", "{\"h\":165,\"v\":0}"}) {
            ReminderReceiver.prefs(c).edit().putString("wTheme", theme).commit();
            Tint.set(c, look);
            FrameLayout box = new FrameLayout(c);
            assertNotNull(on(BarsWidget.views(c, 0, 250, now), box));
            assertNotNull(on(BodyWidget.views(c, 0, now), box));
            assertNotNull(on(FoodWidget.views(c, 0, 250, now), box));
            assertNotNull(on(RingWidget.views(c, 0, now), box));
            assertNotNull(on(StreakWidget.views(c, 0, now), box));
            assertNotNull(on(TodayWidget.views(c, 0, 250, now), box));
            assertNotNull(on(QuickWidget.views(c, false), box));
        }
    }

    // ------------------------------------------------ the sign on the home screen
    private List<ResolveInfo> signs() {
        return c.getPackageManager().queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setPackage(c.getPackageName()), 0);
    }

    @Test
    public void oneSignAtATime() throws Exception {
        assertEquals("electric", AppIcon.now(c));
        assertEquals(1, signs().size());
        assertEquals("the name every version before had: signs on home screens stay", "app.gymday.MainActivity", signs().get(0).activityInfo.name);
        Set<Integer> icons = new HashSet<>();
        String[] order = {"sunset", "lava", "sand", "mint", "ocean", "grape", "mono", "mono", "electric", "mint", "electric"};
        for (String id : order) {
            assertTrue(id, AppIcon.set(c, id));
            assertEquals(id, AppIcon.now(c));
            List<ResolveInfo> l = signs();
            assertEquals(id, 1, l.size());
            ActivityInfo a = l.get(0).activityInfo;
            assertEquals("app.gymday.Home", a.targetActivity);
            assertTrue(a.exported);
            assertEquals("GymDay", String.valueOf(a.loadLabel(c.getPackageManager())));
            icons.add(a.getIconResource());
            ActivityInfo m = c.getPackageManager().getActivityInfo(new android.content.ComponentName(a.packageName, a.name), PackageManager.GET_META_DATA);
            assertEquals("Start workout and the others on a long press", R.xml.shortcuts, m.metaData.getInt("android.app.shortcuts"));
            assertNotNull(c.getDrawable(a.getIconResource()));
        }
        assertEquals("eight different drawings", 8, icons.size());
        for (String odd : new String[]{"", "blue", "Sunset", "../x"}) assertFalse(odd, AppIcon.set(c, odd));
        assertEquals("electric", AppIcon.now(c));
    }

    @Test
    public void neverWithoutASign() {
        AppIcon.set(c, "grape");
        PackageManager pm = c.getPackageManager();
        pm.setComponentEnabledSetting(new android.content.ComponentName(c, "app.gymday.IconGrape"), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
        assertEquals("", AppIcon.now(c));
        AppIcon.sure(c);
        assertEquals("electric", AppIcon.now(c));
        assertEquals(1, signs().size());
    }

    @Test
    public void everythingOpensTheScreenWhicheverSign() throws Exception {
        AppIcon.set(c, "sunset");
        FrameLayout box = new FrameLayout(c);
        on(QuickWidget.views(c, false), box);
        List<Intent> l = new ArrayList<>();
        l.add(GoTile.class == null ? null : new Intent(c, Home.class));
        PendingIntent p = PendingIntent.getActivity(c, 991, new Intent(c, Home.class), PendingIntent.FLAG_IMMUTABLE);
        l.add(Shadows.shadowOf(p).getSavedIntent());
        for (Intent i : l) assertNotNull(c.getPackageManager().resolveActivity(i, 0));
        for (String u : new String[]{"gymday://join/ABC123", "gymday://days/ABCDEFGHJK", "gymday://workin"}) {
            List<ResolveInfo> r = c.getPackageManager().queryIntentActivities(new Intent(Intent.ACTION_VIEW, android.net.Uri.parse(u)).addCategory(Intent.CATEGORY_BROWSABLE).setPackage(c.getPackageName()), 0);
            assertEquals(u, 1, r.size());
            assertEquals("app.gymday.Home", r.get(0).activityInfo.name);
        }
        MainActivity a = Robolectric.buildActivity(Home.class).create().start().resume().get();
        assertEquals("sunset", SmokeTestCalls.call(a, "appIcon", ""));
        assertEquals("mint", SmokeTestCalls.call(a, "appIcon", "mint"));
        assertEquals("mint", SmokeTestCalls.call(a, "appIcon", "nonsense"));
    }

    // ------------------------------------------------ the phone's own colour, and silence
    @Test
    public void phoneColourAndSilence() throws Exception {
        MainActivity a = Robolectric.buildActivity(Home.class).create().start().resume().get();
        String s = String.valueOf(SmokeTestCalls.call(a, "phoneAccent"));
        if (Build.VERSION.SDK_INT >= 31) assertTrue(s, s.matches("#[0-9a-f]{6}"));
        else assertEquals("", s);
        AudioManager m = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
        m.setRingerMode(AudioManager.RINGER_MODE_NORMAL);
        assertEquals(true, SmokeTestCalls.call(a, "ringerOn"));
        m.setRingerMode(AudioManager.RINGER_MODE_VIBRATE);
        assertEquals(false, SmokeTestCalls.call(a, "ringerOn"));
        m.setRingerMode(AudioManager.RINGER_MODE_SILENT);
        assertEquals(false, SmokeTestCalls.call(a, "ringerOn"));
        SmokeTestCalls.call(a, "funLook", "{\"h\":36,\"v\":100}");
        assertTrue(Tint.on());
        SmokeTestCalls.call(a, "funLook", "");
        assertFalse(Tint.on());
    }
}
