package app.gymday;

import android.content.ContentValues;
import android.provider.MediaStore;
import android.app.Activity;
import android.app.KeyguardManager;
import android.content.ClipData;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.Base64;
import android.graphics.Color;
import android.view.WindowManager;
import android.view.ViewGroup;
import android.widget.FrameLayout;

import androidx.core.graphics.Insets;
import androidx.webkit.WebViewAssetLoader;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.Locale;

/**
 * GymDay – thin native shell around the HTML/JS app in assets/www.
 * Everything the web side needs from Android goes through the "Android" JS bridge:
 * persistent storage, setup photos, backup export/import, keep-awake, vibration, external links, sharing text.
 */
public class MainActivity extends Activity {

    private static final int REQ_FILE_CHOOSER = 1;
    private static final int REQ_EXPORT = 2;
    private static final int REQ_IMPORT = 3;
    private static final int REQ_HEALTH = 4;
    private static final int REQ_NOTIF = 5;
    private static final int REQ_HEALTH_WEIGHT = 6;
    private static final int REQ_HEALTH_WRITE = 7;
    private static final int REQ_HEALTH_AUTO = 9;     // 1.24: the readings for "automatic from your watch"
    private static final int REQ_VOICE = 8;
    private static final int REQ_HEALTH_EXER = 10;    // 1.28: workouts from the watch, for "forgot to log?"
    private static final int REQ_SCAN = 11;           // 1.44: GymDay's own barcode screen (ScanActivity)
    private static final int REQ_PHOTO_CAMERA = 12;   // 1.46.1: the camera permission, asked before a photo picker that offers the camera
    private static final int REQ_MIC = 13;            // 1.51: the microphone, for GymDay listening itself (Speech)
    private static final int REQ_PAGE_CAMERA = 14;    // 1.78 (88): the camera, for the page's own small view that reads a weight

    private WebView web;
    /** 1.30 (Android 16): the page sits in this frame, which keeps it clear of the status bar, the phone's own buttons, a camera
     *  cut-out and the keyboard. Android 15 and newer draw every app edge to edge; older phones are set up the same way here, so
     *  every phone behaves alike. The frame has the app's background colour, so the see-through bars show the app's colour. */
    private FrameLayout frame;
    private int barBg = 0xFF000000;

    /** What stands around the page: light, pure black (1.78, the dark theme), or the dark blue of before for someone who switched pure black off. */
    private int barColour(boolean light) {
        return light ? Tint.of(0xFFF2F6FC) : getSharedPreferences("ui", MODE_PRIVATE).getBoolean("black", true) ? 0xFF000000 : Tint.of(0xFF05080F);          // (Tint: the colour chosen in Fun mode)
    }

    /** Android's own opening screen (Android 12 and later) in the same colour, from the next opening on. */
    private void splash(boolean light) {
        if (Build.VERSION.SDK_INT < 31) return;
        boolean blue = !light && !getSharedPreferences("ui", MODE_PRIVATE).getBoolean("black", true);
        getSplashScreen().setSplashScreenTheme(light ? R.style.Theme_GymDay_Light : blue ? R.style.Theme_GymDay_Blue : 0);
    }

    /** 1.30: Android 13 and newer hand the back gesture to this (Android 16 no longer calls onBackPressed for apps made for it). */
    private Object backCb;
    private ValueCallback<Uri[]> fileCallback;
    /** Where the camera puts a photo asked for by the page (in this app's own cache, shared through FileProvider). */
    private Uri cameraShot;
    private File cameraShotFile;
    /** 1.46.1: the photo picker waiting for the answer to the camera permission. */
    private WebChromeClient.FileChooserParams pendingChooser;
    /** 1.78 (88): the page's own request for the camera, waiting for Android's answer. */
    private android.webkit.PermissionRequest pageCamera;
    /** 1.44: a scan's answer {why, code, error}, kept until the page has taken it (Android may have restarted the page meanwhile). */
    private String[] pendingScan;
    /** 1.51: GymDay listening itself (made when first needed), and what to start with once the microphone is allowed. */
    private Speech speech;
    private String speechLang, speechWords;
    private boolean speechCont;          // 1.58: keep listening until Stop or Send
    private Ears ears;                   // 1.59: GymDay's own listener (its speech model, downloaded once)
    /** 1.65: speaking (Do it for me reads its questions and answers aloud): the phone's own text-to-speech, made when first
     *  needed. ttsState: 0 not made, 1 starting, 2 ready, -1 the phone can't speak. What was asked for before it was ready waits. */
    private android.speech.tts.TextToSpeech tts;
    private volatile int ttsState;
    private String ttsWaitText, ttsWaitId;
    private final java.util.concurrent.atomic.AtomicInteger ttsN = new java.util.concurrent.atomic.AtomicInteger();
    private boolean earsWaiting;         // 1.59: the microphone was asked for on behalf of Ears
    private boolean micWanted;           // 1.59.1: the page still wants the microphone it asked for (Stop or Cancel while asked: not started)
    private String earsText;
    private int earsMax;
    private String pendingExport;
    private String pendingExportDone = "Backup saved";
    /** The screen that is open now, if any: the buttons on the workout card and the widget are handed to its page. */
    private static java.lang.ref.WeakReference<MainActivity> live = new java.lang.ref.WeakReference<>(null);
    private BotCheck bot;          // 1.62: the bot check while it is open

    static MainActivity live() {
        return live.get();
    }

    /** A card or widget button (tick, next, pause, resume, finish). False when there is no page to hand it to. */
    boolean act(String what) {
        if (web == null || !ActionReceiver.known(what)) return false;
        web.evaluateJavascript("(function(){try{return window.noteAction?String(window.noteAction('" + what + "')):'nopage'}catch(e){return 'error'}})()",
                v -> {
                    if ("\"nopage\"".equals(v)) WorkoutNotifier.openOnly(getApplicationContext());     // the page is still loading
                });
        return true;
    }

    /** 1.66: something was logged from a widget or a notification: the page adds it now (else when it next runs). */
    void logs() {
        if (web != null) web.evaluateJavascript("(function(){try{if(window.onWidgetLogs)window.onWidgetLogs()}catch(e){}})()", null);
    }

