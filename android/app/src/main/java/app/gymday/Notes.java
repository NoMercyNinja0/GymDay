package app.gymday;

import android.app.Notification;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BlurMaskFilter;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.drawable.Icon;
import android.text.TextPaint;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONObject;

/**
 * 1.66: the pictures of GymDay's notifications, in the new look: the morning (a sunrise with the readiness on its dial), the evening
 * (three rings over a violet night), a saved workout (the body with what it trained), and the small ring beside a reminder. Closed, a
 * notification is the phone's own card with its words; opened, the words and the picture under them (note_big.xml). The pictures
 * bring their own background, so they are the same on a light and a dark phone; everything on them is also said in the words.
 */
final class Notes {
    private Notes() { }

    /** The width (dp) the pictures are drawn for: what a phone leaves for them in an opened notification. */
    static final float W = 300;

    /** A picture for a notification: never sharper than needed (the phone refuses a notification whose pictures are too heavy). */
    static Bitmap picture(Context c, float h, Look.Painter p) {
        return Look.picture(Math.min(2.75f, Look.density(c)), W, h, cv -> {
            Path clip = new Path();
            clip.addRoundRect(new RectF(0, 0, W, h), 18, 18, Path.Direction.CW);
            cv.clipPath(clip);
            p.draw(cv);
        });
    }

    private static void sky(Canvas cv, float h, int[] colors, float[] at) {
        Paint p = new Paint(Paint.DITHER_FLAG);
        p.setShader(new LinearGradient(0, 0, 0, h, colors, at, Shader.TileMode.CLAMP));
        cv.drawRect(0, 0, W, h, p);
    }

    private static void light(Canvas cv, float x, float y, float rx, float ry, int[] colors, float[] at) {
        cv.save();
        cv.translate(x, y);
        cv.scale(rx, ry);
        Paint p = new Paint(Paint.DITHER_FLAG);
        p.setShader(new RadialGradient(0, 0, 1, colors, at, Shader.TileMode.CLAMP));
        cv.drawCircle(0, 0, 1, p);
        cv.restore();
    }

    /** The morning: a sun coming up, with a half dial of light around the number. */
    static Bitmap sunrise(Context c, String num, String unit, String cap, float v) {
        final float h = 142;
        return picture(c, h, cv -> {
            sky(cv, h, new int[]{0xFF16244A, 0xFF3B3F80, 0xFFB4637C}, new float[]{0, .5f, 1});
            light(cv, W / 2, h * 1.08f, 176, 122, new int[]{0xFFFFD28A, 0xBFFF9650, 0x00FF785A}, new float[]{0, .42f, 1});
            int n = 41;
            float cx = W / 2, cy = h - 2, r0 = 94, r1 = 110;
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            p.setStrokeCap(Paint.Cap.ROUND);
            for (int i = 0; i < n; i++) {
                double a = Math.PI + Math.PI * i / (n - 1);
                boolean on = i / (float) (n - 1) <= v, big = i % 10 == 0;
                p.setStrokeWidth(on ? 2.9f : 2.2f);
                p.setColor(on ? 0xFFFFF3E0 : 0x47FFFFFF);
                float in = r0 - (big ? 5 : 0);
                cv.drawLine((float) (cx + in * Math.cos(a)), (float) (cy + in * Math.sin(a)), (float) (cx + r1 * Math.cos(a)), (float) (cy + r1 * Math.sin(a)), p);
            }
            TextPaint t = Look.pen(c, 54, false, 0xFFFFFFFF, -0.035f), u = Look.pen(c, 27, false, 0xFFFFF1DC, 0);
            while (t.measureText(num) + u.measureText(unit) > 138) {
                t.setTextSize(t.getTextSize() * .95f);
                u.setTextSize(t.getTextSize() * .5f);
            }
            t.setShadowLayer(8, 0, 1, 0x59401830);
            float w = t.measureText(num) + u.measureText(unit), base = h - 39;
            cv.drawText(num, cx - w / 2, base, t);
            cv.drawText(unit, cx - w / 2 + t.measureText(num), base, u);
            TextPaint s = Look.plain(13, true, 0xFFFFF6E8);
            while (s.measureText(cap) > 184) s.setTextSize(s.getTextSize() * .96f);
            s.setShadowLayer(6, 0, 1, 0x73401830);
            Look.centred(cv, cap, cx, h - 17, s);
        });
    }

