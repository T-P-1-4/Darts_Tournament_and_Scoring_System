#pragma once
#include <ArduinoJson.h>
#include <WebSocketsServer.h>

#include "Config.h"
#include "DeviceConfig.h"
#include "InputBuffer.h"

// WebSocket server (port 81) between browser and input buffer.
//
// Protocol v1, JSON text frames. Every message of the browser may carry a "requestId"
// (string); the answer to it carries the same requestId.
//
//  ESP -> browser
//    hello          { deviceId, name, model, version, protocol, authRequired }    on connect
//    state          { state, count, recordId, bootId, darts:[{segment,multiplier,source}] }   source: board | browser | knob
//                   full state: answer to auth / clear / input / get_state and pushed on every change
//    input_ignored  { reason: "buffer_full" }       board dart arrived while INPUT_3 is not cleared
//    rejected       { reason, requestId? }          bad_token | locked | unauthorized | invalid_json |
//                                                   invalid_input | buffer_full | stale_record | unknown_type
//    kicked         {}                              another browser authenticated, this one is dropped
//    pong           {}
//
//  browser -> ESP
//    auth           { token }                       must be the first message
//    clear          { recordId }                    confirms "recording processed": only clears that recording
//    clear          { force: true }                 clears unconditionally (valid in every state)
//    input          { segment, multiplier }         manual dart, goes through the same submitInput()
//    get_state      {}
//    ping           {}
class ScoringServer {
 public:
  ScoringServer(scoring::InputBuffer& buffer, const DeviceConfig& config, const String& deviceId);

  void begin();
  void loop();

  // a dart from any local source (automatic board, AALeC knob): same path as a manual input from the browser
  scoring::SubmitResult onInput(const scoring::Dart& dart, scoring::Source source);

  bool hasController() const { return controller_ >= 0; }

 private:
  static constexpr uint8_t kMaxClients = WEBSOCKETS_SERVER_CLIENT_MAX;

  void onEvent(uint8_t num, WStype_t type, uint8_t* payload, size_t length);
  void handleText(uint8_t num, uint8_t* payload, size_t length);
  void handleAuth(uint8_t num, JsonDocument& doc, const String& requestId);

  void sendHello(uint8_t num);
  void sendState(uint8_t num, const String& requestId);
  void sendRejected(uint8_t num, const String& requestId, const char* reason);
  void sendType(uint8_t num, const char* type, const char* reason = nullptr);
  void send(uint8_t num, JsonDocument& doc);
  void publishState();

  scoring::InputBuffer& buffer_;
  const DeviceConfig& config_;
  const String& deviceId_;   // from Mac
  WebSocketsServer ws_;

  int8_t controller_ = -1;                 // the one authenticated browser, -1 = none
  bool authed_[kMaxClients] = {};
  bool waiting_[kMaxClients] = {};         // connected, not yet authenticated
  uint32_t connectedAt_[kMaxClients] = {};
  uint8_t failedAuth_ = 0;
  uint32_t lockedUntil_ = 0;
};