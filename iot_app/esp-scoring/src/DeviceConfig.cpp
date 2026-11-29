#include "DeviceConfig.h"
#include <ArduinoJson.h>

static const char* kConfigPath = "/config.json";

bool DeviceConfig::load() {
  File f = LittleFS.open(kConfigPath, "r");
  if (!f) return false;
  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, f);
  f.close();
  if (err) return false;
  token = doc["token"] | "";
  name = doc["name"] | "";
  hostname = doc["hostname"] | "";
  return true;
}

bool DeviceConfig::save() const {
  JsonDocument doc;
  doc["token"] = token;
  doc["name"] = name;
  doc["hostname"] = hostname;
  File f = LittleFS.open(kConfigPath, "w");
  if (!f) return false;
  bool ok = serializeJson(doc, f) > 0;
  f.close();
  return ok;
}

bool DeviceConfig::ensureDefaults(const String& deviceId) {
  bool changed = false;
  String tail = deviceId.substring(deviceId.length() - 4);
  if (token.isEmpty()) { token = randomToken(8); changed = true; }
  if (name.isEmpty()) { name = "Scoring " + tail; changed = true; }
  if (hostname.isEmpty()) { hostname = defaultHostname(deviceId); changed = true; }
  return changed;
}

void DeviceConfig::erase() { LittleFS.remove(kConfigPath); }

String deviceIdFromMac() {
  String mac = WiFi.macAddress();   
  mac.replace(":", "");
  mac.toUpperCase();
  return mac;
}

String defaultHostname(const String& deviceId) {
  String tail = deviceId.substring(deviceId.length() - 4);
  tail.toLowerCase();
  return "scoring-" + tail;
}

String sanitizeHostname(const String& raw) {
  String out;
  for (size_t i = 0; i < raw.length() && out.length() < 24; ++i) {
    char c = raw[i];
    if (c >= 'A' && c <= 'Z') c = c - 'A' + 'a';
    if ((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-') out += c;
  }
  return out;
}

String randomToken(uint8_t length) {
  static const char alphabet[] = "abcdefghjkmnpqrstuvwxyz23456789";   // no look-alike characters
  String out;
  for (uint8_t i = 0; i < length; ++i) out += alphabet[chipRandom32() % (sizeof(alphabet) - 1)];
  return out;
}

bool constantTimeEquals(const String& a, const String& b) {
  uint8_t diff = a.length() != b.length();
  size_t n = a.length() < b.length() ? a.length() : b.length();
  for (size_t i = 0; i < n; ++i) diff |= a[i] ^ b[i];
  return diff == 0;
}