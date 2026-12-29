package app.gymday;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** 1.28, "forgot to log?": the workouts a watch or another app put into Health Connect, as the app reads them.
 *  Android's own Health Connect and Google's library number the kinds of exercise differently, so each side
 *  says the kind in words first ("gym" for strength training, weightlifting and calisthenics). */
final class Sessions {
    private Sessions() {
    }

    static final class Row {
        final long start, end;
        final String kind, title, app;
        String id = "", type = "";          // 1.78: its own number in Health Connect, and what it was ("running", "yoga")

        Row(long start, long end, String kind, String title, String app) {
            this.start = start;
            this.end = end;
            this.kind = kind == null ? "other" : kind;
            this.title = title == null ? "" : title;
            this.app = app == null ? "" : app;
        }

        Row more(String id, String type) {
            this.id = id == null ? "" : id;
            this.type = type == null ? "" : type;
            return this;
        }
    }

    /** Leaves out GymDay's own workouts (it writes them there when asked) and anything under a minute or over a day; oldest first, the
     *  newest 200 at most. (Until 1.77: 10 minutes to 5 hours; "forgot to log?" looks at the length itself now, missed.js.) */
    static String json(List<Row> rows, String self) {
        try {
            List<Row> keep = new ArrayList<>();
            for (Row r : rows) {
                if (r == null || r.app.equals(self)) continue;
                long d = r.end - r.start;
                if (d < 60000L || d > 24 * 3600000L) continue;
                keep.add(r);
            }
            Collections.sort(keep, (a, b) -> Long.compare(a.start, b.start));
            JSONArray a = new JSONArray();
            for (Row r : keep.subList(Math.max(0, keep.size() - 200), keep.size())) {
                JSONObject o = new JSONObject();
                o.put("s", r.start);
                o.put("e", r.end);
                o.put("kind", r.kind);
                o.put("title", r.title.length() > 60 ? r.title.substring(0, 60) : r.title);
                o.put("app", r.app);
                if (!r.id.isEmpty()) o.put("id", r.id);
                if (!r.type.isEmpty()) o.put("type", r.type);
                a.put(o);
            }
            JSONObject out = new JSONObject();
            out.put("ok", true);
            out.put("items", a);
            return out.toString();
        } catch (Exception e) {
            return "{\"ok\":false}";
        }
    }
}
