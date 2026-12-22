package com.ozintel.alerts;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.PackageManager;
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
import androidx.core.content.ContextCompat;
import com.google.android.gms.location.FusedLocationProviderClient;
import com.google.android.gms.location.LocationCallback;
import com.google.android.gms.location.LocationRequest;
import com.google.android.gms.location.LocationResult;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/**
 * Posts GPS fixes while a truck share is on, including with the screen locked.
 * Uses the same fused location Google Maps uses, so a phone that already has a
 * fix can share it immediately.
 */
public class LocationShareService extends Service implements LocationListener {
    public static final String EXTRA_PING_URL = "pingUrl";
    public static final String EXTRA_COOKIE = "cookie";
    private static final String CHANNEL_ID = "ozintel-truck-location";
    private static final int NOTIFY_ID = 7101;
    private static final long MIN_TIME_MS = 5000L;
    private static final float MIN_DISTANCE_M = 0f;

    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final LocationCallback fusedCallback = new LocationCallback() {
        @Override
        public void onLocationResult(LocationResult result) {
            if (result == null) return;
            Location location = result.getLastLocation();
            if (location != null) onLocationChanged(location);
        }
    };
    private FusedLocationProviderClient fusedClient;
    private LocationManager locationManager;
    private Location lastLocation;
    private String pingUrl = "";
    private String cookie = "";
    private long lastPostAt = 0L;
    private int authFailures = 0;
    private boolean fusedStarted = false;
    private final Runnable heartbeat = new Runnable() {
        @Override
        public void run() {
            if (lastLocation != null) {
                postIfDue(lastLocation, true);
            } else {
                pullLastKnown();
            }
            handler.postDelayed(this, 8000L);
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
        cookie = cookieHeader();
        startInForeground();
        startFixes();
        handler.removeCallbacks(heartbeat);
        handler.postDelayed(heartbeat, 4000L);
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
            .setSmallIcon(R.drawable.ic_truck_location)
            .setContentIntent(pending)
            .setOngoing(true)
            .build();
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                startForeground(NOTIFY_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            } else {
                startForeground(NOTIFY_ID, notification);
            }
        } catch (Exception ignored) {
            startForeground(NOTIFY_ID, notification);
        }
    }

    private boolean hasLocationPermission() {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION)
                == PackageManager.PERMISSION_GRANTED
            || ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION)
                == PackageManager.PERMISSION_GRANTED;
    }

    private void startFixes() {
        if (!hasLocationPermission()) {
            stopSelf();
            return;
        }
        startFusedFixes();
        startManagerFixes();
        pullLastKnown();
    }

    private void startFusedFixes() {
        try {
            fusedClient = LocationServices.getFusedLocationProviderClient(this);
            LocationRequest request = new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, MIN_TIME_MS)
                .setMinUpdateIntervalMillis(3000L)
                .setMinUpdateDistanceMeters(MIN_DISTANCE_M)
                .setWaitForAccurateLocation(false)
                .build();
            fusedClient.requestLocationUpdates(request, fusedCallback, Looper.getMainLooper());
            fusedStarted = true;
        } catch (Exception ignored) {
            fusedStarted = false;
        }
    }

    private void startManagerFixes() {
        locationManager = (LocationManager) getSystemService(LOCATION_SERVICE);
        if (locationManager == null) return;
        try {
            locationManager.requestLocationUpdates(
                LocationManager.GPS_PROVIDER,
                MIN_TIME_MS,
                MIN_DISTANCE_M,
                this,
                Looper.getMainLooper()
            );
        } catch (Exception ignored) {
        }
        try {
            locationManager.requestLocationUpdates(
                LocationManager.NETWORK_PROVIDER,
                MIN_TIME_MS,
                MIN_DISTANCE_M,
                this,
                Looper.getMainLooper()
            );
        } catch (Exception ignored) {
        }
    }

    private void pullLastKnown() {
        if (!hasLocationPermission()) return;
        if (fusedClient != null) {
            try {
                fusedClient.getLastLocation().addOnSuccessListener(location -> {
                    if (location != null) onLocationChanged(location);
                });
            } catch (Exception ignored) {
            }
        }
        if (locationManager == null) return;
        try {
            Location gps = locationManager.getLastKnownLocation(LocationManager.GPS_PROVIDER);
            if (gps != null) onLocationChanged(gps);
        } catch (Exception ignored) {
        }
        try {
            Location network = locationManager.getLastKnownLocation(LocationManager.NETWORK_PROVIDER);
            if (network != null) onLocationChanged(network);
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onLocationChanged(Location location) {
        postIfDue(location, false);
    }

    private void postIfDue(Location location, boolean heartbeatPost) {
        if (location == null || pingUrl.isEmpty()) return;
        lastLocation = location;
        long now = System.currentTimeMillis();
        if (!heartbeatPost && now - lastPostAt < 4000L) return;
        lastPostAt = now;
        final double lat = location.getLatitude();
        final double lng = location.getLongitude();
        final float accuracy = location.hasAccuracy() ? location.getAccuracy() : -1f;
        io.execute(() -> postFix(lat, lng, accuracy));
    }

    private String cookieHeader() {
        if (cookie != null && cookie.contains("ozintel_user_email=")) return cookie;
        try {
            String fromWeb = CookieManager.getInstance().getCookie("https://ozintel.com.au");
            if (fromWeb != null && !fromWeb.trim().isEmpty()) return fromWeb;
        } catch (Exception ignored) {
        }
        return cookie == null ? "" : cookie;
    }

    private void postFix(double lat, double lng, float accuracy) {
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
            String header = cookieHeader();
            if (header != null && !header.isEmpty()) {
                conn.setRequestProperty("Cookie", header);
            }
            try (OutputStream out = conn.getOutputStream()) {
                out.write(bytes);
            }
            int code = conn.getResponseCode();
            if (code == 409) {
                stopSelf();
                return;
            }
            if (code == 401 || code == 403) {
                authFailures += 1;
                cookie = cookieHeader();
                if (authFailures >= 5) stopSelf();
                return;
            }
            if (code >= 200 && code < 300) authFailures = 0;
        } catch (Exception ignored) {
            // Next GPS fix retries. Poor truck reception is expected.
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(heartbeat);
        if (fusedStarted && fusedClient != null) {
            try {
                fusedClient.removeLocationUpdates(fusedCallback);
            } catch (Exception ignored) {
            }
        }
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
