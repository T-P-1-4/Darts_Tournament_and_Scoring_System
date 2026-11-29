#include "NetworkManager.h"

#include <ArduinoJson.h>

#include <algorithm>

#include "Config.h"
#include "PortalPage.h"

static constexpr size_t kMaxScanEntries = 16;
static constexpr uint32_t kScanTimeoutMs = 15000;
static constexpr uint32_t kMinAttemptMs = 2000;   // ignore a stale status right after WiFi.begin()
static inline uint32_t since(uint32_t timestamp) { return millis() - timestamp; }

NetworkManager::NetworkManager(WifiStore& store, DeviceConfig& config, const String& deviceId)
    : store_(store), config_(config), deviceId_(deviceId), http_(kHttpPort) {}

String NetworkManager::apName() const {
  return "Scoring-Setup-" + deviceId_.substring(deviceId_.length() - 4);
}

String NetworkManager::connectingSsid() const {
  if (job_ == JobState::Trying) return jobSsid_;
  if (state_ == NetState::Connecting && candidateIdx_ > 0 && candidateIdx_ <= candidates_.size())
    return candidates_[candidateIdx_ - 1];
  return "";
}

// lifecycle

void NetworkManager::begin() {
  WiFi.persistent(false);  
  WiFi.mode(WIFI_STA);
  setWifiHostname(config_.hostname);
  WiFi.setAutoReconnect(true);
#if defined(ESP8266)
  WiFi.setSleepMode(WIFI_NONE_SLEEP);   // modem sleep adds latency to WebSocket and mDNS
#endif
  WiFi.disconnect();

  setupRoutes();
  http_.begin();

  if (store_.empty()) {
    goOffline();
    startPortal();   // setup page right away
  } else {
    state_ = NetState::Scanning;
    startScan();
  }
}

void NetworkManager::loop() {
  if (portalActive_) {
    dns_.processNextRequest();
    if (WiFi.softAPgetStationNum() > 0) portalActivity_ = millis();   // a device is connected
  }
  http_.handleClient();

  if (pollScan() && state_ == NetState::Scanning && job_ != JobState::Trying) onScanDone();

  if (job_ == JobState::Trying) {
    pollJob();
  } else if (state_ == NetState::Connecting) {
    pollConnecting();
  } else if (state_ == NetState::Online) {
    if (WiFi.status() != WL_CONNECTED) {
      if (!lost_) { lost_ = true; lostAt_ = millis(); }
      else if (since(lostAt_) > kOnlineLostMs) {   // auto reconnect did not help
        lost_ = false;
        state_ = NetState::Scanning;
        startScan();
      }
    } else {
      lost_ = false;
    }
  } else if (state_ == NetState::Offline) {
    if (!portalActive_ && !store_.empty() && since(offlineSince_) > kOfflineRetryMs) {
      state_ = NetState::Scanning;
      startScan();
    }
  }

  if (closingPortal_ && since(closeStart_) >= kPortalCloseAfterSuccessMs) {
    closingPortal_ = false;
    stopPortal();
  }
  if (portalActive_ && !closingPortal_ && job_ != JobState::Trying &&
      since(portalActivity_) > kPortalTimeoutMs) {
    Serial.println("Setup access point closed (timeout)");
    stopPortal();
  }
}

void NetworkManager::goOffline() {
  state_ = NetState::Offline;
  offlineSince_ = millis();
  // no background reconnects
  WiFi.setAutoReconnect(false);
  WiFi.disconnect();
}

void NetworkManager::enterOnline() {
  state_ = NetState::Online;
  lost_ = false;
  WiFi.setAutoReconnect(true);
  Serial.printf("WiFi connected to '%s', IP %s\n", WiFi.SSID().c_str(), WiFi.localIP().toString().c_str());
  if (onOnline_) onOnline_();
}

// scan and auto connect

void NetworkManager::startScan() {
  scanning_ = true;
  scanStarted_ = millis();
  WiFi.scanDelete();
  WiFi.scanNetworks(true, false); // async no hidden
}