    /** One ring of the evening: how full, its colours, the number, the word under it, and its sign. */
    static final class Part {
        final float v;
        final int[] g;
        final String num, word, sign;

        Part(float v, int[] g, String num, String word, String sign) {
            this.v = v;
            this.g = g;
            this.num = num;
            this.word = word;
            this.sign = sign;
        }
    }

    private static final float[][] STARS = {{21, 22, 1.2f, .8f}, {62, 13, .9f, .5f}, {112, 9, 1.1f, .6f}, {160, 12, .9f, .7f}, {199, 8, 1.3f, .8f}, {238, 14, .8f, .5f}, {30, 52, .8f, .5f}, {283, 56, 1, .5f}, {289, 24, .9f, .6f}, {104, 40, .7f, .4f}, {196, 44, .7f, .4f}};

    /** The evening: the day's workout, calories and protein as rings of light over the night. */
    static Bitmap night(Context c, Part... parts) {
        final float h = 142;
        return picture(c, h, cv -> {
            sky(cv, h, new int[]{0xFF121637, 0xFF2A2263, 0xFF50307F}, new float[]{0, .62f, 1});
            light(cv, W * .84f, -h * .1f, 200, 118, new int[]{0x61FFD6AA, 0x00FFD6AA}, null);
            Paint s = new Paint(Paint.ANTI_ALIAS_FLAG);
            for (float[] a : STARS) {
                s.setColor(Look.alpha(0xFFFFFFFF, a[3]));
                cv.drawCircle(a[0], a[1], a[2], s);
            }
            float step = W / parts.length;
            for (int i = 0; i < parts.length; i++) {
                Part q = parts[i];
                float x = step * i + step / 2, y = 55, d = 66;
                Look.ring(cv, x, y, d, 6.4f, q.v, 0x26FFFFFF, q.g, .55f, 5);
                sign(cv, q.v >= .97f && !"dumbbell".equals(q.sign) ? "check" : q.sign, x, y, 25);
                TextPaint n = Look.pen(c, 16, true, 0xFFFFFFFF, 0), w = Look.plain(12, false, 0xFFD6D0F2);
                while (n.measureText(q.num) > step - 8) n.setTextSize(n.getTextSize() * .95f);
                String word = android.text.TextUtils.ellipsize(q.word, w, step - 8, android.text.TextUtils.TruncateAt.END).toString();
                Look.centred(cv, q.num, x, 111, n);
                Look.centred(cv, word, x, 128, w);
            }
        });
    }

