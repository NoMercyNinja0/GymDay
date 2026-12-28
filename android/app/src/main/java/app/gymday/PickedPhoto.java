package app.gymday;

import android.content.ContentResolver;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.ImageDecoder;
import android.net.Uri;
import android.os.Build;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Locale;

/**
 * 1.71: the photos picked for a post, a meal or the progress album. Some phones, and every iPhone a photo was sent from, keep
 * photos as HEIC, which the page cannot open (Chromium has no reader for it). Those are made into a JPEG in the app's own cache
 * first, at most 2,400 pixels or so on the long side; every other photo is handed over exactly as it was picked.
 */
final class PickedPhoto {
    private PickedPhoto() {
    }

    /** A kind of picture the page cannot open but Android can. */
    static boolean odd(String type) {
        String t = type == null ? "" : type.trim().toLowerCase(Locale.ROOT);
        return t.startsWith("image/heic") || t.startsWith("image/heif");
    }

    /** The same from the first bytes of the file: a box "ftyp" with one of HEIC's names in it. */
    static boolean oddBytes(byte[] b, int n) {
        if (b == null || n < 12 || b[4] != 'f' || b[5] != 't' || b[6] != 'y' || b[7] != 'p') return false;
        String brand = new String(b, 8, 4, java.nio.charset.StandardCharsets.US_ASCII);
        return brand.equals("heic") || brand.equals("heix") || brand.equals("heim") || brand.equals("heis") || brand.equals("hevc") || brand.equals("hevx") || brand.equals("mif1") || brand.equals("msf1");
    }

    /** What its provider calls it; when that says nothing useful, what the file itself says. */
    static boolean needed(ContentResolver cr, Uri u) {
        try {
            String t = cr.getType(u);
            if (odd(t)) return true;
            if (t != null && t.toLowerCase(Locale.ROOT).startsWith("image/") && !t.endsWith("/*")) return false;
            byte[] b = new byte[12];
            int n = 0;
            try (InputStream in = cr.openInputStream(u)) {
                if (in == null) return false;
                for (int k; n < 12 && (k = in.read(b, n, 12 - n)) > 0; ) n += k;
            }
            return oddBytes(b, n);
        } catch (Exception e) {
            return false;
        }
    }

    /** The same photos, the ones the page cannot open made into JPEGs. One that Android cannot open either stays as it is: the
     *  page says so. Takes a moment, so never on the main thread. */
    static Uri[] plain(Context c, Uri[] l) {
        Uri[] r = l.clone();
        for (int i = 0; i < r.length; i++) {
            if (r[i] == null || !needed(c.getContentResolver(), r[i])) continue;
            Uri j = jpeg(c, r[i], i);
            if (j != null) r[i] = j;
        }
        return r;
    }

    private static Uri jpeg(Context c, Uri u, int i) {
        try {
            Bitmap b = open(c.getContentResolver(), u, 2400);
            if (b == null) return null;
            File dir = new File(c.getCacheDir(), "camera");
            if (!dir.isDirectory() && !dir.mkdirs()) return null;
            File[] old = dir.listFiles();          // like the camera's: only the latest are ever needed
            if (old != null) for (File f : old) if (f.lastModified() < System.currentTimeMillis() - 3600_000L) //noinspection ResultOfMethodCallIgnored
                f.delete();
            File f = new File(dir, "pick-" + System.currentTimeMillis() + "-" + i + ".jpg");
            try (OutputStream o = new FileOutputStream(f)) {
                if (!b.compress(Bitmap.CompressFormat.JPEG, 92, o)) return null;
            }
            b.recycle();
            copyTime(c.getContentResolver(), u, f);
            return androidx.core.content.FileProvider.getUriForFile(c, c.getPackageName() + ".files", f);
        } catch (Exception | OutOfMemoryError e) {
            return null;
        }
    }

    /** 1.77: when the photo was taken is written into the JPEG made from it, so that the page can still read it (a meal photo is
     *  logged at the time it was taken). Nothing else of the original's EXIF is carried over. */
    private static void copyTime(ContentResolver cr, Uri from, File to) {
        try (InputStream in = cr.openInputStream(from)) {
            if (in == null) return;
            String[] t = SharedPhoto.takenText(new android.media.ExifInterface(in));
            if (t[0] == null) return;
            android.media.ExifInterface x = new android.media.ExifInterface(to.getAbsolutePath());
            x.setAttribute(android.media.ExifInterface.TAG_DATETIME_ORIGINAL, t[0]);
            if (t[1] != null) x.setAttribute("OffsetTimeOriginal", t[1]);
            x.saveAttributes();
        } catch (Exception | OutOfMemoryError ignored) {
        }
    }

    /** The picture the right way up, its long side somewhere between max and twice max (or as it is, when smaller). */
    private static Bitmap open(ContentResolver cr, Uri u, int max) throws Exception {
        if (Build.VERSION.SDK_INT >= 28) {
            return ImageDecoder.decodeBitmap(ImageDecoder.createSource(cr, u), (d, info, s) -> {
                d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                d.setTargetSampleSize(SharedPhoto.sampleFor(info.getSize().getWidth(), info.getSize().getHeight(), max));
            });
        }
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        try (InputStream in = cr.openInputStream(u)) {
            BitmapFactory.decodeStream(in, null, o);
        }
        if (o.outWidth <= 0 || o.outHeight <= 0) return null;
        BitmapFactory.Options o2 = new BitmapFactory.Options();
        o2.inSampleSize = SharedPhoto.sampleFor(o.outWidth, o.outHeight, max);
        try (InputStream in = cr.openInputStream(u)) {
            return BitmapFactory.decodeStream(in, null, o2);
        }
    }
}
