package app.gymday;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.net.ConnectivityManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

/**
 * 1.59: GymDay's own listener.
 *
 * GymDay records the microphone itself, so there is no tone and no restarting after pauses: it keeps listening until the
 * person taps Stop or Send (3 minutes at most). The words are worked out on the phone by Moonshine, an open-source speech
 * model (MIT licence, github.com/moonshine-ai/moonshine): English "Small Streaming", 123 million parameters, 142 MB. It is
 * downloaded once, the first time the person asks for it, from Moonshine's own server into a folder Android never backs up,
 * and each file is checked against the SHA-256 below before it is used. The sound never leaves the phone and is never kept.
 *
 * Listening news goes to the page the way Speech.java's does (window.onSpeech): "ready", "rms" (−2 to 12, like Android's),
 * "partial" (a JSON list: the words of the stretch still being spoken), "segment" ({"list": [...], "conf": []}: a stretch
 * that is finished), "end" (Stop or Send: everything is in), "final" (one stretch only, for a set said aloud), "error" and
 * "cancel". Download news goes to window.onEars: "dl" ({"got", "total"}), "done", "error" ({"code", "msg"}).
 * While the model is loading (about a second) the sound is kept and worked through as soon as it is ready, so nothing said
 * at the start is lost. The model stays loaded for 3 minutes after the last use, then its memory is given back.
 */
final class Ears {
    interface Out { void event(String kind, String arg); }

    /** A finished or still-changing stretch of speech. */
    static final class Line {
        final long id;
        final String text;
        final boolean done;

        Line(long id, String text, boolean done) {
            this.id = id;
            this.text = text == null ? "" : text.trim();
            this.done = done;
        }
    }

    /** The speech model (Moon below; tests give a stand-in). */
    interface Engine {
        void load(String dir) throws Exception;

        /** 1.63: big = the bigger model (Medium Streaming); stand-ins without it load as before. */
        default void load(String dir, boolean big) throws Exception {
            load(dir);
        }

        void context(String text, int max);
        void begin();
        void add(float[] pcm);
        /** What has been heard so far; last = the sound has ended (the final pass). */
        List<Line> pass(boolean last);
        void close();
    }

    // ----- the model -----
    static final String MODEL = "small-streaming-en";
    static final String URL_BASE = "https://download.moonshine.ai/model/small-streaming-en/quantized_26_08_21/";
    static String base = URL_BASE;                   // (tests point these four at a small stand-in model on this computer)
    static String[] FILES = {"adapter.ort", "cross_kv.ort", "decoder_kv.ort", "encoder.ort", "frontend.model.ort", "frontend.weights.ort", "streaming_config.json", "tokenizer.bin"};
    static long[] SIZES = {2870368L, 5356536L, 81878600L, 44148576L, 26944L, 7769464L, 512L, 249974L};
    static String[] SHA256 = {
            "c665f742364febad597cc9ac1e0b341ffbee0e24a1466e2f3bde95e6e4771762",
            "e2d3417144e9514055ebfefe8dcc4c0a55a55adcb8530435844c75c53e352bf6",
            "1a05465b1dd955858dfcbee039c0020fb5dd982b0f5094c34e61735d518d771b",
            "2d4d973e91e8aca08c51e7e7efa28a46ab265b63d809d5294d18b86bcd85b993",
            "09b1210ae30dc5f0f3e45f0ebab914c254741323114f53fbbe5ae62cca35058f",
            "7ef97521bd4bad3928f5bb6808586f4fcc6e92bd5990394112eed7d4052ec338",
            "26f02b6afb22d60871a5efd85c3d38e569cc0ddb6c5eb6e93d3260152ae8a47a",
            "6884b35fd6377d4c4d32336a0bc152f36b64d1e45b6503683cdc238250a8472d"};
    static final String MARK = "verified-" + MODEL;
    // ----- 1.63: a bigger model the person can choose instead, in
    // Settings → More features → GymDay's voice model: Moonshine's English "Medium Streaming" (MIT licence), 269 MB as Android
    // counts. In GymDay's own measure (generated Indian voices) it got about 4 more food names in 100 right than Small. One model
    // is kept on the phone: the other is removed once the chosen one is ready. The same eight file names, each checked against
    // its SHA-256 before it is used. Small stays the default.
    static final String MODEL_M = "medium-streaming-en";
    static String baseM = "https://download.moonshine.ai/model/medium-streaming-en/quantized_26_11_02/";
    static String[] FILES_M = {"adapter.ort", "cross_kv.ort", "decoder_kv.ort", "encoder.ort", "frontend.model.ort", "frontend.weights.ort", "streaming_config.json", "tokenizer.bin"};
    static long[] SIZES_M = {3651256L, 11643720L, 147137432L, 94705336L, 28768L, 11889512L, 513L, 249974L};
    static String[] SHA256_M = {
            "cbc25da09b781d3c7e4519fe7e7869d47caa6659e73b7d6f3dcc00613a5947af",
            "5a93856515ee2ba577ab968f1238a55b84e6d4cc55b005f7d82d618d7b2db0fc",
            "83916c35fe11999ab1034cbc840602268b4f054282d4d7e0376ff2e55dcd4810",
            "29ceb7c83876b44a2c47200f5f864c602e4a91d80fd8a09b17246b5b64f2341d",
            "70d3b8de94e3b8e3b81b0fbb019e32a67d3eb40a174292e0db2e3536bdd833ba",
            "627934b415c8db6f275a14e59ff419436b27279e00bbc8ea30a274973dfc6dec",
            "28e83b7a28e91472692a035e0dae3116422ae43aeb2bef5ed822c44ce89b88af",
            "6884b35fd6377d4c4d32336a0bc152f36b64d1e45b6503683cdc238250a8472d"};