    /** A saved workout: what was done, how long and how much, the record if there was one, and the body with what it trained. */
    static Bitmap lifted(Context c, boolean female, JSONObject lit, String name, String end, String[][] lines, String record) {
        final float h = 156;
        return picture(c, h, cv -> {
            sky(cv, h, new int[]{Tint.of(0xFF182B4E), Tint.of(0xFF0D182B), Tint.of(0xFF0A111F)}, new float[]{0, .58f, 1});
            light(cv, W * .82f, h * .42f, 176, 168, new int[]{0x6B22AAFF, 0x0022AAFF}, null);
            float fw = 156;
            Bitmap fig = Look.picture(Math.min(2.75f, Look.density(c)), fw, h, f -> {
                Look.body(f, c, true, female, Look.best(lit), new RectF(0, 0, fw, h), Look.levels(lit, true), true, true);
                Look.fadeIn(f, 0, fw * .46f, h);
            });
            cv.drawBitmap(fig, null, new RectF(W - fw, 0, W, h), new Paint(Paint.FILTER_BITMAP_FLAG));
            float x = 16, room = W - fw * .74f - x, y = 34;
            TextPaint t = Look.pen(c, 21, true, 0xFFFFFFFF, -0.01f);
            String title = t.measureText(name + end) * .84f <= room ? name + end : name;          // "Push day, done"; a long name stands alone
            while (t.measureText(title) > room && t.getTextSize() > 15) t.setTextSize(t.getTextSize() * .96f);
            cv.drawText(android.text.TextUtils.ellipsize(title, t, room, android.text.TextUtils.TruncateAt.END).toString(), x, y, t);
            y += 25;
            for (String[] l : lines) {
                TextPaint a = Look.plain(13.5f, true, 0xFFFFFFFF), b = Look.plain(13.5f, false, Look.SUB_D);
                cv.drawText(l[0], x, y, a);
                cv.drawText(l[1], x + a.measureText(l[0]) + 4, y, b);
                y += 20;
            }
            if (record != null && !record.isEmpty()) {
                TextPaint r = Look.plain(13, true, 0xFFFFDCA6);
                String s = android.text.TextUtils.ellipsize(record, r, room - 26, android.text.TextUtils.TruncateAt.END).toString();
                float w = r.measureText(s) + 40, top = Math.max(y - 4, h - 48);
                Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
                p.setColor(0x33FFBE5C);
                cv.drawRoundRect(x, top, x + w, top + 32, 16, 16, p);
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(1);
                p.setColor(0x73FFC878);
                cv.drawRoundRect(x + .5f, top + .5f, x + w - .5f, top + 31.5f, 16, 16, p);
                sign(cv, "trophy", x + 17, top + 16, 17, 0xFFFFC56B);
                cv.drawText(s, x + 29, top + 20.7f, r);
            }
        });
    }

