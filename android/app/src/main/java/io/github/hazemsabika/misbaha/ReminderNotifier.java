package io.github.hazemsabika.misbaha;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

/** A plain notification for the morning / evening azkar. Tapping it opens the app on that set. */
final class ReminderNotifier {
    private static final String CHANNEL = "azkar_reminders";

    private ReminderNotifier() {}

    static void show(Context c, String title, String text, String open) {
        if (title == null || title.isEmpty()) title = "Misbaha";
        if (text == null) text = "";
        if (open == null) open = "";
        ensureChannel(c);

        Intent i = new Intent(c, MainActivity.class)
                .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP)
                .putExtra(MainActivity.EXTRA_OPEN, open);
        int id = "evening".equals(open) ? 7012 : 7011;
        PendingIntent pi = PendingIntent.getActivity(c, id, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_azan)
                .setColor(0xFFB08A55)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setCategory(NotificationCompat.CATEGORY_REMINDER)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setContentIntent(pi)
                .setAutoCancel(true)
                .setTimeoutAfter(3 * 60 * 60 * 1000L); // gone once its time is over
        try {
            NotificationManagerCompat.from(c).notify(id, b.build());
        } catch (SecurityException ignored) {
            // notifications not allowed
        }
    }

    private static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Azkar reminders", NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription("A reminder for the morning azkar after Fajr and the evening azkar after Asr.");
        nm.createNotificationChannel(ch);
    }
}
