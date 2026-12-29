package app.gymday;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BlurMaskFilter;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.text.TextPaint;
import android.text.TextUtils;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.InputStream;
import java.lang.ref.SoftReference;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * 1.66, the new look ("Glow"): what GymDay draws outside its page, for the home-screen widgets and the notifications: rings with
 * their light, the big numbers in GymDay's own letters (Outfit), the sets of a workout as a bar, the week's days, and the body with
 * its muscles (the same shapes and the same light and shadow as the page's figure). Everything is drawn with sizes in dp and
 * comes back as a picture; every picture's words are said by the view that shows it (a content description).
 */
final class Look {
    private Look() { }

    // the inks on the dark blue glass and on the white one
    static final int INK_D = 0xFFFFFFFF, INK_L = 0xFF0B1B3A, SUB_D = 0xFFB4C3DE, SUB_L = 0xFF51617F, CAP_D = 0xFFC3D0E6, CAP_L = 0xFF51617F;
    static final int TRACK_D = 0x1AFFFFFF, TRACK_L = 0x17143278;
    /**
     * 1.69: one meaning for each colour, the same as on the page (nav166.js TONE, charts1661.css):
     * GO, blue: on the way, or a plain amount; OK, green: reached, or inside its range; WARN, amber: a warning; BAD, red: serious.
     * The dark glass and the white one each have their own four, checked against each other for the page's charts.
     */
    static final int[] GO = {0xFF3D9BFF, 0xFF3D9BFF}, OK = {0xFF3DDC97, 0xFF3DDC97}, WARN = {0xFFFFB938, 0xFFFFB938}, BAD = {0xFFFF5C6C, 0xFFFF5C6C},
            GO_L = {0xFF1565E0, 0xFF1565E0}, OK_L = {0xFF1DA578, 0xFF1DA578}, WARN_L = {0xFFCC8100, 0xFFCC8100}, BAD_L = {0xFFCC3338, 0xFFCC3338};

    /** Something to reach: blue on the way, green from the moment it is reached. */
    static int[] reach(double v, double goal) {
        return goal > 0 && v >= goal ? OK : GO;
    }

    /** The day's calories: green within a tenth of the target, amber more than a tenth over. */
    static int[] kcal(double v, double target) {
        return !(target > 0) || v < target * 0.9 ? GO : v <= target * 1.1 ? OK : WARN;
    }

    /** Readiness, by its four advices: go heavy (80 and up), as planned (60), go lighter (40), rest. */
    static int[] ready(int score) {
        return score >= 80 ? OK : score >= 60 ? GO : score >= 40 ? WARN : BAD;
    }

    static float density(Context c) {
        return c.getResources().getDisplayMetrics().density;
    }

    static int track(boolean dark) {
        return dark ? TRACK_D : TRACK_L;
    }

    /** The light theme's version of a colour: deeper, so it holds on white. */
    static int[] on(int[] g, boolean dark) {
        if (dark) return g;
        return g == GO ? GO_L : g == OK ? OK_L : g == WARN ? WARN_L : g == BAD ? BAD_L : g;
    }

    // ---------------------------------------------------------------- pictures and letters
    interface Painter { void draw(Canvas cv); }

    /** A picture of w x h dp; the painter works in dp. */
    static Bitmap picture(Context c, float w, float h, Painter p) {
        return picture(density(c), w, h, p);
    }

    static Bitmap picture(float d, float w, float h, Painter p) {
        Bitmap b = Bitmap.createBitmap(Math.max(1, Math.round(w * d)), Math.max(1, Math.round(h * d)), Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        cv.scale(d, d);
        p.draw(cv);
        return b;
    }

    private static Typeface medium, bold;

    /** GymDay's letters for headings and numbers: Outfit, medium or semi-bold (the phone's own letters for signs it lacks). */
    static synchronized Typeface letters(Context c, boolean heavy) {
        try {
            if (medium == null) medium = c.getResources().getFont(R.font.look_medium);
            if (bold == null) bold = c.getResources().getFont(R.font.look_bold);
            return heavy ? bold : medium;
        } catch (Throwable t) {
            return Typeface.create("sans-serif-medium", heavy ? Typeface.BOLD : Typeface.NORMAL);
        }
    }

    static TextPaint pen(Context c, float size, boolean heavy, int color, float spacing) {
        TextPaint p = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
        p.setTypeface(letters(c, heavy));
        p.setTextSize(size);
        p.setColor(color);
        p.setLetterSpacing(spacing);
        return p;
    }

    /** The phone's own letters, for the small words of a picture. */
    static TextPaint plain(float size, boolean heavy, int color) {
        TextPaint p = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
        p.setTypeface(Typeface.create("sans-serif-medium", heavy ? Typeface.BOLD : Typeface.NORMAL));
        p.setTextSize(size);
        p.setColor(color);
        return p;
    }

    /** One line of words as a white picture (the layout colours it). Longer than max dp: smaller, down to three quarters, then cut with "…". */
    static Bitmap words(Context c, String s, float size, boolean heavy, float max) {
        TextPaint p = pen(c, size, heavy, 0xFFFFFFFF, -0.01f);
        float w = p.measureText(s);
        if (w > max) {
            p.setTextSize(Math.max(size * 0.74f, size * max / w));
            w = p.measureText(s);
        }
        final String t = w > max ? TextUtils.ellipsize(s, p, max, TextUtils.TruncateAt.END).toString() : s;
        Paint.FontMetrics m = p.getFontMetrics();
        // room for letters of other scripts, which stand taller than Outfit's
        android.graphics.Rect box = new android.graphics.Rect();
        p.getTextBounds(t, 0, t.length(), box);
        final float up = Math.max(-m.ascent * 0.92f, -box.top + 0.5f), down = Math.max(m.descent, box.bottom + 0.5f);
        return picture(c, Math.min(max, p.measureText(t)) + 1.5f, up + down, cv -> cv.drawText(t, 0.5f, up, p));
    }

    /** A letter size as the phone shows it (dp): its text size, which Android 14 lets grow less for bigger letters. */
    static float sp(Context c, float size) {
        android.util.DisplayMetrics m = c.getResources().getDisplayMetrics();
        return android.util.TypedValue.applyDimension(android.util.TypedValue.COMPLEX_UNIT_SP, size, m) / m.density;
    }

    /** A pen that measures as a text view does. */
    private static TextPaint ruler(Context c, float sp, boolean heavy) {
        TextPaint p = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        float d = density(c);
        p.setTypeface(Typeface.create("sans-serif-medium", heavy ? Typeface.BOLD : Typeface.NORMAL));
        p.setTextSize(Math.round(sp(c, sp) * d));          // the phone rounds letter sizes to whole pixels
        return p;
    }

    /** These words cut with "…" to fit in room (dp). */
    static String cut(Context c, float sp, boolean heavy, float room, String s) {
        return TextUtils.ellipsize(s, ruler(c, sp, heavy), Math.max(8, room - 1.5f) * density(c), TextUtils.TruncateAt.END).toString();
    }

    /** The first of these words that fits in room (dp) at this size in the phone's own letters (with its text size); else the last. */
    static String fit(Context c, float sp, boolean heavy, float room, String... ways) {
        TextPaint p = ruler(c, sp, heavy);
        for (String s : ways) if (s != null && !s.isEmpty() && p.measureText(s) / density(c) + 1.5f <= room) return s;
        String last = ways[ways.length - 1];
        return last == null ? "" : last;
    }

    static float wide(Context c, float sp, boolean heavy, String s) {
        return ruler(c, sp, heavy).measureText(s) / density(c) + 1.5f;
    }

    /** The same for words in GymDay's own letters (those become pictures). */
    static String fitWords(Context c, float size, boolean heavy, float room, String... ways) {
        TextPaint p = pen(c, size, heavy, 0, -0.01f);
        for (String s : ways) if (s != null && !s.isEmpty() && p.measureText(s) <= room) return s;
        String last = ways[ways.length - 1];
        return last == null ? "" : last;
    }

    static void centred(Canvas cv, String s, float x, float base, TextPaint p) {
        cv.drawText(s, x - p.measureText(s) / 2, base, p);
    }

    // ---------------------------------------------------------------- rings
    private static Paint stroke(float w, boolean round) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.DITHER_FLAG);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(w);
        p.setStrokeCap(round ? Paint.Cap.ROUND : Paint.Cap.BUTT);
        return p;
    }

    static int alpha(int color, float a) {
        return (color & 0x00FFFFFF) | (Math.round(((color >>> 24) & 255) * a) << 24);
    }

    /** A ring of size s (dp) and thickness w around x, y: its track, its light, and v (0 to 1) of it filled from the top. */
    static void ring(Canvas cv, float x, float y, float s, float w, float v, int track, int[] g, float glow, float blur) {
        float r = (s - w) / 2;
        RectF box = new RectF(x - r, y - r, x + r, y + r);
        Paint t = stroke(w, false);
        t.setColor(track);
        cv.drawOval(box, t);
        v = Math.max(0, Math.min(1, v));
        if (v <= 0) return;
        Shader sh = new LinearGradient(x - s / 2, y + s / 2, x + s / 2, y - s / 2, g, null, Shader.TileMode.CLAMP);
        if (glow > 0) {
            Paint l = stroke(w, true);
            l.setShader(sh);
            l.setAlpha(Math.round(255 * glow));
            l.setMaskFilter(new BlurMaskFilter(blur * 1.7f, BlurMaskFilter.Blur.NORMAL));
            cv.drawArc(box, -90, 360 * v, false, l);
        }
        Paint p = stroke(w, true);
        p.setShader(sh);
        if (v >= 0.999f) cv.drawOval(box, p);
        else cv.drawArc(box, -90, Math.max(0.6f, 360 * v), false, p);
    }

    /** The light around a ring needs this much room (dp) on each side of its picture. */
    static final float ROOM = 12;

    /** A ring with a number in it ("84" / "ready"): the picture is s + 2 x ROOM dp wide. unit: small, after the number ("38" "g"). */
    static Bitmap ringOf(Context c, boolean dark, float s, float w, float v, int[] g, String num, String unit, String cap) {
        float room = s >= 70 ? ROOM : 5, all = s + 2 * room, k = s / 104f;
        return picture(c, all, all, cv -> {
            ring(cv, all / 2, all / 2, s, w, v, track(dark), on(g, dark), dark ? .5f : 0f, 6 * Math.max(.6f, k));
            inside(cv, c, dark, all / 2, all / 2, s - 2 * w, num, unit, cap, s);
        });
    }

    /** The number (and its small word under it) in the middle of a ring whose inside is d dp wide. */
    static void inside(Canvas cv, Context c, boolean dark, float x, float y, float d, String num, String unit, String cap, float s) {
        if (num == null || num.isEmpty()) return;
        if (num.equals("#check")) {          // done: a tick instead of a number
            Paint t = stroke(s * .075f, true);
            t.setStrokeJoin(Paint.Join.ROUND);
            t.setColor(dark ? INK_D : INK_L);
            float k = d * .27f;
            Path p = new Path();
            p.moveTo(x - k, y + k * .10f);
            p.lineTo(x - k * .25f, y + k * .78f);
            p.lineTo(x + k * 1.02f, y - k * .66f);
            cv.drawPath(p, t);
            return;
        }
        boolean words = cap != null && !cap.isEmpty();
        float size = s * (words ? .365f : .40f), room = d * .80f;
        TextPaint n = pen(c, size, false, dark ? INK_D : INK_L, -0.03f);
        float us = unit != null && unit.startsWith("/") ? .58f : .46f, sp = unit != null && unit.startsWith("/") ? .02f : .10f;
        while (size > s * .15f) {
            n.setTextSize(size);
            float nw = n.measureText(num);
            if (unit != null && !unit.isEmpty()) {
                TextPaint u0 = pen(c, size * us, false, 0, 0);
                nw += u0.measureText(unit) + size * sp;
            }
            if (nw <= room) break;
            size *= .95f;
        }
        n.setTextSize(size);
        float nw = n.measureText(num), uw = 0;
        TextPaint u = pen(c, size * us, false, sp < .05f ? (dark ? SUB_D : SUB_L) : dark ? INK_D : INK_L, 0);
        if (unit != null && !unit.isEmpty()) uw = u.measureText(unit) + size * sp;
        float cs = Math.max(9.5f, s * .108f), capH = words ? cs : 0, gap = words ? s * .045f : 0, numH = size * .70f;       // Outfit's figures stand .70 of the letter size
        float base = y + (numH - gap - capH) / 2 + (words ? s * .012f : 0);
        float x0 = x - (nw + uw) / 2;
        cv.drawText(num, x0, base, n);
        if (uw > 0) cv.drawText(unit, x0 + nw + size * sp, base, u);
        if (words) {
            TextPaint cp = plain(cs, true, dark ? CAP_D : CAP_L);
            while (cp.measureText(cap) > d * .74f && cp.getTextSize() > 7) cp.setTextSize(cp.getTextSize() * .95f);
            centred(cv, cap, x, base + gap + cs * .86f, cp);
        }
    }

    /** The Food widget's two rings: calories outside, protein inside, and what is left in the middle. */
    static Bitmap foodRings(Context c, boolean dark, float s, float kv, float pv, boolean withP, String num, String cap, int[] kg, int[] pg) {
        float room = ROOM, all = s + 2 * room;
        return picture(c, all, all, cv -> {
            float x = all / 2, w1 = s * .078f, in = s * .741f, w2 = s * .069f;
            ring(cv, x, x, s, w1, kv, track(dark), on(kg, dark), dark ? .45f : 0, 5);
            if (withP) ring(cv, x, x, in, w2, pv, track(dark), on(pg, dark), dark ? .4f : 0, 5);
            float d = withP ? in - 2 * w2 : s - 2 * w1;
            inside(cv, c, dark, x, x, d, num, "", cap, withP ? in * .92f : s * .92f);
        });
    }

    // ---------------------------------------------------------------- the workout's sets as a bar, one piece for each exercise: green when it is done, blue while it goes
    static void segs(Canvas cv, float x, float y, float w, float h, int[] list, int done, int track, boolean dark) {
        int tot = 0, n = 0;
        for (int k : list) if (k > 0) { tot += k; n++; }
        if (tot <= 0) return;
        float gap = n > 24 ? 1.5f : n > 14 ? 3 : 5, room = w - gap * (n - 1), at = x, left = done;
        Paint t = new Paint(Paint.ANTI_ALIAS_FLAG), f = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.DITHER_FLAG), l = new Paint(Paint.ANTI_ALIAS_FLAG);
        t.setColor(track);
        l.setMaskFilter(new BlurMaskFilter(6, BlurMaskFilter.Blur.NORMAL));
        for (int k : list) {
            if (k <= 0) continue;
            float pw = room * k / tot, d = Math.max(0, Math.min(k, left)), fw = pw * d / k;
            left -= d;
            cv.drawRoundRect(at, y, at + pw, y + h, h / 2, h / 2, t);
            if (fw > 0) {
                RectF r = new RectF(at, y, at + Math.max(h, fw), y + h);
                int col = on(d >= k ? OK : GO, dark)[0];
                f.setColor(col);
                l.setColor(alpha(col, .65f));
                if (dark) cv.drawRoundRect(r, h / 2, h / 2, l);
                cv.drawRoundRect(r, h / 2, h / 2, f);
            }
            at += pw + gap;
        }
    }

    /** The bar with room for its light above and below: w x (h + 14) dp. */
    static Bitmap segsOf(Context c, boolean dark, float w, int[] list, int done) {
        return picture(c, w, 20, cv -> segs(cv, 0, 7, w, 6, list, done, dark ? 0x21FFFFFF : 0x1F143278, dark));
    }

    // ---------------------------------------------------------------- the week
    static final String DAYS = "MTWTFSS";

    /** The week's seven days as bars (Monday first). mins: minutes trained (0 = none); next: the day planned next (-1 = none); today: 0 to 6. */
    static void bars(Canvas cv, boolean dark, float x, float y, float w, float h, float bar, int[] mins, boolean[] on, int next, int today) {
        float step = w / 7, bh = h - 20;
        int most = 45;
        for (int m : mins) most = Math.max(most, m);
        for (int i = 0; i < 7; i++) {
            float cx = x + step * i + step / 2, l = cx - bar / 2, r = cx + bar / 2, rad = bar / 2;
            Paint t = new Paint(Paint.ANTI_ALIAS_FLAG);
            t.setColor(dark ? 0x17FFFFFF : 0x14143278);
            cv.drawRoundRect(l, y, r, y + bh, rad, rad, t);
            if (on[i]) {
                float k = mins[i] > 0 ? Math.max(.42f, Math.min(1, mins[i] / (float) most)) : .62f, top = y + bh * (1 - k);
                int col = on(GO, dark)[0];          // minutes are a plain amount
                if (dark) {
                    Paint gl = new Paint(Paint.ANTI_ALIAS_FLAG);
                    gl.setColor(alpha(col, .6f));
                    gl.setMaskFilter(new BlurMaskFilter(8, BlurMaskFilter.Blur.NORMAL));
                    cv.drawRoundRect(l, top, r, y + bh, rad, rad, gl);
                }
                Paint f = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.DITHER_FLAG);
                f.setColor(col);
                cv.drawRoundRect(l, top, r, y + bh, rad, rad, f);
            } else if (i == next) {
                Paint o = stroke(1.5f, true);
                o.setColor(alpha(on(GO, dark)[0], dark ? .85f : .75f));
                float top = y + bh * .36f;
                cv.drawRoundRect(l + .75f, top + .75f, r - .75f, y + bh - .75f, rad, rad, o);
            }
            TextPaint p = plain(11.5f, i == today, dark ? (i == today ? INK_D : 0xFF9DB0D0) : (i == today ? INK_L : SUB_L));
            centred(cv, DAYS.substring(i, i + 1), cx, y + h - 2, p);
        }
    }

    /** The week in one low strip, for the tall GymDay widget: a bar for each day lying down, its letter under it. w x 26 dp. */
    static void strip(Canvas cv, boolean dark, float w, float y, boolean[] on, int next, int today) {
        float gap = 6, bw = (w - 6 * gap) / 7;
        int col = on(GO, dark)[0];
        for (int i = 0; i < 7; i++) {
            float l = i * (bw + gap);
            RectF r = new RectF(l, y, l + bw, y + 7);
            Paint t = new Paint(Paint.ANTI_ALIAS_FLAG);
            t.setColor(dark ? 0x1FFFFFFF : 0x1A143278);
            cv.drawRoundRect(r, 3.5f, 3.5f, t);
            if (on[i]) {
                if (dark) {
                    Paint gl = new Paint(Paint.ANTI_ALIAS_FLAG);
                    gl.setColor(alpha(col, .59f));
                    gl.setMaskFilter(new BlurMaskFilter(6, BlurMaskFilter.Blur.NORMAL));
                    cv.drawRoundRect(r, 3.5f, 3.5f, gl);
                }
                Paint f = new Paint(Paint.ANTI_ALIAS_FLAG);
                f.setColor(col);
                cv.drawRoundRect(r, 3.5f, 3.5f, f);
            } else if (i == next) {
                Paint o = stroke(1.4f, true);
                o.setColor(alpha(on(GO, dark)[0], dark ? .85f : .75f));
                r.inset(.7f, .7f);
                cv.drawRoundRect(r, 3.5f, 3.5f, o);
            }
            centred(cv, DAYS.substring(i, i + 1), l + bw / 2, y + 21, plain(11, i == today, dark ? (i == today ? INK_D : 0xFF9DB0D0) : (i == today ? INK_L : SUB_L)));
        }
    }

    /** The week as a ring of seven arcs, Monday at the top: trained (blue; green once the week's goal is reached), today (faint), not yet (grey). */
    static Bitmap weekRing(Context c, boolean dark, float s, boolean[] on, int today, String num, String of, String cap, int[] tone) {
        float all = s + 2 * ROOM;
        return picture(c, all, all, cv -> {
            float w = s * .085f, r = (s - w) / 2, x = all / 2;
            RectF box = new RectF(x - r, x - r, x + r, x + r);
            float seg = 360f / 7, gap = (float) Math.toDegrees(w / r) + 5;
            int col = on(tone, dark)[0];
            for (int i = 0; i < 7; i++) {
                float a = -90 + i * seg + gap / 2, len = seg - gap;
                Paint p = stroke(w, true);
                if (on[i]) {
                    p.setColor(col);
                    if (dark) {
                        Paint l = stroke(w, true);
                        l.setColor(alpha(col, .49f));
                        l.setMaskFilter(new BlurMaskFilter(9, BlurMaskFilter.Blur.NORMAL));
                        cv.drawArc(box, a, len, false, l);
                    }
                } else p.setColor(i == today ? alpha(on(GO, dark)[0], .42f) : dark ? 0x24FFFFFF : 0x1C143278);
                cv.drawArc(box, a, len, false, p);
            }
            inside(cv, c, dark, x, x, s - 2 * w, num, of, cap, s);
        });
    }

    /** Weeks in a row as twelve arcs (a full ring at twelve; the thirteenth week starts the next ring). Green: each is a week whose goal was reached. */
    static Bitmap streakRing(Context c, boolean dark, float s, int weeks) {
        float all = s + 2 * ROOM;
        return picture(c, all, all, cv -> {
            float w = s * .067f, r = (s - w) / 2 - 1, x = all / 2;
            RectF box = new RectF(x - r, x - r, x + r, x + r);
            int full = weeks <= 0 ? 0 : (weeks - 1) % 12 + 1, col = on(OK, dark)[0];
            for (int i = 0; i < 12; i++) {
                float a = i * 30 - 90 + 5.5f;
                Paint p = stroke(w, true);
                if (i < full) {
                    p.setColor(col);
                    if (dark) {
                        Paint l = stroke(w, true);
                        l.setColor(alpha(col, .5f));
                        l.setMaskFilter(new BlurMaskFilter(8, BlurMaskFilter.Blur.NORMAL));
                        cv.drawArc(box, a, 19, false, l);
                    }
                } else p.setColor(dark ? 0x24FFFFFF : 0x1C143278);
                cv.drawArc(box, a, 19, false, p);
            }
            TextPaint n = pen(c, s * .48f, false, dark ? INK_D : INK_L, -0.04f);
            while (n.measureText(String.valueOf(weeks)) > s * .60f) n.setTextSize(n.getTextSize() * .94f);
            centred(cv, String.valueOf(weeks), x, x + n.getTextSize() * .35f, n);
        });
    }

    // ---------------------------------------------------------------- the body: the page's own figure
    /** A look at the body: from the front or the back, and which piece of the 200 x 430 drawing it shows. */
    static final class View {
        final boolean back;
        final float x, y, w, h;

        View(boolean back, float x, float y, float w, float h) {
            this.back = back;
            this.x = x;
            this.y = y;
            this.w = w;
            this.h = h;
        }
    }

    static final View FRONT = new View(false, 22, 6, 156, 424), BACK = new View(true, 22, 6, 156, 424),
            UPPER = new View(false, 36, 34, 128, 118), UPPER_BACK = new View(true, 36, 34, 128, 118),
            LEGS = new View(false, 28, 197, 144, 137), LEGS_BACK = new View(true, 28, 186, 144, 137), CALVES = new View(true, 34, 270, 132, 126), CORE = new View(false, 30, 86, 140, 134);

    private static final class Figure {
        final Path sil = new Path(), head = new Path(), hair = new Path();
        final Map<String, List<Path>> parts = new HashMap<>();
    }

    private static final Map<String, SoftReference<Figure>> figures = new HashMap<>();
    private static final Map<String, SoftReference<Bitmap>> shades = new HashMap<>();

    /** The drawing's own small language: M, L and Q with absolute numbers, and Z. */
    static void path(Path p, String d) {
        int i = 0, n = d.length();
        char cmd = 'M';
        float[] a = new float[4];
        while (i < n) {
            char ch = d.charAt(i);
            if (Character.isLetter(ch)) {
                cmd = ch;
                i++;
                if (cmd == 'Z' || cmd == 'z') p.close();
                continue;
            }
            if (ch == ' ' || ch == ',') {
                i++;
                continue;
            }
            int need = cmd == 'Q' ? 4 : 2, got = 0;
            while (got < need && i < n) {
                while (i < n && (d.charAt(i) == ' ' || d.charAt(i) == ',')) i++;
                int s = i;
                if (i < n && d.charAt(i) == '-') i++;
                while (i < n && (Character.isDigit(d.charAt(i)) || d.charAt(i) == '.')) i++;
                if (i == s) return;                  // not a number where one belongs: what is drawn so far stands
                a[got++] = Float.parseFloat(d.substring(s, i));
            }
            if (got < need) return;
            if (cmd == 'M') {
                p.moveTo(a[0], a[1]);
                cmd = 'L';
            } else if (cmd == 'L') p.lineTo(a[0], a[1]);
            else if (cmd == 'Q') p.quadTo(a[0], a[1], a[2], a[3]);
            else return;
        }
    }

    private static synchronized Figure figure(Context c, boolean female, boolean back) {
        String key = (female ? "f" : "m") + (back ? "b" : "f");
        SoftReference<Figure> r = figures.get(key);
        Figure f = r == null ? null : r.get();
        if (f != null) return f;
        try (InputStream in = c.getResources().openRawResource(R.raw.look_body)) {
            java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
            byte[] b = new byte[16384];
            for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
            JSONObject v = new JSONObject(o.toString("UTF-8")).getJSONObject(female ? "f" : "m").getJSONObject(back ? "b" : "f");
            f = new Figure();
            path(f.sil, v.getString("sil"));
            path(f.head, v.getString("head"));
            path(f.hair, v.getString("hair"));
            JSONArray parts = v.getJSONArray("parts");
            for (int i = 0; i < parts.length(); i++) {
                JSONArray one = parts.getJSONArray(i);
                Path p = new Path();
                path(p, one.getString(1));
                List<Path> l = f.parts.get(one.getString(0));
                if (l == null) f.parts.put(one.getString(0), l = new ArrayList<>());
                l.add(p);
            }
        } catch (Throwable t) {
            f = new Figure();
        }
        figures.put(key, new SoftReference<>(f));
        return f;
    }

    /** The figure's light and shadow, one picture over all its colours (the page's img/body). */
    private static synchronized Bitmap shade(Context c, boolean female, boolean back, boolean dark, float pxWide) {
        String name = (female ? "f" : "m") + (back ? "b" : "f") + "_" + (dark ? "d" : "l");
        SoftReference<Bitmap> r = shades.get(name);
        Bitmap b = r == null ? null : r.get();
        if (b != null) return b;
        try {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            try (InputStream in = c.getAssets().open("www/img/body/" + name + ".webp")) {
                BitmapFactory.decodeStream(in, null, o);
            }
            o.inJustDecodeBounds = false;
            o.inScaled = false;
            o.inSampleSize = 1;
            while (o.outWidth / (o.inSampleSize * 2) >= Math.max(280, pxWide)) o.inSampleSize *= 2;
            try (InputStream in = c.getAssets().open("www/img/body/" + name + ".webp")) {
                b = BitmapFactory.decodeStream(in, null, o);
            }
        } catch (Throwable t) {
            b = null;
        }
        if (b != null) shades.put(name, new SoftReference<>(b));
        return b;
    }

    /** What colour a part of the body has: {light in its middle, colour at its edge}, or null for a part that isn't lit. */
    interface Paints { int[] of(String part); }

    /** The figure's blues for how hard a part works: 1 a little, 2 well, 3 most. */
    static Paints levels(JSONObject lit, boolean dark) {
        final int[][] d = {null, {0xFF2F64D6, 0xFF2450B4}, {0xFF4AA0FF, 0xFF2670EE}, {0xFF3BE9FF, 0xFF0FA6F2}}, l = {null, {0xFFA8C8FF, 0xFF93B9FA}, {0xFF5EA2FF, 0xFF3F86F6}, {0xFF1E8BFF, 0xFF0B55E0}};
        return part -> {
            int v = lit == null ? 0 : Math.max(0, Math.min(3, lit.optInt(part, 0)));
            int[] k = (dark ? d : l)[v];
            return k == null || !Tint.on() ? k : new int[]{Tint.of(k[0]), Tint.of(k[1])};          // 1.78 (81)
        };
    }

    /**
     * The body in the box x, y, w, h (dp): the piece v of it, scaled to fill the box from the top; the parts in their colours, the
     * rest in the figure's quiet one. deep: darker skin, for a figure that stands behind words.
     */
    static void body(Canvas cv, Context c, boolean dark, boolean female, View v, RectF box, Paints paints, boolean glow, boolean deep) {
        Figure f = figure(c, female, v.back);
        cv.save();
        cv.clipRect(box);
        float k = Math.max(box.width() / v.w, box.height() / v.h);
        cv.translate(box.left + (box.width() - v.w * k) / 2 - v.x * k, box.top - v.y * k);
        cv.scale(k, k);
        Matrix flip = new Matrix();
        flip.setScale(-1, 1);
        flip.postTranslate(200, 0);
        if (glow) {
            Paint g = new Paint(Paint.ANTI_ALIAS_FLAG);
            g.setMaskFilter(new BlurMaskFilter(10, BlurMaskFilter.Blur.NORMAL));
            for (Map.Entry<String, List<Path>> e : f.parts.entrySet()) {
                int[] col = paints.of(e.getKey());
                if (col == null || col.length > 2) continue;
                g.setColor(alpha(col[0], dark ? .62f : .30f));
                for (Path p : e.getValue()) both(cv, p, flip, g);
            }
        }
        Paint s = new Paint(Paint.ANTI_ALIAS_FLAG);
        s.setColor(Tint.of(dark ? (deep ? 0xFF3D4D74 : 0xFF7787AB) : 0xFFD3DCEB));
        both(cv, f.sil, flip, s);
        s.setColor(Tint.of(dark ? (deep ? 0xFF455680 : 0xFF8292B4) : 0xFFDAE2EF));
        both(cv, f.head, flip, s);
        s.setColor(Tint.of(dark ? (deep ? 0xFF1D2A4B : 0xFF33446E) : 0xFF7C8BAB));
        both(cv, f.hair, flip, s);
        RectF b = new RectF();
        for (Map.Entry<String, List<Path>> e : f.parts.entrySet()) {
            int[] col = paints.of(e.getKey());
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.DITHER_FLAG);
            for (Path one : e.getValue()) {
                if (col == null) p.setColor(Tint.of(dark ? (deep ? 0xFF31426B : 0xFF5F719B) : 0xFFB6C4DC));
                else {
                    one.computeBounds(b, true);
                    RadialGradient rg = new RadialGradient(0, 0, 1, col[0], col[1], Shader.TileMode.CLAMP);
                    Matrix m = new Matrix();
                    m.setScale(Math.max(.1f, b.width() * .66f), Math.max(.1f, b.height() * .66f));
                    m.postTranslate(b.left + b.width() * .46f, b.top + b.height() * .38f);
                    rg.setLocalMatrix(m);
                    p.setShader(rg);
                }
                both(cv, one, flip, p);
            }
        }
        Bitmap sh = shade(c, female, v.back, dark, 156 * k * density(c));
        if (sh != null) {
            Paint p = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG);
            cv.drawBitmap(sh, null, new RectF(22, 6, 178, 430), p);
        }
        cv.restore();
    }

    private static void both(Canvas cv, Path p, Matrix flip, Paint paint) {
        cv.drawPath(p, paint);
        cv.save();
        cv.concat(flip);
        cv.drawPath(p, paint);
        cv.restore();
    }

    /** Fades what is drawn in x0..x1 from nothing to all of it (a figure that comes out of the dark beside words). */
    static void fadeIn(Canvas cv, float x0, float x1, float h) {
        Paint p = new Paint();
        p.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.DST_IN));
        p.setShader(new LinearGradient(x0, 0, x1, 0, new int[]{0x00000000, 0x66000000, 0xFF000000}, new float[]{0, .45f, 1}, Shader.TileMode.CLAMP));
        cv.drawRect(x0 - 2, 0, 4000, h, p);
    }

    /** Fades what is drawn in y0..y1 from all of it to nothing (a figure that ends above something else). */
    static void fadeOut(Canvas cv, float w, float y0, float y1) {
        Paint p = new Paint();
        p.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.DST_IN));
        p.setShader(new LinearGradient(0, y0, 0, y1, 0xFF000000, 0x00000000, Shader.TileMode.CLAMP));
        cv.drawRect(-2, y0, w + 2, y1 + 2, p);
    }

    /** The piece of the body that shows best what a workout trains: the one with the most of its brightest parts. */
    static View best(JSONObject lit) {
        if (lit == null || lit.length() == 0) return UPPER;
        String[][] in = {{"upperChest", "midChest", "lowerChest", "frontDelt", "sideDelt", "bicepsLong", "bicepsShort", "brachialis", "serratus"},
                {"latsUpper", "latsLower", "rhomboids", "midTraps", "lowerTraps", "teres", "rearDelt", "tricepsLong", "tricepsLat", "tricepsMed", "rotatorCuff", "upperTraps"},
                {"rectusFem", "vastusLat", "vastusMed", "adductors", "hipFlexors"}, {"gluteMain", "gluteSide", "hamsOuter", "hamsInner", "abductors"},
                {"gastroMed", "gastroLat", "soleus"}, {"absUpper", "absLower", "obliques"}};
        View[] v = {UPPER, UPPER_BACK, LEGS, LEGS_BACK, CALVES, CORE};
        int at = 0;
        double most = -1;
        for (int i = 0; i < in.length; i++) {
            double sum = 0;
            for (String p : in[i]) {
                int k = lit.optInt(p, 0);
                sum += k >= 3 ? 3 : k == 2 ? 1 : 0;
            }
            sum /= Math.sqrt(in[i].length);
            if (sum > most + .01) {
                most = sum;
                at = i;
            }
        }
        return v[at];
    }
}
