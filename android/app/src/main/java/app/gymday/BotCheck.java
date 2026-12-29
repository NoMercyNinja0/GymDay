package app.gymday;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.util.TypedValue;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONObject;

import java.util.Collections;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * 1.62: the bot check ("are you a person?") in a WebView of its own.
 *
 * GymDay's own WebView carries the Android bridge, and addJavascriptInterface hands it to every frame of that WebView, so a page from
 * the internet must never be put in it, not even in a frame (index.html keeps frame-src 'none'). This WebView is a different one: it
 * has no bridge and no file or content access, and loads only GymDay's check page on GymDay's website, which shows Cloudflare
 * Turnstile. It hears exactly one thing: a message posted by that page's own top frame to the one object put there
 * (WebViewCompat.addWebMessageListener, allowed origin https://nomercyninja0.github.io only; Cloudflare's frame does not get it).
 * What goes back to GymDay's page is a token of a checked shape, or "error", or "cancelled", as JSON made here.
 */
final class BotCheck {
    static final String PAGE = "https://nomercyninja0.github.io/GymDay/check.html";
    static final String ORIGIN = "https://nomercyninja0.github.io";
    static final String LISTENER = "gymdayBotNative";
    static final String ERROR = "{\"error\":true}";
    static final String CANCELLED = "{\"cancelled\":true}";
    private static final Pattern KEY = Pattern.compile("[0-9A-Za-z_-]{10,80}");
    private static final Pattern TOKEN = Pattern.compile("[0-9A-Za-z._:+/=-]{10,4096}");

    interface Done {
        /** Called once, on the main thread, with the JSON for the page: {"token":...}, {"error":true} or {"cancelled":true}. */
        void result(String json);
    }

    private final Activity activity;
    private final Done done;
    private AlertDialog dialog;
    private WebView web;
    private boolean over;

    private BotCheck(Activity a, Done d) {
        activity = a;
        done = d;
    }

    static boolean keyOk(String k) {
        return k != null && KEY.matcher(k).matches();
    }

    static boolean tokenOk(String t) {
        return t != null && TOKEN.matcher(t).matches();
    }

    /** True when this phone's WebView can give the page its one listener (WebView from 2020 on). */
    static boolean supported() {
        try {
            return WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER);
        } catch (Throwable e) {
            return false;
        }
    }

    /** scheme://host[:port], lower case, the way a web origin is written. */
    static String originOf(Uri u) {
        if (u == null || u.getScheme() == null || u.getHost() == null) return "";
        int p = u.getPort();
        return u.getScheme().toLowerCase(Locale.ROOT) + "://" + u.getHost().toLowerCase(Locale.ROOT) + (p > 0 && p != 443 ? ":" + p : "");
    }

    /** The check page itself (any #k=... after it): the only address its top frame may show. */
    static boolean isPage(Uri u) {
        return u != null && "https".equals(u.getScheme()) && "nomercyninja0.github.io".equals(u.getHost()) && u.getPort() == -1
                && "/GymDay/check.html".equals(u.getPath()) && u.getQuery() == null;
    }

    /** What one message from the web means, as the JSON handed to GymDay's page; null = not the check page's top frame, or not a
     *  message it sends: ignored. */
    static String resultOf(String data, Uri from, boolean mainFrame) {
        if (!mainFrame || !ORIGIN.equals(originOf(from)) || data == null || data.length() > 8192) return null;
        try {
            JSONObject o = new JSONObject(data);
            if (o.has("gymdayBot")) {
                String t = o.optString("gymdayBot", "");
                return tokenOk(t) ? new JSONObject().put("token", t).toString() : ERROR;
            }
            if (o.has("gymdayBotError")) return ERROR;
        } catch (Exception ignored) {
        }
        return null;
    }

    /** The WebView the check runs in: JavaScript and storage (Turnstile needs both), cookies for Cloudflare's frame in this WebView
     *  only, nothing of the phone's files, no bridge. The listener goes on before the page loads. */
    static WebView makeWeb(Activity a, WebViewCompat.WebMessageListener listener) {
        WebView w = new WebView(a);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setSupportMultipleWindows(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportZoom(false);
        try {
            CookieManager.getInstance().setAcceptThirdPartyCookies(w, true);          // Cloudflare's advice for Turnstile in a WebView
        } catch (Throwable ignored) {
        }
        w.setBackgroundColor(Color.TRANSPARENT);
        if (listener != null) WebViewCompat.addWebMessageListener(w, LISTENER, Collections.singleton(ORIGIN), listener);
        return w;
    }

    /** Opens the check. Null when the key is not one, or this phone's WebView is too old for the listener. */
    static BotCheck show(Activity a, String key, Done d) {
        if (a == null || d == null || !keyOk(key) || !supported()) return null;
        BotCheck b = new BotCheck(a, d);
        try {
            b.open(key);
        } catch (Throwable e) {
            b.close();
            return null;
        }
        return b;
    }

    private void open(String key) {
        web = makeWeb(activity, (view, message, sourceOrigin, isMainFrame, replyProxy) -> {
            String r = resultOf(message == null ? null : message.getData(), sourceOrigin, isMainFrame);
            if (r != null) activity.runOnUiThread(() -> finish(r));
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return false;          // Cloudflare's own frame finds its way
                Uri u = request.getUrl();
                if (isPage(u)) return false;
                if ("https".equals(u.getScheme())) {          // a link in the check (Cloudflare's privacy or terms): the browser
                    try {
                        activity.startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    } catch (Exception ignored) {
                    }
                }
                return true;
            }

            /** 1.78: the page's own process ended: the check is over, and the app stays (MainActivity.onPageGone starts its page again). */
            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                finish(ERROR);
                return true;
            }
        });
        int h = (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, 170, activity.getResources().getDisplayMetrics());
        int pad = (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, 16, activity.getResources().getDisplayMetrics());
        FrameLayout box = new FrameLayout(activity);
        box.setPadding(pad, pad / 2, pad, 0);
        box.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, h));
        dialog = new AlertDialog.Builder(activity, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                .setTitle("Checking you're a person")
                .setMessage("A quick check that stops robots making accounts. It usually takes a second.")
                .setView(box)
                .setNegativeButton("Cancel", (dlg, which) -> finish(CANCELLED))
                .setOnCancelListener(dlg -> finish(CANCELLED))
                .create();
        dialog.setCanceledOnTouchOutside(false);
        dialog.show();
        web.loadUrl(PAGE + "#k=" + key);
    }

    private void finish(String json) {
        if (over) return;
        close();
        done.result(json);
    }

    /** Closes the check without a word to the page (the page gave up waiting, or GymDay is closing). */
    void close() {
        over = true;
        try {
            if (dialog != null && dialog.isShowing()) dialog.dismiss();
        } catch (Exception ignored) {
        }
        dialog = null;
        if (web != null) {
            try {
                web.stopLoading();
                web.destroy();
            } catch (Exception ignored) {
            }
            web = null;
        }
    }
}
