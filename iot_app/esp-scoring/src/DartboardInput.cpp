#include "DartboardInput.h"

bool DartboardInput::poll(scoring::Dart& out) {
  while (Serial.available()) {
    char c = static_cast<char>(Serial.read());
    if (c == '\n' || c == '\r') {
      if (line_.isEmpty()) continue;
      scoring::Dart d;
      bool ok = scoring::parseDart(line_.c_str(), d);
      if (!ok) Serial.printf("ignored '%s'\n", line_.c_str());
      line_ = "";
      if (ok) {
        d.source = scoring::Source::Board;
        out = d;
        return true;
      }
    } else if (line_.length() < 8) {
      line_ += c;
    }
  }
  return false;
}