    private HealthSource health;       // Android 14+: the phone's own Health Connect; older: the Health Connect app. Made when first needed.

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        // 1.55: the page comes from https://appassets.androidplatform.net/assets/www/ (WebViewAssetLoader reads it from the APK),
        // not from file://, so the WebView needs no file access and no "universal access" for file pages any more
        // (https://developer.android.com/privacy-and-security/risks/webview-unsafe-file-inclusion). The GymDay server, Open Food
        // Facts and the rest are reached as from any https page. Nothing from the internet is ever loaded into this WebView:
        // other links open in the browser.
        s.setAllowFileAccess(false);
        s.setAllowFileAccessFromFileURLs(false);           // (the defaults since Android 4.1, said out loud)
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setAllowContentAccess(true);           // a photo picked or taken comes back as a content:// address
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);          // GymDay scales its text itself, by the phone's font size or the size picked in Settings (1.21)
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        // 1.66: the background GymDay had when it was last open, so a light GymDay doesn't start with a dark flash
        final boolean light0 = getSharedPreferences("ui", MODE_PRIVATE).getBoolean("light", false);
        barBg = barColour(light0);
        web.setBackgroundColor(barBg);
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "Android");

        final WebViewAssetLoader assets = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (!AssetRange.HOST.equals(u.getHost())) return null;           // the server and the rest of the internet, as usual
                WebResourceResponse clip = AssetRange.serve(MainActivity.this, u, request.getRequestHeaders());       // a clip, in byte ranges
                return clip != null ? clip : assets.shouldInterceptRequest(u);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if ("https".equals(u.getScheme()) && AssetRange.HOST.equals(u.getHost())) return false;
                openExternal(u);
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                return view == web && onPageGone();
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                cameraShot = null;
                // 1.46.1: the manifest has the camera permission (for ScanActivity), so the camera app is only allowed once it is
                // granted: ask first, and open the picker with the answer (onRequestPermissionsResult)
                if (cameraAsk()) {
                    pendingChooser = params;
                    requestPermissions(new String[]{android.Manifest.permission.CAMERA}, REQ_PHOTO_CAMERA);
                    return true;
                }
                return openChooser(params);
            }

            // 1.78 (88): the page shows the camera's picture itself while a weight is read. Only the app's own page, only the
            // picture (never sound), and only once Android's own camera permission is given
            @Override
            public void onPermissionRequest(final android.webkit.PermissionRequest r) {
                runOnUiThread(() -> pageCameraAsk(r));
            }

            @Override
            public void onPermissionRequestCanceled(android.webkit.PermissionRequest r) {
                if (pageCamera == r) pageCamera = null;
            }
        });

        frame = new FrameLayout(this);
        frame.setBackgroundColor(barBg);
        frame.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(frame);
        edgeToEdge();
        if (light0) {
            getWindow().getDecorView().setBackgroundColor(barBg);
            barIcons(true);
        }
        if (Build.VERSION.SDK_INT >= 33) {
            android.window.OnBackInvokedCallback cb = this::goBack;
            backCb = cb;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, cb);
        }
        web.loadUrl(AssetRange.START);
        BarcodeScan.warm(this);      // 1.44: Play services' scanner fetched ahead, for phones where GymDay's own screen can't run
        healthPrivacy(getIntent());
        if (savedInstanceState == null) joinLink(getIntent());      // not again when the screen is merely rebuilt
        if (savedInstanceState == null) daysLink(getIntent());      // 1.57: shared days
        if (savedInstanceState == null) startLink(getIntent());
        if (savedInstanceState == null) goLink(getIntent());
        if (savedInstanceState == null) shareLink(getIntent());      // v1.27: opened by "Share" from another app
        live = new java.lang.ref.WeakReference<>(this);
    }

    private boolean cameraGranted() {
        return checkSelfPermission(android.Manifest.permission.CAMERA) == android.content.pm.PackageManager.PERMISSION_GRANTED;
    }

    /** 1.78 (88): what the page may have of a request: the camera's picture and nothing else, and only GymDay's own page. */
    static boolean pictureOnly(Uri origin, String[] wants) {
        if (origin == null || !"https".equals(origin.getScheme()) || !AssetRange.HOST.equals(origin.getHost()) || wants == null || wants.length != 1) return false;
        return android.webkit.PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(wants[0]);
    }

    private void pageCameraAsk(android.webkit.PermissionRequest r) {
        if (!pictureOnly(r.getOrigin(), r.getResources())) { r.deny(); return; }
        if (cameraGranted()) { r.grant(new String[]{android.webkit.PermissionRequest.RESOURCE_VIDEO_CAPTURE}); return; }
        if (pageCamera != null) pageCamera.deny();
        pageCamera = r;
        requestPermissions(new String[]{android.Manifest.permission.CAMERA}, REQ_PAGE_CAMERA);
    }

    /** 1.46.1: true when the camera permission should be asked for before a photo picker: not granted yet and a camera app is
     *  there (Android refuses ACTION_IMAGE_CAPTURE to an app that declares CAMERA without having it). */
    private boolean cameraAsk() {
        if (cameraGranted()) return false;
        return new Intent(MediaStore.ACTION_IMAGE_CAPTURE).resolveActivity(getPackageManager()) != null;
    }

    /** The photo picker for the page: <input capture> goes straight to the camera (a packet's label); otherwise the gallery,
     *  with the camera offered too (only when GymDay may use it). False when nothing could be opened. */
    private boolean openChooser(WebChromeClient.FileChooserParams params) {
        cameraShot = null;
        Intent camera = cameraGranted() ? cameraIntent() : null;
        if (params != null && params.isCaptureEnabled() && camera != null) {
            try {
                startActivityForResult(camera, REQ_FILE_CHOOSER);
                return true;
            } catch (Exception e) {
                cameraShot = null;
            }
        }
        Intent i = new Intent(Intent.ACTION_GET_CONTENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("image/*");
        boolean many = params != null && params.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE;
        if (many) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        Intent chooser = Intent.createChooser(i, "Choose a photo");
        // several photos (v1.12: a meal, a packet's front and back): picked together from the gallery, or taken one at a time
        if (camera != null) chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{camera});
        try {
            startActivityForResult(chooser, REQ_FILE_CHOOSER);
        } catch (Exception e) {
            fileCallback = null;
            cameraShot = null;
            return false;
        }
        return true;
    }

    /** A camera app that saves its photo where the page can read it; null when the phone has no camera app. */
    private Intent cameraIntent() {
        try {
            File dir = new File(getCacheDir(), "camera");
            if (!dir.isDirectory() && !dir.mkdirs()) return null;
            File[] old = dir.listFiles();          // only the latest photo is ever needed
            if (old != null) for (File f : old) if (f.lastModified() < System.currentTimeMillis() - 3600_000L) //noinspection ResultOfMethodCallIgnored
                f.delete();
            cameraShotFile = new File(dir, "shot-" + System.currentTimeMillis() + ".jpg");
            cameraShot = androidx.core.content.FileProvider.getUriForFile(this, getPackageName() + ".files", cameraShotFile);
            Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            i.putExtra(MediaStore.EXTRA_OUTPUT, cameraShot);
            i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri("photo", cameraShot));
            return i.resolveActivity(getPackageManager()) != null ? i : null;
        } catch (Exception e) {
            cameraShot = null;
            return null;
        }
    }

    /** Edge to edge on every Android version, with the page padded clear of the bars, a cut-out and the keyboard (in place of the
     *  window resizing for the keyboard, which edge-to-edge windows no longer do). */
    private void edgeToEdge() {
        try {
            android.view.Window w = getWindow();
            WindowCompat.setDecorFitsSystemWindows(w, false);
            if (Build.VERSION.SDK_INT < 35) {          // Android 15+ ignores bar colours: the bars are see-through there already
                //noinspection deprecation
                w.setStatusBarColor(Color.TRANSPARENT);
                //noinspection deprecation
                w.setNavigationBarColor(Color.TRANSPARENT);
            }
            if (Build.VERSION.SDK_INT >= 29) {         // no grey veil behind the three-button bar: the frame's colour shows instead
                w.setNavigationBarContrastEnforced(false);
                w.setStatusBarContrastEnforced(false);
            }
            if (Build.VERSION.SDK_INT >= 28) {
                WindowManager.LayoutParams lp = w.getAttributes();
                lp.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30 ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                        : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                w.setAttributes(lp);
            }
        } catch (Throwable ignored) {
        }
        ViewCompat.setOnApplyWindowInsetsListener(frame, (v, insets) -> {
            int[] pad = padFor(insets);
            v.setPadding(pad[0], pad[1], pad[2], pad[3]);
            return WindowInsetsCompat.CONSUMED;
        });
        barIcons(false);
    }

    /** left, top, right, bottom: the bars and a cut-out on every side, and at the bottom whichever is taller, the button bar or the keyboard. */
    static int[] padFor(WindowInsetsCompat insets) {
        Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
        Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
        return new int[]{bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom)};
    }

    /** Dark icons on the bars for the Light look, light icons for the Dark look. */
    private void barIcons(boolean light) {
        try {
            WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
            c.setAppearanceLightStatusBars(light);
            c.setAppearanceLightNavigationBars(light);
        } catch (Throwable ignored) {
        }
    }

    /** Back (button or gesture): the page goes back first (it closes a sheet or a screen); when it has nothing to close, GymDay goes to the background. */
    void goBack() {
        if (web == null) {
            moveTaskToBack(true);
            return;
        }
        web.evaluateJavascript(
                "(function(){try{return window.appBack?String(window.appBack()):'false'}catch(e){return 'false'}})()",
                value -> {
                    if (!"\"true\"".equals(value)) moveTaskToBack(true);
                });
    }

    @Override
    protected void onDestroy() {
        if (bot != null) {
            bot.close();
            bot = null;
        }
        if (speech != null) speech.stop(true);
        if (ears != null) ears.release();
        if (tts != null) { try { tts.shutdown(); } catch (Exception e) { /* gone */ } tts = null; ttsState = 0; }
        if (live.get() == this) live = new java.lang.ref.WeakReference<>(null);
        if (Build.VERSION.SDK_INT >= 33 && backCb != null) {
            try {
                getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback((android.window.OnBackInvokedCallback) backCb);
            } catch (Throwable ignored) {
            }
        }
        try {       // the page goes with this screen, so the card's buttons would do nothing: offer "tap to open" instead
            if (!isChangingConfigurations()) WorkoutNotifier.openOnly(getApplicationContext());
        } catch (Throwable ignored) {
        }
        super.onDestroy();
        letGo(web, false);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        healthPrivacy(intent);
        joinLink(intent);
        daysLink(intent);
        workinLink(intent);
        startLink(intent);
        goLink(intent);
        shareLink(intent);
    }

    /** v1.27 Share to GymDay: photos shared from the gallery or another app (up to 4), made smaller on a background thread and
     *  kept until the page asks for them (sharedPhotos()); the page then opens them as a meal photo. */
    private String shared = "";
    /** 1.77: when each of them was taken (ms, 0: not known), in the same order, as a JSON list. */
    private String sharedAt = "";

    private void shareLink(Intent intent) {
        try {
            if (intent == null) return;
            String a = intent.getAction();
            if (!Intent.ACTION_SEND.equals(a) && !Intent.ACTION_SEND_MULTIPLE.equals(a)) return;
            if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
            String type = intent.getType();
            if (type == null || !type.startsWith("image/")) return;
            final ArrayList<Uri> uris = new ArrayList<>();
            if (Intent.ACTION_SEND.equals(a)) {
                Uri u = intent.getParcelableExtra(Intent.EXTRA_STREAM);
                if (u != null) uris.add(u);
            } else {
                ArrayList<Uri> l = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                if (l != null) uris.addAll(l);
            }
            ClipData cd = intent.getClipData();
            if (uris.isEmpty() && cd != null) for (int i = 0; i < cd.getItemCount() && i < 4; i++) {
                Uri u = cd.getItemAt(i).getUri();
                if (u != null) uris.add(u);
            }
            if (uris.isEmpty()) return;
            new Thread(() -> {
                JSONArray out = new JSONArray(), at = new JSONArray();
                for (int i = 0; i < uris.size() && out.length() < 4; i++) {
                    if (ownProvider(uris.get(i))) continue;          // 1.62: never one of GymDay's own providers, whatever its name
                    String d = SharedPhoto.dataUrl(getContentResolver(), uris.get(i), 1600, getPackageName());
                    if (d != null) {
                        out.put(d);
                        at.put(SharedPhoto.takenAt(getContentResolver(), uris.get(i), getPackageName()));          // 1.77
                    }
                }
                runOnUiThread(() -> {
                    if (out.length() == 0) {
                        if (web != null) toast("That picture couldn't be opened");
                        return;
                    }
                    shared = out.toString();
                    sharedAt = at.toString();
                    if (web != null) web.evaluateJavascript("window.onSharedPhotos&&window.onSharedPhotos()", null);
                });
            }).start();
        } catch (Exception ignored) {
        }
    }

    /** 1.62: true when an address names a content provider that belongs to GymDay itself (asked of the system, so a
     *  provider whose name does not start with the package name is caught too). */
    boolean ownProvider(Uri u) {
        try {
            String a = SharedPhoto.bareAuthority(u);
            if (a.isEmpty()) return false;
            android.content.pm.ProviderInfo pi = getPackageManager().resolveContentProvider(a, 0);
            return pi != null && getPackageName().equals(pi.packageName);
        } catch (Exception e) {
            return true;          // when in doubt, not read
        }
    }

    static final String ACTION_START = "app.gymday.START";
    private String startDay = "";

    /** 1.62 (29): the first run of 6 to 10 digits in a text (spaces or dashes between them allowed), as digits only; "" if none. */
    static String codeOf(String text) {
        if (text == null) return "";
        String t = text.length() > 200 ? text.substring(0, 200) : text;
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("\\d(?:[ -]?\\d){5,9}(?!\\d)").matcher(t);
        while (m.find()) {
            if (m.start() > 0 && Character.isDigit(t.charAt(m.start() - 1))) continue;
            String d = m.group().replaceAll("\\D", "");
            if (d.length() >= 6 && d.length() <= 10) return d;
        }
        return "";
    }

    /** 1.62 (B4): the spreadsheet to share, in cache/exports/, with every older export there deleted first. */
    static File exportFile(File cacheDir, String name, String text) throws java.io.IOException {
        File dir = new File(cacheDir, "exports");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new java.io.IOException("no exports folder");
        File[] old = dir.listFiles();
        if (old != null) for (File o : old) //noinspection ResultOfMethodCallIgnored
            o.delete();
        File f = new File(dir, name);
        try (OutputStream os = new FileOutputStream(f)) {
            os.write(text.getBytes(StandardCharsets.UTF_8));
        }
        return f;
    }

    /** 1.62 (B4): a secret made once on this phone. GymDay's own widgets put it in their Start button, so another app can't open a
     *  chosen day ready to start. ("today" without it is the app icon's own shortcut: it only opens today's day, ready to start.) */
    static String widgetToken(android.content.Context c) {
        SharedPreferences p = c.getSharedPreferences("gymday_widget", MODE_PRIVATE);
        String t = p.getString("tok", "");
        if (t == null || t.length() < 32) {
            byte[] b = new byte[16];
            new java.security.SecureRandom().nextBytes(b);
            StringBuilder sb = new StringBuilder();
            for (byte x : b) sb.append(String.format(Locale.ROOT, "%02x", x));
            t = sb.toString();
            p.edit().putString("tok", t).apply();
        }
        return t;
    }

    /** The widget's Start button: hand the day to the page ("-" = just the list of days), or keep it until the page asks. */
    private void startLink(Intent intent) {
        try {
            if (intent == null || !ACTION_START.equals(intent.getAction())) return;
            if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;     // reopened from the recent-apps list, not from the widget
            String id = intent.getStringExtra("day");
            id = id == null ? "" : id.replaceAll("[^A-Za-z0-9_-]", "");
            if (id.isEmpty() || id.length() > 40) id = "-";
            boolean own = widgetToken(this).equals(intent.getStringExtra("tok"));
            if (!own && !"today".equals(id) && !"-".equals(id)) return;          // a chosen day only from GymDay's own widget
            startDay = id;
            if (web != null) web.evaluateJavascript("window.onWidgetStart&&(window.onWidgetStart(" + JSONObject.quote("-".equals(id) ? "" : id) + "),window.Android.pendingStart())", null);
        } catch (Exception ignored) {
        }
    }

    static final String ACTION_GO = "app.gymday.GO";
    private String goTo = "";

    /** A long-press shortcut on the app icon ("Log body weight", "Add food"): hand the screen to the page, or keep it until the page asks. */
    private void goLink(Intent intent) {
        try {
            if (intent == null || !ACTION_GO.equals(intent.getAction())) return;
            if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
            String to = intent.getStringExtra("to");
            if (!"weight".equals(to) && !"food".equals(to) && !"foodtab".equals(to) && !"supps".equals(to) && !"mealphoto".equals(to)
                    && !"recovery".equals(to) && !"waitread".equals(to) && !(to != null && to.matches("bell|days|workin|finish|workout|saved|still|today|(chat|club):[0-9a-f-]{36}"))) return;      // v1.20: the Food widget, reminders; 1.28: the Meal photo tile; 1.61: the Recovery widget; 1.78: a meal photo that was read, notifications from clubs
            if ("finish".equals(to) && !widgetToken(this).equals(intent.getStringExtra("tok"))) return;          // 1.80: only GymDay's own card and widget finish a workout
            goTo = to;
            if (web != null) web.evaluateJavascript("window.onShortcut&&(window.onShortcut(" + JSONObject.quote(to) + "),window.Android.pendingGo())", null);
        } catch (Exception ignored) {
        }
    }

    /** Health Connect's "how does this app use my data" link opens the app; show the explanation. */
    private String joinCode = "";

    /** Opened through an invite link (gymday://join/CODE): hand the code to the page, or keep it until the page asks. */
    private void joinLink(Intent intent) {
        try {
            Uri u = intent == null ? null : intent.getData();
            if (u == null || !Intent.ACTION_VIEW.equals(intent.getAction()) || !"gymday".equals(u.getScheme()) || !"join".equals(u.getHost())) return;
            String code = u.getLastPathSegment();
            if (code == null) return;
            code = code.replaceAll("[^A-Za-z0-9]", "");
            if (code.length() < 4 || code.length() > 12) return;
            joinCode = code;
            if (web != null) web.evaluateJavascript("window.onJoinLink&&(window.onJoinLink('" + code + "'),window.Android.pendingJoin())", null);
        } catch (Exception ignored) {
        }
    }

    /** 1.77: opened through "Tell Ravi" (gymday://workin): the page goes to Today and looks for the question at once. */
    private void workinLink(Intent intent) {
        try {
            Uri u = intent == null ? null : intent.getData();
            if (u == null || !Intent.ACTION_VIEW.equals(intent.getAction()) || !"gymday".equals(u.getScheme()) || !"workin".equals(u.getHost())) return;
            if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;      // reopened from the recent-apps list: not again
            if (web != null) web.evaluateJavascript("window.onWorkinLink&&window.onWorkinLink()", null);
        } catch (Exception ignored) {
        }
    }

    private String daysCode = "";

    /** 1.57: opened through a link to shared days (gymday://days/CODE): hand the code to the page, or keep it until the page asks. */
    private void daysLink(Intent intent) {
        try {
            Uri u = intent == null ? null : intent.getData();
            if (u == null || !Intent.ACTION_VIEW.equals(intent.getAction()) || !"gymday".equals(u.getScheme()) || !"days".equals(u.getHost())) return;
            if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;      // reopened from the recent-apps list: not again
            String code = u.getLastPathSegment();
            if (code == null) return;
            code = code.replaceAll("[^A-Za-z0-9]", "");
            if (code.length() < 6 || code.length() > 12) return;
            daysCode = code;
            if (web != null) web.evaluateJavascript("window.onDaysLink&&(window.onDaysLink('" + code + "'),window.Android.pendingDays())", null);
        } catch (Exception ignored) {
        }
    }

    private void healthPrivacy(Intent intent) {
        String a = intent == null ? null : intent.getAction();
        if ("android.intent.action.VIEW_PERMISSION_USAGE".equals(a) || "androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE".equals(a)) {
            web.postDelayed(() -> web.evaluateJavascript("window.showHealthPrivacy&&window.showHealthPrivacy()", null), 900);
        }
    }

    private HealthSource health() {
        if (health == null) {
            try {
                health = Build.VERSION.SDK_INT >= 34 ? new HealthBridge(this) : new HealthCompat(this);
            } catch (Throwable t) {
                return null;
            }
        }
        return health;
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_HEALTH) {
            HealthSource h = health();
            boolean ok = h != null && h.granted();
            web.evaluateJavascript("window.onHealthPerm&&window.onHealthPerm(" + ok + ")", null);
        } else if (requestCode == REQ_HEALTH_WEIGHT) {
            HealthSource h = health();
            boolean ok = h != null && h.has(HealthBridge.WEIGHT);
            web.evaluateJavascript("window.onHealthWeightPerm&&window.onHealthWeightPerm(" + ok + ")", null);
        } else if (requestCode == REQ_HEALTH_WRITE) {
            HealthSource h = health();
            boolean ok = h != null && h.has(HealthBridge.WRITE);
            web.evaluateJavascript("window.onHealthWritePerm&&window.onHealthWritePerm(" + ok + ")", null);
        } else if (requestCode == REQ_HEALTH_AUTO) {
            web.evaluateJavascript("window.onHealthAutoPerm&&window.onHealthAutoPerm(" + JSONObject.quote(autoPerms()) + ")", null);
        } else if (requestCode == REQ_HEALTH_EXER) {
            HealthSource h = health();
            boolean ok = h != null && h.has(HealthBridge.EXER);
            web.evaluateJavascript("window.onHealthExerPerm&&window.onHealthExerPerm(" + ok + ")", null);
        } else if (requestCode == REQ_NOTIF) {
            // 1.73: an empty answer is no answer (a second tap while the phone's question is open, or it was put away): the page looks again when the app comes back
            if (grantResults.length == 0 && notifFrom != 0) return;
            boolean on = WorkoutNotifier.allowed(this);
            long took = notifFrom == 0 ? Long.MAX_VALUE : android.os.SystemClock.elapsedRealtime() - notifFrom;
            notifFrom = 0;
            // 1.73: a no within a second that nobody can have tapped, and Android won't ask again: the phone's own page for it opens instead
            boolean settings = !on && took < 1000 && !shouldShowRequestPermissionRationale("android.permission.POST_NOTIFICATIONS");
            if (settings) notifPage();
            web.evaluateJavascript("window.onNotifPerm&&window.onNotifPerm(" + on + "," + (settings ? "'settings'" : "'ask'") + ")", null);
        } else if (requestCode == REQ_MIC) {
            // 1.51: allowed → start listening as asked; refused → the page hears "error" 9 (insufficient permissions)
            boolean e = earsWaiting, want = micWanted;
            earsWaiting = false;
            micWanted = false;
            if (!want) return;          // 1.59.1: the page stopped or cancelled while Android asked: nothing starts
            if (!micGranted()) speechEvent("error", "9");
            else if (e) ears().start(earsText, earsMax, speechCont);
            else speechStart(speechLang, speechWords, speechCont);
        } else if (requestCode == REQ_PAGE_CAMERA) {
            android.webkit.PermissionRequest r = pageCamera;          // 1.78 (88)
            pageCamera = null;
            if (r == null) return;
            if (cameraGranted()) r.grant(new String[]{android.webkit.PermissionRequest.RESOURCE_VIDEO_CAPTURE});
            else r.deny();
        } else if (requestCode == REQ_PHOTO_CAMERA) {
            // 1.46.1: the answer for the photo picker that was waiting; without the camera the gallery opens
            WebChromeClient.FileChooserParams params = pendingChooser;
            pendingChooser = null;
            if (fileCallback == null) return;
            if (!cameraGranted() && params != null && params.isCaptureEnabled())
                toast("No camera for GymDay: pick a photo instead, or allow the camera in Settings → Apps → GymDay → Permissions");
            if (openChooser(params)) return;
            fileCallback.onReceiveValue(null);
            fileCallback = null;
        }
    }

    /** 1.73: when notifTurnOn asked (elapsedRealtime), 0 = it didn't. */
    private long notifFrom = 0;

    /** The phone's own page for GymDay's notifications. */
    private void notifPage() {
        try {
            Intent i = new Intent("android.settings.APP_NOTIFICATION_SETTINGS");
            i.putExtra("android.provider.extra.APP_PACKAGE", getPackageName());
            startActivity(i);
        } catch (Exception e) {
            toast("Open the phone's Settings, then Apps, GymDay, Notifications");
        }
    }

    private boolean micGranted() {
        return checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) == android.content.pm.PackageManager.PERMISSION_GRANTED;
    }

    /** 1.51: what Speech hears, handed to the page: window.onSpeech(kind, arg) (arg is JSON or null). */
    private void speechEvent(String kind, String arg) {
        if (web != null) web.evaluateJavascript("window.onSpeech&&window.onSpeech(" + JSONObject.quote(kind) + "," + (arg == null ? "null" : arg) + ")", null);
    }

    /** 1.65: the phone's text-to-speech, started the first time it is wanted (on the UI thread). */
    private void ttsInit() {
        if (ttsState != 0) return;
        ttsState = 1;
        try {
            // (posted, never run at once: the answer can come while the constructor is still running, before tts is set)
            final android.os.Handler h = new android.os.Handler(android.os.Looper.getMainLooper());
            tts = new android.speech.tts.TextToSpeech(getApplicationContext(), status -> h.post(() -> {
                if (tts == null) return;
                if (status != android.speech.tts.TextToSpeech.SUCCESS) { ttsState = -1; if (ttsWaitId != null) { String id = ttsWaitId; ttsWaitText = null; ttsWaitId = null; speakEvent("error", id); } return; }
                try {
                    java.util.Locale in = new java.util.Locale("en", "IN");
                    tts.setLanguage(tts.isLanguageAvailable(in) >= android.speech.tts.TextToSpeech.LANG_AVAILABLE ? in : java.util.Locale.ENGLISH);
                } catch (Exception e) { /* the phone's own voice */ }
                tts.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener() {
                    @Override public void onStart(String id) { }
                    @Override public void onDone(String id) { runOnUiThread(() -> speakEvent("done", id)); }
                    @Override public void onError(String id) { runOnUiThread(() -> speakEvent("error", id)); }
                    @Override public void onStop(String id, boolean interrupted) { runOnUiThread(() -> speakEvent("stopped", id)); }
                });
                ttsState = 2;
                if (ttsWaitId != null) { String t = ttsWaitText, id = ttsWaitId; ttsWaitText = null; ttsWaitId = null; ttsSay(t, id); }
            }));
        } catch (Exception e) { ttsState = -1; tts = null; }
    }

    private void ttsSay(String text, String id) {
        if (tts == null) { speakEvent("error", id); return; }
        Bundle b = new Bundle();
        b.putInt(android.speech.tts.TextToSpeech.Engine.KEY_PARAM_STREAM, android.media.AudioManager.STREAM_MUSIC);
        if (tts.speak(text, android.speech.tts.TextToSpeech.QUEUE_FLUSH, b, id) != android.speech.tts.TextToSpeech.SUCCESS) speakEvent("error", id);
    }

    private void speakEvent(String kind, String id) {
        if (web != null) web.evaluateJavascript("window.onSpeak&&window.onSpeak(" + JSONObject.quote(kind) + "," + JSONObject.quote(id == null ? "" : id) + ")", null);
    }

    /** 1.59: GymDay's own listener; what it hears goes to the page as the phone's speech service's does (speechEvent). */
    private Ears ears() {
        if (ears == null) ears = Ears.get(this, this::speechEvent, this::earsEvent);
        return ears;
    }

    /** 1.59: the voice model's download news: window.onEars(kind, arg) (arg is JSON or null). */
    private void earsEvent(String kind, String arg) {
        if (web != null) web.evaluateJavascript("window.onEars&&window.onEars(" + JSONObject.quote(kind) + "," + (arg == null ? "null" : arg) + ")", null);
    }

    /** 1.51: starts listening in lang (en-IN, hi-IN, ta-IN), leaning towards the words of the JSON list (Android 13+).
     *  1.58: cont = keep listening until the page says stop. */
    private void speechStart(String lang, String words, boolean cont) {
        JSONArray w = null;
        try {
            if (words != null && !words.isEmpty()) w = new JSONArray(words);
        } catch (Exception ignored) {
        }
        if (speech == null) speech = new Speech(this, this::speechEvent);
        speech.start(lang, w, cont);
    }

    private void openExternal(Uri u) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, u);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Exception ignored) {
        }
    }

    /** Android 12 and older only. Android 13 and newer (Android 16's back gesture included) use the callback set in onCreate,
     *  which the manifest turns on, so this is never the path there. */
    @SuppressWarnings("deprecation")
    @android.annotation.SuppressLint("GestureBackNavigation")
    @Override
    public void onBackPressed() {
        goBack();
    }


    /** 1.78: GymDay is on the screen, and the page that is there (WaitJob wakes it). */
    static volatile boolean shown;
    private static java.lang.ref.WeakReference<MainActivity> here = new java.lang.ref.WeakReference<>(null);

    /** Runs a line in the page of a GymDay that is open behind another app; false when there is none. */
    static boolean wake(String js) {
        MainActivity a = here.get();
        if (a == null || a.isFinishing() || a.isDestroyed() || a.web == null) return false;
        a.runOnUiThread(() -> a.web.evaluateJavascript(js, null));
        return true;
    }

    @Override
    protected void onStart() {
        super.onStart();
        shown = true;
        here = new java.lang.ref.WeakReference<>(this);
        if (pageGone) {
            pageGone = false;
            recreate();
        }
    }

    private static long goneAt;          // when the page's own process ended the last time (ms since the phone was started)
    private boolean pageGone;            // it ended behind other apps: the page starts again when GymDay is looked at

    /**
     * 1.78: the page runs in a process of its own. When the phone takes that back for its memory, or it breaks, Android closes the whole app, unless
     * the app looks after it. Nothing is lost (the log is written at every change), so the page simply starts again: at once, or, behind other apps,
     * when GymDay is looked at. Twice within 20 seconds is left to Android, so that a page that can't start isn't started for ever.
     */
    private boolean onPageGone() {
        if (isDestroyed() || isFinishing()) {          // the page of a screen that has been closed or made again: it is asked as well, and only has to go
            letGo(web, true);
            return true;
        }
        long now = android.os.SystemClock.elapsedRealtime();
        if (goneAt > 0 && now - goneAt < 20000) return false;
        goneAt = now;
        if (live.get() == this) live = new java.lang.ref.WeakReference<>(null);          // (the widgets and the workout card have no page to talk to until then)
        try {
            if (frame != null) frame.removeView(web);
            web.destroy();
        } catch (Throwable ignored) {
        }
        if (shown) {
            recreate();
            return true;
        }
        pageGone = true;
        try {
            WorkoutNotifier.openOnly(getApplicationContext());
        } catch (Throwable ignored) {
        }
        return true;
    }

    /**
     * 1.78: the page of a screen that is closed, or made again because something about the phone changed (its language, its text size, the colours that
     * come with a new wallpaper), goes as well. Until now it stayed on, unseen, beside the new one, with its clocks running and its hands on the same log.
     * What it was still writing is written first: a page does one thing after the other, so an answer to "1" means that everything before it is done.
     */
    private static void letGo(WebView old, boolean now) {
        if (old == null) return;
        final boolean[] over = {false};
        Runnable go = () -> {
            if (over[0]) return;
            over[0] = true;
            try {
                if (old.getParent() instanceof ViewGroup) ((ViewGroup) old.getParent()).removeView(old);
                old.destroy();
            } catch (Throwable ignored) {
            }
        };
        if (now) {
            go.run();
            return;
        }
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(go, 4000);          // (a page that doesn't answer goes too)
        try {
            old.evaluateJavascript("1", v -> go.run());
        } catch (Throwable e) {
            go.run();
        }
    }

    @Override
    protected void onStop() {
        super.onStop();
        shown = false;
        TextRead.close();          // 1.78: the text reader's memory; it is made again when a photo is read
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (speech != null) speech.stop(false);      // 1.51: listening stops when GymDay leaves the screen
        if (ears != null) ears.stop(false);          // 1.59: and so does GymDay's own listener
        web.evaluateJavascript("window.appPause&&window.appPause()", null);
    }

    /** 1.59: Android is short of memory: GymDay's voice model gives its memory back when it isn't listening. */
    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        if (ears != null && level >= TRIM_MEMORY_BACKGROUND) ears.trim();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.evaluateJavascript("window.appResume&&window.appResume()", null);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_SCAN) {
            // 1.44: GymDay's own scanner; when it couldn't run (no permission, no camera, failed), Play services' scanner instead
            String why = data == null ? "" : data.getStringExtra(ScanActivity.WHY);
            String code = data == null ? null : data.getStringExtra(ScanActivity.CODE);
            String err = data == null ? null : data.getStringExtra(ScanActivity.ERR);
            if (code == null && err == null) err = "cancelled";
            if ("no_permission".equals(err) || "no_camera".equals(err) || "failed".equals(err)) googleScan(why);
            else deliverScan(why, code, err);
            return;
        }
        if ((requestCode == REQ_HEALTH || requestCode == REQ_HEALTH_WEIGHT || requestCode == REQ_HEALTH_WRITE || requestCode == REQ_HEALTH_AUTO || requestCode == REQ_HEALTH_EXER) && health instanceof HealthCompat) {
            // Android 13 and older: the answer from Health Connect's own "allow" screen
            final HealthCompat hc = (HealthCompat) health;
            final int req = requestCode;
            hc.afterRequest(resultCode, data, () -> {
                if (req == REQ_HEALTH_AUTO) {
                    final String p = autoPerms();
                    runOnUiThread(() -> web.evaluateJavascript("window.onHealthAutoPerm&&window.onHealthAutoPerm(" + JSONObject.quote(p) + ")", null));
                    return;
                }
                final boolean ok = req == REQ_HEALTH_WEIGHT ? hc.has(HealthBridge.WEIGHT) : req == REQ_HEALTH_WRITE ? hc.has(HealthBridge.WRITE) : req == REQ_HEALTH_EXER ? hc.has(HealthBridge.EXER) : hc.granted();
                final String fn = req == REQ_HEALTH_WEIGHT ? "onHealthWeightPerm" : req == REQ_HEALTH_WRITE ? "onHealthWritePerm" : req == REQ_HEALTH_EXER ? "onHealthExerPerm" : "onHealthPerm";
                runOnUiThread(() -> web.evaluateJavascript("window." + fn + "&&window." + fn + "(" + ok + ")", null));
            });
            return;
        }
        if (requestCode == REQ_FILE_CHOOSER) {
            Uri[] result = null;
            boolean fromCamera = cameraShot != null && resultCode == RESULT_OK && (data == null || (data.getData() == null && data.getClipData() == null));
            if (fromCamera && cameraShotFile != null && cameraShotFile.length() > 0) {
                result = new Uri[]{cameraShot};
            } else if (resultCode == RESULT_OK && data != null) {
                ArrayList<Uri> uris = new ArrayList<>();
                ClipData clip = data.getClipData();
                if (clip != null) {
                    for (int i = 0; i < clip.getItemCount(); i++) uris.add(clip.getItemAt(i).getUri());
                } else if (data.getData() != null) {
                    uris.add(data.getData());
                }
                if (!uris.isEmpty()) result = uris.toArray(new Uri[0]);
            }
            final ValueCallback<Uri[]> cb = fileCallback;
            fileCallback = null;
            cameraShot = null;
            if (cb == null) return;
            if (!fromCamera && result != null) {          // 1.71: HEIC photos, which the page cannot open, as JPEGs; the others as they are
                final Uri[] picked = result;
                new Thread(() -> {
                    final Uri[] plain = PickedPhoto.plain(getApplicationContext(), picked);
                    runOnUiThread(() -> cb.onReceiveValue(plain));
                }, "gymday-photos").start();
            } else {
                cb.onReceiveValue(result);
            }
        } else if (requestCode == REQ_EXPORT) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null && pendingExport != null) {
                try (OutputStream os = getContentResolver().openOutputStream(data.getData())) {
                    os.write(pendingExport.getBytes(StandardCharsets.UTF_8));
                    toast(pendingExportDone);
                } catch (Exception e) {
                    toast("Could not save the file");
                }
            }
            pendingExport = null;
        } else if (requestCode == REQ_VOICE) {
            // v1.20: what the speech recogniser heard, best guess first (or nothing, when it was cancelled)
            JSONArray heard = new JSONArray();
            if (resultCode == RESULT_OK && data != null) {
                ArrayList<String> r = data.getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS);
                if (r != null) for (String x : r) heard.put(x);
            }
            web.evaluateJavascript("window.onVoice&&window.onVoice(" + heard + "," + JSONObject.quote(resultCode == RESULT_OK ? "ok" : "cancel") + ")", null);
        } else if (requestCode == REQ_IMPORT) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                try (InputStream is = getContentResolver().openInputStream(data.getData())) {
                    String json = readAll(is);
                    web.evaluateJavascript("window.onBackupImported&&window.onBackupImported(" + JSONObject.quote(json) + ")", null);
                } catch (Exception e) {
                    toast("Could not read that file");
                }
            }
        }
    }

    /** 1.44: Play services' scanner screen (no camera permission needed). */
    private void googleScan(String why) {
        BarcodeScan.start(this, (code, err) -> deliverScan(why, code, err));
    }

    /** 1.44: a scan's answer to the page, window.onBarcode(why, code, error); kept in pendingScan until the page has it
     *  (takeScan() hands it over when the page was restarted while the camera was open). */
    private void deliverScan(String why, String code, String err) {
        pendingScan = new String[]{why == null ? "" : why, code, err};
        if (web == null) return;
        web.evaluateJavascript("(window.onBarcode&&window.onBarcode(" + JSONObject.quote(why == null ? "" : why) + ","
                + (code == null ? "null" : JSONObject.quote(code)) + "," + (err == null ? "null" : JSONObject.quote(err)) + "),!!window.onBarcode)", v -> {
            if ("true".equals(v)) pendingScan = null;
        });
    }

    /** Which of the readings for "automatic from your watch" may be read now, as JSON: {"steps":true,"sleep":false,…}. Not on the main thread on Android 13 and older. */
    private String autoPerms() {
        try {
            HealthSource h = health();
            boolean on = h != null && h.available();
            JSONObject o = HealthDay.perms(on ? h.allowed(HealthBridge.AUTO) : null);
            o.put("exer", on && h.has(HealthBridge.EXER));          // 1.78: workouts and how far, for "Bring in my workouts"
            o.put("dist", on && h.has(HealthBridge.DIST));
            return o.toString();
        } catch (Throwable t) {
            return "{}";
        }
    }

    private void healthAnswer(String key, String json) {
        runOnUiThread(() -> web.evaluateJavascript("window.onHealthData&&window.onHealthData(" + JSONObject.quote(key) + "," + JSONObject.quote(json) + ")", null));
    }

    private void toast(String msg) {
        web.evaluateJavascript("window.toast&&window.toast(" + JSONObject.quote(msg) + ")", null);
    }

    // ---------- helpers ----------

    private File dataFile() {
        return new File(getFilesDir(), "gymday-data.json");
    }

    /** 1.78: what changed since the last whole write of the log, one line a save (store.js). */
    private File logFile() {
        return new File(getFilesDir(), "gymday-log.txt");
    }

    private File metaFile() {
        return new File(getFilesDir(), "gymday-meta.json");
    }

    private File photoDir() {
        File d = new File(getFilesDir(), "photos");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    private static String safeId(String id) {
        return id == null ? "x" : id.replaceAll("[^A-Za-z0-9_-]", "");
    }

    private static String readAll(InputStream is) throws Exception {
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
        return new String(bo.toByteArray(), StandardCharsets.UTF_8);
    }

    private static byte[] readBytes(File f) throws Exception {
        try (FileInputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
            return bo.toByteArray();
        }
    }

    /** 1.78: the waits for the disk after a line of changes (Bridge.logAppend). */
    private static final java.util.concurrent.ExecutorService DISK = java.util.concurrent.Executors.newSingleThreadExecutor();

    private static void writeAtomic(File target, byte[] bytes) throws Exception {
        File tmp = new File(target.getParentFile(), target.getName() + ".tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(bytes);
            out.getFD().sync();
        }
        if (!tmp.renameTo(target)) {
            target.delete();
            tmp.renameTo(target);
        }
    }

    // ---------- JS bridge ----------

    class Bridge {

        @JavascriptInterface
        public String platform() {
            return "android";
        }

        /** 1.62 (29): "Paste code" on the sign-in code screen: the digits of the clipboard's text, only when they look like a sign-in
         *  code (6 to 10 digits, spaces or dashes between them allowed); otherwise "". Nothing else on the clipboard reaches the page. */
        /** 1.62: the bot check, in a WebView of its own with no bridge (BotCheck). True when it opened; the answer comes
         *  to window.onBotCheck as {token}, {error} or {cancelled}. */
        @JavascriptInterface
        public boolean botCheck(String key) {
            if (!BotCheck.keyOk(key) || !BotCheck.supported()) return false;
            runOnUiThread(() -> {
                if (bot != null) bot.close();
                bot = BotCheck.show(MainActivity.this, key, json -> {
                    bot = null;
                    if (web != null) web.evaluateJavascript("window.onBotCheck&&window.onBotCheck(" + json + ")", null);
                });
                if (bot == null && web != null) web.evaluateJavascript("window.onBotCheck&&window.onBotCheck(" + BotCheck.ERROR + ")", null);
            });
            return true;
        }

        /** The page stopped waiting for the check: close it without an answer. */
        @JavascriptInterface
        public void botCheckClose() {
            runOnUiThread(() -> {
                if (bot != null) {
                    bot.close();
                    bot = null;
                }
            });
        }

        @JavascriptInterface
        public String clipCode() {
            final String[] out = {""};
            final java.util.concurrent.CountDownLatch done = new java.util.concurrent.CountDownLatch(1);
            runOnUiThread(() -> {
                try {
                    android.content.ClipboardManager cm = (android.content.ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                    ClipData cd = cm == null ? null : cm.getPrimaryClip();
                    if (cd != null && cd.getItemCount() > 0) {
                        CharSequence t = cd.getItemAt(0).coerceToText(MainActivity.this);
                        out[0] = codeOf(t == null ? "" : t.toString());
                    }
                } catch (Exception ignored) {
                }
                done.countDown();
            });
            try {
                done.await(2, java.util.concurrent.TimeUnit.SECONDS);
            } catch (InterruptedException ignored) {
            }
            return out[0];
        }

        /** 1.30: which app installed this copy ("com.android.vending" is Google Play, which then keeps it up to date, so the
         *  page shows no "new version" banner); "" when it was installed by hand from the APK file. */
        @SuppressWarnings("deprecation")
        @JavascriptInterface
        public String installer() {
            try {
                String n = Build.VERSION.SDK_INT >= 30 ? getPackageManager().getInstallSourceInfo(getPackageName()).getInstallingPackageName()
                        : getPackageManager().getInstallerPackageName(getPackageName());
                return n == null ? "" : n;
            } catch (Throwable t) {
                return "";
            }
        }

        @JavascriptInterface
        public String load() {
            File f = dataFile();
            for (int i = 0; i < 3; i++) {
                try {
                    if (!f.exists()) return "";
                    return new String(readBytes(f), StandardCharsets.UTF_8);
                } catch (Exception e) {
                    if (i == 2 && f.length() > 0) unread = true;          // 1.78: it is there but can't be read: put aside before anything is written over it
                }
            }
            return "";
        }

        private boolean unread;

        @JavascriptInterface
        public boolean save(String json) {
            try {
                if (unread) {
                    unread = false;
                    File old = new File(getFilesDir(), "gymday-data.unread.json");
                    if (!old.exists()) dataFile().renameTo(old);
                }
                writeAtomic(dataFile(), json.getBytes(StandardCharsets.UTF_8));
                logFile().delete();          // 1.78: all of it is in the new file (and its lines name the old one, should the phone stop right here)
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        /** 1.78 (118): a notification that says something at once (Tell.java). */
        @JavascriptInterface
        public void tellNow(String json) {
            Tell.show(MainActivity.this, json);
        }

        /** 1.78 (18): notifications from clubs, with what the server hands out for them (Push.java); this phone's address goes to window.__push. */
        @JavascriptInterface
        public void pushOn(String json) {
            runOnUiThread(() -> Push.on(MainActivity.this, json, t -> runOnUiThread(() -> {
                if (web != null) web.evaluateJavascript("window.__push&&window.__push({t:" + JSONObject.quote(t) + ",k:'android'})", null);
            })));
        }

        @JavascriptInterface
        public void pushOff() {
            runOnUiThread(() -> Push.off(MainActivity.this));
        }

        /** 1.78 (118): meal photos still to be read, and whether there is internet (WaitJob.java). */
        @JavascriptInterface
        public void waitReads(String json) {
            WaitJob.set(MainActivity.this, json);
        }

        /** 1.78: one more line of changes. Written at once; the wait until it is really on the disk happens on another thread, one after the other. */
        @JavascriptInterface
        public boolean logAppend(String line) {
            FileOutputStream out = null;
            try {
                out = new FileOutputStream(logFile(), true);
                out.write(line.getBytes(StandardCharsets.UTF_8));
                final FileOutputStream o = out;
                DISK.execute(() -> {
                    try {
                        o.getFD().sync();
                    } catch (Exception ignored) {
                    } finally {
                        try {
                            o.close();
                        } catch (Exception ignored) {
                        }
                    }
                });
                return true;
            } catch (Exception e) {
                try {
                    if (out != null) out.close();
                } catch (Exception ignored) {
                }
                return false;
            }
        }

        @JavascriptInterface
        public String logLoad() {
            try {
                File f = logFile();
                if (!f.exists()) return "";
                return new String(readBytes(f), StandardCharsets.UTF_8);
            } catch (Exception e) {
                return "?";          // there, but not readable: the page then writes the whole log again (a line it can't understand says so)
            }
        }

        @JavascriptInterface
        public boolean logClear() {
            File f = logFile();
            return !f.exists() || f.delete();
        }

        /** Device-only bookkeeping: sign-in and sync state. Kept apart from the workout data. */
        @JavascriptInterface
        public String metaLoad() {
            try {
                File f = metaFile();
                if (!f.exists()) return "";
                return new String(readBytes(f), StandardCharsets.UTF_8);
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public boolean metaSave(String json) {
            try {
                writeAtomic(metaFile(), json.getBytes(StandardCharsets.UTF_8));
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        /** Opens Android's share sheet with a piece of text (used for club invite codes). */
        @JavascriptInterface
        public void share(String text) {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_SEND);
                    i.setType("text/plain");
                    i.putExtra(Intent.EXTRA_TEXT, text);
                    startActivity(Intent.createChooser(i, "Share"));
                } catch (Exception e) {
                    toast("Nothing to share with");
                }
            });
        }

        // ----- watch data through Health Connect (Android 14+), read-only -----

        @JavascriptInterface
        public String hcStatus() {
            JSONObject o = new JSONObject();
            try {
                HealthSource h = health();
                o.put("sdk", Build.VERSION.SDK_INT);
                o.put("available", h != null && h.available());
                o.put("install", h instanceof HealthCompat && ((HealthCompat) h).installable());
                o.put("granted", h != null && h.available() && h.granted());
                o.put("write", h != null && h.available() && h.has(HealthBridge.WRITE));
                o.put("perm", new JSONObject(autoPerms()));          // 1.24: what "automatic from your watch" may read
                o.put("asked", getPreferences(MODE_PRIVATE).getBoolean("hcAsked", false));
            } catch (Exception ignored) {
            }
            return o.toString();
        }

        @JavascriptInterface
        public void hcRequest() {
            runOnUiThread(() -> {
                HealthSource h = health();
                if (h == null || !h.available()) {
                    if (h instanceof HealthCompat && ((HealthCompat) h).installable()) h.open();       // to Google Play, to get Health Connect
                    else toast("This phone can't use Health Connect");
                    return;
                }
                getPreferences(MODE_PRIVATE).edit().putBoolean("hcAsked", true).apply();
                try {
                    h.request(HealthBridge.PERMS, REQ_HEALTH);
                } catch (Exception e) {
                    h.open();
                }
            });
        }

        /** start / end are epoch milliseconds, sent as text so no precision is lost on the way. */
        @JavascriptInterface
        public void hcRead(final String key, String start, String end) {
            final HealthSource h = health();
            long s, e;
            try {
                s = (long) Double.parseDouble(start);
                e = (long) Double.parseDouble(end);
            } catch (Exception ex) {
                s = 0;
                e = 0;
            }
            if (h == null || !h.available() || s <= 0 || e <= s) {
                healthAnswer(key, "{\"ok\":false}");
                return;
            }
            try {
                h.read(s, e, json -> healthAnswer(key, json));
            } catch (Exception ex) {
                healthAnswer(key, "{\"ok\":false}");
            }
        }

        /** 1.24, automatic from the watch: one day's numbers and the night that ended in it (HealthDay has the answer's shape).
         *  start / end are that day's midnights on this phone, epoch milliseconds as text. Read only. */
        @JavascriptInterface
        public void hcDay(final String key, String start, String end) {
            final HealthSource h = health();
            long s, e;
            try {
                s = (long) Double.parseDouble(start);
                e = (long) Double.parseDouble(end);
            } catch (Exception ex) {
                s = 0;
                e = 0;
            }
            if (h == null || !h.available() || s <= 0 || e <= s || e - s > 26L * 3600000L) {
                healthAnswer(key, "{\"ok\":false}");
                return;
            }
            try {
                h.readDay(s, e, System.currentTimeMillis(), json -> healthAnswer(key, json));
            } catch (Throwable ex) {
                healthAnswer(key, "{\"ok\":false}");
            }
        }

        /** Shows Health Connect's own "allow" screen for those readings; the answer goes to window.onHealthAutoPerm. */
        @JavascriptInterface
        public void hcAutoAsk() {
            runOnUiThread(() -> {
                HealthSource h = health();
                if (h == null || !h.available()) {
                    if (h instanceof HealthCompat && ((HealthCompat) h).installable()) h.open();       // to Google Play, to get Health Connect
                    else toast("This phone can't use Health Connect");
                    return;
                }
                getPreferences(MODE_PRIVATE).edit().putBoolean("hcAsked", true).apply();
                try {
                    h.request(HealthBridge.AUTO, REQ_HEALTH_AUTO);
                } catch (Exception e) {
                    h.open();
                }
            });
        }

        /** 1.78: everything about workouts in one question of Health Connect's: the workouts, how far, the heart rate and the calories.
         *  The answer comes back in window.onHealthExerPerm(true|false), true when the workouts themselves may be read. */
        @JavascriptInterface
        public void hcBringAsk() {
            runOnUiThread(() -> {
                HealthSource h = health();
                if (h == null || !h.available()) {
                    if (h instanceof HealthCompat && ((HealthCompat) h).installable()) h.open();       // to Google Play, to get Health Connect
                    else toast("This phone can't use Health Connect");
                    return;
                }
                getPreferences(MODE_PRIVATE).edit().putBoolean("hcAsked", true).apply();
                try {
                    h.request(HealthBridge.BRING, REQ_HEALTH_EXER);
                } catch (Exception e) {
                    h.open();
                }
            });
        }

        @JavascriptInterface
        public void hcOpen() {
            runOnUiThread(() -> {
                HealthSource h = health();
                if (h != null) h.open();
                else toast("This phone can't use Health Connect");
            });
        }

        @JavascriptInterface
        public void hcWeight(final String key) {
            final HealthSource h = health();
            if (h == null || !h.available()) {
                healthAnswer(key, "{\"ok\":false}");
                return;
            }
            try {
                h.readWeight(json -> healthAnswer(key, json));
            } catch (Exception e) {
                healthAnswer(key, "{\"ok\":false}");
            }
        }

        @JavascriptInterface
        public void hcWeightAsk() {
            runOnUiThread(() -> {
                try {
                    HealthSource hs = health();
                    if (hs == null) return;
                    hs.request(new String[]{HealthBridge.WEIGHT}, REQ_HEALTH_WEIGHT);
                } catch (Exception e) {
                    HealthSource h = health();
                    if (h != null) h.open();
                }
            });
        }

        /** 1.28, "forgot to log?": workouts other apps (a watch) put into Health Connect between from and to (ms), as Sessions describes. */
        @JavascriptInterface
        public void hcSessions(final String key, final double from, final double to) {
            final HealthSource h = health();
            if (h == null || !h.available()) {
                healthAnswer(key, "{\"ok\":false}");
                return;
            }
            try {
                h.readSessions((long) from, (long) to, json -> healthAnswer(key, json));
            } catch (Exception e) {
                healthAnswer(key, "{\"ok\":false}");
            }
        }

        /** Shows Health Connect's own screen to allow reading workouts; the answer comes back in window.onHealthExerPerm(true|false). */
        @JavascriptInterface
        public void hcSessionsAsk() {
            runOnUiThread(() -> {
                try {
                    HealthSource hs = health();
                    if (hs == null) return;
                    hs.request(new String[]{HealthBridge.EXER}, REQ_HEALTH_EXER);
                } catch (Exception e) {
                    HealthSource h = health();
                    if (h != null) h.open();
                }
            });
        }

        /** Puts one finished workout into Health Connect, or updates it: json as WorkoutEntry describes. Only after the person turned it on. */
        @JavascriptInterface
        public void hcWrite(final String key, final String json) {
            final HealthSource h = health();
            if (h == null || !h.available()) {
                healthAnswer(key, "{\"ok\":false}");
                return;
            }
            try {
                h.write(json, r -> healthAnswer(key, r));
            } catch (Exception e) {
                healthAnswer(key, "{\"ok\":false}");
            }
        }

        /** Takes workouts back out of Health Connect: idsJson is a JSON list of GymDay workout ids. */
        @JavascriptInterface
        public void hcRemove(final String key, final String idsJson) {
            final HealthSource h = health();
            String[] ids;
            try {
                JSONArray a = new JSONArray(idsJson);
                ids = new String[Math.min(a.length(), 50)];
                for (int i = 0; i < ids.length; i++) ids[i] = a.optString(i, "");
            } catch (Exception e) {
                ids = new String[0];
            }
            if (h == null || !h.available()) {
                healthAnswer(key, "{\"ok\":false}");
                return;
            }
            try {
                h.remove(ids, r -> healthAnswer(key, r));
            } catch (Exception e) {
                healthAnswer(key, "{\"ok\":false}");
            }
        }

        @JavascriptInterface
        public void hcWriteAsk() {
            runOnUiThread(() -> {
                try {
                    HealthSource hs = health();
                    if (hs == null) return;
                    hs.request(new String[]{HealthBridge.WRITE}, REQ_HEALTH_WRITE);
                } catch (Exception e) {
                    HealthSource h = health();
                    if (h != null) h.open();
                }
            });
        }

        /** v1.27: the photos shared to GymDay, as a JSON list of data URLs ("[]" when none); handed over once. */
        @JavascriptInterface
        public String sharedPhotos() {
            String s = shared;
            shared = "";
            return s.isEmpty() ? "[]" : s;
        }

        /** 1.77: when each of those photos was taken (ms; 0: the photo does not say), in the same order; handed over once. */
        @JavascriptInterface
        public String sharedTimes() {
            String s = sharedAt;
            sharedAt = "";
            return s.isEmpty() ? "[]" : s;
        }

        @JavascriptInterface
        public String pendingGo() {
            String g = goTo;
            goTo = "";
            return g;
        }

        // ----- the running workout on the lock screen / in the capsule, reminders, widget -----

        /** The running workout as a card with buttons; see WorkoutNotifier for the JSON. */
        @JavascriptInterface
        public void workoutCard(final String json) {
            try {
                new JSONObject(json);       // only a well-formed card is kept
                WorkoutNotifier.prefs(MainActivity.this).edit().putString("wCard", json).putBoolean("wOpenOnly", false).apply();
            } catch (Exception e) {
                return;
            }
            runOnUiThread(() -> {
                try {
                    WorkoutNotifier.show(MainActivity.this, true);
                } catch (Throwable ignored) {
                }
            });
        }

        /** After Finish on the card or the widget. */
        @JavascriptInterface
        public void workoutSaved(final String title, final String text) {
            runOnUiThread(() -> {
                try {
                    WorkoutNotifier.saved(MainActivity.this, title, text);
                } catch (Throwable ignored) {
                }
            });
        }

        /** 1.66: the same with the workout's numbers, its muscles and its record, for the picture in the notification; see WorkoutNotifier.saved. */
        @JavascriptInterface
        public void workoutSavedCard(final String json) {
            runOnUiThread(() -> {
                try {
                    WorkoutNotifier.saved(MainActivity.this, new JSONObject(json));
                } catch (Throwable ignored) {
                }
            });
        }

        /** A word for the person when a card button could not do anything (the app may not be on screen). */
        @JavascriptInterface
        public void noteToast(final String msg) {
            runOnUiThread(() -> {
                try {
                    android.widget.Toast.makeText(getApplicationContext(), msg, android.widget.Toast.LENGTH_SHORT).show();
                } catch (Throwable ignored) {
                }
            });
        }

        /** "yes" / "no": whether this phone lets GymDay use the capsule at the top; "na" before Android 16. */
        @JavascriptInterface
        public String capsuleState() {
            try {
                if (Build.VERSION.SDK_INT < 36) return "na";
                return Live36.allowed(MainActivity.this) ? "yes" : "no";
            } catch (Throwable t) {
                return "na";
            }
        }

        /** The phone's switch for GymDay in the capsule (Android 16), or its notification settings if that screen is missing. */
        @JavascriptInterface
        public void capsuleOpen() {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent("android.settings.APP_NOTIFICATION_PROMOTION_SETTINGS");
                    i.putExtra("android.provider.extra.APP_PACKAGE", getPackageName());
                    startActivity(i);
                } catch (Throwable e) {
                    try {
                        Intent i = new Intent("android.settings.APP_NOTIFICATION_SETTINGS");
                        i.putExtra("android.provider.extra.APP_PACKAGE", getPackageName());
                        startActivity(i);
                    } catch (Throwable e2) {
                        toast("Open the phone's Settings, then Notifications, then Live Alerts");
                    }
                }
            });
        }

        /** The day the widget's Start button asked for, once ("-" = no particular day, "" = it was not pressed). */
        @JavascriptInterface
        public String pendingStart() {
            String d = startDay;
            startDay = "";
            return d;
        }

        @JavascriptInterface
        public void workoutClear() {
            try {
                WorkoutNotifier.clearWorkout(MainActivity.this);
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public boolean notifAllowed() {
            try {
                return WorkoutNotifier.allowed(MainActivity.this);
            } catch (Exception e) {
                return false;
            }
        }

        /** Android 13+ asks the person before an app may show notifications. */
        @JavascriptInterface
        public void notifAsk() {
            runOnUiThread(() -> {
                try {
                    if (Build.VERSION.SDK_INT >= 33) requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, REQ_NOTIF);
                } catch (Exception ignored) {
                }
            });
        }

        /**
         * 1.73: turns GymDay's notifications on. Android 13 and newer asks the person; when they were switched off in the phone's settings, or on an
         * older Android, there is nothing to ask and the phone's page for GymDay's notifications opens. The page hears onNotifPerm(on, "ask" or "settings").
         */
        @JavascriptInterface
        public void notifTurnOn() {
            runOnUiThread(() -> {
                try {
                    boolean on = WorkoutNotifier.allowed(MainActivity.this);
                    if (!on && Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                        notifFrom = android.os.SystemClock.elapsedRealtime();
                        requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, REQ_NOTIF);
                        return;
                    }
                    if (!on) notifPage();
                    web.evaluateJavascript("window.onNotifPerm&&window.onNotifPerm(" + on + ",'settings')", null);
                } catch (Exception ignored) {
                }
            });
        }

        /** 1.73: "Show me one now" in Settings → Notifications: the reminder of this time of the day, as it would come now. */
        @JavascriptInterface
        public void notifTest() {
            try {
                if (java.util.Calendar.getInstance().get(java.util.Calendar.HOUR_OF_DAY) < 17) MealCheck.show(MainActivity.this, true);
                else Wrap.show(MainActivity.this, true);
            } catch (Exception ignored) {
            }
        }

        /** 1.78: pure black (Settings, Look) is on: the bars and the next opening are black too. The page calls this just before themeBars, which paints. */
        @JavascriptInterface
        public void blackBars(final boolean on) {
            runOnUiThread(() -> {
                try {
                    android.content.SharedPreferences ui = getSharedPreferences("ui", MODE_PRIVATE);
                    if (ui.getBoolean("black", true) == on) return;
                    ui.edit().putBoolean("black", on).apply();
                    splash(ui.getBoolean("light", false));
                } catch (Exception ignored) {
                }
            });
        }

        /** Status bar and the phone's own button bar follow the app's dark or light background. */
        @JavascriptInterface
        public void themeBars(final boolean light) {
            runOnUiThread(() -> {
                try {
                    barBg = barColour(light);
                    if (getSharedPreferences("ui", MODE_PRIVATE).getBoolean("light", false) != light) {          // 1.66: GymDay opens in its own light the next time
                        getSharedPreferences("ui", MODE_PRIVATE).edit().putBoolean("light", light).apply();
                        splash(light);
                    }
                    if (frame != null) frame.setBackgroundColor(barBg);
                    getWindow().getDecorView().setBackgroundColor(barBg);
                    web.setBackgroundColor(barBg);
                    barIcons(light);
                } catch (Exception ignored) {
                }
            });
        }


        /** The phone's own notification settings for GymDay (for when notifications were switched off there). */
        @JavascriptInterface
        public void notifOpen() {
            runOnUiThread(MainActivity.this::notifPage);
        }

        /** When to ask "still training?" by notification if the workout is left running; 0 = not at all. */
        @JavascriptInterface
        public void stillAt(String ms) {
            try {
                ReminderReceiver.still(MainActivity.this, (long) Double.parseDouble(ms));
            } catch (Exception ignored) {
            }
        }

        /** json = {"on":true,"mins":1020,"days":["","Push day",...]} (Sunday first, "" = rest day). */
        @JavascriptInterface
        public void remindersSet(String json) {
            try {
                JSONObject o = new JSONObject(json);
                JSONArray days = o.optJSONArray("days");
                ReminderReceiver.prefs(MainActivity.this).edit()
                        .putBoolean("remOn", o.optBoolean("on", false))
                        .putInt("remTime", o.optInt("mins", 17 * 60))
                        .putString("remDays", days == null ? "[]" : days.toString())
                        .apply();
                ReminderReceiver.schedule(MainActivity.this);
            } catch (Exception ignored) {
            }
        }

        // ----- v1.21: text size -----

        /** The phone's text size (Settings → Display → Font size): 1 is normal, 1.3 is 130%. GymDay scales its own text
         *  by it (WebView's text zoom stays at 100%, so nothing is scaled twice). A change in the phone's settings makes
         *  Android start the screen again, so the page reads the new value when it loads. */
        @JavascriptInterface
        public float fontScale() {
            try {
                return getResources().getConfiguration().fontScale;
            } catch (Exception e) {
                return 1f;
            }
        }

        // ----- v1.20: voice logging, the Food widget, supplement reminders and the evening protein reminder -----

        /** 1.65: whether the phone can speak (its text-to-speech, started the first time this is asked). */
        @JavascriptInterface
        public boolean ttsOk() {
            if (ttsState == 0) runOnUiThread(MainActivity.this::ttsInit);
            return ttsState != -1;
        }

        /** 1.65: says the text aloud (Do it for me); window.onSpeak('done', id) when it has been said, 'stopped' or 'error'
         *  otherwise. Returns the id. A new one stops the one before. */
        @JavascriptInterface
        public String speak(final String text, final String lang) {
            final String id = "gs" + ttsN.incrementAndGet();
            final String t = text == null ? "" : text.length() > 600 ? text.substring(0, 600) : text;
            runOnUiThread(() -> {
                ttsInit();
                if (ttsState == -1) { speakEvent("error", id); return; }
                if (ttsState != 2) { if (ttsWaitId != null) speakEvent("stopped", ttsWaitId); ttsWaitText = t; ttsWaitId = id; return; }
                ttsSay(t, id);
            });
            return id;
        }

        /** 1.65: stops speaking. */
        @JavascriptInterface
        public void speakStop() {
            runOnUiThread(() -> {
                if (ttsWaitId != null) { String id = ttsWaitId; ttsWaitText = null; ttsWaitId = null; speakEvent("stopped", id); }
                if (tts != null) { try { tts.stop(); } catch (Exception e) { /* nothing to stop */ } }
            });
        }

        /** Whether the phone has a speech recogniser that can be opened (Google's, usually). */
        @JavascriptInterface
        public boolean voiceOk() {
            try {
                return new Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH).resolveActivity(getPackageManager()) != null;
            } catch (Exception e) {
                return false;
            }
        }

        /** Opens the phone's speech recogniser in a language (en-IN, hi-IN, ta-IN); what was heard comes back to window.onVoice. */
        @JavascriptInterface
        public void voiceListen(final String lang, final String prompt) {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                    i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL, android.speech.RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                    String l = lang == null || !lang.matches("[a-z]{2}-[A-Z]{2}") ? "en-IN" : lang;
                    i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE, l);
                    i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, l);
                    i.putExtra(android.speech.RecognizerIntent.EXTRA_MAX_RESULTS, 3);
                    if (prompt != null && !prompt.isEmpty()) i.putExtra(android.speech.RecognizerIntent.EXTRA_PROMPT, prompt);
                    startActivityForResult(i, REQ_VOICE);
                } catch (Exception e) {
                    web.evaluateJavascript("window.onVoice&&window.onVoice(null,'none')", null);
                }
            });
        }

        /** 1.51: GymDay can listen itself (a speech service is on the phone). */
        @JavascriptInterface
        public boolean speechOk() {
            return Speech.available(MainActivity.this);
        }

        /** 1.51: start listening in lang; words = a JSON list of words to lean towards. Asks for the microphone the first time;
         *  what is heard comes back through window.onSpeech(kind, arg). */
        @JavascriptInterface
        public void speechStart(final String lang, final String words) {
            speechListen(lang, words, false);
        }

        /** 1.58: as speechStart; cont = true keeps listening through pauses until speechStop (each stretch comes as
         *  "segment", the end as "end"). */
        @JavascriptInterface
        public void speechListen(final String lang, final String words, final boolean cont) {
            runOnUiThread(() -> {
                if (!micGranted()) {
                    speechLang = lang;
                    speechWords = words;
                    speechCont = cont;
                    earsWaiting = false;
                    micWanted = true;
                    speechEvent("asking", "null");          // 1.59.1: the page keeps its panel open while Android asks
                    requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO}, REQ_MIC);
                    return;
                }
                if (ears != null) ears.stop(true);
                earsWaiting = false;
                MainActivity.this.speechStart(lang, words, cont);
            });
        }

        /** 1.51: done = true: stop listening and keep what was heard; false: cancel. 1.59: whichever is listening, the phone's
         *  speech service or GymDay's own listener. */
        @JavascriptInterface
        public void speechStop(final boolean done) {
            runOnUiThread(() -> {
                micWanted = false;          // 1.59.1: asked for the microphone but no longer wanted
                if (ears != null && ears.live()) {
                    if (done) ears.finish();
                    else ears.stop(true);
                }
                if (speech == null) return;
                if (done) speech.finish();
                else speech.stop(true);
            });
        }

        /** 1.59: GymDay's own listener: {"can", "have", "dl", "got", "total", "metered", "err", "live"; 1.63: "big", "dlBig", "haveS",
         *  "haveM", "using", "bigBroken", "totalS", "totalM"} (see Ears.info). */
        @JavascriptInterface
        public String earsInfo() {
            return ears().info();
        }

        /** 1.59: download the voice model (142 MB, once); news comes to window.onEars ("dl", "done", "error"). */
        @JavascriptInterface
        public void earsGet() {
            ears().download();
        }

        @JavascriptInterface
        public void earsCancel() {
            ears().cancelDownload();
        }

        /** 1.59: delete the voice model ("removed" comes back); voice goes back to the phone's speech service. */
        @JavascriptInterface
        public void earsRemove() {
            ears().remove();
        }

        /** 1.63: which voice model: "medium" (the bigger, more accurate one, 269 MB) or anything else for the standard one. It is
         *  used at once if it is on the phone, otherwise downloaded ("dl", "done", "error" come to window.onEars). */
        @JavascriptInterface
        public void earsUse(String which) {
            ears().use("medium".equals(which));
        }

        /** 1.59: listen with GymDay's own listener. text = the words to lean towards (the model picks the unusual ones, at most
         *  max); cont = until speechStop (Stop or Send), otherwise one stretch. What is heard comes to window.onSpeech. */
        @JavascriptInterface
        public void earsListen(final String text, final int max, final boolean cont) {
            runOnUiThread(() -> {
                if (speech != null) speech.stop(true);
                if (!micGranted()) {
                    earsWaiting = true;
                    earsText = text;
                    earsMax = max;
                    speechCont = cont;
                    micWanted = true;
                    speechEvent("asking", "null");          // 1.59.1: the page keeps its panel open while Android asks
                    requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO}, REQ_MIC);
                    return;
                }
                ears().start(text, max, cont);
            });
        }

        /** json = {"day":"2026-11-17","kcal":1820,"kt":2960,"p":62,"pt":95}; see FoodWidget. */
        @JavascriptInterface
        public void foodWidgetData(String json) {
            try {
                new JSONObject(json);
                ReminderReceiver.prefs(MainActivity.this).edit().putString("fData", json).apply();
                WStyle.refreshSoon(MainActivity.this);
            } catch (Throwable ignored) {
            }
        }

        /** json = [{"t":<ms>,"id":"…","title":"Creatine","text":"1 scoop · every day"}, …] for the next two weeks; see Nudges. */
        @JavascriptInterface
        public void suppRemindSet(String json) {
            try {
                Nudges.setSupps(MainActivity.this, json);
            } catch (Throwable ignored) {
            }
        }

        /** json = {"on":true,"mins":1140,"day":"2026-11-17","got":62,"goal":95}; see Nudges. */
        @JavascriptInterface
        public void proteinNudgeSet(String json) {
            try {
                Nudges.setProtein(MainActivity.this, json);
            } catch (Throwable ignored) {
            }
        }

        /** Everything the Today widget and the morning brief say, as JSON; see Brief. */
        @JavascriptInterface
        public void todayData(String json) {
            try {
                new JSONObject(json);
                ReminderReceiver.prefs(MainActivity.this).edit().putString("tData", json).apply();
                WStyle.refreshSoon(MainActivity.this);               // 1.66: the GymDay, Week, Food and Streak widgets read it too
                Brief.schedule(MainActivity.this);
                Wrap.schedule(MainActivity.this);                     // v1.27: the evening wrap-up reads the same JSON
                MealCheck.schedule(MainActivity.this);                // 1.51: the 2 pm "Log your first meal" reads it too
            } catch (Throwable ignored) {
            }
        }

        /** 1.60: light, dark or auto for the home-screen widgets, as GymDay itself is set; see WStyle. */
        @JavascriptInterface
        public void widgetTheme(String t) {
            try {
                String v = "light".equals(t) || "auto".equals(t) ? t : "dark";
                SharedPreferences p = ReminderReceiver.prefs(MainActivity.this);
                if (v.equals(p.getString("wTheme", ""))) return;
                p.edit().putString("wTheme", v).apply();
                WStyle.refreshAll(MainActivity.this);
            } catch (Throwable ignored) {
            }
        }

        /** 1.78 (81): the colour chosen in Fun mode, {h, v} or "" for the usual one: the widgets are drawn again in it; see Tint. */
        @JavascriptInterface
        public void funLook(String json) {
            try {
                if (Tint.set(MainActivity.this, json)) WStyle.refreshSoon(MainActivity.this);
            } catch (Throwable ignored) {
            }
        }

        /** 1.78 (65): the colour this phone took from its wallpaper (Android 12 and newer), as "#rrggbb"; "" when there is none. */
        @JavascriptInterface
        public String phoneAccent() {
            try {
                return Build.VERSION.SDK_INT >= 31 ? String.format("#%06x", getResources().getColor(android.R.color.system_accent1_500, null) & 0xFFFFFF) : "";
            } catch (Throwable t) {
                return "";
            }
        }

        /** 1.78 (68): the phone may make a sound: not on silent, not on vibrate. */
        @JavascriptInterface
        public boolean ringerOn() {
            try {
                android.media.AudioManager a = (android.media.AudioManager) getSystemService(AUDIO_SERVICE);
                return a == null || a.getRingerMode() == android.media.AudioManager.RINGER_MODE_NORMAL;
            } catch (Throwable t) {
                return true;
            }
        }

        /** 1.78 (81): GymDay's sign on the home screen; see AppIcon. "" asks which one it is. Answers the one that is on now. The screen that was opened with the old sign
         *  is closed by Android when that goes; the page says so before. */
        @JavascriptInterface
        public String appIcon(String id) {
            try {
                if (id != null && !id.isEmpty()) AppIcon.set(MainActivity.this, id);
                return AppIcon.now(MainActivity.this);
            } catch (Throwable t) {
                return "";
            }
        }

        /** Everything the widget shows, as JSON; see WeekWidget. */
        @JavascriptInterface
        public void widgetData(String json) {
            try {
                new JSONObject(json);
                ReminderReceiver.prefs(MainActivity.this).edit().putString("wData", json).apply();
                WStyle.refreshSoon(MainActivity.this);           // every widget reads it: the week, today's day, the running workout
            } catch (Throwable ignored) {
            }
        }

        /** 1.66: what was logged from a widget or a notification since the page last asked: {"add":[...],"undo":[ids]}, or "" (see WLog). */
        @JavascriptInterface
        public String widgetLogs() {
            try {
                return WLog.waiting(MainActivity.this);
            } catch (Throwable t) {
                return "";
            }
        }

        /** 1.66: the page has these in its log now (["w1766...", ...]); it sends the day's new numbers right after. */
        @JavascriptInterface
        public void widgetLogsDone(String ids) {
            try {
                WLog.done(MainActivity.this, new org.json.JSONArray(ids));
            } catch (Throwable ignored) {
            }
        }

        /** 1.61: how recovered each muscle group and each day is, for the Recovery widget; see BodyWidget. */
        @JavascriptInterface
        public void recoveryData(String json) {
            try {
                new JSONObject(json);
                ReminderReceiver.prefs(MainActivity.this).edit().putString("rData", json).apply();
                WStyle.refreshSoon(MainActivity.this);
            } catch (Throwable ignored) {
            }
        }

        // ----- optional fingerprint lock (Android 11+, and only when the phone itself has a screen lock) -----

        @JavascriptInterface
        public boolean canLock() {
            try {
                KeyguardManager km = getSystemService(KeyguardManager.class);
                return Build.VERSION.SDK_INT >= 30 && km != null && km.isDeviceSecure();
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void unlock() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT < 30) {
                    web.evaluateJavascript("window.onUnlock&&window.onUnlock(true)", null);
                    return;
                }
                LockPrompt.show(MainActivity.this, ok -> runOnUiThread(() -> web.evaluateJavascript("window.onUnlock&&window.onUnlock(" + ok + ")", null)));
            });
        }

        private String safeName(String name) {
            String n = name == null ? "" : name.replaceAll("[^A-Za-z0-9._-]", "");
            return n.isEmpty() ? "GymDay-file" : n;
        }

        /** Lets the person pick where a text file (the history spreadsheet) is saved. */
        @JavascriptInterface
        public void saveFile(final String name, final String mime, String text) {
            pendingExport = text;
            pendingExportDone = "Saved";
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType(mime);
                i.putExtra(Intent.EXTRA_TITLE, safeName(name));
                try {
                    startActivityForResult(i, REQ_EXPORT);
                } catch (Exception e) {
                    toast("No file app available");
                }
            });
        }

        /** Opens the share menu with a text file (the spreadsheet). 1.62 (B4): the file is written to GymDay's own cache (exports/) and
         *  handed over through GymDay's FileProvider, not left in the phone's shared Downloads; the one before it is deleted when the
         *  next one is made. */
        @JavascriptInterface
        public boolean shareFile(final String name, final String mime, final String text) {
            runOnUiThread(() -> {
                try {
                    File f = exportFile(getCacheDir(), safeName(name), text);
                    Uri uri = androidx.core.content.FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
                    Intent s = new Intent(Intent.ACTION_SEND);
                    s.setType(mime);
                    s.putExtra(Intent.EXTRA_STREAM, uri);
                    s.setClipData(ClipData.newRawUri("", uri));
                    s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivity(Intent.createChooser(s, "Share spreadsheet"));
                } catch (Exception e) {
                    toast("Could not share the file");
                }
            });
            return true;
        }

        /** The invite code the app was opened with, once. */
        @JavascriptInterface
        public String pendingJoin() {
            String c = joinCode;
            joinCode = "";
            return c;
        }

        /** 1.57: the code of the shared days the app was opened with, once. */
        @JavascriptInterface
        public String pendingDays() {
            String c = daysCode;
            daysCode = "";
            return c;
        }

        /** Saves the picture to Pictures/GymDay and opens the share menu with it. False on Android 9 and older (the page shares words instead). */
        @JavascriptInterface
        public boolean shareImage(final String dataUrl, final String text) {
            if (Build.VERSION.SDK_INT < 29) return false;
            runOnUiThread(() -> {
                try {
                    int i = dataUrl.indexOf(',');
                    byte[] bytes = Base64.decode(i >= 0 ? dataUrl.substring(i + 1) : dataUrl, Base64.DEFAULT);
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Images.Media.DISPLAY_NAME, "GymDay-" + System.currentTimeMillis() + ".jpg");
                    v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                    v.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/GymDay");
                    Uri uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                    try (OutputStream os = getContentResolver().openOutputStream(uri)) {
                        os.write(bytes);
                    }
                    Intent s = new Intent(Intent.ACTION_SEND);
                    s.setType("image/jpeg");
                    s.putExtra(Intent.EXTRA_STREAM, uri);
                    s.putExtra(Intent.EXTRA_TEXT, text);
                    s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivity(Intent.createChooser(s, "Share workout"));
                } catch (Exception e) {
                    toast("Could not share the picture");
                }
            });
            return true;
        }

        /** dataUrl = "data:image/jpeg;base64,...."  */
        @JavascriptInterface
        public boolean savePhoto(String id, String dataUrl) {
            try {
                int comma = dataUrl.indexOf(',');
                byte[] bytes = Base64.decode(comma >= 0 ? dataUrl.substring(comma + 1) : dataUrl, Base64.DEFAULT);
                writeAtomic(new File(photoDir(), safeId(id) + ".jpg"), bytes);
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public String loadPhoto(String id) {
            try {
                File f = new File(photoDir(), safeId(id) + ".jpg");
                if (!f.exists()) return "";
                return "data:image/jpeg;base64," + Base64.encodeToString(readBytes(f), Base64.NO_WRAP);
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public void deletePhoto(String id) {
            new File(photoDir(), safeId(id) + ".jpg").delete();
        }

        @JavascriptInterface
        public void exportBackup(String json) {
            pendingExport = json;
            pendingExportDone = "Backup saved";
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("application/json");
                String stamp = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
                i.putExtra(Intent.EXTRA_TITLE, "gymday-backup-" + stamp + ".json");
                try {
                    startActivityForResult(i, REQ_EXPORT);
                } catch (Exception e) {
                    toast("No file app available");
                }
            });
        }

        @JavascriptInterface
        public void importBackup() {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try {
                    startActivityForResult(i, REQ_IMPORT);
                } catch (Exception e) {
                    toast("No file app available");
                }
            });
        }

        @JavascriptInterface
        public boolean is24h() {
            return android.text.format.DateFormat.is24HourFormat(MainActivity.this);
        }

        @JavascriptInterface
        public void keepAwake(boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        /** v1.8: read the barcode on a packet; the answer comes back through window.onBarcode(key, code, error). 1.44: with
         *  GymDay's own camera screen (ScanActivity) when the phone has a camera, else Play services' scanner. */
        @JavascriptInterface
        public void scanBarcode(final String key) {
            runOnUiThread(() -> {
                if (ScanActivity.usable(MainActivity.this)) {
                    try {
                        startActivityForResult(new Intent(MainActivity.this, ScanActivity.class).putExtra(ScanActivity.WHY, key == null ? "" : key), REQ_SCAN);
                        return;
                    } catch (Throwable ignored) {
                    }
                }
                googleScan(key);
            });
        }

        /** 1.44: a scan's answer the page has not had yet, as JSON [key, code, error], or "" (the page asks at start). */
        @JavascriptInterface
        public String takeScan() {
            String[] s = pendingScan;
            pendingScan = null;
            if (s == null) return "";
            JSONArray a = new JSONArray();
            for (String x : s) a.put(x == null ? JSONObject.NULL : x);
            return a.toString();
        }

        /** 1.79 (11): GymDay's widgets and tiles, added from inside the app (PinWidget): can this home screen, ask it, which are there. */
        @JavascriptInterface
        public boolean canPinWidget() {
            return PinWidget.can(MainActivity.this);
        }

        @JavascriptInterface
        public boolean pinWidget(String kind) {
            return PinWidget.ask(MainActivity.this, kind);
        }

        @JavascriptInterface
        public String widgetsOn() {
            return PinWidget.on(MainActivity.this);
        }

        @JavascriptInterface
        public boolean canAddTile() {
            return PinWidget.canTile();
        }

        @JavascriptInterface
        public boolean addTile(String kind) {
            return PinWidget.askTile(MainActivity.this, kind, (k, code) -> runOnUiThread(() -> {
                if (web != null) web.evaluateJavascript(PinWidget.js(k, code), null);
            }));
        }

        /** 1.78 (88, 93): can this phone read the words on a photo by itself? Asking also has the reader fetched, once. */
        @JavascriptInterface
        public boolean canReadText() {
            boolean ok = TextRead.can(MainActivity.this);
            if (ok) TextRead.warm(MainActivity.this);
            return ok;
        }

        /** 1.78: the words on a picture ("data:image/jpeg;base64,…"); the answer comes back through window.onText(id, json). */
        @JavascriptInterface
        public void readText(final String id, String dataUrl) {
            TextRead.read(MainActivity.this, dataUrl, json -> runOnUiThread(() -> {
                if (web != null) web.evaluateJavascript("window.onText&&window.onText(" + JSONObject.quote(id == null ? "" : id) + "," + json + ")", null);
            }));
        }

        /** GymDay's own number pad is open: the phone's keyboard must not be open on top of it. */
        @JavascriptInterface
        public void hideKeyboard() {
            runOnUiThread(() -> {
                try {
                    android.view.inputmethod.InputMethodManager imm = (android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
                    if (imm != null && web != null) imm.hideSoftInputFromWindow(web.getWindowToken(), 0);
                } catch (Exception ignored) { }
            });
        }

        @JavascriptInterface
        public void vibrate(int ms) {
            try {
                Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
                if (v == null) return;
                if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
                else v.vibrate(ms);
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void openUrl(String url) {
            runOnUiThread(() -> openExternal(Uri.parse(url)));
        }
    }
}
