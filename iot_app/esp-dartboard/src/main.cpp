
#include <Arduino.h>

const int pins[] = {
  4, 13, 14, 16, 17, 18, 19, 21,
  25, 26, 27, 32, 33
};

const int pinCount = sizeof(pins) / sizeof(pins[0]);

int lastState[pinCount];

void setup() {
  Serial.begin(115200);
  delay(1000);

  Serial.println("GPIO-Aenderungstest gestartet");

  for (int i = 0; i < pinCount; i++) {
    pinMode(pins[i], INPUT_PULLUP);
    lastState[i] = digitalRead(pins[i]);

    Serial.print("GPIO ");
    Serial.print(pins[i]);
    Serial.print(": ");
    Serial.println(lastState[i] == HIGH ? "HIGH" : "LOW");
  }

  Serial.println("--- Bereit ---");
}

void loop() {
  for (int i = 0; i < pinCount; i++) {
    int currentState = digitalRead(pins[i]);

    if (currentState != lastState[i]) {
      Serial.print("GPIO ");
      Serial.print(pins[i]);
      Serial.print(": ");
      Serial.print(lastState[i] == HIGH ? "HIGH" : "LOW");
      Serial.print(" -> ");
      Serial.println(currentState == HIGH ? "HIGH" : "LOW");

      lastState[i] = currentState;
    }
  }

  delay(2);
}
