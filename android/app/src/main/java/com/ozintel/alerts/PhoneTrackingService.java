package com.ozintel.alerts;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import androidx.core.app.NotificationCompat;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/**
 * Keeps posting precise GPS while Tracking is on, including after the Samsung locks.
 */
public class PhoneTrackingService extends Service implements LocationListener {
    public static final String EXTRA_PING_URL = "pingUrl";
    public static final String EXTRA_TOKEN = "token";
    public static final String PREFS = "ozintel-phone-tracking";
    private static final String CHANNEL_ID = "ozintel-phone-tracking";
    private static final int NOTIFY_ID = 7201;
    private static final float MAX_ACCURACY_M = 100f;
    private static final long STALE_FIX_MS = 15000L;

    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final Handler handler = new Handler(Looper.getMainLooper());
    private LocationManager locationManager;
    private Location lastPrecise;
    private String pingUrl = "";
    private String token = "";
    private long lastPostAt = 0L;
    private final Runnable heartbeat = new Runnable() {
        @Override
        public void run() {
            long now = System.currentTimeMillis();
            if (lastPrecise == null || now - lastPrecise.getTime() > STALE_FIX_MS) {
                startFixes();
            }
            handler.postDelayed(this, 8000L);
        }
    };

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        SharedPreferences prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        if (intent != null) {
            String nextUrl = intent.getStringExtra(EXTRA_PING_URL);
            String nextToken = intent.getStringExtra(EXTRA_TOKEN);
            if (nextUrl != null && !nextUrl.trim().isEmpty()) pingUrl = nextUrl.trim();
            if (nextToken != null && !nextToken.trim().isEmpty()) token = nextToken.trim();
        }
        if (pingUrl.isEmpty()) pingUrl = prefs.getString(EXTRA_PING_URL, "");
        if (token.isEmpty()) token = prefs.getString(EXTRA_TOKEN, "");
        if (pingUrl.isEmpty() || token.isEmpty()) {
            stopSelf();
            return START_NOT_STICKY;
        }
        prefs.edit()
            .putString(EXTRA_PING_URL, pingUrl)
            .putString(EXTRA_TOKEN, token)
            .apply();
        startInForeground();
        startFixes();
        handler.removeCallbacks(heartbeat);
        handler.postDelayed(heartbeat, 8000L);
        return START_STICKY;
    }

    private void startInForeground() {
        NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && manager.getNotificationChannel(CHANNEL_ID) == null) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Phone tracking",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Shown while OzIntel is sharing this phone's location.");
            manager.createNotificationChannel(channel);
        }
        Intent open = new Intent(this, MainActivity.class);
        PendingIntent pending = PendingIntent.getActivity(
            this,
            0,
            open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        Notification notification = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("OzIntel tracking")
            .setContentText("Sharing this phone's location, including when the screen is locked.")
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentIntent(pending)
            .setOngoing(true)
            .build();
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(NOTIFY_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
        } else {
            startForeground(NOTIFY_ID, notification);
        }
    }

    private void startFixes() {
        locationManager = (LocationManager) getSystemService(LOCATION_SERVICE);
        if (locationManager == null) return;
        try {
            locationManager.removeUpdates(this);
            if (locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                locationManager.requestLocationUpdates(
                    LocationManager.GPS_PROVIDER,
                    2000L,
                    0f,
                    this,
                    Looper.getMainLooper()
                );
            }
        } catch (SecurityException ignored) {
            stopSelf();
        }
    }

    @Override
    public void onLocationChanged(Location location) {
        if (location == null || pingUrl.isEmpty() || token.isEmpty()) return;
        if (!location.hasAccuracy() || location.getAccuracy() <= 0f || location.getAccuracy() > MAX_ACCURACY_M) {
            return;
        }
        lastPrecise = location;
        postIfDue(location);
    }

    private void postIfDue(Location location) {
        long now = System.currentTimeMillis();
        if (now - lastPostAt < 4000L) return;
        lastPostAt = now;
        final double lat = location.getLatitude();
        final double lng = location.getLongitude();
        final float accuracy = location.getAccuracy();
        final long at = location.getTime() > 0 ? location.getTime() : now;
        io.execute(() -> postFix(lat, lng, accuracy, at));
    }

    private void postFix(double lat, double lng, float accuracy, long at) {
        HttpURLConnection conn = null;
        try {
            JSONObject body = new JSONObject();
            body.put("lat", lat);
            body.put("lng", lng);
            body.put("accuracy", accuracy);
            body.put("at", at);
            byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
            conn = (HttpURLConnection) new URL(pingUrl).openConnection();
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(10000);
            conn.setRequestMethod("POST");
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setRequestProperty("Accept", "application/json");
            conn.setRequestProperty("Authorization", "Bearer " + token);
            try (OutputStream out = conn.getOutputStream()) {
                out.write(bytes);
            }
            int code = conn.getResponseCode();
            if (code == 401 || code == 403 || code == 409) {
                getSharedPreferences(PREFS, MODE_PRIVATE).edit().clear().apply();
                stopSelf();
            }
        } catch (Exception ignored) {
            // Next GPS fix retries.
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(heartbeat);
        if (locationManager != null) {
            try {
                locationManager.removeUpdates(this);
            } catch (Exception ignored) {
            }
        }
        io.shutdownNow();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onProviderEnabled(String provider) {}

    @Override
    public void onProviderDisabled(String provider) {}

    @Override
    @Deprecated
    public void onStatusChanged(String provider, int status, Bundle extras) {}
}
