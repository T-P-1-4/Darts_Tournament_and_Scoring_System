#pragma once
#ifdef USE_AALEC

#include <Arduino.h>
#include <AALeC-V3.h>

#include "Config.h"
#include "DeviceConfig.h"
#include "InputBuffer.h"
#include "NetworkManager.h"
#include "ScoringServer.h"
#include "WifiStore.h"

// Display, encoder (aalec.get_rotate()), potentiometer (aalec.get_analog()) and button of the AALeC v3
//
// Status screen: turn the encoder / move the poti = dart entry. Short press = entry (browser connected) or WiFi setup
//   (no browser). Hold 0.7 s = open WiFi setup (hold again, 5 s after opening, closes it)
//   Hold 6 s = factory reset (warning from 3 s, release = cancel)
// Dart entry: 1. segment Miss, 1..20, Bull   2. multiplier Single / Double / Triple (Bull: Single / Double)
//   Encoder: endless (Bull -> Miss -> 1). Poti: absolute position. Press = next / send, hold = cancel (or 15 s idle)
//   The dart goes through the same input as a dart of the board or the browser
class Ui {
 public:
  Ui(NetworkManager& net, ScoringServer& server, scoring::InputBuffer& buffer, DeviceConfig& config, WifiStore& wifi);

  void begin();
  void update();

 private:
  enum class Mode : uint8_t { Status, EntrySegment, EntryMultiplier };
  enum class ButtonEvent : uint8_t { None, Short, Long, Reset };

  int pollRotation();   // encoder steps since the last call
  int pollPot();        // -1 while it rests, otherwise 0..1023
  ButtonEvent pollButton(uint32_t now);

  void handleStatus(int rotation, int pot, ButtonEvent ev);
  void handleEntry(int rotation, int pot, ButtonEvent ev, uint32_t now);
  void moveSelection(int rotation, int pot);
  void beginEntry(uint32_t now);
  void submitEntry();
  void notice(const char* text);
  void factoryReset();

  String screenText();
  String statusText();
  String entryText();
  void draw(const String& text);

  uint8_t entrySegment() const;          // 0, 1..20, 25
  uint8_t entryMultiplier() const;       // 0 (miss), 1..3
  uint8_t entryMultiplierCount() const;
  uint16_t bufferTotal() const;          // points of the darts already in the buffer

  NetworkManager& net_;
  ScoringServer& server_;
  scoring::InputBuffer& buffer_;
  DeviceConfig& config_;
  WifiStore& wifi_;

  Mode mode_ = Mode::Status;
  int segIdx_ = 20;   // 0 = Miss, 1..20, 21 = Bull
  int mulIdx_ = 0;    // 0 = Single, 1 = Double, 2 = Triple
  uint32_t entryActivity_ = 0;

  int lastRotate_ = 0;
  int potBase_ = 0;       // last position that counted as "moved"
  int potFiltered_ = 0;

  bool rawLast_ = false, pressed_ = false, resetFired_ = false;
  uint32_t rawChangedAt_ = 0, pressedAt_ = 0, heldMs_ = 0;

  String noticeText_;
  uint32_t noticeUntil_ = 0;
  bool noticeActive_ = false;

  String lastText_;
  uint32_t lastUpdate_ = 0;
};

#endif  // USE_AALEC