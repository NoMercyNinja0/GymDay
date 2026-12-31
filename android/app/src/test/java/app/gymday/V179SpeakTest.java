package app.gymday;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.Activity;
import android.app.Application;
import android.os.Bundle;
import android.os.Looper;
import android.speech.SpeechRecognizer;

import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.shadow.api.Shadow;
import org.robolectric.shadows.ShadowAudioRecord;
import org.robolectric.shadows.ShadowSpeechRecognizer;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.BooleanSupplier;

/** 1.79 on the phone's side: only Send or Stop ends
 *  the listening, with the phone's speech service (Speech.java) and with GymDay's own listener (Ears.java). */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {36})
public class V179SpeakTest {
    private final List<String> speech = new CopyOnWriteArrayList<>();
    private String[] files0;
    private long[] sizes0;
    private String[] sha0;
    private Application app;

    @Before
    public void setUp() {
        ShadowSpeechRecognizer.reset();
        app = RuntimeEnvironment.getApplication();
        app.getSharedPreferences("gymday", android.content.Context.MODE_PRIVATE).edit().putBoolean("earsBig", false).commit();
        files0 = Ears.FILES;
        sizes0 = Ears.SIZES;
        sha0 = Ears.SHA256;
    }

    @After
    public void tearDown() {
        Ears.FILES = files0;
        Ears.SIZES = sizes0;
        Ears.SHA256 = sha0;
        ShadowAudioRecord.clearSource();
    }