    /** The ring beside a reminder, as the phone's large icon: how far along, with the number so far in it. */
    static Icon ring(Context c, float v, int[] g, String num) {
        return Icon.createWithBitmap(Look.picture(Math.min(3, Look.density(c)), 60, 60, cv -> {
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.DITHER_FLAG);
            p.setShader(new LinearGradient(0, 0, 0, 60, 0xFF1C2F57, 0xFF0C1528, Shader.TileMode.CLAMP));
            cv.drawCircle(30, 30, 30, p);
            Look.ring(cv, 30, 30, 48, 5, v, 0x24FFFFFF, g, .5f, 3);
            Look.inside(cv, c, true, 30, 30, 38, num, "", "", 50);
        }));
    }

    /** A round sign on its own light, for a supplement. */
    static Icon badge(Context c, String sign) {
        return Icon.createWithBitmap(Look.picture(Math.min(3, Look.density(c)), 60, 60, cv -> {
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.DITHER_FLAG);
            p.setShader(new LinearGradient(0, 0, 0, 60, 0xFF16423F, 0xFF0B1F26, Shader.TileMode.CLAMP));
            cv.drawCircle(30, 30, 30, p);
            light(cv, 30, 30, 26, 26, new int[]{0x732FD8C4, 0x002FD8C4}, null);
            p = new Paint(Paint.ANTI_ALIAS_FLAG);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(1.5f);
            p.setColor(0x806EF0DC);
            cv.drawCircle(30, 30, 28.5f, p);
            sign(cv, sign, 30, 30, 29, 0xFFC9FFF4);
        }));
    }

    static void sign(Canvas cv, String name, float x, float y, float s) {
        sign(cv, name, x, y, s, 0xFFFFFFFF);
    }

    /** GymDay's line signs, drawn (the same as the widgets' icons). */
    static void sign(Canvas cv, String name, float x, float y, float s, int color) {
        String d;
        switch (name) {
            case "check": d = "M5 12.6L9.6 17.2L19.2 7.4"; break;
            case "dumbbell": d = "M6.5 7L6.5 17M3.5 9.5L3.5 14.5M17.5 7L17.5 17M20.5 9.5L20.5 14.5M6.5 12L17.5 12"; break;
            case "flame": d = "M12 3.4Q13 6.2 15.2 8Q17 9.8 17 12.9Q17 15.2 15.4 16.6Q14 17.9 12 17.9Q10 17.9 8.6 16.6Q7 15.2 7 12.9Q7 10.4 9.3 7.8Q9.6 9.9 11.5 10.8Q10.8 7.4 12 3.4Z"; break;
            case "protein": d = "M7 4L7 9.2M9.6 4L9.6 9.2M4.4 4L4.4 9.2Q4.4 11.8 7 11.8Q9.6 11.8 9.6 9.2M7 11.8L7 20M16.4 20L16.4 13.8Q14 13.8 14 9.6Q14 4.6 16.4 4L16.4 13.8"; break;
            case "trophy": d = "M8 4.5L16 4.5L16 9.7Q16 13.7 12 13.7Q8 13.7 8 9.7ZM8 6L5.2 6Q5.2 9.8 8.2 10.4M16 6L18.8 6Q18.8 9.8 15.8 10.4M12 13.8L12 16.8M8.8 19.5L15.2 19.5M9.8 19.5Q9.8 16.8 12 16.8Q14.2 16.8 14.2 19.5"; break;
            case "pill": d = "M7.4 8.2L16.6 8.2Q20.4 8.2 20.4 12Q20.4 15.8 16.6 15.8L7.4 15.8Q3.6 15.8 3.6 12Q3.6 8.2 7.4 8.2ZM12 8.4L12 15.6"; break;
            case "moon": d = "M19.5 14.2Q17.8 20 12 20Q8.4 20 6.1 17.4Q4 15 4 12Q4 6.4 9.8 4.5Q8.7 8.8 11.6 12Q14.8 15.3 19.5 14.2Z"; break;
            default: d = "M12 5L12 19M5 12L19 12"; break;
        }
        Path p = new Path();
        Look.path(p, d);
        Paint q = new Paint(Paint.ANTI_ALIAS_FLAG);
        q.setStyle(Paint.Style.STROKE);
        q.setStrokeWidth(2.1f);
        q.setStrokeCap(Paint.Cap.ROUND);
        q.setStrokeJoin(Paint.Join.ROUND);
        q.setColor(color);
        cv.save();
        cv.translate(x - s / 2, y - s / 2);
        cv.scale(s / 24, s / 24);
        cv.drawPath(p, q);
        cv.restore();
    }

    // ---------------------------------------------------------------- putting them on
    /** The opened notification: these words, and the picture under them. A phone that can't show it keeps its own plain look. */
    static void open(Notification.Builder b, Context c, String title, String text, Bitmap pic) {
        open(b, c, title, text, pic, 3);
    }

    /** lines: how many the words may take (the picture gives way: it is drawn as high as is left). */
    static void open(Notification.Builder b, Context c, String title, String text, Bitmap pic, int lines) {
        try {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.note_big);
            v.setTextViewText(R.id.n_title, title);
            v.setTextViewText(R.id.n_text, text);
            if (lines != 3) v.setInt(R.id.n_text, "setMaxLines", lines);
            v.setViewVisibility(R.id.n_text, text.isEmpty() ? View.GONE : View.VISIBLE);
            if (pic == null) v.setViewVisibility(R.id.n_pic, View.GONE);
            else v.setImageViewBitmap(R.id.n_pic, pic);
            b.setCustomBigContentView(v).setStyle(new Notification.DecoratedCustomViewStyle());
        } catch (Throwable ignored) {
        }
    }

    static Notification.Action action(Context c, String words, android.app.PendingIntent tap) {
        return new Notification.Action.Builder(Icon.createWithResource(c, R.drawable.ic_stat_gym), words, tap).build();
    }
}
