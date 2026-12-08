package io.github.hazemsabika.misbaha;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

/**
 * Plays the azan as a foreground service so it keeps going with the screen off,
 * on the alarm volume, with a notification that has a Stop button.
 */
public class AzanService extends Service {
    static final String ACTION_PLAY = "io.github.hazemsabika.misbaha.PLAY_AZAN";
    static final String ACTION_STOP = "io.github.hazemsabika.misbaha.STOP_AZAN";
    private static final String CHANNEL = "azan";
    private static final int NOTIFICATION_ID = 7002;

    private MediaPlayer player;
    private AudioManager audio;
    private AudioFocusRequest focus;
    private String name = "Azan";
    private String time = "";
    private String sound = "";
    private String text = ""; // translated "It's time for Asr", from the app

    static void start(Context c, String name, String time, String sound, String text) {
        Intent i = new Intent(c, AzanService.class).setAction(ACTION_PLAY)
                .putExtra(AzanScheduler.EXTRA_NAME, name)
                .putExtra(AzanScheduler.EXTRA_TEXT, text)
                .putExtra(AzanScheduler.EXTRA_TIME, time)
                .putExtra(AzanScheduler.EXTRA_SOUND, sound);
        ContextCompat.startForegroundService(c, i);
    }

    /** Azan voices bundled in res/raw. Unknown ids fall back to the Egyptian azan. */
    private static int soundRes(String id) {
        if (id == null) return R.raw.azan_egypt;
        switch (id) {
            case "makkah": return R.raw.azan_makkah;
            case "basit": return R.raw.azan_basit;
            case "minshawi": return R.raw.azan_minshawi;
            case "aaqib": return R.raw.azan_aaqib;
            default: return R.raw.azan_egypt;
        }
    }

    static void stop(Context c) {
        c.startService(new Intent(c, AzanService.class).setAction(ACTION_STOP));
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        if (ACTION_PLAY.equals(action)) {
            name = orDefault(intent.getStringExtra(AzanScheduler.EXTRA_NAME), "Azan");
            time = orDefault(intent.getStringExtra(AzanScheduler.EXTRA_TIME), "");
            sound = orDefault(intent.getStringExtra(AzanScheduler.EXTRA_SOUND), "egypt");
            text = orDefault(intent.getStringExtra(AzanScheduler.EXTRA_TEXT), "");
            ensureChannel();
            try {
                if (Build.VERSION.SDK_INT >= 29) {
                    startForeground(NOTIFICATION_ID, build(true), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
                } else {
                    startForeground(NOTIFICATION_ID, build(true));
                }
            } catch (RuntimeException e) {
                // Some systems refuse a foreground start; still try to play while the process is alive.
            }
            play();
        } else {
            finish(false);
        }
        return START_NOT_STICKY;
    }

    private void play() {
        releasePlayer();
        AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build();
        audio = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && audio != null) {
            focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(attrs).build();
            audio.requestAudioFocus(focus);
        }
        try (AssetFileDescriptor afd = getResources().openRawResourceFd(soundRes(sound))) {
            player = new MediaPlayer();
            player.setAudioAttributes(attrs);
            player.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
            player.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
            player.setOnCompletionListener(mp -> finish(true));
            player.setOnErrorListener((mp, what, extra) -> {
                finish(true);
                return true;
            });
            player.prepare();
            player.start();
        } catch (Exception e) {
            finish(true);
        }
    }

    /** Stop playback. keepNotice leaves a dismissible "it's time for …" notification behind. */
    private void finish(boolean keepNotice) {
        releasePlayer();
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (keepNotice && !time.isEmpty()) {
            if (nm != null) nm.notify(NOTIFICATION_ID, build(false));
            if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_DETACH);
            else stopForeground(false);
        } else {
            if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE);
            else stopForeground(true);
            if (nm != null) nm.cancel(NOTIFICATION_ID);
        }
        stopSelf();
    }

    private void releasePlayer() {
        if (player != null) {
            try {
                if (player.isPlaying()) player.stop();
            } catch (IllegalStateException ignored) {
            }
            player.release();
            player = null;
        }
        if (Build.VERSION.SDK_INT >= 26 && audio != null && focus != null) {
            audio.abandonAudioFocusRequest(focus);
            focus = null;
        }
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        // creating an existing channel again only updates its name and description (the language may have changed)
        NotificationChannel ch = new NotificationChannel(CHANNEL, AzanScheduler.label(this, "azan", "Azan"), NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription(AzanScheduler.label(this, "channelDesc", "Shows at each prayer time while the azan plays, with a button to stop it."));
        ch.setSound(null, null); // the service plays the azan itself
        ch.enableVibration(false);
        nm.createNotificationChannel(ch);
    }

    private Notification build(boolean playing) {
        Intent open = new Intent(this, MainActivity.class)
                .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent openPi = PendingIntent.getActivity(this, 1, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        // a preview from the app has no time: name is "Azan" or the prayer, text says what is playing
        String body;
        if (time.isEmpty()) body = text.isEmpty() ? AzanScheduler.label(this, "playing", "Playing the azan") : text;
        else body = (playing ? (text.isEmpty() ? "It's time for " + name : text) : name) + " · " + time;

        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_azan)
                .setColor(0xFFB08A55)
                .setContentTitle(name)
                .setContentText(body)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setContentIntent(openPi)
                .setOnlyAlertOnce(true);
        if (playing) {
            PendingIntent stopPi = PendingIntent.getService(this, 2,
                    new Intent(this, AzanService.class).setAction(ACTION_STOP),
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            b.setOngoing(true).addAction(0, AzanScheduler.label(this, "stop", "Stop azan"), stopPi).setDeleteIntent(stopPi);
        } else {
            b.setOngoing(false).setAutoCancel(true);
        }
        return b.build();
    }

    private static String orDefault(String s, String fallback) {
        return s == null || s.isEmpty() ? fallback : s;
    }

    @Override
    public void onDestroy() {
        releasePlayer();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
