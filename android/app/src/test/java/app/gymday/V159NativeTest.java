package app.gymday;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.Application;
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
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.BooleanSupplier;

/** 1.59 on the phone's side: GymDay's own listener (Ears.java) with a stand-in speech model and a stand-in download server. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {36})
public class V159NativeTest {
    private final List<String> speech = new CopyOnWriteArrayList<>();
    private final List<String> news = new CopyOnWriteArrayList<>();
    private String[] files0;
    private long[] sizes0;
    private String[] sha0;
    private String base0;
    private Tiny server;
    private Application app;

    @Before
    public void setUp() {
        app = RuntimeEnvironment.getApplication();
        // 1.63: the bigger model is the default on a new phone; these checks are about the standard model, chosen here
        app.getSharedPreferences("gymday", android.content.Context.MODE_PRIVATE).edit().putBoolean("earsBig", false).commit();
        files0 = Ears.FILES;
        sizes0 = Ears.SIZES;
        sha0 = Ears.SHA256;
        base0 = Ears.base;
    }

    @After
    public void tearDown() {
        Ears.FILES = files0;
        Ears.SIZES = sizes0;
        Ears.SHA256 = sha0;
        Ears.base = base0;
        if (server != null) server.close();
        ShadowAudioRecord.clearSource();
    }

    private Ears ears() {
        return new Ears(app, (k, a) -> speech.add(k + " " + a), (k, a) -> news.add(k + " " + a));
    }

    private static void waitFor(BooleanSupplier ok, long ms) throws InterruptedException {
        long end = System.currentTimeMillis() + ms;
        while (!ok.getAsBoolean() && System.currentTimeMillis() < end) {
            shadowOf(Looper.getMainLooper()).idle();
            Thread.sleep(20);
        }
        shadowOf(Looper.getMainLooper()).idle();
    }

    private static String sha(byte[] b) throws Exception {
        java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
        StringBuilder sb = new StringBuilder();
        for (byte x : md.digest(b)) sb.append(String.format("%02x", x));
        return sb.toString();
    }

    private static byte[] bytes(int n, int seed) {
        byte[] b = new byte[n];
        for (int i = 0; i < n; i++) b[i] = (byte) ((i * 31 + seed) & 0xff);
        return b;
    }

    @Test
    public void theRealModelIsPinned() {
        assertEquals(8, Ears.FILES.length);
        assertEquals(8, Ears.SIZES.length);
        assertEquals(8, Ears.SHA256.length);
        assertEquals(142300974L, Ears.total());
        for (String h : Ears.SHA256) assertTrue(h, h.matches("[0-9a-f]{64}"));
        assertTrue(Ears.base.startsWith("https://download.moonshine.ai/model/small-streaming-en/"));
        assertEquals("142 MB", Ears.mb(Ears.total()));
    }

    @Test
    public void levelIsOnAndroidsScale() {
        assertEquals(-2.0, Ears.level(0), 0.001);
        assertEquals(1.0, Ears.level(Math.pow(10, -40 / 20.0)), 0.001);
        assertEquals(10.0, Ears.level(Math.pow(10, -10 / 20.0)), 0.001);
        assertEquals(12.0, Ears.level(1.0), 0.001);
    }

    @Test
    public void trackerSendsEachStretchOnceAndTheRestAsPartial() throws Exception {
        Ears.Tracker t = new Ears.Tracker(true);
        List<String[]> ev = new ArrayList<>();
        assertFalse(t.step(Collections.singletonList(new Ears.Line(1, "Two idli", false)), false, ev));
        assertEquals("partial", ev.get(0)[0]);
        assertEquals("[\"Two idli\"]", ev.get(0)[1]);
        ev.clear();
        List<Ears.Line> two = Arrays.asList(new Ears.Line(1, "Two idli and sambar.", true), new Ears.Line(2, "One cup", false));
        t.step(two, false, ev);
        assertEquals(2, ev.size());
        assertEquals("segment", ev.get(0)[0]);
        assertEquals("Two idli and sambar.", new JSONObject(ev.get(0)[1]).getJSONArray("list").getString(0));
        assertEquals("partial", ev.get(1)[0]);
        assertEquals("[\"One cup\"]", ev.get(1)[1]);
        ev.clear();
        t.step(two, false, ev);
        assertTrue("nothing new, nothing sent", ev.isEmpty());
        t.step(Arrays.asList(new Ears.Line(1, "Two idli and sambar.", true), new Ears.Line(2, "One cup chai.", false)), true, ev);
        assertEquals(1, ev.size());
        assertEquals("segment", ev.get(0)[0]);
        assertEquals("One cup chai.", new JSONObject(ev.get(0)[1]).getJSONArray("list").getString(0));
        assertTrue(t.heard());
    }

    @Test
    public void trackerOneStretchEndsWithFinal() throws Exception {
        Ears.Tracker t = new Ears.Tracker(false);
        List<String[]> ev = new ArrayList<>();
        assertFalse(t.step(Collections.singletonList(new Ears.Line(7, "60 kilo", false)), false, ev));
        assertEquals("partial", ev.get(0)[0]);
        ev.clear();
        assertTrue(t.step(Collections.singletonList(new Ears.Line(7, "60 kilo 8 reps.", true)), false, ev));
        for (String[] e : ev) assertFalse("no segments in one-stretch mode", "segment".equals(e[0]));
        assertEquals("60 kilo 8 reps.", new JSONObject(t.finalJson()).getJSONArray("list").getString(0));
    }

    @Test
    public void infoBeforeAnyDownload() throws Exception {
        JSONObject o = new JSONObject(ears().info());
        assertFalse(o.getBoolean("have"));
        assertFalse(o.getBoolean("dl"));
        assertFalse(o.getBoolean("live"));
        assertEquals(142300974L, o.getLong("total"));
        assertTrue(o.has("can") && o.has("metered") && o.has("err") && o.has("got"));
    }

    /** A stand-in server: two small files, the first resumed from half way (Range), each checked; then a bad file is refused. */
    @Test
    public void downloadResumesChecksAndRefusesABadFile() throws Exception {
        final byte[] a = bytes(300000, 1), b = bytes(1234, 7);
        final byte[][] serveB = {b};
        final List<String> ranges = new CopyOnWriteArrayList<>();
        server = new Tiny((name, range) -> {
            byte[] body = name.equals("a.ort") ? a : name.equals("b.bin") ? serveB[0] : null;
            if (range != null) ranges.add(name + " " + range);
            return body;
        });
        Ears.base = "http://127.0.0.1:" + server.port() + "/m/";
        Ears.FILES = new String[]{"a.ort", "b.bin"};
        Ears.SIZES = new long[]{a.length, b.length};
        Ears.SHA256 = new String[]{sha(a), sha(b)};
        Ears e = ears();
        File d = e.dir();
        assertTrue(d.isDirectory() || d.mkdirs());
        try (OutputStream o = new FileOutputStream(new File(d, "a.ort.part"))) {
            o.write(a, 0, 150000);          // half of it from before
        }
        e.download();
        waitFor(() -> news.stream().anyMatch(s -> s.startsWith("done") || s.startsWith("error")), 15000);
        assertTrue(news.toString(), news.contains("done null"));
        assertTrue(e.have());
        assertTrue(ranges.toString(), ranges.contains("a.ort bytes=150000-"));
        assertEquals(sha(a), Ears.sha256(new File(d, "a.ort")));
        JSONObject o = new JSONObject(e.info());
        assertTrue(o.getBoolean("have"));

        // a file that doesn't match its SHA-256 is thrown away and the model isn't ready
        news.clear();
        e.remove();
        waitFor(() -> news.contains("removed null"), 5000);
        assertFalse(e.have());
        serveB[0] = bytes(1234, 99);
        e.download();
        waitFor(() -> news.stream().anyMatch(s -> s.startsWith("done") || s.startsWith("error")), 15000);
        assertTrue(news.toString(), news.stream().anyMatch(s -> s.startsWith("error") && s.contains("\"check\"")));
        assertFalse(e.have());
        assertFalse(new File(d, "b.bin").exists());
    }

    /** Listening with a stand-in model: the sound goes to the model in passes, the page gets ready, the level, the words as they
     *  come, each finished stretch once, and "end" after Stop; the words to lean towards reach the model. */
    @Test
    public void listensUntilStopWithAStandInModel() throws Exception {
        Ears.FILES = new String[]{"m.ort"};
        Ears.SIZES = new long[]{3};
        Ears.SHA256 = new String[]{sha("abc".getBytes(StandardCharsets.UTF_8))};
        final Ears e = ears();
        File d = e.dir();
        assertTrue(d.isDirectory() || d.mkdirs());
        try (OutputStream o = new FileOutputStream(new File(d, "m.ort"))) {
            o.write("abc".getBytes(StandardCharsets.UTF_8));
        }
        try (OutputStream o = new FileOutputStream(new File(d, Ears.MARK))) {
            o.write("x".getBytes(StandardCharsets.UTF_8));
        }
        assertTrue(e.have());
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
        final List<String> calls = new CopyOnWriteArrayList<>();
        final double[] secs = {0};
        e.testEngine(new Ears.Engine() {
            @Override
            public void load(String dir) {
                calls.add("load");
            }

            @Override
            public void context(String text, int max) {
                calls.add("context " + max + " " + text);
            }

            @Override
            public void begin() {
                calls.add("begin");
            }

            @Override
            public void add(float[] pcm) {
                secs[0] += pcm.length / 16000.0;
            }

            @Override
            public List<Ears.Line> pass(boolean last) {
                calls.add(last ? "last" : "pass");
                if (last) return Arrays.asList(new Ears.Line(1, "Two idli and sambar.", true), new Ears.Line(2, "One cup chai.", true));
                if (secs[0] < 1.0) return Collections.singletonList(new Ears.Line(1, "Two idli", false));
                return Arrays.asList(new Ears.Line(1, "Two idli and sambar.", true), new Ears.Line(2, "One cup", false));
            }

            @Override
            public void close() {
                calls.add("close");
            }
        });
        e.start("idli, dosa, sambar", 200, true);
        waitFor(() -> speech.stream().anyMatch(s -> s.startsWith("segment")) && speech.stream().anyMatch(s -> s.equals("partial [\"One cup\"]")), 15000);
        assertTrue(e.live());
        e.finish();
        waitFor(() -> speech.contains("end null"), 15000);
        assertEquals("ready null", speech.get(0));
        assertTrue(speech.toString(), speech.stream().anyMatch(s -> s.startsWith("rms ")));
        assertTrue(speech.toString(), speech.contains("partial [\"Two idli\"]"));
        long segs = speech.stream().filter(s -> s.startsWith("segment")).count();
        assertEquals(speech.toString(), 2, segs);          // each stretch once, the second at Stop
        assertEquals("end null", speech.get(speech.size() - 1));
        assertEquals(calls.toString(), "load", calls.get(0));
        assertEquals("context 200 idli, dosa, sambar", calls.get(1));
        assertEquals("begin", calls.get(2));
        assertEquals("last", calls.get(calls.size() - 1));
        assertTrue("passes while listening", calls.stream().filter("pass"::equals).count() >= 2);
        waitFor(() -> !e.live(), 3000);
        assertFalse(e.live());

        // one stretch (a set said aloud): stops by itself when the stretch is finished, and ends with "final"
        speech.clear();
        calls.clear();
        secs[0] = 0;
        e.start("", 0, false);
        waitFor(() -> speech.stream().anyMatch(s -> s.startsWith("final")), 15000);
        assertTrue(speech.toString(), speech.stream().anyMatch(s -> s.startsWith("final") && s.contains("Two idli and sambar.")));
        assertFalse(speech.toString(), speech.stream().anyMatch(s -> s.startsWith("segment")));
        assertEquals("context 0 ", calls.get(0));          // the model stays loaded: no second load
    }

    @Test
    public void cancelTellsThePageOnlyWhenAsked() throws Exception {
        Ears.FILES = new String[]{"m.ort"};
        Ears.SIZES = new long[]{3};
        Ears.SHA256 = new String[]{sha("abc".getBytes(StandardCharsets.UTF_8))};
        final Ears e = ears();
        File d = e.dir();
        assertTrue(d.isDirectory() || d.mkdirs());
        try (OutputStream o = new FileOutputStream(new File(d, "m.ort"))) {
            o.write("abc".getBytes(StandardCharsets.UTF_8));
        }
        try (OutputStream o = new FileOutputStream(new File(d, Ears.MARK))) {
            o.write("x".getBytes(StandardCharsets.UTF_8));
        }
        ShadowAudioRecord.setSource(new ShadowAudioRecord.AudioRecordSource() {
            @Override
            public int readInShortArray(short[] buf, int off, int n, boolean blocking) {
                try {
                    Thread.sleep(10);
                } catch (InterruptedException ignored) {
                }
                return n;
            }
        });
        e.testEngine(new Ears.Engine() {
            public void load(String dir) { }
            public void context(String text, int max) { }
            public void begin() { }
            public void add(float[] pcm) { }
            public List<Ears.Line> pass(boolean last) { return Collections.emptyList(); }
            public void close() { }
        });
        e.start("", 0, true);
        waitFor(() -> speech.contains("ready null"), 5000);
        e.stop(false);
        waitFor(() -> speech.contains("cancel null"), 5000);
        assertTrue(speech.contains("cancel null"));
        assertFalse(speech.toString(), speech.contains("end null"));
        // with no model on the phone, the page hears error 21 and nothing is recorded
        speech.clear();
        new File(d, Ears.MARK).delete();
        e.start("", 0, true);
        waitFor(() -> !speech.isEmpty(), 3000);
        assertEquals("error 21", speech.get(0));
    }

    /** A model that won't load: the page hears error 20, and the microphone is let go of (nothing keeps listening). */
    @Test
    public void aModelThatWontLoadLetsGoOfTheMicrophone() throws Exception {
        Ears.FILES = new String[]{"m.ort"};
        Ears.SIZES = new long[]{3};
        Ears.SHA256 = new String[]{sha("abc".getBytes(StandardCharsets.UTF_8))};
        final Ears e = ears();
        File d = e.dir();
        assertTrue(d.isDirectory() || d.mkdirs());
        try (OutputStream o = new FileOutputStream(new File(d, "m.ort"))) {
            o.write("abc".getBytes(StandardCharsets.UTF_8));
        }
        try (OutputStream o = new FileOutputStream(new File(d, Ears.MARK))) {
            o.write("x".getBytes(StandardCharsets.UTF_8));
        }
        final int[] reads = {0};
        ShadowAudioRecord.setSource(new ShadowAudioRecord.AudioRecordSource() {
            @Override
            public int readInShortArray(short[] buf, int off, int n, boolean blocking) {
                reads[0]++;
                try {
                    Thread.sleep(10);
                } catch (InterruptedException ignored) {
                }
                return n;
            }
        });
        e.testEngine(new Ears.Engine() {
            public void load(String dir) throws Exception { throw new Exception("no"); }
            public void context(String text, int max) { }
            public void begin() { }
            public void add(float[] pcm) { }
            public List<Ears.Line> pass(boolean last) { return Collections.emptyList(); }
            public void close() { }
        });
        e.start("", 0, true);
        waitFor(() -> speech.contains("error 20"), 5000);
        assertTrue(speech.toString(), speech.contains("error 20"));
        waitFor(() -> !e.live(), 3000);
        assertFalse(e.live());
        Thread.sleep(300);
        int a = reads[0];
        Thread.sleep(400);
        assertEquals("the microphone stopped being read", a, reads[0]);
    }

    interface Files { byte[] get(String name, String range); }

    /** A stand-in download server on this computer: GET /m/<name>, with "Range: bytes=N-" answered by 206. */
    static final class Tiny {
        private final ServerSocket ss;
        private final Thread t;

        Tiny(Files files) throws java.io.IOException {
            ss = new ServerSocket(0, 50, InetAddress.getByName("127.0.0.1"));
            t = new Thread(() -> {
                while (!ss.isClosed()) {
                    try (Socket c = ss.accept()) {
                        BufferedReader in = new BufferedReader(new InputStreamReader(c.getInputStream(), StandardCharsets.ISO_8859_1));
                        String first = in.readLine();
                        if (first == null) continue;
                        String range = null, line;
                        while ((line = in.readLine()) != null && !line.isEmpty()) if (line.toLowerCase().startsWith("range:")) range = line.substring(6).trim();
                        String path = first.split(" ")[1];
                        byte[] body = path.startsWith("/m/") ? files.get(path.substring(3), range) : null;
                        OutputStream o = c.getOutputStream();
                        if (body == null) {
                            o.write("HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".getBytes(StandardCharsets.ISO_8859_1));
                        } else {
                            int from = range == null ? 0 : Integer.parseInt(range.replaceAll("bytes=(\\d+)-.*", "$1"));
                            String head = (range == null ? "HTTP/1.1 200 OK" : "HTTP/1.1 206 Partial Content\r\nContent-Range: bytes " + from + "-" + (body.length - 1) + "/" + body.length)
                                    + "\r\nContent-Length: " + (body.length - from) + "\r\nConnection: close\r\n\r\n";
                            o.write(head.getBytes(StandardCharsets.ISO_8859_1));
                            o.write(body, from, body.length - from);
                        }
                        o.flush();
                    } catch (Exception ignored) {
                    }
                }
            }, "tiny-http");
            t.setDaemon(true);
            t.start();
        }

        int port() {
            return ss.getLocalPort();
        }

        void close() {
            try {
                ss.close();
            } catch (Exception ignored) {
            }
        }
    }
}
