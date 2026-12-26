package app.gymday;

import android.app.Activity;
import android.content.Context;

import com.google.android.gms.common.moduleinstall.ModuleInstall;
import com.google.android.gms.common.moduleinstall.ModuleInstallRequest;
import com.google.mlkit.common.MlKitException;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanner;
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning;

/**
 * The barcode on a food or supplement packet, read with Google Play services' own scanner screen.
 * GymDay needs no camera permission for it: Play services shows the camera and hands back only the number.
 * The first time, Play services may still have to download the scanner: the scan then fails with "downloading",
 * the download is asked for, and the page offers to type the number until it is there.
 */
final class BarcodeScan {
    interface Done { void done(String code, String error); }

    private BarcodeScan() { }

    /** Only the formats printed on food packets: EAN-13/8 and UPC-A/E (1.44: no longer Code 128, which shops print on labels). */
    static GmsBarcodeScannerOptions options() {
        return new GmsBarcodeScannerOptions.Builder()
                .setBarcodeFormats(Barcode.FORMAT_EAN_13, Barcode.FORMAT_EAN_8, Barcode.FORMAT_UPC_A, Barcode.FORMAT_UPC_E)
                .enableAutoZoom()
                .build();
    }

    /** Digits only, 6 to 14 of them: anything else is not a product barcode. */
    static String clean(String raw) {
        if (raw == null) return null;
        String d = raw.replaceAll("[^0-9]", "");
        return d.length() >= 6 && d.length() <= 14 ? d : null;
    }

    /** 1.44: true when the last digit of an 8- or 12-to-14-digit number is its right check digit (GS1). */
    static boolean checkOk(String s) {
        if (s == null || !s.matches("\\d{8}|\\d{12,14}")) return false;
        int sum = 0;
        for (int i = s.length() - 2, k = 0; i >= 0; i--, k++) sum += (s.charAt(i) - '0') * (k % 2 == 0 ? 3 : 1);
        return (10 - sum % 10) % 10 == s.charAt(s.length() - 1) - '0';
    }

    /** 1.44: a UPC-E number (8 digits: number system 0 or 1, six digits, check digit) written out as its UPC-A, or null. */
    static String upcEtoA(String e) {
        if (e == null || !e.matches("[01]\\d{7}")) return null;
        char ns = e.charAt(0), check = e.charAt(7);
        String m = e.substring(1, 7);
        char last = m.charAt(5);
        String mid;
        switch (last) {
            case '0': case '1': case '2': mid = m.substring(0, 2) + last + "0000" + m.substring(2, 5); break;
            case '3': mid = m.substring(0, 3) + "00000" + m.substring(3, 5); break;
            case '4': mid = m.substring(0, 4) + "00000" + m.charAt(4); break;
            default: mid = m.substring(0, 5) + "0000" + last;
        }
        return ns + mid + check;
    }

    /**
     * 1.44: the product number (GTIN) a scan stands for, or null when it isn't one: a UPC-E is written out as its UPC-A (a six-
     * or seven-digit read is tried with each check digit), and a number whose check digit is wrong is not taken.
     */
    static String gtin(String raw, int format) {
        if (raw == null) return null;
        String d = raw.replaceAll("[^0-9]", "");
        if (format == Barcode.FORMAT_UPC_E && (d.length() == 6 || d.length() == 7)) {
            if (d.length() == 6) d = "0" + d;
            for (char c = '0'; c <= '9'; c++) {
                String a = upcEtoA(d + c);
                if (a != null && checkOk(a)) return a;
            }
            return null;
        }
        if (format == Barcode.FORMAT_UPC_E || (d.length() == 8 && !checkOk(d) && (d.charAt(0) == '0' || d.charAt(0) == '1'))) {
            String a = upcEtoA(d);
            if (a != null && checkOk(a)) return a;
            if (format == Barcode.FORMAT_UPC_E) return null;
        }
        if (d.length() == 6 || d.length() == 7 || !checkOk(d)) return null;
        return d;
    }

    /** 1.44: asks Play services at start to fetch its scanner ahead, so the first scan doesn't have to wait for it. */
    static void warm(Context c) {
        try {
            GmsBarcodeScanner client = GmsBarcodeScanning.getClient(c, options());
            ModuleInstall.getClient(c).areModulesAvailable(client).addOnSuccessListener(r -> {
                if (r.areModulesAvailable()) return;
                try {
                    ModuleInstall.getClient(c).installModules(ModuleInstallRequest.newBuilder().addApi(client).build());
                } catch (Throwable ignored) { }
            });
        } catch (Throwable ignored) { }
    }

    static void start(Activity a, Done done) {
        try {
            GmsBarcodeScanner scanner = GmsBarcodeScanning.getClient(a, options());
            scanner.startScan()
                    .addOnSuccessListener(b -> {
                        String code = b == null ? null : gtin(b.getRawValue(), b.getFormat());
                        done.done(code, code == null ? "not_product" : null);
                    })
                    .addOnCanceledListener(() -> done.done(null, "cancelled"))
                    .addOnFailureListener(e -> {
                        // the scanner itself is not on the phone yet: ask Play services to fetch it, and say so
                        if (e instanceof MlKitException && ((MlKitException) e).getErrorCode() == MlKitException.UNAVAILABLE) {
                            try {
                                ModuleInstall.getClient(a).installModules(ModuleInstallRequest.newBuilder().addApi(scanner).build());
                            } catch (Throwable ignored) { }
                            done.done(null, "downloading");
                        } else done.done(null, "unavailable");
                    });
        } catch (Throwable t) {          // no Play services on this phone
            done.done(null, "unavailable");
        }
    }
}
