package com.ozintel.alerts;

import android.Manifest;
import android.content.Intent;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Starts the truck GPS service once the phone has allowed location.
 * Background and notification prompts are not waited on. Waiting on
 * "Allow all the time" left Start sharing hanging with no message.
 */
@CapacitorPlugin(
    name = "OzintelLocationShare",
    permissions = {
        @Permission(
            alias = "location",
            strings = {
                Manifest.permission.ACCESS_COARSE_LOCATION,
                Manifest.permission.ACCESS_FINE_LOCATION
            }
        )
    }
)
public class OzintelLocationSharePlugin extends Plugin {
    @PluginMethod
    public void start(PluginCall call) {
        String pingUrl = call.getString("pingUrl", "");
        String cookie = call.getString("cookie", "");
        if (pingUrl == null || pingUrl.trim().isEmpty()) {
            call.reject("Missing ping URL");
            return;
        }
        if (getPermissionState("location") != PermissionState.GRANTED) {
            requestPermissionForAlias("location", call, "locationPerms");
            return;
        }
        launchService(call, pingUrl, cookie);
    }

    @PermissionCallback
    private void locationPerms(PluginCall call) {
        if (call == null) return;
        if (getPermissionState("location") != PermissionState.GRANTED) {
            call.reject("Allow location for OzIntel Alerts, then tap Start sharing again.");
            return;
        }
        launchService(call, call.getString("pingUrl", ""), call.getString("cookie", ""));
    }

    private void launchService(PluginCall call, String pingUrl, String cookie) {
        try {
            Intent intent = new Intent(getContext(), LocationShareService.class);
            intent.putExtra(LocationShareService.EXTRA_PING_URL, pingUrl);
            intent.putExtra(LocationShareService.EXTRA_COOKIE, cookie == null ? "" : cookie);
            ContextCompat.startForegroundService(getContext(), intent);
            JSObject ret = new JSObject();
            ret.put("started", true);
            call.resolve(ret);
        } catch (Exception error) {
            call.reject("Could not start location sharing.");
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        Intent intent = new Intent(getContext(), LocationShareService.class);
        getContext().stopService(intent);
        call.resolve();
    }
}
