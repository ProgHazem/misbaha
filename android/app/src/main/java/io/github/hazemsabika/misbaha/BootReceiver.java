package io.github.hazemsabika.misbaha;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Alarms are cleared on reboot and app updates; re-arm the next azan. Also re-arm after clock or permission changes. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        AzanScheduler.scheduleNext(context, System.currentTimeMillis());
    }
}
