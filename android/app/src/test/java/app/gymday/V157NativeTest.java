package app.gymday;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import android.app.Application;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;

import java.util.List;

/** 1.57 on the phone's side: a link to shared days (gymday://days/CODE) opens GymDay and hands the code to the page, once. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34, 36})
public class V157NativeTest {

    static Intent view(String url) {
        Application c = RuntimeEnvironment.getApplication();
        return new Intent(Intent.ACTION_VIEW, Uri.parse(url)).setClass(c, MainActivity.class);
    }

    @Test
    public void linkOpensGymDay() {
        Application c = RuntimeEnvironment.getApplication();
        PackageManager pm = c.getPackageManager();
        Intent days = new Intent(Intent.ACTION_VIEW, Uri.parse("gymday://days/ABCDEFGHJK")).addCategory(Intent.CATEGORY_BROWSABLE).setPackage(c.getPackageName());
        List<ResolveInfo> l = pm.queryIntentActivities(days, 0);
        assertEquals(1, l.size());
        assertEquals(MainActivity.class.getName(), l.get(0).activityInfo.name);
        Intent join = new Intent(Intent.ACTION_VIEW, Uri.parse("gymday://join/ABC123")).addCategory(Intent.CATEGORY_BROWSABLE).setPackage(c.getPackageName());
        assertEquals("invite links still open GymDay", 1, pm.queryIntentActivities(join, 0).size());
        Intent other = new Intent(Intent.ACTION_VIEW, Uri.parse("gymday://elsewhere/ABC123")).addCategory(Intent.CATEGORY_BROWSABLE).setPackage(c.getPackageName());
        assertTrue("no other gymday:// address", pm.queryIntentActivities(other, 0).isEmpty());
    }

    @Test
    public void codeReachesThePageOnce() throws Exception {
        MainActivity a = Robolectric.buildActivity(MainActivity.class, view("gymday://days/ABCDEFGHJK")).create().get();
        assertEquals("ABCDEFGHJK", SmokeTestCalls.call(a, "pendingDays"));
        assertEquals("only once", "", SmokeTestCalls.call(a, "pendingDays"));
        assertEquals("not an invite", "", SmokeTestCalls.call(a, "pendingJoin"));
    }

    @Test
    public void oddCodes() throws Exception {
        assertEquals("a dash is dropped", "ABCDEFGHJK", SmokeTestCalls.call(Robolectric.buildActivity(MainActivity.class, view("gymday://days/ABCDE-FGHJK")).create().get(), "pendingDays"));
        assertEquals("too short", "", SmokeTestCalls.call(Robolectric.buildActivity(MainActivity.class, view("gymday://days/ABC")).create().get(), "pendingDays"));
        assertEquals("too long", "", SmokeTestCalls.call(Robolectric.buildActivity(MainActivity.class, view("gymday://days/ABCDEFGHJKLMNPQ")).create().get(), "pendingDays"));
        Object odd = SmokeTestCalls.call(Robolectric.buildActivity(MainActivity.class, view("gymday://days/AB');x('CDEF")).create().get(), "pendingDays");
        assertEquals("only letters and digits reach the page", "ABxCDEF", odd);
        assertEquals("no code", "", SmokeTestCalls.call(Robolectric.buildActivity(MainActivity.class, view("gymday://days")).create().get(), "pendingDays"));
    }

    @Test
    public void notFromRecentApps() throws Exception {
        Intent old = view("gymday://days/ABCDEFGHJK").addFlags(Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY);
        assertEquals("reopened from the recent-apps list: not again", "", SmokeTestCalls.call(Robolectric.buildActivity(MainActivity.class, old).create().get(), "pendingDays"));
    }

    @Test
    public void inviteLinksUnchanged() throws Exception {
        MainActivity a = Robolectric.buildActivity(MainActivity.class, view("gymday://join/ABC123")).create().get();
        assertEquals("ABC123", SmokeTestCalls.call(a, "pendingJoin"));
        assertEquals("", SmokeTestCalls.call(a, "pendingDays"));
    }

    @Test
    public void linkWhileOpen() throws Exception {
        ActivityController<MainActivity> dc = Robolectric.buildActivity(MainActivity.class).create().start().resume();
        assertEquals("", SmokeTestCalls.call(dc.get(), "pendingDays"));
        dc.newIntent(view("gymday://days/QRSTUVWXYZ"));
        assertEquals("QRSTUVWXYZ", SmokeTestCalls.call(dc.get(), "pendingDays"));
        assertFalse("handed over once", "QRSTUVWXYZ".equals(SmokeTestCalls.call(dc.get(), "pendingDays")));
    }
}