// blocking scan, a scan while it runs kicks clients
void NetworkManager::prescan() {
  Serial.println("Scanning for networks ...");
  collectScan(WiFi.scanNetworks(false, false)); // blocking no hidden
}

void NetworkManager::collectScan(int count) {
  scan_.clear();
  for (int i = 0; i < count; ++i) {
    String ssid = WiFi.SSID(i);
    if (ssid.isEmpty()) continue;
    bool seen = false;
    for (ScanEntry& e : scan_) {
      if (e.ssid == ssid) {   // same network on several access points, keep the strongest
        if (WiFi.RSSI(i) > e.rssi) e.rssi = WiFi.RSSI(i);
        seen = true;
        break;
      }
    }
    if (!seen && scan_.size() < kMaxScanEntries) scan_.push_back({ssid, WiFi.RSSI(i), scanResultIsOpen(i)});
  }
  std::sort(scan_.begin(), scan_.end(), [](const ScanEntry& a, const ScanEntry& b) { return a.rssi > b.rssi; });
  WiFi.scanDelete();
  scanDoneAt_ = millis();
}

bool NetworkManager::pollScan() {
  if (!scanning_) return false;
  int n = WiFi.scanComplete();
  if (n == WIFI_SCAN_RUNNING && millis() - scanStarted_ < kScanTimeoutMs) return false;
  collectScan(n);
  scanning_ = false;
  return true;
}

void NetworkManager::onScanDone() {
  candidates_.clear();
  for (const ScanEntry& e : scan_) {   // scan_ is sorted
    if (store_.find(e.ssid)) candidates_.push_back(e.ssid);
  }
  candidateIdx_ = 0;
  state_ = NetState::Connecting;
  tryNextCandidate();
}

void NetworkManager::tryNextCandidate() {
  if (candidateIdx_ >= candidates_.size()) {   
    Serial.println("No known network could be joined, opening the setup access point");
    goOffline();
    startPortal();
    return;
  }
  const WifiNetwork* n = store_.find(candidates_[candidateIdx_++]);
  if (!n) { tryNextCandidate(); return; }
  Serial.printf("Connecting to '%s' ...\n", n->ssid.c_str());
  WiFi.begin(n->ssid.c_str(), n->password.c_str());
  attemptStart_ = millis();
}

void NetworkManager::pollConnecting() {
  wl_status_t st = WiFi.status();
  if (st == WL_CONNECTED) {
    enterOnline();
    return;
  }
  uint32_t elapsed = since(attemptStart_);
  bool failed = (st == WL_CONNECT_FAILED || st == WL_NO_SSID_AVAIL) && elapsed > kMinAttemptMs;
  if (failed || elapsed > kConnectAttemptTimeoutMs) tryNextCandidate();
}

// setup access point

void NetworkManager::startPortal() {
  portalActivity_ = millis();
  if (portalActive_) return;

  // the user (or a failed auto connect) wants the setup
  if (state_ == NetState::Scanning || state_ == NetState::Connecting) {
    scanning_ = false;
    WiFi.scanDelete();
    goOffline();
  }
  // fill the network list BEFORE the access point exists
  bool fresh = !scan_.empty() && millis() - scanDoneAt_ < kScanFreshMs;
  if (state_ != NetState::Online && !scanning_ && !fresh) prescan();

  WiFi.mode(WIFI_AP_STA);   // the station connection stays up
  WiFi.softAP(apName().c_str(), SETUP_AP_PASSWORD);
  dns_.setErrorReplyCode(DNSReplyCode::NoError);
  dns_.start(53, "*", WiFi.softAPIP());  
  portalActive_ = true;
  portalStarted_ = millis();
  portalActivity_ = portalStarted_;
  closingPortal_ = false;
  job_ = JobState::Idle;
  Serial.printf("Setup access point '%s' on http://%s/\n", apName().c_str(), WiFi.softAPIP().toString().c_str());
}

