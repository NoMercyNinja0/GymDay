package app.gymday;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONObject;

/**
 * 1.78 (118): meal photos taken without internet. While some are still to be read and there is no internet, the phone waits for it (a job that needs a network
 * costs nothing until then). When it comes: with GymDay open behind another app the page reads them, and the job keeps it awake for that; with GymDay closed the
 * phone says so, and a tap opens GymDay, which reads them at once. The page writes what there is as {"n":1,"on":false,"title":"…","text":"…"} (waitread178.js).
 */
public class WaitJob extends JobService {
    static final int JOB = 178;
    static final long PATIENCE = 45000;
    private static WaitJob running;
    private JobParameters params;
    private final Handler h = new Handler(Looper.getMainLooper());

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("gymday", Context.MODE_PRIVATE);
    }

    static void set(Context c, String json) {
        JSONObject o;
        try {
            o = new JSONObject(json);
        } catch (Exception e) {
            o = new JSONObject();
        }
        JobScheduler js = c.getSystemService(JobScheduler.class);
        if (o.optInt("n", 0) <= 0) {
            prefs(c).edit().remove("wReads").apply();
            js.cancel(JOB);
            over();
            return;
        }
        prefs(c).edit().putString("wReads", o.toString()).apply();
        if (o.optBoolean("on", false)) return;          // there is internet: the page is reading them
        js.schedule(new JobInfo.Builder(JOB, new ComponentName(c, WaitJob.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }

    /** What to say, or null when nothing waits any more. */
    static JSONObject waiting(Context c) {
        try {
            JSONObject o = new JSONObject(prefs(c).getString("wReads", "{}"));
            return o.optInt("n", 0) > 0 ? o : null;
        } catch (Exception e) {
            return null;
        }
    }

    private static void say(Context c) {
        JSONObject o = waiting(c);
        if (o != null) Tell.show(c, "read", o.optString("title", "You\u2019re back online"), o.optString("text", "Tap to have your meal photo read."), "waitread");
    }

    @Override
    public boolean onStartJob(JobParameters p) {
        if (waiting(this) == null || MainActivity.shown) return false;          // on the screen: the page sees to it
        if (!MainActivity.wake("window.WaitRead178&&WaitRead178.run()")) {
            say(this);
            return false;
        }
        params = p;
        running = this;
        h.postDelayed(() -> {          // the page did not get it done: the person can
            if (params == null) return;
            say(this);
            finish();
        }, PATIENCE);
        return true;
    }

    private void finish() {
        JobParameters p = params;
        params = null;
        if (running == this) running = null;
        h.removeCallbacksAndMessages(null);
        if (p != null) jobFinished(p, false);
    }

    private static void over() {
        WaitJob j = running;
        if (j != null) j.h.post(j::finish);
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        params = null;
        if (running == this) running = null;
        h.removeCallbacksAndMessages(null);
        return waiting(this) != null;
    }
}
