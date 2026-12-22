package com.ozintel.alerts;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Handler;
import android.os.Looper;
import android.webkit.CookieManager;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Starts the truck GPS service as soon as this phone has allowed location.
 * Start sharing must resolve immediately. Waiting on a permission callback
 * left the button stuck while the page said it was waiting for GPS.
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
    private final Handler handler = new Handler(Looper.getMainLooper());
    private PluginCall pendingStart;
    private boolean startSettled;

    @PluginMethod
    public void start(PluginCall call) {
        String pingUrl = call.getString("pingUrl", "");
        if (pingUrl == null || pingUrl.trim().isEmpty()) {
            call.reject("Missing ping URL");
            return;
        }
        if (hasLocationPermission()) {
            launchService(call);
            return;
        }
        pendingStart = call;
        startSettled = false;
        requestPermissionForAlias("location", call, "locationPerms");
        handler.postDelayed(this::finishWaitingStart, 8000L);
    }

    @PermissionCallback
    private void locationPerms(PluginCall call) {
        PluginCall startCall = pendingStart != null ? pendingStart : call;
        pendingStart = null;
        settleStart(startCall);
    }

    private void finishWaitingStart() {
        PluginCall startCall = pendingStart;
        pendingStart = null;
        settleStart(startCall);
    }

    private void settleStart(PluginCall startCall) {
        if (startCall == null || startSettled) return;
        startSettled = true;
        if (!hasLocationPermission()) {
            startCall.reject("Allow location for OzIntel Alerts, then tap Start sharing again.");
            return;
        }
        launchService(startCall);
    }

    private boolean hasLocationPermission() {
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_FINE_LOCATION)
                == PackageManager.PERMISSION_GRANTED
            || ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_COARSE_LOCATION)
                == PackageManager.PERMISSION_GRANTED;
    }

    private void launchService(PluginCall call) {
        try {
            Intent intent = new Intent(getContext(), LocationShareService.class);
            intent.putExtra(LocationShareService.EXTRA_PING_URL, call.getString("pingUrl", ""));
            intent.putExtra(LocationShareService.EXTRA_COOKIE, cookieHeader(call.getString("cookie", "")));
            ContextCompat.startForegroundService(getContext(), intent);
            JSObject ret = new JSObject();
            ret.put("started", true);
            call.resolve(ret);
        } catch (Exception error) {
            call.reject("Could not start location sharing.");
        }
    }

    private String cookieHeader(String fromJs) {
        if (fromJs != null && fromJs.contains("ozintel_user_email=")) return fromJs;
        try {
            String fromWeb = CookieManager.getInstance().getCookie("https://ozintel.com.au");
            if (fromWeb != null && !fromWeb.trim().isEmpty()) return fromWeb;
        } catch (Exception ignored) {
        }
        return fromJs == null ? "" : fromJs;
    }

    @PluginMethod
    public void stop(PluginCall call) {
        pendingStart = null;
        startSettled = true;
        Intent intent = new Intent(getContext(), LocationShareService.class);
        getContext().stopService(intent);
        call.resolve();
    }
}
