package io.github.hazemsabika.misbaha;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Bridge between the web app (which calculates prayer times) and the native alarm + player. */
@CapacitorPlugin(
        name = "Azan",
        permissions = { @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }) }
)
public class AzanPlugin extends Plugin {
    private static AzanPlugin instance;

    @Override
    public void load() {
        instance = this;
    }

    /** Tell the web app that a notification button was pressed (e.g. Pause on the Quran notification). */
    static void emitQuran(String action) {
        if (instance == null) return;
        JSObject d = new JSObject();
        d.put("action", action);
        instance.notifyListeners("quranControl", d);
    }

    @PluginMethod
    public void quranPlaying(PluginCall call) {
        QuranService.update(getContext(), call.getString("title", "Quran"), call.getString("text", ""));
        call.resolve();
    }

    @PluginMethod
    public void quranStopped(PluginCall call) {
        QuranService.stop(getContext());
        call.resolve();
    }

    /**
     * items: [{ t: epochMs, name: "Asr", time: "2:35 PM", sound: "egypt" }] — replaces the whole schedule.
     * Azkar reminders: { t, kind: "reminder", title, text, open: "morning" }.
     */
    @PluginMethod
    public void schedule(PluginCall call) {
        JSArray items = call.getArray("items", new JSArray());
        JSONArray clean = new JSONArray();
        try {
            for (int i = 0; i < items.length(); i++) {
                JSONObject o = items.optJSONObject(i);
                if (o == null) continue;
                long t = o.optLong("t", 0);
                if (t <= 0) continue;
                JSONObject c = new JSONObject();
                c.put("t", t);
                c.put("name", o.optString("name", "Prayer"));
                c.put("time", o.optString("time", ""));
                c.put("sound", o.optString("sound", ""));
                c.put("text", o.optString("text", "")); // translated: "It's time for Asr" or the reminder text
                if ("reminder".equals(o.optString("kind"))) {
                    c.put("kind", "reminder");
                    c.put("title", o.optString("title", "Misbaha"));
                    c.put("open", o.optString("open", ""));
                }
                clean.put(c);
            }
        } catch (JSONException e) {
            call.reject("The prayer schedule could not be read.");
            return;
        }
        Context ctx = getContext();
        saveLabels(call);
        AzanScheduler.save(ctx, clean);
        AzanScheduler.scheduleNext(ctx, System.currentTimeMillis());
        call.resolve(status());
    }

    /** The azkar set a tapped reminder asked to open ("morning" / "evening"), once; "" when none. */
    @PluginMethod
    public void takeOpen(PluginCall call) {
        JSObject r = new JSObject();
        r.put("open", MainActivity.takeOpen());
        call.resolve(r);
    }

    /** Backup: let the user pick where to save a file (Android's "Save to" screen), then write data there. */
    @PluginMethod
    public void saveFile(PluginCall call) {
        String data = call.getString("data");
        if (data == null) {
            call.reject("Nothing to save.");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(call.getString("mime", "application/json"))
                .putExtra(Intent.EXTRA_TITLE, call.getString("name", "misbaha-backup.json"));
        startActivityForResult(call, intent, "saveFileResult");
    }

    @ActivityCallback
    private void saveFileResult(PluginCall call, ActivityResult result) {
        JSObject r = new JSObject();
        Intent data = result.getData();
        if (result.getResultCode() != android.app.Activity.RESULT_OK || data == null || data.getData() == null) {
            r.put("saved", false);
            call.resolve(r);
            return;
        }
        try (OutputStream out = getContext().getContentResolver().openOutputStream(data.getData(), "wt")) {
            if (out == null) throw new java.io.IOException("no stream");
            out.write(call.getString("data", "").getBytes(StandardCharsets.UTF_8));
            r.put("saved", true);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("The backup could not be saved.");
        }
    }

    /** labels: the azan notification's fixed words in the app's language ({ stop, azan, playing, channelDesc }). */
    private void saveLabels(PluginCall call) {
        JSObject labels = call.getObject("labels");
        if (labels != null) AzanScheduler.saveLabels(getContext(), labels);
    }

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(status());
    }

    @PluginMethod
    public void test(PluginCall call) {
        saveLabels(call);
        AzanService.start(getContext(), call.getString("name", "Azan"), "", call.getString("sound", ""), call.getString("text", ""));
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        try {
            AzanService.stop(getContext());
        } catch (RuntimeException ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void requestNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED) {
            call.resolve(status());
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationsResult");
    }

    @PermissionCallback
    private void notificationsResult(PluginCall call) {
        call.resolve(status());
    }

    @PluginMethod
    public void openExactAlarmSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 31) {
            open(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, pkgUri()), null);
        }
        call.resolve();
    }

    @PluginMethod
    public void requestBatteryExemption(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 23) {
            open(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, pkgUri()),
                    new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
        }
        call.resolve();
    }

    private Uri pkgUri() {
        return Uri.parse("package:" + getContext().getPackageName());
    }

    private void open(Intent intent, Intent fallback) {
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(intent);
        } catch (RuntimeException e) {
            if (fallback == null) return;
            fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                getContext().startActivity(fallback);
            } catch (RuntimeException ignored) {
            }
        }
    }

    private JSObject status() {
        Context c = getContext();
        JSObject r = new JSObject();
        r.put("notifications", NotificationManagerCompat.from(c).areNotificationsEnabled());
        r.put("exactAlarms", AzanScheduler.canExact(c));
        boolean battery = true;
        if (Build.VERSION.SDK_INT >= 23) {
            PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
            battery = pm != null && pm.isIgnoringBatteryOptimizations(c.getPackageName());
        }
        r.put("battery", battery);

        long now = System.currentTimeMillis(), last = 0, next = 0;
        int count = 0;
        String nextName = "";
        JSONArray items = AzanScheduler.load(c);
        for (int i = 0; i < items.length(); i++) {
            JSONObject o = items.optJSONObject(i);
            if (o == null) continue;
            long t = o.optLong("t", 0);
            if (t <= now || "reminder".equals(o.optString("kind"))) continue; // the count is of azans
            count++;
            if (t > last) last = t;
            if (next == 0 || t < next) {
                next = t;
                nextName = o.optString("name", "");
            }
        }
        r.put("count", count);
        r.put("last", last);
        r.put("next", next);
        r.put("nextName", nextName);
        return r;
    }
}
