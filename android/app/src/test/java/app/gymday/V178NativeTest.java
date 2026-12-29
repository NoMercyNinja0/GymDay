package app.gymday;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;

import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** 1.78: workouts from Health Connect come in by themselves: what each was, its own number there, how far it was, and what is asked for. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34, 36})
public class V178NativeTest {
    @Test
    public void theLibrarysTypesInThePagesWords() {
        Object[][] want = {{56, "running"}, {57, "running_treadmill"}, {79, "walking"}, {8, "biking"}, {9, "biking_stationary"}, {74, "swimming"}, {73, "swimming"}, {83, "yoga"}, {54, "rowing_machine"}, {53, "rowing"}, {25, "elliptical"},
                {68, "stair_climbing"}, {69, "stair_machine"}, {36, "hiit"}, {37, "hiking"}, {64, "football"}, {28, "american_football"}, {14, "cricket"}, {2, "badminton"}, {70, "strength"}, {81, "strength"}, {13, "strength"}, {48, "pilates"}, {71, "stretching"}, {0, "other"}, {999, "other"}};
        for (Object[] w : want) assertEquals(w[1], HealthCompat.typeOf((Integer) w[0]));
    }

    @Test
    @Config(sdk = {34, 36})
    public void androidsOwnTypesInThePagesWords() {
        Object[][] want = {{33, "running"}, {34, "running_treadmill"}, {53, "walking"}, {4, "biking"}, {5, "biking_stationary"}, {49, "swimming"}, {48, "swimming"}, {57, "yoga"}, {61, "rowing_machine"}, {31, "rowing"}, {60, "elliptical"},
                {44, "stair_climbing"}, {59, "stair_machine"}, {20, "hiit"}, {21, "hiking"}, {41, "football"}, {13, "american_football"}, {9, "cricket"}, {1, "badminton"}, {45, "strength"}, {55, "strength"}, {8, "strength"}, {27, "pilates"}, {46, "stretching"}, {58, "other"}, {0, "other"}, {999, "other"}};
        for (Object[] w : want) assertEquals(w[1], HealthBridge.typeOf((Integer) w[0]));
    }

    @Test
    public void itsNumberAndItsTypeGoAlong() throws Exception {
        List<Sessions.Row> rows = new ArrayList<>();
        rows.add(new Sessions.Row(3600000, 5400000, "sport", "Morning run", "com.strava").more("4f1c-aa", "running"));
        rows.add(new Sessions.Row(7200000, 9000000, "gym", "", "com.watch").more(null, null));
        JSONObject a = new JSONObject(Sessions.json(rows, "app.gymday")).getJSONArray("items").getJSONObject(0), b = new JSONObject(Sessions.json(rows, "app.gymday")).getJSONArray("items").getJSONObject(1);
        assertEquals("4f1c-aa", a.getString("id"));
        assertEquals("running", a.getString("type"));
        assertFalse(b.has("id"));
        assertFalse(b.has("type"));
    }

    @Test
    public void aRunIsWrittenAsARun() throws Exception {
        // the page sends "type" for a workout that was one run, ride or the like; without it: strength training, as before 1.78
        Object[][] want = {{"", 70}, {"running", 56}, {"running_treadmill", 57}, {"walking", 79}, {"biking", 8}, {"biking_stationary", 9}, {"swimming", 74}, {"rowing_machine", 54}, {"elliptical", 25}, {"stair_climbing", 68}, {"stair_machine", 69}, {"hiit", 36}, {"mixed", 0}, {"jump_rope", 0}, {"nonsense", 0}};
        for (Object[] w : want) assertEquals(String.valueOf(w[0]), w[1], HealthCompat.writeType((String) w[0]));
        JSONObject o = new JSONObject().put("id", "abc").put("start", 1000000L).put("end", 3000000L).put("title", "Running").put("type", "running");
        assertEquals("running", WorkoutEntry.from(o).type);
        assertEquals(56, HealthCompat.record(WorkoutEntry.from(o)).getExerciseType());
        o.remove("type");
        assertEquals("", WorkoutEntry.from(o).type);
        assertEquals(70, HealthCompat.record(WorkoutEntry.from(o)).getExerciseType());
    }

    @Test
    @Config(sdk = {34, 36})
    public void andOnAndroid14AndNewerToo() throws Exception {
        Object[][] want = {{"", 45}, {"running", 33}, {"running_treadmill", 34}, {"walking", 53}, {"biking", 4}, {"biking_stationary", 5}, {"rowing_machine", 61}, {"elliptical", 60}, {"hiit", 20}, {"mixed", 58}, {"nonsense", 58}};
        for (Object[] w : want) assertEquals(String.valueOf(w[0]), w[1], HealthBridge.writeType((String) w[0]));
    }

    @Test
    public void everythingAboutAWorkoutIsAskedInOneGo() throws Exception {
        PackageManager pm = RuntimeEnvironment.getApplication().getPackageManager();
        PackageInfo pi = pm.getPackageInfo(RuntimeEnvironment.getApplication().getPackageName(), PackageManager.GET_PERMISSIONS);
        List<String> have = Arrays.asList(pi.requestedPermissions);
        for (String p : HealthBridge.BRING) assertTrue(p, have.contains(p));
        assertEquals("android.permission.health.READ_DISTANCE", HealthBridge.DIST);
        assertEquals(5, HealthBridge.BRING.length);
        assertFalse("height stays typed on Android", have.contains("android.permission.health.READ_HEIGHT"));
    }
}
