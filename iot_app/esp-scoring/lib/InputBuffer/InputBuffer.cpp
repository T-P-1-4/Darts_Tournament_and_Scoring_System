#include "InputBuffer.h"

#include <ctype.h>
#include <stdlib.h>
#include <string.h>

namespace scoring {

bool InputBuffer::isValid(const Dart& d) {
  if (d.segment == 0) return d.multiplier == 0;
  if (d.segment >= 1 && d.segment <= 20) return d.multiplier >= 1 && d.multiplier <= 3;
  if (d.segment == 25) return d.multiplier == 1 || d.multiplier == 2;
  return false;
}

SubmitResult InputBuffer::submitInput(const Dart& dart) {
  if (!isValid(dart)) return SubmitResult::Invalid;
  if (count_ >= kCapacity) return SubmitResult::Full;  // wait for processing + clear
  if (count_ == 0) ++recordId_;                        // first dart opens a new recording
  darts_[count_++] = dart;
  return SubmitResult::Accepted;
}

void InputBuffer::clearInputs() { count_ = 0; }

bool InputBuffer::clearRecording(uint32_t recordId) {
  if (count_ == 0) return true;
  if (recordId != recordId_) return false;
  count_ = 0;
  return true;
}

const char* InputBuffer::stateName(State state) {
  switch (state) {
    case State::Clear:  return "CLEAR";
    case State::Input1: return "INPUT_1";
    case State::Input2: return "INPUT_2";
    case State::Input3: return "INPUT_3";
  }
  return "CLEAR";
}

bool parseDart(const char* text, Dart& out) {
  if (!text) return false;
  while (*text == ' ') ++text;
  char buf[8];
  size_t n = 0;
  while (text[n] && text[n] != '\r' && text[n] != '\n' && text[n] != ' ' && n < sizeof(buf) - 1) {
    buf[n] = static_cast<char>(toupper(static_cast<unsigned char>(text[n])));
    ++n;
  }
  buf[n] = '\0';
  if (n == 0) return false;

  Dart d;
  if (!strcmp(buf, "M") || !strcmp(buf, "0")) { d.segment = 0; d.multiplier = 0; }
  else if (!strcmp(buf, "DB") || !strcmp(buf, "B")) { d.segment = 25; d.multiplier = 2; }
  else if (!strcmp(buf, "SB") || !strcmp(buf, "25")) { d.segment = 25; d.multiplier = 1; }
  else {
    uint8_t multiplier = 1;
    const char* digits = buf;
    if (buf[0] == 'T') { multiplier = 3; digits = buf + 1; }
    else if (buf[0] == 'D') { multiplier = 2; digits = buf + 1; }
    else if (buf[0] == 'S') { multiplier = 1; digits = buf + 1; }
    if (!*digits) return false;
    for (const char* p = digits; *p; ++p) if (!isdigit(static_cast<unsigned char>(*p))) return false;
    d.segment = static_cast<uint8_t>(atoi(digits));
    d.multiplier = multiplier;
  }
  if (!InputBuffer::isValid(d)) return false;
  out = d;
  return true;
}

}  // namespace scoring