    static final int RATE = 16000;
    static final int CHUNK = 1600;                   // 100 ms
    static final long MAX_MS = 180000;               // one stretch: 3 minutes at most. 1.79: until Stop or Send there is no limit
    static final double RENEW_S = 90, RENEW_MOST_S = 300;          // 1.79: seconds of sound in one stream of the model before a new one begins (see work())
    static final long KEEP_MS = 180000;              // the model stays loaded this long after the last use
    static final double MIN_PASS = 0.5, MAX_PASS = 5.0;          // seconds of new sound between two passes (see work())

    static long totalOf(long[] sizes) {
        long t = 0;
        for (long s : sizes) t += s;
        return t;
    }

    /** The standard model's size (142 MB). */
    static long total() {
        return totalOf(SIZES);
    }

    /** 1.63: the bigger model's size (269 MB). */
    static long totalBig() {
        return totalOf(SIZES_M);
    }

    private static String modelOf(boolean b) {
        return b ? MODEL_M : MODEL;
    }

    private static String[] filesOf(boolean b) {
        return b ? FILES_M : FILES;
    }

    private static long[] sizesOf(boolean b) {
        return b ? SIZES_M : SIZES;
    }

    private static String[] shaOf(boolean b) {
        return b ? SHA256_M : SHA256;
    }

    private static String baseOf(boolean b) {
        return b ? baseM : base;
    }

    private final Context ctx;
    private volatile Out speech, ears;
    private static Ears one;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private Engine engine;                           // loaded model, or null
    private Engine testEngine;                       // tests only
    private volatile boolean dl, dlStop;
    private volatile long got;
    private volatile String err = "";
    private volatile boolean broken;                 // the model or its code could not be loaded on this phone
    private volatile boolean big;                    // 1.63: the person chose the bigger model ("earsBig" in GymDay's preferences)
    private volatile boolean dlBig;                  // the model being downloaded is the bigger one
    private volatile long dlTotal;                   // and its size
    private volatile boolean bigBroken;              // the bigger model couldn't start on this phone (the standard one still can)
    private volatile boolean engineBig;              // the loaded model is the bigger one

    // one session of listening
    private final Object lock = new Object();
    private Session cur;
    private final Runnable unload = () -> {
        try {
            worker.execute(this::unloadNow);
        } catch (Throwable ignored) {
        }
    };

    Ears(Context ctx, Out speech, Out ears) {
        this.ctx = ctx.getApplicationContext();
        this.speech = speech;
        this.ears = ears;
        try {
            android.content.SharedPreferences p = this.ctx.getSharedPreferences("gymday", Context.MODE_PRIVATE);
            this.big = p.contains("earsBig") ? p.getBoolean("earsBig", false) : bigByDefault();
        } catch (Throwable ignored) {
        }
    }

    /** 1.63: the bigger model, unless the standard one is already
     *  on the phone (it stays until the person chooses; the page offers the bigger one once) or the phone has under 3.5 GB of
     *  memory (the bigger model needs much more of it while it listens). A phone where it can't start switches back by itself. */
    private boolean bigByDefault() {
        if (haveOf(false)) return false;
        try {
            android.app.ActivityManager am = (android.app.ActivityManager) ctx.getSystemService(Context.ACTIVITY_SERVICE);
            android.app.ActivityManager.MemoryInfo mi = new android.app.ActivityManager.MemoryInfo();
            if (am != null) am.getMemoryInfo(mi);
            if (mi.totalMem > 0 && mi.totalMem < 3_500_000_000L) return false;
        } catch (Throwable ignored) {
        }
        return true;
    }

