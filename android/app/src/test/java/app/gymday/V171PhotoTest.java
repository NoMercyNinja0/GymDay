package app.gymday;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertTrue;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ProviderInfo;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.webkit.ValueCallback;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/** 1.71: photos picked from the gallery reach the page in a form it can open: HEIC as a JPEG, everything else untouched. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {28, 34, 36})
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class V171PhotoTest {
    static final String AUTH = "test.gallery";
    static final Map<String, String> TYPE = new HashMap<>();
    static final Map<String, File> FILE = new HashMap<>();

    /** A gallery: what it calls a photo and the photo itself. */
    public static class Gallery extends ContentProvider {
        @Override public boolean onCreate() { return true; }
        @Override public String getType(Uri u) { return TYPE.get(u.getLastPathSegment()); }
        @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws java.io.FileNotFoundException {
            File f = FILE.get(u.getLastPathSegment());
            if (f == null) throw new java.io.FileNotFoundException();
            return ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY);
        }
        @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) { return null; }
        @Override public Uri insert(Uri u, ContentValues v) { return null; }
        @Override public int delete(Uri u, String s, String[] a) { return 0; }
        @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
    }

    Context c;

    static Uri at(String n) { return Uri.parse("content://" + AUTH + "/" + n); }

    void put(String n, String type, int w, int h) throws Exception {
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas g = new Canvas(b);
        g.drawColor(Color.rgb(20, 90, 200));
        Paint p = new Paint();
        p.setColor(Color.rgb(240, 200, 20));
        g.drawRect(0, 0, w / 2f, h / 2f, p);
        File f = new File(c.getCacheDir(), "g-" + n);
        try (FileOutputStream o = new FileOutputStream(f)) { b.compress(Bitmap.CompressFormat.PNG, 100, o); }
        TYPE.put(n, type);
        FILE.put(n, f);
    }

    @Before
    public void gallery() throws Exception {
        c = RuntimeEnvironment.getApplication();
        // every test has a folder of its own here, and the FileProvider remembers the first one
        java.lang.reflect.Field fc = androidx.core.content.FileProvider.class.getDeclaredField("sCache");
        fc.setAccessible(true);
        ((Map<?, ?>) fc.get(null)).clear();
        TYPE.clear();
        FILE.clear();
        ProviderInfo i = new ProviderInfo();
        i.authority = AUTH;
        i.exported = true;
        i.grantUriPermissions = true;
        Robolectric.buildContentProvider(Gallery.class).create(i);
    }

    @Test
    public void whichPhotosNeedIt() {
        assertTrue(PickedPhoto.odd("image/heic"));
        assertTrue(PickedPhoto.odd("IMAGE/HEIF"));
        assertTrue(PickedPhoto.odd("image/heic-sequence"));
        for (String t : new String[]{"image/jpeg", "image/png", "image/webp", "image/avif", "image/gif", "image/*", "", null}) assertFalse(String.valueOf(t), PickedPhoto.odd(t));
        byte[] h = {0, 0, 0, 24, 'f', 't', 'y', 'p', 'h', 'e', 'i', 'c'}, j = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0, 0, 0, 0, 0, 0, 0, 0, 0}, v = {0, 0, 0, 24, 'f', 't', 'y', 'p', 'm', 'p', '4', '2'};
        assertTrue(PickedPhoto.oddBytes(h, 12));
        assertFalse("cut short", PickedPhoto.oddBytes(h, 8));
        assertFalse("a JPEG", PickedPhoto.oddBytes(j, 12));
        assertFalse("a video", PickedPhoto.oddBytes(v, 12));
        assertFalse(PickedPhoto.oddBytes(null, 0));
    }

    @Test
    public void aHeicPhotoBecomesAJpegAndTheRestStay() throws Exception {
        put("a", "image/jpeg", 300, 200);
        put("b", "image/heic", 1200, 800);
        put("c", null, 90, 90);
        Uri[] was = {at("a"), at("b"), at("c"), at("gone")}, r = PickedPhoto.plain(c, was);
        assertEquals(4, r.length);
        assertEquals(at("a"), r[0]);
        assertEquals("no name, and not HEIC inside", at("c"), r[2]);
        assertEquals("one that is gone stays as it was", at("gone"), r[3]);
        assertNotEquals(at("b"), r[1]);
        assertEquals("app.gymday.files", r[1].getAuthority());
        assertEquals("the list handed in is not changed", at("b"), was[1]);
        try (InputStream in = c.getContentResolver().openInputStream(r[1])) {
            byte[] h = new byte[3];
            assertEquals(3, in.read(h));
            assertArrayEquals("a JPEG", new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF}, h);
        }
        try (InputStream in = c.getContentResolver().openInputStream(r[1])) {
            Bitmap b = BitmapFactory.decodeStream(in);
            assertEquals(1200, b.getWidth());
            assertEquals(800, b.getHeight());
            assertTrue("the picture itself", Color.red(b.getPixel(100, 100)) > 200 && Color.blue(b.getPixel(1100, 700)) > 150);
        }
    }

    @Test
    public void aHugeOneIsMadeSmaller() throws Exception {
        put("big", "image/heif", 6000, 100);
        Uri r = PickedPhoto.plain(c, new Uri[]{at("big")})[0];
        try (InputStream in = c.getContentResolver().openInputStream(r)) {
            Bitmap b = BitmapFactory.decodeStream(in);
            assertTrue("" + b.getWidth(), b.getWidth() >= 2400 && b.getWidth() < 4800);
        }
    }

    @Test
    public void onlyTheNamedOnesAreTouchedWhenOneCannotBeOpened() throws Exception {
        put("x", "image/heic", 50, 50);
        File f = FILE.get("x");
        try (FileOutputStream o = new FileOutputStream(f)) { o.write(new byte[]{1, 2, 3, 4, 5}); }
        assertEquals("the page then says it couldn't be opened", at("x"), PickedPhoto.plain(c, new Uri[]{at("x")})[0]);
    }

    /** The way back from the gallery: three photos picked together arrive in their order, once. */
    @Test
    public void threePickedTogetherArriveInOrder() throws Exception {
        put("a", "image/jpeg", 30, 20);
        put("b", "image/heic", 60, 40);
        put("d", "image/png", 30, 20);
        MainActivity a = Robolectric.buildActivity(MainActivity.class).create().start().resume().get();
        final Uri[][] got = {null};
        final int[] times = {0};
        java.lang.reflect.Field cb = MainActivity.class.getDeclaredField("fileCallback");
        cb.setAccessible(true);
        cb.set(a, (ValueCallback<Uri[]>) v -> { got[0] = v; times[0]++; });
        java.lang.reflect.Field rq = MainActivity.class.getDeclaredField("REQ_FILE_CHOOSER");
        rq.setAccessible(true);
        ClipData clip = ClipData.newRawUri("p", at("a"));
        clip.addItem(new ClipData.Item(at("b")));
        clip.addItem(new ClipData.Item(at("d")));
        Intent i = new Intent();
        i.setClipData(clip);
        a.onActivityResult((Integer) rq.get(null), Activity.RESULT_OK, i);
        for (int k = 0; k < 100 && times[0] == 0; k++) {
            Thread.sleep(50);
            org.robolectric.shadows.ShadowLooper.idleMainLooper();
        }
        assertEquals(1, times[0]);
        assertEquals(3, got[0].length);
        assertEquals(at("a"), got[0][0]);
        assertEquals("app.gymday.files", got[0][1].getAuthority());
        assertEquals(at("d"), got[0][2]);
        // nothing picked: the page hears that too, so the next tap works
        cb.set(a, (ValueCallback<Uri[]>) v -> { got[0] = v; times[0]++; });
        a.onActivityResult((Integer) rq.get(null), Activity.RESULT_CANCELED, null);
        org.robolectric.shadows.ShadowLooper.idleMainLooper();
        assertEquals(2, times[0]);
        assertEquals(null, got[0]);
    }
}
