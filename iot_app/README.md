# ESP-Scoring (Wemos D1 mini on AALeC v3)

Local input controller for the scoring interface. The ESP connects to Wi-Fi, starts a WebSocket server on port 81, and buffers up to 3 darts. The scoring logic remains in the browser.

## Workflow

1. Connects to the strongest known Wi-Fi network from `/wifi.json`.
2. If no connection is possible, opens `Scoring-Setup-<4 Hex>` (password `SETUP_AP_PASSWORD` in `platformio.ini`).
3. In the setup portal (`http://192.168.4.1`), manage Wi-Fi networks and change the device name, hostname, and token. Networks are only saved after a successful connection.
4. Once connected, mDNS (`<hostname>.local`) and the WebSocket server start. The hostname and token are shown on the display.

## Operation

| Action | Function |
|---|---|
| Rotate / move potentiometer | Start input or select dart |
| Short press | Next step / submit dart |
| Long press (0.7 s) | Open setup or cancel input |
| Setup: long press (after 5 s) | Close setup |
| Hold for 6 s | Factory reset (clear Wi-Fi list and token) |

Dart input: select segment (Miss, 1–20, Bull), then multiplier. The display shows the dart and visit total. Input is cancelled after 15 s of inactivity.

If needed, change the rotation direction using `kEncoderInvert` in `Config.h`. Check encoder input in the Serial Monitor.

## WebSocket Protocol v1

- Browser → ESP: first `auth {token}`, followed by `input`, `clear`, `get_state`, `ping`
- ESP → Browser: `hello`, full `state`, `rejected`, `input_ignored`, `kicked`
- Dart: `segment` 0 (Miss), 1–20, 25 (Bull); `multiplier` 0–3 (Bull only 1 or 2)

Each state contains up to 3 darts, along with `recordId` and `bootId`. The browser acknowledges processed records with `clear {recordId}`. Stale acknowledgements do not clear anything.

## Limitations

- No TLS: the token is transmitted unencrypted over the local network.
- Power loss may cause incomplete records to be lost.
- Wi-Fi channel changes may temporarily interrupt setup connections.

# ESP-Dartboard

The hardware of the electronic dartboard is currently not working reliably. The GPIO output states were checked using a test program, but only some dart segments respond correctly, most do not.

The test program monitors GPIO state changes using `INPUT_PULLUP` and reports them to the Serial Monitor.

The program prints the initial state of each GPIO and logs any subsequent changes between `HIGH` and `LOW`. This was used to verify whether the dartboard's GPIO signals were being detected.

The cause of the malfunction has not been identified. The current test code is intended for hardware debugging and is not yet integrated into the scoring.