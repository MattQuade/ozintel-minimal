package com.ozintel.alerts;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(OzintelPhoneTrackingPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