    /** One for the whole app, so a download carries on when the screen is made again; the screen sets where news goes. */
    static synchronized Ears get(Context c, Out speech, Out ears) {
        if (one == null) one = new Ears(c, speech, ears);
        else one.outs(speech, ears);
        return one;
    }

    void outs(Out speech, Out ears) {
        this.speech = speech;
        this.ears = ears;
    }

    /** Tests: a stand-in model, and the folder it "lives" in. */
    void testEngine(Engine e) {
        testEngine = e;
    }

    // ---------------------------------------------------------------- what the page asks

    /** Can this phone run the model at all (a 64-bit Arm phone; the model's code is only in the app for those). */
    static boolean phoneOk() {
        for (String a : Build.SUPPORTED_64_BIT_ABIS) if ("arm64-v8a".equals(a)) return true;
        return false;
    }

    File dirOf(boolean b) {
        return new File(new File(ctx.getNoBackupFilesDir(), "voice"), modelOf(b));
    }

    /** The chosen model's folder. */
    File dir() {
        return dirOf(big);
    }

    /** Every file of that model is there at its size and was checked after downloading. */
    boolean haveOf(boolean b) {
        File d = dirOf(b);
        if (!new File(d, "verified-" + modelOf(b)).isFile()) return false;
        String[] files = filesOf(b);
        long[] sizes = sizesOf(b);
        for (int i = 0; i < files.length; i++) if (new File(d, files[i]).length() != sizes[i]) return false;
        return true;
    }

    /** A model to listen with is on the phone: the chosen one, or the other one while the chosen one downloads. */
    boolean have() {
        return haveOf(false) || (haveOf(true) && !bigBroken);
    }

    /** The model to listen with: the chosen one when it is on the phone (and could start), otherwise the other one. */
    boolean useBig() {
        if (big && haveOf(true) && !bigBroken) return true;
        if (haveOf(false)) return false;
        return haveOf(true) && !bigBroken;
    }

    boolean big() {
        return big;
    }

    private long onDiskOf(boolean b) {
        File d = dirOf(b);
        String[] files = filesOf(b);
        long[] sizes = sizesOf(b);
        long n = 0;
        for (int i = 0; i < files.length; i++) {
            File f = new File(d, files[i]);
            if (f.length() == sizes[i]) n += sizes[i];
            else n += Math.min(new File(d, files[i] + ".part").length(), sizes[i]);
        }
        return n;
    }

    private boolean metered() {
        try {
            ConnectivityManager cm = (ConnectivityManager) ctx.getSystemService(Context.CONNECTIVITY_SERVICE);
            return cm != null && cm.isActiveNetworkMetered();
        } catch (Throwable t) {
            return false;
        }
    }

