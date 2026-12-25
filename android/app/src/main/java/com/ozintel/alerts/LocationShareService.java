package com.ozintel.alerts;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.webkit.CookieManager;
import androidx.core.app.NotificationCompat;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/**
 * Posts GPS fixes while a truck share is on, including with the screen locked.
 * Stops when the driver taps Stop sharing, or when the server says sharing is off.
 */
public class LocationShareService extends Service implements LocationListener {
    public static final String EXTRA_PING_URL = "pingUrl";
    public static final String EXTRA_COOKIE = "cookie";
    private static final String CHANNEL_ID = "ozintel-truck-location";
    private static final int NOTIFY_ID = 7101;
    private static final long MIN_TIME_MS = 2000L;
    private static final float MIN_DISTANCE_M = 0f;

    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final Handler handler = new Handler(Looper.getMainLooper());
    private LocationManager locationManager;
    private Location lastLocation;
    private String pingUrl = "";
    private String cookie = "";
    private long lastPostAt = 0L;
    private final Runnable heartbeat = new Runnable() {
        @Override
        public void run() {
            if (lastLocation == null
                || (lastLocation.hasAccuracy() && lastLocation.getAccuracy() >= 1000f)) {
                startFixes();
            } else {
                onLocationChanged(lastLocation);
            }
            handler.postDelayed(this, 10000L);
        }
    };

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null) {
            String nextUrl = intent.getStringExtra(EXTRA_PING_URL);
            String nextCookie = intent.getStringExtra(EXTRA_COOKIE);
            if (nextUrl != null && !nextUrl.trim().isEmpty()) pingUrl = nextUrl.trim();
            if (nextCookie != null) cookie = nextCookie;
        }
        startInForeground();
        startFixes();
        handler.removeCallbacks(heartbeat);
        handler.postDelayed(heartbeat, 10000L);
        return START_STICKY;
    }

    private void startInForeground() {
        NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && manager.getNotificationChannel(CHANNEL_ID) == null) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Truck location",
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
            .setContentTitle("OzIntel truck location")
            .setContentText("Sharing this phone's location. Tap Stop sharing in OzIntel to end.")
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
            boolean gpsOn = locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER);
            if (gpsOn) {
                locationManager.requestLocationUpdates(
                    LocationManager.GPS_PROVIDER,
                    MIN_TIME_MS,
                    MIN_DISTANCE_M,
                    this,
                    Looper.getMainLooper()
                );
            } else if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                // Network location is often the 2 km approximate grid. Use it only
                // when the phone has no GPS provider at all.
                locationManager.requestLocationUpdates(
                    LocationManager.NETWORK_PROVIDER,
                    MIN_TIME_MS,
                    MIN_DISTANCE_M,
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
        if (location == null || pingUrl.isEmpty()) return;
        lastLocation = location;
        // Approximate permission snaps the phone to a 2 km grid with accuracy 2000.
        // Keep waiting for a precise GPS point instead of posting that frozen grid.
        if (location.hasAccuracy() && location.getAccuracy() >= 1000f) return;
        long now = System.currentTimeMillis();
        if (now - lastPostAt < 8000L) return;
        final double lat = location.getLatitude();
        final double lng = location.getLongitude();
        final float accuracy = location.hasAccuracy() ? location.getAccuracy() : -1f;
        io.execute(() -> {
            if (postFix(lat, lng, accuracy)) {
                lastPostAt = System.currentTimeMillis();
            }
        });
    }

    private String sessionCookie() {
        String jar = CookieManager.getInstance().getCookie("https://ozintel.com.au");
        if (jar != null && jar.contains("ozintel_user_email")) return jar;
        if (cookie != null && cookie.contains("ozintel_user_email")) return cookie;
        if (jar != null && !jar.isEmpty()) return jar;
        return cookie == null ? "" : cookie;
    }

    private boolean postFix(double lat, double lng, float accuracy) {
        HttpURLConnection conn = null;
        try {
            JSONObject body = new JSONObject();
            body.put("lat", lat);
            body.put("lng", lng);
            if (accuracy >= 0f) body.put("accuracy", accuracy);
            byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
            conn = (HttpURLConnection) new URL(pingUrl).openConnection();
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(10000);
            conn.setRequestMethod("POST");
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setRequestProperty("Accept", "application/json");
            String cookieHeader = sessionCookie();
            if (cookieHeader != null && !cookieHeader.isEmpty()) {
                conn.setRequestProperty("Cookie", cookieHeader);
            }
            try (OutputStream out = conn.getOutputStream()) {
                out.write(bytes);
            }
            int code = conn.getResponseCode();
            if (code == 409) {
                stopSelf();
                return false;
            }
            return code >= 200 && code < 300;
        } catch (Exception ignored) {
            // Next GPS fix retries. Poor truck reception is expected.
            return false;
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
