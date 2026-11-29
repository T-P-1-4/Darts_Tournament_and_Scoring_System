#pragma once
// Hardware independent input buffer = the state machine from the plan.
//
//   CLEAR -> INPUT_1 -> INPUT_2 -> INPUT_3     (submitInput)
//   any state -> CLEAR                          (clearInputs)
//
// It does not know where an input comes from (board or browser) and it never
// calculates a score. Compiles on the ESP and natively (unit tests).

#include <stdint.h>

namespace scoring {

enum class Source : uint8_t { Board = 0, Browser = 1, Knob = 2 };

struct Dart {
  uint8_t segment = 0;     // 0 = miss, 1..20, 25 = bull
  uint8_t multiplier = 0;  // 0 = miss, 1..3 (bull: 1 = single bull, 2 = bullseye)
  Source source = Source::Board;
};

enum class State : uint8_t { Clear = 0, Input1 = 1, Input2 = 2, Input3 = 3 };

enum class SubmitResult : uint8_t { Accepted, Full, Invalid };

class InputBuffer {
 public:
  static constexpr uint8_t kCapacity = 3;

  // bootId is random per boot (bootId, recordId) is unique even after a reboot
  explicit InputBuffer(uint32_t bootId = 0) : bootId_(bootId) {}

  SubmitResult submitInput(const Dart& dart);

  // unconditional, valid in every state 
  void clearInputs();

  // true when cleared or already CLEAR
  bool clearRecording(uint32_t recordId);

  State state() const { return static_cast<State>(count_); }
  uint8_t count() const { return count_; }
  const Dart& at(uint8_t index) const { return darts_[index]; }
  uint32_t recordId() const { return recordId_; }
  uint32_t bootId() const { return bootId_; }
  void setBootId(uint32_t id) { bootId_ = id; }

  static bool isValid(const Dart& dart);
  static const char* stateName(State state);

 private:
  Dart darts_[kCapacity];
  uint8_t count_ = 0;
  uint32_t recordId_ = 0;  // id of the current / last recording, +1 when a new one starts
  uint32_t bootId_;
};

// "T20", "D16", "S5", "5", "SB"/"25" (single bull), "DB"/"B" (bullseye), "M"/"0" (miss)
bool parseDart(const char* text, Dart& out);

}  // namespace scoring