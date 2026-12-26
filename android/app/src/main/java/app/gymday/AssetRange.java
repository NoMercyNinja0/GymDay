package app.gymday;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.net.Uri;
import android.webkit.WebResourceResponse;

import androidx.webkit.WebViewAssetLoader;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 1.55: the page's own address, and the exercise clips served the way a web server serves video: with byte ranges (206 Partial
 * Content), so the WebView's video player can read the start, jump to the end for the index and go back to the start to loop.
 * Everything else is WebViewAssetLoader's (MainActivity). The clips are stored uncompressed in the APK (noCompress), so each
 * one can be opened as a file descriptor; a clip that can't be (or a bad range) falls back to the whole file.
 */
final class AssetRange {
    static final String HOST = WebViewAssetLoader.DEFAULT_DOMAIN;          // appassets.androidplatform.net
    static final String START = "https://" + HOST + "/assets/www/index.html";
    private static final Pattern RANGE = Pattern.compile("bytes=(\\d*)-(\\d*)");

    private AssetRange() { }

    static String header(Map<String, String> h, String name) {
        if (h == null) return null;
        for (Map.Entry<String, String> e : h.entrySet()) if (e.getKey() != null && e.getKey().equalsIgnoreCase(name)) return e.getValue();
        return null;
    }

    /** {start, end} (inclusive) for a Range header against a file of len bytes; null = the whole file; {-1, -1} = can't be met. */
    static long[] rangeOf(String range, long len) {
        if (range == null) return null;
        Matcher m = RANGE.matcher(range.trim());
        if (!m.matches()) return null;                 // several ranges or another unit: the whole file
        String a = m.group(1), b = m.group(2);
        long start, end;
        try {
            if (a.isEmpty()) {                          // the last n bytes
                if (b.isEmpty()) return null;
                long n = Long.parseLong(b);
                if (n <= 0) return new long[]{-1, -1};
                start = Math.max(0, len - n);
                end = len - 1;
            } else {
                start = Long.parseLong(a);
                end = b.isEmpty() ? len - 1 : Math.min(Long.parseLong(b), len - 1);
            }
        } catch (NumberFormatException e) {
            return null;
        }
        if (start >= len || end < start) return new long[]{-1, -1};
        return new long[]{start, end};
    }

    /** A clip of the page (…/assets/www/media/….mp4) with its range, or null to leave it to WebViewAssetLoader. */
    static WebResourceResponse serve(Context c, Uri u, Map<String, String> headers) {
        String p = u.getPath();
        if (p == null || !p.startsWith("/assets/www/media/") || !p.endsWith(".mp4") || p.contains("..")) return null;
        String rel = p.substring("/assets/".length());
        AssetFileDescriptor fd;
        try {
            fd = c.getAssets().openFd(rel);
        } catch (IOException e) {
            return null;                                  // compressed or missing: the loader's whole-file answer
        }
        long len = fd.getLength();
        String range = header(headers, "Range");
        long[] r = rangeOf(range, len);
        Map<String, String> h = new HashMap<>();
        h.put("Accept-Ranges", "bytes");
        try {
            if (r != null && r[0] < 0) {
                fd.close();
                h.put("Content-Range", "bytes */" + len);
                return new WebResourceResponse("video/mp4", null, 416, "Range Not Satisfiable", h, null);
            }
            long start = r == null ? 0 : r[0], end = r == null ? len - 1 : r[1];
            InputStream in = new Part(fd, start, end - start + 1);
            h.put("Content-Length", String.valueOf(end - start + 1));
            if (r == null) return new WebResourceResponse("video/mp4", null, 200, "OK", h, in);
            h.put("Content-Range", "bytes " + start + "-" + end + "/" + len);
            return new WebResourceResponse("video/mp4", null, 206, "Partial Content", h, in);
        } catch (IOException e) {
            try { fd.close(); } catch (IOException ignored) { }
            return null;
        }
    }

    /** n bytes of an asset from start, closing the asset when done. */
    static final class Part extends InputStream {
        private final AssetFileDescriptor fd;
        private final InputStream in;
        private long left;

        Part(AssetFileDescriptor fd, long start, long n) throws IOException {
            this.fd = fd;
            this.in = fd.createInputStream();
            long s = start;
            while (s > 0) {
                long k = in.skip(s);
                if (k <= 0) break;
                s -= k;
            }
            left = n;
        }

        @Override
        public int read() throws IOException {
            if (left <= 0) return -1;
            int b = in.read();
            if (b >= 0) left--;
            return b;
        }

        @Override
        public int read(byte[] b, int off, int len) throws IOException {
            if (left <= 0) return -1;
            int k = in.read(b, off, (int) Math.min(len, left));
            if (k > 0) left -= k;
            return k;
        }

        @Override
        public int available() throws IOException {
            return (int) Math.min(in.available(), left);
        }

        @Override
        public void close() throws IOException {
            try { in.close(); } finally { fd.close(); }
        }
    }
}
