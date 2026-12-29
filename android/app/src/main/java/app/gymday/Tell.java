package app.gymday;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;

import org.json.JSONObject;

/**
 * 1.78: a notification that says something at once, and opens GymDay where it belongs: a meal photo that has been read (the page asks for it while GymDay is
 * behind another app), or that can be read now that the phone is online again (WaitJob). What it opens ("to") is one of the page's own names (native.js
 * onShortcut); anything else opens GymDay as usual.
 */
final class Tell {
    static final String CH = "answers";
    static final int ID0 = 60;

    private Tell() {
    }

    /** Letters, digits and a few signs: the names of places in GymDay, never an address. */
    static boolean okTo(String to) {
        return to != null && to.matches("[a-z][a-z0-9]{1,20}(:[A-Za-z0-9_-]{1,64})?");
    }

    static String line(String s, int max) {
        if (s == null) return "";
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < s.length() && b.length() < max; i++) b.append(Character.isISOControl(s.charAt(i)) ? ' ' : s.charAt(i));
        return b.toString().trim();
    }

    /** One place for each id: a second message with the same id takes the first one's place, without a sound. */
    static int idOf(String id) {
        return ID0 + Math.abs((id == null ? "" : id).hashCode() % 30);
    }

    static void show(Context c, String json) {
        try {
            JSONObject o = new JSONObject(json);
            show(c, o.optString("id", "tell"), o.optString("title", ""), o.optString("text", ""), o.optString("to", ""));
        } catch (Exception ignored) {
        }
    }

    static void show(Context c, String id, String title, String text, String to) {
        title = line(title, 90);
        text = line(text, 300);
        if (title.isEmpty()) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel ch = new NotificationChannel(CH, "Meal photos", NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription("When a meal photo that was waiting for internet has been read");
        nm.createNotificationChannel(ch);
        Intent i = new Intent(c, Home.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (okTo(to)) i.setAction(MainActivity.ACTION_GO).putExtra("to", to);
        int n = idOf(id);
        nm.notify(n, new Notification.Builder(c, CH).setSmallIcon(R.drawable.ic_stat_gym).setColor(Tint.of(0xFF3D9BFF)).setContentTitle(title).setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text)).setAutoCancel(true).setOnlyAlertOnce(true)
                .setContentIntent(PendingIntent.getActivity(c, 400 + n, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build());
    }

    static void gone(Context c, String id) {
        c.getSystemService(NotificationManager.class).cancel(idOf(id));
    }
}
