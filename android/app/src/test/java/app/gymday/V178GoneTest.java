package app.gymday;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNotSame;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.os.Looper;
import android.view.ViewGroup;
import android.webkit.WebView;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;

import java.lang.reflect.Field;
import java.time.Duration;

/** 1.78: the phone may end the page's own process (short of memory). The app stays, and the page starts again. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34, 36}, qualifiers = "w412dp-h915dp-port")
public class V178GoneTest {
    private static WebView page(MainActivity a) {
        ViewGroup f = (ViewGroup) ((ViewGroup) a.findViewById(android.R.id.content)).getChildAt(0);
        return f.getChildCount() == 0 ? null : (WebView) f.getChildAt(0);
    }

    private static boolean gone(WebView of) { return shadowOf(of).getWebViewClient().onRenderProcessGone(of, null); }

    private static void set(String field, Object on, Object v) throws Exception { Field f = MainActivity.class.getDeclaredField(field); f.setAccessible(true); f.set(on, v); }

    private static Object get(String field, Object on) throws Exception { Field f = MainActivity.class.getDeclaredField(field); f.setAccessible(true); return f.get(on); }

    @Before
    public void fresh() throws Exception { set("goneAt", null, 0L); }

    @Test
    public void onTheScreen() {
        ActivityController<Home> c = Robolectric.buildActivity(Home.class).setup();
        Home a = c.get();
        WebView w = page(a);
        assertNotNull(w);
        assertTrue("looked after: Android doesn't close the app", gone(w));
        assertTrue("the old page is let go", shadowOf(w).wasDestroyCalled());
        assertNull(w.getParent());
        assertFalse(a.isFinishing());
        shadowOf(Looper.getMainLooper()).idle();
        WebView n = page(c.get());
        if (c.get() == a) c.recreate();          // (where the test's Android doesn't start the screen again by itself)
        n = page(c.get());
        assertNotNull("a page again", n);
        assertNotSame(w, n);
        assertEquals(AssetRange.START, shadowOf(n).getLastLoadedUrl());
        c.close();
    }

    @Test
    public void twiceInARow() {
        ActivityController<Home> c = Robolectric.buildActivity(Home.class).setup();
        assertTrue(gone(page(c.get())));
        c.recreate();
        WebView w = page(c.get());
        assertFalse("a page that can't start isn't started for ever", gone(w));
        assertFalse(shadowOf(w).wasDestroyCalled());
        org.robolectric.shadows.ShadowSystemClock.advanceBy(Duration.ofSeconds(25));
        assertTrue("half a minute later it is", gone(w));
        c.close();
    }

    @Test
    public void behindOtherApps() throws Exception {
        ActivityController<Home> c = Robolectric.buildActivity(Home.class).setup();
        Home a = c.get();
        WebView w = page(a);
        c.pause().stop();
        assertTrue(gone(w));
        shadowOf(Looper.getMainLooper()).idle();
        assertFalse("nothing is loaded while nobody looks", a.isDestroyed());
        assertEquals(true, get("pageGone", a));
        assertNull("no page to talk to", page(a));
        assertNull(MainActivity.live());
        // what the phone calls meanwhile finds no page, and nothing breaks
        a.onTrimMemory(20);
        c.restart().start();
        assertEquals(false, get("pageGone", a));
        c.resume().pause();
        c.close();
    }

    /** The phone's language, text size or wallpaper colours changed: the screen is made again. The old page writes what it had, and goes. */
    @Test
    public void madeAgain() {
        ActivityController<Home> c = Robolectric.buildActivity(Home.class).setup();
        Home a = c.get();
        WebView w = page(a);
        c.recreate();
        WebView n = page(c.get());
        assertNotSame(w, n);
        assertFalse("first what it was still writing", shadowOf(w).wasDestroyCalled());
        assertEquals("1", shadowOf(w).getLastEvaluatedJavascript());
        shadowOf(w).getLastEvaluatedJavascriptCallback().onReceiveValue("1");
        assertTrue("then it goes", shadowOf(w).wasDestroyCalled());
        assertNull(w.getParent());
        assertFalse(shadowOf(n).wasDestroyCalled());
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(5));
        assertFalse(shadowOf(n).wasDestroyCalled());
        c.close();
    }

    @Test
    public void madeAgainWithoutAnAnswer() {
        ActivityController<Home> c = Robolectric.buildActivity(Home.class).setup();
        WebView w = page(c.get());
        c.recreate();
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(3));
        assertFalse(shadowOf(w).wasDestroyCalled());
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(2));
        assertTrue("a page that doesn't answer goes too", shadowOf(w).wasDestroyCalled());
        assertFalse(shadowOf(page(c.get())).wasDestroyCalled());
        c.close();
    }

    /** Both pages, the old one that is on its way out and the new one, lose their process at the same time: Android asks both, and one "no" closes the app. */
    @Test
    public void oldAndNew() {
        for (int order = 0; order < 2; order++) {
            org.robolectric.shadows.ShadowSystemClock.advanceBy(Duration.ofSeconds(60));
            ActivityController<Home> c = Robolectric.buildActivity(Home.class).setup();
            WebView w = page(c.get());
            c.recreate();
            WebView n = page(c.get());
            assertTrue("the first one asked", gone(order == 0 ? w : n));
            assertTrue("the second one asked", gone(order == 0 ? n : w));
            assertTrue(shadowOf(w).wasDestroyCalled());
            assertTrue(shadowOf(n).wasDestroyCalled());
            assertFalse(c.get().isFinishing());
            shadowOf(Looper.getMainLooper()).idle();          // (it starts again here)
            assertNotSame("a page again", n, page(c.get()));
            c.close();
        }
    }

    /** Closed for good: the page goes, and if its process ends in between, nothing is started again. */
    @Test
    public void closed() {
        ActivityController<Home> c = Robolectric.buildActivity(Home.class).setup();
        Home a = c.get();
        WebView w = page(a);
        a.finish();
        assertTrue(gone(w));
        assertTrue(shadowOf(w).wasDestroyCalled());
        c.pause().stop().destroy();
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(5));
        assertTrue(a.isDestroyed());
    }

    @Test
    public void anotherPage() {
        ActivityController<Home> c = Robolectric.buildActivity(Home.class).setup();
        WebView mine = page(c.get()), other = new WebView(c.get());
        assertFalse(shadowOf(mine).getWebViewClient().onRenderProcessGone(other, null));
        assertFalse(shadowOf(mine).wasDestroyCalled());
        c.close();
    }
}
