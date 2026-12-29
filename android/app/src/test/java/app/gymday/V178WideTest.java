package app.gymday;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotSame;
import static org.junit.Assert.assertSame;
import static org.junit.Assert.assertTrue;

import android.content.ComponentName;
import android.content.Context;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.view.ViewGroup;
import android.webkit.WebView;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;

/** 1.78 (116): turned, unfolded, put beside another app or given a keyboard, the app keeps its page as it stands (a set half typed, an open menu); only what the page cannot follow starts it again. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34, 36}, qualifiers = "w412dp-h915dp-port")
public class V178WideTest {
    private static WebView page(MainActivity a) {
        return (WebView) ((ViewGroup) ((ViewGroup) a.findViewById(android.R.id.content)).getChildAt(0)).getChildAt(0);
    }

    private static Configuration copy(MainActivity a) { return new Configuration(a.getResources().getConfiguration()); }

    private static void stays(String what, java.util.function.Consumer<Configuration> change) {
        ActivityController<Home> c = Robolectric.buildActivity(Home.class).setup();
        Home a = c.get();
        WebView w = page(a);
        Configuration n = copy(a);
        change.accept(n);
        c.configurationChange(n);
        assertSame(what + ": the same screen", a, c.get());
        assertSame(what + ": the same page", w, page(c.get()));
        assertFalse(what, a.isDestroyed());
        assertEquals(what, n.screenWidthDp, c.get().getResources().getConfiguration().screenWidthDp);
        c.close();
    }

    @Test
    public void turned() {
        stays("turned", n -> { n.orientation = Configuration.ORIENTATION_LANDSCAPE; n.screenWidthDp = 915; n.screenHeightDp = 412; });
    }

    @Test
    public void unfolded() {
        stays("unfolded", n -> {
            n.screenWidthDp = 673; n.screenHeightDp = 841; n.smallestScreenWidthDp = 673;
            n.screenLayout = (n.screenLayout & ~Configuration.SCREENLAYOUT_SIZE_MASK) | Configuration.SCREENLAYOUT_SIZE_LARGE;
        });
    }

    @Test
    public void besideAnotherApp() {
        stays("split screen", n -> { n.screenHeightDp = 420; n.smallestScreenWidthDp = 412; });
    }

    @Test
    public void aKeyboardIsConnected() {
        stays("a keyboard", n -> { n.keyboard = Configuration.KEYBOARD_QWERTY; n.keyboardHidden = Configuration.KEYBOARDHIDDEN_NO; n.hardKeyboardHidden = Configuration.HARDKEYBOARDHIDDEN_NO; n.navigation = Configuration.NAVIGATION_TRACKBALL; });
    }

    @Test
    public void darkWhileOpen() {
        stays("dark", n -> n.uiMode = (n.uiMode & ~Configuration.UI_MODE_NIGHT_MASK) | Configuration.UI_MODE_NIGHT_YES);
    }

    @Test
    public void noFixedOrientationAndAnySize() throws Exception {
        Context c = RuntimeEnvironment.getApplication();
        ActivityInfo i = c.getPackageManager().getActivityInfo(new ComponentName(c, Home.class), PackageManager.GET_META_DATA);
        assertEquals("the phone may be turned", ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED, i.screenOrientation);
        int want = ActivityInfo.CONFIG_ORIENTATION | ActivityInfo.CONFIG_SCREEN_SIZE | ActivityInfo.CONFIG_SMALLEST_SCREEN_SIZE | ActivityInfo.CONFIG_SCREEN_LAYOUT
                | ActivityInfo.CONFIG_KEYBOARD | ActivityInfo.CONFIG_KEYBOARD_HIDDEN | ActivityInfo.CONFIG_NAVIGATION | ActivityInfo.CONFIG_UI_MODE | ActivityInfo.CONFIG_DENSITY;          // (density: the two screens of a foldable can differ in it)
        assertEquals(want, i.configChanges & want);
        // the text size and the language are read when the app starts: those two start it again
        assertEquals(0, i.configChanges & (ActivityInfo.CONFIG_FONT_SCALE | ActivityInfo.CONFIG_LOCALE));
    }

    @Test
    public void aLargerTextSizeStartsItAgain() {
        ActivityController<Home> c = Robolectric.buildActivity(Home.class).setup();
        Home a = c.get();
        Configuration n = copy(a);
        n.fontScale = 1.3f;
        c.configurationChange(n);
        assertNotSame("a new screen, with the new text size", a, c.get());
        assertTrue(page(c.get()) != null);
        c.close();
    }
}
