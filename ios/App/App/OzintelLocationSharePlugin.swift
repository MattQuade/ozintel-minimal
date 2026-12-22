import Foundation
import Capacitor
import CoreLocation

/**
 * Keeps posting GPS fixes while a truck share is on, including with the screen locked.
 * JavaScript in the WebView is paused in the background, so this plugin posts natively.
 */
@objc(OzintelLocationSharePlugin)
public class OzintelLocationSharePlugin: CAPPlugin, CAPBridgedPlugin, CLLocationManagerDelegate {
    public let identifier = "OzintelLocationSharePlugin"
    public let jsName = "OzintelLocationShare"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]

    private let manager = CLLocationManager()
    private var pingUrl: String = ""
    private var cookie: String = ""
    private var lastPostAt: TimeInterval = 0
    private var lastLocation: CLLocation?
    private var heartbeat: Timer?
    private var pendingStart: CAPPluginCall?

    public override func load() {
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyBest
        manager.distanceFilter = 10
        manager.pausesLocationUpdatesAutomatically = false
        manager.activityType = .automotiveNavigation
    }

    @objc func start(_ call: CAPPluginCall) {
        let url = call.getString("pingUrl") ?? ""
        if url.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            call.reject("Missing ping URL")
            return
        }
        pingUrl = url
        cookie = call.getString("cookie") ?? ""
        pendingStart = call

        let status = manager.authorizationStatus
        if status == .notDetermined || status == .authorizedWhenInUse {
            manager.requestAlwaysAuthorization()
            return
        }
        if status == .denied || status == .restricted {
            pendingStart = nil
            call.reject("Location permission is required to share the truck.")
            return
        }
        beginUpdates(call)
    }

    @objc func stop(_ call: CAPPluginCall) {
        stopHeartbeat()
        manager.stopUpdatingLocation()
        manager.allowsBackgroundLocationUpdates = false
        pingUrl = ""
        cookie = ""
        lastLocation = nil
        call.resolve()
    }

    public func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard let call = pendingStart else { return }
        let status = manager.authorizationStatus
        if status == .notDetermined { return }
        if status == .denied || status == .restricted {
            pendingStart = nil
            call.reject("Location permission is required to share the truck.")
            return
        }
        beginUpdates(call)
    }

    public func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let location = locations.last, !pingUrl.isEmpty else { return }
        lastLocation = location
        postIfDue(location)
    }

    public func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        // Next fix retries. Poor truck reception is expected.
    }

    private func beginUpdates(_ call: CAPPluginCall) {
        pendingStart = nil
        manager.allowsBackgroundLocationUpdates = true
        manager.showsBackgroundLocationIndicator = true
        manager.startUpdatingLocation()
        startHeartbeat()
        call.resolve(["started": true])
    }

    private func startHeartbeat() {
        stopHeartbeat()
        let timer = Timer(timeInterval: 10, repeats: true) { [weak self] _ in
            guard let self, let location = self.lastLocation, !self.pingUrl.isEmpty else { return }
            self.postIfDue(location)
        }
        RunLoop.main.add(timer, forMode: .common)
        heartbeat = timer
    }

    private func stopHeartbeat() {
        heartbeat?.invalidate()
        heartbeat = nil
    }

    private func postIfDue(_ location: CLLocation) {
        let now = Date().timeIntervalSince1970
        if now - lastPostAt < 8 { return }
        lastPostAt = now
        postFix(location)
    }

    private func postFix(_ location: CLLocation) {
        guard let url = URL(string: pingUrl) else { return }
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if !cookie.isEmpty {
            request.setValue(cookie, forHTTPHeaderField: "Cookie")
        }
        var body: [String: Any] = [
            "lat": location.coordinate.latitude,
            "lng": location.coordinate.longitude
        ]
        if location.horizontalAccuracy >= 0 {
            body["accuracy"] = location.horizontalAccuracy
        }
        request.httpBody = try? JSONSerialization.data(withJSONObject: body)
        URLSession.shared.dataTask(with: request) { [weak self] _, response, _ in
            let code = (response as? HTTPURLResponse)?.statusCode ?? 0
            if code == 401 || code == 403 || code == 409 {
                DispatchQueue.main.async {
                    self?.stopHeartbeat()
                    self?.manager.stopUpdatingLocation()
                    self?.manager.allowsBackgroundLocationUpdates = false
                    self?.pingUrl = ""
                    self?.lastLocation = nil
                }
            }
        }.resume()
    }
}
