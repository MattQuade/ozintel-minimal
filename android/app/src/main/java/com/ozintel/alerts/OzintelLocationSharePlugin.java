package com.ozintel.alerts;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Starts truck GPS sharing and returns immediately.
 * Do not read WebView cookies here. CookieManager on the Capacitor thread
 * can freeze Start sharing with no message.
 */
@CapacitorPlugin(name = "OzintelLocationShare")
public class OzintelLocationSharePlugin extends Plugin {
    @PluginMethod
    public void start(final PluginCall call) {
        if (getActivity() == null) {
            call.reject("Could not start location sharing.");
            return;
        }
        getActivity().runOnUiThread(() -> startOnUiThread(call));
    }

    private void startOnUiThread(PluginCall call) {
        String pingUrl = call.getString("pingUrl", "");
        if (pingUrl == null || pingUrl.trim().isEmpty()) {
            call.reject("Missing ping URL");
            return;
        }
        if (!hasLocationPermission()) {
            call.reject("Allow location for OzIntel Alerts, then tap Start sharing again.");
            return;
        }
        try {
            Intent intent = new Intent(getContext(), LocationShareService.class);
            intent.putExtra(LocationShareService.EXTRA_PING_URL, pingUrl.trim());
            intent.putExtra(LocationShareService.EXTRA_COOKIE, call.getString("cookie", ""));
            ContextCompat.startForegroundService(getContext(), intent);
            JSObject ret = new JSObject();
            ret.put("started", true);
            call.resolve(ret);
        } catch (Exception error) {
            call.reject("Could not start location sharing.");
        }
    }

    private boolean hasLocationPermission() {
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_FINE_LOCATION)
                == PackageManager.PERMISSION_GRANTED
            || ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_COARSE_LOCATION)
                == PackageManager.PERMISSION_GRANTED;
    }

    @PluginMethod
    public void stop(final PluginCall call) {
        if (getActivity() == null) {
            call.resolve();
            return;
        }
        getActivity().runOnUiThread(() -> {
            Intent intent = new Intent(getContext(), LocationShareService.class);
            getContext().stopService(intent);
            call.resolve();
        });
    }
}