void NetworkManager::stopPortal() {
  if (!portalActive_) return;
  dns_.stop();
  WiFi.softAPdisconnect(true);
  WiFi.mode(WIFI_STA);
  portalActive_ = false;
  closingPortal_ = false;
  if (state_ == NetState::Offline) offlineSince_ = millis();
}

// connect started from the web page, credentials are saved only after a successful connection
void NetworkManager::startJob(const String& ssid, const String& password) {
  jobSsid_ = ssid;
  jobPassword_ = password;
  jobMessage_ = "";
  job_ = JobState::Trying;
  jobStart_ = millis();
  if (state_ != NetState::Offline) goOffline();  
  WiFi.disconnect();
  WiFi.begin(ssid.c_str(), password.c_str());
}

void NetworkManager::pollJob() {
  wl_status_t st = WiFi.status();
  uint32_t elapsed = since(jobStart_);
  if (st == WL_CONNECTED) {
    if (!store_.upsert(jobSsid_, jobPassword_) || !store_.save()) {
      jobMessage_ = "connected, but the network list could not be saved";
    } else {
      jobMessage_ = "saved";
    }
    job_ = JobState::Ok;
    closingPortal_ = true;
    closeStart_ = millis();
    enterOnline();
  } else if (elapsed > kMinAttemptMs && (st == WL_NO_SSID_AVAIL || st == WL_CONNECT_FAILED)) {
    job_ = JobState::Failed;
    jobMessage_ = st == WL_NO_SSID_AVAIL ? "network not found" : "wrong password?";
    WiFi.disconnect();
  } else if (elapsed > kJobTimeoutMs) {
    job_ = JobState::Failed;
    jobMessage_ = "timed out";
    WiFi.disconnect();
  }
}

// web server

void NetworkManager::sendJson(int code, const String& body) { http_.send(code, "application/json", body); }

// setup endpoints only for clients that sit on the access point
bool NetworkManager::requirePortal() {
  IPAddress remote = http_.client().remoteIP();
  IPAddress ap = WiFi.softAPIP();
  bool fromAp = remote[0] == ap[0] && remote[1] == ap[1] && remote[2] == ap[2];
  if (!portalActive_ || !fromAp) {
    sendJson(403, "{\"error\":\"setup is not open\"}");
    return false;
  }
  portalActivity_ = millis();
  return true;
}

void NetworkManager::setupRoutes() {
  http_.on("/", HTTP_GET, [this]() {
    if (!portalActive_) { handleStatus(); return; }
    if (!requirePortal()) return;
    http_.send_P(200, "text/html", kPortalPage);
  });
  http_.on("/status", HTTP_GET, [this]() { handleStatus(); });
  http_.on("/api/state", HTTP_GET, [this]() { if (requirePortal()) handleState(); });
  http_.on("/api/scan", HTTP_POST, [this]() { if (requirePortal()) handleScan(); });
  http_.on("/api/connect", HTTP_POST, [this]() { if (requirePortal()) handleConnect(); });
  http_.on("/api/forget", HTTP_POST, [this]() { if (requirePortal()) handleForget(); });
  http_.on("/api/device", HTTP_POST, [this]() { if (requirePortal()) handleDevice(); });
  http_.onNotFound([this]() {
    if (portalActive_) redirectToPortal();
    else http_.send(404, "text/plain", "not found");
  });
}

void NetworkManager::redirectToPortal() {
  http_.sendHeader("Location", String("http://") + WiFi.softAPIP().toString() + "/", true);
  http_.sendHeader("Cache-Control", "no-cache, no-store, must-revalidate");
  http_.send(302, "text/plain", "");
}

// plain status for debugging
void NetworkManager::handleStatus() {
  JsonDocument doc;
  doc["deviceId"] = deviceId_;
  doc["name"] = config_.name;
  doc["model"] = DEVICE_MODEL;
  doc["version"] = FW_VERSION;
  doc["protocol"] = kProtocolVersion;
  doc["online"] = WiFi.status() == WL_CONNECTED;
  if (WiFi.status() == WL_CONNECTED) {
    doc["ssid"] = WiFi.SSID();
    doc["ip"] = WiFi.localIP().toString();
    doc["rssi"] = WiFi.RSSI();
  }
  String out;
  serializeJson(doc, out);
  sendJson(200, out);
}

