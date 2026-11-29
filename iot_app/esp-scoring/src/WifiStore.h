#pragma once
#include <vector>

#include "Platform.h"

struct WifiNetwork {
  String ssid;
  String password;
};

// The file with the known WiFi networks: /wifi.json
//   { "networks": [ { "ssid": "Home", "password": "secret" }, ... ] }
// Credentials stay on the device (flash), only written after a successful connection
class WifiStore {
 public:
  bool load();
  bool save() const;
  bool upsert(const String& ssid, const String& password);   // false when the list is full
  bool remove(const String& ssid);
  const WifiNetwork* find(const String& ssid) const;
  const std::vector<WifiNetwork>& networks() const { return networks_; }
  bool empty() const { return networks_.empty(); }
  static void erase();

 private:
  std::vector<WifiNetwork> networks_;
};