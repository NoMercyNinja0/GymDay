package app.gymday;

import android.content.ComponentName;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;

import java.util.ArrayList;
import java.util.List;

/**
 * 1.78 (81): GymDay's sign on the home screen in one of eight ready-made colours (the drawings are made by tools/gen_icons.mjs). Each is an alias of the same screen in
 * the manifest; exactly one of them is switched on. The new one is switched on before the old one goes, so there is never a moment without any.
 */
final class AppIcon {
    private AppIcon() { }

    static final String[] IDS = {"electric", "sunset", "lava", "sand", "mint", "ocean", "grape", "mono"};
    private static final String PKG = "app.gymday.";

    private static ComponentName of(Context c, String id) {
        return new ComponentName(c.getPackageName(), id.equals(IDS[0]) ? PKG + "MainActivity" : PKG + "Icon" + Character.toUpperCase(id.charAt(0)) + id.substring(1));
    }

    private static boolean isOn(Context c, String id) {
        int s = c.getPackageManager().getComponentEnabledSetting(of(c, id));
        return s == PackageManager.COMPONENT_ENABLED_STATE_ENABLED || (s == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT && id.equals(IDS[0]));
    }

    /** The one that is on; "" when there is none (which must not be: see sure). */
    static String now(Context c) {
        for (int i = IDS.length - 1; i >= 0; i--) if (isOn(c, IDS[i])) return IDS[i];
        return "";
    }

    private static void put(Context c, String id, boolean on) {
        c.getPackageManager().setComponentEnabledSetting(of(c, id), on ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
    }

    /** Take this one. false: an unknown name, or the phone said no (then the usual one is on). */
    static boolean set(Context c, String id) {
        boolean known = false;
        for (String s : IDS) known |= s.equals(id);
        if (!known) return false;
        ReminderReceiver.prefs(c).edit().putBoolean("iconOnce", true).apply();
        try {
            if (Build.VERSION.SDK_INT >= 33) {          // all in one go, so the home screen hears of it once
                List<PackageManager.ComponentEnabledSetting> l = new ArrayList<>();
                for (String s : IDS) if (isOn(c, s) != s.equals(id)) l.add(new PackageManager.ComponentEnabledSetting(of(c, s), s.equals(id) ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP));
                if (!l.isEmpty()) c.getPackageManager().setComponentEnabledSettings(l);
            } else {
                if (!isOn(c, id)) put(c, id, true);
                for (String s : IDS) if (!s.equals(id) && isOn(c, s)) put(c, s, false);
            }
        } catch (Throwable t) {
            sure(c);
            return false;
        }
        sure(c);
        return isOn(c, id);
    }

    /** There must always be a sign to open GymDay with: none on (nothing we do leads there) brings the usual one back. Asked only on a phone where it was ever changed. */
    static void sure(Context c) {
        try {
            if (ReminderReceiver.prefs(c).getBoolean("iconOnce", false) && now(c).isEmpty()) put(c, IDS[0], true);
        } catch (Throwable ignored) {
        }
    }
}
