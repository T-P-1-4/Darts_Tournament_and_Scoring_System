#pragma once
#include <stdint.h>

#ifndef FW_VERSION
#define FW_VERSION "1.0.0"
#endif
#ifndef DEVICE_MODEL
#define DEVICE_MODEL "wemos-d1-mini"
#endif
#ifndef SETUP_AP_PASSWORD
#define SETUP_AP_PASSWORD "darts-setup"   // WPA2 password of the setup access point, 8-63 chars
#endif

constexpr uint16_t kHttpPort = 80;               // setup page (access point) / status
constexpr uint16_t kWsPort = 81;                 // WebSocket server for the browser
constexpr uint8_t kProtocolVersion = 1;

// ---- WiFi ----
constexpr uint8_t kMaxKnownNetworks = 8;
constexpr uint32_t kConnectAttemptTimeoutMs = 15000;     // per known network while auto connecting
constexpr uint32_t kJobTimeoutMs = 20000;                // connect started from the setup page
constexpr uint32_t kPortalTimeoutMs = 10UL * 60UL * 1000UL;   // setup access point without activity AND without a connected phone
constexpr uint32_t kPortalCloseAfterSuccessMs = 4000;    // keep the page alive to show connected
constexpr uint32_t kPortalCloseGuardMs = 5000;           // the button can not close the setup right after it opened
constexpr uint32_t kScanFreshMs = 30000;                 // a scan this young is reused when the setup opens
constexpr uint32_t kOnlineLostMs = 20000;                // connection gone, scan again
constexpr uint32_t kOfflineRetryMs = 60000;              // no connection, setup closed, again

// ---- WebSocket ----
constexpr uint32_t kUnauthenticatedTimeoutMs = 10000;    // drop sockets that never send a valid token
constexpr uint8_t kMaxFailedAuth = 5;                    // then lock authentication for a while
constexpr uint32_t kAuthLockoutMs = 30000;

// ---- AALeC user interface ----
constexpr uint32_t kDebounceMs = 30;
constexpr uint32_t kLongPressMs = 700;                   
constexpr uint32_t kResetWarnMs = 3000;                  // display warns
constexpr uint32_t kResetHoldMs = 6000;                  // still holding
constexpr uint32_t kEntryTimeoutMs = 15000;              // manual entry without action is dropped
constexpr uint32_t kNoticeMs = 2000;
constexpr bool kEncoderInvert = false;                   // true if turning clockwise goes down
constexpr int kEncoderQuarterSteps = 4;                  // Gray code transitions per count 
constexpr bool kUsePotentiometer = true;                 // the potentiometer of the AALeC also selects values
constexpr int kPotThreshold = 40;                        // of 1023, smaller changes are noise