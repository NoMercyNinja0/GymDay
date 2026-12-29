package app.gymday;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.Manifest;
import android.app.Application;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Matrix;
import android.graphics.Point;
import android.graphics.Rect;
import android.net.Uri;
import android.util.Base64;
import android.view.ViewGroup;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebView;

import com.google.mlkit.vision.text.Text;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowLooper;

import java.io.ByteArrayOutputStream;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

/** 1.78 (88, 93): the words on a picture go to the page as they stand; without Play services it says so; the page may have the camera's picture and nothing else. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34, 36})
public class V178ReadTest {
    private static String url(int w, int h, Bitmap.CompressFormat f, String type) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888).compress(f, 90, o);
        return "data:image/" + type + ";base64," + Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP);
    }

    private static Text.Element word(String t, int x, int y, int w, int h, boolean corners) {
        List<Point> p = corners ? Arrays.asList(new Point(x, y), new Point(x + w, y + 2), new Point(x + w, y + h + 2), new Point(x, y + h)) : null;
        return new Text.Element(t, new Rect(x, y, x + w, y + h), p == null ? Collections.<Point>emptyList() : p, "en", new Matrix(), .9f, 0f, Collections.emptyList());
    }

    private static WebView page(MainActivity a) {
        return (WebView) ((ViewGroup) ((ViewGroup) a.findViewById(android.R.id.content)).getChildAt(0)).getChildAt(0);
    }

    @Test
    public void aPictureIsReadOnlyFromAPicturesAddress() {
        Bitmap b = TextRead.picture(url(320, 200, Bitmap.CompressFormat.JPEG, "jpeg"));
        assertNotNull(b);
        assertEquals(320, b.getWidth());
        assertEquals(200, b.getHeight());
        assertNotNull(TextRead.picture(url(40, 60, Bitmap.CompressFormat.PNG, "png")));
        for (String bad : new String[]{null, "", "data:image/jpeg;base64", "https://example.com/a.jpg", "file:///data/x.jpg", "data:text/html;base64,PGI+"}) assertNull(String.valueOf(bad), TextRead.picture(bad));
        assertNull("larger than the page ever sends", TextRead.picture(url(5000, 4000, Bitmap.CompressFormat.PNG, "png")));
    }

    @Test
    public void theWordsKeepTheirPlaces() throws Exception {
        Text.Line l1 = new Text.Line("Protein 7.9 g", new Rect(10, 10, 300, 40), Collections.<Point>emptyList(), "en", new Matrix(), Arrays.asList(word("Protein", 10, 10, 90, 24, true), word("7.9", 200, 12, 40, 24, true), word("g", 246, 12, 12, 24, false)), .9f, 0f);
        Text.Line l2 = new Text.Line("\"Fat\" 5", new Rect(10, 50, 300, 80), Collections.<Point>emptyList(), "en", new Matrix(), Arrays.asList(word("\"Fat\"", 10, 50, 50, 24, true), word(" ", 80, 50, 5, 24, true)), .9f, 0f);
        Text t = new Text("x", Collections.singletonList(new Text.TextBlock("x", new Rect(0, 0, 300, 90), Collections.<Point>emptyList(), "en", new Matrix(), Arrays.asList(l1, l2))));
        JSONObject o = new JSONObject(TextRead.json(t, 640, 480));
        assertEquals(640, o.getInt("w"));
        assertEquals(480, o.getInt("h"));
        JSONArray w = o.getJSONArray("words");
        assertEquals("an empty word is left out", 4, w.length());
        assertEquals("Protein", w.getJSONObject(0).getString("t"));
        assertEquals("[10,10,100,12,100,36,10,34]", w.getJSONObject(0).getJSONArray("q").toString());
        assertEquals("without corners: its box, in the same order", "[246,12,258,12,258,36,246,36]", w.getJSONObject(2).getJSONArray("q").toString());
        assertEquals("\"Fat\"", w.getJSONObject(3).getString("t"));
        assertEquals("{\"w\":5,\"h\":6,\"words\":[]}", TextRead.json(null, 5, 6));
    }

    @Test
    public void withoutPlayServicesThePageIsTold() throws Exception {
        MainActivity a = Robolectric.buildActivity(MainActivity.class).create().start().resume().get();
        assertEquals(false, SmokeTestCalls.call(a, "canReadText"));
        SmokeTestCalls.call(a, "readText", "r1", url(200, 100, Bitmap.CompressFormat.JPEG, "jpeg"));
        ShadowLooper.idleMainLooper();
        String js = shadowOf(page(a)).getLastEvaluatedJavascript();
        assertTrue(js, js.startsWith("window.onText&&window.onText(\"r1\",{\"err\":\""));
        SmokeTestCalls.call(a, "readText", "x\");alert(1);(\"", "data:image/jpeg;base64,AAAA");
        ShadowLooper.idleMainLooper();
        js = shadowOf(page(a)).getLastEvaluatedJavascript();
        assertTrue("the page's own text can't leave its quotes: " + js, js.startsWith("window.onText&&window.onText(\"x\\\");alert(1);(\\\"\",{\"err\":\""));
        TextRead.close();
        TextRead.close();
    }

    /** What the page asks for, and what it was given. */
    private static final class Ask extends PermissionRequest {
        final Uri from; final String[] wants; String[] got; boolean no;
        Ask(String from, String... wants) { this.from = Uri.parse(from); this.wants = wants; }
        @Override public Uri getOrigin() { return from; }
        @Override public String[] getResources() { return wants; }
        @Override public void grant(String[] r) { got = r; }
        @Override public void deny() { no = true; }
    }

    private static final String OWN = "https://appassets.androidplatform.net/", PICTURE = PermissionRequest.RESOURCE_VIDEO_CAPTURE, SOUND = PermissionRequest.RESOURCE_AUDIO_CAPTURE;

    @Test
    public void thePageMayHaveTheCamerasPictureAndNothingElse() {
        assertTrue(MainActivity.pictureOnly(Uri.parse(OWN), new String[]{PICTURE}));
        assertFalse("no sound", MainActivity.pictureOnly(Uri.parse(OWN), new String[]{SOUND}));
        assertFalse("not both", MainActivity.pictureOnly(Uri.parse(OWN), new String[]{PICTURE, SOUND}));
        assertFalse("nobody else's page", MainActivity.pictureOnly(Uri.parse("https://example.com/"), new String[]{PICTURE}));
        assertFalse(MainActivity.pictureOnly(Uri.parse("http://appassets.androidplatform.net/"), new String[]{PICTURE}));
        assertFalse(MainActivity.pictureOnly(null, new String[]{PICTURE}));
        assertFalse(MainActivity.pictureOnly(Uri.parse(OWN), new String[0]));

        Application app = RuntimeEnvironment.getApplication();
        MainActivity a = Robolectric.buildActivity(MainActivity.class).create().start().resume().get();
        WebChromeClient chrome = shadowOf(page(a)).getWebChromeClient();
        // allowed before: at once
        shadowOf(app).grantPermissions(Manifest.permission.CAMERA);
        Ask one = new Ask(OWN, PICTURE);
        chrome.onPermissionRequest(one);
        ShadowLooper.idleMainLooper();
        assertNotNull(one.got);
        assertEquals("[" + PICTURE + "]", Arrays.toString(one.got));
        Ask bad = new Ask(OWN, SOUND);
        chrome.onPermissionRequest(bad);
        ShadowLooper.idleMainLooper();
        assertTrue(bad.no);
        assertNull(bad.got);
        // not allowed yet: Android asks first, and its answer goes to the page
        shadowOf(app).denyPermissions(Manifest.permission.CAMERA);
        Ask two = new Ask(OWN, PICTURE);
        chrome.onPermissionRequest(two);
        ShadowLooper.idleMainLooper();
        assertNull(two.got);
        assertFalse(two.no);
        a.onRequestPermissionsResult(14, new String[]{Manifest.permission.CAMERA}, new int[]{PackageManager.PERMISSION_DENIED});
        assertTrue("a no is a no", two.no);
        a = Robolectric.buildActivity(MainActivity.class).create().start().resume().get();          // (Android takes one question at a time: the test's first screen is still asking)
        chrome = shadowOf(page(a)).getWebChromeClient();
        Ask three = new Ask(OWN, PICTURE);
        chrome.onPermissionRequest(three);
        ShadowLooper.idleMainLooper();
        shadowOf(app).grantPermissions(Manifest.permission.CAMERA);
        a.onRequestPermissionsResult(14, new String[]{Manifest.permission.CAMERA}, new int[]{PackageManager.PERMISSION_GRANTED});
        assertNotNull(three.got);
        // the page gave up meanwhile
        shadowOf(app).denyPermissions(Manifest.permission.CAMERA);
        a = Robolectric.buildActivity(MainActivity.class).create().start().resume().get();
        chrome = shadowOf(page(a)).getWebChromeClient();
        Ask four = new Ask(OWN, PICTURE);
        chrome.onPermissionRequest(four);
        ShadowLooper.idleMainLooper();
        chrome.onPermissionRequestCanceled(four);
        a.onRequestPermissionsResult(14, new String[]{Manifest.permission.CAMERA}, new int[]{PackageManager.PERMISSION_GRANTED});
        assertNull(four.got);
    }

    @Test
    public void playFetchesTheReaderWithTheApp() throws Exception {
        Context c = RuntimeEnvironment.getApplication();
        ApplicationInfo i = c.getPackageManager().getApplicationInfo(c.getPackageName(), PackageManager.GET_META_DATA);
        assertEquals("ocr", i.metaData.getString("com.google.mlkit.vision.DEPENDENCIES"));
    }
}
