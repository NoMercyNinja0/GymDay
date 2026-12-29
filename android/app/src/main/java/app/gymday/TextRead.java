package app.gymday;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Point;
import android.graphics.Rect;
import android.util.Base64;

import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailabilityLight;
import com.google.android.gms.common.moduleinstall.ModuleInstall;
import com.google.android.gms.common.moduleinstall.ModuleInstallRequest;
import com.google.mlkit.common.MlKitException;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * 1.78 (88, 93): the words on a photo and where they stand, read on the phone itself by Play services' text reader (Google's
 * ML Kit). The photo stays on the phone and it works without internet. The reader is a part of Play services that comes once:
 * Google Play fetches it with GymDay (com.google.mlkit.vision.DEPENDENCIES in the manifest); on a phone that doesn't have it
 * yet the answer is "downloading", it is asked for, and the page goes another way meanwhile (the AI for a label, the keys for a weight).
 * What the words mean is worked out in the page (label178.js, camnum178.js).
 */
final class TextRead {
    interface Done { void done(String json); }

    private static TextRecognizer reader;
    private static boolean asked;

    private TextRead() { }

    /** True when this phone has the Play services that the reader is a part of. */
    static boolean can(Context c) {
        try {
            return GoogleApiAvailabilityLight.getInstance().isGooglePlayServicesAvailable(c.getApplicationContext()) == ConnectionResult.SUCCESS;
        } catch (Throwable t) {
            return false;
        }
    }

    private static synchronized TextRecognizer reader() {
        if (reader == null) reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        return reader;
    }

    /** Asks Play services once per run to have the reader ready, the first time the page wonders whether it can read. */
    static synchronized void warm(Context c) {
        if (asked) return;
        asked = true;
        try {
            final Context app = c.getApplicationContext();
            final TextRecognizer r = reader();
            ModuleInstall.getClient(app).areModulesAvailable(r).addOnSuccessListener(a -> {
                if (a.areModulesAvailable()) return;
                try {
                    ModuleInstall.getClient(app).deferredInstall(r);
                } catch (Throwable ignored) { }
            });
        } catch (Throwable ignored) { }
    }

    /** Gives the reader's memory back (the page is no longer on the screen). */
    static synchronized void close() {
        if (reader == null) return;
        try { reader.close(); } catch (Throwable ignored) { }
        reader = null;
    }

    static String err(String why) { return "{\"err\":\"" + why + "\"}"; }

    /** The picture of a "data:image/…;base64,…" address, or null. */
    static Bitmap picture(String dataUrl) {
        if (dataUrl == null) return null;
        int i = dataUrl.indexOf(",");
        if (!dataUrl.startsWith("data:image/") || i < 0) return null;
        try {
            byte[] b = Base64.decode(dataUrl.substring(i + 1), Base64.DEFAULT);
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(b, 0, b.length, o);
            if (o.outWidth < 8 || o.outHeight < 8 || (long) o.outWidth * o.outHeight > 16_000_000L) return null;          // the page sends at most about 2 megapixels
            return BitmapFactory.decodeByteArray(b, 0, b.length);
        } catch (Throwable t) {
            return null;
        }
    }

    /** Called away from the main thread (the page's bridge has its own). The answer comes on the main thread. */
    static void read(Context c, String dataUrl, Done done) {
        final Bitmap b = picture(dataUrl);
        if (b == null) { done.done(err("picture")); return; }
        final int w = b.getWidth(), h = b.getHeight();
        try {
            final TextRecognizer r = reader();
            r.process(InputImage.fromBitmap(b, 0))
                    .addOnSuccessListener(t -> done.done(json(t, w, h)))
                    .addOnFailureListener(e -> {
                        if (e instanceof MlKitException && ((MlKitException) e).getErrorCode() == MlKitException.UNAVAILABLE) {
                            try {
                                ModuleInstall.getClient(c.getApplicationContext()).installModules(ModuleInstallRequest.newBuilder().addApi(r).build());
                            } catch (Throwable ignored) { }
                            done.done(err("downloading"));
                        } else done.done(err("failed"));
                    });
        } catch (Throwable t) {          // no Play services on this phone
            done.done(err("unavailable"));
        }
    }

    /** {"w":…,"h":…,"words":[{"t":"Protein","q":[x0,y0,…x3,y3]}]}: the corners in reading order, top left first. */
    static String json(Text t, int w, int h) {
        JSONArray a = new JSONArray();
        try {
            if (t != null) for (Text.TextBlock b : t.getTextBlocks()) for (Text.Line l : b.getLines()) for (Text.Element e : l.getElements()) {
                String s = e.getText();
                JSONArray q = corners(e.getCornerPoints(), e.getBoundingBox());
                if (s == null || s.trim().isEmpty() || q == null) continue;
                a.put(new JSONObject().put("t", s).put("q", q));
                if (a.length() >= 1500) break;
            }
            return new JSONObject().put("w", w).put("h", h).put("words", a).toString();
        } catch (JSONException e) {
            return err("failed");
        }
    }

    static JSONArray corners(Point[] p, Rect r) {
        JSONArray q = new JSONArray();
        if (p != null && p.length == 4) for (Point x : p) q.put(x.x).put(x.y);
        else if (r != null) q.put(r.left).put(r.top).put(r.right).put(r.top).put(r.right).put(r.bottom).put(r.left).put(r.bottom);
        else return null;
        return q;
    }
}
