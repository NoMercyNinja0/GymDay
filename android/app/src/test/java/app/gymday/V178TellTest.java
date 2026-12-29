package app.gymday;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.content.Context;
import android.content.Intent;
import android.os.Looper;

import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.Shadows;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;

import java.time.Duration;

/** 1.78 (118): meal photos without internet: the phone waits for it, and says when they were read or can be. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34, 36})
public class V178TellTest {
    private Context c;
    private NotificationManager nm;
    private JobScheduler js;
    private static final String WAIT = "{\"n\":1,\"on\":false,\"title\":\"You’re back online\",\"text\":\"Tap to have your lunch photo read.\",\"late\":\"x\"}";

    @Before
    public void start() {
        c = RuntimeEnvironment.getApplication();
        nm = c.getSystemService(NotificationManager.class);
        js = c.getSystemService(JobScheduler.class);
        c.getSharedPreferences("gymday", Context.MODE_PRIVATE).edit().clear().commit();
        nm.cancelAll();
        js.cancelAll();
        MainActivity.shown = false;
    }

    private Notification last() {
        return Shadows.shadowOf(nm).getNotification(Tell.idOf("read"));
    }

    private static Intent opens(Notification n) {
        return Shadows.shadowOf(n.contentIntent).getSavedIntent();
    }

    @Test
    public void itSaysItAndOpensTheRightPlace() throws Exception {
        Tell.show(c, new JSONObject().put("id", "read").put("title", "Your lunch photo has been read").put("text", "Idli and Sambar. Tap to check them.").put("to", "waitread").toString());
        Notification n = last();
        assertEquals("Your lunch photo has been read", String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TITLE)));
        assertEquals("Idli and Sambar. Tap to check them.", String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TEXT)));
        assertEquals(MainActivity.ACTION_GO, opens(n).getAction());
        assertEquals("waitread", opens(n).getStringExtra("to"));
        assertTrue((n.flags & Notification.FLAG_AUTO_CANCEL) != 0 && (n.flags & Notification.FLAG_ONLY_ALERT_ONCE) != 0);
        Tell.show(c, new JSONObject().put("id", "read").put("title", "Your dinner photo has been read").put("text", "x").toString());
        assertEquals("one place for one thing", 1, Shadows.shadowOf(nm).getAllNotifications().size());
        assertNull("no place given: GymDay as usual", opens(last()).getStringExtra("to"));
        Tell.gone(c, "read");
        assertNull(last());
    }

    @Test
    public void whatThePageSendsIsOnlyWords() throws Exception {
        for (String bad : new String[]{"", "https://x.y", "a b", "waitread\n", "../x", "A", "club:" + new String(new char[70]).replace('\0', 'a'), "club:a/b"}) assertFalse(bad, Tell.okTo(bad));
        for (String ok : new String[]{"waitread", "club:2f1a-9_b", "workin", "food"}) assertTrue(ok, Tell.okTo(ok));
        assertFalse(Tell.okTo(null));
        Tell.show(c, "not json");
        Tell.show(c, "{}");
        Tell.show(c, new JSONObject().put("id", "read").put("title", "\n \n").toString());
        assertEquals("nothing to say: nothing is shown", 0, Shadows.shadowOf(nm).getAllNotifications().size());
        Tell.show(c, new JSONObject().put("id", "read").put("title", "a\nb" + new String(new char[200]).replace('\0', 'c')).put("text", new String(new char[2000]).replace('\0', 'd')).put("to", "bad place").toString());
        assertEquals(90, String.valueOf(last().extras.getCharSequence(Notification.EXTRA_TITLE)).length());
        assertTrue(String.valueOf(last().extras.getCharSequence(Notification.EXTRA_TITLE)).startsWith("a bc"));
        assertEquals(300, String.valueOf(last().extras.getCharSequence(Notification.EXTRA_TEXT)).length());
        assertFalse(opens(last()).hasExtra("to"));
    }

    @Test
    public void thePhoneWaitsForInternetOnlyWhileThereIsNone() {
        WaitJob.set(c, WAIT);
        assertEquals(1, js.getAllPendingJobs().size());
        JobInfo i = js.getAllPendingJobs().get(0);
        assertEquals(JobInfo.NETWORK_TYPE_ANY, i.getNetworkType());
        assertTrue(i.isPersisted());
        assertFalse(i.isPeriodic());
        WaitJob.set(c, WAIT);
        assertEquals("still one", 1, js.getAllPendingJobs().size());
        WaitJob.set(c, "{\"n\":0}");
        assertEquals("all read", 0, js.getAllPendingJobs().size());
        assertNull(WaitJob.waiting(c));
        WaitJob.set(c, WAIT.replace("\"on\":false", "\"on\":true"));
        assertEquals("with internet the page reads them", 0, js.getAllPendingJobs().size());
        assertNotNull(WaitJob.waiting(c));
        WaitJob.set(c, "nonsense");
        assertNull(WaitJob.waiting(c));
    }

    @Test
    public void onlineAgainWithGymDayClosed() {
        WaitJob.set(c, WAIT);
        WaitJob j = Robolectric.setupService(WaitJob.class);
        MainActivity.shown = true;
        assertFalse(j.onStartJob(null));
        assertNull("on the screen: nothing is said", last());
        MainActivity.shown = false;
        assertFalse(j.onStartJob(null));
        assertEquals("Tap to have your lunch photo read.", String.valueOf(last().extras.getCharSequence(Notification.EXTRA_TEXT)));
        assertEquals("waitread", opens(last()).getStringExtra("to"));
        nm.cancelAll();
        WaitJob.set(c, "{\"n\":0}");
        assertFalse(j.onStartJob(null));
        assertNull("nothing waits any more: nothing is said", last());
    }

    @Test
    public void onlineAgainWithGymDayBehindAnotherApp() {
        ActivityController<MainActivity> a = Robolectric.buildActivity(MainActivity.class).create().start().resume();
        assertTrue(MainActivity.shown);
        a.pause().stop();
        assertFalse(MainActivity.shown);
        WaitJob.set(c, WAIT);
        WaitJob j = Robolectric.setupService(WaitJob.class);
        JobParameters p = org.robolectric.util.ReflectionHelpers.newInstance(JobParameters.class);
        assertTrue("the page is woken, and the phone stays awake for it", j.onStartJob(p));
        Shadows.shadowOf(Looper.getMainLooper()).idle();
        assertNull(last());
        WaitJob.set(c, "{\"n\":0}");          // read
        Shadows.shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(60));
        assertNull("read by the page: only the page says so", last());
        assertTrue(Shadows.shadowOf(j).getIsJobFinished());
        // and when the page does not get it done
        WaitJob.set(c, WAIT);
        j = Robolectric.setupService(WaitJob.class);
        assertTrue(j.onStartJob(p));
        Shadows.shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(44));
        assertNull(last());
        Shadows.shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(2));
        assertNotNull("after a while the person is told", last());
        assertTrue(Shadows.shadowOf(j).getIsJobFinished());
        assertTrue("stopped by the phone: again later", j.onStopJob(p));
        a.destroy();
        assertFalse(MainActivity.wake("1"));
    }

    @Test
    public void aTapOpensIt() {
        Intent i = new Intent(c, MainActivity.class).setAction(MainActivity.ACTION_GO).putExtra("to", "waitread");
        MainActivity a = Robolectric.buildActivity(MainActivity.class, i).create().get();
        assertEquals("waitread", a.new Bridge().pendingGo());
        assertEquals("", a.new Bridge().pendingGo());
    }
}