void NetworkManager::handleState() {
  JsonDocument doc;
  if (WiFi.status() == WL_CONNECTED) {
    JsonObject c = doc["connected"].to<JsonObject>();
    c["ssid"] = WiFi.SSID();
    c["ip"] = WiFi.localIP().toString();
  }

  JsonObject job = doc["job"].to<JsonObject>();
  const char* js = job_ == JobState::Trying ? "trying" : job_ == JobState::Ok ? "ok"
                  : job_ == JobState::Failed ? "failed" : "idle";
  job["state"] = js;
  job["ssid"] = jobSsid_;
  job["message"] = jobMessage_;

  doc["scanning"] = scanning_;

  JsonArray known = doc["known"].to<JsonArray>();
  for (const WifiNetwork& n : store_.networks()) {
    JsonObject o = known.add<JsonObject>();
    o["ssid"] = n.ssid;
    o["visible"] = false;
    for (const ScanEntry& e : scan_) if (e.ssid == n.ssid) { o["visible"] = true; o["rssi"] = e.rssi; }
  }

  JsonArray scan = doc["scan"].to<JsonArray>();
  for (const ScanEntry& e : scan_) {
    JsonObject o = scan.add<JsonObject>();
    o["ssid"] = e.ssid;
    o["rssi"] = e.rssi;
    o["open"] = e.open;
    o["known"] = store_.find(e.ssid) != nullptr;
  }

  JsonObject dev = doc["device"].to<JsonObject>();
  dev["id"] = deviceId_;
  dev["name"] = config_.name;
  dev["hostname"] = config_.hostname;
  dev["token"] = config_.token;   // the setup network is WPA2 protected

  String out;
  serializeJson(doc, out);
  sendJson(200, out);
}

void NetworkManager::handleScan() {
  if (!scanning_ && job_ != JobState::Trying) startScan();
  sendJson(200, "{\"ok\":true}");
}

void NetworkManager::handleConnect() {
  String ssid = http_.arg("ssid");
  String password = http_.arg("password");
  if (ssid.isEmpty() || ssid.length() > 32 || password.length() > 63) {
    sendJson(400, "{\"error\":\"invalid network\"}");
    return;
  }
  if (job_ == JobState::Trying) {
    sendJson(409, "{\"error\":\"already connecting\"}");
    return;
  }
  const WifiNetwork* known = store_.find(ssid);
  if (known && password.isEmpty()) password = known->password;   // saved password
  if (!known && store_.networks().size() >= kMaxKnownNetworks) {
    sendJson(400, "{\"error\":\"list is full, forget a network first\"}");
    return;
  }
  startJob(ssid, password);
  sendJson(200, "{\"ok\":true}");
}

void NetworkManager::handleForget() {
  bool removed = store_.remove(http_.arg("ssid"));
  if (removed) store_.save();
  sendJson(200, removed ? "{\"ok\":true}" : "{\"error\":\"unknown network\"}");
}

void NetworkManager::handleDevice() {
  String name = http_.arg("name");
  String host = sanitizeHostname(http_.arg("hostname"));
  String token = http_.arg("token");
  if (token.length() < 6 || token.length() > 32) {
    sendJson(400, "{\"error\":\"token needs 6 to 32 characters\"}");
    return;
  }
  if (name.length() > 32) name = name.substring(0, 32);
  if (!name.isEmpty()) config_.name = name;
  config_.hostname = host.isEmpty() ? defaultHostname(deviceId_) : host;
  config_.token = token;
  if (!config_.save()) {
    sendJson(500, "{\"error\":\"could not save\"}");
    return;
  }
  if (state_ == NetState::Online && onOnline_) onOnline_();   // announce the new name via mDNS
  sendJson(200, "{\"ok\":true}");
}