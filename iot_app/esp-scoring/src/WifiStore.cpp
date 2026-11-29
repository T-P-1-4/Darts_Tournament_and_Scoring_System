#include "WifiStore.h"
#include <ArduinoJson.h>
#include "Config.h"

static const char* kWifiPath = "/wifi.json";

bool WifiStore::load() {
  networks_.clear();
  File f = LittleFS.open(kWifiPath, "r");
  if (!f) return false;
  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, f);
  f.close();
  if (err) return false;
  for (JsonObject n : doc["networks"].as<JsonArray>()) {
    String ssid = n["ssid"] | "";
    if (ssid.isEmpty() || networks_.size() >= kMaxKnownNetworks) continue;
    networks_.push_back({ssid, String(n["password"] | "")});
  }
  return true;
}

bool WifiStore::save() const {
  JsonDocument doc;
  JsonArray arr = doc["networks"].to<JsonArray>();
  for (const WifiNetwork& n : networks_) {
    JsonObject o = arr.add<JsonObject>();
    o["ssid"] = n.ssid;
    o["password"] = n.password;
  }
  File f = LittleFS.open(kWifiPath, "w");
  if (!f) return false;
  bool ok = serializeJson(doc, f) > 0;
  f.close();
  return ok;
}

bool WifiStore::upsert(const String& ssid, const String& password) {
  for (WifiNetwork& n : networks_) {
    if (n.ssid == ssid) {
      n.password = password;
      return true;
    }
  }
  if (networks_.size() >= kMaxKnownNetworks) return false;
  networks_.push_back({ssid, password});
  return true;
}

bool WifiStore::remove(const String& ssid) {
  for (size_t i = 0; i < networks_.size(); ++i) {
    if (networks_[i].ssid == ssid) {
      networks_.erase(networks_.begin() + i);
      return true;
    }
  }
  return false;
}

const WifiNetwork* WifiStore::find(const String& ssid) const {
  for (const WifiNetwork& n : networks_) if (n.ssid == ssid) return &n;
  return nullptr;
}

void WifiStore::erase() { LittleFS.remove(kWifiPath); }