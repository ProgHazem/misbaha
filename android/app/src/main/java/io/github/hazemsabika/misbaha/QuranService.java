package io.github.hazemsabika.misbaha;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

/**
 * Keeps Misbaha in the foreground while the Quran recitation plays (the audio itself plays in the WebView).
 * Without it, Android cuts background network access when the screen turns off and the next ayah can't load.
 * Shows "Listening · Al-Kahf · Ayah 12" with a Pause button.
 */
public class QuranService extends Service {
    static final String ACTION_UPDATE = "io.github.hazemsabika.misbaha.QURAN_UPDATE";
    static final String ACTION_PAUSE = "io.github.hazemsabika.misbaha.QURAN_PAUSE";
    private static final String CHANNEL = "quran";
    private static final int NOTIFICATION_ID = 7003;
    private static final long WAKE_LIMIT_MS = 3 * 60 * 60 * 1000L;

    private PowerManager.WakeLock wake;
    private static volatile boolean running = false;

    static void update(Context c, String title, String text) {
        if (running) {
            // already in the foreground: just refresh the text (starting a service from the background isn't allowed)
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(NOTIFICATION_ID, build(c, title, text));
            return;
        }
        Intent i = new Intent(c, QuranService.class).setAction(ACTION_UPDATE)
                .putExtra("title", title).putExtra("text", text);
        try {
            ContextCompat.startForegroundService(c, i);
        } catch (RuntimeException ignored) {
            // not allowed to start from the background; playback continues while the app is open
        }
    }

    static void stop(Context c) {
        c.stopService(new Intent(c, QuranService.class));
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        if (ACTION_PAUSE.equals(action)) {
            AzanPlugin.emitQuran("pause");
            finish();
            return START_NOT_STICKY;
        }
        if (!ACTION_UPDATE.equals(action)) {
            finish();
            return START_NOT_STICKY;
        }
        Notification n = build(this, intent.getStringExtra("title"), intent.getStringExtra("text"));
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(NOTIFICATION_ID, n);
            }
            running = true;
        } catch (RuntimeException e) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (wake == null) {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "misbaha:quran");
                wake.setReferenceCounted(false);
                wake.acquire(WAKE_LIMIT_MS);
            }
        }
        return START_NOT_STICKY;
    }

    private void finish() {
        running = false;
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE);
        else stopForeground(true);
        stopSelf();
    }

    private static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Quran recitation", NotificationManager.IMPORTANCE_LOW);
        ch.setDescription("Shows while the Quran recitation plays, with a Pause button.");
        ch.setSound(null, null);
        ch.enableVibration(false);
        ch.setShowBadge(false);
        nm.createNotificationChannel(ch);
    }

    private static Notification build(Context c, String title, String text) {
        ensureChannel(c);
        PendingIntent openPi = PendingIntent.getActivity(c, 3,
                new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent pausePi = PendingIntent.getService(c, 4,
                new Intent(c, QuranService.class).setAction(ACTION_PAUSE),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_azan)
                .setColor(0xFFB08A55)
                .setContentTitle(title == null || title.isEmpty() ? "Quran" : title)
                .setContentText(text == null ? "" : text)
                .setCategory(NotificationCompat.CATEGORY_TRANSPORT)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setContentIntent(openPi)
                .setOngoing(true)
                .setSilent(true)
                .setOnlyAlertOnce(true)
                .addAction(0, "Pause", pausePi)
                .build();
    }

    @Override
    public void onDestroy() {
        running = false;
        if (wake != null && wake.isHeld()) wake.release();
        wake = null;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
