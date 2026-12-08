package io.github.hazemsabika.misbaha;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Keeps the list of upcoming azan times and azkar reminders (sent from the web app, about 30 days ahead)
 * and arms a single exact alarm for the next one. When that alarm fires, the next one is armed.
 */
final class AzanScheduler {
    private static final String PREFS = "misbaha_azan";
    private static final String KEY_ITEMS = "items";
    private static final int REQUEST_ALARM = 7001;

    static final String EXTRA_AT = "at";     // epoch milliseconds
    static final String EXTRA_NAME = "name"; // e.g. "Asr"
    static final String EXTRA_TIME = "time"; // formatted local time, e.g. "2:35 PM"
    static final String EXTRA_SOUND = "sound"; // azan voice id, e.g. "egypt"
    // Azkar reminders share the same list: kind "reminder", with ready-made (translated) title and text,
    // and "open" naming the azkar set to show when the notification is tapped.
    static final String EXTRA_KIND = "kind";
    static final String EXTRA_TITLE = "title";
    static final String EXTRA_TEXT = "text";
    static final String EXTRA_OPEN = "open";

    private AzanScheduler() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static final String KEY_LABELS = "labels";

    static void saveLabels(Context c, JSONObject labels) {
        prefs(c).edit().putString(KEY_LABELS, labels.toString()).apply();
    }

    /** A word of the azan notification in the app's language, or the English fallback. */
    static String label(Context c, String key, String fallback) {
        try {
            String v = new JSONObject(prefs(c).getString(KEY_LABELS, "{}")).optString(key, "");
            return v.isEmpty() ? fallback : v;
        } catch (JSONException e) {
            return fallback;
        }
    }

    static void save(Context c, JSONArray items) {
        prefs(c).edit().putString(KEY_ITEMS, items.toString()).apply();
    }

    static JSONArray load(Context c) {
        try {
            return new JSONArray(prefs(c).getString(KEY_ITEMS, "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    /** The earliest item strictly after {@code after}, or null when nothing is left. */
    static JSONObject nextAfter(Context c, long after) {
        JSONArray items = load(c);
        JSONObject best = null;
        for (int i = 0; i < items.length(); i++) {
            JSONObject o = items.optJSONObject(i);
            if (o == null) continue;
            long t = o.optLong("t", 0);
            if (t > after && (best == null || t < best.optLong("t"))) best = o;
        }
        return best;
    }

    static boolean canExact(Context c) {
        if (Build.VERSION.SDK_INT < 31) return true;
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        return am != null && am.canScheduleExactAlarms();
    }

    static void scheduleNext(Context c, long after) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent intent = new Intent(c, AzanReceiver.class);
        JSONObject next = nextAfter(c, after);

        if (next == null) {
            PendingIntent old = PendingIntent.getBroadcast(c, REQUEST_ALARM, intent,
                    PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
            if (old != null) {
                am.cancel(old);
                old.cancel();
            }
            return;
        }

        long at = next.optLong("t");
        intent.putExtra(EXTRA_AT, at)
                .putExtra(EXTRA_NAME, next.optString("name", "Prayer"))
                .putExtra(EXTRA_TIME, next.optString("time", ""))
                .putExtra(EXTRA_SOUND, next.optString("sound", ""))
                .putExtra(EXTRA_KIND, next.optString("kind", ""))
                .putExtra(EXTRA_TITLE, next.optString("title", ""))
                .putExtra(EXTRA_TEXT, next.optString("text", ""))
                .putExtra(EXTRA_OPEN, next.optString("open", ""));
        PendingIntent pi = PendingIntent.getBroadcast(c, REQUEST_ALARM, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        if (Build.VERSION.SDK_INT >= 23) {
            if (canExact(c)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        } else {
            am.setExact(AlarmManager.RTC_WAKEUP, at, pi);
        }
    }
}
