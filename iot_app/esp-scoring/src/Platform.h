#pragma once
#include <Arduino.h>

#include <ESP8266WiFi.h>
#include <ESP8266mDNS.h>
#include <ESP8266WebServer.h>
using WebServerT = ESP8266WebServer;

#include <LittleFS.h>
#include <DNSServer.h>

inline uint32_t chipRandom32() {
  return RANDOM_REG32;
}

inline void setWifiHostname(const String& name) {
  WiFi.hostname(name);
}

inline void mdnsUpdate() {
  MDNS.update(); 
}

inline bool scanResultIsOpen(int i) {
  return WiFi.encryptionType(i) == ENC_TYPE_NONE;
}