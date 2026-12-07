package io.github.hazemsabika.misbaha;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    static final String EXTRA_OPEN = "misbaha_open";
    private static String pendingOpen = "";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AzanPlugin.class);
        super.onCreate(savedInstanceState);
        remember(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        remember(intent);
    }

    /** A tapped azkar reminder names the set to open; the web app collects it with takeOpen(). */
    private static synchronized void remember(Intent intent) {
        String open = intent != null ? intent.getStringExtra(EXTRA_OPEN) : null;
        if (open != null && !open.isEmpty()) pendingOpen = open;
    }

    static synchronized String takeOpen() {
        String s = pendingOpen;
        pendingOpen = "";
        return s;
    }
}
