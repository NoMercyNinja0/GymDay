package app.gymday;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.service.notification.StatusBarNotification;

import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.installations.FirebaseInstallations;
import com.google.firebase.messaging.FirebaseMessaging;

import org.json.JSONObject;

import java.util.Map;

/**
 * 1.78 (18): notifications from clubs. The page turns them on (Android.pushOn) with what GymDay's server hands out: the public values of the Firebase project.
 * Until then Google's library is not started at all: nothing is asked of Google and the phone has no address there. What comes is data only (who and where, never
 * the words of a message); GymDay shows it itself, and not while it is open: then the page looks for what is new instead.
 */
final class Push {
    static final String CH = "clubs", CH_ASK = "workin";
    static final int ID = 58;
    private static final String KEEP = "push";

    private Push() {
    }

    interface Say {
        void token(String t);
    }

    private static SharedPreferences keep(Context c) {
        return c.getSharedPreferences(KEEP, Context.MODE_PRIVATE);
    }

    /** The project's values, or null when one is missing or looks wrong. */
    static FirebaseOptions options(String json) {
        try {
            JSONObject o = new JSONObject(json);
            String project = o.optString("project"), app = o.optString("app"), sender = o.optString("sender"), key = o.optString("key");
            if (!project.matches("[a-z0-9-]{4,40}") || !app.matches("[0-9]+:[0-9]+:android:[0-9a-f]+") || !sender.matches("[0-9]{6,20}") || !key.matches("[A-Za-z0-9_-]{20,80}")) return null;
            return new FirebaseOptions.Builder().setProjectId(project).setApplicationId(app).setGcmSenderId(sender).setApiKey(key).build();
        } catch (Exception e) {
            return null;
        }
    }

    /** Google's library with the kept values: when the page turns it on, and when the phone starts GymDay for a message (App). False: not turned on. */
    static boolean start(Context c) {
        try {
            String kept = keep(c).getString("cfg", "");
            if (kept.isEmpty()) return false;
            FirebaseOptions o = options(kept);
            if (o == null) return false;
            for (FirebaseApp a : FirebaseApp.getApps(c)) {
                if (!FirebaseApp.DEFAULT_APP_NAME.equals(a.getName())) continue;
                if (o.equals(a.getOptions())) return true;
                a.delete();          // another project now
            }
            FirebaseApp.initializeApp(c.getApplicationContext(), o);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    /** {"android":{"project","app","sender","key"},…}: starts it and says this phone's address, when Google gives one (a phone without Google's services has none). */
    static void on(Context c, String json, Say say) {
        try {
            JSONObject a = new JSONObject(json).optJSONObject("android");
            if (a == null || options(a.toString()) == null) return;
            keep(c).edit().putString("cfg", a.toString()).apply();
            if (!start(c)) return;
            FirebaseMessaging.getInstance().getToken().addOnCompleteListener(t -> {
                if (t.isSuccessful() && t.getResult() != null) say.token(t.getResult());
            });
        } catch (Exception ignored) {
        }
    }

    /** Signed out, or switched off: the address is given back, so that whatever is still on its way is lost, and what is showing goes. */
    static void off(Context c) {
        try {
            if (keep(c).getString("cfg", "").isEmpty()) return;
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            for (StatusBarNotification s : nm.getActiveNotifications()) if (s.getId() == ID) nm.cancel(s.getTag(), ID);
            if (start(c)) FirebaseMessaging.getInstance().deleteToken().addOnCompleteListener(t -> {
                try {
                    FirebaseInstallations.getInstance().delete();
                } catch (Exception ignored) {
                }
            });
        } catch (Exception ignored) {
        }
        keep(c).edit().clear().apply();
    }

    /** What came from the server through Google. */
    static void got(Context c, Map<String, String> d) {
        if (d == null || keep(c).getString("cfg", "").isEmpty()) return;          // switched off meanwhile
        String title = Tell.line(d.get("title"), 120), text = Tell.line(d.get("body"), 300), go = d.get("go"), kind = Tell.line(d.get("kind"), 12), tag = Tell.line(d.get("tag"), 80);
        if (title.isEmpty()) return;
        if (!Tell.okTo(go)) go = "";
        if (MainActivity.shown && MainActivity.wake("window.__pushNews&&window.__pushNews(" + JSONObject.quote(kind) + "," + JSONObject.quote(go) + ")")) return;
        boolean ask = "workin".equals(kind);
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel ch = ask ? new NotificationChannel(CH_ASK, "Someone wants to work in", NotificationManager.IMPORTANCE_HIGH) : new NotificationChannel(CH, "From your clubs", NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription(ask ? "When a club mate asks to do your workout with you" : "Messages, comments, planned workouts and days sent to you");
        nm.createNotificationChannel(ch);
        Intent i = new Intent(c, Home.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (!go.isEmpty()) i.setAction(MainActivity.ACTION_GO).putExtra("to", go);
        if (tag.isEmpty()) tag = kind;
        Notification.Builder b = new Notification.Builder(c, ask ? CH_ASK : CH).setSmallIcon(R.drawable.ic_stat_gym).setColor(Tint.of(0xFF3D9BFF)).setContentTitle(title).setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text)).setAutoCancel(true).setShowWhen(true).setCategory("chat".equals(kind) ? Notification.CATEGORY_MESSAGE : Notification.CATEGORY_SOCIAL)
                .setContentIntent(PendingIntent.getActivity(c, 500 + (tag.hashCode() & 0xFFFF), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        if (ask) b.setTimeoutAfter(45 * 60000L);          // an asking is about now
        nm.notify(tag, ID, b.build());
    }
}
