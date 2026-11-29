#pragma once
#include "Platform.h"

// Device identity settings: /config.json. (The WiFi networks live in  /wifi.json.)
struct DeviceConfig {
  String token;      // shared secret between browser and this device
  String name;       // human readable, shown in the browser
  String hostname;   // mDNS: <hostname>.local

  bool load();
  bool save() const;
  bool ensureDefaults(const String& deviceId);
  static void erase();
};

// "84F3EB123456" from the MAC address
String deviceIdFromMac();
// "scoring-3456" last 4 hex digits
String defaultHostname(const String& deviceId);
String sanitizeHostname(const String& raw);
String randomToken(uint8_t length);
bool constantTimeEquals(const String& a, const String& b);