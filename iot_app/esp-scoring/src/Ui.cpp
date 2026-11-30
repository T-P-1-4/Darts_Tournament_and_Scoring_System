#ifdef USE_AALEC

#include "Ui.h"

using scoring::Dart;
using scoring::Source;
using scoring::SubmitResult;

static constexpr int kSegmentCount = 22;   // Miss, 1..20, Bull
static constexpr int kPotThreshold = 40;   // of 1023: smaller changes are noise

static String dartLabel(const Dart& d) {
  if (d.segment == 0) return "M";
  if (d.segment == 25) return d.multiplier == 2 ? "DB" : "SB";
  if (d.multiplier == 3) return "T" + String(d.segment);
  if (d.multiplier == 2) return "D" + String(d.segment);
  return String(d.segment);
}

static int wrap(int value, int count) { return ((value % count) + count) % count; }

Ui::Ui(NetworkManager& net, ScoringServer& server, scoring::InputBuffer& buffer, DeviceConfig& config, WifiStore& wifi)
    : net_(net), server_(server), buffer_(buffer), config_(config), wifi_(wifi) {}

void Ui::begin() {
  lastRotate_ = -aalec.get_rotate();   // inverted: clockwise = higher
  potFiltered_ = aalec.get_analog();
  potBase_ = potFiltered_;
  Serial.printf("[ui] encoder %d, potentiometer %d\n", lastRotate_, potBase_);
  draw(String("Scoring Controller\nFirmware ") + FW_VERSION + "\nStarting ...");
}

void Ui::update() {
  uint32_t now = millis();
  if (now - lastUpdate_ < 20) return; 
  lastUpdate_ = now;

  int rotation = pollRotation();
  int pot = pollPot();
  ButtonEvent ev = pollButton(now);
  if (ev == ButtonEvent::Reset) {
    factoryReset();
    return;
  }

  if (mode_ == Mode::Status) handleStatus(rotation, pot, ev);
  else handleEntry(rotation, pot, ev, now);

  if (noticeActive_ && now >= noticeUntil_) noticeActive_ = false;
  draw(screenText());
}

// inputs

// difference of the library counter since the last call (clockwise = positive)
int Ui::pollRotation() {
  int current = -aalec.get_rotate();
  int delta = current - lastRotate_;
  lastRotate_ = current;
  return kEncoderInvert ? -delta : delta;
}

// -1 while the poti rests, otherwise its smoothed position 
int Ui::pollPot() {
  potFiltered_ = (potFiltered_ * 3 + static_cast<int>(aalec.get_analog())) / 4;
  if (abs(potFiltered_ - potBase_) < kPotThreshold) return -1;
  potBase_ = potFiltered_;
  return potFiltered_;
}

Ui::ButtonEvent Ui::pollButton(uint32_t now) {
  bool raw = aalec.get_button() != 0;
  if (raw != rawLast_) {
    rawLast_ = raw;
    rawChangedAt_ = now;
  }

  ButtonEvent ev = ButtonEvent::None;
  if (now - rawChangedAt_ >= kDebounceMs && raw != pressed_) {
    pressed_ = raw;
    if (pressed_) {
      pressedAt_ = now;
      resetFired_ = false;
    } else {
      uint32_t held = now - pressedAt_;
      if (!resetFired_ && held < kResetWarnMs) ev = held >= kLongPressMs ? ButtonEvent::Long : ButtonEvent::Short;
      heldMs_ = 0;   // released after the reset warning is cancelled
    }
  }
  if (pressed_) {
    heldMs_ = now - pressedAt_;
    if (!resetFired_ && heldMs_ >= kResetHoldMs) {
      resetFired_ = true;
      ev = ButtonEvent::Reset;
    }
  }
  return ev;
}

// behaviour

void Ui::handleStatus(int rotation, int pot, ButtonEvent ev) {
  if (net_.portalActive()) {   // the setup stays open 
    if (ev == ButtonEvent::Long && net_.portalOpenMs() > kPortalCloseGuardMs) net_.stopPortal();
    return;
  }
  if (ev == ButtonEvent::Long) {
    net_.startPortal();
    return;
  }
  if (rotation != 0 || pot >= 0) {   // open the entry, the first step already counts
    beginEntry(millis());
    if (mode_ == Mode::EntrySegment) moveSelection(rotation, pot);
  } else if (ev == ButtonEvent::Short) {
    if (server_.hasController()) beginEntry(millis());
    else net_.startPortal();
  }
}

void Ui::beginEntry(uint32_t now) {
  if (buffer_.state() == scoring::State::Input3) {
    notice("Buffer full\nwaiting for the\nbrowser");
    return;
  }
  mode_ = Mode::EntrySegment;
  segIdx_ = 20;
  mulIdx_ = 0;
  entryActivity_ = now;
}

uint8_t Ui::entrySegment() const { return segIdx_ == 21 ? 25 : static_cast<uint8_t>(segIdx_); }
uint8_t Ui::entryMultiplier() const { return segIdx_ == 0 ? 0 : static_cast<uint8_t>(mulIdx_ + 1); }
uint8_t Ui::entryMultiplierCount() const { return segIdx_ == 21 ? 2 : 3; }

