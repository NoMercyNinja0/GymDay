package app.gymday;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import org.json.JSONArray;

import java.util.ArrayList;

/**
 * 1.51: GymDay listening itself with Android's SpeechRecognizer (no pop-up): the words as they come, a level meter and up to
 * five guesses at the end, handed to the page as events (MainActivity.speechEvent → window.onSpeech(kind, arg)):
 * "ready", "speech", "rms" (the level, −2 to 12), "working", "partial" (a JSON list), "final" ({"list": [...], "conf": [...]}),
 * "error" (Android's error number; −1 when it couldn't start) and "cancel". The phone's speech service hears the sound: GymDay
 * never records, keeps or sends it, and listening stops when the app leaves the screen. On Android 13 and newer the service is
 * given up to 120 words to lean towards (the person's foods or exercises).
 *
 * 1.58: it can keep listening until the person taps Stop or Send ("cont"): each stretch of speech comes as "segment" ({"list":
 * [...], "conf": [...]}) and the end as "end". Where the speech service can run one long session in parts (Android 13 and
 * later, if the service supports it) it does that; otherwise listening starts again on its own after each pause and after
 * silence. At most 3 minutes, and it still stops when GymDay leaves the screen.
 */
final class Speech implements RecognitionListener {
    interface Out { void event(String kind, String arg); }

    private final Activity act;
    private final Out out;
    private SpeechRecognizer rec;
    private boolean live;
    private long lastRms;
    static final long MAX_MS = 180000;          // 1.58: a session that keeps listening stops after 3 minutes
    private boolean cont;                        // keep listening after each pause, until finish() or stop()
    private boolean ending;                      // finish() was asked: what comes next is the last
    private String lang;
    private ArrayList<String> bias;
    private long t0;
    private int again;                           // how many times listening started again in this session
    private final Handler h = new Handler(Looper.getMainLooper());
    private final Runnable restart = this::begin;
    private final Runnable cap = () -> { if (cont && !ending) finish(); };
    private final Runnable giveUp = () -> { if (cont && ending) end(); };

    Speech(Activity act, Out out) {
        this.act = act;
        this.out = out;
    }

    static boolean available(Context c) {
        try {
            return SpeechRecognizer.isRecognitionAvailable(c);
        } catch (Throwable t) {
            return false;
        }
    }

    /** en-IN unless the page asked for a language like hi-IN or ta-IN. */
    static String langOf(String lang) {
        return lang == null || !lang.matches("[a-z]{2,3}-[A-Z]{2}") ? "en-IN" : lang;
    }

    /** The words to lean towards: at most 120, each 1 to 40 characters, no repeats. */
    static ArrayList<String> biasOf(JSONArray words) {
        ArrayList<String> out = new ArrayList<>();
        if (words != null) {
            for (int i = 0; i < words.length() && out.size() < 120; i++) {
                String w = words.optString(i, "").trim();
                if (!w.isEmpty() && w.length() <= 40 && !out.contains(w)) out.add(w);
            }
        }
        return out;
    }

    static Intent intentOf(String lang, ArrayList<String> bias, int sdk) {
        return intentOf(lang, bias, sdk, false);
    }

