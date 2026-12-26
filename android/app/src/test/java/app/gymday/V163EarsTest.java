package app.gymday;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.Application;
import android.content.Context;
import android.os.Looper;

import org.json.JSONObject;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowAudioRecord;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.BooleanSupplier;

/** 1.63 on the phone's side: the bigger voice model the person can choose (Ears.use), with stand-in models and a stand-in
 *  download server: the choice is kept, the chosen model is downloaded while the other keeps listening, then the other one goes;
 *  listening loads the chosen one with the bigger model's kind; a bigger model that can't start falls back to the standard one. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {36})
public class V163EarsTest {
    private final List<String> speech = new CopyOnWriteArrayList<>();
    private final List<String> news = new CopyOnWriteArrayList<>();
    private String[] files0, filesM0;
    private long[] sizes0, sizesM0;
    private String[] sha0, shaM0;
    private String base0, baseM0;
    private V159NativeTest.Tiny server;
    private Application app;
    private final byte[] a = bytes(70000, 1), b = bytes(900, 2), c = bytes(120000, 3), d = bytes(1500, 4);
    private volatile int slowM;          // ms the stand-in server waits before each bigger-model file

    @Before
    public void setUp() throws Exception {
        app = RuntimeEnvironment.getApplication();
        files0 = Ears.FILES; sizes0 = Ears.SIZES; sha0 = Ears.SHA256; base0 = Ears.base;
        filesM0 = Ears.FILES_M; sizesM0 = Ears.SIZES_M; shaM0 = Ears.SHA256_M; baseM0 = Ears.baseM;
    }

    @After
    public void tearDown() {
        Ears.FILES = files0; Ears.SIZES = sizes0; Ears.SHA256 = sha0; Ears.base = base0;
        Ears.FILES_M = filesM0; Ears.SIZES_M = sizesM0; Ears.SHA256_M = shaM0; Ears.baseM = baseM0;
        if (server != null) server.close();
        ShadowAudioRecord.clearSource();
    }

    private Ears ears() {
        return new Ears(app, (k, x) -> speech.add(k + " " + x), (k, x) -> news.add(k + " " + x));
    }

    private static void waitFor(BooleanSupplier ok, long ms) throws InterruptedException {
        long end = System.currentTimeMillis() + ms;
        while (!ok.getAsBoolean() && System.currentTimeMillis() < end) {
            shadowOf(Looper.getMainLooper()).idle();
            Thread.sleep(20);
        }
        shadowOf(Looper.getMainLooper()).idle();
    }

    private static String sha(byte[] x) throws Exception {
        java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
        StringBuilder sb = new StringBuilder();
        for (byte y : md.digest(x)) sb.append(String.format("%02x", y));
        return sb.toString();
    }

    private static byte[] bytes(int n, int seed) {
        byte[] x = new byte[n];
        for (int i = 0; i < n; i++) x[i] = (byte) ((i * 31 + seed) & 0xff);
        return x;
    }

    /** Two small stand-in models on a stand-in server: the standard one (a.ort, b.bin) and the bigger one (c.ort, d.bin). */
    private void standIns() throws Exception {
        server = new V159NativeTest.Tiny((name, range) -> {
            if (name.equals("c.ort") || name.equals("d.bin")) {
                try {
                    Thread.sleep(slowM);
                } catch (InterruptedException ignored) {
                }
            }
            return name.equals("a.ort") ? a : name.equals("b.bin") ? b : name.equals("c.ort") ? c : name.equals("d.bin") ? d : null;
        });
        String url = "http://127.0.0.1:" + server.port() + "/m/";
        Ears.base = url;
        Ears.FILES = new String[]{"a.ort", "b.bin"};
        Ears.SIZES = new long[]{a.length, b.length};
        Ears.SHA256 = new String[]{sha(a), sha(b)};
        Ears.baseM = url;
        Ears.FILES_M = new String[]{"c.ort", "d.bin"};
        Ears.SIZES_M = new long[]{c.length, d.length};
        Ears.SHA256_M = new String[]{sha(c), sha(d)};
    }

    private void chooseStandard() {
        app.getSharedPreferences("gymday", Context.MODE_PRIVATE).edit().putBoolean("earsBig", false).commit();
    }

    private boolean newsHas(String start) {
        return news.stream().anyMatch(s -> s.startsWith(start));
    }

    @Test
    public void theBiggerModelIsMoonshinesMediumStreaming() {
        assertEquals(8, Ears.FILES_M.length);
        assertEquals(8, Ears.SIZES_M.length);
        assertEquals(8, Ears.SHA256_M.length);
        for (String h : Ears.SHA256_M) assertTrue(h, h.matches("[0-9a-f]{64}"));
        assertTrue(Ears.baseM.startsWith("https://download.moonshine.ai/model/medium-streaming-en/"));
        assertEquals(269306511L, Ears.totalBig());
        assertEquals("269 MB", Ears.mb(Ears.totalBig()));
        assertEquals("142 MB", Ears.mb(Ears.total()));          // the standard one is as it was
        assertEquals("the same file names as the standard model", String.join(",", Ears.FILES), String.join(",", Ears.FILES_M));
        assertEquals("medium-streaming-en", Ears.MODEL_M);
    }

    /** "More accurate" is the default for everyone: a new phone gets the bigger model; a phone that already has
     *  the standard one keeps it until the person chooses; a phone with under 3.5 GB of memory gets the standard one; a choice
     *  once made is kept. */
    @Test
    public void theBiggerModelIsTheDefaultOnANewPhone() throws Exception {
        standIns();
        JSONObject i0 = new JSONObject(ears().info());
        assertTrue("a new phone: the bigger model", i0.getBoolean("big"));
        assertEquals(c.length + d.length, i0.getLong("total"));
        assertEquals(c.length + d.length, i0.getLong("totalM"));
        assertEquals(a.length + b.length, i0.getLong("totalS"));

        // the standard model already on the phone (from 1.59 to 1.62): it stays chosen
        Ears s1 = ears();
        s1.use(false);
        waitFor(() -> newsHas("done") || newsHas("error"), 15000);
        assertTrue(news.toString(), news.contains("done null"));
        app.getSharedPreferences("gymday", Context.MODE_PRIVATE).edit().remove("earsBig").commit();          // as if never chosen
        assertFalse("the standard one is there: it stays the choice", ears().big());

        // little memory: the standard model
        news.clear();
        s1.remove();
        waitFor(() -> news.contains("removed null"), 5000);
        app.getSharedPreferences("gymday", Context.MODE_PRIVATE).edit().remove("earsBig").commit();
        android.app.ActivityManager.MemoryInfo mi = new android.app.ActivityManager.MemoryInfo();
        mi.totalMem = 3_000_000_000L;
        shadowOf((android.app.ActivityManager) app.getSystemService(Context.ACTIVITY_SERVICE)).setMemoryInfo(mi);
        assertFalse("3 GB of memory: the standard model", ears().big());
        mi.totalMem = 8_000_000_000L;
        shadowOf((android.app.ActivityManager) app.getSystemService(Context.ACTIVITY_SERVICE)).setMemoryInfo(mi);
        assertTrue("8 GB: the bigger one", ears().big());

        // a choice once made is kept, whatever the phone
        app.getSharedPreferences("gymday", Context.MODE_PRIVATE).edit().putBoolean("earsBig", false).commit();
        assertFalse(ears().big());
    }

    @Test
    public void choosingTheBiggerModelDownloadsItKeepsListeningWithTheOtherThenRemovesIt() throws Exception {
        standIns();
        chooseStandard();
        Ears e = ears();
        JSONObject i0 = new JSONObject(e.info());
        assertFalse("the standard model, as chosen", i0.getBoolean("big"));
        assertEquals(a.length + b.length, i0.getLong("total"));
        assertEquals(c.length + d.length, i0.getLong("totalM"));

        // the standard model first, as before
        e.download();
        waitFor(() -> newsHas("done") || newsHas("error"), 15000);
        assertTrue(news.toString(), news.contains("done null"));
        assertTrue(e.haveOf(false));
        assertEquals("small", new JSONObject(e.info()).getString("using"));

        // choose the bigger one: it downloads while the standard one still listens
        news.clear();
        slowM = 400;
        e.use(true);
        waitFor(() -> { try { return new JSONObject(e.info()).getBoolean("dl"); } catch (Exception x) { return false; } }, 3000);
        JSONObject mid = new JSONObject(e.info());
        assertTrue(mid.toString(), mid.getBoolean("dl") && mid.getBoolean("dlBig") && mid.getBoolean("big"));
        assertTrue("still something to listen with", mid.getBoolean("have"));
        assertEquals("the standard one listens meanwhile", "small", mid.getString("using"));
        assertEquals(c.length + d.length, mid.getLong("total"));
        assertTrue(app.getSharedPreferences("gymday", Context.MODE_PRIVATE).getBoolean("earsBig", false));
        waitFor(() -> newsHas("done") || newsHas("error"), 15000);
        assertTrue(news.toString(), news.contains("done null"));
        waitFor(() -> !e.haveOf(false), 3000);
        assertTrue(e.haveOf(true));
        assertFalse("one model on the phone: the standard one is removed", e.haveOf(false));
        assertFalse(e.dirOf(false).exists());
        JSONObject after = new JSONObject(e.info());
        assertEquals("medium", after.getString("using"));
        assertTrue(after.getBoolean("haveM"));
        assertFalse(after.getBoolean("haveS"));

        // the choice is kept: GymDay opened again remembers it
        assertTrue(ears().big());

        // back to the standard one: downloaded again, then the bigger one goes
        news.clear();
        slowM = 0;
        e.use(false);
        waitFor(() -> newsHas("done") || newsHas("error"), 15000);
        assertTrue(news.toString(), news.contains("done null"));
        waitFor(() -> !e.haveOf(true), 3000);
        assertTrue(e.haveOf(false));
        assertFalse(e.haveOf(true));
        assertEquals("small", new JSONObject(e.info()).getString("using"));
        assertFalse(app.getSharedPreferences("gymday", Context.MODE_PRIVATE).getBoolean("earsBig", true));

        // choosing the one already there needs no download
        news.clear();
        e.use(false);
        waitFor(() -> newsHas("done"), 3000);
        assertTrue(news.toString(), news.contains("done null"));

        // Remove takes away whatever is there
        news.clear();
        e.remove();
        waitFor(() -> news.contains("removed null"), 5000);
        assertFalse(e.have());
        assertFalse(e.dirOf(true).exists());
    }

    @Test
    public void choosingTheStandardModelWhileTheBiggerOneDownloadsStopsThatDownload() throws Exception {
        standIns();
        chooseStandard();
        Ears e = ears();
        e.download();
        waitFor(() -> newsHas("done"), 15000);
        news.clear();
        slowM = 1500;
        e.use(true);
        waitFor(() -> { try { return new JSONObject(e.info()).getBoolean("dl"); } catch (Exception x) { return false; } }, 3000);
        e.use(false);          // changed my mind
        waitFor(() -> newsHas("done") || newsHas("error"), 15000);
        assertFalse(e.big());
        assertTrue("the standard model is still there", e.haveOf(false));
        waitFor(() -> { try { return !new JSONObject(e.info()).getBoolean("dl"); } catch (Exception x) { return false; } }, 8000);
        assertFalse("the bigger one never finished", e.haveOf(true));
        assertEquals("small", new JSONObject(e.info()).getString("using"));
    }

    /** Listening: the chosen model is loaded with the bigger model's kind; one that can't start says so (error 22) and the
     *  standard one is used once it is there again. */
    @Test
    public void listeningLoadsTheChosenModelAndABiggerOneThatCantStartFallsBack() throws Exception {
        standIns();
        Ears e = ears();
        e.use(true);
        waitFor(() -> newsHas("done") || newsHas("error"), 15000);
        assertTrue(news.toString(), news.contains("done null"));
        assertTrue(e.haveOf(true));
        ShadowAudioRecord.setSource(new ShadowAudioRecord.AudioRecordSource() {
            int t = 0;

            @Override
            public int readInShortArray(short[] buf, int off, int n, boolean blocking) {
                try {
                    Thread.sleep(10);
                } catch (InterruptedException ignored) {
                }
                for (int i = 0; i < n; i++, t++) buf[off + i] = (short) (6000 * Math.sin(t * 2 * Math.PI * 220 / 16000.0));
                return n;
            }
        });
        final List<String> loads = new CopyOnWriteArrayList<>();
        final boolean[] failBig = {false};
        e.testEngine(new Ears.Engine() {
            @Override
            public void load(String dir) {
                loads.add("plain " + new File(dir).getName());
            }

            @Override
            public void load(String dir, boolean big) {
                if (big && failBig[0]) throw new IllegalStateException("Moonshine couldn't load the model (-3)");
                loads.add((big ? "big " : "small ") + new File(dir).getName());
            }

            @Override
            public void context(String text, int max) {
            }

            @Override
            public void begin() {
            }

            @Override
            public void add(float[] pcm) {
            }

            @Override
            public List<Ears.Line> pass(boolean last) {
                return Collections.singletonList(new Ears.Line(1, "Two idli.", true));
            }

            @Override
            public void close() {
                loads.add("close");
            }
        });
        e.start("", 0, false);
        waitFor(() -> speech.stream().anyMatch(s -> s.startsWith("final") || s.startsWith("error")), 15000);
        assertTrue(speech.toString(), speech.stream().anyMatch(s -> s.startsWith("final")));
        assertEquals(loads.toString(), "big medium-streaming-en", loads.get(0));
        waitFor(() -> !e.live(), 3000);

        // a bigger model that can't start on this phone: error 22, and it is marked so the standard one is used
        Ears e2 = ears();
        assertTrue(e2.big());
        speech.clear();
        loads.clear();
        failBig[0] = true;
        e2.testEngine(new Ears.Engine() {
            @Override
            public void load(String dir) {
            }

            @Override
            public void load(String dir, boolean big) {
                if (big && failBig[0]) throw new IllegalStateException("Moonshine couldn't load the model (-3)");
                loads.add((big ? "big " : "small ") + new File(dir).getName());
            }

            @Override
            public void context(String text, int max) {
            }

            @Override
            public void begin() {
            }

            @Override
            public void add(float[] pcm) {
            }

            @Override
            public List<Ears.Line> pass(boolean last) {
                return Collections.singletonList(new Ears.Line(1, "Two idli.", true));
            }

            @Override
            public void close() {
            }
        });
        news.clear();
        e2.start("", 0, false);
        waitFor(() -> speech.stream().anyMatch(s -> s.startsWith("final") || s.startsWith("error")), 15000);
        assertTrue(speech.toString(), speech.contains("error 22"));
        JSONObject i = new JSONObject(e2.info());
        assertTrue(i.getBoolean("bigBroken"));
        assertTrue("the phone can still use GymDay's listener with the standard model", i.getBoolean("can"));
        // it switches back by itself: the standard model is chosen and downloaded, and the bigger one goes
        waitFor(() -> newsHas("done") || newsHas("error"), 15000);
        assertTrue(news.toString(), news.contains("done null"));
        assertFalse("switched back to the standard model", e2.big());
        assertFalse(app.getSharedPreferences("gymday", Context.MODE_PRIVATE).getBoolean("earsBig", true));
        waitFor(() -> !e2.haveOf(true), 3000);
        assertTrue(e2.haveOf(false));
        assertFalse("the bigger model that couldn't start is removed", e2.haveOf(true));
        waitFor(() -> !e2.live(), 3000);
        // choosing it again says so, without a download
        news.clear();
        e2.use(true);
        waitFor(() -> newsHas("error"), 3000);
        assertTrue(news.toString(), news.stream().anyMatch(s -> s.startsWith("error") && s.contains("\"load\"")));
        assertFalse(e2.haveOf(true));
        e2.use(false);
        // listening now uses the standard model
        speech.clear();
        loads.clear();
        e2.start("", 0, false);
        waitFor(() -> speech.stream().anyMatch(s -> s.startsWith("final") || s.startsWith("error")), 15000);
        assertTrue(speech.toString(), speech.stream().anyMatch(s -> s.startsWith("final")));
        assertEquals(loads.toString(), "small small-streaming-en", loads.get(0));
        assertEquals("small", new JSONObject(e2.info()).getString("using"));
    }
}
