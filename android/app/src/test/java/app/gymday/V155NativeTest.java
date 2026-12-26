package app.gymday;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;

import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

import java.util.Calendar;

/**
 * 1.55 on the phone's side: the shell restored from 1.53 (the barcode numbers, the 1.51 morning, meal and evening notifications),
 * and the 1.55 changes (the page from https://appassets.androidplatform.net, the clips in byte ranges, the backup rules).
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34, 36})
public class V155NativeTest {

    static long at(int y, int mo, int d, int h, int mi) {
        Calendar c = Calendar.getInstance();
        c.set(y, mo - 1, d, h, mi, 0);
        c.set(Calendar.MILLISECOND, 0);
        return c.getTimeInMillis();
    }

    // ---------------- 1.44: barcode numbers ----------------
    @Test
    public void barcodeCheckDigits() {
        assertTrue(BarcodeScan.checkOk("8901058851434"));             // EAN-13
        assertFalse(BarcodeScan.checkOk("8901058851435"));
        assertTrue(BarcodeScan.checkOk("96385074"));                  // EAN-8
        assertTrue(BarcodeScan.checkOk("036000291452"));              // UPC-A
        assertFalse(BarcodeScan.checkOk("12345"));
        assertFalse(BarcodeScan.checkOk(null));
    }

    @Test
    public void upcEWrittenOut() {
        assertEquals("012345000065", BarcodeScan.upcEtoA("01234565"));
        assertEquals("042100005264", BarcodeScan.upcEtoA("04252614"));
        assertNull(BarcodeScan.upcEtoA("21234565"));                  // number system 2 is not UPC-E
        assertTrue(BarcodeScan.checkOk(BarcodeScan.upcEtoA("01234565")));
    }

    @Test
    public void gtinOfAScan() {
        int EAN13 = 32, UPCE = 1024;
        assertEquals("8901058851434", BarcodeScan.gtin("8901058851434", EAN13));
        assertNull("a wrong check digit is not taken", BarcodeScan.gtin("8901058851435", EAN13));
        assertEquals("012345000065", BarcodeScan.gtin("01234565", UPCE));
        assertEquals("a six-digit UPC-E read gets its check digit", "012345000065", BarcodeScan.gtin("123456", UPCE));
        assertNull(BarcodeScan.gtin(null, EAN13));
        assertNull(BarcodeScan.gtin("https://example.com", EAN13));
    }

    // ---------------- 1.51: the morning brief, the meal reminder and the evening ("v": 2) ----------------
    @Test
    public void weekLine() throws Exception {
        long now = at(2026, 12, 15, 7, 30), end = at(2026, 12, 20, 0, 0);
        JSONObject d = new JSONObject().put("wkEnd", end).put("wkGoal", 4).put("wkDone", 2);
        assertEquals("2 of 4 workouts done this week · 2 to go", Brief.weekLine(d, now));
        assertEquals("2 of 4 workouts done this week · 2 to go in 2 days", Brief.weekLine(d, at(2026, 12, 18, 9, 0)));
        assertEquals("3 of 4 workouts done this week · 1 to go today", Brief.weekLine(d.put("wkDone", 3), at(2026, 12, 19, 9, 0)));
        assertEquals("4 of 4 workouts done this week ✓", Brief.weekLine(d.put("wkDone", 4), now));
        assertEquals("3 workouts this week", Brief.weekLine(new JSONObject().put("wkEnd", end).put("wkDone", 3), now));
        assertEquals("", Brief.weekLine(new JSONObject(), now));
        assertEquals("a week that is over starts again at 0", "0 of 4 workouts done this week · 4 to go", Brief.weekLine(d, at(2026, 12, 21, 9, 0)));
    }

    @Test
    public void morningBrief() throws Exception {
        long now = at(2026, 12, 15, 7, 30);
        String day = Nudges.dayKey(now);
        JSONObject plan = new JSONObject().put(day, new JSONObject().put("w", "Push day"));
        JSONObject d = new JSONObject().put("v", 2).put("day", day).put("ready", 78).put("rword", "Good to train").put("sl", 440).put("plan", plan)
                .put("wkEnd", at(2026, 12, 20, 0, 0)).put("wkGoal", 4).put("wkDone", 2);
        String[] l = Brief.lines(d, now);
        assertEquals("Good morning", l[0]);
        assertEquals("Readiness 78 · Sleep 7 h 20 min\nToday: Push day · 2 of 4 workouts done this week · 2 to go", l[1]);
        d.remove("ready");
        assertEquals("Sleep 7 h 20 min\nToday: Push day · 2 of 4 workouts done this week · 2 to go", Brief.lines(d, now)[1]);
        d.remove("sl");
        d.put("plan", new JSONObject().put(day, new JSONObject().put("w", "").put("up", "Legs")));
        assertEquals("Tap for today's readiness and sleep\nNext: Legs · 2 of 4 workouts done this week · 2 to go", Brief.lines(d, now)[1]);
        assertEquals("7:30 am for the new words", 450, (int) ((Brief.due(d.put("bOn", true), at(2026, 12, 15, 6, 0)) - at(2026, 12, 15, 0, 0)) / 60000));
        assertEquals("45 min", Brief.sleepText(45));
        assertEquals("8 h", Brief.sleepText(480));
    }

    @Test
    public void eveningWrap() throws Exception {
        long now = at(2026, 12, 15, 20, 30);
        String day = Nudges.dayKey(now);
        JSONObject d = new JSONObject().put("v", 2).put("day", day).put("food", true).put("nf", 5).put("nm", 3).put("kcal", 1840).put("p", 96).put("pt", 120)
                .put("wn", "Push day").put("wmin", 62);
        String[] l = Wrap.lines(d, now);
        assertEquals("Your day in GymDay", l[0]);
        assertEquals("3 meals · 1,840 kcal · 96 of 120 g protein\nPush day · 62 min ✓", l[1]);
        assertEquals("", l[2]);
        JSONObject rest = new JSONObject().put("v", 2).put("day", day).put("food", true).put("nf", 0)
                .put("plan", new JSONObject().put(day, new JSONObject().put("w", "")));
        l = Wrap.lines(rest, now);
        assertEquals("No meals logged today. Add them before you sleep.\nRest day", l[1]);
        assertEquals("food", l[2]);
        assertNull("no food logging and nothing to say", Wrap.lines(new JSONObject().put("v", 2).put("day", day), now));
        assertEquals("8:30 pm for the new words", 1230, (int) ((Wrap.due(new JSONObject().put("v", 2).put("wOn", true), at(2026, 12, 15, 6, 0)) - at(2026, 12, 15, 0, 0)) / 60000));
    }

    @Test
    public void mealReminder() throws Exception {
        long now = at(2026, 12, 15, 14, 0);
        String day = Nudges.dayKey(now);
        JSONObject d = new JSONObject().put("mOn", true).put("food", true).put("day", day).put("nf", 0);
        assertEquals("Log your first meal", MealCheck.lines(d, now)[0]);
        assertNull(MealCheck.lines(d.put("nf", 2), now));
        assertEquals("the page hasn't written today yet", "Log your first meal", MealCheck.lines(new JSONObject().put("mOn", true).put("food", true).put("day", "2026-12-14").put("nf", 3), now)[0]);
        assertNull(MealCheck.lines(new JSONObject().put("mOn", true).put("food", false), now));
        assertEquals(840, (int) ((MealCheck.due(new JSONObject().put("mOn", true), at(2026, 12, 15, 9, 0)) - at(2026, 12, 15, 0, 0)) / 60000));
        assertEquals(0, MealCheck.due(new JSONObject(), now));
    }

    // ---------------- 1.55: the clips in byte ranges ----------------
    @Test
    public void ranges() {
        assertNull(AssetRange.rangeOf(null, 1000));
        assertArrayEquals(new long[]{0, 999}, AssetRange.rangeOf("bytes=0-", 1000));
        assertArrayEquals(new long[]{0, 1}, AssetRange.rangeOf("bytes=0-1", 1000));
        assertArrayEquals(new long[]{500, 999}, AssetRange.rangeOf("bytes=500-5000", 1000));
        assertArrayEquals(new long[]{900, 999}, AssetRange.rangeOf("bytes=-100", 1000));
        assertArrayEquals(new long[]{-1, -1}, AssetRange.rangeOf("bytes=1000-", 1000));
        assertNull("several ranges: the whole file", AssetRange.rangeOf("bytes=0-1,5-6", 1000));
        assertEquals("bytes=0-1", AssetRange.header(java.util.Collections.singletonMap("range", "bytes=0-1"), "Range"));
    }

    // ---------------- 1.55: the page's address, and what the WebView may open ----------------
    @Test
    public void pageFromAssetLoader() {
        MainActivity a = Robolectric.buildActivity(MainActivity.class).create().get();
        WebView web = findWeb(a.getWindow().getDecorView());
        assertNotNull(web);
        assertEquals("https://appassets.androidplatform.net/assets/www/index.html", shadowOf(web).getLastLoadedUrl());
        WebSettings s = web.getSettings();
        assertFalse("no file access", s.getAllowFileAccess());
        assertFalse("no universal access for file pages", s.getAllowUniversalAccessFromFileURLs());
        assertTrue(s.getJavaScriptEnabled());
    }

    static WebView findWeb(android.view.View v) {
        if (v instanceof WebView) return (WebView) v;
        if (v instanceof android.view.ViewGroup) {
            android.view.ViewGroup g = (android.view.ViewGroup) v;
            for (int i = 0; i < g.getChildCount(); i++) {
                WebView w = findWeb(g.getChildAt(i));
                if (w != null) return w;
            }
        }
        return null;
    }

    @Test
    public void manifest() throws Exception {
        Context c = RuntimeEnvironment.getApplication();
        PackageManager pm = c.getPackageManager();
        ApplicationInfo ai = pm.getApplicationInfo(c.getPackageName(), 0);
        assertTrue("backups still on", (ai.flags & ApplicationInfo.FLAG_ALLOW_BACKUP) != 0);
        // the receivers and the scanner screen of 1.44 to 1.51 are there
        pm.getReceiverInfo(new android.content.ComponentName(c, MealCheck.class), 0);
        pm.getActivityInfo(new android.content.ComponentName(c, ScanActivity.class), 0);
    }
}
