package app.gymday;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Random;

/** 1.78: the log on the phone: the whole of it in one file, and a line for each save after it in a second one (store.js). */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34, 36})
public class V178LogTest {
    private MainActivity act;

    private MainActivity.Bridge bridge() {
        act = Robolectric.buildActivity(MainActivity.class).get();          // (not started: only its files are asked for)
        File d = act.getFilesDir();
        for (String n : new String[]{"gymday-data.json", "gymday-log.txt", "gymday-data.unread.json"}) kill(new File(d, n));
        return act.new Bridge();
    }

    private static void kill(File f) {
        File[] in = f.listFiles();
        if (in != null) for (File x : in) kill(x);
        f.delete();
    }

    private String text(String name) throws Exception {
        File f = new File(act.getFilesDir(), name);
        return f.exists() ? new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8) : null;
    }

    @Test
    public void nothingYet() {
        MainActivity.Bridge b = bridge();
        assertEquals("", b.load());
        assertEquals("", b.logLoad());
        assertTrue(b.logClear());
    }

    @Test
    public void linesAreAddedInOrderAndReadBackToTheLetter() throws Exception {
        MainActivity.Bridge b = bridge();
        assertTrue(b.save("{\"_g\":\"a1\",\"food\":[]}"));
        StringBuilder all = new StringBuilder();
        Random r = new Random(7);
        String[] words = {"पोहा", "egg 🥚", "\"q\"", "a\\b", "rice “hot”", "x\u2028y", "மசாலா தோசை", ""};
        for (int i = 0; i < 400; i++) {
            StringBuilder t = new StringBuilder("\n" + i + ":h:{\"n\":\"");
            for (int k = r.nextInt(60); k >= 0; k--) t.append(words[r.nextInt(words.length)]);
            t.append("\"}");
            assertTrue(b.logAppend(t.toString()));
            all.append(t);
            if (i % 40 == 0) assertEquals(all.toString(), b.logLoad());
        }
        assertEquals(all.toString(), b.logLoad());
        assertEquals("{\"_g\":\"a1\",\"food\":[]}", b.load());
        // a big one (a restored backup's worth in one line)
        char[] big = new char[3000000];
        java.util.Arrays.fill(big, 'ß');
        assertTrue(b.logAppend(new String(big)));
        assertEquals(all.length() + big.length, b.logLoad().length());
    }

    @Test
    public void theWholeLogTakesTheLinesAway() throws Exception {
        MainActivity.Bridge b = bridge();
        assertTrue(b.save("{\"_g\":\"a1\"}"));
        assertTrue(b.logAppend("\n1:x:{}"));
        assertTrue(b.save("{\"_g\":\"a2\"}"));
        assertEquals("", b.logLoad());
        assertEquals(null, text("gymday-log.txt"));
        assertTrue(b.logAppend("\n2:y:{}"));
        assertEquals("\n2:y:{}", b.logLoad());
        assertTrue(b.logClear());
        assertEquals("", b.logLoad());
        assertEquals("{\"_g\":\"a2\"}", b.load());
    }

    @Test
    public void aLineThatCannotBeWrittenIsSaid() throws Exception {
        MainActivity.Bridge b = bridge();
        File log = new File(act.getFilesDir(), "gymday-log.txt");
        assertTrue(log.mkdirs());          // (a folder in its place: neither written nor read)
        assertFalse(b.logAppend("\n1:x:{}"));
        assertEquals("?", b.logLoad());          // there, but not readable: the page then writes everything again
        assertTrue(b.save("{\"_g\":\"a3\"}"));          // and that takes it away
        assertEquals("", b.logLoad());
        assertTrue(b.logAppend("\n1:x:{}"));
        assertEquals("\n1:x:{}", b.logLoad());
    }

    @Test
    public void aLogThatCannotBeReadIsPutAsideNotWrittenOver() throws Exception {
        MainActivity.Bridge b = bridge();
        File data = new File(act.getFilesDir(), "gymday-data.json"), aside = new File(act.getFilesDir(), "gymday-data.unread.json");
        assertTrue(data.mkdirs());
        File in = new File(data, "x");          // a folder with something in it: it is there, it has a size, and it can't be read
        try (FileOutputStream o = new FileOutputStream(in)) {
            o.write(new byte[]{1, 2, 3});
        }
        assertEquals("", b.load());
        assertTrue(b.save("{\"_g\":\"n1\"}"));
        assertEquals("{\"_g\":\"n1\"}", b.load());
        assertTrue(aside.exists());
        assertArrayEquals(new byte[]{1, 2, 3}, Files.readAllBytes(new File(aside, "x").toPath()));
        assertTrue(b.save("{\"_g\":\"n2\"}"));          // only once
        assertEquals("{\"_g\":\"n2\"}", b.load());
    }

    @Test
    public void aNormalLogIsNeverPutAside() throws Exception {
        MainActivity.Bridge b = bridge();
        assertEquals("", b.load());
        for (int i = 0; i < 5; i++) {
            assertTrue(b.save("{\"i\":" + i + "}"));
            assertEquals("{\"i\":" + i + "}", b.load());
        }
        assertFalse(new File(act.getFilesDir(), "gymday-data.unread.json").exists());
    }
}
