package app.gymday;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 1.66: logging from a widget or a notification without opening GymDay ("+ Idli, sambar", "Add paneer", "Taken").
 * The log lives in the page, so a tap is kept here until the page next runs, then added once with the time of the tap. Until
 * then the widgets count it (its calories and protein), so the numbers are right at once. A tap can be undone for ten minutes.
 *
 * In the preferences: "wLogs", a list of {"id":"w1766...","k":"food"|"supp","day":"2026-12-22","t":<ms>,"m":"b" (the meal),"n":"Idli,
 * sambar","kcal":320,"p":9,"ids":[the page's own entries it copies, or the supplement's plan]}; "wUndo", the ids the page still has to take out
 * again; "wLast", the last tap (for Undo). The page reads both with Android.widgetLogs() and answers with widgetLogsDone(ids).
 */
final class WLog {
    static final String ACT_ADD = "app.gymday.WLOG", ACT_UNDO = "app.gymday.WUNDO";
    static final long UNDO_FOR = 10 * 60000L;

    private WLog() { }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("gymday", Context.MODE_PRIVATE);
    }

    private static JSONArray list(Context c, String key) {
        try {
            return new JSONArray(prefs(c).getString(key, "[]"));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    /** Keeps one tap. sug: what the page offered ({"n","kcal","p","ids"}, for a supplement {"k":"supp","n","ids"}). Returns its id. */
    static synchronized String add(Context c, JSONObject sug, String meal, long now) {
        try {
            JSONObject last = last(c, now);
            // the same button pressed twice within two seconds is one tap
            if (last != null && now - last.optLong("t") < 2000 && sug.optString("n").equals(last.optString("n"))) return last.optString("id");
            JSONObject o = new JSONObject();
            String id = "w" + now;
            o.put("id", id).put("k", sug.optString("k", "food")).put("day", Nudges.dayKey(now)).put("t", now).put("m", meal == null ? "" : meal)
                    .put("n", sug.optString("n", "")).put("kcal", sug.optDouble("kcal", 0)).put("p", sug.optDouble("p", 0)).put("ids", sug.optJSONArray("ids") == null ? new JSONArray() : sug.optJSONArray("ids"));
            JSONArray l = list(c, "wLogs");
            l.put(o);
            prefs(c).edit().putString("wLogs", l.toString()).putString("wLast", o.toString()).commit();
            return id;
        } catch (Exception e) {
            return "";
        }
    }

    /** The last tap while it can still be undone, else null. */
    static JSONObject last(Context c, long now) {
        try {
            JSONObject o = new JSONObject(prefs(c).getString("wLast", "{}"));
            long t = o.optLong("t", 0);
            return t > 0 && now >= t && now - t < UNDO_FOR && Nudges.dayKey(now).equals(o.optString("day")) ? o : null;
        } catch (Exception e) {
            return null;
        }
    }

    /** Takes the last tap back: out of the list, or, when the page has it already, asks the page to take it out. */
    static synchronized boolean undo(Context c, long now) {
        JSONObject o = last(c, now);
        if (o == null) return false;
        String id = o.optString("id");
        JSONArray l = list(c, "wLogs"), keep = new JSONArray();
        boolean here = false;
        for (int i = 0; i < l.length(); i++) {
            JSONObject x = l.optJSONObject(i);
            if (x != null && id.equals(x.optString("id"))) here = true;
            else if (x != null) keep.put(x);
        }
        SharedPreferences.Editor e = prefs(c).edit().putString("wLogs", keep.toString()).remove("wLast");
        if (!here) {
            JSONArray u = list(c, "wUndo");
            u.put(o);
            e.putString("wUndo", u.toString());
        }
        e.commit();
        return true;
    }

    /** For the page: {"add":[...],"undo":[ids]}, or "" when there is nothing. */
    static synchronized String waiting(Context c) {
        try {
            JSONArray add = list(c, "wLogs"), u = list(c, "wUndo"), undo = new JSONArray();
            if (add.length() == 0 && u.length() == 0) return "";
            for (int i = 0; i < u.length(); i++) undo.put(u.getJSONObject(i).optString("id"));
            return new JSONObject().put("add", add).put("undo", undo).toString();
        } catch (Exception e) {
            return "";
        }
    }

    /** The page has added (or taken out) these: they are in its own numbers from here on. */
    static synchronized void done(Context c, JSONArray ids) {
        java.util.HashSet<String> s = new java.util.HashSet<>();
        for (int i = 0; i < ids.length(); i++) s.add(ids.optString(i));
        SharedPreferences.Editor e = prefs(c).edit();
        for (String key : new String[]{"wLogs", "wUndo"}) {
            JSONArray l = list(c, key), keep = new JSONArray();
            for (int i = 0; i < l.length(); i++) {
                JSONObject x = l.optJSONObject(i);
                if (x != null && !s.contains(x.optString("id"))) keep.put(x);
            }
            e.putString(key, keep.toString());
        }
        e.commit();
    }

    /** {calories, protein} of today's taps the page has not added yet, less what it still has to take out. */
    static double[] sums(Context c, long now) {
        double[] out = {0, 0};
        String today = Nudges.dayKey(now);
        JSONArray l = list(c, "wLogs"), u = list(c, "wUndo");
        for (int i = 0; i < l.length(); i++) {
            JSONObject x = l.optJSONObject(i);
            if (x == null || !"food".equals(x.optString("k", "food")) || !today.equals(x.optString("day"))) continue;
            out[0] += x.optDouble("kcal", 0);
            out[1] += x.optDouble("p", 0);
        }
        for (int i = 0; i < u.length(); i++) {
            JSONObject x = u.optJSONObject(i);
            if (x == null || !"food".equals(x.optString("k", "food")) || !today.equals(x.optString("day"))) continue;
            out[0] -= x.optDouble("kcal", 0);
            out[1] -= x.optDouble("p", 0);
        }
        return out;
    }

    /** Whether a tap today logged this meal (the page may not have it yet). */
    static boolean has(Context c, String meal, long now) {
        String today = Nudges.dayKey(now);
        JSONArray l = list(c, "wLogs");
        for (int i = 0; i < l.length(); i++) {
            JSONObject x = l.optJSONObject(i);
            if (x != null && meal.equals(x.optString("m")) && today.equals(x.optString("day"))) return true;
        }
        return false;
    }

    /** What pressing + sends: handled by ActionReceiver without opening GymDay. req: one number for each place that has a +. */
    static PendingIntent adds(Context c, JSONObject sug, String meal, int req) {
        Intent i = new Intent(c, ActionReceiver.class).setAction(ACT_ADD).putExtra("sug", sug.toString()).putExtra("meal", meal).putExtra("from", req);
        return PendingIntent.getBroadcast(c, req, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static PendingIntent undoes(Context c, int req) {
        return PendingIntent.getBroadcast(c, req, new Intent(c, ActionReceiver.class).setAction(ACT_UNDO), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