    /** cont: keep listening through pauses (1.58). */
    static Intent intentOf(String lang, ArrayList<String> bias, int sdk, boolean cont) {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        String l = langOf(lang);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, l);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, l);
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5);
        if (sdk >= 33 && bias != null && !bias.isEmpty()) i.putStringArrayListExtra("android.speech.extra.BIASING_STRINGS", bias);
        if (cont) {
            // longer pauses before a stretch of speech counts as finished (a service may not follow these)
            i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L);
            i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 3500L);
            if (sdk >= 33) {
                // one session in parts until stopListening(), where the service supports it (onSegmentResults)
                i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, MAX_MS);
                i.putExtra("android.speech.extra.SEGMENTED_SESSION", RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS);
            }
        }
        return i;
    }

    void start(String lang, JSONArray words) {
        start(lang, words, false);
    }

    void start(String lang, JSONArray words, boolean cont) {
        stop(true);
        this.lang = lang;
        this.bias = biasOf(words);
        this.cont = cont;
        ending = false;
        again = 0;
        t0 = SystemClock.elapsedRealtime();
        if (cont) h.postDelayed(cap, MAX_MS);
        begin();
    }

    private void begin() {
        try {
            if (rec == null) {
                rec = SpeechRecognizer.createSpeechRecognizer(act);
                rec.setRecognitionListener(this);
            }
            live = true;
            rec.startListening(intentOf(lang, bias, Build.VERSION.SDK_INT, cont).putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, act.getPackageName()));
        } catch (Throwable t) {
            live = false;
            boolean c = cont;
            stop(true);
            if (c && again > 0) out.event("end", "null");          // it had been listening: keep what was heard
            else out.event("error", "-1");
        }
    }

    /** Stop listening and keep what was heard (the service still sends its final guesses). */
    void finish() {
        if (cont) {
            ending = true;
            h.removeCallbacks(restart);
            h.removeCallbacks(cap);
            if (rec == null || !live) { end(); return; }          // between two stretches: nothing more is coming
            h.postDelayed(giveUp, 4000);                           // a service that never answers the stop
        }
        try {
            if (rec != null && live) rec.stopListening();
        } catch (Throwable ignored) {
            if (cont) end();
        }
    }

    /** 1.58: the session that kept listening is over: the page has every stretch already. */
    private void end() {
        boolean was = cont;
        cont = false;
        ending = false;
        stop(true);
        if (was) out.event("end", "null");
    }

    /** Listen again after a pause or silence, while the person hasn't stopped (and not past 3 minutes or 100 times). */
    boolean again() {
        if (!cont || ending) return false;
        if (SystemClock.elapsedRealtime() - t0 > MAX_MS || again >= 100) { end(); return true; }
        again++;
        live = false;
        h.removeCallbacks(restart);
        h.postDelayed(restart, 120);
        return true;
    }

    /** Cancel. quiet = false tells the page ("cancel") when it was still listening. */
    void stop(boolean quiet) {
        boolean was = live || cont;
        live = false;
        cont = false;
        ending = false;
        h.removeCallbacks(restart);
        h.removeCallbacks(cap);
        h.removeCallbacks(giveUp);
        try {
            if (rec != null) {
                rec.cancel();
                rec.destroy();
            }
        } catch (Throwable ignored) {
        }
        rec = null;
        if (was && !quiet) out.event("cancel", "null");
    }

    private static String list(Bundle b, String key) {
        JSONArray a = new JSONArray();
        ArrayList<String> l = b == null ? null : b.getStringArrayList(key);
        if (l != null) for (String s : l) if (s != null && !s.trim().isEmpty()) a.put(s);
        return a.toString();
    }

    @Override
    public void onReadyForSpeech(Bundle params) {
        out.event("ready", "null");
    }

    @Override
    public void onBeginningOfSpeech() {
        out.event("speech", "null");
    }

    @Override
    public void onRmsChanged(float rms) {
        long now = System.currentTimeMillis();
        if (now - lastRms < 90) return;          // about 11 a second is plenty for the meter
        lastRms = now;
        out.event("rms", String.valueOf(Math.round(Math.max(-2f, Math.min(12f, rms)) * 10f) / 10f));
    }

    @Override
    public void onBufferReceived(byte[] buffer) {
    }

    @Override
    public void onEndOfSpeech() {
        if (!cont || ending) out.event("working", "null");          // (keeping on listening: the page stays as it is)
    }

    @Override
    public void onError(int error) {
        if (!live && !cont) return;
        if (cont) {
            // silence, nothing made out, or the service still busy with the last stretch: listen again
            if (!ending && (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT)) { if (again()) return; }
            if (!ending && error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY) {
                try { if (rec != null) rec.destroy(); } catch (Throwable ignored) { }
                rec = null;
                if (again()) return;
            }
            if (ending || again > 0) { end(); return; }          // after it heard something: keep it
        }
        live = false;
        out.event("error", String.valueOf(error));
        stop(true);
    }

    static String resultsJson(Bundle results) {
        JSONArray conf = new JSONArray();
        float[] c = results == null ? null : results.getFloatArray(SpeechRecognizer.CONFIDENCE_SCORES);
        if (c != null) {
            try {
                for (float f : c) conf.put(Math.round(f * 100f) / 100.0);
            } catch (Throwable ignored) {
            }
        }
        return "{\"list\":" + list(results, SpeechRecognizer.RESULTS_RECOGNITION) + ",\"conf\":" + conf + "}";
    }

    @Override
    public void onResults(Bundle results) {
        if (!live && !cont) return;
        if (cont) {
            String j = resultsJson(results);
            if (!j.startsWith("{\"list\":[]")) out.event("segment", j);
            if (ending) { end(); return; }
            if (again()) return;
            end();
            return;
        }
        live = false;
        out.event("final", resultsJson(results));
        stop(true);
    }

    /** 1.58: one part of a long session (Android 13 and later, where the service supports it): listening goes on. */
    @Override
    public void onSegmentResults(Bundle results) {
        if (!cont) return;
        String j = resultsJson(results);
        if (!j.startsWith("{\"list\":[]")) out.event("segment", j);
    }

    @Override
    public void onEndOfSegmentedSession() {
        if (!cont) return;
        if (ending || !again()) end();
    }

    @Override
    public void onPartialResults(Bundle partialResults) {
        if (live) out.event("partial", list(partialResults, SpeechRecognizer.RESULTS_RECOGNITION));
    }

    @Override
    public void onEvent(int eventType, Bundle params) {
    }
}
