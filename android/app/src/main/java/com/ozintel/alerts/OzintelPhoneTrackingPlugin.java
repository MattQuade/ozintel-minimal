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
    name = "OzintelPhoneTracking",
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
public class OzintelPhoneTrackingPlugin extends Plugin {
    @PluginMethod
    public void start(PluginCall call) {
        String pingUrl = call.getString("pingUrl", "");
        if (pingUrl == null || pingUrl.trim().isEmpty()) {
            call.reject("Missing ping URL");
            return;
        }
        if (!hasPreciseLocation()) {
            requestPermissionForAlias("location", call, "locationPerms");
            return;
        }
        continueStart(call);
    }

    @PermissionCallback
    private void locationPerms(PluginCall call) {
        if (!hasPreciseLocation()) {
            call.reject("Precise location is required. Set OzIntel Alerts location to Precise, then tap Start sharing again.");
            return;
        }
        continueStart(call);
    }

    private boolean hasPreciseLocation() {
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_FINE_LOCATION)
            == PackageManager.PERMISSION_GRANTED;
    }

    private void continueStart(PluginCall call) {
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
        launchService(call);
    }

    @PermissionCallback
    private void notifyPerms(PluginCall call) {
        continueStart(call);
    }

    @PermissionCallback
    private void backgroundPerms(PluginCall call) {
        launchService(call);
    }

    private void launchService(PluginCall call) {
        Intent intent = new Intent(getContext(), PhoneTrackingService.class);
        intent.putExtra(PhoneTrackingService.EXTRA_PING_URL, call.getString("pingUrl", ""));
        intent.putExtra(PhoneTrackingService.EXTRA_COOKIE, call.getString("cookie", ""));
        ContextCompat.startForegroundService(getContext(), intent);
        JSObject ret = new JSObject();
        ret.put("started", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getContext().stopService(new Intent(getContext(), PhoneTrackingService.class));
        call.resolve();
    }
}
