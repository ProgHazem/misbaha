package io.github.hazemsabika.misbaha;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Fires at a prayer time (plays the azan) or an azkar reminder (shows a notification), then arms the next alarm. */
public class AzanReceiver extends BroadcastReceiver {
    // If the phone was asleep or off and the alarm arrives this late, skip the azan rather than play it at the wrong time.
    private static final long LATE_LIMIT_MS = 10 * 60 * 1000L;
    private static final long REMINDER_LATE_MS = 30 * 60 * 1000L;

    @Override
    public void onReceive(Context context, Intent intent) {
        long at = intent.getLongExtra(AzanScheduler.EXTRA_AT, 0);
        long now = System.currentTimeMillis();
        boolean reminder = "reminder".equals(intent.getStringExtra(AzanScheduler.EXTRA_KIND));
        if (reminder) {
            // a reminder is still useful a little late, but not once its time has passed (e.g. after sunrise)
            if (at > 0 && now - at < REMINDER_LATE_MS) {
                ReminderNotifier.show(context,
                        intent.getStringExtra(AzanScheduler.EXTRA_TITLE),
                        intent.getStringExtra(AzanScheduler.EXTRA_TEXT),
                        intent.getStringExtra(AzanScheduler.EXTRA_OPEN));
            }
        } else if (at > 0 && now - at < LATE_LIMIT_MS) {
            AzanService.start(context,
                    intent.getStringExtra(AzanScheduler.EXTRA_NAME),
                    intent.getStringExtra(AzanScheduler.EXTRA_TIME),
                    intent.getStringExtra(AzanScheduler.EXTRA_SOUND),
                    intent.getStringExtra(AzanScheduler.EXTRA_TEXT));
        }
        AzanScheduler.scheduleNext(context, Math.max(now, at));
    }
}