    private static Bundle heard(String s) {
        Bundle b = new Bundle();
        b.putStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION, new ArrayList<>(Collections.singletonList(s)));
        return b;
    }

    private static ShadowSpeechRecognizer rec() {
        SpeechRecognizer r = ShadowSpeechRecognizer.getLatestSpeechRecognizer();
        shadowOf(Looper.getMainLooper()).idle();
        return (ShadowSpeechRecognizer) Shadow.extract(r);
    }

    private static void idle(long ms) {
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(ms));
    }

    private long count(String kind) {
        return speech.stream().filter(s -> s.startsWith(kind)).count();
    }

    private static void waitFor(BooleanSupplier ok, long ms) throws InterruptedException {
        long end = System.currentTimeMillis() + ms;
        while (!ok.getAsBoolean() && System.currentTimeMillis() < end) {
            shadowOf(Looper.getMainLooper()).idle();
            Thread.sleep(10);
        }
        shadowOf(Looper.getMainLooper()).idle();
    }

    /** Twenty minutes with 240 pauses, some of them silence: nothing ends it, every stretch arrives, and Stop does end it. */
    @Test
    public void thePhonesServiceKeepsListeningForTwentyMinutes() {
        Activity a = Robolectric.buildActivity(Activity.class).create().get();
        Speech s = new Speech(a, (k, v) -> speech.add(k + " " + v));
        s.start("en-IN", null, true);
        for (int i = 0; i < 240; i++) {
            idle(4880);
            if (i % 3 == 2) rec().triggerOnError(SpeechRecognizer.ERROR_SPEECH_TIMEOUT);          // nobody spoke
            else rec().triggerOnResults(heard("part " + i));
            idle(120);
        }
        assertEquals("every stretch once", 160, count("segment"));
        assertEquals("nothing ended it", 0, count("end") + count("error") + count("cancel"));
        s.finish();
        rec().triggerOnResults(heard("the last words"));
        assertEquals(161, count("segment"));
        assertEquals("end null", speech.get(speech.size() - 1));
        idle(10000);
        assertEquals("end null", speech.get(speech.size() - 1));
    }

    /** A service that gives up at once, again and again, is let go of after 20 times, with what was heard kept. One good stretch starts the count anew. */
    @Test
    public void aServiceThatFailsAtOnceIsLetGo() {
        Activity a = Robolectric.buildActivity(Activity.class).create().get();
        Speech s = new Speech(a, (k, v) -> speech.add(k + " " + v));
        s.start("en-IN", null, true);
        idle(3000);
        rec().triggerOnResults(heard("two idli"));
        idle(130);
        for (int i = 0; i < Speech.FAST - 1; i++) {
            rec().triggerOnError(SpeechRecognizer.ERROR_NO_MATCH);
            idle(130);
        }
        assertEquals("not yet", 0, count("end"));
        idle(3000);
        rec().triggerOnResults(heard("one chai"));          // it works after all
        idle(130);
        for (int i = 0; i < Speech.FAST - 1; i++) {
            rec().triggerOnError(SpeechRecognizer.ERROR_NO_MATCH);
            idle(130);
        }
        assertEquals("counted anew", 0, count("end"));
        rec().triggerOnError(SpeechRecognizer.ERROR_NO_MATCH);
        idle(130);
        assertEquals("let go", 1, count("end"));
        assertEquals("what was heard stays", 2, count("segment"));
        assertEquals(0, count("error"));
        assertTrue(rec().isDestroyed());
    }

    /** GymDay's own listener: a talk of 12 minutes (played faster than real time) is not cut at 3 minutes; the model begins a new stream now
     *  and then, and every sentence still arrives once and in order. */
    @Test
    public void gymDaysListenerTakesTwelveMinutes() throws Exception {
        final Ears e = ready();
        final int[] mic = {0};
        ShadowAudioRecord.setSource(new ShadowAudioRecord.AudioRecordSource() {
            @Override
            public int readInShortArray(short[] buf, int off, int n, boolean blocking) {
                if (mic[0] >= 12 * 60 * 16000) {          // the talk is over; the person hasn't tapped Send yet
                    try { Thread.sleep(5); } catch (InterruptedException ignored) { }
                    Arrays.fill(buf, off, off + n, (short) 0);
                    return n;
                }
                for (int i = 0; i < n; i++) buf[off + i] = (short) (5000 * Math.sin((mic[0] + i) * 2 * Math.PI * 220 / 16000.0));
                mic[0] += n;
                return n;
            }
        });
        final int[] streams = {0}, most = {0};
        final double[] at = {0}, from = {0};          // seconds heard so far, and where this stream began
        e.testEngine(new Ears.Engine() {
            @Override public void load(String dir) { }
            @Override public void context(String text, int max) { }
            @Override public void begin() { streams[0]++; from[0] = at[0]; }
            @Override public void add(float[] pcm) { if (at[0] < 720) at[0] += pcm.length / 16000.0; }
            @Override public List<Ears.Line> pass(boolean last) {          // a sentence every 5 seconds: 4 of words, 1 of quiet
                List<Ears.Line> l = new ArrayList<>();
                int first = (int) Math.ceil(from[0] / 5 - 1e-6), id = 1;
                for (int k = first; k * 5 < at[0] - 0.01; k++, id++) l.add(new Ears.Line(id, "sentence " + k, at[0] >= k * 5 + 4));
                most[0] = Math.max(most[0], l.size());
                return l;
            }
            @Override public void close() { }
        });
        e.start("", 0, true);
        waitFor(() -> mic[0] >= 12 * 60 * 16000 && count("segment") >= 144, 120000);
        assertTrue("still listening", e.live());
        idle(15 * 60 * 1000);          // and a quarter of an hour without a tap
        assertTrue("no limit ends it", e.live());
        assertEquals(0, count("end") + count("final") + count("error"));
        e.finish();
        waitFor(() -> speech.contains("end null"), 20000);
        List<String> seg = new ArrayList<>();
        for (String x : speech) if (x.startsWith("segment")) seg.add(x);
        assertEquals("every sentence", 144, seg.size());
        assertEquals("each once", 144, new HashSet<>(seg).size());
        for (int k = 0; k < 144; k++) assertTrue(seg.get(k), seg.get(k).contains("sentence " + k + "\""));
        assertTrue("a long talk is cut into streams: " + streams[0], streams[0] >= 3);
        assertTrue("so the model never carries it all: " + most[0], most[0] < 100);
        assertEquals("end null", speech.get(speech.size() - 1));
    }

    /** One stretch (nothing in 1.79 asks for it, an older page could): that still ends after 3 minutes. */
    @Test
    public void oneStretchStillHasItsLimit() throws Exception {
        final Ears e = ready();
        ShadowAudioRecord.setSource(new ShadowAudioRecord.AudioRecordSource() {
            @Override
            public int readInShortArray(short[] buf, int off, int n, boolean blocking) {
                try { Thread.sleep(5); } catch (InterruptedException ignored) { }
                Arrays.fill(buf, off, off + n, (short) 900);
                return n;
            }
        });
        e.testEngine(new Ears.Engine() {
            @Override public void load(String dir) { }
            @Override public void context(String text, int max) { }
            @Override public void begin() { }
            @Override public void add(float[] pcm) { }
            @Override public List<Ears.Line> pass(boolean last) { return Collections.singletonList(new Ears.Line(1, "hm", false)); }
            @Override public void close() { }
        });
        e.start("", 0, false);
        waitFor(() -> count("partial") > 0, 10000);
        assertTrue(e.live());
        idle(Ears.MAX_MS + 1000);
        waitFor(() -> count("final") > 0, 10000);
        assertEquals(1, count("final"));
        assertFalse(speech.contains("end null"));
    }

    private Ears ready() throws Exception {
        Ears.FILES = new String[]{"m.ort"};
        Ears.SIZES = new long[]{3};
        java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
        StringBuilder sb = new StringBuilder();
        for (byte x : md.digest("abc".getBytes(StandardCharsets.UTF_8))) sb.append(String.format("%02x", x));
        Ears.SHA256 = new String[]{sb.toString()};
        Ears e = new Ears(app, (k, a) -> speech.add(k + " " + a), (k, a) -> { });
        File d = e.dir();
        assertTrue(d.isDirectory() || d.mkdirs());
        try (OutputStream o = new FileOutputStream(new File(d, "m.ort"))) { o.write("abc".getBytes(StandardCharsets.UTF_8)); }
        try (OutputStream o = new FileOutputStream(new File(d, Ears.MARK))) { o.write("x".getBytes(StandardCharsets.UTF_8)); }
        assertTrue(e.have());
        assertNotNull(e);
        return e;
    }
}