    /** {"can", "have", "dl", "got", "total", "metered", "err", "live"} for the page. */
    String info() {
        try {
            JSONObject o = new JSONObject();
            o.put("can", (phoneOk() || testEngine != null) && !broken);
            o.put("have", have());
            o.put("dl", dl);
            o.put("got", dl ? got : onDiskOf(big));
            o.put("total", dl ? dlTotal : totalOf(sizesOf(big)));
            // 1.63: the two models: which is chosen, which are on the phone, which one listens, their sizes
            o.put("big", big);
            o.put("dlBig", dl && dlBig);
            o.put("haveS", haveOf(false));
            o.put("haveM", haveOf(true));
            o.put("using", have() ? (useBig() ? "medium" : "small") : "");
            o.put("bigBroken", bigBroken);
            o.put("totalS", total());
            o.put("totalM", totalBig());
            o.put("metered", metered());
            o.put("err", err == null ? "" : err);
            o.put("live", live());
            return o.toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    boolean live() {
        synchronized (lock) {
            return cur != null && !cur.over;
        }
    }

    // ---------------------------------------------------------------- download

    /** Download the model (each file resumes where it stopped), check every file, then tell the page "done". */
    void download() {
        if (dl || haveOf(big)) {
            if (!dl && haveOf(big)) {
                worker.execute(this::tidy);
                post(ears, "done", "null");
            }
            return;
        }
        final boolean b = big;
        dl = true;
        dlBig = b;
        dlTotal = totalOf(sizesOf(b));
        dlStop = false;
        err = "";
        got = onDiskOf(b);
        Thread t = new Thread(() -> downloadNow(b), "gymday-voice-download");
        t.setPriority(Thread.MIN_PRIORITY);
        t.start();
    }

    void cancelDownload() {
        dlStop = true;
    }

    private void downloadNow(boolean b) {
        File d = dirOf(b);
        String[] files = filesOf(b);
        long[] sizes = sizesOf(b);
        String[] shas = shaOf(b);
        String url = baseOf(b);
        try {
            if (!d.isDirectory() && !d.mkdirs()) throw new Fail("space", "GymDay couldn't make a folder for the voice model.");
            long need = totalOf(sizes) - onDiskOf(b);
            if (d.getUsableSpace() < need + 50L * 1024 * 1024) throw new Fail("space", "Not enough free space: the voice model needs " + mb(need + 50L * 1024 * 1024) + " free.");
            long before = 0;
            long[] lastTell = {0};
            for (int i = 0; i < files.length; i++) {
                File f = new File(d, files[i]);
                if (f.length() == sizes[i]) {
                    before += sizes[i];
                    continue;
                }
                File part = new File(d, files[i] + ".part");
                fetch(url + files[i], part, sizes[i], before, lastTell);
                if (!shas[i].equals(sha256(part))) {
                    //noinspection ResultOfMethodCallIgnored
                    part.delete();
                    throw new Fail("check", "The download didn't check out (" + files[i] + "). Try again.");
                }
                if (!part.renameTo(f)) throw new Fail("space", "GymDay couldn't save the voice model.");
                before += sizes[i];
                got = before;
            }
            // every file once more, as a whole, before it is called ready
            for (int i = 0; i < files.length; i++) {
                if (!shas[i].equals(sha256(new File(d, files[i])))) {
                    //noinspection ResultOfMethodCallIgnored
                    new File(d, files[i]).delete();
                    throw new Fail("check", "The download didn't check out (" + files[i] + "). Try again.");
                }
            }
            try (OutputStream o = new FileOutputStream(new File(d, "verified-" + modelOf(b)))) {
                o.write((modelOf(b) + "\n").getBytes("UTF-8"));
            }
            if (b) bigBroken = false;          // a fresh copy may start where a damaged one couldn't
            dl = false;
            got = totalOf(sizes);
            if (b == big) worker.execute(this::tidy);          // one model on the phone: the other one goes once this one is ready
            post(ears, "done", "null");
        } catch (Fail f) {
            dl = false;
            err = f.getMessage();
            post(ears, "error", errJson(f.code, f.getMessage()));
        } catch (Throwable t) {
            dl = false;
            boolean stopped = dlStop;
            err = stopped ? "" : "The download stopped. Check the connection and try again; it carries on from where it stopped.";
            post(ears, "error", errJson(stopped ? "stopped" : "net", stopped ? "Download stopped." : err));
        }
    }

    static final class Fail extends Exception {
        final String code;

        Fail(String code, String msg) {
            super(msg);
            this.code = code;
        }
    }

    private void fetch(String url, File part, long size, long before, long[] lastTell) throws Exception {
        long have = part.isFile() ? part.length() : 0;
        if (have > size) {
            //noinspection ResultOfMethodCallIgnored
            part.delete();
            have = 0;
        }
        if (have == size) return;
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setRequestProperty("User-Agent", "GymDay (Android)");
        if (have > 0) c.setRequestProperty("Range", "bytes=" + have + "-");
        int code = c.getResponseCode();
        boolean append = code == 206 && have > 0;
        if (code != 200 && code != 206) {
            c.disconnect();
            throw new Fail("server", code == 404 ? "The voice model isn't on Moonshine's server any more. GymDay keeps using the phone's speech service." : "Moonshine's server answered " + code + ". Try again later.");
        }
        if (!append) have = 0;
        try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(part, append)) {
            byte[] buf = new byte[64 * 1024];
            int n;
            while ((n = in.read(buf)) > 0) {
                if (dlStop) throw new InterruptedException("stopped");
                if (have + n > size) throw new Fail("check", "The download didn't check out. Try again.");
                out.write(buf, 0, n);
                have += n;
                got = before + have;
                long now = SystemClock.elapsedRealtime();
                if (now - lastTell[0] > 300) {
                    lastTell[0] = now;
                    post(ears, "dl", "{\"got\":" + got + ",\"total\":" + dlTotal + "}");
                }
            }
        } finally {
            c.disconnect();
        }
        if (have != size) throw new java.io.IOException("short " + have + "/" + size);
    }

    static String sha256(File f) {
        try (InputStream in = new FileInputStream(f)) {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] buf = new byte[256 * 1024];
            int n;
            while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
            StringBuilder sb = new StringBuilder();
            for (byte b : md.digest()) sb.append(String.format(Locale.ROOT, "%02x", b));
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }

    static String mb(long b) {
        return Math.round(b / 1e6) + " MB";          // as Android's own Settings counts: 1 MB = 1,000,000 bytes
    }

    private static String errJson(String code, String msg) {
        return "{\"code\":" + JSONObject.quote(code) + ",\"msg\":" + JSONObject.quote(msg == null ? "" : msg) + "}";
    }

    /** Delete the model (Settings → Remove); voice goes back to the phone's speech service. */
    void remove() {
        dlStop = true;
        stop(true);
        worker.execute(() -> {
            unloadNow();
            wipe(dirOf(false));          // 1.63: both models (only one is normally there)
            wipe(dirOf(true));
            bigBroken = false;
            err = "";
            post(ears, "removed", "null");
        });
    }

    private static void wipe(File d) {
        File[] l = d.listFiles();
        if (l != null) for (File f : l) //noinspection ResultOfMethodCallIgnored
            f.delete();
        //noinspection ResultOfMethodCallIgnored
        d.delete();
    }

    /** 1.63: the person chose a model (Settings → More features → GymDay's voice model). A download of the other one stops; the
     *  chosen one is used at once if it is on the phone (the other then goes), otherwise it is downloaded and the one on the
     *  phone keeps listening until it is ready. */
    void use(boolean b) {
        if (dl && dlBig != b) dlStop = true;
        big = b;
        try {
            ctx.getSharedPreferences("gymday", Context.MODE_PRIVATE).edit().putBoolean("earsBig", b).apply();
        } catch (Throwable ignored) {
        }
        err = "";
        if (b && bigBroken) {          // it couldn't start before: say so again, and keep using the standard one
            err = "The more accurate voice model couldn't start on this phone. Keep Standard.";
            post(ears, "error", errJson("load", err));
            return;
        }
        if (haveOf(b)) {
            worker.execute(this::tidy);
            post(ears, "done", "null");
            return;
        }
        if (dl) {          // the other download is stopping: start this one once it has
            new Thread(() -> {
                for (int i = 0; i < 100 && dl; i++) {
                    try {
                        Thread.sleep(50);
                    } catch (InterruptedException ignored) {
                    }
                }
                if (big == b) download();
            }, "gymday-voice-switch").start();
            return;
        }
        download();
    }

    /** Once the chosen model is ready, the other one goes (one model on the phone at a time), and a loaded other model is let
     *  go so the next listen loads the chosen one. Not while listening: then it waits for the next start. Runs on the model's
     *  thread (worker), so it never pulls a model out from under a pass. */
    private void tidy() {
        if (!haveOf(big) || (big && bigBroken) || live()) return;
        if (engine != null && engineBig != big) unloadNow();
        if (engine == null || engineBig == big) wipe(dirOf(!big));
    }

    // ---------------------------------------------------------------- listening

    private final class Session {
        final boolean cont;
        final String context;
        final int max;
        final long t0 = SystemClock.elapsedRealtime();
        final LinkedBlockingQueue<float[]> q = new LinkedBlockingQueue<>();
        volatile boolean finishing, cancelled, over;
        volatile Thread rec;
        volatile AudioRecord ar;
        AudioFocusRequest focus;
        final Tracker tr;

        Session(boolean cont, String context, int max) {
            this.cont = cont;
            this.context = context;
            this.max = max;
            this.tr = new Tracker(cont);
        }
    }

    /** Start listening. cont = until finish() (Stop or Send); otherwise one stretch (a set said aloud). context = the words to
     *  lean towards (the foods or the exercise names), read by the model itself. */
    void start(String context, int max, boolean cont) {
        Session old;
        synchronized (lock) {
            old = cur;
        }
        stop(true);
        // "Say it again": the last session's mic thread lets go of the microphone within 100 ms; wait for it (at most 300 ms)
        Thread t = old != null ? old.rec : null;
        if (t != null && t.isAlive()) {
            try {
                t.join(300);
            } catch (InterruptedException ignored) {
            }
        }
        if (!have() || broken) {
            post(speech, "error", broken ? "20" : bigBroken && haveOf(true) ? "22" : "21");
            return;
        }
        if (haveOf(big) && haveOf(!big) && !(big && bigBroken)) worker.execute(this::tidy);          // 1.63: a switch made while listening
        main.removeCallbacks(unload);
        final Session s = new Session(cont, context == null ? "" : context, Math.max(0, Math.min(max <= 0 ? 200 : max, 400)));
        synchronized (lock) {
            cur = s;
        }
        if (!openMic(s)) {
            synchronized (lock) {
                if (cur == s) cur = null;
            }
            s.over = true;
            post(speech, "error", "-1");
            return;
        }
        post(speech, "ready", "null");
        s.rec = new Thread(() -> record(s), "gymday-voice-mic");
        s.rec.start();
        worker.execute(() -> work(s));
        if (!cont) main.postDelayed(() -> capAt(s), MAX_MS);          // 1.79: only the person ends it
    }

    private void capAt(Session s) {
        boolean same;
        synchronized (lock) {
            same = cur == s;
        }
        if (same && !s.finishing) finish();
    }

    /** Stop listening and keep everything (Stop, Send, Done). */
    void finish() {
        Session s;
        synchronized (lock) {
            s = cur;
        }
        if (s == null || s.finishing) return;
        s.finishing = true;
        closeMic(s);
    }

    /** Cancel. quiet = false tells the page ("cancel") when it was listening. */
    void stop(boolean quiet) {
        Session s;
        synchronized (lock) {
            s = cur;
            cur = null;
        }
        if (s == null || s.over) return;
        s.cancelled = true;
        s.finishing = true;
        closeMic(s);
        if (!quiet) post(speech, "cancel", "null");
    }

    /** The screen is going: stop listening (a download carries on; the model is let go of after a while, as usual). */
    void release() {
        stop(true);
        outs((k, a) -> { }, (k, a) -> { });
    }

    /** Android is short of memory: give the model back when it isn't in use. */
    void trim() {
        if (!live()) worker.execute(this::unloadNow);
    }

    @android.annotation.SuppressLint("MissingPermission")          // MainActivity asks for the microphone before start()
    private boolean openMic(Session s) {
        int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        int size = Math.max(min, RATE * 2 * 2);          // two seconds of room, so a busy moment loses no sound
        for (int src : new int[]{MediaRecorder.AudioSource.VOICE_RECOGNITION, MediaRecorder.AudioSource.MIC}) {
            try {
                AudioRecord ar = new AudioRecord(src, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, size);
                if (ar.getState() != AudioRecord.STATE_INITIALIZED) {
                    ar.release();
                    continue;
                }
                ar.startRecording();
                if (ar.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING) {
                    ar.release();
                    continue;
                }
                s.ar = ar;
                focus(s, true);
                return true;
            } catch (Throwable ignored) {
            }
        }
        return false;
    }

    /** The mic thread sees finishing within 100 ms and stops and lets go of the recorder itself. */
    private void closeMic(Session s) {
        s.finishing = true;
        focus(s, false);
    }

    /** While GymDay listens, music on the phone pauses (as it did for the phone's speech service), so it isn't heard too. */
    private void focus(Session s, boolean on) {
        try {
            AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            if (on) {
                s.focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                        .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANT).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                        .build();
                am.requestAudioFocus(s.focus);
            } else if (s.focus != null) {
                am.abandonAudioFocusRequest(s.focus);
                s.focus = null;
            }
        } catch (Throwable ignored) {
        }
    }

