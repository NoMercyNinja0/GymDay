package app.gymday;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotSame;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertSame;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.os.Looper;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import org.robolectric.shadow.api.Shadow;
import org.robolectric.shadows.ShadowSpeechRecognizer;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** 1.58 on the phone's side: voice that keeps listening through pauses until the page says stop (Speech.java). */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34, 36})
public class V158NativeTest {
    private final List<String> events = new ArrayList<>();
    private Speech speech;

    @Before
    public void setUp() {
        ShadowSpeechRecognizer.reset();
        Activity a = Robolectric.buildActivity(Activity.class).create().get();
        speech = new Speech(a, (k, v) -> events.add(k + " " + v));
    }

    @After
    public void tearDown() {
        speech.stop(true);
    }

    private static Bundle heard(String... list) {
        Bundle b = new Bundle();
        b.putStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION, new ArrayList<>(Arrays.asList(list)));
        return b;
    }

    private static ShadowSpeechRecognizer shadowRec() {
        SpeechRecognizer r = ShadowSpeechRecognizer.getLatestSpeechRecognizer();
        shadowOf(Looper.getMainLooper()).idle();          // before Android 16 the listener is handed over in a message of its own
        return r == null ? null : (ShadowSpeechRecognizer) Shadow.extract(r);
    }

    private static void idle(long ms) {
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(ms));
    }

    private List<String> kinds() {
        List<String> k = new ArrayList<>();
        for (String e : events) k.add(e.split(" ", 2)[0]);
        return k;
    }

    @Test
    public void whatTheServiceIsAskedFor() {
        Intent c33 = Speech.intentOf("en-IN", null, 33, true);
        assertEquals(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, c33.getStringExtra("android.speech.extra.SEGMENTED_SESSION"));
        assertEquals(Speech.PART_MS, c33.getLongExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 0));
        assertEquals(3500L, c33.getLongExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 0));
        assertEquals(2500L, c33.getLongExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 0));
        assertEquals(5, c33.getIntExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 0));
        assertEquals("en-IN", c33.getStringExtra(RecognizerIntent.EXTRA_LANGUAGE));
        Intent c32 = Speech.intentOf("en-IN", null, 32, true);
        assertNull("no long session in parts before Android 13", c32.getStringExtra("android.speech.extra.SEGMENTED_SESSION"));
        assertEquals(3500L, c32.getLongExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 0));
        Intent one = Speech.intentOf("hi-IN", null, 36, false);
        assertNull("one stretch: as in 1.57", one.getStringExtra("android.speech.extra.SEGMENTED_SESSION"));
        assertFalse(one.hasExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS));
        assertEquals("hi-IN", one.getStringExtra(RecognizerIntent.EXTRA_LANGUAGE));
    }

    @Test
    public void keepsListeningUntilStop() {
        speech.start("en-IN", null, true);
        ShadowSpeechRecognizer sh = shadowRec();
        Intent first = sh.getLastRecognizerIntent();
        assertTrue(first.getBooleanExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false));
        sh.triggerOnResults(heard("2 Italy and sambar", "2 idli and sambar"));
        assertEquals("segment {\"list\":[\"2 Italy and sambar\",\"2 idli and sambar\"],\"conf\":[]}", events.get(events.size() - 1));
        idle(200);
        Intent second = shadowRec().getLastRecognizerIntent();
        assertNotSame("it listens again after the pause", first, second);
        assertSame("the same recogniser is used again", sh, shadowRec());
        // silence: no error, it just listens again
        shadowRec().triggerOnError(SpeechRecognizer.ERROR_SPEECH_TIMEOUT);
        shadowRec().triggerOnError(SpeechRecognizer.ERROR_NO_MATCH);
        idle(200);
        assertFalse(kinds().contains("error"));
        assertNotSame(second, shadowRec().getLastRecognizerIntent());
        // Stop (keep the words): the last stretch, then the end
        speech.finish();
        shadowRec().triggerOnResults(heard("1 cup chai"));
        assertEquals(Arrays.asList("segment", "segment", "end"), kinds());
        assertTrue("the recogniser is let go", shadowRec().isDestroyed());
        idle(5000);
        assertEquals("nothing after the end", 3, events.size());
    }

    @Test
    public void stopBetweenStretches() {
        speech.start("en-IN", null, true);
        shadowRec().triggerOnResults(heard("dal rice"));
        speech.finish();          // before listening has started again
        assertEquals(Arrays.asList("segment", "end"), kinds());
        idle(500);
        assertEquals(2, events.size());
    }

    @Test
    public void longSessionInParts() {
        speech.start("en-IN", null, true);
        speech.onSegmentResults(heard("2 rotis"));
        speech.onSegmentResults(heard("1 katori dal"));
        assertEquals(Arrays.asList("segment", "segment"), kinds());
        speech.finish();
        speech.onEndOfSegmentedSession();
        assertEquals(Arrays.asList("segment", "segment", "end"), kinds());
    }

    @Test
    public void aServiceThatNeverAnswersTheStop() {
        speech.start("en-IN", null, true);
        shadowRec().triggerOnResults(heard("poha"));
        idle(200);
        speech.finish();
        idle(4500);
        assertEquals(Arrays.asList("segment", "end"), kinds());
    }

    @Test
    public void errors() {
        speech.start("en-IN", null, true);
        shadowRec().triggerOnError(SpeechRecognizer.ERROR_NETWORK);
        assertEquals(Arrays.asList("error"), kinds());
        assertEquals("error 2", events.get(0));
        events.clear();
        // after it heard something, a later failure keeps what was heard
        speech.start("en-IN", null, true);
        shadowRec().triggerOnResults(heard("upma"));
        idle(200);
        shadowRec().triggerOnError(SpeechRecognizer.ERROR_NETWORK);
        assertEquals(Arrays.asList("segment", "end"), kinds());
    }

    @Test
    public void cancelSaysSo() {
        speech.start("en-IN", null, true);
        speech.stop(false);
        assertEquals(Arrays.asList("cancel"), kinds());
        events.clear();
        speech.start("en-IN", null, true);
        speech.stop(true);
        assertTrue(events.isEmpty());
    }

    @Test
    public void oneStretchAsBefore() {
        speech.start("en-IN", null, false);
        shadowRec().triggerOnEndOfSpeech();
        shadowRec().triggerOnResults(heard("60 kilo 8 reps"));
        assertEquals(Arrays.asList("working", "final"), kinds());
        idle(500);
        assertEquals("no listening again", 2, events.size());
    }
}
