package app.gymday;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.drawable.Icon;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The notifications GymDay posts: the running workout (lock screen, and on Android 16 the capsule at the top
 * through "Live Updates"), "workout saved", and the reminder on a planned gym day.
 *
 * The running workout is a card the page describes as JSON (kept in preferences as "wCard"):
 *   {"title":"Push day","text":"Bench press · set 2 of 4","chip":"Set 2/4","base":1731650000000,"paused":false,"elapsed":0,
 *    "done":5,"total":14,"segs":[4,3,3,4],"btns":[["tick","Tick set ✓"],["next","Next exercise"],["pause","Pause"]]}
 *  (1.63: the card shows two of the buttons, Tick set and Pause, as the widget does; see WeekWidget.two.)
 * The timer counts by itself from base; while paused it stands still at elapsed. A button sends its first word back to
 * the page through {@link ActionReceiver}. When the page is not in memory the buttons could do nothing, so the card
 * is then shown without them ("wOpenOnly") and a tap opens the app.
 */
final class WorkoutNotifier {
    static final String CH_WORKOUT = "workout", CH_REMIND = "reminders";
    static final int ID_WORKOUT = 1, ID_REMIND = 2, ID_SAVED = 3;
    static final String ACT = "app.gymday.ACT.";

    private WorkoutNotifier() {
    }

    static void channels(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel w = new NotificationChannel(CH_WORKOUT, "Workout in progress", NotificationManager.IMPORTANCE_LOW);
        w.setDescription("Shows your gym time while a workout is running");
        w.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        w.setShowBadge(false);
        nm.createNotificationChannel(w);
        NotificationChannel r = new NotificationChannel(CH_REMIND, "Gym reminders", NotificationManager.IMPORTANCE_DEFAULT);
        r.setDescription("A reminder on the days you planned to train");
        nm.createNotificationChannel(r);
    }

