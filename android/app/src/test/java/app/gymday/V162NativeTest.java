package app.gymday;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.app.Application;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

/**
 * 1.62 (B4, 29): a shared picture is only taken from another app's own provider (never a file:// address, never GymDay's own
 * files); the spreadsheet goes to the app's cache, the one before it deleted; the widget's secret is made once and kept; the
 * "Paste code" button gets only a sign-in code from the clipboard.
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34, 36})
public class V162NativeTest {

    @Test
    public void aSharedPictureOnlyFromAnotherAppsProvider() {
        String own = "app.gymday";
        assertTrue(SharedPhoto.allowed(Uri.parse("content://media/external/images/media/42"), own));
        assertTrue(SharedPhoto.allowed(Uri.parse("content://com.google.android.apps.photos.contentprovider/0/1/x"), own));
        assertFalse("a file address", SharedPhoto.allowed(Uri.parse("file:///data/data/app.gymday/shared_prefs/x.xml"), own));
        assertFalse("a file address anywhere", SharedPhoto.allowed(Uri.parse("file:///sdcard/DCIM/a.jpg"), own));
        assertFalse("GymDay's own FileProvider", SharedPhoto.allowed(Uri.parse("content://app.gymday.files/camera/shot.jpg"), own));
        assertFalse("GymDay itself", SharedPhoto.allowed(Uri.parse("content://app.gymday/x"), own));
        assertTrue("a name that only starts the same way is another app", SharedPhoto.allowed(Uri.parse("content://app.gymdayx.files/a.jpg"), own));
        assertFalse("no address", SharedPhoto.allowed(null, own));
        // the same provider with a user id, a port or in capitals
        assertFalse("with a user id", SharedPhoto.allowed(Uri.parse("content://0@app.gymday.files/camera/shot-1.jpg"), own));
        assertFalse("with another user id", SharedPhoto.allowed(Uri.parse("content://10@app.gymday.files/exports/x.csv"), own));
        assertFalse("in capitals", SharedPhoto.allowed(Uri.parse("content://APP.GYMDAY.FILES/camera/x.jpg"), own));
        assertFalse("with a port", SharedPhoto.allowed(Uri.parse("content://app.gymday.files:99/camera/x.jpg"), own));
        assertTrue("another app's picture from a work profile", SharedPhoto.allowed(Uri.parse("content://10@media/external/images/media/7"), own));
        assertEquals("app.gymday.files", SharedPhoto.bareAuthority(Uri.parse("content://0@App.GymDay.Files:12/a")));
        assertFalse("http", SharedPhoto.allowed(Uri.parse("https://example.com/a.jpg"), own));
        Application c = RuntimeEnvironment.getApplication();
        assertEquals(null, SharedPhoto.dataUrl(c.getContentResolver(), Uri.parse("file:///sdcard/DCIM/a.jpg"), 1600, own));
    }

    @Test
    public void theSpreadsheetLivesInTheCacheAndTheOldOneGoes() throws Exception {
        Application c = RuntimeEnvironment.getApplication();
        File a = MainActivity.exportFile(c.getCacheDir(), "GymDay-history-1.csv", "a,b\n1,2\n");
        assertTrue(a.exists());
        assertEquals(new File(c.getCacheDir(), "exports"), a.getParentFile());
        assertEquals("a,b\n1,2\n", new String(Files.readAllBytes(a.toPath()), StandardCharsets.UTF_8));
        File b = MainActivity.exportFile(c.getCacheDir(), "GymDay-history-2.csv", "x\n");
        assertTrue(b.exists());
        assertFalse("the export before it is deleted", a.exists());
        String[] left = new File(c.getCacheDir(), "exports").list();
        assertNotNull(left);
        assertEquals(1, left.length);
        // the FileProvider hands it over: res/xml/file_paths.xml names the exports folder in the cache. (Read from the XML: the
        // FileProvider keeps its paths from the first test that used it, with that test's own cache folder.)
        boolean exports = false;
        android.content.res.XmlResourceParser x = c.getResources().getXml(R.xml.file_paths);
        for (int ev = x.getEventType(); ev != org.xmlpull.v1.XmlPullParser.END_DOCUMENT; ev = x.next())
            if (ev == org.xmlpull.v1.XmlPullParser.START_TAG && "cache-path".equals(x.getName()) && "exports/".equals(x.getAttributeValue(null, "path"))) exports = true;
        assertTrue("the exports folder is shared through the FileProvider", exports);
    }

    @Test
    public void ownProvidersAreRefusedByTheSystemsAnswer() {
        Application c = RuntimeEnvironment.getApplication();
        MainActivity a = Robolectric.buildActivity(MainActivity.class, new Intent(c, MainActivity.class)).create().get();
        assertTrue("GymDay's FileProvider", a.ownProvider(Uri.parse("content://" + c.getPackageName() + ".files/camera/x.jpg")));
        assertTrue("with a user id", a.ownProvider(Uri.parse("content://0@" + c.getPackageName() + ".files/camera/x.jpg")));
        assertFalse("another app's", a.ownProvider(Uri.parse("content://com.example.gallery.provider/1")));
    }

    @Test
    public void theWidgetSecretIsMadeOnceAndKept() {
        Context c = RuntimeEnvironment.getApplication();
        String t = MainActivity.widgetToken(c);
        assertEquals(32, t.length());
        assertTrue(t.matches("[0-9a-f]{32}"));
        assertEquals("the same every time", t, MainActivity.widgetToken(c));
    }

    @Test
    public void pasteCodeGetsOnlyACode() throws Exception {
        assertEquals("12345678", MainActivity.codeOf("12345678"));
        assertEquals("12345678", MainActivity.codeOf("Your GymDay code is 12345678. It runs out in 10 minutes."));
        assertEquals("12345678", MainActivity.codeOf("12 34-56 78"));
        assertEquals("123456", MainActivity.codeOf(" 123456 "));
        assertEquals("too short", "", MainActivity.codeOf("12345"));
        assertEquals("a long number is no code", "", MainActivity.codeOf("4111111111111111"));
        assertEquals("words only", "", MainActivity.codeOf("hello there"));
        assertEquals("", MainActivity.codeOf(null));
        // through the bridge, from the clipboard
        Application c = RuntimeEnvironment.getApplication();
        MainActivity a = Robolectric.buildActivity(MainActivity.class, new Intent(c, MainActivity.class)).create().start().resume().get();
        ClipboardManager cm = (ClipboardManager) c.getSystemService(Context.CLIPBOARD_SERVICE);
        cm.setPrimaryClip(ClipData.newPlainText("code", "Your code: 87654321"));
        assertEquals("87654321", SmokeTestCalls.call(a, "clipCode"));
        cm.setPrimaryClip(ClipData.newPlainText("note", "my bank PIN is 1234 and card 4111111111111111"));
        assertEquals("nothing that isn't a code", "", SmokeTestCalls.call(a, "clipCode"));
    }

    @Test
    public void theBotCheckTakesOnlyItsOwnPagesToken() {
        assertTrue(BotCheck.keyOk("1x00000000000000000000AA"));
        assertTrue(BotCheck.keyOk("0x4AAAAAAABkMYinukE8nzY"));
        assertFalse("too short", BotCheck.keyOk("abc"));
        assertFalse("a quote", BotCheck.keyOk("1x0000000000\"00000000AA"));
        assertFalse("a space", BotCheck.keyOk("1x00000000 0000000000AA"));
        assertFalse(BotCheck.keyOk(null));
        assertTrue(BotCheck.tokenOk("0.abcDEF_123-xyz.789+/="));
        assertFalse("markup", BotCheck.tokenOk("0.abc</script><b>1234"));
        assertFalse("a quote", BotCheck.tokenOk("0.abc\"def1234567"));
        assertFalse("too short", BotCheck.tokenOk("0.abc"));
        Uri site = Uri.parse("https://nomercyninja0.github.io");
        String ok = BotCheck.resultOf("{\"gymdayBot\":\"0.token_ABC-123\"}", site, true);
        assertEquals("{\"token\":\"0.token_ABC-123\"}", ok);
        assertEquals("a frame inside the page (Cloudflare's) is not heard", null, BotCheck.resultOf("{\"gymdayBot\":\"0.token_ABC-123\"}", site, false));
        assertEquals("another site", null, BotCheck.resultOf("{\"gymdayBot\":\"0.token_ABC-123\"}", Uri.parse("https://evil.example"), true));
        assertEquals("plain http", null, BotCheck.resultOf("{\"gymdayBot\":\"0.token_ABC-123\"}", Uri.parse("http://nomercyninja0.github.io"), true));
        assertEquals("another port", null, BotCheck.resultOf("{\"gymdayBot\":\"0.token_ABC-123\"}", Uri.parse("https://nomercyninja0.github.io:8443"), true));
        assertEquals("a look-alike host", null, BotCheck.resultOf("{\"gymdayBot\":\"0.token_ABC-123\"}", Uri.parse("https://nomercyninja0.github.io.evil.example"), true));
        assertEquals("a token of the wrong shape is an error", BotCheck.ERROR, BotCheck.resultOf("{\"gymdayBot\":\"<img src=x>\"}", site, true));
        assertEquals(BotCheck.ERROR, BotCheck.resultOf("{\"gymdayBotError\":\"timeout\"}", site, true));
        assertEquals("not JSON", null, BotCheck.resultOf("hello", site, true));
        assertEquals("something else", null, BotCheck.resultOf("{\"x\":1}", site, true));
        assertTrue(BotCheck.isPage(Uri.parse(BotCheck.PAGE)));
        assertTrue(BotCheck.isPage(Uri.parse(BotCheck.PAGE + "#k=1x00000000000000000000AA")));
        assertFalse(BotCheck.isPage(Uri.parse("https://nomercyninja0.github.io/GymDay/index.html")));
        assertFalse(BotCheck.isPage(Uri.parse("https://nomercyninja0.github.io/GymDay/check.html?x=1")));
        assertFalse(BotCheck.isPage(Uri.parse("http://nomercyninja0.github.io/GymDay/check.html")));
        assertFalse(BotCheck.isPage(Uri.parse("https://evil.example/GymDay/check.html")));
    }

    @Test
    public void theBotChecksWebViewHasNoBridge() throws Exception {
        Application c = RuntimeEnvironment.getApplication();
        MainActivity a = Robolectric.buildActivity(MainActivity.class, new Intent(c, MainActivity.class)).create().start().resume().get();
        android.webkit.WebView w = BotCheck.makeWeb(a, null);
        assertEquals("no bridge in the check's WebView", null, org.robolectric.Shadows.shadowOf(w).getJavascriptInterface("Android"));
        assertTrue(w.getSettings().getJavaScriptEnabled());
        assertFalse("no files", w.getSettings().getAllowFileAccess());
        assertFalse("no content addresses", w.getSettings().getAllowContentAccess());
        // GymDay's own WebView still has its bridge, and the bridge refuses a key that is not one
        assertEquals(Boolean.FALSE, SmokeTestCalls.call(a, "botCheck", "not a key!"));
    }
}