    /** The microphone thread: 100 ms at a time to the model's queue, and the level to the page about 11 times a second. */
    private void record(Session s) {
        try {
            android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_URGENT_AUDIO);          // ahead of the model's work
        } catch (Throwable ignored) {
        }
        short[] buf = new short[CHUNK];
        long lastRms = 0;
        final AudioRecord ar = s.ar;
        try {
            while (!s.finishing && ar != null) {
                int n = ar.read(buf, 0, buf.length);
                if (n <= 0) {
                    if (n < 0) break;
                    continue;
                }
                float[] f = new float[n];
                double sum = 0;
                for (int i = 0; i < n; i++) {
                    f[i] = buf[i] / 32768f;
                    sum += (double) f[i] * f[i];
                }
                s.q.offer(f);
                long now = SystemClock.elapsedRealtime();
                if (now - lastRms >= 90) {
                    lastRms = now;
                    post(speech, "rms", String.valueOf(level(Math.sqrt(sum / n))));
                }
            }
        } catch (Throwable ignored) {
        } finally {
            s.ar = null;
            if (ar != null) try { ar.stop(); } catch (Throwable ignored) { }
            if (ar != null) try { ar.release(); } catch (Throwable ignored) { }
            s.q.offer(new float[0]);          // the end of the sound
        }
    }

    /** The level as the page's meter knows it from Android (−2 quiet … 12 loud): −50 dB → −2, −10 dB → 10. */
    static double level(double rms) {
        double db = 20 * Math.log10(Math.max(rms, 1e-6));
        double v = (db + 50) / 40 * 12 - 2;
        return Math.round(Math.max(-2, Math.min(12, v)) * 10) / 10.0;
    }

    /** The model's thread: load (the sound waits in the queue meanwhile), then work through the sound in passes. A pass is made
     *  once there is at least as much new sound as the last pass took to make (at least half a second, at most 5), so a slower
     *  phone makes fewer, bigger passes instead of falling behind. */
    private void work(Session s) {
        try {
            final boolean ub = useBig();          // 1.63: the chosen model, or the other while the chosen one downloads
            if (engine != null && engineBig != ub) {          // a switch since it was loaded
                Engine old = engine;
                engine = null;
                try { old.close(); } catch (Throwable ignored) { }
            }
            if (engine == null) {
                Engine e = testEngine != null ? testEngine : new Moon();
                try {
                    e.load(dirOf(ub).getAbsolutePath(), ub);
                } catch (Throwable t) {
                    boolean lib = t instanceof UnsatisfiedLinkError || t instanceof NoClassDefFoundError || t instanceof ExceptionInInitializerError || t instanceof RuntimeException && String.valueOf(t.getMessage()).contains("moonshine-jni");
                    if (ub && !lib) {          // the bigger model itself (its size, this phone's memory): the standard one may still work
                        bigBroken = true;
                        err = "The more accurate voice model couldn't start on this phone, so GymDay switched to the standard one.";
                        main.post(() -> use(false));          // switches back by itself (downloads the standard one if it isn't there)
                        throw new Fail("loadBig", err);
                    }
                    if (testEngine == null && lib) broken = true;
                    err = "GymDay's voice model couldn't start on this phone.";
                    throw new Fail("load", err);
                }
                engine = e;
                engineBig = ub;
            }
            engine.context(s.context, s.context.isEmpty() ? 0 : s.max);
            engine.begin();
            double pending = 0, lastPass = 0, inStream = 0;
            boolean ended = false;
            while (!s.cancelled) {
                float[] f = s.q.poll(80, TimeUnit.MILLISECONDS);
                if (f == null) {
                    if (s.finishing && s.rec != null && !s.rec.isAlive() && s.q.isEmpty()) ended = true;
                    else continue;
                } else if (f.length == 0) {
                    ended = true;
                } else {
                    engine.add(f);
                    pending += f.length / (double) RATE;
                    inStream += f.length / (double) RATE;
                    if (s.finishing) continue;          // Stop was tapped: work through the rest without passes in between
                    if (pending >= Math.min(Math.max(MIN_PASS, lastPass), MAX_PASS)) {
                        long t0 = SystemClock.elapsedRealtime();
                        List<Line> lines = engine.pass(false);
                        lastPass = (SystemClock.elapsedRealtime() - t0) / 1000.0;
                        pending = 0;
                        if (show(s, lines, false)) {          // one-stretch mode: the stretch is finished
                            s.finishing = true;
                            closeMic(s);
                        } else if (s.cont && (inStream >= RENEW_S && s.tr.quiet() || inStream >= RENEW_MOST_S)) {
                            // 1.79: the model keeps every line and its sound for as long as a stream lasts, and hands all of them back at
                            // each pass. With no limit on how long someone speaks, a new stream begins now and then, in a pause between two
                            // sentences (after 5 minutes without one, wherever it is), so a long talk stays as quick and as small as a short one
                            show(s, engine.pass(true), true);
                            s.tr.fresh();
                            engine.begin();
                            inStream = 0;
                        }
                    }
                    continue;
                }
                if (ended) break;
            }
            if (s.cancelled) {
                engine.pass(true);          // closes the stream; nothing is shown
                return;
            }
            show(s, engine.pass(true), true);
            if (s.cont) post(speech, "end", "null");
            else post(speech, "final", s.tr.finalJson());
        } catch (Fail f) {
            if (!s.cancelled) post(speech, "error", "loadBig".equals(f.code) ? "22" : "20");          // 1.63: 22 = the bigger model couldn't start
        } catch (Throwable t) {
            if (!s.cancelled) {
                if (s.cont && s.tr.heard()) post(speech, "end", "null");
                else post(speech, "error", "20");
            }
        } finally {
            if (!s.finishing) closeMic(s);          // (the model didn't start: the microphone is let go of too)
            s.over = true;
            synchronized (lock) {
                if (cur == s) cur = null;
            }
            main.removeCallbacks(unload);
            main.postDelayed(unload, KEEP_MS);
        }
    }

    /** Hand the page what is new (see Tracker). Returns true in one-stretch mode once the stretch has finished. */
    private boolean show(Session s, List<Line> lines, boolean last) {
        List<String[]> ev = new ArrayList<>();
        boolean done = s.tr.step(lines, last, ev);
        for (String[] e : ev) post(speech, e[0], e[1]);
        return done;
    }

    /** What has been heard, turned into the page's events: each finished stretch once ("segment"), the one still being spoken as
     *  "partial" (in one-stretch mode everything so far, and the end comes as "final"). */
    static final class Tracker {
        final boolean cont;
        final Set<Long> sent = new HashSet<>();
        String partial = "";
        final StringBuilder all = new StringBuilder();

        Tracker(boolean cont) {
            this.cont = cont;
        }

        boolean heard() {
            return all.length() > 0;
        }

        /** Nothing is being spoken just now: every line so far is finished. */
        boolean quiet() {
            return partial.isEmpty();
        }

        /** A new stream of the model: its lines are numbered anew. */
        void fresh() {
            sent.clear();
            partial = "";
        }

        String finalJson() {
            return "{\"list\":" + new JSONArray().put(all.toString().trim()) + ",\"conf\":[]}";
        }

        /** Adds the events for this pass to ev; true in one-stretch mode when a stretch has just finished. */
        boolean step(List<Line> lines, boolean last, List<String[]> ev) {
            StringBuilder part = new StringBuilder();
            boolean doneOne = false;
            if (lines != null) {
                for (Line l : lines) {
                    if (l.text.isEmpty()) continue;
                    if (l.done || last) {
                        if (sent.add(l.id)) {
                            if (all.length() > 0) all.append(' ');
                            all.append(l.text);
                            if (cont) ev.add(new String[]{"segment", "{\"list\":" + new JSONArray().put(l.text) + ",\"conf\":[]}"});
                            doneOne = true;
                        }
                    } else {
                        if (part.length() > 0) part.append(' ');
                        part.append(l.text);
                    }
                }
            }
            String p = part.toString();
            if (!p.equals(partial)) {
                partial = p;
                String shown = cont ? p : (all.length() > 0 ? all + (p.isEmpty() ? "" : " " + p) : p).trim();
                if (!last && !shown.isEmpty()) ev.add(new String[]{"partial", new JSONArray().put(shown).toString()});
            }
            return !cont && doneOne && !last;
        }
    }

    private void unloadNow() {
        if (live()) return;
        Engine e = engine;
        engine = null;
        if (e != null) try { e.close(); } catch (Throwable ignored) { }
    }

    private void post(Out o, String kind, String arg) {
        main.post(() -> o.event(kind, arg));
    }

    // ---------------------------------------------------------------- the Moonshine library

    /** Calls Moonshine's own functions (ai.moonshine.voice.JNI) directly: its Transcriber class would also work, but it times
     *  its passes in whole seconds and wants AppCompat for things GymDay doesn't use. */
    static final class Moon implements Engine {
        private int h = -1, st = -1;

        @Override
        public void load(String dir) {
            load(dir, false);
        }

        @Override
        public void load(String dir, boolean big) {
            ai.moonshine.voice.JNI.ensureLibraryLoaded();
            h = ai.moonshine.voice.JNI.moonshineLoadTranscriberFromFiles(dir, big ? ai.moonshine.voice.JNI.MOONSHINE_MODEL_ARCH_MEDIUM_STREAMING : ai.moonshine.voice.JNI.MOONSHINE_MODEL_ARCH_SMALL_STREAMING, new ai.moonshine.voice.TranscriberOption[0]);
            if (h < 0) throw new IllegalStateException("Moonshine couldn't load the model (" + h + ")");
        }

        @Override
        public void context(String text, int max) {
            if (h >= 0) ai.moonshine.voice.JNI.moonshineTranscriberSetContext(h, text == null ? "" : text, max);
        }

        @Override
        public void begin() {
            if (st >= 0) ai.moonshine.voice.JNI.moonshineFreeStream(h, st);
            st = ai.moonshine.voice.JNI.moonshineCreateStream(h, 0);
            if (st < 0) throw new IllegalStateException("stream " + st);
            ai.moonshine.voice.JNI.moonshineStartStream(h, st);
        }

        @Override
        public void add(float[] pcm) {
            ai.moonshine.voice.JNI.moonshineAddAudioToStream(h, st, pcm, RATE, 0);
        }

        @Override
        public List<Line> pass(boolean last) {
            if (last) ai.moonshine.voice.JNI.moonshineStopStream(h, st);
            ai.moonshine.voice.Transcript t = ai.moonshine.voice.JNI.moonshineTranscribeStream(h, st, last ? ai.moonshine.voice.JNI.MOONSHINE_FLAG_FORCE_UPDATE : 0);
            List<Line> out = new ArrayList<>();
            if (t != null && t.lines != null) for (ai.moonshine.voice.TranscriptLine l : t.lines) out.add(new Line(l.id, l.text, l.isComplete));
            return out;
        }

        @Override
        public void close() {
            if (h >= 0) {
                if (st >= 0) ai.moonshine.voice.JNI.moonshineFreeStream(h, st);
                ai.moonshine.voice.JNI.moonshineFreeTranscriber(h);
            }
            h = -1;
            st = -1;
        }
    }
}
