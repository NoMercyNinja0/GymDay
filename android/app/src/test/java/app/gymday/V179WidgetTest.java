package app.gymday;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

import java.util.HashSet;
import java.util.Set;

/** 1.79 (11): widgets and tiles added from inside the app. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 36)
public class V179WidgetTest {
    private final Context c = RuntimeEnvironment.getApplication();

    @Test
    public void everyNameIsAWidgetOfTheApp() throws Exception {
        Set<Class<?>> seen = new HashSet<>();
        for (String k : PinWidget.KINDS) {
            Class<?> w = PinWidget.of(k);
            assertNotNull(k, w);
            assertTrue(k + " twice", seen.add(w));
            ActivityInfo a = c.getPackageManager().getReceiverInfo(new ComponentName(c, w), PackageManager.GET_META_DATA);
            assertTrue(k + " has its widget file", a.metaData != null && a.metaData.getInt("android.appwidget.provider") != 0);
        }
        assertEquals(8, seen.size());
        for (String bad : new String[]{null, "", "Main", "MainActivity", "app.gymday.MainActivity", "main "}) assertNull(String.valueOf(bad), PinWidget.of(bad));
    }

    @Test
    public void aHomeScreenThatCanIsAskedAndOneThatCantIsNot() {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        shadowOf(m).setRequestPinAppWidgetSupported(false);
        assertFalse(PinWidget.can(c));
        for (String k : PinWidget.KINDS) assertFalse(k, PinWidget.ask(c, k));
        assertEquals("", PinWidget.on(c));
        shadowOf(m).setRequestPinAppWidgetSupported(true);
        assertTrue(PinWidget.can(c));
        assertFalse(PinWidget.ask(c, "nothing"));
        assertFalse(PinWidget.ask(c, null));
        assertTrue(PinWidget.ask(c, "ring"));
        assertTrue(PinWidget.ask(c, "main"));
    }

    @Test
    public void whatIsOnTheHomeScreenIsNamed() {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        shadowOf(m).createWidget(StreakWidget.class, R.layout.wg_streak);
        assertEquals("streak", PinWidget.on(c));
        shadowOf(m).createWidget(StreakWidget.class, R.layout.wg_streak);
        assertEquals("one name, however many there are", "streak", PinWidget.on(c));
    }

    @Test
    public void onlyTheTwoTiles() {
        assertTrue(PinWidget.canTile());
        assertFalse(PinWidget.askTile(c, "anything", null));
        assertFalse(PinWidget.askTile(c, null, null));
    }

    @Test
    public void thePageIsToldInTwoNamesAndANumber() {
        assertEquals("window.onTile&&window.onTile('meal',2)", PinWidget.js("meal", 2));
        assertEquals("window.onTile&&window.onTile('food',1)", PinWidget.js("food", 1));
        assertEquals("nothing else can get into the page", "window.onTile&&window.onTile('food',0)", PinWidget.js("');alert(1);('", 0));
    }

    @Test
    @Config(sdk = 30)
    public void anOlderPhoneHasNoTileQuestion() {
        assertFalse(PinWidget.canTile());
        assertFalse(PinWidget.askTile(c, "meal", null));
        assertFalse(PinWidget.askTile(c, "food", null));
    }
}
