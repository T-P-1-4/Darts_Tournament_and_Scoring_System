#pragma once
#include "Platform.h"
#include "InputBuffer.h"

// Source of darts from the automatic board
// Until the real board interface is defined and connected this reads codes from the serial monitor
// ("T20", "D16", "5", "SB", "DB", "M" + Enter)
// TODO Replace the body of poll() with the real data from dartboard
class DartboardInput {
 public:
  bool poll(scoring::Dart& out);

 private:
  String line_;
};