    /**
     * 1.80: a tap opens GymDay on what the notification is about, not on whatever page was open last: "workout" (the one that runs), "saved" (the one
     * just finished), "still" (the running one, with Finish asked), "today". Each has a number of its own: Android tells two of these apart by
     * the number, not by where they lead.
     */
    static PendingIntent at(Context c, String to, int req) {
        Intent i = new Intent(c, Home.class).setAction(MainActivity.ACTION_GO).putExtra("to", to).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, req, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /**
     * What a button on the card or the widget sends: handled by ActionReceiver without opening the app. 1.80: Finish opens it, on the finished
     * workout; a locked phone asks to be unlocked first.
     */
    static PendingIntent action(Context c, String what) {
        if ("finish".equals(what)) {
            Intent g = new Intent(c, Home.class).setAction(MainActivity.ACTION_GO).putExtra("to", "finish").putExtra("tok", MainActivity.widgetToken(c))
                    .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            return PendingIntent.getActivity(c, 181, g, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        }
        return press(c, what);
    }

    /** The same press without opening anything: a watch's buttons (Finish too: the phone may be in a bag). */
    private static PendingIntent press(Context c, String what) {
        Intent i = new Intent(c, ActionReceiver.class).setAction(ACT + what);
        return PendingIntent.getBroadcast(c, 20, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** The page's word for one of its buttons (the first one with that name); a plain word when the page gave none. */
    static String wordOf(JSONArray btns, String what) {
        for (int i = 0; btns != null && i < btns.length(); i++) {
            JSONArray one = btns.optJSONArray(i);
            if (one != null && what.equals(one.optString(0))) {
                String t = one.optString(1, "").trim();
                if (!t.isEmpty()) return t.length() > 40 ? t.substring(0, 40) : t;
            }
        }
        switch (what) {
            case "tick": return "Tick set";
            case "pause": return "Pause";
            case "resume": return "Resume";
            case "finish": return "Finish workout";
            default: return "Open";
        }
    }

    static boolean allowed(Context c) {
        return c.getSystemService(NotificationManager.class).areNotificationsEnabled();
    }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("gymday", Context.MODE_PRIVATE);
    }

    /** 75 000 ms -> "1:15", 3 725 000 ms -> "1:02:05". */
    static String clock(long ms) {
        long s = Math.max(0, ms / 1000), m = s / 60, h = m / 60;
        return (h > 0 ? h + ":" : "") + String.format(java.util.Locale.US, h > 0 ? "%02d:%02d" : "%d:%02d", m % 60, s % 60);
    }

    /** The card as the page last described it, or null when no workout is running. */
    static JSONObject card(Context c) {
        try {
            String j = prefs(c).getString("wCard", "");
            return j.isEmpty() ? null : new JSONObject(j);
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * The card, in the form this phone's Android accepts for the capsule. Android 16 changed its own rule between
     * releases: the first release only promotes a notification that asks to be "colorized", later ones want the
     * request below and no colour. So the phone is asked (hasPromotableCharacteristics) and the form it accepts is used.
     */
    static Notification build(Context c, JSONObject card, boolean buttons) {
        Notification n = make(c, card, buttons, false);
        if (Build.VERSION.SDK_INT >= 36) {
            try {
                if (!Live36.fit(n)) {
                    Notification tinted = make(c, card, buttons, true);
                    if (Live36.fit(tinted)) n = tinted;
                }
            } catch (Throwable ignored) {
            }
        }
        return n;
    }

    private static Notification make(Context c, JSONObject card, boolean buttons, boolean colorized) {
        channels(c);
        String title = card.optString("title", "Workout");
        boolean paused = card.optBoolean("paused", false);
        long base = (long) card.optDouble("base", System.currentTimeMillis());
        int done = card.optInt("done", 0), total = card.optInt("total", 0);
        Notification.Builder b = new Notification.Builder(c, CH_WORKOUT)
                .setSmallIcon(R.drawable.ic_stat_gym)
                .setContentTitle(paused ? title + " · paused at " + clock((long) card.optDouble("elapsed", 0)) : title)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setCategory("workout")
                .setColor(Tint.of(colorized ? 0xFF0E1726 : 0xFF3D9BFF))       // tinted: the app's dark navy as the card's background
                .setContentIntent(at(c, "workout", 182));
        if (colorized) b.setColorized(true);
        // 1.63: the page's line with the next set and its weight ("sub") goes on the sub text, which is the
        // line some phones show under the timer and stock Android shows at the top; the text line then has
        // the count, so no phone says the same thing twice. A card without "sub" (older pages) is as before.
        String text = card.optString("text", ""), sub = buttons ? card.optString("sub", "").trim() : "", count = total > 0 ? done + " of " + total + " sets" : "";
        if (sub.length() > 120) sub = sub.substring(0, 120);
        b.setContentText(!buttons ? "Tap to open GymDay and carry on" : !sub.isEmpty() ? (count.isEmpty() ? null : count) : text);
        if (!sub.isEmpty()) b.setSubText(sub);
        else if (total > 0) b.setSubText(count);
        if (paused) {
            b.setShowWhen(false);
        } else {
            b.setWhen(base).setShowWhen(true).setUsesChronometer(true);
        }
        if (buttons) {
            // 1.63: only Tick set and Pause on the card, the same two as on the widget (1.60), so both words
            // show in full: Tick set (Resume when paused, Finish when every set is ticked) and Pause (Finish when paused). Next
            // exercise is not on the card. The words are the page's own.
            JSONArray btns = card.optJSONArray("btns");
            for (String w : WeekWidget.two(btns)) {
                if (w == null) continue;
                b.addAction(new Notification.Action.Builder(Icon.createWithResource(c, R.drawable.ic_stat_gym), wordOf(btns, w), action(c, w)).build());
            }
        }
        if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        // Android 16 Live Updates: ask for this ongoing notification to be promoted to the capsule at the top of the
        // screen. Older versions ignore the request.
        b.getExtras().putBoolean("android.requestPromotedOngoing", true);
        boolean styled = false;
        if (Build.VERSION.SDK_INT >= 36) {
            try {
                Live36.dress(b, card, paused);
                styled = true;
            } catch (Throwable ignored) {       // a phone whose Android 16 lacks a piece of this: the plain bar below still works
            }
        }
        if (!styled && total > 0) b.setProgress(total, Math.min(done, total), false);
        if (!styled && buttons) live(c, b, card, paused);
        return b.build();
    }

    /** 1.66, before Android 16: the opened card in the new look, with its own Tick set and Pause (so the plain buttons go). */
    private static void live(Context c, Notification.Builder b, JSONObject card, boolean paused) {
        try {
            android.widget.RemoteViews v = new android.widget.RemoteViews(c.getPackageName(), R.layout.note_live);
            String ex = card.optString("ex", ""), set = card.optString("set", ""), aim = card.optString("aim", "");
            v.setTextViewText(R.id.l_ex, ex.isEmpty() ? card.optString("title", "Workout") : ex);
            v.setTextViewText(R.id.l_set, (paused ? "Paused · " : "") + (set.isEmpty() ? card.optString("text", "") : aim.isEmpty() ? set : set + " · " + aim));
            long now = System.currentTimeMillis(), base = (long) card.optDouble("base", now);
            v.setViewVisibility(R.id.l_timer, paused ? android.view.View.GONE : android.view.View.VISIBLE);
            v.setViewVisibility(R.id.l_frozen, paused ? android.view.View.VISIBLE : android.view.View.GONE);
            v.setChronometer(R.id.l_timer, android.os.SystemClock.elapsedRealtime() - Math.max(0, now - base), null, !paused);
            v.setTextViewText(R.id.l_frozen, clock((long) card.optDouble("elapsed", 0)));
            int done = card.optInt("done", 0), total = card.optInt("total", 0);
            JSONArray s = card.optJSONArray("segs");
            v.setViewVisibility(R.id.l_segs, total > 0 && s != null && s.length() > 0 ? android.view.View.VISIBLE : android.view.View.GONE);
            if (total > 0 && s != null && s.length() > 0) {
                int[] list = new int[s.length()];
                for (int i = 0; i < list.length; i++) list[i] = s.optInt(i, 0);
                v.setImageViewBitmap(R.id.l_seg, Look.segsOf(c, false, 300, list, done));
                v.setImageViewBitmap(R.id.l_segd, Look.segsOf(c, true, 300, list, done));
                v.setContentDescription(R.id.l_segs, done + " of " + total + " sets done");
            }
            String[] two = WeekWidget.two(card.optJSONArray("btns"));
            int[][] ids = {{R.id.l_b0, R.id.l_b0t, R.id.l_b0i}, {R.id.l_b1, R.id.l_b1t, R.id.l_b1i}};
            for (int i = 0; i < 2; i++) {
                v.setViewVisibility(ids[i][0], two[i] == null ? android.view.View.GONE : android.view.View.VISIBLE);
                if (two[i] == null) continue;
                v.setTextViewText(ids[i][1], WeekWidget.label(two[i]));
                v.setImageViewResource(ids[i][2], WeekWidget.icon(two[i]));
                v.setContentDescription(ids[i][0], WeekWidget.label(two[i]));
                v.setOnClickPendingIntent(ids[i][0], action(c, two[i]));
            }
            b.setCustomBigContentView(v).setStyle(new Notification.DecoratedCustomViewStyle());
            // the card has its own two buttons, so the plain ones under it go; a watch, which can't draw the card, keeps them
            Notification.WearableExtender watch = new Notification.WearableExtender();
            for (String k : two) if (k != null) watch.addAction(new Notification.Action.Builder(null, WeekWidget.label(k), press(c, k)).build());
            b.setActions().extend(watch);
        } catch (Throwable ignored) {
        }
    }

    /** Posts (or updates) the card from what is kept in preferences. keepAlive also keeps the app in memory so the buttons work. */
    static void show(Context c, boolean keepAlive) {
        JSONObject card = card(c);
        if (card == null) return;
        boolean buttons = !prefs(c).getBoolean("wOpenOnly", false);
        c.getSystemService(NotificationManager.class).notify(ID_WORKOUT, build(c, card, buttons));
        if (keepAlive) WorkoutService.ensure(c);
    }

    /** The page is gone (app swiped away or closed by the phone): the buttons cannot do anything, so offer "tap to open" instead. */
    static void openOnly(Context c) {
        if (card(c) == null) return;
        prefs(c).edit().putBoolean("wOpenOnly", true).apply();
        try {
            show(c, false);
        } catch (Throwable ignored) {
        }
        try {
            WeekWidget.refresh(c);
        } catch (Throwable ignored) {
        }
    }

    static void clearWorkout(Context c) {
        prefs(c).edit().remove("wCard").remove("wOpenOnly").apply();
        WorkoutService.stop(c);
        c.getSystemService(NotificationManager.class).cancel(ID_WORKOUT);
    }

    /** After Finish was pressed on the card or the widget: a quiet note that the workout is saved. */
    static void saved(Context c, String title, String text) {
        channels(c);
        Notification n = new Notification.Builder(c, CH_WORKOUT)
                .setSmallIcon(R.drawable.ic_stat_gym)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setColor(Tint.of(0xFF3D9BFF))
                .setAutoCancel(true)
                .setContentIntent(at(c, "saved", 183))
                .build();
        c.getSystemService(NotificationManager.class).notify(ID_SAVED, n);
    }

    /**
     * 1.66: the same with its numbers ({"title":"Push day saved","text":...,"name":"Push day","min":58,"kg":"7,420 kg","sets":16,"rec":"Bench press
     * 62.5 kg","lit":{...}}): opened, the body with what the workout trained, and the record if there was one.
     */
    static void saved(Context c, JSONObject o) {
        String title = o.optString("title", "Workout saved"), text = o.optString("text", "");
        channels(c);
        Notification.Builder b = new Notification.Builder(c, CH_WORKOUT)
                .setSmallIcon(R.drawable.ic_stat_gym)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setColor(Tint.of(0xFF3D9BFF))
                .setAutoCancel(true)
                .setContentIntent(at(c, "saved", 183));
        try {
            java.util.List<String[]> l = new java.util.ArrayList<>();
            if (o.optInt("min", 0) > 0) l.add(new String[]{Face.hm(o.optInt("min")), "in the gym"});
            if (!o.optString("kg", "").isEmpty()) l.add(new String[]{o.optString("kg"), "lifted"});
            else if (o.optInt("sets", 0) > 0) l.add(new String[]{String.valueOf(o.optInt("sets")), o.optInt("sets") == 1 ? "set" : "sets"});
            JSONObject x = Brief.data(c).optJSONObject("x");
            int sets = o.optInt("sets", 0);
            Notes.open(b, c, title, (sets > 0 ? sets + (sets == 1 ? " set. " : " sets. ") : "") + "Tap to see how it went.", Notes.lifted(c, x != null && "f".equals(x.optString("sex")), o.optJSONObject("lit"), o.optString("name", "Workout"), ", done", l.toArray(new String[0][]), o.optString("rec", "")));
        } catch (Throwable ignored) {
        }
        c.getSystemService(NotificationManager.class).notify(ID_SAVED, b.build());
    }

    /** 1.66: the reminder on a planned gym day: opened, the day's muscles and how long it takes, with Start. */
    static void gymDay(Context c, String name) {
        channels(c);
        String text = "Time for the gym. Tap to open GymDay.";
        Notification.Builder b = new Notification.Builder(c, CH_REMIND)
                .setSmallIcon(R.drawable.ic_stat_gym)
                .setColor(Tint.of(0xFF3D9BFF))
                .setContentTitle(name + " today")
                .setContentText(text)
                .setAutoCancel(true)
                .setContentIntent(at(c, "today", 185));
        try {
            Face.Day t = new Face.Day(c, System.currentTimeMillis());
            String[] due = t.due();
            if (due != null && due[0].equals(name)) {
                JSONObject days = t.x.optJSONObject("days"), one = days == null ? null : days.optJSONObject(due[1]);
                int n = one == null ? 0 : one.optInt("n", 0), m = one == null ? 0 : one.optInt("m", 0);
                Intent go = new Intent(c, Home.class).setAction(MainActivity.ACTION_START).putExtra("day", due[1]).putExtra("tok", MainActivity.widgetToken(c)).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                b.addAction(Notes.action(c, "Start", PendingIntent.getActivity(c, 81, go, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)));
                java.util.List<String[]> l = new java.util.ArrayList<>();
                if (n > 0) l.add(new String[]{String.valueOf(n), n == 1 ? "exercise" : "exercises"});
                if (m > 0) l.add(new String[]{"About " + m + " min", ""});
                if (one != null && one.optJSONObject("lit") != null) Notes.open(b, c, name + " today", "Time for the gym.", Notes.lifted(c, "f".equals(t.x.optString("sex")), one.optJSONObject("lit"), name, "", l.toArray(new String[0][]), ""));
            }
        } catch (Throwable ignored) {
        }
        c.getSystemService(NotificationManager.class).notify(ID_REMIND, b.build());
    }

    /** to: where a tap leads ("still": the running workout, with Finish asked). */
    static void remind(Context c, String title, String text, String to) {
        channels(c);
        Notification n = new Notification.Builder(c, CH_REMIND)
                .setSmallIcon(R.drawable.ic_stat_gym)
                .setContentTitle(title)
                .setContentText(text)
                .setAutoCancel(true)
                .setContentIntent(at(c, to, 184))
                .build();
        c.getSystemService(NotificationManager.class).notify(ID_REMIND, n);
    }
}
