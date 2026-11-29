#pragma once
#include <functional>
#include <vector>

#include "Config.h"
#include "DeviceConfig.h"
#include "Platform.h"
#include "WifiStore.h"

// WiFi first, everything else afterwards:
//
//   boot -> known networks in range? -> connect (strongest first) -> Online -> onOnline() callback
//                    |                                                         (mDNS + WebSocket server start)
//                    +-- none / all failed -> setup access point with web page
//                        (known networks, scan, new network, device settings)
enum class NetState : uint8_t {
  Scanning,    // looking for known networks in range
  Connecting,  // trying a known network
  Online,      // connected to a network
  Offline      // not connected (setup access point open or closed)
};

struct ScanEntry {
  String ssid;
  int32_t rssi;
  bool open;
};

class NetworkManager {
 public:
  NetworkManager(WifiStore& store, DeviceConfig& config, const String& deviceId);

  void begin();
  void loop();

  // called every time a connection is build, also after a reconnect
  void onOnline(std::function<void()> callback) { onOnline_ = callback; }

  NetState state() const { return state_; }
  bool portalActive() const { return portalActive_; }
  void startPortal();
  void stopPortal();
  uint32_t portalOpenMs() const { return portalActive_ ? millis() - portalStarted_ : 0; }

  String connectingSsid() const;   // network that is being tried right now
  String apName() const;
  String apPassword() const { return SETUP_AP_PASSWORD; }
  String ip() const { return WiFi.localIP().toString(); }
  String ssid() const { return WiFi.SSID(); }

 private:
  enum class JobState : uint8_t { Idle, Trying, Ok, Failed };

  void setupRoutes();
  bool requirePortal();
  void redirectToPortal();
  void handleStatus();
  void handleState();
  void handleScan();
  void handleConnect();
  void handleForget();
  void handleDevice();
  void sendJson(int code, const String& body);

  void startScan();
  void prescan();
  void collectScan(int count);
  bool pollScan();
  void onScanDone();
  void tryNextCandidate();
  void pollConnecting();
  void startJob(const String& ssid, const String& password);
  void pollJob();
  void enterOnline();
  void goOffline();

  WifiStore& store_;
  DeviceConfig& config_;
  const String& deviceId_;     // reference: the id is read from the MAC after static initialisation
  WebServerT http_;
  DNSServer dns_;
  std::function<void()> onOnline_;

  NetState state_ = NetState::Scanning;
  bool portalActive_ = false;
  uint32_t portalActivity_ = 0;
  uint32_t portalStarted_ = 0;
  bool closingPortal_ = false;
  uint32_t closeStart_ = 0;

  bool scanning_ = false;
  uint32_t scanStarted_ = 0;
  uint32_t scanDoneAt_ = 0;
  std::vector<ScanEntry> scan_;

  std::vector<String> candidates_;
  size_t candidateIdx_ = 0;
  uint32_t attemptStart_ = 0;

  JobState job_ = JobState::Idle;
  String jobSsid_, jobPassword_, jobMessage_;
  uint32_t jobStart_ = 0;

  bool lost_ = false;
  uint32_t lostAt_ = 0;
  uint32_t offlineSince_ = 0;
};