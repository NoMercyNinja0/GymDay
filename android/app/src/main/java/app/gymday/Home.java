package app.gymday;

/**
 * 1.78 (81): the app's screen itself. Its code is MainActivity's; the name is its own because the sign on the home screen can now be changed: what a home screen
 * starts is one of the aliases in the manifest, one for each colour, and only one of them is there at a time. The usual one is called .MainActivity, the name every
 * GymDay before this had, so that a sign somebody put on their home screen long ago is still the same one after the update.
 * Widgets, notifications, tiles and shortcuts start this one, whichever sign is chosen.
 */
public final class Home extends MainActivity {
}
