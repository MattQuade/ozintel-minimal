package com.ozintel.alerts;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "OzintelLocationShare",
    permissions = {
        @Permission(
            alias = "location",
            strings = {
                Manifest.permission.ACCESS_COARSE_LOCATION,
                Manifest.permission.ACCESS_FINE_LOCATION
            }
        ),
        @Permission(
            alias = "background",
            strings = { Manifest.permission.ACCESS_BACKGROUND_LOCATION }
        ),
        @Permission(
            alias = "notifications",
            strings = { Manifest.permission.POST_NOTIFICATIONS }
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
        if (!hasPreciseLocation()) {
            requestPermissionForAlias("location", call, "locationPerms");
            return;
        }
        continueStart(call, pingUrl, cookie);
    }

    @PermissionCallback
    private void locationPerms(PluginCall call) {
        if (!hasPreciseLocation()) {
            call.reject("Precise location is required. In Android settings, set OzIntel Alerts location to Precise, then tap Start sharing again.");
            return;
        }
        continueStart(call, call.getString("pingUrl", ""), call.getString("cookie", ""));
    }

    private boolean hasPreciseLocation() {
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_FINE_LOCATION)
            == PackageManager.PERMISSION_GRANTED;
    }

    private void continueStart(PluginCall call, String pingUrl, String cookie) {
        if (Build.VERSION.SDK_INT >= 33
            && ContextCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            requestPermissionForAlias("notifications", call, "notifyPerms");
            return;
        }
        if (Build.VERSION.SDK_INT >= 29
            && getPermissionState("background") != PermissionState.GRANTED) {
            requestPermissionForAlias("background", call, "backgroundPerms");
            return;
        }
        launchService(call, pingUrl, cookie);
    }

    @PermissionCallback
    private void notifyPerms(PluginCall call) {
        continueStart(call, call.getString("pingUrl", ""), call.getString("cookie", ""));
    }

    @PermissionCallback
    private void backgroundPerms(PluginCall call) {
        // Foreground service can still share if Always is denied, but screen-lock
        // updates need background location. Start either way and let Android decide.
        launchService(call, call.getString("pingUrl", ""), call.getString("cookie", ""));
    }

    private void launchService(PluginCall call, String pingUrl, String cookie) {
        Intent intent = new Intent(getContext(), LocationShareService.class);
        intent.putExtra(LocationShareService.EXTRA_PING_URL, pingUrl);
        intent.putExtra(LocationShareService.EXTRA_COOKIE, cookie == null ? "" : cookie);
        ContextCompat.startForegroundService(getContext(), intent);
        JSObject ret = new JSObject();
        ret.put("started", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        Intent intent = new Intent(getContext(), LocationShareService.class);
        getContext().stopService(intent);
        call.resolve();
    }
}
