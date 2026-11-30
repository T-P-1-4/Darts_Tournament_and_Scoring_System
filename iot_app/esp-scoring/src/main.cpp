#include "Config.h"
#include "DartboardInput.h"
#include "DeviceConfig.h"
#include "InputBuffer.h"
#include "NetworkManager.h"
#include "Platform.h"
#include "ScoringServer.h"
#include "Ui.h"
#include "WifiStore.h"

#ifdef USE_AALEC
#include <AALeC-V3.h>   
#endif

// Order of events: WiFi first (known networks from /wifi.json, otherwise the setup access point),
// then once connected, mDNS and the WebSocket server that the scoring interface in the browser connects to

static String deviceId;   // read from the MAC in setup(), modules hold a reference to it
static DeviceConfig config;
static WifiStore wifiStore;
static scoring::InputBuffer buffer;
static ScoringServer scoringServer(buffer, config, deviceId);
static NetworkManager network(wifiStore, config, deviceId);
static DartboardInput dartboard;
#ifdef USE_AALEC
static Ui ui(network, scoringServer, buffer, config, wifiStore);
#endif

static bool wsStarted = false;

static void startMdns() {
  MDNS.end();   // restart after a reconnect or a changed hostname
  if (!MDNS.begin(config.hostname.c_str())) {
    Serial.println("mDNS start failed");
    return;
  }
  // _scoring._tcp on the WebSocket port, metadata as DNS-SD TXT records
  MDNS.addService("scoring", "tcp", kWsPort);
  MDNS.addServiceTxt("scoring", "tcp", "id", deviceId.c_str());
  MDNS.addServiceTxt("scoring", "tcp", "name", config.name.c_str());
  MDNS.addServiceTxt("scoring", "tcp", "model", DEVICE_MODEL);
  MDNS.addServiceTxt("scoring", "tcp", "version", FW_VERSION);
  MDNS.addServiceTxt("scoring", "tcp", "protocol", String(kProtocolVersion).c_str());
  MDNS.addService("http", "tcp", kHttpPort);
  Serial.printf("Reachable as %s.local, ws port %u\n", config.hostname.c_str(), kWsPort);
}

// called by the NetworkManager every time the WiFi connection is established
static void startNetworkServices() {
  startMdns();
  if (!wsStarted) {
    scoringServer.begin();   // waits for the scoring interface in the browser
    wsStarted = true;
  }
}

void setup() {
#ifdef USE_AALEC
  Serial.begin(115200);
  aalec.init();  
#else
  Serial.begin(115200);
#endif
  delay(200);
  Serial.println();

  if (!LittleFS.begin()) Serial.println("LittleFS mount failed");
  deviceId = deviceIdFromMac();
  buffer.setBootId(chipRandom32());
  Serial.printf("Device %s, firmware %s\n", deviceId.c_str(), FW_VERSION);

  config.load();
  if (config.ensureDefaults(deviceId)) config.save();   // first start: random token, default name + hostname
  wifiStore.load();
  Serial.printf("%u known WiFi network(s)\n", static_cast<unsigned>(wifiStore.networks().size()));

  network.onOnline(startNetworkServices);
  network.begin();
#ifdef USE_AALEC
  ui.begin();
#endif
}

void loop() {
  network.loop();
  mdnsUpdate();
  if (wsStarted) scoringServer.loop();

  // darts of the automatic board, later with working E Dartboard
  scoring::Dart dart;
  if (dartboard.poll(dart)) scoringServer.onInput(dart, scoring::Source::Board);

#ifdef USE_AALEC
  ui.update();
#endif
}