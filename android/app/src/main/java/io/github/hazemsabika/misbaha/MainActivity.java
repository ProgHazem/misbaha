package io.github.hazemsabika.misbaha;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AzanPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
