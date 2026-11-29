#include "ScoringServer.h"

using scoring::Dart;
using scoring::InputBuffer;
using scoring::Source;
using scoring::SubmitResult;

ScoringServer::ScoringServer(InputBuffer& buffer, const DeviceConfig& config, const String& deviceId)
    : buffer_(buffer),
      config_(config),
      deviceId_(deviceId),
#ifdef ALLOWED_ORIGIN
      ws_(kWsPort, ALLOWED_ORIGIN)
#else
      ws_(kWsPort)
#endif
{
}

void ScoringServer::begin() {
  ws_.begin();
  ws_.onEvent([this](uint8_t num, WStype_t type, uint8_t* payload, size_t length) {
    onEvent(num, type, payload, length);
  });
  // detect half open connections (browser closed, WiFi lost): ping every 15 s, 3 s pong timeout, 2 misses
  ws_.enableHeartbeat(15000, 3000, 2);
}

void ScoringServer::loop() {
  ws_.loop();

  // sockets that never authenticate are dropped
  uint32_t now = millis();
  for (uint8_t i = 0; i < kMaxClients; ++i) {
    if (waiting_[i] && now - connectedAt_[i] > kUnauthenticatedTimeoutMs) {
      waiting_[i] = false;
      ws_.disconnect(i);
    }
  }
}

SubmitResult ScoringServer::onInput(const Dart& dart, Source source) {
  Dart d = dart;
  d.source = source;
  SubmitResult result = buffer_.submitInput(d);
  switch (result) {
    case SubmitResult::Accepted:
      publishState();
      break;
    case SubmitResult::Full:   // INPUT_3 not processed yet: nothing is overwritten
      if (controller_ >= 0) sendType(controller_, "input_ignored", "buffer_full");
      break;
    case SubmitResult::Invalid:
      break;
  }
  return result;
}

void ScoringServer::onEvent(uint8_t num, WStype_t type, uint8_t* payload, size_t length) {
  switch (type) {
    case WStype_CONNECTED:
      if (num < kMaxClients) {
        authed_[num] = false;
        waiting_[num] = true;
        connectedAt_[num] = millis();
      }
      sendHello(num);
      break;
    case WStype_DISCONNECTED:
      if (num < kMaxClients) {
        authed_[num] = false;
        waiting_[num] = false;
      }
      if (controller_ == static_cast<int8_t>(num)) controller_ = -1;   // buffer stays as it is
      break;
    case WStype_TEXT:
      handleText(num, payload, length);
      break;
    default:
      break;
  }
}

void ScoringServer::handleText(uint8_t num, uint8_t* payload, size_t length) {
  if (num >= kMaxClients) return;
  if (length > 256) {
    sendRejected(num, "", "invalid_json");
    ws_.disconnect(num);
    return;
  }

  JsonDocument doc;
  if (deserializeJson(doc, payload, length)) {
    sendRejected(num, "", "invalid_json");
    return;
  }

  const char* type = doc["type"] | "";
  String requestId = doc["requestId"] | "";
  if (requestId.length() > 40) requestId = "";

  if (!strcmp(type, "auth")) {
    handleAuth(num, doc, requestId);
    return;
  }
  if (!authed_[num]) {
    sendRejected(num, requestId, "unauthorized");
    return;
  }

  if (!strcmp(type, "clear")) {
    bool force = doc["force"] | false;
    if (!force && doc["recordId"].is<uint32_t>()) {
      if (!buffer_.clearRecording(doc["recordId"].as<uint32_t>())) {
        // the browser confirms a recording the ESP no longer / not yet holds: keep everything
        sendRejected(num, requestId, "stale_record");
        sendState(num, "");
        return;
      }
    } else {
      buffer_.clearInputs();
    }
    sendState(num, requestId);
  } else if (!strcmp(type, "input")) {
    if (!doc["segment"].is<int>() || !doc["multiplier"].is<int>()) {
      sendRejected(num, requestId, "invalid_input");
      return;
    }
    Dart d;
    d.segment = doc["segment"].as<uint8_t>();
    d.multiplier = doc["multiplier"].as<uint8_t>();
    d.source = Source::Browser;
    switch (buffer_.submitInput(d)) {
      case SubmitResult::Accepted: sendState(num, requestId); break;
      case SubmitResult::Full:     sendRejected(num, requestId, "buffer_full"); break;
      case SubmitResult::Invalid:  sendRejected(num, requestId, "invalid_input"); break;
    }
  } else if (!strcmp(type, "get_state")) {
    sendState(num, requestId);
  } else if (!strcmp(type, "ping")) {
    sendType(num, "pong");
  } else {
    sendRejected(num, requestId, "unknown_type");
  }
}

