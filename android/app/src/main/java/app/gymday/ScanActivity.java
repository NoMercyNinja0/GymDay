package app.gymday;

import android.content.Context;
import android.content.Intent;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.Image;
import android.os.Bundle;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.Size;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.camera.core.Camera;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.FocusMeteringAction;
import androidx.camera.core.MeteringPoint;
import androidx.camera.core.ZoomState;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageProxy;
import androidx.camera.core.Preview;
import androidx.camera.core.resolutionselector.ResolutionSelector;
import androidx.camera.core.resolutionselector.ResolutionStrategy;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.view.PreviewView;
import androidx.core.content.ContextCompat;

import com.google.common.util.concurrent.ListenableFuture;
import com.google.mlkit.vision.barcode.BarcodeScanner;
import com.google.mlkit.vision.barcode.BarcodeScannerOptions;
import com.google.mlkit.vision.barcode.BarcodeScanning;
import com.google.mlkit.vision.barcode.ZoomSuggestionOptions;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.common.InputImage;

import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * 1.44: GymDay's own barcode screen, so a packet scans in one go: CameraX shows the camera, ML Kit's barcode reader (its model
 * is inside the app, so nothing has to be downloaded) reads EAN-13/8 and UPC-A/E only, and a number counts once it was read the
 * same twice in a row with a right check digit (BarcodeScan.gtin). An aim box, Light (when the camera has one), tap to focus,
 * and Type the number. 1.60: ML Kit zooms in by itself on a barcode that is too small to read (its zoom suggestions), 2× zooms by
 * hand, the middle is focused again every 2.5 s while nothing is read (some phones' focus stops on a close packet), and after 8 s
 * the hint says what to try. Needs the camera permission (asked once). The answer goes back to MainActivity as the result:
 * "code" = the number, or "err" = cancelled | type | no_permission | no_camera | failed (the last three make MainActivity use
 * Play services' scanner instead). "why" is handed back as it came (the page's key for the scan).
 */
public class ScanActivity extends ComponentActivity {
    static final String WHY = "why", CODE = "code", ERR = "err";
    private static final int REQ_CAMERA = 41;

    private String why = "";
    private PreviewView preview;
    private TextView hint, torchBtn, zoomBtn;
    private Camera camera;
    private boolean torchOn, done, zoomed;
    private float maxZoom = 1f;
    private long startedAt, tappedAt;
    private final android.os.Handler h = new android.os.Handler(android.os.Looper.getMainLooper());
    private ExecutorService exec;
    private BarcodeScanner scanner;
    private String last;
    private long lastAt;
    private int same, fails;

    /** The phone has a camera (front or back). */
    static boolean usable(Context c) {
        try {
            return c.getPackageManager().hasSystemFeature("android.hardware.camera.any");
        } catch (Throwable t) {
            return false;
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        String w = getIntent().getStringExtra(WHY);
        why = w == null ? "" : w;
        try {
            setContentView(layout());
            getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    finishWith(null, "cancelled");
                }
            });
            if (ContextCompat.checkSelfPermission(this, android.Manifest.permission.CAMERA) == android.content.pm.PackageManager.PERMISSION_GRANTED) startCamera();
            else requestPermissions(new String[]{android.Manifest.permission.CAMERA}, REQ_CAMERA);
        } catch (Throwable t) {
            finishWith(null, "failed");
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != REQ_CAMERA) return;
        if (grantResults.length > 0 && grantResults[0] == android.content.pm.PackageManager.PERMISSION_GRANTED) startCamera();
        else finishWith(null, "no_permission");
    }

    private int dp(float v) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()));
    }

    private TextView button(String text) {
        TextView b = new TextView(this);
        b.setText(text);
        b.setTextColor(Color.WHITE);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setGravity(Gravity.CENTER);
        b.setPadding(dp(18), dp(12), dp(18), dp(12));
        b.setMinHeight(dp(48));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(0x66000000);
        bg.setCornerRadius(dp(24));
        bg.setStroke(dp(1), 0x55FFFFFF);
        b.setBackground(bg);
        b.setClickable(true);
        b.setFocusable(true);
        return b;
    }

    private View layout() {
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        preview = new PreviewView(this);
        preview.setImplementationMode(PreviewView.ImplementationMode.COMPATIBLE);
        preview.setScaleType(PreviewView.ScaleType.FILL_CENTER);
        root.addView(preview, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        root.addView(new Frame(this), new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        hint = new TextView(this);
        hint.setText("Hold the barcode inside the box");
        hint.setTextColor(Color.WHITE);
        hint.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        hint.setGravity(Gravity.CENTER);
        hint.setShadowLayer(6, 0, 0, Color.BLACK);
        FrameLayout.LayoutParams hp = new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER);
        hp.topMargin = -dp(140);
        root.addView(hint, hp);

        TextView close = button("✕");
        close.setContentDescription("Close the scanner");
        close.setOnClickListener(v -> finishWith(null, "cancelled"));
        FrameLayout.LayoutParams cp = new FrameLayout.LayoutParams(dp(52), dp(52), Gravity.TOP | Gravity.START);
        cp.topMargin = dp(40);
        cp.leftMargin = dp(16);
        root.addView(close, cp);

        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER);
        torchBtn = button("Light");
        torchBtn.setContentDescription("Turn the light on or off");
        torchBtn.setOnClickListener(v -> toggleTorch());
        torchBtn.setVisibility(View.GONE);             // shown once the camera is known to have a light
        zoomBtn = button("2×");
        zoomBtn.setContentDescription("Zoom in two times");
        zoomBtn.setOnClickListener(v -> zoom(!zoomed ? Math.min(2f, maxZoom) : 1f));
        zoomBtn.setVisibility(View.GONE);              // shown once the camera is known to zoom
        TextView type = button("Type the number");
        type.setOnClickListener(v -> finishWith(null, "type"));
        LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        bp.leftMargin = dp(6);
        bp.rightMargin = dp(6);
        row.addView(torchBtn, bp);
        row.addView(zoomBtn, new LinearLayout.LayoutParams(bp));
        row.addView(type, new LinearLayout.LayoutParams(bp));
        FrameLayout.LayoutParams rp = new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM);
        rp.bottomMargin = dp(48);
        root.addView(row, rp);

        // clear of the status bar and the phone's own buttons
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            @SuppressWarnings("deprecation") int top = insets.getSystemWindowInsetTop();
            @SuppressWarnings("deprecation") int bottom = insets.getSystemWindowInsetBottom();
            cp.topMargin = top + dp(12);
            close.setLayoutParams(cp);
            rp.bottomMargin = bottom + dp(32);
            row.setLayoutParams(rp);
            return insets;
        });
        // tap to focus there
        preview.setOnTouchListener((v, e) -> {
            if (e.getAction() == MotionEvent.ACTION_UP && camera != null) {
                tappedAt = SystemClock.elapsedRealtime();
                try {
                    camera.getCameraControl().startFocusAndMetering(
                            new FocusMeteringAction.Builder(preview.getMeteringPointFactory().createPoint(e.getX(), e.getY())).build());
                } catch (Throwable ignored) {
                }
            }
            return true;
        });
        return root;
    }

    private void startCamera() {
        try {
            exec = Executors.newSingleThreadExecutor();
            ListenableFuture<ProcessCameraProvider> f = ProcessCameraProvider.getInstance(this);
            f.addListener(() -> bind(f), ContextCompat.getMainExecutor(this));
        } catch (Throwable t) {
            finishWith(null, "failed");
        }
    }

    private void bind(ListenableFuture<ProcessCameraProvider> f) {
        try {
            ProcessCameraProvider provider = f.get();
            Preview p = new Preview.Builder().build();
            p.setSurfaceProvider(preview.getSurfaceProvider());
            // about full HD for the reader: small bars on a packet need the detail
            ImageAnalysis analysis = new ImageAnalysis.Builder()
                    .setResolutionSelector(new ResolutionSelector.Builder()
                            .setResolutionStrategy(new ResolutionStrategy(new Size(1920, 1080), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER))
                            .build())
                    .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                    .build();
            provider.unbindAll();
            CameraSelector which = provider.hasCamera(CameraSelector.DEFAULT_BACK_CAMERA) ? CameraSelector.DEFAULT_BACK_CAMERA : CameraSelector.DEFAULT_FRONT_CAMERA;
            camera = provider.bindToLifecycle(this, which, p, analysis);
            if (camera.getCameraInfo().hasFlashUnit()) torchBtn.setVisibility(View.VISIBLE);
            ZoomState z = camera.getCameraInfo().getZoomState().getValue();
            maxZoom = z != null ? Math.max(1f, z.getMaxZoomRatio()) : 1f;
            if (maxZoom >= 1.9f) zoomBtn.setVisibility(View.VISIBLE);
            // 1.60: the reader is made once the camera is known, so it can ask for zoom up to what the camera has
            BarcodeScannerOptions.Builder ob = new BarcodeScannerOptions.Builder()
                    .setBarcodeFormats(Barcode.FORMAT_EAN_13, Barcode.FORMAT_EAN_8, Barcode.FORMAT_UPC_A, Barcode.FORMAT_UPC_E);
            if (maxZoom > 1.05f) ob.setZoomSuggestionOptions(new ZoomSuggestionOptions.Builder(ratio -> {
                if (done || camera == null || ratio <= 1f) return false;
                h.post(() -> zoom(Math.min(ratio, Math.min(maxZoom, 5f))));
                return true;
            }).setMaxSupportedZoomRatio(Math.min(maxZoom, 5f)).build());
            scanner = BarcodeScanning.getClient(ob.build());
            analysis.setAnalyzer(exec, this::analyze);
            startedAt = SystemClock.elapsedRealtime();
            h.postDelayed(refocus, 2500);
        } catch (Throwable t) {
            finishWith(null, "no_camera");
        }
    }

    @androidx.annotation.OptIn(markerClass = androidx.camera.core.ExperimentalGetImage.class)
    private void analyze(ImageProxy img) {
        Image image;
        try {
            image = img.getImage();
        } catch (Throwable t) {
            image = null;
        }
        if (image == null || done || scanner == null) {
            img.close();
            return;
        }
        try {
            scanner.process(InputImage.fromMediaImage(image, img.getImageInfo().getRotationDegrees()))
                    .addOnSuccessListener(list -> {
                        fails = 0;
                        seen(list);
                    })
                    .addOnFailureListener(e -> {
                        if (++fails >= 5) finishWith(null, "failed");
                    })
                    .addOnCompleteListener(t -> img.close());
        } catch (Throwable t) {
            img.close();
        }
    }

    /** 1.60: the camera zoomed (by ML Kit's suggestion or the 2× button); the button says what a tap does next. */
    private void zoom(float ratio) {
        if (camera == null || done) return;
        try {
            camera.getCameraControl().setZoomRatio(ratio);
            zoomed = ratio > 1.05f;
            zoomBtn.setText(zoomed ? "1×" : "2×");
            zoomBtn.setContentDescription(zoomed ? "Zoom out" : "Zoom in two times");
        } catch (Throwable ignored) {
        }
    }

    /** 1.60: while nothing is read, the middle is focused again every 2.5 s (not just after a tap there), and a hint after 8 s. */
    private final Runnable refocus = new Runnable() {
        @Override
        public void run() {
            if (done || camera == null) return;
            long now = SystemClock.elapsedRealtime();
            if (now - tappedAt > 4000 && preview != null && preview.getWidth() > 0) {
                try {
                    MeteringPoint pt = preview.getMeteringPointFactory().createPoint(preview.getWidth() / 2f, preview.getHeight() / 2f);
                    camera.getCameraControl().startFocusAndMetering(new FocusMeteringAction.Builder(pt, FocusMeteringAction.FLAG_AF | FocusMeteringAction.FLAG_AE)
                            .setAutoCancelDuration(2, TimeUnit.SECONDS).build());
                } catch (Throwable ignored) {
                }
            }
            if (now - startedAt > 8000 && same == 0 && hint != null)
                hint.setText(torchBtn != null && torchBtn.getVisibility() == View.VISIBLE && !torchOn ? "Hold it a little further away, or turn on Light" : "Hold it a little further away, and steady");
            h.postDelayed(this, 2500);
        }
    };

    /** A number counts once it was read the same twice in a row (within 2 s of each other). */
    private void seen(List<Barcode> list) {
        if (done || list == null) return;
        String code = null;
        for (Barcode b : list) {
            code = BarcodeScan.gtin(b.getRawValue(), b.getFormat());
            if (code != null) break;
        }
        if (code == null) return;
        long now = SystemClock.elapsedRealtime();
        if (!code.equals(last) || now - lastAt >= 2000) {
            last = code;
            same = 1;
        } else same++;
        lastAt = now;
        if (same >= 2) {
            buzz();
            finishWith(code, null);
        } else if (hint != null) hint.setText("Hold still…");
    }

    private void toggleTorch() {
        if (camera == null) return;
        try {
            torchOn = !torchOn;
            camera.getCameraControl().enableTorch(torchOn);
            torchBtn.setText(torchOn ? "Light off" : "Light");
        } catch (Throwable ignored) {
        }
    }

    private void buzz() {
        try {
            Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            if (v != null) v.vibrate(VibrationEffect.createOneShot(40, VibrationEffect.DEFAULT_AMPLITUDE));
        } catch (Throwable ignored) {
        }
    }

    private void finishWith(String code, String err) {
        if (done) return;
        done = true;
        Intent r = new Intent().putExtra(WHY, why);
        if (code != null) r.putExtra(CODE, code);
        else r.putExtra(ERR, err == null ? "cancelled" : err);
        setResult(code != null ? RESULT_OK : RESULT_CANCELED, r);
        finish();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        h.removeCallbacksAndMessages(null);
        try {
            if (scanner != null) scanner.close();
        } catch (Throwable ignored) {
        }
        try {
            if (exec != null) exec.shutdown();
        } catch (Throwable ignored) {
        }
    }

    /** The aim box: the rest of the picture dimmed, white corners. */
    static final class Frame extends View {
        private final Paint dim = new Paint(), line = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF box = new RectF();

        Frame(Context c) {
            super(c);
            dim.setColor(0x88000000);
            line.setColor(Color.WHITE);
            line.setStyle(Paint.Style.STROKE);
            line.setStrokeCap(Paint.Cap.ROUND);
            line.setStrokeWidth(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, 4, c.getResources().getDisplayMetrics()));
        }

        @Override
        protected void onDraw(Canvas c) {
            float w = getWidth(), h = getHeight();
            float bw = Math.min(w * 0.82f, h * 0.7f), bh = bw * 0.48f;
            box.set((w - bw) / 2, (h - bh) / 2, (w + bw) / 2, (h + bh) / 2);
            c.drawRect(0, 0, w, box.top, dim);
            c.drawRect(0, box.bottom, w, h, dim);
            c.drawRect(0, box.top, box.left, box.bottom, dim);
            c.drawRect(box.right, box.top, w, box.bottom, dim);
            float k = bw * 0.12f;
            c.drawLine(box.left, box.top, box.left + k, box.top, line);
            c.drawLine(box.left, box.top, box.left, box.top + k, line);
            c.drawLine(box.right, box.top, box.right - k, box.top, line);
            c.drawLine(box.right, box.top, box.right, box.top + k, line);
            c.drawLine(box.left, box.bottom, box.left + k, box.bottom, line);
            c.drawLine(box.left, box.bottom, box.left, box.bottom - k, line);
            c.drawLine(box.right, box.bottom, box.right - k, box.bottom, line);
            c.drawLine(box.right, box.bottom, box.right, box.bottom - k, line);
        }
    }
}
