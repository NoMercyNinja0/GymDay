package app.gymday;

import android.app.Application;

/** 1.78 (18): when the phone starts GymDay for a notification from a club, Google's library needs its values first. Not turned on: nothing is started. */
public final class App extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        Tint.load(this);          // 1.78 (81): the colour chosen in Fun mode, for the widgets and the notifications
        Push.start(this);
        AppIcon.sure(this);
    }
}