void ScoringServer::handleAuth(uint8_t num, JsonDocument& doc, const String& requestId) {
  if (static_cast<int32_t>(lockedUntil_ - millis()) > 0) {
    sendRejected(num, requestId, "locked");
    return;
  }
  String token = doc["token"] | "";
  if (!constantTimeEquals(token, config_.token)) {
    if (++failedAuth_ >= kMaxFailedAuth) {
      failedAuth_ = 0;
      lockedUntil_ = millis() + kAuthLockoutMs;
    }
    sendRejected(num, requestId, "bad_token");
    ws_.disconnect(num);
    return;
  }

  failedAuth_ = 0;
  // one controlling browser at a time: two browsers would both process the same recording
  if (controller_ >= 0 && controller_ != static_cast<int8_t>(num)) {
    uint8_t old = static_cast<uint8_t>(controller_);
    controller_ = -1;
    sendType(old, "kicked");
    authed_[old] = false;
    ws_.disconnect(old);
  }
  controller_ = static_cast<int8_t>(num);
  authed_[num] = true;
  waiting_[num] = false;
  sendState(num, requestId);   // the answer to auth is the full state
}

void ScoringServer::sendHello(uint8_t num) {
  JsonDocument doc;
  doc["type"] = "hello";
  doc["deviceId"] = deviceId_;
  doc["name"] = config_.name;
  doc["model"] = DEVICE_MODEL;
  doc["version"] = FW_VERSION;
  doc["protocol"] = kProtocolVersion;
  doc["authRequired"] = true;
  send(num, doc);
}

void ScoringServer::sendState(uint8_t num, const String& requestId) {
  JsonDocument doc;
  doc["type"] = "state";
  if (requestId.length()) doc["requestId"] = requestId;
  doc["state"] = InputBuffer::stateName(buffer_.state());
  doc["count"] = buffer_.count();
  doc["recordId"] = buffer_.recordId();
  doc["bootId"] = buffer_.bootId();
  JsonArray darts = doc["darts"].to<JsonArray>();
  for (uint8_t i = 0; i < buffer_.count(); ++i) {
    JsonObject o = darts.add<JsonObject>();
    o["segment"] = buffer_.at(i).segment;
    o["multiplier"] = buffer_.at(i).multiplier;
    Source src = buffer_.at(i).source;
    o["source"] = src == Source::Board ? "board" : src == Source::Browser ? "browser" : "knob";
  }
  send(num, doc);
}

void ScoringServer::sendRejected(uint8_t num, const String& requestId, const char* reason) {
  JsonDocument doc;
  doc["type"] = "rejected";
  if (requestId.length()) doc["requestId"] = requestId;
  doc["reason"] = reason;
  send(num, doc);
}

void ScoringServer::sendType(uint8_t num, const char* type, const char* reason) {
  JsonDocument doc;
  doc["type"] = type;
  if (reason) doc["reason"] = reason;
  send(num, doc);
}

void ScoringServer::send(uint8_t num, JsonDocument& doc) {
  char out[448];
  size_t n = serializeJson(doc, out, sizeof(out));
  ws_.sendTXT(num, out, n);
}

void ScoringServer::publishState() {
  if (controller_ >= 0) sendState(static_cast<uint8_t>(controller_), "");
}