uint16_t Ui::bufferTotal() const {
  uint16_t sum = 0;
  for (uint8_t i = 0; i < buffer_.count(); ++i) sum += buffer_.at(i).segment * buffer_.at(i).multiplier;
  return sum;
}

// Encoder: endless (Miss, 1..20, Bull, Miss, ... / Single, Double, Triple, Single, ...). Poti: absolute position
void Ui::moveSelection(int rotation, int pot) {
  bool segment = mode_ == Mode::EntrySegment;
  int count = segment ? kSegmentCount : entryMultiplierCount();
  int idx = segment ? segIdx_ : mulIdx_;
  if (pot >= 0) {
    idx = pot * count / 1024;
    if (idx > count - 1) idx = count - 1;
  }
  idx = wrap(idx + rotation, count);
  if (segment) segIdx_ = idx;
  else mulIdx_ = idx;
}

void Ui::handleEntry(int rotation, int pot, ButtonEvent ev, uint32_t now) {
  if (rotation != 0 || pot >= 0 || ev != ButtonEvent::None) entryActivity_ = now;
  if (ev == ButtonEvent::Long || now - entryActivity_ > kEntryTimeoutMs) {   // cancel
    mode_ = Mode::Status;
    return;
  }

  moveSelection(rotation, pot);
  if (ev != ButtonEvent::Short) return;

  if (mode_ == Mode::EntrySegment && segIdx_ != 0) {
    mulIdx_ = 0;
    mode_ = Mode::EntryMultiplier;
  } else {
    submitEntry();   // multiplier chosen
  }
}

void Ui::submitEntry() {
  Dart d;
  d.segment = entrySegment();
  d.multiplier = entryMultiplier();
  SubmitResult r = server_.onInput(d, Source::Knob);
  mode_ = Mode::Status;
  if (r == SubmitResult::Full) notice("Buffer full\nwaiting for the\nbrowser");
  else if (r == SubmitResult::Invalid) notice("Invalid dart");
}

void Ui::notice(const char* text) {
  noticeText_ = text;
  noticeUntil_ = millis() + kNoticeMs;
  noticeActive_ = true;
}

void Ui::factoryReset() {
  draw("Factory reset\nWiFi list + token\nerased\nRestarting ...");
  WifiStore::erase();
  DeviceConfig::erase();
  delay(800);
  ESP.restart();
}

// screens

String Ui::screenText() {
  if (pressed_ && heldMs_ >= kResetWarnMs) return "FACTORY RESET\nKeep holding to erase\nWiFi list + token\nRelease = cancel";
  if (mode_ != Mode::Status) return entryText();
  if (noticeActive_) return noticeText_;
  return statusText();
}

// dart and points change while turning
String Ui::entryText() {
  Dart d;
  d.segment = entrySegment();
  d.multiplier = mode_ == Mode::EntrySegment ? (segIdx_ == 0 ? 0 : 1) : entryMultiplier();
  unsigned points = d.segment * d.multiplier;
  String head = "Dart " + String(buffer_.count() + 1) + "/3   Visit " + String(bufferTotal());

  if (mode_ == Mode::EntrySegment) {
    String value = segIdx_ == 0 ? "Miss" : segIdx_ == 21 ? "Bull" : String(segIdx_);
    return head + "\nSegment\n> " + value + "\nScore: " + String(points) + "\nPress=OK Hold=cancel";
  }
  static const char* names[3] = {"Single", "Double", "Triple"};
  return head + "\nMultiplier\n> " + names[mulIdx_] + "\n" + dartLabel(d) + " = " + String(points) +
         "\nPress=send Hold=cancel";
}

String Ui::statusText() {
  if (net_.portalActive()) {
    return String("Setup (hold: close)\nJoin WiFi:\n") + net_.apName() + "\nPW: " + net_.apPassword() +
           "\nhttp://192.168.4.1";
  }

  switch (net_.state()) {
    case NetState::Scanning:
      return "Scoring Controller\nWiFi: searching for\nknown networks ...";
    case NetState::Connecting: {
      String ssid = net_.connectingSsid();
      return String("Scoring Controller\nConnecting to:\n") + (ssid.isEmpty() ? "..." : ssid);
    }
    case NetState::Offline:
      return "No WiFi\nPress: open the\nWiFi setup\nTurn: enter a dart";
    case NetState::Online:
      break;
  }

  if (server_.hasController()) {
    String darts;
    for (uint8_t i = 0; i < buffer_.count(); ++i) darts += (i ? " " : "") + dartLabel(buffer_.at(i));
    return String("Browser connected\nDarts: ") + buffer_.count() + "/3\n" + (darts.isEmpty() ? "-" : darts) +
           "\nTurn: add a dart\nHold: WiFi setup";
  }
  return config_.hostname + ".local\n" + net_.ip() + "\nToken: " + config_.token +
         "\nWaiting for browser\nPress: WiFi setup";
}

void Ui::draw(const String& text) {
  if (text == lastText_) return;
  lastText_ = text;
  aalec.display.clear();
  aalec.display.setColor(WHITE);
  aalec.display.setTextAlignment(TEXT_ALIGN_LEFT);
  aalec.display.setFont(ArialMT_Plain_10);
  aalec.display.drawString(0, 0, text);
  aalec.display.display();
}

#endif  // USE_AALEC