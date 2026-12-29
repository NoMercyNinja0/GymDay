package app.gymday;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import org.json.JSONObject;

/** 1.78 (18): Google hands a notification from a club to GymDay here (Push.java). */
public final class PushService extends FirebaseMessagingService {
    @Override
    public void onMessageReceived(RemoteMessage m) {
        Push.got(this, m.getData());
    }

    /** Another address for this phone: told to the page when it is open; otherwise the page asks for it at the next opening. */
    @Override
    public void onNewToken(String t) {
        MainActivity.wake("window.__push&&window.__push({t:" + JSONObject.quote(t) + ",k:'android'})");
    }
}
