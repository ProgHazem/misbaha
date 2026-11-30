package io.github.hazemsabika.misbaha;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Fires at a prayer time: plays the azan, then arms the alarm for the following prayer. */
public class AzanReceiver extends BroadcastReceiver {
    // If the phone was asleep or off and the alarm arrives this late, skip the azan rather than play it at the wrong time.
    private static final long LATE_LIMIT_MS = 10 * 60 * 1000L;

    @Override
    public void onReceive(Context context, Intent intent) {
        long at = intent.getLongExtra(AzanScheduler.EXTRA_AT, 0);
        long now = System.currentTimeMillis();
        if (at > 0 && now - at < LATE_LIMIT_MS) {
            AzanService.start(context,
                    intent.getStringExtra(AzanScheduler.EXTRA_NAME),
                    intent.getStringExtra(AzanScheduler.EXTRA_TIME),
                    intent.getStringExtra(AzanScheduler.EXTRA_SOUND));
        }
        AzanScheduler.scheduleNext(context, Math.max(now, at));
    }
}
