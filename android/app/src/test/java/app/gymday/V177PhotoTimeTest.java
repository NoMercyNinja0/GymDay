package app.gymday;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

import java.util.Calendar;
import java.util.TimeZone;

/**
 * 1.77: when a photo was taken, read from what the camera wrote into it. A meal photo picked at 9 pm is logged at the time it
 * was taken (the page does that); these are the shell's own rules for reading that time.
 */
public class V177PhotoTimeTest {

    private static long at(TimeZone tz, int y, int mo, int d, int h, int mi, int s) {
        Calendar c = Calendar.getInstance(tz);
        c.clear();
        c.set(y, mo - 1, d, h, mi, s);
        return c.getTimeInMillis();
    }

    private static final TimeZone IST = TimeZone.getTimeZone("Asia/Kolkata"), NY = TimeZone.getTimeZone("America/New_York"), UTC = TimeZone.getTimeZone("UTC");

    @Test
    public void theCameraSTimeInThePhoneSOwnZone() {
        assertEquals(at(IST, 2026, 12, 27, 13, 15, 2), SharedPhoto.takenMs("2026:12:27 13:15:02", null, IST));
        assertEquals(at(NY, 2026, 12, 27, 13, 15, 2), SharedPhoto.takenMs("2026:12:27 13:15:02", null, NY));
        assertEquals(at(IST, 2026, 12, 27, 13, 15, 0), SharedPhoto.takenMs("2026:12:27 13:15", null, IST));
        assertEquals(at(IST, 2026, 12, 27, 13, 15, 2), SharedPhoto.takenMs("  2026-12-27T13:15:02 ", "", IST));
    }

    @Test
    public void aZoneWrittenInThePhotoWins() {
        // taken in New York at a quarter past one: 18:15 UTC, whatever the phone's zone is now
        assertEquals(at(UTC, 2026, 12, 27, 18, 15, 2), SharedPhoto.takenMs("2026:12:27 13:15:02", "-05:00", IST));
        assertEquals(at(UTC, 2026, 12, 27, 7, 45, 2), SharedPhoto.takenMs("2026:12:27 13:15:02", "+05:30", NY));
        assertEquals(at(UTC, 2026, 12, 27, 7, 45, 2), SharedPhoto.takenMs("2026:12:27 13:15:02", "+0530", NY));
        // a zone that is not one: the phone's own
        assertEquals(at(IST, 2026, 12, 27, 13, 15, 2), SharedPhoto.takenMs("2026:12:27 13:15:02", "IST", IST));
    }

    @Test
    public void whatIsNotATimeIsNoTime() {
        assertEquals(0, SharedPhoto.takenMs(null, null, IST));
        assertEquals(0, SharedPhoto.takenMs("", null, IST));
        assertEquals(0, SharedPhoto.takenMs("0000:00:00 00:00:00", null, IST));          // what some cameras write when their clock was never set
        assertEquals(0, SharedPhoto.takenMs("1999:12:31 23:59:59", null, IST));
        assertEquals(0, SharedPhoto.takenMs("2026:13:01 10:00:00", null, IST));
        assertEquals(0, SharedPhoto.takenMs("2026:12:32 10:00:00", null, IST));
        assertEquals(0, SharedPhoto.takenMs("2026:12:27 24:00:00", null, IST));
        assertEquals(0, SharedPhoto.takenMs("2026:12:27 10:60:00", null, IST));
        assertEquals(0, SharedPhoto.takenMs("yesterday", null, IST));
    }
}
